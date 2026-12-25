/* Куда ехать: ворота чекпоинта на улице и две стрелки на экране, красная к ближайшему сопернику, жёлтая к чекпоинту */
import * as THREE from 'three';
import { COURSE } from './config.js';
import { NODES, ROADS } from './city.js';
import { abs, hypot, clamp, atan2, sin } from './math.js';
import { race } from './rules.js';

const $ = q => document.querySelector(q), P = new THREE.Vector3(), across = ([x, z]) => {        // ворота поперёк своей улицы
  let best = 1e9, r = null; for (const [a, b, width] of ROADS) { const [ax, az] = NODES[a], [bx, bz] = NODES[b], l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, t = clamp((x - ax) * ux + (z - az) * uz, 0, l), d = hypot(ax + ux * t - x, az + uz * t - z); if (d < best) { best = d; r = { x, z, yaw: -atan2(uz, ux), wide: width + 3 }; } } return r; };
let gate, sheet, t = 0, ring = null, at = -1;    // ring - ворота номер at
export function initMarks(scene) {
  at = -1;
  const tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) & 1 ? '#f2c230' : '#231a16'; g.fillRect(i * 16, j * 16, 16, 16); } const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; return m; })();
  sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.5).rotateY(Math.PI / 2).translate(0, 5.6, 0), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 4.85).rotateY(Math.PI / 2).translate(0, 2.42, 0), new THREE.MeshBasicMaterial({ color: 0xf2c230, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }));
  gate = new THREE.Group(); gate.add(sheet, glow); gate.glow = glow; gate.visible = false; scene.add(gate);
}
function arrow(el, x, y, z, cam) {
  P.set(x, y, z).project(cam); let sx = P.x, sy = P.y; const back = P.z > 1; if (back) { sx = -sx; sy = -1; }
  const off = back || abs(sx) > .93 || abs(sy) > .8; if (off) { sx = clamp(sx, -.93, .93); sy = clamp(sy, -.5, .2); }
  el.style.transform = `translate(${((sx + 1) * innerWidth / 2).toFixed(1)}px,${((1 - sy) * innerHeight / 2).toFixed(1)}px) rotate(${off ? sx < 0 ? 90 : -90 : 0}deg)`;
}
export function nearest(me, rivals) { let best = 1e9, r = null; for (const c of rivals) if (c.health > 0) { const d = hypot(c.p[0] - me.p[0], c.p[2] - me.p[2]); if (d < best) { best = d; r = c; } } return r; }
export function drawMarks(me, rivals, cam) {
  const show = race.on, c = show && !race.held ? nearest(me, rivals) : null, g = !show ? null : at === race.gate ? ring : (ring = across(COURSE.gates[at = race.gate])); t += .016;
  gate.visible = show; $('#gate').hidden = !show || race.held; $('#mark').hidden = !c;
  if (c) arrow($('#mark'), c.g.position.x, c.g.position.y + 1.9, c.g.position.z, cam);
  if (!show) return;
  gate.position.set(g.x, 0, g.z); gate.rotation.y = g.yaw; gate.scale.z = g.wide; gate.glow.material.opacity = .17 + .07 * sin(t * 4);
  if (!race.held) arrow($('#gate'), g.x, 7.2, g.z, cam);
}
