/* Картинка зомби, сбитых тел и слизи. Перенесено из proto/index.html, без выделения памяти в кадре */
import * as THREE from 'three';
import { PEDS } from './config.js';
import { min, max, sin, cos, mix, len } from './math.js';
import { vec, add, sub, mul, norm, cross } from './vec.js';
import { ground } from './world.js';
import { DP } from './dolls.js';
import { rnd } from './fx.js';

const N = PEDS.count, SKIN = 0x8fb35a, SHIRT = 0xd8cdb8, LEGS = 0x5b5148, DARK = 0x2a221e, SEE = 185;
function body() {                              // part: 0 тело, ±1 ноги, ±2 руки - ими машет шейдер
  const p = [], c = [], k = [], C = new THREE.Color();
  const bx = (x, y, z, a, b, d, col, part) => { const q = new THREE.BoxGeometry(a, b, d).toNonIndexed().attributes.position; C.set(col); for (let i = 0; i < q.count; i++) { p.push(q.getX(i) + x, q.getY(i) + y, q.getZ(i) + z); c.push(C.r, C.g, C.b); k.push(part); } };
  for (const s of [-1, 1]) { bx(0, .42, s * .12, .17, .84, .17, LEGS, s); bx(.06, .05, s * .12, .28, .1, .17, DARK, s); bx(.3, 1.33, s * .29, .56, .12, .12, SKIN, 2 * s); bx(.08, 1.33, s * .29, .24, .16, .16, SHIRT, 2 * s); bx(.165, 1.72, s * .065, .02, .06, .06, 0xfff2c0, 0); }
  bx(0, 1.14, 0, .26, .62, .46, SHIRT, 0); bx(.135, 1.1, .05, .02, .3, .12, 0x6d8a35, 0); bx(.03, 1.66, 0, .28, .32, .27, SKIN, 0); bx(-.03, 1.84, 0, .26, .08, .29, 0x3a3026, 0); bx(.17, 1.57, 0, .02, .05, .14, 0x2c1512, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(k, 1)); g.computeVertexNormals();
  g.setAttribute('ph', new THREE.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage)); return g;
}
const hook = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part,ph;').replace('#include <begin_vertex>', 'vec3 transformed=position;if(part!=0.){float leg=step(abs(part),1.5),py=mix(1.33,.84,leg),a=sin(ph)*sign(part)*mix(.16,.55,leg),s=sin(a),c=cos(a);vec2 q=vec2(transformed.x,transformed.y-py);transformed.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c+py);}'); }; m.customProgramCacheKey = () => 'zomb'; return m; };
const tints = Array.from({ length: N }, () => new THREE.Color().setHSL(Math.random(), .28, rnd(.6, .82)));
const WHITE = new THREE.Color(1, 1, 1), DB = 15; let crowd, geo, limbs, goo, gooN = 0; const GOO = 170;

export function initPeds(scene) {
  geo = body(); crowd = new THREE.InstancedMesh(geo, hook(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 })), N);
  crowd.customDepthMaterial = hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  limbs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .85 }), PEDS.dolls * DB);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const a = rnd(0, 6.3), d = Math.random() ** 1.7 * 50; g.beginPath(); g.arc(64 + cos(a) * d, 64 + sin(a) * d, rnd(3, 20) * (1 - d / 62), 0, 7); g.fill(); }
  goo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), color: 0x5f8f1e, transparent: true, depthWrite: false, roughness: .25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), GOO);
  for (const m of [crowd, limbs]) { m.castShadow = m.receiveShadow = true; m.setColorAt(0, WHITE); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  goo.receiveShadow = true; goo.count = 0; goo.renderOrder = 2; for (const m of [crowd, limbs, goo]) { m.frustumCulled = false; scene.add(m); }
}
const O = new THREE.Object3D();
export function clearGoo() { goo.count = gooN = 0; }
export function addGoo(x, z, s, a) {
  if (ground(x, z, 3) > .02) return;
  O.position.set(x, .014 + gooN % 9 * .001, z); O.rotation.set(0, -a, 0); O.scale.set(s * 1.7, 1, s); O.updateMatrix(); goo.setMatrixAt(gooN % GOO, O.matrix); gooN++; goo.count = min(GOO, gooN); goo.instanceMatrix.needsUpdate = true;
}
/* рисуем только тех, кто перед камерой и не в тумане; рядом с машиной - всех, у них видна тень */
export function drawPeds(peds, eye, aim, k) {
  const ph = geo.attributes.ph.array, fx = aim.x - eye.x, fz = aim.z - eye.z, fl = Math.hypot(fx, fz) || 1; let n = 0;
  for (const p of peds) {
    if (p.state !== 'walk') continue; const x = p.x - eye.x, z = p.z - eye.z, d = x * x + z * z;
    if (d > SEE * SEE || d > 900 && x * fx + z * fz < 0) continue;
    O.position.set(p.x, ground(p.x, p.z, .3), p.z); O.rotation.set(sin(p.ph) * .09, -p.a, 0, 'YXZ'); O.scale.setScalar(1); O.updateMatrix(); crowd.setMatrixAt(n, O.matrix); crowd.setColorAt(n, tints[p.id]); ph[n++] = p.ph;
  }
  O.rotation.order = 'XYZ'; crowd.count = n; if (n) crowd.instanceMatrix.needsUpdate = crowd.instanceColor.needsUpdate = geo.attributes.ph.needsUpdate = true;
  drawDolls(peds, k);
}
/* ---- сбитые: тело из 15 коробок между точками рэгдолла ---- */
const M = new THREE.Matrix4(), T = new THREE.Color(), col = { skin: new THREE.Color(SKIN), shirt: new THREE.Color(SHIRT), legs: new THREE.Color(LEGS), dark: new THREE.Color(DARK), eye: new THREE.Color(0xfff2c0) };
const at = Array.from({ length: DP }, () => null), F = { X: null, Y: null, Z: null }; let cnt = 0, size = 1, tint = WHITE;
const mid = (a, b) => mul(add(a, b), .5);
function frame(up, side) { F.Y = norm(up); F.X = norm(cross(F.Y, side)); F.Z = cross(F.X, F.Y); }
function box(o, a, b, c, color) {
  const { X, Y, Z } = F; a *= size; b *= size; c *= size;
  M.set(X[0] * a, Y[0] * b, Z[0] * c, o[0], X[1] * a, Y[1] * b, Z[1] * c, o[1], X[2] * a, Y[2] * b, Z[2] * c, o[2], 0, 0, 0, 1); limbs.setMatrixAt(cnt, M); limbs.setColorAt(cnt++, T.copy(color).multiply(tint));
}
const off = (o, x, y) => add(o, add(mul(F.X, x), mul(F.Y, y)));
function bone(a, b, w, more, color, ref) { const s = sub(at[a], at[b]); frame(s, ref); box(mid(at[a], at[b]), w, len(s) + more, w, color); }
function drawDolls(peds, k) {
  cnt = 0;
  for (const ped of peds) if (ped.state === 'doll') {
    const { p, q } = ped.doll; for (let i = 0; i < DP; i++) { const m = i * 3; at[i] = vec(mix(q[m], p[m], k), mix(q[m + 1], p[m + 1], k), mix(q[m + 2], p[m + 2], k)); }
    size = max(.01, min(1, ped.t)); tint = tints[ped.id];
    const sh = mid(at[3], at[4]), hp = mid(at[13], at[14]), side = norm(sub(at[4], at[3])); frame(sub(sh, hp), side); const Z = F.Z;
    box(off(mid(sh, hp), 0, .06), .26, .62, .46, col.shirt);
    frame(sub(at[0], at[1]), side); box(at[0], .28, .32, .27, col.skin); box(off(at[0], -.03, .18), .26, .08, .29, col.dark); box(off(at[0], .137, .06), .02, .05, .18, col.eye);
    for (let e = 0; e < 2; e++) { bone(3 + e, 5 + e, .16, .06, col.shirt, Z); bone(5 + e, 7 + e, .12, .1, col.skin, Z); bone(13 + e, 9 + e, .18, .06, col.legs, Z); bone(9 + e, 11 + e, .165, .04, col.legs, Z); box(off(at[11 + e], .06, 0), .28, .1, .17, col.dark); }
  }
  limbs.count = cnt; if (cnt) limbs.instanceMatrix.needsUpdate = limbs.instanceColor.needsUpdate = true;
}
