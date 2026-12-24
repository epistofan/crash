/* ---- зомби: бродят кучками, плетутся к игроку, не умеют уворачиваться ---- */
function freeSpot(x, z, pad = 1) { if (abs(x) > 56 || abs(z) > 38) return false; for (const s of solids) { const [u, v] = uv(s, x, z); if (abs(u) < s.hx + pad && abs(v) < s.hz + pad) return false; } return true; }
function placePed(p, x, z, away) {
  for (let k = 0; k < 60; k++) { const a = x === undefined ? rnd01() * 108 - 54 : x + (rnd01() - .5) * 9, b = z === undefined ? rnd01() * 72 - 36 : z + (rnd01() - .5) * 9; if (freeSpot(a, b) && (!away || hypot(a - away[0], b - away[2]) > 13)) { p.x = a; p.z = b; break; } }
  Object.assign(p, { y: 0, a: rnd01() * 6.28, sp: .5 + rnd01() * .9, ph: rnd01() * 6, state: 'walk', t: rnd01() * 4, turn: 0 }); return p;
}
function makePeds(n, away) { const out = []; while (out.length < n) { const c = placePed({}, undefined, undefined, away); for (let k = 4 + rnd01() * 5 | 0; k-- > 0 && out.length < n;) out.push(placePed({ id: out.length }, c.x, c.z, away)); } return out; }
const DOLLS = 32;
function stepPeds(peds, cars, target, dt, onHit, onAgain) {
  for (const p of peds) {
    p.t -= dt;
    if (p.state === 'gone') continue;
    if (p.state === 'doll') {                               // тело живёт в dolls.js
      stepDoll(p.doll, cars, dt, onAgain); p.x = p.doll.p[6]; p.z = p.doll.p[8];
      if (p.t <= 0 || p.doll.dead) { p.state = 'gone'; p.t = min(p.t, 0); p.doll = null; }
      continue;
    }
    const dx = target.p[0] - p.x, dz = target.p[2] - p.z, d2 = dx * dx + dz * dz;
    if (d2 < 484) p.turn = clamp(wrap(atan2(dz, dx) - p.a), -1, 1); else if (p.t <= 0) { p.turn = rnd01() * 1.6 - .8; p.t = 1 + rnd01() * 3; }
    p.a += p.turn * 1.4 * dt;
    const v = p.sp * (d2 < 484 ? 1.35 : 1), nx = p.x + cos(p.a) * v * dt, nz = p.z + sin(p.a) * v * dt;
    if (d2 > 6 && freeSpot(nx, nz, .4)) { p.x = nx; p.z = nz; p.ph += v * dt * 4; } else if (d2 > 6) p.a += 2.2 * dt; else p.ph += dt * 2;
    for (const c of cars) {
      if (!c.sim) continue;
      const ex = p.x - c.p[0], ez = p.z - c.p[2];
      if (ex * ex + ez * ez > 12 || abs(c.p[1]) > 1.3) continue;
      const r = [ex, .5 - c.p[1], ez], X = qrot(c.q, [1, 0, 0]), Z = qrot(c.q, [0, 0, 1]), lx = dot(r, X), lz = dot(r, Z), px = c.s.half[0] + .22 - abs(lx), pz = c.s.half[2] + .2 - abs(lz);
      if (px <= 0 || pz <= 0) continue;
      const s = hypot(c.v[0], c.v[2]);
      if (s > 3.2) {
        const old = peds.filter(o => o.state === 'doll'); if (old.length >= DOLLS) old.reduce((a, b) => a.t < b.t ? a : b).t = 0;
        p.state = 'doll'; p.t = 16; p.doll = makeDoll(p, c, s, dt);
        for (let i = 0; i < 3; i++) c.v[i] *= .988;
        onHit(p, c, s); break;
      }
      const A = px < pz ? X : Z, m = min(px, pz) * sgn(px < pz ? lx : lz); p.x += A[0] * m; p.z += A[2] * m;
    }
  }
}
