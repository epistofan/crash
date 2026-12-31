/* Дорога из любой точки в любую: A* по перекрёсткам, а из дворов и с пустырей к улице ведёт поле по клеткам 1 м. Без three.js */
import { solids, nearby, uOf, vOf, soaked } from './world.js';
import { NODES, ROADS, LINKS, EDGE } from './city.js';
import { abs, max, min, hypot, ceil, clamp } from './math.js';

const SIDE = 384, HALF = SIDE / 2, PAD = 1.5, cellOf = (x, z) => clamp(Math.round(x + HALF), 1, SIDE - 2) * SIDE + clamp(Math.round(z + HALF), 1, SIDE - 2);
const free = new Uint8Array(SIDE * SIDE), field = new Int16Array(SIDE * SIDE), AROUND = [1, -1, SIDE, -SIDE, SIDE + 1, SIDE - 1, 1 - SIDE, -SIDE - 1];     // field - сколько клеток до улицы
let COUNT = 0, NX, NZ, EDGES, NEXT, cost, from, shut;                                                         // граф числами: перекрёстки по номерам
function count() {
  const KEYS = Object.keys(NODES), num = k => KEYS.indexOf(k); COUNT = KEYS.length; NX = KEYS.map(k => NODES[k][0]); NZ = KEYS.map(k => NODES[k][1]);
  EDGES = ROADS.map(([a, b, width]) => ({ a: num(a), b: num(b), width })); NEXT = KEYS.map(k => LINKS[k].map(l => ({ to: num(l.to), len: l.len }))); cost = new Float32Array(COUNT); from = new Int16Array(COUNT); shut = new Uint8Array(COUNT);
}

/* строится после buildCity(), заново на каждую новую карту. Фонари, бочки, штакетник и сортиры не в счёт: их сносят; у трамплина объезжают только вершину, скаты пологие */
export function buildNav() {
  const list = [], queue = new Int32Array(SIDE * SIDE); let tail = 0;
  count(); free.fill(1); field.fill(-1);
  for (let i = 0; i < SIDE; i++) for (let j = 0; j < SIDE; j++) {
    const x = i - HALF, z = j - HALF; if (abs(x) > EDGE - PAD || abs(z) > EDGE - PAD) { free[i * SIDE + j] = 0; continue; }
    if (soaked(x, z) || soaked(x + 1, z) || soaked(x - 1, z) || soaked(x, z + 1) || soaked(x, z - 1)) { free[i * SIDE + j] = 0; continue; }
    const n = nearby(x - PAD, x + PAD, z - PAD, z + PAD, list);
    for (let q = 0; q < n; q++) { const s = solids[list[q]]; if (!s.lamp && !s.barrel && !s.picket && !s.toilet && !s.deck && s.y0 < 2 && abs(uOf(s, x, z)) < (s.t === 'hump' ? 1.8 : s.hx) + PAD && abs(vOf(s, x, z)) < (s.t === 'hump' ? .35 : s.hz) + PAD) { free[i * SIDE + j] = 0; break; } }
  }
  for (const { a, b, width } of EDGES) {
    const l = hypot(NX[b] - NX[a], NZ[b] - NZ[a]), ux = (NX[b] - NX[a]) / l, uz = (NZ[b] - NZ[a]) / l;
    for (let t = 0; t <= l; t += .7) for (let s = -width / 2; s <= width / 2; s += .7) { const k = cellOf(NX[a] + ux * t - uz * s, NZ[a] + uz * t + ux * s); if (free[k] && field[k] < 0) { field[k] = 0; queue[tail++] = k; } }
  }
  for (let h = 0; h < tail; h++) for (let q = 0; q < 4; q++) { const k = queue[h] + AROUND[q]; if (free[k] && field[k] < 0) { field[k] = field[queue[h]] + 1; queue[tail++] = k; } }
}
export const fits = (x, z) => free[cellOf(x, z)] === 1;
export const offRoad = (x, z) => field[cellOf(x, z)];                                                        // 0 - на улице, -1 - на крыше или в стене
/* проедет ли машина по прямой */
export function straight(x0, z0, x1, z1) {
  const n = max(1, ceil(hypot(x1 - x0, z1 - z0) / .9));
  for (let i = 0; i <= n; i++) if (!free[cellOf(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)]) return false;
  return true;
}
/* ближайшая улица: номер в near.e, доля пути t, точка x, z */
const near = { e: 0, t: 0, x: 0, z: 0 };
function toRoad(x, z) {
  let best = 1e9;
  for (let e = 0; e < EDGES.length; e++) {
    const { a, b } = EDGES[e], dx = NX[b] - NX[a], dz = NZ[b] - NZ[a], t = clamp(((x - NX[a]) * dx + (z - NZ[a]) * dz) / (dx * dx + dz * dz), 0, 1), X = NX[a] + dx * t, Z = NZ[a] + dz * t, d = hypot(x - X, z - Z);
    if (d < best) { best = d; near.e = e; near.t = t; near.x = X; near.z = Z; }
  }
  return near;
}

/* маршрут: точки в плоских массивах, i - к какой едем */
const LONG = 160;
export const newWay = () => ({ x: new Float32Array(LONG), z: new Float32Array(LONG), n: 0, i: 0 });
const put = (w, x, z) => { if (w.n < LONG) { w.x[w.n] = x; w.z[w.n++] = z; } };
/* спуск по полю до улицы, точка на каждые четыре клетки */
function down(w, x, z) {
  let k = cellOf(x, z); if (field[k] < 0) return;
  for (let s = 1; field[k] > 0 && s < 400; s++) {
    let b = k; for (let q = 0; q < 8; q++) { const o = k + AROUND[q]; if (field[o] >= 0 && field[o] < field[b] && (q < 4 || free[k + (AROUND[q] > 0 ? SIDE : -SIDE)] && free[k + AROUND[q] - (AROUND[q] > 0 ? SIDE : -SIDE)])) b = o; }
    if (b === k) break; k = b; if (s % 4 === 0 || field[k] === 0) put(w, (k / SIDE | 0) - HALF, k % SIDE - HALF);
  }
}
const tail = newWay();
/* fx, fz - куда смотрит машина: разворот на улице стоит дорого; taste - у каждого свои любимые улицы */
export function route(w, x, z, tx, tz, fx = 0, fz = 0, taste = 0) {
  w.n = w.i = 0; tail.n = 0; down(w, x, z); down(tail, tx, tz);
  const A = w.n ? toRoad(w.x[w.n - 1], w.z[w.n - 1]) : toRoad(x, z), e0 = A.e, x0 = A.x, z0 = A.z; if (field[cellOf(x, z)] < 0) put(w, x0, z0);
  const B = tail.n ? toRoad(tail.x[tail.n - 1], tail.z[tail.n - 1]) : toRoad(tx, tz), e1 = B.e, x1 = B.x, z1 = B.z;
  if (e0 !== e1) {
    cost.fill(1e9); shut.fill(0); const E = EDGES[e0], G = EDGES[e1], end = n => hypot(NX[n] - x1, NZ[n] - z1);
    for (let q = 0; q < 2; q++) { const n = q ? E.b : E.a, dx = NX[n] - x0, dz = NZ[n] - z0, l = hypot(dx, dz); cost[n] = l + (l > 1 && dx * fx + dz * fz < 0 ? 30 : 0); from[n] = -1; }
    let last = -1, best = 1e9;
    for (;;) {
      let n = -1, f = 1e9; for (let k = 0; k < COUNT; k++) if (!shut[k] && cost[k] < 1e8) { const v = cost[k] + end(k); if (v < f) { f = v; n = k; } }
      if (n < 0 || f >= best) break; shut[n] = 1;
      if (n === G.a || n === G.b) { best = f; last = n; }
      for (const { to, len } of NEXT[n]) { const c = cost[n] + len * (1 + ((n + to) * (taste + 3) % 7) * .05); if (c < cost[to]) { cost[to] = c; from[to] = n; } }
    }
    let n = 0; for (let k = last; k >= 0; k = from[k]) n++;
    const s = w.n; w.n = min(LONG, s + n); for (let k = last, i = s + n - 1; k >= 0; k = from[k], i--) if (i < LONG) { w.x[i] = NX[k]; w.z[i] = NZ[k]; }
  }
  if (tail.n) put(w, x1, z1); for (let k = tail.n - 1; k >= 0; k--) put(w, tail.x[k], tail.z[k]);
  if (field[cellOf(tx, tz)] >= 0) put(w, tx, tz); else put(w, x1, z1);
}
/* сдвинуть указатель: дальние точки, видные напрямую, срезают углы */
export function advance(w, x, z) {
  while (w.i < w.n - 1) {
    const d = hypot(w.x[w.i] - x, w.z[w.i] - z), k = w.i + 1, far = hypot(w.x[k] - x, w.z[k] - z);
    if (d < 5 || far < 30 && straight(x, z, w.x[k], w.z[k])) w.i++; else break;
  }
}
