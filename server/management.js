import {defaultContent,cleanContent,exhibitForVisitors,mediaURL} from '../web/content-model.js';
import {placeName} from '../web/layout.js';
const managementJSON=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...extra}});
const managementError=(code,status)=>managementJSON({error:code},status);
export const mediaMax=650*1024;
async function limitedBytes(req,limit){
  if(Number(req.headers.get('content-length'))>limit)throw Error('too_large');
  const reader=req.body?.getReader(),parts=[];let total=0;
  if(reader)try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('too_large');}parts.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(total);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length;}return bytes;
}
function ownerAccess(req,env){
  const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase(),id=req.headers.get('oai-authenticated-user-id');
  return !!(id&&email&&env.GALLERY_OWNER_EMAIL&&email===env.GALLERY_OWNER_EMAIL.trim().toLowerCase());
}
async function currentRecord(db,catalog){
  const row=await db.prepare('SELECT version,updated,body FROM gallery_content WHERE id=1').first();
  return row?{version:row.version,updated:row.updated,content:JSON.parse(row.body)}:{version:0,updated:0,content:defaultContent(catalog)};
}
export async function managementRequest(req,env,catalog){
  const url=new URL(req.url),path=url.pathname,db=env.DB,method=req.method;
  if(mediaURL.test(path)){
    if(!['GET','HEAD'].includes(method))return managementError('method',405);
    const key=path.slice('/api/media/'.length),object=method==='HEAD'?await env.MEDIA.head(key):await env.MEDIA.get(key);
    if(!object)return managementError('missing',404);
    return new Response(method==='HEAD'?null:object.body,{headers:{'content-type':'image/webp','content-length':String(object.size),'cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff'}});
  }
  if(path==='/api/exhibit'&&method==='GET'){
    const snap=await currentRecord(db,catalog),etag='"exhibit-'+snap.version+'"';
    const headers={'etag':etag,'cache-control':'no-cache'};
    if(req.headers.get('if-none-match')===etag)return new Response(null,{status:304,headers});
    return managementJSON({version:snap.version,...exhibitForVisitors(snap.content)},200,headers);
  }
  if(!path.startsWith('/api/admin/'))return managementError('missing',404);
  if(!ownerAccess(req,env))return managementError(req.headers.get('oai-authenticated-user-id')?'forbidden':'login',req.headers.get('oai-authenticated-user-id')?403:401);
  if(!['GET','HEAD'].includes(method)&&req.headers.get('origin')!==url.origin)return managementError('origin',403);
  const now=Date.now(),cut=now-65000,stmt=(sql,...a)=>db.prepare(sql).bind(...a);
  if(path==='/api/admin/state'&&method==='GET'){
    const [snap,history]=await Promise.all([currentRecord(db,catalog),stmt('SELECT happened,action,detail FROM gallery_changes ORDER BY id DESC LIMIT 20').all()]);
    return managementJSON({...snap,history:history.results});
  }
  if(path==='/api/admin/content'&&method==='PUT'){
    const body=JSON.parse(new TextDecoder().decode(await limitedBytes(req,64000)));
    if(!body||!Number.isSafeInteger(body.version)||body.version<0)return managementError('invalid_content',400);
    const data=cleanContent(body.content,catalog);
    const images=[...new Set([...data.works.map(w=>w.image),...Object.values(data.garden.zones).map(z=>z.image)].filter(s=>mediaURL.test(s)))];
    if((await Promise.all(images.map(s=>env.MEDIA.head(s.slice(11))))).some(v=>!v))return managementError('missing_image',400);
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
    await env.MEDIA.put(key,b,{httpMetadata:{contentType:'image/webp'}});return managementJSON({image:'/api/media/'+key},201);
  }
  if(path==='/api/admin/visitors'&&method==='GET'){
    const [visitors,snap]=await Promise.all([stmt('SELECT uid,slot,x,z,posture,muted,seen FROM gallery_visitors WHERE seen>? ORDER BY slot',cut).all(),currentRecord(db,catalog)]);
    return managementJSON({now,visitors:visitors.results.map(v=>({uid:v.uid,slot:v.slot,place:placeName(v.x,v.z,snap.content.garden),muted:!!v.muted,seen:v.seen}))});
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
  catch(e){if(e instanceof SyntaxError||e.message==='invalid_content')return managementError('invalid_content',400);if(e.message==='too_large')return managementError('too_large',413);return managementError('unavailable',503);}
}
