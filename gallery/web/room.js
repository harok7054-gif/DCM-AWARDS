import {inside} from './layout.js?rev=dcm91';
import {guestLabel} from './nicknames.js?rev=dcm91';
import {bindChatInput} from './chat-input.js?rev=dcm91';
import {makePresenceFeed} from './presence.js?rev=dcm91';
import {makePeerLinks,motionSample,pollWait} from './peer-link.js?rev=dcm91';
const $=s=>document.querySelector(s);
const localTime=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});
export function makeRoom({readPose,readDirect,changed,admitted,seated,spoken,resetInput,focus,chatPaused,snow}){
  const dialog=$('#chat-dialog'),log=$('#chat-log'),input=$('#chat-input'),form=$('#chat-form'),send=$('#chat-send');
  let epoch=0,timer=0,running=false,credentials=null,busy=false,mode='off',place='hall',lastPose='',after=0,unread=0;
  let nickname='',chatEnabled=true;
  let suspended=false,serverEpochOffset=null;
  function syncWorldTime(serverMs,sent,received){
    if(!Number.isFinite(serverMs)||received-sent>2000)return;
    const offset=serverMs-(sent+received)/2;
    // Network jitter should not move the sun back and forth between room heartbeats.
    if(serverEpochOffset===null||Math.abs(offset-serverEpochOffset)>2000)serverEpochOffset=offset;
    else serverEpochOffset+=(offset-serverEpochOffset)*.08;
  }
  let postureRevision=0,ackRevision=0,desiredPosture=null,wake=false;
  let motionUntil=0,signalCursor=0,serverRTT=0,lastContact=0,lastHeartbeat=0,flagDirect=null,closed=false;
  let wave=0,jump=0,peerMap=new Map(),messages=new Map();
  const roomState=$('#room-state'),chatState=$('#chat-state'),badge=$('#chat-badge');
  const composer=bindChatInput({form,input,send,error:$('#chat-error'),recovery:$('#chat-recovery'),retry:$('#chat-retry'),discard:$('#chat-discard')},()=>mode==='live'&&chatEnabled,async message=>{
    const generation=epoch;
    let data;
    try{data=await api('chat',message);}
    catch(e){if(e.message==='chat_disabled'&&generation===epoch){setChat(false);setMode(mode,peerMap.size+1);}throw e;}
    if(epoch!==generation)return;
    addMessages([data.message],true,false,data.now??data.message.sent);
    fast.chat(data.message.id);log.scrollTop=log.scrollHeight;poke();
  });
  const fast=makePeerLinks({read:readDirect,signal:p=>api('signal',p),chatNotice:id=>{if(id>after)poke();},receive(id,p,t){
    const old=peerMap.get(id);if(!old)return;
    const waveAge=Number.isFinite(p.waveAge)?p.waveAge:-1;
    const sample={...old,x:p.x,z:p.z,height:p.height,yaw:p.yaw,walking:p.walking===true,posture:p.posture,seat:typeof p.seat==='string'?p.seat:null,
      waveEnd:waveAge>=0&&waveAge<1300?t+1300-waveAge:0,fastAt:t};
    peerMap.set(id,motionSample(sample,old,t,true));changed();
  }});
  function serverPeer(p,old,t,clock){
    if(old?.fastAt&&t-old.fastAt<1250)return old.nickname===p.nickname?old:{...old,nickname:p.nickname};
    if(old&&p.seen<old.seen)return old;
    const diff=!old||p.nickname!==old.nickname||old.x!==p.x||old.z!==p.z||old.height!==p.height||old.yaw!==p.yaw||old.posture!==p.posture||old.wave!==p.wave||old.jump!==p.jump||old.walking!==p.walking||old.fastAt;
    if(!diff)return old;
    changed();return motionSample({...p,fastAt:0,waveEnd:p.wave?t+1300-(clock-p.wave):0,jumpStart:p.jump?t-(clock-p.jump):0},old,t,false);
  }
  let latestFeed=0,lastPacket=0,lastRoster=0,capacity=60,waitCount=0;
  const feed=makePresenceFeed(data=>{
    if(!running||closed||!Array.isArray(data.changes)||!Array.isArray(data.gone))return;
    if(data.messages?.length)addMessages(data.messages,mode!=='live',true,data.now);
    latestFeed=data.now;lastPacket=performance.now();const t=lastPacket,touched=new Set();
    for(const p of data.changes){touched.add(p.uid);peerMap.set(p.uid,serverPeer(p,peerMap.get(p.uid),t,data.now));}
    const removed=data.full?[...peerMap.keys()].filter(id=>!touched.has(id)):data.gone;
    for(const id of removed)if(peerMap.delete(id))changed();
  },()=>after);
  let wasInHall=null,snowCenter=null,snowCursor=0,nextSnow=0,snowBusy=false;
  const worldTime=()=>serverEpochOffset===null?Date.now():performance.now()+serverEpochOffset;
  async function exchangeSnow(t){
    if(!snow||!running||mode!=='live'||!credentials||snowBusy||t<nextSnow||document.hidden)return;
    const generation=epoch,owner=credentials.uid,{x,z}=readPose();
    if(!snowCenter||Math.hypot(x-snowCenter.x,z-snowCenter.z)>7){snowCenter={x,z};snowCursor=0;}
    const packet=snow.packet(worldTime());snowBusy=true;nextSnow=t+(packet?1600:inside(x,z)?10000:peerMap.size?2000:4000);
    try{
      const data=await api('snow',{...snowCenter,after:snowCursor,packet});
      if(generation!==epoch||credentials?.uid!==owner)return;
      if(packet)snow.ack(packet.sequence);
      for(const step of data.steps)snow.sample(step);
      snowCursor=data.after;if(data.more)nextSnow=performance.now()+100;
      if(data.steps.length)changed();
    }catch{nextSnow=performance.now()+2200;}
    finally{if(generation===epoch)snowBusy=false;}
  }
  function telemetry(){
    const out=$('#net-metrics');if(!out)return;
    const count=fast.count(),rtt=fast.latency();
    out.textContent=!running?'전시장 입장 후 표시됩니다.':'직접 연결 '+count+'명'+(!count&&fast.enabled()&&fast.reason()?' ('+fast.reason()+')':'')+(feed.active?' · 서버 스트림':'')+(rtt==null?'':' · 직접 왕복 '+rtt+'ms')+(serverRTT?' · 서버 왕복 '+serverRTT+'ms':'');
    out.dataset.direct=String(count);
  }
  function setChat(enabled){
    if(typeof enabled!=='boolean'||enabled===chatEnabled)return;
    chatEnabled=enabled;input.disabled=!enabled;
    const toggle=$('[data-gesture="chat"]'),label=toggle?.querySelector?.('b');
    if(label){label.textContent=enabled?'대화':'대화 중지';toggle.title=enabled?'전시장 대화 (T)':'전체 채팅 중지 · 기존 대화 보기 (T)';}
    if(!enabled){unread=0;badge.hidden=true;chatPaused?.();}
  }
  function setMode(value,count){
    mode=value;const name=credentials?guestLabel(credentials.nickname||nickname,credentials.slot):nickname;
    roomState.textContent=value==='live'?'나 포함 '+count+' / '+capacity:value==='full'?waitCount+' / '+capacity+' · 대기 중':value==='joining'?'공유 공간 연결 중':value==='retry'?'재연결 중':value==='removed'?'운영자가 접속을 종료했습니다':'개인 관람';
    chatState.textContent=value==='live'&&!chatEnabled?'운영자가 전체 채팅을 잠시 껐습니다. 기존 대화는 읽을 수 있습니다.':value==='live'?name+' · 나를 포함해 '+count+'명 관람 중':value==='full'?waitCount+'명이 관람 중입니다. 빈자리가 생기면 연결합니다.':value==='joining'?'전시장에 연결하고 있습니다.':'대화 연결을 기다리고 있습니다.';
    telemetry();composer.refresh();
  }
  async function api(name,payload={},token=credentials?.token){
    const resp=await fetch('/api/room/'+name,{method:'POST',headers:{'content-type':'application/json',...(token?{'X-Gallery-Token':token}:{})},body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)});
    let data;try{data=await resp.json();}catch{throw Error('unavailable');}
    if(!resp.ok){if(data.error==='full'){capacity=data.capacity||capacity;waitCount=data.occupied||capacity;}throw Error(data.error||'unavailable');}return data;
  }
  function displayMessages(){
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<45;
    log.replaceChildren();
    if(!messages.size){const empty=document.createElement('p');empty.className='chat-empty';empty.textContent='함께 보는 작품이나 오늘의 풍경에 대해 말을 건네 보세요.';log.append(empty);}
    for(const m of messages.values()){
      const el=document.createElement('article'),head=document.createElement('div'),who=document.createElement('b'),time=document.createElement('time'),body=document.createElement('p');
      const mine=m.uid===credentials?.uid;el.className=mine?'chat-row mine':'chat-row';
      who.textContent=guestLabel(m.nickname,m.slot)+(mine?' · 나':'');time.textContent=localTime.format(m.sent);time.dateTime=new Date(m.sent).toISOString();
      body.textContent=m.body;head.append(who,time);el.append(head,body);log.append(el);
    }
    if(atEnd||!dialog.open)log.scrollTop=log.scrollHeight;
  }
  function addMessages(list,initial=false,advance=true,serverNow=Date.now()){
    let dirty=false;for(const m of list){
      if(advance)after=Math.max(after,m.id);
      if(messages.has(m.id))continue;messages.set(m.id,m);dirty=true;if(chatEnabled)spoken?.(m,serverNow);
      if(chatEnabled&&!initial&&!dialog.open&&m.uid!==credentials?.uid)unread++;
    }
    if(dirty){messages=new Map([...messages].sort((a,b)=>a[0]-b[0]).slice(-50));displayMessages();}
    badge.hidden=!unread;badge.textContent=String(Math.min(99,unread));
  }
  function schedule(ms){clearTimeout(timer);if(running&&!closed&&!suspended&&!document.hidden)timer=setTimeout(poll,ms);}
  async function poll(){
    if(busy||!running||closed||suspended||document.hidden)return;busy=true;const generation=epoch,start=performance.now();
    try{
      if(!credentials){
        const reply=await api('join',{place,nickname:nickname||undefined,direct:fast.enabled()},null);
        if(generation!==epoch){void api('leave',{},reply.token).catch(()=>{});return;}
        syncWorldTime(reply.now,start,performance.now());
        credentials=reply;setChat(reply.chatEnabled);capacity=reply.capacity||capacity;lastRoster=0;lastPose='';ackRevision=0;flagDirect=fast.enabled();signalCursor=0;lastHeartbeat=0;
        if(desiredPosture?.kind==='stand'){desiredPosture=null;postureRevision=0;}
        admitted(reply.slot);changed();
        if(document.hidden||suspended)return;
      }
      const intent=desiredPosture&&desiredPosture.revision>ackRevision?desiredPosture:null;
      const pose=readPose(),signature=JSON.stringify(pose),sendPose=signature!==lastPose||Boolean(intent)||wave||jump;
      const currentWave=wave,currentJump=jump;
      const enabled=fast.enabled(),heartbeat=performance.now()-lastHeartbeat>9000;
      const sent=performance.now();
      const compact=feed.active&&lastPacket>0&&sent-lastPacket<1800&&lastRoster>0&&sent-lastRoster<2400&&!intent;
      const data=await api('sync',{after,postureRevision,heartbeat,compact,wantSignals:enabled&&!compact,afterSignal:signalCursor,...(flagDirect!==enabled?{direct:enabled}:{}),...(intent?{postureChange:intent}:{}),
        ...(sendPose?{pose:{...pose,wave:Boolean(wave),jump:Boolean(jump)}}:{})});
      if(generation!==epoch||suspended||document.hidden)return;
      syncWorldTime(data.now,sent,performance.now());setChat(data.chatEnabled);
      serverRTT=Math.round(performance.now()-sent);lastContact=performance.now();flagDirect=enabled;if(sendPose||heartbeat)lastHeartbeat=lastContact;
      if(sendPose){lastPose=signature;if(wave===currentWave)wave=0;if(jump===currentJump)jump=0;}
      if(intent&&intent===desiredPosture&&data.posture?.revision===intent.revision){
        ackRevision=intent.revision;
        if(intent.kind==='sit')seated(data.posture);
      }
      const now=performance.now();
      if(data.compact){setMode('live',peerMap.size+1);return;}
      lastRoster=now;capacity=data.capacity||capacity;
      if(!feed.active||data.now>=latestFeed){
        const next=new Map();for(const p of data.peers){
          if(p.uid!==credentials.uid)next.set(p.uid,serverPeer(p,peerMap.get(p.uid),now,data.now));
        }
        if(next.size!==peerMap.size)changed();peerMap=next;
      }
      const signals=data.signals||[];if(signals.length)signalCursor=signals.at(-1).id;
      if(!document.hidden)fast.update(credentials.uid,data.peers,signals);
      const otherCount=data.peers.length-1;feed.want(otherCount>fast.count()&&!document.hidden&&!suspended?credentials.token:'');
      addMessages(data.messages,mode!=='live',true,data.now);setMode('live',data.peers.length);
    }catch(e){
      if(generation!==epoch)return;
      if(e.message==='removed'){closed=true;credentials=null;fast.reset();feed.stop();peerMap.clear();changed();setMode('removed',0);return;}
      if(e.message==='expired'){wake=true;credentials=null;lastPose='';fast.reset();feed.stop();signalCursor=0;}
      if(peerMap.size&&(!credentials||performance.now()-lastContact>15000)){peerMap.clear();changed();}
      setMode(e.message==='full'?'full':'retry');
    }finally{
      if(generation===epoch){
        busy=false;const immediate=wake&&(mode==='live'||!credentials&&mode==='retry');wake=false;
        if(!closed)schedule(immediate?0:mode==='live'?pollWait({peers:peerMap.size,walking:readPose().walking||performance.now()<motionUntil,direct:fast.count(),stream:feed.active,hidden:document.hidden},performance.now()-start):(mode==='full'?5000:2200));
      }
    }
  }
  function poke(){if(!running||closed||suspended||document.hidden)return;if(busy)wake=true;else schedule(0);}
  function open(){
    if(!running||dialog.open)return;resetInput();dialog.showModal();unread=0;badge.hidden=true;
    displayMessages();log.scrollTop=log.scrollHeight;if(!input.disabled)input.focus({preventScroll:true});
  }
  function stop(){
    const old=credentials,finalSnow=snow?.finalPacket();snowCenter=null;snowCursor=nextSnow=0;snowBusy=false;epoch++;running=false;busy=false;clearTimeout(timer);credentials=null;
    fast.reset();feed.stop();latestFeed=lastPacket=lastRoster=motionUntil=0;closed=false;signalCursor=lastContact=lastHeartbeat=serverRTT=0;flagDirect=null;peerMap.clear();desiredPosture=null;postureRevision=ackRevision=0;wake=false;wave=jump=0;lastPose='';after=unread=0;messages.clear();composer.reset();
    if(dialog.open)dialog.close();badge.hidden=true;setMode('off',0);
    if(old){const url='/api/room/leave',data=JSON.stringify({token:old.token,...(finalSnow?{snow:finalSnow}:{})});
      if(!navigator.sendBeacon?.(url,new Blob([data],{type:'application/json'})))fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:data,keepalive:true}).catch(()=>{});
    }
  }
  dialog.addEventListener('close',()=>{if(running)focus();});
  const directOption=$('#use-direct');
  if(directOption){
    try{directOption.checked=localStorage.getItem('dcm-direct')!=='off';}catch{}
    directOption.addEventListener('change',()=>{try{localStorage.setItem('dcm-direct',directOption.checked?'on':'off');}catch{}
      if(!directOption.checked)fast.reset();poke();telemetry();});
  }
  function visibility(){
    if(!running||closed)return;
    if(document.hidden){clearTimeout(timer);feed.stop();fast.reset();lastRoster=lastPacket=latestFeed=0;}
    else{lastRoster=0;lastHeartbeat=-Infinity;lastPose='';poke();}
  }
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',e=>{
    if(!e.persisted){stop();return;}
    suspended=true;clearTimeout(timer);feed.stop();fast.reset();lastRoster=lastPacket=latestFeed=0;
  });
  window.addEventListener('pageshow',e=>{
    if(e.persisted){suspended=false;lastRoster=0;lastPose='';poke();}
  });
  return {start(where,name=''){if(running)return;nickname=name;setChat(true);place=where;running=true;epoch++;displayMessages();setMode('joining',0);schedule(0);},stop,open,
    name:()=>guestLabel(credentials?.nickname||nickname,credentials?.slot||1),
    worldTime,
    tick(t){
      fast.tick(t);
      if(!snow)return;
      if(t>=nextSnow&&!snowBusy)void exchangeSnow(t);
    },moving(t){if(snow){const p=readPose(),indoors=inside(p.x,p.z);if(wasInHall!==indoors){nextSnow=0;wasInHall=indoors;}}
      const start=t>motionUntil;motionUntil=t+320;if(start)poke();},peers:()=>[...peerMap.values()],slot:()=>credentials?.slot||1,uid:()=>credentials?.uid,
    signal(what){if(what==='wave')wave++;if(what==='jump')jump++;poke();},
    setPosture(kind,origin){desiredPosture={...origin,kind,revision:++postureRevision};poke();}
  };
}
