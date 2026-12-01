import {cleanContent} from './content-model.js?rev=dcm3-20261201a';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const status=msg=>{$('#operation').textContent=msg;};
let content,posted,version=0,updated=0,catalog,history=[],workId,zoneId='west',tab='art',saving=false,uploading=0,peopleRequest=0;
const note={conflict:'다른 창에서 먼저 게시했습니다. 현재 입력을 복사한 뒤 게시본 다시 읽기로 최신 내용을 확인하세요.',
  login:'사이트 소유자 계정으로 로그인해 주세요.',forbidden:'이 계정에는 운영 권한이 없습니다.',invalid_content:'제목, 이미지 대체 텍스트, 공개 안내 제목과 글자 수를 확인하세요.',
  missing_image:'이 사이트에서 찾을 수 없는 이미지가 있습니다. 원본을 다시 올려주세요.',image_format:'JPG, PNG 또는 WebP 이미지를 선택하세요.',
  too_large:'파일이 너무 큽니다.',gone:'이미 나간 접속입니다.',unavailable:'연결이 지연되고 있습니다. 다시 시도해 주세요.'};
const sayError=e=>status(note[e.message]||e.message||note.unavailable);
const when=t=>t?new Intl.DateTimeFormat('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(t):'초기 전시';
async function api(path,method='GET',body){
  const init={method,cache:'no-store',headers:{}};
  if(body!==undefined){if(body instanceof Blob){init.body=body;init.headers['content-type']='image/webp';}
    else{init.body=JSON.stringify(body);init.headers['content-type']='application/json';}}
  let r;try{r=await fetch(path,init);}catch{throw Error('unavailable');}
  let data;try{data=await r.json();}catch{throw Error('unavailable');}
  if(!r.ok){const e=Error(data.error||'unavailable');e.local=r.headers.get('x-dcm-local')==='1';throw e;}return data;
}
function ask(title,copy){return new Promise(resolve=>{
  const d=$('#confirm');$('#confirm-title').textContent=title;$('#confirm-copy').textContent=copy;
  d.returnValue='cancel';d.addEventListener('close',()=>resolve(d.returnValue==='confirm'),{once:true});d.showModal();
});}
const work=()=>content.works.find(w=>w.id===workId);
const zone=()=>content.garden.zones[zoneId];
const dirty=()=>!!content&&JSON.stringify(content)!==JSON.stringify(posted);
function flags(){
  const change=dirty();$('#save').disabled=!change||saving||!!uploading;
  $('#draft-state').textContent=uploading?'이미지 업로드 중입니다.':saving?'게시 중입니다.':change?'게시하지 않은 변경이 있습니다.':'게시된 내용과 같습니다.';
  $('#edition').textContent='게시본 v'+version+' · '+when(updated);$('#edition').hidden=false;
}
function options(select,list,value){select.replaceChildren(...list.map(([v,t])=>new Option(t,v)));select.value=value;}
function fieldSet(fields,obj,attr){for(const f of fields){if(f.type==='checkbox')f.checked=obj[f.dataset[attr]];else f.value=obj[f.dataset[attr]]||'';}}
function drawWork(){
  options($('#work-select'),content.works.map(w=>[w.id,w.no+' · '+w.title]),workId);
  const w=work();fieldSet(all('[data-work]'),w,'work');$('#preview-work').src=w.image;$('#preview-work').alt=w.alt;$('#work-caption').textContent=w.no+' · '+w.title;$('#art-file').value='';
}
function drawZone(){
  options($('#zone-select'),Object.entries(content.garden.zones).map(([id,z])=>[id,z.name]),zoneId);
  const z=zone();fieldSet(all('[data-zone]'),z,'zone');$('#garden-lights').checked=content.garden.lights;$('#garden-planting').checked=content.garden.planting;
  $('#garden-file').value='';$('#zone-image-row').hidden=!z.image;if(z.image)$('#preview-zone').src=z.image;else $('#preview-zone').removeAttribute('src');
}
function drawHistory(){
  const map={content:'전시·공원 게시',mute:'채팅 일시 정지',unmute:'채팅 재개',end:'접속 종료'};
  const list=$('#history');list.replaceChildren();for(const h of history){const li=document.createElement('li'),t=document.createElement('span');t.className='action-time';t.textContent=when(h.happened);li.append(t,document.createTextNode((map[h.action]||h.action)+' · '+h.detail));list.append(li);}
  if(!history.length){const li=document.createElement('li');li.textContent='아직 변경 이력이 없습니다.';list.append(li);}
}
async function load(){
  try{
    const snap=await api('/api/admin/state');
    if(!catalog){const r=await fetch('/exhibition.json');if(!r.ok)throw Error('unavailable');catalog=await r.json();}
    posted=snap.content;content=structuredClone(posted);version=snap.version;updated=snap.updated;history=snap.history;
    if(!content.works.some(w=>w.id===workId))workId=content.works[0].id;
    $('#gate').hidden=true;$('#desk').hidden=false;drawWork();drawZone();drawHistory();flags();
    if(tab==='visitors')void drawPeople();
  }catch(e){
    $('#gate').hidden=false;$('#desk').hidden=true;$('#gate-title').textContent=e.message==='forbidden'?'운영 권한이 있는 계정으로 로그인하세요':'미술관 운영자 로그인';
    $('#gate-copy').textContent=e.local?'이 서버를 실행한 터미널에서 node server/local.mjs --admin-key로 키를 확인하세요.':(note[e.message]||note.unavailable);
    $('#signin').hidden=e.local||!['login','forbidden'].includes(e.message);$('#local-login').hidden=!e.local;$('#gate-retry').hidden=['login','forbidden'].includes(e.message);
  }
}
$('#local-login').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/local/login','POST',{key:$('#local-key').value.trim()});$('#local-key').value='';await load();status('');}catch{status('운영 키를 확인하세요.');}});
$('#gate-retry').onclick=load;
for(const b of all('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;for(const p of all('.pane'))p.hidden=p.id!==tab;for(const item of all('[data-tab]'))item.setAttribute('aria-pressed',String(item===b));if(tab==='visitors')void drawPeople();if(tab==='backup')refreshHistory();};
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
    if(JSON.stringify(content)===initial){content=structuredClone(posted);drawWork();drawZone();}
    status('게시했습니다. 미술관을 새로고침하면 최신 내용이 표시됩니다.');void refreshHistory();
  }catch(e){sayError(e);}finally{saving=false;flags();}
};
$('#reload-state').onclick=async()=>{if(saving||uploading)return;if(dirty()&&!await ask('게시본을 다시 읽을까요?','현재 창의 미게시 변경은 지워집니다.'))return;await load();status('최신 게시본을 읽었습니다.');};
const button=(label,fn,cls='')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b;};
async function drawPeople(){
  const serial=++peopleRequest;
  try{const r=await api('/api/admin/visitors');if(serial!==peopleRequest||tab!=='visitors')return;const list=$('#people');list.replaceChildren();
    $('#people-count').textContent='접속 '+r.visitors.length+' / 30명 · '+when(r.now);
    if(!r.visitors.length){list.textContent='현재 전시장에 접속한 관람객이 없습니다.';return;}
    for(const p of r.visitors){
      const row=document.createElement('div'),who=document.createElement('div'),small=document.createElement('small'),actions=document.createElement('div');
      row.className='person';actions.className='actions';const name='관람객 '+String(p.slot).padStart(2,'0');who.textContent=name;
      small.textContent=p.place+' · '+(p.muted?'채팅 정지':'채팅 가능');who.append(small);
      async function moderate(action){
        if(action==='end'&&!await ask(name+'의 접속을 종료할까요?','이 방문객은 공유 전시장에서 나갑니다. 새로 입장할 수 있습니다.'))return;
        try{await api('/api/admin/visitors/'+p.uid,'POST',{action});status(name+'에게 적용했습니다.');await drawPeople();}catch(e){sayError(e);await drawPeople();}
      }
      actions.append(button(p.muted?'채팅 재개':'채팅 정지',()=>moderate(p.muted?'unmute':'mute')),button('접속 종료',()=>moderate('end'),'danger'));row.append(who,actions);list.append(row);
    }
  }catch(e){if(serial===peopleRequest)sayError(e);}
}
$('#refresh-people').onclick=drawPeople;setInterval(()=>{if(tab==='visitors'&&!document.hidden&&!$('#confirm').open)void drawPeople();},5000);
$('#export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:'dcm-gallery-1',version,content:posted},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='DCM-gallery-v'+version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('게시 데이터를 JSON으로 내려받았습니다.');};
$('#import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(f.size>64000)throw Error('too_large');const b=JSON.parse(await f.text());if(b.format!=='dcm-gallery-1')throw Error('invalid_content');
    const restored=cleanContent(b.content,catalog);if(dirty()&&!await ask('백업을 불러올까요?','현재 창에서 편집 중인 내용이 백업 데이터로 바뀝니다.'))return;
    content=restored;drawWork();drawZone();flags();status('백업을 불러왔습니다. 내용을 검토하고 변경 게시를 누르세요.');
  }catch(err){sayError(err);}
};
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue='';}});
void load();
