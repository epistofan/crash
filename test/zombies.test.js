/* Фонари, рэгдолл против пробника, толпа, правила заезда */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import S from './src.js';
import { buildCity, START, GRID } from '../src/city.js';
import { solids, cellAt, uOf, vOf } from '../src/world.js';
import { PEDS, RACE, POST } from '../src/config.js';
import { posts, booths, benches, initPosts, standPosts, snapPosts, stepPosts } from '../src/posts.js';
import { newDoll, startDoll, stepDoll } from '../src/dolls.js';
import { fillPeds, stepPeds, standing, freeSpot } from '../src/peds.js';
import { race, NEWS, startRace, stopRace, stepRace, beforeStep, killed, payRepair } from '../src/rules.js';

const DT = 1 / 120, none = () => { }, real = Math.random;
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
function car(kind, x, z, yaw, v) { S.reset(); buildCity(); initPosts(); const c = S.makeCar(kind, 0, [x, 0, z], yaw, v); c.sim = c.driver = c.sturdy = true; return c; }
test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; });

test('фонарь сносит с ходу, шагом нет, после сброса стоит снова', () => {
  for (const [kind, v] of [['muscle', 8], ['muscle', 40], ['sedan', 20], ['suv', 12]]) {
    const c = car(kind, 0, 0, 0, 0), p = posts[6], s = solids[p.id]; assert.ok(posts.length > 30);
    for (const [side, yaw] of [[0, 0], [.8, 0], [0, Math.PI]]) {                                                // носом, краем, задом
      standPosts(); S.resetCar(c, s.cx - 5, s.cz + side, yaw, yaw ? -v : v); c.gear = 3; let n = 0;
      for (let t = 0; t < 120 * 6; t++) { S.EV.length = 0; snapPosts([c], DT, q => { if (q === p) n++; else assert.ok(solids[q.id].light); }); S.stepWorld([c], DT); stepPosts(DT, none); if (c.p[0] > s.cx + 5) c.v.fill(0); }
      const info = `${kind} ${v} м/с, ${side}: скорость ${Math.hypot(...c.v).toFixed(1)}, здоровье ${c.health.toFixed(2)}, низ ${[...p.a].map(e => e.toFixed(1))}, верх ${[...p.b].map(e => e.toFixed(1))}`;
      assert.equal(n, 1, info); assert.ok(c.health > .9 && c.p[0] > s.cx + 1, info); assert.ok(p.rest && p.a[1] < .5 && p.b[1] < .5, 'не упал: ' + info);
      assert.ok(Math.abs(Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1], p.a[2] - p.b[2]) - POST.len) < .05); assert.ok(!cellAt(s.cx, s.cz).includes(p.id));
    }
    standPosts(); assert.ok(cellAt(s.cx, s.cz).includes(p.id)); const cell = cellAt(s.cx, s.cz); assert.deepEqual(cell, [...cell].sort((a, b) => a - b));
    S.resetCar(c, s.cx - 4, s.cz, 0, 2); let n = 0; for (let t = 0; t < 360; t++) { snapPosts([c], DT, () => n++); S.stepWorld([c], DT); } assert.equal(n, 0); assert.ok(c.p[0] < s.cx, 'на шаге столб держит');
  }
});

test('рэгдолл совпадает с пробником до бита', () => {
  const read = f => fs.readFileSync(new URL('../proto/' + f, import.meta.url), 'utf8');
  const P = new Function(['phys.js', 'ai.js', 'peds.js', 'dolls.js'].map(read).join('\n') + ';return { makeCar, solid, solids, stepWorld, EV, makeDoll, stepDoll, reset() { solids.length = 0; simT = 0; EV.length = 0; } }')();
  for (const [kind, v, off, seed] of [['muscle', 8, 0, 1], ['muscle', 24, .7, 2], ['sedan', 15, -.5, 3], ['suv', 34, .2, 4]]) {
    const run = T => {
      T.reset(); T.solid('box', 22, 0, 1, 7, 0, 0, 3.2, 3.2); T.solid('cyl', 12, 1.5, .45, .45, 0, 0, 4, 4); T.solid('wedge', 14, -4, 5, 2, .3, 0, 0, 1.6);
      const c = T.makeCar(kind, 0, [-2.8, 0, 0], 0, v), ped = { x: 0, z: off, a: 3.1 }, out = []; c.sim = c.driver = true; Math.random = seeded(seed * 99);
      const d = T === S ? startDoll(newDoll(), ped, c, v, DT) : T.makeDoll(ped, c, v, DT); let again = 0;
      for (let t = 0; t < 120 * 7; t++) { T.EV.length = 0; c.in.thr = t < 200 ? .5 : -.4; T.stepWorld([c], DT); (T === S ? stepDoll : T.stepDoll)(d, [c], DT, () => again++); out.push([...d.p, ...d.q, d.sleep, again]); }
      return out;
    };
    const a = run(S), b = run(P); for (let t = 0; t < a.length; t++) for (let i = 0; i < a[t].length; i++) if (!Object.is(a[t][i], b[t][i])) assert.fail(`${kind} ${v}: шаг ${t}, число ${i}: ${a[t][i]} и ${b[t][i]}`);
  }
});

test('150 зомби: толпа перед стартом, никто не в стене, минута жизни', () => {
  Math.random = seeded(7); const c = car('muscle', ...START), peds = fillPeds([], c.p); assert.equal(peds.length, 150);
  const [x0, x1] = PEDS.crowdAt; assert.ok(peds.filter(p => p.x > x0 && p.x < x1 && Math.abs(p.z) < 9.1).length >= PEDS.crowd); assert.ok(peds.every(p => Math.hypot(p.x - c.p[0], p.z - c.p[2]) > 25));
  const from = peds.map(p => [p.x, p.z]); for (let t = 0; t < 120 * 60; t++) stepPeds(peds, [c], c, DT, none, none);
  for (const p of peds) assert.ok(freeSpot(p.x, p.z, .3), `${p.x} ${p.z}`); assert.ok(peds.filter((p, i) => Math.hypot(p.x - from[i][0], p.z - from[i][1]) > 2).length > 100, 'стоят на месте');
  let pairs = 0; for (const p of peds) for (const o of peds) if (p.id < o.id && Math.hypot(p.x - o.x, p.z - o.z) < .3) pairs++; assert.ok(pairs < 8, 'слиплись: ' + pairs);
});

/* заезд без картинки, как в main.js */
function ride(seconds, input, seed = 7) {
  Math.random = seeded(seed); const c = car('muscle', ...GRID[0]), peds = fillPeds([], c.p); let end = null, left = 150, t = 0; NEWS.length = 0; startRace(c);
  for (; t < 120 * seconds && !end; t++) {
    const gas = input(c, t); beforeStep(c, DT); snapPosts([c], DT, none); S.EV.length = 0; S.stepWorld([c], DT); stepRace(c, gas, left, DT); stepPeds(peds, [c], c, DT, p => killed(p, c), none); left = standing(peds);
    for (const n of NEWS) if (n.t === 'end') end = n.title;
    assert.ok(Number.isFinite(c.p[0] + race.t));
  }
  return { c, peds, end, t: t * DT };
}
test('стоять на месте - проиграть по времени', () => {
  const { end, t, c } = ride(110, c => { c.in.thr = 0; return false; }); assert.equal(end, 'Время вышло'); assert.ok(Math.abs(t - RACE.time - RACE.count) < .1, t); assert.equal(race.on, false); assert.ok(Math.abs(c.p[0] - GRID[0][0]) < 3);
});
test('разгон с решётки врезается в толпу: очки, секунды, серия', () => {
  const news = [], { end } = ride(12, (c, t) => { const go = t * DT > RACE.count - .95; c.in.thr = go ? 1 : 0; news.push(...NEWS.splice(0)); return go; });
  assert.equal(end, null); assert.ok(news.some(n => n.text?.startsWith('Идеальный')), 'старт'); assert.ok(race.kills >= 5 && race.best >= 3, `сбито ${race.kills}, серия ${race.best}`);
  assert.ok(race.pts > race.kills * 100 && race.t > RACE.time); console.log('первые секунды: сбито', race.kills, 'серия', race.best, 'очки', race.pts, 'время', race.t.toFixed(1));
});
test('перегазовка, ремонт за секунды, победа', () => {
  const news = []; ride(4, c => { c.in.thr = 1; news.push(...NEWS.splice(0)); return true; }); news.push(...NEWS); assert.ok(news.some(n => n.text === 'Перегазовал!'));
  const c = S.makeCar('muscle', 0, [0, 0, 0]); assert.equal(payRepair(c), false, 'целую не чиним'); c.health = .3; const t = race.t; assert.ok(payRepair(c)); assert.equal(race.t, t - RACE.repair); race.t = 3; payRepair(c); assert.ok(race.t > 0);
  NEWS.length = 0; race.t = 20; const pts = race.pts; stepRace(c, false, 0, DT); assert.equal(NEWS.at(-1).title, 'Район зачищен!'); assert.equal(race.pts, pts + 20 * RACE.leftover); assert.ok(payRepair(c), 'вне заезда ремонт бесплатный');
});
test('32 тела на всех: новое забирает самое старое', () => {
  Math.random = seeded(3); const c = car('muscle', -150, 0, 0, 20), peds = fillPeds([], c.p); let hits = 0;
  for (let i = 0; i < 60; i++) { peds[i].x = -140 + (i % 20) * 1.5; peds[i].z = (i / 20 | 0) - 1; }
  for (let t = 0; t < 500; t++) { c.v[0] = 20; S.stepWorld([c], DT); stepPeds(peds, [c], c, DT, () => hits++, none); assert.ok(peds.filter(p => p.state === 'doll').length <= PEDS.dolls); }
  assert.ok(hits > 32, 'сбито ' + hits); for (const p of peds) if (p.doll) assert.ok(p.doll.p.every(Number.isFinite));
});
test('будки стоят у обочины, ничего не задевают и разлетаются с ходу', () => {
  const c = car('muscle', 0, 0, 0, 0); assert.ok(booths.length >= 3);
  for (const b of booths) {
    const s = solids[b.id], R = .9; for (const o of solids) if (o !== s && o.y0 < 2.5) assert.ok(Math.abs(o.cx - s.cx) > o.rx + R - .3 || Math.abs(o.cz - s.cz) > o.rz + R - .3, `будка ${s.cx.toFixed(1)}, ${s.cz.toFixed(1)} задевает ${o.t} ${o.cx.toFixed(1)}, ${o.cz.toFixed(1)}`);
    for (const [kind, v, side, turn] of [['muscle', 8, 0, 0], ['muscle', 40, .9, 0], ['sedan', 20, -1.2, 0], ['suv', 12, 0, .4]]) {                                         // вдоль обочины, прямо, краем и наискосок
      standPosts(); const m = S.makeCar(kind, 0, [0, 0, 0]); m.sim = m.driver = m.sturdy = true; const a = s.a + turn, x = Math.cos(a), z = Math.sin(a); S.resetCar(m, s.cx - x * 4 - z * side, s.cz - z * 4 + x * side, a, v); let n = 0;
      for (let t = 0; t < 120 && !n; t++) { S.EV.length = 0; snapPosts([m], DT, q => { if (q === b) n++; }); S.stepWorld([m], DT); }
      const info = `${kind} ${v} м/с у ${s.cx.toFixed(1)}, ${s.cz.toFixed(1)}: скорость ${Math.hypot(...m.v).toFixed(1)}, здоровье ${m.health.toFixed(2)}`;
      assert.equal(n, 1, info); assert.ok(b.down && m.health > .9 && Math.hypot(...m.v) > v * .8, info); assert.ok(!cellAt(s.cx, s.cz).includes(b.id));
    }
    standPosts(); assert.ok(!b.down && cellAt(s.cx, s.cz).includes(b.id));
  }
  const s = solids[booths[0].id]; S.resetCar(c, s.cx - 4, s.cz, 0, 2); let n = 0; for (let t = 0; t < 360; t++) { snapPosts([c], DT, () => n++); S.stepWorld([c], DT); } assert.equal(n, 0); assert.ok(c.p[0] < s.cx, 'на шаге будка держит');
});
test('скамейки на площади разлетаются с ходу и возвращаются, на шаге держат', () => {
  const c = car('muscle', 0, 0, 0, 0); assert.equal(benches.length, 4);
  for (const b of benches) {
    const s = solids[b.id];
    for (const [kind, v, side, turn] of [['muscle', 8, 0, 0], ['muscle', 40, .9, .4], ['sedan', 20, -1.2, 1.2], ['suv', 12, 0, 1.57]]) {      // вдоль, наискосок и поперёк; с какой стороны свободно, с той и едем
      const free = [0, Math.PI].map(q => s.a + turn + q).find(a => solids.every(o => o === s || o.y0 > 2 || [4, 2].every(d => Math.abs(uOf(o, s.cx - Math.cos(a) * d, s.cz - Math.sin(a) * d)) > o.hx + 2.4 || Math.abs(vOf(o, s.cx - Math.cos(a) * d, s.cz - Math.sin(a) * d)) > o.hz + 2.4))); if (free === undefined) continue;
      standPosts(); const m = S.makeCar(kind, 0, [0, 0, 0]); m.sim = m.driver = m.sturdy = true; const x = Math.cos(free), z = Math.sin(free); S.resetCar(m, s.cx - x * 4 - z * side, s.cz - z * 4 + x * side, free, v); let n = 0;
      for (let t = 0; t < 120 && !n; t++) { S.EV.length = 0; snapPosts([m], DT, q => { if (q === b) n++; }); S.stepWorld([m], DT); }
      const info = `${kind} ${v} м/с у ${s.cx}, ${s.cz}: скорость ${Math.hypot(...m.v).toFixed(1)}, здоровье ${m.health.toFixed(2)}`;
      assert.equal(n, 1, info); assert.ok(b.down && m.health > .95 && Math.hypot(...m.v) > v * .85, info); assert.ok(!cellAt(s.cx, s.cz).includes(b.id));
    }
    assert.ok(b.down, 'ни разу не сбита'); standPosts(); assert.ok(!b.down && cellAt(s.cx, s.cz).includes(b.id));
  }
  const s = solids[benches[2].id]; S.resetCar(c, s.cx - 4, s.cz, 0, 2); let n = 0; for (let t = 0; t < 360; t++) { snapPosts([c], DT, () => n++); S.stepWorld([c], DT); } assert.equal(n, 0);
});
