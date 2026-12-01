import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
export const capacitySQL='COALESCE((SELECT capacity FROM gallery_room_config WHERE id=1),60)';
export const capacityStateSQL='SELECT '+capacitySQL+' AS capacity, COALESCE((SELECT revision FROM gallery_room_config WHERE id=1),0) AS revision';
export async function roomConfiguration(req,db){
  if(req.method==='GET')return managementJSON(await db.prepare(capacityStateSQL).first());
  if(req.method!=='PUT')return managementError('method',405);
  const data=JSON.parse(new TextDecoder().decode(await limitedBytes(req,1000)));
  if(!Number.isInteger(data?.capacity)||data.capacity<30||data.capacity>120||!Number.isSafeInteger(data.revision)||data.revision<0)return managementError('room_limit',400);
  const stamp=Date.now(),revision=data.revision+1;
  const res=await db.batch([db.prepare(`INSERT INTO gallery_room_config(id,capacity,revision)
    SELECT 1,?,? WHERE COALESCE((SELECT revision FROM gallery_room_config WHERE id=1),0)=?
    ON CONFLICT(id) DO UPDATE SET capacity=excluded.capacity,revision=excluded.revision RETURNING revision`).bind(data.capacity,revision,data.revision),
    db.prepare("INSERT INTO gallery_changes(happened,action,detail) SELECT ?,'capacity',? WHERE changes()=1").bind(stamp,data.capacity+'명')]);
  return res[0].results.length?managementJSON({capacity:data.capacity,revision}):managementError('conflict',409);
}
