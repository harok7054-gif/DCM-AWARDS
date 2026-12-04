import {bounds, gazebo} from './layout.js?rev=dcm91';
import {uptStage} from './venue-layout.js?rev=dcm91';

const cellSize=2.3, reach=12, top=7, tau=2*Math.PI;
let seed=701;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
// Fixed world-space columns give visitors the same flakes when walking or turning.
const patterns=Array.from({length:256},()=>({
  u:random(),v:random(),phase:random(),fall:.40+random()*.31,
  wind:random()*tau,radius:.012+random()*.016,onset:random()*.68,
  tint:random()<.5?[.88,.94,.99]:[.99,.99,1]
}));
function sheltered(x,y,z){
  if(y<4.55 && Math.abs(x)<bounds.right+.38 && Math.abs(z)<bounds.front+.37)return true;
  if(y<4.48 && Math.abs(x-gazebo.x)<3.25 && Math.abs(z-gazebo.z)<3.25)return true;
  return y<4.32 && Math.abs(x-uptStage.x)<1.28 && Math.abs(z-uptStage.z)<4.54;
}
export function appendSnowfall(faces,frame,epochMs,intensity,aspect,compact){
  if(intensity<=0)return;
  const [ex,ey,ez]=frame.pos,seconds=epochMs/1000;
  const x0=Math.floor((ex-reach-.5)/cellSize),x1=Math.floor((ex+reach+.5)/cellSize);
  const z0=Math.floor((ez-reach-.5)/cellSize),z1=Math.floor((ez+reach+.5)/cellSize);
  const laneCount=compact?1:2;
  for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++)for(let lane=0;lane<laneCount;lane++){
    const hash=Math.imul(ix,73856093)^Math.imul(iz,19349663)^Math.imul(lane,83492791);
    const p=patterns[(hash^(hash>>>12))&255];
    if(intensity<=p.onset)continue;
    const wind=seconds*.54+p.wind;
    const x=(ix+p.u)*cellSize+.29*Math.sin(wind);
    const z=(iz+p.v)*cellSize+.13*Math.cos(wind*.75);
    const dx=x-ex,dz=z-ez,distance=Math.hypot(dx,dz);
    if(distance>=reach)continue;
    const phase=p.phase+seconds*p.fall/top;
    const y=top*(1-(phase-Math.floor(phase))),dy=y-ey;
    if(sheltered(x,y,z))continue;
    const depth=dx*frame.f[0]+dy*frame.f[1]+dz*frame.f[2];
    if(depth<.35||Math.abs(dx*frame.r[0]+dz*frame.r[2])*frame.lens>aspect*depth+.10||
       Math.abs(dx*frame.u[0]+dy*frame.u[1]+dz*frame.u[2])*frame.lens>depth+.10)continue;
    const size=Math.min(p.radius,depth*.004)*Math.min(1,(intensity-p.onset)*4,
      reach-distance,y*3,(top-y)*2);
    if(size<.002)continue;
    const point=(axis,k)=>[x+axis[0]*k,y+axis[1]*k,z+axis[2]*k];
    faces.push({c:[x,y,z],mat:'plain',outdoor:true,twoSided:true,radius:size*1.3,
      tint:p.tint,rep:[1,1],pts:[point(frame.u,size*1.25),point(frame.r,size),
        point(frame.u,-size*1.25),point(frame.r,-size)]});
  }
}
