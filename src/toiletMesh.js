/* Деревенские сортиры: три вида, каждый собран из кусков, на которые разлетается от удара (debris.js), на месте остаются пол и яма. Оси как у изб: x вдоль фасада, y вверх, z к двери */
import * as THREE from 'three';
import { TOILET } from './config.js';
import { add, mul } from './math.js';
import { solids } from './world.js';
import { benches } from './posts.js';
import { mergeGeo, tint } from './carModels.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd as any } from './fx.js';
import { replay } from './replay.js';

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
/* лавка с дырой и газета: улетают вместе со стенками */
const inside = (w, d) => [box(0, .31, -d / 2 + .27, w - .1, .38, .46, GREY), box(0, .52, -d / 2 + .27, w - .08, .04, .5, FRESH), tint(new THREE.CylinderGeometry(.14, .14, .012, 12).translate(0, .545, -d / 2 + .28), DARK), box(w / 2 - .2, .6, -d / 2 + .22, .16, .1, .2, PAPER)];
/* то, что остаётся на месте: пол с ямой и ступенька, у всех видов одинаковые */
const ground = () => [box(0, .06, 0, 1.16, .12, 1.2, FRAME), box(0, .08, .78, .74, .1, .28, FRESH), tint(new THREE.CylinderGeometry(.24, .24, .012, 12).translate(0, .122, -.3), DARK)];
const pipe = (x, z, y0, y1) => [tint(new THREE.CylinderGeometry(.05, .05, y1 - y0, 7).translate(x, (y0 + y1) / 2, z), IRON), tint(new THREE.ConeGeometry(.11, .1, 7).translate(x, y1 + .07, z), IRON)];

/* «Скворечник»: серые некрашеные доски, крыша в один скат назад */
function birdhouse() {
  const W = 1.2, D = 1.25, x = W / 2, z = D / 2, top = (_, q) => 2.12 + q * .26, tilt = -Math.atan(.26), len = D + .5, roof = [];
  for (let i = 0; i < 6; i++) roof.push(box((i - 2.5) * .26, 2.17 + (i & 1) * .022, .02, .27, .035, len, old(SLATE, .08), { x: tilt }));
  return [['seat', inside(W, D)], ['left', [...wall(1, -x, -z, z, 6, .06, top, GREY), box(-x + .05, 1.1, z - .05, .08, 2.1, .08, FRAME)]], ['right', [...wall(1, x, -z, z, 6, .06, top, GREY), box(x + .03, 1.25, 0, .03, .1, D - .04, FRAME), box(x + .035, 1.25 - .55, 0, .03, .1, D - .04, FRAME)]],
    ['back', [...wall(0, -z, -x, x, 6, .06, top, GREY), ...pipe(x - .2, -z - .07, .3, 2.75)]],
    ['front', [...[-1, 1].map(s => board(s * (x - .1), z, .2, .045, .06, top, old(GREY))), box(0, 2.13, z, W - .4, .2, .045, old(GREY))]], ['door', door(.78, .14, 2.02, z + .01, shade(FRESH, .92), FRAME, 1.72)], ['roof', roof]];
}
/* «Шалаш»: скаты до самой земли, дверь в треугольном фасаде */
function tent() {
  const W = 1.9, D = 1.25, H = 2.55, x = W / 2, z = D / 2, top = q => H - .06 - abs(q) * (H - .12) / x, a = Math.atan2(H - .1, x), L = Math.hypot(H, x) + .1, slope = s => {
    const n = 11, out = []; for (let i = 0; i < n; i++) { const k = (i + .5) / n, c = old(hue(0x7b5a3c), .14); out.push(box(s * x * (1.03 - k), H * k + .02, .05, L / n + .05, .04, D + .3, c, { z: s * -a + s * .1 })); } return out; };
  const face = (q, col) => wall(0, q, -x + .1, x - .1, 10, .08, p => Math.max(.1, top(p)), col);
  const doorW = .72, y1 = 1.52; return [['seat', inside(W * .62, D - .1)], ['left', slope(-1)], ['right', slope(1)], ['back', [...face(-z, GREY), ...pipe(.3, -z - .08, .3, 2.8)]],
    ['front', [...wall(0, z, -x + .06, -doorW / 2, 4, .08, p => Math.max(.1, top(p)), FRESH), ...wall(0, z, doorW / 2, x - .06, 4, .08, p => Math.max(.1, top(p)), FRESH), ...wall(0, z, -doorW / 2, doorW / 2, 4, y1, p => top(p), FRESH)]],
    ['door', door(doorW, .14, y1, z + .02, hue(0x8c6238), FRAME, 1.27)], ['roof', [box(0, H + .06, .05, .2, .06, D + .36, FRAME), ...[-1, 1].map(s => box(s * x / 2, H / 2 + .02, z + .2, L, .1, .035, WHITE, { z: s * -a }))]]];
}
/* «Домик»: крашеный под избу, двускатная крыша, белые углы и окошко */
function cottage() {
  const W = 1.3, D = 1.35, x = W / 2, z = D / 2, Y = 2.0, R = .62, PAINT = hue(0x4f86a3), top = p => Y + R * (1 - abs(p) / x), a = Math.atan2(R, x), L = Math.hypot(R, x) + .24, roof = [];
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) roof.push(box(s * (x / 2 + .07), Y + R / 2 + .0 + (i & 1) * .02, (i - 2.5) * .29, L, .035, .3, old(hue(0x84382c), .07), { z: s * -a })); for (const f of [-1, 1]) roof.push(box(s * (x / 2 + .07), Y + R / 2 - .04, f * (z + .22), L, .12, .035, WHITE, { z: s * -a })); }
  roof.push(box(0, Y + R + .05, 0, .16, .06, D + .5, shade(hue(0x84382c), .7)));
  const post = (s, f) => box(s * x, 1.04, f * z, .12, 1.95, .12, WHITE);
  return [['seat', inside(W, D)], ['left', [...wall(1, -x, -z, z, 6, .06, () => Y, PAINT, .07), post(-1, -1), post(-1, 1)]], ['right', [...wall(1, x, -z, z, 6, .06, () => Y, PAINT, .07), post(1, -1), post(1, 1)]],
    ['back', [...wall(0, -z, -x, x, 6, .06, top, PAINT, .07), ...pipe(x - .3, -z - .1, .3, 2.95)]],
    ['front', [...wall(0, z, -x, -.4, 1, .06, top, PAINT, .07), ...wall(0, z, .4, x, 1, .06, top, PAINT, .07), ...wall(0, z, -.4, .4, 4, 1.98, top, PAINT, .07), ...[-1, 1].map(s => box(s * .43, 1.05, z + .03, .08, 1.9, .05, WHITE)), box(0, 2.03, z + .03, .98, .1, .06, WHITE), box(0, 2.3, z + .03, .26, .24, .04, WHITE, { z: Math.PI / 4 }), box(0, 2.3, z + .04, .17, .15, .04, hue(0x26364a), { z: Math.PI / 4 })]],
    ['door', door(.76, .14, 1.96, z + .02, hue(0xd8c07a), hue(0xb7934a), 1.68)], ['roof', roof]];
}
/* виды по порядку TOILETS в kinds.js: куски [имя, геометрия] */
const MAKE = [birdhouse, tent, cottage], AWAY = { left: [-1, 0], right: [1, 0], back: [0, -1], front: [0, 1], door: [0, 1.6], roof: [0, 0], seat: [0, 0] };
export function toiletPieces(kind) { seed = 7; return MAKE[kind]().map(([name, list]) => [name, mergeGeo(list)]); }

const V3 = THREE.Vector3; let sets = [], floor = null, mat;
export function initToiletMesh(scene) {
  sets = []; floor = null; const all = benches.filter(b => b.toilet); if (!all.length) return; mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const many = (geo, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  for (const b of all) { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; }
  MAKE.forEach((_, kind) => {
    const list = all.filter(b => b.kind === kind); if (!list.length) return; const pieces = toiletPieces(kind), mesh = many(mergeGeo(pieces.map(p => p[1])), list.length); mesh.castShadow = true;
    const parts = pieces.map(([name, geo]) => { geo.computeBoundingBox(); const mid = geo.boundingBox.getCenter(new V3()), half = geo.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray(); geo.translate(-mid.x, -mid.y, -mid.z); return { geo, mid, half, out: AWAY[name] }; });
    const set = { mesh, list, parts, shown: '' }; for (const b of list) b.set = set; sets.push(set);
  });
  floor = { mesh: many(mergeGeo(ground()), all.length), list: all, shown: '' };
}
/* разнести сортир b машиной c; возвращает точку удара */
export function breakToilet(scene, b, c) {
  const s = solids[b.id], at = [s.cx, 1.1, s.cz], turn = new THREE.Quaternion().setFromRotationMatrix(b.at);
  b.parts = b.set.parts.map(({ geo, mid, half, out }) => {
    const o = new V3(out[0], 0, out[1]).applyQuaternion(turn).multiplyScalar(TOILET.out), k = any(.45, .95), v = new V3(c.v[0] * k + o.x + any(-1, 1), any(...TOILET.up), c.v[2] * k + o.z + any(-1, 1));
    return throwPart(scene, new THREE.Mesh(geo, mat), [...half], mid.clone().applyMatrix4(b.at), turn.clone(), v, new V3(any(-5, 5), any(-4, 4), any(-5, 5)), c);
  });
  burst(at, mul(c.v, .55), 18, b.kind === 2 ? 0x3f7088 : 0x7a5a3a, 3, .07); burst(at, mul(c.v, .4), 10, 0xc79f6a, 2.6, .05); burst(at, mul(c.v, .3), 12, 0xe4e0d2, 2.8, .1, .2);       // щепки и газетки
  burst([s.cx, .3, s.cz], add(mul(c.v, .35), [0, 3, 0]), 22, 0x4a3214, 2.6, .09); for (let i = 0; i < 4; i++) puff([s.cx, .5, s.cz], c.v, .25, 1.2, .6, .4);
  return at;
}
/* рисуем только ближние и те, что не за спиной; в повторе разбитый стоит, пока куски ещё не полетели */
function fill(set, cam, look, up) {
  let n = 0, key = ''; const near = [];
  for (const b of set.list) { const s = solids[b.id], x = s.cx - cam.position.x, z = s.cz - cam.position.z; if (x * x + z * z < TOILET.far ** 2 && x * look.x + z * look.z > -15 && up(b)) { near.push(b); key += b.id + ' '; } }
  if (key === set.shown) return; set.shown = key; for (const b of near) set.mesh.setMatrixAt(n++, b.at); set.mesh.count = n; set.mesh.visible = n > 0; set.mesh.instanceMatrix.needsUpdate = true;
}
const look = new V3(), stands = b => !b.down || replay.on && !b.parts.some(j => j.o.visible);
export function drawToilets(cam) { if (!floor) return; cam.getWorldDirection(look); for (const s of sets) fill(s, cam, look, stands); fill(floor, cam, look, b => !stands(b)); }
