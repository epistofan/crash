/* ---- соперник: охотится с упреждением, отъезжает на разгон, объезжает стены ---- */
const wrap = a => a - Math.round(a / 6.283185) * 6.283185;
function makeAI() { return { mode: 'wait', t: 3, stuck: 0, lost: 0, side: 1, goal: null }; }
function clearance(c, cars, target, ang, far) {            // сколько метров свободно в эту сторону
  const dx = cos(ang), dz = sin(ang);
  for (let d = 2.5; d < far; d += 1.1) {
    const x = c.p[0] + dx * d, z = c.p[2] + dz * d;
    for (const s of solids) { const [u, v] = uv(s, x, z); if (s.t === 'cyl' ? hypot(u, v) < s.hx + 1.2 : abs(u) < s.hx + 1.3 && abs(v) < s.hz + 1.3) return d; }
    for (const o of cars) if (o !== c && o !== target && hypot(o.p[0] - x, o.p[2] - z) < 2.5) return d;
  }
  return far;
}
function think(ai, c, target, cars, dt, W = 55, H = 37) {  // пишет c.in
  const f = qrot(c.q, [1, 0, 0]), head = atan2(f[2], f[0]), sp = dot(c.v, f), dx = target.p[0] - c.p[0], dz = target.p[2] - c.p[2], dist = hypot(dx, dz), i = c.in;
  ai.t -= dt; i.brk = 0; i.hand = false;
  if (c.health <= 0) { i.thr = 0; i.steer = 0; return; }
  if (target.health <= 0) ai.mode = 'wait', ai.t = 1.5;
  ai.lost = c.contact.reduce((a, b) => a + b) < 3 && hypot(...c.v) < 2 ? ai.lost + dt : 0;            // висит на чужой крыше
  if (ai.mode === 'wait') { i.thr = 0; i.brk = 1; i.steer = damp(i.steer, 0, 6, dt); if (ai.t <= 0) ai.mode = 'hunt'; return; }
  if (ai.mode === 'back') { i.thr = -1; i.steer = damp(i.steer, -ai.side, 8, dt); if (ai.t <= 0) { ai.mode = 'hunt'; ai.stuck = 0; } return; }
  ai.stuck = abs(sp) < 1.6 ? ai.stuck + dt : max(0, ai.stuck - dt * 2);
  const lead = clamp(dist / max(hypot(...c.v), 12), 0, 1.5);
  let gx = clamp(target.p[0] + target.v[0] * lead, -W, W), gz = clamp(target.p[2] + target.v[2] * lead, -H, H);
  if (ai.mode === 'hunt') {
    const off = abs(wrap(atan2(gz - c.p[2], gx - c.p[0]) - head));
    if ((dist < 7 && hypot(...c.v) < 4) || (off > 1.7 && dist < 13)) {                                  // вплотную не разогнаться: уходит на новый заход
      ai.mode = 'gap'; ai.t = 2.8; let best = -1;
      for (let k = 0; k < 12; k++) { const a = k * .5236, l = clearance(c, cars, target, a, 26), toT = abs(wrap(a - atan2(dz, dx))), w = l + (toT > 1 ? 9 : 0) - abs(wrap(a - head)) * 3; if (w > best) { best = w; ai.goal = [c.p[0] + cos(a) * l, c.p[2] + sin(a) * l]; } }
    }
  } else if (ai.t <= 0 || dist > 24) ai.mode = 'hunt';
  if (ai.mode === 'gap') [gx, gz] = ai.goal;
  const want = atan2(gz - c.p[2], gx - c.p[0]), gd = hypot(gx - c.p[0], gz - c.p[2]), far = clamp(7 + abs(sp) * .9, 9, 30);
  if (ai.mode === 'gap' && gd < 4) ai.t = 0;
  let bestA = 0, bestC = 1e9, bestL = far;
  for (let k = -7; k <= 7; k++) {
    const a = k * .2, l = clearance(c, cars, target, head + a, far), need = min(far, ai.mode === 'hunt' ? max(3, gd - 1) : far), cost = abs(wrap(want - head - a)) + max(0, 1 - l / need) * 4 + abs(a) * .08;
    if (cost < bestC) { bestC = cost; bestA = a; bestL = l; }
  }
  const err = abs(wrap(want - head)) < .25 && abs(bestA) < .21 ? wrap(want - head) : bestA;
  i.steer = damp(i.steer, clamp(err * 2.6, -1, 1), 10, dt); i.thr = 1;
  if (abs(err) > .95 && sp > 9) i.hand = true;
  if (bestL < far * .8 && sp > sqrt(2 * 7 * max(1, bestL - 2)) && gd > bestL) { i.thr = 0; i.brk = 1; }
  if (ai.stuck > .8) { ai.mode = 'back'; ai.t = rnd01() * .7 + 1.1; ai.side = Math.sign(err) || 1; }
}
/* характеры: me - тяга к игроку, z - любовь к зомби, sw - насколько жмётся к соседу на старте */
const PERS = { devil: { me: 14, z: .1, sw: .5 }, brawler: { me: 0, z: .1, sw: .7 }, ghoul: { me: -8, z: .65, sw: .1 }, heavy: { me: 4, z: .15, sw: .5 }, dandy: { me: -4, z: .35, sw: .2 } };
/* каждый дерётся со всеми: ближайшая удобная жертва, но на игрока одновременно наседают не больше двоих */
function pickTarget(c, fighters, me, peds) {
  const pr = c.pers; c.ai.pick = 4 + rnd01() * 3; c.ai.ped = null;
  const near = c.ai.fresh ? 3 : 1; c.ai.fresh = false;                                 // сразу после старта - только соседи
  if (near === 1 && rnd01() < pr.z || near > 1 && pr.z > .5) {
    let best = 1e9; for (const p of peds) if (p.state === 'walk') { const d = hypot(p.x - c.p[0], p.z - c.p[2]) * (.8 + rnd01() * .4); if (d > 6 && d < best) { best = d; c.ai.ped = p; } }
    if (c.ai.ped && best < 45) { c.ai.target = { p: [0, 0, 0], v: [0, 0, 0], health: 1 }; return; } c.ai.ped = null;
  }
  const on = fighters.filter(o => o !== c && o !== me && o.ai.target === me && o.health > 0).length; let best = 1e9; c.ai.target = null;
  for (const o of fighters) if (o !== c && o.health > 0) { const d = hypot(o.p[0] - c.p[0], o.p[2] - c.p[2]) * (.7 + rnd01() * .6) * near - (o === me ? pr.me - (on >= 2 ? 40 : 0) : 0); if (d < best) { best = d; c.ai.target = o; } }
}
function runRival(c, fighters, me, peds, block, dt) {
  const ai = c.ai;
  if (ai.mode === 'launch') { ai.t -= dt; c.in.thr = 1; c.in.brk = 0; c.in.hand = false; c.in.steer = damp(c.in.steer, ai.t < 1.5 ? ai.sw : 0, 8, dt); if (ai.t <= 0) { ai.mode = 'hunt'; ai.fresh = true; } return; }
  ai.pick = (ai.pick || 0) - dt;
  if (ai.pick <= 0 || !ai.target || ai.target.health <= 0 || (ai.ped && ai.ped.state !== 'walk')) pickTarget(c, fighters, me, peds);
  if (ai.ped) { ai.target.p[0] = ai.ped.x; ai.target.p[2] = ai.ped.z; }
  if (ai.target) think(ai, c, ai.target, block, dt); else { c.in.thr = 0; c.in.brk = 1; }
}
const rnd01 = () => Math.random();
/* урон: таранишь носом - бережёшь себя, подставил бок или зад - получаешь больше */
const armOf = (e, tough) => { const nose = dot(e.away, qrot(e.c.q, [1, 0, 0])) < -.6; return e.foe ? tough ? (nose ? 0 : -2.6) : (nose ? .55 : -.6) : tough ? .85 : 0; };
