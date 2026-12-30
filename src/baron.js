/* «Барон»: купе 30-х годов. Узкий капот к высокой решётке, крылья отдельно от кузова, подножки, круглая корма. Вторая краска - крылья и подножки.
   Детали с обычными номерами (parts.js): капот снимается вместе с боковинами, «багажник» - вся круглая корма.
   Оси машины: x вперёд, y вверх от земли, z вправо */
import { kit, hex, mix } from './patches.js';
import { drawNumber } from './number.js';
import { TAIL as LAMP } from './tail.js';

const { abs, min, max, sqrt, sin, cos, sign, hypot, PI } = Math;
const SILL = .34, BELT = 1.25, HUB = .39, AXR = -1.25, ARCH = .455, DOOR = [-.36, .42], COWL = .53, HOOD = .62, NOSE = 1.95;      // порог, пояс, ступица, задняя ось, арка, дверь, низ лобового, капот от и до
/* плавная кривая через точки (Катмулл - Ром), t от 0 до 1 */
const curve = T => t => { const n = T.length - 1, q = min(n - 1e-6, max(0, t * n)), i = q | 0, f = q - i, at = k => T[min(n, max(0, k))]; return T[0].map((_, k) => { const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }); };
const along = T => x => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return mix(p, q, max(0, (x - a) / (b - a))); } return T.at(-1)[1]; };
const wide = along([[-2.10, .54], [-1.95, .62], [-1.70, .67], [-1.36, .70], [-.70, .72], [0, .70], [.53, .62], [1.95, .21]]);     // полуширина кузова и капота
const roofW = along([[-1.40, .57], [-1.10, .60], [-.40, .62], [.45, .57]]);
const side = (x, y) => wide(x) - .05 * min(1, max(0, (COWL - x) / .25)) * ((y - .85) / .5) ** 2, glassZ = (x, y) => mix(side(x, BELT), roofW(x), (y - BELT) / .34);
const lower = x => { const d = abs(x - AXR); return d < ARCH ? max(SILL, HUB + sqrt(ARCH * ARCH - d * d)) : SILL; };
/* крыша и корма: линия по оси машины, к бокам лист загибается внутрь на R. Там, где они сходятся, загиба почти нет, иначе в углу щель */
const ROOF = curve([[.45, 1.595], [.20, 1.67], [-.25, 1.715], [-.70, 1.705], [-1.05, 1.655], [-1.24, 1.56], [-1.33, 1.42], [-1.40, 1.23]]);
const TAIL = curve([[-1.34, 1.25], [-1.58, 1.20], [-1.80, 1.07], [-1.97, .86], [-2.07, .62], [-2.10, .40]]);
const bent = (C, R, t, k) => { const [x, y] = C(t), [a, b] = C(max(0, t - .01)), [c, d] = C(min(1, t + .01)), l = hypot(c - a, d - b), q = max(0, (abs(k) - .66) / .34), s = R * (1 - sqrt(max(0, 1 - q * q))) + .03 * k * k; return [x - (d - b) / l * s, y + (c - a) / l * s]; };
/* капот поперёк: скруглённый короб с ребром посередине, k от -1 до 1 */
const BASE = .74, high = x => mix(1.27, 1.225, (x - COWL) / (NOSE - COWL)), box4 = x => mix(9, 2.7, min(1, max(0, (x - COWL) / .22)));
const hood = (x, k) => { const a = k * PI / 2, e = 2 / box4(x); return [x, BASE + (high(x) - BASE) * max(0, cos(a)) ** e + .012 * max(0, 1 - abs(k) * 5), sign(a) * wide(x) * abs(sin(a)) ** e]; };
const hoodZ = (x, y) => wide(x) * (1 - ((y - BASE) / (high(x) - BASE)) ** box4(x)) ** (1 / box4(x));
/* крылья: верхняя кромка и под ней край выреза или низ */
const FRONT = curve([[2.12, .60, 2.015, .523], [2.09, .78, 1.953, .651], [1.93, .92, 1.828, .772], [1.62, .985, 1.612, .844], [1.32, .93, 1.388, .802], [1.08, .80, 1.231, .682], [.90, .665, 1.145, .523], [.74, .55, 1.125, .36], [.60, .465, .80, .345], [.48, .43, .48, .34]]);
const REAR = curve([[-.70, .46, -.795, .36], [-.76, .64, -.822, .546], [-.88, .82, -.928, .712], [-1.08, .95, -1.094, .818], [-1.30, .985, -1.29, .843], [-1.55, .93, -1.464, .792], [-1.78, .80, -1.599, .682], [-1.95, .62, -1.678, .546], [-2.03, .44, -1.705, .39]]);
/* окна бортов: от и до, скругление углов */
const WIN = [[-1.03, -.42, .10], [-.33, .37, .06]], LOW = 1.285, TOP = 1.535;
const cut = ([a, b, r], x) => { const d = max(0, r - min(x - a, b - x)); return r - sqrt(max(0, r * r - d * d)); };

export function buildBaron(paint, stripe, spikes, num) {
  const P = hex(paint), F = hex(stripe ?? paint), DK = hex(0x15110f), IN = hex(0x2a2320), MET = hex(0x8c8a86), CHR = hex(0xcfcdc6), RED = hex(0xb01410), STOP = hex(LAMP), LMP = hex(0xfff6dc), SEAT = hex(0x6a3a26), WHITE = hex(0xf3ead6), { patch, quad, box, pipe, drum, done } = kit(CHR), both = f => { for (const k of [-1, 1]) f(k); };
  const roofAt = (t, k) => { const [x, y] = bent(ROOF, .10 * min(1, .12 + (1 - t) * 4), t, k); return [x, y, k * glassZ(x, min(y, BELT + .34))]; }, tailAt = (t, k) => { const [x, y] = bent(TAIL, .13 * min(1, t * 3), t, k); return [x, y, k * side(x, min(y, BELT))]; };

  /* ---- крыша, корма, борта ---- */
  patch('body', (u, v) => roofAt(u, v * 2 - 1), 20, 16, P); patch('p3', (u, v) => tailAt(u, v * 2 - 1), 14, 16, P);
  both(k => {
    const d = k > 0 ? 'p5' : 'p4', g = k > 0 ? 'p11' : 'p10', wall = (n, a, b, nu) => patch(n, (u, v) => { const x = mix(a, b, u), y = mix(lower(x), BELT, v); return [x, y, k * side(x, y)]; }, nu, 7, P);
    wall('body', -1.34, DOOR[0] - .008, 16); wall(d, ...DOOR, 8); wall('body', DOOR[1] + .008, COWL, 2);
    patch('body', (u, v) => { const [x, y] = tailAt(u, 1), Y = mix(min(y, lower(x)), y, v); return [x, Y, k * side(x, min(Y, BELT))]; }, 14, 5, P);
    /* над поясом: рамы окон, стёкла, стойки; верх - загнутый край крыши */
    const E = Array.from({ length: 41 }, (_, i) => roofAt(i / 40, 1)).reverse(), eave = along(E), q = (x, y, h = 0) => [x, y, k * (glassZ(x, y) + h)];
    for (const w of WIN) { const [a, b] = w, X = u => mix(a, b, (1 - cos(u * PI)) / 2); patch('body', (u, v) => { const x = X(u); return q(x, mix(BELT, LOW + cut(w, x), v)); }, 10, 1, P); patch('body', (u, v) => { const x = X(u); return q(x, mix(TOP - cut(w, x), eave(x), v)); }, 10, 1, P); patch(g, (u, v) => { const x = X(u); return q(x, mix(LOW + cut(w, x), TOP - cut(w, x), v), -.012); }, 10, 2, P); }
    patch('body', (u, v) => { const x = mix(WIN[0][1], WIN[1][0], u); return q(x, mix(BELT, eave(x), v)); }, 1, 4, P); patch('body', (u, v) => { const t = mix(.02, 1, v), y = mix(BELT, eave(.42), t), x = mix(WIN[1][1], mix(COWL, .45, (y - BELT) / .33), u); return q(x, y); }, 2, 4, P);
    const T = Array.from({ length: 15 }, (_, i) => mix(E.findLastIndex(e => e[0] <= WIN[0][0]) + 1, 0, i / 14)), rear = i => { const n = min(39, i | 0), f = i - n; return E[n].map((e, j) => mix(e, E[n + 1][j], f)); }; patch('body', (u, v) => { const [ex, ey] = rear(T[Math.round(u * 14)]), y = mix(BELT, max(BELT, ey), v), x = u ? ex : WIN[0][0]; return q(x, y); }, 14, 4, P);
    /* хром по поясу, ручка, зеркало */
    for (const [n, a, b, m] of [['body', -1.36, DOOR[0] - .01, 7], [d, ...DOOR, 6], ['body', DOOR[1] + .01, COWL, 1]]) patch(n, (u, v) => { const x = mix(a, b, u); return [x, BELT - .012 + v * .024, k * (side(x, BELT) + .012)]; }, m, 1, CHR);
    pipe(d, [[-.30, 1.14, k * (side(-.30, 1.14) + .03)], [-.17, 1.14, k * (side(-.17, 1.14) + .03)]], .014); pipe('body', [[.47, 1.27, k * .62], [.45, 1.36, k * .77]], .011); drum('body', [.44, 1.39, k * .79], .055, .012, 0, CHR, CHR, 10);
    drawNumber(patch, d, num, .23, (u, v, h) => [.03 + k * u, .86 + v, k * (side(.03 + k * u, .86 + v) + h + .004)], WHITE, DK);
  });
  drawNumber(patch, 'body', num, .36, (u, v, h) => { let a = 0, b = .6; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (ROOF(m)[0] > -.32 + v) a = m; else b = m; } return [-.32 + v, roofAt(a, u / .61)[1] + h + .006, u]; }, WHITE, DK);

  /* ---- лобовое с перемычкой и козырьком, заднее окошко ---- */
  { const at = (k, t, h = 0) => { const [x1, y1, z1] = roofAt(0, k), [, y0] = hood(COWL, k * .62), z0 = k * .62; return [mix(COWL, x1, t) + h, mix(y0, y1, t), mix(z0, z1, t)]; }, part = (a, b, c, d, nu, nv) => patch('body', (u, v) => at(mix(a, b, u), mix(c, d, v)), nu, nv, P);
    part(-1, 1, 0, .12, 14, 1); part(-1, 1, .84, 1, 14, 1); part(-1, -.86, .12, .84, 1, 3); part(.86, 1, .12, .84, 1, 3); patch('p8', (u, v) => at(mix(-.86, .86, u), mix(.12, .84, v), -.012), 8, 4, P); patch('body', (u, v) => at(mix(-.018, .018, u), mix(.12, .84, v), .006), 1, 4, CHR);
    patch('body', (u, v) => { const k = u * 2 - 1, [x, y, z] = roofAt(0, k * .92); return [x + v * .10 * (1 - k ** 4), y - v * .035, z]; }, 12, 1, P); both(k => pipe('body', [at(k * .30, .10, .014), at(k * .52, .62, .014)], .007, DK, 4)); }
  for (const [n, h, c] of [['body', .004, DK], ['p9', .014, P]]) patch(n, (u, v) => { const k = (u * 2 - 1) * .42, s = .032 * sqrt(max(0, 1 - (u * 2 - 1) ** 6)), [x, y, z] = roofAt(.845 + (v * 2 - 1) * s * 1.5, k); return [x - h, y + h * .4, z]; }, 10, 3, c);

  /* ---- капот с боковинами: ребро и три полосы вдоль, как жабры ---- */
  patch('body', (u, v) => hood(mix(COWL, HOOD - .006, u), v * 2 - 1), 2, 22, P); patch('p2', (u, v) => hood(mix(HOOD, NOSE, u), v * 2 - 1), 14, 22, P); patch('p2', (u, v) => { const x = mix(HOOD, NOSE, u); return [x, hood(x, 0)[1] + .008, (v * 2 - 1) * .011]; }, 12, 1, CHR);
  both(k => { for (let i = 0; i < 3; i++) { const y = .92 + i * .075; patch('p2', (u, v) => { const x = mix(.72, 1.60 - i * .04, u), Y = y + (v - .5) * .026; return [x, Y, k * (hoodZ(x, Y) + .012)]; }, 10, 1, CHR); } patch('body', (u, v) => { const x = mix(COWL, NOSE, u); return [x, mix(.42, BASE, v), k * (wide(x) - .012)]; }, 12, 2, u => u < .45 ? P : DK); });
  drum('p2', [1.90, 1.25, 0], .035, .02, 0, CHR, CHR, 8); pipe('p2', [[1.90, 1.25, 0], [1.90, 1.32, 0]], .012); pipe('p2', [[1.95, 1.325, 0], [1.76, 1.36, 0]], .020, CHR, 6, .004); both(k => pipe('p2', [[1.90, 1.33, 0], [1.78, 1.36, k * .085]], .012, CHR, 5, .003));      // птица на пробке радиатора
  /* решётка клином, хромовая рамка с остриём вверху */
  { const top = z => 1.265 - .55 * abs(z) - (abs(z) > .16 ? (abs(z) - .16) * 1.6 : 0), low = z => .47 + abs(z) * .12, X = z => NOSE + .085 - abs(z) * .22, G = .20; patch('body', (u, v) => { const z = (u * 2 - 1) * G; return [X(z), mix(low(z), top(z) - .03, v), z]; }, 10, 4, DK); for (let i = -4; i <= 4; i++) { const z = i * .041; box('body', X(z) + .008, (low(z) + top(z) - .03) / 2, z, .007, (top(z) - .03 - low(z)) / 2, .007, CHR); }
    const rim = Array.from({ length: 23 }, (_, i) => { const z = (i - 11) / 11 * G; return [z, top(z)]; }); rim.unshift([-G - .008, .48]); rim.push([G + .008, .48]); patch('body', (u, v) => { const q = u * (rim.length - 1), i = min(rim.length - 2, q | 0), z = mix(rim[i][0], rim[i + 1][0], q - i), y = mix(rim[i][1], rim[i + 1][1], q - i); return [mix(NOSE - .03, X(z) + .022, v), y + .012, z]; }, rim.length - 1, 1, CHR);
    patch('body', (u, v) => { const z = (u * 2 - 1) * G; return [X(z) + .020, mix(top(z) - .035, top(z) + .012, v), z]; }, 16, 1, CHR); both(k => quad('body', [X(G) + .02, .48, k * (G - .02)], [X(G) + .02, .48, k * (G + .01)], [X(G) + .02, top(G), k * (G + .01)], [X(G) + .02, top(G), k * (G - .02)], 1, 3, CHR)); }

  /* ---- крылья и подножки ---- */
  const wing = (C, k, z0, z1, nu) => {
    const at = (t, v) => { const [x, y, a, b] = C(t), q = max(0, (v - .55) / .45), s = 1 - sqrt(max(0, 1 - q * q)), l = hypot(a - x, b - y) || 1, r = min(.09, l * .6) * s + .02 * (1 - v) ** 2; return [x + (a - x) / l * r, y + (b - y) / l * r, k * mix(z0(x), z1, sin(v * PI / 2) ** .8)]; };
    patch('body', (u, v) => at(u, v), nu, 9, F);
    patch('body', (u, v) => { const [x, y] = at(u, 1), [, , a, b] = C(u); return [mix(x, a, v), mix(y, b, v), k * (z1 - .012 * v * v)]; }, nu, 2, F);
    patch('body', (u, v) => { const [, , a, b] = C(u); return [a, b, k * mix(z1 - .012, z0(a), v)]; }, nu, 2, DK);                 // изнанка
  };
  both(k => {
    wing(FRONT, k, x => max(.42, wide(x) - .03), .94, 26); wing(REAR, k, x => side(max(-2.02, x), .8) - .05, .94, 24);
    quad('body', [.50, .425, k * .64], [-.72, .425, k * .64], [-.72, .425, k * .925], [.50, .425, k * .925], 8, 2, DK); quad('body', [.50, .34, k * .925], [-.80, .34, k * .925], [-.72, .425, k * .925], [.50, .425, k * .925], 8, 1, F); for (const z of [.72, .78, .84]) box('body', -.11, .428, k * z, .56, .006, .012, MET, 3); box('body', -.11, .415, k * .93, .60, .012, .010, CHR, 4);
    /* задняя ниша */
    patch('body', (u, v) => { const x = AXR + (u * 2 - 1) * ARCH; return [x, mix(.36, .90, v), k * .56]; }, 6, 2, DK); patch('body', (u, v) => { const a = u * PI, x = AXR + cos(a) * ARCH, y = HUB + sin(a) * ARCH; return [x, y, k * mix(.56, side(x, y), v)]; }, 12, 1, DK);
    /* фары-пули на ножках, поворотники на крыльях, задний фонарь */
    const n = k > 0 ? 'p17' : 'p16', z = k * .45; pipe(n, [[1.70, .90, z], [1.74, 1.0, z]], .022); pipe(n, [[1.83, 1.06, z], [1.70, 1.06, z], [1.58, 1.06, z], [1.52, 1.06, z]], .125, P, 14, .02); for (const [a, b, r0, r1, c] of [[1.58, 1.70, .055, .105, P], [1.70, 1.84, .105, .125, P], [1.84, 1.875, .132, .132, CHR]]) pipe(n, [[a, 1.06, z], [b, 1.06, z]], r0, c, 14, r1); drum(n, [1.872, 1.06, z], .118, .012, 0, CHR, LMP, 14); patch(n, (u, v) => { const a = u * 2 * PI; return [1.886 + .03 * (1 - v * v), 1.06 + sin(a) * .11 * v, z + cos(a) * .11 * v]; }, 14, 2, LMP);
    pipe('body', [[1.72, .97, k * .74], [1.62, .985, k * .74]], .030, CHR, 7, .008); drum('body', [1.725, .972, k * .74], .026, .006, 0, CHR, hex(0xe0741a), 8);
    pipe('body', [[-1.86, .70, k * .78], [-1.98, .76, k * .78]], .016); drum('body', [-2.0, .76, k * .78], .068, .045, 0, CHR, CHR); drum('body', [-2.047, .76, k * .78], .055, .008, 0, STOP, STOP);
  });

  /* ---- низ, перегородки, салон, мотор ---- */
  quad('body', [NOSE, .36, -.22], [NOSE, .36, .22], [COWL, .36, .60], [COWL, .36, -.60], 6, 3, DK); quad('body', [COWL, SILL, -.62], [COWL, SILL, .62], [-2.0, SILL + .04, .54], [-2.0, SILL + .04, -.54], 12, 4, DK); quad('body', [HOOD - .02, .36, -.56], [HOOD - .02, .36, .56], [HOOD - .02, 1.2, .52], [HOOD - .02, 1.2, -.52], 4, 3, IN); quad('body', [-1.33, .38, -.56], [-1.33, .38, .56], [-1.33, 1.24, .56], [-1.33, 1.24, -.56], 4, 3, IN);
  box('body', .42, 1.18, 0, .07, .06, .56, SEAT, 3); both(k => { box('body', -.44, .62, k * .33, .23, .09, .25, SEAT); quad('body', [-.66, .66, k * .09], [-.66, .66, k * .57], [-.82, 1.24, k * .54], [-.82, 1.24, k * .12], 3, 4, SEAT); }); box('body', -1.10, .66, 0, .18, .12, .54, SEAT, 2);
  box('body', 1.20, .74, 0, .46, .20, .13, MET, 3); box('body', 1.20, .97, 0, .42, .03, .09, RED, 2); drum('body', [1.74, .80, 0], .15, .012, 0, MET, MET, 6); both(k => { for (let i = 0; i < 4; i++) pipe('body', [[.90 + i * .18, .90, k * .12], [.86 + i * .18, .72, k * .20]], .024); });
  box('body', -2.10, .56, 0, .012, .06, .16, WHITE); pipe('body', [[-1.60, .33, .38], [-2.20, .33, .38]], .028, MET, 7);

  /* ---- бамперы: гнутая полоса на двух кронштейнах ---- */
  for (const [n, X, d, a] of [['p0', 2.22, 1, 1.94], ['p1', -2.22, -1, -2.0]]) {
    const at = z => X - d * .12 * (z / .92) ** 2, ring = [[-.02, -.05], [.022, -.05], [.034, 0], [.022, .05], [-.02, .05], [-.02, -.05]]; patch(n, (u, v) => { const z = (u * 2 - 1) * .92, i = min(4, v * 5 | 0), f = v * 5 - i; return [at(z) + d * mix(ring[i][0], ring[i + 1][0], f), .47 + mix(ring[i][1], ring[i + 1][1], f), z]; }, 18, 5, CHR);
    both(k => { pipe(n, [[a, .45, k * .36], [at(.36), .47, k * .36]], .024, MET); box(n, at(.36) + d * .035, .49, k * .36, .018, .085, .022, CHR); });
  }
  if (spikes) for (let i = -2; i <= 2; i++) pipe('p0', [[2.23, .47, i * .30], [2.47, .49, i * .30]], .05, MET, 5, .004);
  return done();
}
