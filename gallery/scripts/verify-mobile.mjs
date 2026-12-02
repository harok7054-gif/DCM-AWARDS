import assert from 'node:assert/strict';
import {bindJoystick,bindJumpButton,joystickAxes} from '../web/joystick.js';
import {pollWait} from '../web/peer-link.js';
import {makeRoom} from '../web/room.js';
import {staticAssetReply} from '../server/static-assets.js';

assert.deepEqual(joystickAxes(1,1,30),{side:0,forward:0});
assert.equal(joystickAxes(0,-100,25).forward,1);
const half=joystickAxes(0,-14,28).forward;assert.ok(half>.4&&half<.5);
const diagonal=joystickAxes(80,80,25);assert.ok(Math.abs(Math.hypot(diagonal.side,diagonal.forward)-1)<1e-9);
class TouchBase extends EventTarget{
  style={};classList={add(){},remove(){}};thumb={offsetWidth:40,style:{}};
  querySelector(){return this.thumb;}
  getBoundingClientRect(){return {width:100,height:100,left:20,top:100};}
  setPointerCapture(id){this.pointer=id;}
  hasPointerCapture(id){return this.pointer===id;}
  releasePointerCapture(){this.pointer=null;}
}
const base=new TouchBase();let axes,starts=0;
const stick=bindJoystick(base,v=>axes=v,()=>starts++);
function emit(target,type,fields={}){const e=new Event(type,{cancelable:true});Object.assign(e,fields);target.dispatchEvent(e);}
function touch(name,id,x,y){emit(base,name,{pointerId:id,button:0,clientX:x,clientY:y});}
touch('pointerdown',7,70,150);touch('pointermove',7,70,124);assert.equal(axes.forward,1);
touch('pointermove',8,100,150);touch('pointerup',8,70,150);assert.equal(axes.forward,1);
const jumpButton=new TouchBase();let jumps=0;bindJumpButton(jumpButton,()=>jumps++);
emit(jumpButton,'pointerdown',{pointerId:8,isPrimary:false,pointerType:'touch',button:0});
assert.equal(jumps,1);assert.equal(axes.forward,1);
emit(jumpButton,'pointerup',{pointerId:8});emit(jumpButton,'click',{detail:1,pointerType:'touch'});
assert.equal(jumps,1);emit(jumpButton,'click',{detail:0});assert.equal(jumps,2);
touch('lostpointercapture',7,70,150);assert.deepEqual(axes,{side:0,forward:0});
touch('pointerdown',3,120,150);assert.equal(axes.side,1);stick.reset();assert.equal(axes.side,0);assert.equal(starts,2);
assert.equal(pollWait({peers:0,walking:false,direct:0,hidden:false},0),4000);
assert.equal(pollWait({peers:0,walking:false,direct:0,hidden:true},0),15000);

const asset=new Uint8Array([0,1,2,3,4,5]),meta={type:'audio/mpeg',size:asset.length,digest:'abcdef'};
const url=new URL('https://gallery.test/assets/music.mp3'),serve=(method,headers,read=()=>asset)=>staticAssetReply(new Request(url,{method,headers}),url,meta,read);
const part=await serve('GET',{Range:'bytes=2-4'});assert.equal(part.status,206);assert.deepEqual([...new Uint8Array(await part.arrayBuffer())],[2,3,4]);
assert.equal((await serve('GET',{Range:'bytes=7-'})).status,416);
const cached=await serve('GET',{'If-None-Match':'W/"abcdef"'},()=>assert.fail('cache hit read'));assert.equal(cached.status,304);
assert.equal((await serve('HEAD',{},()=>assert.fail('HEAD read'))).headers.get('content-length'),'6');

class UI extends EventTarget{
  dataset={};value='';checked=true;hidden=false;open=false;
  replaceChildren(){}append(){}focus(){}
}
const win=new EventTarget(),doc=new EventTarget(),elements=new Map();
doc.querySelector=s=>{if(!elements.has(s))elements.set(s,new UI());return elements.get(s);};doc.createElement=()=>new UI();
globalThis.window=win;globalThis.document=doc;doc.hidden=false;
const state=doc.querySelector('#room-state'),calls=[];let joins=0,expired=false,removed=false;
globalThis.fetch=async (path,opts)=>{
  const action=path.split('/').at(-1);calls.push(action);
  if(action==='join')return Response.json({uid:'visitor'+(++joins),slot:1,token:'session'+joins,capacity:60});
  if(action==='sync'){
    if(removed)return Response.json({error:'removed'},{status:403});
    if(expired){expired=false;return Response.json({error:'expired'},{status:401});}
    return Response.json({now:Date.now(),peers:[{uid:'visitor'+joins}],messages:[],signals:[],capacity:60});
  }
  return Response.json({ok:true});
};
const pose=()=>({x:1,z:2,yaw:0,walking:false});
const room=makeRoom({readPose:pose,readDirect:pose,changed(){},admitted(){},seated(){},resetInput(){},focus(){}});
async function until(test){for(let i=0;i<200;i++){if(test())return;await new Promise(ok=>setTimeout(ok,5));}assert.fail('room state '+state.textContent);}
doc.hidden=true;room.start('upt');room.signal('pose');
await new Promise(ok=>setTimeout(ok,16));assert.equal(joins,0);
doc.hidden=false;emit(doc,'visibilitychange');await until(()=>state.textContent.includes('나 포함 1 / 60'));
doc.hidden=true;emit(doc,'visibilitychange');const hiddenCalls=calls.length;
room.signal('pose');await new Promise(ok=>setTimeout(ok,18));assert.equal(calls.length,hiddenCalls);
emit(win,'pagehide',{persisted:true});assert.ok(!calls.includes('leave'));
doc.hidden=false;emit(win,'pageshow',{persisted:true});await until(()=>calls.filter(x=>x==='sync').length>=2);assert.equal(joins,1);
emit(win,'pagehide',{persisted:true});expired=true;emit(win,'pageshow',{persisted:true});await until(()=>joins===2&&state.textContent.includes('나 포함 1 / 60'));
removed=true;room.signal('pose');await until(()=>state.textContent.includes('운영자'));
emit(win,'pagehide',{persisted:true});emit(win,'pageshow',{persisted:true});await new Promise(ok=>setTimeout(ok,15));assert.equal(joins,2);
room.stop();
console.log('PASS analog speed, diagonal cap and pointer isolation; cached page return, expiry and operator removal; idle polling, ranges, HEAD and 304');
