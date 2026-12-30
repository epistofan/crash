/* Бочки: где стоят, взрыв от удара, цепочка, зомби, соперники, сброс */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { setup, ride, bot, DT } from './ride.js';
import { solids, cellAt, clearPart } from '../src/world.js';
import { BARREL, RACE, SMASH } from '../src/config.js';
import { barrels, posts, booths, benches, standPosts, nameOf } from '../src/posts.js';
import { race, NEWS, stopRace, smashed } from '../src/rules.js';
import { text } from '../src/text.js';
import { stepRound } from '../src/round.js';
import { qrot } from '../src/math.js';

const real = Math.random, { hypot, cos, sin } = Math, at = b => solids[b.id];
test.afterEach(() => { Math.random = real; stopRace(); NEWS.length = 0; });
/* идёт заезд, на улицах только игрок и названные машины, зомби убраны */
function scene(seed, foes = 0) {
  const g = setup(seed); ride(g, RACE.count + .1, bot('stand')); g.rivals.length = foes; g.fighters.length = foes + 1; g.cars.length = foes + 1; for (const p of g.peds) { p.x = 180; p.z = 180; p.state = 'walk'; } g.log = []; g.on.bang = (b, by) => g.log.push([b, by]); return g;
}
const run = (g, seconds, each = () => { }) => { for (let t = 0; t < seconds * 120; t++) { each(t); stepRound(g, false, g.on); NEWS.length = 0; } };
const alone = () => barrels.filter(b => barrels.every(o => o === b || hypot(at(o).cx - at(b).cx, at(o).cz - at(b).cz) > BARREL.radius)), group = () => barrels.filter(b => barrels.filter(o => hypot(at(o).cx - at(b).cx, at(o).cz - at(b).cz) < 1).length === 3);

/* откуда бочку можно сбить с ходу: 7 м разгона до неё и 30 м свободных после; null - места нет */
function runway(b, from) {
  const s = at(b), near = solids.filter(o => o !== s && o.y0 < 2 && hypot(o.cx - s.cx, o.cz - s.cz) < 34 + hypot(o.hx, o.hz)), hits = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz, r = 2.2; return o.t === 'cyl' ? hypot(dx, dz) < o.hx + r : Math.abs(dx * o.cs + dz * o.sn) < o.hx + r && Math.abs(dz * o.cs - dx * o.sn) < o.hz + r; };
  for (let k = 0; k < 42; k++) { const a = from + k * .15; let ok = true; for (let t = -7; ok && t <= 30; t++) ok = !near.some(o => hits(o, s.cx + cos(a) * t, s.cz + sin(a) * t)); if (ok) return a; }
  return null;
}
test('бочки раскиданы по всей карте и ничего не задевают', () => {
  setup(1); assert.ok(barrels.length > 80, barrels.length); for (const sx of [-1, 1]) for (const sz of [-1, 1]) assert.ok(barrels.filter(b => at(b).cx * sx > 0 && at(b).cz * sz > 0).length > 12);
  assert.ok(alone().length > 5 && group().length > 20);
  for (const b of barrels) { const s = at(b); for (const id of cellAt(s.cx, s.cz)) { const o = solids[id]; if (o !== s && !o.barrel && o.t === 'box' && o.y0 < 1) { const u = (s.cx - o.cx) * o.cs + (s.cz - o.cz) * o.sn, v = (s.cz - o.cz) * o.cs - (s.cx - o.cx) * o.sn; assert.ok(Math.abs(u) > o.hx + s.hx || Math.abs(v) > o.hz + s.hx, `в стене ${s.cx} ${s.cz}`); } } }
});
test('удар с ходу взрывает: машина цела, подброшена и чаще всего не на крыше; шагом бочка держит', () => {
  let over = 0, n = 0; const g = scene(2);
  for (const b of alone().filter(b => runway(b, 0) !== null).slice(0, 6)) for (const v of [8, 20, 40]) for (const side of [0, .9]) {
    standPosts(); g.log.length = 0; const s = at(b); const a = runway(b, n * 1.1), x = cos(a), z = sin(a); S.resetCar(g.me, s.cx - x * 4 - z * side, s.cz - z * 4 + x * side, a, v); let top = 0;
    run(g, .3, () => { g.me.in.thr = 0; top = Math.max(top, g.me.p[1]); }); const i = `${v} м/с, ${side}: высота ${top.toFixed(2)}, здоровье ${g.me.health.toFixed(2)}`;
    assert.equal(g.log.filter(q => q[0] === b).length, 1, i); assert.equal(g.log[0][1], g.me); assert.ok(b.down && !cellAt(s.cx, s.cz).includes(b.id)); assert.ok(g.me.health > .4 && g.me.health < 1 && top > .15 && top < 4 && g.me.p.every(Number.isFinite), i);
    run(g, 2, () => { g.me.in.thr = 0; g.me.in.brk = 1; }); n++; if (qrot(g.me.q, [0, 1, 0])[1] < .3) over++;
  }
  console.log('перевернулась', over, 'из', n); assert.ok(over <= n * .2, `перевернулась ${over} из ${n}`);
  standPosts(); g.log.length = 0; const s = at(alone()[0]); S.resetCar(g.me, s.cx - 4, s.cz, 0, 2); run(g, 2); assert.equal(g.log.length, 0); assert.ok(cellAt(s.cx, s.cz).includes(alone()[0].id));
  run(g, 2, () => { g.me.in.thr = .5; }); assert.equal(g.log.length, 1, 'давит с газом, а бочка держит');
});
test('соседние бочки рвутся по очереди, фонарь рядом падает, сброс всё возвращает', () => {
  const g = scene(3), b = group()[0], s = at(b), when = []; let t = 0; g.on.bang = q => when.push([q, t]); S.resetCar(g.me, s.cx - 3.2, s.cz, 0, 12); run(g, 1.5, k => { t = k; });
  assert.ok(when.length >= 3); assert.equal(new Set(when.map(w => w[0])).size, when.length); assert.ok(when.at(-1)[1] - when[0][1] >= BARREL.fuse[0] * 110, 'рванули разом');
  let fell = 0; for (const p of posts) { const q = barrels.find(o => hypot(at(o).cx - p.a[0], at(o).cz - p.a[2]) < BARREL.radius * BARREL.fell - .1); if (!q || p.down) continue; q.fuse = 0; q.by = g.me; run(g, .1); fell += p.down; } assert.ok(fell > 5, 'фонарей ' + fell);
  assert.ok(barrels.some(o => o.down)); console.log('фонарей упало от бочек', fell); standPosts(); assert.ok(barrels.every(o => !o.down && o.fuse < 0 && cellAt(at(o).cx, at(o).cz).includes(o.id)) && posts.every(p => !p.down));
});
test('зомби от своей бочки идут в счёт, от чужой нет, за стеной целы', () => {
  for (const mine of [true, false]) {
    const g = scene(4, 1), b = alone()[0], s = at(b); S.resetCar(g.me, s.cx + 40, s.cz, 0); S.resetCar(g.rivals[0], s.cx + 60, s.cz, 0); g.peds.slice(0, 6).forEach((p, i) => { p.x = s.cx + cos(i) * 3; p.z = s.cz + sin(i) * 3; p.state = 'walk'; }); g.peds[6].x = s.cx + BARREL.radius + 2; g.peds[6].z = s.cz;
    const k = race.kills; b.fuse = 0; b.by = mine ? g.me : g.rivals[0]; run(g, .05); const down = g.peds.slice(0, 6).filter(p => p.state === 'doll').length; assert.ok(down >= 3, 'упало ' + down); assert.equal(race.kills - k, mine ? down : 0); assert.equal(g.peds[6].state, 'walk'); run(g, 3); for (const p of g.peds) if (p.doll) assert.ok(p.doll.p.every(Number.isFinite));
  }
});
test('бочкой можно добить соперника, и он засчитан игроку', () => {
  const g = scene(5, 2), b = alone()[1], s = at(b), foe = g.rivals[0]; S.resetCar(g.me, s.cx + 60, s.cz, 0); S.resetCar(g.rivals[1], 170, 170, 0); S.resetCar(foe, s.cx - 2.7, s.cz, Math.PI / 2); foe.health = .3; b.fuse = 0; b.by = g.me; const w = race.wrecks; run(g, .1); assert.equal(foe.health, 0); assert.equal(race.wrecks, w + 1);
});
test('за снесённое игроком дают секунды и очки, за чужое и вне заезда нет', () => {
  const g = scene(6, 1), foe = g.rivals[0], far = () => { S.resetCar(g.me, 170, 170, 0); S.resetCar(foe, 170, -170, 0); };
  const gain = f => { const t = race.t + race.clock, p = race.pts; f(); return [Math.round((race.t + race.clock - t) * 1000) / 1000 + 0, race.pts - p]; }, ram = (c, id, v = 12) => { const s = solids[id]; far(); S.resetCar(c, s.cx - 3.5, s.cz, 0, v); run(g, .25, () => { c.in.thr = 0; }); };
  const calm = p => barrels.every(b => hypot(at(b).cx - solids[p.id].cx, at(b).cz - solids[p.id].cz) > 14), lone = p => calm(p) && posts.every(q => q === p || hypot(solids[q.id].cx - solids[p.id].cx, solids[q.id].cz - solids[p.id].cz) > 9);
  const post = posts.find(p => p.pole === 'lamp' && lone(p)), booth = booths.find(lone); assert.ok(post && booth);
  assert.deepEqual(gain(() => ram(g.me, post.id)), [SMASH.post.time, SMASH.post.pts]); assert.ok(post.down);
  assert.deepEqual(gain(() => ram(g.me, post.id)), [0, 0], 'второй раз за тот же столб');
  assert.deepEqual(gain(() => ram(g.me, booth.id)), [SMASH.booth.time, SMASH.booth.pts]); assert.ok(booth.down);
  standPosts(); assert.deepEqual(gain(() => ram(foe, post.id)), [0, 0], 'снёс соперник'); assert.ok(post.down);
  for (const mine of [true, false]) {                                                                          // взрыв цепочкой: платят за всё, что упало от бочки игрока
    standPosts(); far(); const b = group()[0]; b.fuse = 0; b.by = mine ? g.me : foe; const got = gain(() => run(g, 2)), n = a => a.filter(p => p.down).length, sum = k => posts.reduce((a, p) => a + (p.down ? SMASH[nameOf(p)][k] : 0), 0) + n(booths) * SMASH.booth[k] + n(benches) * SMASH.bench[k] + n(barrels) * SMASH.barrel[k];
    assert.ok(n(barrels) >= 3); assert.deepEqual(got, mine ? [sum('time'), sum('pts')] : [0, 0]);
  }
  standPosts(); race.on = false; assert.deepEqual(gain(() => ram(g.me, post.id)).at(1), 0); assert.ok(post.down);
});
test('надпись о снесённом: подряд одной суммой, зомби не затирает', () => {
  scene(7); NEWS.length = 0; const last = () => NEWS.at(-1)?.text; race.last = -9; smashed('post'); assert.equal(last(), 'Столб: +50 +0,5 с'); smashed('booth'); assert.equal(last(), 'Погром: +250 +2,5 с');
  race.clock += SMASH.group + .1; smashed('barrel'); assert.equal(last(), 'Бочка: +50'); NEWS.length = 0; race.last = race.clock; smashed('post'); assert.equal(NEWS.length, 0);
  text.lang = 'en'; race.last = -9; race.clock += 5; smashed('post'); text.lang = 'ru'; assert.equal(last(), 'Lamp post: +50 +0.5 s');
});
