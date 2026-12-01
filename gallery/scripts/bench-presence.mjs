// One publisher and two readers observe identical positions in the same temporary room.
// This measures time to receipt after a motion submission. It excludes Internet and rendering time.
import {openDatabase} from '../server/local.mjs';
import {roomRequest} from '../server/room.js';
import {setTimeout as sleep} from 'node:timers/promises';
const db=await openDatabase(),base='https://bench.local/api/room/';
const sent=new Map(),old=new Map(),streamed=new Map();
let running=true,reader=null;
async function post(action,data={},token=null){
  const r=await roomRequest(new Request(base+action,{method:'POST',headers:token?{'X-Gallery-Token':token}:{},body:JSON.stringify(data)}),db);
  if(!r.ok)throw Error(await r.text());return r.json();
}
function seen(target,avatar){
  if(avatar&&sent.has(avatar.x)&&!target.has(avatar.x))target.set(avatar.x,performance.now()-sent.get(avatar.x));
}
const [publisher,classic,feed]=await Promise.all([1,2,3].map(()=>post('join')));
async function polling(){
  while(running){const s=await post('sync',{},classic.token);seen(old,s.peers.find(p=>p.uid===publisher.uid));await sleep(450);}
}
async function receiving(){
  while(running){
    const r=await roomRequest(new Request(base+'stream',{headers:{'X-Gallery-Token':feed.token}}),db);
    reader=r.body.getReader();
    for(;;){const chunk=await reader.read();if(chunk.done||!running)break;
      for(const line of new TextDecoder().decode(chunk.value).trim().split('\n')){const data=JSON.parse(line);seen(streamed,data.changes.find(p=>p.uid===publisher.uid));}
    }
  }
}
const watchers=[polling(),receiving()];
try{
  await sleep(110);
  const delays=[720,940,635,865,745,990,605,855,775,935,705,825];
  for(let i=0;i<delays.length;i++){
    const x=Number((-4+i*.19).toFixed(2));sent.set(x,performance.now());
    await post('sync',{pose:{x,z:2,yaw:0,height:.06,walking:true}},publisher.token);await sleep(delays[i]);
  }
  const measure=map=>{const a=[...map.values()].sort((x,y)=>x-y),n=a.length;return {received:n,medianMs:Math.round((a[(n-1)>>1]+a[n>>1])/2),p95Ms:Math.round(a[Math.ceil(.95*n)-1])};};
  console.log(JSON.stringify({submitted:sent.size,previous450msPoll:measure(old),newPresenceStream:measure(streamed)}));
  if(old.size!==sent.size||streamed.size!==sent.size)process.exitCode=1;
}finally{running=false;await reader?.cancel();await Promise.all(watchers);db.close();}
