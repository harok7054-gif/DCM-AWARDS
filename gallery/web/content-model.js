import {starterNicknames,nicknamePool} from './nicknames.js?rev=dcm91';
import {cleanVenueSettings,publicVenueSettings} from './venue-settings.js?rev=dcm91';
import {gardenPlaces} from './layout.js?rev=dcm91';
import {exhibitPositions,exhibitPosition} from './placements.js?rev=dcm91';
export const mediaURL=/^\/api\/media\/[a-f0-9]{64}$/;
export const audioURL=/^\/api\/audio\/[a-f0-9]{64}\.(mp3|ogg|wav)$/;
export const maxTracks=24;
export const maxReadings=20;
export function starterReadings(){
  return [
    {id:'blessing',title:'복의 통로로 부르심',reference:'창세기 12장 1–3절',kind:'summary',body:'하나님은 아브람을 새로운 땅으로 부르시며 그를 통해 땅의 모든 족속이 복을 얻게 될 것이라고 약속하십니다.',reflection:'오늘 내가 있는 자리에서 이웃에게 어떤 복을 나눌 수 있을까요?',published:true},
    {id:'witnesses',title:'땅끝까지 이르는 증인',reference:'사도행전 1장 8절',kind:'summary',body:'예수님은 성령이 임하시면 제자들이 힘을 받아 예루살렘에서 시작해 땅끝까지 자신의 증인이 되리라고 말씀하십니다.',reflection:'오늘 나의 캠퍼스에서 누구의 이야기를 듣고 함께 기도할 수 있을까요?',published:true}
  ];
}
export const blankMusic=()=>({enabled:false,volume:35,repeat:true,tracks:[]});
export function defaultContent(catalog){
  const zones=Object.fromEntries(Object.entries(gardenPlaces).map(([id,g])=>[id,{name:g.label,
    decor:({west:'grass',north:'stone',east:'mixed'})[id],published:false,headline:'',text:'',image:''}]));
  return cleanContent({works:catalog.works.map(w=>({...w,sample:true})),garden:{lights:true,planting:true,zones}},catalog);
}
export function cleanContent(input,catalog){
  const fail=()=>{throw Error('invalid_content');};
  function field(data,key,max,required=false){
    if(typeof data?.[key]!=='string')fail();
    const s=data[key].trim();if((required&&!s)||[...s].length>max)fail();return s;
  }
  function flag(value){if(typeof value!=='boolean')fail();return value;}
  function unique(value,seen){
    if(typeof value!=='string'||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(value)||seen.has(value))fail();
    seen.add(value);return value;
  }
  if(!Array.isArray(input?.works)||input.works.length>exhibitPositions.length||!input.garden?.zones)fail();
  const ids=new Set(),positions=new Set(),builtins=new Set(catalog.works.map(w=>w.image));
  const works=input.works.map((w,i)=>{
    if(!w)fail();const id=unique(w.id,ids),p=exhibitPosition(w);
    if(!p||positions.has(p.id)||typeof w.image!=='string'||(!builtins.has(w.image)&&!mediaURL.test(w.image)))fail();
    positions.add(p.id);
    return {id,no:String(i+1).padStart(2,'0'),placement:p.id,title:field(w,'title',60,true),en:field(w,'en',90),kind:field(w,'kind',24,true),
      creator:w.creator===undefined?'':field(w,'creator',60),
      description:field(w,'description',1200),alt:field(w,'alt',180,true),image:w.image,sample:flag(w.sample)};
  });
  const zones=Object.fromEntries(Object.keys(gardenPlaces).map(id=>{
    const z=input.garden.zones[id];if(!z||!['grass','stone','mixed','none'].includes(z.decor))fail();
    if(typeof z.image!=='string'||(z.image!==''&&!mediaURL.test(z.image)))fail();
    const headline=field(z,'headline',64),body=field(z,'text',1400),published=flag(z.published);
    if(published&&!headline)fail();return [id,{name:field(z,'name',32,true),headline,text:body,published,image:z.image,decor:z.decor}];
  }));
  const m=input.music===undefined?blankMusic():input.music,trackIds=new Set();
  if(!m||!Number.isInteger(m.volume)||m.volume<0||m.volume>100||!Array.isArray(m.tracks)||m.tracks.length>maxTracks)fail();
  const tracks=m.tracks.map(t=>{
    if(!t||typeof t.url!=='string'||!audioURL.test(t.url))fail();
    return {id:unique(t.id,trackIds),title:field(t,'title',80,true),url:t.url};
  });
  const list=input.readings===undefined?starterReadings():input.readings,readingIds=new Set();
  if(!Array.isArray(list)||list.length>maxReadings)fail();
  const readings=list.map(r=>{
    if(!r||!['summary','text'].includes(r.kind))fail();
    const published=flag(r.published);
    return {id:unique(r.id,readingIds),title:field(r,'title',80,true),reference:field(r,'reference',100),kind:r.kind,
      body:field(r,'body',1600,published),reflection:field(r,'reflection',320),published};
  });
  return {...cleanVenueSettings(input,audioURL),nicknames:nicknamePool(input.nicknames===undefined?starterNicknames:input.nicknames),works,readings,garden:{lights:flag(input.garden.lights),planting:flag(input.garden.planting),zones},
    music:{enabled:flag(m.enabled),volume:m.volume,repeat:flag(m.repeat),tracks}};
}
export function exhibitForVisitors(record){
  const zones=Object.fromEntries(Object.entries(record.garden.zones).map(([id,z])=>[id,z.published?z:{name:z.name,decor:z.decor,published:false,headline:'',text:'',image:''}]));
  return {...publicVenueSettings(record),nicknames:record.nicknames,works:record.works,readings:record.readings.filter(r=>r.published),garden:{...record.garden,zones},music:{...record.music,tracks:record.music.enabled?record.music.tracks:[]}};
}
