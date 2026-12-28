/* Целый заезд без картинки: тот же stepRound, что в игре, за игрока водит бот */
import S from './src.js';
import { buildCity, START } from '../src/city.js';
import { buildNav } from '../src/nav.js';
import { initPosts } from '../src/posts.js';
import { fillPeds, standing } from '../src/peds.js';
import { race, NEWS, startRace, killed, payRepair } from '../src/rules.js';
import { makeRivals, gridRivals } from '../src/rivals.js';
import { makeAI, think } from '../src/ai.js';
import { startRepair, tearOff } from '../src/damage.js';
import { stepRound } from '../src/round.js';
import { COURSE } from '../src/config.js';

export const DT = 1 / 120;
export const seeded = s => { s = s * 7919 % 2147483647 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const none = () => { };
export function setup(seed) {
  Math.random = seeded(seed); S.reset(); buildCity(); buildNav(); initPosts(); NEWS.length = 0;
  const me = S.makeCar('muscle', 0, [START[0], 0, START[1]], START[2]), rivals = makeRivals(2); me.sim = me.driver = me.sturdy = true;
  const g = { me, rivals, fighters: [me, ...rivals], cars: [me, ...rivals], peds: fillPeds([], me.p), left: 150, moved: [], wrecks: [] }; g.left = standing(g.peds);
  const put = (c, x, z, yaw, v) => { g.moved.push({ name: c.name, t: race.clock, from: c.p.map(e => +e.toFixed(1)), idle: c.ai?.idle, lost: c.ai?.lost, mode: c.ai?.mode, job: c.ai?.job }); S.resetCar(c, x, z, yaw, v); };
  gridRivals(rivals, (c, x, z, yaw) => S.resetCar(c, x, z, yaw)); startRace(me);
  g.on = { snapped: none, fell: none, again: none, bang: (b, by) => { g.bangs = (g.bangs || 0) + 1; }, put, splat: (p, c) => { if (c === me) killed(p, me); else g.eaten = (g.eaten || 0) + 1; }, wreck: (c, mine) => { g.wrecks.push([c.name, mine, race.clock | 0]); for (const p of [2, 3, 0]) tearOff(c, p, [0, 5, 0]); c.v[1] += 4; } };
  return g;
}
/* боты вместо игрока: stand стоит, gates едет по чекпоинтам, fight гоняется за ближайшим */
export function bot(kind) {
  const ai = makeAI(9), spot = { p: [0, 0, 0], v: [0, 0, 0], health: 1 }; ai.mode = 'hunt'; let n = 0;
  return g => {
    const { me } = g, i = me.in; if (race.held) { i.thr = race.count < .85 ? 1 : 0; return i.thr > 0; }
    if (kind === 'stand') { i.thr = 0; i.brk = 1; return false; }
    if (me.health < .3 && !(me.fixing > 0) && payRepair(me)) startRepair(me);
    if (n++ % 4) return i.thr > 0;
    let t = spot; if (kind === 'gates') { const c = COURSE.gates[race.gate]; spot.p[0] = c[0]; spot.p[2] = c[1]; ai.job = 'gate'; } else { let best = 1e9; for (const c of g.rivals) if (c.health > 0) { const d = Math.hypot(c.p[0] - me.p[0], c.p[2] - me.p[2]); if (d < best) { best = d; t = c; } } ai.job = 'car'; if (t !== ai.target) ai.plan = ai.again = 0; ai.target = t; }
    if (kind === 'gates' && ai.gate !== race.gate) { ai.gate = race.gate; ai.plan = ai.again = 0; }
    think(ai, me, t, g.cars, DT * 4);
    if (ai.lost > 3) { ai.lost = 0; me.lies = (me.lies || 0) + 1; S.resetCar(me, spot.p[0] || -60, spot.p[2] || 0, 0); }
    return i.thr > 0;
  };
}
/* гоняет до конца или seconds; watch(g, t) - проверки на каждом шаге */
export function ride(g, seconds, drive, watch = none) {
  let end = null, t = 0;
  for (; t < 120 * seconds && !end; t++) { const gas = drive(g); stepRound(g, gas, g.on); for (const n of NEWS) if (n.t === 'end') end = n.title; watch(g, t); NEWS.length = 0; }
  return { end, t: t * DT };
}
