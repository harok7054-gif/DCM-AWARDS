import {canWalk, viewpoints, nearbySeats} from '../web/layout.js';

const activeFor=65000, maxMessageAge=30*60*1000;
const selectVisitors='SELECT slot,uid,x,z,yaw,posture,seat,walking,wave,jump,seen,CASE WHEN token=? THEN posture_rev END AS ownRevision FROM gallery_visitors WHERE seen>? ORDER BY slot';
const publicMessages='SELECT id,uid,slot,sent,body FROM gallery_messages';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const failure=(error,status)=>json({error},status);
const xy=(p)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=33.1&&p.z>=-26.1&&p.z<=36.1;
const validYaw=y=>typeof y==='number'&&Number.isFinite(y)&&Math.abs(y)<=Math.PI+.001;
// All candidates, including sitting on the ground, are ranked in the same write transaction.
function applyPosture(stmt,token,now,cut,intent,revision){
  const yaw=validYaw(intent.yaw)?intent.yaw:0;
  const options=intent.kind==='sit'?nearbySeats(intent.x,intent.z).map((s,i)=>[i,s.id,'bench',s.x,s.z,s.yaw]):[];
  options.push([options.length,null,intent.kind==='sit'?'ground':'stand',intent.x,intent.z,yaw]);
  return stmt(`WITH options(priority,seat,posture,x,z,yaw) AS (VALUES ${options.map(()=>'(?,?,?,?,?,?)').join(',')}),
    chosen AS (SELECT o.* FROM options o WHERE o.seat IS NULL OR NOT EXISTS
      (SELECT 1 FROM gallery_visitors v WHERE v.seat=o.seat AND v.token<>?) ORDER BY o.priority LIMIT 1)
    UPDATE gallery_visitors SET (posture,seat,x,z,yaw)=(SELECT posture,seat,x,z,yaw FROM chosen),
      seen=?,walking=0,jump=0,posture_rev=COALESCE(?,posture_rev+1)
    WHERE token=? AND seen>? AND (? IS NULL OR posture_rev<?)`,
    ...options.flat(),token,now,revision,token,cut,revision,revision);
}
function clearExpiredSeats(stmt,cut){
  return stmt('UPDATE gallery_visitors SET seat=NULL WHERE seat IS NOT NULL AND seen<=?',cut);
}
export async function roomRequest(request,db){
  const url=new URL(request.url),action=url.pathname.slice('/api/room/'.length);
  if(request.method!=='POST')return failure('method',405);
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return failure('origin',403);
  if(Number(request.headers.get('content-length'))>4096)return failure('too_large',413);
  let p={};try{const s=await request.text();if(s.length>4096)return failure('too_large',413);p=JSON.parse(s);}catch{return failure('invalid',400);}
  if(!p||typeof p!=='object')return failure('invalid',400);
  const now=Date.now(),cut=now-activeFor;
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  if(action==='join'){
    const uid=crypto.randomUUID(),token=crypto.randomUUID()+crypto.randomUUID();
    const spawn=viewpoints[p.place]&&Object.hasOwn(viewpoints,p.place)?viewpoints[p.place]:viewpoints.hall;
    // A batch is one transaction. Concurrent admissions cannot claim the same slot.
    const slots=`WITH RECURSIVE numbers(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM numbers WHERE n<30)
      INSERT INTO gallery_visitors(slot,uid,token,seen,x,z,yaw)
      SELECT n,?,?,?,?,?,? FROM numbers WHERE NOT EXISTS(SELECT 1 FROM gallery_visitors WHERE slot=n)
      ORDER BY n LIMIT 1 RETURNING slot`;
    const res=await db.batch([stmt('DELETE FROM gallery_visitors WHERE seen<=?',cut),
      stmt('DELETE FROM gallery_messages WHERE sent<?',now-maxMessageAge),
      stmt(slots,uid,token,now,spawn.x,spawn.z,spawn.yaw)]);
    const slot=res[2].results[0]?.slot;if(!slot)return failure('full',409);
    return json({slot,uid,token,now},201);
  }
  const token=request.headers.get('X-Gallery-Token')||p.token;
  if(typeof token!=='string'||token.length!==72)return failure('expired',401);
  if(action==='leave'){
    const result=await stmt('DELETE FROM gallery_visitors WHERE token=? AND seen>? RETURNING slot',token,cut).all();
    return result.results.length?json({ok:true}):failure('expired',401);
  }
  if(action==='chat'){
    const self=await stmt('SELECT slot,uid FROM gallery_visitors WHERE token=? AND seen>?',token,cut).first();
    if(!self)return failure('expired',401);
    const body=typeof p.body==='string'?p.body.trim():'';
    if(!body||[...body].length>180||typeof p.nonce!=='string'||!/^[a-zA-Z0-9-]{8,64}$/.test(p.nonce))return failure('invalid',400);
    const insert=stmt(`INSERT OR IGNORE INTO gallery_messages(uid,slot,nonce,sent,body)
      SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM gallery_visitors WHERE token=? AND seen>?)
      AND NOT EXISTS(SELECT 1 FROM gallery_messages WHERE uid=? AND sent>?)`,
      self.uid,self.slot,p.nonce,now,body,token,cut,self.uid,now-700);
    const [,found]=await db.batch([insert,stmt(publicMessages+' WHERE uid=? AND nonce=?',self.uid,p.nonce),
      stmt('UPDATE gallery_visitors SET seen=? WHERE token=?',now,token),
      stmt('DELETE FROM gallery_messages WHERE sent<? OR id <= (SELECT COALESCE(MAX(id),0)-160 FROM gallery_messages)',now-maxMessageAge)]);
    return found.results[0]?json({message:found.results[0]}):failure('slow',429);
  }
  if(action==='sit'){
    // Compatibility for already-open tabs using the old dedicated seat endpoint.
    if(!xy(p)||!canWalk(p.x,p.z))return failure('position',400);
    const results=await db.batch([clearExpiredSeats(stmt,cut),applyPosture(stmt,token,now,cut,{...p,kind:'sit'},null),
      stmt('SELECT posture,seat,x,z,yaw FROM gallery_visitors WHERE token=? AND seen>?',token,cut)]);
    const assigned=results.at(-1).results[0];return assigned?json(assigned):failure('expired',401);
  }
  if(action!=='sync')return failure('unknown',404);
  const updates=[],intent=p.postureChange,pose=p.pose;
  if(intent!=null){
    if(!Number.isSafeInteger(intent.revision)||intent.revision<=0||!['sit','stand'].includes(intent.kind)||
        !xy(intent)||!canWalk(intent.x,intent.z)||!validYaw(intent.yaw))return failure('position',400);
    if(intent.kind==='sit')updates.push(clearExpiredSeats(stmt,cut));
    updates.push(applyPosture(stmt,token,now,cut,intent,intent.revision));
  }else if(p.stand===true){
    updates.push(stmt("UPDATE gallery_visitors SET posture='stand',seat=NULL,posture_rev=posture_rev+1 WHERE token=? AND seen>?",token,cut));
  }
  if(pose&&xy(pose)&&validYaw(pose.yaw)){
    const free=canWalk(pose.x,pose.z)?1:0,rev=Number.isSafeInteger(p.postureRevision)?p.postureRevision:null;
    updates.push(stmt(`UPDATE gallery_visitors SET seen=?,
      x=CASE WHEN posture='stand' AND ? THEN ? ELSE x END,z=CASE WHEN posture='stand' AND ? THEN ? ELSE z END,
      yaw=CASE WHEN ? THEN yaw ELSE ? END,walking=CASE WHEN posture='stand' THEN ? ELSE 0 END,
      wave=CASE WHEN ? THEN ? ELSE wave END,jump=CASE WHEN posture='stand' AND ? THEN ? ELSE jump END
      WHERE token=? AND seen>? AND (? IS NULL OR posture_rev=?)`,
      now,free,pose.x,free,pose.z,intent?.kind==='sit'?1:0,pose.yaw,free&&pose.walking?1:0,
      pose.wave===true?1:0,now,pose.jump===true?1:0,now,token,cut,rev,rev));
  }else{
    updates.push(stmt('UPDATE gallery_visitors SET seen=? WHERE token=? AND seen>? AND seen<?',now,token,cut,now-10000));
  }
  const cursor=Number.isSafeInteger(p.after)?Math.max(0,p.after):0;
  // One D1 round trip handles posture, pose and the authoritative view of this room.
  const result=await db.batch([...updates,stmt(selectVisitors,token,cut),stmt(publicMessages+' WHERE id>? AND sent>? ORDER BY id DESC LIMIT 50',cursor,now-maxMessageAge)]);
  const visitors=result.at(-2).results,own=visitors.find(v=>v.ownRevision!=null);
  if(!own)return failure('expired',401);
  const posture={revision:own.ownRevision,posture:own.posture,seat:own.seat,x:own.x,z:own.z,yaw:own.yaw};
  for(const visitor of visitors)delete visitor.ownRevision;
  return json({peers:visitors,posture,messages:result.at(-1).results.reverse(),now});
}
