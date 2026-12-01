import {awardElement as el,awardLabels,awardDate,awardMessage,awardResultView,awardCSV} from './award-ui.js?rev=dcm6-20261201b';
const by=id=>document.getElementById(id);
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
function kstField(t){return new Date(t+9*3600000).toISOString().slice(0,16);}
function actionButton(label,fn,cls=''){const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;}
export function makeAwardAdmin({api,ask}){
  let catalog=null,current=null,roundId='',dirty=false,busy=false,loaded=false,batchRequest=null;
  const msg=text=>{by('award-admin-status').textContent=text;};
  const path=id=>'/api/admin/awards/'+id;
  function settingBusy(value){busy=value;by('award-desk').inert=value;by('manager-round').disabled=value;by('new-round').disabled=value;by('reload-awards').disabled=value;}
  async function perform(task){
    if(busy)return;settingBusy(true);
    try{await task();}catch(e){msg(awardMessage(e));}finally{settingBusy(false);}
  }
  async function discard(){return !dirty||await ask('초안 입력을 닫을까요?','저장하지 않은 회차 입력이 사라집니다.');}
  by('round-draft').oninput=()=>{dirty=true;};
  function draftFields(){
    const d=current,selected=new Set(d?.candidates.map(c=>c.id)||[]);
    by('award-title').value=d?.title||'';by('award-closes').value=d?kstField(d.closes):kstField(Date.now()+7*86400000).slice(0,10)+'T18:00';
    by('award-tie').value=d?.tieRule||'joint';by('award-picks').value=d?.picks||1;by('award-places').value=d?.places||1;
    const list=by('candidate-choices');list.replaceChildren();
    for(const work of catalog.works){
      const lab=el('label'),ck=el('input'),img=el('img');ck.type='checkbox';ck.value=work.id;ck.checked=selected.has(work.id);
      img.src=work.image;img.alt='';img.loading='lazy';lab.append(ck,img,el('span','',work.title+(work.creator?' · '+work.creator:'')+(work.sample?' · 시안':'')));list.append(lab);
    }
    if(catalog.works.length<2)list.append(el('p','muted','전시 작품 메뉴에서 작품을 2점 이상 게시하면 후보를 선택할 수 있습니다.'));
  }
  async function listRounds(){
    const data=await api('/api/admin/awards');const menu=by('manager-round');
    menu.replaceChildren(new Option('새 회차 입력',''),...data.rounds.map(r=>new Option(awardLabels[r.phase]+' · '+r.title,r.id)));
    return data.rounds;
  }
  async function loadDetail(id){
    current=id?await api(path(id)):null;roundId=current?.id||newKey();dirty=false;batchRequest=null;render();
  }
  async function refresh(id){
    const [rounds,posted]=await Promise.all([listRounds(),api('/api/exhibit')]);catalog=posted;await loadDetail(id===undefined?rounds[0]?.id:id);loaded=true;
  }
  async function change(action,data={}){
    const id=roundId;current=await api(path(id)+'/'+action,'POST',{revision:current.revision,...data});
    await listRounds();dirty=false;render();
  }
  function render(){
    by('award-desk').hidden=false;by('manager-round').value=current?.id||'';
    const editable=!current||current.phase==='draft';by('round-draft').hidden=!editable;
    if(editable)draftFields();
    const actions=by('round-actions');actions.replaceChildren();actions.hidden=!current;
    by('award-issuance').hidden=!current;by('round-outcome').hidden=true;
    if(!current)return;
    actions.append(el('h3','',current.title+' · '+awardLabels[current.phase]),el('p','muted','후보 '+current.candidates.length+'점 · 투표권당 최대 '+current.picks+'점 · 수상 예정 '+current.places+'점 · 마감 '+awardDate(current.closes)));
    if(current.phase==='draft')actions.append(actionButton('투표 열기',()=>perform(async()=>{
      if(dirty){msg('입력한 변경을 먼저 회차 초안으로 저장하세요.');return;}
      if(!await ask('이 회차의 투표를 열까요?','후보와 규칙을 확정하고 관람객 페이지에서 투표를 받습니다.'))return;
      await change('open');msg('투표를 열었습니다. 발급한 코드를 참여자에게 전달하세요.');
    }),'primary'));
    if(current.phase==='open')actions.append(actionButton('지금 마감',()=>perform(async()=>{
      if(!await ask('지금 투표를 마감할까요?','이 회차에서 새 표 접수를 종료합니다.'))return;
      await change('close');msg('마감했습니다. 집계와 수상 예정 작품을 확인하세요.');
    }),'danger'));
    if(current.phase!=='draft'){
      const link=el('a','round-public-link','이 회차의 관람객 화면 열기');link.href='/awards?round='+roundId;link.target='_blank';link.rel='noopener';actions.append(link);
    }
    drawBatches();drawOutcome();
  }
  function downloadCodes(id,codes){awardCSV('DCM-tickets-'+id.slice(0,8)+'.csv',[['회차','배부 번호','투표권 코드'],...codes.map((code,i)=>[current.title,i+1,code])]);}
  function drawBatches(){
    const canIssue=['draft','open'].includes(current.phase);by('issue-controls').hidden=!canIssue;const list=by('ticket-batches');list.replaceChildren();
    const used=current.batches.reduce((s,b)=>s+b.used,0);
    list.append(el('p','muted','접수 '+used+'장 · 발급 묶음 '+current.batches.length+'개'));
    for(const b of current.batches){
      const row=el('div','batch-row'),buttons=el('div','award-controls');
      row.append(el('span','',awardDate(b.issued)+' · '+b.quantity+'장 중 '+b.used+'장 접수'+(b.revoked?' · 사용 중지':'')));
      if(!b.revoked)buttons.append(actionButton('코드 CSV 받기',()=>perform(async()=>{const v=await api(path(roundId)+'/batches/'+b.id);downloadCodes(b.id,v.codes);})));
      if(!b.revoked&&canIssue)buttons.append(actionButton('미사용 코드 중지',()=>perform(async()=>{
        if(!await ask('이 묶음의 미사용 코드를 중지할까요?','이미 접수된 표는 집계에 포함합니다.'))return;
        await api(path(roundId)+'/batches/'+b.id+'/revoke','POST',{});await loadDetail(roundId);msg('미사용 코드를 중지했습니다.');
      }),'danger'));row.append(buttons);list.append(row);
    }
  }
  function outcomeCSV(result){
    const byId=new Map(current.candidates.map(c=>[c.id,c]));
    const rows=[['회차','순위','작품','출품자·팀명','득표','선정','접수 투표권 수','동점 심사 사유']];
    for(const e of result.entries)rows.push([current.title,e.votes?e.rank:'',byId.get(e.id)?.title,byId.get(e.id)?.creator||'',e.votes,result.winners.includes(e.id)?'수상':'',result.ballots,result.reason||'']);
    awardCSV('DCM-results-'+roundId.slice(0,8)+'.csv',rows);
  }
  function drawOutcome(){
    const r=current,box=by('round-outcome');box.replaceChildren();box.hidden=!['closed','published'].includes(r.phase);if(box.hidden)return;
    if(r.result){box.append(el('h3','','공식 수상 결과'),awardResultView(r,r.result),actionButton('최종 집계 CSV 받기',()=>outcomeCSV(r.result)));return;}
    const t=r.tally;if(!t)return;
    box.append(el('h3','','집계 검토 · 발표 전'),el('p','muted','접수된 투표권 '+t.ballots+'장 · 총 '+t.marks+'표'));
    const names=new Map(r.candidates.map(c=>[c.id,[c.title,c.creator].filter(Boolean).join(' · ')])),table=el('table','count-table'),header=table.createTHead().insertRow();
    ['작품','득표','선정 검토'].forEach(s=>header.append(el('th','',s)));const body=table.createTBody();
    for(const entry of t.entries){const tr=body.insertRow();for(const s of [names.get(entry.id),String(entry.votes),t.winners.includes(entry.id)?'수상 예정':t.tieCandidates.includes(entry.id)?'동점 심사':'—'])tr.append(el('td','',s));}
    box.append(table);const tie=el('div','award-tie'),checks=[];let reason=null;
    if(t.tieSeats){
      tie.append(el('h4','','동점 작품 중 '+t.tieSeats+'점 선정'));for(const id of t.tieCandidates){const lab=el('label','award-tie-pick'),ck=el('input');ck.type='checkbox';ck.value=id;lab.append(ck,document.createTextNode(names.get(id)));tie.append(lab);checks.push(ck);}
      const lab=el('label','','공개할 선정 사유');reason=el('textarea');reason.maxLength=300;reason.rows=2;lab.append(reason);tie.append(lab);box.append(tie);
    }else if(!t.ballots)box.append(el('p','muted','유효 투표가 0장이므로 수상작 없이 마감 결과를 발표합니다.'));
    box.append(actionButton('수상 결과 확정·발표',()=>perform(async()=>{
      const ids=checks.filter(c=>c.checked).map(c=>c.value),text=reason?.value.trim()||'';
      if(ids.length!==t.tieSeats||(ids.length&&!text)){msg(awardMessage(Error('tie_selection')));return;}
      if(!await ask('수상 결과를 공식 발표할까요?','현재 집계와 선정 사유가 관람객에게 공개되고 결과가 확정됩니다.'))return;
      await change('publish',{tieWinners:ids,reason:text});msg('수상작과 최종 집계를 공식 발표했습니다.');
    }),'primary'));
  }
  by('round-draft').onsubmit=e=>{e.preventDefault();void perform(async()=>{
    const closes=Date.parse(by('award-closes').value+':00+09:00');
    if(!Number.isFinite(closes)){msg(awardMessage(Error('round_fields')));return;}
    const payload={title:by('award-title').value,closes,candidates:[...by('candidate-choices').querySelectorAll('input:checked')].map(ck=>ck.value),
      picks:Number(by('award-picks').value),places:Number(by('award-places').value),tieRule:by('award-tie').value,catalogVersion:catalog.version,revision:current?.revision||0};
    current=await api(path(roundId),'PUT',payload);await listRounds();dirty=false;render();msg('초안을 저장했습니다. 투표 열기를 누르면 관람객에게 공개됩니다.');
  });};
  by('issue-tickets').onclick=()=>perform(async()=>{
    if(dirty){msg('회차 초안을 먼저 저장하세요.');return;}
    const quantity=Number(by('issue-quantity').value);
    if(!Number.isInteger(quantity)||quantity<1||quantity>200){msg(awardMessage(Error('ticket_quantity')));return;}
    if(!batchRequest||batchRequest.quantity!==quantity)batchRequest={id:newKey(),quantity};
    const result=await api(path(roundId)+'/batches','POST',batchRequest);downloadCodes(result.id,result.codes);
    await loadDetail(roundId);msg('발급했습니다. CSV에 있는 코드를 참여자별로 한 장씩 배부하세요.');
  });
  by('manager-round').onchange=e=>{const id=e.target.value;void perform(async()=>{if(!await discard()){by('manager-round').value=current?.id||'';return;}await loadDetail(id);msg('');});};
  by('new-round').onclick=()=>perform(async()=>{if(await discard()){await refresh('');msg('');by('award-title').focus();}});
  by('reload-awards').onclick=()=>perform(async()=>{if(await discard()){await refresh(current?.id);msg('회차를 다시 읽었습니다.');}});
  return {show(){if(!loaded||!dirty)void perform(()=>refresh(loaded?current?.id:undefined));},dirty:()=>dirty,clear(){dirty=false;}};
}

