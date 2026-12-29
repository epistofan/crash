/* Багги «Блоха»: трубчатый каркас, мотор снаружи, вместо кузова четыре листа. Детали с теми же номерами, что у обычных машин (parts.js), поэтому так же мнётся и теряет их.
   Оси машины: x вперёд, y вверх от земли, z вправо. Строится из лоскутов, как carModels.js */
import * as THREE from 'three';

const { PI, sin, cos, hypot, abs } = Math, mix = (a, b, t) => a + (b - a) * t, lerp = (A, B, t) => A.map((v, i) => mix(v, B[i], t));
export function buildBuggy(paint, stripe, spikes) {
  const hex = c => new THREE.Color(c).toArray(), P = hex(paint), CR = hex(stripe ?? paint), TUBE = hex(0x34302d), DK = hex(0x15110f), MET = hex(0x8c8a86), CHR = hex(0xc9c7c0), RED = hex(0xb01410), LMP = hex(0xfff6dc), SEAT = hex(0x2f2a2c), SPRING = hex(0xe8b21c), CAN = hex(0x4f6b3a), WHITE = hex(0xf3ead6);
  const parts = {}, buf = n => parts[n] ||= { p: [], c: [] };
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

  /* ---- каркас ---- */
  const both = f => { for (const k of [-1, 1]) f(k); };
  both(k => {
    pipe('body', [[1.62, .50, k * .22], [1.20, .42, k * .38], [.55, .40, k * .50], [-.60, .40, k * .55], [-1.40, .44, k * .36]], .034);               // пол
    pipe('body', [[1.60, .66, k * .22], [.52, .98, k * .50], [-.58, .96, k * .56], [-1.42, .82, k * .36]], .030);                                     // пояс
    pipe('body', [[.52, .98, k * .50], [.10, 1.50, k * .38], [-.60, 1.55, k * .40], [-1.42, .82, k * .36], [-1.40, .44, k * .36]], .034);             // стойка, крыша, задний подкос
    pipe('body', [[-.60, .40, k * .55], [-.58, .96, k * .56], [-.60, 1.55, k * .40]], .036); pipe('body', [[.55, .40, k * .50], [.52, .98, k * .50]], .03);
    pipe('body', [[1.62, .50, k * .22], [1.60, .66, k * .22]], .03); pipe('body', [[.52, .98, k * .50], [1.20, .42, k * .38]], .022); pipe('body', [[-.58, .96, k * .56], [-1.40, .44, k * .36]], .022);
    pipe('body', [[.10, 1.50, k * .38], [-.60, 1.55, -k * .40]], .02);                                                                               // крест на крыше
    /* рычаги и амортизаторы до ступиц */
    for (const [ax, y] of [[1.22, .95], [-1.10, 1.00]]) { for (const e of [-.2, .2]) pipe('body', [[ax + e, .42, k * .36], [ax, .40, k * .78]], .024, MET); pipe('body', [[ax, .43, k * .70], [ax, .43, k * .88]], .05, DK); pipe('body', [[ax - .06, y, k * .34], [ax - .02, .50, k * .70]], .022, CHR); for (let i = 0; i < 5; i++) { const t = .22 + i * .13, c = lerp([ax - .06, y, k * .34], [ax - .02, .50, k * .70], t), e = lerp([ax - .06, y, k * .34], [ax - .02, .50, k * .70], t + .07); pipe('body', [c, e], .062, SPRING, 7); } pipe('body', [[ax - .06, y, k * .34], [ax > 0 ? .62 : -.72, .96, k * (ax > 0 ? .47 : .54)]], .024); }
  });
  for (const [x, y, z] of [[1.62, .50, .22], [1.60, .66, .22], [.55, .40, .50], [.52, .98, .50], [.10, 1.50, .38], [-.60, 1.55, .40], [-.58, .96, .56], [-1.42, .82, .36], [-1.40, .44, .36], [1.16, .95, .34], [-1.16, 1.0, .34]]) pipe('body', [[x, y, -z], [x, y, z]], .028);
  pipe('body', [[-.60, 1.50, -.38], [-.60, .45, .50]], .022);                                                    // диагональ дуги
  quad('body', [1.55, .43, -.24], [1.55, .43, .24], [.5, .39, .5], [.5, .39, -.5], 3, 5, DK); quad('body', [.5, .39, -.5], [.5, .39, .5], [-.62, .39, .54], [-.62, .39, -.54], 3, 5, DK);
  quad('body', [-.62, .40, -.5], [-.62, .40, .5], [-.62, .94, .5], [-.62, .94, -.5], 4, 3, DK);                  // перегородка

  /* ---- мотор снаружи: воздушник с вентилятором, две трубы вверх ---- */
  box('body', -1.06, .60, 0, .26, .17, .22, MET, 2); drum('body', [-1.06, .84, 0], .19, .13, 0, DK, MET); drum('body', [-1.36, .84, 0], .06, .05, 0, CHR); for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) box('body', -1.24 + i * .115, .58, k * .30, .035, .13, .09, CHR); pipe('body', [[-1.06, .54, k * .38], [-1.50, .54, k * .30], [-1.62, .72, k * .20], [-1.72, 1.16, k * .20]], .045, CHR, 7, .045); pipe('body', [[-1.72, 1.16, k * .20], [-1.76, 1.32, k * .20]], .045, DK, 7, .06); }
  drum('body', [-.80, .74, 0], .15, .28, 2, RED);                                                                // бак

  /* ---- кресла, панель, рычаг ---- */
  both(k => { const y = .52; box('body', -.22, y, k * .27, .23, .06, .20, SEAT); quad('body', [-.42, y, k * .07], [-.42, y, k * .47], [-.58, y + .62, k * .42], [-.58, y + .62, k * .12], 3, 4, SEAT); box('body', -.55, y + .72, k * .27, .035, .07, .09, SEAT); });
  box('body', .48, .90, 0, .06, .07, .46, DK, 3); pipe('body', [[.12, .42, 0], [.08, .74, 0]], .014, CHR); box('body', .08, .77, 0, .03, .03, .03, RED);

  /* ---- съёмное ---- */
  for (const y of [.40, .66]) pipe('p0', [[1.60, y, -.62], [1.76, y, -.44], [1.80, y, 0], [1.76, y, .44], [1.60, y, .62]], .036, CHR, 7); for (const z of [-.44, 0, .44]) pipe('p0', [[1.78, .40, z], [1.78, .66, z]], .026, CHR); if (spikes) for (let i = -2; i <= 2; i++) pipe('p0', [[1.80, .53, i * .2], [2.04, .55, i * .2]], .05, MET, 5, .004);
  pipe('p1', [[-1.50, .50, -.60], [-1.72, .50, -.40], [-1.74, .50, .40], [-1.50, .50, .60]], .036, CHR, 7); for (const z of [-.3, .3]) { pipe('p1', [[-1.42, .50, z], [-1.73, .50, z]], .026, CHR); box('p1', -1.76, .58, z, .02, .045, .07, RED); }
  const band = k => stripe !== null && abs(k) > 1 / 7 && abs(k) < 3 / 7 ? CR : P;
  patch('p2', (u, v) => { const k = v * 2 - 1, w = mix(.47, .22, u); return [mix(.56, 1.58, u), mix(1.0, .70, u) + .05 * (1 - k * k) * (1 - u * .5), k * w]; }, 8, 14, (u, v) => band(v * 2 - 1)); both(k => patch('p2', (u, v) => [mix(.56, 1.58, u), mix(mix(1.0, .70, u), mix(.78, .54, u), v), k * (mix(.47, .22, u) + .012)], 7, 2, P)); quad('p2', [1.60, .54, -.22], [1.60, .54, .22], [1.58, .70, .22], [1.58, .70, -.22], 3, 1, P);        // нос
  drum('p3', [-1.20, 1.16, 0], .36, .11, 0, DK, DK, 14); for (const s of [-1, 1]) drum('p3', [-1.20 + s * .10, 1.16, 0], .17, .03, 0, CHR, CHR, 6);                                                       // запаска
  box('p3', -.86, 1.12, .30, .07, .16, .12, CAN, 2); box('p3', -.86, 1.30, .30, .03, .025, .05, DK);              // канистра
  both(k => {                                    // борта с номером
    const n = k > 0 ? 'p5' : 'p4', z = (x, y) => k * (mix(.50, .56, (.5 - x) / 1.08) + .035 + (y - .4) * .01), D = 14; quad(n, [.50, .44, z(.5, .44)], [-.56, .44, z(-.56, .44)], [-.56, .90, z(-.56, .9)], [.48, .92, z(.48, .92)], 7, 4, (u, v) => stripe !== null && v > .74 ? CR : P);
    patch(n, (u, v) => { const a = u * 2 * PI, x = -.04 + cos(a) * .17 * v, y = .66 + sin(a) * .17 * v; return [x, y, z(x, y) + k * .012]; }, D, 1, WHITE); const bar = (x0, y0, x1, y1, w) => quad(n, [x0 - w, y0, z(x0, y0) + k * .022], [x0 + w, y0, z(x0, y0) + k * .022], [x1 + w, y1, z(x1, y1) + k * .022], [x1 - w, y1, z(x1, y1) + k * .022], 1, 1, DK), m = k;
    bar(-.04, .745, -.04, .775, .08); bar(-.04 - m * .02, .56, -.04 + m * .058, .75, .022);                      // семёрка читается с обеих сторон
    const L = k > 0 ? 'p17' : 'p16'; drum(L, [1.42, .90, k * .25], .105, .045, 0, CHR, LMP); pipe(L, [[1.40, .70, k * .24], [1.40, .82, k * .25]], .018, TUBE);
    quad(k > 0 ? 'p11' : 'p10', [.52, 1.0, k * .50], [.12, 1.0, k * .52], [.26, 1.20, k * .47], [.38, 1.20, k * .455], 2, 2, P);
  });
  quad('p8', [.54, 1.01, -.48], [.54, 1.01, .48], [.36, 1.24, .44], [.36, 1.24, -.44], 6, 3, P); quad('p9', [-.64, 1.0, -.44], [-.64, 1.0, .44], [-.64, 1.36, .40], [-.64, 1.36, -.40], 4, 3, P);
  for (const z of [-.27, -.09, .09, .27]) drum('body', [.08, 1.60, z], .075, .04, 0, DK, LMP, 9);                 // люстра на крыше
  pipe('body', [[-1.40, .82, .34], [-1.52, 2.05, .36]], .008, DK, 4); quad('body', [-1.52, 2.05, .36], [-1.85, 2.0, .38], [-1.84, 1.84, .38], [-1.505, 1.88, .36], 3, 2, (u) => u > .5 ? RED : CR);         // флажок
  const out = {}; for (const [n, b] of Object.entries(parts)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.computeVertexNormals(); g.computeBoundingBox(); out[n] = g; } return out;
}
