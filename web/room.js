const $=s=>document.querySelector(s);
const seatNumber=n=>String(n).padStart(2,'0');
const guestName=n=>'관람객 '+seatNumber(n);
const localTime=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});
export function makeRoom({readPose,changed,admitted,seated,resetInput,focus}){
  const dialog=$('#chat-dialog'),log=$('#chat-log'),input=$('#chat-input'),form=$('#chat-form'),send=$('#chat-send');
  let epoch=0,timer=0,running=false,credentials=null,busy=false,mode='off',place='hall',lastPose='',after=0,unread=0;
  let postureRevision=0,ackRevision=0,desiredPosture=null,wake=false;
  let wave=0,jump=0,peerMap=new Map(),messages=new Map(),sending=false;
  const roomState=$('#room-state'),chatState=$('#chat-state'),badge=$('#chat-badge');
  function setMode(value,count){
    mode=value;const name=credentials?guestName(credentials.slot):'';
    roomState.textContent=value==='live'?'함께 관람 '+count+' / 30':value==='full'?'30 / 30 · 대기 중':value==='joining'?'공유 공간 연결 중':value==='retry'?'재연결 중':'개인 관람';
    chatState.textContent=value==='live'?name+' · 접속 '+count+'명':value==='full'?'30명이 관람 중입니다. 빈자리가 생기면 연결합니다.':value==='joining'?'전시장에 연결하고 있습니다.':'대화 연결을 기다리고 있습니다.';
    send.disabled=mode!=='live'||sending||!input.value.trim();
  }
  async function api(name,payload={},token=credentials?.token){
    const resp=await fetch('/api/room/'+name,{method:'POST',headers:{'content-type':'application/json',...(token?{'X-Gallery-Token':token}:{})},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)});
    let data;try{data=await resp.json();}catch{throw Error('unavailable');}
    if(!resp.ok)throw Error(data.error||'unavailable');return data;
  }
  function displayMessages(){
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<45;
    log.replaceChildren();
    if(!messages.size){const empty=document.createElement('p');empty.className='chat-empty';empty.textContent='함께 보는 작품이나 오늘의 풍경에 대해 말을 건네 보세요.';log.append(empty);}
    for(const m of messages.values()){
      const el=document.createElement('article'),head=document.createElement('div'),who=document.createElement('b'),time=document.createElement('time'),body=document.createElement('p');
      const mine=m.uid===credentials?.uid;el.className=mine?'chat-row mine':'chat-row';
      who.textContent=guestName(m.slot)+(mine?' · 나':'');time.textContent=localTime.format(m.sent);time.dateTime=new Date(m.sent).toISOString();
      body.textContent=m.body;head.append(who,time);el.append(head,body);log.append(el);
    }
    if(atEnd||!dialog.open)log.scrollTop=log.scrollHeight;
  }
  function addMessages(list,initial=false,advance=true){
    let dirty=false;for(const m of list){
      if(advance)after=Math.max(after,m.id);
      if(messages.has(m.id))continue;messages.set(m.id,m);dirty=true;
      if(!initial&&!dialog.open&&m.uid!==credentials?.uid)unread++;
    }
    if(dirty){messages=new Map([...messages].sort((a,b)=>a[0]-b[0]).slice(-50));displayMessages();}
    badge.hidden=!unread;badge.textContent=String(Math.min(99,unread));
  }
  function schedule(ms){clearTimeout(timer);if(running)timer=setTimeout(poll,ms);}
  async function poll(){
    if(busy||!running)return;busy=true;const generation=epoch;
    try{
      if(!credentials){
        const reply=await api('join',{place},null);
        if(generation!==epoch){void api('leave',{},reply.token).catch(()=>{});return;}
        credentials=reply;lastPose='';ackRevision=0;
        if(desiredPosture?.kind==='stand'){desiredPosture=null;postureRevision=0;}
        admitted(reply.slot);changed();
      }
      const intent=desiredPosture&&desiredPosture.revision>ackRevision?desiredPosture:null;
      const pose=readPose(),signature=JSON.stringify(pose),sendPose=signature!==lastPose||Boolean(intent)||wave||jump;
      const currentWave=wave,currentJump=jump;
      const data=await api('sync',{after,postureRevision,...(intent?{postureChange:intent}:{}),
        ...(sendPose?{pose:{...pose,wave:Boolean(wave),jump:Boolean(jump)}}:{})});
      if(generation!==epoch)return;
      if(sendPose){lastPose=signature;if(wave===currentWave)wave=0;if(jump===currentJump)jump=0;}
      if(intent&&intent===desiredPosture&&data.posture?.revision===intent.revision){
        ackRevision=intent.revision;
        if(intent.kind==='sit')seated(data.posture);
      }
      const next=new Map(),now=performance.now();
      for(const p of data.peers){
        if(p.uid===credentials.uid)continue;const old=peerMap.get(p.uid);
        const different=!old||old.x!==p.x||old.z!==p.z||old.yaw!==p.yaw||old.posture!==p.posture||old.wave!==p.wave||old.jump!==p.jump||old.walking!==p.walking;
        const interpolate=old&&Math.hypot(old.x-p.x,old.z-p.z)<3&&old.posture===p.posture;
        next.set(p.uid,different?{...p,fromX:interpolate?old.x:p.x,fromZ:interpolate?old.z:p.z,at:now,waveEnd:p.wave?now+1300-(data.now-p.wave):0,jumpStart:p.jump?now-(data.now-p.jump):0}:old);
        if(different)changed();
      }
      if(next.size!==peerMap.size)changed();peerMap=next;
      addMessages(data.messages,mode!=='live');setMode('live',data.peers.length);
    }catch(e){
      if(generation!==epoch)return;
      if(e.message==='expired'){credentials=null;lastPose='';}
      if(peerMap.size){peerMap.clear();changed();}
      setMode(e.message==='full'?'full':'retry');
    }finally{
      if(generation===epoch){
        busy=false;const immediate=wake&&mode==='live';wake=false;
        schedule(immediate?0:mode==='live'?(peerMap.size||readPose().walking?450:1350):(mode==='full'?5000:3200));
      }
    }
  }
  function poke(){if(!running)return;if(busy)wake=true;else schedule(0);}
  function open(){
    if(!running||dialog.open)return;resetInput();dialog.showModal();unread=0;badge.hidden=true;
    displayMessages();log.scrollTop=log.scrollHeight;input.focus({preventScroll:true});
  }
  function stop(){
    const old=credentials;epoch++;running=false;busy=false;clearTimeout(timer);credentials=null;
    peerMap.clear();desiredPosture=null;postureRevision=ackRevision=0;wake=false;wave=jump=0;lastPose='';after=unread=0;messages.clear();input.value='';sending=false;
    if(dialog.open)dialog.close();badge.hidden=true;$('#chat-error').textContent='';setMode('off',0);
    if(old){const url='/api/room/leave',data=JSON.stringify({token:old.token});
      if(!navigator.sendBeacon?.(url,new Blob([data],{type:'application/json'})))fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:data,keepalive:true}).catch(()=>{});
    }
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(mode!=='live'||sending||!input.value.trim())return;
    const generation=epoch,draft=input.value.trim();if([...draft].length>180)return;
    const nonce=form.dataset.draft===draft&&form.dataset.nonce?form.dataset.nonce:crypto.randomUUID();
    form.dataset.draft=draft;form.dataset.nonce=nonce;sending=true;send.disabled=true;$('#chat-error').textContent='';
    try{const data=await api('chat',{body:draft,nonce});if(epoch!==generation)return;
      if(input.value.trim()===draft)input.value='';delete form.dataset.nonce;delete form.dataset.draft;
      addMessages([data.message],true,false);log.scrollTop=log.scrollHeight;poke();
    }catch(e){if(epoch===generation)$('#chat-error').textContent=e.message==='slow'?'잠시 뒤에 다시 보내 주세요.':'메시지를 보내지 못했습니다. 다시 시도해 주세요.';}
    finally{if(epoch===generation){sending=false;send.disabled=mode!=='live'||!input.value.trim();}}
  });
  input.addEventListener('input',()=>{send.disabled=mode!=='live'||sending||!input.value.trim();});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.isComposing||e.keyCode===229))e.preventDefault();});
  dialog.addEventListener('close',()=>{if(running)focus();});
  window.addEventListener('pagehide',stop);
  return {start(where){if(running)return;place=where;running=true;epoch++;displayMessages();setMode('joining',0);schedule(0);},stop,open,
    peers:()=>[...peerMap.values()],slot:()=>credentials?.slot||1,
    signal(what){if(what==='wave')wave++;if(what==='jump')jump++;poke();},
    setPosture(kind,origin){desiredPosture={...origin,kind,revision:++postureRevision};poke();}
  };
}
