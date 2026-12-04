import {cleanNickname,randomNickname} from './nicknames.js?rev=dcm91';
export function makeNicknameDialog(dialog,loadPool){
  const form=dialog.querySelector('form'),field=form.elements.nickname;
  const shuffle=dialog.querySelector('[data-random]'),error=dialog.querySelector('[role=status]');
  let result=null,waiting=null,chosen='',turn=0;
  shuffle.onclick=async()=>{
    const visit=turn;
    shuffle.disabled=true;
    try{
      const pool=await loadPool();
      if(visit!==turn||!dialog.open)return;
      field.value=randomNickname(pool,field.value);
      error.textContent='';field.setAttribute('aria-invalid','false');
    }finally{if(visit===turn)shuffle.disabled=false;}
  };
  field.oninput=()=>{error.textContent='';field.setAttribute('aria-invalid','false');};
  form.onsubmit=e=>{
    e.preventDefault();
    const name=cleanNickname(field.value);
    if(!name){error.textContent='보이는 글자를 포함해 1~16자로 입력해 주세요.';field.setAttribute('aria-invalid','true');field.focus();return;}
    chosen=name;
    try{sessionStorage.setItem('dcm-visitor-name',name);}catch{}
    dialog.close();
  };
  dialog.querySelector('[data-browse]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    const done=result;waiting=result=null;++turn;done?.(chosen);
  });
  return ()=>{
    if(waiting)return waiting;
    chosen='';++turn;shuffle.disabled=false;error.textContent='';field.setAttribute('aria-invalid','false');
    try{field.value=sessionStorage.getItem('dcm-visitor-name')||'';}catch{}
    waiting=new Promise(resolve=>{result=resolve;});dialog.showModal();return waiting;
  };
}
