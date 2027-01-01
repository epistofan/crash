/* Будка: слабый удар валит и мнёт, сильный разбивает, лежачую тоже. Повтор помнит, когда она упала */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildCity } from '../src/city.js';
import { solids, cellAt, clearWorld } from '../src/world.js';
import { booths, initPosts, standPosts, snapPosts } from '../src/posts.js';
import { here, AWAY } from '../src/crumple.js';
import { BOOTH, SMASH, RACE, KINDS, PEDS } from '../src/config.js';
import { race, NEWS, stopRace } from '../src/rules.js';
import { stepRound } from '../src/round.js';
import { record, noteCrash, endRecord, clearReplay, startReplay, showReplay, replay } from '../src/replay.js';
import { setup, ride, bot, DT } from './ride.js';

const real = Math.random, { hypot, max, abs } = Math; test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; });
/* голая площадка с одной будкой: машина едет на неё по +x */
function yard(kind, v, side = 0, turn = 0) {
  clearWorld(); const s = S.solid('box', 0, 0, .51, .51, turn, 0, 2.48, 2.48); s.booth = true; initPosts(); const c = S.makeCar(kind, 0, [-KINDS[kind].half[0] - 1.6, 0, side], 0, v); c.sim = c.driver = c.sturdy = true;
  const q = { c, cars: [c], b: booths[0], hits: 0 }; q.run = (sec, thr = 0, brk = 0) => { for (let t = 0; t < sec * 120; t++) { S.EV.length = 0; c.in.thr = thr; c.in.brk = brk; snapPosts(q.cars, DT, () => q.hits++); S.stepWorld(q.cars, DT); } }; return q;
}
for (const kind of Object.keys(KINDS)) test('слабый удар валит и мнёт, потом будка засыпает: ' + kind, () => {
  for (const [v, side, turn] of [[3.5, 0, 0], [6, .7, .5], [9, -.8, 1.2]]) {
    const q = yard(kind, v, side, turn), info = `${kind} ${v} м/с, ${side}`; q.run(1.2); q.run(6, 0, 1); const o = q.b.body; assert.ok(o && here(o) && q.cars.length === 2 && q.hits === 1, info); const up = o.Y[1];
    assert.ok(abs(up) < .5, `стоит, ${info}: наклон ${up.toFixed(2)}`); assert.ok(max(...o.d.map(abs)) > .15, 'не помялась, ' + info); assert.ok(!o.sim && !o.soft, 'не уснула, ' + info); assert.ok(o.p.every(Number.isFinite) && o.p[1] > -.2 && o.p[1] < 1.6 && hypot(o.p[0], o.p[2]) < 16, `${info}: ${o.p}`);
    assert.ok(q.c.health > .95, `${info}: здоровье ${q.c.health.toFixed(2)}`);
  }
});
test('сильный удар разбивает сразу, лежачую - со второго раза, шагом будка держит', () => {
  let q = yard('muscle', BOOTH.burst + 2); q.run(1); assert.ok(q.b.down && !q.b.body && q.cars.length === 1 && q.hits === 1);
  q = yard('muscle', 2); q.run(2); assert.ok(!q.b.down && q.hits === 0);
  q = yard('sedan', 6); q.run(1); q.run(5, 0, 1); const o = q.b.body, x = o.p[0], z = o.p[2]; assert.ok(here(o)); S.resetCar(q.c, x - 8, z, 0, 20); q.run(1); assert.equal(q.hits, 2); assert.ok(!here(o) && !o.sim && q.c.health > .9); q.run(1); assert.equal(o.p[1], AWAY); assert.equal(q.hits, 2);
});
test('мятых не больше предела, дальше разлетаются; сброс ставит все на место', () => {
  clearWorld(); for (let i = 0; i < BOOTH.most + 3; i++) S.solid('box', 0, i * 8 - 40, .51, .51, 0, 0, 2.48, 2.48).booth = true; initPosts(); const c = S.makeCar('suv', 0, [0, 0, 0]), cars = [c]; c.sim = c.driver = true;
  for (const b of booths) { const s = solids[b.id]; S.resetCar(c, s.cx - 3.4, s.cz, 0, 7); for (let t = 0; t < 60; t++) { S.EV.length = 0; snapPosts(cars, DT, () => { }); S.stepWorld(cars, DT); } }
  assert.ok(booths.every(b => b.down)); assert.equal(booths.filter(b => b.body).length, BOOTH.most); assert.equal(cars.length, 1 + BOOTH.most);
  standPosts(); for (const b of booths) assert.ok(!b.down && !b.body && cellAt(solids[b.id].cx, solids[b.id].cz).includes(b.id));
});
test('в заезде за сваленную платят один раз, повтор ставит её обратно', () => {
  const g = setup(5); ride(g, RACE.count + .1, bot('stand')); g.rivals.length = 1; g.fighters.length = g.cars.length = 2; S.resetCar(g.rivals[0], 170, 170, 0); for (const p of g.peds) { p.x = p.z = 180; p.state = 'walk'; }
  const b = booths[2], s = solids[b.id], x = Math.cos(s.a), z = Math.sin(s.a), junk = []; clearReplay(); S.resetCar(g.me, s.cx - x * 7, s.cz - z * 7, s.a, 7); const pts = race.pts; assert.ok(g.peds.length === PEDS.count);
  for (let t = 0; t < 240; t++) { g.me.in.thr = .2; for (const c of g.cars) { c.pp ||= [0, 0, 0]; c.pq ||= [0, 0, 0, 1]; c.pd ||= new Float64Array(252); } stepRound(g, false, g.on); if (t === 200) noteCrash(20); record(g, junk); NEWS.length = 0; }
  const o = b.body; assert.ok(o && g.cars.includes(o)); assert.equal(race.pts - pts, SMASH.booth.pts); endRecord(); startReplay(); assert.ok(replay.on);
  replay.t = 0; showReplay(g, junk, () => { }); assert.ok(!here(o), 'в начале повтора ещё стоит целая'); replay.t = 1.9; showReplay(g, junk, () => { }); assert.ok(here(o) && hypot(o.p[0] - s.cx, o.p[2] - s.cz) > .3, 'в конце лежит'); clearReplay();
});
