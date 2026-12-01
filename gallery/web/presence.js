// The pose feed is independent of the browser's outgoing sync, including on networks that filter UDP.
export function makePresenceFeed(deliver,currentMessage){
  let controller=null,token='',timer=0,ready=false,generation=0,attempts=0;
  async function connect(gen){
    if(gen!==generation||!token)return;
    const ac=new AbortController();controller=ac;let watchdog;
    const arm=()=>{clearTimeout(watchdog);watchdog=setTimeout(()=>ac.abort(),7000);};arm();
    try{
      const r=await fetch('/api/room/stream?after='+currentMessage(),{headers:{'X-Gallery-Token':token},cache:'no-store',signal:ac.signal});
      if(!r.ok||!r.body||!r.headers.get('content-type')?.includes('ndjson'))throw Error('stream');
      const reader=r.body.getReader(),decoder=new TextDecoder();let pending='';
      for(;;){
        const chunk=await reader.read();if(chunk.done||gen!==generation)break;arm();
        pending+=decoder.decode(chunk.value,{stream:true});if(pending.length>96000)throw Error('stream');
        let nl;while((nl=pending.indexOf('\n'))>=0){const line=pending.slice(0,nl);pending=pending.slice(nl+1);
          if(line&&gen===generation){const data=JSON.parse(line);ready=true;attempts=0;deliver(data);}
        }
      }
    }catch{if(gen===generation)attempts=Math.min(4,attempts+1);}
    finally{clearTimeout(watchdog);if(gen===generation){ready=false;controller=null;timer=setTimeout(()=>connect(gen),attempts?Math.min(8000,450*2**attempts):80);}}
  }
  function stop(){generation++;token='';ready=false;attempts=0;clearTimeout(timer);controller?.abort();controller=null;}
  return {get active(){return ready;},stop,want(key){if(key===token)return;stop();if(key&&typeof ReadableStream==='function'){token=key;void connect(generation);}}};
}
