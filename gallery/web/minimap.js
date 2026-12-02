import {bounds,parkBounds,trailPoints,creekZ,creekHalf,benches,gazebo,bridge,gardenPlaces} from './layout.js?rev=dcm8.1';
import {concertChairs,concertApproach,districtCourt,uptStage} from './venue-layout.js?rev=dcm8.1';
// North stays at the top. Metres on both axes use the same drawing scale.
export function mapPoint(x,z){
  return [12+(x-parkBounds.left)*2.35,104+(z-(parkBounds.front+parkBounds.back)/2)*2.35];
}
export function createMinimap(canvas,world){
  const size=208,base=document.createElement('canvas'),resolution=3;
  base.width=canvas.width=size*resolution;base.height=canvas.height=size*resolution;
  const g=base.getContext('2d'),live=canvas.getContext('2d');g.scale(resolution,resolution);
  g.fillStyle='#e8ede4';g.fillRect(0,0,size,size);
  const line=(points,color,width,close=false)=>{
    g.beginPath();for(const [i,[x,z]] of points.entries()){const p=mapPoint(x,z);if(i===0)g.moveTo(...p);else g.lineTo(...p);}
    if(close)g.closePath();g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke();
  };
  const river=[];
  for(let x=-46;x<=46;x++)river.push(mapPoint(x,creekZ(x)-creekHalf(x)));
  for(let x=46;x>=-46;x--)river.push(mapPoint(x,creekZ(x)+creekHalf(x)));
  g.beginPath();river.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle='#85b3bd';g.fill();
  const loop=trailPoints();line(loop,'#bcb49b',6,true);line(loop,'#faf5e4',3.7,true);
  line([[0,bounds.front],[0,28]],'#c0ae90',3);line([[bridge.x,bridge.start],[bridge.x,bridge.end]],'#806c55',4);
  function rect(x,z,w,h,color){const [px,py]=mapPoint(x-w/2,z-h/2);g.fillStyle=color;g.fillRect(px,py,w*2.35,h*2.35);}
  rect(0,0,bounds.right-bounds.left,bounds.front-bounds.back,'#47544b');
  rect(0,0,bounds.right-bounds.left-1.1,bounds.front-bounds.back-1.1,'#f7f4e9');
  rect(0,bounds.front,2*bounds.door,1.3,'#f7f4e9');
  rect(gazebo.x,gazebo.z,4.4,4.4,'#837b63');
  rect(0,0,1.25,1.05,'#936731');
  for(const b of benches)rect(b.x,b.z,b.width,b.depth,'#837b63');
  line(concertApproach,'#c0ae90',3);
  rect(uptStage.x,uptStage.z,uptStage.depth,uptStage.width,'#3a6359');
  for(const chair of concertChairs){const [x,y]=mapPoint(chair.x,chair.z);g.beginPath();g.arc(x,y,1.05,0,Math.PI*2);g.fillStyle='#986e43';g.fill();}
  rect(districtCourt.x,districtCourt.z,districtCourt.width,districtCourt.depth,'#b0cfcb');
  line([[15.5,1.88],[22,1.88]],'#bfab8b',2);
  g.textAlign='center';g.font='600 6px sans-serif';g.fillStyle='#263e36';
  const [tx,ty]=mapPoint(uptStage.x+1,uptStage.z-7);g.fillText('UPT',tx,ty);
  const [dx,dy]=mapPoint(districtCourt.x,districtCourt.z);g.fillText('9지부',dx,dy+2);
  for(const p of Object.values(gardenPlaces)){const [x,y]=mapPoint(p.x,p.z);g.fillStyle='#72907b';g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();}
  for(const a of world.art){const [x,y]=mapPoint(a.c[0],a.c[2]);g.fillStyle='#ab6942';g.fillRect(x-1.7,y-1.7,3.4,3.4);}
  let last=-Infinity,prevX,prevZ,prevYaw;
  return (player,t)=>{
    if(t-last<100||canvas.closest('#mini-content')?.hidden)return;last=t;
    if(player.x===prevX&&player.z===prevZ&&player.yaw===prevYaw)return;
    prevX=player.x;prevZ=player.z;prevYaw=player.yaw;
    live.setTransform(1,0,0,1,0,0);live.drawImage(base,0,0);live.scale(resolution,resolution);
    const [x,y]=mapPoint(player.x,player.z);live.translate(x,y);live.rotate(player.yaw);
    live.beginPath();live.moveTo(0,-8);live.lineTo(5.1,5.3);live.lineTo(0,3);live.lineTo(-5.1,5.3);live.closePath();
    live.lineWidth=2.2;live.strokeStyle='#fffcf0';live.stroke();live.fillStyle='#234f4d';live.fill();
    canvas.dataset.x=player.x.toFixed(1);canvas.dataset.z=player.z.toFixed(1);canvas.dataset.yaw=player.yaw.toFixed(2);
  };
}
