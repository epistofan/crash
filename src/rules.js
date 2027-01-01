/* Заезд: отсчёт с перегазовкой, таймер, очки, серии, чекпоинты, тараны, три победы. Без three.js и без DOM: что показать, складывает в NEWS */
import { RACE, PEDS, COURSE, RIVAL, SMASH, GRAZE } from './config.js';
import { min, max, ceil, abs, clamp, dot, hypot } from './math.js';
import { qrot } from './vec.js';
import { T, text as speech } from './text.js';

/* новости шага: { t: 'pop' | 'say' | 'beep' | 'swish' | 'end', ... }, забирает main.js */
export const NEWS = [];
export const race = { on: false, held: false, t: 0, pts: 0, kills: 0, best: 0, count: 0, n: 0, rev: 0, spin: 0, combo: 0, last: -9, clock: 0, hx: 0, hz: 0, q: [0, 0, 0, 1], gate: 0, lap: 0, wrecks: 0, frozen: 0, heap: 0, heapPts: 0, heapT: 0, heapAt: -9, grazes: 0, closest: 9 };
const XX = [1, 0, 0], ZZ = [0, 0, 1], sec = n => speech.lang === 'ru' ? String(n).replace('.', ',') : String(n);
export function startRace(c) {                 // c уже стоит на решётке
  Object.assign(race, { on: true, held: true, t: RACE.time, pts: 0, kills: 0, best: 0, count: RACE.count, n: 4, rev: 0, spin: 0, combo: 0, last: -9, clock: 0, hx: c.p[0], hz: c.p[2], gate: 0, lap: 0, wrecks: 0, frozen: 0, heap: 0, heapPts: 0, heapT: 0, heapAt: -9, grazes: 0, closest: 9 }); for (let i = 0; i < 4; i++) race.q[i] = c.q[i];
}
export function stopRace() { race.on = race.held = false; race.spin = race.combo = race.frozen = 0; race.last = -9; }
function finish(title) { stopRace(); NEWS.push({ t: 'end', title: T(title) }); }
/* до шага физики: перегазовал - колёса буксуют */
export function beforeStep(c, dt) { if (race.spin > 0) { race.spin -= dt; c.in.thr *= RACE.rev.spinGas; } }
/* после шага: на решётке машину держит тормоз, мотор ревёт */
function holdGrid(c, gas, dt) {
  race.count -= dt; const n = ceil(race.count), R = RACE.rev;
  if (n < race.n && n > 0) { race.n = n; NEWS.push({ t: 'say', text: String(n), time: 1 }, { t: 'beep', f: 440 }); }
  race.rev = clamp(race.rev + (gas ? dt / R.up : -dt / R.down), 0, 1);
  c.p[0] = race.hx; c.p[2] = race.hz; for (let i = 0; i < 4; i++) c.q[i] = race.q[i]; c.v[0] = c.v[2] = 0; c.w.fill(0); c.rpm = 900 + race.rev * 5300; c.gear = 1;
  for (let w = 2; w < 4; w++) { c.spin[w] += race.rev * 70 * dt; c.slip[w] = max(0, race.rev - .45) * 1.5; }
  if (race.count > 0) return;
  race.held = false; NEWS.push({ t: 'say', text: T('ДАВИ!'), time: 1.1 }, { t: 'beep', f: 880 });
  const good = race.rev > R.good[0] && race.rev < R.good[1];
  c.v[0] = good ? R.push : race.rev >= R.good[1] ? 0 : R.plain;
  if (good) { race.t += R.bonus; NEWS.push({ t: 'pop', text: T('Идеальный старт! +{0} с', R.bonus) }); } else if (race.rev >= R.good[1]) { race.spin = R.spin; NEWS.push({ t: 'pop', text: T('Перегазовал!') }); }
}
const bonus = () => Math.round(race.t) * RACE.leftover;
/* чекпоинты по порядку: до оси улицы не дальше COURSE.reach */
function passGate(c) {
  const G = COURSE.gates, g = G[race.gate]; if (hypot(c.p[0] - g[0], c.p[2] - g[1]) > COURSE.reach) return;
  race.t += COURSE.time; race.pts += COURSE.pts; race.gate++; let text = T('Чекпоинт {0} из {1}', race.gate, G.length);
  if (race.gate === G.length) { race.gate = 0; race.lap++; if (race.lap === COURSE.laps) { race.pts += COURSE.win + bonus(); finish('Все чекпоинты пройдены!'); return; } text = T('Круг {0} из {1}', race.lap, COURSE.laps); }
  NEWS.push({ t: 'pop', text: `${text}. +${COURSE.time} ${T('с')}` }, { t: 'beep', f: 660 });
}
/* игрок c протаранил живого соперника носом */
export function rammed(bang) {
  const s = min(RIVAL.ramTimeMax, Math.round(bang * RIVAL.ramTime)), pts = Math.round(bang * 3.6) * 10; race.t += s; race.pts += pts; NEWS.push({ t: 'pop', text: T('Таран! +{0} +{1} с', pts, s) });
}
/* соперник выбыл; won - его добил игрок */
export function wrecked(name, won, sunk) {
  if (won) { race.t += RIVAL.wreckTime; race.pts += RIVAL.wreckPts; race.wrecks++; } NEWS.push({ t: 'say', text: won ? T(sunk ? '{0} утоплен! +{1} с' : '{0} разбит! +{1} с', T(name), RIVAL.wreckTime) : T(sunk ? '{0} утонул' : '{0} выбыл', T(name)), time: won ? 2.4 : 1.4 });
}
/* left - сколько зомби ещё на ногах, foes - сколько соперников на ходу */
export function stepRace(c, gas, left, dt, foes = 1) {
  race.clock += dt; if (!race.on) return;
  if (race.held) { holdGrid(c, gas, dt); return; }
  if (race.frozen > 0) race.frozen -= dt; else race.t -= dt;
  if (left === 0) { race.pts += bonus(); finish('Район зачищен!'); } else if (foes === 0) { race.pts += RIVAL.win + bonus(); finish('Все соперники в хлам!'); } else if (race.t <= 0) { race.t = 0; finish('Время вышло'); } else passGate(c);
}
/* игрок c сбил зомби p: очки, секунды, серия. Вне заезда только показываем */
export function killed(p, c) {
  race.combo = race.clock - race.last < RACE.combo ? race.combo + 1 : 1; race.last = race.clock;
  const air = !(c.contact[0] || c.contact[1] || c.contact[2] || c.contact[3]), back = dot(c.v, qrot(c.q, XX)) < -RACE.back, drift = abs(dot(c.v, qrot(c.q, ZZ))) > RACE.drift, how = air ? 'В прыжке! ' : back ? 'Задом! ' : drift ? 'В заносе! ' : '';
  const pts = RACE.kill * race.combo * (how ? RACE.style : 1), t = min(RACE.killTimeMax, RACE.killTime + RACE.comboTime * race.combo) + (how ? RACE.styleTime : 0);
  p.mine = true; if (race.on) { race.t += t; race.pts += pts; race.kills++; race.best = max(race.best, race.combo); }
  NEWS.push({ t: 'pop', text: `${T(how)}${race.combo > 1 ? 'x' + race.combo + ' ' : ''}+${pts}${race.on ? ` +${sec(t)} ${T('с')}` : ''}` });
}
/* игрок снёс столб, будку, скамейку или бочку; kind - ключ в SMASH. Снесённое подряд показываем одной суммой, надпись про зомби важнее и не затирается */
const SMASHED = { post: 'Столб: ', lights: 'Светофор: ', sign: 'Знак: ', booth: 'Будка: ', bench: 'Скамейка: ', fence: 'Забор: ', toilet: 'Сортир: ', stall: 'Ларёк: ', tray: 'Лоток: ', crates: 'Ящики: ', barrel: 'Бочка: ' };
export function smashed(kind) {
  if (!race.on || race.held) return;
  const { time, pts } = SMASH[kind]; race.t += time; race.pts += pts;
  if (race.clock - race.heapAt > SMASH.group) race.heap = race.heapPts = race.heapT = 0;
  race.heapAt = race.clock; race.heap++; race.heapPts += pts; race.heapT += time; if (race.clock - race.last < SMASH.group) return;
  NEWS.push({ t: 'pop', text: `${T(race.heap > 1 ? 'Погром: ' : SMASHED[kind])}+${race.heapPts}${race.heapT ? ` +${sec(race.heapT)} ${T('с')}` : ''}` });
}
/* игрок пронёсся в gap метрах от машины. Вне заезда только показываем */
export function grazed(gap) {
  const pts = GRAZE.pts.find(e => gap <= e[0])[1], cm = max(1, Math.round(gap * 100));
  if (race.on) { race.t += GRAZE.time; race.pts += pts; race.grazes++; race.closest = min(race.closest, cm / 100); }
  NEWS.push({ t: 'pop', text: `${T('Миллиметраж! {0} см', cm)} +${pts}${race.on ? ` +${sec(GRAZE.time)} ${T('с')}` : ''}` }, { t: 'swish' });
}
/* можно ли чинить сейчас; в заезде ремонт стоит секунд */
export function payRepair(c) {
  if (!race.on) return true;
  if (race.held || c.health > .97 && !c.bent) return false;
  race.t = max(.1, race.t - RACE.repair); NEWS.push({ t: 'pop', text: T('Ремонт: −{0} с', RACE.repair) }); return true;
}
export const total = PEDS.count;
