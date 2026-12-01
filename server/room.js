import {canWalk, seats, viewpoints, nearestSeat} from '../web/layout.js';

const activeFor=65000, maxMessageAge=30*60*1000;
const selectVisitors='SELECT slot,uid,x,z,yaw,posture,seat,walking,wave,jump,seen FROM gallery_visitors WHERE seen>? ORDER BY slot';
const publicMessages='SELECT id,uid,slot,sent,body FROM gallery_messages';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const failure=(error,status)=>json({error},status);
const xy=(p)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<=33.1&&p.z>=-26.1&&p.z<=36.1;
const validYaw=y=>typeof y==='number'&&Number.isFinite(y)&&Math.abs(y)<=Math.PI+.001;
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
  const self=await stmt('SELECT * FROM gallery_visitors WHERE token=? AND seen>?',token,cut).first();
  if(!self)return failure('expired',401);
  if(action==='leave'){await stmt('DELETE FROM gallery_visitors WHERE token=?',token).run();return json({ok:true});}
  if(action==='chat'){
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
    if(!xy(p)||!canWalk(p.x,p.z))return failure('position',400);
    const [,existing]=await db.batch([stmt('DELETE FROM gallery_visitors WHERE seen<=?',cut),stmt('SELECT seat FROM gallery_visitors WHERE seat IS NOT NULL AND token<>?',token)]);
    const spot=nearestSeat(p.x,p.z,new Set(existing.results.map(x=>x.seat)));
    const posture=spot?'bench':'ground',seat=spot?.id??null,x=spot?.x??p.x,z=spot?.z??p.z,yaw=spot?.yaw??(validYaw(p.yaw)?p.yaw:0);
    const reserved=await stmt(`UPDATE OR IGNORE gallery_visitors SET seen=?,posture=?,seat=?,x=?,z=?,yaw=?,walking=0,jump=0
      WHERE token=? RETURNING slot`,now,posture,seat,x,z,yaw,token).all();
    return reserved.results.length?json({posture,seat,x,z,yaw}):failure('occupied',409);
  }
  if(action!=='sync')return failure('unknown',404);
  const updates=[];
  if(p.stand===true)updates.push(stmt("UPDATE gallery_visitors SET posture='stand',seat=NULL WHERE token=?",token));
  const pose=p.pose;
  if(pose&&xy(pose)&&validYaw(pose.yaw)){
    // A seated avatar's server-assigned position is authoritative until it stands.
    const canMove=canWalk(pose.x,pose.z)&&(self.posture==='stand'||p.stand===true);
    updates.push(stmt(`UPDATE gallery_visitors SET seen=?,x=?,z=?,yaw=?,walking=?,wave=?,jump=? WHERE token=?`,
      now,canMove?pose.x:self.x,canMove?pose.z:self.z,pose.yaw,canMove&&pose.walking?1:0,
      pose.wave===true?now:self.wave,pose.jump===true&&canMove?now:self.jump,token));
  }else if(now-self.seen>10000)updates.push(stmt('UPDATE gallery_visitors SET seen=? WHERE token=?',now,token));
  const cursor=Number.isSafeInteger(p.after)?Math.max(0,p.after):0;
  const result=await db.batch([...updates,stmt(selectVisitors,cut),stmt(publicMessages+' WHERE id>? AND sent>? ORDER BY id DESC LIMIT 50',cursor,now-maxMessageAge)]);
  return json({peers:result.at(-2).results,messages:result.at(-1).results.reverse(),now});
}

