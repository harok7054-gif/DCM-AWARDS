import {awardElement as el,awardDate,awardLabels,awardMessage,awardResultView} from './award-ui.js?rev=dcm6-20261201b';
export function mountAwards(root,{workId=null,roundId=null,standalone=false}={}){
  root.innerHTML=`<nav class="award-tabs" aria-label="투표 메뉴"><button id="ballot-tab" aria-pressed="true">투표 참여</button><button id="result-tab" aria-pressed="false">수상 발표</button></nav>
<div class="round-tools"><label id="round-picker" hidden>회차 선택<select id="public-round"></select></label><button id="award-refresh">새로고침</button></div>
<p id="vote-status" role="status" aria-live="polite"></p><section id="award-content" aria-live="off"></section>
<dialog id="vote-confirm"><form method="dialog"><h2>이 작품에 투표할까요?</h2><p id="vote-confirm-copy"></p><p>제출한 표는 변경할 수 없습니다.</p><div class="dialog-actions"><button value="cancel" autofocus>다시 선택</button><button value="send" class="primary">투표 확정</button></div></form></dialog>`;
const $=id=>root.querySelector('#'+id),status=msg=>{$('vote-status').textContent=msg;};
let rounds=[],current=null,view=standalone&&location.hash==='#results'?'results':'vote',serial=0,sending=false;
let disposed=false;
async function api(path,body){
  const req={cache:'no-store'};if(body){req.method='POST';req.headers={'content-type':'application/json'};req.body=JSON.stringify(body);}
  const res=await fetch(path,req),data=await res.json();if(!res.ok)throw Error(data.error);return data;
}
function updateTabs(){for(const [id,on] of [['ballot-tab',view==='vote'],['result-tab',view==='results']])$(id).setAttribute('aria-pressed',String(on));}
function receiptPanel(host,round,receipt){
  const panel=el('div','receipt-panel');panel.setAttribute('role','status');panel.append(el('h3','','투표가 접수되었습니다'),el('p','','접수번호 '+receipt.receipt),el('p','muted',awardDate(receipt.castAt)));
  const next=el('button','','다른 투표권 사용');next.onclick=()=>{try{sessionStorage.removeItem('dcm-receipt-'+round.id);}catch{}renderRound(round);};panel.append(next);host.replaceChildren(panel);
}
function renderRound(round){
  current=round;const host=$('award-content');host.replaceChildren();
  const top=el('header','round-head'),title=el('div');title.append(el('p','round-phase',awardLabels[round.phase]),el('h2','',round.title));
  top.append(title,el('p','round-deadline',(round.phase==='published'?'발표 '+awardDate(round.published):'마감 '+awardDate(round.closed||round.closes))));host.append(top);
  if(round.result){host.append(awardResultView(round,round.result));return;}
  host.append(el('p','round-rule','후보 '+round.candidates.length+'점 · 투표권당 최대 '+round.picks+'점 선택 · 수상 예정 '+round.places+'점 · 경계 동점 시 '+(round.tieRule==='jury'?'운영진 심사':'공동 수상')));
  const active=round.phase==='open',form=el('form','vote-form'),grid=el('div','ballot-grid'),inputs=[];
  for(const c of round.candidates){
    const card=el(active?'label':'article','ballot-card');if(active){const input=el('input');input.type='checkbox';input.value=c.id;input.checked=c.id===workId;input.setAttribute('aria-label',c.title+' 선택');card.append(input);inputs.push(input);}
    const img=el('img');img.src=c.image;img.alt=c.alt;img.loading='lazy';const caption=el('div','ballot-caption');caption.append(el('small','',c.kind),el('strong','',c.title));if(c.creator)caption.append(el('span','candidate-credit',c.creator));
    card.append(img,caption);grid.append(card);
  }
  form.append(grid);host.append(form);
  if(!active){host.append(el('p','award-empty','투표가 마감되었습니다. 운영진이 발표하면 수상작과 최종 득표가 공개됩니다.'));return;}
  const entry=el('div','vote-entry'),lab=el('label','','투표권 코드'),code=el('input');code.type='text';code.autocomplete='off';code.autocapitalize='characters';code.spellcheck=false;code.maxLength=64;code.required=true;code.placeholder='운영진이 나눠 준 코드';lab.append(code);
  const count=el('p','muted'),button=el('button','primary','선택 확인');button.type='submit';
  const selection=()=>inputs.filter(x=>x.checked).map(x=>x.value);
  function update(){const n=selection().length;count.textContent=n+' / '+round.picks+'점 선택';button.disabled=sending||!n||!code.value.trim();
    for(const x of inputs)x.disabled=!x.checked&&n>=round.picks;}
  for(const x of inputs)x.onchange=update;code.oninput=update;
  entry.append(lab,count,button);form.append(entry);update();
  try{const saved=JSON.parse(sessionStorage.getItem('dcm-receipt-'+round.id));if(saved?.receipt){form.remove();const end=el('div');host.append(end);receiptPanel(end,round,saved);return;}}catch{}
  form.onsubmit=e=>{
    e.preventDefault();if(sending||!selection().length||!code.value.trim())return;
    const ids=selection(),d=$('vote-confirm');$('vote-confirm-copy').textContent=round.candidates.filter(c=>ids.includes(c.id)).map(c=>c.title).join(' · ');
    d.returnValue='cancel';d.addEventListener('close',async()=>{
      if(d.returnValue!=='send'||sending)return;sending=true;let ended=false;update();status('접수 중입니다.');
      try{const receipt=await api('/api/awards/'+round.id+'/vote',{code:code.value,choices:ids});code.value='';
        try{sessionStorage.setItem('dcm-receipt-'+round.id,JSON.stringify({receipt:receipt.receipt,castAt:receipt.castAt}));}catch{}
        if(!disposed&&current?.id===round.id){receiptPanel(form,round,receipt);status('');}
      }catch(err){if(!disposed)status(awardMessage(err));ended=err.message==='voting_closed';}
      finally{sending=false;update();if(ended)void loadRounds(round.id);}
    },{once:true});d.showModal();
  };
}
async function loadRounds(prefer=current?.id,initial=false){
  if(disposed||sending||$('vote-confirm').open)return;const generation=++serial;
  try{
    const data=await api('/api/awards'+(workId?'?work='+encodeURIComponent(workId):''));if(generation!==serial)return;rounds=data.rounds;
    const target=rounds.find(r=>r.id===prefer);
    if(initial&&target)view=target.phase==='published'?'results':'vote';
    else if(initial&&!workId&&!location.hash&&!rounds.some(r=>r.phase!=='published')&&rounds.some(r=>r.phase==='published'))view='results';
    updateTabs();
    const available=rounds.filter(r=>view==='results'?r.phase==='published':r.phase!=='published').sort((a,b)=>Number(b.phase==='open')-Number(a.phase==='open'));
    const chosen=available.find(r=>r.id===prefer)||available[0],select=$('public-round');
    select.replaceChildren(...available.map(r=>new Option(awardLabels[r.phase]+' · '+r.title,r.id)));$('round-picker').hidden=available.length===0;
    if(!chosen){current=null;const empty=el('div','award-empty');empty.append(el('h2','',view==='results'?'아직 발표된 수상작이 없습니다':(workId?'이 작품을 대상으로 진행 중인 투표가 없습니다':'현재 진행 중인 투표가 없습니다')),el('p','',view==='results'?'공식 발표 후 이곳에 수상작과 최종 집계가 표시됩니다.':'회차가 열리면 후보 작품과 투표 마감 시각을 확인할 수 있습니다.'));
      if(workId){const all=el('button','','전체 회차 보기');all.onclick=()=>{workId=null;void loadRounds(null);};empty.append(all);}
      else if(standalone){const back=el('a','','전시 작품 둘러보기');back.href='/#collection';empty.append(back);}$('award-content').replaceChildren(empty);status('');return;}
    select.value=chosen.id;
    if(current?.id===chosen.id&&current.revision===chosen.revision&&current.phase===chosen.phase)return;
    const detail=await api('/api/awards/'+chosen.id);if(generation!==serial)return;status('');renderRound(detail);
  }catch(e){if(generation===serial)status(awardMessage(e));}
}
$('ballot-tab').onclick=()=>{view='vote';if(standalone)history.replaceState(null,'',location.pathname+'#vote');void loadRounds(null);};
$('result-tab').onclick=()=>{view='results';if(standalone)history.replaceState(null,'',location.pathname+'#results');void loadRounds(null);};
$('public-round').onchange=e=>{if(standalone)history.replaceState(null,'','?round='+encodeURIComponent(e.target.value));void loadRounds(e.target.value);};
$('award-refresh').onclick=()=>loadRounds();void loadRounds(roundId,true);
const timer=setInterval(()=>{if(!document.hidden)void loadRounds();},35000);
return {destroy(){disposed=true;serial++;clearInterval(timer);root.replaceChildren();}};
}
