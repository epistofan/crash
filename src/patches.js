/* Инструменты для кузовов из лоскутов: лист, ящик, труба, барабан. Складывают треугольники по деталям p0..p17 и body (номера в parts.js) */
import * as THREE from 'three';

const { PI, sin, cos, hypot, abs } = Math;
export const mix = (a, b, t) => a + (b - a) * t, lerp = (A, B, t) => A.map((v, i) => mix(v, B[i], t)), hex = c => new THREE.Color(c).toArray();
export function kit(TUBE = hex(0x34302d), parts = {}) {       // parts - дорисовать к уже начатому кузову
  const buf = n => parts[n] ||= { p: [], c: [] };
  const patch = (name, f, nu, nv, col) => { const b = buf(name); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, A = f(u0, v0), B = f(u1, v0), C = f(u1, v1), D = f(u0, v1), c = typeof col === 'function' ? col((u0 + u1) / 2, (v0 + v1) / 2) : col; for (const q of [A, B, C, A, C, D]) { b.p.push(...q); b.c.push(...c); } } };
  const quad = (name, A, B, C, D, nu, nv, col) => patch(name, (u, v) => lerp(lerp(A, B, u), lerp(D, C, u), v), nu, nv, col);
  const box = (name, x, y, z, a, b, c, col, n = 1) => { for (const s of [-1, 1]) { quad(name, [x + s * a, y - b, z - c], [x + s * a, y - b, z + c], [x + s * a, y + b, z + c], [x + s * a, y + b, z - c], n, n, col); quad(name, [x - a, y + s * b, z - c], [x + a, y + s * b, z - c], [x + a, y + s * b, z + c], [x - a, y + s * b, z + c], n, n, col); quad(name, [x - a, y - b, z + s * c], [x + a, y - b, z + s * c], [x + a, y + b, z + s * c], [x - a, y + b, z + s * c], n, n, col); } };
  /* труба через точки; round - сечение, len - кусок сетки, чтобы гнулась плавно */
  const pipe = (name, pts, r = .028, col = TUBE, round = 6, r1 = r, len = .22) => {
    for (let i = 1; i < pts.length; i++) {
      const A = pts[i - 1], B = pts[i], d = B.map((v, k) => v - A[k]), L = hypot(...d), t = d.map(v => v / L), up = abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      let s = X(t, up); const k = hypot(...s); s = s.map(v => v / k); const o = X(t, s);
      patch(name, (u, v) => { const a = v * 2 * PI, R = mix(r, r1, u), c = lerp(A, B, u); return c.map((q, n) => q + (s[n] * cos(a) + o[n] * sin(a)) * R); }, Math.max(1, Math.round(L / len)), round, col);
    }
  };
  /* круг и барабан вдоль оси axis: 0 - x, 2 - z */
  const drum = (name, [x, y, z], r, half, axis, col, cap = col, n = 12) => { const at = (a, R, h) => axis === 2 ? [x + cos(a) * R, y + sin(a) * R, z + h] : [x + h, y + sin(a) * R, z + cos(a) * R]; patch(name, (u, v) => at(u * 2 * PI, r, mix(-half, half, v)), n, 1, col); for (const s of [-1, 1]) patch(name, (u, v) => at(u * 2 * PI, r * v, s * half), n, 1, cap); };

  const done = () => { const out = {}; for (const [n, b] of Object.entries(parts)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.computeVertexNormals(); g.computeBoundingBox(); out[n] = g; } return out; };
  return { patch, quad, box, pipe, drum, done };
}
