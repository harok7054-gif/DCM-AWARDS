// Coordinates are in metres. +z is the snowfield in front of the pavilion.
export const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
const NX = [-1,0,0], NZ = [0,0,-1];
export const bounds = { left:-8.6, right:8.6, front:6.2, back:-6.2, door:2.25 };
export const viewpoints = {
  outside:{x:10.6,z:23.2,yaw:-.43,pitch:.035},
  door:{x:0,z:8.45,yaw:0,pitch:.055},
  hall:{x:0,z:3.85,yaw:0,pitch:.045}
};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const minus=(a,b)=>a.map((value,i)=>value-b[i]);
export const scale=(v,k)=>v.map(value=>value*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const shifted=(c,a,s,b,t)=>c.map((v,i)=>v+a[i]*s+b[i]*t);
const rgb=hex=>[0,1,2].map(i=>parseInt(hex.slice(i*2,i*2+2),16)/255);
const white=[1,1,1];
export function makeWorld(works) {
  const faces=[], art=[], materials={
    plain:null, entrysign:{sign:true},benchwood:'assets/benchwood.webp', charcoal:'assets/charcoal.webp',oak:'assets/oak.webp',floor:'assets/floor.webp',
    snow:'assets/snow.webp',snowfield:'assets/snowfield.webp',backwall:'assets/backwall.webp',sidewall:'assets/sidewall.webp',innerwall:'assets/innerwall.webp',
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
  // All visible surface normals point towards the visitor.
  panel([0,-.085,0],X,NZ,240,240,'snow',white,[34,34]);
  panel([0,-.076,0],X,NZ,84,84,'snowfield');
  // Distant wooded horizon: opaque landscape strips, plus cutout birches at differing depths.
  let seed=137;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  const ridgeY=a=>3.15+1.48*Math.cos(a*3)+.76*Math.sin(a*7)+.29*Math.cos(a*15);
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40,b=(i+1)*Math.PI/40,mid=(a+b)/2,rad=69;
    const left=[Math.sin(a)*rad,-.4,Math.cos(a)*rad],right=[Math.sin(b)*rad,-.4,Math.cos(b)*rad];
    const topL=[left[0],ridgeY(a),left[2]],topR=[right[0],ridgeY(b),right[2]];
    panel([(left[0]+right[0])/2,1.1,(left[2]+right[2])/2],[Math.cos(mid),0,-Math.sin(mid)],Y,6,3,'plain',[.71,.76,.79],[1,1],true);
    faces.at(-1).pts=[left,right,topR,topL];
  }
  function tree(x,z,h,k,rot=0) {
    panel([x,h*.5-.07,z],[Math.cos(rot),0,Math.sin(rot)],Y,h*.95,h,'birch'+k,white,[1,1],true);
  }
  for(let i=0;i<102;i++) {
    const a=i*2.4, rad=44+rand()*13,h=3+rand()*6;
    tree(Math.sin(a)*rad,Math.cos(a)*rad,h,i%2,-a);
  }
  for(const [x,z,h,k,r] of [[-12,1,8,0,.03],[-14,2.8,7,1,.35],[-13,-5,9.2,0,0],[13,-4,7.3,1,-.5],[14,-1.9,6.7,0,.23],[-19,12,6.3,1,.2],[-10.8,-8,6.7,1,0]])tree(x,z,h,k,r);
  // A narrow series of stone slabs marks the accessible approach across the snow.
  for(let i=0;i<12;i++){
    const z=6.65+i*.98; panel([0,-.052,z],X,NZ,3.14,.86,'plain',i%2?'b4bcc0':'bac0c1');
  }
  box([0,-.022,0],17.56,.09,12.75,'plain','8c8c85');
  box([0,4.32,0],17.72,.29,12.89,'charcoal',white,[6,1]);
  box([0,4.495,0],17.78,.075,12.94,'snow',white,[4,3]);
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
  const sideSections=[[-6.2,3.65,0,h],[5.48,6.2,0,h],[3.65,5.48,0,1.03],[3.65,5.48,3.16,h]];
  for(const [a,b,lo,hi] of sideSections){
    panel([xw,(lo+hi)/2,(a+b)/2],NZ,Y,b-a,hi-lo,'charcoal',white,[Math.max(.1,(b-a)/2.9),1]);
    panel([xw-.16,(lo+hi)/2,(a+b)/2],Z,Y,b-a,hi-lo,'sidewall');
  }
  for(const z of [3.65,5.48])box([8.51,2.1,z],.25,2.18,.07,'plain','655b4e');
  for(const y of [1.035,3.16])box([8.51,y,4.565],.29,.055,1.88,'oak','e4d0a1');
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
  box([0,.57,0],3.9,.19,.93,'benchwood','f4e7d4',[1,1]);
  for(const x of [-1.54,1.54]) box([x,.282,0],.24,.48,.80,'benchwood','dcc2a2');
  for(const w of works){
    const normal=w.wall==='back'?Z:w.wall==='right'?NX:X;
    const u=w.wall==='back'?X:w.wall==='right'?Z:NZ;
    const c=w.wall==='back'?[w.offset,2.02,-5.93]:[w.wall==='right'?8.30:-8.30,2.02,w.offset];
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
    art.push({id:w.id,c:pos(.039),u,n:normal,width:2.22,
      view:{x:c[0]+normal[0]*3.65,z:c[2]+normal[2]*3.65,yaw:Math.atan2(-normal[0],normal[2]),pitch:.10}});
  }
  return {faces,art,materials};
}
export function inside(x,z){return Math.abs(x)<8.55 && z>-6.12 && z<6.13;}
export function canWalk(x,z){
  if(x<-28||x>28||z<-23||z>35)return false;
  const r=.24;
  const hit=(a,b,c,d)=>x>a-r&&x<b+r&&z>c-r&&z<d+r;
  return !(hit(-8.7,8.7,-6.26,-6.01)||hit(-8.69,-8.42,-6.26,6.26)||
    hit(8.42,8.7,-6.26,6.26)||hit(-8.65,-2.24,5.96,6.26)||hit(2.24,8.65,5.96,6.26)||hit(-1.95,1.95,-.47,.47));
}
export function basis(camera){
  const a=camera.yaw,b=camera.pitch,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
  return {r:[ca,0,sa],u:[-sa*sb,cb,ca*sb],f:[sa*cb,sb,-ca*cb],pos:[camera.x,1.65,camera.z]};
}
export function pickArt(world,camera,dx,dy,aspect){
  if(!inside(camera.x,camera.z))return null;
  const {r,u,f,pos}=basis(camera), k=Math.tan(Math.PI*59/360);
  const ray=f.map((v,i)=>v+r[i]*dx*k*aspect+u[i]*dy*k);
  let nearest=null,dist=13;
  for(const a of world.art){
    const denom=dot(ray,a.n);if(denom>=-.02)continue;
    const t=dot(minus(a.c,pos),a.n)/denom;if(t<=0||t>dist)continue;
    const d=minus(pos.map((v,i)=>v+ray[i]*t),a.c);
    if(Math.abs(dot(d,a.u))<a.width/2+.10&&Math.abs(d[1])<a.width/2+.12){nearest=a;dist=t;}
  }
  return nearest;
}

