/* «Кооператив»: рынок разлетается с ходу, фонари светят и гаснут, по крышам гаражей можно перелететь переулок */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildCity, useMap, TRACKS, FACTORY, LOOK } from '../src/city.js';
import { compose } from '../src/compose.js';
import { solids } from '../src/world.js';
import { benches, posts, initPosts, standPosts, snapPosts, nameOf } from '../src/posts.js';
import { buildField, checkLamps, lamps, bytes, N, SIZE } from '../src/lampField.js';
import { MARKET, KINDS as THINGS } from '../src/kinds.js';
import { SMASH, KINDS } from '../src/config.js';
import { translated } from '../src/text.js';
import { qrot } from '../src/math.js';

const DT = 1 / 120, { hypot, atan2, max, min } = Math, coop = TRACKS.find(t => t.file === 'coop.json').map;
const town = map => { useMap(map); S.reset(); buildCity(); initPosts(); }, lit = (x, z) => { const i = ((z / SIZE + .5) * N | 0) * N + ((x / SIZE + .5) * N | 0); return bytes[i * 4] + bytes[i * 4 + 1] + bytes[i * 4 + 2]; };

test('ночь и рынок только в Кооперативе', ctx => { ctx.after(() => useMap(FACTORY)); for (const { map } of TRACKS) { const c = compose(map); assert.equal(c.LOOK.night, map === coop); assert.equal(c.BLOCKS.some(b => MARKET[b[9]]), map === coop); assert.equal(c.GLOWS.length > 0, map === coop); } town(coop); assert.ok(LOOK.night); for (const k in MARKET) assert.ok(benches.filter(b => b.goods === k).length > 30, k); });
const lone = { ...coop, items: Object.keys(MARKET).map((k, i) => ({ k, x: -130 + i * 22, z: 0, a: i * 90, kind: i })) };
for (const k in MARKET) test(`${THINGS[k].n}: разлетается с ходу и не держит, упёршейся поддаётся, после сброса стоит`, ctx => {
  ctx.after(() => useMap(FACTORY)); town(lone); const b = benches.find(b => b.goods === k), s = solids[b.id];
  for (const kind of Object.keys(KINDS)) for (const v of [0, 8, 25, 40]) {
    const c = S.makeCar(kind, 0, [0, 0, 0]); c.sim = c.driver = true; standPosts(); assert.ok(!b.down); S.resetCar(c, s.cx - max(s.rx, s.rz) - c.s.half[0] - (v ? 2 : .1), s.cz, 0, v); let n = 0;
    for (let t = 0; t < 240 && c.p[0] < s.cx + 3; t++) { c.in.thr = 1; S.EV.length = 0; snapPosts([c], DT, q => { assert.equal(q, b); n++; }); S.stepWorld([c], DT); }
    const info = `${kind} ${v} м/с: ${hypot(...c.v).toFixed(1)}, здоровье ${c.health.toFixed(3)}`; assert.equal(n, 1, info); assert.ok(c.p[0] > s.cx + 1 && hypot(...c.v) > v * .8 && c.health > .95, info);
  }
  assert.equal(nameOf(b), k); assert.ok(SMASH[k]); assert.ok(translated(k === 'stall' ? 'Ларёк: ' : k === 'tray' ? 'Лоток: ' : 'Ящики: '));
});
test('фонари: под лампой светло, за гаражом тень, сбитый гаснет и загорается после сброса', ctx => {
  ctx.after(() => useMap(FACTORY)); town(coop); buildField(); assert.ok(posts.filter(p => p.pole === 'lamp').length > 50); const l = lamps.find(l => l.src?.pole === 'lamp' && !lamps.some(o => o !== l && o.r && hypot(o.x - l.x, o.z - l.z) < o.r)) || lamps.find(l => l.src?.pole === 'lamp'), was = [...bytes], on = lit(l.x, l.z);
  assert.ok(on > 200, 'темно под фонарём: ' + on); l.src.down = true; assert.ok(checkLamps()); assert.ok(lit(l.x, l.z) < on * .6, 'не погас'); assert.ok(!checkLamps()); l.src.down = false; assert.ok(checkLamps()); assert.ok(was.every((v, i) => Math.abs(v - bytes[i]) < 2), 'не вернулся');
  useMap({ ...coop, items: [{ k: 'lamp', x: 20, z: 60, a: 180 }, { k: 'garagerow', x: 26, z: 60, a: 90, w: 20, d: 2 }], roads: coop.roads.filter(r => r[3]) }); S.reset(); buildCity(); initPosts(); buildField(); assert.ok(lit(15, 60) > lit(29, 60) * 3, `тени нет: ${lit(15, 60)} ${lit(29, 60)}`);
});
/* въезд на крышу, трамплин, прыжок через переулок на крышу соседнего ряда или хотя бы на землю целым */
test('прыжок по крышам гаражей', ctx => {
  ctx.after(() => useMap(FACTORY)); town(coop); let far = 0;
  for (const kind of Object.keys(KINDS)) {
    const c = S.makeCar(kind, 0, [0, 0, 0]); c.sim = c.driver = true; S.resetCar(c, -2, -58.5, 0, 15); let top = 0, over = 0, t = 0;
    for (; t < 120 * 12 && c.p[0] < 106; t++) { const f = qrot(c.q, [1, 0, 0]); c.in.thr = 1; c.in.steer = max(-1, min(1, atan2(-58.5 - c.p[2], 12) * 2 - atan2(f[2], f[0]) * 2)); S.stepWorld([c], DT); top = max(top, c.p[1]); if (c.p[0] > 66 && c.p[0] < 68) over = c.p[1]; }
    const info = `${kind}: ${c.p.map(v => v.toFixed(1))}, верх ${top.toFixed(1)}, над рядом ${over.toFixed(1)}, здоровье ${c.health.toFixed(2)}`; console.log(info); assert.ok(top > 3.5 && c.health > .6, info); far += over > 2.6;
  }
  assert.ok(far >= 8, 'перелетели только ' + far);
});
