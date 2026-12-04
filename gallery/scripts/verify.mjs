import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDatabase} from '../server/local.mjs';
import {roomRequest} from '../server/room.js';
import {makeWorld} from '../web/world.js';
import {viewpoints,routeTo,canWalk,inside,scalePlan,seats,benches,creekZ} from '../web/layout.js';
import worker from '../dist/server/index.js';
const file=p=>readFile(new URL('../'+p,import.meta.url));
const db=await openDatabase(),env={DB:db};
async function call(action,info={},token=null,viaWorker=true){
  const headers=token?{'X-Gallery-Token':token}:{};
  const request=new Request('https://gallery.local/api/room/'+action,{method:'POST',headers,body:JSON.stringify(info)});
  const response=viaWorker?await worker.fetch(request,env):await roomRequest(request,db);
  return {status:response.status,...await response.json()};
}
try{
  const artwork=JSON.parse(await file('web/exhibition.json')).works,world=makeWorld(artwork);
  const floor=world.faces.find(f=>f.mat==='floor');assert.ok(Math.abs(floor.w*floor.h-17.15*12.28*1.5)<1e-8);
  assert.ok(Math.abs(scalePlan*scalePlan-1.5)<1e-10);assert.equal(world.art.length,6);
  const roof=world.faces.find(f=>f.mat==='snow'&&f.c[1]>4.5);
  const vegetation=world.faces.filter(f=>f.mat==='birch0'||f.mat==='birch1');
  assert.ok(vegetation.length>=134);
  const minX=Math.min(...roof.pts.map(p=>p[0])),maxX=Math.max(...roof.pts.map(p=>p[0]));
  const minZ=Math.min(...roof.pts.map(p=>p[2])),maxZ=Math.max(...roof.pts.map(p=>p[2]));
  for(const tree of vegetation){
    const x=tree.pts.map(p=>p[0]),z=tree.pts.map(p=>p[2]);
    assert.ok(Math.max(minX-Math.max(...x),Math.min(...x)-maxX,minZ-Math.max(...z),Math.min(...z)-maxZ)>=.69999,
      'Tree overlaps the museum or roof clearance at '+tree.c);
  }
  for(const point of [...Object.values(viewpoints),...world.art.map(a=>a.view)])assert.ok(canWalk(point.x,point.z));
  assert.ok(inside(viewpoints.hall.x,viewpoints.hall.z));assert.equal(canWalk(5,creekZ(5)),true);assert.ok(canWalk(0,creekZ(0)));
  for(const p of [viewpoints.outside,viewpoints.creek,viewpoints.gazebo,{x:14,z:-12},{x:-24,z:27}]){
    const path=routeTo(p.x,p.z,viewpoints.hall);assert.ok(path.length);let prev=p;
    for(const dst of path){const n=Math.ceil(Math.hypot(dst.x-prev.x,dst.z-prev.z)/.14);
      for(let i=1;i<=n;i++)assert.ok(canWalk(prev.x+(dst.x-prev.x)*i/n,prev.z+(dst.z-prev.z)*i/n));prev=dst;}
  }
  console.log('PASS expanded floor, six accessible works, walkable park routes and bridge');
  const users=await Promise.all(Array.from({length:61},()=>call('join',{place:'hall'})));
  const visitors=users.filter(r=>r.status===201);assert.equal(visitors.length,60);assert.equal(new Set(visitors.map(v=>v.slot)).size,60);assert.equal(users.filter(r=>r.status===409&&r.error==='full').length,1);
  const u=visitors[0],v=visitors[1];
  const now=await call('sync',{},u.token);assert.equal(now.peers.length,60);assert.ok(now.peers.every(p=>!('token' in p)));
  const poses=await Promise.all(visitors.map((s,i)=>call('sync',{pose:{x:-5+i%10,z:2+Math.floor(i/10),yaw:.15,walking:true,wave:i===0,jump:i===0}},s.token)));
  assert.ok(poses.every(p=>p.status===200));const remote=(await call('sync',{},v.token)).peers.find(p=>p.uid===u.uid);
  assert.ok(remote.wave>0&&remote.jump>0&&remote.walking);
  const nonce=crypto.randomUUID(),post=await call('chat',{body:'계곡 다리에서 만나요.',nonce},u.token);
  assert.equal(post.status,200);const retry=await call('chat',{body:'계곡 다리에서 만나요.',nonce},u.token);assert.equal(post.message.id,retry.message.id);
  const received=await call('sync',{},v.token);assert.equal(received.messages.filter(m=>m.id===post.message.id).length,1);
  assert.deepEqual((await call('sync',{after:post.message.id},v.token)).messages,[]);
  const hallBench=benches.find(b=>b.id==='hall'),approach={x:hallBench.x,z:hallBench.z+1.06,yaw:0};
  const seatsNow=await Promise.all([u,v].map(s=>call('sit',approach,s.token)));
  const occupied=seatsNow.filter(s=>s.seat);assert.ok(occupied.length>=1);assert.equal(new Set(occupied.map(s=>s.seat)).size,occupied.length);
  const s1=(await call('sync',{},u.token)).peers.find(p=>p.uid===u.uid&&p.posture==='bench');
  assert.ok(s1&&seats.some(s=>s.id===s1.seat));const moved=await call('sync',{stand:true,pose:{x:0,z:1.1,yaw:0}},u.token);
  assert.equal(moved.peers.find(p=>p.uid===u.uid).posture,'stand');
  const viewers=visitors.slice(2,10),walkable=approach;
  const change=(user,revision,kind,origin=walkable)=>call('sync',{
    postureRevision:revision,postureChange:{...origin,revision,kind},pose:origin},user.token);
  // Occupied contenders are assigned the next available seat or the ground.
  const competing=await Promise.all(viewers.map(person=>change(person,1,'sit')));
  assert.ok(competing.every(r=>r.status===200&&r.posture.revision===1));
  const claimed=competing.map(r=>r.posture.seat).filter(Boolean);
  assert.equal(new Set(claimed).size,claimed.length);assert.ok(claimed.length>=3);
  assert.ok(competing.some(r=>r.posture.posture==='ground'));
  const lateRead=await change(viewers[0],1,'sit');assert.equal(lateRead.posture.seat,competing[0].posture.seat);
  await change(viewers[0],2,'stand',{x:0,z:2,yaw:0});
  const stale=await change(viewers[0],1,'sit');assert.equal(stale.posture.posture,'stand');
  assert.equal(stale.posture.revision,2);assert.equal(stale.posture.z,2);
  const observer=await call('sync',{},v.token);const seen=observer.peers.find(p=>p.uid===viewers[0].uid);
  assert.equal(seen.posture,'stand');assert.equal(seen.seat,null);
  const ground=await change(viewers[0],3,'sit',viewpoints.hall);assert.equal(ground.posture.posture,'ground');
  await change(viewers[0],4,'stand',viewpoints.hall);
  console.log('PASS denser tree crowns outside the roof, ordered posture replay, concurrent reservations and ground sitting');
  assert.equal((await call('leave',{},u.token)).status,200);
  const replacement=await call('join');assert.equal(replacement.slot,u.slot);assert.notEqual(replacement.uid,u.uid);
  assert.equal((await call('sync',{},u.token)).status,401);
  console.log('PASS 60 simultaneous admissions, 61st waits, presence, wave, jump, chat delivery/deduplication, seat exclusion and slot reuse');
  for(const path of ['/','/tour.js','/assets/work-01.webp','/downloads/DCM_Awards_Demo.zip']){
    const request=new Request('https://gallery.local'+path),resp=await worker.fetch(request,env);assert.equal(resp.status,200);
    if(path.endsWith('.zip')){
      assert.equal(resp.headers.get('content-type'),'application/zip');
      assert.match(resp.headers.get('content-disposition'),/attachment; filename="DCM_Awards_Park_v9_1.zip"/);
    }
    const expected=await file('web'+(path==='/'?'/index.html':path));const actual=Buffer.from(await resp.arrayBuffer());assert.deepEqual(createHash('sha256').update(actual).digest(),createHash('sha256').update(expected).digest());
    const head=await worker.fetch(new Request(request.url,{method:'HEAD'}),env);assert.equal(head.headers.get('content-length'),String(expected.length));assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  console.log('PASS worker pages, textures and downloadable source ZIP byte-for-byte');
}finally{db.close();}

