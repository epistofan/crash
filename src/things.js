/* Вещи из мопедной игры, собранные из ящиков и труб: вагоны, лесовоз, штабеля, памятник, Дом культуры, деревья. Без three.js: грани отдаёт в put(углы, цвет, слой), слой 0 даёт тень */
import { cos, sin } from './math.js';
import { RAMP } from './config.js';
import { izba, selmag } from './izba.js';
import { PLANT } from './plant.js';
import { GATES } from './gates.js';
import { COOP } from './coop.js';

const { PI, max } = Math, rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], tone = (c, k) => c.map(v => Math.min(1, v * k));
const DARK = rgb(0x2a2c2e), BARK = rgb(0x5e4632), CUT = rgb(0xc79f6a), GLASS = rgb(0x2a3c52), WHITE = rgb(0xf3efe6), WALL = rgb(0xe0d2b2), STICK = rgb(0x8a6a44), BOARD = [rgb(0xd9b98a), rgb(0xc9a476)], GRANITE = rgb(0x5b4c48), GRANITE2 = rgb(0x6d5c56), BRONZE = rgb(0x4b524c), RED = rgb(0xa8322a), HAY = rgb(0xc9a852);
/* кисть в осях вещи: u вдоль, y вверх, v вперёд */
function brush(x, z, a, put) {
  const cs = cos(a), sn = sin(a), at = (u, y, v) => [x + u * cs - v * sn, y, z + u * sn + v * cs];
  const box = (u, y, v, w, h, d, c, l = 0) => {  // центр и полные размеры
    const u0 = u - w / 2, u1 = u + w / 2, b = y - h / 2, t = y + h / 2, v0 = v - d / 2, v1 = v + d / 2;
    put([at(u0, b, v1), at(u1, b, v1), at(u1, t, v1), at(u0, t, v1)], c, l); put([at(u1, b, v0), at(u0, b, v0), at(u0, t, v0), at(u1, t, v0)], c, l);
    put([at(u1, b, v1), at(u1, b, v0), at(u1, t, v0), at(u1, t, v1)], c, l); put([at(u0, b, v0), at(u0, b, v1), at(u0, t, v1), at(u0, t, v0)], c, l); put([at(u0, t, v1), at(u1, t, v1), at(u1, t, v0), at(u0, t, v0)], c, l);
    if (b > .3) put([at(u0, b, v0), at(u1, b, v0), at(u1, b, v1), at(u0, b, v1)], c, l);
  };
  /* труба: ось 'y', 'u' или 'v', центр, длина, радиусы у начала и конца */
  const tube = (axis, u, y, v, L, r0, r1, n, c, end = c, l = 0) => {
    const P = (k, s) => { const q = k / n * 2 * PI, r = s ? r1 : r0, e = (s - .5) * L, p = cos(q) * r, o = sin(q) * r; return axis === 'y' ? at(u + p, y + e, v - o) : axis === 'u' ? at(u + e, y + p, v + o) : at(u - p, y + o, v + e); };
    for (let k = 0; k < n; k++) put([P(k, 0), P(k + 1, 0), P(k + 1, 1), P(k, 1)], c, l);
    for (const s of [0, 1]) if (s ? r1 : r0) { const f = Array.from({ length: n }, (_, k) => P(s ? k : n - 1 - k, s)); put(f, end, l); }
  };
  return { at, put, box, tube };
}
const bogies = (b, list, r = .48) => { for (const v of list) { for (const s of [-1, 1]) b.tube('u', s * .8, r, v, .14, r, r, 10, DARK, DARK, 1); } };
const put4 = (b, q, c) => b.put(q, c, 0);
const KIND = {
  ...PLANT, ...GATES, ...COOP,
  hut: izba,
  selmag,
  wagon(b, k) {
    const body = rgb([0x6b4a34, 0x4f5e48, 0x7a3a2a, 0x5d6064][k % 4]); b.box(0, 1.05, 0, 2.9, .3, 13.8, DARK); bogies(b, [-5.4, -3.6, 3.6, 5.4]);
    if (k % 3 === 2) { b.tube('v', 0, 2.6, 0, 11.5, 1.35, 1.35, 12, rgb(0x34373a)); b.tube('y', 0, 4.05, 0, .5, .45, .45, 8, DARK); b.box(0, 2.6, 0, 2.76, .16, 11.4, rgb(0xc7a13a), 1); return; }
    b.box(0, 2.65, 0, 2.9, 2.9, 13.4, body); b.box(0, 4.15, 0, 3, .15, 13.6, DARK); for (const s of [-1, 1]) { b.box(s * 1.47, 2.5, 0, .05, 2.2, 2.4, tone(body, .6), 1); for (let q = -3; q <= 3; q++) if (q) b.box(s * 1.47, 2.65, q * 1.9 + Math.sign(q) * .4, .07, 2.8, .1, tone(body, .8), 1); }
  },
  loco(b) {
    b.box(0, 1.1, 0, 2.9, .4, 16.5, DARK); bogies(b, [-6.4, -4.6, -2.8, 3, 4.8, 6.6]); b.box(0, 2.35, -2.8, 2.1, 2.1, 9, RED); b.box(0, 2.75, 3.6, 3, 2.9, 3.6, RED); b.box(0, 4.3, 3.6, 3.1, .2, 3.8, DARK); b.box(0, 1.95, 6.8, 2.1, 1.3, 2.4, RED);
    for (const [v, w, d] of [[-2.8, 2.12, 9.02], [3.6, 3.02, 3.62], [6.8, 2.12, 2.42]]) b.box(0, 1.55, v, w, .18, d, WHITE, 1);
    for (const s of [-1, 1]) b.box(s * 1.51, 3.3, 3.6, .04, .9, 1.4, GLASS, 1); for (const v of [5.41, 1.79]) b.box(0, 3.4, v, 2.6, .8, .04, GLASS, 1);
  },
  lorry(b, k, rnd) {
    const cab = rgb([0x3d5f7a, 0x4f6b4a, 0x8a3f33][rnd() * 3 | 0]); b.box(0, .85, -.6, 1, .3, 8, DARK); b.box(0, 1.85, 2.6, 2.3, 1.7, 1.8, cab); b.box(0, 1.35, 3.95, 2, .9, 1.3, cab); b.box(0, 2.25, 3.52, 2.1, .7, .06, GLASS, 1); for (const s of [-1, 1]) b.box(s * 1.16, 2.25, 2.7, .04, .65, 1.1, GLASS, 1);
    for (const [v, r] of [[3.8, .5], [-1.2, .55], [-2.5, .55], [-3.8, .55]]) for (const s of [-1, 1]) b.tube('u', s * 1.05, r, v, .35, r, r, 10, rgb(0x1b1b1b));
    for (const v of [-4, -2.2, -.4, 1.3]) for (const s of [-1, 1]) b.box(s * 1.1, 1.75, v, .1, 1.5, .1, DARK, 1);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.tube('v', -.75 + i * .5 + r * .25, 1.25 + r * .42, -1.4, 6.4, .24, .24, 7, tone(BARK, .85 + rnd() * .3), CUT);
  },
  logs(b, n, rnd) { for (let r = 0; r < n; r++) for (let i = 0; i < n - r + 1; i++) { const q = .27 * (.88 + rnd() * .22); b.tube('u', rnd() * .4 - .2, .27 + r * .46, (i - (n - r) / 2) * .55, 6 * (.92 + rnd() * .1), q, q, 7, tone(BARK, .8 + rnd() * .4), tone(CUT, .85 + rnd() * .2)); } },
  boards(b) { for (let l = 0; l < 8; l++) for (let i = 0; i < 2; i++) b.box(0, .3 + l * .14, (i - .5) * .84, 4.2, .09, .8, BOARD[(l + i) & 1]); for (const u of [-1.6, 0, 1.6]) { b.box(u, .1, 0, .2, .2, 1.8, STICK); b.box(u, .82, 0, .05, 1.1, 1.72, STICK, 1); } b.box(0, 1.42, 0, 4.5, .06, 1.9, rgb(0x6b6f73)); },
  /* стог: сено лежит пластами вокруг шеста, верхний пласт свисает над нижним. Каждый пласт - скат [низ, радиус, верх, радиус] и тёмный подрез под ним */
  hay(b, k, rnd) {
    const n = 12, turn = rnd() * 6.28, tall = .94 + rnd() * .14, lean = [rnd() * .16 - .08, rnd() * .16 - .08];
    const ring = (y, r, rough) => Array.from({ length: n }, (_, i) => { const q = turn + i / n * 2 * PI, d = r * (1 + (rnd() - .5) * rough); return b.at(cos(q) * d + lean[0] * y, max(0, y * tall + (y ? (rnd() - .5) * rough * .7 : 0)), -sin(q) * d + lean[1] * y); });
    const band = (lo, hi, c, vary) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; put4(b, [lo[i], lo[j], hi[j], hi[i]], tone(c, 1 - vary / 2 + rnd() * vary)); } };
    let under = null;
    for (const [y0, r0, y1, r1, c] of [[0, 1.42, .72, 1.4, .8], [.6, 1.56, 1.3, 1.3, .92], [1.18, 1.46, 1.9, 1.02, 1.02], [1.78, 1.18, 2.45, .58, 1.1], [2.32, .74, 2.95, .1, 1.18]]) {
      const lo = ring(y0, r0, .12), hi = ring(y1, r1, .06); if (under) band(under, lo, tone(HAY, .5), .1); band(lo, hi, tone(HAY, c), .2); under = hi;
    }
    b.tube('y', lean[0] * 3, 3.1 * tall, lean[1] * 3, .8, .05, .035, 5, STICK);
    const LINE = [[.08, 2.98], [.74, 2.36], [1.2, 1.76], [1.48, 1.24]];                    // жерди, чтобы ветром не сдуло: ложатся по пластам
    for (let i = 0; i < 4; i++) {
      const q = turn + i * PI / 2 + .4, p = ([r, y], s) => b.at(cos(q) * (r + (s ? 0 : .06)) - sin(q) * s + lean[0] * y, y * tall + (s ? 0 : .05), -sin(q) * (r + (s ? 0 : .06)) - cos(q) * s + lean[1] * y);
      for (let e = 0; e < 3; e++) for (const s of [-.055, .055]) { const f = [p(LINE[e], s), p(LINE[e + 1], s), p(LINE[e + 1], 0), p(LINE[e], 0)]; put4(b, s < 0 ? f : f.reverse(), tone(STICK, s < 0 ? 1 : .85)); }
    }
    for (let i = 0; i < 7; i++) { const q = rnd() * 6.28, d = 1.45 + rnd() * .35, r = .22 + rnd() * .2, t = .1 + rnd() * .08; b.tube('y', cos(q) * d, t / 2, sin(q) * d, t, r, r * .35, 6, tone(HAY, .75 + rnd() * .25), tone(HAY, 1.05), 1); }   // натрусили вокруг
  },
  garden(b, k, rnd) { for (let i = -3; i <= 3; i++) { b.box(i * 1.2, .06, 0, .75, .12, 6.4, rgb(0x4a3a28)); for (let v = -2.8; v <= 2.8; v += .8) b.box(i * 1.2, .26, v + rnd() * .2, .34, .3, .34, tone(rgb(0x6f9a3e), .8 + rnd() * .4), 1); } },
  flowers(b, R, rnd) { b.tube('y', 0, .12, 0, .25, R + .12, R + .12, 14, rgb(0xa9a6a0), rgb(0x4a3a28)); const c = [0xc8322a, 0xe5a83a, 0xd8d3c4, 0xc84a7a].map(rgb); for (let k = 0; k < R * R * 9; k++) { const q = rnd() * 6.28, d = Math.sqrt(rnd()) * (R - .2); b.box(cos(q) * d, .34, sin(q) * d, .2, .2, .2, c[k % 4], 1); } },
  monument(b) {
    b.box(0, .25, 0, 5, .5, 5, GRANITE2); b.box(0, 1, 0, 4, .6, 4, GRANITE); b.box(0, 2.8, 0, 2.4, 3.2, 2.4, GRANITE); b.box(0, 4.5, 0, 2.8, .35, 2.8, GRANITE2); b.box(0, 3.1, 1.21, 1.5, .4, .04, rgb(0xd8c48a), 1);
    const y = 4.68; for (const s of [-1, 1]) b.box(s * .22, y + .65, s > 0 ? .12 : -.08, .32, 1.3, .38, BRONZE); b.tube('y', 0, y + 1.55, 0, 1.6, .78, .5, 8, BRONZE); b.box(0, y + 2.6, 0, .95, .9, .55, BRONZE); b.box(0, y + 3.32, .03, .42, .5, .44, BRONZE); b.box(.62, y + 3.1, .4, .24, .3, 1, BRONZE); b.box(.78, y + 3.38, 1.05, .22, .26, .7, BRONZE); b.box(-.58, y + 2.2, .1, .24, 1.4, .28, BRONZE);
  },
  culture(b) {
    b.box(0, 5.5, -2, 34, 11, 16, WALL); b.box(0, 11.2, -2, 34.6, .6, 16.6, WHITE); b.box(0, .35, 7.6, 21, .7, 4, WHITE); b.box(0, 9.9, 7.5, 21, 1.6, 4, WHITE); for (let k = 0; k < 6; k++) b.tube('y', -8.75 + k * 3.5, 4.9, 7.6, 8.4, .62, .55, 10, WHITE);
    for (const v of [5.6, 9.45]) b.tri([-11, 10.7, v], [11, 10.7, v], [0, 13.9, v], v > 6, WHITE); b.slope([-11, 10.7], [0, 13.9], 5.6, 9.45, rgb(0x7a7f83)); b.slope([0, 13.9], [11, 10.7], 5.6, 9.45, rgb(0x7a7f83));
    for (let k = -2; k <= 2; k++) b.box(k * 3.5, 2.5, 6.03, 2, 3.6, .1, rgb(0x5a3a24), 1); for (const y of [3, 7.5]) { for (const u of [-15.2, -12.8, 12.8, 15.2]) b.box(u, y, 6.03, 1.7, 2.5, .1, GLASS, 1); for (let u = -14; u <= 14; u += 4) b.box(u, y, -10.03, 1.8, 2.4, .1, GLASS, 1); for (const s of [-1, 1]) for (let v = -8; v <= 4; v += 4) b.box(s * 17.03, y, v, .1, 2.4, 1.8, GLASS, 1); }
  },
};
export function drawThing([kind, x, z, a, k], put, seed) {
  let r = seed * 7919 % 2147483646 + 1; const b = brush(x, z, a, put);
  b.tri = (p, q, o, front, c) => { const v = [p, q, o].map(e => b.at(...e)); put(front ? v : v.reverse(), c, 0); }; b.slope = ([u0, y0], [u1, y1], v0, v1, c) => put([b.at(u0, y0, v1), b.at(u1, y1, v1), b.at(u1, y1, v0), b.at(u0, y0, v0)], c, 0);
  KIND[kind](b, k, () => (r = r * 16807 % 2147483647) / 2147483647);
}
/* блок со стрелками - пологая усечённая пирамида (RAMP), стрелки на скате к водителю: k - 1 вправо, -1 влево, если стоять перед ним */
const CEMENT = rgb(0xa9a294), INK = rgb(0x1d1a17), YELLOW = rgb(0xe0a21c);
export function drawArrow([x, z, a, k, hx], put) {
  const { at } = brush(x, z, a, put), { h, long, flat, side } = RAMP, w = hx + RAMP.wide, t = w - side;
  const lo = [[-w, long], [w, long], [w, -long], [-w, -long]], hi = [[-t, flat], [t, flat], [t, -flat], [-t, -flat]];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; put([at(lo[i][0], 0, lo[i][1]), at(lo[n][0], 0, lo[n][1]), at(hi[n][0], h, hi[n][1]), at(hi[i][0], h, hi[i][1])], CEMENT, 0); }
  put(hi.map(([u, v]) => at(u, h, v)), CEMENT, 0);
  /* точка на скате: q - слева направо, p - снизу вверх, от 0 до 1; up - над бетоном, чтобы не мерцало */
  const on = (q, p, up) => { const e = .07 + p * .86, W = w - side * e - .14; return at((q * 2 - 1) * W, h * e + up, long + (flat - long) * e); };
  put([on(0, 0, .012), on(1, 0, .012), on(1, 1, .012), on(0, 1, .012)], INK, 0);
  for (let i = 0, n = 4; i < n; i++) {         // остриё в сторону поворота, каждая стрелка - два ската
    const c = (q, p) => on((i + (k > 0 ? q : 1 - q)) / n, .05 + p * .9, .024), up = [c(0, 1), c(.45, .5), c(1, .5), c(.55, 1)], down = [c(0, 0), c(.55, 0), c(1, .5), c(.45, .5)];
    put(k > 0 ? up : up.reverse(), YELLOW, 0); put(k > 0 ? down : down.reverse(), YELLOW, 0);
  }
}
/* простые деревья: 0 ель, 1 берёза, 2 круглое, 3 куст; far - в глубине, без ствола и тени. Ближние ели и берёзы рисует trees.js */
const G = 1.618, ICO = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(p => p.map(v => v / 1.902));
const FACE = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const LEAF = [0x35573a, 0x7c9a48, 0x5d7d3c, 0x56713a].map(rgb), BIRCH = rgb(0xdcd7c8), TRUNK = rgb(0x5b4331);
export function drawTree([x, z, s, kind, far], put, seed) {
  let r = seed * 48271 % 2147483646 + 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, turn = rnd() * 6.28, c = tone(LEAF[kind], .82 + rnd() * .36), l = far ? 1 : 0;
  const cone = (y, R, h, n) => { for (let k = 0; k < n; k++) { const p = turn + k / n * 6.2832, q = turn + (k + 1) / n * 6.2832; put([[x + cos(q) * R, y, z + sin(q) * R], [x + cos(p) * R, y, z + sin(p) * R], [x, y + h, z]], tone(c, .94 + (k & 1) * .1), l); } };
  const blob = (y, R, k) => { for (const f of FACE) put(f.map(i => { const [a, b, d] = ICO[i]; return [x + (a * cos(turn) - d * sin(turn)) * R, y + b * R * k, z + (a * sin(turn) + d * cos(turn)) * R]; }), c, l); };
  const trunk = (h, w, col) => { if (!far) for (let k = 0; k < 5; k++) { const p = k / 5 * 6.2832, q = (k + 1) / 5 * 6.2832; put([[x + cos(q) * w, 0, z + sin(q) * w], [x + cos(p) * w, 0, z + sin(p) * w], [x + cos(p) * w * .7, h, z + sin(p) * w * .7], [x + cos(q) * w * .7, h, z + sin(q) * w * .7]], col, 0); } };
  if (kind === 0) { trunk(1.6 * s, .24 * s, TRUNK); for (let j = 0; j < 3; j++) cone((.9 + j * 1.6) * s, (2 - j * .5) * s, 2.7 * s, far ? 5 : 7); } else if (kind === 3) blob(.5 * s, 1.1 * s, .8); else { trunk(3.6 * s, .17 * s, kind === 1 ? BIRCH : TRUNK); blob((kind === 1 ? 4.7 : 4.1) * s, (kind === 1 ? 1.65 : 1.95) * s, kind === 1 ? 1.4 : 1.1); }
}
