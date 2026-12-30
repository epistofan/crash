/* Стоп-сигналы: когда горят, где стоят, попадают ли в повтор */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import S from './src.js';
import { KINDS } from '../src/config.js';
import { buildCar } from '../src/carModels.js';
import { TAIL, LAMPS, braking } from '../src/tail.js';
import { PART } from '../src/parts.js';

test('горят, когда тормозят, и не горят на газу, на стоянке и задним ходом', () => {
  const c = v => { const c = S.makeCar('muscle', 0, [0, 0, 0], .7, v); c.driver = true; return c; }, is = (v, i, more) => { const k = c(v); Object.assign(k.in, i); Object.assign(k, more); return braking(k); };
  assert.ok(is(20, { thr: -1 })); assert.ok(is(20, { hand: true })); assert.ok(is(-5, { thr: 1 }), 'газ против заднего хода'); assert.ok(is(20, { brk: 1 }));
  assert.ok(!is(20, { thr: 1 })); assert.ok(!is(20, {})); assert.ok(!is(0, { hand: true }), 'в меню машина на ручнике'); assert.ok(!is(-5, { thr: -1 }), 'задний ход'); assert.ok(!is(20, { thr: -1 }, { health: 0 })); assert.ok(!is(20, { thr: -1 }, { driver: false }));
});
test('у каждой машины ореол стоит ровно на красных фонарях, и других таких кусков нет', () => {
  const C = new THREE.Color(TAIL).toArray(), near = (a, b, e) => Math.abs(a - b) < e;
  for (const kind in KINDS) {
    const hit = new Set, geo = buildCar(kind, 0xc6281c, 0xc6281c, false, 7);
    for (const [name, g] of Object.entries(geo)) {
      const p = g.attributes.position.array, c = g.attributes.color.array;
      for (let i = 0; i < p.length; i += 3) {
        if (!C.every((v, k) => near(v, c[i + k], 1e-5))) continue;
        const k = LAMPS[kind].findIndex(([x, y, z, w, h, part]) => near(p[i], x, .11) && near(p[i + 1], y, h + .06) && near(Math.abs(p[i + 2]), z, w + .09) && name === (part === undefined ? 'body' : 'p' + part));
        assert.ok(k >= 0, `${kind} ${name}: красный кусок без ореола ${[...p.slice(i, i + 3)].map(v => v.toFixed(2))}`); hit.add(k * 2 + (p[i + 2] > 0));
      }
    }
    assert.equal(hit.size, LAMPS[kind].length * 2, kind); assert.ok(LAMPS[kind].every(l => l[5] === undefined || l[5] === PART.BUMP_R));
  }
});
