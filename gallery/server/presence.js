// Cache only completed public row data. Pending I/O and visitor credentials stay within each request.
const roomSamples=new WeakMap();
async function roomSample(db){
  const now=Date.now(),recent=roomSamples.get(db);
  if(recent&&now-recent.at<85)return recent.rows;
  const sql='SELECT uid,slot,nickname,x,z,height,yaw,posture,seat,walking,wave,jump,seen,direct,(SELECT MAX(id) FROM gallery_messages) AS latestChat FROM gallery_visitors WHERE seen>? ORDER BY slot';
  const rows=(await db.prepare(sql).bind(now-65000).all()).results;
  roomSamples.set(db,{at:now,rows});return rows;
}
// A short-lived, authenticated stream reads the shared room database across all Worker instances.
export async function presenceStream(req,db){
  const url=new URL(req.url);
  const reject=(status,error)=>new Response(JSON.stringify({error}),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  if(req.method!=='GET')return reject(405,'method');
  if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return reject(403,'origin');
  const token=req.headers.get('X-Gallery-Token');
  if(typeof token!=='string'||token.length!==72)return reject(401,'expired');
  const viewer=await db.prepare('SELECT uid FROM gallery_visitors WHERE token=? AND seen>?').bind(token,Date.now()-65000).first();
  if(!viewer)return reject(401,'expired');
  let first=await roomSample(db);
  if(!first.some(r=>r.uid===viewer.uid)){roomSamples.delete(db);first=await roomSample(db);}
  const requested=Number(url.searchParams.get('after'));let after=Number.isSafeInteger(requested)?Math.max(0,requested):0;
  let rows=first,previous=new Map(),n=0,quiet=0,cancelled=false,lastWrite=0;
  const encoder=new TextEncoder();
  const stream=new ReadableStream({
    async pull(controller){
      try{
        // Return data or a heartbeat from each pull. The sample count bounds DB reads per request.
        while(!cancelled){
          if(n>=20){controller.close();return;}
          if(n){const moving=rows.some(v=>v.walking);await new Promise(ok=>setTimeout(ok,moving?150:Math.min(720,280+quiet*55)));if(cancelled)return;rows=await roomSample(db);}
          const now=Date.now();
          if(!rows.some(v=>v.uid===viewer.uid)){controller.close();return;}
          const next=new Map(),changes=[];
          for(const r of rows){if(r.uid===viewer.uid)continue;const {latestChat,...v}=r;
            const sig=[v.nickname,v.x,v.z,v.height,v.yaw,v.posture,v.seat,v.walking,v.wave,v.jump].join('|');
            next.set(v.uid,sig);if(previous.get(v.uid)!==sig)changes.push(v);
          }
          let messages=[];
          if(rows[0].latestChat>after){
            const query=await db.prepare('SELECT id,uid,slot,nickname,sent,body FROM gallery_messages WHERE id>? AND sent>? ORDER BY id DESC LIMIT 50').bind(after,now-1800000).all();
            messages=query.results.reverse();after=Math.max(after,rows[0].latestChat,messages.at(-1)?.id||0);
          }
          const gone=[...previous.keys()].filter(id=>!next.has(id));previous=next;n++;
          quiet=changes.length||messages.length||gone.length?0:quiet+1;
          if(changes.length||messages.length||gone.length||now-lastWrite>1500||n===1){
            const packet={now,changes,gone};if(messages.length)packet.messages=messages;if(n===1)packet.full=true;
            controller.enqueue(encoder.encode(JSON.stringify(packet)+'\n'));lastWrite=now;return;
          }
        }
      }catch(e){if(!cancelled)controller.error(e);}
    },
    cancel(){cancelled=true;}
  });
  return new Response(stream,{headers:{'content-type':'application/x-ndjson; charset=utf-8','cache-control':'private, no-store, no-transform','x-content-type-options':'nosniff','x-accel-buffering':'no'}});
}
