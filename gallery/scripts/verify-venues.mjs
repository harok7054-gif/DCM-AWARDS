import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openDatabase} from '../server/local.mjs';
import {roomRequest} from '../server/room.js';
import {canWalk,nearestSeat,routeTo,standingSpot,trailPoints,gazebo,viewpoints} from '../web/layout.js';
import {atConcert,concertApproach,concertChairs,onUptPlatform,courtPoint,courtUV,districtCourt,uptStage} from '../web/venue-layout.js';
import {districtAtUV,districts} from '../web/district-map.js';
import {blankBranchNews,branchLabels,youtubeVideoId} from '../web/venue-settings.js';
import {drawUptPerformance,uptPerformers} from '../web/upt-stage.js';
import {makeWorld} from '../web/world.js';
import {makeDistrictBoard} from '../web/district-board.js';

assert.equal(districtCourt.width*districtCourt.depth,17.15*12.28*1.5/2);
assert.deepEqual(districts.map(d=>d.label),Object.values(branchLabels));
for(const d of districts){
  const point=courtPoint(d.u,d.v),uv=courtUV(point.x,point.z);
  assert.equal(districtAtUV(uv.u,uv.v),d.id);
  assert.ok(canWalk(point.x,point.z)&&routeTo(viewpoints.east.x,viewpoints.east.z,point).length,d.label);
  for(let a=0;a<48;a++)assert.equal(districtAtUV(d.u+.27*Math.cos(a*Math.PI/24)/districtCourt.width,d.v+.27*Math.sin(a*Math.PI/24)/districtCourt.depth),d.id);
}
for(const [u,v] of [[.5,.8],[.04,.4],[.93,.6],[.5,1.01],[0,0],[1,1],[NaN,0]])assert.equal(districtAtUV(u,v),null);
assert.deepEqual(uptPerformers.map(p=>p.gender),['male','female','male','female','male']);
assert.equal(uptPerformers[2].instrument,'guitar');assert.equal(uptPerformers[2].x,0);
const camera={...viewpoints.upt,y:1.64},g1=[],g2=[],still1=[],still2=[];
drawUptPerformance(g1,uptStage,120,camera);drawUptPerformance(g2,uptStage,700,camera);
drawUptPerformance(still1,uptStage,120,camera,true);drawUptPerformance(still2,uptStage,700,camera,true);
assert.ok(g1.length&&g2.length);assert.notDeepEqual(g1,g2);assert.deepEqual(still1,still2);
const world=makeWorld([]),tile=world.faces.find(f=>f.mat==='districtMosaic');
assert.equal(tile.w,districtCourt.width);assert.equal(tile.h,districtCourt.depth);
assert.ok(tile.pts[0][0]<tile.pts[1][0]&&tile.pts[0][2]>tile.pts[3][2]);
assert.deepEqual([1,2].map(row=>concertChairs.filter(c=>c.row===row).length),[8,12]);
assert.ok(uptStage.x<gazebo.x-12&&atConcert(viewpoints.upt.x,viewpoints.upt.z));
assert.ok(trailPoints().every(([x,z])=>!atConcert(x,z))&&!atConcert(gazebo.x,gazebo.z));
for(const [x,z] of [[0,-9.05],[0,-12.35],[-3.6,-10.97]])assert.ok(canWalk(x,z));
assert.ok(onUptPlatform(uptStage.x,uptStage.z+3.8)&&!onUptPlatform(uptStage.x+2,uptStage.z));
for(let i=1;i<concertApproach.length;i++){
  const a=concertApproach[i-1],b=concertApproach[i];
  for(let t=0;t<=1;t+=.04)assert.ok(canWalk(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));
}
const seats=new Set(),db=await openDatabase();
async function room(action,data,token){
  const result=await roomRequest(new Request('https://gallery.test/api/room/'+action,{method:'POST',headers:token?{'X-Gallery-Token':token}:{},body:JSON.stringify(data)}),db);
  assert.ok(result.ok,action+' '+result.status);return result.json();
}
try{
  const guests=await Promise.all(concertChairs.map(()=>room('join',{place:'upt'})));
  await Promise.all(concertChairs.map(async (chair,i)=>{
    const p=standingSpot(chair);assert.ok(atConcert(p.x,p.z));assert.ok(canWalk(p.x,p.z));
    assert.ok(routeTo(viewpoints.loop.x,viewpoints.loop.z,p).length);
    assert.equal(nearestSeat(p.x,p.z,new Set()).id,chair.id);
    const result=await room('sit',{...p,yaw:Math.PI},guests[i].token);
    assert.equal(result.seat,chair.id);assert.ok(Math.abs(result.yaw-chair.yaw)<.001);
    assert.ok(Math.abs(Math.hypot(chair.x-uptStage.x,chair.z-uptStage.z)-(chair.row===1?4:6.4))<.001);seats.add(result.seat);
  }));
  assert.equal(seats.size,20);
  const late=await room('join',{place:'upt'}),expected=standingSpot(concertChairs[0]);
  const occupied=await room('sit',{...expected,yaw:Math.PI},late.token);
  assert.equal(occupied.posture,'ground');assert.equal(occupied.seat,null);
}finally{db.close();}
for(const url of ['https://youtu.be/abcdefghijk?t=27','https://m.youtube.com/watch?v=abcdefghijk','https://www.youtube.com/shorts/abcdefghijk','https://www.youtube.com/live/abcdefghijk','https://www.youtube-nocookie.com/embed/abcdefghijk'])assert.equal(youtubeVideoId(url),'abcdefghijk');
for(const url of ['https://www.youtube.com/playlist?list=PL930','https://youtube.com.invalid/watch?v=abcdefghijk','https://example.net','file:///abcdefghijk'])assert.equal(youtubeVideoId(url),null);

class Element{
  constructor(){this.children=[];this.textContent='';this.open=false;}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
  addEventListener(type,fn){this[type]=fn;}showModal(){this.open=true;}
}
const elements=new Map();
globalThis.document={getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},createElement(){return new Element();}};
const board=makeDistrictBoard(()=>{}),button=elements.get('district-news-button'),posts=elements.get('district-articles');
const boards=blankBranchNews();
board.place('seoul');assert.match(button.textContent,/서울/);board.update(boards);button.onclick();assert.match(posts.children[0].textContent,/아직/);
boards.seoul=[{date:'2026-12-01',title:'새 소식',body:'서울 본문'}];board.update(boards);
assert.equal(posts.children[0].children[1].textContent,'새 소식');board.update(blankBranchNews());assert.match(posts.children[0].textContent,/아직/);
board.place(null);assert.ok(button.hidden);
for(const file of ['upt-ensemble.mp3','district-map.webp','upt-marquee.webp'])assert.ok((await readFile(new URL('../web/assets/'+file,import.meta.url))).length>1000);
console.log('PASS half-size east court, nine walkable regions and boundaries, live open board, YouTube formats, 5 performers and reduced motion, 20 concurrent audience seats');
