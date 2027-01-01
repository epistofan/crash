/* Район: граф дорог связный и не упирается в дома, водитель объезжает все улицы, рампы и дворы не держат машину */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { buildCity, useMap, inWater, TRACKS, FACTORY, ROUTE, ARROWS, HOUSES, PROPS, NODES, ROADS, LINKS, START, START_ROAD, GRID, TARGET, CRASH, EDGE, nearestRoad } from '../src/city.js';
import { solids, uOf, vOf, inFoot, topOf, cellAt, nearby, soaked, takeOut } from '../src/world.js';
import { initPosts, snapPosts } from '../src/posts.js';
import { startRepair, stepRepair } from '../src/damage.js';
import { qrot } from '../src/math.js';
import { COURSE, WATER } from '../src/config.js';
import { checkMap } from '../src/mapCheck.js';
import { readMap, mapText } from '../src/mapFile.js';
import GLUSHKOVO from './glushkovo.json' with { type: 'json' };

/* проверка на каждой трассе из меню; после неё снова Глушково */
const each = (name, f) => { for (const t of TRACKS) test(`${t.name}: ${name}`, ctx => { ctx.after(() => useMap(FACTORY)); useMap(t.map); return f(t.map, ctx); }); };
const DT = 1 / 120, { hypot, abs, atan2, max, min, cos, sin } = Math;
function car(kind, x, z, yaw, v) { S.reset(); buildCity(); const c = S.makeCar(kind, 0, [x, 0, z], yaw, v); c.sim = c.driver = c.sturdy = true; return c; }
const walled = (x, z) => solids.some(s => s.t !== 'hump' && !s.goods && s.y0 < 2 && inFoot(s, uOf(s, x, z), vOf(s, x, z)) && topOf(s, uOf(s, x, z)) > .2);        // блоки со стрелками - трамплины, проезду не мешают
const turn = a => a - Math.round(a / 6.283185) * 6.283185, where = c => c.p.map(v => v.toFixed(1)).join(' ');
/* рулить в точку, перед поворотом притормаживать; застрял - сдать назад, потом снова попробовать вперёд */
function steerTo(c, m, x, z, vmax) {
  const v = hypot(...c.v), f = qrot(c.q, [1, 0, 0]), err = turn(atan2(z - c.p[2], x - c.p[0]) - atan2(f[2], f[0]));
  m.still = v < 1 && m.back <= 0 ? m.still + 1 : 0; if (m.still > 100) { m.back = 150 * min(3, ++m.again); m.stuck++; m.still = 0; m.log.push(where(c)); }
  const back = m.back-- > 0; if (abs(err) > .35) vmax = min(vmax, 6);
  Object.assign(c.in, { thr: back ? -1 : v < vmax ? .8 : v > vmax + 3 ? -.7 : 0, steer: max(-1, min(1, err * 2)) * (back ? -1 : 1), hand: false });
}
const mind = () => ({ still: 0, back: 0, stuck: 0, again: 0, log: [] });
/* ближайший ещё не пройденный проезд: список узлов от a. Разворотов на месте нет, для них улица узкая */
function nextLeft(prev, a, left) {
  const seen = new Set(), open = [{ way: prev ? [prev, a] : [a], len: 0 }];
  while (open.length) {
    open.sort((p, q) => p.len - q.len); const { way, len } = open.shift(), at = way.at(-1), was = way.at(-2);
    if (way.length > (prev ? 2 : 1) && left.has(was + at)) return prev ? way.slice(1) : way;
    if (seen.has(was + at)) continue; seen.add(was + at);
    for (const l of LINKS[at]) if (l.to !== was) open.push({ way: [...way, l.to], len: len + l.len });
  }
  return null;
}

each('граф связный, на осях дорог и на старте ничего не стоит', () => {
  S.reset(); buildCity();
  const seen = new Set(['a3']); for (const k of seen) for (const { to } of LINKS[k]) seen.add(to);
  assert.equal(seen.size, Object.keys(NODES).length, 'есть отрезанный перекрёсток');
  for (const [a, b, width] of ROADS) {
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz);
    for (let t = 0; t <= l; t += .5) for (let s = -width / 2; s <= width / 2; s += .5) { const x = ax + dx / l * t - dz / l * s, z = az + dz / l * t + dx / l * s; if (walled(x, z) && !(abs(s) > 2.6 && ARROWS.some(q => hypot(q[0] - x, q[1] - z) < q[4] + .4))) assert.fail(`${a}-${b}: занято в ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  }
  for (let x = -172; x < START_ROAD.from; x += 1) for (let z = -START_ROAD.wide; z <= START_ROAD.wide; z += 1) assert.ok(!walled(x, z), `старт ${x} ${z}`);
  for (const [x, z] of [...GRID, TARGET]) assert.ok(!walled(x, z));
  for (const kmh in CRASH.run) for (let x = CRASH.wall - CRASH.run[kmh] - 3; x < CRASH.wall - .1; x += .5) for (let z = -2; z <= 2; z += .5) assert.ok(!walled(x, CRASH.z + z), 'краш-тест');
  const [x, z] = nearestRoad(-20, 40); assert.ok(!walled(x, z));
});

each('под каждым нарисованным домом и моделью есть твёрдое тело', () => {
  S.reset(); buildCity(); const under = (x, z, y) => solids.some(s => s.y0 < y && topOf(s, uOf(s, x, z)) > y && inFoot(s, uOf(s, x, z), vOf(s, x, z)));
  for (const h of HOUSES) for (let u = -h.hx + .3; u < h.hx; u += 1) for (const v of [-h.hz + .3, 0, h.hz - .3]) { const x = h.x + u * cos(h.a) - v * sin(h.a), z = h.z + u * sin(h.a) + v * cos(h.a); assert.ok(under(x, z, 6), `дом без стены: ${x.toFixed(1)}, ${z.toFixed(1)}`); if (h.low) assert.ok(!walled(x, z), 'арка закрыта'); }
  for (const [name, x, z] of PROPS) if (name !== 'playground') assert.ok(under(x, z, 1), name);
});

test('сталинка: крыльцо, колонны и балкон твёрдые, между колоннами и под балконом пусто', ctx => {
  ctx.after(() => useMap(FACTORY));            // дом один в поле, под углом: на карте крыльцо бывает закрыто соседом
  useMap({ ...FACTORY, items: [{ k: 'stalinka', x: 20, z: 60, a: 30, w: 50 }] }); S.reset(); buildCity(); const full = (x, y, z) => solids.some(s => s.y0 < y && inFoot(s, uOf(s, x, z), vOf(s, x, z)) && topOf(s, uOf(s, x, z)) > y), list = PROPS.filter(p => p[0] === 'stalinka'); assert.equal(list.length, 2);
  for (const [, X, Z, a, k] of list) {
    const at = (u, y, v) => full(X + u * k * cos(a) - v * sin(a), y, Z + u * k * sin(a) + v * cos(a));
    for (const [u, y, v] of [[0, .5, 8.3], [1.8, .5, 7], [1.5, 2, 8], [-1.5, 2, 8], [0, 4, 8.3], [3, 2, 6.4], [0, .3, 8.6]]) assert.ok(at(u, y, v), `пусто: ${u} ${y} ${v}`);
    for (const [u, y, v] of [[0, 2, 7.5], [2.2, .5, 7.5], [3.6, 1, 6.3], [0, 1, 8.7], [0, .2, 9.3]]) assert.ok(!at(u, y, v), `лишняя стена: ${u} ${y} ${v}`);
  }
});

test('двухэтажки: твёрдое там же, где стены модели, крыльцо и козырёк тоже', ctx => {
  ctx.after(() => useMap(FACTORY)); useMap({ ...FACTORY, items: [{ k: 'townhouse', x: 20, z: 60, a: 30, w: 38 }] }); S.reset(); buildCity();
  const full = (x, y, z) => solids.some(s => s.y0 < y && inFoot(s, uOf(s, x, z), vOf(s, x, z)) && topOf(s, uOf(s, x, z)) > y), list = PROPS.filter(p => p[0] === 'townhouse'); assert.equal(list.length, 2);
  list.forEach(([, X, Z, a, k]) => {
    const at = (u, y, v) => full(X + u * k * cos(a) - v * sin(a), y, Z + u * k * sin(a) + v * cos(a));                                   // -9.3 - наружный торец: второй дом развёрнут
    for (const [u, y, v] of [[0, 1, 4.9], [0, 1, -4.9], [8.9, 1, 0], [-8.9, 1, 0], [4.5, .1, 6.2], [-4.5, 2.9, 6.2]]) assert.ok(at(u, y, v), `пусто: ${u} ${y} ${v}`);
    for (const [u, y, v] of [[0, 1, 5.3], [0, 1, -5.3], [4.5, 1, 5.5], [-9.3, 1, 0]]) assert.ok(!at(u, y, v), `лишняя стена: ${u} ${y} ${v}`);
  });
});

each('блоки со стрелками: на каждом повороте круга, показывают в сторону следующей улицы и не перекрывают проезд', map => {
  S.reset(); buildCity(); const at = k => NODES[k]; let turns = 0;
  ROUTE.forEach((k, i) => {
    const [px, pz] = at(ROUTE.at(i - 1)), [x, z] = at(k), [nx, nz] = at(ROUTE[(i + 1) % ROUTE.length]), a = atan2(z - pz, x - px), t = turn(atan2(nz - z, nx - x) - a); assert.ok(LINKS[ROUTE.at(i - 1)].some(l => l.to === k), 'нет улицы ' + k);
    const near = ARROWS.filter(q => hypot(q[0] - x, q[1] - z) < 16); if (abs(t) < .46) return; turns++;
    assert.ok(near.length >= (map.style ? 1 : 2), k + ': нет блоков');              // в селе второй блок может не влезть из-за боковой улицы
    for (const q of near) { assert.equal(q[3], Math.sign(t), k + ': стрелка не туда'); assert.ok((q[0] - x) * cos(a) + (q[1] - z) * sin(a) > -4, k + ': блок не впереди'); }
  });
  assert.ok(turns >= (map === FACTORY ? 10 : 4), 'поворотов ' + turns);
  for (const [x, z] of COURSE.gates) assert.ok(ARROWS.every(q => hypot(q[0] - x, q[1] - z) > 9), 'блок в чекпоинте');
});

test('сетка находит те же тела, что и полный перебор', () => {
  S.reset(); buildCity(); let r = 5; const rnd = (a, b) => a + (b - a) * (r = r * 16807 % 2147483647) / 2147483647, list = [];
  for (let i = 0; i < 20000; i++) {
    const x = rnd(-215, 215), z = rnd(-215, 215), w = rnd(0, 20), h = rnd(0, 20), n = nearby(x, x + w, z, z + h, list);
    assert.deepEqual(list.slice(0, n), solids.flatMap((s, id) => s.cx + s.rx < x || s.cx - s.rx > x + w || s.cz + s.rz < z || s.cz - s.rz > z + h ? [] : [id]));
    for (const id in solids) { const s = solids[id]; if (abs(x - s.cx) <= s.rx && abs(z - s.cz) <= s.rz) assert.ok(cellAt(x, z).includes(+id)); }
  }
});

for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) each(`объезд всех улиц в обе стороны: ${kind}`, () => {
  const c = car(kind, START[0], START[1], 0); solids.forEach((o, id) => { if (o.light || o.goods) takeOut(id); });             // ящики, знаки и светофоры машина сбивает, даже упёршись: это проверяет signs.test.js
  const m = mind(), left = new Set(ROADS.flatMap(([a, b]) => [a + b, b + a])); let prev = null, at = 'a3', T = 0, near = 0;
  const go = (a, b) => {                       // держаться правее оси, целиться на 9 м вперёд
    const [ax, az] = NODES[a], [bx, bz] = NODES[b], l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let k = 0; k < 120 * 40; k++, T++) {
      const t = (c.p[0] - ax) * ux + (c.p[2] - az) * uz; if (t > l - 7) return;
      const q = min(l, max(0, t) + 9); near = l - t; steerTo(c, m, ax + ux * q - uz * 1.5, az + uz * q + ux * 1.5, near < 22 ? 7 : 16); S.stepWorld([c], DT);
      assert.ok(c.p[1] > -.5 && c.p[1] < 2, 'высота ' + where(c)); if (c.health < .3) assert.fail('разбилась ' + where(c));
    }
    assert.fail(`${a}-${b}: не доехала за 40 с, ${where(c)}`);
  };
  while (left.size) {
    const way = nextLeft(prev, at, left); assert.ok(way, 'не доехать: ' + [...left]);
    for (let i = 1; i < way.length; i++) { left.delete(way[i - 1] + way[i]); go(way[i - 1], way[i]); }
    [prev, at] = way.slice(-2);
  }
  assert.equal(m.stuck, 0, 'застревала: ' + m.log.join(', ')); console.log(kind, 'весь граф за', (T * DT).toFixed(0), 'с, здоровье', c.health.toFixed(2));
});

/* карта из редактора: файл читается и пишется без потерь, мусор отсеивается, проверка ловит то, с чем играть нельзя */
each('проверка не находит замечаний, запись и чтение ничего не меняют', map => {
  assert.deepEqual(checkMap(map).list.map(p => p.text), []); const m = readMap(mapText(map)); assert.equal(m.style, map.style); assert.deepEqual(m, readMap(JSON.parse(mapText(m)))); assert.equal(m.items.length, map.items.length); assert.deepEqual(m.nodes, map.nodes);
});
test('map.json: чужие поля не проходят, плохая карта не роняет город', () => {
  for (const bad of ['{}', 'null', '[]', '{"nodes":{},"roads":[],"items":[],"route":[],"gates":[]}', JSON.stringify({ ...FACTORY, nodes: { ...FACTORY.nodes, c3: ['x', 0] } })]) assert.throws(() => readMap(bad)); assert.throws(() => readMap(`{"nodes":{"__proto__":[1,2],"constructor":[1,2]},"roads":[],"items":[],"route":[],"gates":[[0,0]]}`));
  const m = readMap({ ...FACTORY, laps: 1e9, items: [{ k: 'нет', x: 0, z: 0 }, { k: 'constructor', x: 0, z: 0 }, { k: 'panel', x: 0, z: 1e9 }, { k: 'panel', x: -5, z: 0, w: -4, floors: '<b>', evil: 1 }] }); assert.equal(m.laps, 9); assert.deepEqual(m.items, [{ k: 'panel', x: -5, z: 0, w: 6, d: 12 }]);
  const { list } = checkMap(m); assert.ok(list.some(p => p.bad && p.text.startsWith('Чекпоинт 1')), 'дом на чекпоинте'); assert.ok(list.some(p => p.text === 'Что-то стоит на дороге')); assert.ok(checkMap({ ...FACTORY, gates: [] }).list[0].bad); assert.ok(checkMap({ ...FACTORY, roads: FACTORY.roads.filter(r => r[0] !== 'b3' && r[1] !== 'b3' || r[3]) }).list.some(p => p.bad));
  useMap(m); S.reset(); buildCity(); useMap(FACTORY); assert.equal(COURSE.laps, FACTORY.laps); assert.equal(COURSE.gates.length, FACTORY.gates.length);
});

/* Прыжки проверяют физику на известных трамплинах, поэтому карта здесь своя, замороженная: test/glushkovo.json. src/map.json можно править как угодно.
   Имя, x, z, поворот, начальная и предельная скорость, по какой оси и докуда доехать, на какую высоту подняться */
const RUNS = [
  ['прыжок с крыш через улицу', -59, -58, 0, 5, 99, 0, 128, 5], ['заезд на крышу со двора', 6, -25, -Math.PI / 2, 6, 10, 2, -80, 3.5], ['пандус на недострой', 131, -145, Math.PI, 8, 12, 0, 70, 3.5],
  ['трамплин с недостроя', 84, -150, Math.PI / 2, 3, 14, 2, -100, 4.3, 3.6], ['эстакада на стройке', 104, -163, 0, 10, 12, 0, 155, 1.9], ['рампа в рампу у гаражей', 119, 30, 0, 13, 14, 0, 165, 1.8],
  ['горка опилок', 74, 121, 0, 14, 20, 0, 137, 2], ['земляной трамплин в лесу', -124, 130, 0, 11, 14, 0, -72, 1.9], ['двор через арки', -5, -184, Math.PI / 2, 10, 12, 2, -88, 0], ['под плитой недостроя', 70, -139, 0, 8, 8, 0, 110, 0],
];
for (const [name, x, z, yaw, v, vmax, axis, to, high, y = 0] of RUNS) test(name, ctx => {
  useMap(GLUSHKOVO); ctx.after(() => useMap(FACTORY));
  for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) {
    const c = car(kind, x, z, yaw, v), way = Math.sign(to - c.p[axis]); c.p[1] = y; let top = 0, up = 1, t = 0;
    for (; t < 120 * 14 && (c.p[axis] - to) * way < 0; t++) {
      const f = qrot(c.q, [1, 0, 0]); c.in.thr = hypot(...c.v) < vmax ? 1 : 0; c.in.steer = max(-1, min(1, turn(yaw - atan2(f[2], f[0])) * 2));
      S.stepWorld([c], DT); top = max(top, c.p[1]); up = min(up, qrot(c.q, [0, 1, 0])[1]);
    }
    const info = `${kind}: ${where(c)}, верх ${top.toFixed(1)}, наклон ${up.toFixed(2)}, здоровье ${c.health.toFixed(2)}`;
    assert.ok(t < 120 * 14, 'не доехала, ' + info); assert.ok(top >= high && up > .8 && c.health > .8, info);
  }
});

/* клетки 1 м, где машина стоит, не задевая стен; field - сколько клеток ехать до цели */
const SIDE = 384, cell = (x, z) => Math.round(x + SIDE / 2) * SIDE + Math.round(z + SIDE / 2);
function freeCells() {
  const free = new Uint8Array(SIDE * SIDE).fill(1), R = 1.5;
  for (let i = 0; i < SIDE; i++) for (let j = 0; j < SIDE; j++) {
    const x = i - SIDE / 2, z = j - SIDE / 2; if (abs(x) > EDGE - R || abs(z) > EDGE - R || soaked(x, z) || soaked(x + 1, z) || soaked(x - 1, z) || soaked(x, z + 1) || soaked(x, z - 1)) { free[i * SIDE + j] = 0; continue; }
    for (const s of solids) if (s.y0 < 2 && !s.soft && !s.deck && abs(x - s.cx) < s.rx + R && abs(z - s.cz) < s.rz + R && abs(uOf(s, x, z)) < s.hx + R && abs(vOf(s, x, z)) < s.hz + R) { free[i * SIDE + j] = 0; break; }
  }
  return free;
}
function fieldTo(free, x, z) {
  const f = new Int32Array(SIDE * SIDE).fill(-1), q = [cell(x, z)]; f[q[0]] = 0;
  for (let k = 0; k < q.length; k++) for (const d of [1, -1, SIDE, -SIDE]) { const n = q[k] + d; if (free[n] && f[n] < 0) { f[n] = f[q[k]] + 1; q.push(n); } }
  return f;
}
function ahead(f, x, z, steps) {               // точка в steps клетках по дороге к цели; вне поля (на крыше) null
  let n = cell(x, z); if (!(f[n] >= 0)) { let b = -1; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = cell(x + i, z + j); if (f[k] >= 0 && (b < 0 || f[k] < f[b])) b = k; } if (b < 0) return null; n = b; }      // прижалась к стене
  for (let k = 0; k < steps && f[n] > 0; k++) { let b = n; for (const d of [1, -1, SIDE, -SIDE, SIDE + 1, SIDE - 1, 1 - SIDE, -SIDE - 1]) if (f[n + d] >= 0 && f[n + d] < f[b]) b = n + d; n = b; }
  return [Math.floor(n / SIDE) - SIDE / 2, n % SIDE - SIDE / 2];
}
each('отовсюду, где помещается машина, есть выезд на дорогу', () => {
  S.reset(); buildCity(); const free = freeCells(), f = fieldTo(free, ...START), shut = []; let n = 0;
  for (let k = 0; k < f.length; k++) if (free[k]) { n++; if (f[k] < 0) shut.push([Math.floor(k / SIDE) - SIDE / 2, k % SIDE - SIDE / 2].join()); }
  assert.ok(n > 60000); assert.deepEqual(shut, []);
});
/* ездит по случайным точкам района: дворы, стройка, пустырь; часть пути напрямик, через рампы и крыши */
for (const seed of [1, 2, 3, 4, 5, 6]) for (const T of seed < 4 ? TRACKS : [TRACKS[0]]) test(`${T.name}: пять минут по всему району ${seed}`, ctx => {
  ctx.after(() => useMap(FACTORY)); useMap(T.map);
  let r = seed * 7919; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, m = mind(), c = car(['muscle', 'sedan', 'suv'][seed % 3], ...START), free = freeCells(); initPosts();
  let goal = null, f, till = 0, mark = [...c.p], since = 0, km = 0, done = 0, lost = 0, sank = 0;
  for (let t = 0; t < 120 * 300; t++) {
    if (!goal || t > till || hypot(goal[0] - c.p[0], goal[1] - c.p[2]) < 5) { if (goal) t > till ? lost++ : done++; do goal = [rnd() * 372 - 186, rnd() * 372 - 186]; while (!free[cell(...goal)]); f = fieldTo(free, ...goal); till = t + 120 * 90; }
    const p = t % 6000 < 700 ? null : ahead(f, c.p[0], c.p[2], 6);
    steerTo(c, m, ...p || goal, 13); snapPosts([c], DT, () => { }); S.stepWorld([c], DT); km += hypot(...c.v) * DT / 1000;
    if (hypot(c.p[0] - mark[0], c.p[2] - mark[2]) > 9) { mark = [...c.p]; since = t; m.again = 0; }
    if (c.health < .35 && !(c.fixing > 0)) startRepair(c); stepRepair(c, DT);                                    // игрок в это время жмёт «Починить»
    if (c.flood > WATER.drown) { sank++; S.resetCar(c, ...nearestRoad(c.p[0], c.p[2])); since = t; mark = [...c.p]; m.again = 0; }                    // в игре вытаскивает round.js
    if (qrot(c.q, [0, 1, 0])[1] < .3 && t - since > 600) { S.resetCar(c, ...nearestRoad(c.p[0], c.p[2])); since = t; }
    assert.ok(t - since < 120 * 25, `шаг ${t}: 25 секунд на одном месте, ${where(c)}`);
    if (!(c.p[1] > -4 && c.p[1] < 14 && abs(c.p[0]) < EDGE + 1 && abs(c.p[2]) < EDGE + 1)) assert.fail(`шаг ${t}: машина в ${where(c)}`);
  }
  console.log('по району', seed, km.toFixed(1), 'км, целей', done, 'не доехала', lost, 'сдавала назад', m.stuck, 'тонула', sank); assert.ok(km > 2 && done > lost, 'проехала всего ' + km.toFixed(2));
});

test('село: штакетник разлетается от машины и почти не тормозит, вода не путается с мостом', ctx => {
  ctx.after(() => useMap(FACTORY)); const v = TRACKS[1].map; useMap({ ...v, items: [{ k: 'picket', x: -120, z: 0, a: 90, w: 11 }] });
  const c = car('sedan', -140, 0, 0, 15), down = []; initPosts(); for (let t = 0; t < 240; t++) { c.in.thr = .5; snapPosts([c], DT, p => down.push(p)); S.stepWorld([c], DT); }
  assert.ok(down.length && down.every(p => p.picket)); assert.ok(c.p[0] > -115 && hypot(...c.v) > 11 && c.health > .95, `${where(c)}, ${hypot(...c.v)}, ${c.health}`);
  useMap(v); S.reset(); buildCity(); assert.ok(inWater(-98, 100), 'пруд'); assert.ok(inWater(-20, -146), 'речка'); assert.ok(!inWater(-65, -146), 'мост'); assert.ok(!inWater(-20, -120)); useMap(FACTORY); S.reset(); buildCity(); assert.ok(!inWater(-98, 100));
});

/* завод: сквозь цех и градирню едут все машины, прыжок с крыши склада перелетает улицу */
for (const [name, x, z, yaw, v, axis, to, high] of [['цех вдоль', -20, 0, 0, 16, 0, 118, 0], ['цех поперёк', 48, -58, Math.PI / 2, 14, 2, 58, 0], ['под козловым краном', 118, 158.9, Math.PI, 14, 0, 60, 0], ['прыжок с крыши склада', 54, 37, 0, 12, 0, 126, 3.8]]) test('завод: ' + name, ctx => {
  ctx.after(() => useMap(FACTORY)); useMap(TRACKS[2].map);
  for (const kind of ['muscle', 'sedan', 'suv', 'hatch', 'van', 'loaf', 'buggy', 'retro', 'rod', 'wedge', 'pickup', 'baron']) {
    const c = car(kind, x, z, yaw, v), way = Math.sign(to - c.p[axis]); let top = 0, t = 0;
    for (; t < 120 * 14 && (c.p[axis] - to) * way < 0; t++) { const f = qrot(c.q, [1, 0, 0]); c.in.thr = hypot(...c.v) < 18 ? 1 : 0; c.in.steer = max(-1, min(1, turn(yaw - atan2(f[2], f[0])) * 2)); S.stepWorld([c], DT); top = max(top, c.p[1]); }
    assert.ok(t < 120 * 14 && top >= high && c.health > .8, `${kind}: ${where(c)}, верх ${top.toFixed(1)}, здоровье ${c.health.toFixed(2)}`);
  }
});
