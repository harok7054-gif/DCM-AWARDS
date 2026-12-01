import {managementJSON} from './http-helpers.js';
import {awardBody,awardFail,awardClock,awardIdPattern,awardEditionSQL,awardSummary,awardPhase,awardRow,awardList,awardDetail,awardTally,awardAudit} from './award-rules.js';
import {verifyAwardTicket,awardTicketAdmin} from './voting-codes.js';
async function castAwardBallot(req,db,r){
  if(req.headers.get('origin')!==new URL(req.url).origin)awardFail('origin',403);
  const b=await awardBody(req),ids=b?.choices,allowed=new Set(JSON.parse(r.candidates).map(c=>c.id));
  if(!Array.isArray(ids)||!ids.length||ids.length>r.picks||new Set(ids).size!==ids.length||ids.some(id=>!allowed.has(id)))awardFail('invalid_choices');
  const {batch,ordinal}=await verifyAwardTicket(db,r.id,b.code),choices=JSON.stringify([...ids].sort()),receipt=crypto.randomUUID();
  const stmt=(s,...args)=>db.prepare(s).bind(...args);
  // The admission window and ticket are both rechecked inside the write, including during a simultaneous close/revoke.
  const out=await db.batch([stmt(`INSERT INTO award_ballots(round_id,batch_id,ordinal,choices,receipt,cast_at)
    SELECT r.id,t.id,?,?,?,${awardClock} FROM award_rounds r JOIN award_batches t ON t.round_id=r.id
    WHERE r.id=? AND t.id=? AND t.revoked IS NULL AND r.phase='open' AND r.closes>${awardClock}
    ON CONFLICT(round_id,batch_id,ordinal) DO NOTHING RETURNING receipt`,ordinal,choices,receipt,r.id,batch.id),
    stmt('SELECT choices,receipt,cast_at FROM award_ballots WHERE round_id=? AND batch_id=? AND ordinal=?',r.id,batch.id,ordinal)]);
  const saved=out[1].results[0];
  if(saved){
    if(saved.choices!==choices)awardFail('ticket_used',409);
    return managementJSON({receipt:saved.receipt,castAt:saved.cast_at,replay:!out[0].results.length},out[0].results.length?201:200);
  }
  if(awardPhase(await awardRow(db,r.id))!=='open')awardFail('voting_closed',409);
  awardFail('ticket_invalid',403);
}
export async function publicAwards(req,db,path){
  const parts=path.slice('/api/awards'.length).split('/').filter(Boolean);
  if(!parts.length&&req.method==='GET')return awardList(db,false,new URL(req.url).searchParams.get('work'));
  if(!parts.length||parts.length>2)awardFail('missing',404);
  const round=await awardRow(db,parts[0]);if(round.phase==='draft')awardFail('round_missing',404);
  if(parts.length===1&&req.method==='GET')return awardDetail(db,round,false);
  if(parts[1]==='vote'&&req.method==='POST')return castAwardBallot(req,db,round);
  awardFail('method',405);
}
async function writeAwardDraft(req,db,id,getEdition,creating){
  const b=await awardBody(req),title=typeof b?.title==='string'?b.title.trim():'';
  if(!awardIdPattern.test(id)||!title||[...title].length>80||!Number.isSafeInteger(b.closes)||b.closes<=0||b.closes>8640000000000000||
    !Number.isInteger(b.revision)||b.revision<0||!Array.isArray(b.candidates)||b.candidates.length<2||b.candidates.length>28||
    new Set(b.candidates).size!==b.candidates.length||!Number.isInteger(b.picks)||!Number.isInteger(b.places)||
    b.picks<1||b.picks>b.candidates.length||b.places<1||b.places>b.candidates.length||!['joint','jury'].includes(b.tieRule))awardFail('round_fields');
  if(creating&&b.revision!==0)awardFail('conflict',409);
  const source=await getEdition();if(b.catalogVersion!==source.version)awardFail('edition_changed',409);
  const works=new Map(source.content.works.map(w=>[w.id,w]));
  const candidates=b.candidates.map(id=>{const w=works.get(id);if(!w)awardFail('edition_changed',409);
    return {id:w.id,title:w.title,creator:w.creator||'',kind:w.kind,image:w.image,alt:w.alt};});
  const now=Date.now(),values=[title,b.closes,b.picks,b.places,b.tieRule,source.version,JSON.stringify(candidates)];
  const st=creating?db.prepare(`INSERT INTO award_rounds(id,title,closes,picks,places,tie_rule,catalog_version,candidates,phase,revision,created)
    SELECT ?,?,?,?,?,?,?,?,'draft',1,? WHERE ${awardEditionSQL}=? ON CONFLICT(id) DO NOTHING RETURNING id`).bind(id,...values,now,source.version):
    db.prepare(`UPDATE award_rounds SET title=?,closes=?,picks=?,places=?,tie_rule=?,catalog_version=?,candidates=?,revision=revision+1
      WHERE id=? AND revision=? AND phase='draft' AND ${awardEditionSQL}=? RETURNING id`).bind(...values,id,b.revision,source.version);
  const result=await db.batch([st,awardAudit(db,id,'award_draft',now)]);
  if(!result[0].results.length)awardFail('conflict',409);return awardDetail(db,await awardRow(db,id),true);
}
async function advanceAward(req,db,r,action){
  const b=await awardBody(req),now=Date.now();if(b?.revision!==r.revision)awardFail('conflict',409);
  let change;
  if(action==='open'){
    if(r.phase!=='draft')awardFail('round_locked',409);
    if(r.closes<=now)awardFail('deadline_past',409);
    change=db.prepare(`UPDATE award_rounds SET phase='open',opened=?,revision=revision+1
      WHERE id=? AND revision=? AND phase='draft' AND closes>${awardClock} AND catalog_version=${awardEditionSQL} RETURNING id`).bind(now,r.id,r.revision);
  }else if(action==='close'){
    change=db.prepare("UPDATE award_rounds SET phase='closed',closed=min(?,closes),revision=revision+1 WHERE id=? AND revision=? AND phase='open' RETURNING id").bind(now,r.id,r.revision);
  }else{
    if(awardPhase(r)!=='closed')awardFail('round_locked',409);
    // Ballots are immutable after close (including a scheduled close), so the counted set cannot grow here.
    const tally=await awardTally(db,r),selected=b.tieWinners??[],reason=typeof b.reason==='string'?b.reason.trim():'';
    if(!Array.isArray(selected)||selected.length!==tally.tieSeats||new Set(selected).size!==selected.length||
      selected.some(id=>!tally.tieCandidates.includes(id))||(selected.length&&!reason)||[...reason].length>300)awardFail('tie_selection');
    const result={ballots:tally.ballots,marks:tally.marks,entries:tally.entries,winners:[...tally.winners,...selected],reason:selected.length?reason:''};
    change=db.prepare(`UPDATE award_rounds SET phase='published',result=?,published=?,closed=COALESCE(closed,closes),revision=revision+1
      WHERE id=? AND revision=? AND (phase='closed' OR (phase='open' AND closes<=${awardClock})) RETURNING id`).bind(JSON.stringify(result),now,r.id,r.revision);
  }
  const result=await db.batch([change,awardAudit(db,r.id,'award_'+action,now)]);
  if(!result[0].results.length)awardFail(action==='open'?'check_open':'conflict',409);
  return awardDetail(db,await awardRow(db,r.id),true);
}
export async function manageAwards(req,db,path,getEdition){
  const parts=path.slice('/api/admin/awards'.length).split('/').filter(Boolean),[id,action]=parts;
  if(!id&&req.method==='GET')return awardList(db,true);
  if(id&&!action&&req.method==='PUT'){
    const exists=awardIdPattern.test(id)&&await db.prepare('SELECT id FROM award_rounds WHERE id=?').bind(id).first();
    return writeAwardDraft(req,db,id,getEdition,!exists);
  }
  if(!id)awardFail('method',405);
  const r=await awardRow(db,id);
  if(!action&&req.method==='GET')return awardDetail(db,r,true);
  if(action==='batches')return awardTicketAdmin(req,db,r,parts.slice(2));
  if(parts.length===2&&req.method==='POST'&&['open','close','publish'].includes(action))return advanceAward(req,db,r,action);
  awardFail('method',405);
}
