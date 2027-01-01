/* Из map.json собирает город: граф дорог, твёрдые тела и всё, что рисует cityMesh.js. Ничего не меняет снаружи, поэтому редактор считает им черновик. Без three.js.
   map.style 'village' - село: земляные улицы с колеями, колосья и трактор вместо арки у старта, телеграфные столбы вместо фонарей. 'plant' - завод: у старта стелы. 'coop' - ночь: у старта ворота гаражного кооператива, горят фонари, окна и фары.
   x вправо, z на зрителя, метры. Стартовая улица, решётка, краш-тест и граница закреплены: от них зависят старт, толпа и повтор */
import { abs, hypot, clamp, sin, cos, atan2 } from './math.js';
import { RAMP } from './config.js';
import { KINDS, TOILETS, MARKET, full, inside } from './kinds.js';

const { PI } = Math, HALF = PI / 2;
export const EDGE = 191;                       // за этой линией сплошной лес, сквозь него не проехать
export const GRID = [[-158, -2.6], [-158, 2.6], [-164.4, -2.6], [-164.4, 2.6], [-170.8, -2.6], [-170.8, 2.6]].map(([x, z]) => [x, z, 0]);   // решётка 2×3: x, z, поворот
export const START = GRID[4];                  // игрок в последнем ряду, как в пробнике: все впереди, за спиной только камера
export const TARGET = [-112, 5, HALF];         // вторая машина стоит боком, объехать можно
export const CRASH = { wall: 155, z: -112, run: { 60: 13, 110: 13, 160: 19 } };                                // краш-тест на стройке: км/ч -> разбег до стены, м
export const START_ROAD = { wide: 13, narrow: 6, from: -96, to: -69.6 };                                       // полуширина до и после сужения, x сужения
export const FIXED = { a3: [-180, 0], b3: [-60, 0] };                                                          // перекрёстки стартовой улицы
const TIGHT = .9;                              // косинус: поворот круче - нужны блоки со стрелками

/* расстояние от точки до оси улицы: d и доля пути t */
export function toAxis(A, B, x, z) { const dx = B[0] - A[0], dz = B[1] - A[1], t = clamp(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return { t, d: hypot(A[0] + dx * t - x, A[1] + dz * t - z) }; }

export function compose(map) {
  const village = map.style === 'village', night = map.style === 'coop', NODES = {}, LINKS = {}, ROADS = map.roads.map(([a, b, w, kind]) => kind ? [a, b, w, kind] : [a, b, w]);
  /* запись: вид, cx, cz, hx, hz, поворот, y0, ya, yb, материал. BLOCKS - твёрдые, DECOR - только картинка; материал null не рисуется */
  const BLOCKS = [], DECOR = [];
  /* HOUSES рисует houses.js, PROPS - [модель, x, z, поворот, растяжение вдоль, высота], THINGS - [вид, x, z, поворот, параметр] из things.js. TREES - [x, z, рост, вид, в глубине]: 0 ель, 1 берёза, 2 круглое, 3 куст.
     SIGNS - надписи: текст, x, y, z, поворот, ширина, высота, фон, буквы. ARROWS - блоки со стрелками. PATCHES - покрытия: вид, x, z, hx, hz, поворот. GLOWS - огни, видны ночью: x, y, z, цвет, поперечник ореола, докуда светит, м, и сила */
  const HOUSES = [], PROPS = [], THINGS = [], TREES = [], SIGNS = [], ARROWS = [], PATCHES = [], GLOWS = [];
  for (const k in map.nodes) { NODES[k] = [...map.nodes[k]]; LINKS[k] = []; } Object.assign(NODES, structuredClone(FIXED));
  for (const [a, b, width] of ROADS) { const A = NODES[a], B = NODES[b], len = hypot(B[0] - A[0], B[1] - A[1]); LINKS[a].push({ to: b, len, width }); LINKS[b].push({ to: a, len, width }); }

  let seed = 1; const sow = (...v) => { let h = 7; for (const x of v) h = (h * 31 + Math.round(x * 10) + 4096) % 2147483646; seed = h + 1; for (let i = 0; i < 3; i++) rnd(0, 1); }, rnd = (a, b) => a + (b - a) * (seed = seed * 16807 % 2147483647) / 2147483647;
  const solid = (...q) => BLOCKS.push(q), decor = (...q) => DECOR.push(q);
  const tree = (x, z, kind, s) => { TREES.push([x, z, s, kind, 0]); if (kind < 3) solid('cyl', x, z, .3, .3, 0, 0, 5, 5, null, 'tree'); };
  const arrow = (x, z, a, dir, hx) => { ARROWS.push([x, z, a, dir, hx]); solid('hump', x, z, hx + RAMP.wide, RAMP.long, a, 0, RAMP.h, RAMP.h, 'arrow'); };
  /* кисть в осях вещи */
  function brush(X, Z, A) {
    const cs = cos(A), sn = sin(A), x = (u, v) => X + u * cs - v * sn, z = (u, v) => Z + u * sn + v * cs;
    return {
      solid, decor, part(t, u, v, hx, hz, h, y0 = 0) { solid(t, x(u, v), z(u, v), hx, hz, A, y0, h, h, null); },
      box(u, v, hx, hz, y0, y1, mat, a = 0, to = solid, t = 'box') { to(t, x(u, v), z(u, v), hx, hz, A + a, y0, y1, y1, mat); },
      ramp(u, v, hx, hz, a, ya, yb, mat, y0 = 0) { solid('wedge', x(u, v), z(u, v), hx, hz, A + a, y0, ya, yb, mat); },
      slope(u, v, hx, hz, a, y0, ya, yb, mat) { decor('wedge', x(u, v), z(u, v), hx, hz, A + a, y0, ya, yb, mat); }, prop(name, u = 0, v = 0, a = 0, k = 1, y = 0) { PROPS.push([name, x(u, v), z(u, v), A + a, k, y]); }, thing(kind, par) { THINGS.push([kind, X, Z, A, par]); }, flat(u, hx, hz, o) { HOUSES.push({ x: x(u, 0), z: z(u, 0), hx, hz, a: A, seed: HOUSES.length + 3, ...o }); },
      sign(text, u, y, v, a, ...o) { SIGNS.push([text, x(u, v), y, z(u, v), A + a, ...o]); }, tree(u, v, kind, s) { tree(x(u, v), z(u, v), kind, s); }, arrow(dir, hx) { arrow(X, Z, A, dir, hx); }, light(u, y, v, col, size, r = 0, k = 1) { GLOWS.push([x(u, v), y, z(u, v), col, size, r, k]); }, ground(mat, hx, hz) { PATCHES.push([mat, X, Z, hx, hz, A]); },
    };
  }
  const box = (x0, x1, z0, z1, y0, y1, mat) => solid('box', (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1, y1, mat);

  /* ---- закреплено: граница, сужение стартовой улицы, стена краш-теста ---- */
  for (const s of [-1, 1]) { solid('box', 0, s * (EDGE + 6), EDGE + 12, 6, 0, 0, 40, 40, null); solid('box', s * (EDGE + 6), 0, 6, EDGE + 12, 0, 0, 40, 40, null); }
  for (const s of [-1, 1]) {                     // подножия арки или стел закрывают щель за отбойниками, отбойники сводят улицу
    const block = village ? 'wood' : 'concrete', put = (k, kind) => KINDS[k].build(brush(-77, s * 14.3, s > 0 ? PI : 0), full({ k, kind, side: s })); if (village) put('welcome', s > 0 ? 1 : 0); else if (map.style === 'plant') put('stela', s > 0 ? 1 : 0); else if (night) put('coopgate', s > 0 ? 1 : 0); else if (s > 0) KINDS.arch.build(brush(-77, 0, HALF), full({ k: 'arch' }));
    box(-70, -69, s < 0 ? -12.6 : 7.6, s < 0 ? -7.6 : 12.6, 0, 1.15, block); box(-76, -70, s < 0 ? -12.6 : 10, s < 0 ? -10 : 12.6, 0, 1.15, block);
    const { wide, narrow, from, to } = START_ROAD, z0 = wide + 3.2, z1 = narrow + 1.7;             // концы утоплены в дома, чтобы за отбойник нельзя было заехать
    solid('box', (from + to) / 2, s * (z0 + z1) / 2, hypot(to - from, z0 - z1) / 2, .4, -s * atan2(z0 - z1, to - from), 0, 1.15, 1.15, 'hazard');
  }
  solid('box', CRASH.wall + 1, CRASH.z, 1, 7, 0, 0, 3.2, 3.2, 'hazard');

  const PINNED = BLOCKS.filter(b => b[8] < 40);  // закреплённое без границы: редактор показывает, но двигать не даёт

  const gate = THINGS.splice(0);                 // рисуются последними: от номера вещи зависит её вид

  /* ---- вещи ---- */
  const items = map.items.map(full), late = k => items.filter(o => o.k === k), rad = o => (o.a || 0) * PI / 180;
  for (const o of items) if (KINDS[o.k].build) KINDS[o.k].build(brush(o.x, o.z, rad(o)), o); THINGS.push(...gate);

  /* ---- бетонные блоки со стрелками, как в Carmageddon 2: поперёк пути там, где круг сворачивает. Стрелки смотрят в сторону поворота ---- */
  {
    const R = map.route, dir = (a, b) => { const x = NODES[b][0] - NODES[a][0], z = NODES[b][1] - NODES[a][1], l = hypot(x, z) || 1; return [x / l, z / l]; }, dot = (p, q) => p[0] * q[0] + p[1] * q[1];
    const put = (x, z, [ix, iz], right, hx) => arrow(x, z, atan2(ix, -iz), right ? 1 : -1, hx);                // лицом к тому, кто едет по (ix, iz)
    if (R.length > 2) R.forEach((k, i) => {
      const from = R.at(i - 1), to = R[(i + 1) % R.length], i0 = dir(from, k), o = dir(k, to), c = dot(i0, o); if (c > TIGHT || !LINKS[k].length) return;
      const right = dot([-i0[1], i0[0]], o) > 0, on = LINKS[k].find(l => l.to !== to && l.to !== from && dot(dir(k, l.to), i0) > (village ? .15 : .85)), [x, z] = NODES[k];
      if (on) { const hx = 1.7, n = on.width / 2 - hx + .8, e = dir(k, on.to); for (const s of [-n, n]) put(x + e[0] * 14 - e[1] * s, z + e[1] * 14 + e[0] * s, i0, right, hx); return; }
      let d = [i0[0] - o[0], i0[1] - o[1]]; const l = hypot(...d); d = c < .3 ? i0 : [d[0] / l, d[1] / l]; const far = Math.max(...LINKS[k].map(q => q.width)) / 2 + 1.7;            // стены напротив нет: блоки за дальним краем поворота
      for (const s of c < .3 ? [-4.6, 0, 4.6] : [-2.3, 2.3]) { const X = x + d[0] * far - d[1] * s, Z = z + d[1] * far + d[0] * s; if (!village || !LINKS[k].some(q => q.to !== from && q.to !== to && toAxis(NODES[k], NODES[q.to], X, Z).d < q.width / 2 + 1)) put(X, Z, d, right, 1.8); }              // не на боковой улице
    });
  }
  /* секции штакетника, попавшие в трамплин, не ставятся */
  { const humps = BLOCKS.filter(b => b[0] === 'hump'), under = ([, x, z, , , a]) => [-1.1, -.5, 0, .5, 1.1].some(t => humps.some(([, cx, cz, hx, hz, q]) => { const dx = x + t * cos(a) - cx, dz = z + t * sin(a) - cz; return abs(dx * cos(q) + dz * sin(q)) < hx && abs(dz * cos(q) - dx * sin(q)) < hz; })); for (let i = BLOCKS.length; i-- > 0;) if (BLOCKS[i][9] === 'picket' && under(BLOCKS[i])) BLOCKS.splice(i, 1); }
  /* свободно ли место: насколько близко тело, повёрнутое как угодно */
  const taken = (x, z, pad) => BLOCKS.some(([t, cx, cz, hx, hz, a]) => { const dx = x - cx, dz = z - cz; if (abs(dx) > hx + hz + pad || abs(dz) > hx + hz + pad) return false; return t === 'cyl' ? hypot(dx, dz) < hx + pad : abs(dx * cos(a) + dz * sin(a)) < hx + pad && abs(dz * cos(a) - dx * sin(a)) < hz + pad; });

  /* ---- фонари вдоль улиц: ломаются, см. posts.js. Поворот у них - куда смотрит лампа ---- */
  for (const [a, b, width, kind] of ROADS) {
    if (kind) continue;
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), ux = dx / l, uz = dz / l, off = width / 2 + (width < 11 ? 1.4 : 2.2);
    for (let t = village ? 7 : night ? 18 : 24, s = 1; t < l - (village ? 6 : 18); t += village ? 19 : night ? 24 : 34, s = village ? 1 : -s) { const x = ax + ux * t - uz * off * s, z = az + uz * t + ux * off * s; if (taken(x, z, .9) || ROADS.some(([p, q, w]) => toAxis(NODES[p], NODES[q], x, z).d < w / 2 + .8)) continue; solid('cyl', x, z, .13, .13, atan2(-ux * s, uz * s), 0, 6.4, 6.4, 'lamp'); }
  }
  /* ---- телефонные будки: разлетаются от удара, см. posts.js ---- */
  for (const o of late('booth')) solid('box', o.x, o.z, .51, .51, rad(o), 0, 2.48, 2.48, 'booth');

  /* ---- лес: деревья не ближе gap друг к другу, поэтому между стволами проходит машина ---- */
  const glades = late('glade'), rails = late('rails');
  for (const f of late('forest')) {
    const L = brush(f.x, f.z, rad(f)), cs = cos(rad(f)), sn = sin(rad(f)); sow(f.x, f.z, f.w, f.d);
    for (let k = Math.min(3000, f.w * f.d / 8 | 0); k-- > 0;) {
      const u = rnd(-f.w / 2, f.w / 2), v = rnd(-f.d / 2, f.d / 2), kind = rnd(0, 100) < f.birch ? 1 : 0, s = rnd(.85, 1.35), x = f.x + u * cs - v * sn, z = f.z + u * sn + v * cs;
      if (abs(x) > EDGE - 1 || abs(z) > EDGE - 1 || glades.some(g => inside(g, x, z)) || rails.some(g => inside(g, x, z, .7)) || ROADS.some(([a, b, w]) => toAxis(NODES[a], NODES[b], x, z).d < w / 2 + 2)) continue;
      if (TREES.some(t => t[3] < 3 && hypot(t[0] - x, t[1] - z) < f.gap) || taken(x, z, 4.2)) continue;
      L.tree(u, v, kind, s);
    }
  }
  /* ---- бочки с горючим, взрываются: barrels.js. Та, что попала бы в стену, не ставится ---- */
  {
    const R = .3, put = (x, z) => { if (BLOCKS.every(([t, cx, cz, hx, hz, a, y0]) => y0 > 2 || (t === 'cyl' ? hypot(x - cx, z - cz) > hx + R + .02 : abs((x - cx) * cos(a) + (z - cz) * sin(a)) > hx + R + .1 || abs((z - cz) * cos(a) - (x - cx) * sin(a)) > hz + R + .1))) solid('cyl', x, z, R, R, 0, 0, .92, .92, 'barrel'); };
    for (const o of late('barrel')) for (let i = 0; i < o.n; i++) { const u = i === 2 ? .33 : i * .66, v = i === 2 ? .58 : 0, q = rad(o); put(o.x + u * cos(q) - v * sin(q), o.z + u * sin(q) + v * cos(q)); }
  }
  /* ---- забор у самой границы с трамплина можно перелететь и застрять за ним: над таким забором стоит невидимая стена ---- */
  for (const [t, x, z, hx, hz, a, y0, , yb] of [...BLOCKS]) if (t === 'box' && y0 < .5 && yb > 1 && yb < 6 && hx > 8 && hz < 1 && EDGE - Math.max(abs(x * sin(a)), abs(z * cos(a))) < 6) solid('box', x, z, hx, hz, a, yb, 40, 40, null);
  /* ---- сортиры у изб: разлетаются от удара, см. posts.js. Одиннадцатое поле - какой ---- */
  for (const o of late('toilet')) { const [, hx, hz] = TOILETS[o.kind]; solid('box', o.x, o.z, hx, hz, rad(o), 0, 2.4, 2.4, 'toilet', o.kind); }
  /* ---- рынок: ларьки, лотки и ящики разлетаются, см. marketMesh.js. Одиннадцатое поле - какой ---- */
  for (const k in MARKET) for (const o of late(k)) { const [hx, hz, h] = MARKET[k].size; solid('box', o.x, o.z, hx, hz, rad(o), 0, h, h, k, o.kind); }
  /* ---- светофоры и знаки: отлетают от удара, см. posts.js. Ставятся последними, чтобы номера остальных тел не сдвинулись. Одиннадцатое поле - какой знак ---- */
  for (const o of late('lights')) solid('cyl', o.x, o.z, .08, .08, rad(o), 0, 3.6, 3.6, 'lights'); for (const o of late('sign')) solid('cyl', o.x, o.z, .06, .06, rad(o), 0, 3, 3, 'sign', o.kind);
  /* ---- опушка и чаща за границей: только картинка ---- */
  sow(1);
  for (let u = -218; u < 218; u += 3.9) for (let v = -218; v < 218; v += 3.9) {
    const x = u + rnd(-1.4, 1.4), z = v + rnd(-1.4, 1.4), d = Math.max(abs(x), abs(z)) - EDGE; if (d < .9 || d > 22) continue;
    TREES.push([x, z, rnd(.9, 1.35) * (1 + d * .018), rnd(0, 1) < .2 ? 1 : 0, d > 7 ? 1 : 0]); if (d < 4 && rnd(0, 1) < .5) TREES.push([x + rnd(-2, 2), z + rnd(-2, 2), rnd(.5, .9), 3, 1]);
  }
  return { NODES, ROADS, LINKS, BLOCKS, DECOR, HOUSES, PROPS, THINGS, TREES, SIGNS, ARROWS, PATCHES, GLOWS, PINNED, LOOK: { village, night }, ROUTE: [...map.route], GATES: map.gates.map(g => [...g]) };
}
