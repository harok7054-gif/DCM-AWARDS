import {managementJSON,managementError} from './http-helpers.js';
import {FOOTPRINT_LIFETIME_MS,footprintBatchSize} from '../web/snow-time.js';
import {isInPark} from '../web/layout.js';

// One write per group of steps. A retry of the same visitor sequence is idempotent.
export function snowInsert(stmt,packet,token,cut,now){
  if(!Number.isSafeInteger(packet?.sequence)||packet.sequence<1||!Array.isArray(packet.steps)||
     packet.steps.length<1||packet.steps.length>footprintBatchSize)return null;
  const steps=[];
  for(const step of packet.steps){
    if(!Array.isArray(step)||step.length!==5)return null;
    const [x,z,yaw,side,time]=step;
    if(!isInPark(x,z)||!Number.isFinite(yaw)||Math.abs(yaw)>3.15||(side!==1&&side!==-1)||!Number.isSafeInteger(time))return null;
    if(time>now-FOOTPRINT_LIFETIME_MS)steps.push([x,z,yaw,side,Math.min(time,now)]);
  }
  if(!steps.length)return null;
  const xs=steps.map(s=>s[0]),zs=steps.map(s=>s[1]);
  return stmt(`INSERT OR IGNORE INTO gallery_snow_tracks(uid,sequence,created,min_x,max_x,min_z,max_z,steps)
    SELECT v.uid,?,?,?,?,?,?,? FROM gallery_visitors v WHERE token=? AND seen>?
    AND (SELECT COUNT(*) FROM gallery_snow_tracks s WHERE s.uid=v.uid AND s.created>?)<12`,
    packet.sequence,now,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),JSON.stringify(steps),token,cut,now-6000);
}
export async function snowExchange(db,stmt,p,token,cut,now){
  if(!isInPark(p.x,p.z)||!Number.isSafeInteger(p.after)||p.after<0)return managementError('invalid',400);
  const writes=[];
  if(p.packet){
    const insert=snowInsert(stmt,p.packet,token,cut,now);if(insert)writes.push(insert);
  }
  if(writes.length||p.after===0)writes.push(stmt('DELETE FROM gallery_snow_tracks WHERE created<=?',now-FOOTPRINT_LIFETIME_MS));
  const radius=32;
  const result=await db.batch([...writes,stmt('SELECT 1 AS active FROM gallery_visitors WHERE token=? AND seen>?',token,cut),
    stmt(`SELECT id,steps FROM gallery_snow_tracks WHERE id>? AND created>? AND max_x>=? AND min_x<=? AND max_z>=? AND min_z<=?
       ORDER BY id LIMIT 65`,p.after,now-FOOTPRINT_LIFETIME_MS,p.x-radius,p.x+radius,p.z-radius,p.z+radius)]);
  if(!result.at(-2).results.length)return managementError('expired',401);
  const rows=result.at(-1).results;
  const page=rows.slice(0,64);
  return managementJSON({after:page.at(-1)?.id??p.after,more:rows.length>64,
    steps:page.flatMap(row=>JSON.parse(row.steps)).filter(s=>s[4]>now-FOOTPRINT_LIFETIME_MS)});
}
