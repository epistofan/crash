/* Скамейки: целые стоят одним InstancedMesh, от удара доски ломаются пополам и летят вместе с ножками (debris.js) */
import * as THREE from 'three';
import { BENCH } from './config.js';
import { mul } from './math.js';
import { solids } from './world.js';
import { benches } from './posts.js';
import { mergeGeo, tint } from './carModels.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd } from './fx.js';
import { replay } from './replay.js';

const WOOD = 0x7a5a3a, IRON = 0x2a2c2e, V3 = THREE.Vector3, GONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
/* куски в осях скамейки: середина, размеры, цвет, куда отлетает вдоль. Сиденье и спинка - по две половины */
const PIECES = [-1, 1].flatMap(s => [[[s * .45, .45, 0], [.9, .08, .45], WOOD, s], [[s * .45, .78, -.22], [.9, .4, .06], WOOD, s], [[s * .75, .22, 0], [.08, .45, .45], IRON, s]]);
let mesh, geos, mat;
export function initBenchMesh(scene) {
  const box = ([, size, col]) => tint(new THREE.BoxGeometry(...size), col);
  mat = new THREE.MeshLambertMaterial({ vertexColors: true }); geos = PIECES.map(box);
  mesh = new THREE.InstancedMesh(mergeGeo(PIECES.map(p => box(p).translate(...p[0]))), mat, benches.length); mesh.castShadow = mesh.receiveShadow = true;
  benches.forEach((b, i) => { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; b.shown = null; mesh.setMatrixAt(i, b.at); });
  mesh.computeBoundingSphere(); scene.add(mesh);
}
/* разбить скамейку b машиной c; возвращает точку удара */
export function breakBench(scene, b, c) {
  const s = solids[b.id], at = [s.cx, .5, s.cz], turn = new THREE.Quaternion().setFromRotationMatrix(b.at);
  b.parts = PIECES.map(([mid, size, , out], i) => {
    const o = new V3(out * BENCH.out, 0, 0).applyQuaternion(turn), k = rnd(.45, .95), v = new V3(c.v[0] * k + o.x + rnd(-1, 1), rnd(...BENCH.up), c.v[2] * k + o.z + rnd(-1, 1));
    return throwPart(scene, new THREE.Mesh(geos[i], mat), size.map(q => q / 2), new V3(...mid).applyMatrix4(b.at), turn.clone(), v, new V3(rnd(-6, 6), rnd(-5, 5), rnd(-6, 6)), c);
  });
  burst(at, mul(c.v, .55), 16, WOOD, 2.8, .06); burst(at, mul(c.v, .4), 8, 0xc79f6a, 2.4, .045); for (let i = 0; i < 2; i++) puff(at, c.v, .2, 1, .5, .35);
  return at;
}
/* в повторе разбитая скамейка стоит, пока её куски ещё не полетели */
export function drawBenches() {
  benches.forEach((b, i) => {
    const up = !b.down || replay.on && !b.parts.some(j => j.o.visible); if (up === b.shown) return; b.shown = up;
    mesh.setMatrixAt(i, M.copy(up ? b.at : GONE)); mesh.instanceMatrix.needsUpdate = true;
  });
}
