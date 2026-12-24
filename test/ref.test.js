/* src/ против C++ оригинала (proto/test/ref.txt). В отличие от пробника падает, если числа уехали */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import S from './src.js';
import { qrot } from '../src/math.js';
import { SCENARIOS, setup } from './scenarios.js';

const R = {}, D = {};
for (const l of fs.readFileSync(new URL('../proto/test/ref.txt', import.meta.url), 'utf8').trim().split('\n')) { const r = l.split(' '); if (r[0] === 'D') D[r[1]] = r.slice(2).map(Number); else R[r.slice(0, 3).join()] = r.slice(3).map(Number); }
const COLS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'up', 'bend', 'health'], TOL = .002, NODE = .0002;       // м и м/с; у пробника не больше .0014 и .0001

for (let sc = 0; sc < SCENARIOS; sc++) test('сценарий ' + sc, () => {
  const { cars, N, drive } = setup(S, sc);
  for (let t = 0; t < N; t++) {
    drive?.(t); S.stepWorld(cars, 1 / 120);
    if (t % 12 === 11) for (const c of cars) {
      let bend = 0; for (let i = 0; i < 252; i += 3) bend += Math.hypot(c.d[i], c.d[i + 1], c.d[i + 2]);
      const r = R[[sc, t, c.id]];
      [...c.p, ...c.v, qrot(c.q, [0, 1, 0])[1], bend, c.health].forEach((v, i) => assert.ok(Math.abs(v - r[i]) <= TOL, `шаг ${t}, машина ${c.id}, ${COLS[i]}: ${v}, а надо ${r[i]}`));
      assert.equal(c.broken >>> 0, r[9], `шаг ${t}: оторванные детали`);
    }
  }
  cars[0].d.forEach((v, i) => assert.ok(Math.abs(v - D[sc][i]) <= NODE, `узел ${i}: ${v}, а надо ${D[sc][i]}`));
});
