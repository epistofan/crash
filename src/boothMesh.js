/* Телефонные будки из мопедной игры: целые стоят двумя InstancedMesh (каркас и стекло). Сваленная мнётся шейдером машин (физика в crumple.js), от сильного удара крыша, стенки и аппарат летят отдельно (debris.js) */
import * as THREE from 'three';
import { BOOTH, BODIES } from './config.js';
import { abs, add, mul, mix } from './math.js';
import { MODELS } from './models.js';
import { solids } from './world.js';
import { booths } from './posts.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd } from './fx.js';
import { replay } from './replay.js';
import { BODY, bendMats, latSet, latTex } from './bendMaterial.js';
import { here } from './crumple.js';

const GLASS = 0xa8c4cf, PHONE = 0x3b4044, V3 = THREE.Vector3, GONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
const pieces = [], solidMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); let frame, glass, bendy, home;
/* собрать геометрию из граней, для которых want(цвет, x, y, z середины). Два треугольника одного прямоугольника идут вместе, иначе у стенок рваные края */
function cut(want) {
  const m = MODELS.phone, P = [], N = [], C = [], col = m.colors.map(c => new THREE.Color(c));
  for (let i = 0, n; i < m.i; i += n) {
    const a = m.idx.subarray(i, i + 3), b = m.idx.subarray(i + 3, i + 6); n = b.length && b.filter(v => a.includes(v)).length === 2 ? 6 : 3;
    const t = m.idx.subarray(i, i + n), mid = k => { const q = Array.from(t, v => m.pos[v * 3 + k]); return (Math.min(...q) + Math.max(...q)) / 2000; }; if (!want(m.colors[m.col[t[0]]], mid(0), mid(1), mid(2))) continue;
    for (const v of t) { const c = col[m.col[v]]; for (let k = 0; k < 3; k++) { P.push(m.pos[v * 3 + k] / 1000); N.push(m.nor[v * 3 + k] / 127); } C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(), set = (k, a) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); set('position', P); set('normal', N); set('color', C); return g;
}
/* та же сетка, но с рёбрами не длиннее L: у длинной стойки вершины только на концах, и мяться нечему */
function finer(g, L) {
  const P = [], C = [], p = g.attributes.position, c = g.attributes.color, V = i => [p.getX(i), p.getY(i), p.getZ(i), c.getX(i), c.getY(i), c.getZ(i)], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const split = t => { const l = [far(t[0], t[1]), far(t[1], t[2]), far(t[2], t[0])], k = l.indexOf(Math.max(...l)); if (l[k] <= L) { for (const v of t) { P.push(v[0], v[1], v[2]); C.push(v[3], v[4], v[5]); } return; }
    const a = t[k], b = t[(k + 1) % 3], o = t[(k + 2) % 3], m = a.map((v, i) => (v + b[i]) / 2); split([a, m, o]); split([m, b, o]); };
  for (let i = 0; i < p.count; i += 3) split([V(i), V(i + 1), V(i + 2)]);
  const out = new THREE.BufferGeometry(), set = (k, a, n) => out.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); set('position', P, 3); set('color', C, 3); set('part', new Array(P.length / 3).fill(BODY), 1); out.computeVertexNormals(); out.boundingSphere = new THREE.Sphere(new V3(0, 1.2, 0), 2.2); return out;
}
/* меш сваленной будки c; заводится при первом рисовании */
function addBody(c) {
  c.tex = latTex(); c.mats = bendMats(BODIES.booth, c.tex, true); c.mats.u.uBent.value = 1;
  c.g = new THREE.Mesh(bendy ||= finer(frame.geometry, .3), c.mats.body); c.g.castShadow = c.g.receiveShadow = true; c.g.customDepthMaterial = c.mats.depth; home.add(c.g); bodies.add(c);
}
const bodies = new Set(), A = new THREE.Quaternion(), B = new THREE.Quaternion();
function dropBody(c) { c.g.removeFromParent(); c.tex.dispose(); c.mats.body.dispose(); c.mats.depth.dispose(); bodies.delete(c); }
export function clearBodies() { for (const c of bodies) dropBody(c); }
function drawBodies(cars, k) {
  for (const c of cars) if (c.prop) {
    if (!c.g) addBody(c); c.g.visible = here(c) && c.pp[1] > -10; if (!c.g.visible) continue;
    for (let i = 0; i < 3; i++) c.g.position.setComponent(i, mix(c.pp[i], c.p[i], k)); c.g.quaternion.copy(A.fromArray(c.pq).slerp(B.fromArray(c.q), k));
    if (c.dirty || c.soft) { latSet(c.tex, c.pd, c.d, k); c.settle = c.soft ? 0 : (c.settle || 0) + 1; if (c.settle > 4) { latSet(c.tex, c.d); c.dirty = false; c.settle = 0; } }
  }
}
export function initBoothMesh(scene) {
  pieces.length = 0; clearBodies(); home = scene; bendy?.dispose(); bendy = null;
  const n = booths.length, ROOF = 2.25, side = (x, z) => abs(x) < .2 && abs(z) < .2 ? -1 : abs(x) > abs(z) ? x > 0 ? 0 : 1 : z > 0 ? 2 : 3;
  frame = new THREE.InstancedMesh(cut(c => c !== GLASS), new THREE.MeshLambertMaterial({ vertexColors: true }), n); frame.castShadow = frame.receiveShadow = true;
  glass = new THREE.InstancedMesh(cut(c => c === GLASS), new THREE.MeshPhongMaterial({ color: GLASS, transparent: true, opacity: .32, shininess: 90, depthWrite: false }), n);
  const piece = (want, out) => { const g = cut(want); g.computeBoundingBox(); const mid = g.boundingBox.getCenter(new V3()), half = g.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray(); g.translate(-mid.x, -mid.y, -mid.z); pieces.push({ g, mid, half, out }); };
  piece((c, x, y) => c !== GLASS && c !== PHONE && y > ROOF, [0, 0]); piece(c => c === PHONE, [0, 0]);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((out, i) => piece((c, x, y, z) => c !== GLASS && c !== PHONE && y <= ROOF && side(x, z) === i, out));
  booths.forEach((b, i) => { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; b.shown = null; frame.setMatrixAt(i, b.at); glass.setMatrixAt(i, b.at); });
  frame.computeBoundingSphere(); glass.computeBoundingSphere(); scene.add(frame, glass);
}
/* стекло и пыль там, где будку ударили */
function shards(x, y, z, v, n) { for (const h of [.9, 1.5, 2]) burst([x, y + h, z], mul(v, .6), n, 0xbfd6d4, 2.8, .055); for (let i = 0; i < 4; i++) puff([x, y + .3, z], v, .25, 1.2, .6, .4); }
/* свалить: стёкла высыпались, остальное нарисует drawBooths; возвращает точку удара */
export function tipBooth(b, c) { const s = solids[b.id]; shards(s.cx, 0, s.cz, c.v, 12); return [s.cx, .9, s.cz]; }
/* разбить будку b машиной c, стоячую или уже сваленную; возвращает точку удара */
export function breakBooth(scene, b, c) {
  const o = b.body, m = o ? M.compose(new V3(...o.p), new THREE.Quaternion(...o.q), new V3(1, 1, 1)).clone() : b.at, turn = new THREE.Quaternion().setFromRotationMatrix(m), mid0 = new V3(0, 1.2, 0).applyMatrix4(m), at = mid0.toArray();
  b.parts = pieces.map(({ g, mid, half, out }) => {
    const e = new V3(out[0], 0, out[1]).applyQuaternion(turn).multiplyScalar(BOOTH.out), k = rnd(.45, .95), v = new V3(c.v[0] * k + e.x + rnd(-1, 1), rnd(...BOOTH.up), c.v[2] * k + e.z + rnd(-1, 1));
    return throwPart(scene, new THREE.Mesh(g, solidMat), half, mid.clone().applyMatrix4(m), turn.clone(), v, new V3(rnd(-5, 5), rnd(-4, 4), rnd(-5, 5)), c);
  });
  if (o) for (let i = 0; i < 4; i++) puff(at, c.v, .25, 1.2, .6, .4); else shards(at[0], 0, at[2], c.v, 14);
  burst(at, mul(c.v, .5), 10, 0xb3362c, 2.6, .05); return at;
}
/* в повторе сбитая будка стоит, пока не завалилась и пока её куски ещё не полетели */
export function drawBooths(cars, k) {
  drawBodies(cars, k);
  booths.forEach((b, i) => {
    const up = !b.down || replay.on && !b.parts.some(j => j.o.visible) && !(b.body && here(b.body)); if (up === b.shown) return; b.shown = up; M.copy(up ? b.at : GONE);
    frame.setMatrixAt(i, M); glass.setMatrixAt(i, M); frame.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  });
}
