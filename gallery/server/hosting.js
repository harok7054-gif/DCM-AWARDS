// The build injects the asset index and archive recipe above this handler.
let sourceArchive;
function decode64(s){if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);const raw=atob(s),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;}
export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/room/')){
    try{return await roomRequest(request,env.DB);}catch{return new Response(JSON.stringify({error:'unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});}
  }
  if(path.startsWith('/api/'))return safeManagement(request,env,BUNDLED_CATALOG);
  const head=request.method==='HEAD';
  if(!head&&request.method!=='GET')return new Response(null,{status:405});
  if(path==='/downloads/DCM_Awards_Demo.zip'){
    if(!head&&!sourceArchive)sourceArchive=new Blob(ZIP_PARTS.map(piece=>decode64(piece.ref?FILES[piece.ref][1]:piece.data)));
    return new Response(head?null:sourceArchive,{headers:{'content-type':'application/zip','content-length':String(ZIP_SIZE),'content-disposition':'attachment; filename="DCM_Awards_Park_v7.zip"','cache-control':'private, no-cache','x-content-type-options':'nosniff'}});
  }
  const asset=FILES[path==='/'?'/index.html':['/admin','/guide','/awards'].includes(path)?path+'.html':path];
  if(!Array.isArray(asset))return new Response('Not found',{status:404});
  return new Response(head?null:decode64(asset[1]),{headers:{'content-type':asset[0],'content-length':String(asset[2]),'cache-control':asset[0].startsWith('text/html')?'private, no-store':'private, no-cache','x-content-type-options':'nosniff'}});
}};

