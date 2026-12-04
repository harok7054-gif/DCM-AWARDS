import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
export const chatEnabledSQL='COALESCE((SELECT enabled FROM gallery_chat_policy WHERE id=1),1)';
export async function roomChatPolicy(req,db){
  const state='SELECT '+chatEnabledSQL+' AS enabled,COALESCE((SELECT revision FROM gallery_chat_policy WHERE id=1),0) AS revision';
  if(req.method==='GET'){
    const row=await db.prepare(state).first();return managementJSON({enabled:!!row.enabled,revision:row.revision});
  }
  if(req.method!=='PUT')return managementError('method',405);
  const data=JSON.parse(new TextDecoder().decode(await limitedBytes(req,1000)));
  if(typeof data?.enabled!=='boolean'||!Number.isSafeInteger(data.revision)||data.revision<0)return managementError('invalid',400);
  const update=db.prepare(`INSERT INTO gallery_chat_policy(id,enabled,revision)
    SELECT 1,?,? WHERE COALESCE((SELECT revision FROM gallery_chat_policy WHERE id=1),0)=?
    ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,revision=excluded.revision RETURNING revision`)
    .bind(Number(data.enabled),data.revision+1,data.revision);
  const log=db.prepare("INSERT INTO gallery_changes(happened,action,detail) SELECT ?,'room_chat',? WHERE changes()=1")
    .bind(Date.now(),data.enabled?'채팅 켜기':'채팅 끄기');
  const [saved]=await db.batch([update,log]);
  return saved.results.length?managementJSON({enabled:data.enabled,revision:data.revision+1}):managementError('conflict',409);
}
