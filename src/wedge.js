/* Клин «Стриж»: низкий открытый спорткар, мотор за спиной, подъёмные фары. Марка выдуманная, похож на плакаты 80-х сразу все. Детали с обычными номерами (parts.js): «багажник» - крышка мотора с горбами и крылом.
   Оси машины: x вперёд, y вверх от земли, z вправо */
import { kit, hex, mix } from './patches.js';
import { drawNumber } from './number.js';
import { TAIL as LAMP } from './tail.js';

const { max, min, sqrt, abs } = Math;
const AX = [1.36, -1.30], WY = .35, ARCH = .42, SILL = .20, CREASE = .56, DOOR = [-.42, .74], NOSE = 2.04, TAIL = -2.02;      // оси, ступица, арка, порог, ребро борта, дверь, концы кузова
const along = T => x => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return mix(p, q, max(0, (x - a) / (b - a))); } return T.at(-1)[1]; };
const wide = along([[-2.02, .91], [-1.72, .97], [-1.0, .98], [-.42, .93], [.74, .90], [1.10, .94], [1.66, .94], [2.04, .80]]);  // полуширина по ребру
const edge = along([[-2.02, .90], [-1.45, .95], [-.80, .92], [-.42, .84], [.74, .80], [1.05, .82], [1.60, .78], [2.04, .54]]);   // верх борта
const lower = x => { let y = SILL; for (const a of AX) { const d = abs(x - a); if (d < ARCH) y = max(y, WY + sqrt(ARCH * ARCH - d * d)); } return y; };
const side = (x, y) => wide(x) - (y > CREASE ? (y - CREASE) * .30 : (CREASE - y) * .20), top = x => side(x, edge(x));
export function buildWedge(paint, stripe, spikes, num) {
  const P = hex(paint), CR = hex(stripe ?? paint), DK = hex(0x15110f), IN = hex(0x2a2526), MET = hex(0x8c8a86), CHR = hex(0xc9c7c0), RED = hex(0xc01a10), STOP = hex(LAMP), AMB = hex(0xe08a1c), LMP = hex(0xfff6dc), SEAT = hex(0xb9a27c), WHITE = hex(0xf3ead6), { patch, quad, box, pipe, drum, done } = kit(DK), both = f => { for (const k of [-1, 1]) f(k); };
  const mid = (a, b) => stripe !== null && abs(b) < a ? CR : P;

  /* ---- борта: каждая полоса от арки или порога до верха, с ребром посередине ---- */
  both(k => {
    const d = k > 0 ? 'p5' : 'p4', wall = (n, a, b, nu) => { for (const [f, g, c] of [[0, .16, stripe !== null ? CR : DK], [.16, .5, P], [.5, 1, P]]) patch(n, (u, v) => { const x = mix(a, b, u), lo = lower(x), hi = edge(x), Y = q => q <= .16 ? min(hi, SILL + q / .16 * .08) : q <= .5 ? mix(SILL + .08, CREASE, (q - .16) / .34) : mix(CREASE, hi, (q - .5) / .5), y = min(hi, max(lo, Y(mix(f, g, v)))); return [x, y, k * side(x, y)]; }, nu, f ? 2 : 1, c); };
    wall('body', TAIL, AX[1] - ARCH, 3); wall('body', AX[1] - ARCH, AX[1] + ARCH, 16); wall('body', AX[1] + ARCH, DOOR[0] - .008, 5); wall(d, ...DOOR, 9); wall('body', DOOR[1] + .008, AX[0] - ARCH, 2); wall('body', AX[0] - ARCH, AX[0] + ARCH, 16); wall('body', AX[0] + ARCH, NOSE, 3);
    /* арка внутрь и тёмная ниша за колесом */
    for (const a of AX) { patch('body', (u, v) => { const t = Math.PI * u, x = a + Math.cos(t) * ARCH, y = WY + Math.sin(t) * ARCH, z = mix(side(x, y), .65, v); return [x, min(y, roof(x, z)), k * z]; }, 14, 3, DK); patch('body', (u, v) => { const x = a + (u * 2 - 1) * ARCH; return [x, mix(.22, min(.77, roof(x, .65)), v), k * .65]; }, 6, 2, DK); }
    /* воздухозаборник за дверью: чёрный клин и две лопатки */
    const Z = (x, y, h) => k * (side(x, y) + h), Q = (n, A, B, C, D, h, c, nu = 3, nv = 2) => patch(n, (u, v) => { const x = mix(mix(A[0], B[0], u), mix(D[0], C[0], u), v), y = mix(mix(A[1], B[1], u), mix(D[1], C[1], u), v); return [x, y, Z(x, y, h)]; }, nu, nv, c);
    Q('body', [-.86, .60], [-.45, .62], [-.45, .79], [-.80, .86], .008, DK); for (const t of [.34, .67]) Q('body', [-.84, mix(.60, .86, t) - .012], [-.45, mix(.62, .79, t) - .012], [-.45, mix(.62, .79, t) + .012], [-.84, mix(.60, .86, t) + .012], .02, P, 3, 1);
    Q(d, [-.40, .69], [-.26, .69], [-.26, .715], [-.40, .715], .012, DK, 1, 1); Q(d, [-.41, .30], [.72, .30], [.60, .345], [-.41, .40], .008, DK, 6, 1);                                                   // ручка и подрез двери
    drawNumber(patch, d, num, .165, (u, v, h) => [.18 + k * u, .585 + v, Z(.18 + k * u, .585 + v, h + .004)], WHITE, DK);
    box(d, .60, .93, k * .93, .05, .04, .075, P); pipe(d, [[.62, .80, k * .82], [.60, .90, k * .87]], .016);                                                                                                  // зеркало
    for (const [x, c] of [[1.90, AMB], [-1.86, RED]]) Q('body', [x - .07, .585], [x + .07, .585], [x + .07, .615], [x - .07, .615], .01, c, 1, 1);
    /* порожек кабины, внутренний борт, стойка окна и треугольное стекло */
    patch('body', (u, v) => { const x = mix(-.62, .80, u); return [x, edge(x) + .006, k * mix(top(x), .66, v)]; }, 8, 1, P); quad('body', [-.62, .24, k * .66], [.80, .24, k * .66], [.80, .80, k * .66], [-.62, .86, k * .66], 5, 3, IN);
    pipe('body', [[.86, .82, k * .74], [.22, 1.15, k * .56]], .024); quad(k > 0 ? 'p11' : 'p10', [.70, .85, k * .72], [.34, .85, k * .72], [.31, 1.05, k * .60], [.33, 1.06, k * .60], 2, 2, P);
    /* верх крыла: от борта к капоту и к крышке мотора */
    patch('body', (u, v) => { const x = mix(.80, NOSE, u); return [x, mix(edge(x), hood(x, .58) - .006, v), k * mix(top(x), .58, v)]; }, 10, 3, P); patch('body', (u, v) => { const x = mix(TAIL, -.62, u); return [x, mix(edge(x), .90, v * .6), k * mix(top(x), .62, v)]; }, 10, 2, P);
  });
  /* железо над колесом: ниша не должна вылезать сквозь него */
  function roof(x, z) { return x < 0 ? .88 : mix(edge(x), hood(x, .58) - .006, min(1, max(0, (top(x) - z) / (top(x) - .58)))) - .012; }
  function hood(x, z) { return mix(.82, .52, (x - .80) / (NOSE - .80)) + .025 * (1 - (z / .58) ** 2); }

  /* ---- днище, перегородки, кабина ---- */
  quad('body', [NOSE, .20, -.72], [NOSE, .20, .72], [TAIL, .20, .72], [TAIL, .20, -.72], 12, 4, DK); quad('body', [.80, .20, -.66], [.80, .20, .66], [.80, .82, .66], [.80, .82, -.66], 4, 3, IN); quad('body', [-.62, .20, -.66], [-.62, .20, .66], [-.62, .90, .66], [-.62, .90, -.66], 4, 3, IN); quad('body', [NOSE - .04, .42, -.6], [NOSE - .04, .42, .6], [.80, .66, .6], [.80, .66, -.6], 5, 4, DK);
  patch('body', (u, v) => { const z = (v * 2 - 1) * .70; return [mix(.88, .50, u), .835 - .05 * u * u, z]; }, 4, 8, IN); quad('body', [.50, .785, -.66], [.50, .785, .66], [.56, .62, .66], [.56, .62, -.66], 6, 1, IN); box('body', .10, .34, 0, .52, .10, .09, IN, 2); pipe('body', [[.02, .44, 0], [.0, .55, 0]], .014, CHR); drum('body', [0, .57, 0], .028, .026, 0, CHR, CHR, 8);
  both(k => { box('body', -.16, .34, k * .36, .24, .06, .22, SEAT); quad('body', [-.36, .36, k * .15], [-.36, .36, k * .57], [-.56, .93, k * .52], [-.56, .93, k * .20], 3, 4, SEAT); box('body', -.57, .99, k * .36, .035, .06, .10, SEAT); pipe('body', [[-.63, .86, k * .18], [-.63, 1.10, k * .24], [-.63, 1.10, k * .48], [-.63, .86, k * .54]], .026, CHR, 7); });
  /* лобовое: рама и стекло, за спиной - маленькое ветровое */
  pipe('body', [[.22, 1.15, -.56], [.18, 1.165, 0], [.22, 1.15, .56]], .024); quad('p8', [.86, .82, -.73], [.86, .82, .73], [.22, 1.15, .55], [.22, 1.15, -.55], 8, 4, P); quad('p9', [-.64, .90, -.17], [-.64, .90, .17], [-.68, 1.07, .15], [-.68, 1.07, -.15], 2, 2, P);

  /* ---- капот и крышка мотора ---- */
  patch('p2', (u, v) => { const x = mix(.80, NOSE, u), z = (v * 2 - 1) * .58; return [x, hood(x, z), z]; }, 12, 12, (u, v) => mid(.18, v * 2 - 1)); both(k => { for (let i = 0; i < 3; i++) { const x = 1.02 + i * .10; quad('p2', [x, hood(x, .36) + .008, k * .24], [x, hood(x, .36) + .008, k * .48], [x + .05, hood(x + .05, .36) + .008, k * .48], [x + .05, hood(x + .05, .36) + .008, k * .24], 1, 2, DK); } });
  if (num) drawNumber(patch, 'p2', num, .23, (u, v, h) => { const x = 1.58 - v, z = -u; return [x, hood(x, z) + h + .002, z]; }, WHITE, DK);
  patch('p3', (u, v) => { const x = mix(-.62, TAIL, u), z = (v * 2 - 1) * .62; return [x, .90 + .012 * (1 - abs(v * 2 - 1)), z]; }, 12, 12, P);
  both(k => { patch('p3', (u, v) => { const x = mix(-.66, -1.72, u), a = v * 2 - 1, w = mix(.21, .10, u); return [x, .902 + (1 - u) ** .8 * .185 * sqrt(max(0, 1 - a * a)), k * (.36 + a * w)]; }, 10, 10, (u, v) => stripe !== null && abs(v * 2 - 1) < .34 ? CR : P); patch('p3', (u, v) => { const t = u * Math.PI; return [-.66, .902 + .185 * Math.sin(t) * v, k * (.36 + Math.cos(t) * .21 * v)]; }, 10, 1, DK); });
  for (let i = 0; i < 7; i++) { const x = -.82 - i * .13; quad('p3', [x, .918, -.13], [x, .918, .13], [x - .085, .945, .13], [x - .085, .945, -.13], 1, 3, DK); }                                                      // жалюзи
  both(k => { quad('p3', [-1.66, .90, k * .62], [-1.86, .90, k * .62], [-2.02, 1.14, k * .66], [-1.84, 1.14, k * .66], 2, 2, DK); quad('p3', [-1.76, 1.10, k * .84], [-2.12, 1.12, k * .84], [-2.12, 1.23, k * .84], [-1.80, 1.17, k * .84], 2, 1, stripe !== null ? CR : P); }); for (const y of [0, .028]) quad('p3', [-1.78, 1.135 + y, -.84], [-1.78, 1.135 + y, .84], [-2.10, 1.175 + y, .84], [-2.10, 1.175 + y, -.84], 12, 2, P); for (const [x, y] of [[-1.78, 1.135], [-2.10, 1.175]]) quad('p3', [x, y, -.84], [x, y, .84], [x, y + .028, .84], [x, y + .028, -.84], 12, 1, P);
  /* мотор под крышкой */
  box('body', -1.12, .52, 0, .36, .20, .24, MET, 2); both(k => { box('body', -1.12, .74, k * .15, .33, .05, .09, RED, 2); for (let i = 0; i < 3; i++) pipe('body', [[-.90 - i * .2, .72, k * .24], [-.92 - i * .2, .52, k * .40]], .03, CHR); }); drum('body', [-1.12, .82, 0], .05, .30, 0, CHR);

  /* ---- нос и корма ---- */
  const N = (z, y) => 2.18 - .10 * (z / .80) ** 2 - abs(y - .40) * .22; patch('p0', (u, v) => { const z = (u * 2 - 1) * .80; return [mix(NOSE - .01, N(z, .48), v), mix(hood(NOSE, min(.58, abs(z))), .48, v), z]; }, 12, 2, (u) => mid(.13, u * 2 - 1)); patch('p0', (u, v) => { const z = (u * 2 - 1) * .80, y = mix(.24, .48, v); return [N(z, y), y, z]; }, 12, 4, (u) => mid(.13, u * 2 - 1));
  both(k => { patch('p0', (u, v) => { const z = k * mix(.24, .68, u), y = mix(.27, .40, v); return [N(z, y) + .008, y, z + k * (v - .5) * .06]; }, 5, 2, DK); patch('p0', (u, v) => { const z = k * mix(.54, .72, u), y = mix(.425, .455, v); return [N(z, y) + .01, y, z]; }, 2, 1, AMB); patch('p0', (u, v) => { const y = mix(.24, .50, v); return [mix(NOSE - .1, N(.8, y), u), y, k * .80]; }, 2, 3, P); });
  patch('p0', (u, v) => { const z = (u * 2 - 1) * .86; return [mix(NOSE - .15, 2.23 - .10 * (z / .86) ** 2, v), .215, z]; }, 12, 2, DK); patch('p0', (u, v) => { const z = (u * 2 - 1) * .86; return [2.23 - .10 * (z / .86) ** 2, .215 + .03 * v, z]; }, 12, 1, stripe !== null ? CR : DK); if (spikes) for (let i = -2; i <= 2; i++) pipe('p0', [[2.10, .37, i * .26], [2.42, .39, i * .26]], .05, MET, 5, .004);
  quad('body', [TAIL, .42, -.90], [TAIL, .42, .90], [TAIL, .90, .82], [TAIL, .90, -.82], 12, 4, P); quad('body', [TAIL - .008, .62, -.82], [TAIL - .008, .62, .82], [TAIL - .008, .83, .78], [TAIL - .008, .83, -.78], 10, 2, DK); both(k => { for (let i = 0; i < 3; i++) quad('body', [TAIL - .018, .665, k * (.30 + i * .165)], [TAIL - .018, .665, k * (.45 + i * .165)], [TAIL - .018, .785, k * (.45 + i * .16)], [TAIL - .018, .785, k * (.30 + i * .16)], 1, 1, i === 2 ? AMB : STOP); }); box('body', TAIL - .016, .725, 0, .01, .055, .16, WHITE);
  patch('p1', (u, v) => { const z = (u * 2 - 1) * .90, B = [[TAIL, .56], [-2.16, .54], [-2.18, .42], [-2.08, .24]], q = min(2.999, v * 3), i = q | 0; return [mix(B[i][0], B[i + 1][0], q - i) + .05 * (z / .9) ** 2, mix(B[i][1], B[i + 1][1], q - i), z]; }, 12, 3, (u, v) => v > .67 ? DK : P); both(k => quad('p1', [TAIL + .1, .24, k * .90], [-2.03, .24, k * .90], [-2.13, .54, k * .90], [TAIL + .1, .56, k * .90], 2, 2, P)); for (const z of [-.5, -.25, 0, .25, .5]) quad('p1', [-1.95, .20, z], [-2.17, .22, z], [-2.17, .37, z], [-1.95, .37, z], 1, 1, DK); for (const z of [-.24, -.10, .10, .24]) drum('p1', [-2.20, .43, z], .052, .06, 0, CHR, DK);

  /* ---- подъёмные фары, всегда подняты ---- */
  both(k => { const n = k > 0 ? 'p17' : 'p16', x = 1.70, z = k * .70, y = edge(x) - .04, h = .155; for (const s of [-1, 1]) quad(n, [x - .16, y + .02, z + s * .125], [x + .10, y - .05, z + s * .125], [x + .07, y + h, z + s * .115], [x - .10, y + h, z + s * .115], 2, 2, P); quad(n, [x + .07, y + h, z - .115], [x + .07, y + h, z + .115], [x - .10, y + h, z + .115], [x - .10, y + h, z - .115], 2, 2, P); quad(n, [x - .16, y + .02, z - .125], [x - .16, y + .02, z + .125], [x - .10, y + h, z + .115], [x - .10, y + h, z - .115], 2, 2, P); quad(n, [x + .10, y - .05, z - .125], [x + .10, y - .05, z + .125], [x + .07, y + h, z + .115], [x + .07, y + h, z - .115], 2, 2, DK); quad(n, [x + .10, y + .02, z - .10], [x + .10, y + .02, z + .10], [x + .085, y + h - .02, z + .095], [x + .085, y + h - .02, z - .095], 2, 2, LMP); });
  return done();
}
