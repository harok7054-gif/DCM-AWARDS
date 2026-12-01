// The build injects the asset index and archive recipe above this handler.
function decode64(s){const raw=atob(s),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;}
export default {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/room/')){
    try{return await roomRequest(request,env.DB);}catch{return new Response(JSON.stringify({error:'unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});}
  }
  const head=request.method==='HEAD';
  if(!head&&request.method!=='GET')return new Response(null,{status:405});
  if(path==='/downloads/DCM_Awards_Demo.zip'){
    const parts=head?null:ZIP_PARTS.map(piece=>decode64(piece.ref?FILES[piece.ref][1]:piece.data));
    return new Response(head?null:new Blob(parts),{headers:{'content-type':'application/zip','content-length':String(ZIP_SIZE),'content-disposition':'attachment; filename="DCM_Awards_Demo.zip"','cache-control':'private, no-cache'}});
  }
  const asset=FILES[path==='/'?'/index.html':path];
  if(!Array.isArray(asset))return new Response('Not found',{status:404});
  return new Response(head?null:decode64(asset[1]),{headers:{'content-type':asset[0],'content-length':String(asset[2]),'cache-control':'private, no-cache','x-content-type-options':'nosniff'}});
}};

