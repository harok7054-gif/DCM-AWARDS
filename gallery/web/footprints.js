import {isInPark,benchAt,creekZ,creekHalf,floorY} from './layout.js?rev=dcm91';
import {FOOTPRINT_LIFETIME_MS,footprintBatchSize} from './snow-time.js?rev=dcm91';

const binSize=3;
const bin=(x,z)=>Math.floor(x/binSize)+','+Math.floor(z/binSize);
const extent=values=>[Math.floor(Math.min(...values)/binSize),Math.floor(Math.max(...values)/binSize)];
function containsXZ(points,x,z){
  let positive=false,negative=false;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    const cross=(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
    if(cross>1e-7)positive=true;else if(cross<-.0000001)negative=true;
  }
  return positive!==negative;
}
// Index actual paving, boards, platforms and flat furniture geometry over the snow mesh.
export function snowSurface(faces){
  const covers=new Map();
  for(const face of faces){
    const p=face.pts,y=p[0][1];
    if(face.mat==='snow'||y<-.069||y>.30||p.some(v=>Math.abs(v[1]-y)>.001))continue;
    const xs=p.map(v=>v[0]),zs=p.map(v=>v[2]);
    if(Math.max(...xs)-Math.min(...xs)<.002||Math.max(...zs)-Math.min(...zs)<.002)continue;
    const [x0,x1]=extent(xs),[z0,z1]=extent(zs);
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const key=i+','+j;if(!covers.has(key))covers.set(key,[]);covers.get(key).push(p);
    }
  }
  return (x,z)=>{
    if(!isInPark(x,z)||floorY(x,z)!==0||benchAt(x,z,.02))return false;
    const a=Math.floor(x/3)*3,t=(x-a)/3;
    const center=creekZ(a)*(1-t)+creekZ(a+3)*t,width=creekHalf(a)*(1-t)+creekHalf(a+3)*t;
    if(Math.abs(z-center)<=width+.05)return false;
    return !covers.get(bin(x,z))?.some(poly=>containsXZ(poly,x,z));
  };
}
const stepLength=.49,trackY=-.059;
function sole([x,z,angle,side]){
  const yaw=angle+side*.065,s=Math.sin(yaw),c=Math.cos(yaw);
  const pt=(u,v)=>[x+c*u+s*v,trackY,z+s*u-c*v];
  const quad=(hull,tint)=>({pts:hull.map(([u,v])=>pt(u,v)),c:[x,trackY,z],tint,
    mat:'plain',rep:[1,1],twoSided:true,outdoor:true,w:.28,radius:.18});
  return [
    quad([[-.063,-.137],[.06,-.137],[.061,-.067],[-.063,-.065]],[.56,.65,.70]),
    quad([[-.065,-.041],[.065,-.04],[.077,.084],[-.074,.084]],[.63,.72,.77]),
    quad([[-.074,.084],[.077,.084],[.046,.128],[-.041,.13]],[.69,.77,.80])
  ];
}
export function makeFootprints(faces){
  const snowy=snowSurface(faces),tiles=new Map();
  let stride=0,side=-1,queue=[],batch=null,sequence=0,cleanAt=0;
  function remember(step){
    const [x,z,,,time]=step,cell=bin(x,z);
    let tile=tiles.get(cell);
    if(!tile){tile=new Map();tiles.set(cell,tile);}
    const key=Math.round(x*10)+','+Math.round(z*10),old=tile.get(key);
    if(!old||old.step[4]<time)tile.set(key,{step});
  }
  function travel(x0,z0,x1,z1,grounded,now){
    const dx=x1-x0,dz=z1-z0,length=Math.hypot(dx,dz);
    if(!grounded||length>1.25){stride=0;return;}
    if(length<.0001)return;
    const sx=dx/length,sz=dz/length;
    let at=stepLength-stride;
    for(;at<=length+.00001;at+=stepLength){
      const x=x0+sx*at,z=z0+sz*at;side=-side;
      const fx=Math.round((x-sz*side*.122)*100)/100,fz=Math.round((z+sx*side*.122)*100)/100;
      if(!snowy(x,z)||!snowy(fx,fz))continue;
      const step=[fx,fz,Math.round(Math.atan2(sx,-sz)*100)/100,side,Math.round(now)];
      remember(step);queue.push(step);
    }
    stride=Math.max(0,stepLength-(at-length));
  }
  function prune(now){
    if(now<cleanAt)return;cleanAt=now+1000;
    for(const [key,tile] of tiles){
      for(const [cell,v] of tile)if(v.step[4]<=now-FOOTPRINT_LIFETIME_MS)tile.delete(cell);
      if(!tile.size)tiles.delete(key);
    }
    queue=queue.filter(step=>step[4]>now-FOOTPRINT_LIFETIME_MS);
    if(batch&&batch.steps.at(-1)[4]<=now-FOOTPRINT_LIFETIME_MS)batch=null;
  }
  return {travel,resetStride(){stride=0;},sample(step){if(snowy(step[0],step[1]))remember(step);},
    packet(now){prune(now);if(!batch&&queue.length)batch={sequence:++sequence,steps:queue.splice(0,footprintBatchSize)};return batch;},
    ack(seq){if(batch?.sequence===seq)batch=null;},
    finalPacket(){const steps=[...(batch?.steps||[]),...queue].slice(-footprintBatchSize);batch=null;queue=[];return steps.length?{sequence:++sequence,steps}:null;},
    draw(geometry,camera,now,hardware){
      prune(now);
      const radius=hardware?19:12,max=hardware?540:145,candidates=[];
      const forwardX=Math.sin(camera.yaw),forwardZ=-Math.cos(camera.yaw);
      const x0=Math.floor((camera.x-radius)/binSize),x1=Math.floor((camera.x+radius)/binSize);
      const z0=Math.floor((camera.z-radius)/binSize),z1=Math.floor((camera.z+radius)/binSize);
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const tile=tiles.get(i+','+j);if(!tile)continue;
        const dx=(i+.5)*binSize-camera.x,dz=(j+.5)*binSize-camera.z,dist=dx*dx+dz*dz;
        if(dist<(radius+2.2)**2&&dx*forwardX+dz*forwardZ>-2.4)candidates.push({tile,dist});
      }
      candidates.sort((a,b)=>a.dist-b.dist);let count=0;
      for(const {tile} of candidates)for(const item of tile.values()){
        const [x,z,,,time]=item.step,dx=x-camera.x,dz=z-camera.z;
        if(time<=now-FOOTPRINT_LIFETIME_MS||dx*dx+dz*dz>radius*radius||dx*forwardX+dz*forwardZ<.08)continue;
        geometry.push(...(item.geometry??=sole(item.step)));if(++count===max)return;
      }
    }
  };
}
