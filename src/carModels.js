/* Процедурные кузова из лоскутов. Сетка частая, иначе на этапе 2 не видно складок. Перенесено из proto/index.html */
import * as THREE from 'three';
import { KINDS } from './config.js';
import { buildBuggy } from './buggy.js';
import { buildHotrod } from './hotrod.js';
import { buildBaron } from './baron.js';
import { buildWedge } from './wedge.js';
import { buildBed, FLOOR } from './pickup.js';
import { drawNumber } from './number.js';
import { TAIL } from './tail.js';
import { abs, min, max, sqrt, sin, cos, sat, mix, smooth, add, mul } from './math.js';

export const LOOK = {
  muscle: { hood: [2.36, .80], cowl: [.98, .98], rf: [.28, 1.27], rr: [-.62, 1.28], rg: [-1.42, 1.0], deck: [-2.38, .92], doors: [[-.52, .88]], cw: .46, stripe: true },
  suv: { hood: [2.42, 1.17], cowl: [1.22, 1.30], rf: [.62, 1.83], rr: [-2.0, 1.85], rg: [-2.30, 1.26], deck: [-2.41, 1.18], doors: [[.12, 1.05], [-.90, .10]], cw: .10 },
  sedan: { hood: [2.54, .86], cowl: [1.15, 1.03], rf: [.42, 1.39], rr: [-.85, 1.40], rg: [-1.62, 1.07], deck: [-2.56, .98], doors: [[.05, 1.0], [-.92, .03]], cw: .16 },
  hatch: { hood: [1.92, .80], cowl: [.88, .98], rf: [.22, 1.33], rr: [-1.32, 1.33], rg: [-1.74, 1.0], deck: [-1.95, .93], doors: [[-.50, .76]], cw: .40, motor: 1.24, wing: true },
  van: { hood: [2.46, .97], cowl: [1.90, 1.15], rf: [.86, 1.73], rr: [-2.40, 1.74], rg: [-2.50, 1.14], deck: [-2.53, 1.04], doors: [[.16, 1.10], [-1.02, .14]], cw: .10, motor: 1.86, roof: .78, bus: true },
  loaf: { hood: [2.10, 1.20], cowl: [1.93, 1.36], rf: [1.68, 2.08], rr: [-2.02, 2.10], rg: [-2.11, 1.36], deck: [-2.13, 1.28], doors: [[.72, 1.60], [-.98, -.06]], cw: .05, motor: 1.30, roof: .86, crown: .1, sit: .17, loaf: true },
  pickup: { hood: [2.42, 1.56], cowl: [1.30, 1.69], rf: [.74, 2.22], rr: [-.36, 2.24], rg: [-.50, 1.67], deck: [-2.44, 1.82], doors: [[-.10, .94]], cw: .08, roof: .74, lift: .39, arch: .22, bed: -.62, stripe: true },          // arch - насколько арки выше колёс, bed - где начинается открытый кузов, его рисует pickup.js
  retro: { hood: [2.24, .99], cowl: [.96, 1.09], rf: [.50, 1.54], rr: [-.74, 1.55], rg: [-1.32, 1.08], deck: [-2.26, .93], doors: [[.02, .90], [-.90, 0]], cw: .12, motor: 1.42, roof: .72, crown: .085, bulge: .13, retro: true },
  buggy: { cowl: [.74, .95], rg: [-.95, .95], sit: -.05, sitZ: -.25, own: buildBuggy },                          // own - кузов рисует свой файл, здесь только петли деталей и место водителя
  wedge: { cowl: [.80, .82], rg: [-.62, .90], sit: .02, own: buildWedge },
  baron: { cowl: [.53, 1.27], rg: [-1.36, 1.24], sit: -.06, own: buildBaron },
  rod: { cowl: [.56, .98], rg: [-.78, 1.0], sit: -.10, sitZ: -.25, own: buildHotrod },
};
/* num - гоночный номер, 0 - без него. stripe: цвет полос, null - без них; если не задан, полосы только у тех, кому положены */
/* rigid - кузов, который не будут мять: плоские листы без лишней сетки */
export function buildCar(kind, paint, stripe = LOOK[kind].stripe ? 0xf6ecd6 : null, spikes = false, num = 0, rigid = false) {
  if (LOOK[kind].own) return LOOK[kind].own(paint, stripe, spikes, num);
  const s = KINDS[kind], L = LOOK[kind], lo = s.cy - s.half[1], W = s.half[2], bx = s.half[0], R = W * (L.roof ?? .67), up = L.lift ?? 0, hex = c => new THREE.Color(c).toArray();
  const P = hex(paint), CR = hex(stripe ?? paint), DK = hex(0x15110f), IN = hex(0x2a2320), MET = hex(0x8c8a86), CHR = hex(0xc9c7c0), RED = hex(0xb01410), STOP = hex(TAIL), LMP = hex(0xfff6dc), SEAT = hex(0x5a3427);
  const parts = {}, buf = n => parts[n] ||= { p: [], c: [] };
  const patch = (name, f, nu, nv, col) => { const b = buf(name); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u0 = i / nu, u1 = (i + 1) / nu, v0 = j / nv, v1 = (j + 1) / nv, A = f(u0, v0), B = f(u1, v0), C = f(u1, v1), D = f(u0, v1), c = typeof col === 'function' ? col((u0 + u1) / 2, (v0 + v1) / 2) : col; for (const q of [A, B, C, A, C, D]) { b.p.push(...q); b.c.push(...c); } } };
  const quad = (name, A, B, C, D, nu, nv, col, puff) => patch(name, (u, v) => { const r = [0, 1, 2].map(i => mix(mix(A[i], B[i], u), mix(D[i], C[i], u), v)); if (puff) { const k = 4 * u * (1 - u) * 4 * v * (1 - v); for (let i = 0; i < 3; i++) r[i] += puff[i] * k; } return r; }, ...rigid && !puff && typeof col !== 'function' ? [1, 1] : [nu, nv], col);
  const box = (name, x, y, z, a, b, c, col, n = 2) => { const f = (o, U, V) => quad(name, o, add(o, U), add(add(o, U), V), add(o, V), n, n, col); const X = [2 * a, 0, 0], Y = [0, 2 * b, 0], Z = [0, 0, 2 * c], m = [x - a, y - b, z - c], M = [x + a, y + b, z + c], N = v => mul(v, -1); f(m, X, Y); f(m, X, Z); f(m, Y, Z); f(M, N(X), N(Y)); f(M, N(X), N(Z)); f(M, N(Y), N(Z)); };
  const line = [[-bx, L.deck[1]], [L.deck[0], L.deck[1]], ...L.bed ? [[L.bed, L.deck[1]], [L.bed + .05, L.rg[1]]] : [], L.rg, L.cowl, [L.hood[0], L.hood[1]], [bx, L.hood[1]]];
  const edge = x => { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1)) - .022; } return line.at(-1)[1] - .022; };
  const ra = s.wheelR + .075, sill = lo + .07;
  const plan = x => W - .13 * sat((abs(x) - bx * .66) / (bx * .34)) ** 2;
  const mid = lo + .42, hh = (L.cowl[1] - lo) / 2.2, side = (x, y) => plan(x) - (L.bed ? .03 : .055) * ((y - mid) / hh) ** 2 + (y > mid + .1 && y < mid + .15 ? .012 : 0);
  const under = x => { let y = sill; for (const a of [s.axF, s.axR]) { const d = abs(x - a); if (d < ra) y = max(y, s.wheelR + (L.arch ?? 0) + sqrt(ra * ra - d * d)); } return y; };
  const wall = (name, x0, x1, k, nu) => patch(name, (u, v) => { const x = mix(x0, x1, u), b = under(x), t = edge(x), y = mix(b, t, v); return [x, y, k * (side(x, y) + (v < .12 && b > sill + .02 ? .02 : 0))]; }, nu, 7, (u, v) => v < .15 && under(mix(x0, x1, u)) < sill + .01 ? DK : P);
  const dF = L.doors[0][1], dR = L.doors.at(-1)[0], gap = L.doors.length > 1 && L.doors[0][0] - L.doors[1][1];
  for (const k of [-1, 1]) {
    wall('body', dF + .012, L.hood[0], k, 24); wall('body', L.deck[0], dR - .012, k, 26); if (gap > .1) wall('body', L.doors[1][1] + .012, L.doors[0][0] - .012, k, 12);
    L.doors.forEach(([a, b], i) => { const n = 'p' + (4 + i * 2 + (k > 0 ? 1 : 0)); wall(n, a, b, k, 9); const hx = a + .17; quad(n, [hx - .1, edge(hx) - .12, k * (W + .005)], [hx + .1, edge(hx) - .12, k * (W + .005)], [hx + .1, edge(hx) - .08, k * W], [hx - .1, edge(hx) - .08, k * W], 1, 1, CHR); });
    const z0 = side(0, edge(0)) - .02, z1 = R, g = 'p' + (k > 0 ? 11 : 10), b = (x, z) => [x, edge(x) + .02, k * z];
    const fb = L.cowl[0] - .12, rb = L.rg[0] + L.cw + .12, ft = L.rf[0] - .10, rt = L.rr[0] + L.cw * .5 + .05;
    quad(g, b(rb, z0), b(fb, z0), [ft, L.rf[1] - .03, k * z1], [rt, L.rr[1] - .03, k * z1], 6, 3, P);
    quad('body', b(L.cowl[0] + .02, z0 - .06), b(fb, z0), [ft, L.rf[1] - .03, k * z1], [L.rf[0], L.rf[1], k * (z1 - .05)], 1, 4, P);
    quad('body', b(L.rg[0] - .02, z0 - .08), b(rb, z0), [rt, L.rr[1] - .03, k * z1], [L.rr[0], L.rr[1], k * (z1 - .05)], 4, 5, P);
    quad('body', [L.rr[0], L.rr[1] + .0, k * (z1 - .05)], [L.rf[0], L.rf[1], k * (z1 - .05)], [ft, L.rf[1] - .03, k * z1], [rt, L.rr[1] - .03, k * z1], 6, 1, P);
    if (L.doors.length > 1 && !L.loaf) quad('body', b(.0, z0 + .012), b(.08, z0 + .012), [.02, L.rf[1] - .03, k * (z1 + .012)], [-.05, L.rf[1] - .03, k * (z1 + .012)], 1, 3, P);
    quad('body', [-bx + .2, lo + .1, k * .6], [bx - .2, lo + .1, k * .6], [bx - .2, .78 + up + (L.arch ?? 0) / 2, k * .6], [-bx + .2, .78 + up + (L.arch ?? 0) / 2, k * .6], 14, 3, DK);         // колёсные ниши
    if (!L.loaf && !L.retro) box('p' + (k > 0 ? 17 : 16), L.hood[0] + .035, L.hood[1] - .13, k * W * .70, .035, .065, .15, LMP);
    if (!L.loaf && !L.retro && !L.bed) quad('body', [L.deck[0] - .035, L.deck[1] - .22, k * W * .36], [L.deck[0] - .035, L.deck[1] - .22, k * W * .86], [L.deck[0] - .035, L.deck[1] - .09, k * W * .86], [L.deck[0] - .035, L.deck[1] - .09, k * W * .36], 4, 2, STOP);
    const sy = L.cowl[1] - .46 + (L.sit ?? 0); box('body', L.cowl[0] - 1.0, sy, k * .36, .24, .1, .22, SEAT); quad('body', [L.cowl[0] - 1.24, sy, k * .15], [L.cowl[0] - 1.24, sy, k * .57], [L.cowl[0] - 1.42, sy + .58, k * .53], [L.cowl[0] - 1.42, sy + .58, k * .19], 2, 3, SEAT);
  }
  if (L.bus) for (const k of [-1, 1]) {          // минивэн: стойки, рельс сдвижной двери, рейлинги, высокие фонари и ещё два ряда сидений
    const z0 = side(0, edge(0)) - .02, z1 = R, x = L.doors[1][0], yr = edge(x) - .1, g = (a, h) => [a, h, k * (side(a, h) + .012)];
    quad('body', [x - .09, edge(x) + .02, k * (z0 + .012)], [x + .01, edge(x) + .02, k * (z0 + .012)], [x + .01, L.rf[1] - .03, k * (z1 + .012)], [x - .07, L.rf[1] - .03, k * (z1 + .012)], 1, 3, P);
    box('body', (x + L.deck[0]) / 2 + .1, yr, k * (z0 + .045), (x - L.deck[0]) / 2 - .16, .014, .016, DK, 4);
    const h = x => edge(x) + .02, d = L.doors[0][1], w = q => mix(z0, z1, (q - h(d)) / (L.rf[1] - h(d))) + .012, slope = q => h(L.cowl[0]) + (L.cowl[0] - .12 - q) / (L.cowl[0] - .02 - L.rf[0]) * (L.rf[1] - .03 - h(L.cowl[0])); quad('body', [d - .03, h(d), k * w(h(d))], [d + .03, h(d), k * w(h(d))], [d - .01, slope(d - .01), k * w(slope(d - .01))], [d - .07, slope(d - .07), k * w(slope(d - .07))], 1, 3, P);      // стойка перед дверью, за ней форточка
    box('body', (L.rf[0] + L.rr[0]) / 2 - .1, L.rf[1] + .075, k * (z1 - .12), (L.rf[0] - L.rr[0]) / 2 - .35, .018, .022, MET, 4); for (const q of [-.62, 0, .62]) box('body', (L.rf[0] + L.rr[0]) / 2 - .1 + q * 1.8, L.rf[1] + .04, k * (z1 - .12), .05, .035, .022, MET, 1);
    quad('body', [L.rg[0] - .012, L.rg[1] + .02, k * (z0 - .17)], [L.rg[0] - .012, L.rg[1] + .02, k * (z0 - .055)], [L.rr[0] - .03, L.rr[1] - .06, k * (z1 - .035)], [L.rr[0] - .03, L.rr[1] - .06, k * (z1 - .13)], 1, 4, STOP);
    for (const sx of [-.25, -1.35]) { const sy = L.cowl[1] - .46; box('body', sx, sy, k * .36, .24, .1, .26, SEAT); quad('body', [sx - .24, sy, k * .1], [sx - .24, sy, k * .62], [sx - .4, sy + .58, k * .58], [sx - .4, sy + .58, k * .14], 2, 3, SEAT); }
  }
  if (L.loaf) {                                  // «буханка»: перемычки между окнами, круглые фары в ободках, поясок, водосток, лючки
    const z0 = side(0, edge(0)) - .02, yT = L.rf[1] - .03, disc = (name, x, y, z, r, col, d = 0) => patch(name, (u, v) => { const a = u * 6.2832; return [x + d * (1 - v), y + sin(a) * r * v, z + cos(a) * r * v]; }, 12, 2, col);
    for (const k of [-1, 1]) {
      const h = x => edge(x) + .02, w = y => k * (mix(z0, R, (y - h(0)) / (yT - h(0))) + .014), slat = (a, e, y0, y1) => quad('body', [a, y0, w(y0)], [e, y0, w(y0)], [e, y1, w(y1)], [a, y1, w(y1)], 2, 3, P);
      const y0 = h(0), lo2 = y0 + .07, hi2 = yT - .17; for (const [a, e] of [[-2.04, -1.86], [-1.10, -.94], [-.18, -.02], [.56, .76]]) slat(a, e, y0, yT); slat(-2.04, .74, hi2, yT); slat(-2.04, .74, y0, lo2); slat(.74, 1.56, yT - .1, yT);                       // окна меньше проёма
      slat(1.22, 1.26, y0, yT - .1);             // форточка
      box('body', -.18, yT + .02, k * (R + .015), 1.84, .018, .03, MET, 8);                                    // водосток
      quad('body', [-2.1, y0 - .10, k * (side(0, y0 - .1) + .012)], [1.86, y0 - .10, k * (side(0, y0 - .1) + .012)], [1.86, y0 - .055, k * (side(0, y0 - .06) + .012)], [-2.1, y0 - .055, k * (side(0, y0 - .06) + .012)], 14, 1, CR);
      const n = 'p' + (k > 0 ? 17 : 16), zl = k * W * .70, x = L.hood[0] + .045, y = L.hood[1] - .25; disc('body', x, y, zl, .165, CHR); disc(n, x + .012, y, zl, .13, LMP, .035); disc('body', x - .005, y + .235, zl, .055, hex(0xe0741a), .02); disc('body', x - .005, y - .24, k * W * .5, .05, LMP, .02);
      box('body', 1.72, y0 + .22, k * (W + .13), .03, .13, .07, DK, 1); box('body', 1.72, y0 + .10, k * (W + .03), .015, .015, .09, DK, 1);                                                              // зеркала
      quad('body', [L.deck[0] - .035, .72, k * W * .72], [L.deck[0] - .035, .72, k * W * .88], [L.deck[0] - .035, 1.08, k * W * .88], [L.deck[0] - .035, 1.08, k * W * .72], 1, 3, STOP);
      for (const sx of [-.35, -1.3]) { const sy = L.cowl[1] - .46; box('body', sx, sy, k * .4, .22, .08, .3, SEAT); quad('body', [sx - .22, sy, k * .1], [sx - .22, sy, k * .7], [sx - .32, sy + .5, k * .66], [sx - .32, sy + .5, k * .12], 2, 3, SEAT); }
    }
    { const back = (z0, z1, t0, t1) => { const P3 = (z, t) => [mix(L.rg[0], L.rr[0], t) - .035 - .03 * (1 - z * z), mix(L.rg[1], L.rr[1], t) + .01, z * mix(zt0, zt1, t)]; quad('body', P3(z0, t0), P3(z1, t0), P3(z1, t1), P3(z0, t1), 4, 3, P); }, zt0 = side(L.rg[0], edge(L.rg[0])) - .02, zt1 = R - .03; for (const k of [-1, 1]) back(k, k * .72, 0, 1); back(-.07, .07, 0, 1); back(-1, 1, 0, .14); back(-1, 1, .8, 1.06); }      // рамка задних окон
    for (let i = 0; i < 5; i++) box('body', L.hood[0] + .03, L.hood[1] - .10 - i * .055, 0, .012, .014, .30, DK, 2);                                                                          // жабры
    box('body', L.deck[0] - .03, .85, 0, .012, .40, .012, DK, 2);                                       // распашные задние двери
    box('body', .55, L.rf[1] + .13, 0, .24, .03, .2, P, 2); for (const x of [-.3, -1.0, -1.7]) box('body', x, L.rf[1] + .08, 0, .025, .012, R * .72, P, 6);                                           // люк и рёбра крыши
    box('body', L.cowl[0] - .10, (L.cowl[1] + L.rf[1]) / 2, 0, .02, (L.rf[1] - L.cowl[1]) / 2, .025, P, 2);                                                                                       // лобовое из двух половин
  }
  if (L.retro) {                                 // седан 50-х: крылья горбом, решётка с вертикальными зубьями, хром по поясу; вторая краска - крыша и бок под молдингом
    const x0 = L.hood[0], ring = (name, x, y, z, r0, r1, col, d = 0) => patch(name, (u, v) => { const a = u * 6.2832, r = mix(r0, r1, v); return [x + d * (1 - v), y + sin(a) * r, z + cos(a) * r]; }, 14, 2, col), face = (y, z) => x0 + .03 * (1 - (z / (plan(x0) - .02)) ** 2) + .012;
    const gy = lo + .53, gw = .50, gh = .13, oval = z => gh * sqrt(max(0, 1 - (z / gw) ** 4)); patch('body', (u, v) => { const z = (u * 2 - 1) * gw; return [face(0, z), gy + (v * 2 - 1) * oval(z), z]; }, 16, 2, DK); for (let i = -7; i <= 7; i++) { const z = i * .062, h = oval(z) - .012; box('body', face(0, z) + .008, gy, z, .010, h, .010, CHR); }
    for (const [e, d, c] of [[L.hood, 1, L.bulge], [L.deck, -1, .09]]) { const zt = plan(e[0]) - .02; patch('body', (u, v) => { const k = u * 2 - 1, q = 1 - k * k; return [e[0] + d * (d > 0 ? .03 : .02) * q * (1 - v * .7), e[1] - .02 + v * (c * q + .012), k * zt]; }, 16, 2, P); }      // лоб под выпуклым капотом и багажником
    for (const s of [-1, 1]) patch('body', (u, v) => { const z = (u * 2 - 1) * (gw + .02); return [face(0, z) + .02, gy + s * (oval(min(gw, abs(z)) * sgn1(z)) + v * .035), z]; }, 16, 1, CHR);
    for (const k of [-1, 1]) {
      const n = 'p' + (k > 0 ? 17 : 16), zl = k * .70, y = L.hood[1] - .13; ring('body', x0 + .06, y, zl, .15, .118, CHR, -.09); ring('body', x0 + .055, y, zl, .125, .115, CHR); ring(n, x0 + .055, y, zl, 0, .118, LMP, .035); ring('body', x0 + .02, y - .235, k * .68, 0, .05, hex(0xe0741a), .02);
      /* крыло над фарой и гребень до двери */
      patch('body', (u, v) => { const x = mix(x0 + .05, .95, u), a = v * Math.PI, r = .085 * (1 - u) ** .6 + .004; return [x, edge(min(x, x0)) - .01 + sin(a) * r * 1.1, k * (plan(min(x, x0)) - .10 + cos(a) * .115 * (1 - u * .4))]; }, 12, 5, P);
      patch('body', (u, v) => { const x = mix(L.deck[0] - .01, -1.35, u), a = v * Math.PI, r = .09 * (1 - u) ** .7 + .004; return [x, edge(max(x, -bx)) - .01 + sin(a) * r, k * (plan(x) - .09 + cos(a) * .10 * (1 - u * .4))]; }, 9, 5, P);                  // задний плавник
      const strip = (a, e, y, h, c, nm, lift = .016) => patch(nm, (u, v) => { const x = mix(a, e, u), Y = (typeof y === 'function' ? y(x) : y) + v * h; return [x, Y, k * (side(x, Y) + lift)]; }, 10, 1, c), ym = lo + .56, d = i => 'p' + (4 + i * 2 + (k > 0 ? 1 : 0));
      for (const [a, e, nm] of [[.915, 2.20, 'body'], [.03, .89, d(0)], [-.89, -.01, d(1)], [-2.24, -.915, 'body']]) strip(a, e, ym, .028, CHR, nm, .02);
      if (stripe !== null) for (const [a, e, nm, m] of [[-.89, -.01, d(1), 4], [-2.24, -.915, 'body', 8], [.03, .89, d(0), 4]]) patch(nm, (u, v) => { const x = mix(a, e, u), low = max(under(x) + .035, ym - .19 * smooth(1, -.2, x) - .01), Y = mix(low, ym, v); return [x, Y, k * (side(x, Y) + .012)]; }, m * 2, 2, CR);
      strip(-1.0, 1.0, sill + .005, .03, CHR, 'body', .025);
      ring('body', L.deck[0] - .02, L.deck[1] - .13, k * .70, .085, .07, CHR, .03); ring('body', L.deck[0] - .045, L.deck[1] - .13, k * .70, 0, .072, STOP, -.02); ring('body', L.deck[0] - .035, L.deck[1] - .28, k * .70, 0, .045, LMP, -.015);
      const z0 = side(0, edge(0)) - .02, h = x => edge(x) + .025; patch('body', (u, v) => { const x = mix(L.cowl[0] - .1, L.rg[0] + .25, u); return [x, h(x) + v * .03, k * (z0 + .014)]; }, 12, 1, CHR); box('body', (L.rf[0] + L.rr[0]) / 2, L.rf[1] - .02, k * (R + .0), (L.rf[0] - L.rr[0]) / 2 - .02, .014, .018, CHR, 6);
      box('body', .78, h(.78) + .07, k * (W + .04), .03, .045, .05, CHR);
    }
    patch('p2', (u, v) => { const x = mix(L.cowl[0] + .05, x0, u), z = (v * 2 - 1) * .018; return [x, mix(L.cowl[1], L.hood[1], u) + L.bulge + .012, z]; }, 14, 1, CHR); box('p2', x0 - .10, L.hood[1] + L.bulge + .035, 0, .13, .022, .014, CHR, 2);                    // молдинг и стрелка на капоте
    box('p3', L.deck[0] + .02, L.deck[1] + .07, 0, .02, .02, .20, CHR, 2); box('body', L.deck[0] - .03, lo + .46, 0, .012, .07, .22, hex(0xf3ead6), 1);
  }
  const str = z => !L.retro && stripe !== null && abs(z) > .09 && abs(z) < .27 ? CR : P;
  const top = (name, x0, x1, ny, crown, zw, nu, bump, one) => { const nz = 18; patch(name, (u, v) => { const x = mix(x0[0], x1[0], u), k = v * 2 - 1, zz = k * (typeof zw === 'function' ? zw(x) : zw); return [x, mix(x0[1], x1[1], u) + crown * (1 - k * k) + (bump ? bump(x, zz) : 0), zz]; }, rigid && !bump ? 3 : nu, nz, (u, v) => { if (one) return one; const x = mix(x0[0], x1[0], u); return str((v * 2 - 1) * (typeof zw === 'function' ? zw(x) : zw)); }); };
  const zt = x => side(x, edge(x)) - .012;
  const scoop = L.stripe ? (x, z) => .055 * smooth(1.15, 1.25, x) * (1 - smooth(1.8, 2.1, x)) * (1 - smooth(.22, .34, abs(z))) : null;
  top('p2', L.cowl, [L.hood[0], L.hood[1]], 0, L.bulge ?? .05, zt, 18, scoop); if (!L.bed) top('p3', L.deck, L.rg, 0, L.bulge ? .09 : .035, zt, 11); top('body', L.rr, L.rf, 0, L.crown ?? .035, R - .05, 9, null, L.retro && stripe !== null ? CR : null);
  const zc = side(L.cowl[0], edge(L.cowl[0])) - .09, zr = side(L.rg[0], edge(L.rg[0])) - .1, zq = R - .05;
  quad('p8', [L.cowl[0], L.cowl[1] + .02, -zc], [L.cowl[0], L.cowl[1] + .02, zc], [L.rf[0], L.rf[1], zq], [L.rf[0], L.rf[1], -zq], 8, 4, P, [.09, .05, 0]);
  quad('p9', [L.rg[0], L.rg[1] + .01, -zr], [L.rg[0], L.rg[1] + .01, zr], [L.rr[0], L.rr[1], zq], [L.rr[0], L.rr[1], -zq], 8, 4, P, [-.05, .05, 0]);
  const fz = plan(L.hood[0]) - .02, rz = plan(L.deck[0]) - .02;
  patch('body', (u, v) => { const k = u * 2 - 1; return [L.hood[0] + .03 * (1 - k * k), mix(lo + .1, L.hood[1] - .02, v), k * fz]; }, 14, 6, (u, v) => !L.loaf && !L.retro && abs(u * 2 - 1) < .56 && v > .45 && v < .92 ? (Math.floor(v * 12) & 1 ? MET : DK) : P);
  patch('body', (u, v) => { const k = u * 2 - 1; return [L.deck[0] - .02 * (1 - k * k), mix(lo + .12, (L.bed ? FLOOR : L.deck[1]) - .02, v), k * rz]; }, 14, rigid ? 1 : 6, P);
  for (const [n, x, d] of [['p0', L.hood[0], 1], ['p1', L.deck[0], -1]]) {   // бамперы загибаются за углы
    const prof = [[.0, .15], [.085, .17], [.1, .27], [.085, .37], [.0, .39]];
    patch(n, (u, v) => { const k = u * 2 - 1, q = v * 4, i = min(3, q | 0), t = q - i, a = mix(prof[i][0], prof[i + 1][0], t), y = lo + mix(prof[i][1], prof[i + 1][1], t), c = sat((abs(k) - .86) / .14); return [x + d * (.02 + a * (1 - c * .3) - c * c * .26), y, k * (W - .01 - .03 * (1 - c))]; }, 22, rigid ? 4 : 8, CHR);
  }
  if (spikes) for (let i = -2; i <= 2; i++) { const x = L.hood[0] + .1, y = lo + .27, z = i * .34, e = .055; for (let q = 0; q < 4; q++) { const a = q * 1.5708 + .7854, b = a + 1.5708; patch('p0', (u, v) => { const w = mix(a, b, v), t = 1 - u; return [x + u * .2, y + sin(w) * e * t * 1.4, z + cos(w) * e * t * 1.4]; }, 2, 1, MET); } }
  quad('body', [-bx + .1, lo + .1, -.6], [bx - .1, lo + .1, -.6], [bx - .1, lo + .1, .6], [-bx + .1, lo + .1, .6], 14, 4, DK);
  quad('body', [L.cowl[0], lo + .1, -.82], [L.cowl[0], lo + .1, .82], [L.cowl[0], L.cowl[1], .82], [L.cowl[0], L.cowl[1], -.82], 4, 3, IN);
  box('body', L.cowl[0] - .16, L.cowl[1] - .14, 0, .14, .09, .72, IN); quad('body', [L.rg[0], .5, -.72], [L.rg[0], .5, .72], [L.rg[0], L.rg[1] - .02, .72], [L.rg[0], L.rg[1] - .02, -.72], 3, 2, IN);
  const mx = L.motor ?? 1.55; box('body', mx, .56 + up, 0, .38, .17, .24, MET, 3); box('body', mx, .75 + up, 0, .2, .035, .3, RED, 2); box('body', mx + .57, .56 + up, 0, .03, .18, .42, DK, 3);
  if (num) {                                     // номер на дверях и на крыше: крышу видно из-за руля
    const DISC = hex(0xf3ead6), i = L.loaf ? 1 : 0, [a, b] = L.doors[i], x = (a + b) / 2, y0 = Math.max(...[-.2, 0, .2].map(q => under(x + q))), y1 = edge(x) - .13, r = min((b - a) / 2 - .06, (y1 - y0) / 2 - .02, .27), y = (y0 + y1) / 2;
    for (const k of [-1, 1]) drawNumber(patch, 'p' + (4 + i * 2 + (k > 0 ? 1 : 0)), num, r, (u, v, h) => [x + k * u, y + v, k * (side(x + k * u, y + v) + h + .004)], DISC, DK);
    const X = L.loaf ? -.65 : (L.rf[0] + L.rr[0]) / 2, W2 = R - .05, crown = L.crown ?? .035, R2 = min((L.rf[0] - L.rr[0]) / 2 - .08, L.loaf ? .31 : .42);
    drawNumber(patch, 'body', num, R2, (u, v, h) => [X + v, mix(L.rr[1], L.rf[1], (X + v - L.rr[0]) / (L.rf[0] - L.rr[0])) + crown * (1 - (u / W2) ** 2) + h, u], DISC, DK);
  }
  if (L.bed) buildBed(parts, { L, s, lo, side, edge, ra, P, stripe: stripe !== null, bar: str });
  if (L.wing) box('body', L.rr[0] - .10, L.rr[1] + .02, 0, .14, .022, W * .62, P, 3);                          // козырёк над задним стеклом
  const out = {}; for (const [n, b] of Object.entries(parts)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.computeVertexNormals(); g.computeBoundingBox(); out[n] = g; } return out;
}
export function mergeGeo(list, tags) {         // tags: числа для атрибута part, по одному на кусок
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n); let o = 0;
  list.forEach((g, i) => { P.set(g.attributes.position.array, o); C.set(g.attributes.color.array, o); if (tags) T.fill(tags[i], o / 3, o / 3 + g.attributes.position.count); o += g.attributes.position.array.length; });
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (tags) m.setAttribute('part', new THREE.BufferAttribute(T, 1)); m.computeVertexNormals(); return m;
}
/* покрасить геометрию одним цветом, чтобы слить с другими */
export function tint(g, c) { g = g.toNonIndexed(); const C = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([C.r, C.g, C.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const sgn1 = v => v < 0 ? -1 : 1, wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .7 }), wheelGeo = {};
export function wheelParts(s) {
  const r = s.wheelR, w = s.wheelW, key = r + '_' + w + (s.rim ? 'r' : s.mud ? 'm' : ''), cyl = (a, b, h, n, k, z, c) => tint(new THREE.CylinderGeometry(a, b, h, n).rotateX(k * Math.PI / 2).translate(0, 0, k * z), c);
  if (!wheelGeo[key]) { wheelGeo[key] = mergeGeo([tint(new THREE.CylinderGeometry(r, r, w, 22).rotateX(Math.PI / 2), 0x1a1715), ...s.mud ? [-1, 1].flatMap(k => Array.from({ length: 16 }, (_, i) => tint(new THREE.BoxGeometry(r * .17, .05, w * .46).translate(0, r - .005, k * w * .29).rotateZ((i + (k > 0 ? .5 : 0)) * Math.PI / 8), 0x1a1715))) : [], ...s.cap ? [-1, 1].flatMap(k => [cyl(r * .80, r * .80, .02, 22, k, w / 2, 0xe9e3d4), cyl(r * .62, r * .62, .02, 22, k, w / 2 + .008, 0x1a1715), cyl(r * .30, r * .52, .055, 14, k, w / 2 + .03, 0xd5d3cc)]) : s.rim ? [-1, 1].flatMap(k => [cyl(r * .78, r * .78, .02, 22, k, w / 2, 0xb9b6ae), cyl(r * .68, r * .68, .02, 22, k, w / 2 + .006, 0x1a1715), cyl(r * .17, r * .20, .05, 10, k, w / 2 + .02, 0xd5d3cc), ...[0, 1, 2, 3, 4].map(i => tint(new THREE.BoxGeometry(r * .17, r * .66, .03).translate(0, r * .40, 0).rotateZ(i * Math.PI * .4).translate(0, 0, k * (w / 2 + .016)), 0xd5d3cc))]) : [-1, 1].map(k => tint(new THREE.CylinderGeometry(r * .3, r * .62, .05, 5).rotateX(k * Math.PI / 2).translate(0, 0, k * (w / 2 + .005)), 0xb9b6ae))]); }
  return { geo: wheelGeo[key], mat: wheelMat };
}
