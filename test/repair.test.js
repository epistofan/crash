/* Удар, сторона удара, ремонт */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { afterStep, startRepair, stepRepair } from '../src/damage.js';

const DT = 1 / 120, crush = c => { let m = 0; for (let n = 0; n < 252; n += 3) m = Math.max(m, Math.hypot(c.d[n], c.d[n + 1], c.d[n + 2])); return m; };
function wall(kmh) {
  S.reset(); S.solid('box', 34, 0, 1, 7, 0, 0, 3.2, 3.2);
  const c = S.makeCar('muscle', 0, [26, 0, 0], 0, kmh / 3.6); c.sim = c.driver = c.sturdy = true;
  for (let t = 0; t < 180; t++) { S.EV.length = 0; S.stepWorld([c], DT); }
  return c;
}
test('слабый и сильный удары различаются', () => {
  const a = wall(20), b = wall(60), c = wall(110);
  assert.ok(crush(a) < crush(b) && crush(b) < crush(c), [a, b, c].map(crush).join()); assert.ok(a.health > b.health && b.health > c.health);
  assert.equal(a.broken & 4, 0); assert.ok(c.broken & 4, 'на 110 км/ч капот должен отлететь');
});
test('ремонт возвращает форму и детали', () => {
  const c = wall(110); let last = crush(c); assert.ok(last > .4 && c.broken);
  startRepair(c); assert.equal(c.broken, 0);
  for (let t = 0; t < 110; t++) { S.stepWorld([c], DT); stepRepair(c, DT); assert.ok(crush(c) <= last + .02, 'форма должна сходиться плавно'); last = crush(c); }
  assert.equal(crush(c), 0); assert.equal(c.health, 1); assert.equal(c.bent, false); assert.ok(c.toe.every(v => v === 0));
});
test('таран носом бережёт, подставленный бок наказывает', () => {
  const run = nose => {
    S.reset(); const c = S.makeCar('muscle', 0, nose ? [-6, 0, 0] : [0, 0, 0], nose ? 0 : Math.PI / 2, nose ? 18 : 0), o = S.makeCar('muscle', 1, nose ? [0, 0, 0] : [-6, 0, 0], nose ? Math.PI / 2 : 0, nose ? 0 : 18);
    for (const x of [c, o]) x.sim = x.driver = x.sturdy = true; let raw = 1;
    for (let t = 0; t < 100; t++) { S.EV.length = 0; const hp = c.health; S.stepWorld([c, o], DT); raw -= hp - c.health; afterStep(c, hp, DT); }
    return [1 - c.health, 1 - raw];
  };
  const [a, ra] = run(true), [b, rb] = run(false); assert.ok(a < ra * .75, `${a} из ${ra}`); assert.ok(b > rb * 1.2, `${b} из ${rb}`);
});
