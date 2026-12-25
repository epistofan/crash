/* Ящики бонусов: крутятся над асфальтом, по одному вызову отрисовки на вид */
import * as THREE from 'three';
import { boxes } from './bonus.js';
import { clock } from './drive.js';
import { sin } from './math.js';

const BACK = ['#c6281c', '#2b6f8f', '#231a16', '#6fb6d6'], O = new THREE.Object3D(); let sets;
const ICON = [
  g => { for (const x of [30, 62]) { g.beginPath(); g.moveTo(x, 28); g.lineTo(x + 34, 64); g.lineTo(x, 100); g.stroke(); } },
  g => { g.beginPath(); g.moveTo(30, 66); g.lineTo(64, 30); g.lineTo(98, 66); g.moveTo(64, 34); g.lineTo(64, 102); g.stroke(); },
  g => { g.beginPath(); g.moveTo(42, 50); g.lineTo(86, 50); g.lineTo(104, 100); g.lineTo(24, 100); g.closePath(); g.fill(); g.beginPath(); g.arc(64, 38, 13, 0, 7); g.stroke(); },
  g => { g.beginPath(); g.arc(64, 64, 36, 0, 7); g.moveTo(64, 42); g.lineTo(64, 66); g.lineTo(80, 76); g.stroke(); },
];
export function initBonusMesh(scene) {
  sets = ICON.map((draw, k) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128; g.fillStyle = BACK[k]; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#f6ecd6'; g.lineWidth = 6; g.strokeRect(5, 5, 118, 118); g.lineWidth = 13; g.lineJoin = g.lineCap = 'round'; draw(g);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshBasicMaterial({ map }), boxes.length); m.frustumCulled = false; m.count = 0; scene.add(m); return m;
  });
}
export function drawBonus() {
  for (const m of sets) m.count = 0;
  for (const b of boxes) if (b.off <= 0) { const m = sets[b.kind]; O.position.set(b.x, 1.15 + sin(clock.t * 2.2 + b.x) * .15, b.z); O.rotation.set(0, clock.t * 1.6 + b.z, 0); O.updateMatrix(); m.setMatrixAt(m.count++, O.matrix); }
  for (const m of sets) m.instanceMatrix.needsUpdate = true;
}
