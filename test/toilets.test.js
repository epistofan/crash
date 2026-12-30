/* Сортиры в Селе: у каждой избы один, стоят свободно, разлетаются с ходу и не зажимают машину */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildCity, useMap, TRACKS, FACTORY, NODES, ROADS } from '../src/city.js';
import { compose, toAxis } from '../src/compose.js';
import { solids, nearby, uOf, vOf } from '../src/world.js';
import { benches, initPosts, standPosts, snapPosts, nameOf } from '../src/posts.js';
import { SMASH, KINDS } from '../src/config.js';
import { TOILETS } from '../src/kinds.js';
import { translated } from '../src/text.js';
import { bed } from '../src/water.js';

const DT = 1 / 120, { hypot, cos, sin, abs, min } = Math, village = TRACKS.find(t => t.key.includes('village')).map;
const town = map => { useMap(map); S.reset(); buildCity(); initPosts(); }, list = () => benches.filter(b => b.toilet);
test('у каждой избы свой сортир, всех трёх видов поровну, на пути ничего не стоит', ctx => {
  ctx.after(() => useMap(FACTORY)); town(village); const all = list(), huts = village.items.filter(o => o.k === 'hut'); assert.equal(all.length, huts.length);
  for (const h of huts) assert.ok(all.some(b => hypot(solids[b.id].cx - h.x, solids[b.id].cz - h.z) < 13), `изба ${h.x} ${h.z}`);
  TOILETS.forEach((_, k) => assert.ok(all.filter(b => b.kind === k).length > all.length / 5));
  for (const b of all) {
    const s = solids[b.id], at = `${s.cx} ${s.cz}`, d = min(...ROADS.map(([p, q, w]) => toAxis(NODES[p], NODES[q], s.cx, s.cz).d - w / 2)), near = [], n = nearby(s.cx - 3, s.cx + 3, s.cz - 3, s.cz + 3, near);
    assert.ok(d > 1.5, `${at}: до дороги ${d}`); assert.ok(bed(s.cx, s.cz) >= 0, at);
    for (let i = 0; i < n; i++) { const o = solids[near[i]]; if (o === s || o.y0 > 2.4 || o.deck) continue; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const x = s.cx + u * s.hx * s.cs - v * s.hz * s.sn, z = s.cz + u * s.hx * s.sn + v * s.hz * s.cs; assert.ok(o.t === 'cyl' ? hypot(x - o.cx, z - o.cz) > o.hx : abs(uOf(o, x, z)) > o.hx || abs(vOf(o, x, z)) > o.hz, `${at}: задевает ${o.cx} ${o.cz}`); } }
  }
});
test('на других трассах сортиров нет, номера прежних тел в Селе не сдвинулись', () => {
  for (const { map } of TRACKS) { const all = compose(map).BLOCKS, late = o => ['toilet', 'lights', 'sign'].includes(o.k), old = compose({ ...map, items: map.items.filter(o => !late(o)) }).BLOCKS; assert.deepEqual(all.slice(0, old.length), old); if (map !== village) assert.ok(!all.some(b => b[9] === 'toilet')); }
});
const lone = { ...village, items: TOILETS.map((_, kind) => ({ k: 'toilet', x: -130 + kind * 20, z: 0, a: 90, kind })) };
test('разлетается с ходу, машина едет дальше; после сброса стоит снова', ctx => {
  ctx.after(() => useMap(FACTORY)); town(lone);
  for (const b of list()) for (const kind of Object.keys(KINDS)) for (const v of [8, 25, 40]) {
    const s = solids[b.id], c = S.makeCar(kind, 0, [0, 0, 0]); c.sim = c.driver = true; standPosts(); S.resetCar(c, s.cx - 5, s.cz, 0, v); let n = 0;
    for (let t = 0; t < 120 && c.p[0] < s.cx + 4; t++) { c.in.thr = 1; S.EV.length = 0; snapPosts([c], DT, q => { assert.equal(q, b); n++; }); S.stepWorld([c], DT); }
    const info = `${kind} ${v} м/с, вид ${b.kind}: скорость ${hypot(...c.v).toFixed(1)}, здоровье ${c.health.toFixed(3)}`; assert.equal(n, 1, info); assert.ok(b.down && c.p[0] > s.cx + 3 && hypot(...c.v) > v * .8 && c.health > .95, info); standPosts(); assert.ok(!b.down);
  }
});
test('упёрлась и газует - сортир поддаётся, без газа держит', ctx => {
  ctx.after(() => useMap(FACTORY)); town(lone); const b = list()[0], s = solids[b.id];
  for (const thr of [1, 0]) { const c = S.makeCar('sedan', 0, [0, 0, 0]); c.sim = c.driver = true; standPosts(); S.resetCar(c, s.cx - s.hz - c.s.half[0] - .1, s.cz, 0, 0); let n = 0; for (let t = 0; t < 240; t++) { c.in.thr = thr; c.in.hand = !thr; S.EV.length = 0; snapPosts([c], DT, () => n++); S.stepWorld([c], DT); } assert.equal(n, thr, 'газ ' + thr); }
});
test('награда и надпись', ctx => { ctx.after(() => useMap(FACTORY)); town(lone); assert.equal(nameOf(list()[0]), 'toilet'); assert.ok(SMASH.toilet.pts > SMASH.bench.pts); assert.ok(translated('Сортир: ')); });
