/* Соперники: маршруты, целые заезды от решётки до экрана результатов, три победы, выезд из тупиков */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { setup, bot, ride, seeded, DT } from './ride.js';
import { EDGE, START, GRID, TRACKS, FACTORY, useMap } from '../src/city.js';
import { COURSE, RIVAL, RACE } from '../src/config.js';
import { newWay, route, fits, straight, offRoad } from '../src/nav.js';
import { race, NEWS, stopRace } from '../src/rules.js';
import { seen } from '../src/rivals.js';
import { afterStep, EV } from '../src/damage.js';

const real = Math.random, { hypot, abs, max } = Math;
test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; });

test('маршрут есть отовсюду и не ведёт сквозь дома', () => {
  setup(1); const w = newWay(), r = seeded(3), rnd = () => r() * 372 - 186, spot = () => { for (;;) { const x = rnd(), z = rnd(); if (fits(x, z)) return [x, z]; } };
  for (const [x, z] of COURSE.gates) assert.equal(offRoad(x, z), 0, `чекпоинт не на улице: ${x}, ${z}`);
  let legs = 0, bad = 0;
  for (let k = 0; k < 2000; k++) {
    const a = spot(), b = spot(); assert.ok(offRoad(...a) >= 0, 'нет выезда ' + a); route(w, ...a, ...b, 1, 0, k % 5); let [x, z] = a; assert.ok(hypot(w.x[w.n - 1] - b[0], w.z[w.n - 1] - b[1]) < .1);
    for (let i = 0; i < w.n; i++) { legs++; if (!straight(x, z, w.x[i], w.z[i])) { bad++; let deep = 0; for (let t = 0; t < 1; t += .05) deep += !fits(x + (w.x[i] - x) * t, z + (w.z[i] - z) * t); assert.ok(deep < 14 || hypot(w.x[i] - x, w.z[i] - z) < 4, `сквозь дом: ${x} ${z} к ${w.x[i]} ${w.z[i]}`); } x = w.x[i]; z = w.z[i]; }
  }
  assert.ok(bad / legs < .03, `задевает углы: ${bad} из ${legs}`);
});

test('решётка: все стоят до сигнала, срываются вместе и сразу сталкиваются', () => {
  let hits = 0;
  for (const seed of [1, 2, 3, 4]) {
    const g = setup(seed), slots = GRID.filter(q => q !== START); let first = 0, early = 0; const away = g.rivals.map(() => 0);          // away - как далеко от своего места отъезжал, м
    ride(g, RACE.count + 10, bot('gates'), (g, t) => {
      g.rivals.forEach((c, k) => { away[k] = Math.max(away[k], hypot(c.p[0] - slots[k][0], c.p[2] - slots[k][1])); });
      if (race.held) g.rivals.forEach((c, k) => assert.ok(hypot(c.p[0] - slots[k][0], c.p[2] - slots[k][1]) < .2 && c.health === 1));
      else for (const e of EV) if (e.t === 'crash' && e.foe && e.c.id < e.foe.id) { early++; first ||= t * DT - RACE.count; }
    });
    assert.ok(first > 0 && first < 4, 'первое столкновение через ' + first); hits += early; g.rivals.forEach((c, k) => assert.ok(away[k] > 15, c.name + ' не уехал'));
  }
  assert.ok(hits >= 12, 'столкновений за 10 с: ' + hits / 4);
});

/* заезд до экрана результатов. Каждый, кто на ходу, обязан выбираться из тупика */
function whole(seed, kind, limit) {
  const g = setup(seed), way = g.fighters.map(() => 0); let shut = 0, worst = 0, name = '';
  const r = ride(g, limit, bot(kind), (g, t) => {
    g.fighters.forEach((c, i) => { way[i] += hypot(...c.v) * DT; if (!(c.p[1] > -4 && c.p[1] < 14 && abs(c.p[0]) < EDGE + 1 && abs(c.p[2]) < EDGE + 1)) assert.fail(`${c.name}: ${c.p}`); });
    for (const c of g.rivals) if (c.health > 0 && c.ai.idle > worst) { worst = c.ai.idle; name = `${c.name} ${c.p.map(v => v | 0)}`; }
  });
  console.log(`${kind} ${seed}: ${r.end}, ${r.t | 0} с, очки ${race.pts}, круг ${race.lap}, выбыли ${g.wrecks.map(w => w[0] + (w[1] ? ' от игрока' : '')).join(', ') || 'никто'}, возвратов на трассу ${g.moved.length}, дольше всех на месте ${worst.toFixed(0)} с`);
  assert.ok(worst < 25, `застрял: ${name}, ${worst.toFixed(0)} с`); g.rivals.forEach((c, i) => { if (c.health > 0) assert.ok(way[i + 1] / r.t > 4, `${c.name} едва ездит: ${way[i + 1] / r.t} м/с`); });
  return { ...r, g };
}
for (const seed of [1, 2, 3, 4]) test('заезд по чекпоинтам ' + seed, () => { const { end } = whole(seed, 'gates', 420); assert.ok(['Все чекпоинты пройдены!', 'Время вышло', 'Все соперники в хлам!'].includes(end), end); if (end === 'Все чекпоинты пройдены!') assert.equal(race.lap, COURSE.laps); });
for (const seed of [1, 2]) test('заезд в драке ' + seed, () => { const { end } = whole(seed, 'fight', 420); assert.ok(end, 'не кончился'); });

test('победа: все соперники в хлам, за своих дают секунды', () => {
  const g = setup(5); let end = null, was = 0; const news = []; ride(g, 6, bot('stand')); was = race.t;
  g.rivals.forEach((c, k) => { c.health = 0; c.by = k ? g.me : null; c.byT = race.clock; }); ({ end } = ride(g, 1, bot('stand'), () => news.push(...NEWS)));
  assert.equal(end, 'Все соперники в хлам!'); assert.equal(race.wrecks, 4); assert.ok(abs(race.t - was - 4 * RIVAL.wreckTime) < .1); assert.ok(race.pts >= RIVAL.win + 4 * RIVAL.wreckPts); assert.ok(news.some(n => n.text === 'Кирпич выбыл') && news.some(n => n.text?.startsWith('Мамонт разбит!'))); assert.ok(g.rivals.every(c => !c.driver));
});
test('победа по чекпоинтам: только по порядку и нужное число кругов', () => {
  const g = setup(6); ride(g, 5, bot('stand')); const go = ([x, z]) => { S.resetCar(g.me, x, z, 0); return ride(g, .02, bot('stand')).end; };
  go(COURSE.gates[3]); assert.equal(race.gate, 0, 'не по порядку'); let end = null;
  for (let l = 0; l < COURSE.laps; l++) for (const p of COURSE.gates) { assert.equal(end, null); end = go(p); }
  assert.equal(end, 'Все чекпоинты пройдены!');
});
test('броня по стороне удара, ремонт в отступлении, возврат на трассу только без свидетелей', () => {
  const g = setup(7), foe = g.rivals[0], shot = (c, nose, other) => { EV.length = 0; EV.push({ t: 'crash', c, foe: other, away: [nose ? -1 : 1, 0, 0], bang: 9 }); c.q = [0, 0, 0, 1]; c.health = .9; c.armT = 0; afterStep(c, 1, DT); return 1 - c.health; };
  assert.ok(abs(shot(foe, true, g.me) - .1) < 1e-9); assert.ok(abs(shot(foe, false, g.me) - .36) < 1e-9); assert.ok(shot(foe, true, null) < .02); assert.ok(abs(shot(g.me, true, foe) - .045) < 1e-9); assert.ok(abs(shot(g.me, false, foe) - .16) < 1e-9); EV.length = 0; foe.health = g.me.health = 1; foe.armT = g.me.armT = 0;
  // почти убитый бросает драку и едет чиниться; в пути его могут добить, это честно, поэтому смотрим несколько заездов
  let mended = 0; const log = [];
  for (const seed of [7, 8, 9, 10, 11]) {
    const q = setup(seed), f = q.rivals[0]; ride(q, 8, bot('stand')); f.health = .15; let fled = false, fixed = false, n = 0, atOnce = false;    // решает он раз в 4 шага: добитый раньше отступить не мог
    ride(q, 30, bot('stand'), () => { atOnce ||= n++ < 4 && f.health <= 0; fled ||= f.ai.job === 'flee'; fixed ||= f.ai.repairs === 0 && f.health > .95; }); assert.ok(fled || atOnce, 'не отступил ' + seed); log.push(`${seed}: ${fixed ? 'починился' : f.health <= 0 ? 'добили в пути' : 'не доехал, ' + f.ai.mode}`); assert.ok(fixed || f.health <= 0, log.join(', ')); mended += fixed;
  }
  assert.ok(mended >= 3, log.join(', '));
  // лежит на крыше: пока игрок смотрит, остаётся, отвернулся - возвращается на улицу
  const h = setup(8), c = h.rivals[1]; ride(h, 7, bot('stand')); h.cars.length = 0; h.cars.push(h.me, c); h.rivals.length = 0; h.rivals.push(c); h.fighters.length = 0; h.fighters.push(h.me, c);
  const pin = look => ride(h, 14, g => { g.me.look = look; if (!h.moved.length) { S.resetCar(c, -60, 0, 0); c.q = [1, 0, 0, 0]; c.p[1] = 1.4; c.health = .6; } S.resetCar(g.me, -110, 0, 0); return false; });
  pin(0); assert.equal(h.moved.length, 0, 'вернулся на глазах'); assert.ok(seen(h.me, -60, 0)); pin(Math.PI); assert.equal(h.moved.length, 1); assert.ok(c.health < .61 || c.ai.repairs === 0, 'возврат лечит');
});
/* в конце файла: общий счётчик хода соперников сдвигается, и заезды выше пошли бы иначе */
/* бот изредка застревает в драке и не укладывается в таймер, на любой карте, поэтому смотрим три заезда */
test('село: заезды по чекпоинтам', ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[1].map); const ends = [1, 2, 3].map(seed => { const { end } = whole(seed, 'gates', 480); if (end === 'Все чекпоинты пройдены!') assert.equal(race.lap, COURSE.laps); return end; }); assert.ok(ends.every(Boolean), ends.join()); assert.ok(ends.filter(e => e === 'Все чекпоинты пройдены!').length >= 2, ends.join()); });
test('село: заезд в драке', ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[1].map); assert.ok(whole(1, 'fight', 420).end, 'не кончился'); });
/* завод: круг проходит цех дважды, вдоль и поперёк */
for (const seed of [1, 2]) test('завод: заезд по чекпоинтам ' + seed, ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[2].map); const { end } = whole(seed, 'gates', 600); assert.equal(end, 'Все чекпоинты пройдены!'); assert.equal(race.lap, COURSE.laps); });
test('завод: заезд в драке', ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[2].map); assert.ok(whole(1, 'fight', 600).end, 'не кончился'); });
/* кооператив: ящики на дороге и ларьки у обочин соперники сносят, а не застревают в них */
for (const seed of [1, 2]) test('кооператив: заезд по чекпоинтам ' + seed, ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[3].map); const { end } = whole(seed, 'gates', 600); assert.equal(end, 'Все чекпоинты пройдены!'); assert.equal(race.lap, COURSE.laps); });
test('кооператив: заезд в драке', ctx => { ctx.after(() => useMap(FACTORY)); useMap(TRACKS[3].map); assert.ok(whole(1, 'fight', 600).end, 'не кончился'); });
