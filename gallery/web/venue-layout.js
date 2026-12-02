// Local +z points from the stage towards the audience. The western stage faces east.
export const uptStage={x:-34,z:4.5,yaw:Math.PI/2,width:8.8,depth:2.35};
export const concertApproach=[[-15.1,10.65],[-14.9,8.15],[-17.0,6.75],[-21.8,6.75],[-25.3,5.35],[-27.1,4.5]];
export const concertChairs=[{count:8,radius:4,spread:55},{count:12,radius:6.4,spread:59}].flatMap(({count,radius,spread},row)=>
  Array.from({length:count},(_,i)=>{
    const angle=((2*i/(count-1)-1)*spread)*Math.PI/180;
    const x=uptStage.x+radius*Math.cos(angle),z=uptStage.z-radius*Math.sin(angle);
    return {id:'upt-'+(1+(row?8:0)+i),row:row+1,x,z,yaw:Math.atan2(uptStage.x-x,z-uptStage.z),width:.66,depth:.66,seat:.46,concert:true};
  })
);
export function atConcert(x,z){
  const front=x-uptStage.x,side=z-uptStage.z;
  return front>=-uptStage.depth/2-.18&&Math.abs(side)<=6.85&&Math.hypot(Math.max(0,front),side)<=7.8;
}
export function onUptPlatform(x,z,radius=0){
  return Math.abs(x-uptStage.x)<uptStage.depth/2+radius&&Math.abs(z-uptStage.z)<uptStage.width/2+radius;
}
// Half the modeled indoor floor (17.15 × 12.28 × 1.5), measured on the ground plane.
export const districtCourt={x:27.45,z:-3.15,width:10.44,depth:17.15*12.28*1.5/2/10.44};
export function courtUV(x,z){return {u:.5+(x-districtCourt.x)/districtCourt.width,v:.5+(z-districtCourt.z)/districtCourt.depth};}
export function onDistrictCourt(x,z,margin=0){
  return Math.abs(x-districtCourt.x)<=districtCourt.width/2+margin&&Math.abs(z-districtCourt.z)<=districtCourt.depth/2+margin;
}
export function courtPoint(u,v){return {x:districtCourt.x+(u-.5)*districtCourt.width,z:districtCourt.z+(v-.5)*districtCourt.depth};}
