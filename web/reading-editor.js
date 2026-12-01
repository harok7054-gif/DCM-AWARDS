import {maxReadings} from './content-model.js?rev=dcm6-20261201b';
export function makeReadingEditor({pages,dirty,ask,newId}){
  const list=document.getElementById('reading-list'),add=document.getElementById('add-reading');
  let expanded=null;
  function draw(){
    const items=pages();list.replaceChildren();document.getElementById('reading-count').textContent=items.length+' / '+maxReadings+'편';
    add.disabled=items.length>=maxReadings;document.getElementById('reading-empty').hidden=!!items.length;
    items.forEach((entry,index)=>{
      const li=document.createElement('li'),d=document.createElement('details'),summary=document.createElement('summary'),fields=document.createElement('div');
      function caption(){summary.textContent=(index+1)+'. '+(entry.title||'제목 입력')+' · '+(entry.published?'공개':'비공개');}
      d.open=entry.id===expanded;summary.onclick=()=>{expanded=d.open?null:entry.id;};caption();fields.className='fields';
      function field(key,label,tag,max){
        const lab=document.createElement('label'),input=document.createElement(tag);lab.textContent=label;
        if(key==='kind'){input.add(new Option('본문 요약','summary'));input.add(new Option('성경 본문','text'));}
        if(key==='published'){input.type='checkbox';input.checked=entry.published;lab.className='check';}
        else {input.value=entry[key];if(max)input.maxLength=max;if(tag==='textarea')input.rows=key==='body'?4:2;}
        input.addEventListener('input',()=>{entry[key]=key==='published'?input.checked:input.value;caption();dirty();});
        lab.append(input);fields.append(lab);
      }
      field('title','제목','input',80);field('reference','성경 구절 또는 출처','input',100);
      field('kind','본문 표시','select');field('body','말씀 내용','textarea',1600);
      field('reflection','묵상 질문 (선택)','textarea',320);field('published','관람객에게 공개','input');
      const actions=document.createElement('div');actions.className='actions';
      for(const [label,delta] of [['위로',-1],['아래로',1]]){
        const b=document.createElement('button');b.textContent=label;b.disabled=index+delta<0||index+delta>=items.length;
        b.onclick=()=>{items.splice(index,1);items.splice(index+delta,0,entry);expanded=entry.id;draw();dirty();};actions.append(b);
      }
      const del=document.createElement('button');del.className='danger';del.textContent='목록에서 삭제';
      del.onclick=async()=>{if(await ask('이 말씀을 목록에서 뺄까요?',entry.title+' 문서는 변경을 게시하면 내려갑니다.')){items.splice(index,1);expanded=null;draw();dirty();}};
      actions.append(del);fields.append(actions);d.append(summary,fields);li.append(d);list.append(li);
    });
  }
  add.onclick=()=>{const items=pages();if(items.length>=maxReadings)return;
    expanded=newId();items.push({id:expanded,title:'새 말씀',reference:'',kind:'text',body:'',reflection:'',published:false});draw();dirty();list.lastElementChild.querySelector('input').select();};
  return {draw};
}
