/* Дым из заводских труб и пар из градирен: клубы-двадцатигранники, летят в шейдере, процессор не трогают */
import * as THREE from 'three';
import { THINGS } from './city.js';

const PUFFS = 12, FROM = { stack: h => [h + .5, 1, 0], cooler: () => [44, 4.6, 1] };                              // откуда, во сколько раз крупнее, пар ли
export function buildSmoke(town) {
  const from = THINGS.filter(t => FROM[t[0]]); if (!from.length) return;
  const n = from.length * PUFFS, geo = new THREE.IcosahedronGeometry(1, 0), a = new Float32Array(n * 4), b = new Float32Array(n * 3), t0 = performance.now(), uT = { value: 0 };
  from.forEach(([kind, x, z, , par], j) => { const [y, k, steam] = FROM[kind](par); for (let i = 0; i < PUFFS; i++) { a.set([x, y, z, i / PUFFS + j * .37], (j * PUFFS + i) * 4); b.set([k, steam, i * 2.4 + j], (j * PUFFS + i) * 3); } });
  geo.setAttribute('puff', new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute('kind', new THREE.InstancedBufferAttribute(b, 3));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: .62, depthWrite: false });
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.vertexShader = 'uniform float uT;attribute vec4 puff;attribute vec3 kind;varying float vSteam;\n' + s.vertexShader.replace('#include <begin_vertex>', `float p=fract(uT*.045+puff.w),k=kind.x,q=kind.z;vSteam=kind.y;
vec3 transformed=position*k*(.9+p*mix(3.4,1.1,kind.y))*min(1.,(1.-p)*3.)*min(1.,p*12.+.35);
transformed+=puff.xyz+vec3(pow(p,1.4)*22.+sin(q)*k*(.25+p),p*(20.+k*2.)*(1.25-p*.4),cos(q)*k*(.25+p)+p*5.);`);
    s.fragmentShader = 'varying float vSteam;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.42,.39,.36),vec3(.92),vSteam);');
  };
  const m = new THREE.InstancedMesh(geo, mat, n), one = new THREE.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, one);
  m.frustumCulled = false; m.renderOrder = 3; m.onBeforeRender = () => { uT.value = (performance.now() - t0) / 1000; }; town.add(m);
}
