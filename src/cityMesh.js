/* Картинка района: небо и свет из proto/index.html, город слит в куски 96×96 м: чего не видно, то не рисуется */
import * as THREE from 'three';
import { sin, cos, abs, max, floor, hypot, atan2 } from './math.js';
import { panelHouse } from './houses.js';
import { MODELS } from './models.js';
import { holes, buildWater } from './waterMesh.js';
import { buildSmoke } from './smokeMesh.js';
import { drawThing, drawArrow, drawTree } from './things.js';
import { plantTree, NEW } from './trees.js';
import { NIGHT } from './config.js';
import { BLOCKS, DECOR, HOUSES, PROPS, THINGS, TREES, SIGNS, ARROWS, PATCHES, LOOK, ROADS, NODES, LINKS, GRID, START_ROAD, CRASH, EDGE } from './city.js';

const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; }
const grit = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,240,215,${a})`; g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 4), rnd(1, 4)); } };

/* ---- материалы: цвет в вершинах, рисунок стен считает шейдер, текстур нет ---- */
const PLAIN = 0, WINDOWS = 1, HAZARD = 2, RIBS = 3, MASONRY = 4, BIRCH = 5, GLOW = 6;              // MASONRY - окна в светлых рамах, а между ними кладка
const MATS = {
  ruin: [0x86604f, PLAIN], brick: [0x8a6051, WINDOWS], plaster: [0xb9a688, WINDOWS], ochre: [0xa98f63, WINDOWS], grey: [0x87837a, WINDOWS], green: [0x727965, WINDOWS], rust: [0x775143, WINDOWS],
  lime: [0xd8d3c4, PLAIN], redbrick: [0x9b5b43, PLAIN], brickwork: [0x9c3d2a, MASONRY], whitebrick: [0xf4f1ea, MASONRY], slate: [0x6b6f73, RIBS], tin: [0xa4aaa9, RIBS], gate: [0x5a4230, RIBS],
  trim: [0x5c5248, PLAIN], steel: [0x4c4a48, PLAIN], concrete: [0xa59b8b, PLAIN], stone: [0x8e8a80, PLAIN], sand: [0xa8875a, PLAIN], dust: [0xcfae74, PLAIN], earth: [0x6e5338, PLAIN], coal: [0x2e2c2c, PLAIN], slag: [0x6f665e, PLAIN], bark: [0x4d3a2a, PLAIN], leaf: [0x5d6b3a, PLAIN], leafDry: [0x8a7136, PLAIN], crane: [0xd29a2c, PLAIN],
  wood: [0x9c6b3f, RIBS], fence: [0x7d6a4a, RIBS], garage: [0x9a8f7e, RIBS], kiosk: [0x4f7a78, RIBS], boxRed: [0x9c3f2c, RIBS], boxBlue: [0x3f6272, RIBS], boxGreen: [0x5c6e47, RIBS], hazard: [0xefe4cb, HAZARD],
};
/* f: по стене в клетках окон или в метрах, вверх так же, рисунок, высота над землёй */
function paintWalls(mat) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 f;varying vec4 vF;varying vec3 vUpN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=f;vUpN=normal;');
    s.fragmentShader = 'varying vec4 vF;varying vec3 vUpN;float rnd2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 w=max(fwidth(vF.xy),vec2(1e-4)),c=fract(vF.xy),i=floor(vF.xy);float k=vF.z;
  if(k>5.5){
#ifdef NIGHT
    totalEmissiveRadiance+=diffuseColor.rgb*1.15;
#endif
  }
  else if(k>4.5){vec2 q=vec2(vF.x*4.,vF.y*7.),e=max(fwidth(q),vec2(1e-4)),m=fract(q);vec2 id=floor(q);float h=rnd2(vec2(mod(id.x,4.),id.y));     // берёзовая кора: чёрточки, внизу гуще
    float d=step(.45+.3*smoothstep(0.,1.2,vF.w),h)*band(m.x,.08,.5+.42*h,min(.3,e.x))*band(m.y,.3,.62,min(.3,e.y));diffuseColor.rgb*=mix(1.,.12,mix(d,.14,smoothstep(.3,.9,max(e.x,e.y))));}
  else if(k>3.5&&vF.w<900.){vec2 q=vec2(vF.x*8.,vF.y*20.);float n=floor(q.y);q.x+=.5*mod(n,2.);vec2 e=max(fwidth(q),vec2(1e-4)),m=fract(q);
    float see=1.-smoothstep(.35,.9,max(e.x,e.y)),j=1.-band(m.x,.04,.96,min(.3,e.x))*band(m.y,.09,.91,min(.3,e.y));
    float pale=smoothstep(.3,.7,diffuseColor.g);                                  // у белого кирпича разнобой слабее, а шов серый и светлее
    diffuseColor.rgb*=mix(1.,mix(.8+.4*rnd2(vec2(floor(q.x),n)),.9+.14*rnd2(vec2(floor(q.x),n)),pale),see);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.4,.33,.27),vec3(.42,.41,.38),pale),j*.55*see+.06*(1.-see));}
  if(k>4.5){}
  else if(k>2.5&&k<3.5){float r=band(fract(vF.x*2.),.06,.94,min(.4,w.x*2.));diffuseColor.rgb*=mix(.74,1.,mix(r,.88,smoothstep(.2,.6,w.x*2.)));}
  else if(k>1.5&&k<2.5){float d=fract((vF.x+vF.y)*.55);float e=min(.3,(w.x+w.y)*.55);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.022,.012),band(d,.25,.75,e));}
  else if(k>.5&&vF.w<900.){float h=rnd2(i),lo=step(vF.y,1.);float a=band(c.x,mix(.27,.14,lo),mix(.73,.86,lo),w.x)*band(c.y,mix(.3,.12,lo),mix(.8,.74,lo),w.y);
    vec3 g=h>.93?vec3(.34,.2,.1):h>.86?vec3(.55,.42,.2):mix(vec3(.03,.036,.042),vec3(.09,.11,.12),h);
    if(k>3.5){vec2 A=vec2(mix(.27,.14,lo),mix(.3,.12,lo)),B=vec2(mix(.73,.86,lo),mix(.8,.74,lo)),M=vec2(.5,mix(A.y,B.y,.68));      // светлая рама: коробка, стойка и форточки
      float pane=(band(c.x,A.x+.035,M.x-.015,w.x)+band(c.x,M.x+.015,B.x-.035,w.x))*(band(c.y,A.y+.035,M.y-.015,w.y)+band(c.y,M.y+.015,B.y-.035,w.y));
      g=mix(vec3(.72,.69,.61),g,mix(pane,.72,smoothstep(.04,.16,max(w.x,w.y))));}
    a=mix(a,.24,smoothstep(.35,.9,max(w.x,w.y)));diffuseColor.rgb=mix(diffuseColor.rgb*(.94+.06*step(.5,rnd2(i.yy))),g,a);
#ifdef NIGHT
    totalEmissiveRadiance+=vec3(1.,.66,.3)*a*step(.72,h)*(.35+.5*fract(h*37.));
#endif
  }
  diffuseColor.rgb*=mix(.66,1.,smoothstep(0.,2.2,vF.w)); }`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(.17,.155,.135),vec3(.30,.32,.33),vUpN.y*.5+.5);');
  };
  return mat;
}
/* ---- сборка геометрии ---- */
const COL = new THREE.Color();
/* массив, который растёт сам: город копит до миллиона чисел */
function store(Type, size) { let a = new Type(size), n = 0; return { add(...v) { if (n + v.length > a.length) { const b = new Type(a.length * 2); b.set(a); a = b; } for (const x of v) a[n++] = x; }, get length() { return n; }, get data() { return a.slice(0, n); } }; }
/* копит вершины и грани. Слой 1 - мелочь (рамы, швы): рисуется, но в карту теней не идёт. Слой 2 - мелочь моделей: видна только вблизи */
function pen() {
  const p = store(Float32Array, 6000), n = store(Int8Array, 8000), c = store(Uint8Array, 8000), f = store(Float32Array, 8000), index = [store(Uint32Array, 4000), store(Uint32Array, 4000), store(Uint32Array, 4000)];
  const vertex = (q, x, y, z, col, F) => { p.add(q[0], q[1], q[2]); n.add(x * 127, y * 127, z * 127, 0); c.add(col.r * 255 + .5, col.g * 255 + .5, col.b * 255 + .5, 255); f.add(F[0], F[1], F[2], F[3]); return p.length / 3 - 1; };
  const flat = (v, F, col, layer = 0) => {     // выпуклая грань с одной нормалью
    const [a, b, d] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1;
    const i = v.map((q, k) => vertex(q, x / l, y / l, z / l, col, F[k])); for (let k = 2; k < i.length; k++) index[layer].add(i[0], i[k - 1], i[k]);
  };
  return {
    vertex, flat, index, tri(a, b, d, fa, fb, fd, col) { flat([a, b, d], [fa, fb, fd], col); }, quad(a, b, d, e, F, col) { flat([a, b, d, e], F, col); },
    geo() {
      const g = new THREE.BufferGeometry(), set = (k, a, size, norm) => g.setAttribute(k, new THREE.BufferAttribute(a, size, norm)), [n0, n1, n2] = index.map(e => e.length), all = new Uint32Array(n0 + n1 + n2);
      set('position', p.data, 3); set('normal', n.data, 4, true); set('color', c.data, 4, true); set('f', f.data, 4);
      all.set(index[0].data); all.set(index[1].data, n0); all.set(index[2].data, n0 + n1); g.setIndex(new THREE.BufferAttribute(p.length / 3 < 65536 ? new Uint16Array(all) : all, 1)); g.userData.solid = n0; g.userData.near = n0 + n1; return g;
    },
  };
}
const FLOOR = 3.2;                             // этаж и шаг окон, м
function shape(P, [t, cx, cz, hx, hz, a, y0, ya, yb, mat], id) {
  const [hex, kind] = MATS[mat], glazed = kind === WINDOWS || kind === MASONRY, cs = cos(a), sn = sin(a), at = (u, y, v) => [cx + u * cs - v * sn, y, cz + u * sn + v * cs], tone = 1 + ((id * 37) % 17 - 8) * .012, col = COL.set(hex).multiplyScalar(tone).clone(), top = glazed ? new THREE.Color(0x5a524a) : col;
  const flat = [0, 0, PLAIN, 999], F4 = [flat, flat, flat, flat];
  if (t === 'cyl' || t === 'cone') {
    const N = t === 'cone' ? 7 : hx < .5 ? 6 : 16, r1 = t === 'cone' ? 0 : hx, yb0 = t === 'cone' ? y0 : y0, len = 6.283 * hx;
    for (let i = 0; i < N; i++) {
      const q = i / N * Math.PI * 2, w = (i + 1) / N * Math.PI * 2, A = at(cos(w) * hx, yb0, sin(w) * hx), B = at(cos(q) * hx, yb0, sin(q) * hx), C = at(cos(q) * r1, yb, sin(q) * r1), D = at(cos(w) * r1, yb, sin(w) * r1), h = [yb0, yb], fu = [w, q].map(e => e / 6.283 * len);
      P.quad(A, B, C, D, [[fu[0], h[0], kind, h[0]], [fu[1], h[0], kind, h[0]], [fu[1], h[1], kind, h[1]], [fu[0], h[1], kind, h[1]]], col); if (r1) P.tri(at(0, yb, 0), D, C, flat, flat, flat, col);
    }
    return;
  }
  const wall = (u0, v0, u1, v1, h0, h1) => {   // стена от (u0, v0) до (u1, v1), наружу смотрит вправо по ходу
    const L = hypot(u1 - u0, v1 - v0), w = glazed, n = w ? max(1, Math.round(L / FLOOR)) : L, s = w ? (id * 7) % 90 : 0, k = w ? FLOOR : 1, y = w ? 0 : y0;
    P.quad(at(u0, y0, v0), at(u1, y0, v1), at(u1, h1, v1), at(u0, h0, v0), [[s, (y0 - y) / k, kind, y0], [s + n, (y0 - y) / k, kind, y0], [s + n, (h1 - y) / k, kind, h1], [s, (h0 - y) / k, kind, h0]], col);
  };
  const l = t === 'wedge' ? ya : yb, r = yb;
  wall(-hx, hz, hx, hz, l, r); wall(hx, -hz, -hx, -hz, r, l); wall(hx, hz, hx, -hz, r, r); if (l > y0) wall(-hx, -hz, -hx, hz, l, l);
  const tk = glazed ? PLAIN : kind; P.quad(at(-hx, l, hz), at(hx, r, hz), at(hx, r, -hz), at(-hx, l, -hz), [[-hx, hz, tk, 999], [hx, hz, tk, 999], [hx, -hz, tk, 999], [-hx, -hz, tk, 999]], top);
  if (y0 > .5) P.quad(at(-hx, y0, -hz), at(hx, y0, -hz), at(hx, y0, hz), at(-hx, y0, hz), F4, col);
}
const PALETTE = new Map(), linear = c => { const k = typeof c === 'number' ? c : c.join(); if (!PALETTE.has(k)) PALETTE.set(k, typeof c === 'number' ? new THREE.Color(c) : new THREE.Color().setRGB(...c, THREE.SRGBColorSpace)); return PALETTE.get(k); };
/* есть ли у стены столб, сосед или что-то высокое: там балкон и козырёк не ставим */
const busy = (x, z) => BLOCKS.some(([t, cx, cz, hx, hz, a, , , yb]) => t === 'cyl' ? hx < .5 && hypot(x - cx, z - cz) < 1.1 : yb > 2.4 && abs(x - cx) < hx + hz && abs(z - cz) < hx + hz && abs((x - cx) * cos(a) + (z - cz) * sin(a)) < hx && abs((z - cz) * cos(a) - (x - cx) * sin(a)) < hz);
const CURTAIN = .62, AMBER = [1, .7, .36];       // ночью у окон со шторами горит свет
function drawHouse(P, h) { panelHouse(h, (v, col, layer) => { const on = LOOK.night && col[0] === CURTAIN && col[1] === .54; P.flat(v, v.map(q => [0, 0, on ? GLOW : PLAIN, q[1]]), linear(on ? AMBER : col), layer); }, busy); }
/* модель целиком: поворот a, растяжение k вдоль фасада, up - насколько поднять, меньше нуля - утопить в землю */
function drawModel(P, [name, x, z, a, k, up]) {
  const m = MODELS[name], cs = cos(a), sn = sin(a), cols = m.colors.map(linear), N = new THREE.Vector3(); let first = 0;
  for (let i = 0; i < m.v; i++) {
    const u = m.pos[i * 3] / 1000 * k, y = m.pos[i * 3 + 1] / 1000 + up, v = m.pos[i * 3 + 2] / 1000; N.set(m.nor[i * 3] / k, m.nor[i * 3 + 1], m.nor[i * 3 + 2]).normalize();
    const id = P.vertex([x + u * cs - v * sn, y, z + u * sn + v * cs], N.x * cs - N.z * sn, N.y, N.x * sn + N.z * cs, cols[m.col[i]], [0, 0, PLAIN, y]); if (!i) first = id;
  }
  const side = (p, q) => hypot(m.pos[p * 3] - m.pos[q * 3], m.pos[p * 3 + 1] - m.pos[q * 3 + 1], m.pos[p * 3 + 2] - m.pos[q * 3 + 2]) / 1000;
  for (let i = 0; i < m.i; i += 3) {
    const [p, q, r] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], e = [side(p, q), side(q, r), side(r, p)], h = (e[0] + e[1] + e[2]) / 2, thin = 2 * Math.sqrt(max(0, h * (h - e[0]) * (h - e[1]) * (h - e[2]))) / max(...e);      // высота треугольника: рейки, рамы, перила
    P.index[thin < .13 ? 2 : 0].add(p + first, q + first, r + first);
  }
}
const BARE = ['lamp', 'lights', 'sign', 'booth', 'bench', 'picket', 'toilet', 'stall', 'tray', 'crates', 'barrel', 'arrow'];         // у них своя картинка
function buildBlocks(scene) {
  const parts = new Map(), CHUNK = 96, mat = paintWalls(new THREE.MeshLambertMaterial({ vertexColors: true })), at = (x, z) => { const k = floor(x / CHUNK) + ',' + floor(z / CHUNK); if (!parts.has(k)) parts.set(k, pen()); return parts.get(k); };
  [...BLOCKS, ...DECOR].forEach((b, id) => { if (b[9] && !BARE.includes(b[9])) shape(at(b[1], b[2]), b, id); });
  for (const h of HOUSES) drawHouse(at(h.x, h.z), h); for (const p of PROPS) drawModel(at(p[1], p[2]), p);
  const plain = P => (v, col, layer) => P.flat(v, v.map(q => [0, 0, col.glow ? GLOW : PLAIN, q[1]]), linear(col), layer), leafy = P => (v, col, layer, u) => P.flat(v, v.map((q, i) => u ? [u[i], q[1], BIRCH, 1 + q[1]] : [0, 0, PLAIN, q[1] * .6]), linear(col), layer);
  THINGS.forEach((t, i) => drawThing(t, plain(at(t[1], t[2])), i + 1)); ARROWS.forEach(t => drawArrow(t, plain(at(t[0], t[1])))); TREES.forEach((t, i) => { const put = leafy(at(t[0], t[1])); if (!t[4] && NEW[t[3]]) plantTree(t, put, i + 1); else drawTree(t, put, i + 1); });
  for (const P of parts.values()) {
    const g = P.geo(), m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
    const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position), FAR = 195, NEAR = 75;                       // дальше всё в тумане, остаются силуэты
    m.onBeforeRender = (r, s, cam) => { const d = box.distanceToPoint(cam.position); if (d > NEAR) g.setDrawRange(0, d > FAR ? g.userData.solid : g.userData.near); }; m.onAfterRender = () => g.setDrawRange(0, Infinity);
    m.onBeforeShadow = () => g.setDrawRange(0, g.userData.solid); m.onAfterShadow = () => g.setDrawRange(0, Infinity);
  }
}
/* ---- земля: один меш, слои с шагом 1 см ---- */
function buildGround(scene) {
  const { village } = LOOK, P = pen(), Z = [0, 0, 0, 0], F = [Z, Z, Z, Z], Y = { lot: -.05, kerb: -.04, road: -.03, rut: -.025, square: -.02, mark: -.008 }, C = h => new THREE.Color(h);
  const poly = (y, col, a, b, c, d) => P.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], F, col);                     // вершины против часовой, если смотреть сверху
  const rect = (x, z, hx, hz, a, y, col) => { const q = (u, v) => [x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a)]; poly(y, col, q(-hx, hz), q(hx, hz), q(hx, -hz), q(-hx, -hz)); };
  const PAVE = C(0x91887a), ROAD = C(0x5a5854), KERB = C(0xb3a996), WHITE = C(0xd9cfba), YELLOW = C(0xcf9f34), INK = C(0x2a221e), DIRT = C(0x857762), TILE = C(0xa79c88), TILE2 = C(0x8d8073), YARD = C(0x7b7568);
  const SOIL = C(village ? 0x8a7355 : 0x6e5138), RUT = C(village ? 0x725c42 : 0x4f3a28), VERGE = C(village ? 0x6c8040 : 0x767a49), FOREST = C(village ? 0x566e36 : 0x5c6a3c), MUD = C(0x5e4a33), DUST = C(0xa98f63), GRAVEL = C(0x7d756a), SLEEPER = C(0x4a3a2c), RAIL = C(0x9aa0a4), disc = (x, z, r, y, col) => { for (let k = 0; k < 16; k += 2) { const q = i => [x + cos(i / 16 * 6.2832) * r, z + sin(i / 16 * 6.2832) * r]; poly(y, col, [x, z], q(k + 2), q(k + 1), q(k)); } };
  rect(0, 0, 450, 450, 0, -.06, FOREST); rect(0, 0, EDGE, EDGE, 0, Y.lot - .006, VERGE);
  for (const [a, b, width, kind] of ROADS) {     // тротуары вдоль асфальта, остальное - трава
    if (village || kind === 'dirt' || kind === 'square') continue; const [ax, az] = NODES[a], [bx, bz] = NODES[b], h = width / 2 + 3; rect((ax + bx) / 2, (az + bz) / 2, hypot(bx - ax, bz - az) / 2, h, atan2(bz - az, bx - ax), Y.lot - .003, PAVE); for (const [x, z] of [NODES[a], NODES[b]]) disc(x, z, h, Y.lot - .003, PAVE);
  }
  rect(-121.5, 0, 52.5, 16, 0, Y.lot, village ? VERGE : PAVE);
  const COVER = { yard: YARD, grass: VERGE, pave: PAVE, tile: TILE, tile2: TILE2, dirt: DIRT, dust: DUST, gravel: GRAVEL, asphalt: C(0x6b6862) };
  PATCHES.forEach(([mat, x, z, hx, hz, a], n) => {                                                             // покрытия из map.json: следующее чуть выше предыдущего, чтобы не мерцали
    const y = Y.lot + (n % 40) * .0002, q = (u, v) => [x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a)];
    if (mat === 'parking') { for (let u = -hx + 1; u <= hx; u += 3) rect(...q(u, 0), .07, hz, a, Y.mark, WHITE); return; }
    if (mat === 'rails') { rect(x, z, hx, hz, a, Y.kerb, GRAVEL); for (let u = -hx + 1; u < hx; u += 1.2) rect(...q(u, 0), .14, 1.35, a, Y.road, SLEEPER); for (const s of [-1, 1]) rect(...q(0, s * .76), hx, .05, a, Y.mark, RAIL); return; }
    if (mat === 'water') { rect(x, z, hx, hz + 1.3, a, y, MUD); return; } if (mat === 'pond') { for (let k = 0; k < 40; k += 2) { const q = i => { const r = hx + 1.2 + .35 * sin(i * 1.9), t = (i % 40) / 40 * 6.2832; return [x + cos(t) * r, z + sin(t) * r]; }; poly(y, MUD, [x, z], q(k + 2), q(k + 1), q(k)); } return; }
    rect(x, z, hx, hz, a, y, COVER[mat]); if (mat === 'yard' && hx > 24 && hz > 18) for (let k = 0; k < 9; k++) rect(...q(rnd(22 - hx, hx - 22), rnd(16 - hz, hz - 16)), rnd(3, 8), rnd(2, 5), a + rnd(0, 3), y + .003, VERGE);        // газоны во дворах
  });
  const { wide, narrow, from, to } = START_ROAD;
  for (const g of [.35, 0]) { const y = g ? Y.kerb : Y.road, col = village ? g ? MUD : SOIL : g ? KERB : ROAD; poly(y, col, [-174, wide + g], [from, wide + g], [from, -wide - g], [-174, -wide - g]); poly(y, col, [from, wide + g], [to, narrow + g], [to, -narrow - g], [from, -wide - g]); }
  const paved = village ? [] : ROADS.filter(r => r[3] !== 'dirt' && r[3] !== 'square').map(([a, b, w]) => [...NODES[a], ...NODES[b], w / 2 + 1.2]), onRoad = (x, z) => paved.some(([ax, az, bx, bz, r]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return hypot(x - ax - dx * t, z - az - dz * t) < r; });
  for (const [a, b, width, kind] of ROADS) {
    const [ax, az] = NODES[a], [bx, bz] = NODES[b], l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, yaw = atan2(uz, ux), mx = (ax + bx) / 2, mz = (az + bz) / 2, h = width / 2, p = t => [ax + ux * t, az + uz * t];
    if (kind === 'square') { rect(mx, mz, l / 2, 2.6, yaw, Y.square, TILE2); continue; }
    if (kind === 'dirt' || village) {
      if (kind === 'start') { for (const s of [-3.7, -1.5, 1.5, 3.7]) for (let t = 32; t < l; t += 3) rect(ax + t, s, 1.6, .4, 0, Y.square, RUT); continue; } rect(mx, mz, l / 2, h - .4, yaw, Y.kerb - .004, SOIL); for (const q of [NODES[a], NODES[b]]) if (village || LINKS[q === NODES[a] ? a : b].every(k => k.width < 12)) disc(...q, h - .4, Y.kerb - .004, SOIL); for (const s of kind ? [-1.1, 1.1] : [-3.6, -1.4, 1.4, 3.6]) for (let t = 0; t < l; t += 3) rect(...p(t + 1.5).map((v, i) => v + (i ? ux : -uz) * s * (1 + sin(t + s) * .1)), 1.6, .42, yaw, Y.rut, RUT); if (kind) for (let t = 2; t < l; t += 2.3) { const c = p(t).map((v, i) => v + (i ? ux : -uz) * rnd(-.3, .3)), hx = rnd(.5, 1.2), hz = rnd(.15, .4); if (!onRoad(...c)) rect(...c, hx, hz, yaw, Y.rut, VERGE); }      // колеи с грунтовки тянутся поверх асфальта, трава на нём не растёт
      continue; }
    // асфальт
    rect(mx, mz, l / 2, h + .35, yaw, Y.kerb, KERB); rect(mx, mz, l / 2, h, yaw, Y.road, ROAD); for (const [x, z] of [NODES[a], NODES[b]]) { disc(x, z, h + .35, Y.kerb, KERB); disc(x, z, h, Y.road, ROAD); }
    for (let t = kind ? 30 : 15; t < l - 14; t += 7) rect(...p(t), 1.5, .09, yaw, Y.mark, kind ? YELLOW : WHITE);
    for (const [k, t] of [[a, 9.5], [b, l - 9.5]]) if (LINKS[k].length > 2 && !(kind && k === a) && abs(ux * uz) < .01) for (let s = -h + .9; s < h - .4; s += 1.3) { const [x, z] = p(t); rect(x - uz * s, z + ux * s, 1.4, .33, yaw, Y.mark, WHITE); }     // зебра
  }
  for (const [x, z] of GRID) { rect(x + 3.1, z, .08, 1.35, 0, Y.mark, WHITE); for (const s of [-1, 1]) rect(x + 2.3, z + s * 1.35, .85, .08, 0, Y.mark, WHITE); }
  for (let i = 0; i < 2; i++) for (let j = -9; j < 9; j++) rect(-152 + i * .8, j * .8 + .4, .4, .4, 0, Y.mark, (i + j) & 1 ? WHITE : INK);
  { const z = CRASH.z, x1 = CRASH.wall - .4, x0 = x1 - 24; for (const s of [-1, 1]) rect((x0 + x1) / 2, z + s * 3.4, 12, .12, 0, Y.mark, YELLOW); for (let i = 0; i < 8; i++) rect(x1 - .4 - i * .75, z, .375, 3.2, 0, Y.mark, i & 1 ? INK : YELLOW); }
  const tex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,80,70' : '255,250,240'},.13)`; g.beginPath(); g.ellipse(rnd(70, w - 70), rnd(70, h - 70), rnd(12, 66), rnd(10, 50), rnd(0, 3), 0, 7); g.fill(); } grit(g, w, h, 9000, .09); g.strokeStyle = 'rgba(40,32,26,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { let x = rnd(90, w - 90), y = rnd(90, h - 90), a = rnd(0, 6); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += rnd(-.6, .6); x += cos(a) * 9; y += sin(a) * 9; g.lineTo(x, y); } g.stroke(); } });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex }), geo = P.geo(), pos = geo.attributes.position, uv = new Float32Array(pos.count * 2); geo.deleteAttribute('f');
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / 15; uv[i * 2 + 1] = pos.getZ(i) / 15; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const cut = holes(); mat.customProgramCacheKey = () => 'ground' + cut;                                         // под водой земли нет, там дно из waterMesh.js
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', (cut && '{vec2 w=vMapUv*15.;' + cut + '}') + 'diffuseColor.rgb*=texture2D(map,vMapUv).rgb*(.55+.6*texture2D(map,vMapUv*.13).g)*1.25;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.30,.32,.33);'); };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 1; scene.add(m);                 // после домов: закрытое ими не красится
}

/* надписи: одна картинка на все */
function buildSigns(scene) {
  if (!SIGNS.length) return;
  const H = 128, tex = canvasTex(1024, H * SIGNS.length, (g, w) => SIGNS.forEach(([text, , , , , W, h, bg, fg], i) => { g.fillStyle = bg; g.fillRect(0, i * H, w, H); g.save(); g.translate(w / 2, (i + .5) * H + 5); g.scale(h / W * w / H, 1); g.fillStyle = fg; g.font = '88px "Russo One",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0); g.restore(); })), pos = [], uv = [], n = SIGNS.length;
  SIGNS.forEach(([, x, y, z, a, W, h], i) => { const q = (u, v) => { pos.push(x + u * cos(a), y + v, z + u * sin(a)); uv.push(u > 0 ? 1 : 0, 1 - (i + (v > 0 ? 0 : 1)) / n); }, u = W / 2, v = h / 2; q(-u, -v); q(u, -v); q(u, v); q(-u, -v); q(u, v); q(-u, v); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, emissive: 0x8a8a8a, emissiveMap: tex })));
}

/* всё, что зависит от карты: собирается заново, когда карту поменяли в редакторе */
export function buildTown(town) { buildBlocks(town); buildGround(town); buildWater(town); buildSigns(town); buildSmoke(town); }
/* ночное небо: зарево города у горизонта, звёзды, луна там же, откуда падают тени */
const HAZE = [.030, .028, .040], STARS = `if(uNight>.5){float h=n.y;vec3 c=mix(vec3(${HAZE.join()}),vec3(.006,.010,.026),smoothstep(0.,.5,h));c+=vec3(.060,.034,.016)*exp(-max(h,0.)*9.)*(.6+.4*sin(atan(n.z,n.x)*3.+1.))*smoothstep(.0,.05,h);
  vec3 g=n*70.,i=floor(g);float s=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5);c+=vec3(.75,.8,1.)*step(.985,s)*smoothstep(.34,.0,length(fract(g)-.5))*smoothstep(.08,.35,h)*(s-.98)*50.;
  float m=dot(n,normalize(vec3(-56.,76.,-68.)));c+=vec3(.9,.92,.85)*smoothstep(.9990,.9993,m)+vec3(.10,.12,.18)*pow(max(m,0.),220.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nreturn;}`;
/* небо, свет и тени: один раз */
export function buildScene(scene, renderer, light) {             // light - телефон: тень попроще
  scene.fog = new THREE.Fog(0xcfc5b1, 60, 210);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uNight: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;uniform float uNight;void main(){vec3 n=normalize(d);' + STARS + 'float h=n.y;vec3 c=mix(vec3(.62,.56,.45),vec3(.25,.37,.47),smoothstep(0.,.55,h));c+=vec3(1.,.62,.3)*pow(max(dot(n,normalize(vec3(-.5,.42,-.6))),0.),24.)*.8;float b=sin(n.x*9.+n.z*5.+sin(n.z*7.))*.5+.5;c=mix(c,vec3(.72,.66,.56),b*smoothstep(.06,.3,h)*(1.-smoothstep(.3,.7,h))*.35);if(h<0.)c=mix(c,vec3(.2,.18,.16),min(1.,-h*6.));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  scene.add(sky);
  const shine = () => { const s = new THREE.Scene(); s.add(sky.clone()); const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .02, .1, 400).texture; pm.dispose(); return t; }, envs = [shine(), null]; scene.environment = envs[0]; scene.environmentIntensity = .9;
  scene.add(new THREE.HemisphereLight(0xe8dfcc, 0x5a4c3e, .7));
  const HALF = light ? 34 : 44;                // половина квадрата с тенями, м
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(light ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 210 }); scene.add(sun, sun.target);

  /* небо и тень ездят за камерой и машиной; тень шагами по 2 м, чтобы края не дрожали */
  const snap = v => Math.round(v / 2) * 2;
  const DAY = [sun.color.getHex(), sun.intensity, 0xcfc5b1, 60, 210], follow = (eye, aim) => {                       // квадрат с тенями сдвинут вперёд по взгляду
    const dx = aim.x - eye.x, dz = aim.z - eye.z, k = HALF * .55 / (hypot(dx, dz) || 1), x = snap(aim.x + dx * k), y = snap(aim.y), z = snap(aim.z + dz * k); sun.target.position.set(x, y, z); sun.position.set(x - 56, y + 76, z - 68); sky.position.copy(eye);
  };
  /* день или ночь: луна вместо солнца, звёзды, туман под цвет неба */
  follow.night = on => { sky.material.uniforms.uNight.value = +on; envs[+on] ||= shine(); scene.environment = envs[+on]; const [col, k] = on ? NIGHT.moon : DAY, [a, b] = on ? NIGHT.fog : DAY.slice(3); sun.color.set(col); sun.intensity = k; if (on) scene.fog.color.setRGB(...HAZE); else scene.fog.color.set(DAY[2]); scene.fog.near = a; scene.fog.far = b; };
  return follow;
}
