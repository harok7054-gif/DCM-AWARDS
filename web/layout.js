// Horizontal dimensions and positions are in metres. Positive z points into the park.
export const scalePlan = Math.sqrt(1.5);
const halfWidth = 8.6 * scalePlan, halfDepth = 6.2 * scalePlan;
export const bounds = {left:-halfWidth, right:halfWidth, back:-halfDepth, front:halfDepth, door:2.25*scalePlan};
export const viewpoints = {
  hall:{x:0,z:3.4,yaw:0,pitch:.07},
  door:{x:0,z:10.7,yaw:0,pitch:.07},
  outside:{x:8.1,z:23.3,yaw:-.39,pitch:.045},
  gazebo:{x:-13.7,z:11.75,yaw:-1.35,pitch:.015},
  creek:{x:.05,z:20.6,yaw:1.17,pitch:-.11}
};
export const gazebo={x:-18,z:11.1,half:2.75};
export const benches=[
  {id:'hall',x:0,z:0,width:3.9*scalePlan,depth:.93*scalePlan,seat:.66,yaw:0},
  {id:'east',x:13.3,z:10.5,width:2.35,depth:.64,seat:.52,yaw:Math.PI},
  {id:'bank',x:-8.8,z:19.3,width:2.35,depth:.64,seat:.52,yaw:0},
  {id:'garden',x:8.1,z:25.4,width:2.35,depth:.64,seat:.52,yaw:0},
  {id:'gazebo',x:-18,z:9.7,width:2.6,depth:.64,seat:.52,yaw:Math.PI}
];
export const seats=benches.flatMap(b=>{
  const n=b.id==='hall'?5:3;
  return Array.from({length:n},(_,i)=>({id:b.id+'-'+(i+1),x:b.x+(i-(n-1)/2)*.73,z:b.z,yaw:b.yaw,seat:b.seat}));
});
export const creekZ=x=>16.2+1.95*Math.sin(x*.117)+.7*Math.sin(x*.247+.4);
export const creekHalf=x=>1.66+.25*Math.cos(x*.19);
export const bridge={x:0,half:1.57,start:12.8,end:20.55};
export function inside(x,z){return Math.abs(x)<halfWidth-.10 && Math.abs(z)<halfDepth-.10;}
function hits(x,z,x0,x1,z0,z1,r){return x>x0-r&&x<x1+r&&z>z0-r&&z<z1+r;}
export function architecturalClear(x,z,r=.24){
  const w=halfWidth,h=halfDepth,d=bounds.door,wall=.23;
  if(hits(x,z,-w,w,-h,-h+wall,r)||hits(x,z,-w,-w+wall,-h,h,r)||hits(x,z,w-wall,w,-h,h,r)||
     hits(x,z,-w,-d,h-wall,h,r)||hits(x,z,d,w,h-wall,h,r))return false;
  return true;
}
export function canWalk(x,z){
  if(Math.abs(x)>33||z< -26||z>36||!architecturalClear(x,z))return false;
  const inBridge=z>bridge.start-.12&&z<bridge.end+.12&&Math.abs(x)<bridge.half-.22;
  if(Math.abs(z-creekZ(x))<creekHalf(x)+.24&&!inBridge)return false;
  if(z>bridge.start+.25&&z<bridge.end-.25&&Math.abs(Math.abs(x)-bridge.half)<.22)return false;
  for(const b of benches)if(hits(x,z,b.x-b.width/2,b.x+b.width/2,b.z-b.depth/2,b.z+b.depth/2,.22))return false;
  const lx=x-gazebo.x,lz=z-gazebo.z;
  if((Math.abs(lx+2.42)<.23&&Math.abs(lz)<2.48)||(Math.abs(lz+2.42)<.23&&Math.abs(lx)<2.48)||
     (Math.abs(lx-2.42)<.23&&Math.abs(lz)>1.08&&Math.abs(lz)<2.48))return false;
  for(const sx of [-1,1])for(const sz of [-1,1])
    if(Math.hypot(x-(gazebo.x+2.42*sx),z-(gazebo.z+2.42*sz))<.35)return false;
  return true;
}
export function floorY(x,z){
  if(Math.abs(x)<bridge.half+.07&&z>bridge.start&&z<bridge.end)return .015+.25*Math.min(1,(z-bridge.start)/1.05,(bridge.end-z)/1.05);
  if(Math.abs(x-gazebo.x)<gazebo.half&&Math.abs(z-gazebo.z)<gazebo.half)return .16;
  return inside(x,z)?.06:0;
}
export function placeName(x,z){
  if(inside(x,z))return '전시실';
  if(Math.abs(x-gazebo.x)<5.5&&Math.abs(z-gazebo.z)<4.4)return '솔마루 정자';
  if(Math.abs(z-creekZ(x))<5)return Math.abs(x)<1.8?'계곡 다리':'겨울 계곡';
  if(Math.abs(x)<4&&z>bounds.front-1&&z<12)return '미술관 입구';
  return '설원 공원';
}
export function nearbySeats(x,z){
  const distance=s=>(s.x-x)**2+(s.z-z)**2;
  return seats.filter(s=>distance(s)<1.85**2).sort((a,b)=>distance(a)-distance(b));
}
export function nearestSeat(x,z,occupied){
  return nearbySeats(x,z).find(s=>!occupied.has(s.id))??null;
}
export function standingSpot(seat){
  for(const delta of [0,.38,-.38,.78,-.78])for(const direction of [1,-1]){
    const x=seat.x+delta,z=seat.z-Math.cos(seat.yaw)*direction*.98;
    if(canWalk(x,z))return {x,z};
  }
  return {...viewpoints.hall};
}
// Route searches are performed on a small grid only when guided walking is requested.
export function routeTo(x,z,target){
  const step=.65,round=v=>Math.round(v/step),key=(a,b)=>a+','+b;
  const sx=round(x),sz=round(z),gx=round(target.x),gz=round(target.z);
  const open=[{a:sx,b:sz,g:0,h:0}],parent=new Map(),cost=new Map([[key(sx,sz),0]]);
  function clear(x1,z1,x2,z2){
    const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/.18));
    for(let j=1;j<=n;j++)if(!canWalk(x1+(x2-x1)*j/n,z1+(z2-z1)*j/n))return false;
    return true;
  }
  if(clear(x,z,target.x,target.z))return [target];
  while(open.length){
    let best=0;for(let i=1;i<open.length;i++)if(open[i].g+open[i].h<open[best].g+open[best].h)best=i;
    const cur=open.splice(best,1)[0],id=key(cur.a,cur.b);
    if(cur.g>cost.get(id))continue;
    if(cur.a===gx&&cur.b===gz){
      const path=[target];let ptr=id;
      while(parent.has(ptr)){const [a,b]=ptr.split(',').map(Number);path.push({x:a*step,z:b*step});ptr=parent.get(ptr);}
      path.reverse();const compact=[];let from={x,z},i=0;
      while(i<path.length){let far=i;while(far+1<path.length&&clear(from.x,from.z,path[far+1].x,path[far+1].z))far++;from=path[far];compact.push(from);i=far+1;}
      return compact;
    }
    for(let da=-1;da<=1;da++)for(let db=-1;db<=1;db++){
      if(!da&&!db)continue;const a=cur.a+da,b=cur.b+db,nk=key(a,b),g=cur.g+Math.hypot(da,db);
      if(g>=(cost.get(nk)??Infinity))continue;
      const fromX=id===key(sx,sz)?x:cur.a*step,fromZ=id===key(sx,sz)?z:cur.b*step;
      if(!clear(fromX,fromZ,a*step,b*step))continue;
      cost.set(nk,g);parent.set(nk,id);open.push({a,b,g,h:Math.hypot(gx-a,gz-b)});
    }
  }
  return [];
}

