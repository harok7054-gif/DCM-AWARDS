import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
import {audioURL} from '../web/content-model.js';
export const audioMax=16*1024*1024;
const audioTypes={mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav'};
export function audioObjectKey(url){return 'audio-'+url.slice('/api/audio/'.length);}
function audioFormat(b){
  const tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
  if(b.length<32)return '';
  if(tag(0,4)==='RIFF'&&tag(8,4)==='WAVE'){
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let fmt=false,data=false;
    if(v.getUint32(4,true)+8!==b.length)return '';
    for(let off=12;off+8<=b.length;){const n=v.getUint32(off+4,true),at=off+8;if(at+n>b.length)return '';
      if(tag(off,4)==='fmt '&&n>=16)fmt=[1,3,65534].includes(v.getUint16(at,true))&&v.getUint16(at+2,true)>0;
      if(tag(off,4)==='data'&&n>0)data=true;off=at+n+(n%2);}
    return fmt&&data?'wav':'';
  }
  if(tag(0,4)==='OggS'&&b[4]===0){const start=27+b[26];return (tag(start,8)==='OpusHead'||tag(start,7)==='\x01vorbis')?'ogg':'';}
  let pos=0;
  if(tag(0,3)==='ID3'){
    if(b[3]<2||b[3]>4||b.subarray(6,10).some(x=>x>=128))return '';
    pos=10+(((b[6]*128+b[7])*128+b[8])*128+b[9])+((b[3]===4&&(b[5]&16))?10:0);
  }
  return pos+4<b.length&&b[pos]===255&&(b[pos+1]&224)===224&&(b[pos+1]&6)!==0&&(b[pos+1]&24)!==8&&(b[pos+2]&240)!==240&&(b[pos+2]&12)!==12?'mp3':'';
}
export async function uploadAudio(req,env){
  const bytes=await limitedBytes(req,audioMax),ext=audioFormat(bytes);if(!ext)return managementError('audio_format',400);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),key=Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('');
  const url='/api/audio/'+key+'.'+ext;
  await env.MEDIA.put(audioObjectKey(url),bytes,{httpMetadata:{contentType:audioTypes[ext]}});
  await env.DB.prepare('INSERT OR IGNORE INTO gallery_media_index(url) VALUES(?)').bind(url).run();
  return managementJSON({url},201);
}
export function audioByteRange(header,size){
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!match||(!match[1]&&!match[2])||!size)return null;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),size-1):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return null;
  return {offset:start,length:end-start+1};
}
export async function serveAudio(req,env,path){
  if(!audioURL.test(path))return managementError('missing',404);
  if(!['GET','HEAD'].includes(req.method))return managementError('method',405);
  const key=audioObjectKey(path),meta=await env.MEDIA.head(key);if(!meta)return managementError('missing',404);
  const size=meta.size,headers={'Content-Type':audioTypes[path.split('.').at(-1)],'Accept-Ranges':'bytes',
    'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'};
  let range,status=200;
  const h=req.headers.get('range');
  if(h&&req.method==='GET'){
    range=audioByteRange(h,size);
    if(!range)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+size}});
    const a=range.offset,b=a+range.length-1;
    status=206;headers['Content-Range']='bytes '+a+'-'+b+'/'+size;
  }
  headers['Content-Length']=String(range?.length??size);
  if(req.method==='HEAD')return new Response(null,{headers});
  const obj=await env.MEDIA.get(key,range?{range}:undefined);
  if(!obj)return managementError('missing',404);return new Response(obj.body,{status,headers});
}
