/* Тело на время шага, поиск контактов и импульсы. Порт с GRIDLOCK '02 (Unlicense) */
import { DT, TREE, RAMP } from './config.js';
import { latticeAt, dent, metal } from './lattice.js';
import { solids, nearby, uOf, vOf, inFoot, topOf, upOf } from './world.js';
import { wet, bed, bedUp } from './water.js';
import { abs, min, max, hypot, clamp, sat, mix, smooth, dot, len, acc, UP } from './math.js';
import { vec, at3, add, sub, mul, cross, norm, comb, qrot } from './vec.js';

/* ---- тело на время одного шага ---- */
const XX = [1, 0, 0], ZZ = [0, 0, 1], ZERO = [0, 0, 0], TILT = [.31, .2, .93];
export function pose(c) {                      // X, Y, Z, O, G, v0 и move берутся из запаса vec.js и живут один шаг
  c.X = qrot(c.q, XX); c.Y = qrot(c.q, UP); c.Z = qrot(c.q, ZZ);
  c.O = at3(c.p, 0); c.G = add(c.p, mul(c.Y, c.s.cgY)); c.im = 1 / c.s.mass;
}
export function setShell(c) {
  pose(c);
  c.work = c.bang = c.slide = 0; c.deep = false; c.v0 = at3(c.v, 0); c.move = vec(0, 0, 0);
  const { X, Y, Z, O, P, h, d, lo, hi } = c;
  lo.fill(1e9); hi.fill(-1e9);
  for (const n of h.skin) {
    const m = n * 3, a = h.shape[m] + d[m], b = h.shape[m + 1] + d[m + 1], e = h.shape[m + 2] + d[m + 2];
    for (let i = 0; i < 3; i++) { const q = P[m + i] = O[i] + X[i] * a + Y[i] * b + Z[i] * e; if (q < lo[i]) lo[i] = q; if (q > hi[i]) hi[i] = q; }
  }
}
export const turnIn = (c, a) => vec(dot(a, c.X), dot(a, c.Y), dot(a, c.Z)), toLocal = (c, p) => turnIn(c, sub(p, c.O)), toWorld = (c, l) => add(c.O, comb(c.X, c.Y, c.Z, l));
export const velAt = (c, p) => add(c.v, cross(c.w, sub(p, c.G)));
export const spinOf = (c, t) => { if (!c.im) return ZERO; const l = turnIn(c, t), i = c.h.invI; return comb(c.X, c.Y, c.Z, vec(l[0] * i[0], l[1] * i[1], l[2] * i[2])); };
export function push(c, p, J) { acc(c.v, J, c.im); acc(c.w, spinOf(c, cross(sub(p, c.G), J)), 1); }
export function roof(c, x) { const s = c.s, u = clamp((x / s.half[0] * .5 + .5) * 6, 0, 5.999), i = u | 0; return s.cy + s.half[1] * (2 * mix(s.top[i], s.top[i + 1], u - i) - 1); }
export const FACE = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
const D = [.5, .5, .5, .5, .5, .5], In = [.5, .5, .5, .5, .5, .5];
export const exit = { n: UP, depth: .5, side: .5 };
/* точка внутри смятого кузова? Если да, выход через ту сторону, откуда вошла, лежит в exit */
export function inside(c, l, vl, rad, sides, over, under) {
  const s = c.s, h = c.h, hx = s.half[0], hy = s.half[1], hz0 = s.half[2], x = l[0], y = l[1], z = l[2];
  if (!(abs(x) <= hx + rad + .15) || abs(z) > hz0 + rad + .15 || y < h.low - rad - .1 || y > s.cy + hy + rad + .2) return false;
  const hz = hz0 * mix(1, h.tuck, sat((y - s.cy + hy * .3) / hy));
  let ty = roof(c, x), xf = hx, xr = -hx, zl = -hz, zr = hz;
  if (c.bent || c.soft) {
    xf += latticeAt(s, c.d, hx, y, z)[0]; xr += latticeAt(s, c.d, -hx, y, z)[0];
    zr += latticeAt(s, c.d, x, y, hz0)[2]; zl += latticeAt(s, c.d, x, y, -hz0)[2]; ty += latticeAt(s, c.d, x, s.cy + hy, z)[1];
  }
  D[0] = xf - x + rad; D[1] = x - xr + rad; D[2] = zr - z + rad; D[3] = z - zl + rad; D[4] = ty - y + rad; D[5] = y - h.low + rad;
  In[0] = -vl[0]; In[1] = vl[0]; In[2] = -vl[2]; In[3] = vl[2]; In[4] = -vl[1]; In[5] = vl[1];
  let best = 1e9, b = -1;
  for (let k = 0; k < 6; k++) {
    if (D[k] <= 0) return false;
    if (sides && k > 3) continue;
    const way = k === 4 ? D[k] + over : k === 5 ? D[k] + under : D[k], i = max(In[k], 0);
    let q = way / (i + .5);
    if (way > D[k] && way > .16 + .03 * i) q *= 5;
    if (q < best) { best = q; b = k; }
  }
  if (b < 0) return false;
  exit.n = FACE[b]; exit.depth = D[b]; return true;
}

/* ---- поиск контактов ---- */
/* контакты шага: list переиспользуется, живых в нём n */
export const hits = { n: 0, list: [] };
export const hit = (a, b, p, n, depth, na, nb, grip, wide = 1) => {
  const h = hits.list[hits.n] ||= { a, b, p, n, t: n, depth, na, nb, grip, wide, cap: .5, e: .5, jn: .5, jt: .5, left: .5, part: .5, harm: .5, mid: .5, level: false, v0: .5, vt: .5, mn: .5, mt: .5, an: n, at: n, ian: n, iat: n, bn: n, bt: n, ibn: n, ibt: n };
  hits.n++; h.a = a; h.b = b; h.p = p; h.n = n; h.depth = depth; h.na = na; h.nb = nb; h.grip = grip; h.wide = wide; h.cap = 1e18; h.e = h.jn = h.jt = h.left = h.mid = 0; h.part = h.harm = 1; h.level = false; return h;
};
const near = { n: 0, list: [] };               // тела рядом с машиной
const way = { best: .5, first: true, n: null, depth: .5 };
function face(id, p, v, from, m, d, side) {    // примерить выход наружу через грань с нормалью m
  if (d < 0) return;
  let q = d / (max(-dot(v, m), 0) + .5);
  if (dot(sub(from, p), m) + .25 < d) q += 20;
  if (side && (d > .02 || !way.first)) for (let i = 0; i < near.n; i++) if (near.list[i] !== id) {
    const r = solids[near.list[i]], t = add(p, mul(m, d + .04)), a = uOf(r, t[0], t[2]), b = vOf(r, t[0], t[2]);
    if (t[1] > r.y0 && inFoot(r, a, b) && t[1] < topOf(r, a, b)) { q += 10; break; }
  }
  way.first = false;
  if (q < way.best) { way.best = q; way.n = m; way.depth = d; }
}
const DOWN = [0, -1, 0];
/* точка внутри твёрдого тела? Если да, куда и насколько выталкивать, лежит в way */
export function wayOut(id, p, v, from) {
  const s = solids[id], u = uOf(s, p[0], p[2]), w = vOf(s, p[0], p[2]);
  if (p[1] <= s.y0 || !inFoot(s, u, w)) return false;
  const ty = topOf(s, u, w);
  if (p[1] >= ty) return false;
  way.best = 1e9; way.n = null; way.first = true;
  const up = upOf(s, u, w), dt = (ty - p[1]) * up[1];
  if (s.t === 'hump') { way.n = up; way.depth = dt; return true; }                   // у пирамиды одни скаты, упереться не во что
  if (dt < .07 && from[1] > ty - .1) { way.n = up; way.depth = dt; return true; }
  face(id, p, v, from, up, dt, false);
  if (s.y0 > .5) face(id, p, v, from, DOWN, p[1] - s.y0, false);
  if (s.t === 'cyl') {
    const r = hypot(u, w);
    face(id, p, v, from, r > .01 ? vec((u * s.cs - w * s.sn) / r, 0, (u * s.sn + w * s.cs) / r) : norm(vec(from[0] - p[0], 0, from[2] - p[2])), s.hx - r, true);
  } else {
    face(id, p, v, from, vec(s.cs, 0, s.sn), s.hx - u, true);
    if (s.t === 'box') face(id, p, v, from, vec(-s.cs, 0, -s.sn), s.hx + u, true);
    face(id, p, v, from, vec(-s.sn, 0, s.cs), s.hz - w, true); face(id, p, v, from, vec(s.sn, 0, -s.cs), s.hz + w, true);
  }
  return way.n !== null;
}
/* Ствол у края бампера или вдоль борта не держит машину, а отводит её вбок. Возвращает нормаль контакта, глубина лежит в exit.depth;
   null - удар серединой или машина не на колёсах, тогда ствол ведёт себя как любой столб */
function glance(c, q) {
  if (c.Y[1] < .6) return null;
  const s = c.s, l = toLocal(c, vec(q.cx, c.G[1], q.cz)), [hx, , hz] = s.half, ex = l[0] < 0 ? -1 : 1, ez = l[2] < 0 ? -1 : 1, soft = c.bent || c.soft;
  const end = hx + q.hx - ex * l[0] + (soft ? ex * latticeAt(s, c.d, ex * hx, s.cy, l[2])[0] : 0), side = hz + q.hx - ez * l[2] + (soft ? ez * latticeAt(s, c.d, l[0], s.cy, ez * hz)[2] : 0);
  if (end <= 0 || side <= 0 || side > TREE.edge[1]) return null;
  const k = 1 - smooth(TREE.edge[0], TREE.edge[1], side), flank = smooth(TREE.flank[0], TREE.flank[1], end);        // k - насколько это край, flank - ствол уже за углом, у борта
  const a = mix(TREE.turn * k, Math.PI / 2, flank), nx = Math.cos(a), nz = Math.sin(a);
  exit.side = side * k; exit.depth = min(nx > .01 ? end / nx : 1e9, nz > .01 ? side / nz : 1e9);
  return comb(c.X, c.Y, c.Z, vec(-ex * nx, 0, -ez * nz));
}
/* пока ствол скребёт по краю, уходит скорость, и чем глубже он зашёл, тем больше (у самой середины не действует); потерянное идёт в урон */
function scrub(c, side) {
  const v = hypot(c.v[0], c.v[2]), k = 1 - min(.5, TREE.drag * side * v * DT); c.v[0] *= k; c.v[2] *= k; c.work += v * v * (1 - k * k) * .5 * TREE.harm;
}
export function touchWorld(c) {
  const { P, h, lo, hi } = c;
  if (lo[1] < .02) for (const n of h.skin) if (P[n * 3 + 1] < 0) {
    if (!wet.length) { hit(c, null, at3(P, n * 3), UP, -P[n * 3 + 1], n, -1, .42); continue; }
    const x = P[n * 3], z = P[n * 3 + 2], e = bed(x, z) - P[n * 3 + 1]; if (e <= 0) continue; const up = bedUp(x, z); hit(c, null, at3(P, n * 3), up, e * up[1], n, -1, .42);
  }
  near.n = 0;
  for (let i = 0, n = nearby(lo[0], hi[0], lo[2], hi[2], near.list); i < n; i++) { const id = near.list[i], q = solids[id]; if (!(q.y0 > hi[1] || max(q.ya, q.yb) < lo[1])) near.list[near.n++] = id; }
  for (let i = 0; i < near.n; i++) {
    const id = near.list[i], q = solids[id], from = hits.n;
    if (q.tree) { const n = glance(c, q); if (n) { scrub(c, exit.side); hit(c, null, vec(q.cx, c.G[1], q.cz), n, exit.depth, -1, -1, TREE.grip, 3.2); continue; } }
    for (const nd of h.skin) {
      const p = at3(P, nd * 3);
      if (abs(p[0] - q.cx) > q.rx || abs(p[2] - q.cz) > q.rz) continue;
      const vp = velAt(c, p);
      if (!wayOut(id, p, vp, c.G)) continue;
      let n = way.n, depth = way.depth;
      if (n[1] < .3 && q.t !== 'cyl') {        // нос заезжает на ступеньку, а не втыкается в неё
        const lift = topOf(q, clamp(uOf(q, p[0], p[2]), -q.hx, q.hx)) - p[1];
        if (lift < .27 && c.G[1] + .1 > p[1] + lift && dot(n, c.X) * (dot(vp, c.X) + c.in.thr) < 0) { n = norm(vec(n[0] * .45, n[1] * .45 + 1, n[2] * .45)); depth = lift * n[1]; }
      }
      hit(c, null, p, n, depth, nd, -1, q.t === 'hump' ? RAMP.slip : n[1] > .7 ? .42 : .20).harm = q.t === 'hump' ? RAMP.harm : 1;
    }
    /* сел брюхом на вершину трамплина, колёса висят: газ всё равно стаскивает */
    if (q.t === 'hump' && hits.n > from && c.driver && c.in.thr && c.Y[1] > .6 && len(c.v) < 3) acc(c.v, c.X, c.in.thr * RAMP.drag * DT);
    const rad = q.t === 'cyl' ? q.hx : 0;      // столбы и углы проскальзывают между узлами: проверяем их рёбра против кузова
    if (rad > .6) continue;
    for (let e = 0; e < (rad ? 1 : 4); e++) {
      const u = rad ? 0 : e & 1 ? q.hx : -q.hx, v = rad ? 0 : e & 2 ? q.hz : -q.hz, x = q.cx + u * q.cs - v * q.sn, z = q.cz + u * q.sn + v * q.cs;
      if (x < lo[0] - rad || x > hi[0] + rad || z < lo[2] - rad || z > hi[2] + rad) continue;
      const y0 = max(q.y0, lo[1]), y1 = min(topOf(q, u, v), hi[1]);
      if (y1 < y0 + (rad ? .03 : .24)) continue;
      let bn = null, bd = 1e9, by = 0;
      for (let k = 0; k < 4; k++) {
        const p = vec(x, mix(y0, y1, .1 + .8 * k / 3), z), o = inside(c, toLocal(c, p), mul(turnIn(c, velAt(c, p)), -1), rad, c.Y[1] > .6, 0, 0);
        if (o && exit.depth < bd) { bd = exit.depth; bn = exit.n; by = p[1]; }
      }
      if (bn) hit(c, null, vec(x, by, z), mul(comb(c.X, c.Y, c.Z, bn), -1), bd, -1, -1, .22, rad ? 3.2 : 2.2);
    }
  }
}
export function touchPair(a, b) {
  for (let i = 0; i < 3; i++) if (a.lo[i] > b.hi[i] || b.lo[i] > a.hi[i]) return;
  const level = dot(a.Y, b.Y) > .75;
  for (let side = 0; side < 2; side++) {
    const p = side ? b : a, q = side ? a : b;
    for (const nd of p.h.skin) {
      const w = at3(p.P, nd * 3);
      if (w[0] < q.lo[0] || w[0] > q.hi[0] || w[1] < q.lo[1] || w[1] > q.hi[1] || w[2] < q.lo[2] || w[2] > q.hi[2]) continue;
      let over = 0, under = 0;
      const lq = toLocal(q, w);
      if (level && !(p.s.mass > 2.2 * q.s.mass && len(sub(p.v, q.v)) > 15)) { const lp = toLocal(p, w); over = max(0, lp[1] - p.h.low); under = max(0, roof(p, lp[0]) - lp[1]); }
      if (!inside(q, lq, turnIn(q, sub(velAt(p, w), velAt(q, w))), 0, false, over, under)) continue;
      let n = comb(q.X, q.Y, q.Z, exit.n);
      const flat = level && abs(n[1]) < .65;
      if (flat) n = norm(vec(n[0], 0, n[2]));
      const h = side ? hit(a, b, w, mul(n, -1), exit.depth, -1, nd, .25) : hit(a, b, w, n, exit.depth, nd, -1, .25);
      if (flat) { h.level = true; h.mid = (max(w[1] - over, w[1] - lq[1] + q.h.low) + min(w[1] + under, w[1] - lq[1] + roof(q, lq[0]))) * .5; }
    }
  }
}

/* ---- импульсы. Пока металл мнётся, контакт держит только силу текучести; смялся до конца - становится жёстким ---- */
export function resolve(dt) {
  const L = hits.list, N = hits.n;
  for (let q = 0; q < N; q++) {
    const h = L[q], { a, b, n } = h, ra = sub(h.p, a.G), rb = b ? sub(h.p, b.G) : ZERO;
    if (h.level) {
      const rv = dot(sub(b.v, a.v), n), even = mix(.75, .30, smooth(16, 30, rv)), dive = .16 * smooth(5, 22, rv);
      ra[1] = mix(h.mid - a.G[1], -.08 * a.s.cgY, even) - dive * abs(dot(n, a.X));
      rb[1] = mix(h.mid - b.G[1], -.08 * b.s.cgY, even) - dive * abs(dot(n, b.X));
    }
    let rel = add(a.v, cross(a.w, ra));
    if (b) rel = sub(rel, add(b.v, cross(b.w, rb)));
    h.v0 = -dot(rel, n);
    const tv = add(rel, mul(n, h.v0));
    h.vt = len(tv); h.t = h.vt > .01 ? mul(tv, 1 / h.vt) : norm(cross(n, TILT));
    h.an = cross(ra, n); h.at = cross(ra, h.t); h.ian = spinOf(a, h.an); h.iat = spinOf(a, h.at);
    let kn = a.im + dot(h.an, h.ian), kt = a.im + dot(h.at, h.iat);
    if (b) { h.bn = cross(rb, n); h.bt = cross(rb, h.t); h.ibn = spinOf(b, h.bn); h.ibt = spinOf(b, h.bt); kn += b.im + dot(h.bn, h.ibn); kt += b.im + dot(h.bt, h.ibt); }
    h.mn = kn > 0 ? 1 / kn : 0; h.mt = kt > 0 ? 1 / kt : 0; h.left = h.depth - .012;
    if (h.v0 < 1.1) { h.e = h.v0 > 1 ? .12 : 0; h.part = b ? .5 : 1; continue; }
    let ya = a.h.yield, yb = b ? b.h.yield : 1e9;
    if (b) { const A = ya, B = yb; if (abs(dot(n, a.Z)) > .7) ya = min(A, B * 3.5); if (abs(dot(n, b.Z)) > .7) yb = min(B, A * 3.5); }
    h.part = b ? yb / (ya + yb) : 1;
    metal.full = 0;
    const la = toLocal(a, h.p), ma = turnIn(a, n), lb = b && toLocal(b, h.p), mb = b && turnIn(b, mul(n, -1));
    let took = dent(a, h.na, la, ma, h.depth * h.part);
    if (b) {
      took += dent(b, h.nb, lb, mb, h.depth * (1 - h.part));
      if (h.depth - took > .02) { took += dent(a, h.na, la, ma, h.depth - took); if (h.depth - took > .02) took += dent(b, h.nb, lb, mb, h.depth - took); }
    }
    h.left = h.depth - took;
    if (h.left < .03) h.cap = min(ya, yb) * dt * h.wide * (b ? .62 : 1) * (1 + 2.6 * metal.full * metal.full); else h.e = .08;
  }
  for (let it = 0; it < 10; it++) for (let q = 0; q < N; q++) {
    const h = L[it & 1 ? N - 1 - q : q], { a, b, n, t } = h, ima = a.im, imb = b ? b.im : 0;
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
  for (let q = 0; q < N; q++) if (L[q].jn > 0) {
    const h = L[q], { a, b, n } = h;
    const v1 = -(dot(a.v, n) + dot(a.w, h.an) - (b ? dot(b.v, n) + dot(b.w, h.bn) : 0)), e = h.v0 > 1.6 ? h.jn * max(0, h.v0 + v1) * .5 : 0;
    a.work += e * h.part * h.harm * a.im; if (b) b.work += e * (1 - h.part) * b.im;
    for (let s = a; s; s = s === a ? b : null) {
      if (h.v0 > s.bang) { s.bang = h.v0; s.at = h.p; s.away = s === a ? n : mul(n, -1); s.foe = s === a ? b : a; }
      if (h.vt > 2.2 && h.vt > s.slide) { s.slide = h.vt; s.slideP = h.p; s.slideV = mul(h.t, s === a ? h.vt : -h.vt); }
    }
  }
  for (let q = 0; q < N; q++) if (L[q].b && L[q].left > .45) L[q].a.deep = L[q].b.deep = true;
  for (let it = 0; it < 3; it++) for (let q = 0; q < N; q++) {
    const h = L[q], im = h.a.im + (h.b ? h.b.im : 0);
    let d = h.left - dot(h.b ? sub(h.a.move, h.b.move) : h.a.move, h.n);
    if (d <= 0 || im <= 0) continue;
    d = min(d * .45, .22) / im; acc(h.a.move, h.n, d * h.a.im); if (h.b) acc(h.b.move, h.n, -d * h.b.im);
  }
}
