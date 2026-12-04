import {concertChairs,uptStage,atConcert,onUptPlatform,onDistrictCourt,districtCourt} from './venue-layout.js?rev=dcm91';
// Horizontal dimensions and positions are in metres. Positive z points into the park.
export const scalePlan = Math.sqrt(1.5);
const halfWidth = 8.6 * scalePlan, halfDepth = 6.2 * scalePlan;
export const bounds = {left:-halfWidth, right:halfWidth, back:-halfDepth, front:halfDepth, door:2.25*scalePlan};
// z is scaled with the floor plan. The sill and the underside of the lintel are world heights.
export const eastWindow={nearZ:3.65*scalePlan,farZ:5.48*scalePlan,sill:.66,lintel:3.13};
export const avatarHeight=1.54;
function inWindowWidth(z,r){return z>eastWindow.nearZ+.045+r&&z<eastWindow.farZ-.045-r;}
export const placeLabels={hall:'DCM 어워즈 홀',gazebo:'감람나무 망대',creek:'언약의 다리',river:'말씀의 강물',outside:'대학선교의 뜰',loop:'망대여정이정표의 둘레길',upt:'UPT 공연장',districts:'9지부의 뜰'};
export const ballotBox={x:0,z:0,halfX:.53,halfZ:.43};
export const keeper={x:-17.65,z:11.25,y:.16,yaw:1.19,name:'망대를 지키는 파수꾼'};
export const viewpoints = {
  upt:{x:uptStage.x+7.35,z:uptStage.z,yaw:-Math.PI/2,pitch:-.18},
  districts:{x:districtCourt.x,z:districtCourt.z+5.45,yaw:0,pitch:-.55},
  hall:{x:0,z:3.4,yaw:0,pitch:.07},
  door:{x:0,z:10.7,yaw:0,pitch:.07},
  outside:{x:8.1,z:24.05,yaw:-.39,pitch:.21},
  gazebo:{x:-16.25,z:11.0,yaw:-1.75,pitch:-.10},
  creek:{x:.05,z:19.1,yaw:1.17,pitch:-.11},
  river:{x:6,z:17.7,yaw:-1.2,pitch:.03},
  loop:{x:0,z:-14.65,yaw:0,pitch:.01},
  west:{x:-15.9,z:-7.4,yaw:-.75,pitch:.03},
  north:{x:0,z:-18.5,yaw:0,pitch:.03},
  east:{x:15.9,z:-7.4,yaw:.75,pitch:.03}
};
export const gazebo={x:-18,z:11.1,half:2.75};
export const benches=[
  {id:'hall',indoor:true,x:-3.78,z:.2,width:3.9*scalePlan,depth:.93*scalePlan,seat:.66,yaw:0},
  {id:'east',x:13.3,z:10.5,width:2.35,depth:.64,seat:.52,yaw:Math.PI},
  {id:'bank',x:-8.8,z:19.3,width:2.35,depth:.64,seat:.52,yaw:0},
  {id:'garden',x:8.1,z:25.4,width:2.35,depth:.64,seat:.52,yaw:0},
  {id:'gazebo',x:-18,z:9.7,width:2.6,depth:.64,seat:.52,yaw:Math.PI},
  {id:'willow',x:-19.5,z:-6.9,width:2.6,depth:.64,seat:.52,yaw:Math.PI},
  {id:'ridge',x:-3.8,z:-19.65,width:2.8,depth:.64,seat:.52,yaw:0},
  {id:'meadow',x:19.5,z:-6.9,width:2.6,depth:.64,seat:.52,yaw:Math.PI},
  ...[['hall-east',4.8,.2,0],['hall-north',0,-2.35,1]].map(([id,x,z,turn])=>({id,x,z,indoor:true,width:2.65,depth:.72,seat:.58,yaw:turn*Math.PI})),
  ...[
    ['entry-west',-6.6,12,1],['entry-east',6.6,12,1],['bridge-east',4.2,22.1,0],['bridge-west',-4.2,21.1,0],
    ['water-east',15.5,24.3,0],['water-west',-15,22.9,0],['lawn',-.9,26.9,1],
    ['trail-west',-17.65,3.4,0],['trail-east',17.65,3.4,0],['grove-west',-18.4,-12.7,0],['grove-east',18.4,-12.7,0],
    ['back-west',-9.3,-16.7,1],['back-east',9.3,-16.7,1],['lookout',4,-19.65,0]
  ].map(([id,x,z,turn])=>({id,x,z,width:2.35,depth:.64,seat:.52,yaw:turn*Math.PI}))
];
const seatSurfaces=[...benches,...concertChairs];
export const seats=benches.flatMap(b=>{
  const n=b.id==='hall'?5:3;
  return Array.from({length:n},(_,i)=>({id:b.id+'-'+(i+1),outdoor:!b.indoor,x:b.x+(i-(n-1)/2)*.73,z:b.z,yaw:b.yaw,seat:b.seat}));
}).concat(concertChairs.map(c=>({id:c.id,concert:true,outdoor:false,x:c.x,z:c.z,yaw:c.yaw,seat:c.seat})));
export const creekZ=x=>16.2+1.95*Math.sin(x*.117)+.7*Math.sin(x*.247+.4);
export const creekHalf=x=>1.66+.25*Math.cos(x*.19);
export const bridge={x:0,half:1.57,start:12.8,end:20.55};
export function inside(x,z){return Math.abs(x)<halfWidth-.10 && Math.abs(z)<halfDepth-.10;}
function hits(x,z,x0,x1,z0,z1,r){return x>x0-r&&x<x1+r&&z>z0-r&&z<z1+r;}
export function architecturalClear(x,z,r=.24,bottom=-Infinity,top=bottom){
  const w=halfWidth,h=halfDepth,d=bounds.door,wall=.23;
  if(hits(x,z,w-wall,w,-h,h,r) &&
     !(inWindowWidth(z,r)&&bottom>=eastWindow.sill-.009&&top<=eastWindow.lintel))return false;
  if(hits(x,z,-w,w,-h,-h+wall,r)||hits(x,z,-w,-w+wall,-h,h,r)||
     hits(x,z,-w,-d,h-wall,h,r)||hits(x,z,d,w,h-wall,h,r))return false;
  return true;
}
export const parkBounds={left:-39,right:39,back:-30,front:36};
export const isInPark=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=parkBounds.left&&x<=parkBounds.right&&z>=parkBounds.back&&z<=parkBounds.front;
export const trailKnots=[[0,10.65],[-8.5,10.65],[-13.25,8.1],[-15.3,2],[-15.7,-5.7],[-15,-9.4],[-11.6,-12.9],[-6.4,-14.35],[0,-14.8],[6.4,-14.35],[11.6,-12.9],[15,-9.4],[15.7,-5.7],[15.3,2],[13.25,8.1],[8.5,10.65]];
export function trailPoints(){
  const pts=[],n=trailKnots.length;
  for(let i=0;i<n;i++)for(let j=0;j<5;j++){
    const t=j/5, coord=k=>{
      const a=trailKnots[(i+n-1)%n][k],b=trailKnots[i][k],c=trailKnots[(i+1)%n][k],d=trailKnots[(i+2)%n][k];
      return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
    };
    pts.push([coord(0),coord(1)]);
  }
  return pts;
}
// Poles sit on the shoulders, away from the bridge deck and outdoor exhibit sightlines.
// The south-east corner incorporates the existing entrance lantern.
export const districtLamps=[-1,1].flatMap(end=>[-1,1].map(side=>[
  districtCourt.x+side*(districtCourt.width/2-.33),
  districtCourt.z+end*(districtCourt.depth/2+1)
]));
export const streetLamps=[
  [-2.15,10.03],[2.18,12.12],[-2.3,21.2],[2.15,26.2],[-10.1,11.85],[10.2,11.85],
  [-13.52,4.65],[-13.93,-2.5],[-13.44,-8.55],[-8.35,-12.23],[0,-13.04],
  [8.35,-12.23],[13.44,-8.55],[13.93,-2.5],[13.52,4.65],
  [-22.4,8.24],[-25.4,3.62],[20.18,.38],[2.45,-21.4],...districtLamps
];
export const gardenPlaces={
  west:{x:-18,z:-8.7,label:'자작나무 쉼터'},
  north:{x:0,z:-20.45,label:'북쪽 전망 정원'},
  east:{x:18,z:-8.7,label:'동쪽 눈꽃 마당'}
};
export function benchAt(x,z,radius=0){
  return seatSurfaces.find(b=>b.concert?Math.hypot(x-b.x,z-b.z)<b.width/2+radius:hits(x,z,b.x-b.width/2,b.x+b.width/2,b.z-b.depth/2,b.z+b.depth/2,radius));
}
export const benchHeight=b=>b.id==='gazebo'?b.seat+.16:b.seat;
export function supportY(x,z){
  if(x>halfWidth-.23-.24&&x<halfWidth+.24&&inWindowWidth(z,.24))return eastWindow.sill;
  const b=benchAt(x,z,.165);return b?benchHeight(b):floorY(x,z);}
export function canWalk(x,z,footY=-Infinity){
  if(!isInPark(x,z)||!architecturalClear(x,z,.24,footY,footY+avatarHeight)||onUptPlatform(x,z,.16))return false;
  if(Math.abs(x-ballotBox.x)<ballotBox.halfX+.18&&Math.abs(z-ballotBox.z)<ballotBox.halfZ+.18)return false;
  if(Math.hypot(x-keeper.x,z-keeper.z)<.41)return false;
  if(streetLamps.some(([px,pz])=>Math.abs(x-px)<.30&&Math.abs(z-pz)<.30))return false;
  const b=benchAt(x,z,.165);
  if(b&&footY<benchHeight(b)-.025)return false;
  const lx=x-gazebo.x,lz=z-gazebo.z;
  if((Math.abs(lx+2.42)<.23&&Math.abs(lz)<2.48)||(Math.abs(lz+2.42)<.23&&Math.abs(lx)<2.48)||
     (Math.abs(lx-2.42)<.23&&Math.abs(lz)>1.08&&Math.abs(lz)<2.48))return false;
  for(const sx of [-1,1])for(const sz of [-1,1])
    if(Math.hypot(x-(gazebo.x+2.42*sx),z-(gazebo.z+2.42*sz))<.35)return false;
  return true;
}
export function floorY(x,z){
  const offset=Math.abs(z-creekZ(x)),bank=creekHalf(x);
  const river=-.72*Math.max(0,Math.min(1,(bank+.08-offset)/.82));
  if(Math.abs(x)<bridge.half+.40&&z>bridge.start&&z<bridge.end){
    const deck=.015+.25*Math.min(1,(z-bridge.start)/1.05,(bridge.end-z)/1.05);
    const edge=Math.max(0,Math.min(1,(bridge.half+.40-Math.abs(x))/.42));return river+(deck-river)*edge;
  }
  if(river<0)return river;
  if(Math.abs(x-gazebo.x)<gazebo.half&&Math.abs(z-gazebo.z)<gazebo.half)return .16;
  return inside(x,z)?.06:0;
}
export function placeName(x,z,garden){
  if(inside(x,z))return placeLabels.hall;
  if(atConcert(x,z))return placeLabels.upt;
  if(onDistrictCourt(x,z))return placeLabels.districts;
  if(Math.abs(x-gazebo.x)<5.5&&Math.abs(z-gazebo.z)<4.1)return placeLabels.gazebo;
  if(Math.abs(x-bridge.x)<bridge.half+.2&&z>=bridge.start&&z<=bridge.end+.25)return placeLabels.creek;
  if(Math.abs(z-creekZ(x))<creekHalf(x)+1.25)return placeLabels.river;
  for(const [id,g] of Object.entries(gardenPlaces))if(Math.hypot(x-g.x,z-g.z)<3.35)return garden?.zones?.[id]?.name||g.label;
  if(z<bounds.back-1.1)return placeLabels.loop;
  if(Math.abs(x)<4&&z>bounds.front-1&&z<12)return '미술관 입구';
  return placeLabels.outside;
}
export function nearbySeats(x,z){
  const distance=s=>(s.x-x)**2+(s.z-z)**2;
  return seats.filter(s=>distance(s)<1.85**2).sort((a,b)=>distance(a)-distance(b));
}
export function nearestSeat(x,z,occupied){
  return nearbySeats(x,z).find(s=>!occupied.has(s.id))??null;
}
export function standingSpot(seat){
  if(seat.concert){
    for(const distance of [.63,-.63,.80,-.80]){
      const x=seat.x-distance*Math.sin(seat.yaw),z=seat.z+distance*Math.cos(seat.yaw);
      if(canWalk(x,z))return {x,z};
    }
  }
  for(const delta of [0,.38,-.38,.78,-.78])for(const direction of [1,-1]){
    const x=seat.x+delta,z=seat.z-Math.cos(seat.yaw)*direction*.98;
    if(canWalk(x,z))return {x,z};
  }
  return {...viewpoints.hall};
}
export function groundSeatOrigin(p){
  const b=benchAt(p.x,p.z,.165);
  return b?{...p,...standingSpot({...b,x:p.x})}:p;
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
  if(!canWalk(target.x,target.z))return [];
  if(clear(x,z,target.x,target.z))return [target];
  while(open.length){
    let best=0;for(let i=1;i<open.length;i++)if(open[i].g+open[i].h<open[best].g+open[best].h)best=i;
    const cur=open.splice(best,1)[0],id=key(cur.a,cur.b);
    if(cur.g>cost.get(id))continue;
    if(Math.abs(cur.a-gx)<=1&&Math.abs(cur.b-gz)<=1&&clear(cur.a*step,cur.b*step,target.x,target.z)){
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


// Fill a compact grid around the selected entrance, keeping the party on its chosen side of the walls.
export function arrivalSpot(origin,slot){
  if(slot<=1)return origin;
  const room=inside(origin.x,origin.z);let count=1;
  for(let ring=1;ring<=16;ring++){
    for(let row=-ring;row<=ring;row++)for(let column=-ring;column<=ring;column++){
      if(Math.max(Math.abs(row),Math.abs(column))!==ring)continue;
      const x=origin.x+column*.84,z=origin.z+row*.82;
      if(inside(x,z)!==room||!canWalk(x,z))continue;
      if(++count===slot)return {x,z};
    }
  }
  return origin;
}
