import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DAY_CYCLE_MINUTES, dayDuration, daylightAt} from '../web/daylight.js';
import {canWalk, streetLamps} from '../web/layout.js';
import {sampleLightField} from '../web/park-lights.js';
import {makeWorld} from '../web/world.js';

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
assert.equal(streetLamps.length,20);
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
console.log(DAY_CYCLE_MINUTES+'-minute park clock, continuous twilight, opposing sky bodies, lamps, pools and indoor art passed.');
