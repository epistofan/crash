/* Запуск и игровой цикл */
import * as THREE from 'three';
import './style.css';
import { DT } from './config.js';
import { min } from './math.js';
import { buildYard, START } from './city.js';
import { buildScene } from './cityMesh.js';
import { makeCar, resetCar } from './car.js';
import { addCarMesh, savePose, drawCar } from './carMesh.js';
import { stepWorld } from './step.js';
import { EV } from './damage.js';
import { cam, view, follow, resetCamera, resizeCamera, watchPointer } from './camera.js';
import { initInput, drive } from './input.js';
import { hud, countPhysics, toggleDebug } from './hud.js';

const $ = q => document.querySelector(q);
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#msg').textContent = 'Браузер не дал WebGL 2.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.info.autoReset = false;               // иначе в draw calls не попадают тени
document.body.prepend(renderer.domElement);
const size = () => { renderer.setPixelRatio(min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); resizeCamera(); };
addEventListener('resize', size); size();

await document.fonts.load('44px "Russo One"', 'м0').catch(() => { });      // разметка на асфальте рисуется этим шрифтом
const scene = new THREE.Scene(), light = buildScene(scene, renderer);
buildYard();
const me = makeCar('muscle', 0, [START[0], 0, START[1]], START[2]), cars = [me];
me.sim = me.driver = me.sturdy = true; addCarMesh(scene, me, 0x0c6a80);

function reset() { resetCar(me, ...START); savePose(me); resetCamera(START[2]); }
initInput({ KeyT: reset, F3: toggleDebug });
$('#reset').addEventListener('click', e => { reset(); e.currentTarget.blur(); }); $('#gauge').addEventListener('click', toggleDebug);
watchPointer(renderer.domElement);

function tick() {
  for (const c of cars) savePose(c);
  drive(me.in);
  EV.length = 0; stepWorld(cars, DT);          // события удара пойдут в искры, звук и обломки на этапе 2
}
let bank = 0, prev = 0;
function frame(t) {
  const dt = min(.05, (t - prev) / 1000 || 0); prev = t; bank += dt;   // после долгой паузы не навёрстываем больше 0,05 с
  const a = performance.now(); while (bank >= DT) { tick(); bank -= DT; } countPhysics(performance.now() - a);
  for (const c of cars) drawCar(c, bank / DT);
  follow(me, dt); light(cam.position, view.aim);
  renderer.info.reset(); renderer.render(scene, cam); hud(me, dt, renderer.info);
  requestAnimationFrame(frame);
}
if (import.meta.env.DEV || location.hash === '#lab') window.LAB = { me, cars, tick, reset, view, renderer };   // для проверок из консоли
$('#msg').remove(); requestAnimationFrame(frame);
