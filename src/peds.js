/* Зомби: бродят кучками, плетутся к игроку, не умеют уворачиваться. Перенесено из proto/peds.js, расставляются по улицам района */
import { PEDS } from './config.js';
import { abs, min, atan2, cos, sin, hypot, clamp, sgn, floor } from './math.js';
import { qrot } from './vec.js';
import { solids, nearby, uOf, vOf, soaked } from './world.js';
import { ROADS, NODES, EDGE } from './city.js';
import { newDoll, startDoll, stepDoll } from './dolls.js';

const rnd01 = () => Math.random(), wrap = a => a - Math.round(a / 6.283185) * 6.283185, XX = [1, 0, 0], ZZ = [0, 0, 1], list = [];
/* влезет ли зомби: стены, пандусы и столбы мешают, над головой может быть что угодно */
export function freeSpot(x, z, pad = 1) {
  if (abs(x) > EDGE - 2 || abs(z) > EDGE - 2 || soaked(x, z)) return false;
  const n = nearby(x - pad, x + pad, z - pad, z + pad, list);
  for (let i = 0; i < n; i++) { const s = solids[list[i]]; if (s.y0 < 2 && !s.deck && abs(uOf(s, x, z)) < s.hx + pad && abs(vOf(s, x, z)) < s.hz + pad) return false; }
  return true;
}
const spot = [0, 0];
function anywhere() {                          // чаще на улице, иногда во дворе
  if (rnd01() < .25) { spot[0] = (rnd01() - .5) * 2 * (EDGE - 6); spot[1] = (rnd01() - .5) * 2 * (EDGE - 6); return; }
  const [a, b, w] = ROADS[rnd01() * ROADS.length | 0], A = NODES[a], B = NODES[b], t = rnd01(), l = hypot(B[0] - A[0], B[1] - A[1]), s = (rnd01() - .5) * w;
  spot[0] = A[0] + (B[0] - A[0]) * t - (B[1] - A[1]) / l * s; spot[1] = A[1] + (B[1] - A[1]) * t + (B[0] - A[0]) / l * s;
}
/* x, z - вокруг кого поставить; away - от кого подальше, away.d - насколько */
export function placePed(p, x, z, away, far = 13) {
  for (let k = 0; k < 60; k++) {
    if (x === undefined) anywhere(); else { spot[0] = x + (rnd01() - .5) * 9; spot[1] = z + (rnd01() - .5) * 9; }
    if (freeSpot(spot[0], spot[1]) && (!away || hypot(spot[0] - away[0], spot[1] - away[2]) > far)) { p.x = spot[0]; p.z = spot[1]; break; }
  }
  p.y = 0; p.a = rnd01() * 6.28; p.sp = .5 + rnd01() * .9; p.ph = rnd01() * 6; p.state = 'walk'; p.t = rnd01() * 4; p.turn = 0; p.mine = false; p.doll = null; return p;
}
const dolls = Array.from({ length: PEDS.dolls }, newDoll), busy = new Set();
/* расставить всех заново: толпа перед стартом, остальные кучками */
export function fillPeds(peds, away) {
  busy.clear(); while (peds.length < PEDS.count) peds.push({ id: peds.length, x: 0, z: 0 });
  let i = 0; const [x0, x1, z0, z1] = PEDS.crowdAt, [lo, hi] = PEDS.clump;
  for (; i < PEDS.crowd; i++) { const p = placePed(peds[i]); p.x = x0 + rnd01() * (x1 - x0); p.z = z0 + rnd01() * (z1 - z0); p.a = 2.4 + rnd01() * 1.5; p.sp = .5; }
  while (i < peds.length) { const c = placePed(peds[i++], undefined, undefined, away, 45); for (let k = lo + rnd01() * (hi - lo) | 0; k-- > 0 && i < peds.length;) placePed(peds[i++], c.x, c.z); }
  return peds;
}

/* соседи: клетки по 2 м, цепочки в плоских массивах */
const N = 200, head = new Int16Array(N * N).fill(-1), next = new Int16Array(PEDS.count), cellOf = v => clamp(floor(v / 2) + N / 2, 1, N - 2); let beat = 0;
function crowdGrid(peds) { head.fill(-1); for (let i = 0; i < peds.length; i++) { const p = peds[i]; if (p.state !== 'walk') continue; const k = cellOf(p.x) * N + cellOf(p.z); next[i] = head[k]; head[k] = i; } }
function spread(peds, p, i) {                  // не стоять друг в друге
  const cx = cellOf(p.x), cz = cellOf(p.z); let mx = 0, mz = 0;
  for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (let j = head[a * N + b]; j >= 0; j = next[j]) {
    if (j === i) continue; const o = peds[j], x = p.x - o.x, z = p.z - o.z, d = hypot(x, z); if (d >= PEDS.apart) continue;
    if (d < .01) { mx += cos(i); mz += sin(i); } else { const e = (PEDS.apart - d) / d * .4; mx += x * e; mz += z * e; }
  }
  if ((mx || mz) && freeSpot(p.x + mx, p.z + mz, .4)) { p.x += mx; p.z += mz; }
}
function takeDoll(peds) {                      // свободное тело, а если нет - самое старое
  for (const d of dolls) if (!busy.has(d)) return d;
  let old = null; for (const p of peds) if (p.state === 'doll' && (!old || p.t < old.t)) old = p;
  const d = old.doll; old.state = 'gone'; old.t = 0; old.doll = null; return d;
}
/* взрыв: wave(место) даёт { v } волны или null; падают стоящие, лежащих подбрасывает ещё раз */
export function blastPeds(peds, wave, dt, onHit) {
  for (const p of peds) {
    if (p.state === 'gone') continue; const w = wave(p); if (!w) continue; const s = hypot(w.v[0], w.v[2]);
    if (p.state === 'doll') { const d = p.doll; d.sleep = false; d.still = 0; for (let i = 0; i < d.p.length; i += 3) { d.q[i] -= w.v[0] * .4 * dt; d.q[i + 1] -= s * .25 * dt; d.q[i + 2] -= w.v[2] * .4 * dt; } continue; }
    const d = takeDoll(peds); busy.add(d); p.state = 'doll'; p.t = PEDS.lie; p.doll = startDoll(d, p, w, s, dt); for (let i = 1; i < d.q.length; i += 3) d.q[i] -= s * .2 * dt; onHit(p, s);
  }
}
/* onHit(зомби, машина, скорость), onAgain(тело, машина, скорость) */
export function stepPeds(peds, cars, target, dt, onHit, onAgain) {
  beat = (beat + 1) % 8; if (beat === 0) crowdGrid(peds);
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i]; p.t -= dt;
    if (p.state === 'gone') continue;
    if (p.state === 'doll') {
      const d = p.doll; stepDoll(d, cars, dt, onAgain); p.x = d.p[6]; p.z = d.p[8];
      if (p.t <= 0 || d.dead) { p.state = 'gone'; p.t = min(p.t, 0); busy.delete(d); p.doll = null; }
      continue;
    }
    if (i % 8 === beat) spread(peds, p, i);
    const dx = target.p[0] - p.x, dz = target.p[2] - p.z, d2 = dx * dx + dz * dz, sees = d2 < PEDS.sight * PEDS.sight, far = d2 > PEDS.reach * PEDS.reach;
    if (sees) p.turn = clamp(wrap(atan2(dz, dx) - p.a), -1, 1); else if (p.t <= 0) { p.turn = rnd01() * 1.6 - .8; p.t = 1 + rnd01() * 3; }
    p.a += p.turn * PEDS.turn * dt;
    const v = p.sp * (sees ? PEDS.hurry : 1), nx = p.x + cos(p.a) * v * dt, nz = p.z + sin(p.a) * v * dt;
    if (far && freeSpot(nx, nz, .4)) { p.x = nx; p.z = nz; p.ph += v * dt * 4; } else if (far) p.a += 2.2 * dt; else p.ph += dt * 2;
    for (const c of cars) {
      if (!c.sim) continue;
      const ex = p.x - c.p[0], ez = p.z - c.p[2];
      if (ex * ex + ez * ez > 12 || abs(c.p[1]) > 1.3) continue;
      const ey = .5 - c.p[1], X = qrot(c.q, XX), Z = qrot(c.q, ZZ), lx = ex * X[0] + ey * X[1] + ez * X[2], lz = ex * Z[0] + ey * Z[1] + ez * Z[2], px = c.s.half[0] + .22 - abs(lx), pz = c.s.half[2] + .2 - abs(lz);
      if (px <= 0 || pz <= 0) continue;
      const s = hypot(c.v[0], c.v[2]);
      if (s > PEDS.killSpeed) {
        const d = takeDoll(peds); busy.add(d); p.state = 'doll'; p.t = PEDS.lie; p.doll = startDoll(d, p, c, s, dt);
        for (let j = 0; j < 3; j++) c.v[j] *= PEDS.slow;
        onHit(p, c, s); break;
      }
      const A = px < pz ? X : Z, m = min(px, pz) * sgn(px < pz ? lx : lz); p.x += A[0] * m; p.z += A[2] * m;
    }
  }
}
export function standing(peds) { let n = 0; for (const p of peds) if (p.state === 'walk') n++; return n; }
