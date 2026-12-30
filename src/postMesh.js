/* Всё, что стоит на столбике: фонари (в селе телеграфные столбы), светофоры, знаки. По одному InstancedMesh на вид, матрицы меняются только у падающих */
import * as THREE from 'three';
import { POST } from './config.js';
import { mix } from './math.js';
import { posts } from './posts.js';
import { LOOK } from './city.js';
import { mergeGeo, tint } from './carModels.js';
import { lightGeo, lightMat, lightAttr, drawLights } from './lightMesh.js';
import { signGeo, signMats, signAttr } from './signMesh.js';

let lights = null; const moving = new Set(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
function lampGeo() {
  const L = POST.len, WOOD = 0x5a4a3a;
  return mergeGeo(LOOK.village ? [tint(new THREE.CylinderGeometry(.1, .14, L, 6).translate(0, L / 2, 0), WOOD), tint(new THREE.BoxGeometry(.1, .1, 1.5).translate(0, L - .5, 0), WOOD), ...[-.62, .62].map(z => tint(new THREE.BoxGeometry(.09, .16, .09).translate(0, L - .37, z), 0xd8d3c4))] : [tint(new THREE.CylinderGeometry(.09, .14, L, 6).translate(0, L / 2, 0), 0x4c4a48), tint(new THREE.BoxGeometry(1.8, .1, .1).translate(.85, L - .1, 0), 0x4c4a48), tint(new THREE.BoxGeometry(.6, .14, .26).translate(1.6, L - .16, 0), 0xd9cda6)]);
}
export function initPostMesh(scene) {
  moving.clear(); lights = null;
  const add = (pole, make) => {
    const list = posts.filter(p => p.pole === pole); if (!list.length) return; const [geo, mat, depth] = make(list), mesh = new THREE.InstancedMesh(geo, mat, list.length); if (depth) mesh.customDepthMaterial = depth;
    mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh); list.forEach((p, i) => { p.mesh = mesh; p.slot = i; place(p, 1); });
  };
  add('lamp', () => [lampGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })]);
  add('lights', list => { const geo = lightGeo(), attr = lightAttr(list); geo.setAttribute('lit', attr); lights = { list, attr }; return [geo, lightMat()]; });
  add('sign', list => { const geo = signGeo(); geo.setAttribute('cell', signAttr(list)); return [geo, ...signMats()]; });
}
function place(p, k) {
  const { a, b, pa, pb } = p; Y.set(mix(pb[0], b[0], k) - mix(pa[0], a[0], k), mix(pb[1], b[1], k) - mix(pa[1], a[1], k), mix(pb[2], b[2], k) - mix(pa[2], a[2], k)).normalize();
  X.set(Math.cos(p.yaw), 0, Math.sin(p.yaw)); Z.crossVectors(X, Y); if (Z.lengthSq() < .001) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z);
  p.mesh.setMatrixAt(p.slot, M.makeBasis(X, Y, Z).setPosition(mix(pa[0], a[0], k), mix(pa[1], a[1], k), mix(pa[2], a[2], k))); p.mesh.instanceMatrix.needsUpdate = true;
}
export function drawPosts(k) { for (const p of posts) if (!p.rest) { moving.add(p); place(p, k); } else if (moving.delete(p)) place(p, 1); if (lights) drawLights(lights.list, lights.attr); }
export function resetPosts() { moving.clear(); posts.forEach(p => place(p, 1)); }
