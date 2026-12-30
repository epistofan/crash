/* Хотрод «Лихач»: узкий кузов без крыльев, рубленая крыша, V8 с нагнетателем наружу, по бокам пламя. Детали с обычными номерами (parts.js): «капот» здесь - нагнетатель, он и отлетает.
   Оси машины: x вперёд, y вверх от земли, z вправо */
import { kit, hex, mix } from './patches.js';
import { drawNumber } from './number.js';
import { TAIL as LAMP } from './tail.js';

const { sin, max, min, sqrt, abs } = Math;
const FL = .36, BELT = 1.0, TAIL = -1.86, NOSE = .56, DOOR = [-.58, .24];                                       // пол, пояс, корма, перегородка мотора, дверь
/* полуширина кузова сверху: плавная корма, широкая кабина, сужение к мотору */
const WIDE = [[-1.86, .30], [-1.60, .46], [-1.20, .53], [-.75, .60], [-.2, .62], [.24, .58], [.56, .46]];
const wide = x => { for (let i = 1; i < WIDE.length; i++) if (x <= WIDE[i][0]) { const [a, p] = WIDE[i - 1], [b, q] = WIDE[i]; return mix(p, q, (x - a) / (b - a)); } return WIDE.at(-1)[1]; };
const belt = x => x < -.75 ? BELT - .16 * ((-.75 - x) / 1.11) ** 2 : BELT, side = (x, y) => wide(x) * (1 - .16 * ((y - .74) / .4) ** 2);
export function buildHotrod(paint, stripe, spikes, num) {
  const P = hex(paint), CR = hex(stripe ?? paint), DK = hex(0x15110f), MET = hex(0x8c8a86), CHR = hex(0xcfcdc6), RED = hex(0xb01410), STOP = hex(LAMP), LMP = hex(0xfff6dc), SEAT = hex(0x6a1f1a), WHITE = hex(0xf3ead6), { patch, quad, box, pipe, drum, done } = kit(CHR), both = f => { for (const k of [-1, 1]) f(k); };

  /* ---- рама и ходовая ---- */
  both(k => { box('body', 0, .40, k * .34, 1.88, .055, .04, P, 8); pipe('body', [[1.55, .36, k * .70], [.70, .46, k * .38]], .022); pipe('body', [[1.55, .30, k * .70], [.70, .40, k * .38]], .022); pipe('body', [[-1.25, .41, k * .62], [-.55, .42, k * .36]], .026); pipe('body', [[-1.36, .74, k * .34], [-1.27, .44, k * .50]], .045, MET, 7); });
  pipe('body', [[1.55, .34, -.76], [1.55, .29, -.55], [1.55, .29, .55], [1.55, .34, .76]], .032); pipe('body', [[-1.25, .41, -.70], [-1.25, .41, .70]], .05, DK); drum('body', [-1.25, .41, 0], .15, .13, 0, MET); quad('body', [NOSE, FL, -.42], [NOSE, FL, .42], [TAIL + .1, FL, .30], [TAIL + .1, FL, -.30], 8, 3, DK);

  /* ---- кузов: борта, двери, корма, перегородка ---- */
  both(k => {
    const wall = (n, a, b, nu) => patch(n, (u, v) => { const x = mix(a, b, u), y = mix(FL + .02, belt(x), v); return [x, y, k * side(x, y)]; }, nu, 6, P); wall('body', TAIL, DOOR[0] - .01, 12); wall(k > 0 ? 'p5' : 'p4', ...DOOR, 8); wall('body', DOOR[1] + .01, NOSE, 4);
    const d = k > 0 ? 'p5' : 'p4', z = x => k * (side(x, .9) + .012); quad(d, [-.50, .895, z(-.5)], [-.34, .895, z(-.34)], [-.34, .92, z(-.34)], [-.50, .92, z(-.5)], 1, 1, CHR);
    /* пламя: языки от мотора назад, каждый кусок принадлежит той детали, на которой лежит */
    if (stripe !== null) for (const [y, h, len, amp, ph] of [[.90, .10, .80, .025, 0], [.80, .13, 1.25, .035, 1], [.68, .13, .95, .03, 2.2], [.56, .12, 1.45, .03, .6], [.45, .10, .75, .02, 1.7]]) { const N = 16; for (let i = 0; i < N; i++) { const at = (u, v) => { const t = (i + u) / N, x = NOSE - .005 - len * t, Y = y + amp * sin(ph + t * 7) * t * 1.6 + (v - .5) * h * (1 - t) ** .75 * (1 + .25 * sin(t * 9 + ph)), cut = min(Y, belt(x) - .01); return [x, cut, k * (side(x, cut) + .010)]; }, m = NOSE - len * (i + .5) / N; patch(m > DOOR[0] && m < DOOR[1] ? d : 'body', at, 1, 2, CR); } }
    drawNumber(patch, d, num, .175, (u, v, h) => [-.24 + k * u, .69 + v, k * (side(-.24 + k * u, .69 + v) + h + .012)], WHITE, DK);
    /* стойки и боковое стекло */
    const Z0 = .56, Z1 = .45, T = 1.31, F = [.40, BELT], G = [.12, T], B = [-.72, BELT], C = [-.62, T], post = (a, b, c, e) => quad('body', [a, BELT, k * Z0], [b, BELT, k * Z0], [c, T, k * Z1], [e, T, k * Z1], 1, 3, P);
    post(F[0], F[0] - .07, G[0] - .07, G[0]); post(-.40, B[0], C[0], -.38); quad(k > 0 ? 'p11' : 'p10', [F[0] - .07, BELT, k * (Z0 - .01)], [-.40, BELT, k * (Z0 - .01)], [-.38, T, k * (Z1 - .01)], [G[0] - .07, T, k * (Z1 - .01)], 4, 2, P); quad('body', [F[0], BELT, k * Z0], [B[0], BELT, k * Z0], [B[0], BELT, k * wide(-.72)], [F[0], BELT, k * wide(.40)], 5, 1, P);
    pipe('body', [[G[0], T + .005, k * Z1], [C[0], T + .005, k * Z1]], .016, CHR, 5);
  });
  patch('body', (u, v) => { const k = v * 2 - 1; return [mix(.12, -.62, u), 1.31 + .05 * (1 - k * k) * (1 - .4 * (u * 2 - 1) ** 2), k * .45]; }, 6, 10, P); drawNumber(patch, 'body', num, .27, (u, v, h) => [-.25 + v, 1.31 + .05 * (1 - (u / .45) ** 2) * (1 - .4 * (v / .37) ** 2) + h + .004, u], WHITE, DK);
  patch('body', (u, v) => { const k = v * 2 - 1; return [mix(-.62, -.80, u), mix(1.31 + .05 * (1 - k * k), BELT, u), k * mix(.45, .56, u)]; }, 4, 12, P); quad('p9', [-.665, 1.26, -.24], [-.665, 1.26, .24], [-.755, 1.10, .27], [-.755, 1.10, -.27], 3, 2, P);
  quad('p8', [.40, BELT, -.55], [.40, BELT, .55], [.12, 1.31, .44], [.12, 1.31, -.44], 6, 3, P); patch('body', (u, v) => { const k = v * 2 - 1, x = mix(NOSE, .40, u); return [x, BELT + .03 * (1 - k * k), k * wide(x)]; }, 2, 8, P); quad('body', [NOSE, FL, -.42], [NOSE, FL, .42], [NOSE, BELT, .44], [NOSE, BELT, -.44], 4, 4, DK);
  patch('p3', (u, v) => { const k = v * 2 - 1, x = mix(-.78, TAIL, u); return [x, belt(x) + .10 * sqrt(max(0, 1 - k * k)) * (1 - u * .5), k * wide(x)]; }, 9, 12, P); patch('p3', (u, v) => { const x = mix(-.95, TAIL + .05, u); return [x, belt(x) + .10 * (1 - (x + .78) / (TAIL + .78) * .5) + .012, (v * 2 - 1) * .012]; }, 8, 1, CHR);
  patch('body', (u, v) => { const k = u * 2 - 1, y = mix(FL + .02, belt(TAIL), v); return [TAIL - .06 * (1 - k * k), y, k * side(TAIL, y)]; }, 8, 5, P); patch('body', (u, v) => { const k = u * 2 - 1; return [TAIL - .06 * (1 - k * k) * (1 - v), belt(TAIL) + v * .052 * sqrt(max(0, 1 - k * k)), k * wide(TAIL)]; }, 10, 1, P); box('body', TAIL - .07, .62, 0, .012, .06, .15, WHITE);

  /* ---- салон ---- */
  both(k => { box('body', -.40, .52, k * .25, .22, .07, .20, SEAT); quad('body', [-.60, .52, k * .06], [-.60, .52, k * .44], [-.72, 1.06, k * .41], [-.72, 1.06, k * .10], 3, 4, SEAT); }); box('body', .30, .93, 0, .05, .06, .44, P, 3); pipe('body', [[-.02, .42, 0], [-.08, .80, 0]], .013); drum('body', [-.08, .83, 0], .035, .03, 0, WHITE, WHITE, 8);

  /* ---- V8: блок, головки с крышками, коллекторы и боковые трубы ---- */
  box('body', 1.05, .60, 0, .36, .16, .17, RED, 2); drum('body', [1.46, .56, 0], .11, .03, 0, CHR, MET); drum('body', [1.46, .74, 0], .07, .03, 0, CHR, MET); quad('body', [1.485, .56, -.02], [1.485, .56, .02], [1.485, .78, .02], [1.485, .78, -.02], 1, 1, DK); drum('body', [1.52, .66, 0], .19, .012, 0, MET, MET, 6);
  both(k => {
    const o = (a, h) => [k * (.17 + a * .72 - h * .30), .70 + a * .30 + h * .72]; for (const [h0, h1, a, c, l] of [[0, .10, .16, RED, .35], [.10, .15, .13, CHR, .33]]) { const [z0, y0] = o(0, h0), [z1, y1] = o(a, h0), [z2, y2] = o(a, h1), [z3, y3] = o(0, h1), S = [[z0, y0], [z1, y1], [z2, y2], [z3, y3]]; for (let i = 0; i < 4; i++) { const A = S[i], B = S[(i + 1) % 4]; quad('body', [1.05 - l, A[1], A[0]], [1.05 + l, A[1], A[0]], [1.05 + l, B[1], B[0]], [1.05 - l, B[1], B[0]], 3, 1, c); } for (const s of [-1, 1]) quad('body', ...S.map(([z, y]) => [1.05 + s * l, y, z]), 1, 1, c); }
    for (let i = 0; i < 4; i++) { const x = .80 + i * .17; pipe('body', [[x, .73, k * .28], [x - .02, .70, k * .46], [x - .10, .52, k * .62], [x - .22, .45, k * .68]], .032, CHR, 6); } pipe('body', [[1.10, .45, k * .68], [.50, .44, k * .69], [-.62, .43, k * .71]], .058, CHR, 8); pipe('body', [[-.62, .43, k * .71], [-.74, .43, k * .78]], .058, DK, 8, .062);
  });
  /* нагнетатель с заслонками: деталь «капот» */
  box('p2', 1.05, .93, 0, .27, .085, .15, CHR, 2); for (let i = 0; i < 7; i++) box('p2', .83 + i * .073, .93, 0, .012, .10, .165, MET); box('p2', 1.05, 1.05, 0, .20, .035, .12, MET); drum('p2', [1.35, .93, 0], .09, .035, 0, CHR, DK); patch('p2', (u, v) => { const a = v * 2 * Math.PI, w = mix(.13, .20, u); return [mix(.86, 1.27, u), 1.18 + Math.sin(a) * mix(.08, .11, u), Math.cos(a) * w]; }, 3, 10, RED); patch('p2', (u, v) => { const a = u * 2 * Math.PI; return [1.262, 1.18 + Math.sin(a) * .105 * v, Math.cos(a) * .195 * v]; }, 10, 1, DK); for (const z of [-.10, 0, .10]) drum('p2', [1.275, 1.18, z], .042, .006, 0, CHR, CHR, 8);

  /* ---- нос: решётка от «Плёса», поставленная стоймя ---- */
  const X = 1.78, top = z => .92 + .14 * sqrt(max(0, 1 - (z / .27) ** 2)), low = z => .46 - .05 * (1 - (z / .27) ** 2); patch('body', (u, v) => { const z = (u * 2 - 1) * .25; return [X + .02, mix(low(z), top(z) - .03, v), z]; }, 10, 4, DK); for (let i = -5; i <= 5; i++) { const z = i * .044, a = low(z), b = top(z) - .03; box('body', X + .027, (a + b) / 2, z, .006, (b - a) / 2, .008, CHR); }
  for (const [x0, x1, g, c] of [[X - .13, X + .02, .02, P], [X + .02, X + .06, .012, CHR]]) { patch('body', (u, v) => { const z = (u * 2 - 1) * .27; return [mix(x0, x1, v), top(z) + g, z]; }, 12, 1, c); both(k => quad('body', [x0, .46, k * (.27 + g)], [x1, .46, k * (.27 + g)], [x1, .92 + g, k * (.27 + g)], [x0, .92 + g, k * (.27 + g)], 1, 3, c)); } both(k => pipe('body', [[X - .04, .90, k * .20], [NOSE, .96, k * .34]], .014));

  /* ---- съёмное ---- */
  pipe('p0', [[1.90, .40, -.30], [2.06, .46, -.42], [2.10, .46, 0], [2.06, .46, .42], [1.90, .40, .30]], .030, CHR, 7); if (spikes) for (let i = -2; i <= 2; i++) pipe('p0', [[2.10, .46, i * .18], [2.34, .48, i * .18]], .048, MET, 5, .004);
  pipe('p1', [[-1.86, .42, -.30], [-2.06, .50, -.44], [-2.10, .50, 0], [-2.06, .50, .44], [-1.86, .42, .30]], .030, CHR, 7);
  both(k => { const n = k > 0 ? 'p17' : 'p16'; pipe(n, [[1.60, .52, k * .32], [1.64, .74, k * .46]], .018); drum(n, [1.60, .82, k * .46], .115, .07, 0, CHR, CHR); drum(n, [1.685, .82, k * .46], .10, .018, 0, LMP, LMP); drum('p1', [-2.0, .66, k * .36], .055, .05, 0, CHR, STOP, 9); pipe('p1', [[-2.0, .50, k * .40], [-2.0, .64, k * .36]], .014); });
  return done();
}
