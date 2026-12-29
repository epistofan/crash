/* Завод: цех с пилообразной крышей, трубы, градирня, козловой кран, силосы, эстакада, бетонный забор. Только рисунок, твёрдые тела - в kinds.js. Без three.js.
   Оси вещи: u вдоль, y вверх, v вперёд. Слои: 0 даёт тень; 1 - стёкла и мелочь без тени, поэтому сквозь фонари крыши в цех падает солнце; 2 - видно только вблизи */
const { PI, sin, cos, round, hypot } = Math, rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], tone = (c, k) => c.map(v => Math.min(1, v * k));
export { rgb, tone };
const BRICK = rgb(0x9a5140), PIER = rgb(0x7d4032), CONC = rgb(0xa9a294), DARK = rgb(0x2f3236), STEEL = rgb(0x6a7279), ROOF = rgb(0x55565c), FRAME = rgb(0xc9c6b8), YELLOW = rgb(0xdba02a), RED = rgb(0xb32b22), WHITE = rgb(0xe6e0d2), GREEN = rgb(0x4d6b58), RUST = rgb(0x7f4c35), TIN = rgb(0xb0b4b2), PANE = [0x54707e, 0x486270, 0x6a8791, 0x3b515d].map(rgb), HOT = rgb(0xffa53a);
export const HALL = { h: 9, door: 6.5, gate: 8, side: 6, tooth: 12, col: 9.6 };                                  // высота стен и ворот, полуширина торцевых и боковых ворот, шаг крыши, ряд колонн от оси, м
export const COOLER = { r: 23, n: 9, y: 6 };                                                                     // градирня: радиус по опорам, сколько опор, где начинается оболочка

const mid = p => p.reduce((s, q) => s.map((v, i) => v + q[i] / p.length), [0, 0, 0]);
/* грань, которая смотрит в сторону out (в осях вещи) */
export function face(b, p, out, c, l = 0) { const [A, B, C] = p, e = B.map((q, i) => q - A[i]), f = C.map((q, i) => q - A[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) p = [...p].reverse(); b.put(p.map(q => b.at(...q)), c, l); }
export const both = (b, p, out, c, l) => { face(b, p, out, c, l); face(b, p, out.map(v => -v), c, l); };
/* балка между двумя точками */
export function beam(b, P, Q, w, c, l = 0) {
  const d = Q.map((q, i) => q - P[i]), L = hypot(...d), t = d.map(v => v / L), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0], cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let s = cr(t, up); const k = hypot(...s); s = s.map(v => v / k * w / 2); const r = cr(t, s), at = (p, i, j) => p.map((v, n) => v + s[n] * i + r[n] * j);
  for (const [i, j, m, n] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) face(b, [at(P, i, j), at(P, m, n), at(Q, m, n), at(Q, i, j)], s.map((v, q) => v * (i + m) + r[q] * (j + n)), c, l);
}
/* выпуклая звезда с двух сторон: axis - куда смотрит, at - место по этой оси, c - центр по второй */
export function star(b, at, y, c, R, thick, axis, col = RED) {
  const p = (d, h, e) => axis === 'u' ? [at + e, y + h, d] : [c + d, y + h, at + e], pt = k => { const q = PI / 2 + k * PI / 5, r = k & 1 ? R * .39 : R; return p(cos(q) * r + (axis === 'u' ? c : 0), sin(q) * r, 0); };
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) face(b, [pt(i), pt(i + 1), p(axis === 'u' ? c : 0, 0, s * thick)], axis === 'u' ? [s, 0, 0] : [0, 0, s], tone(col, i & 1 ? 1.3 : .95));
}
/* окно из стёкол, видно с обеих сторон: at(вдоль, вверх) - точка стены */
function glass(b, at, out, a0, a1, y0, y1, nx, ny, rnd) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = a0 + (a1 - a0) * i / nx, e = a0 + (a1 - a0) * (i + 1) / nx, y = y0 + (y1 - y0) * j / ny, t = y0 + (y1 - y0) * (j + 1) / ny, r = rnd(); if (r < .05) continue; both(b, [at(a, y), at(e, y), at(e, t), at(a, t)], out, r > .93 ? HOT.map((v, k) => (v + PANE[0][k]) / 2) : PANE[rnd() * 4 | 0], 1); }
}

/* буквы 5×7 на крыше: строка - семь цифр по основанию 32 */
const FONT = { А: 'ehhvhhh', Б: 'vgguhhu', В: 'uhhuhhu', Г: 'vgggggg', Д: '6aaaavh', З: 'eh161he', О: 'ehhhhhe' };
function letters(b, text, y, v, px) { [...text].forEach((ch, k) => { const u0 = (k * 6 - (text.length * 6 - 1) / 2) * px; [...FONT[ch]].forEach((r, j) => { const bits = parseInt(r, 32); for (let i = 0; i < 5; i++) if (bits >> 4 - i & 1) { let e = i; while (e < 4 && bits >> 3 - e & 1) e++; b.box(u0 + (i + e + 1) / 2 * px, y + (6.5 - j) * px, v, (e - i + 1) * px, px, .3, RED); i = e; } }); }); }

export const PLANT = {
  /* w кратно 12; open - ворота с четырёх сторон, внутри колонны и мостовой кран */
  hall(b, { w, d, open }, rnd) {
    const { h: H, door, gate, side, tooth, col } = HALL, RISE = 3.6, W = w / 2, D = d / 2, bays = round(w / 6);
    for (const s of [-1, 1]) {
      const v = s * (D - .2), at = (u, y) => [u, y, v];
      for (let i = 0; i < bays; i++) {
        const u = -W + i * 6 + 3, c = tone(BRICK, .95 + rnd() * .1); b.box(u, 8.2, v, 6, 1.6, .4, c);
        if (open && Math.abs(u) < side) { b.box(u, (door + 7.4) / 2, v, 6, 7.4 - door, .4, c); continue; }
        b.box(u, 1.2, v, 6, 2.4, .4, c); if (!open) b.box(u, 4.9, v - s * .35, 6, 5, .2, DARK);          // темнота за стеклом: отступ, чтобы не мерцала сквозь него
       
        glass(b, at, [0, 0, s], u - 2.65, u + 2.65, 2.4, 7.4, 3, 3, rnd); for (const q of [-.88, .88]) b.box(u + q, 4.9, v, .1, 5, .12, FRAME, 1); for (const y of [4.07, 5.73]) b.box(u, y, v, 5.3, .1, .12, FRAME, 1);
      }
      for (let i = 0; i <= bays; i++) { const u = -W + i * 6; if (!(open && Math.abs(u) < side - .1)) b.box(u, H / 2, v, .75, H, .75, PIER); }
      b.box(0, H + .1, v + s * .1, w + .6, .3, .7, CONC);
    }
    for (const s of [-1, 1]) {                   // торцы с большими воротами
      const u = s * (W - .2), L = D - gate; for (const e of [-1, 1]) { b.box(u, H / 2, e * (gate + L / 2), .4, H, L, BRICK); if (L > 5) { const at = (v, y) => [u + s * .3, y, v]; glass(b, at, [s, 0, 0], e * (gate + L / 2) - L * .3, e * (gate + L / 2) + L * .3, 2.4, 7, 4, 3, rnd); } b.box(u, H / 2, e * gate, .7, H, .7, PIER); }
      b.box(u, (door + H) / 2, 0, .4, H - door, gate * 2, BRICK); b.box(u + s * .22, door + .2, 0, .1, .4, gate * 2, YELLOW, 1); b.box(u, H + .1, 0, .7, .3, d, CONC);
      if (!open) { b.box(u, door / 2, 0, .3, door, gate * 2, GREEN); for (const e of [-1, 1]) b.box(u + s * .17, door / 2, e * gate / 2, .06, door * .9, gate * .86, tone(GREEN, .82), 1); }
      else for (const e of [-1, 1]) b.box(u - s * .5, door / 2, e * (gate + 2.6), .15, door, 5, GREEN);          // створки откачены внутрь
    }
    for (let u = -W; u < W - .1; u += tooth) {   // крыша: стекло смотрит на -u, скат опускается к следующему стеклу
      const T = H + RISE, e = u + tooth, c = tone(ROOF, .92 + rnd() * .16); face(b, [[u, T, D], [e, H + .25, D], [e, H + .25, -D], [u, T, -D]], [RISE, tooth, 0], c); if (open) face(b, [[u, T - .15, D], [e, H + .1, D], [e, H + .1, -D], [u, T - .15, -D]], [-RISE, -tooth, 0], tone(c, .8));
      for (const s of [-1, 1]) { both(b, [[u, H, s * (D - .1)], [e, H, s * (D - .1)], [u, T, s * (D - .1)]], [0, 0, s], BRICK, 0); beam(b, [u, T + .08, s * D], [e, H + .3, s * D], .35, CONC); }
      glass(b, (v, y) => [u + .05, y, v], [-1, 0, 0], -D + .3, D - .3, H + .3, T - .2, round(d / 3), 2, rnd); for (const y of [H + .2, T - .1]) b.box(u, y, 0, .25, .3, d, FRAME, 1);
      b.tube('y', u + tooth * .55, H + RISE * .45 + .8, -D * .5, 1.6, .7, .7, 7, STEEL, DARK); b.tube('y', u + tooth * .55, H + RISE * .45 + .8, D * .5, 1.6, .7, .7, 7, STEEL, DARK);
    }
    if (!open) return;
    for (const s of [-1, 1]) { for (let u = side; u < W; u += tooth) for (const e of [-1, 1]) { b.box(e * u, H / 2, s * col, .6, H, .6, CONC); b.box(e * u, .7, s * col, .66, 1.1, .66, YELLOW, 1); } b.box(0, 7.2, s * col, w - 1, .7, .35, STEEL); }
    for (let u = side; u < W; u += tooth) for (const e of [-1, 1]) { b.box(e * u, H - .1, 0, .35, .4, d - .6, STEEL); for (const v of [-13, 0, 13]) if (Math.abs(v) < D) b.box(e * u, H - .45, v, 1.6, .16, .6, rgb(0xffe9b0), 1); }
    for (const u of [-W * .55, W * .45]) { for (const e of [-.9, .9]) b.box(u + e, 7.85, 0, .4, .7, col * 2 + .6, YELLOW); b.box(u, 8.1, 3, 2.4, .7, 1.8, DARK); b.box(u, 7, 3, .07, 1.7, .07, DARK, 1); b.box(u, 6.1, 3, .7, .5, .5, YELLOW, 1); }
  },
  stack(b, h) {
    const r = y => 2.3 - 1.05 * y / h; b.box(0, .7, 0, 5.8, 1.4, 5.8, CONC); const cut = [1.4, h * .3, h * .55, h * .72, h * .79, h * .86, h * .93, h];
    for (let i = 0; i < 7; i++) b.tube('y', 0, (cut[i] + cut[i + 1]) / 2, 0, cut[i + 1] - cut[i], r(cut[i]), r(cut[i + 1]), 10, i < 3 ? tone(BRICK, .96 + i * .05) : i & 1 ? RED : WHITE, DARK);
    b.tube('y', 0, h + .2, 0, .5, r(h) + .18, r(h) + .18, 10, CONC, DARK); for (const y of [h * .3, h * .55]) b.tube('y', 0, y, 0, .35, r(y) + .12, r(y) + .12, 10, STEEL);
    for (const k of [-.25, .25]) beam(b, [k, 1.4, r(0) + .12], [k, h, r(h) + .3], .08, STEEL, 1); for (let y = 2.5; y < 20; y += .9) b.box(0, y, r(y) + .2, .5, .06, .06, STEEL, 2);
  },
  /* градирня: гиперболоид на косых опорах, внутри пусто */
  cooler(b) {
    const { r: R, n, y: Y } = COOLER, N = 27, ring = [[Y, 21.6], [14, 18.2], [24, 15.2], [33, 14.2], [40, 14.6], [44, 15.3]], P = (i, [y, r], k = 0) => { const q = i / N * 2 * PI; return [cos(q) * (r - k), y, sin(q) * (r - k)]; };
    for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < N; i++) { const q = (i + .5) / N * 2 * PI, out = [cos(q), 0, sin(q)], c = tone(j === 4 ? RED : CONC, (i * 7 % 5 - 2) * .012 + 1.06 - j * .015); face(b, [P(i, ring[j]), P(i + 1, ring[j]), P(i + 1, ring[j + 1]), P(i, ring[j + 1])], out, c); face(b, [P(i, ring[j], .4), P(i + 1, ring[j], .4), P(i + 1, ring[j + 1], .4), P(i, ring[j + 1], .4)], out.map(v => -v), tone(CONC, .78), 1); }
    for (let i = 0; i < N; i++) { const q = (i + .5) / N * 2 * PI; for (const [k, s, up] of [[0, Y, -1], [5, 44, 1]]) face(b, [P(i, [s, ring[k][1]]), P(i + 1, [s, ring[k][1]]), P(i + 1, [s, ring[k][1]], .4), P(i, [s, ring[k][1]], .4)], [0, up, 0], tone(CONC, .9), 1); }
    for (let i = 0; i < n; i++) { const q = i / n * 2 * PI, A = [cos(q) * R, 0, sin(q) * R]; b.tube('y', A[0], .5, A[2], 1, .85, .85, 8, CONC); for (const s of [-1, 1]) { const e = q + s * .3; beam(b, [A[0], .8, A[2]], [cos(e) * 21.4, Y + .2, sin(e) * 21.4], .7, CONC); } }
  },
  silos(b, n) {
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 5.4; for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(u + s * 1.6, 1.8, e * 1.6, .4, 3.6, .4, CONC); b.tube('y', u, 2.6, 0, 2, .5, 2.4, 9, STEEL); b.tube('y', u, 8.6, 0, 10, 2.4, 2.4, 9, tone(TIN, .96 + (i & 1) * .07)); b.tube('y', u, 14.2, 0, 1.2, 2.4, .7, 9, STEEL); for (const y of [6.5, 10]) b.tube('y', u, y, 0, .2, 2.48, 2.48, 9, STEEL, STEEL, 1); }
    b.box(0, 15.8, 0, (n - 1) * 5.4 + 3, 2, 1.8, GREEN);
  },
  /* козловой кран: ноги по v, между ними проезд; s - пролёт */
  gantry(b, s) {
    const V = s / 2, H = 9; for (const v of [-V, V]) { b.box(0, .06, v, 20, .12, .5, STEEL, 1); for (const e of [-1, 1]) { beam(b, [e * 2.4, .7, v], [e * .8, H, v], .42, YELLOW); b.box(e * 2.4, .5, v, 1.4, .7, .6, DARK); } b.box(0, 2.6, v, 4.2, .3, .3, YELLOW); }
    for (const e of [-.8, .8]) { b.box(e, H, 0, .35, .35, s + 5, YELLOW); b.box(e, H + 1.5, 0, .25, .25, s + 5, YELLOW); const n = round((s + 5) / 2); for (let i = 0; i < n; i++) { const v = -V - 2.5 + i * (s + 5) / n, q = v + (s + 5) / n; beam(b, [e, H + (i & 1 ? 1.5 : 0), v], [e, H + (i & 1 ? 0 : 1.5), q], .15, YELLOW, 1); } }
    b.box(0, H + 2, s * .15, 2.3, .9, 2, DARK); for (const e of [-.3, .3]) b.box(e, H - 1.2, s * .15, .06, 4.6, .06, DARK, 1); b.box(0, H - 3.6, s * .15, .9, .7, .6, YELLOW); b.box(1.7, H - 1, -V + 2, 1.5, 1.8, 1.8, WHITE); b.box(2.47, H - .8, -V + 2, .05, .8, 1.4, PANE[3], 1);
  },
  rack(b, w) {
    const n = round(w / 9); for (let i = 0; i <= n; i++) { const u = -w / 2 + .3 + i * (w - .6) / n; for (const s of [-1, 1]) b.box(u, 2.8, s * 1.1, .35, 5.6, .35, CONC); b.box(u, 5.7, 0, .35, .3, 3, CONC); }
    for (const [v, r, c] of [[-.85, .42, TIN], [.1, .34, YELLOW], [.9, .28, GREEN]]) { b.tube('u', 0, 5.85 + r, v, w + 1, r, r, 7, c); for (let u = -w / 2 + 4; u < w / 2; u += 9) b.tube('u', u, 5.85 + r, v, .2, r + .1, r + .1, 7, DARK, DARK, 1); }
  },
  /* забор из плит с ромбами */
  slabs(b, w, rnd) {
    const n = Math.max(1, round(w / 3)), s = w / n; for (let i = 0; i < n; i++) { const u = -w / 2 + s * (i + .5), c = tone(CONC, .94 + rnd() * .14); b.box(u, 1.3, 0, s - .1, 2.4, .2, c); b.box(u - s / 2, 1.4, 0, .32, 2.8, .32, tone(CONC, .85)); for (const e of [-1, 1]) for (let q = 0; q < 3; q++) for (const y of [.8, 1.85]) { const a = u + (q - 1) * s * .31; for (const k of [-1, 1]) face(b, [[a - .4, y, e * .11], [a + .4, y, e * .11], [a, y + k * .46, e * .11]], [0, 0, e], tone(c, k > 0 ? .8 : 1.12), 2); } }
  },
  gateway(b, w) { for (const s of [-1, 1]) { b.box(s * w / 2, 3.6, 0, 1.4, 7.2, 1.4, BRICK); b.box(s * w / 2, 7.35, 0, 1.8, .3, 1.8, CONC); b.box(s * w / 2, .3, 0, 1.7, .6, 1.7, CONC); } b.box(0, 7.1, 0, w - 1.4, .3, .5, STEEL); b.box(0, 9.3, 0, w - 1.4, .3, .5, STEEL); },
  tank(b) { b.tube('y', 0, .2, 0, .4, 5.4, 5.4, 14, CONC); b.tube('y', 0, 3.9, 0, 7, 5, 5, 14, WHITE); b.tube('y', 0, 7.9, 0, 1, 5, .6, 14, TIN); b.tube('y', 0, 5.6, 0, .7, 5.04, 5.04, 14, RED, RED, 1); for (let i = 0; i < 14; i++) { const q = i * .13 + .4; b.box(cos(q) * 5.35, .7 + i * .5, sin(q) * 5.35, .9, .1, .9, STEEL, 2); } },
  pipes(b, n, rnd) { for (let r = 0; r < n; r++) for (let i = 0; i < n - r + 1; i++) { const v = (i - (n - r) / 2) * 1.3, y = .65 + r * 1.12, c = tone(RUST, .8 + rnd() * .5); b.tube('u', rnd() * .4 - .2, y, v, 9, .64, .64, 9, c, DARK); } },
  machine(b, k) {
    const c = [GREEN, rgb(0x4f6a80), rgb(0x8a8570)][k % 3];
    if (k === 3) { b.box(0, 2.2, 0, 4.4, 4.4, 4, PIER); b.box(0, 4.7, 0, 4.8, .6, 4.4, STEEL); b.box(0, 1.8, 2.03, 2.4, 1.8, .1, HOT, 1); b.box(0, 1.8, 2.09, 1.7, 1.1, .1, rgb(0xffe08a), 1); b.tube('y', 0, 6.8, 0, 4, .7, .7, 8, DARK); return; }
    b.box(0, .5, 0, 4.4, 1, 2.4, DARK); if (k === 1) { for (const s of [-1, 1]) b.box(s * 1.6, 2.6, 0, .8, 4, 1.8, c); b.box(0, 4.8, 0, 4.2, 1.3, 2, c); b.box(0, 3.2, 0, 1.6, 2.2, 1.4, TIN); b.box(0, 4.8, 1.02, 3, .3, .05, YELLOW, 1); }
    else { b.box(-1.5, 1.7, 0, 1.3, 1.6, 2, c); b.box(1.6, 1.4, 0, 1, .9, 1.6, c); b.tube('u', .1, 1.75, 0, 2.4, .3, .3, 8, TIN); b.box(-1.5, 1.9, 1.03, .7, .6, .05, WHITE, 1); }
  },
  /* стелы у старта. f: каким концом (по u) стоят к едущему, туда смотрят звезда и орбиты, а +v - к улице. Подножие 16×3,4 м */
  stela(b, { kind, side: f }, rnd) {
    const GRAN = rgb(0x6d4a44), GRAN2 = rgb(0x86605a), TI = rgb(0xc3cacf), GOLD = rgb(0xe0b040), TILE = kind ? [0xb8342a, 0xd9742c, 0xe6b84a, 0xeadfc4, 0x8a2822] : [0x1f4f7c, 0x3b86ad, 0x86c2cc, 0xeadfc4, 0x173a5c], col = TILE.map(rgb);
    b.box(0, .5, 0, 16, 1, 3.4, GRAN); b.box(0, 1.2, 0, 15.4, .4, 2.9, GRAN2);
    /* мозаика к улице: лучи от солнца, плитка 0,5 м; с изнанки бетон */
    const L0 = -7.3, L1 = 7.3, Y0 = 1.4, Y1 = 4.9; b.box(0, (Y0 + Y1) / 2, -.6, L1 - L0, Y1 - Y0, .5, CONC); b.box(0, Y1 + .12, -.6, L1 - L0 + .3, .24, .8, WHITE); b.box(-f * (kind ? 2 : 3.2), 5.7, -.55, kind ? 10.6 : 8.2, 1.15, .2, WHITE);
    const n = 28, m = 6, su = f * -3.4, sy = Y0 + .4; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const u = L0 + .15 + (i + .5) * (L1 - L0 - .3) / n, y = Y0 + .1 + (j + .5) * (Y1 - Y0 - .2) / m, d = hypot(u - su, y - sy), q = Math.atan2(y - sy, u - su), w = (L1 - L0 - .3) / n / 2 - .02, h = (Y1 - Y0 - .2) / m / 2 - .02;
      const c = d < 1.25 ? (kind ? GOLD : WHITE) : d < 1.8 ? col[4] : col[(Math.floor(q * 5.1 + (kind ? 0 : d * .55)) % 4 + 4) % 4]; face(b, [[u - w, y - h, -.33], [u + w, y - h, -.33], [u + w, y + h, -.33], [u - w, y + h, -.33]], [0, 0, 1], tone(c, .88 + rnd() * .24), 1);
    }
    const plate = (pts, u, c, l) => { for (const s of [-1, 1]) face(b, pts.map(([v, y]) => [u + s * .01, y, v]), [s, 0, 0], c, l); };
    if (!kind) {                                 // космос: титановый шлейф изгибается вверх к ракете
      const N = 9, H = 20, U = t => f * (5.2 - 7.4 * Math.pow(t, .62)), hw = t => 1.35 * (1 - t) + .22, th = t => 1.5 * (1 - t) + .25, Y = t => 1.4 + t * (H - 1.4);
      for (let i = 0; i < N; i++) { const a = i / N, e = (i + 1) / N, P = (t, s, q) => [U(t) + s * th(t), Y(t), q * hw(t)], c = tone(TI, .92 + (i & 1) * .08); for (const s of [-1, 1]) { face(b, [P(a, s, -1), P(a, s, 1), P(e, s, 1), P(e, s, -1)], [s, .2, 0], c); face(b, [P(a, -1, s), P(a, 1, s), P(e, 1, s), P(e, -1, s)], [0, 0, s], tone(c, .86)); } }
      const x = U(1), T = H; b.tube('y', x, T + 1.5, 0, 3, .62, .62, 9, WHITE); b.tube('y', x, T + 3.8, 0, 1.6, .62, .06, 9, RED); b.tube('y', x, T - .15, 0, .5, .75, .5, 9, DARK); b.tube('y', x, T + 2.1, 0, .3, .65, .65, 9, RED, RED, 1);
      for (let k = 0; k < 4; k++) { const q = k * PI / 2 + PI / 4, C = cos(q), S = sin(q); both(b, [[x + C * .55, T + 1.6, S * .55], [x + C * 1.35, T + .1, S * 1.35], [x + C * 1.35, T - .7, S * 1.35], [x + C * .55, T + .2, S * .55]], [-S, 0, C], RED); }
      const Q = .62, cu = U(Q), cy = Y(Q); for (const tilt of [-.95, 0, .95]) { const R = 3.5, r = 1.25, K = 18, P = i => { const q = i / K * 2 * PI, v = cos(q) * R, y = sin(q) * r; return [cu + f * sin(q) * 1.6, cy + v * sin(tilt) + y * cos(tilt), v * cos(tilt) - y * sin(tilt)]; }; for (let i = 0; i < K; i++) beam(b, P(i), P(i + 1), .17, GOLD); const s = P(3 + tilt * 5 | 0); b.box(s[0], s[1], s[2], .55, .55, .55, RED); }
    } else {                                     // труд: два пилона, между ними шестерня со звездой
      const u = f * 4.2; for (const [s, h] of [[-1, 20.5], [1, 17.5]]) { b.box(u, 1.4 + (h - 1.4) / 2, s * 1.05, 1.7, h - 1.4, .8, tone(CONC, 1.12)); b.box(u + f * .87, 1.4 + (h - 1.4) / 2, s * 1.05, .06, h - 2.4, .3, RED, 1); b.box(u, h + .12, s * 1.05, 1.9, .24, 1, WHITE); } for (let y = 4.5; y < 12; y += 2.4) b.box(u, y, 0, 1, .3, 1.5, STEEL);
      const cy = 15.2, w = u + f * 1.05, K = 12; for (let i = 0; i < K * 2; i++) { const a = i / K * PI, e = (i + 1) / K * PI, R = i & 1 ? 2.7 : 3.15, r = 2.15, P = (q, d, x) => [x, cy + sin(q) * d, cos(q) * d], m = [0, sin((a + e) / 2), cos((a + e) / 2)]; for (const s of [-1, 1]) face(b, [P(a, r, w + s * .22), P(e, r, w + s * .22), P(e, R, w + s * .22), P(a, R, w + s * .22)], [s, 0, 0], GOLD); for (const [d, k] of [[R, 1], [r, -1]]) face(b, [P(a, d, w - .22), P(e, d, w - .22), P(e, d, w + .22), P(a, d, w + .22)], m.map(v => v * k), tone(GOLD, .8)); for (const [q, k] of [[a, -1], [e, 1]]) if (i % 2 === 0) face(b, [P(q, 2.7, w - .22), P(q, R, w - .22), P(q, R, w + .22), P(q, 2.7, w + .22)], [0, cos(q) * k, -sin(q) * k], tone(GOLD, .8)); }
      star(b, w, cy, 0, 2.05, .6, 'u');
      const z = .25, W = 5; for (let i = 0; i < W; i++) { const at = k => u - f * (1 + k * 1.75), yy = k => 8.2 + sin(k * 1.35) * .55, a = i, e = i + 1, v = k => sin(k * 1.9) * z; both(b, [[at(a), yy(a), v(a)], [at(e), yy(e), v(e)], [at(e), yy(e) + 4.2 - e * .28, v(e)], [at(a), yy(a) + 4.2 - a * .28, v(a)]], [0, 0, 1], tone(RED, i & 1 ? 1.2 : 1), 0); }    // знамя
      beam(b, [u - f * .9, 7.6, 0], [u - f * .9, 13.2, 0], .2, GOLD); b.box(u - f * 5.4, 6.6, -.8, .25, 3.6, .25, STEEL);
    }
  },
  office(b) { letters(b, 'ЗАВОД', 15.4, 4, .62); for (const y of [15.2, 19.9]) b.box(0, y, 3.75, 19, .14, .14, STEEL, 1); for (let u = -9; u <= 9; u += 4.5) { b.box(u, 17, 3.75, .16, 5.8, .16, STEEL, 1); beam(b, [u, 14.3, 1.6], [u, 18.5, 3.7], .14, STEEL, 1); } b.box(0, 3.7, 8.4, 9, .3, 3.2, CONC); for (const s of [-4, 4]) b.box(s, 1.8, 9.6, .4, 3.6, .4, WHITE); b.box(0, 1.5, 7.02, 4, 3, .1, PANE[3], 1); },
};
