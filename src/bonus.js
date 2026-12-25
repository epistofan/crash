/* Бонусы на улицах: подобрал - лежит в кармане, нажал кнопку - сработал. Без three.js */
import { BONUS, KINDS, COURSE } from './config.js';
import { hypot, abs, dot } from './math.js';
import { NODES, ROADS } from './city.js';
import { fits } from './nav.js';
import { qrot } from './vec.js';
import { race, NEWS } from './rules.js';
import { T } from './text.js';

export const NAMES = ['Турбо', 'Прыжок', 'Тяжёлая масса', 'Заморозка времени'], TURBO = 0, JUMP = 1, HEAVY = 2, FREEZE = 3;
export const bonus = { slot: -1, turbo: 0, heavy: 0 }, boxes = [];      // boxes: x, z, вид, сколько ещё не появится
const XX = [1, 0, 0], heavy = {};
export function initBonus() {
  boxes.length = 0;
  for (const [a, b, , kind] of ROADS) {
    if (kind) continue; const [ax, az] = NODES[a], [bx, bz] = NODES[b], x = ax + (bx - ax) * .38, z = az + (bz - az) * .38;
    if (fits(x, z) && COURSE.gates.every(g => hypot(g[0] - x, g[1] - z) > 12) && boxes.every(o => hypot(o.x - x, o.z - z) > BONUS.apart)) boxes.push({ x, z, kind: boxes.length % 4, off: 0 });
  }
}
/* тот же кузов, но тяжелее: масса, мотор и податливость растут вместе, поэтому едет он как обычно */
function heavyOf(kind) { const s = KINDS[kind], k = BONUS.mass; return heavy[kind] ||= { ...s, mass: s.mass * k, power: s.power * k, hull: { ...s.hull, yield: s.hull.yield * k, invI: s.hull.invI.map(v => v / k) } }; }
function weigh(c, on) { c.s = on ? heavyOf(c.kind) : KINDS[c.kind]; c.h = c.s.hull; }
export function resetBonus(c) { bonus.slot = -1; bonus.turbo = bonus.heavy = 0; weigh(c, false); for (const b of boxes) b.off = 0; }
/* нажата кнопка; возвращает вид сработавшего бонуса или -1 */
export function useBonus(c) {
  const k = bonus.slot, down = c.contact[0] + c.contact[1] + c.contact[2] + c.contact[3]; if (k < 0 || race.held || c.health <= 0 || k === JUMP && down < 2) return -1;
  bonus.slot = -1; NEWS.push({ t: 'pop', text: T(NAMES[k]) + '!' });
  if (k === TURBO) bonus.turbo = BONUS.turbo; else if (k === JUMP) c.v[1] += BONUS.jump; else if (k === HEAVY) { bonus.heavy = BONUS.heavy; weigh(c, true); } else race.frozen = BONUS.freeze;
  return k;
}
/* до шага физики */
export function stepBonus(c, dt) {
  if (bonus.turbo > 0) {
    bonus.turbo -= dt; const f = qrot(c.q, XX);
    if (c.in.thr > 0 && c.health > 0 && c.contact[2] + c.contact[3] > 0 && dot(c.v, f) < BONUS.top) for (let i = 0; i < 3; i++) c.v[i] += f[i] * BONUS.push * dt;
  }
  if (bonus.heavy > 0 && (bonus.heavy -= dt) <= 0) weigh(c, false);
  for (const b of boxes) {
    if (b.off > 0) { b.off -= dt; continue; }
    if (abs(c.p[0] - b.x) < BONUS.reach && abs(c.p[2] - b.z) < BONUS.reach && c.p[1] < 2 && !race.held) { b.off = BONUS.back; bonus.slot = b.kind; NEWS.push({ t: 'pop', text: T('Бонус: {0}', T(NAMES[b.kind])) }, { t: 'beep', f: 990 }); }
  }
}
