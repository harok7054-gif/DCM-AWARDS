import {gardenPlaces} from './layout.js?rev=dcm3-20261201a';
export const mediaURL=/^\/api\/media\/[a-f0-9]{64}$/;
export function defaultContent(catalog){
  const zones=Object.fromEntries(Object.entries(gardenPlaces).map(([id,g])=>[id,{name:g.label,
    decor:({west:'grass',north:'stone',east:'mixed'})[id],published:false,headline:'',text:'',image:''}]));
  return {works:catalog.works.map(w=>({...w,sample:true})),garden:{lights:true,planting:true,zones}};
}
export function cleanContent(input,catalog){
  const fail=()=>{throw Error('invalid_content');};
  function field(data,key,max,required=false){
    if(typeof data?.[key]!=='string')fail();
    const str=data[key].trim();
    if((required&&!str)||[...str].length>max)fail();
    return str;
  }
  function flag(v){if(typeof v!=='boolean')fail();return v;}
  if(!Array.isArray(input?.works)||input.works.length!==catalog.works.length||!input.garden?.zones)fail();
  const works=catalog.works.map(base=>{
    const w=input.works.find(item=>item?.id===base.id);if(!w)fail();
    if(w.image!==base.image&&!mediaURL.test(w.image))fail();
    return {...base,title:field(w,'title',60,true),en:field(w,'en',90),kind:field(w,'kind',24,true),
      description:field(w,'description',1200),alt:field(w,'alt',180,true),image:w.image,sample:flag(w.sample)};
  });
  const zones=Object.fromEntries(Object.keys(gardenPlaces).map(id=>{
    const z=input.garden.zones[id];if(!z||!['grass','stone','mixed','none'].includes(z.decor))fail();
    if(z.image!==''&&!mediaURL.test(z.image))fail();
    const headline=field(z,'headline',64),body=field(z,'text',1400),published=flag(z.published);
    if(published&&!headline)fail();
    return [id,{name:field(z,'name',32,true),headline,text:body,published,image:z.image,decor:z.decor}];
  }));
  return {works,garden:{lights:flag(input.garden.lights),planting:flag(input.garden.planting),zones}};
}
export function exhibitForVisitors(record){
  const zones=Object.fromEntries(Object.entries(record.garden.zones).map(([id,z])=>[id,z.published?z:{name:z.name,decor:z.decor,published:false,headline:'',text:'',image:''}]));
  return {works:record.works,garden:{...record.garden,zones}};
}
