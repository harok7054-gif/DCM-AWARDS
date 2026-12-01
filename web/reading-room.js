export function makeReadingRoom(dialog,initial){
  const $=id=>dialog.querySelector('#'+id);
  let pages=[],lastPublished=null,index=0,version=0,navigated=false;
  function draw(){
    const p=pages[index];$('reading-content').hidden=!p;$('reading-none').hidden=!!p;
    $('reading-choose').hidden=!p;$('reading-controls').hidden=pages.length<2;
    if(!p)return;
    $('reading-select').replaceChildren(...pages.map((v,i)=>new Option((i+1)+'. '+v.title,v.id)));$('reading-select').value=p.id;
    $('reading-title').textContent=p.title;$('reading-ref').textContent=p.reference;$('reading-ref').hidden=!p.reference;
    $('reading-source').textContent=p.kind==='text'?'성경 본문':'본문 요약';$('reading-body').textContent=p.body;
    $('reading-question').textContent=p.reflection;$('reading-reflect').hidden=!p.reflection;
    $('reading-page').textContent=(index+1)+' / '+pages.length;$('reading-prev').disabled=index===0;$('reading-next').disabled=index===pages.length-1;
  }
  function choose(i){if(i<0||i>=pages.length)return;navigated=true;index=i;draw();}
  $('reading-select').onchange=e=>choose(pages.findIndex(v=>v.id===e.target.value));
  $('reading-prev').onclick=()=>choose(index-1);
  $('reading-next').onclick=()=>choose(index+1);
  dialog.addEventListener('close',()=>{version++;});
  return async function open(){
    const serial=++version;pages=lastPublished??initial().filter(p=>p.published);index=0;navigated=false;draw();dialog.showModal();
    try{const r=await fetch('/api/exhibit?format=6',{cache:'no-store'});if(!r.ok)return;const v=await r.json();
      if(serial!==version||!dialog.open||!Array.isArray(v.readings))return;const previous=navigated?pages[index]?.id:null;
      lastPublished=pages=v.readings;index=previous?Math.max(0,pages.findIndex(p=>p.id===previous)):0;draw();
    }catch{}
  };
}
