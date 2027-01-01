/* Скамейки и штакетник: целые стоят одним InstancedMesh на вид, от удара доски ломаются пополам и летят (debris.js) */
import * as THREE from 'three';
import { BENCH, PICKET } from './config.js';
import { mul } from './math.js';
import { solids } from './world.js';
import { benches } from './posts.js';
import { mergeGeo, tint } from './carModels.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd } from './fx.js';
import { replay } from './replay.js';

const WOOD = 0x7a5a3a, IRON = 0x2a2c2e, PALE = 0xb9a98a, V3 = THREE.Vector3, GONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), STEP = 2.2 / 6;
/* кусок: ящики [середина, размеры, цвет] в осях вещи и куда отлетает вдоль. У скамейки сиденье и спинка по две половины, у секции штакетника половина целиком */
const KINDS = {
  bench: { conf: BENCH, chips: 16, col: WOOD, chip: 0xc79f6a, pieces: [-1, 1].flatMap(s => [[[s * .45, .45, 0], [.9, .08, .45], WOOD], [[s * .45, .78, -.22], [.9, .4, .06], WOOD], [[s * .75, .22, 0], [.08, .45, .45], IRON]].map(b => ({ out: s, boxes: [b] }))) },
  picket: { conf: PICKET, chips: 9, col: PALE, chip: 0xd9c9a6, pieces: [-1, 1].map(s => ({ out: s, boxes: [...[.5, 1.5, 2.5].map(k => [[s * k * STEP, .5, .03], [.12, 1, .04], PALE]), ...[.3, .75].map(y => [[s * .55, y, -.02], [1.1, .08, .05], WOOD])] })) },
};
const geoOf = boxes => mergeGeo(boxes.map(([mid, size, col]) => tint(new THREE.BoxGeometry(...size), col).translate(...mid)));
let sets, mat;                                 // [вид, вещи, сетка, куски { geo, mid, half, out }]
export function initWoodMesh(scene) {
  mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  sets = Object.entries(KINDS).flatMap(([name, K]) => {
    const list = benches.filter(b => !b.toilet && !b.goods && (name === 'picket') === !!b.picket); if (!list.length) return [];
    const mesh = new THREE.InstancedMesh(geoOf(K.pieces.flatMap(p => p.boxes)), mat, list.length); mesh.castShadow = mesh.receiveShadow = true;
    const parts = K.pieces.map(({ out, boxes }) => { const geo = geoOf(boxes); geo.computeBoundingBox(); const mid = geo.boundingBox.getCenter(new V3()), half = geo.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray(); geo.translate(-mid.x, -mid.y, -mid.z); return { geo, mid, half, out }; });
    const set = { K, list, mesh, parts }; list.forEach((b, i) => { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; b.shown = null; b.set = set; mesh.setMatrixAt(i, b.at); });
    mesh.computeBoundingSphere(); scene.add(mesh); return [set];
  });
}
/* разбить скамейку или секцию b машиной c; возвращает точку удара */
export function breakWood(scene, b, c) {
  const { K, parts } = b.set, s = solids[b.id], at = [s.cx, .5, s.cz], turn = new THREE.Quaternion().setFromRotationMatrix(b.at);
  b.parts = parts.map(({ geo, mid, half, out }) => {
    const o = new V3(out * K.conf.out, 0, 0).applyQuaternion(turn), k = rnd(.45, .95), v = new V3(c.v[0] * k + o.x + rnd(-1, 1), rnd(...K.conf.up), c.v[2] * k + o.z + rnd(-1, 1));
    return throwPart(scene, new THREE.Mesh(geo, mat), [...half], mid.clone().applyMatrix4(b.at), turn.clone(), v, new V3(rnd(-6, 6), rnd(-5, 5), rnd(-6, 6)), c);
  });
  burst(at, mul(c.v, .55), K.chips, K.col, 2.8, .06); burst(at, mul(c.v, .4), K.chips >> 1, K.chip, 2.4, .045); for (let i = 0; i < 2; i++) puff(at, c.v, .2, 1, .5, .35);
  return at;
}
/* в повторе разбитое стоит целым, пока куски ещё не полетели */
export function drawWood() {
  for (const { list, mesh } of sets) list.forEach((b, i) => {
    const up = !b.down || replay.on && !b.parts.some(j => j.o.visible); if (up === b.shown) return; b.shown = up;
    mesh.setMatrixAt(i, M.copy(up ? b.at : GONE)); mesh.instanceMatrix.needsUpdate = true;
  });
}
