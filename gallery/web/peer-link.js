import {isInPark} from './layout.js?rev=dcm8.3';
export const poseInterval=66;
export function neighbors(me,peers){
  const list=peers.filter(p=>p.direct).sort((a,b)=>a.slot-b.slot),at=list.findIndex(p=>p.uid===me);
  const ids=new Set();if(at<0)return ids;
  for(const delta of [-2,-1,1,2]){const p=list[(at+delta+list.length*2)%list.length];if(p.uid!==me)ids.add(p.uid);}
  return ids;
}
export function pollWait({peers,walking,direct,hidden,stream=false},duration){
  const target=hidden?15000:!peers?(walking?400:4000):direct===peers?(walking?800:2200):walking?160:stream?850:240;
  return Math.max(hidden?450:65,target-duration);
}
export function displayed(p,t){
  const k=Math.max(0,Math.min(1,(t-p.at)/p.blend));
  return {x:p.fromX+(p.x-p.fromX)*k,z:p.fromZ+(p.z-p.fromZ)*k,
    y:p.fromY!=null&&p.height!=null?p.fromY+(p.height-p.fromY)*k:p.height,
    yaw:p.fromYaw+Math.atan2(Math.sin(p.yaw-p.fromYaw),Math.cos(p.yaw-p.fromYaw))*k};
}
export function motionSample(p,old,t,fast){
  const same=old&&Math.hypot(p.x-old.x,p.z-old.z)<3.2&&p.posture===old.posture;
  const from=same?displayed(old,t):{x:p.x,z:p.z,y:p.height,yaw:p.yaw};
  return {...p,fromX:from.x,fromZ:from.z,fromY:from.y,fromYaw:from.yaw,at:t,
    blend:Math.max(fast?35:55,Math.min(fast?78:135,old?(t-old.at)*.65:70))};
}
export function makePeerLinks({read,receive,signal,chatNotice}){
  const links=new Map(),cooldown=new Map();
  let cause='',self='',allowed=new Set(),seq=0,lastSent=-1000,lastBody='',lastBeat=0;
  const enabled=()=>typeof RTCPeerConnection==='function'&&window.isSecureContext&&document.querySelector('#use-direct')?.checked!==false;
  function close(id,retry=false){
    const l=links.get(id);if(l){links.delete(id);clearTimeout(l.timer);l.ch?.close();l.pc.close();}
    if(retry)cooldown.set(id,performance.now()+18000);
  }
  function wrap(id,l,ch){
    if(ch.label!=='dcm-motion-v1'||l.ch){ch.close();return;}
    l.ch=ch;
    ch.onopen=()=>{cause='';clearTimeout(l.timer);lastBody='';};
    ch.onclose=()=>{if(links.get(id)===l)close(id,true);};
    ch.onmessage=e=>{
      if(links.get(id)!==l||typeof e.data!=='string'||e.data.length>420)return;
      let p;try{p=JSON.parse(e.data);}catch{return;}
      const t=performance.now();if(!p||typeof p!=='object')return;
      if(Number.isSafeInteger(p.chat)&&p.chat>0){if(t-l.lastChat>650){l.lastChat=t;chatNotice(p.chat);}return;}
      if(p.ping!==undefined){if(Number.isFinite(p.ping)&&t-l.lastEcho>500){l.lastEcho=t;try{ch.send(JSON.stringify({pong:p.ping}));}catch{}}return;}
      if(p.pong!==undefined){if(p.pong===l.pingAt)l.rtt=Math.round(t-l.pingAt);return;}
      if(!Number.isSafeInteger(p.seq)||p.seq<=l.lastSeq||!isInPark(p.x,p.z)||!Number.isFinite(p.yaw)||Math.abs(p.yaw)>3.15||
        !Number.isFinite(p.height)||p.height<-.85||p.height>2||!['stand','bench','ground'].includes(p.posture)||t-l.lastIn<20)return;
      l.lastSeq=p.seq;l.lastIn=t;receive(id,p,t);
    };
  }
  function create(id){
    const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
    const l={pc,ch:null,lastSeq:-1,lastIn:-1000,lastEcho:-1000,lastChat:-1000,pingAt:0,rtt:null};
    links.set(id,l);l.timer=setTimeout(()=>{if(links.get(id)===l&&!open(l))close(id,true);},16500);
    pc.ondatachannel=e=>wrap(id,l,e.channel);
    pc.onconnectionstatechange=()=>{if(links.get(id)===l&&['failed','closed'].includes(pc.connectionState))close(id,true);};
    return l;
  }
  const open=l=>l?.ch?.readyState==='open';
  async function description(id,l,kind){
    const pc=l.pc;await pc.setLocalDescription(kind==='offer'?await pc.createOffer():await pc.createAnswer());
    if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
      const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',change);resolve();};
      const change=()=>{if(pc.iceGatheringState==='complete')done();};
      const timer=setTimeout(done,2300);pc.addEventListener('icegatheringstatechange',change);change();
    });
    if(pc.localDescription&&!pc.localDescription.sdp.includes('a=candidate:'))cause='직접 연결 경로 없음';
    if(links.get(id)===l&&pc.localDescription)await signal({to:id,kind,sdp:pc.localDescription.sdp});
  }
  async function offer(id){
    let l;try{l=create(id);wrap(id,l,l.pc.createDataChannel('dcm-motion-v1',{ordered:false,maxRetransmits:0}));await description(id,l,'offer');}
    catch{if(!l||links.get(id)===l)close(id,true);}
  }
  async function apply(msg){
    const id=msg.sender;if(!allowed.has(id))return;let l=links.get(id);
    try{
      if(msg.kind==='offer'&&id<self){if(l)close(id);l=create(id);await l.pc.setRemoteDescription({type:'offer',sdp:msg.sdp});await description(id,l,'answer');}
      else if(msg.kind==='answer'&&id>self&&l?.pc.signalingState==='have-local-offer')await l.pc.setRemoteDescription({type:'answer',sdp:msg.sdp});
    }catch{if(links.get(id)===l)close(id,true);}
  }
  function reset(){self='';allowed.clear();for(const id of [...links.keys()])close(id);cooldown.clear();seq=0;lastBody='';lastSent=-1000;}
  return {enabled,reset,reason:()=>cause,count:()=>[...links.values()].filter(open).length,
    latency:()=>{const a=[...links.values()].filter(open).map(l=>l.rtt).filter(Number.isFinite).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:null;},
    update(me,peers,signals=[]){
      if(!enabled()){reset();return;}
      self=me;allowed=neighbors(me,peers);
      for(const id of links.keys())if(!allowed.has(id))close(id);
      for(const id of allowed)if(self<id&&!links.has(id)&&performance.now()>=(cooldown.get(id)||0))void offer(id);
      for(const msg of signals)void apply(msg);
    },
    chat(id){for(const l of links.values())if(open(l)&&l.ch.bufferedAmount<4096)try{l.ch.send(JSON.stringify({chat:id}));}catch{}},
    tick(t){
      if(!self||t-lastSent<poseInterval||document.hidden)return;
      const online=[...links.values()].filter(open);if(!online.length)return;lastSent=t;
      const p=read(),body=JSON.stringify(p),beat=t-lastBeat>850;
      if(body!==lastBody||beat){
        const packet=JSON.stringify({...p,seq:++seq});for(const l of online)if(l.ch.bufferedAmount<4096)try{l.ch.send(packet);}catch{}
        lastBody=body;if(beat)lastBeat=t;
      }
      for(const l of online)if(t-l.pingAt>3300){l.pingAt=Math.round(t);try{l.ch.send(JSON.stringify({ping:l.pingAt}));}catch{}}
    }};
}
