/* Глушково для заездов: твёрдые тела, украшения и граф дорог. Без three.js, рисует cityMesh.js. Дома, станция, рынок и лес - из мопедной игры.
   x вправо, z на зрителя, метры. Всё расставлено от старта: широкая улица идёт по +x и сужается к перекрёстку b3 */
import { solid } from './world.js';
import { abs, hypot, clamp, sin, cos, atan2 } from './math.js';
import { WALLS as PANELS } from './houses.js';
import { ROUTE } from './config.js';

const { PI } = Math, HALF = PI / 2;
export const EDGE = 191;                       // за этой линией сплошной лес, сквозь него не проехать
export const GRID = [[-158, -2.6], [-158, 2.6], [-164.4, -2.6], [-164.4, 2.6], [-170.8, -2.6], [-170.8, 2.6]].map(([x, z]) => [x, z, 0]);   // решётка 2×3: x, z, поворот
export const START = GRID[4];                  // игрок в последнем ряду, как в пробнике: все впереди, за спиной только камера
export const TARGET = [-112, 5, HALF];         // вторая машина стоит боком, объехать можно
export const CRASH = { wall: 155, z: -112, run: { 60: 13, 110: 13, 160: 19 } };                                // краш-тест на стройке: км/ч -> разбег до стены, м

/* ---- граф дорог ---- */
export const NODES = {
  a1: [-152, -170], t1: [-120, -180], b1: [-60, -180], c1: [50, -180], d1: [180, -180],
  w1: [-176, -134], m: [-120, -134], q: [-60, -134],                       // просёлки частного сектора
  a2: [-180, -88], t2: [-120, -88], b2: [-60, -88], c2: [50, -88], d2: [180, -88],
  a3: [-180, 0], b3: [-60, 0], c3: [50, 0], e3: [115, 0], d3: [180, 0],
  p: [-5, 46],                                 // середина площади
  a4: [-180, 92], f1: [-150, 104], f2: [-115, 95], f3: [-88, 106], b4: [-60, 92], c4: [50, 92], e4: [115, 92], d4: [180, 92],      // f - лесная дорога
  s2: [-172, 130], a5: [-144, 150], b5: [-60, 150], c5: [50, 150], d5: [144, 150], s1: [172, 130],
};
/* откуда, куда, ширина, вид: dirt - просёлок. Старт сужается с 26 до 12 м, у него ширина самого узкого места */
export const ROADS = [
  ['a1', 't1', 14], ['t1', 'b1', 14], ['b1', 'c1', 14], ['c1', 'd1', 14], ['d1', 'd2', 14], ['d2', 'd3', 14], ['d3', 'd4', 14], ['d4', 's1', 14], ['s1', 'd5', 14],
  ['d5', 'c5', 14], ['c5', 'b5', 14], ['b5', 'a5', 14], ['a5', 's2', 14], ['s2', 'a4', 14], ['a4', 'a3', 14], ['a3', 'a2', 14], ['a2', 'w1', 14], ['w1', 'a1', 14],
  ['a2', 't2', 12], ['t2', 'b2', 12], ['b2', 'c2', 12], ['c2', 'd2', 12], ['a3', 'b3', 12, 'start'], ['b3', 'c3', 14], ['c3', 'e3', 14], ['e3', 'd3', 14],
  ['b4', 'c4', 12], ['c4', 'e4', 12], ['e4', 'd4', 12],
  ['b1', 'q', 12], ['q', 'b2', 12], ['b2', 'b3', 12], ['b3', 'b4', 12], ['b4', 'b5', 12], ['c1', 'c2', 12], ['c2', 'c3', 12], ['c3', 'c4', 12], ['c4', 'c5', 12], ['e3', 'e4', 10],
  ['t1', 'm', 8, 'dirt'], ['m', 't2', 8, 'dirt'], ['w1', 'm', 8, 'dirt'], ['m', 'q', 8, 'dirt'],
  ['a4', 'f1', 10, 'dirt'], ['f1', 'f2', 10, 'dirt'], ['f2', 'f3', 10, 'dirt'], ['f3', 'b4', 10, 'dirt'],
  ['b3', 'p', 8, 'square'], ['c4', 'p', 8, 'square'], ['b4', 'p', 8, 'square'], ['c3', 'p', 8, 'square'],
];
export const START_ROAD = { wide: 13, narrow: 6, from: -96, to: -69.6 };                                         // полуширина до и после сужения, x сужения
export const LINKS = {};                       // узел -> [{ to, len, width }]
for (const k in NODES) LINKS[k] = [];
for (const [a, b, width] of ROADS) { const A = NODES[a], B = NODES[b], len = hypot(B[0] - A[0], B[1] - A[1]); LINKS[a].push({ to: b, len, width }); LINKS[b].push({ to: a, len, width }); }
/* ближайшая точка на оси дороги: x, z, поворот вдоль неё */
export function nearestRoad(x, z) {
  let best = 1e9, r = START;
  for (const [a, b] of ROADS) {
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), .08, .92), X = ax + dx * t, Z = az + dz * t, d = hypot(x - X, z - Z);
    if (d < best) { best = d; r = [X, Z, atan2(dz, dx)]; }
  }
  return r;
}

/* ---- из чего собирать ---- */
/* запись: вид, cx, cz, hx, hz, поворот, y0, ya, yb, материал. BLOCKS - твёрдые, DECOR - только картинка; материал null не рисуется */
export const BLOCKS = [], DECOR = [];
/* дома и модели из мопедной игры, тоже только картинка: HOUSES рисует houses.js, PROPS - [модель, x, z, поворот, растяжение вдоль]. Перед смотрит в +v */
export const HOUSES = [], PROPS = [];
/* THINGS - собранное из простых тел: [вид, x, z, поворот, параметр]. TREES - [x, z, рост, вид, в глубине]: 0 ель, 1 берёза, 2 круглое, 3 куст. SIGNS - надписи: текст, x, y, z, поворот, ширина, высота, фон, буквы */
export const THINGS = [], TREES = [], SIGNS = [];
let seed = 20021; const rnd = (a, b) => a + (b - a) * (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[rnd(0, l.length) | 0];
const block = (...a) => BLOCKS.push(a), decor = (...a) => DECOR.push(a);
const box = (x0, x1, z0, z1, y0, y1, mat, to = block) => to('box', (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1, y1, mat);
const pole = (x, z, r, h, mat, to = block) => to('cyl', x, z, r, r, 0, 0, h, h, mat);
/* пандус: x, z середины, длина и ширина пополам, куда поднимается, высоты */
const ramp = (x, z, hx, hz, a, ya, yb, mat = 'wood') => block('wedge', x, z, hx, hz, a, 0, ya, yb, mat);
const WALLS = ['brick', 'plaster', 'ochre', 'grey', 'green', 'rust'];
/* твёрдое тело в осях вещи: u вдоль фасада, v вперёд */
const part = (x, z, a, t, u, v, hx, hz, h, y0 = 0) => block(t, x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a), hx, hz, a, y0, h, h, null);
const thing = (kind, x, z, a, k, ...body) => { THINGS.push([kind, x, z, a, k]); for (const b of body) part(x, z, a, ...b); };

const flat = (x, z, hx, hz, a, o) => HOUSES.push({ x, z, hx, hz, a, floors: 5, wall: pick(PANELS), seed: HOUSES.length + 1, ...o });
/* ряд домов: одно твёрдое тело без стыков, снаружи разрезанное на дома. Выше 12 м - пятиэтажки, ниже - кирпичные склады; model - ряд из готовых моделей шириной wide */
function row(x0, x1, z0, z1, lo = 9, hi = 20, low = 0, model = null, wide = 19, long = x1 - x0 > z1 - z0) {
  box(x0, x1, z0, z1, low, 24, null);
  const a0 = long ? x0 : z0, a1 = long ? x1 : z1, L = a1 - a0, mid = (a, b) => long ? [(a + b) / 2, (z0 + z1) / 2] : [(x0 + x1) / 2, (a + b) / 2];
  if (model) { const n = Math.round(L / wide); for (let i = 0; i < n; i++) PROPS.push([model.name || model, ...mid(a0 + L * i / n, a0 + L * (i + 1) / n), (long ? 0 : HALF) + (model.turn ?? (i & 1) * PI), L / n / wide]); return; }
  if (hi > 12) {
    const n = Math.max(1, Math.round(L / 45)), cut = i => i === n ? a1 : a0 + 3 * Math.round(L * i / n / 3), hz = (long ? z1 - z0 : x1 - x0) / 2;
    for (let i = 0; i < n; i++) { const back = rnd(0, 1) < .6, s = back !== long; flat(...mid(cut(i), cut(i + 1)), (cut(i + 1) - cut(i)) / 2, hz, (long ? 0 : HALF) + back * PI, { low, left: s ? i === 0 : i === n - 1, right: s ? i === n - 1 : i === 0 }); }
    return;
  }
  const n = Math.max(1, Math.round(L / 19));
  for (let i = 0, a = a0; i < n; i++) {
    const b = i === n - 1 ? a1 : a0 + L * (i + 1) / n + rnd(-2.5, 2.5), h = Math.round(rnd(lo, hi) / 3.2) * 3.2 + .8, mat = pick(WALLS), put = (e, y0, y1, m) => long ? box(a - e * !i, b + e * (i === n - 1), z0 - e, z1 + e, y0, y1, m, decor) : box(x0 - e, x1 + e, a - e * !i, b + e * (i === n - 1), y0, y1, m, decor), [mx, mz] = mid(a, b);
    put(0, low, h, mat); put(.25, h, h + .5, 'trim');
    if (rnd(0, 1) < .55) box(mx - 1.5, mx + 1.5, mz - 1.2, mz + 1.2, h + .5, h + rnd(1.8, 3.2), 'steel', decor);
    a = b;
  }
}
/* дом под углом */
function house(x, z, hx, hz, a) { block('box', x, z, hx, hz, a, 0, 24, 24, null); flat(x, z, hx, hz, a); }
/* квартал: дома по периметру, двор внутри. gaps: сторона n, s, w, e; середина и ширина проезда; arch - над проездом дом */
function quarter(x0, x1, z0, z1, gaps, lo, hi, D = 12, skin = {}) {
  for (const side of 'nswe') {
    const along = side === 'n' || side === 's', a0 = along ? x0 : z0 + D, a1 = along ? x1 : z1 - D, put = (a, b, low = 0) => row(...side === 'n' ? [a, b, z0, z0 + D] : side === 's' ? [a, b, z1 - D, z1] : side === 'w' ? [x0, x0 + D, a, b] : [x1 - D, x1, a, b], lo, hi, low, low ? null : skin[side] || null, 24.2, along);
    let a = a0;
    for (const [s, mid, w, arch] of gaps) if (s === side) { if (mid - w / 2 > a) put(a, mid - w / 2); if (arch) put(mid - w / 2, mid + w / 2, 5); a = mid + w / 2; }
    if (a < a1) put(a, a1);
  }
}
const tree = (x, z, kind = rnd(0, 1) < .6 ? 1 : 2, s = rnd(.8, 1.2)) => { TREES.push([x, z, s, kind, 0]); block('cyl', x, z, .3, .3, 0, 0, 5, 5, null); };
const container = (x, z, a, mat) => block('box', x, z, 3, 1.25, a, 0, 2.6, 2.6, mat);

/* ---- граница: лес ---- */
for (const s of [-1, 1]) { block('box', 0, s * (EDGE + 6), EDGE + 12, 6, 0, 0, 40, 40, null); block('box', s * (EDGE + 6), 0, 6, EDGE + 12, 0, 0, 40, 40, null); }

/* ---- стартовая улица ---- */
quarter(-170, -69, -79, -16, [['n', -140, 9], ['n', -88, 9], ['e', -46, 8]], 10, 21, 12, { s: { name: 'stalinka', turn: 0 } });
quarter(-170, -69, 16, 83, [['s', -100, 9], ['w', 50, 9]], 10, 21, 12, { n: { name: 'stalinka', turn: PI } });
for (const s of [-1, 1]) {                     // дома выходят к перекрёстку, полосатые отбойники сводят улицу
  if (s < 0) row(-85, -69, -16, -12.6, 9, 20); else row(-85, -69, 12.6, 16, 9, 20);
  box(-70, -69, s < 0 ? -12.6 : 7.6, s < 0 ? -7.6 : 12.6, 0, 1.15, 'concrete'); box(-76, -70, s < 0 ? -12.6 : 10, s < 0 ? -10 : 12.6, 0, 1.15, 'concrete');
  const { wide, narrow, from, to } = START_ROAD, z0 = wide + 3.2, z1 = narrow + 1.7;             // концы утоплены в дома, чтобы за отбойник нельзя было заехать
  block('box', (from + to) / 2, s * (z0 + z1) / 2, hypot(to - from, z0 - z1) / 2, .4, -s * atan2(z0 - z1, to - from), 0, 1.15, 1.15, 'hazard');
}

/* ---- частный сектор: дома с палисадниками лицом к улице, за ними огороды ---- */
const home = (x, z, a) => { PROPS.push(['privat', x, z, a, 1]); part(x, z, a, 'box', 0, 0, 5.4, 3.7, 5.5); part(x, z, a, 'box', .1, 5.2, 6.5, 1.75, 1.2); };
for (const x of [-152, -135, -105, -90, -75]) { if (x > -150) home(x, -146.6, 0); home(x, -121.4, PI); home(x, -102.6, 0); }
for (const x of [-105, -90, -75]) home(x, -164.4, PI);
home(-133, -158.4, PI);
for (const x of [-143.5, -97.5, -82.5]) { box(x - .08, x + .08, -150, -142, 0, 1.5, 'fence'); box(x - .08, x + .08, -126, -118, 0, 1.5, 'fence'); box(x - .08, x + .08, -107, -98, 0, 1.5, 'fence'); }
for (const [x, z] of [[-144, -112], [-98, -112], [-82, -155.5]]) thing('garden', x, z, 0, 0);
thing('hay', -128, -112, 0, 1, ['cyl', 0, 0, 1.5, 1.5, 2.6]); thing('hay', -112, -155.5, 0, 1, ['cyl', 0, 0, 1.5, 1.5, 2.6]); thing('hay', -159, -112, 0, 1, ['cyl', 0, 0, 1.5, 1.5, 2.6]);

/* ---- север: пятиэтажки, двор с арками ---- */
quarter(-51, 41, -170, -97, [['n', -5, 9, true], ['s', -5, 9, true], ['w', -134, 9]], 12, 22);
for (const x of [-30, -20, 12, 22]) { tree(x, -141); tree(x, -124); }

/* ---- крыши: заезд от улицы b, полка гаражей, трамплин через улицу c ---- */
row(-51, 41, -22, -10, 0, 0, 0, 'townhouse');
ramp(-43, -58, 8, 5, 0, 0, 3.6, 'concrete'); box(-35, 32, -65, -51, 0, 3.6, 'garage'); ramp(36, -58, 4, 5, 0, 3.6, 5, 'hazard');
box(-22, 24, -76, -65, 0, 2.6, 'garage');      // с большой крыши можно съехать на низкую
ramp(6, -42.5, 8.5, 4, -HALF, 0, 3.6, 'concrete');                                                             // второй заезд, со двора
box(62, 112, -67, -49, 0, 3.2, 'garage'); ramp(120, -58, 8, 6, PI, 0, 3.2, 'concrete');                        // приземление и съезд
row(59, 146, -22, -10, 0, 0, 0, 'townhouse'); row(158, 170, -66, -10, 8, 16);
container(142, -72, 0, 'boxRed'); container(149, -71, .5, 'boxBlue'); container(66, -36, HALF, 'boxGreen');

/* ---- стройка ---- */
{
  const F = [59, 170, -170, -97], fence = (x0, x1, z0, z1) => box(x0, x1, z0, z1, 0, 2.2, 'fence');
  fence(F[0], 84, F[2], F[2] + .8); fence(100, F[1], F[2], F[2] + .8); fence(F[0], 98, F[3] - .8, F[3]); fence(114, F[1], F[3] - .8, F[3]);
  fence(F[0], F[0] + .8, F[2] + .8, -142); fence(F[0], F[0] + .8, -126, F[3] - .8); fence(F[1] - .8, F[1], F[2] + .8, -152); fence(F[1] - .8, F[1], -136, F[3] - .8);
  // недострой: плита на колоннах, под ней проезд, на неё пандус, с неё трамплин на кучу песка
  box(74, 106, -158, -132, 3.2, 3.6, 'concrete');
  for (const x of [75, 90, 105]) for (const z of [-157, -145, -133]) { box(x - .4, x + .4, z - .4, z + .4, 0, 3.2, 'concrete'); if (z < -150) box(x - .3, x + .3, z - .3, z + .3, 3.6, 7.2, 'concrete'); }
  box(74, 106, -158, -157.4, 6.8, 7.2, 'concrete', decor);
  ramp(114, -145, 8, 4, PI, 0, 3.6, 'wood'); block('wedge', 84, -134, 3, 3.5, HALF, 3.2, 3.6, 4.4, 'hazard');
  ramp(84, -122, 4, 5, HALF, 0, 1.5, 'sand'); ramp(84, -112, 6, 5, -HALF, 0, 1.5, 'sand');
  // эстакада, краш-стена, кран
  ramp(121, -163, 7, 3, 0, 0, 2); box(128, 136, -166, -160, 0, 2, 'concrete'); ramp(143, -163, 7, 3, PI, 0, 2);
  block('box', CRASH.wall + 1, CRASH.z, 1, 7, 0, 0, 3.2, 3.2, 'hazard');
  box(136, 140, -132, -128, 0, 1.4, 'concrete'); box(137.2, 138.8, -130.8, -129.2, 1.4, 34, 'crane', decor); box(110, 152, -130.6, -129.4, 34, 35.2, 'crane', decor); box(150, 154, -131.2, -128.8, 31.5, 34, 'concrete', decor);
  container(65, -164, HALF, 'boxBlue'); container(68, -103, 0, 'boxRed'); container(164, -127, HALF, 'boxGreen');
}

/* ---- площадь: памятник, Дом культуры, клумбы ---- */
pole(-5, 20, 5, .8, 'concrete'); thing('monument', -5, 20, PI, 0, ['box', 0, 0, 1.4, 1.4, 8]);
thing('culture', -5, 73.5, PI, 0, ['box', 0, -2, 17.3, 8.3, 11.5], ['box', 0, 7.4, 10.5, 2.1, 9]);
SIGNS.push(['ДОМ КУЛЬТУРЫ', -5, 9.9, 63.92, PI, 12, 1.5, '#f3efe6', '#9d2b2f']);
{ const x = -46, z = 46; box(x - 1.6, x + 1.6, z - 2.4, z + 2.4, 0, 2.7, 'kiosk'); box(x - 2.1, x + 2.1, z - 2.9, z + 2.9, 2.7, 3, 'trim', decor); }
for (const x of [-24, 14]) thing('flowers', x, 14.5, 0, 2.2, ['cyl', 0, 0, 2.3, 2.3, .25]);
for (const [x, z, a] of [[-14, 14, -HALF], [4, 14, HALF], [-31, 40, HALF], [22, 40, -HALF]]) thing('bench', x, z, a, 0, ['box', 0, 0, .9, .3, .5]);
for (const x of [-34, -18, 8, 24]) tree(x, 12.5);
for (const z of [30, 62]) for (const x of [-48, 38]) tree(x, z);
for (const [x, z] of [[-30, 80], [20, 80]]) tree(x, z, 0);

/* ---- рынок: ряды под навесами, за ними сталинки ---- */
row(59, 107, 71, 83, 9, 20, 0, { name: 'stalinka', turn: PI }, 24.2);
for (const x of [76, 90]) pole(x, 11.5, .16, 5, 'steel'); SIGNS.push(['РЫНОК', 83, 4.4, 11.3, PI, 13.6, 1.5, '#2f5a6e', '#f6ecd6'], ['РЫНОК', 83, 4.4, 11.7, 0, 13.6, 1.5, '#2f5a6e', '#f6ecd6']);

/* ---- гаражный кооператив: между рядами прыжок рампа в рампу ---- */
ramp(134, 30, 6, 3, 0, 0, 1.8); ramp(153, 30, 6, 3, PI, 0, 1.3);

/* ---- лесопилка: горка опилок, штабеля, лесовозы ---- */
ramp(100, 121, 9, 6, 0, 0, 2.2, 'dust'); ramp(118, 121, 9, 6, PI, 0, 2.2, 'dust');
box(141, 157, 101, 111, 0, 4.2, 'wood'); box(140.4, 157.6, 100.4, 111.6, 4.2, 4.5, 'steel', decor);
const logs = (x, z, a, n = 4) => thing('logs', x, z, a, n, ['box', 0, 0, 3.1, (n + 1) * .3, .5 + n * .45]), boards = (x, z, a) => thing('boards', x, z, a, 0, ['box', 0, 0, 2.2, .95, 1.5]), lorry = (x, z, a) => thing('lorry', x, z, a, 0, ['box', 0, -.3, 1.2, 4.9, 2.7]);
logs(66, 104, 0, 5); logs(75, 104, 0, 4); logs(84, 104, 0, 5); logs(66, 138, 0, 4); logs(75, 138, 0, 5); logs(131, 138, .2, 4); logs(122, 104, 0, 5);
boards(132, 106, 0); boards(132, 110, 0); boards(160, 121, HALF); boards(100, 139, 0); boards(106, 139, 0);
lorry(90, 137, HALF); lorry(148, 128, .5); lorry(103, 104.5, -HALF);

/* ---- юг: двухэтажки у станции ---- */
for (const [z0, z1] of [[101.5, 113.5], [130, 142]]) { row(-47, -10, z0, z1, 0, 0, 0, 'townhouse'); row(0, 37, z0, z1, 0, 0, 0, 'townhouse'); }
for (const x of [-30, 20]) { tree(x, 118); tree(x + 9, 126); }

/* ---- станция: вокзал, перроны, состав ---- */
const LINE = 183;                              // ось пути
PROPS.push(['station', -5, 184.5, 0, 1]); part(-5, 184.5, 0, 'box', 0, -16.2, 11.3, 6.9, 9); part(-5, 184.5, 0, 'box', 0, -6.4, 39.3, 2.95, 1.1);
SIGNS.push(['ГЛУШКОВО', -5, 5.15, 164.35, PI, 6.4, 1.1, '#1d3d7a', '#f3efe2']);
thing('loco', 73, LINE, -HALF, 0, ['box', 0, 0, 1.55, 8.3, 4.3]); for (let i = 0; i < 12; i++) thing('wagon', 57 - i * 14.6, LINE, HALF, i, ['box', 0, 0, 1.5, 7, 4.2]);
PROPS.push(['tower', 92, 171, 0, 1]); part(92, 171, 0, 'box', 0, 0, 6.6, 6.6, .4); part(92, 171, 0, 'cyl', 0, 0, 1.9, 1.9, 20);

/* ---- лес на юго-западе: избушка егеря и земляной трамплин на поляне ---- */
PROPS.push(['forester', -140, 126, PI, 1]); part(-140, 126, PI, 'box', 0, .6, 3.7, 4.4, 5);
ramp(-105, 130, 8, 5, 0, 0, 2, 'earth'); ramp(-88, 130, 8, 5, PI, 0, 2, 'earth'); logs(-127, 119, .4, 4); lorry(-160, 116, 2);

/* ---- бетонные блоки со стрелками, как в Carmageddon 2: поперёк пути там, где трасса сворачивает. Стрелки смотрят в сторону поворота ---- */
export const ARROWS = [];
{
  const at = k => NODES[k], dir = (a, b) => { const x = at(b)[0] - at(a)[0], z = at(b)[1] - at(a)[1], l = hypot(x, z); return [x / l, z / l]; }, dot = (p, q) => p[0] * q[0] + p[1] * q[1];
  const put = (x, z, [ix, iz], right, hx) => { const a = atan2(ix, -iz); ARROWS.push([x, z, a, right ? 1 : -1, hx]); block('box', x, z, hx, .35, a, 0, 1.4, 1.4, 'arrow'); };      // лицом к тому, кто едет по (ix, iz)
  ROUTE.forEach((k, i) => {
    const from = ROUTE.at(i - 1), to = ROUTE[(i + 1) % ROUTE.length], i0 = dir(from, k), o = dir(k, to), c = dot(i0, o); if (c > .9) return;
    const right = dot([-i0[1], i0[0]], o) > 0, on = LINKS[k].find(l => l.to !== to && l.to !== from && dot(dir(k, l.to), i0) > .85), [x, z] = at(k);
    if (on) { const hx = 1.7, n = on.width / 2 - hx + .8, e = dir(k, on.to); for (const s of [-n, n]) put(x + e[0] * 14 - e[1] * s, z + e[1] * 14 + e[0] * s, i0, right, hx); return; }
    let d = [i0[0] - o[0], i0[1] - o[1]]; const l = hypot(...d); d = c < .3 ? i0 : [d[0] / l, d[1] / l]; const far = Math.max(...LINKS[k].map(q => q.width)) / 2 + 1.7;            // стены напротив нет: блоки за дальним краем поворота
    for (const s of c < .3 ? [-4.6, 0, 4.6] : [-2.3, 2.3]) put(x + d[0] * far - d[1] * s, z + d[1] * far + d[0] * s, d, right, 1.8);
  });
}
/* свободно ли место: насколько близко тело, повёрнутое как угодно */
const taken = (x, z, pad) => BLOCKS.some(([t, cx, cz, hx, hz, a]) => { const dx = x - cx, dz = z - cz; return t === 'cyl' ? hypot(dx, dz) < hx + pad : Math.abs(dx * cos(a) + dz * sin(a)) < hx + pad && Math.abs(dz * cos(a) - dx * sin(a)) < hz + pad; });

/* ---- фонари вдоль домов: ломаются, см. posts.js. Поворот у них - куда смотрит лампа ---- */
for (const [a, b, width, kind] of ROADS) {
  if (kind) continue;
  const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), ux = dx / l, uz = dz / l, off = width / 2 + (width < 11 ? 1.4 : 2.2);
  for (let t = 24, s = 1; t < l - 18; t += 34, s = -s) { const x = ax + ux * t - uz * off * s, z = az + uz * t + ux * off * s; if (taken(x, z, .9)) continue; block('cyl', x, z, .13, .13, atan2(-ux * s, uz * s), 0, 6.4, 6.4, 'lamp'); }
}

/* ---- модели из мопедной игры; твёрдое стоит в осях модели: вид, u, v, hx, hz, высота ---- */
const BODY = {
  grocery: [['box', 0, 0, 6.2, 4.2, 4.6], ['box', 0, 5, 1.9, .9, .5], ['box', 6.9, -1.8, .7, 1, 1.1]],
  kvas: [['box', .38, 0, 2.4, 1, 2.6]], garages: [['box', 2.17, .08, 9.83, 2.97, 2.7]],
  market: [['box', 0, 0, 4.2, 3.6, 2.8]], tractor: [['box', 1.06, 0, 2.1, 1.25, 2.4]], scrap: [['cyl', 0, 0, 1.7, 1.7, 1.8]],
  playground: [['cyl', -3.3, 1.2, .15, .15, 2.3], ['cyl', 1.4, 2.2, 1.1, 1.1, 1], ['box', -.5, -1.8, .15, .75, 2.3], ['box', 2.1, -1.8, .15, .75, 2.3]],
};
function prop(name, x, z, a) { const c = cos(a), s = sin(a); PROPS.push([name, x, z, a, 1]); for (const [t, u, v, hx, hz, h] of BODY[name]) block(t, x + u * c - v * s, z + u * s + v * c, hx, hz, a, 0, h, h, null); }
prop('grocery', 36, 46, HALF); prop('kvas', 83, 62, 0);
for (const [x, z] of [[70, 28], [96, 28], [70, 50], [96, 50]]) prop('market', x, z, z < 40 ? 0 : PI);
prop('tractor', -128, -156, .4);
prop('playground', -25, -133, 0); prop('playground', 17, -132, PI); prop('playground', -120, 50, HALF); prop('playground', -98, -48, 0); prop('playground', -5, 122, 0);
prop('garages', -125, -47, 0);
for (const [z, a, x] of [[17, 0, 133], [43, PI, 137], [50, 0, 133], [76, PI, 137]]) { prop('garages', x, z, a); prop('garages', x + 20, z, a); }
prop('scrap', 128, 62, 0); prop('scrap', 166, 60, 2); prop('scrap', 143.5, 58, 1); prop('scrap', 166, 36, 4);
/* ---- телефонные будки у обочины, дверью к дороге: разлетаются от удара, см. posts.js. Откуда, куда, метров от начала, сторона ---- */
for (const [a, b, t, s] of [['b3', 'c3', 40, 1], ['b3', 'c3', 41.4, 1], ['c2', 'c3', 28, 1], ['c2', 'd2', 50, 1], ['d2', 'd3', 66, 1], ['c4', 'e4', 40, -1], ['b4', 'c4', 27, -1], ['b3', 'b4', 34, -1]]) {
  const [ax, az] = NODES[a], q = atan2(NODES[b][1] - az, NODES[b][0] - ax), off = s * (ROADS.find(r => r[0] === a && r[1] === b)[2] / 2 + 1.5);
  block('box', ax + cos(q) * t - sin(q) * off, az + sin(q) * t + cos(q) * off, .51, .51, s > 0 ? q + PI : q, 0, 2.48, 2.48, 'booth');
}
/* ---- лес: деревья не ближе gap друг к другу, поэтому между стволами проходит машина ---- */
const GLADES = [[-126, -64, 123, 137], [92, 136, 114, 128]];                                                   // разгон к трамплинам
function plant(x0, x1, z0, z1, gap, birch, n) {
  for (let k = 0; k < n; k++) {
    const x = rnd(x0, x1), z = rnd(z0, z1); if (Math.abs(x) > EDGE - 1 || Math.abs(z) > EDGE - 1 || Math.abs(z - LINE) < 3 || GLADES.some(g => x > g[0] && x < g[1] && z > g[2] && z < g[3])) continue;
    if (ROADS.some(([a, b, w]) => { const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return hypot(ax + dx * t - x, az + dz * t - z) < w / 2 + 2; })) continue;
    if (TREES.some(t => t[3] < 3 && hypot(t[0] - x, t[1] - z) < gap) || taken(x, z, 4.2)) continue;
    tree(x, z, rnd(0, 1) < birch ? 1 : 0, rnd(.85, 1.35));
  }
}
plant(-173, -67, 85, 143, 6.4, .35, 1500);
plant(-190, -140, -190, -146, 6.4, .2, 400); plant(-190, -140, 126, 190, 6.4, .2, 500); plant(140, 190, 126, 190, 6.4, .2, 500); plant(-150, 150, 158, 190, 7, .5, 900);
/* опушка и чаща за ней: только картинка */
for (let u = -218; u < 218; u += 3.9) for (let v = -218; v < 218; v += 3.9) {
  const x = u + rnd(-1.4, 1.4), z = v + rnd(-1.4, 1.4), d = Math.max(Math.abs(x), Math.abs(z)) - EDGE; if (d < .9 || d > 22) continue;
  TREES.push([x, z, rnd(.9, 1.35) * (1 + d * .018), rnd(0, 1) < .2 ? 1 : 0, d > 7 ? 1 : 0]); if (d < 4 && rnd(0, 1) < .5) TREES.push([x + rnd(-2, 2), z + rnd(-2, 2), rnd(.5, .9), 3, 1]);
}
/* ---- бочки с горючим, взрываются: barrels.js. Вдоль улиц за бордюром, по одной, две и три, и кучками во дворах, на стройке, у складов и на пустыре: x, z, сколько ---- */
{
  const R = .3, put = (x, z) => { if (BLOCKS.every(([t, cx, cz, hx, hz, a, y0]) => y0 > 2 || (t === 'cyl' ? hypot(x - cx, z - cz) > hx + R + .02 : abs((x - cx) * cos(a) + (z - cz) * sin(a)) > hx + R + .1 || abs((z - cz) * cos(a) - (x - cx) * sin(a)) > hz + R + .1))) block('cyl', x, z, R, R, 0, 0, .92, .92, 'barrel'); };
  const pile = (x, z, n, q = 0) => { for (let i = 0; i < n; i++) { const u = i === 2 ? .33 : i * .66, v = i === 2 ? .58 : 0; put(x + u * cos(q) - v * sin(q), z + u * sin(q) + v * cos(q)); } };
  let n = 0;
  for (const [a, b, width, kind] of ROADS) {
    if (kind) continue; const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), q = atan2(dz, dx);
    for (let t = 28, s = 1; t < l - 18; t += 68, s = -s) { const off = s * (width / 2 + .9); pile(ax + dx / l * t - dz / l * off, az + dz / l * t + dx / l * off, 1 + n++ % 3, q + (s < 0 ? PI : 0)); }
  }
  for (const [x, z, k] of [[-146, -34, 3], [-84, -34, 2], [-92, 34, 3], [-150, 60, 2], [-128, -128, 3], [-68, -110, 3], [-36, -112, 2], [26, -150, 3], [66, -150, 3], [97, -104, 3], [122, -138, 2], [160, -106, 3], [-30, 56, 2], [20, 40, 3], [84, 24, 3], [83, 44, 2], [146, 62, 3], [-150, 122, 3], [-100, 140, 2], [-76, 116, 3], [-5, 108, 3], [28, 122, 2], [128, 116, 3], [150, 116, 2], [-30, 164, 3], [30, 164, 2]]) pile(x, z, k, x + z);
}
export function buildCity() { for (const [t, cx, cz, hx, hz, a, y0, ya, yb, mat] of BLOCKS) { const s = solid(t, cx, cz, hx, hz, a, y0, ya, yb); s.lamp = mat === 'lamp'; s.booth = mat === 'booth'; s.barrel = mat === 'barrel'; } }
