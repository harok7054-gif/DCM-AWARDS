import {createAdminConfig} from './set-admin.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase,localMedia,makeServer} from '../server/local.mjs';
import {benches,benchHeight,canWalk,creekZ,creekHalf,floorY,trailPoints,viewpoints,groundSeatOrigin} from '../web/layout.js';
import {placeFeet,advanceWalker,beginJump} from '../web/motion.js';
import {neighbors,motionSample,displayed,pollWait} from '../web/peer-link.js';
import worker from '../dist/server/index.js';
const dir=await mkdtemp(join(tmpdir(),'dcm-garden-test-')),db=await openDatabase();
const creds={id:'test-manager',password:crypto.randomUUID()};
const adminAuth=JSON.stringify(createAdminConfig(creds.id,creds.password)),env={DB:db,MEDIA:localMedia(dir),GALLERY_ADMIN_AUTH:adminAuth};
const base='https://gallery.test',signed={origin:base};
async function call(path,method='GET',body,headers={}){
  const opts={method,headers};if(body!==undefined)opts.body=body instanceof Uint8Array?body:JSON.stringify(body);
  const res=await worker.fetch(new Request(base+path,opts),env);
  return {res,data:res.headers.get('content-type')?.includes('json')?await res.json():null,status:res.status};
}
const admin=(name,method='GET',body)=>call('/api/admin/'+name,method,body,signed);
const room=(name,body={},token)=>call('/api/room/'+name,'POST',body,token?{'X-Gallery-Token':token}:{});
try{
  const home=await worker.fetch(new Request(base+'/'),env);assert.ok(home.headers.get('cache-control').includes('no-store'));
  const html=await home.text(),src=html.match(/<script[^>]+src="([^"]*app\.js\?rev=[^"]+)"/)?.[1];
  assert.ok(src);assert.equal((await worker.fetch(new Request(new URL(src,base)),env)).status,200);
  for(const [x,z] of trailPoints())assert.ok(canWalk(x,z),'Loop at '+x+','+z);
  for(const id of ['west','north','east'])assert.ok(canWalk(viewpoints[id].x,viewpoints[id].z));
  for(const x of [-32,-12,-4,0,4,14,32]){
    const mid=creekZ(x),w=creekHalf(x)+1.6,p={x,z:mid-w},feet=placeFeet(x,mid-w);
    for(const dir of [1,-1])for(let i=0;i<180;i++)advanceWalker(p,feet,0,dir*2*w/180,1/90);
    assert.ok(Math.abs(p.z-(mid-w))<.001);if(Math.abs(x)>2)assert.ok(floorY(x,mid)<-.6);
  }
  for(const b of benches){
    const p={x:b.x,z:b.z+b.depth/2+.39},f=placeFeet(p.x,p.z);
    for(let i=0;i<45;i++)advanceWalker(p,f,0,-.025,1/90);
    assert.ok(p.z>b.z+b.depth/2);assert.ok(beginJump(f));assert.equal(beginJump(f),false);
    for(let i=0;i<150;i++)advanceWalker(p,f,0,-Math.min(.04,Math.max(0,p.z-b.z)),1/90);
    assert.ok(Math.abs(p.z-b.z)<.03&&f.grounded&&Math.abs(f.y-benchHeight(b))<.01,'landing '+b.id);
    const clear=groundSeatOrigin(p);assert.ok(canWalk(clear.x,clear.z));
    for(let i=0;i<140;i++)advanceWalker(p,f,0,.025,1/90);
    assert.ok(f.grounded&&Math.abs(f.y-floorY(p.x,p.z))<.01,'step off '+b.id);
  }
  console.log('PASS complete loop, seven river crossings in both directions, jump / land / step off all 24 benches');
  const guests=Array.from({length:30},(_,i)=>({uid:'g'+i,slot:i+1,direct:true}));
  for(const g of guests){const near=neighbors(g.uid,guests);assert.equal(near.size,4);for(const id of near)assert.ok(neighbors(id,guests).has(g.uid));}
  const p={x:0,z:0,height:0,yaw:0,posture:'stand'},a=motionSample(p,null,100,false),b=motionSample({...p,x:.6},a,180,true),c=motionSample({...p,x:.9},b,200,true);
  assert.equal(displayed(c,200).x,displayed(b,200).x);assert.ok(c.blend<=78);
  assert.equal(pollWait({peers:1,walking:true,direct:0,hidden:false},90),70);
  assert.equal(pollWait({peers:1,walking:true,direct:0,hidden:false},700),65);
  assert.equal((await call('/api/admin/state')).status,401);
  assert.equal((await call('/api/admin/state','GET',undefined,{'oai-authenticated-user-id':'legacy','oai-authenticated-user-email':'owner@example.test'})).status,401);
  assert.equal((await call('/api/admin/login','POST',{id:creds.id,password:'invalid'},signed)).status,401);
  const authenticated=await call('/api/admin/login','POST',creds,signed);assert.equal(authenticated.status,200);
  const header=authenticated.res.headers.get('set-cookie');for(const attr of ['HttpOnly','SameSite=Strict','Secure'])assert.ok(header.includes(attr));
  signed.cookie=header.split(';')[0];
  const state=(await admin('state')).data;assert.equal(state.version,0);
  assert.equal((await call('/api/admin/content','PUT',{version:0,content:state.content},{...signed,origin:'https://other.example'})).status,403);
  const sample=await readFile(new URL('../web/assets/work-01.webp',import.meta.url));
  const image=await call('/api/admin/media','POST',sample,{...signed,'content-type':'image/webp'});assert.equal(image.status,201);
  assert.deepEqual(Buffer.from(await (await call(image.data.image)).res.arrayBuffer()),sample);
  const save=structuredClone(state.content);save.works[0].title='겨울의 기도';save.works[0].image=image.data.image;save.works[0].sample=false;
  Object.assign(save.garden.zones.north,{name:'북쪽 정원',headline:'미공개 원고',text:'안내문',image:image.data.image});save.garden.lights=false;
  assert.equal(save.readings.length,2);
  save.readings.reverse();save.readings[1].published=false;save.readings[1].body='운영진 비공개 말씀 초안';
  const simultaneous=await Promise.all([admin('content','PUT',{version:0,content:save}),admin('content','PUT',{version:0,content:save})]);
  assert.deepEqual(simultaneous.map(a=>a.status).sort(),[200,409]);
  const draft=await call('/api/exhibit');assert.equal(draft.data.works[0].title,'겨울의 기도');assert.equal(draft.data.garden.zones.north.headline,'');assert.equal(draft.data.garden.zones.north.image,'');assert.equal(draft.data.garden.lights,false);
  assert.equal((await call('/api/exhibit','GET',undefined,{'If-None-Match':draft.res.headers.get('etag')})).status,304);
  assert.deepEqual(draft.data.readings,[save.readings[0]]);assert.ok(!JSON.stringify(draft.data).includes('운영진 비공개 말씀 초안'));
  const storedReadings=structuredClone(save.readings);delete save.readings; // Old editors can still post garden changes.
  save.garden.zones.north.published=true;
  assert.equal((await admin('content','PUT',{version:1,content:save})).status,200);
  assert.equal((await call('/api/exhibit')).data.garden.zones.north.headline,'미공개 원고');
  assert.deepEqual((await admin('state')).data.content.readings,storedReadings);
  const missing=structuredClone(save);missing.works[0].image='/api/media/'+'a'.repeat(64);
  assert.equal((await admin('content','PUT',{version:2,content:missing})).status,400);
  const [one,two,three]=await Promise.all([1,2,3].map(()=>room('join',{place:'north',direct:true}).then(r=>r.data)));
  const list=await admin('visitors');assert.equal(list.data.visitors.length,3);assert.ok(list.data.visitors.every(v=>!('token' in v)));
  const signal=await room('signal',{to:two.uid,kind:'offer',sdp:'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'},one.token);
  assert.equal(signal.status,200);
  assert.equal((await room('sync',{wantSignals:true},three.token)).data.signals.length,0);
  const got=(await room('sync',{wantSignals:true},two.token)).data.signals;assert.equal(got[0].sender,one.uid);
  assert.equal((await room('sync',{afterSignal:got[0].id,wantSignals:true},two.token)).data.signals.length,0);
  assert.equal((await room('sync',{pose:{x:benches[0].x,z:benches[0].z,height:.66,walking:false,yaw:0}},one.token)).status,200);
  assert.equal((await room('sync',{},two.token)).data.peers.find(p=>p.uid===one.uid).height,.66);
  const noStream=await worker.fetch(new Request(base+'/api/room/stream'),env);assert.equal(noStream.status,401);
  const streaming=await worker.fetch(new Request(base+'/api/room/stream',{headers:{'X-Gallery-Token':two.token}}),env);
  assert.equal(streaming.status,200);const reader=streaming.body.getReader();
  async function packet(){
    let limit;try{const chunk=await Promise.race([reader.read(),new Promise((_,bad)=>{limit=setTimeout(()=>bad(Error('stream timeout')),4000);})]);
      assert.ok(!chunk.done);return JSON.parse(new TextDecoder().decode(chunk.value));}finally{clearTimeout(limit);}
  }
  assert.ok((await packet()).full);
  await room('sync',{pose:{x:4.5,z:2,height:.06,walking:true,yaw:0}},one.token);
  await room('chat',{nonce:'stream-check',body:'스트림 동작 확인'},three.token);
  let gotMotion=false,gotChat=false;
  for(let i=0;i<4&&!(gotMotion&&gotChat);i++){
    const frame=await packet();gotMotion||=frame.changes.some(p=>p.uid===one.uid&&p.x===4.5);
    gotChat||=frame.messages?.some(m=>m.uid===three.uid&&m.body==='스트림 동작 확인')||false;
  }
  await reader.cancel();assert.ok(gotMotion&&gotChat);console.log('PASS authenticated stream transmits peer movement and server-confirmed chat');
  for(const [action,expect] of [['mute',403],['unmute',200]]){
    assert.equal((await admin('visitors/'+one.uid,'POST',{action})).status,200);
    assert.equal((await room('chat',{nonce:'message-'+action,body:'안녕하세요'},one.token)).status,expect);
  }
  assert.equal((await admin('visitors/'+one.uid,'POST',{action:'end'})).status,200);
  assert.equal((await room('sync',{},one.token)).data.error,'removed');
  assert.equal((await admin('visitors/'+one.uid,'POST',{action:'mute'})).status,404);
  assert.equal((await room('join')).data.slot,one.slot);
  assert.equal((await admin('state')).data.history.length,5);
  console.log('PASS authenticated content, ETag, drafts, two-editor conflicts, uploaded images, session lookup / mute / resume / disconnect, isolated negotiation');
  const srv=makeServer(db,{adminAuth,mediaDir:dir});await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
  try{
    const origin='http://127.0.0.1:'+srv.address().port;
    const denied=await fetch(origin+'/api/admin/state');assert.equal(denied.status,401);
    const login=await fetch(origin+'/api/admin/login',{method:'POST',headers:{origin},body:JSON.stringify(creds)});
    assert.equal(login.status,200);
    const live=await fetch(origin+'/api/admin/state',{headers:{cookie:login.headers.get('set-cookie').split(';')[0]}});
    assert.equal((await live.json()).version,2);
  }finally{srv.close();}
  console.log('PASS independent operator login over local HTTP and hosted-handler cookies');
}finally{db.close();await rm(dir,{recursive:true,force:true});}
