/* src/ против proto/phys.js на каждом шаге, до бита */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import S from './src.js';
import { SCENARIOS, setup } from './scenarios.js';

const code = fs.readFileSync(new URL('../proto/phys.js', import.meta.url), 'utf8');
const P = new Function(code + ';return { makeCar, solid, stepWorld, EV, reset() { solids.length = 0; simT = 0; EV.length = 0; } }')();
const FIELDS = ['p', 'q', 'v', 'w', 'd', 'dv', 'set', 'wv', 'spin', 'susp', 'slip', 'toe', 'contact', 'health', 'broken', 'loose', 'gear', 'rpm', 'steer', 'soft', 'bent', 'sim', 'hitV'];
const evs = T => T.EV.map(e => [e.t, e.c.id, e.part, e.kick, e.at, e.away, e.bang, e.foe?.id, e.v, e.slide]);

function same(a, b, at) {
  for (let n = 0; n < a.length; n++) for (const f of FIELDS) {
    const x = a[n][f], y = b[n][f];
    if (typeof x !== 'object') assert.ok(Object.is(x, y), `${at}, машина ${n}, ${f}: ${x} и ${y}`);
    else for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) assert.fail(`${at}, машина ${n}, ${f}[${i}]: ${x[i]} и ${y[i]}`);
  }
  assert.deepEqual(evs(S), evs(P), at + ', события');
}

for (let sc = 0; sc < SCENARIOS; sc++) test('сценарий ' + sc, () => {
  const a = setup(S, sc), b = setup(P, sc);
  for (let t = 0; t < a.N; t++) {
    for (const [T, r] of [[S, a], [P, b]]) { T.EV.length = 0; r.drive?.(t); T.stepWorld(r.cars, 1 / 120); }
    same(a.cars, b.cars, 'шаг ' + t);
  }
});

/* свалка: шесть машин трёх видов, спящая машина, стены, столб, рампа, случайный руль */
for (const seed of [1, 2, 3]) test('свалка ' + seed, () => {
  let r = seed * 7919; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const KIND = ['muscle', 'sedan', 'suv'], cars = [S, P].map(T => {
    T.reset(); T.solid('cyl', 6, 3, .45, .45, 0, 0, 4, 4); T.solid('wedge', -8, -9, 6, 3, .4, 0, 0, 2); T.solid('box', 4, -6, 2, 1, .7, 0, .2, .2);
    for (const [x, z, a, b] of [[0, -20, 24, 1], [0, 20, 24, 1], [-24, 0, 1, 20], [24, 0, 1, 20]]) T.solid('box', x, z, a, b, 0, 0, 1.7, 1.7);
    return Array.from({ length: 7 }, (_, i) => { const c = T.makeCar(KIND[i % 3], i, i === 6 ? [0, 0, 0] : [Math.cos(i) * 15, 0, Math.sin(i) * 14], i + 3, i === 6 ? 0 : 16); c.sim = c.driver = i < 6; c.sturdy = i === 0; return c; });
  });
  let crashes = 0, parts = 0;
  for (let t = 0; t < 120 * 25; t++) {
    if (t % 40 === 0) for (let i = 0; i < 6; i++) { const thr = rnd() < .8 ? 1 : -1, steer = rnd() * 2 - 1, hand = rnd() < .15; for (const l of cars) Object.assign(l[i].in, { thr, steer, hand }); }
    if (t % 600 === 599) for (const l of cars) { l[t % 6].v[0] += 30; for (const c of l) c.health = 1; }   // тяжёлые удары, и моторы не глохнут насовсем
    S.EV.length = P.EV.length = 0; S.stepWorld(cars[0], 1 / 120); P.stepWorld(cars[1], 1 / 120);
    for (const e of S.EV) if (e.t === 'crash') crashes++; else if (e.t === 'part') parts++;
    same(cars[0], cars[1], 'шаг ' + t);
  }
  assert.ok(crashes > 10 && parts > 5, `свалка слишком тихая: ударов ${crashes}, деталей ${parts}`);
});
