/* Колёса всех машин и оторванные: по одному вызову отрисовки на вид колеса */
import * as THREE from 'three';
import { KINDS } from './config.js';
import { wheelParts } from './carModels.js';

const MOST = 48, sets = {};
export function initWheels(scene) {
  for (const k in KINDS) { const { geo, mat } = wheelParts(KINDS[k]), m = sets[k] = new THREE.InstancedMesh(geo, mat, MOST); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
}
/* в начале кадра, для каждого колеса, в конце кадра */
export function clearWheels() { for (const k in sets) sets[k].count = 0; }
export function putWheel(kind, matrix) { const m = sets[kind]; if (m.count < MOST) m.setMatrixAt(m.count++, matrix); }
export function showWheels() { for (const k in sets) sets[k].instanceMatrix.needsUpdate = true; }
