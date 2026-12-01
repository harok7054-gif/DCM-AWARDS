// Exercise the real HTTP sync and receive paths on an isolated local server.
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {openDatabase,makeServer} from '../server/local.mjs';

const count=Number(process.argv[2]||60);
if(!Number.isInteger(count)||count<30||count>120)throw Error('Choose a room size between 30 and 120.');
const db=await openDatabase(),server=makeServer(db);
await db.prepare('INSERT INTO gallery_room_config(id,capacity,revision) VALUES(1,?,1)').bind(count).run();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/api/room/';
const controller=new AbortController(),signal=controller.signal;
const guests=[],ready=new Set(),observed=new Map(),syncTimes=[];
let markerAt=0,bytes=0,packets=0,sent=0,listenerError;
async function post(action,body,token){
  const headers={'content-type':'application/json'};if(token)headers['X-Gallery-Token']=token;
  const reply=await fetch(base+action,{method:'POST',headers,body:JSON.stringify(body),signal});
  if(!reply.ok)throw Error(action+' returned '+reply.status);return reply.json();
}
async function watch(guest){
  while(!signal.aborted){
    const response=await fetch(base+'stream',{headers:{'X-Gallery-Token':guest.token},signal});
    if(!response.ok)throw Error('Stream returned '+response.status);
    const decoder=new TextDecoder();let rest='';
    for await(const chunk of response.body){
      bytes+=chunk.byteLength;rest+=decoder.decode(chunk,{stream:true});
      const lines=rest.split('\n');rest=lines.pop();
      for(const line of lines){
        if(!line)continue;const p=JSON.parse(line);packets++;
        if(p.full)ready.add(guest.uid);
        if(markerAt&&!observed.has(guest.uid)&&p.changes.some(x=>x.uid===guests[0].uid&&x.x===6.37))observed.set(guest.uid,performance.now()-markerAt);
      }
    }
  }
}
function p95(values){const sorted=[...values].sort((a,b)=>a-b);return Math.round(sorted[Math.ceil(sorted.length*.95)-1]);}
async function waitFor(test,timeout){
  const end=performance.now()+timeout;
  while(!test()&&performance.now()<end){if(listenerError)throw listenerError;await sleep(50);}
  assert.ok(test(),'Timed out waiting for all simulated visitors.');
}
let readers=[];
try{
  guests.push(...await Promise.all(Array.from({length:count},()=>post('join',{place:'hall'}))));
  readers=guests.map(g=>watch(g).catch(e=>{if(!signal.aborted)listenerError=e;}));
  await waitFor(()=>ready.size===count,15000);
  const start=performance.now();
  await Promise.all(guests.map(async(g,i)=>{
    await sleep((i*19)%240);
    for(let n=0;n<15;n++){
      const at=performance.now(),pose={x:-5+(i%10)*.8+n*.035,z:-3+Math.floor(i/10)*.43,yaw:0,height:.06,walking:true};
      await post('sync',{pose,compact:n%10!==0},g.token);sent++;syncTimes.push(performance.now()-at);
      await sleep(Math.max(0,240-(performance.now()-at)));
    }
  }));
  const movementSeconds=(performance.now()-start)/1000;
  markerAt=performance.now();
  await post('sync',{pose:{x:6.37,z:0,yaw:0,height:.06,walking:false},compact:true},guests[0].token);
  await waitFor(()=>observed.size===count-1,12000);
  console.log(JSON.stringify({visitors:count,activeStreams:ready.size,movementUpdates:sent,
    movementSeconds:+movementSeconds.toFixed(2),syncRoundTripP95ms:p95(syncTimes),
    markerRecipients:observed.size,markerDeliveryP95ms:p95(observed.values()),packets,streamBytes:bytes,
    scope:'single Node process, loopback HTTP, temporary SQLite, no browser rendering or Internet'}));
}finally{
  controller.abort();server.closeAllConnections();await Promise.allSettled(readers);await new Promise(resolve=>server.close(resolve));db.close();
}

