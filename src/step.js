import { HEALTH } from './config.js';
import { bendStep } from './lattice.js';
import { hits, pose, setShell, velAt, turnIn, touchPair, touchWorld, resolve } from './contacts.js';
import { clock, driveCar } from './drive.js';
import { stepBody } from './crumple.js';
import { wade } from './wade.js';
import { EV, shed } from './damage.js';
import { max, dot, len, UP } from './math.js';
import { resetPool, copy, add, sub, mul, norm, qrot, qturn } from './vec.js';

/* ---- один шаг ---- */
const act = [], ZERO = [0, 0, 0], ABOVE = [0, .8, 0], LIFT = [0, 1.5, 0]; let step = 0;
export function stepWorld(cars, dt) {
  resetPool(); hits.n = 0; step++;
  let n = 0;                                   // act[0..n) - машины, которые движутся; c.act и c.done - номер шага, когда попала в список и когда проверена
  for (const c of cars) {
    c.hitT += dt;
    if (!c.sim) { if (c.soft) bendStep(c, ZERO, dt); continue; }
    if (!c.driver && !c.soft && len(c.v) < .09 && len(c.w) < .09) { if ((c.idle += dt) > .8) { c.sim = false; c.v.fill(0); c.w.fill(0); c.wv.fill(0); continue; } } else c.idle = 0;
    pose(c); if (c.prop) { stepBody(c, dt); if (!c.sim) continue; } else driveCar(c, dt); wade(c, dt); setShell(c); act[n++] = c; c.act = step;
  }
  for (let k = 0; k < n; k++) {
    const a = act[k]; a.done = step;
    for (const o of cars) {
      if (o.done === step) continue;
      const R = a.h.R + o.h.R, d = sub(o.p, a.O);
      if (dot(d, d) > R * R) continue;
      const on = o.act === step;
      if (!on) { setShell(o); o.im = 0; }      // спящая машина стоит как скала, пока её не толкнут как следует
      const from = hits.n;
      touchPair(a, o);
      if (on) continue;
      let hard = 0;
      for (let q = from; q < hits.n; q++) { const h = hits.list[q]; hard = max(hard, -dot(sub(velAt(a, h.p), o.v), h.n)); }
      if (hard > .22) { o.sim = true; o.idle = 0; o.im = 1 / o.s.mass; act[n++] = o; o.act = step; }
    }
    touchWorld(a);
  }
  resolve(dt);
  for (let k = 0; k < n; k++) {
    const c = act[k];
    let l = len(c.move);
    if (l > .14 && !c.deep) c.move = mul(c.move, .14 / l);
    l = len(c.w);
    if (l > 9) { const f = 9 / l; for (let i = 0; i < 3; i++) c.w[i] *= f; l = 9; }
    if (l > 1e-5) { const f = 1 / l; qturn(c.q, c.w[0] * f, c.w[1] * f, c.w[2] * f, l * dt); }
    const Y = qrot(c.q, UP);
    for (let i = 0; i < 3; i++) c.p[i] = c.G[i] + c.v[i] * dt + c.move[i] - Y[i] * c.s.cgY;
    if (c.soft) bendStep(c, turnIn(c, sub(c.v, c.v0)), dt);
    if (c.work > .02) c.health = max(0, c.health - c.work / HEALTH.work * (c.s.frail ?? 1));
    if (c.bang > 0) copy(c.hitP, c.at);        // c.at живёт один шаг, а shed смотрит на последний удар и позже
    if (c.bang > 1.6) {
      if (c.bang > 2.4 && c.hitT > .3) EV.push({ t: 'crash', c, at: c.at, away: c.away, bang: c.bang, foe: c.foe });
      if (c.bang > 2.4 || c.hitT > .3) c.hitV = c.hitT > .3 ? c.bang : max(c.hitV, c.bang);
      c.hitT = 0; c.idle = 0;
    }
    if (c.slide > 2.6) EV.push({ t: 'scrape', c, at: c.slideP, v: c.slideV, slide: c.slide });
    if (c.soft && !c.prop && (c.work > .05 || c.crushT < .3)) shed(c, max(c.bang, c.hitT < .2 ? c.hitV : 0), c.at ? add(mul(norm(sub(add(c.p, ABOVE), c.hitP)), -2), LIFT) : UP);
  }
  clock.t += dt;
}
