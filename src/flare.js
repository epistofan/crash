/* Ореол стоп-сигналов: белая сердцевина, красное сияние, полоса и лучи, как блик в объективе. Все фонари за один draw call */
import * as THREE from 'three';
import { STOP as S, NIGHT } from './config.js';
import { LOOK } from './city.js';
import { latticeAt } from './lattice.js';
import { LAMPS } from './tail.js';
import { min, exp } from './math.js';

const N = 40, at = new Float32Array(N * 4), dir = new Float32Array(N * 3), box = new Float32Array(N * 2); let n = 0, mesh;
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  // m - метры от середины фонаря. Вдали ореол тает медленнее, чем машина, спереди его не видно. Глубина берётся ближе к камере, чтобы кузов не резал картинку
  vertexShader: `attribute vec4 at;attribute vec3 dir;attribute vec2 box;varying vec2 m;varying vec3 q;void main(){
vec4 v=viewMatrix*vec4(at.xyz,1.);float d=length(v.xyz),face=dot(normalize(cameraPosition-at.xyz),dir),k=pow(max(1.,d/${S.far.toFixed(1)}),.65);
q=vec3(box*vec2(max(.15,face),1.)/k,at.w*smoothstep(-.05,.5,face)*(1.-smoothstep(110.,190.,d)));
m=position.xy*vec2(${(S.size * 2).toFixed(2)},${S.size.toFixed(2)});v.xy+=m*k;gl_Position=projectionMatrix*v;vec4 z=projectionMatrix*vec4(v.xy,min(v.z+${S.near.toFixed(2)},-.3),1.);gl_Position.z=z.z/z.w*gl_Position.w;}`,
  fragmentShader: `varying vec2 m;varying vec3 q;void main(){
vec2 e=max(abs(m)-q.xy*.75,0.),R=vec2(${S.size.toFixed(2)},${(S.size / 2).toFixed(2)}),w=abs(m)/R;float r=length(e)/R.y,edge=max(0.,1.-r);
float core=exp(-r*r*70.),halo=edge*edge*edge*.75,line=exp(-max(0.,abs(m.y)-min(q.y,.06)*.75)*${(26 / S.size * 2).toFixed(1)})*pow(max(0.,1.-w.x),2.2)*.9;
vec2 x=abs(vec2(m.x+m.y,m.x-m.y))*.7071;float rays=(exp(-x.x*34.)+exp(-x.y*34.))*edge*edge*.4,ring=smoothstep(.07,0.,abs(length(m)/R.y-.72))*.10;
float red=(halo+line+rays+ring)*q.z,hot=core*q.z;gl_FragColor=vec4(vec3(1.,.07,.035)*red+vec3(1.,.48,.28)*hot,min(1.,red*.85+hot*.85));}`,
});
export function initFlares(scene) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), a = (name, arr, k) => g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage));
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); a('at', at, 4); a('dir', dir, 3); a('box', box, 2); g.instanceCount = 0;
  mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);
}
export function clearFlares() { n = 0; }
const P = new THREE.Vector3(), X = new THREE.Vector3();
/* c.stop - насколько горят 0..1, c.flash - вспышка в момент нажатия; c.g уже стоит на месте */
export function lightTail(c, dt) {
  const on = c.braking ? 1 : 0; if (on && !(c.stop > .15)) c.flash = 1; c.stop = (c.stop || 0) + (on - (c.stop || 0)) * (1 - exp(-(on ? S.rise : S.fall) * dt)); if (c.stop < .01) c.stop = 0; c.flash = (c.flash || 0) * exp(-S.calm * dt);
  c.mats.u.uStop.value = LOOK.night && c.driver ? Math.max(c.stop, NIGHT.tail) : c.stop; if (!c.stop) return;
  X.set(-1, 0, 0).applyQuaternion(c.g.quaternion);
  for (const [x, y, z, w, h, part] of LAMPS[c.kind]) for (const k of [-1, 1]) {
    if (n >= N || part !== undefined && c.broken >> part & 1) continue; const b = c.bent || c.soft ? latticeAt(c.s, c.d, x, y, k * z) : null;
    P.set(x, y, k * z); if (b) { P.x += b[0]; P.y += b[1]; P.z += b[2]; } P.applyMatrix4(c.g.matrix);
    P.toArray(at, n * 4); at[n * 4 + 3] = min(1.6, c.stop * (1 + S.flash * c.flash)) / Math.sqrt(LAMPS[c.kind].length); X.toArray(dir, n * 3); box[n * 2] = w; box[n * 2 + 1] = h; n++;
  }
}
export function showFlares() { mesh.visible = n > 0; const g = mesh.geometry; g.instanceCount = n; for (const k of ['at', 'dir', 'box']) g.attributes[k].needsUpdate = true; }
