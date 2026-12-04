import {roomChatPolicy} from './chat-policy.js';
import {manageAwards,publicAwards} from './awards.js';
import {roomConfiguration,capacitySQL} from './capacity.js';
import {defaultContent,cleanContent,exhibitForVisitors,mediaURL} from '../web/content-model.js';
import {placeName} from '../web/layout.js';
import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
import {adminAccess,readAdminConfig} from './admin-auth.js';
import {serveAudio,uploadAudio,audioObjectKey} from './audio.js';
export const mediaMax=650*1024;
export const contentMax=768*1024;
async function currentRecord(db,catalog){
  const row=await db.prepare('SELECT version,updated,body FROM gallery_content WHERE id=1').first();
  return row?{version:row.version,updated:row.updated,content:cleanContent(JSON.parse(row.body),catalog)}:{version:0,updated:0,content:defaultContent(catalog)};
}
export async function managementRequest(req,env,catalog){
  const url=new URL(req.url),path=url.pathname,db=env.DB,method=req.method;
  if(path==='/api/health'&&method==='GET'){
    if(!readAdminConfig(env))return managementError('unavailable',503);
    const schema=db.prepare(`SELECT (SELECT id FROM gallery_content LIMIT 1) AS edition,
      (SELECT 1 FROM gallery_admin_sessions LIMIT 1) AS sessions,(SELECT 1 FROM gallery_login_limits LIMIT 1) AS limits,
      (SELECT 1 FROM gallery_media_index LIMIT 1) AS media, (SELECT 1 FROM award_rounds LIMIT 1) AS awards,
      (SELECT 1 FROM award_batches LIMIT 1) AS batches,(SELECT 1 FROM award_ballots LIMIT 1) AS ballots,(SELECT 1 FROM gallery_room_config LIMIT 1) AS room_config,(SELECT enabled FROM gallery_chat_policy LIMIT 1) AS chat,(SELECT id FROM gallery_snow_tracks LIMIT 1) AS snow,(SELECT nickname FROM gallery_visitors LIMIT 1) AS names`);
    await Promise.all([schema.first(),env.MEDIA.head('gallery-readiness')]);
    return managementJSON({status:'ok',release:9,version:'9.1.0'});
  }
  if(path.startsWith('/api/audio/'))return serveAudio(req,env,path);
  if(mediaURL.test(path)){
    if(!['GET','HEAD'].includes(method))return managementError('method',405);
    const key=path.slice('/api/media/'.length),object=method==='HEAD'?await env.MEDIA.head(key):await env.MEDIA.get(key);
    if(!object)return managementError('missing',404);
    return new Response(method==='HEAD'?null:object.body,{headers:{'content-type':'image/webp','content-length':String(object.size),'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'}});
  }
  if(path==='/api/exhibit'&&method==='GET'){
    const version=(await db.prepare('SELECT version FROM gallery_content WHERE id=1').first())?.version??0;
    const etag='"exhibit9-'+version+'"';
    const headers={'etag':etag,'cache-control':'no-cache'};
    if(req.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
    const snap=await currentRecord(db,catalog);headers.etag='"exhibit9-'+snap.version+'"';
    return managementJSON({version:snap.version,...exhibitForVisitors(snap.content)},200,headers);
  }
  if(path==='/api/awards'||path.startsWith('/api/awards/'))return publicAwards(req,db,path);
  if(!path.startsWith('/api/admin/'))return managementError('missing',404);
  const denial=await adminAccess(req,env,path);if(denial)return denial;
  if(path==='/api/admin/awards'||path.startsWith('/api/admin/awards/'))return manageAwards(req,db,path,()=>currentRecord(db,catalog));
  if(path==='/api/admin/chat-policy')return roomChatPolicy(req,db);
  if(path==='/api/admin/capacity')return roomConfiguration(req,db);
  if(path==='/api/admin/audio'&&method==='POST')return uploadAudio(req,env);
  const now=Date.now(),cut=now-65000,stmt=(sql,...a)=>db.prepare(sql).bind(...a);
  if(path==='/api/admin/state'&&method==='GET'){
    const [snap,history]=await Promise.all([currentRecord(db,catalog),stmt('SELECT happened,action,detail FROM gallery_changes ORDER BY id DESC LIMIT 20').all()]);
    return managementJSON({...snap,history:history.results});
  }
  if(path==='/api/admin/content'&&method==='PUT'){
    const body=JSON.parse(new TextDecoder().decode(await limitedBytes(req,contentMax)));
    if(!body||!Number.isSafeInteger(body.version)||body.version<0)return managementError('invalid_content',400);
    const input=body.content;
    // Older open editors may still publish the previous edition shape.
    if(input&&typeof input==='object'){
      const absent=['readings','concert','districtNews','nicknames'].filter(k=>!Object.hasOwn(input,k));
      if(absent.length){const previous=(await currentRecord(db,catalog)).content;for(const k of absent)input[k]=previous[k];}
    }
    const data=cleanContent(input,catalog);
    const images=[...new Set([...data.works.map(w=>w.image),...Object.values(data.garden.zones).map(z=>z.image)].filter(s=>mediaURL.test(s)))];
    const urls=[...new Set([...images,...data.music.tracks.map(t=>t.url),...(data.concert.audio?[data.concert.audio]:[])])];
    if(urls.length){
      const known=await stmt('SELECT url FROM gallery_media_index WHERE url IN ('+urls.map(()=>'?').join(',')+')',...urls).all();
      const present=new Set(known.results.map(row=>row.url));
      for(const u of urls.filter(url=>!present.has(url))){
        const key=mediaURL.test(u)?u.slice(11):audioObjectKey(u);
        if(!await env.MEDIA.head(key))return managementError(mediaURL.test(u)?'missing_image':'missing_audio',400);
        await stmt('INSERT OR IGNORE INTO gallery_media_index(url) VALUES(?)',u).run();
      }
    }
    const op=crypto.randomUUID(),next=body.version+1;
    const result=await db.batch([stmt(`INSERT INTO gallery_content(id,version,body,updated,operation)
      SELECT 1,?,?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM gallery_content WHERE id=1 AND version=?)
      ON CONFLICT(id) DO UPDATE SET version=excluded.version,body=excluded.body,updated=excluded.updated,operation=excluded.operation
      WHERE gallery_content.version=? RETURNING version`,next,JSON.stringify(data),now,op,body.version,body.version,body.version),
      stmt("INSERT INTO gallery_changes(happened,action,detail) SELECT ?,'content',? WHERE EXISTS(SELECT 1 FROM gallery_content WHERE operation=?)",now,'v'+next,op)]);
    return result[0].results.length?managementJSON({version:next,updated:now}):managementError('conflict',409);
  }
  if(path==='/api/admin/media'&&method==='POST'){
    const b=await limitedBytes(req,mediaMax),tag=(at,n)=>String.fromCharCode(...b.subarray(at,at+n));
    if(req.headers.get('content-type')!=='image/webp'||b.length<30||tag(0,4)!=='RIFF'||tag(8,4)!=='WEBP'||!['VP8 ','VP8L','VP8X'].includes(tag(12,4))||new DataView(b.buffer).getUint32(4,true)!==b.length-8)return managementError('image_format',400);
    // A still WebP must include an actual, bounded VP8 or VP8L image frame.
    const view=new DataView(b.buffer,b.byteOffset,b.byteLength);let width=0,height=0;
    for(let off=12;off+8<=b.length;){
      const name=tag(off,4),size=view.getUint32(off+4,true),at=off+8;
      if(at+size>b.length||name==='ANIM'||name==='ANMF')return managementError('image_format',400);
      if(name==='VP8 '&&size>=10&&b[at+3]===157&&b[at+4]===1&&b[at+5]===42){
        width=view.getUint16(at+6,true)&16383;height=view.getUint16(at+8,true)&16383;
      }else if(name==='VP8L'&&size>=5&&b[at]===47){
        const dims=view.getUint32(at+1,true);width=1+(dims&16383);height=1+((dims>>>14)&16383);
      }
      off=at+size+(size%2);
    }
    if(!width||!height||width>4096||height>4096)return managementError('image_format',400);
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b)),key=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('');
    await env.MEDIA.put(key,b,{httpMetadata:{contentType:'image/webp'}});await stmt('INSERT OR IGNORE INTO gallery_media_index(url) VALUES(?)','/api/media/'+key).run();return managementJSON({image:'/api/media/'+key},201);
  }
  if(path==='/api/admin/visitors'&&method==='GET'){
    const [visitors,snap,room]=await Promise.all([stmt('SELECT uid,slot,nickname,x,z,posture,muted,seen FROM gallery_visitors WHERE seen>? ORDER BY slot',cut).all(),currentRecord(db,catalog),db.prepare('SELECT '+capacitySQL+' AS capacity').first()]);
    return managementJSON({now,capacity:room.capacity,visitors:visitors.results.map(v=>({uid:v.uid,slot:v.slot,nickname:v.nickname,place:placeName(v.x,v.z,snap.content.garden),muted:!!v.muted,seen:v.seen}))});
  }
  if(path.startsWith('/api/admin/visitors/')&&method==='POST'){
    const uid=path.slice('/api/admin/visitors/'.length),b=JSON.parse(new TextDecoder().decode(await limitedBytes(req,1000)));
    if(!b||!/^[a-f0-9-]{36}$/.test(uid)||!['mute','unmute','end'].includes(b.action))return managementError('invalid',400);
    const where=' FROM gallery_visitors WHERE uid=? AND seen>?';
    const audit=stmt("INSERT INTO gallery_changes(happened,action,detail) SELECT ?,?,'관람객 '||slot"+where,now,b.action,uid,cut);
    const result=b.action==='end'?await db.batch([audit,stmt('INSERT OR REPLACE INTO gallery_closed_sessions(token,until_ms) SELECT token,?'+where,now+600000,uid,cut),stmt('DELETE'+where+' RETURNING uid',uid,cut)]):
      await db.batch([audit,stmt('UPDATE gallery_visitors SET muted=? WHERE uid=? AND seen>? RETURNING uid',b.action==='mute'?1:0,uid,cut)]);
    return result.at(-1).results.length?managementJSON({ok:true}):managementError('gone',404);
  }
  return managementError('missing',404);
}
export async function safeManagement(req,env,catalog){
  try{return await managementRequest(req,env,catalog);}
  catch(e){if(e.message==='nickname_pool')return managementError('nickname_pool',400);if(e.awardStatus)return managementError(e.message,e.awardStatus);if(e instanceof SyntaxError||e.message==='invalid_content')return managementError('invalid_content',400);if(e.message==='too_large')return managementError('too_large',413);return managementError('unavailable',503);}
}
