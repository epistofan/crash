/* Нетронутые машины у обочин: все вместе за три вызова отрисовки (кузова, стёкла, колёса), что не в кадре, не рисуется.
   Машину задели - она уходит отсюда и рисуется своим мнущимся мешем, см. carMesh.js */
import * as THREE from 'three';
import { abs } from './math.js';
import { PAINT, GLASS } from './bendMaterial.js';
import { wheelAt } from './carMesh.js';
import { PART } from './parts.js';
import { buildCar, mergeGeo, wheelParts } from './carModels.js';

let list = [], sets = [], ids = [];            // ids[k] - номера машины k в каждом наборе: [кузов], [стекло], [четыре колеса]
function batch(scene, geos, most, mat, shade) {
  const m = new THREE.BatchedMesh(most, geos.reduce((n, g) => n + g.attributes.position.count, 0), 0, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = shade; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); scene.add(m);
  return { m, at: new Map(geos.map(g => [g, m.addGeometry(g)])) };
}
export function initParkedMesh(scene, cars) {
  const all = f => [...new Set(cars.map(f))], wheel = c => wheelParts(c.s).geo, n = cars.length, made = new Map(); list = cars;
  for (const c of cars) if (!made.has(c.geo)) { const g = Object.entries(buildCar(c.kind, c.paint, undefined, false, 0, true)), clear = ([name]) => name !== 'body' && +name.slice(1) >= PART.GLASS_F && +name.slice(1) <= PART.GLASS_RT; made.set(c.geo, [false, true].map(t => mergeGeo(g.filter(e => clear(e) === t).map(e => e[1])))); }
  const body = c => made.get(c.geo)[0], glass = c => made.get(c.geo)[1];
  const B = batch(scene, all(body), n, new THREE.MeshStandardMaterial(PAINT), true), G = batch(scene, all(glass), n, new THREE.MeshStandardMaterial(GLASS), false), W = batch(scene, all(wheel), n * 4, wheelParts(cars[0].s).mat.clone(), true);
  sets = [B.m, G.m, W.m]; ids = cars.map(c => [[B.m.addInstance(B.at.get(body(c)))], [G.m.addInstance(G.at.get(glass(c)))], [0, 1, 2, 3].map(() => W.m.addInstance(W.at.get(wheel(c))))]);
}
function show(k, on) { const c = list[k]; c.still = on; c.g.visible = !on && !c.out; sets.forEach((m, i) => { for (const id of ids[k][i]) m.setVisibleAt(id, on); }); }
/* машины расставлены заново, целые; у кого c.out - места не хватило */
export function placeParked() {
  list.forEach((c, k) => {
    c.home = [...c.p, ...c.q]; show(k, !c.out); if (c.out) return;
    c.g.position.set(...c.p); c.g.quaternion.set(...c.q); c.g.updateMatrix(); sets[0].setMatrixAt(ids[k][0][0], c.g.matrix); sets[1].setMatrixAt(ids[k][1][0], c.g.matrix); ids[k][2].forEach((id, w) => sets[2].setMatrixAt(id, wheelAt(c, w)));
  });
}
const near = (a, b, o) => { for (let i = 0; i < a.length; i++) if (abs(a[i] - b[o + i]) > 1e-3) return false; return true; };
/* каждый кадр: кого задели. В повторе машина может снова оказаться целой на своём месте */
export function drawParked() {
  for (let k = 0; k < list.length; k++) {
    const c = list[k]; if (c.out) continue; const on = !c.bent && !c.soft && !c.broken && !c.loose && near(c.p, c.home, 0) && near(c.pp, c.home, 0) && near(c.q, c.home, 3) && near(c.pq, c.home, 3);
    if (on !== c.still) show(k, on);
  }
}
