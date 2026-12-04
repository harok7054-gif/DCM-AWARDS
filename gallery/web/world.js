import {exhibitPosition} from './placements.js?rev=dcm91';
import {scalePlan,inside,benches,ballotBox,eastWindow} from './layout.js?rev=dcm91';
import {buildParkLights} from './park-lights.js?rev=dcm91';
import {buildPark} from './park.js?rev=dcm91';
export {bounds,viewpoints,canWalk,inside} from './layout.js?rev=dcm91';
// Coordinates are in metres. +z is the snowfield in front of the pavilion.
export const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
const NX = [-1,0,0], NZ = [0,0,-1];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const minus=(a,b)=>a.map((value,i)=>value-b[i]);
export const scale=(v,k)=>v.map(value=>value*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const shifted=(c,a,s,b,t)=>c.map((v,i)=>v+a[i]*s+b[i]*t);
const rgb=hex=>[0,1,2].map(i=>parseInt(hex.slice(i*2,i*2+2),16)/255);
const white=[1,1,1];
const baseLens=1/Math.tan(59*Math.PI/360);
const roofWidth=17.78,roofDepth=12.94;
export function makeWorld(works,garden={}) {
  const faces=[], art=[], materials={
    plain:null, entrysign:{sign:true},benchwood:'assets/benchwood.webp', charcoal:'assets/charcoal.webp',oak:'assets/oak.webp',floor:'assets/floor.webp',
    snow:'assets/snow.webp',backwall:'assets/backwall.webp',sidewall:'assets/sidewall.webp',innerwall:'assets/innerwall.webp',
    birch0:'assets/birch0.png',birch1:'assets/birch1.png'
  };
  function panel(c,u,v,w,h,mat='plain',color=white,rep=[1,1],twoSided=false) {
    const tint=typeof color==='string'?rgb(color):color, norm=cross(u,v);
    faces.push({c,u,v,w,h,mat,tint,rep,twoSided,norm,
      pts:[shifted(c,u,-w/2,v,-h/2),shifted(c,u,w/2,v,-h/2),shifted(c,u,w/2,v,h/2),shifted(c,u,-w/2,v,h/2)]});
  }
  function box(c,w,h,d,mat,color,repeat=[1,1]) {
    const [x,y,z]=c;
    const base=typeof color==='string'?rgb(color):color;
    const shade=k=>base.map(n=>n*k);
    panel([x,y,z+d/2],X,Y,w,h,mat,shade(.96),repeat);
    panel([x,y,z-d/2],NX,Y,w,h,mat,shade(.84),repeat);
    panel([x+w/2,y,z],NZ,Y,d,h,mat,shade(.90),repeat);
    panel([x-w/2,y,z],Z,Y,d,h,mat,shade(.83),repeat);
    panel([x,y+h/2,z],X,NZ,w,d,mat,shade(1),repeat);
    panel([x,y-h/2,z],X,Z,w,d,mat,shade(.7),repeat);
  }
  buildPark(faces,panel,box,materials,garden);
  const lighting=buildParkLights(faces,garden.lights!==false);
  let seed=137;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  function tree(x,z,h,k,rot=0) {
    const width=h*.95,axis=[Math.cos(rot),0,Math.sin(rot)];
    // Keep the whole foliage card outside the scaled roof, including rotated branches.
    const clearX=roofWidth*scalePlan/2+.70+Math.abs(axis[0])*width/2;
    const clearZ=roofDepth*scalePlan/2+.70+Math.abs(axis[2])*width/2;
    const overlapX=clearX-Math.abs(x),overlapZ=clearZ-Math.abs(z);
    if(overlapX>0&&overlapZ>0){
      if(overlapX<overlapZ)x=(x<0?-1:1)*clearX;
      else z=(z<0?-1:1)*clearZ;
    }
    panel([x,h*.5-.07,z],axis,Y,width,h,'birch'+k,white,[1,1],true);
  }
  for(let i=0;i<102;i++) {
    const a=i*2.4, rad=44+rand()*13,h=3+rand()*6;
    tree(Math.sin(a)*rad,Math.cos(a)*rad,h,i%2,-a);
  }
  // Keep the full birch silhouettes clear of the walking loop and the outdoor exhibits.
  const trailBirches=[
    [-21.9,.55,8,0,1.22],[-12.85,.8,7,1,1.46],[-22.9,-7.4,9.2,0,1.03],
    [12.8,-4.05,7.3,1,1.40],[12.6,1.3,6.7,0,1.56],
    [-22.4,12.8,6.3,1,.2],[-8.8,-9.8,6.7,1,.05]
  ];
  for(const [x,z,h,k,r] of trailBirches)tree(x,z,h,k,r);
  for(const [x,z,h,kind,angle] of [[-37,-4.7,7.2,0,.4],[-36.7,12.6,6.8,1,.25],[-26,17,8,0,-.4],[19,22,6,1,.1],[21,22,8,0,.3],[-15,26,7,0,-.4],[15,11,6,1,-.5]])tree(x,z,h,kind,angle);
  for(let i=0;i<18;i++)tree(-26+(i%10)*5.4,-24.4-Math.floor(i/10)*5.3,3.2+rand()*3.2,i%2,rand()*1.7);
  const buildingStart=faces.length;
  box([0,-.022,0],17.56,.09,12.75,'plain','8c8c85');
  box([0,4.32,0],17.72,.29,12.89,'charcoal',white,[6,1]);
  box([0,4.495,0],roofWidth,.075,roofDepth,'snow',white,[4,3]);
  const h=4.27,zf=6.20,zb=-6.20,xw=8.60;
  for(const s of [-1,1]){
    const mid=s*(xw+2.25)/2,width=xw-2.25;
    panel([mid,h/2,zf],X,Y,width,h,'charcoal',white,[width/2.9,1]);
    panel([mid,h/2,zf-.24],NX,Y,width,h,'innerwall');
    panel([s*2.25,1.85,zf-.12],s===1?Z:NZ,Y,.24,3.7,'oak');
  }
  panel([0,4.0,zf],X,Y,4.5,.63,'charcoal',white,[1.5,.38]);
  panel([0,4.0,zf-.24],NX,Y,4.5,.63,'innerwall');
  panel([-4.55,2.04,6.226],X,Y,2.38,.595,'entrysign');
  panel([0,h/2,zb],NX,Y,xw*2,h,'charcoal',white,[6,1]);
  panel([0,h/2,zb+.16],X,Y,xw*2-.25,h,'backwall');
  panel([-xw,h/2,0],Z,Y,12.4,h,'charcoal',white,[4,1]);
  panel([-xw+.16,h/2,0],NZ,Y,12.08,h,'innerwall');
  // Real opening on the eastern wall with four recessed reveals.
  const near=eastWindow.nearZ/scalePlan,far=eastWindow.farZ/scalePlan;
  const sill=eastWindow.sill-.0275,lintel=eastWindow.lintel+.0275;
  const sideSections=[[-6.2,near,0,h],[far,6.2,0,h],[near,far,0,sill],[near,far,lintel,h]];
  for(const [a,b,lo,hi] of sideSections){
    panel([xw,(lo+hi)/2,(a+b)/2],NZ,Y,b-a,hi-lo,'charcoal',white,[Math.max(.1,(b-a)/2.9),1]);
    panel([xw-.16,(lo+hi)/2,(a+b)/2],Z,Y,b-a,hi-lo,'sidewall');
  }
  for(const z of [near,far])box([8.51,(sill+lintel)/2,z],.25,lintel-sill,.07,'plain','655b4e');
  for(const y of [sill,lintel])box([8.51,y,(near+far)/2],.29,.055,far-near+.05,'oak','e4d0a1');
  panel([0,.041,0],X,NZ,17.15,12.28,'floor');
  panel([0,4.165,0],X,Z,17.15,12.28,'oak',[.94,.86,.75],[5,3]);
  // Entry jambs, warm recessed reveals and a thin bronze cross beside the door.
  for(const side of [-1,1])box([side*2.24,1.85,6.09],.11,3.7,.28,'oak','e6cfab');
  box([0,3.72,6.08],4.53,.105,.29,'oak','dfc79c');
  box([3.40,2.26,6.255],.09,1.18,.07,'plain','c5a16a');
  box([3.40,2.43,6.27],.65,.09,.07,'plain','cfac73');
  // The crown light, slim track lights and skirting give scale inside.
  for(const z of [-5.95,5.9]) {
    if(z<0){box([0,.13,z],16.94,.17,.05,'oak','c2ad90');box([0,4.03,z],16.94,.04,.10,'plain','ffe2a8');}
  }
  for(const s of [-1,1]) {
    box([s*8.38,.13,0],.09,.17,12,'oak','b39c7f');
    box([s*8.33,4.01,0],.07,.047,11.92,'plain','ffe2ac');
    box([s*4.7,4.045,0],.068,.12,11,'plain','37342e');
    for(const z of [-4.6,-1.5,1.7,4.25]){
      box([s*4.7,3.90,z],.17,.20,.22,'plain','35312d');
      panel([s*4.7,3.794,z],X,Z,.13,.16,'plain','fff0bc');
    }
  }

  // Scale the plan, including wall openings, while preserving wall and eye height.
  for(const f of faces.slice(buildingStart)){
    for(const p of [f.c,...f.pts]){p[0]*=scalePlan;p[2]*=scalePlan;}
    if(f.u[1]===0)f.w*=scalePlan;
    if(f.v[1]===0)f.h*=scalePlan;
  }
  for(const b of benches.filter(b=>b.indoor)){
    box([b.x,b.seat-.09,b.z],b.width,.18,b.depth,'benchwood','f4e7d4');
    for(const side of [-1,1])box([b.x+side*b.width*.39,(b.seat-.15)/2,b.z],.28,b.seat-.15,b.depth*.85,'benchwood','dcc2a2');
  }
  const startBox=faces.length,{x:bx,z:bz}=ballotBox;
  box([bx,.11,bz],1.1,.13,.91,'plain','87704e');
  box([bx,.42,bz],.72,.55,.63,'oak','d8c19a');
  box([bx,.91,bz],1.02,.63,.82,'plain','476453');
  box([bx,1.245,bz],1.08,.07,.86,'plain','c7ad77');
  box([bx,1.287,bz-.05],.49,.011,.09,'plain','262f2a');
  panel([bx+.12,1.34,bz-.065],X,[0,.88,-.47],.19,.16,'plain','fff4d4',[1,1],true);
  materials.ballotLabel={plaque:'투표함',sub:'DCM AWARDS'};
  for(const side of [-1,1])panel([bx,.93,bz+side*.417],side===1?X:NX,Y,.79,.31,'ballotLabel');
  for(const f of faces.slice(startBox))f.target='ballot';
  for(const w of works){
    const p=exhibitPosition(w);if(!p)continue;
    const outdoor=p.area==='trail',normal=[p.nx,0,p.nz],u=[p.nz,0,-p.nx],c=[p.x,outdoor?1.78:2.02,p.z];
    const faceStart=faces.length;
    if(outdoor){
      for(const side of [-.83,.83])box([p.x+u[0]*side-normal[0]*.12,.68,p.z+u[2]*side-normal[2]*.12],.13,1.36,.13,'charcoal','544f44');
      panel(c.map((n,i)=>n-normal[i]*.055),u,Y,2.24,2.24,'benchwood','c9bda7',[1,1],true);
    }
    const pos=d=>c.map((n,i)=>n+normal[i]*d);
    panel(pos(.001),u,Y,2.22,2.22,'plain','7f6d54');
    panel(pos(.025),u,Y,2.16,2.16,'plain','b69a73');
    panel(pos(.031),u,Y,2.09,2.09,'plain','f3eddf');
    materials['work'+w.no]=w.image;
    panel(pos(.038),u,Y,1.94,1.94,'work'+w.no);
    const label='label'+w.no;
    materials[label]={label:w.no+'   '+w.title,en:w.en};
    const lc=shifted(c,u,1.05,Y,-1.26);
    panel(lc.map((n,i)=>n+normal[i]*.027),u,Y,.85,.235,label);
    for(const f of faces.slice(faceStart)){if(outdoor)f.outdoor=true;f.target='art';f.workId=w.id;}
    art.push({outdoor,id:w.id,c:pos(.039),u,n:normal,width:2.22,
      view:{x:c[0]+normal[0]*3.65,z:c[2]+normal[2]*3.65,yaw:Math.atan2(-normal[0],normal[2]),pitch:.10}});
  }
  for(let i=0;i<faces.length;i++){
    const f=faces[i];f.outdoor=!!f.outdoor||i<buildingStart;
    const exterior=f.outdoor||!inside(f.c[0],f.c[2])||f.c[1]>4.23;
    f.exposure=exterior?(f.target==='art'?.68:1):0;
    f.radius=Math.max(...f.pts.map(p=>Math.hypot(p[0]-f.c[0],p[1]-f.c[1],p[2]-f.c[2])));
  }
  return {faces,art,materials,lighting};
}
export function basis(camera){
  const a=camera.yaw,b=camera.pitch,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
  return {r:[ca,0,sa],u:[-sa*sb,cb,ca*sb],f:[sa*cb,sb,-ca*cb],pos:[camera.x,camera.y??1.65,camera.z],lens:baseLens*(camera.zoom??1)};
}
export function pickArt(world,camera,dx,dy,aspect){
  const interior=inside(camera.x,camera.z);
  const {r,u,f,pos,lens}=basis(camera),k=1/lens;
  const ray=f.map((v,i)=>v+r[i]*dx*k*aspect+u[i]*dy*k);
  let nearest=null,dist=13;
  for(const a of world.art){
    if(interior===a.outdoor)continue;
    const denom=dot(ray,a.n);if(denom>=-.02)continue;
    const t=dot(minus(a.c,pos),a.n)/denom;if(t<=0||t>dist)continue;
    const d=minus(pos.map((v,i)=>v+ray[i]*t),a.c);
    if(Math.abs(dot(d,a.u))<a.width/2+.10&&Math.abs(d[1])<a.width/2+.12){nearest=a;dist=t;}
  }
  return nearest;
}

