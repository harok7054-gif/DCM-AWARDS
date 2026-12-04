import {guestLabel} from './nicknames.js?rev=dcm91';
import {makeVenueEditor} from './venue-editor.js?rev=dcm91';
import {makeReadingEditor} from './reading-editor.js?rev=dcm91';
import {makeAwardAdmin} from './award-admin.js?rev=dcm91';
import {availablePositions,exhibitPositions,exhibitPosition} from './placements.js?rev=dcm91';
import {cleanContent,maxTracks} from './content-model.js?rev=dcm91';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
if(!$('#chat-policy')){
  const fresh=new URL(location.href);
  if(fresh.searchParams.get('dcm_page')!=='dcm91'){
    fresh.searchParams.set('dcm_page','dcm91');location.replace(fresh.href);
  }
} else {
const status=msg=>{$('#operation').textContent=msg;};
let content,posted,version=0,updated=0,catalog,history=[],workId,zoneId='west',tab='art',saving=false,uploading=0,peopleRequest=0;
const note={nickname_pool:'추천 이름을 1~100개 입력하세요. 각 이름은 중복 없이 1~16자이며 보이는 글자가 필요합니다.',conflict:'다른 창에서 먼저 게시했습니다. 현재 입력을 복사한 뒤 게시본 다시 읽기로 최신 내용을 확인하세요.',
  login:'운영 아이디와 비밀번호를 입력하세요.',credentials:'아이디 또는 비밀번호를 확인하세요.',wait:'로그인 시도가 많습니다. 잠시 후 다시 시도하세요.',admin_setup:'서버에 운영 계정 설정이 필요합니다.',missing_audio:'음원을 찾을 수 없습니다. 파일을 다시 올려주세요.',audio_format:'재생 가능한 MP3, Ogg 또는 WAV 파일을 선택하세요.',invalid_content:'공개할 글의 제목·본문·날짜, 공연 음원 또는 유튜브 주소, 작품 제목과 대체 텍스트를 확인하세요.',
  missing_image:'이 사이트에서 찾을 수 없는 이미지가 있습니다. 원본을 다시 올려주세요.',image_format:'JPG, PNG 또는 WebP 이미지를 선택하세요.',
  too_large:'파일이 너무 큽니다.',gone:'이미 나간 접속입니다.',unavailable:'연결이 지연되고 있습니다. 다시 시도해 주세요.'};
const sayError=e=>status(note[e.message]||e.message||note.unavailable);
const when=t=>t?new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(t):'초기 전시';
async function api(path,method='GET',body){
  const init={method,cache:'no-store',headers:{}};
  if(body!==undefined){if(body instanceof Blob){init.body=body;init.headers['content-type']=body.type||'application/octet-stream';}
    else{init.body=JSON.stringify(body);init.headers['content-type']='application/json';}}
  let r;try{r=await fetch(path,init);}catch{throw Error('unavailable');}
  let data;try{data=await r.json();}catch{throw Error('unavailable');}
  if(!r.ok){const e=Error(data.error||'unavailable');if(e.message==='login'&&!$('#desk').hidden)showGate('login');throw e;}return data;
}
function ask(title,copy){return new Promise(resolve=>{
  const d=$('#confirm');$('#confirm-title').textContent=title;$('#confirm-copy').textContent=copy;
  d.returnValue='cancel';d.addEventListener('close',()=>resolve(d.returnValue==='confirm'),{once:true});d.showModal();
});}
const readingEditor=makeReadingEditor({pages:()=>content.readings,dirty:()=>flags(),ask,newId:makeId});
const awardManager=makeAwardAdmin({api,ask});
const venueEditor=makeVenueEditor({edition:()=>content,changed:flags,ask,newId:makeId,async uploadAudio(file){
  if(file.size>16*1024*1024){status('공연 음원은 16 MiB 이하 파일을 선택하세요.');return null;}
  uploading++;flags();status('공연 음원 업로드 중…');
  try{const r=await api('/api/admin/audio','POST',file);status('공연 음원을 준비했습니다. 변경 게시를 눌러 주세요.');return r;}
  catch(e){sayError(e);return null;}finally{uploading--;flags();}
}});
let chatPolicy;
const chatPolicyButton=$('#chat-policy');
function displayPolicy(policy){
  chatPolicy=policy;chatPolicyButton.disabled=false;
  chatPolicyButton.textContent=policy.enabled?'전체 채팅 끄기':'전체 채팅 켜기';
  $('#chat-policy-state').textContent=policy.enabled?'모든 관람객이 대화할 수 있습니다.':'전시장 전체의 새 메시지 전송이 중지되었습니다.';
}
async function loadPolicy(){
  chatPolicyButton.disabled=true;
  try{displayPolicy(await api('/api/admin/chat-policy'));}catch(e){sayError(e);}
}
chatPolicyButton.onclick=async()=>{
  if(!chatPolicy||chatPolicyButton.disabled)return;
  chatPolicyButton.disabled=true;
  try{displayPolicy(await api('/api/admin/chat-policy','PUT',{enabled:!chatPolicy.enabled,revision:chatPolicy.revision}));}
  catch(e){sayError(e);await loadPolicy();}
};
$('#nickname-pool').oninput=e=>{
  content.nicknames=e.target.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);flags();
};
let capacityRevision=null;
async function loadCapacity(){
  try{const c=await api('/api/admin/capacity');capacityRevision=c.revision;$('#room-capacity').value=c.capacity;}
  catch(e){sayError(e);}
}
$('#capacity-form').onsubmit=async e=>{
  e.preventDefault();if(capacityRevision===null)return;
  const value=Number($('#room-capacity').value),button=$('#apply-capacity');button.disabled=true;
  try{const saved=await api('/api/admin/capacity','PUT',{capacity:value,revision:capacityRevision});capacityRevision=saved.revision;
    status('전시장 정원을 '+saved.capacity+'명으로 적용했습니다.');await drawPeople();}
  catch(err){sayError(err);if(err.message==='conflict')await loadCapacity();}finally{button.disabled=false;}
};
const work=()=>content.works.find(w=>w.id===workId);
const zone=()=>content.garden.zones[zoneId];
const dirty=()=>!!content&&JSON.stringify(content)!==JSON.stringify(posted);
function flags(){
  const change=dirty();$('#save').disabled=!change||saving||!!uploading;
  $('#draft-state').textContent=uploading?'파일 업로드 중입니다.':saving?'게시 중입니다.':change?'게시하지 않은 변경이 있습니다.':'게시된 내용과 같습니다.';
  $('#edition').textContent='게시본 v'+version+' · '+when(updated);$('#edition').hidden=false;
}
function options(select,list,value){select.replaceChildren(...list.map(([v,t])=>new Option(t,v)));select.value=value;}
function fieldSet(fields,obj,attr){for(const f of fields){if(f.type==='checkbox')f.checked=obj[f.dataset[attr]];else f.value=obj[f.dataset[attr]]||'';}}
function drawWork(){
  if(!work())workId=content.works[0]?.id;
  content.works.forEach((w,i)=>w.no=String(i+1).padStart(2,'0'));
  options($('#work-select'),content.works.map(w=>[w.id,w.no+' · '+w.title]),workId);
  const vacant=availablePositions(content.works),free=area=>vacant.filter(p=>p.area===area).length;
  const hall=free('hall'),trail=free('trail');
  $('#work-capacity').textContent='빈자리 · 실내 '+hall+' / 16 · 둘레길 '+trail+' / 12';
  $('#add-hall').disabled=!hall;$('#add-trail').disabled=$('#garden-add').disabled=!trail;
  const w=work();$('#work-editor').hidden=!w;$('#art-empty').hidden=!!w;if(!w)return;
  options($('#placement'),availablePositions(content.works,workId).map(p=>[p.id,(p.area==='hall'?'실내 · ':'둘레길 · ')+p.label]),exhibitPosition(w)?.id);
  fieldSet(all('[data-work]'),w,'work');const img=$('#preview-work');img.hidden=!w.image;
  if(w.image)img.src=w.image;else img.removeAttribute('src');img.alt=w.alt;$('#work-caption').textContent=w.no+' · '+w.title;$('#art-file').value='';
}
function drawZone(){
  options($('#zone-select'),Object.entries(content.garden.zones).map(([id,z])=>[id,z.name]),zoneId);
  const z=zone();fieldSet(all('[data-zone]'),z,'zone');$('#garden-lights').checked=content.garden.lights;$('#garden-planting').checked=content.garden.planting;
  $('#garden-file').value='';$('#zone-image-row').hidden=!z.image;if(z.image)$('#preview-zone').src=z.image;else $('#preview-zone').removeAttribute('src');
}
function drawHistory(){
  const map={room_chat:'전체 채팅',capacity:'전시장 정원 변경',award_draft:'투표 초안 저장',award_open:'투표 개시',award_close:'투표 마감',award_publish:'수상 발표',tickets:'투표권 발급',revoke:'미사용 투표권 중지',content:'전시·공원 게시',mute:'채팅 일시 정지',unmute:'채팅 재개',end:'접속 종료'};
  const list=$('#history');list.replaceChildren();for(const h of history){const li=document.createElement('li'),t=document.createElement('span');t.className='action-time';t.textContent=when(h.happened);li.append(t,document.createTextNode((map[h.action]||h.action)+' · '+h.detail));list.append(li);}
  if(!history.length){const li=document.createElement('li');li.textContent='아직 변경 이력이 없습니다.';list.append(li);}
}
function showGate(code){
  $('#desk').hidden=true;$('#gate').hidden=false;$('#edition').hidden=true;
  $('#gate-copy').textContent=note[code]||note.unavailable;
  $('#operator-login').hidden=code!=='login';$('#gate-retry').hidden=code==='login';
}
async function load(resume=false){
  try{
    const snap=await api('/api/admin/state');
    if(!catalog){const r=await fetch('/exhibition.json');if(!r.ok)throw Error('unavailable');catalog=await r.json();}
    if(resume&&(dirty()||awardManager.dirty())){
      $('#gate').hidden=true;$('#desk').hidden=false;flags();
      status(snap.version===version?'다시 로그인했습니다. 편집을 계속하세요.':note.conflict);return;
    }
    posted=cleanContent(snap.content,catalog);content=structuredClone(posted);version=snap.version;updated=snap.updated;history=snap.history;
    if(!content.works.some(w=>w.id===workId))workId=content.works[0]?.id;
    $('#gate').hidden=true;$('#desk').hidden=false;drawWork();drawZone();drawMusic();readingEditor.draw();venueEditor.draw();$('#nickname-pool').value=content.nicknames.join('\n');drawHistory();flags();
    const wanted=location.hash.slice(1);const target=all('[data-tab]').find(b=>b.dataset.tab===(wanted||tab));target?.click();
  }catch(e){
    showGate(e.message);
  }
}
$('#operator-login').addEventListener('submit',async e=>{
  e.preventDefault();const submit=e.currentTarget.querySelector('button');submit.disabled=true;
  try{await api('/api/admin/login','POST',{id:$('#login-id').value.trim(),password:$('#login-password').value});$('#login-password').value='';status('');await load(true);}
  catch(err){$('#gate-copy').textContent=note[err.message]||note.unavailable;}finally{submit.disabled=false;}
});
$('#gate-retry').onclick=()=>load(true);
$('#logout').onclick=async()=>{
  if(uploading||saving)return;
  if((dirty()||awardManager.dirty())&&!await ask('로그아웃할까요?','게시하지 않은 변경이 닫힙니다.'))return;
  try{await api('/api/admin/logout','POST',{});content=posted=null;awardManager.clear();location.replace('/admin');}catch(e){sayError(e);}
};
for(const b of all('[data-tab]'))b.onclick=()=>{
  tab=b.dataset.tab;window.history.replaceState(null,'','#'+tab);
  for(const p of all('.pane'))p.hidden=p.id!==tab;
  for(const item of all('[data-tab]'))item.setAttribute('aria-pressed',String(item===b));
  $('.publish').hidden=['awards','visitors'].includes(tab);
  if(tab!=='concert')$('#concert-preview').pause();
  if(tab!=='music')for(const a of all('#tracks audio'))a.pause();
  if(tab==='visitors'){void drawPeople();void loadCapacity();void loadPolicy();}
  if(tab==='awards')awardManager.show();
  if(tab==='backup')void refreshHistory();
};
function addWork(area){
  const p=availablePositions(content.works).find(item=>item.area===area);if(!p)return;
  workId=makeId();content.works.push({id:workId,no:'',placement:p.id,title:'새 작품',en:'',creator:'',kind:'사진',description:'',alt:'',image:'',sample:false});
  $('[data-tab="art"]').click();drawWork();flags();$('[data-work="title"]').select();status('제목과 이미지, 대체 텍스트를 입력한 뒤 게시하세요.');
}
function makeId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');}
$('#add-hall').onclick=()=>addWork('hall');$('#add-trail').onclick=$('#garden-add').onclick=()=>addWork('trail');
$('#placement').onchange=e=>{work().placement=e.target.value;drawWork();flags();};
$('#remove-work').onclick=async()=>{const w=work();if(!w||!await ask('작품을 목록에서 뺄까요?',w.title+' 작품이 다음 게시부터 전시와 도록에서 사라집니다.'))return;
  content.works=content.works.filter(v=>v!==w);drawWork();flags();};
$('#work-select').onchange=e=>{workId=e.target.value;drawWork();};$('#zone-select').onchange=e=>{zoneId=e.target.value;drawZone();};
for(const f of [...all('[data-work]'),...all('[data-zone]')])f.addEventListener('input',()=>{
  const w=f.hasAttribute('data-work'),key=f.dataset[w?'work':'zone'],obj=w?work():zone();obj[key]=f.type==='checkbox'?f.checked:f.value;
  if(w&&key==='title'){$('#work-select').selectedOptions[0].textContent=obj.no+' · '+obj.title;$('#work-caption').textContent=obj.no+' · '+obj.title;}
  if(!w&&key==='name')$('#zone-select').selectedOptions[0].textContent=obj.name;flags();
});
for(const [id,key] of [['garden-lights','lights'],['garden-planting','planting']])$('#'+id).oninput=e=>{content.garden[key]=e.target.checked;flags();};
async function imageFor(file){
  if(!file||file.size>12*1024*1024)throw Error('이미지는 12MB 이하 파일을 선택하세요.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('image_format');
  const bitmap=await createImageBitmap(file);try{
    const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d');ctx.fillStyle='#f2eee3';ctx.fillRect(0,0,1024,1024);
    const s=Math.min(1024/bitmap.width,1024/bitmap.height),w=bitmap.width*s,h=bitmap.height*s;
    ctx.drawImage(bitmap,(1024-w)/2,(1024-h)/2,w,h);
    for(const q of [.86,.70,.50]){const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',q));if(blob?.type==='image/webp'&&blob.size<=650*1024)return blob;}
    throw Error('too_large');
  }finally{bitmap.close();}
}
for(const [id,isWork] of [['art-file',true],['garden-file',false]])$('#'+id).onchange=async e=>{
  const file=e.target.files[0];if(!file)return;const obj=isWork?work():zone();uploading++;flags();status('');
  try{const blob=await imageFor(file);const r=await api('/api/admin/media','POST',blob);obj.image=r.image;drawWork();drawZone();status('이미지를 준비했습니다. 변경 게시를 누르면 방문객에게 적용됩니다.');}
  catch(err){sayError(err);}finally{uploading--;flags();}
};
$('#remove-zone-image').onclick=()=>{zone().image='';drawZone();flags();};
async function refreshHistory(){try{history=(await api('/api/admin/state')).history;drawHistory();}catch(e){sayError(e);}}
$('#save').onclick=async()=>{
  if(saving||uploading||!dirty())return;
  let draft;try{draft=cleanContent(content,catalog);}catch(e){sayError(e);return;}
  const initial=JSON.stringify(content);saving=true;flags();
  try{const r=await api('/api/admin/content','PUT',{version,content:draft});posted=draft;version=r.version;updated=r.updated;
    if(JSON.stringify(content)===initial){content=structuredClone(posted);drawWork();drawZone();drawMusic();readingEditor.draw();venueEditor.draw();}
    status(tab==='nicknames'?'추천 이름을 게시했습니다. 다음 랜덤 닉네임 선택부터 적용됩니다.':'변경 사항을 게시했습니다.');void refreshHistory();
  }catch(e){sayError(e);}finally{saving=false;flags();}
};
$('#reload-state').onclick=async()=>{if(saving||uploading)return;if(dirty()&&!await ask('게시본을 다시 읽을까요?','현재 창의 미게시 변경은 지워집니다.'))return;await load();status('최신 게시본을 읽었습니다.');};
const button=(label,fn,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b;};
async function drawPeople(){
  const serial=++peopleRequest;
  try{const r=await api('/api/admin/visitors');if(serial!==peopleRequest||tab!=='visitors')return;const list=$('#people');list.replaceChildren();
    $('#people-count').textContent='접속 '+r.visitors.length+' / '+r.capacity+'명 · '+when(r.now);
    if(!r.visitors.length){list.textContent='현재 전시장에 접속한 관람객이 없습니다.';return;}
    for(const p of r.visitors){
      const row=document.createElement('div'),who=document.createElement('div'),small=document.createElement('small'),actions=document.createElement('div');
      row.className='person';actions.className='actions';const name=guestLabel(p.nickname,p.slot);who.textContent=name;
      small.textContent='접속 '+p.slot+' · '+p.place+' · '+(p.muted?'개별 채팅 정지':'개별 채팅 허용');who.append(small);
      async function moderate(action){
        if(action==='end'&&!await ask(name+'의 접속을 종료할까요?','이 방문객은 공유 전시장에서 나갑니다. 새로 입장할 수 있습니다.'))return;
        try{await api('/api/admin/visitors/'+p.uid,'POST',{action});status(name+'에게 적용했습니다.');await drawPeople();}catch(e){sayError(e);await drawPeople();}
      }
      actions.append(button(p.muted?'채팅 재개':'채팅 정지',()=>moderate(p.muted?'unmute':'mute')),button('접속 종료',()=>moderate('end'),'danger'));row.append(who,actions);list.append(row);
    }
  }catch(e){if(serial===peopleRequest)sayError(e);}
}
$('#refresh-people').onclick=drawPeople;setInterval(()=>{if(!$('#desk').hidden&&tab==='visitors'&&!document.hidden&&!$('#confirm').open)void drawPeople();},5000);
$('#export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'dcm-gallery-1',version,content:posted},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='DCM-gallery-v'+version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('게시 데이터를 JSON으로 내려받았습니다.');};
$('#import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(f.size>1536*1024)throw Error('too_large');const b=JSON.parse(await f.text());if(b.format!=='dcm-gallery-1')throw Error('invalid_content');
    const incoming=b.content;if(!incoming||typeof incoming!=='object')throw Error('invalid_content');
    for(const k of ['concert','districtNews'])if(!Object.hasOwn(incoming,k))incoming[k]=content[k];
    const restored=cleanContent(incoming,catalog);if(dirty()&&!await ask('백업을 불러올까요?','현재 창에서 편집 중인 내용이 백업 데이터로 바뀝니다.'))return;
    content=restored;drawWork();drawZone();drawMusic();readingEditor.draw();venueEditor.draw();flags();status('백업을 불러왔습니다. 내용을 검토하고 변경 게시를 누르세요.');
  }catch(err){sayError(err);}
};
window.addEventListener('beforeunload',e=>{if(dirty()||awardManager.dirty()){e.preventDefault();e.returnValue='';}});
void load();

function drawMusic(){
  const m=content.music,list=$('#tracks');list.replaceChildren();
  $('#music-enabled').checked=m.enabled;$('#music-repeat').checked=m.repeat;$('#music-volume').value=m.volume;
  $('#volume-value').textContent=m.volume+'%';$('#music-count').textContent=m.tracks.length+' / '+maxTracks+'곡';
  $('#tracks-empty').hidden=!!m.tracks.length;$('#audio-file').disabled=m.tracks.length>=maxTracks;
  m.tracks.forEach((track,i)=>{
    const item=document.createElement('li'),label=document.createElement('label'),title=document.createElement('input'),actions=document.createElement('div');
    label.textContent=String(i+1).padStart(2,'0')+' · 곡 이름';title.value=track.title;title.maxLength=80;title.required=true;
    title.oninput=()=>{track.title=title.value;flags();};label.append(title);
    const preview=document.createElement('audio');preview.controls=true;preview.preload='none';preview.src=track.url;preview.setAttribute('aria-label',track.title+' 미리 듣기');
    preview.onplay=()=>{for(const a of all('#tracks audio'))if(a!==preview)a.pause();};
    function move(to){m.tracks.splice(i,1);m.tracks.splice(to,0,track);drawMusic();flags();}
    const up=button('위로',()=>move(i-1)),down=button('아래로',()=>move(i+1));
    up.disabled=i===0;down.disabled=i===m.tracks.length-1;
    const del=button('삭제',async()=>{if(!await ask('곡을 목록에서 삭제할까요?',track.title+' 곡이 다음 게시부터 재생목록에서 빠집니다.'))return;
      m.tracks=m.tracks.filter(t=>t.id!==track.id);drawMusic();flags();},'danger');
    actions.className='track-actions';actions.append(up,down,del);item.append(label,preview,actions);list.append(item);
  });
}
$('#music-enabled').oninput=e=>{content.music.enabled=e.target.checked;flags();};
$('#music-repeat').oninput=e=>{content.music.repeat=e.target.checked;flags();};
$('#music-volume').oninput=e=>{content.music.volume=Number(e.target.value);$('#volume-value').textContent=content.music.volume+'%';flags();};
$('#audio-file').onchange=async e=>{
  const files=[...e.target.files],m=content.music;e.target.value='';if(!files.length)return;
  if(m.tracks.length+files.length>maxTracks){status('한 재생목록에 최대 24곡을 넣을 수 있습니다.');return;}
  uploading++;flags();$('#audio-file').disabled=true;
  try{
    for(const f of files){
      if(f.size>16*1024*1024)throw Error(f.name+' 파일이 곡당 16 MiB 한도를 넘습니다.');
      status(f.name+' 업로드 중…');const r=await api('/api/admin/audio','POST',f);
      m.tracks.push({id:makeId(),title:(f.name.replace(/\.[^.]+$/,'').trim()||'새 음원').slice(0,80),url:r.url});
    }
    status('음원을 추가했습니다. 순서와 재생 설정을 확인하고 변경 게시를 누르세요.');
  }catch(err){sayError(err);}finally{uploading--;drawMusic();flags();}
};
}
