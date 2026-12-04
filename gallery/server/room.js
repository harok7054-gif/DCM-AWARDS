import {snowExchange,snowInsert} from './snow-tracks.js';
import {cleanNickname,guestLabel} from '../web/nicknames.js';
import {chatEnabledSQL} from './chat-policy.js';
import {capacitySQL} from './capacity.js';
import {canWalk, viewpoints, nearbySeats, isInPark, supportY, floorY, groundSeatOrigin} from '../web/layout.js';

import {presenceStream} from './presence.js';

const activeFor=65000, maxMessageAge=30*60*1000;
const selectVisitors='SELECT slot,uid,nickname,x,z,height,yaw,direct,posture,seat,walking,wave,jump,seen,CASE WHEN token=? THEN posture_rev END AS ownRevision, '+capacitySQL+' AS roomCapacity, '+chatEnabledSQL+' AS chatEnabled FROM gallery_visitors WHERE seen>? ORDER BY slot';
const publicMessages='SELECT id,uid,slot,nickname,sent,body FROM gallery_messages';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const failure=(error,status)=>json({error},status);
const xy=p=>p&&isInPark(p.x,p.z);
const withinHeight=(p)=>Number.isFinite(p.height)&&p.height>=floorY(p.x,p.z)-.09&&p.height<=supportY(p.x,p.z)+1.08;
const positionOK=p=>xy(p)&&canWalk(p.x,p.z,withinHeight(p)?p.height:-Infinity);
const validYaw=y=>typeof y==='number'&&Number.isFinite(y)&&Math.abs(y)<=Math.PI+.001;
// All candidates, including sitting on the ground, are ranked in the same write transaction.
function applyPosture(stmt,token,now,cut,intent,revision){
  const yaw=validYaw(intent.yaw)?intent.yaw:0;
  const options=intent.kind==='sit'?nearbySeats(intent.x,intent.z).map((s,i)=>[i,s.id,'bench',s.x,s.z,s.yaw]):[];
  const ground=intent.kind==='sit'?groundSeatOrigin(intent):intent;
  options.push([options.length,null,intent.kind==='sit'?'ground':'stand',ground.x,ground.z,yaw]);
  return stmt(`WITH options(priority,seat,posture,x,z,yaw) AS (VALUES ${options.map(()=>'(?,?,?,?,?,?)').join(',')}),
    chosen AS (SELECT o.* FROM options o WHERE o.seat IS NULL OR NOT EXISTS
      (SELECT 1 FROM gallery_visitors v WHERE v.seat=o.seat AND v.token<>?) ORDER BY o.priority LIMIT 1)
    UPDATE gallery_visitors SET (posture,seat,x,z,yaw)=(SELECT posture,seat,x,z,yaw FROM chosen),
      seen=?,height=NULL,walking=0,jump=0,posture_rev=COALESCE(?,posture_rev+1)
    WHERE token=? AND seen>? AND (? IS NULL OR posture_rev<?)`,
    ...options.flat(),token,now,revision,token,cut,revision,revision);
}
function clearExpiredSeats(stmt,cut){
  return stmt('UPDATE gallery_visitors SET seat=NULL WHERE seat IS NOT NULL AND seen<=?',cut);
}
export async function roomRequest(request,db){
  const url=new URL(request.url),action=url.pathname.slice('/api/room/'.length);
  if(action==='stream')return presenceStream(request,db);
  if(request.method!=='POST')return failure('method',405);
  if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return failure('origin',403);
  const maxBytes=action==='signal'?16500:4096;
  if(Number(request.headers.get('content-length'))>maxBytes)return failure('too_large',413);
  let p={};try{const s=await request.text();if(s.length>maxBytes)return failure('too_large',413);p=JSON.parse(s);}catch{return failure('invalid',400);}
  if(!p||typeof p!=='object')return failure('invalid',400);
  const now=Date.now(),cut=now-activeFor;
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  if(action==='join'){
    const nickname=p.nickname===undefined?null:cleanNickname(p.nickname);
    if(nickname==='')return failure('nickname',400);
    const uid=crypto.randomUUID(),token=crypto.randomUUID()+crypto.randomUUID();
    const spawn=viewpoints[p.place]&&Object.hasOwn(viewpoints,p.place)?viewpoints[p.place]:viewpoints.hall;
    // A batch is one transaction. Concurrent admissions cannot claim the same slot.
    const slots=`WITH RECURSIVE numbers(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM numbers WHERE n<${capacitySQL})
      INSERT INTO gallery_visitors(slot,uid,token,seen,x,z,yaw,direct,nickname)
      SELECT n,?,?,?,?,?,?,?,? FROM numbers WHERE NOT EXISTS(SELECT 1 FROM gallery_visitors WHERE slot=n) AND (SELECT COUNT(*) FROM gallery_visitors)<${capacitySQL}
      ORDER BY n LIMIT 1 RETURNING slot`;
    const res=await db.batch([stmt('DELETE FROM gallery_visitors WHERE seen<=?',cut),
      stmt('DELETE FROM gallery_messages WHERE sent<?',now-maxMessageAge),
      stmt(slots,uid,token,now,spawn.x,spawn.z,spawn.yaw,p.direct===true?1:0,nickname),
      stmt('DELETE FROM gallery_closed_sessions WHERE until_ms<=?',now),stmt('DELETE FROM gallery_signals WHERE created<?',now-45000),
      stmt('SELECT '+capacitySQL+' AS capacity,(SELECT COUNT(*) FROM gallery_visitors) AS occupied,'+chatEnabledSQL+' AS chatEnabled')]);
    const {capacity,occupied,chatEnabled}=res.at(-1).results[0],slot=res[2].results[0]?.slot;
    if(!slot)return json({error:'full',capacity,occupied},409);
    return json({slot,uid,token,now,capacity,nickname:guestLabel(nickname,slot),chatEnabled:!!chatEnabled},201);
  }
  const token=request.headers.get('X-Gallery-Token')||p.token;
  if(typeof token!=='string'||token.length!==72)return failure('expired',401);
  async function expired(){
    const closed=await stmt('SELECT 1 AS ok FROM gallery_closed_sessions WHERE token=? AND until_ms>?',token,now).first();
    return closed?failure('removed',403):failure('expired',401);
  }
  if(action==='snow')return snowExchange(db,stmt,p,token,cut,now);
  if(action==='signal'){
    if(typeof p.to!=='string'||p.to.length!==36||!['offer','answer'].includes(p.kind)||typeof p.sdp!=='string'||p.sdp.length>13500||!p.sdp.includes('m=application'))return failure('invalid',400);
    const insert=stmt(`INSERT INTO gallery_signals(sender,recipient,created,kind,sdp)
      SELECT a.uid,b.uid,?,?,? FROM gallery_visitors a JOIN gallery_visitors b ON b.uid=?
      WHERE a.token=? AND a.uid<>b.uid AND a.direct=1 AND b.direct=1 AND a.seen>? AND b.seen>?
      AND (SELECT COUNT(*) FROM gallery_signals s WHERE s.sender=a.uid AND s.created>?)<16
      AND NOT EXISTS(SELECT 1 FROM gallery_signals s WHERE s.sender=a.uid AND s.recipient=b.uid AND s.kind=? AND s.created>?) RETURNING id`,
      now,p.kind,p.sdp,p.to,token,cut,cut,now-15000,p.kind,now-700);
    const out=await db.batch([stmt('DELETE FROM gallery_signals WHERE created<?',now-45000),insert]);
    return out[1].results.length?json({ok:true}):failure('signal_unavailable',409);
  }
  if(action==='leave'){
    const snow=p.snow&&snowInsert(stmt,p.snow,token,cut,now);
    const result=await db.batch([...(snow?[snow]:[]),stmt('DELETE FROM gallery_signals WHERE sender=(SELECT uid FROM gallery_visitors WHERE token=?) OR recipient=(SELECT uid FROM gallery_visitors WHERE token=?)',token,token),
      stmt('DELETE FROM gallery_visitors WHERE token=? AND seen>? RETURNING slot',token,cut)]);
    return result.at(-1).results.length?json({ok:true}):failure('expired',401);
  }
  if(action==='chat'){
    const self=await stmt('SELECT slot,uid,nickname,muted,'+chatEnabledSQL+' AS chatEnabled FROM gallery_visitors WHERE token=? AND seen>?',token,cut).first();
    if(!self)return expired();
    if(!self.chatEnabled)return failure('chat_disabled',403);
    if(self.muted)return failure('muted',403);
    const body=typeof p.body==='string'?p.body.trim():'';
    if(!body||[...body].length>180||typeof p.nonce!=='string'||!/^[a-zA-Z0-9-]{8,64}$/.test(p.nonce))return failure('invalid',400);
    const insert=stmt(`INSERT OR IGNORE INTO gallery_messages(uid,slot,nickname,nonce,sent,body)
      SELECT ?,?,?,?,?,? WHERE ${chatEnabledSQL}=1 AND EXISTS(SELECT 1 FROM gallery_visitors WHERE token=? AND seen>? AND muted=0)
      AND NOT EXISTS(SELECT 1 FROM gallery_messages WHERE uid=? AND sent>?)`,
      self.uid,self.slot,guestLabel(self.nickname,self.slot),p.nonce,now,body,token,cut,self.uid,now-700);
    const [,found,policy]=await db.batch([insert,stmt(publicMessages+' WHERE uid=? AND nonce=?',self.uid,p.nonce),stmt('SELECT '+chatEnabledSQL+' AS enabled'),
      stmt('UPDATE gallery_visitors SET seen=? WHERE token=?',now,token),
      stmt('DELETE FROM gallery_messages WHERE sent<? OR id <= (SELECT COALESCE(MAX(id),0)-160 FROM gallery_messages)',now-maxMessageAge)]);
    if(!policy.results[0].enabled)return failure('chat_disabled',403);
    return found.results[0]?json({message:found.results[0],now}):failure('slow',429);
  }
  if(action==='sit'){
    // Compatibility for already-open tabs using the old dedicated seat endpoint.
    if(!positionOK(p))return failure('position',400);
    const results=await db.batch([clearExpiredSeats(stmt,cut),applyPosture(stmt,token,now,cut,{...p,kind:'sit'},null),
      stmt('SELECT posture,seat,x,z,yaw FROM gallery_visitors WHERE token=? AND seen>?',token,cut)]);
    const assigned=results.at(-1).results[0];return assigned?json(assigned):failure('expired',401);
  }
  if(action!=='sync')return failure('unknown',404);
  const updates=[],intent=p.postureChange,pose=p.pose;
  if(typeof p.direct==='boolean')updates.push(stmt('UPDATE gallery_visitors SET direct=? WHERE token=? AND seen>?',p.direct?1:0,token,cut));
  if(intent!=null){
    if(!Number.isSafeInteger(intent.revision)||intent.revision<=0||!['sit','stand'].includes(intent.kind)||
        !positionOK(intent)||!validYaw(intent.yaw))return failure('position',400);
    if(intent.kind==='sit')updates.push(clearExpiredSeats(stmt,cut));
    updates.push(applyPosture(stmt,token,now,cut,intent,intent.revision));
  }else if(p.stand===true){
    updates.push(stmt("UPDATE gallery_visitors SET posture='stand',seat=NULL,posture_rev=posture_rev+1 WHERE token=? AND seen>?",token,cut));
  }
  if(pose&&xy(pose)&&validYaw(pose.yaw)){
    const free=positionOK(pose)?1:0,rev=Number.isSafeInteger(p.postureRevision)?p.postureRevision:null;
    updates.push(stmt(`UPDATE gallery_visitors SET seen=?,
      x=CASE WHEN posture='stand' AND ? THEN ? ELSE x END,z=CASE WHEN posture='stand' AND ? THEN ? ELSE z END,
      height=CASE WHEN posture='stand' AND ? THEN ? ELSE height END,
      yaw=CASE WHEN ? THEN yaw ELSE ? END,walking=CASE WHEN posture='stand' THEN ? ELSE 0 END,
      wave=CASE WHEN ? THEN ? ELSE wave END,jump=CASE WHEN posture='stand' AND ? THEN ? ELSE jump END
      WHERE token=? AND seen>? AND (? IS NULL OR posture_rev=?)`,
      now,free,pose.x,free,pose.z,free,withinHeight(pose)?pose.height:null,intent?.kind==='sit'?1:0,pose.yaw,free&&pose.walking?1:0,
      pose.wave===true?1:0,now,pose.jump===true?1:0,now,token,cut,rev,rev));
  }else if(p.heartbeat!==false){
    updates.push(stmt('UPDATE gallery_visitors SET seen=? WHERE token=? AND seen>? AND seen<?',now,token,cut,now-10000));
  }
  const cursor=Number.isSafeInteger(p.after)?Math.max(0,p.after):0;
  // One D1 round trip handles posture, pose and the authoritative view of this room.
  // Clients with a healthy movement stream need only their own acknowledgement between roster refreshes.
  if(p.compact===true){
    const rows=await db.batch([...updates,stmt('SELECT posture_rev AS revision,posture,seat,x,z,yaw,'+chatEnabledSQL+' AS chatEnabled FROM gallery_visitors WHERE token=? AND seen>?',token,cut)]);
    const posture=rows.at(-1).results[0];return posture?json({posture,now,compact:true,chatEnabled:!!posture.chatEnabled}):expired();
  }
  const queries=[...updates,stmt(selectVisitors,token,cut),stmt(publicMessages+' WHERE id>? AND sent>? ORDER BY id DESC LIMIT 50',cursor,now-maxMessageAge)];
  const wants=p.wantSignals===true;
  if(wants)queries.push(stmt(`SELECT id,sender,kind,sdp FROM gallery_signals WHERE recipient=(SELECT uid FROM gallery_visitors WHERE token=? AND seen>?)
    AND id>? AND created>? ORDER BY id LIMIT 20`,token,cut,Number.isSafeInteger(p.afterSignal)?p.afterSignal:0,now-45000));
  const result=await db.batch(queries),visitors=result[updates.length].results,own=visitors.find(v=>v.ownRevision!=null);
  if(!own)return expired();
  const posture={revision:own.ownRevision,posture:own.posture,seat:own.seat,x:own.x,z:own.z,yaw:own.yaw};
  const capacity=own.roomCapacity,chatEnabled=!!own.chatEnabled;
  for(const visitor of visitors){delete visitor.ownRevision;delete visitor.roomCapacity;delete visitor.chatEnabled;}
  return json({peers:visitors,posture,capacity,chatEnabled,messages:result[updates.length+1].results.reverse(),...(wants?{signals:result.at(-1).results}:{}),now});
}
