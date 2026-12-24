/* Скаляры, vec3 и кватернионы на обычных массивах, как в пробнике */
export const { abs, min, max, sqrt, sin, cos, atan, atan2, exp, hypot, ceil, floor } = Math;
export const clamp = (v, a, b) => !(v >= a) ? a : v > b ? b : v, sat = v => clamp(v, 0, 1), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => mix(b, a, exp(-k * dt)), sgn = v => v < 0 ? -1 : 1;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => sqrt(dot(a, a));
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = len(a); return l > 1e-8 ? mul(a, 1 / l) : [0, 1, 0]; };
export const acc = (a, b, s) => { a[0] += b[0] * s; a[1] += b[1] * s; a[2] += b[2] * s; };       // a += b*s на месте
export const comb = (X, Y, Z, l) => [X[0] * l[0] + Y[0] * l[1] + Z[0] * l[2], X[1] * l[0] + Y[1] * l[1] + Z[1] * l[2], X[2] * l[0] + Y[2] * l[1] + Z[2] * l[2]];
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (v, a) => { const s = sin(a / 2); return [v[0] * s, v[1] * s, v[2] * s, cos(a / 2)]; };
export const qnorm = q => { const l = hypot(q[0], q[1], q[2], q[3]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
export const UP = [0, 1, 0];
