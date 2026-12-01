import {managementJSON} from './http-helpers.js';
import {awardBody,awardFail,awardClock,awardIdPattern,awardAudit} from './award-rules.js';
// Six batch characters + two ordinal characters + a 60-bit HMAC, displayed in groups of four.
const ticketAlphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ticketText=new TextEncoder();
const ticketHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const ticketBytes=hex=>Uint8Array.from(hex.match(/../g),h=>parseInt(h,16));
function ticketBase32(bytes,n){
  let result='',bits=0,buf=0;
  for(const b of bytes){buf=(buf<<8)|b;bits+=8;while(bits>=5){bits-=5;result+=ticketAlphabet[(buf>>>bits)&31];if(result.length===n)return result;}}
  return result;
}
function ticketKey(seed){
  return crypto.subtle.importKey('raw',ticketBytes(seed),{name:'HMAC',hash:'SHA-256'},false,['sign']);
}
async function ticketValue(batch,ordinal,key){
  const stem=batch.prefix+ticketAlphabet[ordinal>>5]+ticketAlphabet[ordinal&31];
  const signed=await crypto.subtle.sign('HMAC',key,ticketText.encode(batch.round_id+':'+stem));
  return stem+ticketBase32(new Uint8Array(signed),12);
}
export async function verifyAwardTicket(db,round,code){
  if(typeof code!=='string'||code.length>65)awardFail('ticket_invalid',403);
  const raw=code.replace(/[\s-]/g,'').toUpperCase().replace(/O/g,'0').replace(/[IL]/g,'1');
  if(raw.length!==20||[...raw].some(c=>!ticketAlphabet.includes(c)))awardFail('ticket_invalid',403);
  const batch=await db.prepare('SELECT * FROM award_batches WHERE round_id=? AND prefix=?').bind(round,raw.slice(0,6)).first();
  const ordinal=ticketAlphabet.indexOf(raw[6])*32+ticketAlphabet.indexOf(raw[7]);
  if(!batch||ordinal>=batch.quantity)awardFail('ticket_invalid',403);
  const expected=await ticketValue(batch,ordinal,await ticketKey(batch.seed));
  let diff=0;for(let i=0;i<20;i++)diff|=raw.charCodeAt(i)^expected.charCodeAt(i);
  if(diff)awardFail('ticket_invalid',403);return {batch,ordinal};
}
async function awardCodesResponse(batch,status=200){
  if(batch.revoked)awardFail('batch_revoked',409);
  const key=await ticketKey(batch.seed);
  const codes=await Promise.all(Array.from({length:batch.quantity},async(_,i)=>(await ticketValue(batch,i,key)).match(/.{4}/g).join('-')));
  return managementJSON({id:batch.id,codes},status);
}
export async function awardTicketAdmin(req,db,round,parts){
  const [batchId,command]=parts,now=Date.now(),stmt=(s,...a)=>db.prepare(s).bind(...a);
  if(!batchId&&req.method==='POST'){
    const b=await awardBody(req);if(!awardIdPattern.test(b?.id)||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>200)awardFail('ticket_quantity');
    for(let attempt=0;attempt<4;attempt++){
      const prior=await stmt('SELECT * FROM award_batches WHERE id=?',b.id).first();
      if(prior){if(prior.round_id!==round.id||prior.quantity!==b.quantity)awardFail('conflict',409);return awardCodesResponse(prior);}
      const prefix=ticketBase32(crypto.getRandomValues(new Uint8Array(4)),6),seed=ticketHex(crypto.getRandomValues(new Uint8Array(32)));
      const result=await db.batch([stmt(`INSERT OR IGNORE INTO award_batches(id,round_id,prefix,seed,quantity,issued)
        SELECT ?,id,?,?,?,? FROM award_rounds WHERE id=? AND phase IN ('draft','open') AND closes>${awardClock} RETURNING id`,
        b.id,prefix,seed,b.quantity,now,round.id),awardAudit(db,round.id,'tickets',now)]);
      if(result[0].results.length)return awardCodesResponse({id:b.id,round_id:round.id,prefix,seed,quantity:b.quantity},201);
      if(!await stmt(`SELECT id FROM award_rounds WHERE id=? AND phase IN ('draft','open') AND closes>${awardClock}`,round.id).first())awardFail('round_locked',409);
    }
    awardFail('conflict',409);
  }
  if(!batchId||!awardIdPattern.test(batchId)||parts.length>2)awardFail('missing',404);
  const batch=await stmt('SELECT * FROM award_batches WHERE id=? AND round_id=?',batchId,round.id).first();
  if(!batch)awardFail('missing',404);
  if(!command&&req.method==='GET')return awardCodesResponse(batch);
  if(command==='revoke'&&req.method==='POST'){
    const result=await db.batch([stmt(`UPDATE award_batches SET revoked=? WHERE id=? AND revoked IS NULL AND
      EXISTS(SELECT 1 FROM award_rounds WHERE id=? AND phase IN ('draft','open') AND closes>${awardClock}) RETURNING id`,now,batchId,round.id),awardAudit(db,round.id,'revoke',now)]);
    if(!result[0].results.length&&!batch.revoked)awardFail('round_locked',409);
    return managementJSON({revoked:true});
  }
  awardFail('method',405);
}
