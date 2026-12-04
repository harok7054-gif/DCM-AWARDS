import {starterNicknames} from './nicknames.js?rev=dcm91';
import {makeNicknameDialog} from './nickname-dialog.js?rev=dcm91';
import {makeConcertPlayer} from './concert-player.js?rev=dcm91';
import {makeDistrictBoard} from './district-board.js?rev=dcm91';
import {defaultConcert,branchLabels} from './venue-settings.js?rev=dcm91';
import {mountAwards} from './award-panel.js?rev=dcm91';
import {makeReadingRoom} from './reading-room.js?rev=dcm91';
import {exhibitPosition} from './placements.js?rev=dcm91';
import {bounds} from './layout.js?rev=dcm91';
import {makeMusicPlayer} from './music.js?rev=dcm91';
import {defaultContent,starterReadings} from './content-model.js?rev=dcm91';
const qs=(s)=>document.querySelector(s);
// A previous homepage can outlive a deployment in a browser or intermediary cache.
if(!qs('#nickname-dialog')){
  const target=new URL(location.href);
  if(target.searchParams.get('dcm_page')!=='dcm91'){
    target.searchParams.set('dcm_page','dcm91');location.replace(target.href);
  }
} else {
const many=(s)=>Array.from(document.querySelectorAll(s));
const icons={
 enterArrow:'M4 12 H20 M13 5 L20 12 L13 19',
 park:'M3 18 Q8 13 13 17 Q17 19 21 16 M7 14 V9 M4 9 L7 3 L10 9 Z M16 14 V9 M13 10 L16 5 L19 10 Z',
 view:'M2 12 Q6 5 12 5 Q18 5 22 12 Q17 19 12 19 Q6 19 2 12 Z M15 12 A3 3 0 1 1 9 12 A3 3 0 1 1 15 12',
 wave:'M7 13 L5 9 Q4 7 5.5 7 Q6.2 6.7 7 8 L9 11 L7.8 4.7 Q7.5 3 9 3 Q10 3 10.3 4.6 L11.6 10 L11 3.7 Q11 2 12.5 2 Q13.6 2 13.7 3.5 L14.4 10 L15.2 4.6 Q15.5 3.4 16.5 3.6 Q17.6 3.7 17.4 5.1 L17 12 L18.6 9.7 Q19.6 8 20.7 9 Q21.5 9.6 20.9 11 L18.6 17 Q17 21 13 21 Q10 21 7.9 18 L4 14 Q3 12.7 4.1 12 Q5 11.5 6 12.3 Z',
 chair:'M5 4 H8 L9 12 H19 V15 H7 L5 4 Z M8 15 L7 21 M17 15 L19 21',
 jump:'M6 18 Q12 22 18 18 M12 16 V3 M7 8 L12 3 L17 8',
 chat:'M4 4 H20 V16 H11 L6 20 V16 H4 Z M7.5 8 H16.5 M7.5 11.5 H14',
 cube:'M12 2.6 L20.7 7.4 V16.5 L12 21.5 L3.3 16.5 V7.4 Z M3.4 7.5 L12 12.3 L20.6 7.5 M12 12.3 V21.1',
 grid:'M3.5 3.5 H10 V10 H3.5 Z M14 3.5 H20.5 V10 H14 Z M3.5 14 H10 V20.5 H3.5 Z M14 14 H20.5 V20.5 H14 Z',
 mute:'M3 9 H7 L12 5 V19 L7 15 H3 Z M16 9 L21 15 M21 9 L16 15',
 sound:'M3 9 H7 L12 5 V19 L7 15 H3 Z M15.5 8 Q19 12 15.5 16 M18.5 5 Q24 12 18.5 19',
 left:'M15 4.9 L7.7 12 L15 19.1',right:'M9 4.9 L16.3 12 L9 19.1',close:'M5 5 L19 19 M19 5 L5 19',
 exit:'M13 3 H20 V21 H13 M15 12 H3 M8 7 L3 12 L8 17',
 map:'M2.7 5.2 L8.8 3 L15.2 5.7 L21.2 3.6 V19 L15.2 21.2 L8.8 18.5 L2.7 20.6 Z M8.8 3 V18.5 M15.2 5.7 V21.2',
 help:'M12 21 A9 9 0 1 1 12.05 21 M9 9 Q9.2 5.8 12.4 6.6 Q16.5 7.7 13.1 11 L12 12.4 V14 M12 17 V17.3',
 door:'M3 20 H21 M6 20 V4 H17 V20 M9 19 V7 L15 6 V20 M12.5 13 V13.5',
 frame:'M3 4 H21 V20 H3 Z M5.7 16 L10 11 L13 14 L16 10 L19 14 M7 8.3 H8',
 stop:'M6 6 H18 V18 H6 Z'
};
function icon(el,name){
  if(!el)return;el.dataset.icon=name;el.setAttribute('aria-hidden','true');
  let canvas=el.querySelector('canvas');if(!canvas){canvas=document.createElement('canvas');canvas.className='ico';canvas.width=48;canvas.height=48;el.replaceChildren(canvas);}
  const ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,24,24);
  ctx.strokeStyle=getComputedStyle(el).color;ctx.lineWidth=1.6;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(new Path2D(icons[name]));
}
many('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const artDialog=qs('#art-dialog'),mapDialog=qs('#map-dialog'),helpDialog=qs('#help-dialog');
const tourPanel=qs('#tour'),page=qs('#page');let works=[],readings=[],garden=null,contentVersion=-1,selected=0,filter='전체',tour=null,pending=null,turn=0,slide=0,noticeTimer;
let ambient=null,noiseSource=null,soundEnabled=false,soundChoice=null,musicTitle='';
let concert=defaultConcert(),inConcert=false,stageSound=null,regularWanted=false,audioEpoch=0;
let availableNames=starterNicknames;
let editionTag='',checkPending=false,catalogIdentity='';
const board=makeDistrictBoard(()=>tour?.resetInput());
const concertPlayer=makeConcertPlayer({changed:displayAudio,toggle(on){stageSound=on;syncConcert();}});
const music=makeMusicPlayer(new Audio(),(on,title)=>{soundEnabled=on;musicTitle=title||'';displayAudio();},notice);
function notice(msg){clearTimeout(noticeTimer);qs('#notice').textContent=msg;if(msg)noticeTimer=setTimeout(()=>qs('#notice').textContent='',3400);}
async function audioPlay(){
  if(!ambient){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('audio');ambient=new C();}
  if(ambient.state!=='running')await ambient.resume();
  if(!noiseSource){
    const length=ambient.sampleRate*4,buffer=ambient.createBuffer(1,length,ambient.sampleRate),data=buffer.getChannelData(0);let a=0;
    for(let i=0;i<length;i++){a=(a+.055*(Math.random()*2-1))/.995/1.035;data[i]=a;}
    const node=ambient.createBufferSource(),low=ambient.createBiquadFilter(),gain=ambient.createGain();node.buffer=buffer;node.loop=true;low.type='lowpass';low.frequency.value=520;gain.gain.value=.35;node.connect(low);low.connect(gain);gain.connect(ambient.destination);node.start();noiseSource=node;
  }
}
function displayAudio(){
  const on=inConcert?concertPlayer.isPlaying():soundEnabled;
  const what=inConcert?'공연 음악':music.available()?'배경음악':'겨울 환경음';
  for(const b of many('.sound-switch')){
    b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',what+(on?' 끄기':' 켜기'));
    b.title=inConcert?what+' · '+concert.title:musicTitle?what+' · '+musicTitle:what;
    icon(b.querySelector('[data-icon]'),on?'sound':'mute');
    b.disabled=inConcert&&concert.source==='off';
    const label=b.querySelector('.sound-text');if(label)label.textContent=on?'소리 켜짐':'소리 꺼짐';
  }
}
function syncConcert(){
  concertPlayer.update(concert,inConcert&&!tourPanel.hidden,!document.hidden&&!qs('dialog[open]'),stageSound??(soundChoice!==false));
  displayAudio();
}
function pauseRegular(){
  ++audioEpoch;music.stop();void ambient?.suspend().catch(()=>{});soundEnabled=false;displayAudio();
}
async function startRegular(){
  const epoch=++audioEpoch;
  if(music.available()){await music.start();return;}
  try{
    await audioPlay();
    if(epoch!==audioEpoch||inConcert||document.hidden){if(inConcert||!regularWanted||document.hidden)await ambient?.suspend();return;}
    soundEnabled=true;displayAudio();
  }catch{if(epoch===audioEpoch)notice('소리를 재생할 수 없습니다. 소리 버튼을 다시 눌러 주세요.');}
}
function venueChanged(inside,district){
  board.place(district);
  if(inside||district)void checkEdition();
  if(inside===inConcert)return;
  inConcert=inside;
  if(inside)pauseRegular();
  syncConcert();
  if(!inside&&regularWanted&&!document.hidden&&!tourPanel.hidden)void startRegular();
}
many('.sound-switch').forEach(b=>b.addEventListener('click',()=>{
  if(inConcert){
    if(concertPlayer.isPlaying()){stageSound=false;syncConcert();}
    else concertPlayer.retry();
    return;
  }
  soundChoice=regularWanted=!soundEnabled;
  if(regularWanted)void startRegular();else pauseRegular();
}));
new MutationObserver(syncConcert).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
document.addEventListener('visibilitychange',()=>{
  syncConcert();
  if(document.hidden)pauseRegular();
  else{if(!inConcert&&regularWanted)void startRegular();void checkEdition();}
});
function changeSlide(step){
  slide=(slide+step+2)%2;qs('.hero').dataset.scene=slide?'inside':'outside';
  qs('#scene-name').textContent=slide?'DCM 어워즈 홀 내부':'미술관 외관';qs('#scene-num').textContent=slide?'02 / 02':'01 / 02';
}
many('[data-slide]').forEach(b=>b.addEventListener('click',()=>changeSlide(Number(b.dataset.slide))));
function setNav(){const c=qs('#collection').getBoundingClientRect();const atWorks=c.top<=window.innerHeight*.45;
  qs('#nworks').classList.toggle('selected',atWorks);qs('#nhome').classList.toggle('selected',!atWorks);
  for(const [el,on] of [[qs('#nworks'),atWorks],[qs('#nhome'),!atWorks]]){if(on)el.setAttribute('aria-current','location');else el.removeAttribute('aria-current');}
}window.addEventListener('scroll',setNav,{passive:true});setNav();
async function exhibition(){
  let d;
  try{const res=await fetch('/api/exhibit?format=9');if(!res.ok)throw Error();d=await res.json();contentVersion=d.version;editionTag=res.headers.get('etag')||'';}
  catch{const base=await fetch('/exhibition.json');if(!base.ok)throw Error('catalog');d=defaultContent(await base.json());}
  availableNames=d.nicknames||starterNicknames;
  works=d.works;garden=d.garden;readings=Array.isArray(d.readings)?d.readings:starterReadings();
  catalogIdentity=JSON.stringify([works,garden,d.music]);
  concert=d.concert||defaultConcert();board.update(d.districtNews||{});syncConcert();
  if(d.music)music.setPlaylist(d.music);
  const selectDistrict=qs('#map-district');
  for(const [id,label] of Object.entries(branchLabels))selectDistrict.add(new Option(label,id));
  const plan=qs('.plan-building'),select=qs('#map-work');select.replaceChildren();
  for(const w of works){
    const p=exhibitPosition(w);if(!p)continue;
    select.add(new Option(w.title+' · '+p.label,w.id));
    if(p.area==='hall'){
      const pin=document.createElement('i');pin.className='plan-art current-pin';pin.title=w.title;
      pin.style.left=((p.x-bounds.left)/(2*bounds.right)*100)+'%';pin.style.top=((p.z-bounds.back)/(2*bounds.front)*100)+'%';plan.append(pin);
    }
  }
  qs('#map-work-form').hidden=!select.length;
  for(const b of many('[data-zone]'))b.textContent=garden.zones[b.dataset.zone].name;
  qs('.collection-note').textContent=!works.length?'다음 전시를 준비하고 있습니다.':works.every(w=>w.sample)?'공간 시안을 위해 제작한 예시 작품입니다.':'DCM 어워즈 전시 작품을 만나보세요.';
  renderFilters();renderWorks();return d;
}
const exp=exhibition();
async function checkEdition(){
  if(document.hidden||!garden||checkPending)return;
  checkPending=true;
  try{
    const r=await fetch('/api/exhibit?format=9',{headers:editionTag?{'If-None-Match':editionTag}:{}});
    if(r.status!==200)return;
    const d=await r.json();if(d.version<contentVersion)return;
    editionTag=r.headers.get('etag')||'';contentVersion=d.version;availableNames=d.nicknames||starterNicknames;
    concert=d.concert||defaultConcert();board.update(d.districtNews||{});readings=d.readings||[];syncConcert();
    const banner=qs('#catalog-change');if(banner)banner.hidden=JSON.stringify([d.works,d.garden,d.music])===catalogIdentity;
  }catch{}finally{checkPending=false;}
}
let lastPassiveCheck=0;
setInterval(()=>{
  if(document.hidden)return;
  if(inConcert||!qs('#district-news-button').hidden||qs('#district-dialog').open||Date.now()-lastPassiveCheck>=(tourPanel.hidden?60000:30000)){
    lastPassiveCheck=Date.now();void checkEdition();
  }
},5000);
window.addEventListener('focus',checkEdition);window.addEventListener('pageshow',e=>{if(e.persisted)void checkEdition();});
qs('#refresh-edition')?.addEventListener('click',()=>location.reload());
exp.catch(()=>{qs('#work-list').textContent='도록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';});
function renderFilters(){const menu=qs('#filters');menu.replaceChildren();
  for(const k of ['전체',...new Set(works.map(w=>w.kind))]){
    const b=document.createElement('button');b.type='button';b.textContent=k;b.setAttribute('aria-pressed',String(k===filter));
    b.addEventListener('click',()=>{filter=k;Array.from(menu.children).forEach(x=>x.setAttribute('aria-pressed',String(x.textContent===k)));renderWorks();});menu.append(b);
  }
}
function element(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;}
function renderWorks(){
  const grid=qs('#work-list');grid.replaceChildren();
  for(const w of works.filter(w=>filter==='전체'||w.kind===filter)){
    const card=element('button','work-card');card.setAttribute('aria-label',w.no+' '+w.title+' 작품 상세');
    const cover=element('div','work-cover'),im=new Image();im.src=w.image;im.alt=w.alt;im.loading='lazy';im.width=512;im.height=512;cover.append(im);
    const label=element('div','work-label');label.append(element('span','serial',w.no),element('strong','',w.title),element('span','medium',w.kind));
    card.append(cover,label,element('small','',w.en));card.addEventListener('click',()=>showArt(w.id));grid.append(card);
  }
  qs('#total-works').textContent=String(grid.children.length).padStart(2,'0');
}
function showArt(id){
  const i=works.findIndex(w=>w.id===id);if(i<0)return;selected=i;const w=works[i];
  qs('#art-img').src=w.image;qs('#art-img').alt=w.alt;qs('#art-title').textContent=w.title;qs('#art-en').textContent=w.en;qs('#art-count').textContent='WORK '+w.no+' / '+String(works.length).padStart(2,'0');
  qs('#art-dialog .sample').hidden=!w.sample;qs('#art-kind').textContent=[w.kind,w.creator].filter(Boolean).join(' · ');qs('#art-desc').textContent=w.description;
  tour?.resetInput();if(!artDialog.open)artDialog.showModal();
}
qs('#art-next').addEventListener('click',()=>showArt(works[(selected+1)%works.length].id));
qs('#art-prev').addEventListener('click',()=>showArt(works[(selected+works.length-1)%works.length].id));
many('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
for(const d of many('dialog')){d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});}
const voteDialog=qs('#inworld-vote'),votePanel=qs('#inworld-vote-panel');let voting=null;
function openBallot(id=null){
  if(voteDialog.open)return;
  tour?.resetInput();qs('#inworld-vote-title').textContent=id?'이 작품에 투표':'전시장 투표함';
  voting=mountAwards(votePanel,{workId:id});voteDialog.showModal();
}
voteDialog.addEventListener('close',()=>{voting?.destroy();voting=null;});
qs('#art-vote').onclick=()=>openBallot(works[selected]?.id);
qs('#hud-ballot').onclick=()=>openBallot();
const openReading=makeReadingRoom(qs('#devotion-dialog'),()=>readings);
function openKeeper(){tour?.resetInput();qs('#keeper-dialog').showModal();}
function showGarden(id){
  const z=garden?.zones?.[id];if(!z?.published)return;
  const d=qs('#garden-dialog');qs('#garden-name').textContent=z.name;qs('#garden-title').textContent=z.headline;
  qs('#garden-body').textContent=z.text;const im=qs('#garden-image');im.hidden=!z.image;
  if(z.image){im.src=z.image;im.alt=z.headline;}else im.removeAttribute('src');
  tour?.resetInput();d.showModal();
}
const bottomHud=qs('.tour-bottom');
new ResizeObserver(()=>{
  if(!tourPanel.hidden)tourPanel.style.setProperty('--hud-height',Math.ceil(bottomHud.getBoundingClientRect().height)+'px');
}).observe(bottomHud);
const miniToggle=qs('#mini-toggle');
function foldMinimap(folded){const body=qs('#mini-content');body.hidden=folded;qs('#mini-panel').classList.toggle('folded',body.hidden);
  miniToggle.setAttribute('aria-expanded',String(!body.hidden));miniToggle.setAttribute('aria-label',body.hidden?'미니맵 펼치기':'미니맵 접기');miniToggle.textContent=body.hidden?'+':'−';}
const smallScreen=matchMedia('(max-width:850px), (pointer:coarse)');
foldMinimap(smallScreen.matches);
smallScreen.addEventListener('change',e=>foldMinimap(e.matches));
miniToggle.onclick=()=>foldMinimap(!qs('#mini-content').hidden);
function openMap(){tour?.resetInput();mapDialog.showModal();}
many('[data-map]').forEach(b=>b.addEventListener('click',openMap));many('[data-help]').forEach(b=>b.addEventListener('click',()=>{tour?.resetInput();helpDialog.showModal();}));
function hudAction(label,name){qs('#walk-next span:last-child').textContent=label;icon(qs('#walk-next [data-icon]'),name);}
let returnFocus=null;
function prepareTour(){
  if(!pending)pending=Promise.all([import('./tour.js?rev=dcm91'),exp]).then(([lib])=>lib.createTour(works,{garden,venueChanged,openBallot,openKeeper,openReading,openGarden:showGarden,openArt:showArt,locationChanged:s=>qs('#tour-location').textContent=s,actionChanged:hudAction,onExit:leave})).catch(e=>{pending=null;throw e;});
  return pending;
}
for(const button of many('.hero-actions [data-enter]')){
  const warm=()=>{prepareTour().catch(()=>{});};
  if(matchMedia('(hover:hover) and (pointer:fine)').matches)button.addEventListener('pointerenter',warm,{once:true,passive:true});
  button.addEventListener('focus',warm,{once:true});
}
const chooseName=makeNicknameDialog(qs('#nickname-dialog'),async()=>{
  await exp.catch(()=>{});await checkEdition();return availableNames;
});
let visitorName='';
async function enter(place,workId=null,districtId=null){
  const opening=tourPanel.hidden,serial=++turn;
  if(opening){
    returnFocus=document.activeElement;
    many('dialog[open]').filter(d=>d.id!=='nickname-dialog').forEach(d=>d.close());
    const name=await chooseName();
    if(!name||serial!==turn)return;
    visitorName=name;regularWanted=soundEnabled||(soundChoice!==false&&music.available());
    if(place!=='upt'&&regularWanted&&!soundEnabled)void startRegular();
  }
  many('dialog[open]').forEach(d=>d.close());tourPanel.hidden=false;page.inert=true;document.body.classList.add('touring');
  qs('#leave').focus({preventScroll:true});
  try{
    if(!tour){hudAction('공간 여는 중…','cube');qs('#walk-next').disabled=true;
      tour=await prepareTour();
    }
    if(serial!==turn)return;
    if(opening&&soundChoice!==false&&music.available()&&!regularWanted){regularWanted=true;if(place!=='upt')void startRegular();}
    qs('#walk-next').disabled=false;tour.start(place,visitorName);if(workId)tour.workView(workId);
    if(districtId)tour.districtView(districtId);void checkEdition();
  }catch(e){if(serial!==turn)return;leave();notice('3D 화면을 열 수 없습니다. 작품 도록에서 작품을 감상하실 수 있습니다.');console.error(e);}
}
function leave(){turn++;tour?.stop();tourPanel.hidden=true;inConcert=false;board.place(null);regularWanted=false;
  syncConcert();pauseRegular();page.inert=false;document.body.classList.remove('touring');
  if(returnFocus?.isConnected && !returnFocus.closest('dialog'))returnFocus.focus({preventScroll:true});
  else qs('.enter-main').focus({preventScroll:true});}
many('[data-enter]').forEach(b=>b.addEventListener('click',()=>enter(b.dataset.enter)));
qs('#leave').addEventListener('click',leave);qs('#walk-next').addEventListener('click',()=>tour?.act());
qs('#art-view').addEventListener('click',()=>enter('hall',works[selected].id));
qs('#art-dialog').addEventListener('keydown',e=>{if(voteDialog.open)return;if(e.key==='ArrowRight'){e.preventDefault();qs('#art-next').click();}if(e.key==='ArrowLeft'){e.preventDefault();qs('#art-prev').click();}});

qs('#map-district-form').addEventListener('submit',e=>{e.preventDefault();enter('districts',null,qs('#map-district').value);});
qs('#map-work-form')?.addEventListener('submit',e=>{e.preventDefault();const id=qs('#map-work').value;if(id)enter('hall',id);});
const initialPlace=new URLSearchParams(location.search).get('visit');
if(!location.hash||initialPlace)void enter(['outside','upt','districts'].includes(initialPlace)?initialPlace:'hall');

}
