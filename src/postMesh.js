/* Фонари, в селе телеграфные столбы: один InstancedMesh на все, матрицы меняются только у падающих */
import * as THREE from 'three';
import { POST } from './config.js';
import { mix } from './math.js';
import { posts } from './posts.js';
import { LOOK } from './city.js';
import { mergeGeo, tint } from './carModels.js';

let mesh; const moving = new Set(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
export function initPostMesh(scene) {
  const L = POST.len, WOOD = 0x5a4a3a, geo = mergeGeo(LOOK.village ? [tint(new THREE.CylinderGeometry(.1, .14, L, 6).translate(0, L / 2, 0), WOOD), tint(new THREE.BoxGeometry(.1, .1, 1.5).translate(0, L - .5, 0), WOOD), ...[-.62, .62].map(z => tint(new THREE.BoxGeometry(.09, .16, .09).translate(0, L - .37, z), 0xd8d3c4))] : [tint(new THREE.CylinderGeometry(.09, .14, L, 6).translate(0, L / 2, 0), 0x4c4a48), tint(new THREE.BoxGeometry(1.8, .1, .1).translate(.85, L - .1, 0), 0x4c4a48), tint(new THREE.BoxGeometry(.6, .14, .26).translate(1.6, L - .16, 0), 0xd9cda6)]);
  mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), posts.length); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh); posts.forEach((p, i) => place(p, i, 1));
}
function place(p, i, k) {
  const { a, b, pa, pb } = p; Y.set(mix(pb[0], b[0], k) - mix(pa[0], a[0], k), mix(pb[1], b[1], k) - mix(pa[1], a[1], k), mix(pb[2], b[2], k) - mix(pa[2], a[2], k)).normalize();
  X.set(Math.cos(p.yaw), 0, Math.sin(p.yaw)); Z.crossVectors(X, Y); if (Z.lengthSq() < .001) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z);
  mesh.setMatrixAt(i, M.makeBasis(X, Y, Z).setPosition(mix(pa[0], a[0], k), mix(pa[1], a[1], k), mix(pa[2], a[2], k))); mesh.instanceMatrix.needsUpdate = true;
}
export function drawPosts(k) { for (let i = 0; i < posts.length; i++) { const p = posts[i]; if (!p.rest) { moving.add(i); place(p, i, k); } else if (moving.delete(i)) place(p, i, 1); } }
export function resetPosts() { moving.clear(); posts.forEach((p, i) => place(p, i, 1)); }
