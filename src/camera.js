/* Камера за машиной: сама доворачивает по ходу, мышью или пальцем можно осмотреться */
import * as THREE from 'three';
import { CAMERA as C } from './config.js';
import { clearPart } from './world.js';
import { max, min, sin, cos, atan2, exp, hypot, clamp, dot, qrot } from './math.js';

const eye = new THREE.Vector3(), aim = new THREE.Vector3();
export const cam = new THREE.PerspectiveCamera(C.fov, 1, .25, 400);
export const view = { yaw: 0, orbit: 0, pitch: C.pitch, zoom: 1, idle: 9, drag: null, snap: true, aim, shake: 0, slow: false, auto: 0, hold: false, room: 1 };   // auto - сколько ещё секунд замедления после краш-теста, hold - не доворачивать
export const rate = () => view.slow || view.auto > 0 ? C.slow : 1;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, jitter = a => (Math.random() * 2 - 1) * a;
const tall = () => innerWidth < innerHeight;
export function resizeCamera() {               // в меню машина стоит выше или левее панели
  const w = innerWidth, h = innerHeight, home = document.body.classList.contains('lobby'); cam.aspect = w / h; cam.fov = tall() ? C.fovPortrait : C.fov;
  if (home) cam.setViewOffset(w, h, tall() ? 0 : w * .18, tall() ? h * .24 : 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix();
}
export function resetCamera(yaw = 0) { view.yaw = yaw; view.orbit = 0; view.snap = true; view.auto = 0; view.hold = false; }
export function watchPointer(cv) {
  cv.addEventListener('pointerdown', e => { view.drag ||= { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { const d = view.drag; if (d?.id !== e.pointerId) return; view.orbit += (e.clientX - d.x) * .007; view.pitch = clamp(view.pitch + (e.clientY - d.y) * .004, C.minPitch, C.maxPitch); d.x = e.clientX; d.y = e.clientY; view.idle = 0; });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (view.drag?.id === e.pointerId) view.drag = null; });
  cv.addEventListener('wheel', e => { view.zoom = clamp(view.zoom * (1 + e.deltaY * .001), C.minZoom, C.maxZoom); e.preventDefault(); }, { passive: false });
}
export function follow(c, dt) {
  const f = qrot(c.q, [1, 0, 0]), v = c.v, sp = hypot(v[0], v[2]), dir = sp > 4 && dot(v, f) > -1 ? atan2(v[2], v[0]) : atan2(f[2], f[0]);
  let d = dir - view.yaw; d -= Math.round(d / 6.28319) * 6.28319; if (view.auto <= 0 && !view.hold) view.yaw += d * (1 - exp(-C.turn * dt));
  view.idle += dt; if (view.idle > C.idle && view.auto <= 0 && !view.hold && sp > 3 && !view.drag) view.orbit *= exp(-2 * dt);
  const a = view.yaw + Math.PI + view.orbit, R = (C.dist + sp * C.distPerSpeed) * view.zoom * (tall() ? C.portraitK : 1), p = c.g.position;
  aim.set(p.x, p.y + C.height, p.z); eye.set(p.x + cos(a) * cos(view.pitch) * R, max(.5, p.y + C.height + sin(view.pitch) * R), p.z + sin(a) * cos(view.pitch) * R);
  const k = clearPart(aim.x, aim.y, aim.z, eye.x, eye.y, eye.z); view.room = view.snap || k < view.room ? k : min(k, view.room + dt * .9);        // стена за спиной: придвинуться сразу, отъехать плавно
  if (view.room < 1) { eye.lerpVectors(aim, eye, max(.2, view.room)); eye.y += (1 - view.room) * C.lift; }
  if (view.snap) { cam.position.copy(eye); view.snap = false; } else cam.position.lerp(eye, 1 - exp(-C.follow * dt));
  view.shake *= exp(-6 * dt); if (!calm) { const j = view.shake * C.shake; cam.position.x += jitter(j); cam.position.y += jitter(j); }
  cam.lookAt(aim);
}
