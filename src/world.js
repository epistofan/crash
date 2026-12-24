import { abs, sin, cos, clamp, UP } from './math.js';
import { vec, norm } from './vec.js';

/* ---- мир: плоскость и твёрдые тела ---- */
export const solids = [];
export function solid(t, cx, cz, hx, hz, a, y0, ya, yb) { const s = { t, cx, cz, hx, hz, cs: cos(a), sn: sin(a), a, y0, ya, yb }; s.rx = t === 'cyl' ? hx : abs(s.cs) * hx + abs(s.sn) * hz; s.rz = t === 'cyl' ? hx : abs(s.sn) * hx + abs(s.cs) * hz; solids.push(s); return s; }
export const uOf = (s, x, z) => (x - s.cx) * s.cs + (z - s.cz) * s.sn, vOf = (s, x, z) => -(x - s.cx) * s.sn + (z - s.cz) * s.cs;   // точка в осях тела
export const inFoot = (s, u, v) => s.t === 'cyl' ? u * u + v * v <= s.hx * s.hx : abs(u) <= s.hx && abs(v) <= s.hz;
export const slopeOf = s => s.t === 'wedge' ? (s.yb - s.ya) / (2 * s.hx) : 0;
export const topOf = (s, u) => s.t === 'wedge' ? s.ya + (s.yb - s.ya) * clamp(u + s.hx, 0, 2 * s.hx) / (2 * s.hx) : s.yb;
export const upOf = s => { const k = slopeOf(s); return k ? norm(vec(-k * s.cs, 1, -k * s.sn)) : UP; };
/* высота опоры под точкой не выше yMax; нормаль остаётся в floor.n */
export const floor = { n: UP };
export function ground(x, z, yMax) {
  let y = 0, top = null;
  for (const s of solids) {
    if (abs(x - s.cx) > s.rx || abs(z - s.cz) > s.rz) continue;
    const u = uOf(s, x, z), v = vOf(s, x, z);
    if (!inFoot(s, u, v)) continue;
    const t = topOf(s, u);
    if (t <= yMax && t > y) { y = t; top = s; }
  }
  floor.n = top ? upOf(top) : UP;
  return y;
}
