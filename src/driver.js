/* Водитель: рулит, качается от перегрузок, в разбитой машине падает на руль. Один меш, восемь "костей" в шейдере */
import * as THREE from 'three';
import { clamp, damp, dot, qrot, UP } from './math.js';
import { latticeAt } from './lattice.js';
import { LOOK, mergeGeo, tint } from './carModels.js';

const ROOT = 0, BODY = 1, HEAD = 2, WHEEL = 3, ARM = 4, HAND = 6;                                              // ARM и HAND: левая, правая
const hook = (m, bones) => { m.onBeforeCompile = sh => { sh.uniforms.uBone = bones; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uBone[8]; attribute float part;').replace('#include <begin_vertex>', 'vec3 transformed = (uBone[int(part+.5)]*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => 'driver'; return m; };

export function makeDriver(c, { skin, suit, helmet, stripe, visor, horns }) {
  const geo = [], tags = [], put = (bone, g, col) => { geo.push(tint(g, col)); tags.push(bone); }, B = (bone, x, y, z, a, b, d, col) => put(bone, new THREE.BoxGeometry(a, b, d).translate(x, y, z), col);
  for (const z of [-.09, .09]) { B(ROOT, .2, .03, z, .44, .11, .12, 0x2c2a30); B(ROOT, .47, -.09, z, .11, .28, .11, 0x2c2a30); }
  B(BODY, 0, .17, 0, .2, .36, .36, suit); B(BODY, .103, .17, 0, .01, .34, .07, stripe);
  B(HEAD, 0, -.01, 0, .09, .06, .1, skin); B(HEAD, .01, .11, 0, .2, .2, .2, helmet); B(HEAD, 0, .212, 0, .17, .02, .16, helmet); B(HEAD, 0, .224, 0, .19, .012, .05, stripe); B(HEAD, .105, .125, 0, .02, .075, .17, visor); B(HEAD, .108, .05, 0, .02, .05, .13, skin);
  if (horns) for (const k of [-1, 1]) put(HEAD, new THREE.ConeGeometry(.035, .15, 5).rotateX(k * .75).translate(0, .19, k * .14), 0xe8dcc0);
  put(WHEEL, new THREE.TorusGeometry(.17, .018, 6, 16).rotateY(Math.PI / 2), 0x15110f); B(WHEEL, 0, 0, 0, .02, .035, .32, 0x15110f);
  for (const i of [0, 1]) { B(ARM + i, 0, 0, 0, 1, .085, .085, suit); B(HAND + i, 0, 0, 0, .09, .09, .08, 0x1b1816); }
  // скелет в сцену не входит, нужны только его матрицы
  const L = LOOK[c.kind], G = (par, x, y, z) => { const g = new THREE.Object3D(); g.position.set(x, y, z); par?.add(g); return g; };
  const root = G(null, L.cowl[0] - 1.02, L.cowl[1] - .36 + (L.sit ?? 0), L.sitZ ?? -.36), body = G(root, 0, 0, 0), head = G(body, .02, .38, 0), wheel = G(root, .58, .27, 0), spin = G(wheel, 0, 0, 0); wheel.rotation.z = .42;
  const arms = [-1, 1].map(k => ({ k, m: G(root, 0, 0, 0), h: G(root, 0, 0, 0) })), bones = [root, body, head, spin, arms[0].m, arms[1].m, arms[0].h, arms[1].h], u = { value: bones.map(b => b.matrixWorld) };
  const mesh = new THREE.Mesh(mergeGeo(geo, tags), hook(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .6 }), u));
  mesh.customDepthMaterial = hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), u); mesh.castShadow = true; mesh.frustumCulled = false; c.g.add(mesh);
  c.man = { root, body, head, spin, arms, base: root.position.clone(), lean: 0, nod: 0, sp: 0 };
}
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vX = new THREE.Vector3(1, 0, 0);
export function drawDriver(c, dt) {            // dt - время мира, при замедлении короче
  const m = c.man, f = qrot(c.q, [1, 0, 0]), Y = qrot(c.q, UP), sp = dot(c.v, f), t = Math.max(dt, 1e-4), g = clamp((sp - m.sp) / t / 30, -1.6, 1); m.sp = sp;
  const dead = c.health <= 0, yaw = -dot(c.w, Y); m.lean = damp(m.lean, clamp(yaw * sp / 14, -1, 1), 9, t); m.nod = damp(m.nod, dead ? -1.15 : clamp(g, -1.3, .3) * .55, g < m.nod ? 26 : 6, t);
  const d = c.bent ? latticeAt(c.s, c.d, m.base.x, .8, m.base.z) : [0, 0, 0], roofY = c.bent ? latticeAt(c.s, c.d, m.base.x, 1.25, m.base.z)[1] : 0;
  m.root.position.set(m.base.x + d[0], m.base.y + d[1] * .5, m.base.z + d[2]); m.body.rotation.set(m.lean * -.26, 0, m.nod); m.head.rotation.set(m.lean * -.2, clamp(-c.steer * .9, -.6, .6), dead ? -.5 : m.nod * .5); m.body.scale.y = clamp(1 + roofY * 1.1, .6, 1); m.spin.rotation.x = c.steer * 3;
  m.root.updateMatrixWorld(true);
  for (const a of m.arms) { vA.set(0, .3, a.k * .21); m.body.localToWorld(vA); m.root.worldToLocal(vA); vB.set(0, 0, a.k * .165); m.spin.localToWorld(vB); m.root.worldToLocal(vB); a.h.position.copy(vB); a.m.position.addVectors(vA, vB).multiplyScalar(.5); vB.sub(vA); const l = vB.length(); a.m.scale.x = l; a.m.quaternion.setFromUnitVectors(vX, vB.divideScalar(l)); a.m.updateMatrixWorld(true); a.h.updateMatrixWorld(true); }
}
