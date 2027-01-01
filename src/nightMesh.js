/* Что светится ночью: ореолы фонарей, лампочек и фар, пятна от фар соперников на дороге. Три draw call на всё */
import * as THREE from 'three';
import { NIGHT } from './config.js';
import { PART } from './parts.js';
import { night, U, lamplit, relight } from './night.js';
import { lamps, buildField, checkLamps, bytes, N } from './lampField.js';
import { latticeAt } from './lattice.js';

const CARS = 6, tex = new THREE.DataTexture(bytes, N, N, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; U.uField.value = tex;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
/* at: место и поперечник; col: цвет; dir: куда светит, нули - во все стороны. Вдали ореол тает медленнее самой лампы */
const haloMat = new THREE.ShaderMaterial({ ...ADD,
  vertexShader: `attribute vec4 at;attribute vec3 col,dir;varying vec2 m;varying vec3 c;void main(){
vec4 v=viewMatrix*vec4(at.xyz,1.);float d=length(v.xyz),face=dot(dir,dir)>.5?smoothstep(.1,.9,dot(normalize(cameraPosition-at.xyz),dir)):1.,k=pow(max(1.,d/14.),.45);
c=col*face*(1.-smoothstep(120.,185.,d));m=position.xy*2.;v.xy+=position.xy*at.w*k;gl_Position=projectionMatrix*v;vec4 z=projectionMatrix*vec4(v.xy,min(v.z+.5,-.3),1.);gl_Position.z=z.z/z.w*gl_Position.w;if(at.w*face<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader: 'varying vec2 m;varying vec3 c;void main(){float r=length(m),e=max(0.,1.-r);gl_FragColor=vec4(c*(e*e*e*.42)+mix(c,vec3(1.),.6)*exp(-r*r*90.),1.);}' });
function halos(n) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), a = (k, s) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); g.index = quad.index; g.setAttribute('position', quad.attributes.position); a('at', 4); a('col', 3); a('dir', 3); g.instanceCount = n;
  const m = new THREE.Mesh(g, haloMat.clone()); m.frustumCulled = false; m.renderOrder = 2; return m;
}
/* пятно света на дороге перед машиной: x вперёд от бампера, z вбок */
const [LONG, WIDE] = NIGHT.pool, poolGeo = new THREE.PlaneGeometry(LONG, WIDE).rotateX(-Math.PI / 2).translate(LONG / 2, 0, 0);
const poolMat = new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 m;void main(){m=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 m;void main(){float y=abs(m.y-.5)*2.,w=.25+.75*m.x,e=smoothstep(1.,.2,y/w)*smoothstep(0.,.12,m.x)*pow(1.-m.x,1.6);gl_FragColor=vec4(vec3(.34,.30,.22)*e,1.);}' });
let fixed = null, heads = null, pool = null, list = [];
export function setNight(scene, town, on) {
  const was = night.on; night.on = on; if (on) { buildField(); tex.needsUpdate = true; lamplit(scene); } if (was !== on) relight(scene);
  fixed = heads = pool = null; if (!on) return;
  list = lamps.filter(l => l.size); fixed = halos(list.length); const g = fixed.geometry.attributes; list.forEach((l, i) => { g.at.setXYZW(i, l.x, l.y, l.z, l.size); g.col.setXYZ(i, ...l.rgb); }); town.add(fixed);
  heads = halos(CARS * 2); pool = new THREE.InstancedMesh(poolGeo.clone(), poolMat.clone(), CARS); pool.frustumCulled = false; pool.renderOrder = 2; town.add(heads, pool);
}
const Q = new THREE.Vector3(), F = new THREE.Vector3(), M = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const works = (c, k) => c.health > 0 && !(c.flood > 1) && !(c.broken >> PART.LAMP_L + k & 1);
/* где фара k машины c, в осях мира; c.g уже стоит на месте */
function lampAt(c, k) { const g = c.geo['p' + (PART.LAMP_L + k)]; if (g) { g.boundingBox || g.computeBoundingBox(); g.boundingBox.getCenter(Q); Q.x = g.boundingBox.max.x; } else Q.set(c.s.half[0], c.s.cy, (k ? .6 : -.6) * c.s.half[2]); if (c.bent || c.soft) { const b = latticeAt(c.s, c.d, Q.x, Q.y, Q.z); Q.x += b[0]; Q.y += b[1]; Q.z += b[2]; } return Q.applyMatrix4(c.g.matrix); }
export function drawNight(me, rivals, shop) {
  if (!night.on) return;
  if (checkLamps()) { tex.needsUpdate = true; const { at } = fixed.geometry.attributes; list.forEach((l, i) => at.setW(i, l.on ? l.size : 0)); at.needsUpdate = true; }
  const q = me.g.quaternion, e = me.g.matrix; U.uHeadF.value.set(1, 0, 0).applyQuaternion(q); U.uHeadR.value.set(0, 0, 1).applyQuaternion(q); U.uHeadP.value.set(me.s.half[0] + .05, me.s.cy, 0).applyMatrix4(e); U.uHeadK.value.set(...[0, 1].map(k => works(me, k) ? 1 : .06));
  U.uOwn.value.set(e.elements[12], e.elements[13] + .6, e.elements[14], NIGHT.own[shop ? 2 : 0]);
  const { at, col, dir } = heads.geometry.attributes; let n = 0;
  for (let i = 0; i < CARS; i++) {
    const c = i ? rivals[i - 1] : me, on = c && c.g.visible; let lit = 0;
    for (let k = 0; k < 2; k++, n++) { if (!on || !works(c, k)) { at.setW(n, 0); continue; } lit++; const p = lampAt(c, k); at.setXYZW(n, p.x, p.y, p.z, 2.2); col.setXYZ(n, 1, .9, .7); F.set(1, 0, 0).applyQuaternion(c.g.quaternion); dir.setXYZ(n, F.x, F.y, F.z); }
    if (!i) continue; if (!lit || c.p[1] > 1.2 || F.y < -.5 || F.y > .5) { pool.setMatrixAt(i, NONE); continue; }
    const s = lit / 2, a = Math.atan2(F.z, F.x); M.makeRotationY(-a).scale(Q.set(.7 + .3 * s, 1, .5 + .5 * s)); pool.setMatrixAt(i, M.setPosition(c.g.position.x + F.x * c.s.half[0], .03, c.g.position.z + F.z * c.s.half[0]));
  }
  if (!fixed.seen) { pool.setMatrixAt(0, NONE); fixed.seen = true; } at.needsUpdate = col.needsUpdate = dir.needsUpdate = pool.instanceMatrix.needsUpdate = true;
}
