/* Гаражный кооператив и рынок: ряды гаражей, сквозной проезд, шиномонтаж, торговый ряд из контейнеров, гирлянды, ворота у старта. Только рисунок, твёрдые тела и огни - в kinds.js. Без three.js.
   Оси вещи: u вдоль, y вверх, v вперёд. Цвет с glow ночью светится сам. Слои: 0 даёт тень, 1 - мелочь без тени, 2 - видно только вблизи */
import { face, beam, tone, rgb } from './plant.js';

const { round, abs, sin, cos, PI } = Math, lit = h => Object.assign(rgb(h), { glow: true });
const BRICK = [0x8c5a48, 0x9a8f80, 0x86604f, 0x8a8478].map(rgb), DOORS = [0x7a3a2a, 0x4f5e48, 0x3d5f7a, 0x6d7072, 0x6b4a34, 0x59643a, 0x8a3326, 0x46606a].map(rgb), FELT = rgb(0x3a3b3f), CONC = rgb(0xa39b8d), DARK = rgb(0x24262a), STEEL = rgb(0x5d646a), WHITE = rgb(0xe6e0d2), RED = rgb(0xb32b22), YELLOW = rgb(0xdba02a), GRAN = rgb(0x6f665f), TYRE = rgb(0x1f2022);
export const WARM = lit(0xffc46a), COOL = lit(0xcfe6ff), GREEN = lit(0x5dff9a), PINK = lit(0xff5d8a), BULBS = [0xff5a3c, 0xffc247, 0x59d86a, 0x4aa8ff].map(lit);
export const ROW = { bay: 4, h: 2.7, lamp: 2 };                                                                 // гаражный ряд: ширина гаража, высота стены, через сколько гаражей плафон
export const PASSAGE = { half: 4.3, door: 3.9, h: 4.4 };                                                         // сквозной проезд: полуширина в свету, высота проёма, высота крыши
export const SAG = (k, w) => 5.4 - (1 - (2 * k - 1) ** 2) * Math.min(1.1, w * .06);                               // провис гирлянды, k от 0 до 1
/* где висят плафоны: [u, сторона] */
export function sconces(w, two) { const n = Math.max(1, round(w / ROW.bay)), s = w / n, out = []; for (const f of two ? [1, -1] : [1]) for (let i = f > 0 ? 1 : 2; i < n; i += ROW.lamp) out.push([-w / 2 + s * (i + .5), f]); return out; }
/* цифры 3×5 */
const FULL = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];
function number(b, n, u, y, v, f, px) {
  [...String(n)].forEach((ch, k, all) => FULL[ch].forEach((row, j) => { for (let i = 0; i < 3; i++) if (row >> 2 - i & 1) { let e = i; while (e < 2 && row >> 1 - e & 1) e++; const c = (k * 4 + (i + e + 1) / 2 - (all.length * 4 - 1) / 2) * px * f, w = (e - i + 1) * px / 2, t = y + (2.5 - j) * px; face(b, [[u + c - w, t - px, v], [u + c + w, t - px, v], [u + c + w, t, v], [u + c - w, t, v]], [0, 0, f], WHITE, 2); i = e; } }));
}
const plate = (b, u, y, v, w, h, f, c, l = 1) => face(b, [[u - w / 2, y - h / 2, v], [u + w / 2, y - h / 2, v], [u + w / 2, y + h / 2, v], [u - w / 2, y + h / 2, v]], [0, 0, f], c, l);

export const COOP = {
  /* ряд гаражей: two - ворота с обеих сторон */
  garagerow(b, { w, d, two, no }, rnd) {
    const { h: H, bay, lamp } = ROW, n = Math.max(1, round(w / bay)), s = w / n, D = d / 2;
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + s * (i + .5), wall = tone(BRICK[rnd() * 4 | 0], .9 + rnd() * .2), y = H + (rnd() < .3 ? .12 : 0);
      for (const f of [1, -1]) {
        const v = f * D; plate(b, u, y / 2, v, s, y, f, wall, 0); if (f < 0 && !two) continue;
        const c = tone(DOORS[rnd() * DOORS.length | 0], .85 + rnd() * .35), q = v + f * .03, id = (no || 1) + i + (f < 0 ? n : 0);
        plate(b, u, 1.14, v + f * .015, 3.1, 2.28, f, DARK); for (const e of [-1, 1]) { plate(b, u + e * .74, 1.13, q, 1.4, 2.1, f, c); for (const t of [.45, 1.75]) plate(b, u + e * .74, t, q + f * .015, 1.3, .07, f, tone(c, .7), 2); }
        plate(b, u + .16, 1.15, q + f * .03, .12, .2, f, STEEL, 2); plate(b, u, 2.42, q, 3.3, .2, f, CONC); if (rnd() < .8) number(b, id, u - .74 * f, 1.5, q + f * .03, f, .085); if (rnd() < .35) plate(b, u + .74, .12, q + f * .03, 1.3, .25, f, tone(c, .55), 2);
      }
      b.box(u, H + .2, 0, s - .05, .14 + (y - H), d + .5, tone(FELT, .8 + rnd() * .5)); if (rnd() < .4) b.tube('y', u + 1, H + .7, (rnd() - .5) * d * .5, .9, .09, .09, 5, STEEL, DARK, 1);
    }
    for (const e of [-1, 1]) face(b, [[e * w / 2, 0, -D], [e * w / 2, 0, D], [e * w / 2, H + .1, D], [e * w / 2, H + .1, -D]], [e, 0, 0], tone(BRICK[1], .9));
    for (const [u, f] of sconces(w, two)) { b.box(u, H - .08, f * (D + .16), .5, .14, .26, WARM, 1); b.box(u, H + .03, f * (D + .18), .7, .06, .4, STEEL, 2); }
  },
  /* гараж без ворот, проезд насквозь вдоль v; d - длина */
  passage(b, d) {
    const { half: U, door: Y, h: H } = PASSAGE, D = d / 2; for (const s of [-1, 1]) { b.box(s * (U + .25), H / 2, 0, .5, H, d, BRICK[0]); b.box(s * (U + .1), .5, 0, .32, .18, d - .4, YELLOW, 1); for (const e of [-1, 1]) { b.box(s * (U + .25), H / 2, e * D, .7, H + .1, .5, BRICK[2]); b.box(s * (U - .02), 1, e * (D + .02), .12, 2, .56, e * s > 0 ? RED : WHITE, 1); } }
    b.box(0, (Y + H) / 2, 0, U * 2, H - Y, d, CONC); b.box(0, H + .1, 0, U * 2 + 1.4, .2, d + .6, FELT); for (const e of [-1, 1]) for (let i = -4; i < 4; i++) plate(b, (i + .5) * U / 4, Y + .25, e * (D + .02), U / 4, .5, e, i & 1 ? YELLOW : DARK);
    for (let v = -D + 2; v < D; v += 4) b.box(0, Y - .05, v, 2.6, .1, .3, COOL, 1);
  },
  /* шиномонтаж: слева открытый бокс со светом, справа окно, у стены стопки шин */
  tyreshop(b, _, rnd) {
    b.box(0, 2, 0, 12, 4, 7, tone(BRICK[1], 1.1)); b.box(0, 4.1, 0, 12.5, .25, 7.5, FELT); const v = 3.52; plate(b, -2.9, 1.6, v, 4.4, 3.2, 1, WARM); for (const s of [-1, 1]) b.box(-2.9 + s * 2.35, 1.65, v, .3, 3.3, .2, STEEL);
    plate(b, -3.9, .6, v + .03, 1.6, 1.1, 1, tone(RED, .9)); plate(b, -2, .8, v + .03, 1.2, 1.6, 1, DARK); plate(b, -2.9, 2.9, v + .03, 4.4, .12, 1, DARK); for (let i = 0; i < 4; i++) plate(b, -4.5 + i * .9, 2.3, v + .03, .6, .6, 1, TYRE);
    b.box(2.6, 1.8, v, 2.6, 1.5, .14, STEEL, 1); plate(b, 2.6, 1.8, v + .09, 2.3, 1.25, 1, COOL); plate(b, 2.6, 1.8, v + .1, .07, 1.25, 1, STEEL); for (let k = 0; k < 2; k++) for (let i = 0; i < 4 + k; i++) b.tube('y', 5 + (rnd() - .5) * .1, .14 + i * .27, 4.1 + k * .85 + (rnd() - .5) * .1, .25, .38, .38, 9, TYRE, tone(TYRE, 2));
  },
  /* торговый ряд из контейнеров: витрины горят, часть закрыта рольставнями */
  boutiques(b, w, rnd) {
    const n = Math.max(1, round(w / 3)), s = w / n; for (let i = 0; i < n; i++) {
      const u = -w / 2 + s * (i + .5), c = tone(rgb([0x3f6272, 0x9c3f2c, 0x5c6e47, 0xb9b2a0][rnd() * 4 | 0]), .9 + rnd() * .2), q = 1.27; b.box(u, 1.35, 0, s - .06, 2.7, 2.5, c);
      if (rnd() < .68) {                       // открыто: витрина, товар на полках, козырёк
        plate(b, u, 1.3, q, s - .5, 2.1, 1, rnd() < .5 ? WARM : COOL); for (let r = 0; r < 3; r++) { plate(b, u, .55 + r * .66, q + .02, s - .5, .06, 1, DARK); for (let k = 0; k < 5; k++) if (rnd() < .8) plate(b, u - s / 2 + .5 + k * (s - 1) / 4, .78 + r * .66, q + .03, .3 + rnd() * .14, .25 + rnd() * .2, 1, rgb([0xc8322a, 0x2f6fa8, 0xe5a83a, 0x3f9a52, 0xf0ece0, 0x7a4a9a][rnd() * 6 | 0]), 2); }
        const a = rgb([0xb32b22, 0x2f6fa8, 0x3f8a4a][rnd() * 3 | 0]); for (let k = 0; k < 4; k++) { const x0 = u - s / 2 + .1 + k * (s - .2) / 4, x1 = x0 + (s - .2) / 4, col = k & 1 ? WHITE : a; for (const e of [1, -1]) face(b, [[x0, 2.65, q], [x1, 2.65, q], [x1, 2.3, q + 1], [x0, 2.3, q + 1]], [0, e, e * .4], tone(col, e > 0 ? 1 : .7), e > 0 ? 0 : 1); }
      } else for (let k = 0; k < 8; k++) plate(b, u, .32 + k * .27, q + .01, s - .4, .24, 1, tone(STEEL, k & 1 ? 1.3 : 1.05), k ? 1 : 1);
      plate(b, u, 2.83, 1.1, s - .3, .05, 1, c);
    }
  },
  /* гирлянда на двух столбах поперёк ряда; k - длина */
  garland(b, w) {
    const n = Math.max(6, round(w / 1.1)), P = k => [-w / 2 + k * w, SAG(k, w), 0]; for (const s of [-1, 1]) b.box(s * w / 2, 2.8, 0, .12, 5.6, .12, STEEL);
    for (let i = 0; i < n; i++) beam(b, P(i / n), P((i + 1) / n), .035, DARK, 2); for (let i = 1; i < n; i++) { const p = P(i / n); b.box(p[0], p[1] - .12, 0, .15, .2, .15, BULBS[i % 4], 1); }
  },
  /* ворота кооператива у старта, подножие 16×3,4 м, +v к улице, f - каким концом к едущему: 0 - будка сторожа с поднятым шлагбаумом, 1 - щит рынка */
  coopgate(b, { kind, side: f }) {
    b.box(0, .5, 0, 16, 1, 3.4, GRAN); b.box(0, 1.05, 0, 16.1, .12, 3.5, CONC); for (let i = 0; i < 16; i++) plate(b, -7.5 + i, .55, 1.72, 1, .5, 1, i & 1 ? YELLOW : DARK);
    if (kind) { for (const s of [-5.6, 0, 5.6]) b.box(s, 4.4, -.3, .3, 6.6, .3, STEEL); b.box(0, 6.2, -.3, 14.6, 4.4, .25, DARK); for (const [y, h] of [[8.45, .12], [3.95, .12]]) b.box(0, y, -.05, 14.8, h, .3, PINK, 1); for (const s of [-1, 1]) b.box(s * 7.35, 6.2, -.05, .12, 4.4, .3, PINK, 1); return; }
    const u = f * 4.4; b.box(u, 2.7, 0, 5, 3.2, 2.8, WHITE); b.box(u, 4.42, 0, 5.6, .25, 3.4, RED); for (const s of [-1, 1]) plate(b, u + s * 1.25, 3, 1.43, 1.9, 1.4, 1, WARM); plate(b, u - 1.25, 3, 1.45, .08, 1.4, 1, WHITE); face(b, [[u + f * 2.52, 2.3, -1], [u + f * 2.52, 2.3, 1], [u + f * 2.52, 3.7, 1], [u + f * 2.52, 3.7, -1]], [f, 0, 0], WARM, 1);
    const p = -f * 1, A = [p, 2.1, 1], L = 9, at = k => [p - f * k * L * cos(1.2), 2.1 + k * L * sin(1.2), 1]; b.box(p, 1.7, 1, .5, 1.3, .5, YELLOW); for (let i = 0; i < 9; i++) beam(b, at(i / 9), at((i + 1) / 9), .2, i & 1 ? WHITE : RED); b.box(...at(1), .35, .35, .35, BULBS[0], 1);
    for (const s of [-1, 1]) b.box(u + s * 2.2, 5.3, 0, .15, 1.8, .15, STEEL); b.box(u, 6.1, 0, 7.4, 1.5, .25, DARK); for (const y of [5.3, 6.9]) b.box(u, y, .1, 7.6, .1, .25, GREEN, 1);
  },
};
