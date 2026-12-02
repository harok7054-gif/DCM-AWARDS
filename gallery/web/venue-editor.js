import {branchLabels,maxBranchPosts,youtubeVideoId} from './venue-settings.js?rev=dcm8.1';

export function makeVenueEditor({edition,changed,ask,newId,uploadAudio}){
  const el=id=>document.getElementById(id),region=el('branch-select'),source=el('concert-source');
  let branch='gyeonggi',expanded=null;
  for(const [id,label] of Object.entries(branchLabels))region.add(new Option(label+' 지부',id));
  function drawConcert(){
    const c=edition().concert;
    source.value=c.source;el('concert-title').value=c.title;el('concert-volume').value=c.volume;
    el('concert-volume-label').textContent=c.volume+'%';el('concert-youtube').value=c.youtubeUrl;
    el('youtube-field').hidden=c.source!=='youtube';el('concert-file-field').hidden=c.source!=='upload';
    el('concert-options').hidden=c.source==='off';
    const preview=el('concert-preview');preview.pause();preview.hidden=!c.audio||c.source!=='upload';
    if(!preview.hidden)preview.src=c.audio;else preview.removeAttribute('src');
    el('concert-file').value='';validateLink();
  }
  function validateLink(){
    const c=edition().concert,input=el('concert-youtube');
    const valid=!c.youtubeUrl||!!youtubeVideoId(c.youtubeUrl);
    input.setAttribute('aria-invalid',String(!valid));
    el('youtube-hint').textContent=valid?'유튜브 영상의 보기·공유·Shorts·라이브 주소를 넣으세요. 외부 재생을 허용한 공개 영상을 사용하세요.':'영상 하나의 유튜브 주소를 확인하세요. 채널 또는 재생목록 주소는 사용할 수 없습니다.';
  }
  source.onchange=()=>{const c=edition().concert;c.source=source.value;if(c.source!=='youtube'&&!youtubeVideoId(c.youtubeUrl))c.youtubeUrl='';drawConcert();changed();};
  el('concert-title').oninput=e=>{edition().concert.title=e.target.value;changed();};
  el('concert-volume').oninput=e=>{const c=edition().concert;c.volume=Number(e.target.value);el('concert-volume-label').textContent=c.volume+'%';changed();};
  el('concert-youtube').oninput=e=>{edition().concert.youtubeUrl=e.target.value.trim();validateLink();changed();};
  el('concert-file').onchange=async e=>{
    const file=e.target.files[0],c=edition().concert;if(!file)return;
    const result=await uploadAudio(file);if(!result||edition()?.concert!==c)return;
    c.audio=result.url;if(!c.title||c.title==='겨울 뜰의 찬양 연주')c.title=file.name.replace(/\.[^.]+$/,'').slice(0,80);
    drawConcert();changed();
  };
  function drawPosts(){
    const rows=edition().districtNews[branch],list=el('branch-posts');list.replaceChildren();region.value=branch;
    el('branch-empty').hidden=!!rows.length;el('branch-count').textContent=rows.length+' / '+maxBranchPosts+'건';el('branch-add').disabled=rows.length>=maxBranchPosts;
    for(const row of rows){
      const li=document.createElement('li'),details=document.createElement('details'),caption=document.createElement('summary'),fields=document.createElement('div');
      fields.className='fields';details.open=row.id===expanded;details.ontoggle=()=>{if(details.open)expanded=row.id;};
      const summarize=()=>{caption.textContent=row.date+' · '+(row.title||'제목 입력')+' · '+(row.published?'공개':'비공개');};summarize();
      function field(key,tag,label,max){
        const wrap=document.createElement('label'),input=document.createElement(tag);wrap.textContent=label;
        if(key==='published'){wrap.className='check';input.type='checkbox';input.checked=row.published;}
        else{input.value=row[key];if(key==='date')input.type='date';if(max)input.maxLength=max;if(tag==='textarea')input.rows=5;}
        input.oninput=()=>{row[key]=key==='published'?input.checked:input.value;summarize();changed();};wrap.append(input);fields.append(wrap);
      }
      field('title','input','제목',80);field('date','input','게시 날짜');field('body','textarea','소식 본문',1200);field('published','input','관람객에게 공개');
      const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='소식 삭제';
      remove.onclick=async()=>{if(await ask('이 소식을 삭제할까요?',row.title||'변경 게시를 누르면 게시판에서 내려갑니다.')){rows.splice(rows.indexOf(row),1);expanded=null;drawPosts();changed();}};
      fields.append(remove);details.append(caption,fields);li.append(details);list.append(li);
    }
  }
  region.onchange=()=>{branch=region.value;expanded=null;drawPosts();};
  el('branch-add').onclick=()=>{
    const rows=edition().districtNews[branch];if(rows.length>=maxBranchPosts)return;
    const nowKorea=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
    expanded=newId();rows.unshift({id:expanded,title:'',date:nowKorea,body:'',published:false});drawPosts();changed();el('branch-posts').querySelector('input')?.focus();
  };
  return {draw(){drawConcert();drawPosts();}};
}
