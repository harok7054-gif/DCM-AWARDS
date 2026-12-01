import {managementJSON,managementError,limitedBytes} from './http-helpers.js';
export const awardClock="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
export const awardIdPattern=/^[a-f0-9]{32}$/;
export const awardEditionSQL='COALESCE((SELECT version FROM gallery_content WHERE id=1),0)';
export function awardFail(code,status=400){throw Object.assign(new Error(code),{awardStatus:status});}
export const awardBody=async req=>JSON.parse(new TextDecoder().decode(await limitedBytes(req,16000)));
export const awardPhase=r=>r.phase==='open'&&r.closes<=Date.now()?'closed':r.phase;
export function awardSummary(r){
  return {id:r.id,title:r.title,phase:awardPhase(r),closes:r.closes,picks:r.picks,places:r.places,tieRule:r.tie_rule,
    opened:r.opened,closed:r.closed??(awardPhase(r)==='closed'?r.closes:null),published:r.published,revision:r.revision};
}
export async function awardRow(db,id){
  if(!awardIdPattern.test(id))awardFail('round_missing',404);
  const row=await db.prepare('SELECT * FROM award_rounds WHERE id=?').bind(id).first();
  if(!row)awardFail('round_missing',404);return row;
}
export async function awardList(db,admin,work=null){
  if(work!==null&&!/^[a-z0-9][a-z0-9-]{0,63}$/.test(work))awardFail('invalid_choices');
  let where=admin?'':" WHERE phase<>'draft'";
  if(work!==null)where+=" AND EXISTS (SELECT 1 FROM json_each(award_rounds.candidates) AS c WHERE json_extract(c.value,'$.id')=?)";
  const list=db.prepare('SELECT id,title,phase,closes,picks,places,tie_rule,opened,closed,published,revision FROM award_rounds'+where+' ORDER BY created DESC,id');
  const all=await (work===null?list:list.bind(work)).all();
  return managementJSON({rounds:all.results.map(awardSummary),now:Date.now()});
}
export async function awardTally(db,r){
  const results=await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM award_ballots WHERE round_id=?').bind(r.id),
    db.prepare('SELECT j.value AS id,COUNT(*) AS votes FROM award_ballots AS b,json_each(b.choices) AS j WHERE b.round_id=? GROUP BY j.value').bind(r.id)
  ]);
  const counts=new Map(results[1].results.map(x=>[x.id,x.votes]));
  const entries=JSON.parse(r.candidates).map(c=>({id:c.id,votes:counts.get(c.id)||0})).sort((a,b)=>b.votes-a.votes);
  entries.forEach((e,i)=>{e.rank=i&&e.votes===entries[i-1].votes?entries[i-1].rank:i+1;});
  const positive=entries.filter(x=>x.votes>0),places=Math.min(r.places,positive.length),cut=positive[places-1]?.votes;
  const above=positive.filter(x=>x.votes>cut).map(x=>x.id),tied=positive.filter(x=>x.votes===cut).map(x=>x.id);
  const need=places-above.length,jury=r.tie_rule==='jury'&&tied.length>need;
  return {ballots:results[0].results[0].n,marks:entries.reduce((n,e)=>n+e.votes,0),entries,
    winners:jury?above:[...above,...tied],tieCandidates:jury?tied:[],tieSeats:jury?need:0};
}
export function awardAudit(db,id,action,now){
  return db.prepare("INSERT INTO gallery_changes(happened,action,detail) SELECT ?,?,title FROM award_rounds WHERE id=? AND changes()=1").bind(now,action,id);
}
export async function awardDetail(db,r,admin){
  const view={...awardSummary(r),candidates:JSON.parse(r.candidates),catalogVersion:r.catalog_version,now:Date.now()};
  if(view.phase==='published')view.result=JSON.parse(r.result);
  if(admin){
    const list=await db.prepare(`SELECT b.id,b.quantity,b.issued,b.revoked,COUNT(v.ordinal) AS used
      FROM award_batches b LEFT JOIN award_ballots v ON v.round_id=b.round_id AND v.batch_id=b.id
      WHERE b.round_id=? GROUP BY b.id ORDER BY b.issued DESC,b.id`).bind(r.id).all();
    view.batches=list.results;
    if(view.phase==='closed')view.tally=await awardTally(db,r);
  }
  return managementJSON(view);
}
