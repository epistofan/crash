/* Удар о дерево: серединой машина встаёт, краем её отводит мимо ствола, и часть скорости остаётся. Другие столбы держат как раньше */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { KINDS } from '../src/config.js';
import { buildCity, useMap, TRACKS, FACTORY, TREES, EDGE } from '../src/city.js';
import { solids } from '../src/world.js';

/* off - насколько ствол левее оси машины, доля от полуширины вместе со стволом. Отдаёт долю скорости через полсекунды после удара */
function run(kind, v, off, tree = true) {
  S.reset(); const z = off * (KINDS[kind].half[2] + .3), s = S.solid('cyl', 10, z, .3, .3, 0, 0, 5, 5); s.tree = tree;
  const c = S.makeCar(kind, 0, [5, 0, 0], 0, v, 5); c.sim = c.driver = c.sturdy = true; c.in.thr = .5; let at = -1, t = 0;
  for (; at < 0 || t < at + 60; t++) { S.EV.length = 0; S.stepWorld([c], 1 / 120); if (at < 0 && c.bang > .5) at = t; assert.ok(t < 600 && c.p.every(Number.isFinite), 'не доехала до ствола'); }
  return { keep: Math.hypot(c.v[0], c.v[2]) / v, health: c.health, x: c.p[0], z: c.p[2], c };
}
for (const kind of Object.keys(KINDS)) test('дерево: ' + kind, () => {
  for (const v of [18, 28]) {
    for (const off of [0, .3]) assert.ok(run(kind, v, off).keep < .15, `${v} ${off}: серединой не остановилась`);
    let was = 0;
    for (const off of [.76, .86]) {
      const r = run(kind, v, off), m = run(kind, v, -off); assert.ok(r.keep > .4 && r.keep < .95, `${v} ${off}: осталось ${r.keep}`); assert.ok(r.keep > was); was = r.keep;
      assert.ok(r.x > 10 && r.z < 0, 'не прошла мимо ствола'); assert.ok(r.health < .985 && r.c.d.some(d => Math.abs(d) > .1), `${v} ${off}: удар без следа, здоровье ${r.health}`); assert.ok(Math.abs(m.keep - r.keep) < .15 && m.z > 0, 'слева и справа по-разному');
    }
  }
});
test('лобовой удар о дерево тот же, что о столб, до бита', () => { for (const v of [10, 28]) { const a = run('muscle', v, 0), b = run('muscle', v, 0, false); assert.deepEqual(a.c.p, b.c.p); assert.deepEqual(a.c.d, b.c.d); assert.equal(a.health, b.health); } });
test('обычный столб краем держит, как раньше', () => assert.ok(run('muscle', 28, .7, false).keep < .15));
for (const track of TRACKS) test(track.name + ': помечены все стволы и только они', ctx => {                   // за EDGE лес нарисован, туда не доехать
  ctx.after(() => useMap(FACTORY)); useMap(track.map); S.reset(); buildCity(); const want = TREES.filter(t => t[3] < 3 && !t[4] && Math.max(Math.abs(t[0]), Math.abs(t[1])) < EDGE).map(t => t[0] + ' ' + t[1]).sort();
  assert.ok(want.length > 5); assert.deepEqual(solids.filter(s => s.tree).map(s => s.cx + ' ' + s.cz).sort(), want);
});
