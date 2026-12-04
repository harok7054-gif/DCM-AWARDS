import {bridge, districtLamps, floorY, gazebo, scalePlan, streetLamps} from './layout.js?rev=dcm91';
import {districtCourt, uptStage} from './venue-layout.js?rev=dcm91';

const tau = Math.PI*2;
const hex = s => [0,2,4].map(i => parseInt(s.slice(i,i+2),16)/255);

// One small light map covers the park. Both renderers sample it at world coordinates,
// so the pools stay on the snow, timber and visitors when the camera moves.
export const fieldSize=256, fieldWidth=96;
const texelsPerMetre=(fieldSize-1)/fieldWidth;
export function bakeLightField(sources) {
  const values=new Float32Array(fieldSize*fieldSize);
  for (const {x,z,radius,power} of sources) {
    const u=(x+fieldWidth/2)*texelsPerMetre,v=(z+fieldWidth/2)*texelsPerMetre;
    const r=radius*texelsPerMetre;
    const left=Math.max(0,Math.floor(u-r)),right=Math.min(fieldSize-1,Math.ceil(u+r));
    const top=Math.max(0,Math.floor(v-r)),bottom=Math.min(fieldSize-1,Math.ceil(v+r));
    for (let j=top;j<=bottom;j++) for (let i=left;i<=right;i++) {
      const d2=((u-i)**2+(v-j)**2)/(r*r);
      if (d2<1) values[j*fieldSize+i]+=power*(1-d2)**2;
    }
  }
  return Uint8Array.from(values,v => Math.round(255*Math.min(1,v)));
}
export function sampleLightField(bytes,x,z) {
  const u=(x+fieldWidth/2)*texelsPerMetre,v=(z+fieldWidth/2)*texelsPerMetre;
  if (u<0||u>=fieldSize-1||v<0||v>=fieldSize-1) return 0;
  const i=Math.floor(u),j=Math.floor(v),k=j*fieldSize+i,dx=u-i,dz=v-j;
  return ((1-dz)*(bytes[k]+dx*(bytes[k+1]-bytes[k]))+
    dz*(bytes[k+fieldSize]+dx*(bytes[k+fieldSize+1]-bytes[k+fieldSize])))/255;
}

export function buildParkLights(faces,enabled) {
  const halos=[],sources=[];
  function face(pts,col,shade=1,emission=0) {
    const c=[0,1,2].map(i=>(pts[0][i]+pts[1][i]+pts[2][i]+pts[3][i])/4);
    faces.push({pts,c,mat:'plain',tint:col.map(n=>n*shade),rep:[1,1],twoSided:true,
      outdoor:true,emission,w:Math.hypot(pts[1][0]-pts[0][0],pts[1][2]-pts[0][2])});
  }
  function ring(x,y,z,r,sides) {
    return Array.from({length:sides},(_,i)=>[x+r*Math.cos(tau*i/sides),y,z+r*Math.sin(tau*i/sides)]);
  }
  function band(x,y,z,r1,height,r2,col,sides=6,emission=0) {
    const lower=ring(x,y,z,r1,sides),upper=ring(x,y+height,z,r2,sides);
    const color=hex(col);
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      face([lower[i],lower[j],upper[j],upper[i]],color,.78+.22*(.5+.5*Math.cos(tau*i/sides-.6)),emission);
    }
  }
  function glow(x,y,z,radius,bias) {halos.push({x,y,z,radius,bias});}
  function lamp(x,z) {
    const base=floorY(x,z)-.04;
    // A stone shoe, dark fluted standard, brass collar and six-pane lantern.
    band(x,base,z,.205,.15,.185,'797467');
    band(x,base+.14,z,.13,.24,.085,'384648');
    band(x,base+.36,z,.084,2.04,.052,'3a494b');
    band(x,base+2.35,z,.085,.09,.09,'a0804c');
    band(x,base+2.43,z,.10,.10,.22,'495151');
    band(x,base+2.53,z,.145,.35,.20,'ddd9c6',6,1);
    for (let i=0;i<6;i++) {
      const a=tau*i/6,c=Math.cos(a),s=Math.sin(a);
      const x0=x+.149*c,z0=z+.149*s,x1=x+.205*c,z1=z+.205*s;
      const dx=.014*s,dz=-.014*c;
      face([[x0-dx,base+2.53,z0-dz],[x0+dx,base+2.53,z0+dz],
        [x1+dx,base+2.89,z1+dz],[x1-dx,base+2.89,z1-dz]],hex('5b6259'));
    }
    band(x,base+2.88,z,.246,.055,.254,'405052');
    band(x,base+2.93,z,.254,.14,.047,'53605c');
    band(x,base+3.07,z,.041,.065,0,'ae905c');
    glow(x,base+2.71,z,.98,.208);
    sources.push({x,z,radius:5.15,power:.93});
  }
  for (const [x,z] of streetLamps) lamp(x,z);
  // Aim the four perimeter lights inwards so the map and entrance sign stay legible.
  for (const [x,z] of districtLamps) {
    sources.push({x:districtCourt.x+(x-districtCourt.x)*.48,
      z:districtCourt.z+(z-districtCourt.z)*.51,radius:8.5,power:.75});
  }

  const cord=hex('5c5144'),socket=hex('655743');
  function wire(a,b,width,col) {
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)||1;
    const sx=width*dz/len,sz=-width*dx/len;
    face([[a[0]+sx,a[1],a[2]+sz],[b[0]+sx,b[1],b[2]+sz],
      [b[0]-sx,b[1],b[2]-sz],[a[0]-sx,a[1],a[2]-sz]],col);
    face([a,b,[b[0],b[1]-width*1.5,b[2]],[a[0],a[1]-width*1.5,a[2]]],col);
  }
  // A parabolic sag between every two anchors; sockets stay vertical as the cord slopes.
  function strand(a,b,sag,spacing=.83,bulb=.072) {
    const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/spacing));
    const point=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
    let previous=a;
    for (let i=0;i<n;i++) {
      const [x,y,z]=point((i+.5)/n),next=point((i+1)/n);
      wire(previous,[x,y,z],.012,cord);wire([x,y,z],next,.012,cord);previous=next;
      const neck=y-.09;
      // Two crossed socket faces and a faceted drop of opal glass.
      face([[x-.025,y,z],[x+.025,y,z],[x+.025,neck,z],[x-.025,neck,z]],socket);
      face([[x,y,z-.025],[x,y,z+.025],[x,neck,z+.025],[x,neck,z-.025]],socket);
      band(x,neck-bulb*1.65,z,0,bulb*.78,bulb,'e0dacc',5,1);
      band(x,neck-bulb*.87,z,bulb,bulb*.87,.024,'e0dacc',5,1);
      glow(x,neck-bulb*.85,z,bulb*5.3,bulb*1.1);
      sources.push({x,z,radius:2.8,power:.17});
    }
  }
  const eaveX=8.86*scalePlan,eaveZ=6.46*scalePlan,eaveY=4.25;
  for (const side of [-1,1]) {
    for (let i=0;i<4;i++) {
      const x0=eaveX*(i/2-1),x1=eaveX*((i+1)/2-1);
      strand([x0,eaveY,side*eaveZ],[x1,eaveY,side*eaveZ],.25);
    }
    for (let i=0;i<3;i++) {
      const z0=eaveZ*(2*i/3-1),z1=eaveZ*(2*(i+1)/3-1);
      strand([side*eaveX,eaveY,z0],[side*eaveX,eaveY,z1],.23);
    }
    const {x,z}=gazebo,d=2.48;
    strand([x-d,2.99,z+side*d],[x+d,2.99,z+side*d],.24,.64);
    strand([x+side*d,2.99,z-d],[x+side*d,2.99,z+d],.24,.64);
    const postZ=[bridge.start+.35,bridge.start+1.55,(bridge.start+bridge.end)/2,bridge.end-1.55,bridge.end-.35];
    const rail=z=>[side*(bridge.half+.065),floorY(0,z)+.91,z];
    for (let i=1;i<postZ.length;i++) strand(rail(postZ[i-1]),rail(postZ[i]),.10,.63,.054);
  }
  const {x,z}=uptStage;
  strand([x+1.13,3.49,z-4.47],[x+1.13,3.49,z+4.47],.37,.67);
  return {enabled,halos,field:bakeLightField(sources)};
}
