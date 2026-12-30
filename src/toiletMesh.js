/* Деревенские сортиры: три вида, каждый сразу собран из кусков, на которые разлетится от удара. Оси как у изб: x вдоль фасада, y вверх, z к двери */
import * as THREE from 'three';
import { mergeGeo, tint } from './carModels.js';

/* избы берут цвет без пересчёта из sRGB (izba.js), вещи из дерева - с пересчётом. Здесь посередине: доски старые, но рядом с избой не чернеют */
const hue = h => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace).lerp(new THREE.Color(h), .62);
const { abs } = Math, GREY = hue(0x89857c), FRESH = hue(0xa9835a), FRAME = hue(0x5a4a38), DARK = new THREE.Color(0x17120e), IRON = hue(0x2e2c2b), SLATE = hue(0x8d9092), WHITE = hue(0xe9e4d6), PAPER = hue(0xd9d4c4);
/* свой ряд случайных чисел: у одного вида доски всегда одинаковые */
let seed = 1; const rnd = (a, b) => { seed = seed * 16807 % 2147483647; return a + seed / 2147483647 * (b - a); };
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k), old = (c, v = .16) => shade(c, rnd(1 - v, 1 + v));
const box = (x, y, z, w, h, d, c, turn = {}) => { const g = new THREE.BoxGeometry(w, h, d); if (turn.x) g.rotateX(turn.x); if (turn.z) g.rotateZ(turn.z); return tint(g.translate(x, y, z), c); };
/* доска стоймя от y0 до крыши: верх спилен по top(x, z) */
function board(x, z, w, d, y0, top, c) {
  const g = new THREE.BoxGeometry(w, 1, d).translate(x, 0, z), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0 ? top(p.getX(i), p.getZ(i)) : y0);
  return tint(g, c);
}
/* стенка из досок со щелями: вдоль x (side = 0) или вдоль z */
function wall(side, at, from, to, n, y0, top, col, v) {
  const w = (to - from) / n; return Array.from({ length: n }, (_, i) => { const m = from + (i + .5) * w, y = y0 + rnd(-.03, .03), c = old(col, v); return side ? board(at, m, .035, w - .014, y, top, c) : board(m, at, w - .014, .035, y, top, c); });
}
function heart(x, y, z, s, c = DARK) {
  const h = new THREE.Shape(); h.moveTo(0, -.5); h.bezierCurveTo(-.75, 0, -.5, .55, -.22, .5); h.bezierCurveTo(-.08, .48, 0, .36, 0, .25); h.bezierCurveTo(0, .36, .08, .48, .22, .5); h.bezierCurveTo(.5, .55, .75, 0, 0, -.5);
  return tint(new THREE.ShapeGeometry(h, 5).scale(s, s, s).translate(x, y, z), c);
}
/* дверь: доски, две перекладины с укосиной, сердечко, петли, вертушка */
function door(w, y0, y1, z, col, bar, hy = y1 - .32) {
  const h = y1 - y0, f = z + .035, len = Math.hypot(w - .1, h * .5); return [...wall(0, z, -w / 2, w / 2, 4, y0, () => y1, col, .1),
    ...[.2, .72].map(k => box(0, y0 + h * k, f, w - .05, .1, .03, bar)), box(0, y0 + h * .46, f, len - .12, .08, .025, bar, { z: Math.atan2(h * .5, w - .1) }),
    heart(0, hy, z + .021, .2), ...[.2, .72].map(k => box(-w / 2 + .1, y0 + h * k, f + .02, .22, .035, .012, IRON)), box(w / 2 + .01, y0 + h * .56, z + .05, .2, .05, .03, bar, { z: .25 }), box(w / 2 - .1, y0 + h * .46, z + .06, .035, .18, .045, IRON)];
}
/* то, что остаётся на месте: пол, лавка с дырой, газета на гвозде */
const inside = (w, d) => [box(0, .06, 0, w, .12, d, FRAME), box(0, .08, d / 2 + .16, w * .62, .1, .28, FRESH), box(0, .3, -d / 2 + .27, w - .1, .4, .46, GREY), box(0, .52, -d / 2 + .27, w - .08, .04, .5, FRESH), tint(new THREE.CylinderGeometry(.14, .14, .012, 12).translate(0, .545, -d / 2 + .28), DARK), box(w / 2 - .2, .6, -d / 2 + .22, .16, .1, .2, PAPER)];
const pipe = (x, z, y0, y1) => [tint(new THREE.CylinderGeometry(.05, .05, y1 - y0, 7).translate(x, (y0 + y1) / 2, z), IRON), tint(new THREE.ConeGeometry(.11, .1, 7).translate(x, y1 + .07, z), IRON)];

/* «Скворечник»: серые некрашеные доски, крыша в один скат назад */
function birdhouse() {
  const W = 1.2, D = 1.25, x = W / 2, z = D / 2, top = (_, q) => 2.12 + q * .26, tilt = -Math.atan(.26), len = D + .5, roof = [];
  for (let i = 0; i < 6; i++) roof.push(box((i - 2.5) * .26, 2.17 + (i & 1) * .022, .02, .27, .035, len, old(SLATE, .08), { x: tilt }));
  return [['base', inside(W, D)], ['left', [...wall(1, -x, -z, z, 6, .06, top, GREY), box(-x + .05, 1.1, z - .05, .08, 2.1, .08, FRAME)]], ['right', [...wall(1, x, -z, z, 6, .06, top, GREY), box(x + .03, 1.25, 0, .03, .1, D - .04, FRAME), box(x + .035, 1.25 - .55, 0, .03, .1, D - .04, FRAME)]],
    ['back', [...wall(0, -z, -x, x, 6, .06, top, GREY), ...pipe(x - .2, -z - .07, .3, 2.75)]],
    ['front', [...[-1, 1].map(s => board(s * (x - .1), z, .2, .045, .06, top, old(GREY))), box(0, 2.13, z, W - .4, .2, .045, old(GREY))]], ['door', door(.78, .14, 2.02, z + .01, shade(FRESH, .92), FRAME, 1.72)], ['roof', roof]];
}
/* «Шалаш»: скаты до самой земли, дверь в треугольном фасаде */
function tent() {
  const W = 1.9, D = 1.25, H = 2.55, x = W / 2, z = D / 2, top = q => H - .06 - abs(q) * (H - .12) / x, a = Math.atan2(H - .1, x), L = Math.hypot(H, x) + .1, slope = s => {
    const n = 11, out = []; for (let i = 0; i < n; i++) { const k = (i + .5) / n, c = old(hue(0x7b5a3c), .14); out.push(box(s * x * (1.03 - k), H * k + .02, .05, L / n + .05, .04, D + .3, c, { z: s * -a + s * .1 })); } return out; };
  const face = (q, col) => wall(0, q, -x + .1, x - .1, 10, .08, p => Math.max(.1, top(p)), col);
  const doorW = .72, y1 = 1.52; return [['base', inside(W * .62, D - .1)], ['left', slope(-1)], ['right', slope(1)], ['back', [...face(-z, GREY), ...pipe(.3, -z - .08, .3, 2.8)]],
    ['front', [...wall(0, z, -x + .06, -doorW / 2, 4, .08, p => Math.max(.1, top(p)), FRESH), ...wall(0, z, doorW / 2, x - .06, 4, .08, p => Math.max(.1, top(p)), FRESH), ...wall(0, z, -doorW / 2, doorW / 2, 4, y1, p => top(p), FRESH)]],
    ['door', door(doorW, .14, y1, z + .02, hue(0x8c6238), FRAME, 1.27)], ['roof', [box(0, H + .06, .05, .2, .06, D + .36, FRAME), ...[-1, 1].map(s => box(s * x / 2, H / 2 + .02, z + .2, L, .1, .035, WHITE, { z: s * -a }))]]];
}
/* «Домик»: крашеный под избу, двускатная крыша, белые углы и окошко */
function cottage() {
  const W = 1.3, D = 1.35, x = W / 2, z = D / 2, Y = 2.0, R = .62, PAINT = hue(0x4f86a3), top = p => Y + R * (1 - abs(p) / x), a = Math.atan2(R, x), L = Math.hypot(R, x) + .24, roof = [];
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) roof.push(box(s * (x / 2 + .07), Y + R / 2 + .0 + (i & 1) * .02, (i - 2.5) * .29, L, .035, .3, old(hue(0x84382c), .07), { z: s * -a })); for (const f of [-1, 1]) roof.push(box(s * (x / 2 + .07), Y + R / 2 - .04, f * (z + .22), L, .12, .035, WHITE, { z: s * -a })); }
  roof.push(box(0, Y + R + .05, 0, .16, .06, D + .5, shade(hue(0x84382c), .7)));
  const post = (s, f) => box(s * x, 1.04, f * z, .12, 1.95, .12, WHITE);
  return [['base', inside(W, D)], ['left', [...wall(1, -x, -z, z, 6, .06, () => Y, PAINT, .07), post(-1, -1), post(-1, 1)]], ['right', [...wall(1, x, -z, z, 6, .06, () => Y, PAINT, .07), post(1, -1), post(1, 1)]],
    ['back', [...wall(0, -z, -x, x, 6, .06, top, PAINT, .07), ...pipe(x - .3, -z - .1, .3, 2.95)]],
    ['front', [...wall(0, z, -x, -.4, 1, .06, top, PAINT, .07), ...wall(0, z, .4, x, 1, .06, top, PAINT, .07), ...wall(0, z, -.4, .4, 4, 1.98, top, PAINT, .07), ...[-1, 1].map(s => box(s * .43, 1.05, z + .03, .08, 1.9, .05, WHITE)), box(0, 2.03, z + .03, .98, .1, .06, WHITE), box(0, 2.3, z + .03, .26, .24, .04, WHITE, { z: Math.PI / 4 }), box(0, 2.3, z + .04, .17, .15, .04, hue(0x26364a), { z: Math.PI / 4 })]],
    ['door', door(.76, .14, 1.96, z + .02, hue(0xd8c07a), hue(0xb7934a), 1.68)], ['roof', roof]];
}
/* куски вида kind: [имя, геометрия] */
export const TOILETS = { birdhouse, tent, cottage };
export function toiletPieces(kind) { seed = 7; return TOILETS[kind]().map(([name, list]) => [name, mergeGeo(list)]); }
