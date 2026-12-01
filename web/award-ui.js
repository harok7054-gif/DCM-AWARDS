export function awardElement(tag,cls,text){
  const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
}
export const awardDate=value=>value?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(value)+' KST':'';
export const awardLabels={draft:'초안',open:'투표 진행 중',closed:'마감 · 발표 대기',published:'수상 발표'};
export const awardErrors={invalid_choices:'선택 가능한 수와 후보 작품을 확인하세요.',ticket_invalid:'이 회차에 발급된 유효한 투표권을 입력하세요.',ticket_used:'이미 다른 선택으로 접수된 투표권입니다.',
 voting_closed:'이 회차의 투표가 마감되었습니다.',round_missing:'회차를 찾을 수 없습니다.',round_locked:'이 회차는 현재 상태에서 변경할 수 없습니다.',
 round_fields:'회차 이름과 마감 시각, 후보 2점 이상, 선택 수와 수상작 수를 확인하세요.',edition_changed:'전시 게시본이 바뀌었습니다. 게시본을 다시 읽고 후보를 확인하세요.',
 check_open:'현재 전시 게시본과 마감 시각을 확인하고 초안을 다시 저장하세요.',deadline_past:'투표를 열려면 미래의 마감 시각을 입력하세요.',
 ticket_quantity:'한 묶음에 1~200장을 발급할 수 있습니다.',batch_revoked:'사용 중지된 투표권 묶음입니다.',tie_selection:'남은 수상 자리 수만큼 동점 작품을 고르고 선정 사유를 입력하세요.',
 conflict:'다른 창에서 회차가 변경되었습니다. 새로고침 후 다시 확인하세요.',room_limit:'정원은 30~120 사이의 정수로 입력하세요.',login:'운영 로그인이 필요합니다.',
 unavailable:'서버에 연결하지 못했습니다. 잠시 후 새로고침하세요.',origin:'미술관 주소를 새 창에서 열고 다시 시도하세요.'};
export const awardMessage=e=>awardErrors[e.message]||'요청을 완료하지 못했습니다. 다시 확인해 주세요.';
export function awardResultView(round,result){
  const wrap=awardElement('div','award-outcome'),candidates=new Map(round.candidates.map(c=>[c.id,c]));
  if(result.winners.length){
    const winners=awardElement('div','prize-grid');
    for(const id of result.winners){
      const c=candidates.get(id),entry=result.entries.find(e=>e.id===id);if(!c||!entry)continue;
      const card=awardElement('article','prize-card'),img=awardElement('img');img.src=c.image;img.alt=c.alt;img.loading='lazy';
      const cap=awardElement('div');cap.append(awardElement('small','','수상작 · '+entry.votes+'표'),awardElement('h3','',c.title),awardElement('p','',c.creator?'수상자 · '+c.creator:c.kind));card.append(img,cap);winners.append(card);
    }
    wrap.append(winners);
  }else wrap.append(awardElement('p','award-empty','유효 득표가 있는 작품이 없어 이번 회차의 수상작은 없습니다.'));
  if(result.reason)wrap.append(awardElement('p','jury-note','동점 심사 사유 · '+result.reason));
  wrap.append(awardElement('h3','','최종 집계'),awardElement('p','muted','접수한 투표권 '+result.ballots+'장 · 작품에 배분된 표 '+result.marks+'표'));
  const table=awardElement('table','count-table'),thead=table.createTHead().insertRow();
  for(const h of ['순위','작품','득표','선정'])thead.append(awardElement('th','',h));
  const tb=table.createTBody();
  for(const e of result.entries){const row=tb.insertRow();for(const text of [e.votes?String(e.rank):'—',candidates.get(e.id)?.title||e.id,String(e.votes),result.winners.includes(e.id)?'수상':'—'])row.append(awardElement('td','',text));}
  wrap.append(table);return wrap;
}
export function awardCSV(name,rows){
  const cell=value=>{let s=String(value??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const blob=new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
