export const starterNicknames=['눈꽃여우','포근한수달','감람새싹','겨울참새','별빛다람쥐','소복토끼','햇살펭귄','반달곰','노을고슴도치','새벽종달새','눈송이사슴','기쁜올리브'];
export function cleanNickname(value){
  if(typeof value!=='string'||/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(value))return '';
  const name=value.normalize('NFC').trim().replace(/\p{Zs}+/gu,' ');
  return [...name].length<=16&&/[\p{L}\p{N}\p{S}]/u.test(name)?name:'';
}
export function nicknamePool(values){
  if(!Array.isArray(values)||values.length<1||values.length>100)throw Error('nickname_pool');
  const names=values.map(cleanNickname);
  if(names.includes('')||new Set(names).size!==names.length)throw Error('nickname_pool');
  return names;
}
export const guestLabel=(nickname,slot)=>nickname||('관람객 '+String(slot).padStart(2,'0'));
export function randomNickname(pool,current){
  const options=pool.length>1?pool.filter(name=>name!==current):pool;
  return options[Math.floor(Math.random()*options.length)];
}
