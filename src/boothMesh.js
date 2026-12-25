/* Телефонные будки из мопедной игры: целые стоят двумя InstancedMesh (каркас и стекло), от удара крыша, стенки и аппарат летят отдельно (debris.js) */
import * as THREE from 'three';
import { BOOTH } from './config.js';
import { abs, add, mul } from './math.js';
import { MODELS } from './models.js';
import { solids } from './world.js';
import { booths } from './posts.js';
import { throwPart } from './debris.js';
import { burst, puff, rnd } from './fx.js';
import { replay } from './replay.js';

const GLASS = 0xa8c4cf, PHONE = 0x3b4044, V3 = THREE.Vector3, GONE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4();
const pieces = [], solidMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); let frame, glass;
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
export function initBoothMesh(scene) {
  pieces.length = 0;
  const n = booths.length, ROOF = 2.25, side = (x, z) => abs(x) < .2 && abs(z) < .2 ? -1 : abs(x) > abs(z) ? x > 0 ? 0 : 1 : z > 0 ? 2 : 3;
  frame = new THREE.InstancedMesh(cut(c => c !== GLASS), new THREE.MeshLambertMaterial({ vertexColors: true }), n); frame.castShadow = frame.receiveShadow = true;
  glass = new THREE.InstancedMesh(cut(c => c === GLASS), new THREE.MeshPhongMaterial({ color: GLASS, transparent: true, opacity: .32, shininess: 90, depthWrite: false }), n);
  const piece = (want, out) => { const g = cut(want); g.computeBoundingBox(); const mid = g.boundingBox.getCenter(new V3()), half = g.boundingBox.getSize(new V3()).multiplyScalar(.5).toArray(); g.translate(-mid.x, -mid.y, -mid.z); pieces.push({ g, mid, half, out }); };
  piece((c, x, y) => c !== GLASS && c !== PHONE && y > ROOF, [0, 0]); piece(c => c === PHONE, [0, 0]);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((out, i) => piece((c, x, y, z) => c !== GLASS && c !== PHONE && y <= ROOF && side(x, z) === i, out));
  booths.forEach((b, i) => { const s = solids[b.id]; b.at = new THREE.Matrix4().makeRotationY(-s.a).setPosition(s.cx, 0, s.cz); b.parts = []; b.shown = null; frame.setMatrixAt(i, b.at); glass.setMatrixAt(i, b.at); });
  frame.computeBoundingSphere(); glass.computeBoundingSphere(); scene.add(frame, glass);
}
/* разбить будку b машиной c; возвращает точку удара */
export function breakBooth(scene, b, c) {
  const s = solids[b.id], at = [s.cx, 1.2, s.cz], turn = new THREE.Quaternion().setFromRotationMatrix(b.at);
  b.parts = pieces.map(({ g, mid, half, out }) => {
    const o = new V3(out[0], 0, out[1]).applyQuaternion(turn).multiplyScalar(BOOTH.out), k = rnd(.45, .95), v = new V3(c.v[0] * k + o.x + rnd(-1, 1), rnd(...BOOTH.up), c.v[2] * k + o.z + rnd(-1, 1));
    return throwPart(scene, new THREE.Mesh(g, solidMat), half, mid.clone().applyMatrix4(b.at), turn.clone(), v, new V3(rnd(-5, 5), rnd(-4, 4), rnd(-5, 5)), c);
  });
  for (const y of [.9, 1.5, 2]) burst([s.cx, y, s.cz], mul(c.v, .6), 14, 0xbfd6d4, 2.8, .055);
  burst(at, mul(c.v, .5), 10, 0xb3362c, 2.6, .05); for (let i = 0; i < 4; i++) puff(add(at, [0, -.9, 0]), c.v, .25, 1.2, .6, .4);
  return at;
}
/* в повторе разбитая будка стоит, пока её куски ещё не полетели */
export function drawBooths() {
  booths.forEach((b, i) => {
    const up = !b.down || replay.on && !b.parts.some(j => j.o.visible); if (up === b.shown) return; b.shown = up; M.copy(up ? b.at : GONE);
    frame.setMatrixAt(i, M); glass.setMatrixAt(i, M); frame.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  });
}
