/* Этап 6: бонусы, повтор, языки */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import S from './src.js';
import { setup, bot, ride, DT } from './ride.js';
import { race, NEWS, stopRace } from '../src/rules.js';
import { bonus, boxes, initBonus, resetBonus, useBonus, TURBO, JUMP, HEAVY, FREEZE } from '../src/bonus.js';
import { replay, clearReplay, record, noteCrash, noteHit, endRecord, startReplay, showReplay, replayLength, hitTime } from '../src/replay.js';
import { offRoad } from '../src/nav.js';
import { BONUS, KINDS, REPLAY } from '../src/config.js';
import { T, text, translated } from '../src/text.js';
import { PAINTS, STRIPES, pack, unpack } from '../src/paint.js';
import { GRID } from '../src/city.js';

const real = Math.random, { hypot, abs, max } = Math;
test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; text.lang = 'ru'; });
/* одна машина на пустой прямой улице a3-b3 */
function alone(kind) { const g = setup(1); initBonus(); resetBonus(g.me); g.rivals.length = 0; g.fighters.length = g.cars.length = 1; g.peds.forEach(p => { p.x = 0; p.z = -130; p.sp = 0; }); g.me.kind = kind; S.resetCar(g.me, -165, 0, 0); g.me.s = KINDS[kind]; g.me.h = g.me.s.hull; stopRace(); return g; }
const go = (g, sec, thr = 1) => ride(g, sec, g => { g.me.in.thr = thr; return thr > 0; });

test('ящики стоят на улицах, всех видов поровну, подбираются и возвращаются', () => {
  const g = alone('muscle'); assert.ok(boxes.length >= 12, boxes.length); for (const b of boxes) { assert.equal(offRoad(b.x, b.z), 0); for (const [x, z] of GRID) assert.ok(hypot(b.x - x, b.z - z) > 20); } for (let k = 0; k < 4; k++) assert.ok(boxes.filter(b => b.kind === k).length >= 3);
  const b = boxes[2]; S.resetCar(g.me, b.x, b.z, 0); go(g, .02, 0); assert.equal(bonus.slot, b.kind); assert.ok(b.off > 0); bonus.slot = -1; go(g, 1, 0); assert.equal(bonus.slot, -1, 'подобран дважды'); S.resetCar(g.me, -165, 0, 0); go(g, BONUS.back, 0); assert.ok(b.off <= 0);
});
test('турбо разгоняет, прыжок поднимает и не убивает, заморозка держит время', () => {
  for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) {
    const speed = use => { const g = alone(kind); go(g, .5, 0); if (use) { bonus.slot = TURBO; assert.equal(useBonus(g.me), TURBO); } go(g, 3); return hypot(...g.me.v); };
    const a = speed(false), b = speed(true); assert.ok(b > a + 6, `${kind}: ${a.toFixed(1)} и ${b.toFixed(1)}`);
    const g = alone(kind); go(g, 1.5); bonus.slot = JUMP; assert.equal(useBonus(g.me), JUMP); let top = 0; ride(g, 3, g => { g.me.in.thr = 0; return false; }, g => { top = max(top, g.me.p[1]); }); assert.ok(top > 1.8 && top < 5, `${kind}: высота ${top}`); assert.ok(g.me.health > .85 && g.me.p[1] < .5, `${kind}: ${g.me.health}`);
  }
  const g = setup(2); initBonus(); resetBonus(g.me); ride(g, 5, bot('stand')); bonus.slot = FREEZE; assert.equal(useBonus(g.me), FREEZE); const t = race.t; race.t = t; ride(g, 3, bot('stand')); assert.ok(race.t >= t, 'время шло'); assert.equal(useBonus(g.me), -1);
});
test('тяжёлая масса: таран отбрасывает сильнее, едет как обычно, потом проходит', () => {
  const ram = big => { const g = alone('muscle'), o = S.makeCar('sedan', 5, [-140, 0, 0], 0); g.cars.push(o); S.resetCar(g.me, -150, 0, 0, 16); g.me.gear = 3; if (big) { bonus.slot = HEAVY; useBonus(g.me); } go(g, .8, 0); return hypot(...o.v); };
  const a = ram(false), b = ram(true); assert.ok(b > a * 1.2, `${a} и ${b}`);
  const g = alone('sedan'); bonus.slot = HEAVY; useBonus(g.me); go(g, 3); const v = hypot(...g.me.v), h = alone('sedan'); go(h, 3); assert.ok(abs(v - hypot(...h.me.v)) < 1.5, 'едет иначе');
  bonus.slot = HEAVY; useBonus(h.me); assert.equal(h.me.s.mass, KINDS.sedan.mass * BONUS.mass); go(h, BONUS.heavy + .1, 0); assert.equal(h.me.s, KINDS.sedan); assert.equal(h.me.h, KINDS.sedan.hull);
});
test('повтор показывает те же места, что были в заезде, и самый сильный удар', () => {
  clearReplay(); const g = setup(3); for (const c of g.cars) Object.assign(c, { pp: [0, 0, 0], pq: [0, 0, 0, 1], pd: new Float64Array(252) });
  const log = []; let n = 0; const junk = [], hit = bang => { noteHit({ at: g.me.p, v: g.me.v, bang, paint: 0 }); noteCrash(bang); };
  ride(g, 14, bot('gates'), (g, t) => { if (race.held) return; if (n % REPLAY.every === 0) log.push(g.cars.flatMap(c => [...c.p, ...c.d.slice(0, 6)])); if (n === 500) hit(9); if (n === 560) hit(12); if (n === 1000) hit(7); record(g, junk); n++; });
  endRecord(); assert.ok(replay.has); startReplay(); assert.ok(replay.on); assert.ok(replayLength() > 3 && replayLength() < 4.3); assert.ok(abs(hitTime() - REPLAY.before) < .1, hitTime());
  const seen = []; replay.t = hitTime(); showReplay(g, junk, h => seen.push(h.bang)); assert.deepEqual(seen, [9, 12]);
  let best = 1e9; for (const f of log) best = Math.min(best, g.cars.reduce((s, c, i) => s + abs(c.pp[0] - f[i * 9]) + abs(c.pp[2] - f[i * 9 + 2]) + abs(c.pd[3] - f[i * 9 + 6]), 0)); assert.ok(best < 1e-3, 'кадра нет в заезде: ' + best);
  for (replay.t = 0; replay.t < replayLength(); replay.t += .013) { const k = showReplay(g, junk, () => { }); assert.ok(k >= 0 && k <= 1); for (const c of g.cars) for (const v of [...c.p, ...c.q]) assert.ok(Number.isFinite(v)); }
  clearReplay(); assert.ok(!replay.has && !replay.on);
});
test('у каждой надписи есть английский вариант с теми же подстановками', () => {
  // редактор карты - служебный, он только на русском
  const dir = new URL('../src/', import.meta.url), keys = new Set(['Комета', 'Волна', 'Зубр', 'Оса', 'Пеликан', 'Лось', 'Барон', ...PAINTS.map(e => e[1]), ...STRIPES.map(e => e[1])]); for (const f of fs.readdirSync(dir)) if (f.endsWith('.js') && !['text.js', 'editor.js', 'kinds.js', 'mapCheck.js', 'mapFile.js', 'compose.js'].includes(f)) { const s = fs.readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); for (const m of s.matchAll(/\bT\('([^']+)'/g)) keys.add(m[1].replace(/\\n/g, '\n')); for (const m of s.matchAll(/(?:name|about|finish\(|how = air \?|\?|:)\s*:?\s*'([^']*[А-Яа-я][^']*)'/g)) if (!m[1].startsWith('Браузер')) keys.add(m[1].replace(/\\n/g, '\n')); }
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'); for (const m of html.matchAll(/data-i>([^<]+)</g)) keys.add(m[1]); for (const m of html.matchAll(/data-l="([^"]+)"/g)) keys.add(m[1]);
  assert.ok(keys.size > 60, keys.size); text.lang = 'en'; for (const k of keys) { assert.ok(translated(k), 'нет перевода: ' + k); assert.ok(!/[А-Яа-я]/.test(T(k)), k); assert.deepEqual((T(k).match(/\{\d\}/g) || []).sort(), (k.match(/\{\d\}/g) || []).sort(), k); }
  assert.equal(T('Круг {0} из {1}', 1, 3), 'Lap 1 of 3'); text.lang = 'ru'; assert.equal(T('Круг {0} из {1}', 1, 3), 'Круг 1 из 3');
});
test('раскраска помнится, а мусор в памяти браузера даёт заводскую', () => {
  const g = { paint: 0x0c6a80, stripe: 0xf6ecd6 }, own = { paint: 0x0c6a80, stripe: 0xf6ecd6, spikes: false, num: 0 };
  for (const [paint] of PAINTS) for (const [stripe] of STRIPES) for (const spikes of [true, false]) for (const num of [0, 1, 10, 99]) assert.deepEqual(unpack(pack({ paint, stripe, spikes, num }), g), { paint, stripe, spikes, num });
  const old = unpack('816768,-,1', { paint: 0x0c6a80, num: 7 }); assert.equal(old.num, 7, 'раскраска до номеров'); for (const n of ['0', '100', '-5', 'x', '1.5', '']) assert.equal(unpack('816768,-,1,' + n, { paint: 0x0c6a80, num: 7 }).num, 7, n);
  for (const s of [null, '', 'x', '1,2,3', ',,', 'null,null,null']) assert.deepEqual(unpack(s, g), own, String(s));
  assert.equal(unpack(null, { paint: 0x2f5f9c }).stripe, null);
});
