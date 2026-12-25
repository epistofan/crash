/* Модели из мопедной игры (epistofan/mopeds_race, assets/*.glb) в один компактный файл src/assets/models.bin.
   Запуск: node tools/models.js ../mopeds_race/assets
   Файл: длина заголовка uint32, заголовок JSON, потом подряд модели: координаты int16 (мм), нормали int8, номер цвета uint8, индексы uint16 */
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('Нужен путь к mopeds_race/assets');
/* turn - четверть оборота вокруг y; drop - какие части не брать, keep - какие треугольники оставить (по центру), sign - надпись с картинки превратить в грани, scale - единиц модели в метрах, back - развернуть задом наперёд */
const MODELS = {
  townhouse: {},
  garages: { file: 'garages_row', drop: ['ground', 'dark', 'slab', 'litter'], keep: (x, y, z) => z < 3.05 && y > .1 },
  playground: {},
  kvas: { file: 'kvas_trailer' },
  grocery: { drop: ['inner', 'floor', 'counter', 'shelf', 'goodsA', 'goodsB', 'goodsC', 'goodsD', 'lamp'], paint: { glass: 0x33454d }, sign: 'sign_text' },   // стекло непрозрачное, поэтому товара внутри нет
  stalinka: { drop: ['patch', 'brickx', 'grime'] }, privat: { file: 'private_house', drop: ['gas'] }, station: { drop: ['sign_text', 'lamp'] },
  market: { drop: ['sign_text', 'melon', 'apple', 'cabbage', 'tomato', 'potato', 'rust'] }, tower: { file: 'water_tower' }, forester: { file: 'forester_house', drop: ['moss', 'rot', 'pot', 'flower', 'curtain'], turn: -Math.PI / 2 }, tractor: { file: 'mtz80' }, scrap: { file: 'scrap_pile', scale: 2.2 },
  phone: { file: 'phone_booth', scale: 1 / 16, back: true, paint: { booth: 0xb3362c, phone: 0x3b4044, lamp: 0xbdbcb4, glass: 0xa8c4cf } },   // из Blockbench: без цветов, 16 единиц в метре
};
const srgb = v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));

function readGlb(path) {
  const b = readFileSync(path), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const view = i => { const v = j.bufferViews[i], at = v.byteOffset || 0; return bin.subarray(at, at + v.byteLength); };
  const read = i => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [bytes, get, full] = { 5126: [4, 'readFloatLE', 1], 5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 1], 5122: [2, 'readInt16LE', 32767], 5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255] }[a.componentType];
    const from = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || bytes * size, k1 = a.normalized ? 1 / full : 1;
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: size }, (_, q) => Math.max(-1e9, bin[get](from + k * step + q * bytes) * k1)));
  };
  return { j, view, read };
}
/* PNG 8 бит RGBA без чересстрочности: сколько нужно для надписи */
function readPng(b) {
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts = []; if (b[24] !== 8 || b[25] !== 6 || b[28]) throw new Error('Нужен PNG RGBA 8 бит');
  for (let p = 8; p + 12 < b.length;) { const n = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n)); p += 12 + n; }
  const raw = inflateSync(Buffer.concat(parts)), row = w * 4, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (row + 1)]; x < row; x++) {
    const a = x > 3 ? px[y * row + x - 4] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x > 3 && y ? px[(y - 1) * row + x - 4] : 0, p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
    px[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, u, a + u >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
  }
  return { w, h, dark: (x, y) => px[y * row + x * 4 + 1] < 140 };
}
/* красные буквы полосками: у полоски верх и низ берутся с картинки, поэтому наклонные линии остаются наклонными */
function letters({ w, h, dark }, rows, put) {
  const runs = y => { const r = []; for (let x = 0, s = -1; x <= w; x++) { const d = x < w && dark(x, y); if (d && s < 0) s = x; if (!d && s >= 0) { r.push([s, x]); s = -1; } } return r; };
  const near = (a, b) => a.length === b.length && a.every((q, i) => Math.abs(q[0] - b[i][0]) < 14 && Math.abs(q[1] - b[i][1]) < 14);
  for (let i = 0; i < rows; i++) {
    const y0 = h * i / rows, y1 = h * (i + 1) / rows, a = runs(Math.floor(y0)), b = runs(Math.min(h - 1, Math.ceil(y1) - 1)), m = runs(Math.floor((y0 + y1) / 2)), slant = near(a, m) && near(m, b);
    m.forEach((q, k) => { const t = slant ? a[k] : q, d = slant ? b[k] : q; put(t[0] / w, t[1] / w, y0 / h, d[0] / w, d[1] / w, y1 / h); });
  }
}

const head = {}, body = [], pad = b => b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4)]) : b;
for (const [name, o] of Object.entries(MODELS)) {
  const { j, view, read } = readGlb(join(dir, (o.file || name) + '.glb')), pos = [], nor = [], col = [], idx = [], colors = [], seen = new Map(), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  const colour = hex => { let i = colors.indexOf(hex); if (i < 0) i = colors.push(hex) - 1; return i; };
  const vertex = (p, n, c) => {
    const P = p.map(v => Math.round(v * 1000)), N = n.map(v => Math.round(v * 127)), key = [...P, ...N, c].join(); let i = seen.get(key);
    if (i === undefined) { i = seen.size; seen.set(key, i); pos.push(...P); nor.push(...N); col.push(c); for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); } }
    return i;
  };
  for (const node of j.nodes) {
    if (node.mesh === undefined || o.drop?.includes(node.name)) continue;
    const [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1], M = node.matrix, K = node.scale || [1, 1, 1], S = node.translation || [0, 0, 0], flip = o.back ? -1 : 1;
    const spin = p => { if (M) return [0, 1, 2].map(r => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2]); const t = [2 * (qy * p[2] - qz * p[1]), 2 * (qz * p[0] - qx * p[2]), 2 * (qx * p[1] - qy * p[0])]; return [p[0] + qw * t[0] + qy * t[2] - qz * t[1], p[1] + qw * t[1] + qz * t[0] - qx * t[2], p[2] + qw * t[2] + qx * t[1] - qy * t[0]]; };
    const turn = o.turn || 0, tc = Math.round(Math.cos(turn)), ts = Math.round(Math.sin(turn)), out = p => { const x = p[0] * flip, z = p[2] * flip; return [x * tc + z * ts, p[1], z * tc - x * ts]; };
    const face = p => { const n = spin(p.map((v, k) => v / K[k])), l = Math.hypot(...n) || 1; return out(n.map(v => v / l)); }, move = p => { const v = spin(p.map((c, k) => c * K[k])); return out(v.map((c, k) => (c + (M ? M[12 + k] : S[k])) * (o.scale || 1))); };
    for (const p of j.meshes[node.mesh].primitives) {
      const V = read(p.attributes.POSITION).map(move), N = read(p.attributes.NORMAL).map(face), I = p.indices === undefined ? V.map((_, i) => i) : read(p.indices).flat();
      if (node.name === o.sign) {
        const c = colour(0xb8322a), x0 = Math.min(...V.map(v => v[0])), x1 = Math.max(...V.map(v => v[0])), y0 = Math.min(...V.map(v => v[1])), y1 = Math.max(...V.map(v => v[1])), z = V[0][2] + .01, T = read(p.attributes.TEXCOORD_0);
        const low = V.findIndex(v => v[1] === y0), flip = T[low][1] < .5, Y = t => flip ? y0 + (y1 - y0) * t : y1 - (y1 - y0) * t, X = t => x0 + (x1 - x0) * t, img = readPng(view(j.images[0].bufferView));
        letters(img, 16, (a0, a1, ya, b0, b1, yb) => { const q = [[X(a0), Y(ya), z], [X(a1), Y(ya), z], [X(b1), Y(yb), z], [X(b0), Y(yb), z]].map(v => vertex(v, [0, 0, 1], c)); idx.push(...flip ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]); });
        continue;
      }
      const f = j.materials[p.material].pbrMetallicRoughness.baseColorFactor || [1, 1, 1], c = colour(o.paint?.[node.name] ?? (srgb(f[0]) << 16 | srgb(f[1]) << 8 | srgb(f[2])));
      for (let i = 0; i < I.length; i += 3) {
        const t = [I[i], I[i + 1], I[i + 2]], mid = k => (V[t[0]][k] + V[t[1]][k] + V[t[2]][k]) / 3; if (o.keep && !o.keep(mid(0), mid(1), mid(2))) continue;
        const q = t.map(i => vertex(V[i], N[i], c)); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) idx.push(...q);
      }
    }
  }
  if (seen.size > 65535) throw new Error(name + ': слишком много вершин');
  head[name] = { v: seen.size, i: idx.length, colors, min: min.map(v => +v.toFixed(3)), max: max.map(v => +v.toFixed(3)) };
  body.push(pad(Buffer.from(new Int16Array(pos).buffer)), pad(Buffer.from(new Int8Array(nor).buffer)), pad(Buffer.from(col)), pad(Buffer.from(new Uint16Array(idx).buffer)));
  console.log(name, seen.size, 'вершин', idx.length / 3, 'треугольников', head[name].min, head[name].max);
}
let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]);
const n = Buffer.alloc(4); n.writeUInt32LE(h.length); writeFileSync(new URL('../src/assets/models.bin', import.meta.url), Buffer.concat([n, h, ...body]));
