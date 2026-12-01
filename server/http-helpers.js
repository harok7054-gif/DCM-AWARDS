export const managementJSON=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff',...extra}});
export const managementError=(code,status)=>managementJSON({error:code},status);
export async function limitedBytes(req,limit){
  if(Number(req.headers.get('content-length'))>limit)throw Error('too_large');
  const reader=req.body?.getReader(),parts=[];let total=0;
  if(reader)try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('too_large');}parts.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(total);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length;}return bytes;
}
