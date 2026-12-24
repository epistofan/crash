/* Картинка площадки: небо, свет, асфальт, препятствия. Перенесено из proto/index.html */
import * as THREE from 'three';
import { sin, cos } from './math.js';
import { YARD, BLOCKS } from './city.js';

const rnd = (a, b) => a + Math.random() * (b - a), FX = YARD.x, FZ = YARD.z;
function canvasTex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; }
const grit = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,240,215,${a})`; g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 4), rnd(1, 4)); } };

export function buildScene(scene, renderer) {
  scene.fog = new THREE.Fog(0xcfc5b1, 60, 210);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(vec3(.62,.56,.45),vec3(.25,.37,.47),smoothstep(0.,.55,h));c+=vec3(1.,.62,.3)*pow(max(dot(n,normalize(vec3(-.5,.42,-.6))),0.),24.)*.8;float b=sin(n.x*9.+n.z*5.+sin(n.z*7.))*.5+.5;c=mix(c,vec3(.72,.66,.56),b*smoothstep(.06,.3,h)*(1.-smoothstep(.3,.7,h))*.35);if(h<0.)c=mix(c,vec3(.2,.18,.16),min(1.,-h*6.));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  scene.add(sky);
  { const s = new THREE.Scene(); s.add(sky.clone()); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02, .1, 400).texture; scene.environmentIntensity = .9; }
  scene.add(new THREE.HemisphereLight(0xe8dfcc, 0x5a4c3e, .7));
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 }); scene.add(sun, sun.target);

  {
    const px = 16, tex = canvasTex(FX * 2 * px, FZ * 2 * px, (g, w, h) => {
      const X = x => (x + FX) * px, Z = z => (z + FZ) * px;
      g.fillStyle = '#6b645a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '40,34,30' : '150,138,120'},.10)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(30, 190), rnd(20, 120), rnd(0, 3), 0, 7); g.fill(); }
      grit(g, w, h, 26000, .04);
      g.strokeStyle = 'rgba(30,24,20,.55)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { let x = Math.random() * w, y = Math.random() * h, a = rnd(0, 6); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += rnd(-.6, .6); x += cos(a) * 14; y += sin(a) * 14; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = '#e3b53a'; g.lineWidth = 4; g.strokeRect(X(-36), Z(-3.4), 69 * px, 6.8 * px);
      g.fillStyle = '#e3b53a'; g.font = '44px "Russo One",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let m = 10; m <= 60; m += 10) { g.save(); g.translate(X(33 - m), Z(-4.8)); g.fillText(m + ' м', 0, 0); g.restore(); g.fillRect(X(33 - m) - 2, Z(-3.4), 4, 1.2 * px); g.fillRect(X(33 - m) - 2, Z(2.2), 4, 1.2 * px); }
      for (let i = 0; i < 9; i++) { g.save(); g.translate(X(33 - 6.5 + i * .7), Z(0)); g.fillStyle = i & 1 ? '#231a16' : '#e3b53a'; g.fillRect(0, -3.2 * px, .7 * px, 6.4 * px); g.restore(); }
      g.strokeStyle = '#f6ecd6'; g.lineWidth = 5; for (const x of [-41, -48]) for (const z of [-2.75, 0, 2.75]) { g.beginPath(); g.moveTo(X(x - 1.6), Z(z - 1.2)); g.lineTo(X(x), Z(z - 1.2)); g.lineTo(X(x), Z(z + 1.2)); g.lineTo(X(x - 1.6), Z(z + 1.2)); g.stroke(); }
      for (let a = 0; a < 2; a++) for (let b = 0; b < 12; b++) { g.fillStyle = (a + b) & 1 ? '#f6ecd6' : '#231a16'; g.fillRect(X(-39.6 + a * .7), Z(-4.2 + b * .7), .7 * px, .7 * px); }
      g.strokeStyle = 'rgba(246,236,214,.75)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) g.strokeRect(X(-14 + i * 3), Z(-34), 3 * px, 6 * px);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FX * 2, FZ * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x8d7f68, roughness: 1 })); o.rotation.x = -Math.PI / 2; o.position.y = -.06; scene.add(o);
  }
  const concrete = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#a59b8b'; g.fillRect(0, 0, w, h); grit(g, w, h, 5000, .08); g.fillStyle = 'rgba(40,30,24,.35)'; for (let i = 0; i < 9; i++) g.fillRect(i * 64, 0, 2, h); for (let i = 0; i < 16; i++) { const x = Math.random() * w; g.fillStyle = 'rgba(60,45,35,.16)'; g.fillRect(x, 0, rnd(4, 14), rnd(60, 250)); } });
  const hazard = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#efe4cb'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6281c'; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * 96, h); g.lineTo(i * 96 + 48, h); g.lineTo(i * 96 + 176, 0); g.lineTo(i * 96 + 128, 0); g.fill(); } grit(g, w, h, 5000, .1); });
  const matC = new THREE.MeshStandardMaterial({ map: concrete, roughness: .92 }), matH = new THREE.MeshStandardMaterial({ map: hazard, roughness: .85 }), matW = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: .85 });
  const MATS = { hazardEnds: [matH, matH, matC, matC, matC, matC], hazard: matH, wood: matW, concrete: matC };
  for (const [t, cx, cz, hx, hz, a, y0, ya, yb, mat] of BLOCKS) {
    let geo;
    if (t === 'cyl') geo = new THREE.CylinderGeometry(hx, hx, yb - y0, 20).translate(0, (yb + y0) / 2, 0);
    else if (t === 'box') geo = new THREE.BoxGeometry(hx * 2, yb - y0, hz * 2).translate(0, (yb + y0) / 2, 0);
    else { const s = new THREE.Shape([new THREE.Vector2(-hx, 0), new THREE.Vector2(hx, 0), new THREE.Vector2(hx, yb)]); geo = new THREE.ExtrudeGeometry(s, { depth: hz * 2, bevelEnabled: false }).translate(0, 0, -hz); }
    const m = new THREE.Mesh(geo, MATS[mat]); m.position.set(cx, 0, cz); m.rotation.y = -a; m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  { const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ color: 0x7d7568, roughness: 1 }), im = new THREE.InstancedMesh(g, m, 46), o = new THREE.Object3D();   // цеха за забором
    for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + rnd(-.05, .05), r = rnd(100, 135), h = rnd(8, 30); o.position.set(cos(a) * r * 1.2, h / 2, sin(a) * r); o.scale.set(rnd(10, 26), h, rnd(10, 26)); o.rotation.y = -a; o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(.07, rnd(.08, .22), rnd(.3, .48))); } scene.add(im); }
  /* небо и тень ездят за камерой и машиной */
  return (eye, aim) => { sun.target.position.copy(aim); sun.position.set(aim.x - 28, aim.y + 38, aim.z - 34); sky.position.copy(eye); };
}
