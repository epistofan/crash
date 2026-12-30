/* Дорожные знаки: щит - прямоугольник с картинкой, форму вырезает прозрачность. Все картинки нарисованы здесь же, на одном листе, поэтому любые знаки идут одним draw call */
import * as THREE from 'three';
import { SIGN } from './config.js';

const COLS = 4, ROWS = 3, PX = 192, SIDE = 1.1, AT = 2.42, RED = '#c4201a', WHITE = '#f4f1e8', INK = '#17181a', BLUE = '#1f4f9c', YELLOW = '#f0b81c', GREY = '#85898b';
/* рисунки на поле 100×100, середина в нуле. Порядок - как ROAD_SIGNS в kinds.js */
const path = (g, pts, close = true) => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); if (close) g.closePath(); }, fill = (g, c, pts) => { path(g, pts); g.fillStyle = c; g.fill(); }, disc = (g, c, r, x = 0, y = 0) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
const line = (g, c, w, pts) => { path(g, pts, false); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'round'; g.stroke(); }, tri = (k, up = 1) => [[0, -44 * k * up], [47 * k, 38 * k * up], [-47 * k, 38 * k * up]], rhomb = r => [[0, -r], [r, 0], [0, r], [-r, 0]];
const warn = draw => g => { g.lineJoin = 'round'; for (const [c, w] of [[WHITE, 9], [RED, 5]]) { path(g, tri(.94)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } fill(g, RED, tri(.94)); g.translate(0, 3); fill(g, WHITE, tri(.68)); g.translate(0, 8); draw(g); };
const text = (g, s, c, size, y = 0) => { g.fillStyle = c; g.font = `${size}px "Russo One",Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, y); };
const curve = k => warn(g => { g.scale(k, 1); line(g, INK, 7, [[-6, 17], [-6, 0], [-1, -7], [6, -7]]); fill(g, INK, [[5, -16], [17, -7], [5, 2]]); });
const DRAW = [
  g => { fill(g, INK, rhomb(49)); fill(g, WHITE, rhomb(47)); fill(g, INK, rhomb(32)); fill(g, YELLOW, rhomb(30)); },
  g => { fill(g, WHITE, tri(1, -1)); fill(g, RED, tri(.94, -1)); g.translate(0, -3); fill(g, WHITE, tri(.62, -1)); },
  g => { const oct = r => Array.from({ length: 8 }, (_, i) => [Math.cos((i + .5) * Math.PI / 4) * r, Math.sin((i + .5) * Math.PI / 4) * r]); fill(g, WHITE, oct(49)); fill(g, RED, oct(45)); text(g, 'СТОП', WHITE, 27, 2); },
  g => { disc(g, WHITE, 48); disc(g, RED, 45); g.fillStyle = WHITE; g.fillRect(-32, -9, 64, 18); },
  g => { disc(g, RED, 48); disc(g, WHITE, 35); text(g, '60', INK, 42, 3); },
  curve(1), curve(-1),
  g => { g.fillStyle = WHITE; g.fillRect(-47, -47, 94, 94); g.fillStyle = BLUE; g.fillRect(-44, -44, 88, 88); fill(g, WHITE, [[0, -36], [38, 32], [-38, 32]]); for (let i = -2; i <= 2; i++) { g.fillStyle = INK; g.fillRect(i * 11 - 3, 22, 6, 9); } disc(g, INK, 5, 1, -16); line(g, INK, 7, [[0, -10], [0, 4]]); line(g, INK, 5, [[0, 3], [-9, 19]]); line(g, INK, 5, [[0, 3], [8, 11], [10, 19]]); line(g, INK, 4, [[-9, 1], [0, -8], [10, -1]]); },
  warn(g => { fill(g, INK, [[-17, -2], [-6, -6], [6, -7], [10, -12], [17, -11], [21, -6], [14, -4], [9, 3], [8, 17], [5, 17], [4, 6], [-8, 6], [-11, 17], [-14, 17], [-14, 6]]); line(g, INK, 2.6, [[11, -11], [5, -17], [2, -23]]); line(g, INK, 2.6, [[5, -17], [-2, -18]]); line(g, INK, 2.6, [[14, -11], [16, -17], [14, -24]]); }),
  warn(g => { g.fillStyle = INK; for (const y of [-6, 6]) g.fillRect(-20, y, 40, 4); for (let i = -2; i <= 2; i++) g.fillRect(i * 9 - 2.5, -12, 5, 28); }),
  warn(g => { disc(g, INK, 6, -3, -16); line(g, INK, 11, [[-4, -9], [-6, 5]]); line(g, INK, 4.5, [[-3, -8], [15, -11]]); line(g, INK, 4.5, [[-3, -3], [14, -4]]); line(g, INK, 5, [[-7, 4], [-13, 17], [-8, 17]]); line(g, INK, 5, [[-5, 4], [2, 10], [3, 17], [8, 17]]); }),
];
function sheet() {
  const c = document.createElement('canvas'); c.width = COLS * PX; c.height = ROWS * PX; const g = c.getContext('2d');
  DRAW.forEach((draw, i) => { g.save(); g.translate((i % COLS + .5) * PX, ((i / COLS | 0) + .5) * PX); g.scale(PX / 104, PX / 104); draw(g); g.restore(); });
  g.fillStyle = GREY; g.fillRect((COLS - 1) * PX, (ROWS - 1) * PX, PX, PX);                                      // последняя клетка - железо стойки
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function signGeo() {
  const pole = new THREE.CylinderGeometry(.04, .05, SIGN.len, 6).translate(0, SIGN.len / 2, 0).toNonIndexed(), plate = new THREE.PlaneGeometry(SIDE, SIDE).translate(0, AT, .07).toNonIndexed(), g = new THREE.BufferGeometry(), join = (k, n) => new THREE.BufferAttribute(new Float32Array([...pole.attributes[k].array, ...plate.attributes[k].array]), n);
  pole.attributes.uv.array.fill(-1); g.setAttribute('position', join('position', 3)); g.setAttribute('normal', join('normal', 3)); g.setAttribute('uv', join('uv', 2)); return g;
}
/* cell - клетка листа, своя у каждого знака; у вершин стойки uv меньше нуля */
export const signAttr = list => { const a = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); list.forEach((p, i) => a.setXY(i, p.sign % COLS, ROWS - 1 - (p.sign / COLS | 0))); return a; };
const pick = s => { s.vertexShader = 'attribute vec2 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv=(uv.x<0.?vec2(${COLS - .5},.5):uv+cell)/vec2(${COLS}.,${ROWS}.);`); };
export function signMats() {
  const map = sheet(), mat = new THREE.MeshLambertMaterial({ map, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide }), depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { pick(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.24,.26,.27);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*.35;'); };
  depth.onBeforeCompile = pick; return [mat, depth];
}
