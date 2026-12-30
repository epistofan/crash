/* Светофоры и знаки: стоят у обочин, никому не мешают, отлетают с ходу и поддаются, если упереться и газовать */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildCity, useMap, TRACKS, FACTORY, NODES, ROADS } from '../src/city.js';
import { compose, toAxis } from '../src/compose.js';
import { solids, cellAt } from '../src/world.js';
import { posts, initPosts, standPosts, snapPosts, stepPosts, nameOf } from '../src/posts.js';
import { SMASH, POST } from '../src/config.js';
import { ROAD_SIGNS } from '../src/kinds.js';
import { translated } from '../src/text.js';

const DT = 1 / 120, { hypot, cos, sin } = Math, none = () => { };
const town = map => { useMap(map); S.reset(); buildCity(); initPosts(); }, light = () => posts.filter(p => solids[p.id].light);
for (const t of TRACKS) test(`${t.name}: знаки и светофоры стоят у дороги, не на ней и не в стенах`, ctx => {
  ctx.after(() => useMap(FACTORY)); town(t.map); const list = light(), sum = k => list.filter(p => p.pole === k).length;
  assert.ok(sum('sign') >= 20, 'знаков ' + sum('sign')); assert.equal(sum('lights') > 30, t.map === FACTORY);
  for (const p of list) {
    const s = solids[p.id], at = `${p.pole} ${s.cx} ${s.cz}`, d = Math.min(...ROADS.map(([a, b, w]) => toAxis(NODES[a], NODES[b], s.cx, s.cz).d - w / 2)); assert.ok(d > .5 && d < 4, `${at}: до края дороги ${d.toFixed(1)}`);
    assert.ok(!cellAt(s.cx, s.cz).some(id => { const o = solids[id]; return o !== s && o.y0 < 3 && Math.abs(o.cx - s.cx) < .4 + (o.t === 'cyl' ? o.hx : 0) && Math.abs(o.cz - s.cz) < .4 + (o.t === 'cyl' ? o.hx : 0); }), at);
    if (p.pole === 'sign') assert.ok(ROAD_SIGNS[p.sign], at);
  }
});
test('номера старых тел не сдвинулись: знаки в конце списка', () => {
  for (const { map } of TRACKS) { const all = compose(map).BLOCKS, old = compose({ ...map, items: map.items.filter(o => o.k !== 'sign' && o.k !== 'lights') }).BLOCKS; assert.deepEqual(all.slice(0, old.length), old); }
});
test('отлетают с ходу и возвращаются после сброса', () => {
  town(FACTORY); const c = S.makeCar('muscle', 0, [0, 0, 0]); c.sim = c.driver = c.sturdy = true;
  for (const pole of ['lights', 'sign']) for (const [v, far] of [[8, 1], [25, 5], [45, 8]]) {
    const p = posts.find(q => q.pole === pole), s = solids[p.id], a = s.a + Math.PI / 2 + Math.PI; standPosts();
    S.resetCar(c, s.cx - cos(a) * 4, s.cz - sin(a) * 4, a, v); let n = 0, top = 0;
    for (let t = 0; t < 120 * 8; t++) { S.EV.length = 0; snapPosts([c], DT, q => { if (q === p) { n++; c.sim = false; } }); if (c.sim) S.stepWorld([c], DT); stepPosts(DT, none); top = Math.max(top, p.a[1]); assert.ok([...p.a, ...p.b].every(Number.isFinite)); }
    c.sim = true; const gone = hypot(p.a[0] - s.cx, p.a[2] - s.cz), info = `${pole} ${v} м/с: отлетел на ${gone.toFixed(1)} м, вверх ${top.toFixed(1)}, здоровье ${c.health.toFixed(3)}`; console.log(info);
    assert.equal(n, 1, info); assert.ok(p.rest && gone > far && gone < 60 && top < 6 && p.a[1] < .5 && p.b[1] < .5 && c.health > .95, info); assert.ok(Math.abs(hypot(p.a[0] - p.b[0], p.a[1] - p.b[1], p.a[2] - p.b[2]) - p.K.len) < .1, info);
    standPosts(); assert.ok(!p.down && p.b[1] === p.K.len && cellAt(s.cx, s.cz).includes(p.id));
  }
});
test('упереться и газовать хватает, без газа держат', () => {
  town(FACTORY); for (const pole of ['lights', 'sign']) for (const thr of [1, 0]) {
    const p = posts.find(q => q.pole === pole), s = solids[p.id], a = s.a - Math.PI / 2, c = S.makeCar('sedan', 0, [0, 0, 0]); c.sim = c.driver = c.sturdy = true; standPosts(); S.resetCar(c, s.cx - cos(a) * 2.8, s.cz - sin(a) * 2.8, a, 0); let n = 0;
    for (let t = 0; t < 240; t++) { c.in.thr = thr; c.in.hand = !thr; S.EV.length = 0; snapPosts([c], DT, () => n++); S.stepWorld([c], DT); } assert.equal(n, thr, `${pole}, газ ${thr}`); assert.equal(p.down, !!thr);
  }
});
test('награды и надписи есть у каждого столбика', () => {
  town(FACTORY); assert.deepEqual([...new Set(posts.map(nameOf))].sort(), ['lights', 'post', 'sign']); for (const p of posts) assert.ok(SMASH[nameOf(p)]); for (const k of ['Светофор: ', 'Знак: ']) assert.ok(translated(k)); assert.equal(posts.find(p => p.pole === 'lamp').K.len, POST.len);
});
