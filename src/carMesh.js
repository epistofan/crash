/* Меш машины. Пока кузов рисуется целым: вмятины и отрыв деталей появятся на этапе 2 вместе с шейдером изгиба */
import * as THREE from 'three';
import { mix } from './math.js';
import { wheelHub, wheelBend } from './lattice.js';
import { buildCar, buildWheel, mergeGeo } from './carModels.js';
import { PART } from './parts.js';

const body = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: .36, metalness: .35 });
const glass = new THREE.MeshStandardMaterial({ color: 0x1d2b30, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: .38, roughness: .08, metalness: .5 });
const isGlass = n => n !== 'body' && +n.slice(1) >= PART.GLASS_F && +n.slice(1) <= PART.GLASS_RT;

export function addCarMesh(scene, c, paint, stripe) {
  const parts = Object.entries(buildCar(c.kind, paint, stripe)); c.g = new THREE.Group();
  for (const gl of [false, true]) { const m = new THREE.Mesh(mergeGeo(parts.filter(([n]) => isGlass(n) === gl).map(e => e[1])), gl ? glass : body); m.castShadow = m.receiveShadow = !gl; c.g.add(m); }
  c.wheels = [0, 1, 2, 3].map(() => { const o = new THREE.Group(); o.add(buildWheel(c.s)); c.g.add(o); return o; });
  savePose(c); scene.add(c.g);
}
/* поза прошлого шага, между ней и текущей рендер интерполирует */
export function savePose(c) { c.pp = [...c.p]; c.pq = [...c.q]; }
const A = new THREE.Quaternion(), B = new THREE.Quaternion();
export function drawCar(c, k) {
  c.g.position.set(mix(c.pp[0], c.p[0], k), mix(c.pp[1], c.p[1], k), mix(c.pp[2], c.p[2], k)); c.g.quaternion.copy(A.set(...c.pq).slerp(B.set(...c.q), k));
  c.wheels.forEach((o, w) => {
    o.visible = !(c.broken >> (PART.WHEEL + w) & 1);
    o.position.set(...wheelHub(c.s, w, c.susp[w], c.bent ? c.d : null));
    o.rotation.set(c.bent ? wheelBend(c.s, w, c.d)[1] : 0, -((w < 2 ? c.steer : 0) + c.toe[w]), 0, 'YXZ'); o.children[0].rotation.z = -c.spin[w];
  });
}
