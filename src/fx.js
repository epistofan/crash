/* Искры, дым, осколки, следы шин. Всё из заранее выделенных пулов */
import * as THREE from 'three';
import { abs, min, sqrt } from './math.js';
import { bed, LEVEL } from './water.js';
import { initBlast, stepBlast, drawBlast, clearBlast } from './blast.js';

export const rnd = (a, b) => a + Math.random() * (b - a);

/* ---- осколки и ошмётки краски ---- */
const NB = 520, bits = { m: new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: .4, metalness: .3, flatShading: true }), NB), p: new Float32Array(NB * 3), v: new Float32Array(NB * 3), size: new Float32Array(NB), t: new Float32Array(NB), r: new Float32Array(NB), fly: new Uint8Array(NB), i: 0, live: true };
bits.m.frustumCulled = false; bits.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const COL = new THREE.Color(), O = new THREE.Object3D(); for (let i = 0; i < NB; i++) bits.m.setColorAt(i, COL);
export function burst(p, v, n, col, sp, sz) {
  COL.set(col); bits.live = true;
  for (let k = 0; k < n; k++) {
    const i = bits.i = (bits.i + 1) % NB, m = i * 3;
    bits.p[m] = p[0] + rnd(-.3, .3); bits.p[m + 1] = p[1] + rnd(-.1, .2); bits.p[m + 2] = p[2] + rnd(-.3, .3);
    bits.v[m] = v[0] * rnd(.3, 1) + rnd(-sp, sp); bits.v[m + 1] = v[1] * .4 + rnd(.4, sp + 1); bits.v[m + 2] = v[2] * rnd(.3, 1) + rnd(-sp, sp);
    bits.size[i] = sz * rnd(.4, 1); bits.t[i] = rnd(5, 9); bits.r[i] = rnd(0, 6); bits.fly[i] = 1; bits.m.setColorAt(i, COL);
  }
  bits.m.instanceColor.needsUpdate = true;
}
function stepBits(dt) {
  const { p, v } = bits;
  for (let i = 0, m = 0; i < NB; i++, m += 3) {
    if (bits.t[i] <= 0) continue; bits.t[i] -= dt; if (!bits.fly[i]) continue;
    v[m + 1] -= 10 * dt; for (let j = m; j < m + 3; j++) p[j] += v[j] * dt; bits.r[i] += dt * 9;
    if (p[m + 1] < .02 && bed(p[m], p[m + 2]) < 0) { if (p[m + 1] < LEVEL) bits.t[i] = 0; continue; }                    // упало в воду
    if (p[m + 1] < .02) { p[m + 1] = .02; if (abs(v[m + 1]) < 1) bits.fly[i] = 0; else { v[m + 1] *= -.3; v[m] *= .5; v[m + 2] *= .5; } }
  }
}
function drawBits() {
  if (!bits.live) return; bits.live = false;
  for (let i = 0; i < NB; i++) { const t = bits.t[i], m = i * 3; if (t > 0) { bits.live = true; O.position.set(bits.p[m], bits.p[m + 1], bits.p[m + 2]); O.rotation.set(bits.r[i], bits.r[i] * 1.3, 0); } O.scale.setScalar(t > 0 ? bits.size[i] * min(1, t) : 0); O.updateMatrix(); bits.m.setMatrixAt(i, O.matrix); }
  bits.m.instanceMatrix.needsUpdate = true;
}

/* ---- искры и дым: точки ---- */
const pmat = (blending, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec4 a;varying vec4 q;uniform float h;void main(){q=a;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=a.x*h/-m.z;}', fragmentShader });
function points(n, mat) {                      // a: размер, остаток жизни 0..1 (с прозрачностью), серость
  const g = new THREE.BufferGeometry(), S = { n, i: 0, p: new Float32Array(n * 3), a: new Float32Array(n * 4), v: new Float32Array(n * 3), t: new Float32Array(n), k: new Float32Array(n), size: new Float32Array(n), grey: new Float32Array(n), alpha: new Float32Array(n), mat };
  g.setAttribute('position', S.pos = new THREE.BufferAttribute(S.p, 3)); g.setAttribute('a', S.att = new THREE.BufferAttribute(S.a, 4)); S.m = new THREE.Points(g, mat); S.m.frustumCulled = false; return S;
}
const sparks = points(420, pmat(THREE.AdditiveBlending, 'varying vec4 q;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||q.y<=0.)discard;gl_FragColor=vec4(vec3(1.,.35+.5*q.y,.1+.6*q.y*q.y)*2.,(1.-r)*q.y);}'));
const smoke = points(260, pmat(THREE.NormalBlending, 'varying vec4 q;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||q.y<=0.)discard;gl_FragColor=vec4(vec3(q.z),(1.-r*r)*q.y*.5);}'));
function emit(S, x, y, z, vx, vy, vz, k, size, grey, alpha) { const i = S.i = (S.i + 1) % S.n, m = i * 3; S.p[m] = x; S.p[m + 1] = y; S.p[m + 2] = z; S.v[m] = vx; S.v[m + 1] = vy; S.v[m + 2] = vz; S.t[i] = 1; S.k[i] = k; S.size[i] = size; S.grey[i] = grey; S.alpha[i] = alpha; }
export function spray(p, v, n, f = 1) { for (let i = 0; i < n; i++) emit(sparks, p[0], p[1], p[2], v[0] * f * rnd(.1, .7) + rnd(-3, 3), v[1] * f * .3 + rnd(.5, 5), v[2] * f * rnd(.1, .7) + rnd(-3, 3), rnd(1.4, 3.5), .07, 0, 1); }
/* f - какую долю скорости v берёт дым */
export function puff(p, v, f, size, grey, alpha = .5, k = .8) { emit(smoke, p[0] + rnd(-.2, .2), p[1], p[2] + rnd(-.2, .2), v[0] * f + rnd(-.3, .3), v[1] * f + rnd(.5, 1.4), v[2] * f + rnd(-.3, .3), k * rnd(.7, 1.3), size, grey, alpha); }
function stepPoints(S, dt, isSmoke) {
  const { p, v, a, t } = S;
  for (let i = 0, m = 0; i < S.n; i++, m += 3) {
    if (t[i] <= 0) continue; t[i] -= dt * S.k[i]; const q = i * 4; if (t[i] <= 0) { a[q + 1] = 0; continue; }
    if (!isSmoke) { v[m + 1] -= 9 * dt; if (p[m + 1] < .03 && v[m + 1] < 0) v[m + 1] *= -.4; }
    for (let j = m; j < m + 3; j++) p[j] += v[j] * dt;
    a[q] = isSmoke ? S.size[i] * (1.6 - t[i]) : S.size[i]; a[q + 1] = t[i] * S.alpha[i]; a[q + 2] = S.grey[i];
  }
}

/* ---- следы шин ---- */
const NS = 1400, skid = { p: new Float32Array(NS * 18), c: new Float32Array(NS * 24), i: 0 };
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', skid.pos = new THREE.BufferAttribute(skid.p, 3)); g.setAttribute('color', skid.col = new THREE.BufferAttribute(skid.c, 4)); skid.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })); skid.m.frustumCulled = false; }
const SIDE = [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]];                                               // конец отрезка, сторона
export function skidMark(a, b, w, k) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = sqrt(dx * dx + dz * dz) || 1, sx = -dz / l * w / 2, sz = dx / l * w / 2, i = skid.i; skid.i = (i + 1) % NS;
  for (let n = 0; n < 6; n++) { const [e, s] = SIDE[n], q = e ? b : a, m = i * 18 + n * 3, c = i * 24 + n * 4; skid.p[m] = q[0] + sx * s; skid.p[m + 1] = q[1] + .012; skid.p[m + 2] = q[2] + sz * s; skid.c[c] = .05; skid.c[c + 1] = .04; skid.c[c + 2] = .035; skid.c[c + 3] = k * .6; }
  skid.pos.needsUpdate = skid.col.needsUpdate = true;
}
export function clearSkids() { skid.c.fill(0); skid.col.needsUpdate = true; }

export function clearFx() { bits.t.fill(0); bits.live = true; for (const S of [sparks, smoke]) { S.t.fill(0); S.a.fill(0); } clearBlast(); }
export function initFx(scene, renderer) { scene.add(bits.m, sparks.m, smoke.m, skid.m); initBlast(scene, renderer); }
export function stepFx(dt) { stepBits(dt); stepPoints(sparks, dt, false); stepPoints(smoke, dt, true); stepBlast(dt); }
export function drawFx(pxPerMetre) {           // pxPerMetre: высота экрана в пикселях на метр на расстоянии 1 м
  drawBits(); drawBlast(); for (const S of [sparks, smoke]) { S.pos.needsUpdate = S.att.needsUpdate = true; S.mat.uniforms.h.value = pxPerMetre; }
}
