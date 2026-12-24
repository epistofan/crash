/* Те же add, sub, mul..., что в math.js, но результат берётся из общего запаса векторов, а не создаётся.
   Правило: такой вектор живёт до следующего resetPool() (его зовут stepWorld и начало кадра). Чтобы хранить дольше, скопировать: copy(куда, что) */
import { sqrt, sin, cos, hypot } from './math.js';

const pool = []; let used = 0;
export function resetPool() { used = 0; }
export function vec(x, y, z) { let o = pool[used]; if (o === undefined) o = pool[used] = [.5, .5, .5]; used++; o[0] = x; o[1] = y; o[2] = z; return o; }
export function copy(o, a) { for (let i = 0; i < a.length; i++) o[i] = a[i]; return o; }

export const at3 = (P, m) => vec(P[m], P[m + 1], P[m + 2]);                                                     // узел из плоского массива
export const add = (a, b) => vec(a[0] + b[0], a[1] + b[1], a[2] + b[2]), sub = (a, b) => vec(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mul = (a, s) => vec(a[0] * s, a[1] * s, a[2] * s);
export const cross = (a, b) => vec(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
export const norm = a => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); return l > 1e-8 ? mul(a, 1 / l) : vec(0, 1, 0); };
export const comb = (X, Y, Z, l) => vec(X[0] * l[0] + Y[0] * l[1] + Z[0] * l[2], X[1] * l[0] + Y[1] * l[1] + Z[1] * l[2], X[2] * l[0] + Y[2] * l[1] + Z[2] * l[2]);
export const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
/* повернуть q на угол a вокруг единичной оси (x, y, z), на месте */
export function qturn(q, x, y, z, a) {
  const s = sin(a / 2), X = x * s, Y = y * s, Z = z * s, W = cos(a / 2), b0 = q[0], b1 = q[1], b2 = q[2], b3 = q[3];
  const r0 = W * b0 + X * b3 + Y * b2 - Z * b1, r1 = W * b1 - X * b2 + Y * b3 + Z * b0, r2 = W * b2 + X * b1 - Y * b0 + Z * b3, r3 = W * b3 - X * b0 - Y * b1 - Z * b2, l = hypot(r0, r1, r2, r3);
  q[0] = r0 / l; q[1] = r1 / l; q[2] = r2 / l; q[3] = r3 / l;
}
