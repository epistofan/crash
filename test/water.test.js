/* Речка и пруд: машина плывёт, тонет и возвращается на дорогу; мост держит, боты объезжают */
import test from 'node:test';
import assert from 'node:assert/strict';
import { clearWorld, ground, soaked } from '../src/world.js';
import { bed, LEVEL } from '../src/water.js';
import { TRACKS, FACTORY, useMap, buildCity, nearestRoad, inWater } from '../src/city.js';
import { buildNav, fits, newWay, route } from '../src/nav.js';
import { makeCar, resetCar } from '../src/car.js';
import { stepWorld } from '../src/step.js';
import { stepRound } from '../src/round.js';
import { makeRivals } from '../src/rivals.js';
import { startRace, race } from '../src/rules.js';
import { fillPeds, freeSpot } from '../src/peds.js';
import { initPosts } from '../src/posts.js';
import { checkMap } from '../src/mapCheck.js';
import { newDoll, startDoll, stepDoll } from '../src/dolls.js';
import { DT, WATER } from '../src/config.js';

const VILLAGE = TRACKS[1].map, { hypot, abs } = Math;
const town = map => { useMap(map); clearWorld(); buildCity(); buildNav(); initPosts(); };
const car = (kind, x, z, yaw, v) => { const c = makeCar(kind, 0, [x, 0, z], yaw, v); c.sim = c.driver = c.sturdy = true; return c; };
test.after(() => town(FACTORY));

test('дно плавно уходит вниз и под мостом есть опора', () => {
  town(VILLAGE); assert.ok(bed(-98, 100) < -3); assert.ok(bed(-20, -146) < -2.2); assert.equal(bed(-20, -120), 0);
  for (let x = -190; x < 190; x += 1) { let last = bed(x, -170); for (let z = -170; z < -120; z += .1) { const y = bed(x, z); assert.ok(abs(y - last) < .14, `обрыв в ${x}, ${z}`); last = y; } }
  assert.ok(ground(-65, -146, 1) > -.05, 'мост'); assert.ok(!soaked(-65, -146) && soaked(-20, -146)); assert.ok(ground(-20, -146, 1) < -2);
  for (let x = -190; x < 190; x += 1) { let low = 0; for (let z = -170; z < -120; z += .25) low = Math.min(low, bed(x, z)); assert.ok(low < -2.2, `мель поперёк речки у x ${x}: ${low}`); }
});
test('машина с ходу влетает в пруд, проплывает и тонет, дно держит', () => {
  for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) {
    town(VILLAGE); const c = car(kind, -98, 126, -Math.PI / 2, 16); let low = 0, afloat = 0, t = 0, fast = 0;
    for (; t < 1400 && !(c.flood > 2.8); t++) { c.in.thr = 1; stepWorld([c], DT); low = Math.min(low, c.p[1]); if (c.wade > 0 && c.p[1] > -1.75) afloat += DT; fast = Math.max(fast, hypot(...c.v)); for (const v of [...c.p, ...c.v, ...c.w]) assert.ok(Number.isFinite(v)); }
    assert.ok(c.flood > 2.8, `${kind} не утонул: ${c.p.map(v => v.toFixed(1))} под водой ${c.under}`); assert.ok(low < -1 && low > -4, kind + ' глубина ' + low); assert.ok(fast < 25, kind + ' подбросило ' + fast);
    for (let i = 0; i < 600; i++) { stepWorld([c], DT); assert.ok(c.p[1] > bed(c.p[0], c.p[2]) - 1.2, `${kind} провалился: ${c.p}`); } console.log(kind, 'на плаву', afloat.toFixed(1), 'с, утонул через', (t * DT).toFixed(1), 'с, лежит на', c.p[1].toFixed(2), 'дно', bed(c.p[0], c.p[2]).toFixed(2));
  }
});
test('с разгона речку можно перелететь или выбраться, по мосту едут сухими', () => {
  town(VILLAGE); const c = car('sedan', -65, -120, -Math.PI / 2, 14); for (let i = 0; i < 480; i++) { c.in.thr = .4; stepWorld([c], DT); assert.ok(!(c.under > 0) && c.p[1] > -.2, 'намок на мосту ' + c.p); } assert.ok(c.p[2] < -160 && c.health === 1);
});
test('на газу речку переезжают или тонут, но у берега не висят, и на узкой тоже', () => {
  const narrow = { ...VILLAGE, items: VILLAGE.items.map(o => o.mat === 'water' ? { ...o, d: 10 } : o) };
  for (const map of [VILLAGE, narrow]) for (const [x, z, yaw] of [[20, -162, Math.PI / 2], [4, -118, -Math.PI / 2], [13, -174, Math.PI / 2]]) for (const kind of ['muscle', 'sedan']) for (const v of [7, 8, 10, 12, 16, 22]) {
    town(map); const c = car(kind, x, z, yaw, v), side = yaw > 0 ? 1 : -1; let t = 0, dry = false;
    for (; t < 1800 && !dry && !(c.flood > WATER.drown); t++) { c.in.thr = 1; stepWorld([c], DT); dry = !(c.under > 0) && (c.p[2] + 146) * side > 9; }
    assert.ok(t < 1800, `${kind} ${v} м/с завис: ${c.p.map(e => e.toFixed(1))}`);
  }
});
test('заезд: игрока вытаскивает на дорогу, утопленный соперник идёт в счёт', () => {
  town(VILLAGE); const me = car('muscle', -98, 100, 0, 0), rivals = makeRivals(2), put = (c, x, z, a, v) => resetCar(c, x, z, a, v), out = [], on = { snapped() { }, fell() { }, splat() { }, again() { }, bang() { }, put, sunk: c => out.push(c), wreck: (c, mine) => out.push([c.name, mine]) };
  const peds = fillPeds([], me.p), g = { me, rivals, fighters: [me, ...rivals], cars: [me, ...rivals], peds, left: 1 }; startRace(me); race.held = false; me.health = .6;
  const r = rivals[0]; resetCar(r, -20, -146, 0); r.by = me; r.byT = race.clock; let t = 0; for (; t < 1500 && out.length < 2; t++) stepRound(g, 0, on);
  assert.ok(out.includes(me), 'игрок не утонул'); assert.ok(!inWater(me.p[0], me.p[2]) && me.p[1] > -.3, 'не на дороге: ' + me.p); assert.ok(me.health > .5 && me.health <= .6 && !(me.flood > 0));
  assert.deepEqual(out.find(Array.isArray), ['Кирпич', true]); assert.equal(race.wrecks, 1); race.on = false;
});
test('боты и зомби в воду не лезут, на дно падает кукла, карта без моста - замечание', () => {
  town(VILLAGE); assert.ok(!fits(-98, 100) && !fits(-20, -146) && fits(-65, -146) && fits(54, -143)); assert.ok(!freeSpot(-98, 100) && freeSpot(-65, -146));
  const w = newWay(); route(w, -20, -130, -20, -160); for (let i = 1; i < w.n; i++) for (let k = 0; k <= 20; k++) { const x = w.x[i - 1] + (w.x[i] - w.x[i - 1]) * k / 20, z = w.z[i - 1] + (w.z[i] - w.z[i - 1]) * k / 20; assert.ok(!soaked(x, z, .5), `маршрут через воду ${x}, ${z}`); }
  const d = startDoll(newDoll(), { x: -98, z: 100, a: 0 }, { v: [0, 0, 0] }, 0, DT); for (let i = 0; i < 900; i++) stepDoll(d, [], DT, () => { }); assert.ok(d.p[7] < -2.5 && d.p[7] > -3.6, 'кукла на ' + d.p[7]);
  assert.deepEqual(checkMap(VILLAGE).list.map(p => p.text), []); assert.ok(checkMap({ ...VILLAGE, items: VILLAGE.items.filter(o => o.k !== 'bridge') }).list.some(p => /под воду/.test(p.text)));
  town(FACTORY); assert.equal(bed(-98, 100), 0); assert.ok(LEVEL < 0);
});
