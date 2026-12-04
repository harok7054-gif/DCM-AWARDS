import {bounds,architecturalClear} from './layout.js?rev=dcm91';
import {basis} from './world.js?rev=dcm91';
import {screenPoint} from './wayfinding.js?rev=dcm91';

// Intersect the four walls so labels disappear behind masonry and stay visible through openings.
export function visibleHead(camera,[x,y,z]){
  const dx=x-camera.x,dz=z-camera.z;
  if(dx*dx+dz*dz>26*26)return false;
  for(const [wall,start,delta] of [[bounds.left+.10,camera.x,dx],[bounds.right-.10,camera.x,dx],
      [bounds.back+.10,camera.z,dz],[bounds.front-.10,camera.z,dz]]){
    if(Math.abs(delta)<.0001)continue;
    const t=(wall-start)/delta;
    if(t<=0||t>=1)continue;
    const height=camera.y+(y-camera.y)*t;
    if(height<4.27&&!architecturalClear(camera.x+dx*t,camera.z+dz*t,.015,height,height))return false;
  }
  return true;
}
export function makeNameplates(root){
  const nodes=new Map();
  return {draw(camera,aspect,people){
    const present=new Set(),frame=basis(camera);
    for(const actor of people){
      const y=actor.ground+(actor.lift||0)+(actor.sitting?(actor.seatHeight??.39)+1.12:1.60);
      const head=[actor.x,y,actor.z],pt=screenPoint(frame,head,aspect);
      if(!pt||pt.x<0||pt.x>1||pt.y<0||pt.y>1||!visibleHead(camera,head))continue;
      present.add(actor.id);
      let node=nodes.get(actor.id);
      if(!node){node=document.createElement('span');node.className='avatar-name';root.append(node);nodes.set(actor.id,node);}
      if(node.textContent!==actor.name)node.textContent=actor.name;
      node.style.left=(pt.x*100)+'%';node.style.top=(pt.y*100)+'%';
    }
    for(const [id,node] of nodes)if(!present.has(id)){node.remove();nodes.delete(id);}
  },clear(){nodes.clear();root.replaceChildren();}};
}
