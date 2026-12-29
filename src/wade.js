/* Машина в воде: сначала плывёт носом вниз, потом набирает воду и тонет. Без three.js */
import { CAR_G, WATER } from './config.js';
import { wet, LEVEL } from './water.js';
import { max, min, len, clamp } from './math.js';
import { vec, add, mul } from './vec.js';
import { push } from './contacts.js';

/* c.wade - секунд в воде, c.flood - секунд с залитым мотором, c.under - какая часть машины под водой. Зовётся после pose() */
export function wade(c, dt) {
  const s = c.under = wet.length && c.p[1] < -.15 ? clamp((LEVEL - c.p[1]) / WATER.tall, 0, 1) : 0;
  if (s < .05) { if (c.wade || c.flood) { c.wade = max(0, c.wade - dt * 3); c.flood = max(0, c.flood - dt * 1.5); } return; }
  c.wade = (c.wade || 0) + dt; c.flood = s > WATER.choke || c.wade > WATER.soak ? (c.flood || 0) + dt : max(0, (c.flood || 0) - dt);
  const lift = s * max(WATER.sink, WATER.float - c.wade * WATER.leak), m = c.s.mass, at = add(c.G, add(mul(c.X, -c.s.half[0] * .16), mul(c.Y, .35)));      // воздух остаётся сзади, поэтому нос уходит первым
  push(c, at, vec(0, m * CAR_G * lift * dt, 0)); const k = 1 - min(.5, (WATER.drag + len(c.v) * WATER.drag2) * s * dt), w = 1 - min(.5, 2.4 * s * dt); for (let i = 0; i < 3; i++) { c.v[i] *= k; c.w[i] *= w; }
}
