import assert from 'node:assert/strict';
import {openDatabase} from '../server/local.mjs';
import {createAdminConfig} from './set-admin.mjs';
import worker from '../dist/server/index.js';
import {bounds,eastWindow,avatarHeight,floorY,canWalk} from '../web/layout.js';
import {placeFeet,advanceWalker,beginJump} from '../web/motion.js';
import {makeWorld} from '../web/world.js';
import {snowSurface,makeFootprints} from '../web/footprints.js';
import {FOOTPRINT_LIFETIME_MS} from '../web/snow-time.js';
import {avatarFaces} from '../web/avatar.js';
import {visibleHead} from '../web/nameplates.js';
import {cleanNickname,randomNickname} from '../web/nicknames.js';

const center=(eastWindow.nearZ+eastWindow.farZ)/2;
function crossWindow(sign,z,jump,fps){
  const pos={x:bounds.right-sign*.9,z},feet=placeFeet(pos.x,pos.z);
  if(jump)beginJump(feet);
  for(let i=0;i<fps;i++)advanceWalker(pos,feet,sign*3.65/fps,0,1/fps);
  assert.ok(feet.grounded);assert.equal(feet.y,floorY(pos.x,pos.z));
  return (pos.x-bounds.right)*sign;
}
for(const fps of [12,30,60])for(const sign of [-1,1]){
  assert.ok(crossWindow(sign,center,true,fps)>1);
  assert.ok(crossWindow(sign,center,false,fps)<0);
  assert.ok(crossWindow(sign,eastWindow.nearZ-.18,true,fps)<0);
}
assert.ok(!canWalk(bounds.right,center,eastWindow.lintel-avatarHeight+.05));
assert.ok(visibleHead({x:bounds.right-1,y:1.3,z:center},[bounds.right+1,1.4,center]));
assert.ok(!visibleHead({x:bounds.right-1,y:1.3,z:0},[bounds.right+1,1.4,0]));
const mesh=avatarFaces([{x:0,z:0,ground:0,yaw:0}],{x:0,z:3,yaw:0});
assert.ok(Math.abs(Math.max(...mesh.flatMap(f=>f.pts.map(p=>p[1])))-1.52)<.02);

const world=makeWorld([]),isSnow=snowSurface(world.faces);
for(const [x,z] of [[0,0],[0,17],[-18,11],[15.69,-5.7],[15.6,1.88],[-30,4.5],[27.45,-3.15],[6,17.7],[0,25.46],[13.3,10.5]])assert.ok(!isSnow(x,z));
assert.ok(isSnow(5,24));
assert.equal(FOOTPRINT_LIFETIME_MS,180000);
const now=Date.now(),snow=makeFootprints(world.faces);
snow.travel(5,24,5.9,24,false,now);
snow.travel(5,24,5,24,true,now);
snow.travel(5,24,15,24,true,now);
assert.equal(snow.packet(now),null);
for(let i=0;i<20;i++)snow.travel(5+i*.12,24,5+(i+1)*.12,24,true,now);
const packet=snow.packet(now);
assert.deepEqual(packet.steps.map(p=>p[3]),[1,-1,1,-1]);assert.equal(snow.packet(now).sequence,packet.sequence);
const see=t=>{const faces=[];snow.draw(faces,{x:6,z:26,yaw:0},t,true);return faces.length;};
assert.ok(see(now+179999)>0);assert.equal(see(now+180000),0);

const db=await openDatabase(),password=crypto.randomUUID(),origin='https://museum.test';
const env={DB:db,GALLERY_ADMIN_AUTH:JSON.stringify(createAdminConfig('operator',password)),MEDIA:{head:async()=>null}};
let cookie='';
async function call(path,method='GET',body,token,admin=false){
  const headers={origin,'content-type':'application/json'};
  if(token)headers['x-gallery-token']=token;if(admin)headers.cookie=cookie;
  return worker.fetch(new Request(origin+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
}
const room=(path,body,token)=>call('/api/room/'+path,'POST',body,token);
const policy=(method,body)=>call('/api/admin/chat-policy',method,body,null,true);
const post=(token,text,nonce)=>room('chat',{body:text,nonce},token);
try{
  assert.equal(cleanNickname('  봄   눈  '),'봄 눈');
  assert.equal(randomNickname(['첫눈','겨울새'],'겨울새'),'첫눈');
  const empty=await room('join',{nickname:'    '});assert.equal(empty.status,400);
  assert.equal((await room('join',{nickname:'가'.repeat(17)})).status,400);
  assert.equal((await call('/api/admin/chat-policy','PUT',{enabled:false,revision:0})).status,401);
  const login=await call('/api/admin/login','POST',{id:'operator',password});cookie=login.headers.get('set-cookie').split(';')[0];
  const state=await (await call('/api/admin/state','GET',undefined,null,true)).json();
  const draft={...state.content,nicknames:['겨울참새','새로운 별']};
  const publish=(version,content)=>call('/api/admin/content','PUT',{version,content},null,true);
  assert.equal((await publish(state.version,{...draft,nicknames:['가','가']})).status,400);
  assert.equal((await publish(state.version,draft)).status,200);
  delete draft.nicknames;
  assert.equal((await publish(state.version+1,draft)).status,200);
  assert.deepEqual((await (await call('/api/exhibit')).json()).nicknames,['겨울참새','새로운 별']);
  const a=await (await room('join',{nickname:'  봄   눈  '})).json();
  assert.equal(a.nickname,'봄 눈');assert.equal(a.chatEnabled,true);
  const b=await (await room('join',{})).json();
  assert.match(b.nickname,/^관람객 /);
  const roster=await (await room('sync',{},b.token)).json();assert.equal(roster.peers.find(v=>v.uid===a.uid).nickname,'봄 눈');
  const message=await (await post(a.token,'첫 인사','welcome-nonce')).json();assert.equal(message.message.nickname,a.nickname);
  let current=await (await policy('GET')).json();
  assert.equal((await policy('PUT',{enabled:false,revision:current.revision})).status,200);
  assert.equal((await policy('PUT',{enabled:true,revision:current.revision})).status,409);
  for(const compact of [true,false])assert.equal((await (await room('sync',{compact},b.token)).json()).chatEnabled,false);
  assert.equal((await post(b.token,'새 전송','disabled-nonce')).status,403);
  const oldMessage=await (await post(a.token,'재시도','welcome-nonce')).json();assert.equal(oldMessage.error,'chat_disabled');
  const c=await (await room('join',{nickname:'새 손님'})).json();assert.equal(c.chatEnabled,false);
  const mute=await call('/api/admin/visitors/'+b.uid,'POST',{action:'mute'},null,true);assert.equal(mute.status,200);
  current=await (await policy('GET')).json();assert.equal((await policy('PUT',{enabled:true,revision:current.revision})).status,200);
  assert.equal((await (await post(b.token,'재개','muted-nonce')).json()).error,'muted');
  assert.equal((await post(c.token,'안녕하세요','resumed-nonce')).status,200);

  const trail={x:5,z:24,after:0,packet};
  assert.equal((await room('snow',trail,a.token)).status,200);
  assert.equal((await room('snow',trail,a.token)).status,200);
  const count=await db.prepare('SELECT COUNT(*) AS n FROM gallery_snow_tracks').first();assert.equal(count.n,1);
  const left=await room('leave',{snow:{sequence:2,steps:[[7.5,24,1.57,-1,now]]}},a.token);assert.equal(left.status,200);
  const visitor=await (await room('join',{nickname:'다음 방문객'})).json();assert.equal(visitor.slot,a.slot);
  const old=await (await room('sync',{},visitor.token)).json();
  assert.equal(old.messages.find(m=>m.id===message.message.id).nickname,'봄 눈');
  const getSnow=()=>room('snow',{x:5,z:24,after:0},visitor.token);
  assert.equal((await (await getSnow()).json()).steps.length,packet.steps.length+1);
  const clock=Date.now;try{
    Date.now=()=>now+FOOTPRINT_LIFETIME_MS;
    await db.prepare('UPDATE gallery_visitors SET seen=? WHERE uid=?').bind(Date.now(),visitor.uid).run();
    assert.equal((await (await getSnow()).json()).steps.length,0);
  }finally{Date.now=clock;}
  console.log('PASS window walking/jumping and occlusion, avatar height, terrain, alternating snow steps, sharing after departure and exact three-minute expiry');
  console.log('PASS named and legacy guests, saved nickname pool, server chat pause/resume, stale settings, individual mute and slot reuse');
}finally{db.close();}

