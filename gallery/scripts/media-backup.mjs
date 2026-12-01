import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {mediaURL,audioURL} from '../web/content-model.js';

export function assetReferences(snapshot){
  if(snapshot?.format!=='dcm-gallery-1'||!Array.isArray(snapshot.content?.works))throw Error('운영실에서 내려받은 게시 JSON을 선택하세요.');
  const c=snapshot.content;
  return [...new Set([...c.works.map(w=>w.image),...Object.values(c.garden.zones).map(z=>z.image),...(c.music?.tracks||[]).map(t=>t.url),c.concert?.audio].filter(u=>typeof u==='string'&&(mediaURL.test(u)||audioURL.test(u))))];
}
const nameFor=url=>url.split('/').pop()+(mediaURL.test(url)?'.webp':'');
function verifyBytes(bytes,url){
  const want=url.split('/').pop().split('.')[0],actual=createHash('sha256').update(bytes).digest('hex');
  if(want!==actual)throw Error('미디어 무결성 검사 실패 '+nameFor(url));
}
export async function transferMedia(mode,origin,folder,refs,cookie=''){
  if(!['backup','restore'].includes(mode))throw Error('backup 또는 restore를 지정하세요.');
  await mkdir(folder,{recursive:true});
  for(const url of refs){
    const file=resolve(folder,nameFor(url));
    if(mode==='backup'){
      const reply=await fetch(origin+url,{redirect:'error'});if(!reply.ok)throw Error('다운로드 실패 '+reply.status+' '+nameFor(url));
      const bytes=Buffer.from(await reply.arrayBuffer());verifyBytes(bytes,url);
      const tmp=file+'.'+randomUUID()+'.part';await writeFile(tmp,bytes);await rename(tmp,file);
    }else{
      const bytes=await readFile(file);verifyBytes(bytes,url);
      const image=mediaURL.test(url),reply=await fetch(origin+'/api/admin/'+(image?'media':'audio'),{method:'POST',redirect:'error',
        headers:{origin,cookie,'content-type':image?'image/webp':'application/octet-stream'},body:bytes});
      if(!reply.ok)throw Error('파일 복원 실패 '+reply.status+' '+nameFor(url));
      const result=await reply.json();if((result.image||result.url)!==url)throw Error('복원된 주소를 확인하세요.');
    }
  }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [mode,filename,site,folder]=process.argv.slice(2);
  if(!folder||!['backup','restore'].includes(mode))throw Error('node scripts/media-backup.mjs backup|restore 게시.json 미술관주소 미디어폴더');
  const u=new URL(site),origin=u.origin;
  if(u.username||u.password||(u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))))throw Error('HTTPS 미술관 주소 또는 로컬 주소를 입력하세요.');
  const refs=assetReferences(JSON.parse(await readFile(filename,'utf8')));let cookie='';
  if(mode==='restore'&&refs.length){
    if(!process.stdin.isTTY)throw Error('미디어 복원은 대화형 터미널에서 실행하세요.');
    const muted=new Writable({write(c,e,ok){ok();}}),rl=createInterface({input:process.stdin,output:muted,terminal:true});
    try{
      process.stdout.write('대상 '+origin+'\n운영 아이디 [admin] ');const id=(await rl.question('')).trim()||'admin';
      process.stdout.write('\n비밀번호 (입력 숨김) ');const password=await rl.question('');process.stdout.write('\n');
      const res=await fetch(origin+'/api/admin/login',{method:'POST',redirect:'error',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id,password})});
      if(!res.ok)throw Error('로그인 실패 '+res.status);cookie=res.headers.get('set-cookie').split(';')[0];
    }finally{rl.close();}
  }
  try{await transferMedia(mode,origin,folder,refs,cookie);console.log('완료 · 검증한 미디어 '+refs.length+'개');}
  finally{if(cookie)await fetch(origin+'/api/admin/logout',{method:'POST',redirect:'error',headers:{origin,cookie}});}
}
