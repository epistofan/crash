/* Будка, которую свалили, а не разбили: мнётся на той же решётке, что и машины, только без колёс. Живёт в общем списке машин с пометкой prop. Без three.js */
import { BODIES, BOOTH, CAR_G } from './config.js';
import { dent } from './lattice.js';
import { makeCar } from './car.js';
import { pose, toLocal, toWorld, velAt, push, spinOf, turnIn } from './contacts.js';
import { abs, min, max, hypot, dot, acc } from './math.js';
import { vec, sub, mul, cross } from './vec.js';

const WHEELLESS = (1 << 18) - 1;               // все детали машины числятся оторванными: отваливаться нечему
export const AWAY = -50;                        // на такой глубине лежат разбитые, номера в списке машин нужны повтору
export const here = c => c.p[1] > AWAY + 10;
/* свалить будку p (тело s) машиной by. false - мятых уже слишком много */
export function topple(p, s, by, cars) {
  let n = 0; for (const c of cars) if (c.prop) n++; if (n >= BOOTH.most) return false;
  const c = makeCar('booth', 90 + n, [s.cx, 0, s.cz], s.a), v = hypot(by.v[0], by.v[2]) || 1, x = by.v[0] / v, z = by.v[2] / v;
  c.prop = c.sim = true; c.by = by; c.broken = WHEELLESS; c.pp = [...c.p]; c.pq = [...c.q]; c.pd = new Float64Array(252); c.paint = 0xb3362c;
  pose(c); c.fall = [z, 0, -x]; c.peg = [s.cx + x * BODIES.booth.half[0], .05, s.cz + z * BODIES.booth.half[2]]; c.root = [...toLocal(c, c.peg)];       // стоит на фундаменте: дальний от машины край держится, пока будка не наклонится
  const d = turnIn(c, vec(x, 0, z)), nose = abs(d[0]) > abs(d[2]), m = nose ? vec(d[0] > 0 ? 1 : -1, 0, 0) : vec(0, 0, d[2] > 0 ? 1 : -1), at = toLocal(c, by.p), h = BODIES.booth.half[0];
  dent(c, -1, nose ? vec(-m[0] * h, .9, max(-h, min(h, at[2]))) : vec(max(-h, min(h, at[0])), .9, -m[2] * h), m, BOOTH.bend[0] + BOOTH.bend[1] * v);
  p.body = c; cars.push(c); return true;
}
const DOWN = [0, -1, 0], AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/* вместо driveCar: вес, фундамент, трение лежачей о землю. Зовётся после pose() */
export function stepBody(c, dt) {
  c.v[1] -= CAR_G * dt;
  if (!c.flopped && c.Y[1] > .55) { const k = BOOTH.fall - dot(c.w, c.fall); if (k > 0) acc(c.w, c.fall, k * min(1, 14 * dt)); }      // задели краем - всё равно завалится, а не закрутится стоя
  if (c.root) {
    if (c.Y[1] < BOOTH.lean || hypot(...c.w) > BOOTH.spin) c.root = null;
    else for (let it = 0; it < 2; it++) {
      const at = toWorld(c, c.root), r = sub(at, c.G), u = velAt(c, at);
      for (let i = 0; i < 3; i++) { const n = AXES[i], rn = cross(r, n), k = c.im + dot(cross(spinOf(c, rn), r), n); push(c, at, mul(n, -(dot(u, n) + (at[i] - c.peg[i]) * 8) / k * .8)); }
    }
  } else if (c.lo[1] < .04) { const k = max(0, 1 - BOOTH.slide * dt); for (let i = 0; i < 3; i++) { c.v[i] *= i === 1 ? 1 : k; c.w[i] *= k; } }
  if (!c.flopped && !c.root && abs(c.Y[1]) < .35 && c.lo[1] < .1) {                                             // рухнула: верх сминается о землю
    c.flopped = true; const d = turnIn(c, DOWN), [hx, hy] = BODIES.booth.half, nose = abs(d[0]) > abs(d[2]), m = nose ? vec(d[0] > 0 ? -1 : 1, 0, 0) : vec(0, 0, d[2] > 0 ? -1 : 1);
    dent(c, -1, nose ? vec(-m[0] * hx, hy * 1.8, hx * .5) : vec(hx * .5, hy * 1.8, -m[2] * hx), m, BOOTH.flop);
  }
  c.calm = !c.root && hypot(...c.v) < .25 && hypot(...c.w) < .25 ? (c.calm || 0) + dt : 0;
  if (c.calm > .7) { c.calm = 0; c.d.set(c.set); c.dv.fill(0); c.soft = c.sim = false; c.dirty = true; c.v.fill(0); c.w.fill(0); }      // без колёс металл сам не успокаивается и ел бы время до конца заезда
}
/* лежачую на большой скорости разносит на куски. hit - как в snapPosts */
export function burstBodies(cars, booths, dt, hit) {
  for (const b of cars) if (b.prop && here(b)) for (const c of cars) {
    if (c.prop || !c.sim) continue; const x = b.p[0] - c.p[0], z = b.p[2] - c.p[2]; if (x * x + z * z > 30 || abs(b.p[1] - c.p[1]) > 2) continue;
    const vx = c.v[0] - b.v[0], vz = c.v[2] - b.v[2], v = hypot(vx, vz); if (v < BOOTH.burst) continue;
    pose(c); pose(b); const l = toLocal(c, b.G), nx = l[0] - max(-c.s.half[0], min(c.s.half[0], l[0])), nz = l[2] - max(-c.s.half[2], min(c.s.half[2], l[2])), d = hypot(x, z) || 1;
    if (hypot(nx, nz) > .9 + v * dt || vx * x + vz * z < v * d * .3) continue;                                  // далеко или уже проезжает мимо
    const p = booths.find(q => q.body === b); if (p) hit(p, c, v); b.sim = b.soft = false; b.p[1] = AWAY; b.pp?.splice(0, 3, ...b.p); b.v.fill(0); b.w.fill(0); break;
  }
}
