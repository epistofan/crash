/* Свет ночных фонарей, посчитанный заранее: карта 400×400 м видом сверху, сколько света в каждой точке. Шейдер (night.js) берёт её одной выборкой, поэтому число фонарей на скорость не влияет.
   Каждая лампа честно отбрасывает тени от домов и гаражей; сбитая гаснет: её вклад вычитается. Без three.js */
import { GLOWS } from './city.js';
import { solids, nearby, uOf, vOf } from './world.js';
import { posts, benches } from './posts.js';
import { NIGHT } from './config.js';
import { abs, min, max, hypot, cos, sin, floor, ceil, sqrt } from './math.js';

export const SIZE = 400, N = 512, TOP = 3;     // сторона карты, м; точек; самый яркий свет
const STEP = SIZE / N, sum = new Float32Array(N * N * 3), near = [];
export const bytes = new Uint8Array(N * N * 4);
export const lamps = [];                       // { x, y, z, col, size, r, k, src - чьё: столб или ларёк, on, i0, j0, w, h, lit }
const linear = h => [h >> 16, h >> 8 & 255, h & 255].map(v => { v /= 255; return v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
/* закрыт ли луч от лампы (x, y, z) к точке земли (X, Z) телом s: пересечение отрезка с ящиком, высота луча на выходе ниже крыши */
function blocks(s, x, y, z, X, Z) {
  let t0 = 0, t1 = 1;
  if (s.t === 'cyl') { const dx = X - x, dz = Z - z, a = dx * dx + dz * dz, b = (x - s.cx) * dx + (z - s.cz) * dz, c = (x - s.cx) ** 2 + (z - s.cz) ** 2 - s.hx * s.hx, D = b * b - a * c; if (D <= 0 || a < 1e-6) return false; t0 = max(0, (-b - sqrt(D)) / a); t1 = min(1, (-b + sqrt(D)) / a); }
  else for (const [p, q, h] of [[uOf(s, x, z), uOf(s, X, Z), s.hx], [vOf(s, x, z), vOf(s, X, Z), s.hz]]) { const d = q - p; if (abs(d) < 1e-6) { if (abs(p) > h) return false; continue; } const a = (-h - p) / d, b = (h - p) / d; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); }
  return t0 < t1 && y * (1 - t1) < s.yb && y * (1 - t0) > s.y0;
}
function shine(l) {
  const { x, y, z, r, k } = l, i0 = l.i0 = max(0, floor((x - r) / STEP + N / 2)), j0 = l.j0 = max(0, floor((z - r) / STEP + N / 2)), i1 = min(N - 1, ceil((x + r) / STEP + N / 2)), j1 = min(N - 1, ceil((z + r) / STEP + N / 2)); l.w = i1 - i0 + 1; l.h = j1 - j0 + 1; l.lit = new Float32Array(l.w * l.h);
  const n = nearby(x - r, x + r, z - r, z + r, near), walls = near.slice(0, n).map(id => solids[id]).filter(s => !s.soft && !s.lamp && !s.bench && !s.booth && !s.barrel && s.t !== 'hump' && s.t !== 'wedge' && s.yb > 1.2 && (s.t !== 'cyl' || s.hx > .5) && s.yb < 39);
  for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) {
    const X = (i0 + i + .5 - N / 2) * STEP, Z = (j0 + j + .5 - N / 2) * STEP, d = hypot(X - x, Z - z); if (d >= r || walls.some(s => blocks(s, x, y, z, X, Z))) continue;
    const e = 1 - (d / r) ** 2; l.lit[j * l.w + i] = k * e * e / (1 + d * d / (y * y * 3));
  }
}
function add(l, s) { const [R, G, B] = l.rgb; for (let j = 0, q = 0; j < l.h; j++) for (let i = 0; i < l.w; i++, q++) { const v = l.lit[q]; if (!v) continue; const o = ((l.j0 + j) * N + l.i0 + i) * 3; sum[o] += v * s * R; sum[o + 1] += v * s * G; sum[o + 2] += v * s * B; } }
function write(l) { for (let j = l.j0; j < l.j0 + l.h; j++) for (let i = l.i0; i < l.i0 + l.w; i++) { const a = (j * N + i) * 3, b = (j * N + i) * 4; for (let c = 0; c < 3; c++) bytes[b + c] = sqrt(min(1, max(0, sum[a + c] / TOP))) * 255 + .5; } }      // корень: тёмным местам больше ступеней
/* после initPosts() */
export function buildField() {
  lamps.length = 0; sum.fill(0); bytes.fill(0); const L = NIGHT.lamp, put = (x, y, z, col, size, r, k, src = null) => lamps.push({ x, y, z, col, rgb: linear(col), size, r, k, src, on: true, lit: null });
  for (const p of posts) if (p.pole === 'lamp') { const s = solids[p.id]; put(s.cx + cos(s.a) * 1.6, 6.15, s.cz + sin(s.a) * 1.6, L.col, 3.4, L.r, L.k, p); }
  for (const b of benches) if (b.goods === 'stall') { const s = solids[b.id]; put(s.cx - s.sn * 1.7, 2, s.cz + s.cs * 1.7, 0xfff0cf, 0, 7.5, .9, b); }
  for (const [x, y, z, col, size, r, k] of GLOWS) put(x, y, z, col, size, r, k);
  for (const l of lamps) if (l.r) { shine(l); add(l, 1); } for (const l of lamps) if (l.r) write(l);
}
/* погасить сбитое, зажечь поставленное обратно; true - карта изменилась */
export function checkLamps() { let n = 0; for (const l of lamps) if (l.src && l.on === l.src.down) { l.on = !l.src.down; if (l.r) { add(l, l.on ? 1 : -1); write(l); } n++; } return n > 0; }
