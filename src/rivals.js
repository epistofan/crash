/* Пятеро соперников: кто они, старт, шаг, выбывание, возврат на трассу. Без three.js */
import { RIVAL as R, DT } from './config.js';
import { sin, cos, hypot, atan2, max } from './math.js';
import { makeCar, resetCar } from './car.js';
import { makeAI, runRival } from './ai.js';
import { startRepair } from './damage.js';
import { clearPart } from './world.js';
import { GRID, START, NODES, ROADS } from './city.js';
import { fits } from './nav.js';
import { race } from './rules.js';

const rnd = (a, b) => a + Math.random() * (b - a);
/* имя, характер, кузов, краска, номер, полоса, шипы, водитель. Порядок - места на решётке, пропуская место игрока */
export const ROSTER = [
  { name: 'Кирпич', pers: 'brawler', kind: 'sedan', paint: 0xb8451b, num: 5, man: { skin: 0xd09a74, suit: 0x3b4a5c, helmet: 0xe3b53a, stripe: 0x231a16, visor: 0x182329 } },
  { name: 'Пижон', pers: 'dandy', kind: 'sedan', paint: 0xe2d9c6, num: 1, man: { skin: 0xe8b590, suit: 0xb8356e, helmet: 0xf6ecd6, stripe: 0xb8356e, visor: 0x2b6f8f } },
  { name: 'Рогач', pers: 'devil', kind: 'muscle', paint: 0x1f1b1c, num: 66, stripe: 0xc6281c, spikes: true, man: { skin: 0xc9b9a0, suit: 0x4a1512, helmet: 0xa81d14, stripe: 0x15110f, visor: 0xf2c230, horns: true } },
  { name: 'Мамонт', pers: 'heavy', kind: 'suv', paint: 0x59643a, num: 77, man: { skin: 0xb98a68, suit: 0x6b5a3a, helmet: 0x4d5a2e, stripe: 0xd8cdb8, visor: 0x182329, horns: true } },
  { name: 'Упырь', pers: 'ghoul', kind: 'muscle', paint: 0x5c3a78, num: 13, stripe: 0x9fd02e, spikes: true, man: { skin: 0x8fb35a, suit: 0x2c2338, helmet: 0x9fd02e, stripe: 0x5c3a78, visor: 0xc6281c } },
];
const SLOTS = GRID.filter(g => g !== START);
export const makeRivals = id => ROSTER.map((r, k) => { const c = makeCar(r.kind, id + k, [SLOTS[k][0], 0, SLOTS[k][1]], 0); c.name = r.name; c.pers = r.pers; c.sim = c.driver = c.sturdy = true; c.ai = makeAI(k); c.down = false; return c; });
/* пересадить на другие машины; дальше обязательно gridRivals: он поставит их заново уже с новым кузовом */
export function seatRivals(rivals, kinds) { rivals.forEach((c, k) => { c.kind = kinds[k]; }); }
/* на решётку целыми; put(c, x, z, yaw) переставляет машину вместе с картинкой */
export function gridRivals(rivals, put) {
  rivals.forEach((c, k) => { c.driver = true; put(c, ...SLOTS[k]); c.down = false; c.by = null; c.ai = Object.assign(c.ai, makeAI(k), { way: c.ai.way }); c.ai.mode = 'launch'; });
}
let beat = 0;
/* до шага: на решётке газуют, потом каждый думает раз в четыре шага, по очереди */
export function driveRivals(rivals, fighters, me, peds, cars) {
  beat = (beat + 1) % 4;
  for (let n = 0; n < rivals.length; n++) {
    const c = rivals[n]; c.hp = c.health; if (n % 4 !== beat || race.held) continue;
    if (c.health <= 0) { c.in.thr = c.in.brk = c.in.steer = 0; continue; }
    if (runRival(c, fighters, me, peds, cars, DT * 4)) startRepair(c);
  }
}
/* после шага, пока идёт отсчёт: машину держит тормоз, мотор ревёт */
export function holdRivals(rivals) {
  for (let k = 0; k < rivals.length; k++) {
    const c = rivals[k], [x, z] = SLOTS[k], on = sin(race.clock * (3 + k % 3) + k * 2.1) > -.2;
    c.p[0] = x; c.p[2] = z; c.q[0] = c.q[1] = c.q[2] = 0; c.q[3] = 1; c.v[0] = c.v[2] = 0; c.w.fill(0); c.gear = 1;
    c.rev = max(0, Math.min(1, (c.rev || 0) + (on ? DT / .5 : -DT / .7))); c.rpm = 900 + c.rev * 4600; for (let w = 2; w < 4; w++) { c.spin[w] += c.rev * 60 * DT; c.slip[w] = max(0, c.rev - .5) * .8; }
  }
}
/* все срываются разом, соседи жмутся друг к другу */
export function launch(rivals, swing) {
  rivals.forEach((c, k) => { const z = SLOTS[k][1]; c.v[0] = rnd(...R.launch); c.ai.t = rnd(1.8, 2.6); c.ai.sw = (Math.random() < .9 ? -Math.sign(z) : Math.sign(z)) * swing[c.pers].sw; });
}
/* видит ли игрок это место: рядом - всегда, дальше - если оно впереди и не за домами */
export function seen(me, x, z) {
  const dx = x - me.p[0], dz = z - me.p[2], d = hypot(dx, dz); if (d < 28) return true; if (d > R.hide) return false;
  const yaw = me.look ?? atan2(me.v[2], me.v[0]); if (dx * cos(yaw) + dz * sin(yaw) < d * .45) return false;
  return clearPart(me.p[0], me.p[1] + 2.5, me.p[2], x, 1.2, z) > .97;
}
const spots = () => ROADS.flatMap(([a, b]) => [.25, .5, .75].map(t => { const [ax, az] = NODES[a], [bx, bz] = NODES[b]; return [ax + (bx - ax) * t, az + (bz - az) * t, atan2(bz - az, bx - ax)]; }));
/* застрял надолго: вернуть на трассу, пока игрок не видит. Здоровье остаётся прежним */
export function rescue(c, cars, me, put) {
  const ai = c.ai; if (c.health <= 0 || ai.lost < R.hang && ai.idle < R.idle || seen(me, c.p[0], c.p[2])) return false;
  let best = 1e9, at = null;
  for (const s of spots()) { const d = hypot(s[0] - c.p[0], s[1] - c.p[2]); if (d < 6 || d > best || !fits(s[0], s[1]) || seen(me, s[0], s[1])) continue; let ok = true; for (const o of cars) if (o !== c && hypot(o.p[0] - s[0], o.p[2] - s[1]) < 9) ok = false; if (ok) { best = d; at = s; } }
  if (!at) return false;
  const h = c.health; put(c, ...at); c.health = h; ai.mode = 'hunt'; ai.lost = ai.idle = ai.stuck = ai.plan = ai.again = 0; ai.pick = 0; return true;
}
