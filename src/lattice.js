/* Решётка кузова. Порт с GRIDLOCK '02 (OminousIndustries/gridlock-02, Unlicense) */
import { KINDS, BODIES, SUSP_REST } from './config.js';
import { abs, min, max, sqrt, exp, hypot, clamp, mix, dot, len } from './math.js';
import { vec, sub } from './vec.js';

export const LX = 7, LY = 3, LZ = 4, LN = 84;
export const id3 = (i, j, k) => (i * LY + j) * LZ + k;
for (const s of [...Object.values(KINDS), ...Object.values(BODIES)]) {       // оболочка: где кожа машины, насколько каждый узел может уйти и как легко гнётся
  const [hx, hy, hz] = s.half, sx = 2 * hx / 6, sy = hy, sz = 2 * hz / 3, m = s.mass;
  const h = s.hull = { rest: new Float64Array(252), shape: new Float64Array(252), lo: new Float64Array(252), hi: new Float64Array(252), give: new Float64Array(LN), skin: [], tuck: .84, low: s.cy - hy + .05, yield: m * 11.5 * (s.yield ?? 1), R: len(s.half) + .15 };
  for (let i = 0; i < LX; i++) for (let j = 0; j < LY; j++) for (let k = 0; k < LZ; k++) {
    const n = id3(i, j, k), e = min(i, 6 - i), x = mix(-hx, hx, i / 6), z = mix(-hz, hz, k / 3);
    h.rest.set([x, s.cy + mix(-hy, hy, j / 2), z], n * 3);
    h.shape.set([x, j ? mix(h.low, s.cy - hy + 2 * hy * s.top[i], j / 2) : h.low + (e ? 0 : .06), j === 2 ? z * h.tuck : z], n * 3);
    if (!e || j !== 1 || !k || k === 3) h.skin.push(n);
    const cx = min(sx * (e === 0 ? .9 : e === 1 ? .68 : .2), e ? .62 : .95), cz = !k || k === 3 ? min(sz * .72, .46) : .22, cy = j === 2 ? min(sy * .6, .55) : .16;
    h.lo.set([i < 3 ? -.12 : -cx, -cy, k < 2 ? -.14 : -cz], n * 3);
    h.hi.set([i > 3 ? .12 : cx, j === 0 ? .22 : j === 2 && e === 1 ? .44 : .26, k < 2 ? cz : .14], n * 3);
    if (s.slack) for (let q = n * 3; q < n * 3 + 3; q++) { h.lo[q] *= s.slack; h.hi[q] *= s.slack; }
    h.give[n] = e === 0 ? 1 : e === 1 ? .7 : j === 2 ? .5 : .34;
  }
  const b = s.half.map(v => v * v);
  h.invI = [1 / (m * (b[1] + b[2]) * .42), 1 / (m * (b[0] + b[2]) * .30), 1 / (m * (b[0] + b[1]) * .34)];
}
export const LINKS = [];
for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]])
  for (let i = 0; i < LX; i++) for (let j = 0; j < LY; j++) for (let k = 0; k < LZ; k++) {
    const x = i + a, y = j + b, z = k + c;
    if (x < LX && y >= 0 && y < LY && z >= 0 && z < LZ) LINKS.push([id3(i, j, k) * 3, id3(x, y, z) * 3, abs(a) + abs(b) + abs(c) === 1 ? .30 : .16]);
  }
const NL = LINKS.length, LA = Int32Array.from(LINKS, l => l[0]), LB = Int32Array.from(LINKS, l => l[1]), LK = Float64Array.from(LINKS, l => l[2]);

/* смещение точки кузова: трилинейно по решётке. То же самое делает вершинный шейдер */
export function latticeAt(s, d, x, y, z) {
  const u = clamp((x / s.half[0] * .5 + .5) * 6, 0, 5.999), v = clamp(((y - s.cy) / s.half[1] * .5 + .5) * 2, 0, 1.999), w = clamp((z / s.half[2] * .5 + .5) * 3, 0, 2.999);
  const i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k;
  let X = 0, Y = 0, Z = 0;
  for (let q = 0; q < 8; q++) {
    const e = q & 1, f = q >> 1 & 1, g = q >> 2, t = (e ? a : 1 - a) * (f ? b : 1 - b) * (g ? c : 1 - c), n = id3(i + e, j + f, k + g) * 3;
    X += d[n] * t; Y += d[n + 1] * t; Z += d[n + 2] * t;
  }
  return vec(X, Y, Z);
}
export function wheelHub(s, w, susp, d) {
  const h = vec(w < 2 ? s.axF : s.axR, s.wheelR, w & 1 ? s.track : -s.track);
  if (d) { const b = latticeAt(s, d, h[0], h[1], h[2]); h[0] += b[0] * .8; h[1] += b[1] * .3; h[2] += b[2] * .8; }
  h[1] += (susp - SUSP_REST) * s.susp;
  return h;
}
const sideAt = (s, w, d, a, b) => latticeAt(s, d, (w < 2 ? s.axF : s.axR) + a, s.wheelR + b, w & 1 ? s.track : -s.track)[2];
/* погнутая ось: схождение и развал колеса */
export const toeOf = (s, w, d) => clamp((sideAt(s, w, d, .5, 0) - sideAt(s, w, d, -.5, 0)) * .9, -.32, .32);
export const camberOf = (s, w, d) => clamp((sideAt(s, w, d, 0, .5) - sideAt(s, w, d, 0, 0)) * 1.1, -.42, .42);

/* ---- металл ---- */
export function nodeNoise(gen, n, ch) {               // -1..1, у каждой машины свой постоянный узор
  let h = Math.imul(gen, 73856093) ^ Math.imul(n, 19349663) ^ Math.imul(ch, 83492791);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h & 0xffff) / 32768 - 1;
}
export function clampNode(h, d, m) { for (let i = m; i < m + 3; i++) d[i] = clamp(d[i], h.lo[i], h.hi[i]); }
export const metal = { full: 0 };                     // full: какая доля хода металла уже израсходована
export const W = new Float64Array(LN), DD = new Float64Array(252);
/* сколько хода узла n вдоль m уже выбрано */
function used(h, d, m, n) { let cap = 0, t = 0; for (let i = 0; i < 3; i++) { cap += abs(m[i]) * (m[i] > 0 ? h.hi[n * 3 + i] : -h.lo[n * 3 + i]); t += d[n * 3 + i] * m[i]; } return t / max(.05, cap); }
function fold(c, h, d, m, n, a) {                     // панель, которую жмут с торца, складывается: следующий ряд узлов вспучивается
  const i = n / 12 | 0, j = (n / 4 | 0) % 3, k = n % 4;
  if (abs(m[0]) > .6) {
    const q = i + (m[0] > 0 ? 1 : -1);
    if (q < 0 || q >= LX) return;
    const b = id3(q, j, k), r = .7 + .3 * nodeNoise(c.gen, b, 1), side = !k || k === 3;
    if (j === 2) d[b * 3 + 1] += a * .66 * r * (side ? .55 : 1);
    if (side) d[b * 3 + 2] += (k ? 1 : -1) * a * .2 * r;
    clampNode(h, d, b * 3);
  } else if (m[1] < -.6 && j === 2) for (let e = 0; e < 4; e += 3) { const b = id3(i, 1, e); d[b * 3 + 2] += (e ? 1 : -1) * a * .16; clampNode(h, d, b * 3); }
  const t = vec(0, nodeNoise(c.gen, n, 2), nodeNoise(c.gen, n, 3)), tm = dot(t, m);
  for (let i = 0; i < 3; i++) d[n * 3 + i] += (t[i] - m[i] * tm) * a * .2;
  clampNode(h, d, n * 3);
}
export function dent(c, node, at, m, depth) {         // вдавить кожу вдоль m; вернуть, сколько глубины забрал металл
  const h = c.h, d = c.d;
  if (depth <= 0) return 0;
  c.soft = true; c.crushT = 0;
  if (node >= 0) {
    const q = node * 3, o = vec(d[q], d[q + 1], d[q + 2]);
    for (let i = 0; i < 3; i++) d[q + i] += m[i] * depth;
    clampNode(h, d, q); c.pin[node] = 1;
    const got = dot(vec(d[q] - o[0], d[q + 1] - o[1], d[q + 2] - o[2]), m);
    fold(c, h, d, m, node, got); metal.full = max(metal.full, used(h, d, m, node));
    return got;
  }
  const q0 = latticeAt(c.s, d, at[0], at[1], at[2]);
  for (const n of h.skin) {
    const x = h.shape[n * 3] - at[0], y = (h.shape[n * 3 + 1] - at[1]) * .45, z = h.shape[n * 3 + 2] - at[2];
    W[n] = x * m[0] + y * m[1] + z * m[2] > .5 ? 0 : exp(-(x * x + y * y + z * z) / .3);
  }
  for (let it = 0; it < 2; it++) {
    DD.fill(0);
    for (const n of h.skin) for (let i = 0; i < 3; i++) DD[n * 3 + i] = m[i] * W[n];
    const ww = max(.12, dot(latticeAt(c.s, DD, at[0], at[1], at[2]), m)), left = depth - dot(sub(latticeAt(c.s, d, at[0], at[1], at[2]), q0), m);
    if (left < .002) break;
    for (const n of h.skin) {
      if (W[n] < .02) continue;
      const a = min(left * W[n] / ww, depth * 1.6);
      for (let i = 0; i < 3; i++) d[n * 3 + i] += m[i] * a;
      clampNode(h, d, n * 3);
      if (W[n] > .5) c.pin[n] = 1;
      if (W[n] > .35 && !it) { fold(c, h, d, m, n, a * .7); metal.full = max(metal.full, used(h, d, m, n) * W[n]); }
    }
  }
  return max(0, dot(sub(latticeAt(c.s, d, at[0], at[1], at[2]), q0), m));
}
export const WAS = new Float64Array(252);
export function bendStep(c, kick, dt) {               // шаг решётки: пружины к запомненной форме, связи, текучесть
  const { h, d, dv, set, pin } = c, { rest, give } = h;
  WAS.set(d); c.crushT += dt;
  let big = 0;
  for (let n = 0, m = 0; n < LN; n++, m += 3) {
    if (pin[n]) { dv[m] = dv[m + 1] = dv[m + 2] = 0; continue; }
    const g = give[n], w = mix(54, 27, g), f = 1 / (1 + .6 * w * dt);
    for (let i = 0; i < 3; i++) dv[m + i] = (dv[m + i] + (set[m + i] - d[m + i]) * w * w * dt - kick[i] * .2 * g) * f;
    const l = hypot(dv[m], dv[m + 1], dv[m + 2]), k = l > 22 ? 22 / l : 1;
    for (let i = 0; i < 3; i++) d[m + i] += (dv[m + i] *= k) * dt;
  }
  for (let it = 0; it < 2; it++) for (let q = 0; q < NL; q++) {
    const a = LA[q], b = LB[q], kk = LK[q];
    const rx = rest[a] - rest[b], ry = rest[a + 1] - rest[b + 1], rz = rest[a + 2] - rest[b + 2];
    const x = rx + d[a] - d[b], y = ry + d[a + 1] - d[b + 1], z = rz + d[a + 2] - d[b + 2], la = sqrt(x * x + y * y + z * z);
    const X = rx + set[a] - set[b], Y = ry + set[a + 1] - set[b + 1], Z = rz + set[a + 2] - set[b + 2], lb = sqrt(X * X + Y * Y + Z * Z), l0 = sqrt(rx * rx + ry * ry + rz * rz);
    if (la < 1e-4) continue;
    let k = kk, e = la - lb;
    if (la > l0 * 1.08) { k = .45; e = max(e, la - l0 * 1.08); }
    if (la < l0 * .24) { k = .5; e = la - l0 * .24; }
    const ga = pin[a / 3] ? .02 : give[a / 3], gb = pin[b / 3] ? .02 : give[b / 3], f = e * k / (la * (ga + gb));
    d[a] -= x * f * ga; d[a + 1] -= y * f * ga; d[a + 2] -= z * f * ga;
    d[b] += x * f * gb; d[b + 1] += y * f * gb; d[b + 2] += z * f * gb;
  }
  for (let a = 0; a < 72; a++) {               // ряды узлов не проходят друг сквозь друга
    const b = a + 12, r = rest[b * 3] - rest[a * 3], g = r + d[b * 3] - d[a * 3];
    if (g < r * .16) { const q = r * .16 - g, t = pin[a] === pin[b] ? give[a] / (give[a] + give[b]) : pin[b]; d[a * 3] -= q * t; d[b * 3] += q * (1 - t); }
  }
  for (let n = 0, m = 0; n < LN; n++, m += 3) {
    clampNode(h, d, m);
    const ex = d[m] - set[m], ey = d[m + 1] - set[m + 1], ez = d[m + 2] - set[m + 2], l = sqrt(ex * ex + ey * ey + ez * ez), y = mix(.034, .046, give[n]);
    if (l > y) { const k = 1 - y / l; set[m] += ex * k; set[m + 1] += ey * k; set[m + 2] += ez * k; }
    for (let i = m; i < m + 3; i++) dv[i] = mix(dv[i], (d[i] - WAS[i]) / dt, .5);
    let v = hypot(dv[m], dv[m + 1], dv[m + 2]);
    if (v > 22) { const k = 22 / v; dv[m] *= k; dv[m + 1] *= k; dv[m + 2] *= k; v = 22; }
    big = max(big, l * 6, v); pin[n] = 0;
  }
  if (c.crushT > .35 && big < .06) { d.set(set); dv.fill(0); c.soft = false; }
  if (!c.bent) for (let i = 0; i < 252; i++) if (abs(d[i]) > .004) { c.bent = true; break; }
  if (c.bent) for (let w = 0; w < 4; w++) c.toe[w] = toeOf(c.s, w, d);
  c.dirty = true;
}
