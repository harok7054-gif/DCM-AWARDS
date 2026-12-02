import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ballotBox,benches,bounds,canWalk,floorY,placeLabels,placeName,routeTo,seats,trailPoints,viewpoints} from '../web/layout.js';
import {cleanContent,defaultContent,exhibitForVisitors} from '../web/content-model.js';
import {basis,makeWorld} from '../web/world.js';
import {makeReadingRoom} from '../web/reading-room.js';
import {drawDestination,sceneTarget,screenPoint} from '../web/wayfinding.js';
import {speechDuration,speechExpiry} from '../web/speech.js';

const catalog=JSON.parse(await readFile(new URL('../web/exhibition.json',import.meta.url)));
const content=defaultContent(catalog),world=makeWorld(content.works,content.garden);
assert.deepEqual(Object.values(placeLabels),['DCM 어워즈 홀','감람나무 망대','언약의 다리','말씀의 강물','대학선교의 뜰','망대여정이정표의 둘레길','UPT 공연장','9지부의 뜰']);
for(const [id,label] of Object.entries(placeLabels)){
  const v=viewpoints[id];assert.equal(placeName(v.x,v.z),label,id);
}
const backDistance=bounds.back-Math.min(...trailPoints().map(p=>p[1]));
assert.ok(backDistance>6&&backDistance<8);
assert.equal(benches.length,24);assert.equal(benches.filter(b=>!b.indoor).length,21);
assert.equal(seats.filter(s=>s.outdoor).length,63);
assert.ok(!canWalk(ballotBox.x,ballotBox.z));

const camera={...viewpoints.hall,y:1.65},aspect=16/9;
function pick(camera,point){
  const uv=screenPoint(basis(camera),point,aspect);assert.ok(uv);
  return sceneTarget(world,camera,2*uv.x-1,1-2*uv.y,aspect);
}
for(const zoom of [.5,1,2.5]){
  const cam={...camera,zoom},point=[.38,1.4,.1];
  for(const aspect of [16/9,9/16]){
    const one=screenPoint(basis(camera),point,aspect),scaled=screenPoint(basis(cam),point,aspect);
    assert.ok(Math.abs((scaled.x-.5)-(one.x-.5)*zoom)<1e-9);
    assert.ok(Math.abs((scaled.y-.5)-(one.y-.5)*zoom)<1e-9);
  }
  const target=pick(cam,[.3,.9,.42]);assert.equal(target?.type,'ballot');
  const ground=pick(cam,[.8,floorY(.8,.6),.6]);
  assert.equal(ground?.type,'floor');assert.ok(Math.hypot(ground.x-.8,ground.z-.6)<.06);
}
// Check the full width of every birch, including the ones shifted by roof clearance.
const trail=trailPoints();
for(const tree of world.faces.filter(face=>face.mat.startsWith('birch'))){
  const [a,b]=tree.pts,steps=Math.ceil(tree.w/.12);
  for(let i=0;i<=steps;i++){
    const x=a[0]+(b[0]-a[0])*i/steps,z=a[2]+(b[2]-a[2])*i/steps;
    for(let j=0;j<trail.length;j++){
      const [sx,sz]=trail[j],[ex,ez]=trail[(j+1)%trail.length],dx=ex-sx,dz=ez-sz;
      const t=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(dx*dx+dz*dz)));
      assert.ok(Math.hypot(x-sx-t*dx,z-sz-t*dz)>1.75,'Tree intrudes on 1.4 m trail shoulder');
    }
  }
}
assert.equal(pick(camera,[0,.9,.42])?.type,'ballot');
const floor=pick(camera,[1.5,floorY(1.5,1.3),1.3]);
assert.equal(floor?.type,'floor');assert.ok(Math.abs(floor.x-1.5)<.06&&Math.abs(floor.z-1.3)<.06);
assert.ok(routeTo(camera.x,camera.z,floor).length>0);
const ring=[];drawDestination(ring,floor,600);assert.equal(ring.length,48);
const expired=[];drawDestination(expired,floor,1250);assert.equal(expired.length,0);
const art=world.art[0],eye=art.c.map((v,i)=>v+2.5*art.n[i]),artCamera={x:eye[0],y:eye[1],z:eye[2],yaw:Math.atan2(-art.n[0],art.n[2]),pitch:0};
assert.deepEqual(pick(artCamera,art.c),{type:'art',id:catalog.works[0].id});
assert.ok(world.faces.some(face=>face.target==='keeper'));
const insideWall={x:7,y:1.65,z:0,yaw:Math.PI/2,pitch:-.12};
assert.notEqual(pick(insideWall,[16,0,0])?.type,'floor','occluding gallery wall');
assert.equal(speechDuration,10000);assert.equal(speechExpiry(1000,3200,22),7822);
assert.equal(speechExpiry(1000,11000,22),22);assert.equal(speechExpiry(1000,900,22),10022);
assert.equal(exhibitForVisitors(cleanContent({...content,readings:[]},catalog)).readings.length,0);
const invalid=structuredClone(content);invalid.readings[0].body='';
assert.throws(()=>cleanContent(invalid,catalog),/invalid_content/);
// Opening after a publication starts at the new first item. Keep explicit navigation during a slow refresh.
const controls=new Map();
const dialog={open:false,showModal(){this.open=true;},addEventListener(){},querySelector(id){
  if(!controls.has(id))controls.set(id,{replaceChildren(){}});return controls.get(id);
}};
globalThis.Option=class {constructor(label,value){this.label=label;this.value=value;}};
let release;
globalThis.fetch=()=>new Promise(resolve=>{release=pages=>resolve({ok:true,json:async()=>({readings:pages})});});
const open=makeReadingRoom(dialog,()=>content.readings);
const swapped=[...content.readings].reverse();
let opened=open();release(swapped);await opened;
assert.equal(dialog.querySelector('#reading-title').textContent,swapped[0].title);
opened=open();dialog.querySelector('#reading-next').onclick();release(swapped);await opened;
assert.equal(dialog.querySelector('#reading-title').textContent,swapped[1].title);
opened=open();release([]);await opened;assert.equal(dialog.querySelector('#reading-none').hidden,false);
console.log('PASS refreshed devotional ordering, explicit navigation and empty publication');
console.log('PASS place names, compact trail, 24 benches, visible 3D ballot/art/ground, occlusion, clickable floor path and ring, speech expiry, readings');
