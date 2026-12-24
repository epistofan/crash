import { HEALTH } from './config.js';
import { bendStep } from './lattice.js';
import { hits, pose, setShell, velAt, turnIn, touchPair, touchWorld, resolve } from './contacts.js';
import { clock, driveCar } from './drive.js';
import { EV, shed } from './damage.js';
import { max, dot, len, add, sub, mul, norm, qmul, qaxis, qnorm, qrot, UP } from './math.js';

/* ---- один шаг ---- */
export function stepWorld(cars, dt) {
  hits.length = 0;
  const act = [];
  for (const c of cars) {
    c.hitT += dt;
    if (!c.sim) { if (c.soft) bendStep(c, [0, 0, 0], dt); continue; }
    if (!c.driver && !c.soft && len(c.v) < .09 && len(c.w) < .09) { if ((c.idle += dt) > .8) { c.sim = false; c.v.fill(0); c.w.fill(0); c.wv.fill(0); continue; } } else c.idle = 0;
    pose(c); driveCar(c, dt); setShell(c); act.push(c);
  }
  const done = new Set();
  for (let k = 0; k < act.length; k++) {
    const a = act[k]; done.add(a);
    for (const o of cars) {
      if (done.has(o)) continue;
      const R = a.h.R + o.h.R, d = sub(o.p, a.O);
      if (dot(d, d) > R * R) continue;
      const on = act.includes(o);
      if (!on) { setShell(o); o.im = 0; }      // спящая машина стоит как скала, пока её не толкнут как следует
      const from = hits.length;
      touchPair(a, o);
      if (on) continue;
      let hard = 0;
      for (let q = from; q < hits.length; q++) hard = max(hard, -dot(sub(velAt(a, hits[q].p), o.v), hits[q].n));
      if (hard > .22) { o.sim = true; o.idle = 0; o.im = 1 / o.s.mass; act.push(o); }
    }
    touchWorld(a);
  }
  resolve(dt);
  for (const c of act) {
    let l = len(c.move);
    if (l > .14 && !c.deep) c.move = mul(c.move, .14 / l);
    l = len(c.w);
    if (l > 9) { c.w = mul(c.w, 9 / l); l = 9; }
    if (l > 1e-5) c.q = qnorm(qmul(qaxis(mul(c.w, 1 / l), l * dt), c.q));
    const Y = qrot(c.q, UP);
    for (let i = 0; i < 3; i++) c.p[i] = c.G[i] + c.v[i] * dt + c.move[i] - Y[i] * c.s.cgY;
    if (c.soft) bendStep(c, turnIn(c, sub(c.v, c.v0)), dt);
    if (c.work > .02) c.health = max(0, c.health - c.work / HEALTH.work);
    if (c.bang > 1.6) {
      if (c.bang > 2.4 && c.hitT > .3) EV.push({ t: 'crash', c, at: c.at, away: c.away, bang: c.bang, foe: c.foe });
      if (c.bang > 2.4 || c.hitT > .3) c.hitV = c.hitT > .3 ? c.bang : max(c.hitV, c.bang);
      c.hitT = 0; c.idle = 0;
    }
    if (c.slide > 2.6) EV.push({ t: 'scrape', c, at: c.slideP, v: c.slideV, slide: c.slide });
    if (c.soft && (c.work > .05 || c.crushT < .3)) shed(c, max(c.bang, c.hitT < .2 ? c.hitV : 0), c.at ? add(mul(norm(sub(add(c.p, [0, .8, 0]), c.at)), -2), [0, 1.5, 0]) : [0, 1, 0]);
  }
  clock.t += dt;
}
