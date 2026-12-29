/* Картинка зомби, сбитых тел и слизи, без выделения памяти в кадре. Сами зомби - folk.js */
import * as THREE from 'three';
import { PEDS } from './config.js';
import { min, max, sin, cos, mix, len } from './math.js';
import { vec, add, sub, mul, norm, cross } from './vec.js';
import { ground } from './world.js';
import { DP } from './dolls.js';
import { rnd } from './fx.js';
import { FOLK, FAR, SEGS, farBody, palette, dress } from './folk.js';

const N = PEDS.count, SEE = 185, NEAR = 34, MANY = 38, V = FOLK.length, who = id => FOLK[id % V];                // ближе NEAR подробная модель; если таких больше MANY, круг сжимается
const tints = Array.from({ length: N }, () => new THREE.Color().setHSL(Math.random(), .18, rnd(.68, .9)));
const WHITE = new THREE.Color(1, 1, 1), luck = tints.map(() => Math.random()); let near = [], far, goo, gooN = 0; const GOO = 170;

export function initPeds(scene) {
  const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 }), shade = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const crowd = (geo, n, bag, pal) => {
    const g = geo.clone(); g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(g, dress(mat(), tex, bag, pal), n); if (pal) m.material.vertexColors = false; if (pal) m.customDepthMaterial = dress(shade(), tex, bag, pal);
    m.castShadow = !!pal; m.receiveShadow = true; m.setColorAt(0, WHITE); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; scene.add(m); return m;
  };
  tex = new THREE.DataTexture(BODY, SEGS * 3, PEDS.dolls, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  near = FOLK.map((f, i) => crowd(f.geo, Math.ceil((N - i) / V), f.bag)); far = crowd(farBody(), N, 0, palette());
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const a = rnd(0, 6.3), d = Math.random() ** 1.7 * 50; g.beginPath(); g.arc(64 + cos(a) * d, 64 + sin(a) * d, rnd(3, 20) * (1 - d / 62), 0, 7); g.fill(); }
  goo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), color: 0x5f8f1e, transparent: true, depthWrite: false, roughness: .25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), GOO);
  goo.receiveShadow = true; goo.count = 0; goo.renderOrder = 2; goo.frustumCulled = false; scene.add(goo);
}
const O = new THREE.Object3D();
export function clearGoo() { goo.count = gooN = 0; }
export function addGoo(x, z, s, a) {
  if (ground(x, z, 3) > .02) return;
  O.position.set(x, .014 + gooN % 9 * .001, z); O.rotation.set(0, -a, 0); O.scale.set(s * 1.7, 1, s); O.updateMatrix(); goo.setMatrixAt(gooN % GOO, O.matrix); gooN++; goo.count = min(GOO, gooN); goo.instanceMatrix.needsUpdate = true;
}
let ring = NEAR;
function show(m, p, row, only = 0) { const n = m.count++, a = m.geometry.attributes.who.array, i = n * 4; m.setMatrixAt(n, O.matrix); m.setColorAt(n, tints[p.id]); a[i] = p.ph; a[i + 1] = luck[p.id]; a[i + 2] = row; a[i + 3] = p.id % V + only; }
/* рисуем только тех, кто перед камерой и не в тумане; рядом с машиной - всех, у них видна тень */
export function drawPeds(peds, eye, aim, k) {
  const fx = aim.x - eye.x, fz = aim.z - eye.z; let full = 0, row = 0; for (const m of near) m.count = 0; far.count = 0;
  for (const p of peds) {
    const f = who(p.id); p.size = f.size; if (p.state === 'gone') continue; const x = p.x - eye.x, z = p.z - eye.z, d = x * x + z * z; if (d > SEE * SEE || d > 900 && x * fx + z * fz < 0) continue;
    if (p.state === 'doll') { lay(p, f, row, k); O.matrix.identity(); const close = d < NEAR * NEAR; if (close) show(near[p.id % V], p, row); show(far, p, row++, close ? 100 : 0); continue; }
    const close = d < ring * ring; if (close) full++;
    O.position.set(p.x, ground(p.x, p.z, .3), p.z); O.rotation.set(sin(p.ph) * .07, -p.a, 0, 'YXZ'); if (close) { O.scale.setScalar(1); O.updateMatrix(); show(near[p.id % V], p, -1); } const h = f.H / FAR.h, w = h * (.5 + .5 * f.s.build); O.scale.set(w, h, w); O.updateMatrix(); show(far, p, -1, close ? 100 : 0);
  }
  ring = full > MANY ? ring * .94 : min(NEAR, ring * 1.02);
  O.rotation.order = 'XYZ'; if (row) tex.needsUpdate = true;
  for (const m of [...near, far]) if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.who.needsUpdate = true;
}
/* ---- сбитые: куски той же модели на 15 точках рэгдолла, матрицы 3×4 уходят в текстуру строкой на тело ---- */
const at = Array.from({ length: DP }, () => null), F = { X: null, Y: null, Z: null }, mid = (a, b) => mul(add(a, b), .5);
function frame(up, side) { F.Y = norm(up); F.X = norm(cross(F.Y, side)); F.Z = cross(F.X, F.Y); }
/* кусок n: точка модели b встаёт в o, вдоль кости тянется в long раз */
function piece(row, n, o, b, size, long = 1) {
  const i = (row * SEGS + n) * 12, y = size * long; for (let j = 0; j < 3; j++) { const q = i + j * 4, x = F.X[j] * size, u = F.Y[j] * y, z = F.Z[j] * size; BODY[q] = x; BODY[q + 1] = u; BODY[q + 2] = z; BODY[q + 3] = o[j] - x * b.x - u * b.y - z * b.z; }
}
function lay(ped, f, row, k) {
  const { p, q } = ped.doll, { J } = f, size = max(.01, min(1, ped.t)); for (let i = 0; i < DP; i++) { const m = i * 3; at[i] = vec(mix(q[m], p[m], k), mix(q[m + 1], p[m + 1], k), mix(q[m + 2], p[m + 2], k)); }
  const sh = mid(at[3], at[4]), hp = mid(at[13], at[14]), side = norm(sub(at[4], at[3])), c = mid(sh, hp), by = (J.UpperArm_L.y + J.Thigh_L.y) / 2; frame(sub(sh, hp), side); const X = F.X, Y = F.Y, Z = F.Z; piece(row, 0, c, { x: 0, y: by, z: 0 }, size);
  const joint = j => add(c, add(mul(Y, (j.y - by) * size), mul(Z, j.z * size)));                                 // плечо и бедро берём с туловища, чтобы рука не отрывалась
  frame(sub(at[0], at[1]), side); piece(row, 1, at[0], { x: 0, y: J.Head.y + .066 * f.H * f.s.headS, z: 0 }, size);
  const bone = (n, a, b, from, len0) => { const d = sub(a, b); frame(d, Z); piece(row, n, a, from, size, size < 1 ? 1 : max(.8, min(1.25, len(d) / len0))); };
  for (let e = 0; e < 2; e++) { const L = e ? '_R' : '_L', A = J['UpperArm' + L], B = J['LowerArm' + L], H = J['Hand' + L], T = J['Thigh' + L], S = J['Shin' + L]; bone(2 + e, joint(A), at[5 + e], A, A.y - B.y); bone(4 + e, at[5 + e], at[7 + e], B, B.y - H.y + .03 * f.H); bone(6 + e, joint(T), at[9 + e], T, T.y - S.y); bone(8 + e, at[9 + e], at[11 + e], S, S.y - J['Foot' + L].y); }
}
const BODY = new Float32Array(PEDS.dolls * SEGS * 12); let tex;
