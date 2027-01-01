/* Меш машины: кузов, стёкла и колёса по состоянию физики */
import * as THREE from 'three';
import { min, sat, sin, len, mix } from './math.js';
import { clock } from './drive.js';
import { wheelHub, camberOf } from './lattice.js';
import { LOOK, buildCar, mergeGeo } from './carModels.js';
import { BODY, bendMats, latSet, latTex } from './bendMaterial.js';
import { FLOOR } from './pickup.js';
import { PART } from './parts.js';
import { drawDriver } from './driver.js';
import { putWheel } from './wheels.js';
import { lightTail } from './flare.js';

/* like - такая же машина, у которой уже есть кузов: берём его, а не строим второй */
export function addCarMesh(scene, c, paint, stripe, spikes, num, like) {
  c.tex = latTex(); c.mats = bendMats(c.s, c.tex); c.g = new THREE.Group();
  c.skin = [false, true].map(gl => { const m = new THREE.Mesh(undefined, gl ? c.mats.glass : c.mats.body); m.castShadow = m.receiveShadow = !gl; m.customDepthMaterial = c.mats.depth; c.g.add(m); return m; });
  if (like) twin(c, like); else paintCar(c, paint, stripe, spikes, num); c.pp = [0, 0, 0]; c.pq = [0, 0, 0, 1]; c.pd = new Float64Array(252); c.settle = 0; savePose(c); scene.add(c.g);
}
function twin(c, like) { c.paint = like.paint; c.geo = like.geo; c.skin.forEach((m, i) => { m.geometry = like.skin[i].geometry; }); like.mats.u.uHinge.value.forEach((h, i) => c.mats.u.uHinge.value[i].copy(h)); }
/* убрать машину со сцены насовсем, вместе с водителем */
export function dropCarMesh(scene, c) {
  scene.remove(c.g); for (const g of Object.values(c.geo)) g.dispose(); c.tex.dispose(); c.geo = null; c.man = null;
  c.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.customDepthMaterial?.dispose(); } });
}
/* построить кузов заново в других цветах; оторванные детали старого к этому времени должны быть убраны */
export function paintCar(c, paint, stripe, spikes, num) {
  if (c.geo) for (const g of Object.values(c.geo)) g.dispose();
  c.paint = paint; c.geo = buildCar(c.kind, paint, stripe, spikes, num);
  const parts = Object.entries(c.geo).map(([n, g]) => [n === 'body' ? BODY : +n.slice(1), g]), L = LOOK[c.kind], hinge = c.mats.u.uHinge.value;
  for (const [p, g] of parts) if (p < 8) {     // петля: вокруг неё болтается оторванное наполовину
    const b = g.boundingBox;
    if (p === PART.HOOD) hinge[p].set(...L.cowl, 0); else if (p === PART.TRUNK) hinge[p].set(...L.bed ? [L.deck[0], FLOOR] : L.rg, 0); else if (p >= PART.DOOR_FL) hinge[p].set(b.max.x, .6, p & 1 ? .95 : -.95); else hinge[p].set((b.min.x + b.max.x) / 2, .45, .8);
  }
  c.skin.forEach((m, i) => {
    const list = parts.filter(([p]) => (p >= PART.GLASS_F && p <= PART.GLASS_RT) === !!i); m.geometry.dispose();
    m.geometry = mergeGeo(list.map(e => e[1]), list.map(e => e[0])); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 4);
  });
}
/* состояние прошлого шага, между ним и текущим рендер интерполирует */
export function savePose(c) { for (let i = 0; i < 3; i++) c.pp[i] = c.p[i]; for (let i = 0; i < 4; i++) c.pq[i] = c.q[i]; if (c.soft || c.dirty) c.pd.set(c.d); }

const A = new THREE.Quaternion(), B = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), SPIN = new THREE.Matrix4();
/* где стоит колесо w: матрица в осях мира, живёт до следующего вызова */
export function wheelAt(c, w) {
  const h = wheelHub(c.s, w, c.susp[w], c.bent ? c.d : null); E.set(c.bent ? camberOf(c.s, w, c.d) : 0, -((w < 2 ? c.steer : 0) + c.toe[w]), 0, 'YXZ');
  const F = c.s.fat?.[w >> 1]; if (F) h[1] += (F[0] - 1) * c.s.wheelR;
  W.makeRotationFromEuler(E).setPosition(h[0], h[1], h[2]).premultiply(c.g.matrix).multiply(SPIN.makeRotationZ(-c.spin[w] / (F ? F[0] : 1))); if (F) W.multiply(SPIN.makeScale(F[0], F[0], F[1])); E.order = 'XYZ'; return W;
}
export function drawCar(c, k, dt) {
  c.g.position.set(mix(c.pp[0], c.p[0], k), mix(c.pp[1], c.p[1], k), mix(c.pp[2], c.p[2], k)); c.g.quaternion.copy(A.fromArray(c.pq).slerp(B.fromArray(c.q), k));
  const u = c.mats.u; u.uBroken.value = c.broken; u.uBent.value = c.bent || c.soft || c.fixing > 0 ? 1 : 0;
  if (c.dirty || c.soft) {
    latSet(c.tex, c.pd, c.d, k); c.settle = c.soft ? 0 : c.settle + 1;
    if (c.settle > 4) { latSet(c.tex, c.d); c.dirty = false; c.settle = 0; }                                  // металл успокоился, текстуру больше не трогаем
  }
  const sp = len(c.v), jig = sin(clock.t * 31 + c.id) * min(1, sp / 25);
  for (let p = 0; p < 8; p++) {
    const f = c.loose >> p & 1;
    if (p < 2) E.set(f * -.16, f * .05 * jig, 0); else if (p === PART.HOOD) E.set(0, 0, f * (.10 + .09 * jig + sat(sp / 40) * .25)); else if (p === PART.TRUNK) E.set(0, 0, f * (LOOK[c.kind].bed ? .5 + .12 * jig : -(.16 + .06 * jig))); else E.set(0, f * (p & 1 ? 1 : -1) * (.28 + .12 * jig), 0);
    u.uTurn.value[p].setFromMatrix4(M.makeRotationFromEuler(E));
  }
  c.g.updateMatrix(); lightTail(c, dt);
  for (let w = 0; w < 4; w++) if (!(c.broken >> (PART.WHEEL + w) & 1)) putWheel(c.kind, wheelAt(c, w));
  if (c.man) drawDriver(c, dt);
}
