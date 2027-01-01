/* Рынок: ларьки, лотки под тентом и ящики с товаром. От удара разлетаются на куски (debris.js). Оси: x вдоль фасада, y вверх, z к покупателю.
   На каждый вид один InstancedMesh. Сорта различаются строкой общего листа: в ней вывеска, витрина и краски, поэтому все ларьки рисуются за один вызов */
import * as THREE from 'three';
import { GOODS } from './config.js';
import { mul } from './math.js';
import { solids } from './world.js';
import { benches } from './posts.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd as any } from './fx.js';
import { replay } from './replay.js';

const ROWS = 6, W = 1024, H = 128, V3 = THREE.Vector3, FAR = 150; export const BOTTLES = 3;
/* строка листа: вывеска, её фон и буквы, краска ларька и полосы, тент, ящик, товар */
const SORTS = [
  ['ПИВО', '#173a6b', '#ffd25a', 0x8d99a3, 0x2f6fa8, 0xb8322a, 0xc39a62, 0xf08a1e], ['ШАУРМА', '#8a1f16', '#ffe9b0', 0xb0a48c, 0xb32b22, 0x2f6fa8, 0xb98e58, 0xa8c23a], ['ЦВЕТЫ', '#1f5a34', '#ffb3d0', 0x7f9a84, 0x3f8a4a, 0x3f8a4a, 0xa98354, 0xa57a4c],
  ['КАССЕТЫ', '#1b1b26', '#7af0ff', 0x6b6f7a, 0x7a4a9a, 0xd9a52c, 0xb5362a, 0x3c7a4a], ['ТАБАК', '#5a3a12', '#ffe0a0', 0x8a7a62, 0x5a3a22, 0xc8567e, 0xa9814f, 0xb8905c], ['ХЛЕБ', '#b06a16', '#fff6dc', 0xa9a294, 0xdba02a, 0x3a9a94, 0xb08a56, 0x2f6a34],
];
const css = h => '#' + h.toString(16).padStart(6, '0'), SIGN = 512, SHOP = 256;
function sheet() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H * ROWS; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  SORTS.forEach(([text, bg, fg, ...paints], k) => {
    const y = k * H; g.fillStyle = bg; g.fillRect(0, y, SIGN, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(9, y + 9, SIGN - 18, H - 18); g.fillStyle = fg; g.font = '84px "Russo One",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, SIGN / 2, y + H / 2 + 5, SIGN - 50);
    g.fillStyle = '#ffdf9e'; g.fillRect(SIGN, y, SHOP, H); for (let q = 0; q < 3; q++) {                         // полки с товаром и окошко
      const b = y + 36 + q * 40; for (let x = SIGN + 8; x < SIGN + SHOP - 90;) { const w = 7 + r() * 9, h = 12 + r() * 18; g.fillStyle = `hsl(${k === 2 ? 290 + r() * 130 : r() * 360},${55 + r() * 30}%,${30 + r() * 25}%)`; g.fillRect(x, b - h, w, h); x += w + 3; } g.fillStyle = '#4a3626'; g.fillRect(SIGN, b, SHOP, 5); }
    g.fillStyle = '#fff1c8'; g.fillRect(SIGN + SHOP - 78, y + 14, 66, 100); g.fillStyle = '#3a2c22'; g.beginPath(); g.arc(SIGN + SHOP - 45, y + 62, 13, 0, 7); g.fill(); g.fillRect(SIGN + SHOP - 66, y + 76, 42, 38); g.strokeStyle = '#3a2c22'; g.lineWidth = 6; g.strokeRect(SIGN + 3, y + 3, SHOP - 6, H - 6);
    [...paints, 0xffffff].forEach((p, i) => { g.fillStyle = css(p); g.fillRect(SIGN + SHOP + i * 32, y, 32, H); });
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const [BODY, TRIM, TENT, BOX, WARE, PLAIN] = [0, 1, 2, 3, 4, 5], spot = k => [(SIGN + SHOP + k * 32 + 16) / W, .5];
/* кусок: копит грани. paint - номер краски в строке или обычный цвет (от 6 и больше), k - ярче или темнее */
function piece() {
  const pos = [], nor = [], uv = [], col = [], C = new THREE.Color(), me = {
    quad(p, paint, k = 1, map = null) {
      const [a, b, d] = p.map(q => new V3(...q)), n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), own = paint < 6, t = map || Array(4).fill(spot(own ? paint : PLAIN)); C.set(own ? 0xffffff : paint).multiplyScalar(k);
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); nor.push(n.x, n.y, n.z); uv.push(...t[i]); col.push(C.r, C.g, C.b); } return me;
    },
    box(x, y, z, w, h, d, paint, k = 1) {
      const X = [x - w / 2, x + w / 2], Y = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2], q = (i, j, l) => [X[i], Y[j], Z[l]];
      me.quad([q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1)], paint, k).quad([q(1, 0, 0), q(0, 0, 0), q(0, 1, 0), q(1, 1, 0)], paint, k).quad([q(1, 0, 1), q(1, 0, 0), q(1, 1, 0), q(1, 1, 1)], paint, k * .9).quad([q(0, 0, 0), q(0, 0, 1), q(0, 1, 1), q(0, 1, 0)], paint, k * .9).quad([q(0, 1, 1), q(1, 1, 1), q(1, 1, 0), q(0, 1, 0)], paint, k * 1.05); if (y - h / 2 > .3) me.quad([q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1)], paint, k * .6); return me;
    },
    /* картинка из строки: x0..x1 в точках листа */
    sign(x, y, z, w, h, x0, x1) { const a = x0 / W, b = x1 / W; return me.quad([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], PLAIN, 1, [[a, .02], [b, .02], [b, .98], [a, .98]]); },
    geo() { const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); set('position', pos, 3); set('normal', nor, 3); set('uv', uv, 2); set('color', col, 3); return g; },
  }; return me;
}
const IRON = 0x3a3d40, WOOD = 0x8a6a44;
/* вид: [куда отлетает x, z; кусок] */
const MAKE = {
  stall: () => [
    [[0, 1], piece().box(0, .5, .92, 2.6, 1, .1, BODY).box(-1.2, 1.5, .92, .2, 1.1, .1, BODY).box(1.2, 1.5, .92, .2, 1.1, .1, BODY).box(0, 2.15, .92, 2.6, .3, .1, BODY).sign(0, 1.5, .94, 2.2, 1.1, SIGN, SIGN + SHOP).box(0, .98, 1.08, 2.3, .07, .32, TRIM).box(0, .2, .98, 2.6, .16, .04, TRIM)],
    [[0, -1], piece().box(0, 1.15, -.92, 2.6, 2.3, .1, BODY, .9).box(.5, 1, -.99, .9, 1.9, .05, TRIM)], [[-1, 0], piece().box(-1.27, 1.15, 0, .1, 2.3, 1.78, BODY, .95).box(-1.33, .2, 0, .04, .16, 1.8, TRIM)], [[1, 0], piece().box(1.27, 1.15, 0, .1, 2.3, 1.78, BODY, .95).box(1.33, .2, 0, .04, .16, 1.8, TRIM)],
    [[0, 0], piece().box(0, 2.36, .1, 2.9, .12, 2.3, TRIM).box(0, 2.7, 1, 2.5, .6, .1, IRON).sign(0, 2.7, 1.06, 2.44, .58, 0, SIGN)]],
  tray: () => {
    const tent = piece(), n = 8, w = 2.8 / n; for (let i = 0; i < n; i++) { const x0 = -1.4 + i * w, x1 = x0 + w, p = i & 1 ? PLAIN : TENT; for (const s of [1, -1]) { const a = [[x0, 2.15, s * 1.05], [x1, 2.15, s * 1.05], [x1, 2.6, 0], [x0, 2.6, 0]], v = [[x0, 1.95, s * 1.05], [x1, 1.95, s * 1.05], [x1, 2.15, s * 1.05], [x0, 2.15, s * 1.05]]; for (const q of [a, v]) { tent.quad(s > 0 ? q : [...q].reverse(), p).quad(s > 0 ? [...q].reverse() : q, p, .6); } } }
    for (const x of [-1.25, 1.25]) for (const z of [-.6, .6]) tent.box(x, 1.55, z, .05, 1.2, .05, IRON);
    const half = s => { const p = piece().box(s * .62, .82, 0, 1.24, .07, 1.3, WOOD).box(s * .62, .5, .6, 1.2, .5, .04, TENT, .8); for (const z of [-.6, .6]) p.box(s * 1.2, .4, z, .06, .8, .06, IRON); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) p.box(s * (.25 + i * .38), .95, -.3 + j * .6, .32, .2, .5, [0xc8322a, 0xe5a83a, 0x4f9a42, 0xf0ece0, 0x7a4a9a, 0x2f8fa8][(i * 2 + j + (s > 0 ? 3 : 0)) % 6]); return p; };
    return [[[0, 0], tent], [[-1, 0], half(-1)], [[1, 0], half(1)]];
  },
  crates: () => {
    const crate = (x, y, z, turn, k) => { const p = piece(); for (const s of [-1, 1]) for (const h of [.08, .24]) p.box(x, y + h, z + s * .33, .7, .12, .03, BOX, k).box(x + s * .34, y + h, z, .03, .12, .66, BOX, k * .92); p.box(x, y + .04, z, .68, .05, .64, BOX, k * .6); if (turn > 3) return p.box(x, y + .25, z, .62, .14, .6, WARE, .8); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.box(x + (i - 1) * .21, y + .27 + ((i + j) & 1) * .03, z + (j - 1) * .19, .17, .15, .16, WARE, .85 + ((i * 2 + j * turn) % 4) * .09); return p; };
    return [[[-1, 0], crate(-.37, 0, .02, 4, 1)], [[1, 0], crate(.37, 0, -.05, 5, .9)], [[-1, 1], crate(-.33, .36, 0, 3, .95)], [[1, -1], crate(.36, .36, 0, 1, 1.05)], [[0, 0], crate(-.05, .72, 0, 2, 1)]];
  },
};
let sets = [], mat;
export function initMarketMesh(scene) {
  sets = []; if (!benches.some(b => b.goods)) return; mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: sheet() });
  mat.onBeforeCompile = s => {                 // cell - строка листа; вывеска и витрина светятся
    s.vertexShader = 'attribute float cell;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv=vec2(uv.x,1.-(cell+1.-uv.y)/${ROWS}.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `float lit=step(vMapUv.x,${(SIGN + SHOP) / W});
#ifdef NIGHT
totalEmissiveRadiance+=diffuseColor.rgb*lit*.95;
#else
totalEmissiveRadiance+=diffuseColor.rgb*lit*.2;
#endif`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*.25;'); };
  for (const k in MAKE) {
    const list = benches.filter(b => b.goods === k); if (!list.length) continue; const made = MAKE[k]().map(([out, p]) => ({ out, geo: p.geo() })), all = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv', 'color']) all.setAttribute(a, new THREE.BufferAttribute(new Float32Array(made.flatMap(p => [...p.geo.attributes[a].array])), a === 'uv' ? 2 : 3)); all.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1));
    const mesh = new THREE.InstancedMesh(all, mat, list.length); mesh.castShadow = k !== 'crates'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
    for (const p of made) { const g = p.geo; g.computeBoundingBox(); p.mid = g.boundingBox.getCenter(new V3()); p.half = g.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray(); g.translate(-p.mid.x, -p.mid.y, -p.mid.z); p.sorts = []; }
    for (const b of list) { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; } const set = { K: GOODS[k], name: k, mesh, list, parts: made, shown: '' }; for (const b of list) b.set = set; sets.push(set);
  }
}
/* кусок сорта n: та же геометрия, строка листа вписана в вершины */
function sorted(p, n) { if (!p.sorts[n]) { const g = p.sorts[n] = p.geo.clone(); g.setAttribute('cell', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1)); } return p.sorts[n]; }
/* разнести b машиной c; возвращает точку удара */
export function breakGoods(scene, b, c) {
  const { K, name, parts } = b.set, s = solids[b.id], at = [s.cx, name === 'stall' ? 1.1 : .6, s.cz], turn = new THREE.Quaternion().setFromRotationMatrix(b.at), [, , , body, trim, tent, box, ware] = SORTS[b.kind];
  b.parts = parts.map(p => {
    const o = new V3(p.out[0], 0, p.out[1]).applyQuaternion(turn).multiplyScalar(K.out), k = any(.45, .95), v = new V3(c.v[0] * k + o.x + any(-1, 1), any(...K.up), c.v[2] * k + o.z + any(-1, 1));
    return throwPart(scene, new THREE.Mesh(sorted(p, b.kind), mat), [...p.half], p.mid.clone().applyMatrix4(b.at), turn.clone(), v, new V3(any(-5, 5), any(-4, 4), any(-5, 5)), c);
  });
  if (name === 'stall') { burst(at, mul(c.v, .5), 14, body, 3, .07); burst(at, mul(c.v, .45), 16, 0xffe2a0, 3, .07, .3); burst(at, mul(c.v, .5), 10, trim, 3, .06); for (let i = 0; i < 3; i++) puff(at, c.v, .25, 1.2, .5, .4); }
  else if (name === 'tray') { burst(at, mul(c.v, .5), 10, tent, 2.8, .07); for (const col of [0xc8322a, 0xe5a83a, 0x4f9a42]) burst(at, mul(c.v, .6), 5, col, 2.8, .08); }
  else { burst(at, mul(c.v, .65), 16, ware, 3, b.kind === BOTTLES ? .06 : .1); burst(at, mul(c.v, .45), 8, box, 2.6, .05); }                                                           // апельсины во все стороны
  return at;
}
/* рисуем только ближние и те, что не за спиной; в повторе разбитое стоит, пока куски ещё не полетели */
const look = new V3(), stands = b => !b.down || replay.on && !b.parts.some(j => j.o.visible);
export function drawMarket(cam) {
  if (!sets.length) return; cam.getWorldDirection(look); const far = FAR ** 2;
  for (const set of sets) {
    let n = 0, sum = 0; const m = set.mesh, cell = m.geometry.attributes.cell; set.list.forEach((b, i) => { const s = solids[b.id], x = s.cx - cam.position.x, z = s.cz - cam.position.z; b.seen = x * x + z * z < far && x * look.x + z * look.z > -12 && stands(b); if (b.seen) { n++; sum = (sum * 31 + i + 1) % 1000000007; } });
    if (sum === set.shown) continue; set.shown = sum; n = 0; for (const b of set.list) if (b.seen) { m.setMatrixAt(n, b.at); cell.setX(n++, b.kind); } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = cell.needsUpdate = true;
  }
}
