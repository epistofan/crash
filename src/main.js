/* Запуск и игровой цикл */
import * as THREE from 'three';
import './style.css';
import { DT, PIXELS, PEDS } from './config.js';
import { min, max, sat, len, add, sub, mul, hypot, dot, qrot } from './math.js';
import { buildCity, nearestRoad, START, TARGET, CRASH } from './city.js';
import { buildNav } from './nav.js';
import { buildScene } from './cityMesh.js';
import { makeCar, resetCar } from './car.js';
import { id3, wheelHub } from './lattice.js';
import { toWorld } from './contacts.js';
import { resetPool, copy } from './vec.js';
import { addCarMesh, savePose, drawCar } from './carMesh.js';
import { makeDriver } from './driver.js';
import { EV, tearOff, noseHit, startRepair } from './damage.js';
import { PART } from './parts.js';
import { junk, dropPart, stepJunk, drawJunk, clearJunk } from './debris.js';
import { rnd, initFx, stepFx, drawFx, burst, spray, puff, skidMark, clearSkids } from './fx.js';
import { sound } from './audio.js';
import { posts, initPosts, standPosts } from './posts.js';
import { initPostMesh, drawPosts, resetPosts } from './postMesh.js';
import { fillPeds, standing } from './peds.js';
import { initPeds, drawPeds, addGoo, clearGoo } from './pedMesh.js';
import { race, NEWS, startRace, stopRace, killed, payRepair } from './rules.js';
import { ROSTER, makeRivals, gridRivals } from './rivals.js';
import { stepRound } from './round.js';
import { initMarks, drawMarks } from './marks.js';
import { initWheels, clearWheels, showWheels } from './wheels.js';
import { cam, view, rate, follow, resetCamera, resizeCamera, watchPointer } from './camera.js';
import { initInput, drive, gas, clear } from './input.js';
import { hud, say, pop, showRace, showEnd, showHit, countPhysics, toggleDebug } from './hud.js';

const $ = q => document.querySelector(q), phone = matchMedia('(pointer:coarse)').matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#msg').textContent = 'Браузер не дал WebGL 2.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = phone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.info.autoReset = false;               // иначе в draw calls не попадают тени
document.body.prepend(renderer.domElement);
let sharp = min(devicePixelRatio, phone ? PIXELS.maxPhone : PIXELS.max);
const size = () => { renderer.setPixelRatio(sharp); renderer.setSize(innerWidth, innerHeight, false); resizeCamera(); };
addEventListener('resize', size); size();

await document.fonts.load('44px "Russo One"', 'м0').catch(() => { });      // разметка на асфальте рисуется этим шрифтом
const scene = new THREE.Scene(), light = buildScene(scene, renderer, phone);
buildCity(); buildNav(); initMarks(scene); initWheels(scene); initFx(scene); initPosts(); initPostMesh(scene); initPeds(scene);
const me = makeCar('muscle', 0, [START[0], 0, START[1]], START[2]), dummy = makeCar('sedan', 1, [TARGET[0], 0, TARGET[1]], TARGET[2]), rivals = makeRivals(2), fighters = [me, ...rivals], cars = [me, dummy];
me.sim = me.driver = me.sturdy = true; addCarMesh(scene, me, 0x0c6a80); addCarMesh(scene, dummy, 0xb8451b);
makeDriver(me, { skin: 0xe0a982, suit: 0xd8641e, helmet: 0xf3ead6, stripe: 0x0c6a80, visor: 0x182329 });
rivals.forEach((c, k) => { const r = ROSTER[k]; addCarMesh(scene, c, r.paint, r.stripe, r.spikes); makeDriver(c, r.man); c.g.visible = false; });

const peds = fillPeds([], me.p);

/* ---- кнопки ---- */
let armed = false, scrape = 0;                 // armed - идёт краш-тест, удар включит замедление
const START_P = [START[0], 0, START[1]], round = { me, rivals, fighters, cars, peds, left: standing(peds) };
function setRivals(on) {                       // вне заезда соперников на улицах нет
  cars.length = 0; cars.push(me); if (on) cars.push(...rivals); cars.push(dummy); for (const c of rivals) c.g.visible = on;
}
function leave() { stopRace(); showRace(false); $('#end').hidden = true; }
function run() {                               // начать заезд или бросить его
  if (race.on) { reset(); return; }
  reset(); setRivals(true); gridRivals(rivals, put); startRace(me); showRace(true);
}
function put(c, x, z, yaw, v) { resetCar(c, x, z, yaw, v); savePose(c); if (c.man) { c.man.sp = v || 0; c.man.nod = c.man.lean = 0; } c.mk?.fill(null); }
function reset() { leave(); setRivals(false); standPosts(); resetPosts(); fillPeds(peds, START_P); clearGoo(); round.left = standing(peds); me.by = null; put(me, ...START); put(dummy, ...TARGET); clearJunk(); clearSkids(); armed = false; showHit(0); resetCamera(START[2]); }
function fix() {
  if (me.fixing > 0 || !payRepair(me)) return;
  if (me.contact.reduce((a, b) => a + b) < 3 && len(me.v) < 2) { const [x, z, a] = nearestRoad(me.p[0], me.p[2]); put(me, x, z, a); resetCamera(a); }   // лежит на боку или висит: на ближайшую дорогу
  armed = view.hold = false; view.auto = 0; showHit(0); startRepair(me);
}
function test(kmh) {                           // разгон в стену, камера сбоку
  leave(); setRivals(false); put(me, CRASH.wall - CRASH.run[kmh], CRASH.z, 0, kmh / 3.6); me.gear = 3; clearJunk(); showHit(0); resetCamera(); view.orbit = 1.15; view.idle = 0; view.hold = armed = true;
}
function toggleSlow() { view.slow = !view.slow; view.auto = 0; $('#slow').classList.toggle('on', view.slow); $('#slow').setAttribute('aria-pressed', view.slow); }
function toggleSound() { sound.mute(!sound.on); $('#mute').textContent = sound.on ? 'Звук' : 'Без звука'; $('#mute').setAttribute('aria-pressed', sound.on); }
initInput({ Enter: () => { if (document.activeElement?.tagName === 'BUTTON' || race.on) return false; run(); }, KeyT: reset, KeyR: fix, KeyQ: toggleSlow, KeyM: toggleSound, Digit1: () => test(60), Digit2: () => test(110), Digit3: () => test(160), F3: toggleDebug });
const closeMenu = () => { $('#menu').hidden = true; $('#more').setAttribute('aria-expanded', false); };
const click = (q, f) => document.querySelectorAll(q).forEach(b => b.addEventListener('click', () => { f(b); b.blur(); }));
click('#reset', () => { closeMenu(); reset(); }); click('#run', run); click('#again', run); click('#free', reset); click('#fix', fix); click('#slow', toggleSlow); click('#mute', toggleSound); click('#gauge', toggleDebug);
click('#more', b => b.setAttribute('aria-expanded', !($('#menu').hidden = !$('#menu').hidden))); click('[data-t]', b => { closeMenu(); test(+b.dataset.t); });
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => sound.start(), true);
watchPointer(renderer.domElement);

/* ---- что видно и слышно от удара ---- */
function react(e) {
  if (e.t === 'part') { dropPart(scene, e); return; }
  if (e.t === 'scrape') { scrape = max(scrape, sat(e.slide / 16)); if (Math.random() < .3) spray(e.at, e.v, 2, .7); return; }
  const { c, at, bang } = e, v = add(mul(c.v0, .5), mul(e.away, bang * .5)); sound.crash(bang);
  if (bang > 4) { spray(at, v, 4 + bang * 1.6 | 0); for (let q = 0; q < bang / 5; q++) puff(at, v, .15, .9, .55, .35); }
  if (bang > 5.5) { burst(at, v, 4 + bang * .7 | 0, c.paint, 3, .035); burst(at, v, 4 + bang * .5 | 0, 0x1c1816, 3, .04); }
  if (c === me || dot(sub(at, me.p), sub(at, me.p)) < 40) view.shake = max(view.shake, sat(bang / 28));
  if (c === me && bang > 3) showHit(bang);
  if (bang > 20 && noseHit(e)) tearOff(c, PART.GLASS_F, mul(e.away, 3));                                         // добавит событие в конец EV
  if (armed && c === me) { armed = view.hold = false; view.auto = 2.6; }
}
const heard = (x, z) => 4 + hypot(x - me.p[0], z - me.p[2]);
function splat(p, c, s) {                      // сбит первый раз
  const at = [p.x, .9, p.z], v = mul(c.v, .55), a = Math.atan2(c.v[2], c.v[0]), far = heard(p.x, p.z), slime = 0x7fae2c;
  burst(at, v, 9 + s * .5 | 0, slime, 2.6, .1); burst(at, v, 4, 0xd8cdb8, 2, .07); for (let i = 0; i < 3; i++) puff(at, c.v, .3, 1.1, .5, .3, 1.5);
  addGoo(p.x, p.z, rnd(1.1, 2), a); addGoo(p.x + Math.cos(a) * rnd(1.5, 3.5), p.z + Math.sin(a) * rnd(1.5, 3.5), rnd(.5, 1.1), a); sound.splat(min(1, 14 / far));
  if (c === me) { view.shake = max(view.shake, .12); killed(p, me); }
}
function again(d, c) { const x = d.p[6], z = d.p[8]; burst([x, .4, z], mul(c.v, .4), 6, 0x7fae2c, 2, .08); addGoo(x, z, rnd(.7, 1.3), rnd(0, 6)); sound.splat(min(.6, 8 / heard(x, z))); }
function snapped(p, c, v) {                    // снесли фонарь
  const at = [p.a[0], .5, p.a[2]], top = [p.b[0], p.b[1] - .2, p.b[2]]; spray(at, c.v, 14); burst(at, mul(c.v, .5), 7, 0x4c4a48, 2.4, .05); burst(top, mul(c.v, .1), 10, 0xfff3d0, 1.6, .05); puff(at, c.v, .2, 1, .5, .4);
  const g = min(1, 10 / heard(at[0], at[2])); sound.post(g); sound.glass(g * .5); if (c === me) view.shake = max(view.shake, min(.5, v / 40));
}
const fell = p => sound.post(min(.5, 5 / heard(p.b[0], p.b[2])));
function news() {
  for (const n of NEWS) { if (n.t === 'pop') pop(n.text); else if (n.t === 'say') { say(n.text, n.time); if (!race.held) view.shake = .5; } else if (n.t === 'beep') sound.beep(n.f); else { showRace(false); showEnd(n.title, PEDS.count); clear(); } }
  NEWS.length = 0;
}
function trails(c) {                           // следы шин, дым из-под колёс и из-под капота
  for (let w = 0; w < 4; w++) {
    const k = c.slip[w], mk = c.mk ||= [null, null, null, null]; if (!(k > .12 && c.contact[w])) { mk[w] = null; continue; }
    const p = toWorld(c, wheelHub(c.s, w, c.susp[w], c.bent ? c.d : null)), o = mk[w]; p[1] = max(0, p[1] - c.s.wheelR);
    if (!o) mk[w] = [...p]; else { const L = hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); if (L > .24) { if (L < 2.5) skidMark(o, p, c.s.wheelW * .9, k); copy(o, p); } }
    if (Math.random() < k * k * .22) puff(p, c.v, .2, 1.1, .72, .4);
  }
}
function steam(c) {
  let f = 0; for (let k = 0; k < 4; k++) f = max(f, -c.set[id3(6, 1, k) * 3]);
  if ((f > .22 || c.health < .4) && Math.random() < .09) puff(add(c.p, qrot(c.q, [c.s.half[0] * .62, .95, 0])), c.v, .3, 1.2, c.health < .25 ? .14 : .82, .42, .55);
}

function boom(c, mine) {                        // соперник выбыл
  const at = add(c.p, [0, .9, 0]); for (let i = 0; i < 26; i++) puff(at, [0, 2, 0], 1, 2.2, .1, .8, .5);
  for (const p of WRECK) tearOff(c, p, [rnd(-3, 3), rnd(4, 8), rnd(-3, 3)]); c.v[1] += 4; sound.crash(min(20, 200 / heard(c.p[0], c.p[2]))); if (mine) view.auto = max(view.auto, .9);
}
const WRECK = [PART.HOOD, PART.TRUNK, 0, PART.GLASS_F, PART.GLASS_R, PART.GLASS_L, PART.GLASS_RT];
const on = { snapped, fell, splat, again, put, wreck: boom };

/* ---- цикл ---- */
let phys = 0;
function tick() {
  for (const c of cars) savePose(c);
  drive(me.in); me.look = view.yaw + view.orbit;
  const a = performance.now(); stepRound(round, gas(), on); phys += performance.now() - a;
  news();
  scrape = max(0, scrape - DT * 8);
  for (let i = 0; i < EV.length; i++) react(EV[i]);
  for (const c of cars) { if (c.sim) trails(c); steam(c); }
  stepJunk(cars, DT); stepFx(DT);
}
const none = []; let bank = 0, prev = 0, late = 0, count = 0;
function watchSpeed(ms) {                      // не успеваем - рисуем чуть менее чётко
  late += ms; count++; if (late < PIXELS.wait * 1000) return;
  if (late / count > PIXELS.slow && sharp > PIXELS.min) { sharp = max(PIXELS.min, sharp - PIXELS.step); size(); } late = count = 0;
}
function draw(dt, k) {
  resetPool(); clearWheels();
  for (const c of cars) drawCar(c, k, dt * rate());
  drawJunk(); showWheels(); drawPosts(k); follow(me, dt); drawPeds(peds, cam.position, view.aim, k); light(cam.position, view.aim); drawMarks(me, rivals, cam); drawFx(renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)));
  renderer.info.reset(); renderer.render(scene, cam);
}
function frame(t) {
  const dt = min(.05, (t - prev) / 1000 || 0); watchSpeed(min(100, t - prev)); prev = t; if (view.auto > 0) view.auto -= dt;
  if ($('#end').hidden) bank += dt * rate(); while (bank >= DT) { tick(); bank -= DT; } countPhysics(phys); phys = 0;                 // после долгой паузы не навёрстываем больше 0,05 с
  draw(dt, bank / DT); hud(me, dt, renderer.info, cars.length, junk.length, sharp, round.left, rivals); sound.run(me, scrape); sound.rivals(race.on ? rivals : none, me);
  if (!window.LAB?.stop) requestAnimationFrame(frame);
}
if (import.meta.env.DEV || location.hash === '#lab') window.LAB = { me, rivals, round, cam, scene, peds, posts, race, run, dummy, cars, junk, tick, draw, put, reset, fix, test, view, renderer, sound };   // для проверок из консоли
$('#msg').remove(); requestAnimationFrame(frame);
