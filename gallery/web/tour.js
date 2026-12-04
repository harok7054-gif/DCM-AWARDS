import {makeFootprints} from './footprints.js?rev=dcm91';
import {snowfallAt} from './daylight.js?rev=dcm91';
import {makeNameplates,visibleHead} from './nameplates.js?rev=dcm91';
import {guestLabel} from './nicknames.js?rev=dcm91';
import {bindCameraZoom} from './camera-zoom.js?rev=dcm91';
import {bindJoystick,bindJumpButton} from './joystick.js?rev=dcm91';
import {createMinimap} from './minimap.js?rev=dcm91';
import {sceneTarget,drawDestination} from './wayfinding.js?rev=dcm91';
import {makeSpeechLayer} from './speech.js?rev=dcm91';
import {makeWorld} from './world.js?rev=dcm91';
import {ballotBox,keeper,benchAt,arrivalSpot,canWalk,inside,viewpoints,architecturalClear,placeName,nearestSeat,seats,standingSpot,floorY,routeTo,gardenPlaces,supportY,groundSeatOrigin} from './layout.js?rev=dcm91';
import {makeRenderer} from './renderer.js?rev=dcm91';
import {avatarFaces,firstPersonWave} from './avatar.js?rev=dcm91';
import {placeFeet,beginJump,advanceWalker,surfaceName} from './motion.js?rev=dcm91';
import {displayed} from './peer-link.js?rev=dcm91';
import {makeRoom} from './room.js?rev=dcm91';
import {atConcert,courtPoint,courtUV,onDistrictCourt,uptStage} from './venue-layout.js?rev=dcm91';
import {districtAtUV,districts} from './district-map.js?rev=dcm91';
import {drawUptPerformance,uptPerformanceVisible} from './upt-stage.js?rev=dcm91';
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const jumpDuration=850, waveDuration=1300;
const jumpHeight=(age)=>age>=0&&age<jumpDuration?2.72*(age/jumpDuration)*(1-age/jumpDuration):0;
const movement=new Set(['w','s','a','d','q','e','arrowup','arrowdown','arrowleft','arrowright']);
const gameCodes=new Map(['W','A','S','D','Q','E','V','G','F','T'].map(k=>['Key'+k,k.toLowerCase()]));
function tourKey(e){return gameCodes.get(e.code)??e.key.toLowerCase();}
export async function createTour(works,{garden,openGarden,openArt,openBallot,openKeeper,openReading,venueChanged,locationChanged,actionChanged,onExit}){
  const world=makeWorld(works,garden),renderer=await makeRenderer(document.querySelector('#viewport'),world),canvas=renderer.canvas;
  const drawMap=createMinimap(document.querySelector('#mini-canvas'),world);
  const qs=s=>document.querySelector(s),keys=new Set();
  const viewButton=qs('#toggle-view'),sitButton=qs('#toggle-sit'),feedback=qs('#avatar-feedback');
  let player={...viewpoints.hall},active=false,third=true,frameId=0,dirty=true,previous=0,lastDraw=0;
  let zoom=1;
  let seat=null,walking=false,stride=0,waveStart=-10000,jumpStart=-10000,wasAnimated=false;
  let pointer=null,route=[],action={},selected=null,lastPlace='',lastAction='',timer=0,admissionOrigin=null;
  const snow=makeFootprints(world.faces);
  const names=makeNameplates(qs('#name-layer'));
  const speech=makeSpeechLayer(qs('#speech-layer')),meditate=qs('#meditate');
  let areaKey=null,areaX,areaZ,lastPerformance=-1000;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function venue(){
    if(player.x===areaX&&player.z===areaZ)return;
    areaX=player.x;areaZ=player.z;
    const concert=atConcert(areaX,areaZ),uv=onDistrictCourt(areaX,areaZ)?courtUV(areaX,areaZ):null;
    const district=uv?districtAtUV(uv.u,uv.v):null,key=concert?'upt':district||'outside';
    if(key!==areaKey){areaKey=key;venueChanged(concert,district);}
  }
  let destination=null,finishFacing=false,stalled=0,bodyYaw=player.yaw;
  let feet=placeFeet(player.x,player.z),travelX=0,travelZ=0,networkYaw=player.yaw;
  const dialogOpen=()=>!!document.querySelector('dialog[open]');
  const focus=()=>canvas.focus({preventScroll:true});
  let stick,axes={side:0,forward:0};
  function cancelRoute(){route=[];destination=null;finishFacing=false;stalled=0;}
  const resetInput=()=>{stick?.reset();keys.clear();cancelRoute();pointer=null;walking=false;dirty=true;};
  const networkPose=()=>({x:+player.x.toFixed(2),z:+player.z.toFixed(2),height:+feet.y.toFixed(3),
    yaw:+Math.atan2(Math.sin(bodyYaw),Math.cos(bodyYaw)).toFixed(3),walking});
  const room=makeRoom({readPose:networkPose,readDirect:()=>{
    const age=performance.now()-waveStart;
    return {...networkPose(),posture:seat?(seat.id?'bench':'ground'):'stand',seat:seat?.id||null,waveAge:age>=0&&age<1300?Math.round(age):-1};
  },
    snow,spoken:speech.add,chatPaused:speech.clear,changed:()=>{dirty=true;},admitted(slot){
      if(seat)return;
      if(!admissionOrigin||!active||slot===1||Math.hypot(player.x-admissionOrigin.x,player.z-admissionOrigin.z)>.12)return;
      const spot=arrivalSpot(admissionOrigin,slot);player.x=spot.x;player.z=spot.z;
      feet=placeFeet(player.x,player.z);dirty=true;
    },seated(confirmed){
      if(!seat)return;
      const assigned=confirmed.seat?seats.find(s=>s.id===confirmed.seat):null;
      if((assigned?.id??null)===seat.id&&Math.hypot(confirmed.x-player.x,confirmed.z-player.z)<.06)return;
      takeSeat(assigned,{x:confirmed.x,z:confirmed.z,yaw:confirmed.yaw});
      info(assigned?'가까운 빈자리로 옮겨 앉았습니다.':'벤치 앞 바닥에 앉았습니다.');
    },resetInput,focus});
  function info(msg){feedback.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>feedback.textContent='',1700);}
  bindCameraZoom(canvas,qs('#tour-zoom'),qs('#zoom-value'),()=>active&&!dialogOpen(),(value,wheel)=>{
    zoom=value;dirty=true;
    if(wheel)info(value+'배');
  });
  function refreshControls(){
    viewButton.querySelector('b').textContent=third?'3인칭':'1인칭';
    viewButton.setAttribute('aria-label',(third?'3인칭':'1인칭')+' 시점 · '+(third?'1인칭':'3인칭')+'으로 전환');
    sitButton.querySelector('b').textContent=seat?'일어서기':'앉기';sitButton.setAttribute('aria-pressed',String(!!seat));
    meditate.hidden=!seat?.outdoor;qs('#walk-next').hidden=!!seat?.outdoor;
    canvas.dataset.view=third?'third':'first';canvas.dataset.posture=seat?'sitting':'standing';
  }
  function hud(){
    venue();
    const place=placeName(player.x,player.z,garden);
    if(place!==lastPlace){lastPlace=place;locationChanged(place);}
    let near=null;
    const inHall=inside(player.x,player.z);
    for(const a of world.art){
      if(inHall===a.outdoor||(player.x-a.c[0])*a.n[0]+(player.z-a.c[2])*a.n[2]<=0)continue;
      const dx=a.c[0]-player.x,dz=a.c[2]-player.z,d=Math.hypot(dx,dz);
      const facing=(dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw))/Math.max(.01,d);
      if(d<4.45&&facing>.34&&(!near||d<near.d))near={a,d};
    }
    const zone=Object.entries(gardenPlaces).find(([,g])=>Math.hypot(player.x-g.x,player.z-g.z)<6.2)?.[0];
    const atBox=inHall&&Math.hypot(player.x-ballotBox.x,player.z-ballotBox.z)<3.75;
    const atKeeper=!inHall&&Math.hypot(player.x-keeper.x,player.z-keeper.z)<3.7;
    action=route.length?{type:'stop',label:'걷기 멈추기',icon:'stop'}:atKeeper?{type:'keeper',label:'파수꾼에게 인사',icon:'wave'}:near?{type:'inspect',label:works.find(w=>w.id===near.a.id).title+' 감상',icon:'frame',id:near.a.id}:atBox?{type:'ballot',label:'중앙 투표함 열기',icon:'frame'}:
      zone&&garden?.zones?.[zone]?.published?{type:'garden',label:garden.zones[zone].headline+' 보기',id:zone,icon:'frame'}:
      inHall&&works.length?{type:'next',label:selected?'다음 작품 위치로':'첫 작품 위치로',icon:'frame'}:inHall?{type:'map',label:'공간 안내',icon:'map'}:{type:'walk',label:'DCM 어워즈 홀로 걸어가기',icon:'door'};
    if(lastAction!==action.label){lastAction=action.label;actionChanged(action.label,action.icon);}
  }
  function origin(){
    return {x:player.x,z:player.z,height:feet.y,yaw:Math.atan2(Math.sin(player.yaw),Math.cos(player.yaw))};
  }
  function takeSeat(spot,from){
    snow.resetStride();seat=spot||{...groundSeatOrigin(from),id:null,seat:.39};
    player.x=seat.x;player.z=seat.z;bodyYaw=player.yaw=seat.yaw;feet=placeFeet(player.x,player.z);
    jumpStart=-10000;refreshControls();dirty=true;
  }
  function stand(announce=true){
    if(!seat)return;
    if(seat.id){const p=standingSpot(seat);player.x=p.x;player.z=p.z;}
    seat=null;feet=placeFeet(player.x,player.z);room.setPosture('stand',origin());refreshControls();dirty=true;if(announce)info('일어섰습니다.');
  }
  function sit(){
    if(seat){stand();return;}
    if(!feet.grounded){info('착지한 뒤에 앉을 수 있습니다.');return;}
    resetInput();
    const from=origin(),occupied=new Set(room.peers().map(p=>p.seat).filter(Boolean));
    const spot=nearestSeat(from.x,from.z,occupied);
    takeSeat(spot,from);room.setPosture('sit',from);
    info(spot?.concert?'공연장 의자에 앉았습니다.':spot?'벤치에 앉았습니다.':'이 자리에 앉았습니다.');
  }
  function command(name){
    if(!active||dialogOpen())return;
    if(name==='view'){third=!third;refreshControls();dirty=true;}
    if(name==='wave'){waveStart=performance.now();room.signal('wave');info('손을 흔들어 인사합니다.');dirty=true;}
    if(name==='sit')sit();
    if(name==='jump'){if(seat){info('일어선 뒤에 점프할 수 있습니다.');return;}
      if(beginJump(feet)){jumpStart=performance.now();room.signal('jump');dirty=true;}}
    if(name==='chat'){room.open();return;}
    focus();
  }
  function move(dx,dz){
    if(seat)return false;
    travelX+=dx;travelZ+=dz;return true;
  }
  function camera(t){
    const ground=seat?floorY(player.x,player.z):feet.y,lift=0;
    const eye=ground+(seat?seat.seat+.70:1.17)+lift;
    if(!third)return {...player,y:eye,zoom};
    const sn=Math.sin(player.yaw),cs=Math.cos(player.yaw);
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    const nearStage=limit((13-Math.hypot(player.x-uptStage.x,player.z-uptStage.z))/4,0,1);
    const shoulder=Math.min(.225,.22*aspect)*(1-.55*nearStage);
    const range=4.12+nearStage*(limit(4.9/Math.max(.35,aspect),6.1,12)-4.12);
    const cameraPitch=limit(player.pitch-.17,-.97,.66);
    const focal=ground+(seat?seat.seat+.49:1.04)+lift;
    let last=0;
    for(let d=.12;d<=range;d+=.12){
      const x=player.x-sn*d+cs*d*shoulder,z=player.z+cs*d+sn*d*shoulder,y=focal-Math.tan(cameraPitch)*d+.17;
      const ceiling=inside(x,z)?3.94:(Math.abs(x+18)<2.9&&Math.abs(z-11.1)<2.9?2.93:Infinity);
      if(!architecturalClear(x,z,.11,y-.08,y+.08)||y<floorY(x,z)+.24||y>ceiling)break;last=d;
    }
    if(last<.47)return {...player,y:eye,zoom,close:true};
    return {x:player.x-sn*last+cs*last*shoulder,z:player.z+cs*last+sn*last*shoulder,y:focal-Math.tan(cameraPitch)*last+.17,yaw:player.yaw,pitch:cameraPitch,zoom};
  }
  function frame(t){
    if(!active)return;
    const dt=Math.min(.12,Math.max(0,(t-(previous||t))/1000));previous=t;
    let moving=false;travelX=travelZ=0;
    if(!dialogOpen()&&!document.hidden){
      if(route.length&&!seat){
        const p=route[0],dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*3.65);
        if(d<.085){route.shift();if(!route.length){if(finishFacing){bodyYaw=player.yaw=viewpoints.hall.yaw;player.pitch=viewpoints.hall.pitch;}finishFacing=false;dirty=true;}}
        else {
          const heading=Math.atan2(dx,-dz);
          bodyYaw+=angleDelta(bodyYaw,heading)*Math.min(1,dt*8);
          if(finishFacing){player.yaw+=angleDelta(player.yaw,heading)*Math.min(1,dt*5);player.pitch+=(.025-player.pitch)*dt*3;}
          moving=move(dx/d*step,dz/d*step);
        }
      }
      if(keys.size||axes.forward||axes.side){
        const fw=axes.forward+Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
        const side=axes.side+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
        const rot=Number(keys.has('e'))-Number(keys.has('q'));
        if(rot){player.yaw+=rot*dt*1.6;if(!route.length&&!seat)bodyYaw=player.yaw;dirty=true;}
        const norm=Math.hypot(fw,side);
        if(norm){bodyYaw=player.yaw;const k=dt*3.65/Math.max(1,norm),s=Math.sin(player.yaw),c=Math.cos(player.yaw);moving=move(k*(fw*s+side*c),k*(-fw*c+side*s))||moving;}
      }
    }
    const beforeY=feet.y,fromX=player.x,fromZ=player.z,landed=feet.grounded;
    moving=!seat&&advanceWalker(player,feet,travelX,travelZ,dt);
    snow.travel(fromX,fromZ,player.x,player.z,!seat&&landed&&feet.grounded&&Math.abs(feet.y)<.01,room.worldTime());
    if(route.length&&Math.hypot(travelX,travelZ)>.001){
      stalled=moving?0:stalled+dt;if(stalled>.65){resetInput();info('다른 바닥 지점을 선택해 주세요.');}
    }
    if(Math.abs(beforeY-feet.y)>.0001)dirty=true;
    canvas.dataset.surface=surfaceName(player.x,player.z,feet);
    if(walking!==moving){walking=moving;dirty=true;room.signal('pose');}
    if(moving){stride+=dt*9;dirty=true;}
    if(moving||!feet.grounded||Math.abs(beforeY-feet.y)>.001||Math.abs(angleDelta(bodyYaw,networkYaw))>.003){room.moving(t);networkYaw=bodyYaw;}
    room.tick(t);
    if(!document.hidden)drawMap(player,t);
    const peers=room.peers(),jumpAge=t-jumpStart,waveAge=t-waveStart;
    const markerAge=destination?t-destination.at:Infinity;
    const animate=markerAge<1250||moving||!feet.grounded||jumpAge<jumpDuration||waveAge<waveDuration||peers.some(p=>p.waveEnd>t||(p.jumpStart>0&&t-p.jumpStart<jumpDuration)||t-p.at<p.blend+20);
    const stageNearby=!document.hidden&&uptPerformanceVisible(uptStage,player);
    const stageTick=stageNearby&&!dialogOpen()&&!reducedMotion.matches&&t-lastPerformance>=(renderer.hardware?83:125);
    // Continue the sky at rest, without forcing an idle software renderer to run at 60 Hz.
    const worldTime=room.worldTime();
    const snowfall=reducedMotion.matches?0:snowfallAt(worldTime);
    const snowOutside=snowfall>0&&!inside(player.x,player.z);
    const skyTick=t-lastDraw>=(snowOutside?(renderer.hardware?50:110):(renderer.hardware?150:420));
    if((dirty||animate||wasAnimated||stageTick||skyTick)&&!document.hidden&&t-lastDraw>(renderer.hardware?16:44)){
      const cam=camera(t),people=[];
      if(third&&!cam.close)people.push({id:'self',name:room.name(),x:player.x,z:player.z,yaw:bodyYaw,ground:seat?floorY(player.x,player.z):Math.min(supportY(player.x,player.z),feet.y),lift:seat?0:Math.max(0,feet.y-supportY(player.x,player.z)),walking,stride,sitting:!!seat,seatHeight:seat?.seat,wave:waveAge<waveDuration?Math.max(.001,waveAge/waveDuration):0,skinIndex:room.slot()-1});
      for(const p of peers){
        const pos=displayed(p,t),{x,z}=pos;
        const s=p.seat?seats.find(a=>a.id===p.seat):null;
        const ground=p.posture==='stand'&&pos.y!=null?Math.min(pos.y,supportY(x,z)):floorY(x,z);
        people.push({id:p.uid,name:guestLabel(p.nickname,p.slot),x,z,yaw:pos.yaw,ground,lift:p.posture==='stand'&&pos.y!=null?Math.max(0,pos.y-ground):(p.jumpStart?jumpHeight(t-p.jumpStart):0),walking:p.walking&&t-p.at<600,stride:t*.009,sitting:p.posture!=='stand',seatHeight:s?.seat??.39,wave:p.waveEnd>t?limit(1-(p.waveEnd-t)/waveDuration,.001,1):0,skinIndex:p.slot-1});
      }
      names.draw(cam,canvas.clientWidth/Math.max(1,canvas.clientHeight),people);
      const geometry=avatarFaces(people,cam);drawDestination(geometry,destination,markerAge);
      snow.draw(geometry,cam,worldTime,renderer.hardware);
      drawUptPerformance(geometry,uptStage,t,cam,reducedMotion.matches);
      if(stageNearby)lastPerformance=t;
      if((!third||cam.close)&&waveAge<waveDuration)firstPersonWave(geometry,cam,Math.max(0,waveAge/waveDuration),room.slot()-1);
      renderer.draw(cam,geometry,animate,worldTime,snowfall);lastDraw=t;dirty=false;hud();wasAnimated=animate;
    }
    if(speech.active()&&!document.hidden){
      const cam=camera(t),positions=new Map(peers.map(p=>[p.uid,p]));
      speech.draw(t,cam,canvas.clientWidth/Math.max(1,canvas.clientHeight),id=>{
        if(id===room.uid())return (!third||cam.close)?'self':[player.x,seat?floorY(player.x,player.z)+seat.seat+1.12:feet.y+1.60,player.z];
        const p=positions.get(id);if(!p)return null;const pos=displayed(p,t);
        const s=seats.find(v=>v.id===p.seat);
        const y=p.posture==='stand'?(pos.y??floorY(pos.x,pos.z))+1.60:floorY(pos.x,pos.z)+(s?.seat??.39)+1.12;
        const head=[pos.x,y,pos.z];return visibleHead(cam,head)?head:null;
      });
    }
    frameId=requestAnimationFrame(frame);
  }
  function go(preset){
    snow.resetStride();stand(false);resetInput();selected=null;jumpStart=waveStart=-10000;
    player={...(viewpoints[preset]||viewpoints.hall)};bodyYaw=player.yaw;feet=placeFeet(player.x,player.z);admissionOrigin={x:player.x,z:player.z};
    refreshControls();dirty=true;hud();if(active)room.signal('pose');
  }
  function start(preset,nickname){
    go(preset);if(!active){active=true;previous=0;lastDraw=-1000;room.start(preset,nickname);frameId=requestAnimationFrame(frame);}focus();
  }
  function workView(id){
    const a=world.art.find(v=>v.id===id);if(!a)return;
    if(!active)start('hall');go('hall');selected=id;player={...a.view};bodyYaw=player.yaw;feet=placeFeet(player.x,player.z);admissionOrigin=null;
    dirty=true;hud();room.signal('pose');focus();
  }
  function districtView(id){
    const district=districts.find(item=>item.id===id);if(!district)return;
    stand(false);resetInput();Object.assign(player,courtPoint(district.u,district.v),{yaw:0,pitch:-.64});bodyYaw=player.yaw;
    feet=placeFeet(player.x,player.z);admissionOrigin=null;dirty=true;hud();room.signal('pose');focus();
  }
  function act(){
    if(action.type==='stop'){cancelRoute();dirty=true;}
    else if(action.type==='ballot'){resetInput();openBallot();}
    else if(action.type==='keeper'){resetInput();openKeeper();}
    else if(action.type==='map'){qs('.tour-tools [data-map]').click();}
    else if(action.type==='walk'){
      stand(false);
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){go('hall');return;}
      finishFacing=true;route=routeTo(player.x,player.z,viewpoints.hall);if(!route.length)info('공간 안내에서 DCM 어워즈 홀로 이동할 수 있습니다.');dirty=true;
    }else if(action.type==='garden'){resetInput();openGarden(action.id);}
    else if(action.type==='inspect'){selected=action.id;resetInput();openArt(action.id);}
    else if(action.type==='next'){const i=works.findIndex(w=>w.id===selected);workView(works[(i+1)%works.length].id);}
    hud();
  }
  function stop(){active=false;areaKey=null;areaX=areaZ=undefined;lastPlace='';seat=null;cancelAnimationFrame(frameId);clearTimeout(timer);feedback.textContent='';resetInput();speech.clear();names.clear();room.stop();}
  window.addEventListener('keydown',e=>{
    if(!active||dialogOpen()||e.ctrlKey||e.altKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
    const k=tourKey(e);if(e.isComposing&&!gameCodes.has(e.code))return;
    if(k==='escape'){e.preventDefault();onExit();return;}
    const name=({v:'view',g:'wave',f:'sit',t:'chat',' ':'jump'})[k]||(k==='enter'&&e.target===canvas?'chat':'');
    if(name){if((k===' '||k==='enter')&&e.target.closest('button'))return;e.preventDefault();if(!e.repeat)command(name);return;}
    if(!movement.has(k))return;e.preventDefault();keys.add(k);
    if(k==='q'||k==='e')finishFacing=false;else cancelRoute();
  });
  window.addEventListener('keyup',e=>keys.delete(tourKey(e)));window.addEventListener('blur',resetInput);
  document.addEventListener('visibilitychange',()=>{resetInput();previous=0;if(active&&!document.hidden)room.signal('pose');});
  window.addEventListener('resize',()=>{dirty=true;});
  for(const b of document.querySelectorAll('[data-gesture]')){
    if(b.dataset.gesture==='jump')bindJumpButton(b,()=>command('jump'));
    else b.addEventListener('click',()=>command(b.dataset.gesture));
  }
  stick=bindJoystick(qs('#move-stick'),value=>{axes=value;},()=>{
    cancelRoute();dirty=true;
  });
  canvas.addEventListener('pointerdown',e=>{
    if(!active||pointer||e.button!==0)return;focus();canvas.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,drag:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>(e.pointerType==='touch'?9:4))pointer.drag=true;
    if(pointer.drag){finishFacing=false;player.yaw+=(e.clientX-pointer.x)*.004;player.pitch=limit(player.pitch-(e.clientY-pointer.y)*.0035,-.84,.82);if(!route.length&&!seat)bodyYaw=player.yaw;dirty=true;}
    pointer.x=e.clientX;pointer.y=e.clientY;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    if(!pointer.drag&&!axes.forward&&!axes.side){
      const r=canvas.getBoundingClientRect(),t=performance.now();
      const hit=sceneTarget(world,camera(t),2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height,r.width/r.height);
      if(hit?.type==='art'){selected=hit.id;resetInput();openArt(hit.id);}
      else if(hit?.type==='ballot'){resetInput();openBallot();}
      else if(hit?.type==='keeper'){resetInput();openKeeper();}
      else if(hit?.type==='floor'){
        stand(false);const bench=benchAt(player.x,player.z,.165);
        const exit=bench?standingSpot({...bench,x:player.x}):null;
        const start=exit||player,next=routeTo(start.x,start.z,hit);
        if(next.length){finishFacing=false;stalled=0;route=exit?[exit,...next]:next;destination={x:hit.x,z:hit.z,at:t};dirty=true;hud();}
        else info('걸어갈 수 있는 바닥을 선택해 주세요.');
      }
    }
    pointer=null;
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(pointer?.id===e.pointerId)pointer=null;});
  for(const name of ['webglcontextlost','webglcontextrestored'])canvas.addEventListener(name,()=>{dirty=true;});
  meditate.onclick=()=>{if(active&&seat?.outdoor){resetInput();void openReading();}};
  refreshControls();
  return {start,stop,workView,districtView,act,resetInput,focus};
}

