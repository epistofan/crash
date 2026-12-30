/* Площадка: машина не проваливается, не взлетает от стыков, переживает пять минут езды */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildYard, YARD, START } from './yard.js';
import { qrot } from '../src/math.js';

const DT = 1 / 120;
function car(kind, x, z, yaw, v) { S.reset(); buildYard(); const c = S.makeCar(kind, 0, [x, 0, z], yaw, v); c.sim = c.driver = c.sturdy = true; return c; }

for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) for (const v of [4, 8, 12]) test(`эстакада: ${kind}, ${v} м/с`, () => {
  const c = car(kind, -50, -18, 0, v); let top = 0, up = 1, low = 9, vy = 0;
  for (let t = 0; t < 120 * 14 && c.p[0] < -2; t++) {
    c.in.thr = Math.hypot(...c.v) < v ? .5 : 0; S.stepWorld([c], DT);
    const g = S.ground(c.p[0], c.p[2], 9); top = Math.max(top, c.p[1]); low = Math.min(low, c.p[1] - g); up = Math.min(up, qrot(c.q, [0, 1, 0])[1]); vy = Math.max(vy, c.v[1]);
  }
  const info = `верх ${top.toFixed(2)}, низ ${low.toFixed(2)}, наклон ${up.toFixed(2)}, vy ${vy.toFixed(2)}, x ${c.p[0].toFixed(1)}`;
  assert.ok(c.p[0] >= -2, 'не проехала: ' + info);
  assert.ok(low > -.35, 'провалилась: ' + info);
  assert.ok(top < 1.5 + v * v / 144 * .7 + .25 && up > .85 && vy < v * .25 + .6, 'подбросило: ' + info);
});

test('низкая ступенька не останавливает', () => {
  const c = car('muscle', -50, 14, 0, 9);
  for (let t = 0; t < 120 * 6 && c.p[0] < -20; t++) { c.in.thr = .4; S.stepWorld([c], DT); assert.ok(c.p[1] < .9 && c.p[1] > -.2, 'высота ' + c.p[1]); }
  assert.ok(c.p[0] >= -20); assert.ok(c.health > .95, 'здоровье ' + c.health);
});

/* водитель гоняет по случайным точкам, упёрся - сдаёт назад */
for (const seed of [1, 2, 3, 4]) test('пять минут езды ' + seed, () => {
  let r = seed * 7919; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, c = car('muscle', ...START, 0);
  let km = 0, goal = [30, 10], till = 0, stuck = 0, back = 0, air = 0, high = 0;
  for (let t = 0; t < 120 * 300; t++) {
    const dx = goal[0] - c.p[0], dz = goal[1] - c.p[2], v = Math.hypot(...c.v), f = qrot(c.q, [1, 0, 0]);
    if (t > till || Math.hypot(dx, dz) < 5) { goal = [rnd() * 100 - 50, rnd() * 66 - 33]; till = t + 120 * 12; }
    let err = Math.atan2(dz, dx) - Math.atan2(f[2], f[0]); err -= Math.round(err / 6.283185) * 6.283185;
    stuck = v < 1 ? stuck + 1 : 0; if (stuck > 100 && back <= 0) back = 150;
    Object.assign(c.in, { thr: back > 0 ? -1 : 1, steer: Math.max(-1, Math.min(1, err * 2)) * (back-- > 0 ? -1 : 1), hand: Math.abs(err) > 1.2 && v > 9 });
    if (c.health <= 0) S.resetCar(c, ...START);
    S.stepWorld([c], DT); km += v * DT / 1000;
    air = c.contact.some(Boolean) ? 0 : air + 1; high = Math.max(high, c.p[1]);
    if (!(c.p[1] > -1 && Math.abs(c.p[0]) < YARD.x + 1 && Math.abs(c.p[2]) < YARD.z + 1)) assert.fail(`шаг ${t}: машина в ${c.p.map(v => v.toFixed(1))}`);
    assert.ok(air < 120 * 6, `шаг ${t}: шесть секунд без опоры, ${c.p.map(v => v.toFixed(1))}`);
  }
  assert.ok(high < 6, 'взлетела на ' + high.toFixed(1)); assert.ok(km > 2, 'проехала всего ' + km.toFixed(2));
});

/* «Батон» высокий: короткий поворот, змейку и ручник держит, от долгого поворота до упора ложится на бок и потом сам встаёт на колёса */
test('батон: валится только в долгом повороте до упора и поднимается', () => {
  const drive = (v, steer, hand = () => false) => { S.reset(); const c = S.makeCar('loaf', 0, [0, 0, 0], 0, v); c.sim = c.driver = c.sturdy = true; let low = 1; for (let t = 0; t < 120 * 12; t++) { const s = t < 480 ? steer(t) : 0; Object.assign(c.in, { thr: t < 480 && low > .3 ? .6 : 0, steer: s, hand: hand(t) }); S.stepWorld([c], DT); low = Math.min(low, qrot(c.q, [0, 1, 0])[1]); } return [low, qrot(c.q, [0, 1, 0])[1], c.health]; };
  for (const v of [8, 12, 16, 20, 25, 30]) { assert.ok(drive(v, t => t < 120 ? 1 : 0)[0] > .8, 'короткий поворот ' + v); assert.ok(drive(v, t => t / 60 & 1 ? 1 : -1)[0] > .8, 'змейка ' + v); assert.ok(drive(v, t => t < 180 ? 1 : 0, t => t < 180)[0] > .8, 'ручник ' + v); }
  const fell = [12, 14, 16, 18, 20].map(v => drive(v, () => 1)).filter(r => r[0] < .3); assert.ok(fell.length >= 3, 'падал раз: ' + fell.length); for (const [, end, health] of fell) { assert.ok(end > .9, 'не встал: ' + end); assert.ok(health > .5, 'здоровье ' + health); }
});

/* «Блоха»: с того же трамплина летит дальше всех и приземляется на колёса, зато об стену бьётся сильнее всех */
test('блоха: прыгает дальше остальных, брони меньше', () => {
  const one = (kind, z, v) => { const c = S.makeCar(kind, 0, [z, 0, 0], 0, v); c.sim = c.driver = c.sturdy = true; return c; }, KIND = ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf'];
  const jump = (kind, v) => { S.reset(); S.solid('wedge', 20, 0, 6, 4, 0, 0, 0, 2.2); const c = one(kind, 4, v); let far = 0, from = null, up = 1; for (let t = 0; t < 120 * 6; t++) { S.stepWorld([c], DT); if (c.contact.some(Boolean)) from = null; else { from ??= c.p[0]; far = Math.max(far, c.p[0] - from); } up = Math.min(up, qrot(c.q, [0, 1, 0])[1]); } return [far, up, c.health]; };
  const wall = kind => { S.reset(); S.solid('box', 12, 0, 1, 8, 0, 0, 3, 3); const c = one(kind, 0, 16); for (let t = 0; t < 240; t++) S.stepWorld([c], DT); return c.health; };
  for (const v of [18, 25]) { const [far, up, health] = jump('buggy', v); assert.ok(up > .75 && health > .95, `${v}: наклон ${up}, здоровье ${health}`); for (const k of KIND) assert.ok(far > jump(k, v)[0] * 1.1, `${v}: ${k} летит не хуже`); }
  for (const k of KIND) assert.ok(wall('buggy') < wall(k) - .05, k + ' бьётся так же');
});

/* подписи в гараже не врут: «Лихач» первый на разгоне и сильнее всех виляет задом, «Плёс» самый ленивый и крепкий, у «Стрижа» выше всех скорость */
test('лихач рвёт с места и виляет, плёс медленный и крепкий, стриж быстрее всех на прямой', () => {
  const KIND = ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron'], one = (kind, v) => { S.reset(); const c = S.makeCar(kind, 0, [0, 0, 0], 0, v); c.sim = c.driver = c.sturdy = true; return c; };
  const best = (f, k, low) => { const m = Object.fromEntries(KIND.map(q => [q, f(q)])); for (const q of KIND) if (q !== k) assert.ok(low ? m[k] < m[q] : m[k] > m[q], `${k} ${m[k]}, а ${q} ${m[q]}`); };
  const to100 = kind => { const c = one(kind, 0); let t = 0; for (; t < 2400 && Math.hypot(...c.v) < 27.8; t++) { c.in.thr = 1; S.stepWorld([c], DT); } return t * DT; };
  const slide = kind => { const c = one(kind, 14); let most = 0; for (let t = 0; t < 360; t++) { c.in.thr = 1; c.in.steer = t < 90 ? 1 : 0; S.stepWorld([c], DT); const f = qrot(c.q, [1, 0, 0]); let a = Math.atan2(c.v[2], c.v[0]) - Math.atan2(f[2], f[0]); a -= Math.round(a / 6.283185) * 6.283185; most = Math.max(most, Math.abs(a)); if (t === 359) assert.ok(Math.abs(a) < .15, kind + ' не вышел из заноса'); } return most; };
  const wall = kind => { S.reset(); S.solid('box', 12, 0, 1, 8, 0, 0, 3, 3); const c = S.makeCar(kind, 0, [0, 0, 0], 0, 16); c.sim = c.driver = c.sturdy = true; for (let t = 0; t < 240; t++) S.stepWorld([c], DT); return c.health; };
  const flat = kind => { const c = one(kind, 45); for (let t = 0; t < 3600; t++) { c.in.thr = 1; S.stepWorld([c], DT); } return Math.hypot(...c.v); };
  best(flat, 'wedge', false);
  best(to100, 'rod', true); best(to100, 'retro', false); best(slide, 'rod', false); best(wall, 'retro', false);
});
