/* Рэгдолл сбитого зомби: 15 точек на стержнях (Верле). Перенесено из proto/dolls.js с теми же числами. Улёгшись, засыпает */
import { CAR_G } from './config.js';
import { abs, min, max, sqrt, cos, sin, hypot, clamp, sgn, UP } from './math.js';
import { vec, add, mul, norm, comb } from './vec.js';
import { bed } from './water.js';
import { solids, nearby, uOf, vOf, topOf, upOf, ground, floor } from './world.js';
import { pose, toLocal, turnIn, velAt, inside, exit } from './contacts.js';

// 0 голова, 1 шея, 2 таз, 3-4 плечи, 5-6 локти, 7-8 кисти, 9-10 колени, 11-12 стопы, 13-14 бёдра. Чётные/вторые в паре справа
export const DP = 15;
const DR = [.13, .1, .12, .09, .09, .06, .06, .06, .06, .08, .08, .07, .07, .1, .1];
const DPOSE = [0, 1.66, 0, 0, 1.42, 0, 0, .86, 0, 0, 1.33, -.27, 0, 1.33, .27, .28, 1.32, -.29, .28, 1.32, .29, .56, 1.33, -.29, .56, 1.33, .29, .02, .45, -.12, .02, .45, .12, 0, .07, -.12, 0, .07, .12, 0, .84, -.12, 0, .84, .12];
export const DLINK = [];
const DMIN = [[9, 10, .16], [11, 12, .14], [7, 8, .14], [0, 2, .62], [0, 13, .6], [0, 14, .6], [3, 9, .42], [4, 10, .42], [13, 11, .4], [14, 12, .4], [3, 7, .26], [4, 8, .26], [5, 2, .2], [6, 2, .2], [7, 2, .18], [8, 2, .18]];
for (const [a, b] of [[3, 4], [13, 14], [3, 13], [4, 14], [3, 14], [4, 13], [1, 3], [1, 4], [1, 2], [2, 13], [2, 14], [1, 13], [1, 14], [0, 1], [0, 3], [0, 4], [3, 5], [4, 6], [5, 7], [6, 8], [13, 9], [14, 10], [9, 11], [10, 12]])
  DLINK.push([a * 3, b * 3, hypot(DPOSE[a * 3] - DPOSE[b * 3], DPOSE[a * 3 + 1] - DPOSE[b * 3 + 1], DPOSE[a * 3 + 2] - DPOSE[b * 3 + 2]), a === 0 && b > 1 ? .35 : 1]);
const rnd01 = () => Math.random();

export const newDoll = () => ({ p: new Float64Array(DP * 3), q: new Float64Array(DP * 3), still: 0, sleep: false, dead: false, again: .8, age: 0, size: 1 });
/* поставить тело d в позу идущего зомби и толкнуть машиной c, едущей со скоростью s */
export function startDoll(d, ped, c, s, dt) {
  const z0 = d.size = ped.size || 1; d.still = d.age = 0;                                                           // size - рост относительно 1,82 м d.sleep = d.dead = false; d.again = .8;
  const ca = cos(ped.a), sa = sin(ped.a), y0 = ped.y || 0, lift = 1 + s * (.1 + rnd01() * .13), P = vec(0, 0, 0), V = vec(0, 0, 0);
  for (let i = 0; i < DP; i++) {
    const x = DPOSE[i * 3] * z0, z = DPOSE[i * 3 + 2] * z0, k = min(.75, .2 + s * .013) * (1.5 - DPOSE[i * 3 + 1] * .55) + .08 * rnd01();
    V[0] = c.v[0] * k + rnd01() - .5; V[1] = lift + rnd01() * .6; V[2] = c.v[2] * k + rnd01() - .5;
    P[0] = ped.x + x * ca - z * sa; P[1] = y0 + DPOSE[i * 3 + 1] * z0; P[2] = ped.z + x * sa + z * ca;
    for (let j = 0; j < 3; j++) { d.p[i * 3 + j] = P[j]; d.q[i * 3 + j] = P[j] - V[j] * dt; }
  }
  return d;
}
const near = [], rocks = [], ZERO = [0, 0, 0]; let nn = 0, rn = 0;
export function stepDoll(d, cars, dt, onAgain) {
  const { p, q } = d, cx = p[6], cz = p[8]; d.again -= dt; d.age += dt; nn = 0;
  let push = false;
  for (const c of cars) if ((c.p[0] - cx) ** 2 + (c.p[2] - cz) ** 2 < 16) { near[nn++] = c; if (c.sim && hypot(c.v[0], c.v[1], c.v[2]) > .5) push = true; }
  if (d.sleep) { if (!push) return; d.sleep = false; d.still = 0; }
  for (let i = 0; i < nn; i++) pose(near[i]);
  const cap = 60 * dt; let big = 0; rn = nearby(cx - 2, cx + 2, cz - 2, cz + 2, rocks);
  for (let i = 0; i < DP * 3; i++) { const v = clamp((p[i] - q[i]) * .9985, -cap, cap); q[i] = p[i]; p[i] += v - (i % 3 === 1 ? CAR_G * dt * dt : 0); }
  for (let it = 0; it < 4; it++) {
    for (let n = 0; n < DLINK.length; n++) {
      const L = DLINK[n], a = L[0], b = L[1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], r = sqrt(x * x + y * y + z * z) || 1e-6, e = (r - L[2] * d.size) / r * .5 * L[3];
      p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; p[b] -= x * e; p[b + 1] -= y * e; p[b + 2] -= z * e;
    }
    for (let n = 0; n < DMIN.length; n++) {     // чтобы не складывался в ноль и колени не гнулись сквозь тело
      const L = DMIN[n], a = L[0] * 3, b = L[1] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], r = sqrt(x * x + y * y + z * z) || 1e-6; if (r >= L[2] * d.size) continue;
      const e = (r - L[2] * d.size) / r * .4; p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; p[b] -= x * e; p[b + 1] -= y * e; p[b + 2] -= z * e;
    }
    if (it === 1 || it === 3) for (let i = 0; i < DP; i++) dollPoint(d, i, dt, onAgain);
  }
  for (let i = 0; i < DP * 3; i++) big = max(big, abs(p[i] - q[i]));
  if (!(big < 5)) { d.dead = true; return; }
  d.still = big < (d.age > 5 ? .02 : .0035) ? d.still + dt : 0;
  if (d.still > .4) { d.sleep = true; q.set(p); }
}
/* вытолкнуть точку m вдоль n и поправить скорость относительно поверхности, которая движется со скоростью vs */
function stop(p, q, m, dt, n, depth, vs, bounce, fr) {
  const v0 = (p[m] - q[m]) / dt - vs[0], v1 = (p[m + 1] - q[m + 1]) / dt - vs[1], v2 = (p[m + 2] - q[m + 2]) / dt - vs[2], vn = 0 + v0 * n[0] + v1 * n[1] + v2 * n[2];
  for (let j = 0; j < 3; j++) { const v = j === 0 ? v0 : j === 1 ? v1 : v2; p[m + j] += n[j] * depth; const t = v - n[j] * vn, w = vn < 0 ? t * (1 - fr) - n[j] * vn * bounce : v; q[m + j] = p[m + j] - (w + vs[j]) * dt; }
}
function dollPoint(d, i, dt, onAgain) {
  const { p, q } = d, m = i * 3, r = DR[i];
  for (let k = 0; k < nn; k++) {
    const c = near[k], X = c.X, Z = c.Z, O = c.O, dx = p[m] - O[0], dy = p[m + 1] - O[1], dz = p[m + 2] - O[2];     // дешёвая отсечка
    if (abs(dx * X[0] + dy * X[1] + dz * X[2]) > c.s.half[0] + r + .1 || abs(dx * Z[0] + dy * Z[1] + dz * Z[2]) > c.s.half[2] + r + .1) continue;
    const P = vec(p[m], p[m + 1], p[m + 2]), l = toLocal(c, P), vc = velAt(c, P), vl = turnIn(c, vec((P[0] - q[m]) / dt - vc[0], (P[1] - q[m + 1]) / dt - vc[1], (P[2] - q[m + 2]) / dt - vc[2]));
    if (!inside(c, l, vl, r, false, 0, 0)) continue;
    const on = exit.n, depth = exit.depth, s = hypot(c.v[0], c.v[1], c.v[2]); if (s > 5 && d.again <= 0) { d.again = 1.2; onAgain(d, c, s); }
    let n = comb(c.X, c.Y, c.Z, on);
    if (on[0] > .5 && s > 6) n = norm(add(n, mul(c.Y, i === 11 || i === 12 ? .75 : .5)));     // нос подкидывает, как лопата
    stop(p, q, m, dt, n, min(depth, .3), vc, .18, .1);
  }
  for (let k = 0; k < rn; k++) {
    const s = solids[rocks[k]]; if (abs(p[m] - s.cx) > s.rx + r || abs(p[m + 2] - s.cz) > s.rz + r) continue;
    const u = uOf(s, p[m], p[m + 2]), v = vOf(s, p[m], p[m + 2]), top = topOf(s, clamp(u, -s.hx, s.hx), v);
    if (p[m + 1] > top - .06 || p[m + 1] < s.y0) continue;
    if (s.t === 'hump') { const up = upOf(s, u, v); stop(p, q, m, dt, up, (top - p[m + 1]) * up[1], ZERO, .22, .16); continue; }
    if (s.t === 'cyl') { const h = hypot(u, v) || 1e-4, e = s.hx + r - h; if (e > 0) stop(p, q, m, dt, vec((u * s.cs - v * s.sn) / h, 0, (u * s.sn + v * s.cs) / h), e, ZERO, .2, .2); continue; }
    const a = s.hx + r - abs(u), b = s.hz + r - abs(v); if (a <= 0 || b <= 0) continue;
    if (s.t === 'wedge' && u < 0) { if (b < .4) stop(p, q, m, dt, vec(-s.sn * sgn(v), 0, s.cs * sgn(v)), b, ZERO, .2, .2); continue; }
    if (a < b) stop(p, q, m, dt, vec(s.cs * sgn(u), 0, s.sn * sgn(u)), a, ZERO, .2, .2); else stop(p, q, m, dt, vec(-s.sn * sgn(v), 0, s.cs * sgn(v)), b, ZERO, .2, .2);
  }
  const deep = bed(p[m], p[m + 2]) < 0, y = rn || deep ? ground(p[m], p[m + 2], p[m + 1] + .35) : 0, e = y + r - p[m + 1];
  if (e > 0) stop(p, q, m, dt, rn || deep ? floor.n : UP, e, ZERO, .22, .16);
}
