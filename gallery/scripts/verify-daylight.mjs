import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DAY_CYCLE_MINUTES, dayDuration, daylightAt, snowfallAt} from '../web/daylight.js';
import {canWalk, districtLamps, streetLamps, inside, viewpoints} from '../web/layout.js';
import {sampleLightField} from '../web/park-lights.js';
import {basis, makeWorld} from '../web/world.js';
import {courtPoint, districtCourt, onDistrictCourt} from '../web/venue-layout.js';
import {appendSnowfall} from '../web/snowfall.js';

const hour = dayDuration/24;
const sky = h => daylightAt(h*hour);
assert.ok(DAY_CYCLE_MINUTES>0);
assert.equal(dayDuration,DAY_CYCLE_MINUTES*60_000);
for (const h of [0,4.8,6,8,12,17.8,19,23.999]) {
  assert.deepEqual(sky(h),daylightAt(h*hour+dayDuration));
  assert.ok(Math.abs(Math.hypot(...sky(h).sun)-1)<1e-12);
  assert.ok(sky(h).sun.every((v,i)=>Math.abs(v+sky(h).moon[i])<1e-12));
}
assert.deepEqual(daylightAt(-1),daylightAt(dayDuration-1));
assert.equal(new Set([5,8,12,18,0].map(h=>sky(h).horizon.join(','))).size,5);
assert.ok(sky(6).sun[0]>.99 && sky(18).sun[0]<-.99);
assert.ok(sky(12).sun[1]>0 && sky(0).moon[1]>0);
assert.equal(sky(12).lamps,0);
assert.equal(sky(12).stars,0);
assert.equal(sky(0).lamps,1);
assert.equal(sky(0).stars,1);
assert.ok(sky(18).lamps>0 && sky(18).lamps<1 && sky(18.5).lamps>sky(18).lamps);
assert.ok(sky(6.4).lamps<sky(6).lamps && sky(6).lamps<sky(5.6).lamps);
const catalog=JSON.parse(await readFile(new URL('../web/exhibition.json',import.meta.url)));
const world=makeWorld(catalog.works);
assert.equal(streetLamps.length,23);
assert.equal(districtLamps.length,4);
assert.ok(districtLamps.every(([x,z])=>!onDistrictCourt(x,z,.30)));
for(let row=0;row<=16;row++)for(let column=0;column<=12;column++){
  const {x,z}=courtPoint(column/12,row/16);
  assert.ok(sampleLightField(world.lighting.field,x,z)>.55);
  assert.ok(canWalk(x,z));
}
const signX=districtCourt.x-districtCourt.width/2-.45;
assert.ok(sampleLightField(world.lighting.field,signX,3.59)>.70);
assert.ok(world.lighting.enabled && !makeWorld([],{lights:false}).lighting.enabled);
assert.ok(world.lighting.halos.length>streetLamps.length+100);
assert.ok(world.faces.filter(f=>f.emission).every(f=>f.exposure===1));
assert.ok(world.faces.filter(f=>f.mat.startsWith('work') && !f.outdoor).some(f=>f.exposure===0));
for (const [x,z] of streetLamps) {
  assert.ok(!canWalk(x,z));
  assert.ok(sampleLightField(world.lighting.field,x,z)>.85);
  assert.ok(world.lighting.halos.some(p=>p.x===x && p.z===z && p.radius>.9));
}
assert.equal(sampleLightField(world.lighting.field,-42,42),0);
const sample=daylightAt(630_000);
assert.deepEqual(sample,daylightAt(630_000+365*dayDuration));
for(let day=-2;day<6;day++)for(let quarter=0;quarter<96;quarter++){
  const at=quarter/4,t=(day*24+at)*hour;
  assert.equal(snowfallAt(t)>0,day%2===0&&at>10&&at<14);
  assert.equal(snowfallAt(t),snowfallAt(t+2*dayDuration));
}
assert.ok(snowfallAt(10.25*hour)<snowfallAt(11*hour));
assert.ok(snowfallAt(13.75*hour)<snowfallAt(13*hour));
const atNoon=12*hour;
function flakes(view,t,compact=false){
  const geometry=[];
  appendSnowfall(geometry,basis({...view,y:1.6}),t,snowfallAt(t),16/9,compact);
  return geometry.map(f=>f.c);
}
const storm=flakes(viewpoints.outside,atNoon);
assert.ok(storm.length>0 && storm.length<100);
assert.deepEqual(flakes(viewpoints.outside,atNoon),storm);
assert.notDeepEqual(flakes(viewpoints.outside,atNoon+250),storm);
assert.ok(flakes(viewpoints.outside,atNoon,true).length<storm.length);
assert.equal(flakes(viewpoints.outside,atNoon+dayDuration).length,0);
assert.equal(flakes(viewpoints.outside,0).length,0);
for(const view of Object.values(viewpoints))for(const [x,y,z] of flakes(view,atNoon)){
  assert.ok(!inside(x,z)||y>=4.55);
}
console.log(DAY_CYCLE_MINUTES+'-minute park clock, continuous twilight, opposing sky bodies, lamps, pools and indoor art passed.');
console.log('PASS alternating daylight flurries, shared clock and motion, dry indoor spaces, and night lighting across the nine-district map.');
