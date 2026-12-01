export const branchLabels={gyeonggi:'경기',chungcheong:'충청',honam:'호남',busan:'부산',gangwon:'강원',jeju:'제주',gyeongnam:'경남',seoul:'서울',daegyeong:'대경'};
export const maxBranchPosts=12;
export const defaultConcert=()=>({source:'ensemble',title:'겨울 뜰의 찬양 연주',volume:40,youtubeUrl:'',audio:''});
export const blankBranchNews=()=>Object.fromEntries(Object.keys(branchLabels).map(key=>[key,[]]));

export function youtubeVideoId(link){
  let u;try{u=new URL(link);}catch{return null;}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port)return null;
  const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);
  let id=null;
  if(host==='youtu.be'&&parts.length===1)id=parts[0];
  if(['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(host)){
    if(parts.length===1&&parts[0]==='watch')id=u.searchParams.get('v');
    else if(parts.length===2&&['shorts','embed','live'].includes(parts[0]))id=parts[1];
  }
  return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
}
export function cleanVenueSettings(input,audioPattern){
  const invalid=()=>{throw Error('invalid_content');};
  function words(value,limit,required=false){
    if(typeof value!=='string'||[...value].length>limit||(required&&!value.trim()))invalid();return value.trim();
  }
  const c=input.concert===undefined?defaultConcert():input.concert;
  if(!c||!['ensemble','upload','youtube','off'].includes(c.source)||!Number.isInteger(c.volume)||c.volume<0||c.volume>100)invalid();
  const title=words(c.title,80),audio=words(c.audio,140),link=words(c.youtubeUrl,2048),video=link?youtubeVideoId(link):null;
  if((link&&!video)||(audio&&!audioPattern.test(audio))||(c.source==='upload'&&!audio)||(c.source==='youtube'&&!video))invalid();
  const concert={source:c.source,title,volume:c.volume,audio,youtubeUrl:video?'https://www.youtube.com/watch?v='+video:''};
  const boards=input.districtNews===undefined?blankBranchNews():input.districtNews;
  if(!boards||typeof boards!=='object'||Array.isArray(boards)||Object.keys(boards).some(id=>!Object.hasOwn(branchLabels,id)))invalid();
  const districtNews={};
  for(const id of Object.keys(branchLabels)){
    const rows=boards[id];if(!Array.isArray(rows)||rows.length>maxBranchPosts)invalid();
    const ids=new Set();
    districtNews[id]=rows.map(row=>{
      if(!row||typeof row.published!=='boolean'||typeof row.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(row.id)||ids.has(row.id))invalid();
      ids.add(row.id);const date=words(row.date,10,true),timestamp=Date.parse(date+'T00:00:00Z');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,10)!==date)invalid();
      return {id:row.id,title:words(row.title,80,row.published),date,body:words(row.body,1200,row.published),published:row.published};
    });
  }
  return {concert,districtNews};
}
export function publicVenueSettings(record){
  const c=record.concert;
  const districtNews=Object.fromEntries(Object.entries(record.districtNews).map(([id,rows])=>[id,rows.filter(row=>row.published).sort((a,b)=>b.date.localeCompare(a.date))]));
  return {concert:{source:c.source,title:c.title,volume:c.volume,audio:c.source==='upload'?c.audio:'',youtubeUrl:c.source==='youtube'?c.youtubeUrl:''},districtNews};
}
