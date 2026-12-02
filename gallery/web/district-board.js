import {branchLabels} from './venue-settings.js?rev=dcm8.0';
export function makeDistrictBoard(reset){
  const button=document.getElementById('district-news-button'),dialog=document.getElementById('district-dialog');
  const heading=document.getElementById('district-title'),posts=document.getElementById('district-articles');
  let current=null,showing=null,boards={};
  function render(){
    const rows=boards[showing]||[];heading.textContent=branchLabels[showing]+' 지부 소식';posts.replaceChildren();
    if(!rows.length){const p=document.createElement('p');p.className='branch-empty';p.textContent='아직 게시된 소식이 없습니다.';posts.append(p);return;}
    for(const row of rows){
      const article=document.createElement('article'),date=document.createElement('time'),title=document.createElement('h3'),body=document.createElement('p');
      date.dateTime=row.date;date.textContent=row.date.replaceAll('-','. ');title.textContent=row.title;body.textContent=row.body;
      article.append(date,title,body);posts.append(article);
    }
  }
  button.onclick=()=>{if(!current)return;showing=current;render();reset();dialog.showModal();};
  dialog.addEventListener('close',()=>{showing=null;});
  return {place(id){current=id;button.hidden=!id;button.textContent=id?branchLabels[id]+' · 지부 소식':'지부 소식';},
    update(value){boards=value;if(dialog.open&&showing)render();}};
}
