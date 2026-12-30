/* Берёзы, ели и сосны из генератора Андрея (tree_generator, плагин для Blockbench): тот же buildTree, только три породы, летом и без текстур - цвет грани, а кору берёзы рисует шейдер стен.
   Дерево строится один раз в единицах плагина, дальше ставятся копии: поворот, рост, оттенок. Дальний лес рисует things.js */
const { PI, sin, cos, min, max, hypot, pow, abs, floor, round } = Math, TAU = PI * 2, GA = 2.39996;
const rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
/* размеры - из плагина, m - метров в единице при росте 1. Зелень ели чуть глуше, чем в плагине: под здешним солнцем та светится. Листва: светлая, средняя, тёмная, низ кроны; кора: снизу и сверху */
const SPECIES = {
  spruce: { height: 72, width: 38, start: .12, trunk: 4, density: 6, rough: .35, crook: 5, m: .096, leaf: [0x4d7a47, 0x3b673f, 0x2e5439, 0x1f4031], bark: [0x664a36, 0x664a36] },
  birch: { height: 84, width: 36, start: .34, trunk: 3.5, density: 7, rough: .4, crook: 25, m: .088, leaf: [0xa3c44f, 0x86ad42, 0x698f39, 0x4c6d30], bark: [0xe4e0d4, 0xe4e0d4] },
  pine: { height: 96, width: 42, start: .58, trunk: 5, density: 6, rough: .35, crook: 25, m: .092, leaf: [0x6f9a4b, 0x567f40, 0x416838, 0x2c4a2d], bark: [0x6b503d, 0xbb7440] },
};
for (const s of Object.values(SPECIES)) { s.leaf = s.leaf.map(rgb); s.bark = s.bark.map(rgb); }
const VARIANTS = 8;                            // разных деревьев каждой породы

function makeRng(seed) {
  let a = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 4; i++) next(); next.r = (lo, hi) => lo + (hi - lo) * next(); next.s = k => (next() * 2 - 1) * k; return next;
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(...a), norm = a => { const l = len(a) || 1; return a.map(v => v / l); };
const clamp = (v, lo, hi) => max(lo, min(hi, v)), lerp = (a, b, t) => a + (b - a) * t, polar = (a, r, y) => [sin(a) * r, y, cos(a) * r];

/* дерево строится прямым, потом садится на кривую ось */
function makeSpine(H, crook, rng) {
  const N = 40, ds = H / N, k = crook / 100 * .42, ph = [rng() * TAU, rng() * TAU, rng() * TAU, rng() * TAU], wig = (u, a, b) => k * min(1, u * 4) * (sin(u * 6.5 + a) * .65 + sin(u * 13 + b) * .35), pts = [];
  let P = [0, 0, 0], T = null, X = [1, 0, 0];
  for (let i = 0; i <= N; i++) { const u = i / N, t = norm([wig(u, ph[0], ph[1]), 1, wig(u, ph[2], ph[3])]); if (T) P = add(P, norm(add(T, t)), ds); T = t; X = norm(add(X, T, -dot(X, T))); pts.push([P, T, X, cross(X, T)]); }
  return p => {
    const f = p[1] / ds, i = clamp(floor(f), 0, N - 1), t = clamp(f - i, 0, 1), mix = n => pts[i][n].map((v, j) => lerp(v, pts[i + 1][n][j], t)), q = mix(0);
    return add(add(add(q, mix(1), f > N ? p[1] - H : f < 0 ? p[1] : 0), mix(2), p[0]), mix(3), p[2]);
  };
}
const G = 1.618034, ICO = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(norm);
const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/* D - подробность: 0 низкая, 1 средняя. Грань: точки в метрах, цвет, слой, для коры - доли обхвата */
export function growTree(name, seed, D) {
  const S = SPECIES[name], rng = makeRng(seed), H = S.height, R = S.width / 2, tr = S.trunk / 2, cs = H * S.start, n = S.density, j = S.rough, sides = [5, 6][D], V = [], F = [], ground = new Set(), blobs = [];
  const vert = p => V.push(p) - 1, face = (v, m, layer, u) => { const f = { v, m, layer, u }; F.push(f); return f; };
  function tube(path, radii, sides, { layer = 0, jitter = 0, phase = 0, lobes = 0 } = {}) {
    const last = path.length - 1, rings = []; let X = null;
    path.forEach((p, i) => {
      const T = norm(sub(path[min(last, i + 1)], path[max(0, i - 1)])); X ||= abs(T[1]) > .9 ? [1, 0, 0] : cross([0, 1, 0], T); X = norm(add(X, T, -dot(X, T))); const Z = cross(X, T), ring = [];
      for (let k = 0; k < sides; k++) { const a = k / sides * TAU + phase; let r = radii[i] * (1 + rng.s(jitter)); if (lobes && !i) r *= k % 2 ? 1 + lobes : 1 - lobes * .3; ring.push(vert(add(add(p, X, cos(a) * r), Z, sin(a) * r))); }
      rings.push(ring);
    });
    for (let i = 0; i < last; i++) for (let k = 0; k < sides; k++) { const A = rings[i], B = rings[i + 1], q = (k + 1) % sides, a = k / sides, b = (k + 1) / sides; face([A[k], B[k], B[q], A[q]], 'bark', layer, [a, a, b, b]); }
    return rings;
  }
  function blob(c, r, ry, small, flat) {       // шапка листвы из икосаэдра
    let vs = ICO, fs = FACES;
    if (D && !small) { const mid = {}, out = []; vs = [...ICO]; const md = (a, b) => mid[a < b ? a + '_' + b : b + '_' + a] ??= vs.push(norm(add(vs[a], vs[b]))) - 1; for (const [a, b, d] of fs) { const x = md(a, b), y = md(b, d), z = md(d, a); out.push([a, x, z], [b, y, x], [d, z, y], [x, y, z]); } fs = out; }
    const yaw = rng() * TAU, tilt = rng.s(.4), cy = cos(yaw), sy = sin(yaw), ct = cos(tilt), st = sin(tilt), base = V.length, jitter = j * (D ? .22 : .16);
    for (const [x, y, z] of vs) { const y1 = y * ct - z * st, z1 = y * st + z * ct, k = 1 + rng.s(jitter), yy = y1 * k * (y1 < 0 ? 1 - flat : 1); vert([c[0] + (x * cy + z1 * sy) * k * r, c[1] + yy * ry, c[2] + (z1 * cy - x * sy) * k * r]); }
    const id = blobs.push({ c, r, up: ry, down: ry * (1 - flat) }) - 1; for (const f of fs) face(f.map(i => i + base), 'leaf', 0).blob = id;
  }
  function trunk(top, tip) {
    const seg = clamp(round([2, 3][D] + S.crook * .6 / [40, 25][D]), 2, 12), y1 = min(top * .35, max(H * .07, tr * .8)), path = [[0, 0, 0], [0, y1, 0]], rad = [tr * 1.45, tr * 1.05];
    for (let i = 1; i <= seg; i++) { path.push([0, lerp(y1, top, i / seg), 0]); rad.push(lerp(tr, tip, i / seg)); }
    for (const v of tube(path, rad, sides, { jitter: j * .12, lobes: .25, phase: rng() * TAU })[0]) ground.add(v);
  }
  const trunkR = y => tr * lerp(1, .3, clamp(y / H, 0, 1)), limb = (p, q, r, tip) => tube([p, q], [r, r * tip], 3, { layer: 2 });      // ветки видно только вблизи
  const a0 = rng() * TAU;
  if (name === 'spruce') {
    trunk(H * .86, tr * .25); const K = [5, 7][D], span = H - cs, f = k => 1 - pow(1 - clamp(k / n, 0, 1), 1.15);
    for (let i = 0; i < n; i++) {              // ярусы снизу вверх, к верхушке мельче
      const y0 = cs + span * f(i), y1 = i === n - 1 ? H : min(H * .985, cs + span * f(i + 1) + span * .95 / n), h = y1 - y0, r = R * pow(1 - i / n, .85) * (1 + rng.s(j * .15)), ph = rng() * TAU, tip = vert([0, y1, 0]), under = vert([0, y0 + h * .3, 0]), rim = [];
      for (let k = 0; k < K * 2; k++) { const out = k % 2 === 0, a = ph + k / (K * 2) * TAU + rng.s(j * .12), rr = r * (out ? 1 : .74) * (1 + rng.s(j * .18)); rim.push(vert(polar(a, rr, y0 + (out ? 0 : h * .13) + rng.s(j * h * .12)))); }
      rim.forEach((v, k) => { const w = rim[(k + 1) % rim.length]; face([tip, v, w], 'leaf', 0); face([under, w, v], 'under', 0); });
    }
  } else {
    const pine = name === 'pine', top = pine ? .95 : .94, hc = H - cs; trunk(H * top, tr * (pine ? .3 : .25));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = a0 + i * GA + rng.s(.3), r = R * lerp(pine ? .56 : .62, pine ? .5 : .36, u) * (1 + rng.s(j * .25)), ry = pine ? min(r * rng.r(.42, .55), hc * .4) : min(r * rng.r(1, 1.3), hc * .45);
      const off = pine ? u === 1 ? 0 : (R - r) * lerp(1, .55, u) : (R - r) * lerp(1, .1, pow(u, 1.5)), c = polar(a, off, lerp(cs + ry * (pine ? .6 : 1), H - ry, u));
      blob(c, r, ry, !pine && r < R * .45, pine ? .45 : .1);
      const y = clamp(c[1] - off * (pine ? .35 : 1.3), H * .1, H * top * .95); if (off > R * .12) limb([0, y, 0], c, max(.35, trunkR(y) * (pine ? .45 : .4)), .4);
    }
    if (pine) for (let i = 0; i < 1 + D; i++) { const a = rng() * TAU, p = [0, cs * rng.r(.55, .92), 0]; limb(p, add(p, norm([sin(a), .15, cos(a)]), R * .3), tr * .25, .1); }      // сухие сучки
  }
  /* грани, целиком спрятанные в соседних шапках, не нужны */
  const inside = (p, b) => { const d = sub(p, b.c); return (d[0] / b.r) ** 2 + (d[1] / (d[1] < 0 ? b.down : b.up)) ** 2 + (d[2] / b.r) ** 2 < .55; }, seen = F.filter(f => f.blob === undefined || !blobs.some((b, id) => id !== f.blob && f.v.every(v => inside(V[v], b))));
  const warp = makeSpine(H, S.crook, rng), W = V.map((p, i) => { const q = warp(p); if (ground.has(i) || q[1] < 0) q[1] = 0; return q.map(v => v * S.m); }), [light, middle, dark, under] = S.leaf, top = H * S.m;
  return seen.map(({ v, m, layer, u }) => {
    const p = v.map(i => W[i]), N = norm(cross(sub(p[1], p[0]), sub(p[2], p[0]))), l = N[1] * .75 + N[0] * .2 + rng.s(.35), y = p.reduce((a, q) => a + q[1], 0) / p.length / top, t = clamp((y - .3) / .35, 0, 1);
    return { p, layer, u: name === 'birch' ? u : undefined, c: m === 'bark' ? S.bark[0].map((q, i) => lerp(q, S.bark[1][i], t)) : m === 'under' || N[1] < -.45 ? under : l > .3 ? light : l > -.12 ? middle : dark };
  });
}
const grown = new Map(), take = (name, i, D) => { const k = name + i + D; if (!grown.has(k)) grown.set(k, growTree(name, 131 + i * 7919, D)); return grown.get(k); };
/* вид дерева в TREES: 0 ель, 1 берёза, 4 сосна. put(грань, цвет, слой, доли обхвата у берёзовой коры) */
export const NEW = { 0: 'spruce', 1: 'birch', 4: 'pine' };
export function plantTree([x, z, s, kind], put, seed, D) {
  let r = seed * 48271 % 2147483646 + 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, a = (rnd(), rnd() * TAU), cs = cos(a), sn = sin(a), k = .85 + rnd() * .3;
  for (const f of take(NEW[kind], floor(rnd() * VARIANTS), D)) put(f.p.map(([u, y, v]) => [x + (u * cs - v * sn) * s, y * s, z + (u * sn + v * cs) * s]), f.u ? f.c : f.c.map(v => min(1, v * k)), f.layer, f.u);
}
