// The stage faces the northern section of the loop. Yaw uses the character mesh convention.
export const uptStage = {x:0,z:-9.05,yaw:Math.PI,width:8.8,depth:2.35};
export const concertChairs = Array.from({length:20},(_,i)=>({
  id:'upt-'+(i+1),x:[-3.6,-2.05,0,2.05,3.6][i%5],z:-10.97-.96*Math.floor(i/5),
  width:.63,depth:.46,seat:.46,yaw:Math.PI,concert:true
}));
export function atConcert(x,z){return Math.abs(x-uptStage.x)<=4.92&&z>=-14.43&&z<=-7.82;}
export function onUptPlatform(x,z,radius=0){
  return Math.abs(x-uptStage.x)<uptStage.width/2+radius&&Math.abs(z-uptStage.z)<uptStage.depth/2+radius;
}
// Half the modeled indoor floor (17.15 × 12.28 × 1.5), measured on the ground plane.
export const districtCourt={x:27.45,z:-3.15,width:10.44,depth:17.15*12.28*1.5/2/10.44};
export function courtUV(x,z){return {u:.5+(x-districtCourt.x)/districtCourt.width,v:.5+(z-districtCourt.z)/districtCourt.depth};}
export function onDistrictCourt(x,z,margin=0){
  return Math.abs(x-districtCourt.x)<=districtCourt.width/2+margin&&Math.abs(z-districtCourt.z)<=districtCourt.depth/2+margin;
}
export function courtPoint(u,v){return {x:districtCourt.x+(u-.5)*districtCourt.width,z:districtCourt.z+(v-.5)*districtCourt.depth};}
