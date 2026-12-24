/* Заезд: отсчёт с перегазовкой, таймер, очки, серии, конец. Без three.js и без DOM: что показать, складывает в NEWS */
import { RACE, PEDS } from './config.js';
import { min, max, ceil, abs, clamp, dot } from './math.js';
import { qrot } from './vec.js';

/* новости шага: { t: 'pop' | 'say' | 'beep' | 'end', ... }, забирает main.js */
export const NEWS = [];
export const race = { on: false, held: false, t: 0, pts: 0, kills: 0, best: 0, count: 0, n: 0, rev: 0, spin: 0, combo: 0, last: -9, clock: 0, hx: 0, hz: 0, q: [0, 0, 0, 1] };
const XX = [1, 0, 0], ZZ = [0, 0, 1], sec = n => String(n).replace('.', ',');
export function startRace(c) {                 // c уже стоит на решётке
  Object.assign(race, { on: true, held: true, t: RACE.time, pts: 0, kills: 0, best: 0, count: RACE.count, n: 4, rev: 0, spin: 0, combo: 0, last: -9, clock: 0, hx: c.p[0], hz: c.p[2] }); for (let i = 0; i < 4; i++) race.q[i] = c.q[i];
}
export function stopRace() { race.on = race.held = false; race.spin = race.combo = 0; race.last = -9; }
function finish(title) { stopRace(); NEWS.push({ t: 'end', title }); }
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
  race.held = false; NEWS.push({ t: 'say', text: 'ДАВИ!', time: 1.1 }, { t: 'beep', f: 880 });
  const good = race.rev > R.good[0] && race.rev < R.good[1];
  c.v[0] = good ? R.push : race.rev >= R.good[1] ? 0 : R.plain;
  if (good) { race.t += R.bonus; NEWS.push({ t: 'pop', text: `Идеальный старт! +${R.bonus} с` }); } else if (race.rev >= R.good[1]) { race.spin = R.spin; NEWS.push({ t: 'pop', text: 'Перегазовал!' }); }
}
/* left - сколько зомби ещё на ногах */
export function stepRace(c, gas, left, dt) {
  race.clock += dt; if (!race.on) return;
  if (race.held) { holdGrid(c, gas, dt); return; }
  race.t -= dt;
  if (left === 0) { race.pts += Math.round(race.t) * RACE.leftover; finish('Район зачищен!'); } else if (race.t <= 0) { race.t = 0; finish('Время вышло'); }
}
/* игрок c сбил зомби p: очки, секунды, серия. Вне заезда только показываем */
export function killed(p, c) {
  race.combo = race.clock - race.last < RACE.combo ? race.combo + 1 : 1; race.last = race.clock;
  const air = !(c.contact[0] || c.contact[1] || c.contact[2] || c.contact[3]), back = dot(c.v, qrot(c.q, XX)) < -RACE.back, drift = abs(dot(c.v, qrot(c.q, ZZ))) > RACE.drift, how = air ? 'В прыжке! ' : back ? 'Задом! ' : drift ? 'В заносе! ' : '';
  const pts = RACE.kill * race.combo * (how ? RACE.style : 1), t = min(RACE.killTimeMax, RACE.killTime + RACE.comboTime * race.combo) + (how ? RACE.styleTime : 0);
  p.mine = true; if (race.on) { race.t += t; race.pts += pts; race.kills++; race.best = max(race.best, race.combo); }
  NEWS.push({ t: 'pop', text: `${how}${race.combo > 1 ? 'x' + race.combo + ' ' : ''}+${pts}${race.on ? ` +${sec(t)} с` : ''}` });
}
/* можно ли чинить сейчас; в заезде ремонт стоит секунд */
export function payRepair(c) {
  if (!race.on) return true;
  if (race.held || c.health > .97 && !c.bent) return false;
  race.t = max(.1, race.t - RACE.repair); NEWS.push({ t: 'pop', text: `Ремонт: −${RACE.repair} с` }); return true;
}
export const total = PEDS.count;
