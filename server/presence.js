// A short-lived, authenticated stream reads the shared room database across all Worker instances.
export async function presenceStream(req,db){
  const url=new URL(req.url);
  const reject=(status,error)=>new Response(JSON.stringify({error}),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  if(req.method!=='GET')return reject(405,'method');
  if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return reject(403,'origin');
  const token=req.headers.get('X-Gallery-Token');
  if(typeof token!=='string'||token.length!==72)return reject(401,'expired');
  const sql='SELECT uid,slot,x,z,height,yaw,posture,seat,walking,wave,jump,seen,direct,(SELECT MAX(id) FROM gallery_messages) AS latestChat,CASE WHEN token=? THEN 1 ELSE 0 END AS own FROM gallery_visitors WHERE seen>? ORDER BY slot';
  const snapshot=()=>db.prepare(sql).bind(token,Date.now()-65000).all();
  const first=(await snapshot()).results;
  if(!first.some(r=>r.own))return reject(401,'expired');
  const requested=Number(url.searchParams.get('after'));let after=Number.isSafeInteger(requested)?Math.max(0,requested):0;
  let rows=first,previous=new Map(),n=0,cancelled=false,lastWrite=0;
  const encoder=new TextEncoder();
  const stream=new ReadableStream({
    async pull(controller){
      try{
        // Return data or a heartbeat from each pull. The sample count bounds DB reads per request.
        while(!cancelled){
          if(n){const moving=rows.some(v=>v.walking);await new Promise(ok=>setTimeout(ok,moving?150:280));if(cancelled)return;rows=(await snapshot()).results;}
          const now=Date.now();
          if(!rows.some(v=>v.own)||n>=20){controller.close();return;}
          const next=new Map(),changes=[];
          for(const r of rows){if(r.own)continue;const {own,latestChat,...v}=r;
            const sig=[v.x,v.z,v.height,v.yaw,v.posture,v.seat,v.walking,v.wave,v.jump].join('|');
            next.set(v.uid,sig);if(previous.get(v.uid)!==sig)changes.push(v);
          }
          let messages=[];
          if(rows[0].latestChat>after){
            const query=await db.prepare('SELECT id,uid,slot,sent,body FROM gallery_messages WHERE id>? AND sent>? ORDER BY id DESC LIMIT 50').bind(after,now-1800000).all();
            messages=query.results.reverse();after=Math.max(after,rows[0].latestChat,messages.at(-1)?.id||0);
          }
          const gone=[...previous.keys()].filter(id=>!next.has(id));previous=next;n++;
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
