import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase,makeServer,localMedia} from '../server/local.mjs';
import {createAdminConfig} from './set-admin.mjs';
import {assetReferences,transferMedia} from './media-backup.mjs';
import {defaultContent,cleanContent} from '../web/content-model.js';
import {exhibitPositions,availablePositions} from '../web/placements.js';
import {makeWorld,pickArt} from '../web/world.js';
import {canWalk} from '../web/layout.js';
import {mapPoint} from '../web/minimap.js';
import {makeMusicPlayer} from '../web/music.js';
import worker from '../dist/server/index.js';

const dir=await mkdtemp(join(tmpdir(),'museum-release-')),dbfile=join(dir,'room.sqlite3');
let db=await openDatabase(dbfile);
const creds={id:'release-test',password:crypto.randomUUID()},config=JSON.stringify(createAdminConfig(creds.id,creds.password));
const env={DB:db,MEDIA:localMedia(join(dir,'media')),GALLERY_ADMIN_AUTH:config},base='https://gallery.test';
let cookie='';
async function request(path,method='GET',body,extra={}){
  const headers={origin:base,cookie,...extra},binary=body instanceof Uint8Array;
  if(body!==undefined&&!binary)headers['content-type']='application/json';
  const res=await worker.fetch(new Request(base+path,{method,headers,body:body===undefined?undefined:binary?body:JSON.stringify(body)}),env);
  return res;
}
const read=async(path)=>(await request(path)).json();
function wav(sample=0){
  const rate=8000,n=rate/4,b=Buffer.alloc(44+n*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(2*Math.PI*(220+sample)*i/rate)*2400),44+i*2);
  return b;
}
try{
  const catalog=JSON.parse(await readFile(new URL('../web/exhibition.json',import.meta.url)));
  const old=defaultContent(catalog);old.works=catalog.works.map(w=>({...w,sample:true}));delete old.music;delete old.readings;delete old.concert;delete old.districtNews;
  await db.prepare('INSERT INTO gallery_content VALUES(1,7,?,1,?)').bind(JSON.stringify(old),'old').run();
  const upgraded=await read('/api/exhibit');assert.equal(upgraded.version,7);assert.equal(upgraded.works.length,6);assert.equal(upgraded.music.tracks.length,0);
  assert.ok(upgraded.works.every(w=>w.placement));assert.equal(upgraded.readings.length,2);assert.equal(upgraded.concert.source,'ensemble');assert.equal(Object.keys(upgraded.districtNews).length,9);
  assert.deepEqual(await read('/api/health'),{status:'ok',release:9,version:'9.1.0'});
  assert.equal((await request('/api/admin/login','POST',creds,{origin:'https://elsewhere.test'})).status,403);
  const login=await request('/api/admin/login','POST',creds);assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
  const configState=(await read('/api/admin/state')).content;
  const next=structuredClone(configState);
  for(const pos of availablePositions(next.works))next.works.push({...next.works[0],id:'addition-'+pos.id,placement:pos.id,title:pos.label,sample:false});
  assert.equal(next.works.length,28);
  const arranged=cleanContent(next,catalog);const world=makeWorld(arranged.works,arranged.garden);
  assert.equal(world.art.filter(a=>a.outdoor).length,12);
  for(const a of world.art){
    assert.ok(canWalk(a.view.x,a.view.z),'Viewpoint '+a.id);
    assert.equal(pickArt(world,{...a.view,y:a.c[1],pitch:0},0,0,1)?.id,a.id,'Sightline '+a.id);
    const [x,z]=mapPoint(a.c[0],a.c[2]);assert.ok(x>0&&x<208&&z>0&&z<208);
  }
  const bad=structuredClone(next);bad.works[1].placement=bad.works[0].placement;
  assert.equal((await request('/api/admin/content','PUT',{version:7,content:bad})).status,400);
  const tone=wav(),track=await (await request('/api/admin/audio','POST',tone)).json();
  const second=await (await request('/api/admin/audio','POST',wav(20))).json();assert.match(track.url,/\.wav$/);
  assert.equal((await request('/api/admin/audio','POST',Buffer.from('bad file'))).status,400);
  const big=await request('/api/admin/audio','POST',tone,{'content-length':String(17*1024*1024)});assert.equal(big.status,413);
  const full=await request(track.url),head=await request(track.url,'HEAD');assert.deepEqual(Buffer.from(await full.arrayBuffer()),tone);
  assert.equal(head.headers.get('content-type'),'audio/wav');assert.equal(Number(head.headers.get('content-length')),tone.length);
  for(const [range,start,end] of [['bytes=1-9',1,9],['bytes=-13',tone.length-13,tone.length-1],['bytes=19-',19,tone.length-1]]){
    const partial=await request(track.url,'GET',undefined,{range});assert.equal(partial.status,206);assert.equal(partial.headers.get('content-range'),'bytes '+start+'-'+end+'/'+tone.length);
    assert.deepEqual(Buffer.from(await partial.arrayBuffer()),tone.subarray(start,end+1));
  }
  assert.equal((await request(track.url,'GET',undefined,{range:'bytes='+tone.length+'-'})).status,416);
  next.music={enabled:true,repeat:false,volume:58,tracks:[{id:'second',title:'두 번째 녹음',url:second.url},{id:'first',title:'첫 녹음',url:track.url}]};
  next.concert={source:'youtube',title:'공연곡 테스트',volume:43,youtubeUrl:'https://youtu.be/abcdefghijk',audio:track.url};
  next.districtNews.seoul=[
    {id:'draft',title:'비공개 원고',date:'2026-11-30',body:'운영실용',published:false},
    {id:'earlier',title:'앞선 소식',date:'2026-11-15',body:'첫 소식',published:true},
    {id:'latest',title:'최근 소식',date:'2026-12-01',body:'새 글',published:true}];
  const previousEdition=await request('/api/exhibit');
  const badConcert=structuredClone(next);badConcert.concert.youtubeUrl='https://example.com/watch?v=abcdefghijk';
  assert.equal((await request('/api/admin/content','PUT',{version:7,content:badConcert})).status,400);
  const publish=await request('/api/admin/content','PUT',{version:7,content:next});assert.equal(publish.status,200);
  db.close();db=await openDatabase(dbfile);env.DB=db;const live=await read('/api/exhibit');assert.equal(live.version,8);assert.deepEqual(live.music,next.music);assert.equal(live.works.length,28);
  assert.equal(live.concert.source,'youtube');assert.equal(live.concert.audio,'');
  assert.match(live.concert.youtubeUrl,/youtube[.]com\/watch[?]v=abcdefghijk$/);
  assert.deepEqual(live.districtNews.seoul.map(p=>p.id),['latest','earlier']);assert.equal(live.districtNews.jeju.length,0);
  const changed=await request('/api/exhibit','GET',undefined,{'if-none-match':previousEdition.headers.get('etag')});
  assert.equal(changed.status,200);assert.equal((await request('/api/exhibit','GET',undefined,{'if-none-match':changed.headers.get('etag')})).status,304);
  const saved=(await read('/api/admin/state')).content;assert.equal(saved.districtNews.seoul.length,3);
  saved.concert.source='upload';saved.districtNews.seoul.find(p=>p.id==='latest').published=false;saved.works=saved.works.filter(w=>!w.id.startsWith('addition'));saved.works[0].placement='trail-north-2';saved.music.enabled=false;
  assert.equal((await request('/api/admin/content','PUT',{version:8,content:saved})).status,200);
  assert.deepEqual((await read('/api/exhibit')).music.tracks,[]);assert.equal((await read('/api/exhibit')).works[0].placement,'trail-north-2');
  const withUpload=await read('/api/exhibit');assert.equal(withUpload.concert.audio,track.url);assert.equal(withUpload.concert.youtubeUrl,'');
  assert.deepEqual(withUpload.districtNews.seoul.map(p=>p.id),['earlier']);
  assert.deepEqual(assetReferences({format:'dcm-gallery-1',content:{...saved,music:{tracks:[]}}}),[track.url]);
  const server=makeServer(db,{adminAuth:config,mediaDir:join(dir,'media')});await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  try{
    const origin='http://127.0.0.1:'+server.address().port,refs=assetReferences({format:'dcm-gallery-1',content:saved});
    assert.equal(refs.length,2);const folder=join(dir,'backup');await transferMedia('backup',origin,folder,refs);
    await unlink(join(dir,'media','audio-'+track.url.split('/').pop()));assert.equal((await fetch(origin+track.url)).status,404);
    await transferMedia('restore',origin,folder,refs,cookie);
    assert.deepEqual(Buffer.from(await (await fetch(origin+track.url)).arrayBuffer()),tone);
  }finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));}
  const empty={...saved,works:[]};delete empty.concert;delete empty.districtNews;assert.equal((await request('/api/admin/content','PUT',{version:9,content:empty})).status,200);
  assert.equal((await read('/api/exhibit')).works.length,0);
  const retained=await read('/api/exhibit');assert.equal(retained.concert.audio,track.url);assert.deepEqual(retained.districtNews,withUpload.districtNews);
  console.log('PASS operator music changes, canonical YouTube link, uploaded concert audio, live ETag, district draft filtering and legacy editor retention');
  env.GALLERY_ADMIN_AUTH=JSON.stringify(createAdminConfig('rotated',crypto.randomUUID()));assert.equal((await request('/api/admin/state')).status,401);
  env.GALLERY_ADMIN_AUTH=config;assert.equal((await request('/api/admin/logout','POST',{})).status,200);assert.equal((await request('/api/admin/state')).status,401);
  for(let i=0;i<8;i++)assert.equal((await request('/api/admin/login','POST',{...creds,password:'wrong'})).status,401);
  assert.equal((await request('/api/admin/login','POST',creds)).status,429);
  const fake=new EventTarget();Object.assign(fake,{src:'',volume:0,play:async()=>{},pause(){},load(){},getAttribute(){return this.src;},removeAttribute(){this.src='';}});
  let playing=false,label='';const player=makeMusicPlayer(fake,(on,title)=>{playing=on;label=title;},()=>{});
  player.setPlaylist(next.music);assert.ok(await player.start());assert.equal(label,next.music.tracks[0].title);assert.equal(fake.volume,.58);
  fake.dispatchEvent(new Event('ended'));await Promise.resolve();assert.equal(label,next.music.tracks[1].title);fake.dispatchEvent(new Event('ended'));assert.equal(playing,false);
  assert.equal(exhibitPositions.filter(p=>p.area==='hall').length,16);
  console.log('PASS legacy edition upgrade, 28 distinct 3D displays, accessible sightlines, move/remove, empty catalog and minimap coordinates');
  console.log('PASS playable WAV upload, size and format limits, HEAD/byte ranges, playlist order, enable/volume and database restart');
  console.log('PASS verified media backup and restore, origin checks, expired-by-rotation/revoked sessions and bounded login attempts');
}finally{db.close();await rm(dir,{recursive:true,force:true});}
