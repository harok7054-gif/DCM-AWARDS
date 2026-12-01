import {scalePlan} from './layout.js?rev=dcm4-20261201c';
const galleryWalls=[
  ['back','정면 벽',[-5.1,-2.55,0,2.55,5.1]],['left','서쪽 벽',[-4.8,-2.2,.4,3.1,5.2]],
  ['right','동쪽 벽',[-5,-2.6,-.12,2.35]],['front','입구 안쪽',[-5.2,5.2]]
];
export const exhibitPositions=[];
for(const [wall,label,offsets] of galleryWalls)offsets.forEach((offset,i)=>{
  const back=wall==='back',front=wall==='front',right=wall==='right',end=back||front;
  exhibitPositions.push({id:wall+'-'+(i+1),area:'hall',label:label+' '+(i+1),wall,offset,
    x:(end?offset:right?8.3:-8.3)*scalePlan,z:(end?(back?-5.93:5.86):offset)*scalePlan,
    nx:end?0:right?-1:1,nz:back?1:front?-1:0});
});
// Each outdoor frame faces a clear viewing spot on or alongside the loop.
const trailStations=[
  ['west','서쪽 산책로',[[-20,0,-16.4,0],[-23,-8,-19.4,-8],[-24.6,-13.4,-21,-13.4],[-23,-24,-19.5,-23]]],
  ['north','북쪽 전망길',[[-15.8,-31.6,-13.5,-28.7],[-8.7,-34.8,-8.4,-31.1],[7.6,-34.7,7.3,-31.1],[15.8,-31.6,13.5,-28.7]]],
  ['east','동쪽 산책로',[[23.1,-24,19.6,-23],[24.7,-13.4,21.1,-13.4],[23.3,-7.6,19.7,-7.6],[20,.5,16.4,.5]]]
];
for(const [zone,label,points] of trailStations)points.forEach(([x,z,viewX,viewZ],i)=>{
  const d=Math.hypot(viewX-x,viewZ-z);
  exhibitPositions.push({id:'trail-'+zone+'-'+(i+1),area:'trail',label:label+' '+(i+1),x,z,nx:(viewX-x)/d,nz:(viewZ-z)/d});
});
export function exhibitPosition(work){
  if(work.placement)return exhibitPositions.find(p=>p.id===work.placement);
  return exhibitPositions.find(p=>p.area==='hall'&&p.wall===work.wall&&p.offset===work.offset);
}
export function availablePositions(works,id){
  const taken=new Set(works.filter(w=>w.id!==id).map(w=>exhibitPosition(w)?.id));
  return exhibitPositions.filter(p=>!taken.has(p.id));
}
