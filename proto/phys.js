/* Аварийное ядро. Порт на JS с GRIDLOCK '02 (OminousIndustries/gridlock-02, Unlicense).
   Оси машины: +x нос, +y вверх, +z вправо. Метры, килограммы, секунды. Шаг 1/120 с. */
const LX = 7, LY = 3, LZ = 4, LN = 84;
const PART = { BUMP_F: 0, BUMP_R: 1, HOOD: 2, TRUNK: 3, DOOR_FL: 4, DOOR_FR: 5, DOOR_RL: 6, DOOR_RR: 7, GLASS_F: 8, GLASS_R: 9, GLASS_L: 10, GLASS_RT: 11, WHEEL: 12, LAMP_L: 16, LAMP_R: 17 };
const CAR_G = 11.5, SUSP_REST = .42;
const { abs, min, max, sqrt, sin, cos, atan, atan2, exp, hypot } = Math;
const clamp = (v, a, b) => !(v >= a) ? a : v > b ? b : v, sat = v => clamp(v, 0, 1), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => mix(b, a, exp(-k * dt)), sgn = v => v < 0 ? -1 : 1;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => sqrt(dot(a, a));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a); return l > 1e-8 ? mul(a, 1 / l) : [0, 1, 0]; };
const acc = (a, b, s) => { a[0] += b[0] * s; a[1] += b[1] * s; a[2] += b[2] * s; };       // a += b*s на месте
const comb = (X, Y, Z, l) => [X[0] * l[0] + Y[0] * l[1] + Z[0] * l[2], X[1] * l[0] + Y[1] * l[1] + Z[1] * l[2], X[2] * l[0] + Y[2] * l[1] + Z[2] * l[2]];
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qaxis = (v, a) => { const s = sin(a / 2); return [v[0] * s, v[1] * s, v[2] * s, cos(a / 2)]; };
const qnorm = q => { const l = hypot(q[0], q[1], q[2], q[3]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };

/* ---- машины ---- */
const KINDS = {
  muscle: { half: [2.46, .56, .97], cy: .74, wheelR: .34, wheelW: .26, axF: 1.44, axR: -1.36, track: .80, mass: 1610, power: 300, vmax: 71, grip: 1.06, brake: .98, steer: .60, cgY: .46, drive: 0, susp: .20, doorX: .05, rear: false,
    top: [.62, .68, .95, 1, .80, .66, .56], feel: { front: 1.05, rear: 1, lean: .8, turn: 1.15, hand: 1.2, spin: 1.35, gears: 4, red: 6200, pull: 1 } },
  sedan: { half: [2.64, .62, .97], cy: .80, wheelR: .33, wheelW: .22, axF: 1.56, axR: -1.42, track: .80, mass: 1650, power: 150, vmax: 52, grip: 1.02, brake: .95, steer: .60, cgY: .50, drive: 0, susp: .23, doorX: .25, rear: true,
    top: [.60, .66, .97, 1, .76, .64, .54], feel: { front: 1.02, rear: 1.08, lean: .92, turn: 1, hand: 1, spin: .94, gears: 4, red: 5600, pull: 1 } },
  suv: { half: [2.52, .82, 1.02], cy: 1.06, wheelR: .40, wheelW: .26, axF: 1.52, axR: -1.50, track: .86, mass: 2550, power: 230, vmax: 49, grip: .96, brake: .88, steer: .56, cgY: .74, drive: .5, susp: .29, doorX: .40, rear: true,
    top: [.94, 1, 1, 1, .86, .66, .60], feel: { front: .98, rear: 1.08, lean: 1, turn: .85, hand: .85, spin: .93, gears: 5, red: 5400, pull: 1 } },
};
const id3 = (i, j, k) => (i * LY + j) * LZ + k;
for (const s of Object.values(KINDS)) {       // оболочка: где кожа машины, насколько каждый узел может уйти и как легко гнётся
  const [hx, hy, hz] = s.half, sx = 2 * hx / 6, sy = hy, sz = 2 * hz / 3, m = s.mass;
  const h = s.hull = { rest: new Float64Array(252), shape: new Float64Array(252), lo: new Float64Array(252), hi: new Float64Array(252), give: new Float64Array(LN), skin: [], tuck: .84, low: s.cy - hy + .05, yield: m * 11.5, R: len(s.half) + .15 };
  for (let i = 0; i < LX; i++) for (let j = 0; j < LY; j++) for (let k = 0; k < LZ; k++) {
    const n = id3(i, j, k), e = min(i, 6 - i), x = mix(-hx, hx, i / 6), z = mix(-hz, hz, k / 3);
    h.rest.set([x, s.cy + mix(-hy, hy, j / 2), z], n * 3);
    h.shape.set([x, j ? mix(h.low, s.cy - hy + 2 * hy * s.top[i], j / 2) : h.low + (e ? 0 : .06), j === 2 ? z * h.tuck : z], n * 3);
    if (!e || j !== 1 || !k || k === 3) h.skin.push(n);
    const cx = min(sx * (e === 0 ? .9 : e === 1 ? .68 : .2), e ? .62 : .95), cz = !k || k === 3 ? min(sz * .72, .46) : .22, cy = j === 2 ? min(sy * .6, .55) : .16;
    h.lo.set([i < 3 ? -.12 : -cx, -cy, k < 2 ? -.14 : -cz], n * 3);
    h.hi.set([i > 3 ? .12 : cx, j === 0 ? .22 : j === 2 && e === 1 ? .44 : .26, k < 2 ? cz : .14], n * 3);
    h.give[n] = e === 0 ? 1 : e === 1 ? .7 : j === 2 ? .5 : .34;
  }
  const b = s.half.map(v => v * v);
  h.invI = [1 / (m * (b[1] + b[2]) * .42), 1 / (m * (b[0] + b[2]) * .30), 1 / (m * (b[0] + b[1]) * .34)];
}
const LINKS = [];
for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]])
  for (let i = 0; i < LX; i++) for (let j = 0; j < LY; j++) for (let k = 0; k < LZ; k++) {
    const x = i + a, y = j + b, z = k + c;
    if (x < LX && y >= 0 && y < LY && z >= 0 && z < LZ) LINKS.push([id3(i, j, k) * 3, id3(x, y, z) * 3, abs(a) + abs(b) + abs(c) === 1 ? .30 : .16]);
  }

function makeCar(kind, id, p, yaw = 0, v = 0, gen = id + 7) {
  const s = KINDS[kind];
  return { kind, s, h: s.hull, id, gen, sim: false, driver: false, p: [...p], q: qaxis([0, 1, 0], -yaw), v: [cos(yaw) * v, 0, sin(yaw) * v], w: [0, 0, 0],
    in: { thr: 0, brk: 0, steer: 0, hand: false }, d: new Float64Array(252), dv: new Float64Array(252), set: new Float64Array(252), pin: new Uint8Array(LN),
    soft: false, bent: false, dirty: true, crushT: 0, steer: 0, thr: 0, rpm: 850, gear: v ? 3 : 1, shiftT: 0, spin: [0, 0, 0, 0], wv: [0, 1, 2, 3].map(() => v / s.wheelR), toe: [0, 0, 0, 0], susp: [.42, .42, .42, .42], slip: [0, 0, 0, 0], contact: [0, 0, 0, 0],
    health: 1, hitT: 9, hitV: 0, broken: 0, loose: 0, flipT: 0, idle: 0,
    P: new Float64Array(252), lo: [0, 0, 0], hi: [0, 0, 0], move: [0, 0, 0], v0: [0, 0, 0], work: 0, bang: 0, slide: 0, im: 1 / s.mass, deep: false };
}
/* смещение точки кузова: трилинейно по решётке. То же самое делает вершинный шейдер */
function latticeAt(s, d, x, y, z) {
  const u = clamp((x / s.half[0] * .5 + .5) * 6, 0, 5.999), v = clamp(((y - s.cy) / s.half[1] * .5 + .5) * 2, 0, 1.999), w = clamp((z / s.half[2] * .5 + .5) * 3, 0, 2.999);
  const i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k;
  let X = 0, Y = 0, Z = 0;
  for (let q = 0; q < 8; q++) {
    const e = q & 1, f = q >> 1 & 1, g = q >> 2, t = (e ? a : 1 - a) * (f ? b : 1 - b) * (g ? c : 1 - c), n = id3(i + e, j + f, k + g) * 3;
    X += d[n] * t; Y += d[n + 1] * t; Z += d[n + 2] * t;
  }
  return [X, Y, Z];
}
function wheelHub(s, w, susp, d) {
  const h = [w < 2 ? s.axF : s.axR, s.wheelR, w & 1 ? s.track : -s.track];
  if (d) { const b = latticeAt(s, d, ...h); h[0] += b[0] * .8; h[1] += b[1] * .3; h[2] += b[2] * .8; }
  h[1] += (susp - SUSP_REST) * s.susp;
  return h;
}
function wheelBend(s, w, d) {
  const x = w < 2 ? s.axF : s.axR, y = s.wheelR, z = w & 1 ? s.track : -s.track, q = (a, b) => latticeAt(s, d, x + a, y + b, z)[2];
  return [clamp((q(.5, 0) - q(-.5, 0)) * .9, -.32, .32), clamp((q(0, .5) - q(0, 0)) * 1.1, -.42, .42)];
}

/* ---- мир: плоскость и твёрдые тела ---- */
const solids = [];
function solid(t, cx, cz, hx, hz, a, y0, ya, yb) { const s = { t, cx, cz, hx, hz, cs: cos(a), sn: sin(a), a, y0, ya, yb }; s.rx = t === 'cyl' ? hx : abs(s.cs) * hx + abs(s.sn) * hz; s.rz = t === 'cyl' ? hx : abs(s.sn) * hx + abs(s.cs) * hz; solids.push(s); return s; }
const uv = (s, x, z) => [(x - s.cx) * s.cs + (z - s.cz) * s.sn, -(x - s.cx) * s.sn + (z - s.cz) * s.cs];
const inFoot = (s, u, v) => s.t === 'cyl' ? u * u + v * v <= s.hx * s.hx : abs(u) <= s.hx && abs(v) <= s.hz;
const slopeOf = s => s.t === 'wedge' ? (s.yb - s.ya) / (2 * s.hx) : 0;
const topOf = (s, u) => s.t === 'wedge' ? s.ya + (s.yb - s.ya) * clamp(u + s.hx, 0, 2 * s.hx) / (2 * s.hx) : s.yb;
const UP = [0, 1, 0], upOf = s => { const k = slopeOf(s); return k ? norm([-k * s.cs, 1, -k * s.sn]) : UP; };
function ground(x, z, yMax) {
  let y = 0, n = UP;
  for (const s of solids) {
    if (abs(x - s.cx) > s.rx || abs(z - s.cz) > s.rz) continue;
    const [u, v] = uv(s, x, z);
    if (!inFoot(s, u, v)) continue;
    const t = topOf(s, u);
    if (t <= yMax && t > y) { y = t; n = upOf(s); }
  }
  return { y, n };
}

/* ---- тело на время одного шага ---- */
function pose(c) {
  c.X = qrot(c.q, [1, 0, 0]); c.Y = qrot(c.q, UP); c.Z = qrot(c.q, [0, 0, 1]);
  c.O = [...c.p]; c.G = add(c.p, mul(c.Y, c.s.cgY)); c.im = 1 / c.s.mass;
}
function setShell(c) {
  pose(c);
  c.work = c.bang = c.slide = 0; c.deep = false; c.v0 = [...c.v]; c.move = [0, 0, 0];
  const { X, Y, Z, O, P, h, d, lo, hi } = c;
  lo.fill(1e9); hi.fill(-1e9);
  for (const n of h.skin) {
    const m = n * 3, a = h.shape[m] + d[m], b = h.shape[m + 1] + d[m + 1], e = h.shape[m + 2] + d[m + 2];
    for (let i = 0; i < 3; i++) { const q = P[m + i] = O[i] + X[i] * a + Y[i] * b + Z[i] * e; if (q < lo[i]) lo[i] = q; if (q > hi[i]) hi[i] = q; }
  }
}
const turnIn = (c, a) => [dot(a, c.X), dot(a, c.Y), dot(a, c.Z)], toLocal = (c, p) => turnIn(c, sub(p, c.O)), toWorld = (c, l) => add(c.O, comb(c.X, c.Y, c.Z, l));
const velAt = (c, p) => add(c.v, cross(c.w, sub(p, c.G)));
const spinOf = (c, t) => { if (!c.im) return [0, 0, 0]; const l = turnIn(c, t), i = c.h.invI; return comb(c.X, c.Y, c.Z, [l[0] * i[0], l[1] * i[1], l[2] * i[2]]); };
function push(c, p, J) { acc(c.v, J, c.im); acc(c.w, spinOf(c, cross(sub(p, c.G), J)), 1); }
function roof(c, x) { const s = c.s, u = clamp((x / s.half[0] * .5 + .5) * 6, 0, 5.999), i = u | 0; return s.cy + s.half[1] * (2 * mix(s.top[i], s.top[i + 1], u - i) - 1); }
const FACE = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
/* точка внутри смятого кузова? Возвращает выход через ту сторону, откуда вошла */
function inside(c, l, vl, rad, sides, over, under) {
  const s = c.s, h = c.h, [hx, hy, hz0] = s.half, [x, y, z] = l;
  if (!(abs(x) <= hx + rad + .15) || abs(z) > hz0 + rad + .15 || y < h.low - rad - .1 || y > s.cy + hy + rad + .2) return null;
  const hz = hz0 * mix(1, h.tuck, sat((y - s.cy + hy * .3) / hy));
  let ty = roof(c, x), xf = hx, xr = -hx, zl = -hz, zr = hz;
  if (c.bent || c.soft) {
    xf += latticeAt(s, c.d, hx, y, z)[0]; xr += latticeAt(s, c.d, -hx, y, z)[0];
    zr += latticeAt(s, c.d, x, y, hz0)[2]; zl += latticeAt(s, c.d, x, y, -hz0)[2]; ty += latticeAt(s, c.d, x, s.cy + hy, z)[1];
  }
  const D = [xf - x + rad, x - xr + rad, zr - z + rad, z - zl + rad, ty - y + rad, y - h.low + rad], In = [-vl[0], vl[0], -vl[2], vl[2], -vl[1], vl[1]];
  let best = 1e9, b = -1;
  for (let k = 0; k < 6; k++) {
    if (D[k] <= 0) return null;
    if (sides && k > 3) continue;
    const way = k === 4 ? D[k] + over : k === 5 ? D[k] + under : D[k], i = max(In[k], 0);
    let q = way / (i + .5);
    if (way > D[k] && way > .16 + .03 * i) q *= 5;
    if (q < best) { best = q; b = k; }
  }
  return b < 0 ? null : { n: FACE[b], depth: D[b] };
}

/* ---- поиск контактов ---- */
let hits = [];
const hit = (a, b, p, n, depth, na, nb, grip, wide = 1) => { const h = { a, b, p, n, depth, na, nb, grip, wide, cap: 1e18, e: 0, jn: 0, jt: 0, left: 0, part: 1, mid: 0, level: false }; hits.push(h); return h; };
function wayOut(id, near, p, v, from) {
  const s = solids[id], [u, w] = uv(s, p[0], p[2]);
  if (p[1] <= s.y0 || !inFoot(s, u, w)) return null;
  const ty = topOf(s, u);
  if (p[1] >= ty) return null;
  let best = 1e9, out = null, first = true;
  const face = (m, d, side) => {
    if (d < 0) return;
    let q = d / (max(-dot(v, m), 0) + .5);
    if (dot(sub(from, p), m) + .25 < d) q += 20;
    if (side && (d > .02 || !first)) for (const o of near) if (o !== id) {
      const r = solids[o], t = add(p, mul(m, d + .04)), [a, b] = uv(r, t[0], t[2]);
      if (t[1] > r.y0 && inFoot(r, a, b) && t[1] < topOf(r, a)) { q += 10; break; }
    }
    first = false;
    if (q < best) { best = q; out = { n: m, depth: d }; }
  };
  const up = upOf(s), dt = (ty - p[1]) * up[1];
  if (dt < .07 && from[1] > ty - .1) return { n: up, depth: dt };
  face(up, dt, false);
  if (s.y0 > .5) face([0, -1, 0], p[1] - s.y0, false);
  if (s.t === 'cyl') {
    const r = hypot(u, w);
    face(r > .01 ? [(u * s.cs - w * s.sn) / r, 0, (u * s.sn + w * s.cs) / r] : norm([from[0] - p[0], 0, from[2] - p[2]]), s.hx - r, true);
  } else {
    face([s.cs, 0, s.sn], s.hx - u, true);
    if (s.t === 'box') face([-s.cs, 0, -s.sn], s.hx + u, true);
    face([-s.sn, 0, s.cs], s.hz - w, true); face([s.sn, 0, -s.cs], s.hz + w, true);
  }
  return out;
}
function touchWorld(c) {
  const { P, h, lo, hi } = c, at = n => [P[n * 3], P[n * 3 + 1], P[n * 3 + 2]];
  if (lo[1] < .02) for (const n of h.skin) if (P[n * 3 + 1] < 0) hit(c, null, at(n), UP, -P[n * 3 + 1], n, -1, .42);
  const near = [];
  solids.forEach((q, i) => { if (!(q.y0 > hi[1] || max(q.ya, q.yb) < lo[1] || q.cx + q.rx < lo[0] || q.cx - q.rx > hi[0] || q.cz + q.rz < lo[2] || q.cz - q.rz > hi[2])) near.push(i); });
  for (const id of near) {
    const q = solids[id];
    for (const nd of h.skin) {
      const p = at(nd);
      if (abs(p[0] - q.cx) > q.rx || abs(p[2] - q.cz) > q.rz) continue;
      const vp = velAt(c, p), o = wayOut(id, near, p, vp, c.G);
      if (!o) continue;
      let { n, depth } = o;
      if (n[1] < .3 && q.t !== 'cyl') {        // нос заезжает на ступеньку, а не втыкается в неё
        const lift = topOf(q, clamp(uv(q, p[0], p[2])[0], -q.hx, q.hx)) - p[1];
        if (lift < .27 && c.G[1] + .1 > p[1] + lift && dot(n, c.X) * (dot(vp, c.X) + c.in.thr) < 0) { n = norm([n[0] * .45, n[1] * .45 + 1, n[2] * .45]); depth = lift * n[1]; }
      }
      hit(c, null, p, n, depth, nd, -1, n[1] > .7 ? .42 : .20);
    }
    const rad = q.t === 'cyl' ? q.hx : 0;      // столбы и углы проскальзывают между узлами: проверяем их рёбра против кузова
    if (rad > .6) continue;
    for (let e = 0; e < (rad ? 1 : 4); e++) {
      const u = rad ? 0 : e & 1 ? q.hx : -q.hx, v = rad ? 0 : e & 2 ? q.hz : -q.hz, x = q.cx + u * q.cs - v * q.sn, z = q.cz + u * q.sn + v * q.cs;
      if (x < lo[0] - rad || x > hi[0] + rad || z < lo[2] - rad || z > hi[2] + rad) continue;
      const y0 = max(q.y0, lo[1]), y1 = min(topOf(q, u), hi[1]);
      if (y1 < y0 + (rad ? .03 : .24)) continue;
      let bn, bd = 1e9, by = 0;
      for (let k = 0; k < 4; k++) {
        const p = [x, mix(y0, y1, .1 + .8 * k / 3), z], o = inside(c, toLocal(c, p), mul(turnIn(c, velAt(c, p)), -1), rad, c.Y[1] > .6, 0, 0);
        if (o && o.depth < bd) { bd = o.depth; bn = o.n; by = p[1]; }
      }
      if (bn) hit(c, null, [x, by, z], mul(comb(c.X, c.Y, c.Z, bn), -1), bd, -1, -1, .22, rad ? 3.2 : 2.2);
    }
  }
}
function touchPair(a, b) {
  for (let i = 0; i < 3; i++) if (a.lo[i] > b.hi[i] || b.lo[i] > a.hi[i]) return;
  const level = dot(a.Y, b.Y) > .75;
  for (let side = 0; side < 2; side++) {
    const p = side ? b : a, q = side ? a : b;
    for (const nd of p.h.skin) {
      const w = [p.P[nd * 3], p.P[nd * 3 + 1], p.P[nd * 3 + 2]];
      if (w[0] < q.lo[0] || w[0] > q.hi[0] || w[1] < q.lo[1] || w[1] > q.hi[1] || w[2] < q.lo[2] || w[2] > q.hi[2]) continue;
      let over = 0, under = 0;
      const lq = toLocal(q, w);
      if (level && !(p.s.mass > 2.2 * q.s.mass && len(sub(p.v, q.v)) > 15)) { const lp = toLocal(p, w); over = max(0, lp[1] - p.h.low); under = max(0, roof(p, lp[0]) - lp[1]); }
      const o = inside(q, lq, turnIn(q, sub(velAt(p, w), velAt(q, w))), 0, false, over, under);
      if (!o) continue;
      let n = comb(q.X, q.Y, q.Z, o.n);
      const flat = level && abs(n[1]) < .65;
      if (flat) n = norm([n[0], 0, n[2]]);
      const h = side ? hit(a, b, w, mul(n, -1), o.depth, -1, nd, .25) : hit(a, b, w, n, o.depth, nd, -1, .25);
      if (flat) { h.level = true; h.mid = (max(w[1] - over, w[1] - lq[1] + q.h.low) + min(w[1] + under, w[1] - lq[1] + roof(q, lq[0]))) * .5; }
    }
  }
}

/* ---- металл ---- */
function nodeNoise(gen, n, ch) {               // -1..1, у каждой машины свой постоянный узор
  let h = Math.imul(gen, 73856093) ^ Math.imul(n, 19349663) ^ Math.imul(ch, 83492791);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h & 0xffff) / 32768 - 1;
}
function clampNode(h, d, m) { for (let i = m; i < m + 3; i++) d[i] = clamp(d[i], h.lo[i], h.hi[i]); }
let full = 0;                                  // какая доля хода металла уже израсходована
const W = new Float64Array(LN), DD = new Float64Array(252);
function dent(c, node, at, m, depth) {         // вдавить кожу вдоль m; вернуть, сколько глубины забрал металл
  const h = c.h, d = c.d;
  if (depth <= 0) return 0;
  const used = n => { let cap = 0, t = 0; for (let i = 0; i < 3; i++) { cap += abs(m[i]) * (m[i] > 0 ? h.hi[n * 3 + i] : -h.lo[n * 3 + i]); t += d[n * 3 + i] * m[i]; } return t / max(.05, cap); };
  const fold = (n, a) => {                     // панель, которую жмут с торца, складывается: следующий ряд узлов вспучивается
    const i = n / 12 | 0, j = (n / 4 | 0) % 3, k = n % 4;
    if (abs(m[0]) > .6) {
      const q = i + (m[0] > 0 ? 1 : -1);
      if (q < 0 || q >= LX) return;
      const b = id3(q, j, k), r = .7 + .3 * nodeNoise(c.gen, b, 1), side = !k || k === 3;
      if (j === 2) d[b * 3 + 1] += a * .66 * r * (side ? .55 : 1);
      if (side) d[b * 3 + 2] += (k ? 1 : -1) * a * .2 * r;
      clampNode(h, d, b * 3);
    } else if (m[1] < -.6 && j === 2) for (const e of [0, 3]) { const b = id3(i, 1, e); d[b * 3 + 2] += (e ? 1 : -1) * a * .16; clampNode(h, d, b * 3); }
    const t = [0, nodeNoise(c.gen, n, 2), nodeNoise(c.gen, n, 3)], tm = dot(t, m);
    for (let i = 0; i < 3; i++) d[n * 3 + i] += (t[i] - m[i] * tm) * a * .2;
    clampNode(h, d, n * 3);
  };
  c.soft = true; c.crushT = 0;
  if (node >= 0) {
    const q = node * 3, o = [d[q], d[q + 1], d[q + 2]];
    for (let i = 0; i < 3; i++) d[q + i] += m[i] * depth;
    clampNode(h, d, q); c.pin[node] = 1;
    const got = dot([d[q] - o[0], d[q + 1] - o[1], d[q + 2] - o[2]], m);
    fold(node, got); full = max(full, used(node));
    return got;
  }
  const q0 = latticeAt(c.s, d, ...at);
  for (const n of h.skin) {
    const x = h.shape[n * 3] - at[0], y = (h.shape[n * 3 + 1] - at[1]) * .45, z = h.shape[n * 3 + 2] - at[2];
    W[n] = x * m[0] + y * m[1] + z * m[2] > .5 ? 0 : exp(-(x * x + y * y + z * z) / .3);
  }
  for (let it = 0; it < 2; it++) {
    DD.fill(0);
    for (const n of h.skin) for (let i = 0; i < 3; i++) DD[n * 3 + i] = m[i] * W[n];
    const ww = max(.12, dot(latticeAt(c.s, DD, ...at), m)), left = depth - dot(sub(latticeAt(c.s, d, ...at), q0), m);
    if (left < .002) break;
    for (const n of h.skin) {
      if (W[n] < .02) continue;
      const a = min(left * W[n] / ww, depth * 1.6);
      for (let i = 0; i < 3; i++) d[n * 3 + i] += m[i] * a;
      clampNode(h, d, n * 3);
      if (W[n] > .5) c.pin[n] = 1;
      if (W[n] > .35 && !it) { fold(n, a * .7); full = max(full, used(n) * W[n]); }
    }
  }
  return max(0, dot(sub(latticeAt(c.s, d, ...at), q0), m));
}
const WAS = new Float64Array(252);
function bendStep(c, kick, dt) {               // шаг решётки: пружины к запомненной форме, связи, текучесть
  const { h, d, dv, set, pin } = c, { rest, give } = h;
  WAS.set(d); c.crushT += dt;
  let big = 0;
  for (let n = 0, m = 0; n < LN; n++, m += 3) {
    if (pin[n]) { dv[m] = dv[m + 1] = dv[m + 2] = 0; continue; }
    const g = give[n], w = mix(54, 27, g), f = 1 / (1 + .6 * w * dt);
    for (let i = 0; i < 3; i++) dv[m + i] = (dv[m + i] + (set[m + i] - d[m + i]) * w * w * dt - kick[i] * .2 * g) * f;
    const l = hypot(dv[m], dv[m + 1], dv[m + 2]), k = l > 22 ? 22 / l : 1;
    for (let i = 0; i < 3; i++) d[m + i] += (dv[m + i] *= k) * dt;
  }
  for (let it = 0; it < 2; it++) for (const [a, b, kk] of LINKS) {
    const rx = rest[a] - rest[b], ry = rest[a + 1] - rest[b + 1], rz = rest[a + 2] - rest[b + 2];
    const x = rx + d[a] - d[b], y = ry + d[a + 1] - d[b + 1], z = rz + d[a + 2] - d[b + 2], la = sqrt(x * x + y * y + z * z);
    const X = rx + set[a] - set[b], Y = ry + set[a + 1] - set[b + 1], Z = rz + set[a + 2] - set[b + 2], lb = sqrt(X * X + Y * Y + Z * Z), l0 = sqrt(rx * rx + ry * ry + rz * rz);
    if (la < 1e-4) continue;
    let k = kk, e = la - lb;
    if (la > l0 * 1.08) { k = .45; e = max(e, la - l0 * 1.08); }
    if (la < l0 * .24) { k = .5; e = la - l0 * .24; }
    const ga = pin[a / 3] ? .02 : give[a / 3], gb = pin[b / 3] ? .02 : give[b / 3], q = e * k / (la * (ga + gb));
    d[a] -= x * q * ga; d[a + 1] -= y * q * ga; d[a + 2] -= z * q * ga;
    d[b] += x * q * gb; d[b + 1] += y * q * gb; d[b + 2] += z * q * gb;
  }
  for (let a = 0; a < 72; a++) {               // ряды узлов не проходят друг сквозь друга
    const b = a + 12, r = rest[b * 3] - rest[a * 3], g = r + d[b * 3] - d[a * 3];
    if (g < r * .16) { const q = r * .16 - g, t = pin[a] === pin[b] ? give[a] / (give[a] + give[b]) : pin[b]; d[a * 3] -= q * t; d[b * 3] += q * (1 - t); }
  }
  for (let n = 0, m = 0; n < LN; n++, m += 3) {
    clampNode(h, d, m);
    const ex = d[m] - set[m], ey = d[m + 1] - set[m + 1], ez = d[m + 2] - set[m + 2], l = sqrt(ex * ex + ey * ey + ez * ez), y = mix(.034, .046, give[n]);
    if (l > y) { const k = 1 - y / l; set[m] += ex * k; set[m + 1] += ey * k; set[m + 2] += ez * k; }
    for (let i = m; i < m + 3; i++) dv[i] = mix(dv[i], (d[i] - WAS[i]) / dt, .5);
    let v = hypot(dv[m], dv[m + 1], dv[m + 2]);
    if (v > 22) { const k = 22 / v; dv[m] *= k; dv[m + 1] *= k; dv[m + 2] *= k; v = 22; }
    big = max(big, l * 6, v); pin[n] = 0;
  }
  if (c.crushT > .35 && big < .06) { d.set(set); dv.fill(0); c.soft = false; }
  if (!c.bent) for (let i = 0; i < 252; i++) if (abs(d[i]) > .004) { c.bent = true; break; }
  if (c.bent) for (let w = 0; w < 4; w++) c.toe[w] = wheelBend(c.s, w, d)[0];
  c.dirty = true;
}

/* ---- импульсы. Пока металл мнётся, контакт держит только силу текучести; смялся до конца - становится жёстким ---- */
function resolve(dt) {
  for (const h of hits) {
    const { a, b, n } = h, ra = sub(h.p, a.G), rb = b ? sub(h.p, b.G) : [0, 0, 0];
    if (h.level) {
      const rv = dot(sub(b.v, a.v), n), even = mix(.75, .30, smooth(16, 30, rv)), dive = .16 * smooth(5, 22, rv);
      ra[1] = mix(h.mid - a.G[1], -.08 * a.s.cgY, even) - dive * abs(dot(n, a.X));
      rb[1] = mix(h.mid - b.G[1], -.08 * b.s.cgY, even) - dive * abs(dot(n, b.X));
    }
    let rel = add(a.v, cross(a.w, ra));
    if (b) rel = sub(rel, add(b.v, cross(b.w, rb)));
    h.v0 = -dot(rel, n);
    const tv = add(rel, mul(n, h.v0));
    h.vt = len(tv); h.t = h.vt > .01 ? mul(tv, 1 / h.vt) : norm(cross(n, [.31, .2, .93]));
    h.an = cross(ra, n); h.at = cross(ra, h.t); h.ian = spinOf(a, h.an); h.iat = spinOf(a, h.at);
    let kn = a.im + dot(h.an, h.ian), kt = a.im + dot(h.at, h.iat);
    if (b) { h.bn = cross(rb, n); h.bt = cross(rb, h.t); h.ibn = spinOf(b, h.bn); h.ibt = spinOf(b, h.bt); kn += b.im + dot(h.bn, h.ibn); kt += b.im + dot(h.bt, h.ibt); }
    h.mn = kn > 0 ? 1 / kn : 0; h.mt = kt > 0 ? 1 / kt : 0; h.left = h.depth - .012;
    if (h.v0 < 1.1) { h.e = h.v0 > 1 ? .12 : 0; h.part = b ? .5 : 1; continue; }
    let ya = a.h.yield, yb = b ? b.h.yield : 1e9;
    if (b) { const A = ya, B = yb; if (abs(dot(n, a.Z)) > .7) ya = min(A, B * 3.5); if (abs(dot(n, b.Z)) > .7) yb = min(B, A * 3.5); }
    h.part = b ? yb / (ya + yb) : 1;
    full = 0;
    const la = toLocal(a, h.p), ma = turnIn(a, n), lb = b && toLocal(b, h.p), mb = b && turnIn(b, mul(n, -1));
    let took = dent(a, h.na, la, ma, h.depth * h.part);
    if (b) {
      took += dent(b, h.nb, lb, mb, h.depth * (1 - h.part));
      if (h.depth - took > .02) { took += dent(a, h.na, la, ma, h.depth - took); if (h.depth - took > .02) took += dent(b, h.nb, lb, mb, h.depth - took); }
    }
    h.left = h.depth - took;
    if (h.left < .03) h.cap = min(ya, yb) * dt * h.wide * (b ? .62 : 1) * (1 + 2.6 * full * full); else h.e = .08;
  }
  const N = hits.length;
  for (let it = 0; it < 10; it++) for (let q = 0; q < N; q++) {
    const h = hits[it & 1 ? N - 1 - q : q], { a, b, n, t } = h, ima = a.im, imb = b ? b.im : 0;
    let vn = dot(a.v, n) + dot(a.w, h.an);
    if (b) vn -= dot(b.v, n) + dot(b.w, h.bn);
    let j = clamp(h.jn + (h.e * h.v0 - vn) * h.mn * .8, 0, h.cap), d = j - h.jn;
    h.jn = j; acc(a.v, n, d * ima); acc(a.w, h.ian, d);
    if (b) { acc(b.v, n, -d * imb); acc(b.w, h.ibn, -d); }
    let vt = dot(a.v, t) + dot(a.w, h.at);
    if (b) vt -= dot(b.v, t) + dot(b.w, h.bt);
    const mx = h.grip * h.jn;
    j = clamp(h.jt - vt * h.mt * .8, -mx, mx); d = j - h.jt; h.jt = j;
    acc(a.v, t, d * ima); acc(a.w, h.iat, d);
    if (b) { acc(b.v, t, -d * imb); acc(b.w, h.ibt, -d); }
  }
  for (const h of hits) if (h.jn > 0) {
    const { a, b, n } = h;
    const v1 = -(dot(a.v, n) + dot(a.w, h.an) - (b ? dot(b.v, n) + dot(b.w, h.bn) : 0)), e = h.v0 > 1.6 ? h.jn * max(0, h.v0 + v1) * .5 : 0;
    a.work += e * h.part * a.im; if (b) b.work += e * (1 - h.part) * b.im;
    for (const s of b ? [a, b] : [a]) {
      if (h.v0 > s.bang) { s.bang = h.v0; s.at = h.p; s.away = s === a ? n : mul(n, -1); s.foe = s === a ? b : a; }
      if (h.vt > 2.2 && h.vt > s.slide) { s.slide = h.vt; s.slideP = h.p; s.slideV = mul(h.t, s === a ? h.vt : -h.vt); }
    }
  }
  for (const h of hits) if (h.b && h.left > .45) h.a.deep = h.b.deep = true;
  for (let it = 0; it < 3; it++) for (const h of hits) {
    const im = h.a.im + (h.b ? h.b.im : 0);
    let d = h.left - dot(h.b ? sub(h.a.move, h.b.move) : h.a.move, h.n);
    if (d <= 0 || im <= 0) continue;
    d = min(d * .45, .22) / im; acc(h.a.move, h.n, d * h.a.im); if (h.b) acc(h.b.move, h.n, -d * h.b.im);
  }
}

/* ---- езда: подвеска, шины, двигатель ---- */
let simT = 0;
const gearTop = (s, g) => s.vmax * 1.05 * .27 ** ((s.feel.gears - g) / (s.feel.gears - 1));
function driveCar(c, dt) {
  const { s, v, w: om, X, Y, Z } = c, f = s.feel, m = s.mass, sp = dot(v, X), side = dot(v, Z), a = abs(sp), T = s.susp, dead = c.health <= 0;
  let thr = dead ? 0 : c.in.thr, brk = c.in.brk;
  if (thr < 0 && sp > 1.2) { brk = max(brk, -thr); thr = 0; }
  if (thr > 0 && sp < -1.2) { brk = max(brk, thr); thr = 0; }
  c.thr = damp(c.thr, abs(thr), 12, dt); v[1] -= CAR_G * dt; c.shiftT = max(0, c.shiftT - dt);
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
  if (c.health < .25 && (simT * 1.7 + c.id) % 1 < .22) fine *= .3;
  let pw = 0;
  if (thr !== 0 && c.shiftT <= 0 && x < 1.03) { const q = max(x, .3); pw = s.power * f.pull * 1000 * (.72 + .9 * q - .75 * q * q) / (.87 * vg) * thr * fine * (rev ? .55 : 1); }
  c.rpm = damp(c.rpm, dead ? 0 : 850 + (f.red - 850) * max(min(x, 1.08), x < .35 ? c.thr * .34 : 0), c.shiftT > 0 ? 9 : 16, dt);
  const hub = [], comp = [-1, -1, -1, -1], N0 = [], gr = [];
  for (let w = 0; w < 4; w++) {
    N0[w] = m * CAR_G * (w < 2 ? -s.axR : s.axF) / wb * .5; c.contact[w] = 0;
    if (c.broken >> (PART.WHEEL + w) & 1 || Y[1] < .3) continue;
    const p = hub[w] = toWorld(c, wheelHub(s, w, 0, c.bent ? c.d : null)), ym = p[1] + T * Y[1] + .08, g = gr[w] = ground(p[0], p[2], ym);
    for (const q of [.66, -.66]) { const e = ground(p[0] + X[0] * s.wheelR * q, p[2] + X[2] * s.wheelR * q, ym).y - s.wheelR * .249; if (e > g.y) g.y = e; }
    comp[w] = (g.y + s.wheelR - p[1]) / max(.35, Y[1]);
  }
  const tc = c.in.hand ? 1.6 : f.spin, first = Math.round(simT * 120) & 1;
  let down = 0, slam = 6, slamP = null;
  for (let i = 0; i < 4; i++) {
    const w = i ^ first, front = w < 2;
    if (comp[w] <= 0) {
      c.susp[w] = damp(c.susp[w], 0, 12, dt); c.slip[w] = 0;
      c.wv[w] = damp(c.wv[w], front && s.drive < .4 ? c.wv[w] : c.thr > .1 ? vg * 1.05 * sgn(thr) / s.wheelR : 0, brk > .1 ? 9 : 1.6, dt); c.spin[w] += c.wv[w] * dt;
      continue;
    }
    c.contact[w] = 1; down++;
    const k = N0[w] / (SUSP_REST * T), z = comp[w], gp = [hub[w][0], gr[w].y, hub[w][2]], n = gr[w].n, vc = velAt(c, gp), vd = -dot(vc, n) / max(.4, dot(Y, n));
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
    dent(c, -1, l, UP, clamp((slam - 6) * .022, 0, .2)); c.health = max(0, c.health - (slam - 6) ** 2 * .0022); c.hitT = 0; c.hitV = slam * .6; c.slam = slam;
  }
  const yaw = r => acc(om, Y, -r), turn = -dot(om, Y);
  if (down >= 2) {                             // аркадная часть: ручник бросает зад, занос сам ловится
    if (c.in.hand && V > 4 && turn * c.in.steer < 1.7) yaw(c.in.steer * 4.2 * f.hand * sat(V / 9) * dt);
    if (!c.in.hand && V > 4) { const past = abs(beta) > 1.62, al = past ? beta - sgn(beta) * Math.PI : beta; yaw(clamp(al, -.8, .8) * 4.2 * sat(V / 12) * dt); if (!past && turn * beta < 0) yaw(-turn * min(1, sat((abs(beta) - .38) * 3) * 11 * dt)); }
    const mx = CAR_G * s.grip * 1.3 / max(a, 5) + (c.in.hand ? 1.3 : .15);
    if (abs(turn) > mx) yaw(-sgn(turn) * min(abs(turn) - mx, 1) * 7 * dt);
    if (abs(c.in.steer) < .05) yaw(-turn * min(1, .9 + a * .03) * dt);
  } else if (!down) { acc(om, cross(Y, UP), 2.2 * max(0, Y[1]) * dt); for (let i = 0; i < 3; i++) om[i] *= 1 - .9 * dt; yaw(c.in.steer * 1.3 * dt); }
  if (Y[1] < .4 && len(v) < 3 && c.driver && !dead) {
    c.flipT += dt;
    if (c.flipT > (c.in.thr || c.in.steer ? .5 : 1.4)) { const d = abs(Z[1]) < .35 && abs(c.in.steer) > .1 ? c.in.steer : Z[1] >= 0 ? 1 : -1; acc(om, X, (2.4 * d - dot(om, X)) * 9 * dt); v[1] += CAR_G * .35 * dt; }
  } else c.flipT = max(0, c.flipT - dt * 2);
  const cd = min(len(v) * s.power * 840 / (s.vmax ** 3 * m), .5) * dt; for (let i = 0; i < 3; i++) v[i] *= 1 - cd;
  if (down) acc(v, Y, -a * a * .0007 * CAR_G * .5 * dt);
  for (let i = 0; i < 3; i++) om[i] *= 1 - .25 * dt;
}

/* ---- что отваливается ---- */
const EV = [];                                 // события шага: {t:'part'|'crash'|'scrape', ...}
const hasPart = (s, p) => !((p === 6 || p === 7) && !s.rear);
function tearOff(c, part, kick = [0, 0, 0]) { if (c.broken >> part & 1 || !hasPart(c.s, part)) return; c.broken |= 1 << part; c.loose &= ~(1 << part); EV.push({ t: 'part', c, part, kick }); }
function shed(c, bang, out) {
  const { d, dv, s } = c, D = (i, j, k, a) => d[id3(i, j, k) * 3 + a], L = (i, j, k) => { const n = id3(i, j, k) * 3; return hypot(d[n], d[n + 1], d[n + 2]); };
  const test = (p, amt, loose, off) => { if (c.broken >> p & 1) return; if (amt > off) tearOff(c, p, out); else if (amt > loose && hasPart(s, p)) c.loose |= 1 << p; };
  let f = 0, b = 0, hood = 0, boot = 0;
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 2; j++) { f = max(f, -D(6, j, k, 0)); b = max(b, D(0, j, k, 0)); }
    hood = max(hood, -D(6, 2, k, 0) * .8, D(5, 2, k, 1) * 2); boot = max(boot, D(0, 2, k, 0) * .8, D(1, 2, k, 1) * 2);
  }
  test(0, f, .1, bang > 9 ? .33 : 9); test(1, b, .1, bang > 9 ? .33 : 9); test(2, hood, .2, bang > 17 ? .52 : 9); test(3, boot, .2, bang > 15 ? .5 : 9);
  test(16, L(6, 1, 0), 9, .07); test(17, L(6, 1, 3), 9, .07);
  for (let p = 4; p < 8; p++) {
    const rt = p & 1, i = clamp(Math.round(((s.doorX + (p > 5 ? -1.05 : .1)) / s.half[0] * .5 + .5) * 6), 1, 5);
    test(p, D(i, 1, rt ? 3 : 0, 2) * (rt ? -1 : 1), .13, bang > 11 ? .3 : 9);
  }
  const sh = (i, k) => { const n = id3(i, 2, k) * 3; return L(i, 2, k) + hypot(dv[n], dv[n + 1], dv[n + 2]) * .012; };
  let gf = 0, gr = 0, gl = 0, gt = 0;
  for (let k = 0; k < 4; k++) { gf = max(gf, sh(4, k)); gr = max(gr, sh(1, k)); }
  for (let i = 2; i < 5; i++) { gl = max(gl, sh(i, 0)); gt = max(gt, sh(i, 3)); }
  test(8, gf, 9, .115); test(9, gr, 9, .17); test(10, gl, 9, .11); test(11, gt, 9, .11);
  if (bang > 15 && !(c.sturdy && c.health > 0)) for (let w = 0; w < 4; w++) if (len(latticeAt(s, d, ...wheelHub(s, w, SUSP_REST, null))) > .34 + .16 * nodeNoise(c.gen, w, 7)) tearOff(c, PART.WHEEL + w, add(out, mul(c.Z, w & 1 ? 2 : -2)));
}

/* ---- один шаг ---- */
function stepWorld(cars, dt) {
  hits = [];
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
    if (c.work > .02) c.health = max(0, c.health - c.work / 760);
    if (c.bang > 1.6) {
      if (c.bang > 2.4 && c.hitT > .3) EV.push({ t: 'crash', c, at: c.at, away: c.away, bang: c.bang, foe: c.foe });
      if (c.bang > 2.4 || c.hitT > .3) c.hitV = c.hitT > .3 ? c.bang : max(c.hitV, c.bang);
      c.hitT = 0; c.idle = 0;
    }
    if (c.slide > 2.6) EV.push({ t: 'scrape', c, at: c.slideP, v: c.slideV, slide: c.slide });
    if (c.soft && (c.work > .05 || c.crushT < .3)) shed(c, max(c.bang, c.hitT < .2 ? c.hitV : 0), c.at ? add(mul(norm(sub(add(c.p, [0, .8, 0]), c.at)), -2), [0, 1.5, 0]) : [0, 1, 0]);
  }
  simT += dt;
}
