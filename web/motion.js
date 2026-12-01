import {benchAt,canWalk,floorY,supportY} from './layout.js?rev=dcm4-20261201c';

export const jumpSpeed=4.9, gravity=13;
export function placeFeet(x,z){return {y:floorY(x,z),vy:0,grounded:true};}
export function beginJump(feet){
  if(!feet.grounded)return false;
  feet.vy=jumpSpeed;feet.grounded=false;return true;
}
// Small fixed upper bounds keep landings and wall checks consistent at low frame rates.
export function advanceWalker(pos,feet,dx,dz,seconds){
  const n=Math.max(1,Math.ceil(seconds/.018),Math.ceil(Math.hypot(dx,dz)/.13));
  const dt=seconds/n,oldX=pos.x,oldZ=pos.z;
  for(let i=0;i<n;i++){
    const previous=feet.y;
    if(!feet.grounded){feet.y+=feet.vy*dt-gravity*dt*dt/2;feet.vy-=gravity*dt;}
    if(canWalk(pos.x+dx/n,pos.z,feet.y))pos.x+=dx/n;
    if(canWalk(pos.x,pos.z+dz/n,feet.y))pos.z+=dz/n;
    const support=supportY(pos.x,pos.z);
    if(feet.grounded&&previous-support>.12){feet.grounded=false;feet.vy=0;}
    if(feet.grounded||(feet.vy<=0&&feet.y<=support+.002)){
      feet.y=support;feet.vy=0;feet.grounded=true;
    }
  }
  return Math.hypot(pos.x-oldX,pos.z-oldZ)>.0002;
}
export function surfaceName(x,z,feet){
  if(!feet.grounded)return 'air';
  return benchAt(x,z,.165)?'bench':'ground';
}
