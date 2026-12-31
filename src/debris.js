/* Оторванные детали: летят, скачут и ложатся плашмя. Деталь сохраняет форму, в которой оторвалась */
import * as THREE from 'three';
import { CAR_G, SUSP_REST, HIT } from './config.js';
import { abs, min, sgn, len, add, mul, hypot } from './math.js';
import { latticeAt, wheelHub } from './lattice.js';
import { toWorld, velAt } from './contacts.js';
import { ground, solids, cellAt, uOf, vOf, inFoot, topOf } from './world.js';
import { putWheel } from './wheels.js';
import { bendMats, latSet, latTex } from './bendMaterial.js';
import { PART } from './parts.js';
import { burst, rnd } from './fx.js';
import { sound } from './audio.js';

const MAX = 34, V3 = THREE.Vector3;
export const junk = [];
function remove(j) { j.o.parent.remove(j.o); if (j.tex) { j.tex.dispose(); j.body.dispose(); j.depth.dispose(); } }
export function clearJunk() { junk.forEach(remove); junk.length = 0; }
export function dropPart(scene, { c, part, kick }) {
  const g = c.geo['p' + part], bent = m => add(m, latticeAt(c.s, c.d, ...m));
  if (part >= PART.GLASS_F && part <= PART.GLASS_RT || part >= PART.LAMP_L) {                                 // стекло разлетается осколками
    const lamp = part >= PART.LAMP_L, p = toWorld(c, bent(g.boundingBox.getCenter(new V3()).toArray()));
    burst(p, add(c.v, mul(kick, lamp ? .4 : .5)), lamp ? 12 : 26, lamp ? 0xfff3d0 : 0xbfd6d4, lamp ? 2 : 2.6, lamp ? HIT.lamp : HIT.glass, HIT.flat); sound.glass(lamp ? .3 : .8); return;
  }
  const o = new THREE.Group(), j = { o, own: c, t: 0, rest: false }; let m;
  if (part >= PART.WHEEL) { m = wheelHub(c.s, part - PART.WHEEL, SUSP_REST, c.d); j.wheel = c.kind; j.half = [c.s.wheelR, c.s.wheelR, c.s.wheelW / 2]; }
  else {
    j.tex = latTex(); latSet(j.tex, c.d); const mt = bendMats(c.s, j.tex); mt.u.uBent.value = 1; j.body = mt.body; j.depth = mt.depth; m = g.boundingBox.getCenter(new V3()).toArray();
    const q = new THREE.Mesh(g, mt.body); q.customDepthMaterial = mt.depth; q.castShadow = q.receiveShadow = true; q.position.set(-m[0], -m[1], -m[2]); o.add(q); j.mesh = q; j.half = g.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray();
  }
  const p = toWorld(c, bent(m)); j.p = new V3(...p); j.q = new THREE.Quaternion(...c.q); j.v = new V3(...add(velAt(c, p), kick)); j.w = new V3(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)); j.thin = j.half.indexOf(min(...j.half));
  scene.add(o); junk.push(j); while (junk.length > MAX) remove(junk.shift());
}
/* готовая сетка летит как деталь: half - половины размеров, own - машина, которая сбила */
export function throwPart(scene, mesh, half, p, q, v, w, own) {
  const o = new THREE.Group(); mesh.castShadow = true; o.add(mesh); const j = { o, mesh, own, t: 0, rest: false, half, p, q, v, w, thin: half.indexOf(min(...half)) }; scene.add(o); junk.push(j); while (junk.length > MAX) remove(junk.shift()); return j;
}
const R = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new V3();
export function stepJunk(cars, dt) {
  for (const j of junk) {
    j.t += dt; const { p, v, w } = j;
    for (const c of cars) if (c.sim && (c !== j.own || j.t > .7)) {                                            // машина отбрасывает лежащее
      const x = p.x - c.p[0], y = p.y - c.p[1], z = p.z - c.p[2]; if (x * x + y * y + z * z > 16 || !(len(c.v) > 1.5)) continue;
      const lx = x * c.X[0] + y * c.X[1] + z * c.X[2], ly = x * c.Y[0] + y * c.Y[1] + z * c.Y[2], lz = x * c.Z[0] + y * c.Z[1] + z * c.Z[2];
      if (abs(lx) < c.s.half[0] + .15 && abs(lz) < c.s.half[2] + .15 && ly < 1) { const s = sgn(lz) * 2; j.rest = false; v.set(c.v[0] * 1.1 + c.Z[0] * s, c.v[1] * 1.1 + c.Z[1] * s + rnd(1, 3), c.v[2] * 1.1 + c.Z[2] * s); w.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); }
    }
    if (j.rest) continue;
    v.y -= CAR_G * dt; const e = R.makeRotationFromQuaternion(j.q).elements, low = abs(e[1]) * j.half[0] + abs(e[5]) * j.half[1] + abs(e[9]) * j.half[2];
    p.addScaledVector(v, dt); const l = w.length(); if (l > 1e-4) j.q.premultiply(Q.setFromAxisAngle(T.copy(w).divideScalar(l), l * dt)).normalize();
    const y = ground(p.x, p.z, p.y + .4);
    if (p.y - low < y) {
      p.y = y + low; if (v.y < -2) { v.y *= -.28; w.multiplyScalar(.7); if (l > 1) sound.clank(min(1, v.length() / 14)); } else v.y = 0;
      v.x *= 1 - 2.6 * dt; v.z *= 1 - 2.6 * dt;
      const a = j.thin * 4, s = e[a + 1] < 0 ? -1 : 1, ax = -e[a + 2] * s, az = e[a] * s;                       // ложится плашмя: ось = тонкая сторона x вертикаль
      w.multiplyScalar(1 - 5 * dt); w.x += ax * 26 * dt; w.z += az * 26 * dt;
      if (v.length() < .25 && hypot(ax, az) < .06 && w.length() < .5) j.rest = true;
    }
    for (const id of cellAt(p.x, p.z)) { const s = solids[id]; if (abs(p.x - s.cx) > s.rx || abs(p.z - s.cz) > s.rz) continue; const a = uOf(s, p.x, p.z), b = vOf(s, p.x, p.z); if (inFoot(s, a, b) && p.y < topOf(s, a, b) - .1) { p.addScaledVector(v, -dt * 1.5); v.x *= -.3; v.z *= -.3; } }
  }
}
export function drawJunk() { for (const j of junk) { if (j.mesh) j.mesh.castShadow = !j.rest; j.o.position.copy(j.p); j.o.quaternion.copy(j.q); if (j.wheel) { j.o.updateMatrix(); putWheel(j.wheel, j.o.matrix); } } }
