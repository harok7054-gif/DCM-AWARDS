import {basis} from './world.js?rev=dcm6-20261201b';
import {screenPoint} from './wayfinding.js?rev=dcm6-20261201b';

export const speechDuration=10000;
export function speechExpiry(sent,serverNow,localNow){
  return localNow+Math.max(0,speechDuration-Math.max(0,serverNow-sent));
}
export function makeSpeechLayer(root){
  const groups=new Map();
  function add(message,serverNow){
    const now=performance.now(),end=speechExpiry(message.sent,serverNow,now);
    if(end<=now)return;
    let group=groups.get(message.uid);
    if(!group){const node=document.createElement('div');node.className='speech-group';node.hidden=true;root.append(node);
      group={node,lines:new Map()};groups.set(message.uid,group);}
    if(group.lines.has(message.id))return;
    const line=document.createElement('span');line.textContent=message.body;
    group.lines.set(message.id,{line,end});group.node.append(line);
  }
  function draw(t,camera,aspect,headFor){
    if(!groups.size)return;const frame=basis(camera);
    for(const [id,g] of groups){
      for(const [key,item] of g.lines)if(item.end<=t){item.line.remove();g.lines.delete(key);}
      if(!g.lines.size){g.node.remove();groups.delete(id);continue;}
      const head=headFor(id),p=head==='self'?{x:.5,y:.31}:head?screenPoint(frame,head,aspect):null;
      g.node.hidden=!p||p.x<0||p.x>1||p.y<0||p.y>1;
      if(!g.node.hidden){g.node.style.left=100*p.x+'%';g.node.style.top=100*p.y+'%';}
    }
  }
  return {add,draw,active:()=>groups.size>0,clear(){groups.clear();root.replaceChildren();}};
}
