/* Подвеска, шины, двигатель. Порт с GRIDLOCK '02 (Unlicense) */
import { CAR_G, SUSP_REST, HEALTH, WATER } from './config.js';
import { PART } from './parts.js';
import { ground, floor } from './world.js';
import { wheelHub, dent } from './lattice.js';
import { turnIn, toWorld, velAt, push } from './contacts.js';
import { abs, min, max, sqrt, sin, cos, atan, atan2, hypot, clamp, sat, mix, damp, sgn, dot, len, acc, UP } from './math.js';
import { vec, add, sub, mul, cross, norm } from './vec.js';

/* ---- езда: подвеска, шины, двигатель ---- */
export const clock = { t: 0 };                        // время мира, с
export const gearTop = (s, g) => s.vmax * 1.05 * .27 ** ((s.feel.gears - g) / (s.feel.gears - 1));
const yaw = (om, Y, r) => acc(om, Y, -r);
const hub = [null, null, null, null], up = [UP, UP, UP, UP], comp = [.5, .5, .5, .5], N0 = [.5, .5, .5, .5], gy = [.5, .5, .5, .5];      // по колёсам, на время шага
export function driveCar(c, dt) {
  const { s, v, w: om, X, Y, Z } = c, f = s.feel, m = s.mass, sp = dot(v, X), side = dot(v, Z), a = abs(sp), T = s.susp, dead = c.health <= 0;
  let thr = dead || c.flood > WATER.stall ? 0 : c.in.thr, brk = c.in.brk;
  if (thr < 0 && sp > 1.2) { brk = max(brk, -thr); thr = 0; }
  if (thr > 0 && sp < -1.2) { brk = max(brk, thr); thr = 0; }
  c.thr = damp(c.thr, abs(thr), 12, dt); v[1] -= (s.glide && !(c.contact[0] || c.contact[1] || c.contact[2] || c.contact[3]) ? CAR_G * s.glide : CAR_G) * dt; c.shiftT = max(0, c.shiftT - dt);
  const wb = s.axF - s.axR, V = hypot(sp, side), beta = V > 3 && c.gear > 0 ? atan2(side, sp) * sat((V - 3) / 5) : 0, lock = min(s.steer, atan(wb * CAR_G * s.grip * 1.12 / max(a * a, 1)) + .055);
  let want = c.in.steer * lock;
  if (sp > 3) want = clamp(want + clamp(beta * .62, -.42, .42), -s.steer, s.steer);
  c.steer = damp(c.steer, want, (abs(want) < abs(c.steer) || want * c.steer < 0 ? 11 : 6.5) * f.turn, dt);
  let fwd = 0; for (let w = 0; w < 4; w++) fwd += c.wv[w] * s.wheelR * (w < 2 ? s.drive : 1 - s.drive); fwd /= 2;
  const rev = thr < 0 || (thr === 0 && sp < -.6 && c.gear === 0);
  if (rev) c.gear = 0; else if (c.gear < 1) c.gear = 1;
  const vg = rev ? 9.5 : gearTop(s, c.gear), x = abs(fwd) / vg;
  if (!rev && c.shiftT <= 0) { if (x > .95 && c.gear < f.gears && a > vg * .7) { c.gear++; c.shiftT = .17; } else if (c.gear > 1 && a < gearTop(s, c.gear - 1) * (thr > .8 ? .72 : .5)) c.gear--; }
  let fine = mix(.5, 1, sat((c.health - .08) / .45));
  if (c.health < .25 && (clock.t * 1.7 + c.id) % 1 < .22) fine *= .3;
  let pw = 0;
  if (thr !== 0 && c.shiftT <= 0 && x < 1.03) { const q = max(x, .3); pw = s.power * f.pull * 1000 * (.72 + .9 * q - .75 * q * q) / (.87 * vg) * thr * fine * (rev ? .55 : 1); }
  c.rpm = damp(c.rpm, dead ? 0 : 850 + (f.red - 850) * max(min(x, 1.08), x < .35 ? c.thr * .34 : 0), c.shiftT > 0 ? 9 : 16, dt);
  for (let w = 0; w < 4; w++) {
    N0[w] = m * CAR_G * (w < 2 ? -s.axR : s.axF) / wb * .5; c.contact[w] = 0; comp[w] = -1;
    if (c.broken >> (PART.WHEEL + w) & 1 || Y[1] < .3) continue;
    const p = hub[w] = toWorld(c, wheelHub(s, w, 0, c.bent ? c.d : null)), ym = p[1] + T * Y[1] + .08, dx = X[0] * s.wheelR, dz = X[2] * s.wheelR;
    let g = ground(p[0], p[2], ym); up[w] = floor.n;
    for (let q = .66; q > -1; q -= 1.32) { const e = ground(p[0] + dx * q, p[2] + dz * q, ym) - s.wheelR * .249; if (e > g) g = e; }
    gy[w] = g;
    comp[w] = (g + s.wheelR - p[1]) / max(.35, Y[1]);
  }
  const tc = c.in.hand ? 1.6 : f.spin, first = Math.round(clock.t * 120) & 1;
  let down = 0, slam = 6, slamP = null;
  for (let i = 0; i < 4; i++) {
    const w = i ^ first, front = w < 2;
    if (comp[w] <= 0) {
      c.susp[w] = damp(c.susp[w], 0, 12, dt); c.slip[w] = 0;
      c.wv[w] = damp(c.wv[w], front && s.drive < .4 ? c.wv[w] : c.thr > .1 ? vg * 1.05 * sgn(thr) / s.wheelR : 0, brk > .1 ? 9 : 1.6, dt); c.spin[w] += c.wv[w] * dt;
      continue;
    }
    c.contact[w] = 1; down++;
    const k = N0[w] / (SUSP_REST * T), z = comp[w], gp = vec(hub[w][0], gy[w], hub[w][2]), n = up[w], vc = velAt(c, gp), vd = -dot(vc, n) / max(.4, dot(Y, n));
    const cd = 2 * sqrt(k * N0[w] / CAR_G) * (vd > 0 ? .30 : .46);
    let load = k * z + cd * vd + k * .16 * (z - max(0, comp[w ^ 1]));
    if (z > T * .9) load += k * 7 * (z - T * .9);
    const N = clamp(load, 0, N0[w] * 6);
    if (z > T * .85 && c.susp[w] < .8 && vd > slam) { slam = vd; slamP = sub(hub[w], c.O); }
    c.susp[w] = clamp(z / T, 0, 1.45);
    const st = (front ? c.steer : 0) + c.toe[w], hd = add(mul(X, cos(st)), mul(Z, sin(st))), u = norm(sub(hd, mul(n, dot(hd, n)))), r = cross(u, n);
    const vx = dot(vc, u), vy = dot(vc, r), hold = N0[w] / CAR_G / dt, over = N / N0[w], F = s.grip * (front ? f.front : f.rear) * (1.04 - .06 * min(over, 3)) * (1 - 1.1 * abs(c.toe[w])) * N;
    let fx, fy, sl;
    if (c.in.hand && !front) {
      const vv = hypot(vx, vy) + 1e-4, q = min(F * (a > 4 ? .66 : 1), vv * hold * .5) / vv;
      fx = -vx * q; fy = -vy * q * .82; c.wv[w] = damp(c.wv[w], 0, 26, dt); sl = vv;
    } else {
      const stop = (brk * s.brake + (c.thr < .05 ? .045 : .012)) * N, slow = abs(vy) * hold * .42;
      fy = clamp(-sin(1.45 * atan(13.5 * vy / (abs(vx) + .9))) * F, -slow, slow);
      const bf = min(min(stop, F * .95), abs(vx) * hold * .8);
      let go = pw * (front ? s.drive : 1 - s.drive) * .5;
      if (tc < 1) { const q = abs(fy) / (F + 1), mx = F * tc * sqrt(max(.12, 1 - .72 * q * q)); go = clamp(go, -mx, mx); }
      const sp4 = abs(go) > F * .97;
      fx = clamp(go, -F * .96, F * .96) - sgn(vx) * bf;
      if (sp4) fx = clamp(fx, -F * .88, F * .88);
      const us = min(1, abs(fx) / (F + 1)), room = F * sqrt(1 - .8 * us * us) * (sp4 ? .72 : 1);
      fy = clamp(fy, -room, room);
      let roll = vx / s.wheelR; const extra = sp4 ? min(abs(go) / (F + 1) - .96, tc - .9) * 26 : 0;
      if (bf > F * .93 && a > 6) roll *= .8;
      c.wv[w] = damp(c.wv[w], roll + sgn(go) * max(0, extra), sp4 ? 7 : 30, dt); sl = hypot(vy, c.wv[w] * s.wheelR - vx);
    }
    c.spin[w] += c.wv[w] * dt;
    push(c, add(gp, mul(Y, s.cgY * .9 * (1 - f.lean))), mul(add(mul(u, fx), mul(r, fy)), dt));
    push(c, gp, mul(n, N * dt));
    c.slip[w] = sat((sl - 2.4) / 6) * sat(over * 1.2);
  }
  if (slam > 6.3 && c.hitT > .15) {            // жёсткое приземление
    const l = turnIn(c, slamP); l[1] += .1;
    dent(c, -1, l, UP, clamp((slam - 6) * .022, 0, .2)); c.health = max(0, c.health - (slam - HEALTH.landFrom) ** 2 * HEALTH.land); c.hitT = 0; c.hitV = slam * .6; c.slam = slam;
  }
  const turn = -dot(om, Y);
  if (down >= 2) {                             // аркадная часть: ручник бросает зад, занос сам ловится
    if (c.in.hand && V > 4 && turn * c.in.steer < 1.7) yaw(om, Y, c.in.steer * 4.2 * f.hand * sat(V / 9) * dt);
    if (!c.in.hand && V > 4) { const past = abs(beta) > 1.62, al = past ? beta - sgn(beta) * Math.PI : beta; yaw(om, Y, clamp(al, -.8, .8) * 4.2 * sat(V / 12) * dt); if (!past && turn * beta < 0) yaw(om, Y, -turn * min(1, sat((abs(beta) - .38) * 3) * 11 * dt)); }
    const mx = CAR_G * s.grip * 1.3 / max(a, 5) + (c.in.hand ? 1.3 : .15);
    if (abs(turn) > mx) yaw(om, Y, -sgn(turn) * min(abs(turn) - mx, 1) * 7 * dt);
    if (abs(c.in.steer) < .05) yaw(om, Y, -turn * min(1, .9 + a * .03) * dt);
  } else if (!down) { acc(om, cross(Y, UP), 2.2 * max(0, Y[1]) * dt); for (let i = 0; i < 3; i++) om[i] *= 1 - .9 * dt; yaw(om, Y, c.in.steer * 1.3 * dt); }
  if (Y[1] < .4 && len(v) < 3 && c.driver && !dead) {
    c.flipT += dt;
    if (c.flipT > (c.in.thr || c.in.steer ? .5 : 1.4)) { const d = abs(Z[1]) < .35 && abs(c.in.steer) > .1 ? c.in.steer : Z[1] >= 0 ? 1 : -1; acc(om, X, (2.4 * d - dot(om, X)) * 9 * dt); v[1] += CAR_G * .35 * dt; }
  } else c.flipT = max(0, c.flipT - dt * 2);
  const cd = min(len(v) * s.power * 840 / (s.vmax ** 3 * m), .5) * dt; for (let i = 0; i < 3; i++) v[i] *= 1 - cd;
  if (down) acc(v, Y, -a * a * .0007 * CAR_G * .5 * dt);
  for (let i = 0; i < 3; i++) om[i] *= 1 - .25 * dt;
}
