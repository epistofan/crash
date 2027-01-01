/* Миллиметраж: засчитывается пролёт впритирку на скорости и без касания */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { stepGraze, clearGraze, gapOf } from '../src/graze.js';
import { race, NEWS, stopRace } from '../src/rules.js';
import { GRAZE } from '../src/config.js';

const DT = 1 / 120, near = (a, b) => assert.ok(Math.abs(a - b) < .02, `${a} вместо ${b}`);
test.afterEach(() => { stopRace(); NEWS.length = 0; });
/* маслкар едет прямо мимо седана, между бортами gap метров; возвращает награды */
function pass(gap, speed, o = {}) {
  S.reset(); clearGraze(); NEWS.length = 0; Object.assign(race, { on: !o.free, held: false, clock: 0, t: 50, pts: 0, grazes: 0, closest: 9 });
  const me = S.makeCar('muscle', 0, [-25, 0, 0], 0, speed), foe = S.makeCar('sedan', 1, [0, o.y || 0, 1.94 + gap], o.yaw || 0, o.foe || 0); me.sim = me.driver = true; foe.sim = foe.driver = !!o.foe;
  let least = 9; const list = []; for (let t = 0; t < (o.time || 3) / DT; t++) { race.clock += DT; if (o.each) o.each(me, foe, race.clock); S.EV.length = 0; S.stepWorld([me, foe], DT); stepGraze(me, [me, foe], DT); least = Math.min(least, gapOf(me, foe)); list.push(...NEWS.filter(n => n.t === 'pop').map(n => n.text)); NEWS.length = 0; }
  return { list, least, me, foe };
}
test('зазор считается между бортами, а не между серединами', () => {
  const a = S.makeCar('muscle', 0, [0, 0, 0]), b = S.makeCar('sedan', 1, [0, 0, 2.24]); near(gapOf(a, b), .3);
  b.p = [6, 0, 0]; near(gapOf(a, b), 6 - 2.46 - 2.64); S.resetCar(b, 0, 4, Math.PI / 2); near(gapOf(a, b), 4 - .97 - 2.64); S.resetCar(b, 6, 4, 0); near(gapOf(a, b), Math.hypot(6 - 5.1, 4 - 1.94));
  S.resetCar(b, 0, 2.24, 0); b.bent = true; for (const n of b.h.skin) if (b.h.shape[n * 3 + 2] < 0) b.d[n * 3 + 2] = .1; near(gapOf(a, b), .4);
});
test('чем ближе, тем больше очков, и одна секунда', () => {
  for (const [gap, pts] of [[.1, 300], [.25, 200], [.42, 100]]) { const { list, least } = pass(gap, 25); near(least, gap); assert.equal(list.length, 1); assert.match(list[0], new RegExp(`^Миллиметраж! \\d+ см \\+${pts} \\+1 с$`)); assert.equal(race.pts, pts); assert.equal(race.t, 50 + GRAZE.time); assert.equal(race.grazes, 1); near(race.closest, least); }
});
test('не считается: далеко, медленно, задел, перепрыгнул, едут рядом', () => {
  assert.deepEqual(pass(.7, 25).list, []); assert.deepEqual(pass(.2, 9, { time: 6 }).list, []); assert.deepEqual(pass(-.1, 25).list, []); assert.deepEqual(pass(.2, 25, { y: 2 }).list, []);
  assert.deepEqual(pass(.2, 25, { foe: 22, time: 6 }).list, []);
});
test('хвостом задел сразу после проезда - не считается', () => {
  const r = pass(.12, 25, { each(me) { if (me.p[0] > 1 && me.p[0] < 4) me.w[1] = 4; } }); assert.ok(r.foe.hitT < 9 || r.foe.sim, 'не задел'); assert.deepEqual(r.list, []);
});
test('встречный соперник годится, вне заезда очков нет', () => {
  assert.equal(pass(.2, 20, { foe: -12 }).list.length, 1); const { list } = pass(.25, 25, { free: true }); assert.match(list[0], /^Миллиметраж! 2\d см \+200$/); assert.equal(race.pts, 0); assert.equal(race.t, 50);
});
test('вокруг одной машины не накрутить', () => {
  let n = 0; const { list } = pass(.2, 25, { time: 9, each(me) { if (me.p[0] > 12) { S.resetCar(me, -12, 0, 0, 25); n++; } } }); assert.ok(n > 5, n); assert.equal(list.length, 1);
});
