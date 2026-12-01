import {scalePlan} from './layout.js?rev=dcm6-20261201b';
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
  ['west','서쪽 산책로',[[-18.8,5.8,-15.2,5.8],[-19.0,.4,-15.4,.4],[-19.2,-4.0,-15.6,-4.0],[-17.2,-11.2,-13.7,-10.2]]],
  ['north','북쪽 전망길',[[-12.6,-16.7,-10.6,-13.5],[-5.9,-18.2,-5.7,-14.55],[5.9,-18.2,5.7,-14.55],[12.6,-16.7,10.6,-13.5]]],
  ['east','동쪽 산책로',[[17.2,-11.2,13.7,-10.2],[19.2,-4.0,15.6,-4.0],[19,.4,15.4,.4],[18.8,5.8,15.2,5.8]]]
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
