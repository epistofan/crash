import { abs, sin, cos, min, max, ceil, floor as floorOf, hypot, clamp, UP } from './math.js';
import { vec, norm } from './vec.js';
import { RAMP } from './config.js';
import { wet, bed, bedUp } from './water.js';

/* ---- мир: плоскость и твёрдые тела ---- */
export const solids = [];
/* сетка 16 м: в клетке номера тел по возрастанию, потому что контакты решаются по очереди и порядок тел меняет результат */
const CELL = 16, N = 32, cells = Array.from({ length: N * N }, () => []), at = v => clamp(floorOf(v / CELL) + N / 2, 0, N - 1);
function file(s, id) { for (let i = at(s.cx - s.rx - .01); i <= at(s.cx + s.rx + .01); i++) for (let j = at(s.cz - s.rz - .01); j <= at(s.cz + s.rz + .01); j++) cells[i * N + j].push(id); }
export function clearWorld() { solids.length = 0; for (const c of cells) c.length = 0; }
/* убрать тело с пути и вернуть обратно: номер сохраняется, поэтому порядок остальных не меняется */
export function takeOut(id) { for (const c of cells) { const k = c.indexOf(id); if (k >= 0) c.splice(k, 1); } }
export function putBack(id) { takeOut(id); file(solids[id], id); for (const c of cells) if (c.length > 1 && c[c.length - 1] === id) c.sort((a, b) => a - b); }
export const cellAt = (x, z) => cells[at(x) * N + at(z)];                                                    // номера тел, которые могут стоять в этой точке
/* номера тел, задевающих прямоугольник: пишет в list по возрастанию, возвращает сколько */
export function nearby(x0, x1, z0, z1, list) {
  let n = 0; const i1 = at(x1), j0 = at(z0), j1 = at(z1);
  for (let i = at(x0); i <= i1; i++) for (let j = j0; j <= j1; j++) for (const id of cells[i * N + j]) {
    const s = solids[id]; if (s.cx + s.rx < x0 || s.cx - s.rx > x1 || s.cz + s.rz < z0 || s.cz - s.rz > z1) continue;
    let k = n; while (k > 0 && list[k - 1] > id) k--;
    if (k > 0 && list[k - 1] === id) continue;
    for (let m = n; m > k; m--) list[m] = list[m - 1];
    list[k] = id; n++;
  }
  return n;
}
export function solid(t, cx, cz, hx, hz, a, y0, ya, yb) { const s = { t, cx, cz, hx, hz, cs: cos(a), sn: sin(a), a, y0, ya, yb }; s.rx = t === 'cyl' ? hx : abs(s.cs) * hx + abs(s.sn) * hz; s.rz = t === 'cyl' ? hx : abs(s.sn) * hx + abs(s.cs) * hz; solids.push(s); file(s, solids.length - 1); return s; }
export const uOf = (s, x, z) => (x - s.cx) * s.cs + (z - s.cz) * s.sn, vOf = (s, x, z) => -(x - s.cx) * s.sn + (z - s.cz) * s.cs;   // точка в осях тела
export const inFoot = (s, u, v) => s.t === 'cyl' ? u * u + v * v <= s.hx * s.hx : abs(u) <= s.hx && abs(v) <= s.hz;
export const slopeOf = s => s.t === 'wedge' ? (s.yb - s.ya) / (2 * s.hx) : 0;
/* пирамида блока со стрелками: какой скат под точкой, лежит в tilt (наклон по u и по v) */
const tilt = { u: 0, v: 0 };
function hump(s, u, v) { const a = (s.hx - abs(u)) / RAMP.side, b = (s.hz - abs(v)) / (s.hz - RAMP.flat), k = min(a, b); tilt.u = tilt.v = 0; if (k < 1) { if (a < b) tilt.u = (u < 0 ? s.yb : -s.yb) / RAMP.side; else tilt.v = (v < 0 ? s.yb : -s.yb) / (s.hz - RAMP.flat); } return s.yb * clamp(k, 0, 1); }
export const topOf = (s, u, v = 0) => s.t === 'hump' ? hump(s, u, v) : s.t === 'wedge' ? s.ya + (s.yb - s.ya) * clamp(u + s.hx, 0, 2 * s.hx) / (2 * s.hx) : s.yb;
export const upOf = (s, u = 0, v = 0) => { if (s.t === 'hump') { hump(s, u, v); const p = tilt.u, q = tilt.v; return p || q ? norm(vec(-p * s.cs + q * s.sn, 1, -p * s.sn - q * s.cs)) : UP; } const k = slopeOf(s); return k ? norm(vec(-k * s.cs, 1, -k * s.sn)) : UP; };
/* высота опоры под точкой не выше yMax; нормаль остаётся в floor.n */
export const floor = { n: UP };
export function ground(x, z, yMax) {
  let y = wet.length ? bed(x, z) : 0, top = null; const low = y;
  for (const id of cellAt(x, z)) {
    const s = solids[id];
    if (abs(x - s.cx) > s.rx || abs(z - s.cz) > s.rz) continue;
    const u = uOf(s, x, z), v = vOf(s, x, z);
    if (!inFoot(s, u, v)) continue;
    const t = topOf(s, u, v);
    if (t <= yMax && t > y) { y = t; top = s; }
  }
  floor.n = top ? upOf(top, uOf(top, x, z), vOf(top, x, z)) : low < 0 ? bedUp(x, z) : UP;
  return y;
}
/* глубже по щиколотку и не на мосту: сюда не ходят и не ездят. deck - настил моста, вровень с землёй */
export const soaked = (x, z, deep = .25) => wet.length > 0 && bed(x, z) < -deep && !cellAt(x, z).some(id => { const s = solids[id]; return s.deck && inFoot(s, uOf(s, x, z), vOf(s, x, z)); });
/* какая доля отрезка a-b свободна от стен (для камеры); столбы не в счёт */
export function clearPart(ax, ay, az, bx, by, bz) {
  const n = max(1, ceil(hypot(bx - ax, by - ay, bz - az) / .3));
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
    for (const id of cellAt(x, z)) { const s = solids[id], u = uOf(s, x, z); if (s.deck || s.t === 'cyl' && s.hx < .7) continue; if (y > s.y0 - .2 && y < topOf(s, u, vOf(s, x, z)) + .2 && inFoot(s, u, vOf(s, x, z))) return (i - 1) / n; }
  }
  return 1;
}
