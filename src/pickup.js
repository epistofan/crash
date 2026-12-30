/* Пикап «Лось»: что у него вместо багажника. Открытый кузов с высокими бортами, откидной борт (деталь p3), дуга с фарами, запаска и кенгурятник.
   Кабину и бока рисует carModels.js. Оси машины: x вперёд, y вверх от земли, z вправо */
import { kit, hex, mix, lerp } from './patches.js';
import { TAIL } from './tail.js';
import { abs, cos, sin } from './math.js';

export const FLOOR = 1.29;                     // дно кузова над землёй, м
export function buildBed(parts, { L, s, lo, side, edge, ra, P, stripe, bar }) {
  const { patch, quad, box, pipe, drum } = kit(hex(0x34302d), parts), DK = hex(0x15110f), LINER = hex(0x2b2725), MET = hex(0x8c8a86), CHR = hex(0xc9c7c0), LMP = hex(0xfff6dc), STOP = hex(TAIL);
  const back = L.deck[0], front = L.bed, top = L.deck[1], G = .69, rim = x => side(x, top - .03), inn = x => rim(x) - .08;
  /* ---- короб: дно с рёбрами, передняя стенка, борта внутри, поручень, ниши колёс ---- */
  patch('body', (u, v) => { const x = mix(back, front, u); return [x, FLOOR, (v * 2 - 1) * inn(x)]; }, 12, 6, LINER); for (let i = -4; i <= 4; i++) box('body', (back + front) / 2, FLOOR + .01, i * .15, (front - back) / 2 - .03, .012, .02, DK, 4);
  quad('body', [front, FLOOR, -inn(front)], [front, FLOOR, inn(front)], [front, top, inn(front)], [front, top, -inn(front)], 6, 4, P);
  for (const k of [-1, 1]) {
    patch('body', (u, v) => { const x = mix(back, front, u); return [x, mix(FLOOR, top, v), k * inn(x)]; }, 12, 3, LINER);
    patch('body', (u, v) => { const x = mix(back, front, u); return [x, top + (v > .3 && v < .8 ? .022 : -.01), k * mix(inn(x) - .012, rim(x) + .02, v)]; }, 12, 4, DK);
    box('body', s.axR, FLOOR + .07, k * (inn(s.axR) - .09), .42, .07, .1, LINER, 2);
    quad('body', [front + .02, lo + .12, k * (side(front, lo + .12) + .014)], [front + .05, lo + .12, k * (side(front, lo + .12) + .014)], [front + .05, L.rg[1] - .02, k * (side(front, L.rg[1]) + .014)], [front + .02, L.rg[1] - .02, k * (side(front, L.rg[1]) + .014)], 1, 5, DK);      // щель между кабиной и кузовом
    /* угловая стойка с высоким фонарём */
    patch('body', (u, v) => { const y = mix(FLOOR - .02, top - .02, v); return [back - .012, y, k * mix(G, side(back, y), u)]; }, 2, 5, P); quad('body', [back, FLOOR, k * G], [back + .1, FLOOR, k * G], [back + .1, top - .01, k * G], [back, top - .01, k * G], 1, 3, P);
    box('body', back - .02, 1.49, k * .765, .02, .15, .05, STOP, 2);
    /* расширители арок */
    for (const a of [s.axF, s.axR]) for (const [r0, r1, z0, z1] of [[ra - .01, ra + .02, .0, .085], [ra + .02, ra + .10, .085, .012]]) patch('body', (u, v) => { const q = mix(-.12, Math.PI + .12, u), r = mix(r0, r1, v), x = a + cos(q) * r, y = s.wheelR + L.arch + sin(q) * r; return [x, y, k * (side(x, y) + mix(z0, z1, v))]; }, 16, 1, DK);
    box('body', (s.axF + s.axR) / 2, lo + .03, k * (side(0, lo) + .06), .72, .03, .09, DK, 4);                   // подножка
    box('body', .98, edge(.98) + .12, k * (side(0, 1.4) + .14), .035, .12, .075, DK); box('body', .98, edge(.98) + .04, k * (side(0, 1.4) + .05), .015, .015, .08, DK);
  }
  /* ---- ходовая под поднятым кузовом: рама, мосты, пружины с амортизаторами, тяги, карданы ---- */
  const hub = s.wheelR, SPRING = hex(0xe8b21c);
  for (const k of [-1, 1]) {
    box('body', -.05, lo + .06, k * .46, 2.3, .06, .05, DK, 6);
    for (const a of [s.axF, s.axR]) {
      const e = a > 0 ? -1 : 1, A = [a, hub + .05, k * .58], B = [a, lo + .22, k * .54]; for (let i = 0; i < 6; i++) pipe('body', [lerp(A, B, i / 6), lerp(A, B, i / 6 + .09)], .075, SPRING, 8);
      pipe('body', [[a - e * .13, hub, k * .62], [a - e * .05, lo + .2, k * .58]], .028, CHR); pipe('body', [[a, hub - .04, k * .5], [a + e * .85, lo + .06, k * .44]], .032, MET);
    }
  }
  for (const a of [s.axF, s.axR]) { pipe('body', [[a, hub, -s.track + .1], [a, hub, s.track - .1]], .055, DK, 8); drum('body', [a, hub, 0], .15, .12, 0, DK, MET, 10); pipe('body', [[a, hub, 0], [.1, lo + .06, 0]], .032, MET); }
  /* ---- задний откидной борт ---- */
  const z = v => (v * 2 - 1) * (G - .01), col = stripe ? (u, v) => bar(z(v)) : P; for (const [x, c] of [[back - .035, col], [back + .02, P]]) patch('p3', (u, v) => [x, mix(FLOOR + .01, top, u), z(v)], 4, 18, c);
  for (const y of [FLOOR + .01, top]) quad('p3', [back - .035, y, -G + .01], [back - .035, y, G - .01], [back + .02, y, G - .01], [back + .02, y, -G + .01], 10, 1, DK); box('p3', back - .045, top - .13, 0, .012, .03, .13, DK);
  /* ---- дуга за кабиной с фарами и запаска ---- */
  const X = front - .1, Y = 2.35, w = inn(X) - .05;
  pipe('body', [[X, FLOOR, -w], [X, 2.12, -w + .03], [X, Y, -w + .22], [X, Y, w - .22], [X, 2.12, w - .03], [X, FLOOR, w]], .036, DK, 7); for (const k of [-1, 1]) pipe('body', [[X, 2.10, k * (w - .03)], [X - .75, top, k * (inn(X - .75) + .04)]], .03, DK, 7);
  for (const q of [-.36, -.12, .12, .36]) { drum('body', [X + .03, Y + .1, q], .085, .045, 0, DK, LMP, 10); }
  drum('body', [X - .19, FLOOR + .43, 0], .42, .13, 0, DK, DK, 16); drum('body', [X - .19, FLOOR + .43, 0], .24, .14, 0, MET, MET, 10); drum('body', [X - .19, FLOOR + .43, 0], .07, .16, 0, CHR, CHR, 6);
  /* ---- кенгурятник ---- */
  const B = L.hood[0]; pipe('p0', [[B + .10, lo + .16, -.52], [B + .17, lo + .5, -.50], [B + .13, lo + .84, -.40], [B + .13, lo + .84, .40], [B + .17, lo + .5, .50], [B + .10, lo + .16, .52]], .034, DK, 7); pipe('p0', [[B + .17, lo + .5, -.50], [B + .17, lo + .5, .50]], .026, DK); for (const q of [-.2, .2]) pipe('p0', [[B + .12, lo + .3, q], [B + .13, lo + .84, q]], .024, DK);
}
