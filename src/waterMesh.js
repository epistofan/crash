/* Речка и пруд: дно с берегами, прозрачная рябь сверху, камыш. В земле под водой шейдер вырезает дыру (holes) */
import * as THREE from 'three';
import { waters, bed, LEVEL } from './water.js';
import { PATCHES, BLOCKS } from './city.js';
import { cos, sin, hypot, ceil, max, min, abs } from './math.js';

const f = v => { const s = v.toFixed(4); return s.includes('.') ? s : s + '.'; }, C = h => new THREE.Color(h), SAND = C(0x7d6a48), MUD = C(0x574733), DEEP = C(0x1f2a24), REED = [C(0x6f8a3a), C(0x85994a), C(0x5a7434)], CAT = C(0x5a3a22);
/* кусок шейдера земли: внутри участков воды ничего не рисуем; w - точка на земле, м */
const cut = (w, when = '') => `{vec2 p=w-vec2(${f(w.x)},${f(w.z)});` + (w.hz ? `if(${when}abs(p.x*${f(w.cs)}+p.y*${f(w.sn)})<${f(w.hx)}&&abs(p.y*${f(w.cs)}-p.x*${f(w.sn)})<${f(w.hz)})discard;}` : `if(${when}dot(p,p)<${f(w.hx * w.hx)})discard;}`);
export const holes = () => waters(PATCHES).map(w => cut(w)).join('');
const at = (w, u, v) => [w.x + u * w.cs - v * w.sn, w.z + u * w.sn + v * w.cs];
export function buildWater(scene) {
  const list = waters(PATCHES); if (!list.length) return;
  const pos = [], nor = [], col = [], idx = [], top = [], ti = [], which = [], reed = [], rc = [], c = new THREE.Color(), H = (x, z) => bed(x, z, list);
  const point = ([x, z]) => { const y = H(x, z), e = .1, a = (H(x + e, z) - H(x - e, z)) / (2 * e), b = (H(x, z + e) - H(x, z - e)) / (2 * e), l = hypot(a, 1, b); pos.push(x, y < 0 ? y - .05 : -.075, z); nor.push(-a / l, 1 / l, -b / l); if (y > -.6) c.lerpColors(SAND, MUD, -y / .6); else c.lerpColors(MUD, DEEP, min(1, (-y - .6) / 1.8)); const k = .92 + .16 * abs(sin(x * 1.7 + z * 2.3)); col.push(c.r * k, c.g * k, c.b * k); return pos.length / 3 - 1; };
  let nth = 0; const skin = ([x, z]) => { which.push(nth); return top.push(x, LEVEL, z) / 3 - 1; };
  const grid = (n, m, P, ids, put) => { const I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) I.push(put(P(i / n, j / m))); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = I[i * (m + 1) + j], b = I[(i + 1) * (m + 1) + j], d = I[i * (m + 1) + j + 1], e = I[(i + 1) * (m + 1) + j + 1]; ids.push(a, d, e, a, e, b); } };
  for (const w of list) {                      // дно на ладонь заходит под землю, чтобы у кромки не было щели
    const P = w.hz ? (s, t) => at(w, (s * 2 - 1) * (w.hx + .1), (t * 2 - 1) * (w.hz + .1)) : (s, t) => { const q = -s * Math.PI * 2, r = t * w.hx * 1.012; return [w.x + cos(q) * r, w.z + sin(q) * r]; };
    grid(w.hz ? max(4, ceil(w.hx * 2 / 2.5)) : 40, ceil((w.hz ? w.hz * 2 : w.hx) / .7), P, idx, point); if (w.hz) grid(1, 1, (s, t) => at(w, (s * 2 - 1) * w.hx, (t * 2 - 1) * w.hz), ti, skin); else grid(40, 1, P, ti, skin); nth++;
  }
  /* камыш у кромки, где не мешает мост */
  const rnd = (a, b) => a + Math.random() * (b - a), blade = (x, z, h, r, q, col, lean) => { const dx = cos(q) * r, dz = sin(q) * r, y0 = H(x, z) - .1; reed.push(x - dx, y0, z - dz, x + dx, y0, z + dz, x + lean * dz * 12, y0 + h, z - lean * dx * 12); for (let i = 0; i < 3; i++) rc.push(col.r, col.g, col.b); };
  const clump = (x, z) => { if (H(x, z) > -.12 || BLOCKS.some(b => abs(b[1] - x) < b[3] + b[4] + 2 && abs(b[2] - z) < b[3] + b[4] + 2 && b[9] === 'wood')) return; for (let i = 0; i < 9; i++) { const X = x + rnd(-.7, .7), Z = z + rnd(-.7, .7), h = rnd(1.1, 1.9); blade(X, Z, h, .035, rnd(0, 3.14), REED[i % 3], rnd(-.6, .6)); if (i % 4 === 0) for (const q of [0, 1.57]) { const y = H(X, Z) + h * .82; reed.push(X - cos(q) * .05, y, Z - sin(q) * .05, X + cos(q) * .05, y, Z + sin(q) * .05, X, y + .42, Z); for (let k = 0; k < 3; k++) rc.push(CAT.r, CAT.g, CAT.b); } } };
  for (const w of list) if (w.hz) { for (let u = -w.hx + 2; u < w.hx; u += rnd(3, 8)) { const s = Math.random() < .5 ? 1 : -1; clump(...at(w, u, s * (w.hz - w.W * .3))); } } else for (let q = 0; q < 6.28; q += rnd(.12, .4)) clump(w.x + cos(q) * (w.hx - w.W * .3), w.z + sin(q) * (w.hx - w.W * .3));
  const geo = (p, n, i, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (k) g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); if (i) g.setIndex(i); return g; }, add = m => { m.matrixAutoUpdate = false; scene.add(m); return m; };
  add(new THREE.Mesh(geo(pos, nor, idx, col), new THREE.MeshLambertMaterial({ vertexColors: true }))).receiveShadow = true;
  if (reed.length) add(new THREE.Mesh(geo(reed, reed.map((_, i) => i % 3 === 1 ? 1 : 0), null, rc), Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { onBeforeCompile: s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); } })));           // стебель освещён с обеих сторон одинаково
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: 0x35525a, roughness: .16, metalness: .1, envMapIntensity: 1.1, transparent: true, opacity: .74, depthWrite: false });
  const once = list.slice(0, -1).map((w, i) => cut(w, `vK>${i}.5&&`)).join(''); mat.customProgramCacheKey = () => 'water' + once;                      // где участки перекрылись, воду рисует только первый
  mat.onBeforeCompile = s => {                 // рябь: бегущие волны качают нормаль
    s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;attribute float k;varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;vK=k;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;varying float vK;uniform float uT;').replace('#include <map_fragment>', 'vec2 w=vW;' + once).replace('#include <normal_fragment_maps>', 'vec2 r=vec2(cos(vW.x*1.9+vW.y*.7+uT*1.3)+.7*cos(vW.x*3.7-vW.y*2.1-uT*1.9),cos(vW.y*2.3-vW.x*.6+uT*1.1)+.7*cos(vW.y*4.1+vW.x*2.6+uT*2.2))*.05;normal=normalize((viewMatrix*vec4(-r.x,1.,-r.y,0.)).xyz);');
  };
  const lake = geo(top, top.map((_, i) => i % 3 === 1 ? 1 : 0), ti); lake.setAttribute('k', new THREE.Float32BufferAttribute(which, 1)); const m = add(new THREE.Mesh(lake, mat)); m.receiveShadow = true; m.renderOrder = 2; m.onBeforeRender = () => { time.value = performance.now() / 1000 % 6000; };
}
