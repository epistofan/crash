/* Проверка черновика карты: что мешает ехать. Возвращает [{ text, x, z, bad }], bad - с этим играть нельзя. Без three.js */
import { abs, hypot, sin, cos } from './math.js';
import { waters, bed } from './water.js';
import { compose, toAxis, GRID, TARGET, CRASH, START_ROAD, EDGE } from './compose.js';

const SOFT = ['lamp', 'lights', 'sign', 'barrel', 'booth', 'bench', 'picket', 'toilet', 'stall', 'tray', 'crates', 'arrow'];                                                             // сбивается или ставится само
export function checkMap(map) {
  let c; const out = [], say = (text, x, z, bad = false) => out.push({ text, x, z, bad });
  try { c = compose(map); } catch (e) { return { city: null, list: [{ text: 'Карта не собирается: ' + e.message, x: 0, z: 0, bad: true }] }; }
  const { NODES, ROADS, LINKS, BLOCKS } = c, walls = BLOCKS.filter(b => b[6] < 2 && b[8] > .2 && !SOFT.includes(b[9])), inBlock = ([t, cx, cz, hx, hz, a, , ya, yb], x, z) => {
    const dx = x - cx, dz = z - cz; if (abs(dx) > hx + hz || abs(dz) > hx + hz) return false; if (t === 'cyl') return hypot(dx, dz) <= hx; const u = dx * cos(a) + dz * sin(a); return abs(u) <= hx && abs(dz * cos(a) - dx * sin(a)) <= hz && (t !== 'wedge' || ya + (yb - ya) * (u + hx) / (2 * hx) > .2);
  }, hit = (x, z) => walls.find(b => inBlock(b, x, z));
  /* улицы: пустая ли проезжая часть */
  const blocked = new Set();
  for (const [a, b, w, kind] of ROADS) {
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), h = (kind === 'start' ? 5 : w / 2 - .3), box = [Math.min(ax, ax + dx) - h, Math.max(ax, ax + dx) + h, Math.min(az, az + dz) - h, Math.max(az, az + dz) + h], near = walls.filter(q => { const r = q[3] + q[4]; return q[1] + r > box[0] && q[1] - r < box[1] && q[2] + r > box[2] && q[2] - r < box[3]; });
    look: for (let t = 0; near.length && t <= l; t += 1) for (let s = -h; s <= h + .01; s += h / 5) { const x = ax + dx / l * t - dz / l * s, z = az + dz / l * t + dx / l * s; if (near.some(q => inBlock(q, x, z))) { say('Что-то стоит на дороге', x, z); blocked.add(a + b); break look; } }
  }
  /* дорога через воду без моста */
  const wet = waters(c.PATCHES), decks = BLOCKS.filter(b => b[8] < .1 && b[8] > -.1);
  if (wet.length) for (const [a, b] of ROADS) { const [ax, az] = NODES[a], [bx, bz] = NODES[b], l = hypot(bx - ax, bz - az); for (let t = 0; t <= l; t += 1) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l; if (bed(x, z, wet) < -.3 && !decks.some(d => inBlock(d, x, z))) { say('Дорога уходит под воду, нужен мост', x, z); break; } } }
  /* связность */
  const seen = new Set(['a3']); for (const k of seen) for (const { to } of LINKS[k]) seen.add(to);
  for (const k in NODES) if (!seen.has(k)) say(LINKS[k].length ? 'Дорога не соединена с остальными' : 'Точка без дорог', ...NODES[k]);
  if (seen.size < 4) say('Со старта некуда ехать: продли дорогу от перекрёстка', -60, 0, true);
  /* круг и чекпоинты */
  const R = c.ROUTE; if (R.length < 3) say('Круг не проложен: не будет блоков со стрелками', -60, 0);
  else R.forEach((k, i) => { const n = R[(i + 1) % R.length]; if (!LINKS[k].some(l => l.to === n)) say('Круг рвётся: здесь нет дороги дальше', ...NODES[k]); });
  if (!c.GATES.length) say('Нет чекпоинтов', 0, 0, true);
  c.GATES.forEach(([x, z], i) => { const name = 'Чекпоинт ' + (i + 1); if (abs(x) > EDGE - 3 || abs(z) > EDGE - 3) say(name + ' за границей карты', x, z, true); else if (hit(x, z)) say(name + ' внутри стены', x, z, true); else if (!ROADS.some(([a, b, w]) => toAxis(NODES[a], NODES[b], x, z).d < w / 2)) say(name + ' не на дороге', x, z, true); });
  /* старт и краш-тест */
  for (const [x, z] of [...GRID, TARGET]) { const b = [-2, 0, 2].map(u => hit(x + u, z)).find(Boolean); if (b) { say('На старте что-то стоит', x, z, true); break; } }
  street: for (let x = -172; x < START_ROAD.from; x += 2) for (let z = -12; z <= 12; z += 2) if (hit(x, z)) { say('Стартовая улица занята', x, z); break street; }
  lane: for (let x = CRASH.wall - 22; x < CRASH.wall - .5; x += 1) for (let z = -2; z <= 2; z += 1) if (hit(x, CRASH.z + z)) { say('Занята дорожка краш-теста', x, CRASH.z + z); break lane; }
  return { city: c, list: out.sort((a, b) => b.bad - a.bad) };
}
