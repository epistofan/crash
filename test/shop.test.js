/* Гараж за очки: разбил, потом купил; соперники на любых машинах */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { setup, bot, ride } from './ride.js';
import { shop, state, earn, trophy, buy, packShop, loadShop, lineup } from '../src/shop.js';
import { seatRivals, gridRivals } from '../src/rivals.js';
import { race, NEWS, stopRace } from '../src/rules.js';
import { KINDS, SHOP } from '../src/config.js';
import { money, text } from '../src/text.js';

const real = Math.random, all = Object.keys(KINDS);
test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; text.lang = 'ru'; loadShop(''); });

test('цена есть у каждой машины, кроме первой', () => { for (const k of all) assert.equal(SHOP.price[k] > 0, k !== SHOP.first, k); assert.equal(Object.keys(SHOP.price).length, all.length - 1); });
test('сначала разбить, потом купить, и только если хватает', () => {
  loadShop(''); assert.equal(state('sedan'), 'own'); assert.equal(state('suv'), 'locked'); earn(SHOP.price.suv - 1); assert.ok(!buy('suv'), 'куплена неразбитая');
  assert.ok(trophy('suv')); assert.ok(!trophy('suv'), 'в продаже дважды'); assert.ok(!trophy('sedan')); assert.ok(!buy('suv'), 'не хватало очка'); earn(1); assert.ok(buy('suv')); assert.equal(shop.cash, 0); assert.equal(state('suv'), 'own'); assert.ok(!buy('suv') && !trophy('suv'));
});
test('гараж помнится, мусор в памяти браузера не ломает', () => {
  loadShop('5000;sedan,hatch;suv'); const s = packShop(); loadShop(''); loadShop(s); assert.equal(shop.cash, 5000); assert.deepEqual(['sedan', 'hatch', 'suv', 'van'].map(state), ['own', 'own', 'sale', 'locked']);
  for (const bad of [null, 'x', '-5;;', '1e9;constructor;toString', 'NaN;zzz,,;__proto__', ';;']) { loadShop(bad); assert.equal(shop.cash, 0, bad); assert.deepEqual([...shop.own, ...shop.sale], ['sedan'], bad); }
});
test('в заезде пять разных машин, две из них ещё не разбитые', () => {
  const seen = new Set();
  for (let n = 0; n < 300; n++) { loadShop(n % 2 ? '' : '0;' + all.slice(0, 5) + ';' + all.slice(5, 9)); const l = lineup(5, true); assert.equal(new Set(l).size, 5); assert.ok(l.filter(k => state(k) === 'locked').length >= 2, l.join()); l.forEach(k => seen.add(k)); }
  assert.equal(seen.size, all.length); loadShop('0;' + all.slice(2)); assert.ok(lineup(5, true).includes(all[0])); loadShop('0;' + all); assert.equal(new Set(lineup(5, true)).size, 5); assert.equal(new Set(lineup(5, false)).size, 5);
});
test('12 500 и 12,500', () => { assert.equal(money(12500), '12\u00a0500'); assert.equal(money(999), '999'); text.lang = 'en'; assert.equal(money(1234567), '1,234,567'); });
/* каждый кузов доезжает до конца заезда под управлением соперника */
for (const [i, kinds] of [['hatch', 'van', 'loaf', 'buggy', 'retro'], ['rod', 'wedge', 'pickup', 'baron', 'suv']].entries()) test('соперники ездят на ' + kinds.join(', '), () => {
  const g = setup(i + 1), way = g.rivals.map(() => 0), idle = g.rivals.map(() => 0); seatRivals(g.rivals, kinds); gridRivals(g.rivals, (c, x, z, yaw) => S.resetCar(c, x, z, yaw)); g.rivals.forEach((c, k) => assert.equal(c.s, KINDS[kinds[k]]));
  const r = ride(g, 420, bot('gates'), g => g.rivals.forEach((c, k) => { if (c.health > 0) { way[k] += Math.hypot(...c.v) / 120; idle[k] = Math.max(idle[k], c.ai.idle); } }));
  assert.ok(r.end, 'не кончился'); g.rivals.forEach((c, k) => { assert.ok(way[k] > 100, `${c.kind}: ${way[k]} м`); assert.ok(idle[k] < 25, `${c.kind} застрял: ${idle[k]}`); });
});
