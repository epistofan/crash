/* Запуск и игровой цикл */
import * as THREE from 'three';
import './style.css';
import { KINDS, SHOP, DT, PIXELS, PIXEL_ART, PEDS, REPLAY } from './config.js';
import { min, max, sat, len, add, sub, mul, hypot, dot, qrot } from './math.js';
import { buildCity, useMap, nearestRoad, inWater, TRACKS, LOOK, START, TARGET, CRASH } from './city.js';
import { clearWorld } from './world.js';
import { bed, LEVEL } from './water.js';
import { readMap } from './mapFile.js';
import { openEditor } from './editor.js';
import { buildNav } from './nav.js';
import { buildScene, buildTown } from './cityMesh.js';
import { makeCar, resetCar } from './car.js';
import { id3, wheelHub } from './lattice.js';
import { toWorld } from './contacts.js';
import { resetPool, copy } from './vec.js';
import { addCarMesh, dropCarMesh, savePose, drawCar } from './carMesh.js';
import { makeDriver } from './driver.js';
import { GARAGE, initGarage, dress, repaint, stats } from './garage.js';
import { PAINTS, STRIPES, pack, unpack } from './paint.js';
import { initBonus, resetBonus, useBonus, bonus, TURBO, JUMP, HEAVY, FREEZE } from './bonus.js';
import { initBonusMesh, drawBonus } from './bonusMesh.js';
import { replay, clearReplay, noteCrash, noteHit, record, endRecord, startReplay, showReplay, replayLength, hitTime } from './replay.js';
import { shop, state, earn, trophy, buy, packShop, loadShop, lineup } from './shop.js';
import { T, text, money } from './text.js';
import { EV, tearOff, noseHit, startRepair } from './damage.js';
import { PART } from './parts.js';
import { junk, dropPart, stepJunk, drawJunk, clearJunk } from './debris.js';
import { rnd, initFx, stepFx, drawFx, clearFx, burst, spray, hitFx, puff, skidMark, clearSkids } from './fx.js';
import { blast } from './blast.js';
import { sound } from './audio.js';
import { posts, booths, benches, barrels, initPosts, standPosts } from './posts.js';
import { initPostMesh, drawPosts, resetPosts } from './postMesh.js';
import { initToiletMesh, drawToilets, breakToilet } from './toiletMesh.js';
import { initBoothMesh, drawBooths, breakBooth, tipBooth, clearBodies } from './boothMesh.js';
import { initWoodMesh, drawWood, breakWood } from './woodMesh.js';
import { initMarketMesh, drawMarket, breakGoods, BOTTLES } from './marketMesh.js';
import { lamplit } from './night.js';
import { setNight, drawNight } from './nightMesh.js';
import { initBarrelMesh, drawBarrels, burstBarrel } from './barrelMesh.js';
import { fillPeds, standing } from './peds.js';
import { initPeds, drawPeds, addGoo, clearGoo } from './pedMesh.js';
import { race, NEWS, startRace, stopRace, killed, payRepair } from './rules.js';
import { ROSTER, makeRivals, seatRivals, gridRivals } from './rivals.js';
import { stepRound } from './round.js';
import { clearGraze } from './graze.js';
import { PARKED, parkedSpots } from './parked.js';
import { initParkedMesh, placeParked, drawParked } from './parkedMesh.js';
import { initMarks, drawMarks } from './marks.js';
import { music } from './music.js';
import { translateSplash, endSplash, intro, startIntro, stepIntro, stopIntro, aimIntro } from './intro.js';
import { braking } from './tail.js';
import { initFlares, clearFlares, showFlares } from './flare.js';
import { initWheels, clearWheels, showWheels } from './wheels.js';
import { cam, view, rate, follow, resetCamera, resizeCamera, watchPointer } from './camera.js';
import { initInput, pollPad, drive, gas, clear } from './input.js';
import { hud, say, pop, showRace, showEnd, countPhysics, toggleDebug } from './hud.js';

const store = { get(k) { try { return localStorage.getItem('crash-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('crash-' + k, v); } catch { } } };
text.lang = store.get('lang') || ((navigator.languages || []).some(l => l.startsWith('ru')) ? 'ru' : 'en');
const $ = q => document.querySelector(q), phone = matchMedia('(pointer:coarse)').matches;
translateSplash(); await new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 200); });      // дать экрану показать заставку: дальше поток занят стройкой
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('#splash').classList.add('ready'); delete $('#msg').dataset.i; $('#msg').removeAttribute('data-i'); $('#msg').textContent = text.lang === 'ru' ? 'Браузер не дал WebGL 2.' : 'This browser has no WebGL 2.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = phone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.info.autoReset = false;               // иначе в draw calls не попадают тени
document.body.prepend(renderer.domElement);
let sharp = min(devicePixelRatio, phone ? PIXELS.maxPhone : PIXELS.max);
let chunky = store.get('pixel') === '1';     // пиксельный режим
const size = () => { renderer.domElement.classList.toggle('chunky', chunky); renderer.setPixelRatio(chunky ? PIXEL_ART / min(innerWidth, innerHeight) : sharp); renderer.setSize(innerWidth, innerHeight, false); resizeCamera(); };
addEventListener('resize', size); size();

await document.fonts.load('44px "Russo One"', 'м0').catch(() => { });      // разметка на асфальте рисуется этим шрифтом
const scene = new THREE.Scene(), light = buildScene(scene, renderer, phone);
const wear = GARAGE.map(g => unpack(store.get('paint-' + g.kind), g));       // раскраска каждой машины игрока
initWheels(scene); initFx(scene, renderer); initFlares(scene); initGarage(scene, wear); initPeds(scene);
/* ---- город по карте; редактор зовёт это снова с новой картой ---- */
let town = null, editing = false, track = 0;     // track - номер трассы; own у трассы - правки игрока из редактора, null - карта из репозитория
function setTown() {
  if (town) { scene.remove(town); town.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
  scene.add(town = new THREE.Group()); clearWorld(); buildTown(town); buildCity(); buildNav(); initMarks(town); initPosts(); initBonus(); initBonusMesh(town); initPostMesh(town); initBoothMesh(town); initWoodMesh(town); initToiletMesh(town); initMarketMesh(town); initBarrelMesh(town); light.night(LOOK.night); setNight(scene, town, LOOK.night);
}
for (const t of TRACKS) { t.own = null; try { const s = store.get(t.key); if (s) t.own = readMap(s); } catch { } }
function loadTrack(n) { const t = TRACKS[n]; track = n; try { useMap(t.own || t.map); } catch { t.own = null; useMap(t.map); } }
loadTrack(TRACKS[+store.get('track')] ? +store.get('track') : 0); setTown();
const me = makeCar('muscle', 0, [START[0], 0, START[1]], START[2]), dummy = makeCar('sedan', 1, [TARGET[0], 0, TARGET[1]], TARGET[2]), rivals = makeRivals(2), fighters = [me, ...rivals], cars = [me, dummy];
me.sim = me.driver = me.sturdy = true; 
/* гараж за очки. В сборке для itch.io он включён всегда, в остальных по умолчанию открыты все машины, кнопка в меню переключает */
loadShop(store.get('shop')); const TRIAL = import.meta.env.MODE !== 'itch'; let open = TRIAL && store.get('open') !== '0', won = [];      // won - что появилось в продаже за этот заезд
const may = n => open || state(GARAGE[n].kind) === 'own', nameOf = kind => GARAGE.find(g => g.kind === kind).name, saveShop = () => store.set('shop', packShop());
function lastCar() { const n = +(store.get('car') ?? NaN); return GARAGE[n] && may(n) ? n : open ? 0 : GARAGE.findIndex(g => g.kind === SHOP.first); }
function cashIn() { if (!open) { earn(race.pts); saveShop(); } }
let mine = lastCar(); dress(me, mine); savePose(me); addCarMesh(scene, dummy, 0xb8451b);
const parked = PARKED.map(([kind, paint], k) => { const c = makeCar(kind, 20 + k, [0, 0, 0]); c.out = true; c.look = paint; return c; });      // пустые у обочин
parked.forEach((c, k) => addCarMesh(scene, c, c.look, undefined, undefined, undefined, parked.slice(0, k).find(o => o.kind === c.kind && o.look === c.look))); initParkedMesh(scene, parked);
function park() { const s = parkedSpots(parked.length); parked.forEach((c, k) => { c.out = !s[k]; if (s[k]) put(c, ...s[k]); }); placeParked(); }
const showRival = (c, k) => { const r = ROSTER[k]; addCarMesh(scene, c, r.paint, r.stripe, r.spikes, r.num); makeDriver(c, r.man); c.g.visible = false; };
rivals.forEach(showRival);
/* новый заезд - новые машины у соперников; возвращает названия тех, за которыми стоит охотиться */
function reseat() {
  const kinds = lineup(rivals.length, !open), old = rivals.map(c => c.kind); rivals.forEach((c, k) => { if (kinds[k] !== old[k]) dropCarMesh(scene, c); }); seatRivals(rivals, kinds);
  rivals.forEach((c, k) => { if (kinds[k] === old[k]) return; c.s = KINDS[c.kind]; showRival(c, k); }); lamplit(scene); return open ? [] : kinds.filter(k => state(k) === 'locked').map(nameOf);
}

const peds = fillPeds([], me.p);

/* ---- кнопки ---- */
let armed = false, scrape = 0;                 // armed - идёт краш-тест, удар включит замедление
const START_P = [START[0], 0, START[1]], round = { me, rivals, fighters, cars, peds, left: standing(peds) };
function setRivals(on) {                       // вне заезда соперников на улицах нет
  clearBodies(); cars.length = 0; cars.push(me); if (on) cars.push(...rivals); cars.push(dummy); for (const c of parked) if (!c.out) cars.push(c); for (const c of rivals) c.g.visible = on;
}
function leave() { if (race.on) cashIn(); stopIntro(); stopRace(); resetBonus(me); clearReplay(); document.body.classList.remove('taping'); view.hold = false; $('#tape').hidden = true; showRace(false); $('#end').hidden = true; }
function run() {                               // начать заезд или бросить его
  if (building) return; if (race.on) { home(); return; } if (!may(mine)) return;
  const again = !$('#end').hidden; reset(); lobby(false); won = []; const hunt = reseat(); setRivals(true); gridRivals(rivals, put); startRace(me); showRace(true); if (!again) startIntro(TRACKS[track], rivals.length, hunt);      // после «Ещё раз» трассу уже видели
}
function skipIntro() { if (stopIntro()) { bank = 0; resetCamera(START[2]); } }
function put(c, x, z, yaw, v) { resetCar(c, x, z, yaw, v); savePose(c); if (c.man) { c.man.sp = v || 0; c.man.nod = c.man.lean = 0; } c.mk?.fill(null); }
/* меню: машина на решётке, камера кружит */
const atHome = () => document.body.classList.contains('lobby');
function lobby(on) { document.body.classList.toggle('lobby', on); painting(false); resizeCamera(); }                               // в меню кадр сдвинут, чтобы панель не закрывала машину
function home() { reset(); clear(); lobby(true); closeMenu(); view.orbit = 2.5; pickCar(0); }
function ride() { if (building || !may(mine)) return; reset(); lobby(false); }
/* ---- редактор карты: игра стоит, пока он открыт ---- */
let spot = null;                               // откуда смотреть: место на карте, где был
function edit() {
  if (building) return; const at = atHome() ? spot : [me.p[0], me.p[2]]; home(); editing = true; sound.run(quiet, 0); sound.rivals(none, me); music(null);
  const t = TRACKS[track]; openEditor({ map: t.own || t.map, factory: t.map, file: t.file, draft: t.key, at, done(map, how, x, z) {                     // how: menu, race, here; map - null, если карта не менялась
    if (map) { t.own = map === t.map ? null : map; store.set(t.key, t.own ? JSON.stringify(t.own) : ''); useMap(map); setTown(); }
    editing = false; spot = [x, z]; prev = performance.now(); home(); labels(); if (how !== 'menu' && !may(mine)) { mine = lastCar(); pickCar(0); } if (how === 'race') run(); if (how === 'here') { ride(); const [X, Z, a] = nearestRoad(x, z); put(me, X, Z, a); resetCamera(a); }
  } });
}
/* другая трасса: город строится заново, поэтому сначала даём экрану показать нажатую кнопку */
let building = false;
function pickTrack(n) {
  if (n === track || building || !atHome()) return; building = true; store.set('track', n); document.body.classList.add('building'); showTrack(n);
  setTimeout(() => { try { loadTrack(n); setTown(); spot = null; home(); } finally { building = false; document.body.classList.remove('building'); prev = performance.now(); labels(); } }, 60);
}
const showTrack = n => document.querySelectorAll('#tracks button').forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', i === n); });
TRACKS.forEach((t, i) => { const b = document.createElement('button'); b.dataset.i = t.name; b.addEventListener('click', () => { pickTrack(i); b.blur(); }); $('#tracks').append(b); });
function pickCar(step) {
  do mine = (mine + step + GARAGE.length) % GARAGE.length; while (step && !may(mine) && $('#home').classList.contains('painting'));       // красить можно только своё
  if (may(mine)) store.set('car', mine); dress(me, mine); put(me, ...START); const g = GARAGE[mine];
  $('#name').textContent = T(g.name); $('#about').textContent = T(g.about); stats(mine).forEach((v, i) => { document.querySelectorAll('#stats i')[i].style.width = v * 100 + '%'; }); showPaint(); showShop();
}
/* вместо «Заезд» у чужой машины кнопка покупки */
function showShop() {
  const g = GARAGE[mine], p = SHOP.price[g.kind], s = state(g.kind), my = may(mine), b = $('#buy'); $('#cash').hidden = open; $('#cash').textContent = T('Кошелёк: {0}', money(shop.cash));
  $('#start').hidden = $('#dye').hidden = !my; b.hidden = my; $('#open').hidden = !TRIAL; $('#open').classList.toggle('on', open); $('#open').setAttribute('aria-pressed', open); if (my) return;
  b.disabled = s !== 'sale' || shop.cash < p; b.querySelector('b').textContent = b.disabled ? money(p) : `${T('Купить')}: ${money(p)}`; b.querySelector('small').textContent = s !== 'sale' ? T('Сначала разбей такую в заезде') : b.disabled ? T('Не хватает {0}', money(p - shop.cash)) : '';
}
function buyIt() { if (!buy(GARAGE[mine].kind)) return; saveShop(); sound.beep(880); pickCar(0); }
function toggleOpen() { open = !open; store.set('open', open ? 1 : 0); if (!may(mine)) mine = lastCar(); pickCar(0); }
/* покраска: кружки цветов и полос, шипы. Меняется сразу, помнится для каждой машины отдельно */
function painting(on) { const h = $('#home'); if (h.classList.contains('painting') === on) return; h.classList.toggle('painting', on); $('#look').hidden = !on; h.scrollTop = 0; resizeCamera(); }
function showPaint() {
  const l = wear[mine], mark = (q, c) => document.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', b.dataset.c === String(c)));
  mark('#paints button', l.paint); mark('#stripes button', l.stripe); $('#spikes').classList.toggle('on', l.spikes); $('#spikes').setAttribute('aria-pressed', l.spikes);
  const n = String(l.num).padStart(2, '0'); [...document.querySelectorAll('#number .digit')].forEach((b, i) => { b.textContent = l.num ? n[i] : '–'; }); $('#nonum').classList.toggle('on', !l.num); $('#nonum').setAttribute('aria-pressed', !l.num);
}
function wearIt(change) { Object.assign(wear[mine], change); store.set('paint-' + GARAGE[mine].kind, pack(wear[mine])); repaint(mine, wear[mine]); dress(me, mine); showPaint(); }
for (const [q, list, key] of [['#paints', PAINTS, 'paint'], ['#stripes', STRIPES, 'stripe']]) for (const [c, name] of list) {
  const b = document.createElement('button'); b.dataset.c = String(c); b.dataset.l = name; if (c === null) b.className = 'none'; else b.style.setProperty('--c', '#' + c.toString(16).padStart(6, '0'));
  b.addEventListener('click', () => { wearIt({ [key]: c }); b.blur(); }); $(q).append(b);
}
/* номер: каждая кнопка крутит свою цифру, 00 - без номера */
document.querySelectorAll('#number .digit').forEach((b, i) => b.addEventListener('click', () => { const n = wear[mine].num, d = [n / 10 | 0, n % 10]; d[i] = (d[i] + 1) % 10; wearIt({ num: d[0] * 10 + d[1] }); b.blur(); }));
$('#nonum').addEventListener('click', e => { wearIt({ num: 0 }); e.currentTarget.blur(); });
/* весь текст в разметке: русский оригинал запоминается при первом проходе */
function speak(lang) {
  if (lang) { text.lang = lang; store.set('lang', lang); } document.documentElement.lang = text.lang;
  for (const e of document.querySelectorAll('[data-i]')) e.textContent = T(e.dataset.i ||= e.textContent);
  for (const e of document.querySelectorAll('[data-l]')) e.setAttribute('aria-label', T(e.dataset.l)); for (const b of document.querySelectorAll('[data-lang]')) b.classList.toggle('on', b.dataset.lang === text.lang);
  labels(); showRace(race.on); pickName();
}
const pickName = () => { $('#name').textContent = T(GARAGE[mine].name); $('#about').textContent = T(GARAGE[mine].about); };
function labels() { $('#own').hidden = !TRACKS[track].own; showTrack(track); showShop(); for (const b of document.querySelectorAll('.mute')) { b.textContent = T(sound.on ? 'Звук' : 'Без звука'); b.setAttribute('aria-pressed', sound.on); } for (const b of document.querySelectorAll('.pixel')) { b.classList.toggle('on', chunky); b.setAttribute('aria-pressed', chunky); } }
function togglePixels() { chunky = !chunky; store.set('pixel', chunky ? 1 : 0); size(); labels(); }
function use() {
  if (atHome() || replay.on) return; const k = useBonus(me), p = me.p; if (k < 0) return;
  if (k === JUMP) { for (let i = 0; i < 14; i++) puff([p[0], .2, p[2]], me.v, .3, 1.4, .7, .5); sound.boing(); } else if (k === TURBO) sound.whoosh(); else if (k === HEAVY) { sound.crash(9); view.shake = .4; } else if (k === FREEZE) sound.ice();
}
function watch() { startReplay(); if (!replay.on) return; $('#end').hidden = true; $('#tape').hidden = false; document.body.classList.add('taping'); view.hold = true; view.orbit = .9; clearFx(); }
function unwatch() { if (!replay.on) return; replay.on = false; document.body.classList.remove('taping'); view.hold = false; $('#tape').hidden = true; $('#end').hidden = false; }
function reset() { leave(); clearGraze(); standPosts(); resetPosts(); fillPeds(peds, START_P); clearGoo(); round.left = standing(peds); me.by = null; put(me, ...START); put(dummy, ...TARGET); park(); setRivals(false); clearJunk(); clearSkids(); armed = false; resetCamera(START[2]); }
function fix() {
  if (atHome() || replay.on) return;
  if (me.fixing > 0 || !payRepair(me)) return;
  if (me.contact.reduce((a, b) => a + b) < 3 && len(me.v) < 2) { const [x, z, a] = nearestRoad(me.p[0], me.p[2]); put(me, x, z, a); resetCamera(a); }   // лежит на боку или висит: на ближайшую дорогу
  armed = view.hold = false; view.auto = 0; startRepair(me);
}
function test(kmh) {                           // разгон в стену, камера сбоку
  if (atHome() && !may(mine)) return;
  leave(); lobby(false); setRivals(false); put(me, CRASH.wall - CRASH.run[kmh], CRASH.z, 0, kmh / 3.6); me.gear = 3; clearJunk(); resetCamera(); view.orbit = 1.15; view.idle = 0; view.hold = armed = true;
}
function toggleSlow() { view.slow = !view.slow; view.auto = 0; $('#slow').classList.toggle('on', view.slow); $('#slow').setAttribute('aria-pressed', view.slow); }
function toggleSound() { sound.mute(!sound.on); store.set('mute', sound.on ? 0 : 1); labels(); }
const steerMenu = d => { if (!atHome()) return false; pickCar(d); };
initInput({ Enter: () => { if (document.activeElement?.tagName === 'BUTTON' || race.on) return false; run(); }, KeyT: ride, KeyE: use, Escape: () => { if (replay.on) unwatch(); else if ($('#home').classList.contains('painting')) painting(false); else home(); }, KeyP: togglePixels,
  ArrowLeft: () => steerMenu(-1), ArrowRight: () => steerMenu(1), PadLeft: () => steerMenu(-1), PadRight: () => steerMenu(1), PadA: () => { if (intro.on) skipIntro(); else if (replay.on) unwatch(); else if (atHome() || !$('#end').hidden) run(); }, Start: () => atHome() || !$('#end').hidden ? run() : home(),
  F2: edit, KeyR: fix, KeyQ: toggleSlow, KeyM: toggleSound, Digit1: () => test(60), Digit2: () => test(110), Digit3: () => test(160), F3: toggleDebug });
const closeMenu = () => { $('#menu').hidden = true; $('#more').setAttribute('aria-expanded', false); };
const click = (q, f) => document.querySelectorAll(q).forEach(b => b.addEventListener('click', () => { f(b); b.blur(); }));
click('#reset', () => { closeMenu(); ride(); }); click('.home', home); click('#go', run); click('#buy', buyIt); click('#open', toggleOpen); click('#prev', () => pickCar(-1)); click('#next', () => pickCar(1)); click('#dye', () => painting(true)); click('#done', () => painting(false)); click('#spikes', () => wearIt({ spikes: !wear[mine].spikes })); click('.pixel', togglePixels);  click('#watch', watch); click('#tape', unwatch); click('[data-lang]', b => speak(b.dataset.lang)); click('#run', run); click('#again', run); click('.free', ride); click('#fix', fix); click('#slow', toggleSlow); click('.mute', toggleSound); click('#gauge', toggleDebug);
click('.edit', () => { closeMenu(); edit(); }); click('#more', b => b.setAttribute('aria-expanded', !($('#menu').hidden = !$('#menu').hidden))); click('[data-t]', b => { closeMenu(); test(+b.dataset.t); });
for (const [q, f] of [['#wrench', fix], ['#use', use]]) $(q).addEventListener('pointerdown', e => { e.preventDefault(); f(); });            // не click: вторым пальцем, пока первый держит газ, click не приходит
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => sound.start(), true);
document.addEventListener('visibilitychange', () => sound.sleep(document.hidden));
watchPointer(renderer.domElement); $('#intro').addEventListener('pointerdown', skipIntro); addEventListener('keydown', e => { if (intro.on && !e.repeat && e.code !== 'Escape') skipIntro(); }, true);

/* ---- что видно и слышно от удара ---- */
function react(e) {
  if (e.t === 'part') { dropPart(scene, e); return; }
  if (e.t === 'scrape') { scrape = max(scrape, sat(e.slide / 16)); if (Math.random() < .3) spray(e.at, e.v, 2, .7); return; }
  const { c, at, bang } = e, v = add(mul(c.v0, .5), mul(e.away, bang * .5)); sound.crash(bang);
  hitFx(at, v, bang, c.paint); if (bang > 4) for (let q = 0; q < bang / 5; q++) puff(at, v, .15, .9, .55, .35);
  if (c === me || dot(sub(at, me.p), sub(at, me.p)) < 40) view.shake = max(view.shake, sat(bang / 28));
  if (race.on && bang > 2.4) { noteHit({ at, v, bang, paint: c.paint }); if (c === me || e.foe === me) noteCrash(bang); }
  if (bang > 20 && noseHit(e)) tearOff(c, PART.GLASS_F, mul(e.away, 3));                                         // добавит событие в конец EV
  if (armed && c === me) { armed = view.hold = false; view.auto = 2.6; }
}
const goo = (x, z, r, a) => { if (bed(x, z) >= 0) addGoo(x, z, r, a); };
const heard = (x, z) => 4 + hypot(x - me.p[0], z - me.p[2]);
function splat(p, c, s) {                      // сбит первый раз
  const at = [p.x, .9, p.z], v = mul(c.v, .55), a = Math.atan2(c.v[2], c.v[0]), far = heard(p.x, p.z), slime = 0x7fae2c;
  burst(at, v, 9 + s * .5 | 0, slime, 2.6, .1); burst(at, v, 4, 0xd8cdb8, 2, .07); for (let i = 0; i < 3; i++) puff(at, c.v, .3, 1.1, .5, .3, 1.5);
  goo(p.x, p.z, rnd(1.1, 2), a); goo(p.x + Math.cos(a) * rnd(1.5, 3.5), p.z + Math.sin(a) * rnd(1.5, 3.5), rnd(.5, 1.1), a); sound.splat(min(1, 14 / far));
  if (c === me || c.prop && c.by === me) { view.shake = max(view.shake, .12); killed(p, me); }
}
function again(d, c) { const x = d.p[6], z = d.p[8]; burst([x, .4, z], mul(c.v, .4), 6, 0x7fae2c, 2, .08); goo(x, z, rnd(.7, 1.3), rnd(0, 6)); sound.splat(min(.6, 8 / heard(x, z))); }
function snapped(p, c, v) {                    // снесли фонарь, будку или скамейку
  if (p.barrel) return;                         // сейчас рванёт, см. bang
  if (p.booth && p.body && p.body.sim && !p.body.fell) {                                                       // завалилась
    p.body.fell = true; const at = tipBooth(p, c), g = min(1, 14 / heard(at[0], at[2])); sound.post(g * .7); sound.glass(g); if (c === me) view.shake = max(view.shake, min(.35, v / 30));
    if (race.on) noteHit({ at, v: mul(c.v, .5), bang: 5, paint: 0xb3362c }); return;
  }
  if (p.booth) {
    const at = breakBooth(scene, p, c), g = min(1, 14 / heard(at[0], at[2])); sound.post(g); sound.glass(g); sound.crash(8 * g); if (c === me) view.shake = max(view.shake, min(.6, v / 30));
    if (race.on) noteHit({ at, v: mul(c.v, .5), bang: 8, paint: 0xb3362c }); return;
  }
  if (p.toilet) {                               // доски, газетки и то, что было внизу
    const at = breakToilet(scene, p, c), g = min(1, 14 / heard(at[0], at[2])); sound.wood(g); sound.flop(g); if (c === me) view.shake = max(view.shake, min(.5, v / 35));
    if (race.on) noteHit({ at, v: mul(c.v, .5), bang: 7, paint: 0x7a5a3a }); return;
  }
  if (p.goods) {                                // ларёк, лоток, ящики: доски, стёкла и товар
    const at = breakGoods(scene, p, c), g = min(1, 14 / heard(at[0], at[2])), big = p.goods === 'stall'; sound.wood(g * (big ? 1 : p.goods === 'tray' ? .7 : .5)); if (big || p.goods === 'crates' && p.kind === BOTTLES) sound.glass(g * .8); if (big) sound.post(g * .6); if (c === me) view.shake = max(view.shake, min(big ? .5 : .2, v / 40));
    if (race.on && big) noteHit({ at, v: mul(c.v, .5), bang: 7, paint: 0x8f8a80 }); return;
  }
  if (p.bench) { const at = breakWood(scene, p, c), g = min(1, 12 / heard(at[0], at[2])); sound.wood(g); if (c === me) view.shake = max(view.shake, min(.4, v / 45)); return; }
  if (p.pole !== 'lamp') {                      // светофор и знак отлетают
    const at = [p.a[0], .6, p.a[2]], head = [p.b[0], p.b[1] - .7, p.b[2]], g = min(1, 10 / heard(at[0], at[2])), light = p.pole === 'lights'; spray(at, c.v, light ? 14 : 9); burst(at, mul(c.v, .5), 4, 0x6d7072, 2.2, .04); sound.clank(g);
    if (light) { spray(head, mul(c.v, .5), 26, 1, 4, .7); for (const col of [0xff2412, 0xffab10, 0x1cf06a]) burst(head, mul(c.v, .5), 5, col, 2.4, .07, .3); sound.post(g * .8); sound.glass(g * .6); } else sound.post(g * .45);
    if (c === me) view.shake = max(view.shake, min(light ? .35 : .2, v / 60)); return;
  }
  const at = [p.a[0], .5, p.a[2]], top = [p.b[0], p.b[1] - .2, p.b[2]]; spray(at, c.v, 14); burst(at, mul(c.v, .5), 7, 0x4c4a48, 2.4, .05); burst(top, mul(c.v, .1), 10, 0xfff3d0, 1.6, .05); puff(at, c.v, .2, 1, .5, .4);
  const g = min(1, 10 / heard(at[0], at[2])); sound.post(g); sound.glass(g * .5); if (c === me) view.shake = max(view.shake, min(.5, v / 40));
}
const fell = p => sound.post(min(.5, 5 / heard(p.b[0], p.b[2])));
function news() {
  for (const n of NEWS) { if (n.t === 'pop') pop(n.text); else if (n.t === 'say') { say(n.text, n.time); if (!race.held) view.shake = .5; } else if (n.t === 'beep') sound.beep(n.f); else if (n.t === 'swish') sound.swish(); else { endRecord(); showRace(false); cashIn(); showEnd(n.title, PEDS.count, open ? [] : [T('Кошелёк: {0}', money(shop.cash)), ...won.length ? [T('Теперь в продаже: {0}', won.map(k => T(k)).join(', '))] : []]); $('#watch').hidden = !replay.has; clear(); } }
  NEWS.length = 0;
}
function trails(c) {                           // следы шин, дым из-под колёс и из-под капота
  for (let w = 0; w < 4; w++) {
    const k = c.slip[w], mk = c.mk ||= [null, null, null, null]; if (!(k > .12 && c.contact[w])) { mk[w] = null; continue; }
    const p = toWorld(c, wheelHub(c.s, w, c.susp[w], c.bent ? c.d : null)), o = mk[w]; if (bed(p[0], p[2]) < 0) { mk[w] = null; continue; } p[1] = max(0, p[1] - c.s.wheelR);
    if (!o) mk[w] = [...p]; else { const L = hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); if (L > .24) { if (L < 2.5) skidMark(o, p, c.s.wheelW * .9, k); copy(o, p); } }
    if (Math.random() < k * k * .22) puff(p, c.v, .2, 1.1, .72, .4);
  }
}
const WET = 0x9fb8c4;
function splash(c) {                            // влетел в воду - фонтан, плывёт - брызги, утонул - пузыри
  if (c.under > .15 && !c.dived) { c.dived = true; const s = min(1, len(c.v) / 14), g = min(1, 14 / heard(c.p[0], c.p[2])); for (let i = 0; i < 3; i++) geyser(c, .5 + s, i); sound.splat(g); sound.crash(6 * s * g); if (c === me) view.shake = max(view.shake, .3 * s); } else if (!(c.wade > 0)) c.dived = false;
  if (c.under > .6 && Math.random() < .12) puff([c.p[0] + rnd(-1, 1), LEVEL + .1, c.p[2] + rnd(-1, 1)], [0, 1, 0], .2, .7, .85, .4);
  const v = hypot(c.v[0], c.v[2]); if (v < 3 || c.p[1] > 1 || Math.random() > .1 + v * .012 || !inWater(c.p[0], c.p[2])) return;
  const s = Math.random() < .5 ? -1 : 1, at = toWorld(c, [rnd(-1, 1) * c.s.half[0], .1, s * c.s.half[2]]); at[1] = LEVEL + .1; burst(at, mul(c.v, .5), 2, WET, 1 + v * .12, .06); puff(at, c.v, .3, .9, .8, .3);
}
function geyser(c, k = 1, i = 0) { const at = [c.p[0] + rnd(-1.5, 1.5) * i, LEVEL + .1, c.p[2] + rnd(-1.5, 1.5) * i]; burst(at, [c.v[0] * .3, 5 * k, c.v[2] * .3], 16 * k | 0, WET, 3 * k, .09); for (let q = 0; q < 3; q++) puff(at, [c.v[0] * .2, 3 * k, c.v[2] * .2], .6, 1.8, .85, .5); }
function sunk(c) { geyser(c, 1); sound.splat(1); resetView = true; }
let resetView = false;
function steam(c) {
  let f = 0; for (let k = 0; k < 4; k++) f = max(f, -c.set[id3(6, 1, k) * 3]);
  if ((f > .22 || c.health < .4) && Math.random() < .09) puff(add(c.p, qrot(c.q, [c.s.half[0] * .62, .95, 0])), c.v, .3, 1.2, c.health < .25 ? .14 : .82, .42, .55);
}

function flare(at, v, far = .4) {                        // огонь, искры, дым и грохот взрыва
  blast(at, v); spray(at, v, 40, .8); for (let i = 0; i < 26; i++) puff(at, [0, 2, 0], 1, 2.2, .1, .8, .5); sound.blast(max(far, min(1, 22 / heard(at[0], at[2]))));        // far - не тише чего издалека: разбитого соперника слышно через весь район
}
function boom(c, mine) {                        // соперник выбыл
  if (c.sunk) { for (let i = 0; i < 4; i++) geyser(c, 1.4, i); sound.splat(min(1, 20 / heard(c.p[0], c.p[2]))); return; }
  const at = add(c.p, [0, .9, 0]); flare(at, c.v); noteHit({ at, v: c.v, bang: 0, paint: c.paint, boom: true });
  for (const p of WRECK) tearOff(c, p, [rnd(-3, 3), rnd(4, 8), rnd(-3, 3)]); c.v[1] += 4; sound.crash(min(20, 200 / heard(c.p[0], c.p[2]))); if (mine) { view.auto = max(view.auto, .9); noteCrash(REPLAY.wreck); }
}
function bang(b, by) {                         // рванула бочка, её взорвал by
  const at = burstBarrel(scene, b), d = hypot(at[0] - me.p[0], at[2] - me.p[2]); flare(at, STILL, .08); burst(at, STILL, 10, 0xc42a16, 6, .07); view.shake = max(view.shake, min(.8, 6 / (d + 1)));
  if (race.on) { noteHit({ at, v: STILL, bang: 0, paint: 0xc42a16, boom: true }); if (by === me && d < REPLAY.barrel[0]) noteCrash(REPLAY.barrel[1]); }
}
const STILL = [0, 0, 0], WRECK = [PART.HOOD, PART.TRUNK, 0, PART.GLASS_F, PART.GLASS_R, PART.GLASS_L, PART.GLASS_RT];
const on = { snapped, fell, splat, again, put, bang, sunk, wreck(c, mine) { if (mine && !open && trophy(c.kind)) { won.push(nameOf(c.kind)); saveShop(); NEWS.push({ t: 'pop', text: T('{0} теперь в продаже!', T(nameOf(c.kind))) }); } boom(c, mine); } };

/* ---- цикл ---- */
let phys = 0;
function tick() {
  for (const c of cars) savePose(c);
  drive(me.in); if (atHome()) { me.in.thr = me.in.steer = 0; me.in.hand = true; } me.look = view.yaw + view.orbit;
  const a = performance.now(); stepRound(round, gas(), on); phys += performance.now() - a;
  if (resetView) { resetView = false; resetCamera(Math.atan2(qrot(me.q, [1, 0, 0])[2], qrot(me.q, [1, 0, 0])[0])); }
  for (const c of cars) c.braking = braking(c);
  news();
  scrape = max(0, scrape - DT * 8);
  for (let i = 0; i < EV.length; i++) react(EV[i]);
  for (const c of cars) { if (c.sim) { trails(c); splash(c); } if (!c.prop) steam(c); }
  if (bonus.turbo > 0 && me.in.thr > 0) { const b = me.s.half[0], at = add(me.p, qrot(me.q, [-b, .45, 0])); spray(at, mul(me.v, .5), 1, .6); if (Math.random() < .25) puff(at, me.v, .5, .9, .2, .4); }
  stepJunk(cars, DT); stepFx(DT); if (race.on && !race.held) record(round, junk);
}
/* повтор: до удара обычный ход, сам удар медленно, потом чуть быстрее */
function sparksAgain(h) { if (h.boom) { flare(h.at, h.v); return; } hitFx(h.at, h.v, h.bang, h.paint); if (h.bang > 5.5) puff(h.at, h.v, .15, .9, .55, .35); sound.crash(h.bang); }
function tape(dt) {
  const to = replay.t - hitTime(), slow = to < -.35 ? 1 : to < .5 ? REPLAY.slow : REPLAY.rest; replay.t += dt * slow; view.orbit += dt * REPLAY.around; view.idle = 0;
  if (replay.t >= replayLength()) { unwatch(); return 1; } const k = showReplay(round, junk, sparksAgain); stepFx(dt * slow); return k;
}
const none = [], quiet = { rpm: 850, slip: [0], health: 0, thr: 0 }; let bank = 0, prev = 0, late = 0, count = 0;
function watchSpeed(ms) {                      // не успеваем - рисуем чуть менее чётко
  late += ms; count++; if (late < PIXELS.wait * 1000) return;
  if (!chunky && late / count > PIXELS.slow && sharp > PIXELS.min) { sharp = max(PIXELS.min, sharp - PIXELS.step); size(); } late = count = 0;
}
function draw(dt, k) {
  resetPool(); clearWheels(); clearFlares();
  drawParked(); for (const c of cars) if (!c.prop && !c.still) drawCar(c, k, dt * rate());
  drawJunk(); showWheels(); showFlares(); drawPosts(k); drawBooths(cars, k); drawWood(); drawToilets(cam); drawMarket(cam); drawNight(me, race.on ? rivals : none, atHome()); drawBarrels(); drawBonus(); follow(me, dt); if (intro.on) aimIntro(cam, view.aim); drawPeds(peds, cam.position, view.aim, k); light(cam.position, view.aim); drawMarks(me, rivals, cam); drawFx(renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)));
  renderer.info.reset(); renderer.render(scene, cam);
}
function frame(t) {
  if (editing) { requestAnimationFrame(frame); return; }
  const dt = min(.05, (t - prev) / 1000 || 0); watchSpeed(min(100, t - prev)); prev = t; if (view.auto > 0) view.auto -= dt;
  pollPad(); if (atHome()) { view.orbit += dt * .3; view.idle = 0; }
  if (stepIntro(dt)) { bank = 0; resetCamera(START[2]); }
  let k = 1; if (intro.on) stepFx(dt); else if (replay.on) k = tape(dt); else if ($('#end').hidden) bank += dt * rate(); while (bank >= DT) { tick(); bank -= DT; } countPhysics(phys); phys = 0;                 // после долгой паузы не навёрстываем больше 0,05 с
  if (!intro.on && !replay.on && $('#end').hidden) k = bank / DT;
  draw(dt, k); hud(me, dt, renderer.info, cars.length, junk.length, sharp, round.left, rivals); sound.run(atHome() ? quiet : me, scrape); sound.rivals(race.on ? rivals : none, me); music(race.on ? TRACKS[track].song : atHome() ? 'menu' : null, TRACKS[track].song);
  if (!window.LAB?.stop) requestAnimationFrame(frame);
}
if (import.meta.env.DEV || location.hash === '#lab') window.LAB = { market: drawMarket, shop, reseat, intro, edit, drawPeds, replay, watch, tape, home, ride, use, bonus, pickCar, speak, me, rivals, round, cam, scene, peds, posts, booths, benches, barrels, race, run, dummy, cars, junk, tick, draw, put, reset, fix, test, view, renderer, sound };   // для проверок из консоли
if (store.get('mute') === '1') sound.mute(false); speak(); home(); requestAnimationFrame(frame); endSplash();
