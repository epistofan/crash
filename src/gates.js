/* Что стоит у стартовой улицы: городская арка и сельский въезд. Заводские стелы - в plant.js. Только рисунок, твёрдые тела - в kinds.js. Без three.js */
import { face, both, beam, star, tone, rgb } from './plant.js';

const { PI, sin, cos, abs, hypot } = Math, WALL = rgb(0xd8bd86), TRIM = rgb(0xf0e6cf), SHADE = rgb(0xb99c68), GRAN = rgb(0x6f665f), GOLD = rgb(0xdca93a), RED = rgb(0xb32b22), LIME = rgb(0xe4dfd0), STONE = rgb(0x958f83), WOOD = rgb(0x7d6549), LEAF = rgb(0x5f7f3a), SKY = rgb(0x5f95ad);
const FLOWERS = [0xc8322a, 0xe5a83a, 0xf0ece0, 0xc84a7a].map(rgb);

export const GATES = {
  /* арка: u поперёк улицы, v вдоль неё. Опоры на ±14,3 м, свод выше 7 м */
  arch(b) {
    const U = 14.3, IN = 12.6, OUT = 16, D = 3.2, Y0 = 7, TOP = 11.8, Y1 = 12.4, Y2 = 16.2;
    for (const s of [-1, 1]) {
      const u = s * U; b.box(u, .5, 0, 3.4, 1, 16, GRAN); b.box(u, 1.2, 0, 3.1, .4, 15.6, tone(GRAN, 1.2)); b.box(u, (1.4 + Y1) / 2, 0, 3.4, Y1 - 1.4, D * 2, WALL); b.box(u, 1.8, 0, 3.6, .8, D * 2 + .2, TRIM); b.box(u, Y0 - .1, 0, 3.6, .35, D * 2 + .2, TRIM);
      for (const e of [-1, 1]) {
        for (const q of [-1, 1]) { b.box(u + q * 1.05, 1.75, e * (D + .6), 1.1, .7, 1.1, TRIM); b.tube('y', u + q * 1.05, 6.5, e * (D + .6), 8.8, .44, .37, 9, TRIM); b.box(u + q * 1.05, 11.05, e * (D + .6), 1.05, .4, 1.05, TRIM); } b.box(u, 11.6, e * (D + .55), 3.6, .7, 1.3, TRIM);      // пары колонн
        b.tube('y', u, 2, e * 6.4, 1.2, .35, .6, 8, TRIM); for (let i = 0; i < 9; i++) { const q = i * 2.4, r = i ? .42 : 0; b.box(u + cos(q) * r, 2.75, e * 6.4 + sin(q) * r, .34, .34, .34, i % 3 === 2 ? LEAF : FLOWERS[i % 4], 1); }      // вазоны
      }
      for (const y of [3.4, 5.2, 8.4, 10]) for (const e of [-1, 1]) b.box(u + e * 1.71, y, 0, .04, .1, D * 2, SHADE, 1);
      b.box(u, Y2 + .8, 0, 2.2, 1.6, 2.2, TRIM); beam(b, [u, Y2 + 1.5, 0], [u, Y2 + 6.6, 0], .16, GOLD); for (let i = 0; i < 3; i++) { const p = k => [u + s * k * .9, sin(k * 1.4) * .18, sin(k * 1.8) * .3], A = p(i), B = p(i + 1), y = Y2 + 6.4; both(b, [[A[0], y + A[1], A[2]], [B[0], y + B[1], B[2]], [B[0], y - 1.9 + B[1], B[2]], [A[0], y - 1.9 + A[1], A[2]]], [0, 0, 1], tone(RED, i & 1 ? 1.2 : 1)); }      // флаги
    }
    const N = 14, P = i => { const q = PI - i / N * PI; return [cos(q) * IN, Y0 + sin(q) * (TOP - Y0)]; }; for (let i = 0; i < N; i++) {                        // свод
      const [a, y] = P(i), [e, t] = P(i + 1), m = [-(a + e) / 2 / IN, -.8, 0], c = i & 1 ? WALL : TRIM; for (const s of [-1, 1]) { face(b, [[a, y, s * D], [e, t, s * D], [e, Y1, s * D], [a, Y1, s * D]], [0, 0, s], WALL); const k = .93, o = ([x, v]) => [x * (2 - k), Y0 + (v - Y0) * 1.09 + .25]; face(b, [[a, y, s * (D + .12)], [e, t, s * (D + .12)], [...o([e, t]), s * (D + .12)], [...o([a, y]), s * (D + .12)]], [0, 0, s], TRIM, 1); }
      face(b, [[a, y, -D], [e, t, -D], [e, t, D], [a, y, D]], m, tone(c, .92));
    }
    b.box(0, Y1 + .15, 0, OUT * 2 + .8, .5, D * 2 + .8, TRIM); b.box(0, (Y1 + Y2) / 2 + .2, 0, OUT * 2, Y2 - Y1 - .4, D * 2, WALL); b.box(0, Y2 + .1, 0, OUT * 2 + 1.2, .45, D * 2 + 1.2, TRIM); for (let u = -OUT; u <= OUT; u += 1.6) for (const s of [-1, 1]) b.box(u, Y2 - .3, s * (D + .25), .5, .35, .5, TRIM, 1);
    for (const u of [-U, U]) for (const s of [-1, 1]) star(b, s * (D + .1), 14.2, u, 1.05, .25, 'v', GOLD);
    /* на гребне звезда в венке из колосьев */
    b.box(0, Y2 + .8, 0, 6, 1.1, 2.6, TRIM); b.box(0, Y2 + 1.6, 0, 4, .6, 1.8, WALL); const cy = Y2 + 4.5; star(b, 0, cy, 0, 1.9, .5, 'v'); for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const q = -PI / 2 + s * (.18 + i * .235), R = 2.55, u = cos(q) * R, y = cy + sin(q) * R; b.box(u, y, 0, .34, .62, .34, GOLD); for (const e of [-1, 1]) beam(b, [u, y - .1, 0], [cos(q) * (R + e * .5) - sin(q) * s * .35, cy + sin(q) * (R + e * .5) + cos(q) * s * .35, 0], .17, tone(GOLD, 1.1), 1); }
    b.box(0, Y2 + 2, 0, .5, .5, .5, GOLD);
  },
  /* въезд в село, 16×3,4 м, +v к улице, f - каким концом к едущему: 0 - колосья и щит колхоза, 1 - подножие трактора */
  welcome(b, { kind, side: f }, rnd) {
    b.box(0, .45, 0, 16, .9, 3.4, STONE); for (let i = 0; i < 22; i++) for (const s of [-1, 1]) if (rnd() < .75) b.box(-7.6 + i * .72, .2 + rnd() * .5, s * 1.7, .45 + rnd() * .2, .22 + rnd() * .14, .08, tone(STONE, .8 + rnd() * .45), 2);      // бут
    b.box(0, 1, 0, 16.1, .2, 3.5, LIME); const bed = (u0, u1) => { b.box((u0 + u1) / 2, 1.12, 0, u1 - u0, .1, 2.8, rgb(0x4a3a28)); for (let i = 0; i < (u1 - u0) * 5; i++) b.box(u0 + .2 + rnd() * (u1 - u0 - .4), 1.32, rnd() * 2.4 - 1.2, .24, .3 + rnd() * .2, .24, i % 3 ? FLOWERS[i & 3] : LEAF, 1); };
    if (kind) { b.box(f * 3.6, 1.9, 0, 5.6, 1.7, 3, LIME); b.box(f * 3.6, 2.75, 0, 5.9, .2, 3.3, STONE); bed(...(f < 0 ? [-.4, 7.6] : [-7.6, .4])); for (const s of [1.4, 6.4]) b.box(-f * s, 2, -.4, .16, 2.4, .16, WOOD); b.box(-f * 3.9, 2.9, -.28, 6.4, 1.05, .12, LIME); return; }
    bed(-7.6, 7.6); const at = f * 5.2;           // сноп: пять колосьев веером, видно со всех сторон
    b.tube('y', at, 1.9, 0, 1.6, 1.15, .8, 9, LIME); b.tube('y', at, 2.75, 0, .2, 1, 1, 9, STONE);
    for (let i = 0; i < 5; i++) {
      const k = i - 2, H = 8.4 - abs(k) * 1.1, P = t => [at + f * -k * .28 * t, 2.8 + (H - 2.8) * t, k * (.12 + 1.25 * t * t)]; for (let j = 0; j < 4; j++) beam(b, P(j / 4), P((j + 1) / 4), .2 - j * .02, tone(GOLD, .85));
      for (let j = 0; j < 7; j++) { const p = P(.6 + j * .066); for (const s of [-1, 1]) { beam(b, p, [p[0], p[1] + .5, p[2] + s * .42 + k * .05], .27, tone(GOLD, 1 + (j & 1) * .12)); beam(b, p, [p[0] + s * .42, p[1] + .5, p[2] + k * .05], .27, GOLD, 1); } } const e = P(1.02); beam(b, e, [e[0], e[1] + 1, e[2] + k * .12], .16, tone(GOLD, 1.15));
    }
    b.tube('y', at, 3.7, 0, .3, .62, .62, 8, RED);
    /* щит: солнце встаёт над полем */
    const u = -f * 2.4, W = 4.2; for (const s of [-1, 1]) b.box(u + s * (W + .15), 3, -.3, .3, 4, .3, LIME); b.box(u, 3.35, -.3, W * 2, 2.7, .14, SKY); b.box(u, 4.8, -.3, W * 2 + .9, .2, .5, WOOD);
    const R = 1.05, y0 = 2.75; for (const s of [-1, 1]) { const v = -.3 + s * .09, V = -.3 + s * .11; for (let i = 0; i < 9; i++) { const q = (i + .5) / 9 * PI, o = d => [u + cos(q - d) * 3.1, y0 + sin(q - d) * 1.85, v], n = d => [u + cos(q - d) * 1.2, y0 + sin(q - d) * 1.2, v]; face(b, [n(.1), n(-.1), o(-.09), o(.09)], [0, 0, s], rgb(0xf2d27a), 1); } face(b, Array.from({ length: 11 }, (_, i) => [u + cos(i / 10 * PI) * R, y0 + sin(i / 10 * PI) * R, V]), [0, 0, s], RED, 1); face(b, [[u - W, 2, V], [u + W, 2, V], [u + W, y0, V], [u - W, y0, V]], [0, 0, s], GOLD, 1); }
  },
};
