import {createHmac,pbkdf2Sync,randomBytes} from 'node:crypto';
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export function createAdminConfig(id,password){
  if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id)||!password||password.length>256)throw Error('아이디와 비밀번호 길이를 확인하세요.');
  const salt=randomBytes(16),pepper=randomBytes(32),mixed=createHmac('sha256',pepper).update(password,'utf8').digest();
  return {v:1,id,salt:salt.toString('hex'),pepper:pepper.toString('hex'),hash:pbkdf2Sync(mixed,salt,100000,32,'sha256').toString('hex')};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const dir=fileURLToPath(new URL('../.room-data/',import.meta.url));
  if(!process.stdin.isTTY)throw Error('대화형 터미널에서 실행하세요.');
  const muted=new Writable({write(chunk,encoding,done){done();}});
  const prompt=createInterface({input:process.stdin,output:muted,terminal:true});
  try{
    process.stdout.write('운영 아이디 [admin] ');const id=(await prompt.question('')).trim()||'admin';
    process.stdout.write('\n비밀번호 (입력 숨김) ');const pwd=await prompt.question('');
    process.stdout.write('\n비밀번호 확인 ');if(pwd!==await prompt.question(''))throw Error('비밀번호가 일치하지 않습니다.');
    const data=createAdminConfig(id,pwd);await mkdir(dir,{recursive:true,mode:0o700});const tmp=resolve(dir,randomBytes(10).toString('hex'));
    await writeFile(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});await rename(tmp,resolve(dir,'admin-auth.json'));
    console.log('\n설정했습니다. 로컬 서버를 재시작하세요.');
  }finally{prompt.close();}
}
