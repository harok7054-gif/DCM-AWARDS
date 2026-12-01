import {basis,dot,minus} from './world.js?rev=dcm6-20261201b';
import {canWalk,floorY} from './layout.js?rev=dcm6-20261201b';

const lens=1/Math.tan(59*Math.PI/360);
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function screenPoint(frame,point,aspect){
  const d=minus(point,frame.pos),depth=dot(d,frame.f);
  if(depth<=.1)return null;
  return {x:.5+.5*lens*dot(d,frame.r)/(depth*aspect),y:.5-.5*lens*dot(d,frame.u)/depth};
}
function triangle(origin,dir,a,b,c){
  const ab=minus(b,a),ac=minus(c,a),p=cross3(dir,ac),det=dot(ab,p);
  if(Math.abs(det)<1e-7)return Infinity;
  const from=minus(origin,a),u=dot(from,p)/det;
  if(u<0||u>1)return Infinity;
  const q=cross3(from,ab),v=dot(dir,q)/det;
  if(v<0||u+v>1)return Infinity;
  const t=dot(ac,q)/det;return t>.065?t:Infinity;
}
// Ray-test the visible polygons so the floor on the far side of a wall cannot receive a click.
export function sceneTarget(world,camera,x,y,aspect){
  const b=basis(camera),dir=b.f.map((f,i)=>f+(x*b.r[i]*aspect+y*b.u[i])/lens);
  const length=Math.hypot(...dir);dir.forEach((v,i)=>dir[i]=v/length);
  let best=100,hit=null;
  for(const face of world.faces){
    if(face.mat==='birch0'||face.mat==='birch1')continue; // Transparent foliage cards have no solid surface.
    const d=minus(face.c,b.pos),along=dot(d,dir),radius=face.radius;
    if(along+radius<0||along-radius>best||dot(d,d)-along*along>radius*radius+.001)continue;
    if(!face.twoSided&&face.norm&&dot(d,face.norm)>0)continue;
    const [a,c,e,f]=face.pts;
    const t=Math.min(triangle(b.pos,dir,a,c,e),triangle(b.pos,dir,a,e,f));
    if(t<best){best=t;hit=face;}
  }
  if(!hit)return null;
  if(hit.target)return {type:hit.target,id:hit.workId};
  if(dir[1]>=-.008)return null;
  const point=b.pos.map((p,i)=>p+dir[i]*best),[px,py,pz]=point;
  const n=cross3(minus(hit.pts[1],hit.pts[0]),minus(hit.pts[2],hit.pts[0]));
  if(Math.abs(n[1])<.38*Math.hypot(...n)||Math.abs(py-floorY(px,pz))>.28||!canWalk(px,pz))return null;
  return {type:'floor',x:px,z:pz};
}
export function drawDestination(faces,point,age){
  if(!point||age<0||age>=1250)return;
  const phase=age/1250;
  for(const [outer,width,tint] of [[.30+.41*phase,.044,[.20,.39,.33]],[.235+.41*phase,.030,[.99,.86,.53]]]){
    const circle=(i,r)=>{const a=i*Math.PI/12,x=point.x+r*Math.cos(a),z=point.z+r*Math.sin(a);
      return [x,floorY(x,z)+.043,z];};
    for(let i=0;i<24;i++){
      const pts=[circle(i,outer),circle(i+1,outer),circle(i+1,outer-width),circle(i,outer-width)];
      faces.push({pts,c:pts[0],rep:[1,1],mat:'plain',tint,twoSided:true,w:1});
    }
  }
}
