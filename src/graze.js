/* Миллиметраж: игрок пронёсся впритирку к чужой машине и не коснулся её. Без three.js и без DOM */
import { GRAZE as M } from './config.js';
import { hits } from './contacts.js';
import { race, grazed } from './rules.js';
import { abs, min, max, hypot } from './math.js';

/* вид сверху: середина, направление носа и габариты с учётом вмятин */
const box = () => ({ x: 0, z: 0, ux: 1, uz: 0, x0: 0, x1: 0, z0: 0, z1: 0 }), A = box(), B = box();
function outline(c, o) {
  const [x, y, z, w] = c.q, ux = 1 - 2 * (y * y + z * z), uz = 2 * (x * z - w * y), l = hypot(ux, uz) || 1, [hx, , hz] = c.s.half;
  o.x = c.p[0]; o.z = c.p[2]; o.ux = ux / l; o.uz = uz / l; o.x1 = hx; o.x0 = -hx; o.z1 = hz; o.z0 = -hz; if (!c.bent && !c.soft) return;
  o.x0 = o.z0 = 1e9; o.x1 = o.z1 = -1e9; for (const n of c.h.skin) { const a = c.h.shape[n * 3] + c.d[n * 3], b = c.h.shape[n * 3 + 2] + c.d[n * 3 + 2]; o.x0 = min(o.x0, a); o.x1 = max(o.x1, a); o.z0 = min(o.z0, b); o.z1 = max(o.z1, b); }
}
/* от углов a до прямоугольника b */
function corners(a, b) {
  let best = 1e9;
  for (let k = 0; k < 4; k++) {
    const u = k & 1 ? a.x1 : a.x0, v = k & 2 ? a.z1 : a.z0, x = a.x + a.ux * u - a.uz * v - b.x, z = a.z + a.uz * u + a.ux * v - b.z, p = x * b.ux + z * b.uz, q = z * b.ux - x * b.uz;
    best = min(best, hypot(max(b.x0 - p, 0, p - b.x1), max(b.z0 - q, 0, q - b.z1)));
  }
  return best;
}
/* зазор между машинами, м */
export function gapOf(a, b) { outline(a, A); outline(b, B); return min(corners(A, B), corners(B, A)); }

const passes = new Map();                      // машина -> { gap, fast, out, at, hitAt }: самый малый зазор за проезд, была ли скорость, сколько уже в стороне, когда засчитано и когда задели
export function clearGraze() { passes.clear(); }
/* после шага физики */
export function stepGraze(me, cars, dt) {
  for (let i = 0; i < hits.n; i++) { const h = hits.list[i], o = h.a === me ? h.b : h.b === me ? h.a : null; if (o) { const p = passes.get(o) || start(o); p.hitAt = race.clock; p.gap = 9; } }
  const speed = hypot(me.v[0], me.v[2]), up = 1 - 2 * (me.q[0] ** 2 + me.q[2] ** 2) > .7;
  for (const o of cars) {
    if (o === me) continue; const p = passes.get(o), d = hypot(o.p[0] - me.p[0], o.p[2] - me.p[2]), R = me.h.R + o.h.R + M.gap;
    if (d > R + 25) { if (p) p.gap = 9; continue; }                                                             // так далеко за M.wait не уехать: переставили
    const gap = d < R && up && abs(o.p[1] - me.p[1]) < M.tall ? gapOf(me, o) : 9;
    if (gap < M.gap) {
      const q = p || start(o); q.out = 0; if (race.clock - q.hitAt < M.calm || race.clock - q.at < M.again) continue;
      if (gap < q.gap) { q.gap = gap; q.fast = speed > M.speed && hypot(me.v[0] - o.v[0], me.v[2] - o.v[2]) > M.past; } continue;
    }
    if (!p || p.gap > M.gap || (p.out += dt) < M.wait) continue;
    if (p.fast) { p.at = race.clock; grazed(p.gap); } p.gap = 9;
  }
}
function start(o) { const p = { gap: 9, fast: false, out: 0, at: -99, hitAt: -99 }; passes.set(o, p); return p; }
