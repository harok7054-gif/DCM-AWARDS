// Positive horizontal values move right and positive forward values move away from the viewer.
export function joystickAxes(dx,dy,radius,deadZone=.13){
  const distance=Math.hypot(dx,dy);
  if(radius<=0||distance<=radius*deadZone)return {side:0,forward:0};
  const strength=(Math.min(1,distance/radius)-deadZone)/(1-deadZone);
  return {side:dx/distance*strength,forward:-dy/distance*strength};
}
export function bindJoystick(base,onChange,onStart){
  const thumb=base.querySelector('.stick-thumb');
  let held=null,centerX=0,centerY=0,radius=1;
  function update(e){
    const dx=e.clientX-centerX,dy=e.clientY-centerY;
    const scale=Math.min(1,radius/Math.max(1,Math.hypot(dx,dy)));
    thumb.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
    onChange(joystickAxes(dx,dy,radius));
  }
  function reset(){
    const id=held;held=null;
    if(id!==null&&base.hasPointerCapture(id))base.releasePointerCapture(id);
    thumb.style.transform='';base.classList.remove('engaged');onChange({side:0,forward:0});
  }
  base.addEventListener('pointerdown',e=>{
    if(held!==null||e.button!==0)return;
    e.preventDefault();const rect=base.getBoundingClientRect();
    centerX=rect.left+rect.width/2;centerY=rect.top+rect.height/2;
    radius=Math.max(1,(rect.width-thumb.offsetWidth)/2-4);
    held=e.pointerId;base.setPointerCapture(held);base.classList.add('engaged');onStart();update(e);
  });
  base.addEventListener('pointermove',e=>{if(held===e.pointerId){e.preventDefault();update(e);}});
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    base.addEventListener(name,e=>{if(held===e.pointerId)reset();});
  }
  return {reset};
}

export function bindJumpButton(button,jump){
  // A second touch may never generate a click. Keyboard and assistive activation still do.
  button.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();jump();}});
  button.addEventListener('click',e=>{if(e.detail===0&&!e.pointerType)jump();});
}
