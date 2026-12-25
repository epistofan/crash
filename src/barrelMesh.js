/* Бочки с горючим: один InstancedMesh на все, взорванная прячется, обгоревшая бочка улетает вверх (debris.js) */
import * as THREE from 'three';
import { solids } from './world.js';
import { barrels } from './posts.js';
import { mergeGeo, tint } from './carModels.js';
import { throwPart } from './debris.js';
import { rnd } from './fx.js';
import { replay } from './replay.js';

const V3 = THREE.Vector3, GONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), R = .3, H = .92;
/* бочка: корпус, рёбра, светлый пояс, крышка с пробкой */
function drum(body, rib, belt, lid) {
  const tube = (r, y0, y1, col) => tint(new THREE.CylinderGeometry(r, r, y1 - y0, 14).translate(0, (y0 + y1) / 2, 0), col);
  return mergeGeo([tube(R - .015, 0, H - .02, body), tube(R, 0, .04, rib), tube(R, H - .04, H, rib), tube(R + .005, .29, .33, rib), tube(R + .005, .59, .63, rib), tube(R - .008, .35, .57, belt), tube(R - .03, H - .03, H + .004, lid), tint(new THREE.CylinderGeometry(.045, .045, .04, 6).translate(.15, H + .015, 0), rib)]);
}
let mesh, husk; const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
export function initBarrelMesh(scene) {
  mesh = new THREE.InstancedMesh(drum(0xc42a16, 0x8e1d10, 0xf0dfb4, 0x9c2414), mat, barrels.length); mesh.castShadow = mesh.receiveShadow = true;
  husk = drum(0x2b2320, 0x1c1715, 0x4a3a2e, 0x1c1715).translate(0, -H / 2, 0);
  barrels.forEach((b, i) => { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(i * 1.7).setPosition(s.cx, s.y0, s.cz); b.parts = []; b.shown = null; mesh.setMatrixAt(i, b.at); });
  mesh.computeBoundingSphere(); scene.add(mesh);
}
/* бочку b разорвало; возвращает точку взрыва */
export function burstBarrel(scene, b) {
  const s = solids[b.id], o = new THREE.Mesh(husk, mat); o.scale.set(rnd(.75, 1), rnd(.7, .95), rnd(1, 1.15));
  b.parts = [throwPart(scene, o, [R, H * .42, R], new V3(s.cx, s.y0 + .7, s.cz), new THREE.Quaternion(), new V3(rnd(-3, 3), rnd(8, 12), rnd(-3, 3)), new V3(rnd(-8, 8), rnd(-3, 3), rnd(-8, 8)), null)];
  return [s.cx, s.y0 + .5, s.cz];
}
/* в повторе бочка стоит, пока не взорвалась */
export function drawBarrels() {
  barrels.forEach((b, i) => { const up = !b.down || replay.on && !b.parts.some(j => j.o.visible); if (up === b.shown) return; b.shown = up; mesh.setMatrixAt(i, M.copy(up ? b.at : GONE)); mesh.instanceMatrix.needsUpdate = true; });
}
