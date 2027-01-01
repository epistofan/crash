import { KINDS, BODIES } from './config.js';
import { LN } from './lattice.js';                // заодно достраивает оболочки KINDS[...].hull
import { cos, sin, qaxis } from './math.js';

export function makeCar(kind, id, p, yaw = 0, v = 0, gen = id + 7) {
  const s = KINDS[kind] || BODIES[kind];
  return { kind, s, h: s.hull, id, gen, sim: false, driver: false, p: [...p], q: qaxis([0, 1, 0], -yaw), v: [cos(yaw) * v, 0, sin(yaw) * v], w: [0, 0, 0],
    in: { thr: 0, brk: 0, steer: 0, hand: false }, d: new Float64Array(252), dv: new Float64Array(252), set: new Float64Array(252), pin: new Uint8Array(LN),
    soft: false, bent: false, dirty: true, crushT: 0, steer: 0, thr: 0, rpm: 850, gear: v ? 3 : 1, shiftT: 0, spin: [0, 0, 0, 0], wv: [0, 1, 2, 3].map(() => v / s.wheelR), toe: [0, 0, 0, 0], susp: [.42, .42, .42, .42], slip: [0, 0, 0, 0], contact: [0, 0, 0, 0],
    health: 1, hitT: 9, hitV: 0, broken: 0, loose: 0, flipT: 0, idle: 0,
    P: new Float64Array(252), lo: [0, 0, 0], hi: [0, 0, 0], move: [0, 0, 0], v0: [0, 0, 0], at: null, hitP: [.5, .5, .5], act: 0, done: 0, work: 0, bang: 0, slide: 0, im: 1 / s.mass, deep: false };
}
/* поставить на место целой, сохранив буферы решётки */
export function resetCar(c, x, z, yaw, v = 0) {
  const n = makeCar(c.kind, c.id, [x, 0, z], yaw, v, c.gen);
  n.driver = n.sim = c.driver; n.d = c.d; n.dv = c.dv; n.set = c.set;
  Object.assign(c, n);
  c.fixing = c.armT = c.wade = c.flood = c.under = 0; c.sunk = c.dived = false; c.fellT = null; c.d.fill(0); c.dv.fill(0); c.set.fill(0);
}
