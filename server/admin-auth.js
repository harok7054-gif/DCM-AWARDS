import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
const adminSessionHours=8,loginWindow=600000;
const authHex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const authUnhex=s=>Uint8Array.from(s.match(/../g),h=>parseInt(h,16));
async function authDigest(s){return authHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));}
export function readAdminConfig(env){
  try{
    const c=JSON.parse(env.GALLERY_ADMIN_AUTH);
    if(c?.v===1&&typeof c.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(c.id)&&[c.pepper,c.hash].every(t=>typeof t==='string'&&/^[0-9a-f]{64}$/.test(t))&&/^[0-9a-f]{32}$/.test(c.salt))return c;
  }catch{}
  return null;
}
async function matchesPassword(c,id,password){
  const keyed=await crypto.subtle.importKey('raw',authUnhex(c.pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const material=await crypto.subtle.sign('HMAC',keyed,new TextEncoder().encode(password));
  const key=await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
  const hash=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:authUnhex(c.salt)},key,256));
  const want=authUnhex(c.hash);let diff=0;for(let i=0;i<want.length;i++)diff|=hash[i]^want[i];
  return diff===0&&id===c.id;
}
function sessionCookie(req,value,age){
  return 'dcm_gallery_session='+value+'; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age='+age+(new URL(req.url).protocol==='https:'?'; Secure':'');
}
async function currentSession(req,c){
  const raw=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('dcm_gallery_session='))?.split('=')[1];
  if(!raw||!/^[0-9a-f]{64}$/.test(raw))return null;
  return authDigest(c.hash+':'+raw);
}
export async function adminAccess(req,env,path){
  const url=new URL(req.url),db=env.DB,now=Date.now();
  if(!['GET','HEAD'].includes(req.method)&&req.headers.get('origin')!==url.origin)return managementError('origin',403);
  const c=readAdminConfig(env);
  if(!c)return managementError('admin_setup',503);
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  if(path==='/api/admin/login'&&req.method==='POST'){
    const reqBody=JSON.parse(new TextDecoder().decode(await limitedBytes(req,1800)));
    if(typeof reqBody?.id!=='string'||typeof reqBody.password!=='string'||reqBody.id.length>64||reqBody.password.length>256)return managementError('credentials',401);
    const ip=env.LOCAL_CLIENT_IP||req.headers.get('cf-connecting-ip')||'shared';
    const scopes=['server',await authDigest(c.pepper+':'+ip)],end=(Math.floor(now/loginWindow)+1)*loginWindow;
    const counts=await db.batch([stmt('DELETE FROM gallery_login_limits WHERE expiry<=?',now),...scopes.map(k=>stmt(
      'INSERT INTO gallery_login_limits(scope,expiry,attempts) VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET attempts=attempts+1 RETURNING attempts',k,end))]);
    if(counts[1].results[0].attempts>120||counts[2].results[0].attempts>8)return managementJSON({error:'wait'},429,{'Retry-After':String(Math.ceil((end-now)/1000))});
    if(!await matchesPassword(c,reqBody.id,reqBody.password))return managementError('credentials',401);
    const raw=authHex(crypto.getRandomValues(new Uint8Array(32))),seconds=adminSessionHours*3600;
    await db.batch([stmt('DELETE FROM gallery_admin_sessions WHERE expiry<=?',now),stmt('INSERT INTO gallery_admin_sessions(digest,expiry) VALUES(?,?)',await authDigest(c.hash+':'+raw),now+seconds*1000),
      ...scopes.map(k=>stmt('UPDATE gallery_login_limits SET attempts=max(0,attempts-1) WHERE scope=? AND expiry=?',k,end))]);
    return managementJSON({authenticated:true},200,{'Set-Cookie':sessionCookie(req,raw,seconds)});
  }
  const digest=await currentSession(req,c);
  if(path==='/api/admin/logout'&&req.method==='POST'){
    if(digest)await stmt('DELETE FROM gallery_admin_sessions WHERE digest=?',digest).run();
    return managementJSON({authenticated:false},200,{'Set-Cookie':sessionCookie(req,'',0)});
  }
  if(!digest||!await stmt('SELECT 1 AS active FROM gallery_admin_sessions WHERE digest=? AND expiry>?',digest,now).first())return managementError('login',401);
  return null;
}
