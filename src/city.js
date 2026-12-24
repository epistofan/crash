/* Район: твёрдые тела, украшения и граф дорог. Без three.js, рисует cityMesh.js.
   x вправо, z на зрителя, метры. Всё расставлено от старта: широкая улица идёт по +x и сужается к перекрёстку b3 */
import { solid } from './world.js';
import { hypot, clamp, sin, cos, atan2 } from './math.js';

const { PI } = Math, HALF = PI / 2;
export const EDGE = 191;                       // за этой линией стена домов
export const GRID = [[-158, -2.6], [-158, 2.6], [-164.4, -2.6], [-164.4, 2.6], [-170.8, -2.6], [-170.8, 2.6]].map(([x, z]) => [x, z, 0]);   // решётка 2×3: x, z, поворот
export const START = GRID[0];
export const TARGET = [-112, 5, HALF];         // вторая машина стоит боком, объехать можно
export const CRASH = { wall: 155, z: -112, run: { 60: 13, 110: 13, 160: 19 } };                                // краш-тест на стройке: км/ч -> разбег до стены, м

/* ---- граф дорог ---- */
export const NODES = {
  a1: [-180, -180], t1: [-120, -180], b1: [-60, -180], c1: [50, -180], d1: [180, -180],
  a2: [-180, -88], t2: [-120, -88], b2: [-60, -88], c2: [50, -88], d2: [180, -88],
  a3: [-180, 0], b3: [-60, 0], c3: [50, 0], e3: [115, 0], d3: [180, 0],
  p: [-5, 46],                                 // середина площади
  a4: [-180, 92], b4: [-60, 92], c4: [50, 92], e4: [115, 92], d4: [180, 92],
  a5: [-180, 180], b5: [-60, 180], c5: [50, 180], d5: [180, 180],
};
/* откуда, куда, ширина, вид. Старт сужается с 26 до 12 м, у него ширина самого узкого места */
export const ROADS = [
  ['a1', 't1', 14], ['t1', 'b1', 14], ['b1', 'c1', 14], ['c1', 'd1', 14], ['d1', 'd2', 14], ['d2', 'd3', 14], ['d3', 'd4', 14], ['d4', 'd5', 14],
  ['d5', 'c5', 14], ['c5', 'b5', 14], ['b5', 'a5', 14], ['a5', 'a4', 14], ['a4', 'a3', 14], ['a3', 'a2', 14], ['a2', 'a1', 14],
  ['a2', 't2', 12], ['t2', 'b2', 12], ['b2', 'c2', 12], ['c2', 'd2', 12], ['a3', 'b3', 12, 'start'], ['b3', 'c3', 14], ['c3', 'e3', 14], ['e3', 'd3', 14],
  ['a4', 'b4', 12], ['b4', 'c4', 12], ['c4', 'e4', 12], ['e4', 'd4', 12],
  ['b1', 'b2', 12], ['b2', 'b3', 12], ['b3', 'b4', 12], ['b4', 'b5', 12], ['c1', 'c2', 12], ['c2', 'c3', 12], ['c3', 'c4', 12], ['c4', 'c5', 12],
  ['t1', 't2', 8, 'alley'], ['e3', 'e4', 10], ['c4', 'd5', 10],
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
let seed = 20021; const rnd = (a, b) => a + (b - a) * (seed = seed * 16807 % 2147483647) / 2147483647, pick = l => l[rnd(0, l.length) | 0];
const block = (...a) => BLOCKS.push(a), decor = (...a) => DECOR.push(a);
const box = (x0, x1, z0, z1, y0, y1, mat, to = block) => to('box', (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1, y1, mat);
const pole = (x, z, r, h, mat, to = block) => to('cyl', x, z, r, r, 0, 0, h, h, mat);
/* пандус: x, z середины, длина и ширина пополам, куда поднимается, высоты */
const ramp = (x, z, hx, hz, a, ya, yb, mat = 'wood') => block('wedge', x, z, hx, hz, a, 0, ya, yb, mat);
const WALLS = ['brick', 'plaster', 'ochre', 'grey', 'green', 'rust'];

/* ряд домов: одно твёрдое тело без стыков, снаружи разрезанное на дома разной высоты */
function row(x0, x1, z0, z1, lo = 9, hi = 20, low = 0) {
  box(x0, x1, z0, z1, low, 24, null);
  const long = x1 - x0 > z1 - z0, a0 = long ? x0 : z0, a1 = long ? x1 : z1, n = Math.max(1, Math.round((a1 - a0) / 19));
  for (let i = 0, a = a0; i < n; i++) {
    const b = i === n - 1 ? a1 : a0 + (a1 - a0) * (i + 1) / n + rnd(-2.5, 2.5), h = Math.round(rnd(lo, hi) / 3.2) * 3.2 + .8, mat = pick(WALLS), put = (e, y0, y1, m) => long ? box(a - e * !i, b + e * (i === n - 1), z0 - e, z1 + e, y0, y1, m, decor) : box(x0 - e, x1 + e, a - e * !i, b + e * (i === n - 1), y0, y1, m, decor);
    put(0, low, h, mat); put(.25, h, h + .5, 'trim');
    const mx = long ? (a + b) / 2 : (x0 + x1) / 2, mz = long ? (z0 + z1) / 2 : (a + b) / 2;
    if (rnd(0, 1) < .55) box(mx - 1.5, mx + 1.5, mz - 1.2, mz + 1.2, h + .5, h + rnd(1.8, 3.2), 'steel', decor);
    a = b;
  }
}
/* дом под углом */
function house(x, z, hx, hz, a, h, mat) { block('box', x, z, hx, hz, a, 0, 24, 24, null); decor('box', x, z, hx, hz, a, 0, h, h, mat); decor('box', x, z, hx + .25, hz + .25, a, h, h + .5, h + .5, 'trim'); }
/* квартал: дома по периметру, двор внутри. gaps: сторона n, s, w, e; середина и ширина проезда; arch - над проездом дом */
function quarter(x0, x1, z0, z1, gaps, lo, hi, D = 12) {
  for (const side of 'nswe') {
    const along = side === 'n' || side === 's', a0 = along ? x0 : z0 + D, a1 = along ? x1 : z1 - D, put = (a, b, low) => side === 'n' ? row(a, b, z0, z0 + D, lo, hi, low) : side === 's' ? row(a, b, z1 - D, z1, lo, hi, low) : side === 'w' ? row(x0, x0 + D, a, b, lo, hi, low) : row(x1 - D, x1, a, b, lo, hi, low);
    let a = a0;
    for (const [s, mid, w, arch] of gaps) if (s === side) { if (mid - w / 2 > a) put(a, mid - w / 2); if (arch) put(mid - w / 2, mid + w / 2, 5); a = mid + w / 2; }
    if (a < a1) put(a, a1);
  }
}
const tree = (x, z) => { pole(x, z, .22, 2.6, 'bark'); const r = rnd(1.5, 2.3); decor('cone', x, z, r, r, 0, 1.9, 0, rnd(5.5, 7.5), pick(['leaf', 'leafDry'])); };
const container = (x, z, a, mat) => block('box', x, z, 3, 1.25, a, 0, 2.6, 2.6, mat);

/* ---- граница: стена домов вокруг кольцевой ---- */
for (const s of [-1, 1]) { block('box', 0, s * (EDGE + 6), EDGE + 12, 6, 0, 0, 40, 40, null); block('box', s * (EDGE + 6), 0, 6, EDGE + 12, 0, 0, 40, 40, null); }
for (const s of [-1, 1]) for (const v of [0, 1]) for (let i = 0, a = -EDGE; a < EDGE; i++) {
  const w = Math.min(rnd(16, 30), EDGE - a), b = EDGE - a - w < 9 ? EDGE : a + w, h = Math.round(rnd(10, 27) / 3.2) * 3.2 + .8, m = pick(WALLS), n0 = s < 0 ? -EDGE - 13 : EDGE, n1 = s < 0 ? -EDGE : EDGE + 13;
  if (v) { box(a, b, n0, n1, 0, h, m, decor); box(a, b, n0 - .25, n1 + .25, h, h + .5, 'trim', decor); } else { box(n0, n1, a, b, 0, h, m, decor); box(n0 - .25, n1 + .25, a, b, h, h + .5, 'trim', decor); }
  a = b;
}

/* ---- стартовая улица ---- */
quarter(-170, -69, -79, -16, [['n', -140, 9], ['n', -88, 9], ['e', -46, 8]], 10, 21);
quarter(-170, -69, 16, 83, [['s', -100, 9], ['w', 50, 9]], 10, 21);
for (const s of [-1, 1]) {                     // дома выходят к перекрёстку, полосатые отбойники сводят улицу
  if (s < 0) row(-85, -69, -16, -12.6, 9, 12); else row(-85, -69, 12.6, 16, 9, 12);
  box(-70, -69, s < 0 ? -12.6 : 7.6, s < 0 ? -7.6 : 12.6, 0, 1.15, 'concrete'); box(-76, -70, s < 0 ? -12.6 : 10, s < 0 ? -10 : 12.6, 0, 1.15, 'concrete');
  const { wide, narrow, from, to } = START_ROAD, z0 = wide + 3.2, z1 = narrow + 1.7;             // концы утоплены в дома, чтобы за отбойник нельзя было заехать
  block('box', (from + to) / 2, s * (z0 + z1) / 2, hypot(to - from, z0 - z1) / 2, .4, -s * atan2(z0 - z1, to - from), 0, 1.15, 1.15, 'hazard');
}

/* ---- север: переулок между двумя кварталами и двор с арками ---- */
quarter(-170, -125.5, -170, -97, [['e', -134, 9]], 7, 15, 11);
quarter(-114.5, -69, -170, -97, [['w', -134, 9], ['s', -91, 9]], 7, 15, 11);
quarter(-51, 41, -170, -97, [['n', -5, 9, true], ['s', -5, 9, true], ['w', -134, 9]], 12, 22);
for (const x of [-30, -20, 12, 22]) { tree(x, -141); tree(x, -124); }

/* ---- крыши: заезд от улицы b, полка гаражей, трамплин через улицу c ---- */
row(-51, 41, -22, -10, 6, 12);
ramp(-43, -58, 8, 5, 0, 0, 3.6, 'concrete'); box(-35, 32, -65, -51, 0, 3.6, 'garage'); ramp(36, -58, 4, 5, 0, 3.6, 5, 'hazard');
box(-22, 24, -76, -65, 0, 2.6, 'garage');      // с большой крыши можно съехать на низкую
ramp(6, -42.5, 8.5, 4, -HALF, 0, 3.6, 'concrete');                                                             // второй заезд, со двора
box(62, 112, -67, -49, 0, 3.2, 'garage'); ramp(120, -58, 8, 6, PI, 0, 3.2, 'concrete');                        // приземление и съезд
row(59, 146, -22, -10, 6, 12); row(158, 170, -66, -10, 8, 16);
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

/* ---- площадь ---- */
pole(-5, 20, 5, .8, 'concrete'); pole(-5, 20, 1, 3.4, 'stone'); decor('cone', -5, 20, 1.6, 1.6, 0, 3.4, 0, 5.6, 'stone');
ramp(-15, 71, 6, 3, 0, 0, 1.8); ramp(4, 71, 6, 3, PI, 0, 1.3);                                                 // прыжок рампа в рампу
for (const [x, z] of [[-46, 46], [36, 46]]) { box(x - 1.6, x + 1.6, z - 2.4, z + 2.4, 0, 2.7, 'kiosk'); box(x - 2.1, x + 2.1, z - 2.9, z + 2.9, 2.7, 3, 'trim', decor); }
for (const x of [-32, -18, 8, 22]) tree(x, 12.5);
for (const z of [30, 62]) for (const x of [-48, 38]) tree(x, z);

/* ---- склады ---- */
quarter(59, 107, 10, 83, [['e', 29, 10], ['n', 83, 10]], 6, 11, 14);
row(123, 170, 10, 38, 8, 12); row(123, 170, 52, 83, 8, 12); container(150, 40.5, 0, 'boxRed');

/* ---- юг: пустырь, квартал, диагональная улица ---- */
ramp(-131, 135, 9, 6, 0, 0, 2.2, 'sand'); ramp(-113, 135, 9, 6, PI, 0, 2.2, 'sand');                           // холм
ramp(-90, 154, 7, 4, -HALF, 0, 1.8, 'sand'); ramp(-90, 140, 7, 4, HALF, 0, 1.8, 'sand');
box(-160, -159, 112, 128, 0, 2.6, 'ruin'); box(-159, -148, 112, 113, 0, 2.6, 'ruin'); box(-160, -146, 156, 157, 0, 1.8, 'ruin');
for (const [x, z] of [[-164, 106], [-140, 108], [-120, 110], [-100, 108], [-78, 106], [-164, 142], [-140, 160], [-118, 160], [-104, 120], [-75, 126], [-74, 162], [-150, 140]]) tree(x, z);
quarter(-51, 41, 101, 170, [['s', 10, 9], ['w', 135, 9]], 9, 18);
{ const a = atan2(88, 130), at = (t, n) => [50 + cos(a) * t - sin(a) * n, 92 + sin(a) * t + cos(a) * n];
  house(...at(45, 13.5), 20, 6, a, 13.6, 'brick'); house(...at(90.5, 13.5), 18.5, 6, a, 10.4, 'plaster'); house(...at(67, -13.5), 20, 6, a, 10.4, 'ochre'); house(...at(112.5, -13.5), 18.5, 6, a, 13.6, 'grey');
  row(59, 80, 152, 170, 8, 12); row(152, 170, 101, 116, 8, 12); }

/* ---- фонари вдоль домов: ломаются, см. posts.js. Поворот у них - куда смотрит лампа ---- */
for (const [a, b, width, kind] of ROADS) {
  if (kind) continue;
  const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), ux = dx / l, uz = dz / l, off = width / 2 + (width < 11 ? 1.4 : 2.2);
  for (let t = 24, s = 1; t < l - 18; t += 34, s = -s) { const x = ax + ux * t - uz * off * s, z = az + uz * t + ux * off * s; if (BLOCKS.some(q => q[0] !== 'cyl' && Math.abs(q[1] - x) < q[3] + 1 && Math.abs(q[2] - z) < q[4] + 1 && !q[5])) continue; block('cyl', x, z, .13, .13, atan2(-ux * s, uz * s), 0, 6.4, 6.4, 'lamp'); }
}
export function buildCity() { for (const [t, cx, cz, hx, hz, a, y0, ya, yb, mat] of BLOCKS) { const s = solid(t, cx, cz, hx, hz, a, y0, ya, yb); s.lamp = mat === 'lamp'; } }
