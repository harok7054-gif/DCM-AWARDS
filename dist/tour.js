import {makeWorld,inside,viewpoints,canWalk,pickArt} from './world.js';
import {makeRenderer} from './renderer.js';
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export async function createTour(works,{openArt,locationChanged,actionChanged,onExit}){
  const world=makeWorld(works),renderer=await makeRenderer(document.querySelector('#viewport'),world),canvas=renderer.canvas;
  let camera={...viewpoints.outside},active=false,dirty=true,raf=0,previousTime=0,lastPlace='',lastAction='';
  let keys=new Set(),pointer=null,route=[],action={type:'walk'}, selectedWork=null;
  const overlayOpen=()=>!!document.querySelector('dialog[open]');
  const updateHUD=()=>{
    const inRoom=inside(camera.x,camera.z);
    const place=inRoom?'전시실':Math.abs(camera.x)<3.7&&camera.z>6&&camera.z<10?'미술관 입구':'눈 들판';
    if(place!==lastPlace){lastPlace=place;locationChanged(place);}
    let nearest=null;
    if(inRoom)for(const a of world.art){
      const dx=a.c[0]-camera.x,dz=a.c[2]-camera.z,dist=Math.hypot(dx,dz);
      const facing=(dx*Math.sin(camera.yaw)-dz*Math.cos(camera.yaw))/Math.max(.01,dist);
      if(dist<4.25&&facing>.35&&(!nearest||dist<nearest.dist))nearest={a,dist};
    }
    action=route.length?{type:'stop',label:'걷기 멈추기',icon:'stop'}:
      nearest?{type:'inspect',label:works.find(w=>w.id===nearest.a.id).title+' 감상',icon:'frame',id:nearest.a.id}:
      inRoom?{type:'next',label:selectedWork?'다음 작품 위치로':'첫 작품 위치로',icon:'frame'}:
      {type:'walk',label:place==='미술관 입구'?'전시실로 걸어가기':'입구로 걸어가기',icon:'door'};
    if(lastAction!==action.label){lastAction=action.label;actionChanged(action.label,action.icon);}
  };
  function move(dx,dz){
    if(canWalk(camera.x+dx,camera.z))camera.x+=dx;
    if(canWalk(camera.x,camera.z+dz))camera.z+=dz;
    dirty=true;
  }
  function frame(t){
    if(!active)return;
    const elapsed=previousTime?Math.max(0,(t-previousTime)/1000):.016;
    const dt=Math.min(.20,elapsed);previousTime=t;
    if(!overlayOpen()&&!document.hidden){
      if(route.length){
        const target=route[0],dx=target.x-camera.x,dz=target.z-camera.z,d=Math.hypot(dx,dz);
        const step=Math.min(d,Math.min(elapsed,1.2)*4.4);
        if(d<.06){route.shift();if(!route.length){camera={...viewpoints.hall};dirty=true;}}
        else{const yaw=Math.atan2(dx,-dz);camera.yaw+=angleDelta(camera.yaw,yaw)*Math.min(1,dt*4);camera.pitch+=(.025-camera.pitch)*dt*3;move(dx/d*step,dz/d*step);}
      }
      if(keys.size){
        const fw=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
        const side=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
        const turn=Number(keys.has('e'))-Number(keys.has('q'));
        if(turn){camera.yaw+=turn*dt*1.5;dirty=true;}
        const norm=Math.hypot(fw,side);
        if(norm){const k=dt*3.5/norm,s=Math.sin(camera.yaw),c=Math.cos(camera.yaw);move(k*(fw*s+side*c),k*(-fw*c+side*s));}
      }
    }
    if(dirty){renderer.draw(camera);dirty=false;updateHUD();}
    raf=requestAnimationFrame(frame);
  }
  function go(preset){
    route=[];keys.clear();selectedWork=null;camera={...(viewpoints[preset]||viewpoints.outside)};dirty=true;updateHUD();
  }
  function start(preset){
    go(preset);if(!active){active=true;previousTime=0;raf=requestAnimationFrame(frame);}
    canvas.focus({preventScroll:true});
  }
  function workView(id){
    const a=world.art.find(a=>a.id===id);if(!a)return;
    if(!active)start('hall');route=[];selectedWork=id;camera={...a.view};dirty=true;updateHUD();canvas.focus({preventScroll:true});
  }
  function walk(){
    if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){go('hall');return;}
    route=[];
    const {x,z}=camera;
    if(z< -6.2 && Math.abs(x)<9.3){const sx=x>=0?9.4:-9.4;route.push({x:sx,z},{x:sx,z:8.6});}
    else if(z<7.4 && Math.abs(x)>8.3){route.push({x,z:8.6});}
    if(z<5.9 && Math.abs(x)<2.25 && z>5.4){route.push({x:0,z});}
    route.push({x:0,z:8.45},{x:0,z:3.85});dirty=true;updateHUD();
  }
  function act(){
    if(action.type==='stop'){route=[];dirty=true;updateHUD();}
    else if(action.type==='walk')walk();
    else if(action.type==='inspect'){selectedWork=action.id;keys.clear();openArt(action.id);}
    else if(action.type==='next'){const i=works.findIndex(w=>w.id===selectedWork);workView(works[(i+1)%works.length].id);}
  }
  function stop(){active=false;cancelAnimationFrame(raf);keys.clear();route=[];pointer=null;}
  function keyDown(e){
    if(!active||overlayOpen()||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(k==='escape'){e.preventDefault();onExit();return;}
    if(!['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
    e.preventDefault();keys.add(k);route=[];dirty=true;
  }
  window.addEventListener('keydown',keyDown);window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>{keys.clear();pointer=null;});
  document.addEventListener('visibilitychange',()=>{keys.clear();previousTime=0;dirty=true;});
  window.addEventListener('resize',()=>{dirty=true;});
  document.querySelectorAll('[data-move]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{e.preventDefault();route=[];keys.add(b.dataset.move);b.setPointerCapture(e.pointerId);dirty=true;});
    const up=()=>keys.delete(b.dataset.move);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!active||pointer||e.button!==0)return;canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,drag:false};route=[];dirty=true;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>4)pointer.drag=true;
    if(pointer.drag){camera.yaw+=(e.clientX-pointer.x)*.004;camera.pitch=limit(camera.pitch-(e.clientY-pointer.y)*.0035,-.94,.90);dirty=true;}
    pointer.x=e.clientX;pointer.y=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    if(!pointer.drag){const b=canvas.getBoundingClientRect(),dx=2*(e.clientX-b.left)/b.width-1,dy=1-2*(e.clientY-b.top)/b.height;
      const a=pickArt(world,camera,dx,dy,b.width/b.height);if(a){selectedWork=a.id;keys.clear();openArt(a.id);}}
    pointer=null;
  });canvas.addEventListener('pointercancel',()=>{pointer=null;});
  return {start,stop,workView,act,resetInput(){keys.clear();pointer=null;route=[];dirty=true;},focus(){canvas.focus({preventScroll:true});}};
}

