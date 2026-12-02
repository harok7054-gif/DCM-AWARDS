import assert from 'node:assert/strict';
import {bindChatInput} from '../web/chat-input.js';
import {bindCameraZoom} from '../web/camera-zoom.js';

class Control extends EventTarget {
  value=''; textContent=''; hidden=false;
  setAttribute(key,value){this[key]=value;}
  focus(){} blur(){}
}
function fire(target,type,fields={}){
  const event=Object.assign(new Event(type,{cancelable:true}),fields);
  target.dispatchEvent(event);
  return event;
}
const nextTask=()=>new Promise(resolve=>setTimeout(resolve,0));
const canvas=new Control(),slider=Object.assign(new Control(),{min:'.5',max:'2.5',step:'.05',value:'1'}),readout=new Control();
canvas.clientHeight=700;
let enabled=true,zoom=1;
bindCameraZoom(canvas,slider,readout,()=>enabled,n=>{zoom=n;});
const wheel=(deltaY,deltaMode=0,extra={})=>fire(canvas,'wheel',{deltaY,deltaMode,...extra});
for(let i=0;i<40;i++)wheel(-1);
assert.equal(zoom,1.1,'high resolution wheel accumulates fractional deltas');
for(let i=0;i<40;i++)wheel(-3,1);
assert.equal(zoom,2.5);
for(let i=0;i<8;i++)wheel(1,2);
assert.equal(zoom,.5);
slider.value='1.75';fire(slider,'input');assert.equal(zoom,1.75);assert.equal(readout.textContent,'1.75×');
assert.ok(!wheel(-100,0,{ctrlKey:true}).defaultPrevented);
enabled=false;assert.ok(!wheel(100).defaultPrevented);assert.equal(zoom,1.75);
enabled=true;wheel(100);assert.equal(zoom,1.55,'wheel uses the latest slider selection');

const controls=Object.fromEntries(['input','form','send','error','recovery','retry','discard'].map(name=>[name,new Control()]));
const {input,form,send,retry,recovery,discard}=controls,calls=[];
const composer=bindChatInput(controls,()=>true,message=>new Promise((resolve,reject)=>calls.push({message,resolve,reject})));
globalThis.document={activeElement:input};
const type=value=>{input.value=value;fire(input,'input');};
const enter=fields=>{
  if(!fire(input,'keydown',{key:'Enter',...fields}).defaultPrevented)fire(form,'submit');
  fire(input,'keyup',{key:'Enter'});
};
fire(input,'compositionstart');type('안녕');
enter({isComposing:true,keyCode:229});assert.equal(calls.length,0);
fire(input,'compositionend');type('안녕하세요');enter({});assert.equal(calls.length,0,'WebKit commit before Enter');
enter({});fire(form,'submit');assert.equal(calls.length,1);assert.equal(input.value,'');
assert.equal(calls[0].message.body,'안녕하세요');
type('안녕하세요');calls[0].resolve();await nextTask();
assert.equal(input.value,'안녕하세요','even an identical new draft survives the previous acknowledgement');
enter({repeat:true});assert.equal(calls.length,1);
enter({});assert.notEqual(calls[0].message.nonce,calls[1].message.nonce);
type('다음 문장');calls[1].reject(Error('unavailable'));await nextTask();assert.equal(input.value,'다음 문장');
assert.equal(recovery.hidden,false);fire(retry,'click');fire(retry,'click');
assert.equal(calls.length,3);assert.deepEqual(calls[2].message,calls[1].message);
calls[2].resolve();await nextTask();assert.equal(input.value,'다음 문장');assert.ok(!send.disabled);

fire(input,'compositionstart');type('둘레기');
input.blur=()=>{fire(input,'compositionend');type('둘레길');};
const click=fire(send,'click',{detail:1});
if(!click.defaultPrevented)fire(form,'submit');
await nextTask();assert.equal(calls.length,4);assert.equal(calls[3].message.body,'둘레길');assert.equal(input.value,'');
calls[3].reject(Error('slow'));await nextTask();type('다시 걷기');fire(discard,'click');
assert.ok(recovery.hidden);assert.equal(input.value,'다시 걷기');

composer.reset();type('이전 방');enter({});composer.reset();type('새 방');
calls[4].resolve();await nextTask();assert.equal(input.value,'새 방');assert.ok(!send.disabled);
console.log('PASS wheel limits and fine deltas, slider sync, Korean IME event orders, double submission, slow replies, retries and room reset');
