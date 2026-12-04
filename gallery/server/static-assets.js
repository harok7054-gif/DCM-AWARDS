import {audioByteRange} from './audio.js';
// Versioned scripts are reusable until the next release. HTML is the uncached entry point.
export async function staticAssetReply(request,url,{type,size,digest},read){
  const html=type.startsWith('text/html'),audio=type.startsWith('audio/'),tag='"'+digest+'"';
  const versioned=url.pathname!=='/daylight.js'&&url.searchParams.get('rev')==='dcm91'&&/\.(?:css|js)$/.test(url.pathname);
  const headers={'content-type':type,'x-content-type-options':'nosniff','cache-control':html?'private, no-store':versioned?'public, max-age=31536000, immutable':'private, no-cache'};
  if(!html){
    headers.etag=tag;
    if((request.headers.get('if-none-match')||'').split(',').some(v=>v.trim()==='*'||v.trim().replace(/^W\//,'')===tag))return new Response(null,{status:304,headers});
  }
  if(audio)headers['accept-ranges']='bytes';
  const range=audio&&request.method==='GET'&&request.headers.get('range');
  if(range&&(!request.headers.get('if-range')||request.headers.get('if-range')===tag)){
    const span=audioByteRange(range,size);
    if(!span)return new Response(null,{status:416,headers:{...headers,'content-range':'bytes */'+size}});
    const {offset,length}=span;
    return new Response((await read()).subarray(offset,offset+length),{status:206,headers:{...headers,'content-length':String(length),'content-range':'bytes '+offset+'-'+(offset+length-1)+'/'+size}});
  }
  headers['content-length']=String(size);
  return new Response(request.method==='HEAD'?null:await read(),{headers});
}
