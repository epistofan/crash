/* Соперник за рулём: охотится с упреждением, отъезжает на разгон, объезжает стены. Перенесено из proto/ai.js; маршрут по улицам добавлен. Без three.js, пишет в c.in */
import { PERS, RIVAL as R, COURSE } from './config.js';
import { abs, min, max, sqrt, sin, cos, atan2, hypot, sat, clamp, damp } from './math.js';
import { solids, cellAt, uOf, vOf, topOf } from './world.js';
import { EDGE, NODES } from './city.js';
import { newWay, route, advance, straight, fits, offRoad } from './nav.js';

const wrap = a => a - Math.round(a / 6.283185) * 6.283185, rnd01 = () => Math.random(), nodes = () => Object.values(NODES);
/* mode: launch, wait, hunt, gap (на разгон), back (сдаёт назад), mend (чинится). job: car, ped, gate, flee - за чем едет */
export function makeAI(id) {
  return { id, mode: 'wait', t: 3, stuck: 0, lost: 0, side: 1, sw: 0, gx: 0, gz: 0, job: '', pick: 0, fresh: false, target: null, ped: null, spot: { p: [0, 0, 0], v: [0, 0, 0], health: 1 },
    way: newWay(), plan: 0, again: 0, direct: true, gate: 0, repairs: R.repairs, flee: 0, markX: 0, markZ: 0, idle: 0 };
}
const alive = o => o.driver && o.health > 0;
/* пустые и разбитые машины не дальше взгляда: остальные в этот раз не проверяем */
const still = [], SIGHT = 33;
function lookAround(c, cars, target) { still.length = 0; for (const o of cars) if (o !== c && o !== target && !alive(o) && hypot(o.p[0] - c.p[0], o.p[2] - c.p[2]) < SIGHT) still.push(o); }
/* сколько метров свободно в эту сторону. Крыши, на которых стоим, не мешают; фонарь, будка и скамейка мешают, только если медленно едем */
function clearance(c, ang, far, slow) {
  const dx = cos(ang), dz = sin(ang), y = c.p[1] + .7;
  for (let d = 2.5; d < far; d += 1.1) {
    const x = c.p[0] + dx * d, z = c.p[2] + dz * d;
    for (const id of cellAt(x, z)) { const s = solids[id]; if (s.y0 > y + 1 || (s.lamp || s.booth || s.bench) && !slow) continue; const u = uOf(s, x, z), v = vOf(s, x, z); if ((s.t === 'cyl' ? hypot(u, v) < s.hx + 1.2 : abs(u) < s.hx + 1.3 && abs(v) < s.hz + 1.3) && topOf(s, u, v) > y) return d; }
    if (abs(x) > EDGE - 1.3 || abs(z) > EDGE - 1.3) return d;
    for (let q = 0; q < still.length; q++) { const o = still[q]; if (hypot(o.p[0] - x, o.p[2] - z) < 2.5) return d; }
  }
  return far;
}
/* куда рулить сейчас: прямо в упреждённую цель, если до неё нет стен, иначе по маршруту */
const aim = { x: 0, z: 0, corner: 99, dist: 0 };
function guide(ai, c, target, dt, hx, hz) {
  const dx = target.p[0] - c.p[0], dz = target.p[2] - c.p[2], dist = hypot(dx, dz); aim.corner = 99; aim.dist = dist; ai.plan -= dt;
  if (ai.plan <= 0) {
    const was = ai.direct; ai.plan = .5; ai.direct = dist < 50 && straight(c.p[0], c.p[2], target.p[0], target.p[2]) || dist < 9;
    if (!ai.direct && (was || (ai.again -= .5) <= 0 || ai.way.n === 0)) { route(ai.way, c.p[0], c.p[2], target.p[0], target.p[2], hx, hz, ai.id); ai.again = 1.5; }
  }
  if (ai.direct) {
    const lead = clamp(dist / max(hypot(c.v[0], c.v[1], c.v[2]), 12), 0, 1.5), W = EDGE - 2, x = clamp(target.p[0] + target.v[0] * lead, -W, W), z = clamp(target.p[2] + target.v[2] * lead, -W, W), ok = fits(x, z);
    aim.x = ok ? x : target.p[0]; aim.z = ok ? z : target.p[2]; return;
  }
  const w = ai.way; advance(w, c.p[0], c.p[2]); aim.x = w.x[w.i]; aim.z = w.z[w.i];
  if (w.i < w.n - 1) { const a = atan2(aim.z - c.p[2], aim.x - c.p[0]), b = atan2(w.z[w.i + 1] - aim.z, w.x[w.i + 1] - aim.x), k = sat(abs(wrap(b - a)) / 1.4), v = R.corner * min(1, c.s.feel.turn) + (1 - k) * 30; aim.corner = sqrt(v * v + 2 * R.brake * max(0, hypot(aim.x - c.p[0], aim.z - c.p[2]) - 5)); }      // успеть сбросить до поворота
}
export function think(ai, c, target, cars, dt) {
  const q = c.q, fx = 1 - 2 * (q[1] * q[1] + q[2] * q[2]), fy = 2 * (q[0] * q[1] + q[3] * q[2]), fz = 2 * (q[0] * q[2] - q[3] * q[1]), head = atan2(fz, fx), sp = c.v[0] * fx + c.v[1] * fy + c.v[2] * fz, v = hypot(c.v[0], c.v[1], c.v[2]), i = c.in;
  ai.t -= dt; i.brk = 0; i.hand = false;
  if (c.health <= 0) { i.thr = 0; i.steer = 0; return; }
  if (target.health <= 0) { ai.mode = 'wait'; ai.t = 1.5; }
  ai.lost = c.contact[0] + c.contact[1] + c.contact[2] + c.contact[3] < 3 && v < 2 ? ai.lost + dt : 0;         // висит на чужой крыше или лежит
  if (ai.mode === 'wait') { i.thr = 0; i.brk = 1; i.steer = damp(i.steer, 0, 6, dt); if (ai.t <= 0) ai.mode = 'hunt'; return; }
  if (ai.mode === 'back') { i.thr = -1; i.steer = damp(i.steer, -ai.side, 8, dt); if (ai.t <= 0) { ai.mode = 'hunt'; ai.stuck = 0; ai.plan = 0; } return; }
  ai.stuck = abs(sp) < 1.6 ? ai.stuck + dt : max(0, ai.stuck - dt * 2);
  lookAround(c, cars, target); guide(ai, c, target, dt, fx, fz); let gx = aim.x, gz = aim.z; const toT = atan2(target.p[2] - c.p[2], target.p[0] - c.p[0]), slow = v < 6;
  if (ai.mode === 'hunt') {
    const off = abs(wrap(atan2(gz - c.p[2], gx - c.p[0]) - head));
    if (ai.direct && (ai.job === 'car' && aim.dist < 7 && v < 4 || off > 1.7 && aim.dist < 13)) {              // вплотную не разогнаться: уходит на новый заход
      ai.mode = 'gap'; ai.t = 2.8; let best = -1;
      for (let k = 0; k < 12; k++) { const a = k * .5236, l = clearance(c, a, 26, slow), w = l + (abs(wrap(a - toT)) > 1 ? 9 : 0) - abs(wrap(a - head)) * 3; if (w > best) { best = w; ai.gx = c.p[0] + cos(a) * l; ai.gz = c.p[2] + sin(a) * l; } }
    }
  } else if (ai.t <= 0 || aim.dist > 24) ai.mode = 'hunt';
  if (ai.mode === 'gap') { gx = ai.gx; gz = ai.gz; }
  const want = atan2(gz - c.p[2], gx - c.p[0]), gd = hypot(gx - c.p[0], gz - c.p[2]), far = clamp(7 + abs(sp) * .9, 9, 30);
  if (ai.mode === 'gap' && gd < 4) ai.t = 0;
  let bestA = 0, bestC = 1e9, bestL = far; const need = min(far, ai.mode === 'hunt' ? max(3, gd - 1) : far);
  for (let k = -7; k <= 7; k++) {
    const a = k * .2, l = clearance(c, head + a, far, slow), cost = abs(wrap(want - head - a)) + max(0, 1 - l / need) * 4 + abs(a) * .08;
    if (cost < bestC) { bestC = cost; bestA = a; bestL = l; }
  }
  const err = abs(wrap(want - head)) < .25 && abs(bestA) < .21 ? wrap(want - head) : bestA;
  i.steer = damp(i.steer, clamp(err * 2.6, -1, 1), 10, dt); i.thr = 1;
  if (abs(err) > .95 && sp > 9) i.hand = true;
  if (bestL < far * .8 && sp > sqrt(2 * 7 * max(1, bestL - 2)) && gd > bestL || ai.mode === 'hunt' && !ai.direct && sp > aim.corner) { i.thr = 0; i.brk = 1; }
  if (ai.stuck > .8) { ai.mode = 'back'; ai.t = rnd01() * .7 + 1.1; ai.side = Math.sign(err) || 1; }
}

const point = (ai, x, z) => { const s = ai.spot; s.p[0] = x; s.p[1] = 0; s.p[2] = z; ai.target = s; ai.plan = ai.again = 0; };
/* по чекпоинтам едут рядом с игроком: отставшие догоняют его точку, ушедшие вперёд дальше чем на две возвращаются */
function toGate(ai, me) { const at = me.gate || 0; if (ai.gate < at || ai.gate > at + 2) ai.gate = at + (ai.id & 1); const g = COURSE.gates[ai.gate % COURSE.gates.length]; ai.job = 'gate'; ai.pick = 10 + rnd01() * 6; point(ai, g[0], g[1]); }
const behind = (c, o) => c.v[0] * (o.p[0] - c.p[0]) + c.v[2] * (o.p[2] - c.p[2]) < 0 ? R.turnBack : 0;           // развернуться на улице дольше, чем доехать до того, кто впереди
const span = (a, b) => hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]);
/* каждый дерётся со всеми: ближайшая удобная жертва, но на игрока одновременно наседают не больше двоих */
function pickTarget(c, fighters, me, peds) {
  const pr = PERS[c.pers], ai = c.ai, near = ai.fresh ? 3 : 1, was = ai.target; ai.pick = 4 + rnd01() * 3; ai.ped = null; ai.target = null; ai.job = ''; ai.fresh = false;                 // сразу после старта - только соседи
  if (near === 1 && rnd01() < pr.z || near > 1 && pr.z > .5) {
    let best = 45; for (const p of peds) if (p.state === 'walk' && fits(p.x, p.z)) { const d = hypot(p.x - c.p[0], p.z - c.p[2]) * (.8 + rnd01() * .4); if (d > 6 && d < best && !(c.v[0] * (p.x - c.p[0]) + c.v[2] * (p.z - c.p[2]) < 0)) { best = d; ai.ped = p; } }
    if (ai.ped) { ai.job = 'ped'; point(ai, ai.ped.x, ai.ped.z); return; }
  }
  if (near === 1 && rnd01() < pr.cp) { toGate(ai, me); return; }
  let on = 0; for (const o of fighters) if (o !== c && o !== me && o.ai.target === me && o.health > 0) on++;
  let best = R.far; if (on === 0 && me.health > 0 && span(me, c) < R.bored) ai.target = me;                    // игрока без внимания не оставляют
  if (!ai.target) for (const o of fighters) if (o !== c && o.health > 0) { const d = span(o, c) * (.7 + rnd01() * .6) * near + (near === 1 ? behind(c, o) : 0) - (o === me ? pr.me - (on >= R.gang ? 40 : 0) : 0); if (d < best) { best = d; ai.target = o; } }
  if (ai.target) { ai.job = 'car'; if (ai.target !== was) ai.plan = ai.again = 0; } else toGate(ai, me);
}
/* бежать чиниться туда, где никого */
function runAway(c, fighters) {
  let best = -1e9, X = 0, Z = 0;
  for (const [x, z] of nodes()) { let d = 200; for (const o of fighters) if (o !== c && o.health > 0) d = min(d, hypot(o.p[0] - x, o.p[2] - z)); d -= hypot(c.p[0] - x, c.p[2] - z) * .6; if (d > best) { best = d; X = x; Z = z; } }
  c.ai.job = 'flee'; c.ai.flee = 0; c.ai.ped = null; c.ai.mode = 'hunt'; point(c.ai, X, Z);
}
/* решает, что делать; возвращает true, когда пора чинить кузов */
export function runRival(c, fighters, me, peds, cars, dt) {
  const ai = c.ai, i = c.in, g = COURSE.gates[ai.gate % COURSE.gates.length];
  if (hypot(g[0] - c.p[0], g[1] - c.p[2]) < COURSE.reach) { ai.gate++; if (ai.job === 'gate') ai.pick = 0; }
  if (hypot(c.p[0] - ai.markX, c.p[2] - ai.markZ) > R.idleStep || ai.mode === 'mend') { ai.markX = c.p[0]; ai.markZ = c.p[2]; ai.idle = 0; } else ai.idle += dt;
  if (ai.mode === 'launch') { ai.t -= dt; i.thr = 1; i.brk = 0; i.hand = false; i.steer = damp(i.steer, ai.t < 1.5 ? ai.sw : 0, 8, dt); if (ai.t <= 0) { ai.mode = 'hunt'; ai.fresh = true; ai.pick = 0; } return false; }
  if (ai.mode === 'mend') { i.thr = 0; i.brk = 1; i.steer = 0; i.hand = false; if ((ai.t -= dt) > 0) return false; ai.mode = 'hunt'; ai.job = ''; ai.pick = 0; ai.repairs--; return true; }
  if (ai.job !== 'flee' && ai.repairs > 0 && c.health < PERS[c.pers].brave) runAway(c, fighters);
  if (ai.job === 'flee') {
    let d = 200; for (const o of fighters) if (o !== c && o.health > 0) d = min(d, span(o, c)); ai.flee += dt;
    if (span(ai.target, c) < 9 || d > 45 && ai.flee > 3 || ai.flee > R.flee) { ai.mode = 'mend'; ai.t = R.mend; return false; }
  } else {
    const t = ai.target; ai.pick -= ai.job === 'car' && !ai.direct ? dt * .45 : dt;                             // в погоне по улицам цель меняют реже
    if (ai.pick <= 0 || !t || t.health <= 0 || ai.ped && ai.ped.state !== 'walk' || ai.job === 'car' && t.p[1] > 2 && !ai.direct && offRoad(t.p[0], t.p[2]) < 0 && ai.pick < 2) pickTarget(c, fighters, me, peds);
    if (ai.ped) { ai.target.p[0] = ai.ped.x; ai.target.p[2] = ai.ped.z; }
  }
  think(ai, c, ai.target, cars, dt); return false;
}
