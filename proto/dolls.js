/* ---- рэгдолл: 15 точек на стержнях (Верле). Считаются только сбитые, улёгшиеся засыпают ---- */
// 0 голова, 1 шея, 2 таз, 3-4 плечи, 5-6 локти, 7-8 кисти, 9-10 колени, 11-12 стопы, 13-14 бёдра. Чётные/вторые в паре справа
const DP = 15, DR = [.13, .1, .12, .09, .09, .06, .06, .06, .06, .08, .08, .07, .07, .1, .1];
const DPOSE = [0, 1.66, 0, 0, 1.42, 0, 0, .86, 0, 0, 1.33, -.27, 0, 1.33, .27, .28, 1.32, -.29, .28, 1.32, .29, .56, 1.33, -.29, .56, 1.33, .29, .02, .45, -.12, .02, .45, .12, 0, .07, -.12, 0, .07, .12, 0, .84, -.12, 0, .84, .12];
const DLINK = [], DMIN = [[9, 10, .16], [11, 12, .14], [7, 8, .14], [0, 2, .62], [0, 13, .6], [0, 14, .6], [3, 9, .42], [4, 10, .42], [13, 11, .4], [14, 12, .4], [3, 7, .26], [4, 8, .26], [5, 2, .2], [6, 2, .2], [7, 2, .18], [8, 2, .18]];
for (const [a, b] of [[3, 4], [13, 14], [3, 13], [4, 14], [3, 14], [4, 13], [1, 3], [1, 4], [1, 2], [2, 13], [2, 14], [1, 13], [1, 14], [0, 1], [0, 3], [0, 4], [3, 5], [4, 6], [5, 7], [6, 8], [13, 9], [14, 10], [9, 11], [10, 12]])
  DLINK.push([a * 3, b * 3, hypot(DPOSE[a * 3] - DPOSE[b * 3], DPOSE[a * 3 + 1] - DPOSE[b * 3 + 1], DPOSE[a * 3 + 2] - DPOSE[b * 3 + 2]), a === 0 && b > 1 ? .35 : 1]);
function makeDoll(ped, c, s, dt) {
  const d = { p: new Float64Array(DP * 3), q: new Float64Array(DP * 3), still: 0, sleep: false, again: .8, age: 0, ped }, ca = cos(ped.a), sa = sin(ped.a), y0 = ped.y || 0;
  const lift = 1 + s * (.1 + rnd01() * .13);
  for (let i = 0; i < DP; i++) {
    const x = DPOSE[i * 3], z = DPOSE[i * 3 + 2], k = min(.75, .2 + s * .013) * (1.5 - DPOSE[i * 3 + 1] * .55) + .08 * rnd01(), v = [c.v[0] * k + rnd01() - .5, lift + rnd01() * .6, c.v[2] * k + rnd01() - .5];
    const p = [ped.x + x * ca - z * sa, y0 + DPOSE[i * 3 + 1], ped.z + x * sa + z * ca];
    for (let j = 0; j < 3; j++) { d.p[i * 3 + j] = p[j]; d.q[i * 3 + j] = p[j] - v[j] * dt; }
  }
  return d;
}
function stepDoll(d, cars, dt, onAgain) {
  const { p, q } = d, cx = p[6], cz = p[8]; d.again -= dt; d.age += dt;
  const near = cars.filter(c => (c.p[0] - cx) ** 2 + (c.p[2] - cz) ** 2 < 16);
  if (d.sleep) { if (!near.some(c => c.sim && hypot(...c.v) > .5)) return; d.sleep = false; d.still = 0; }
  for (const c of near) pose(c);
  const cap = 60 * dt, rocks = solids.filter(s => abs(cx - s.cx) < s.rx + 2 && abs(cz - s.cz) < s.rz + 2); let big = 0;
  for (let i = 0; i < DP * 3; i++) { const v = clamp((p[i] - q[i]) * .9985, -cap, cap); q[i] = p[i]; p[i] += v - (i % 3 === 1 ? CAR_G * dt * dt : 0); }
  for (let it = 0; it < 4; it++) {
    for (const [a, b, l, k] of DLINK) {
      const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], r = sqrt(x * x + y * y + z * z) || 1e-6, e = (r - l) / r * .5 * k;
      p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; p[b] -= x * e; p[b + 1] -= y * e; p[b + 2] -= z * e;
    }
    for (const [i, j, l] of DMIN) {                       // чтобы не складывался в ноль и колени не гнулись сквозь тело
      const a = i * 3, b = j * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], r = sqrt(x * x + y * y + z * z) || 1e-6; if (r >= l) continue;
      const e = (r - l) / r * .4; p[a] += x * e; p[a + 1] += y * e; p[a + 2] += z * e; p[b] -= x * e; p[b + 1] -= y * e; p[b + 2] -= z * e;
    }
    if (it === 1 || it === 3) for (let i = 0; i < DP; i++) dollPoint(d, i, near, rocks, dt, onAgain);
  }
  for (let i = 0; i < DP * 3; i++) big = max(big, abs(p[i] - q[i]));
  if (!(big < 5)) { d.dead = true; return; }
  d.still = big < (d.age > 5 ? .02 : .0035) ? d.still + dt : 0;
  if (d.still > .4) { d.sleep = true; q.set(p); }
}
const FLOOR = { y: 0, n: UP };
function dollPoint(d, i, near, rocks, dt, onAgain) {
  const { p, q } = d, m = i * 3, r = DR[i];
  const stop = (n, depth, vs, bounce, fr) => {            // вытолкнуть и поправить скорость относительно поверхности
    let vn = 0; const v = [0, 0, 0]; for (let j = 0; j < 3; j++) { v[j] = (p[m + j] - q[m + j]) / dt - vs[j]; vn += v[j] * n[j]; }
    for (let j = 0; j < 3; j++) { p[m + j] += n[j] * depth; const t = v[j] - n[j] * vn, w = vn < 0 ? t * (1 - fr) - n[j] * vn * bounce : v[j]; q[m + j] = p[m + j] - (w + vs[j]) * dt; }
  };
  for (const c of near) {
    const X = c.X, Z = c.Z, O = c.O, dx = p[m] - O[0], dy = p[m + 1] - O[1], dz = p[m + 2] - O[2];                    // дешёвая отсечка
    if (abs(dx * X[0] + dy * X[1] + dz * X[2]) > c.s.half[0] + r + .1 || abs(dx * Z[0] + dy * Z[1] + dz * Z[2]) > c.s.half[2] + r + .1) continue;
    const P = [p[m], p[m + 1], p[m + 2]], l = toLocal(c, P), vc = velAt(c, P), vl = turnIn(c, [(P[0] - q[m]) / dt - vc[0], (P[1] - q[m + 1]) / dt - vc[1], (P[2] - q[m + 2]) / dt - vc[2]]), o = inside(c, l, vl, r, false, 0, 0);
    if (!o) continue;
    const s = hypot(...c.v); if (s > 5 && d.again <= 0) { d.again = 1.2; onAgain(d, c, s); }
    let n = comb(c.X, c.Y, c.Z, o.n);
    if (o.n[0] > .5 && s > 6) n = norm(add(n, mul(c.Y, i === 11 || i === 12 ? .75 : .5)));    // нос подкидывает, как лопата
    stop(n, min(o.depth, .3), vc, .18, .1);
  }
  for (const s of rocks) {
    if (abs(p[m] - s.cx) > s.rx + r || abs(p[m + 2] - s.cz) > s.rz + r) continue;
    const [u, v] = uv(s, p[m], p[m + 2]), top = topOf(s, clamp(u, -s.hx, s.hx));
    if (p[m + 1] > top - .06) continue;
    if (s.t === 'cyl') { const h = hypot(u, v) || 1e-4, e = s.hx + r - h; if (e > 0) stop([(u * s.cs - v * s.sn) / h, 0, (u * s.sn + v * s.cs) / h], e, [0, 0, 0], .2, .2); continue; }
    const a = s.hx + r - abs(u), b = s.hz + r - abs(v); if (a <= 0 || b <= 0) continue;
    if (s.t === 'wedge' && u < 0) { if (b < .4) stop([-s.sn * sgn(v), 0, s.cs * sgn(v)], b, [0, 0, 0], .2, .2); continue; }
    if (a < b) stop([s.cs * sgn(u), 0, s.sn * sgn(u)], a, [0, 0, 0], .2, .2); else stop([-s.sn * sgn(v), 0, s.cs * sgn(v)], b, [0, 0, 0], .2, .2);
  }
  const g = rocks.length ? ground(p[m], p[m + 2], p[m + 1] + .35) : FLOOR, e = g.y + r - p[m + 1];
  if (e > 0) stop(g.n, e, [0, 0, 0], .22, .16);
}
