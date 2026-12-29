/* Собрано tools/npc.js из мопедной игры, руками не править */
import * as THREE from 'three';
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * Procedural low-poly villagers. One seed always gives the same person.
 * The body is a single SkinnedMesh: parts are rigid rings/boxes skinned to an 18-bone skeleton,
 * the top ring of each limb is split 50/50 with the parent bone so joints bend softly.
 * Colours are vertex colours with a small per-face jitter, flat shaded like the rest of the game.
 * Character space: +z forward, +x = the character's left, y up, feet at 0.
 */

const PI = Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const pickR = (r, arr) => arr[Math.floor(r() * arr.length)];
const range = (r, a, b) => a + (b - a) * r();
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(b => Math.min(255, Math.round((n >> b & 255) * k)).toString(16).padStart(2, '0')).join(''); }

export const PAL = {
  skin: ['#f1c8a6', '#e8b893', '#dca37d', '#c98c63', '#b07450', '#8d5a3b'],
  hair: ['#1e1a17', '#3a2a1e', '#5b3d24', '#8a6a3d', '#c2a165', '#9b4a24'],
  hairOld: ['#8f8d88', '#b9b7b0', '#d4d2cc', '#6f6a63'],
};
export const TOPS = {
  vatnik: { pal: ['#2d3532', '#3b4136', '#24292f', '#4a4636'], bands: 3, pat: (i, c) => (i % 2 ? shade(c, 0.8) : c), collar: (c) => shade(c, 0.7), front: 'buttons' },
  pidzhak: { pal: ['#5a5550', '#4b4a52', '#6a5442', '#3c3f45'], collar: () => '#e9e6dc', front: 'suit' },
  rubaha: { pal: ['#c7cdd6', '#9fb7c9', '#d8cfa8', '#a8463c', '#7d8f6a', '#e6e2d6'], collar: (c) => c, front: 'buttons' },
  kombez: { pal: ['#2f4f7a', '#36507a', '#4d6a8c', '#5d6240'], collar: (c) => shade(c, 0.85), front: 'pocket' },
  olimp: { pal: ['#1f3d8a', '#a3232a', '#1b1b1f', '#2a6b4f'], collar: (c) => c, front: 'zip', stripes: true },
  tank: { pal: ['#e9e8e2', '#d9d6c9'] },
  telnyashka: { pal: ['#1d2c5e', '#1f2f4a'], bands: 4, pat: (i, c) => (i % 2 ? c : '#eceee9') },
  kozhanka: { pal: ['#1c1a19', '#3e2a1c', '#2b2622'], collar: (c) => shade(c, 1.3), front: 'zip' },
  kofta: { pal: ['#8c3b3b', '#5f6f8a', '#8a7a5a', '#6d4f6d', '#4f6b5a'], bands: 2, pat: (i, c) => (i % 2 ? shade(c, 0.88) : c), front: 'buttons' },
  khalat: { pal: ['#ecebe6', '#e6e9ea', '#e9e4d8'], collar: (c) => c, front: 'buttons', long: true },
  mundir: { pal: ['#566a80', '#4d6178'], collar: (c) => shade(c, 0.9), front: 'brass', belt: true, epaulets: true },
  kurtka: { pal: ['#3f5a7a', '#5a4a3a', '#4a5a3a', '#6a3a30'], collar: (c) => shade(c, 0.8), front: 'zip' },
  shkola: { pal: ['#24365e', '#2a3a66'], collar: () => '#f1efe8', front: 'pioneer' },
  platye: { pal: ['#5a3a28', '#4e3424'], collar: () => '#f1efe8', front: 'pioneer' },
};
export const BOTTOMS = {
  bryuki: { pal: ['#2b2b30', '#3b3b44', '#4a4134', '#5a5a52'] },
  dzhinsy: { pal: ['#3c5a85', '#5d7ea8', '#6f8db5'] },
  sport: { pal: ['#1c2c66', '#1b1b1f', '#3a3a48'] },
  kombez: { pal: ['#2f4f7a', '#36507a', '#4d6a8c', '#5d6240'] },
  skirt: { pal: ['#5a2f3a', '#2f3b5a', '#4c4136', '#7a3b2a'] },
  shorty: { pal: ['#24365e', '#3a3a44', '#4a4134'] },
};
export const SHOES = {
  sapogi: { pal: ['#151515', '#22201d'] },
  botinki: { pal: ['#2a1f18', '#1a1a1a', '#4a3324'] },
  kedy: { pal: ['#2f4f7a', '#a3232a', '#e3e1d8'] },
  galoshi: { pal: ['#121212'] },
  valenki: { pal: ['#5a5550', '#3c3a38', '#7a7068', '#8a8478'] },
};
export const HATS = {
  none: { pal: ['#333333'] },
  kepka: { pal: ['#3a3a3a', '#55504a', '#4a4636', '#2d3540'] },
  ushanka: { pal: ['#5e4a38', '#6e6658', '#3d3631'] },
  helmet: { pal: ['#b5262a', '#e8e3d6', '#d8a41c', '#2b5ea8'] },
  kosynka: { pal: ['#c23b2f', '#e0d6b8', '#2f5aa8', '#d18c2b', '#3e7a4a'] },
  shlyapa: { pal: ['#4a4640', '#3b352f', '#5b5246'] },
  beret: { pal: ['#2b2b2b', '#5a1f24', '#2f3b5a'] },
  furazhka: { pal: ['#566a80', '#4d6178'] },
  kolpak: { pal: ['#f2f1ec', '#ecebe4'] },
};
export const BAGS = { none: '', avoska: '', sumka: '', portfel: '', bidon: '' };
export const APRONS = ['#e9e4d6', '#c94a3a', '#d8c06a', '#5b7fa8', '#1d1b1a', '#f2f0ea'];
export const HAIR = { bald: '', fringe: '', short: '', chub: '', long: '', bun: '' };
export const ARCH = {
  ded: { sex: 'm', old: true, H: [1.60, 1.78], b: [0.85, 1.15], bel: [0.2, 0.8], tops: ['vatnik', 'vatnik', 'pidzhak', 'rubaha', 'telnyashka'], bottoms: ['bryuki'], shoes: ['sapogi', 'botinki', 'galoshi'], hats: ['ushanka', 'kepka', 'kepka', 'none', 'shlyapa'], hair: ['bald', 'fringe', 'short'], mus: 0.55, beard: 0.35, glasses: 0.45, cig: 0.3, bags: ['none', 'none', 'none', 'bidon', 'avoska'] },
  mehanik: { sex: 'm', H: [1.68, 1.88], b: [0.95, 1.3], bel: [0, 0.5], tops: ['kombez'], bottoms: ['kombez'], shoes: ['botinki', 'sapogi'], hats: ['kepka', 'none', 'beret', 'none'], hair: ['short', 'short', 'chub', 'bald'], mus: 0.45, beard: 0.15, glasses: 0.1, cig: 0.35 },
  gopnik: { sex: 'm', H: [1.65, 1.85], b: [0.8, 1.05], bel: [0, 0.15], tops: ['olimp', 'olimp', 'tank'], bottoms: ['sport'], shoes: ['kedy', 'botinki'], hats: ['kepka', 'kepka', 'none'], hair: ['short', 'chub', 'bald'], mus: 0.1, beard: 0, glasses: 0.05, cig: 0.4 },
  moto: { sex: 'm', H: [1.70, 1.90], b: [0.9, 1.15], bel: [0, 0.3], tops: ['kozhanka', 'kozhanka', 'vatnik', 'olimp'], bottoms: ['bryuki', 'dzhinsy', 'dzhinsy'], shoes: ['sapogi', 'botinki'], hats: ['helmet'], hair: ['short', 'chub'], mus: 0.3, beard: 0.1, glasses: 0.25, cig: 0.15 },
  traktor: { sex: 'm', H: [1.70, 1.90], b: [1.0, 1.35], bel: [0.1, 0.6], tops: ['telnyashka', 'tank', 'rubaha', 'kombez'], bottoms: ['bryuki', 'kombez'], shoes: ['sapogi', 'sapogi', 'botinki'], hats: ['kepka', 'none', 'beret'], hair: ['short', 'chub', 'bald'], mus: 0.5, beard: 0.15, glasses: 0.05, cig: 0.5 },
  predsed: { sex: 'm', H: [1.65, 1.82], b: [1.05, 1.35], bel: [0.5, 1], tops: ['pidzhak'], bottoms: ['bryuki'], shoes: ['botinki'], hats: ['shlyapa', 'none', 'kepka'], hair: ['fringe', 'short', 'bald'], mus: 0.35, beard: 0, glasses: 0.6, cig: 0.1 },
  babka: { sex: 'f', old: true, H: [1.48, 1.65], b: [1.0, 1.35], bel: [0.3, 0.8], tops: ['kofta', 'kofta', 'vatnik'], bottoms: ['skirt'], shoes: ['galoshi', 'botinki', 'sapogi'], hats: ['kosynka'], hair: ['bun'], mus: 0, beard: 0, glasses: 0.45, cig: 0, apron: 0.35, aprons: ['#e9e4d6', '#c94a3a', '#d8c06a', '#5b7fa8'], bags: ['none', 'none', 'avoska', 'avoska', 'bidon'] },
  zhensh: { sex: 'f', H: [1.55, 1.75], b: [0.8, 1.05], bel: [0, 0.2], tops: ['kofta', 'rubaha', 'olimp', 'telnyashka'], bottoms: ['skirt', 'skirt', 'dzhinsy', 'bryuki'], shoes: ['botinki', 'kedy', 'sapogi'], hats: ['kosynka', 'none', 'none', 'beret'], hair: ['long', 'bun', 'short'], mus: 0, beard: 0, glasses: 0.2, cig: 0, apron: 0.15, aprons: ['#e9e4d6', '#c94a3a', '#5b7fa8'], bags: ['none', 'none', 'avoska'] },
  prodav: { sex: 'f', H: [1.55, 1.72], b: [1.0, 1.35], bel: [0.2, 0.7], tops: ['khalat'], bottoms: ['skirt'], shoes: ['botinki', 'galoshi'], hats: ['kolpak'], hair: ['bun', 'short'], mus: 0, beard: 0, glasses: 0.25, cig: 0, apron: 0.4, aprons: ['#e9e4d6', '#d8c06a'] },
  milic: { sex: 'm', H: [1.72, 1.90], b: [0.95, 1.2], bel: [0, 0.5], tops: ['mundir'], bottoms: ['bryuki'], match: 0.82, shoes: ['sapogi', 'botinki'], hats: ['furazhka'], hair: ['short'], mus: 0.5, beard: 0, glasses: 0.05, cig: 0.1 },
  pochtal: { sex: 'm', H: [1.62, 1.80], b: [0.85, 1.1], bel: [0, 0.4], tops: ['kurtka', 'kurtka', 'vatnik'], bottoms: ['bryuki'], shoes: ['sapogi', 'botinki'], hats: ['kepka', 'ushanka', 'shlyapa'], hair: ['short', 'fringe'], mus: 0.6, beard: 0.1, glasses: 0.4, cig: 0.2, bags: ['sumka'] },
  shkolnik: { sex: 'm', kid: true, H: [1.30, 1.55], b: [0.78, 0.95], bel: [0, 0.1], hd: [1.12, 1.28], tops: ['shkola'], bottoms: ['bryuki', 'bryuki', 'shorty'], shoes: ['botinki', 'kedy'], hats: ['none', 'none', 'kepka'], hair: ['short', 'chub'], mus: 0, beard: 0, glasses: 0.1, cig: 0, bags: ['portfel', 'portfel', 'none'] },
  shkolnitsa: { sex: 'f', kid: true, H: [1.28, 1.52], b: [0.78, 0.92], bel: [0, 0.05], hd: [1.12, 1.28], tops: ['platye'], bottoms: ['skirt'], match: 1, shoes: ['botinki', 'kedy'], hats: ['none'], hair: ['long', 'bun'], mus: 0, beard: 0, glasses: 0.1, cig: 0, apron: 1, aprons: ['#1d1b1a', '#1d1b1a', '#f2f0ea'], bags: ['portfel', 'none'] },
};

const ARCH_KID = (s) => !!(ARCH[s.arch] && ARCH[s.arch].kid);

/** the person behind a seed; archKey 'any' lets the seed pick the type too */
export function generate(seed, archKey = 'any') {
  const r = rng(seed * 9301 + 49297);
  const key = archKey === 'any' || !ARCH[archKey] ? pickR(r, Object.keys(ARCH)) : archKey;
  const A = ARCH[key];
  const s = { seed, arch: key, sex: A.sex };
  s.H = +range(r, A.H[0], A.H[1]).toFixed(2);
  s.build = +range(r, A.b[0], A.b[1]).toFixed(2);
  s.belly = +range(r, A.bel[0], A.bel[1]).toFixed(2);
  s.headS = +range(r, (A.hd || [0.92])[0], (A.hd || [0, 1.12])[1]).toFixed(2); // children: bigger heads
  s.legR = +range(r, 0.455, 0.495).toFixed(3);
  s.skin = pickR(r, PAL.skin);
  s.hair = pickR(r, A.hair);
  s.hairColor = A.old ? pickR(r, PAL.hairOld) : pickR(r, PAL.hair);
  s.top = pickR(r, A.tops); s.bottom = pickR(r, A.bottoms);
  if (s.top === 'kombez') s.bottom = 'kombez';
  s.bottomColor = pickR(r, BOTTOMS[s.bottom].pal);
  s.topColor = s.top === 'kombez' ? s.bottomColor : pickR(r, TOPS[s.top].pal);
  s.shoes = pickR(r, A.shoes); s.shoeColor = pickR(r, SHOES[s.shoes].pal);
  s.hat = pickR(r, A.hats); s.hatColor = pickR(r, HATS[s.hat].pal);
  s.mus = r() < A.mus; s.beard = r() < A.beard; s.glasses = r() < A.glasses; s.cig = r() < A.cig;
  // drawn last, so the people that existed before these were added stay the same
  s.apron = r() < (A.apron || 0); s.apronColor = pickR(r, A.aprons || APRONS);
  s.bag = pickR(r, A.bags || ['none']);
  if (A.match) s.bottomColor = shade(s.topColor, A.match); // uniform / dress: the bottom in the top's cloth
  return s;
}

/* ---------- geometry helpers (all return BufferGeometry already placed in character space) ---------- */
function xf(g, o, x, y, z) { if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); g.translate(x, y, z); return g; }
const box = (w, h, d, x, y, z, o = {}) => xf(new THREE.BoxGeometry(w, h, d), o, x, y, z);
const cyl = (rt, rb, h, seg, x, y, z, o = {}) => xf(new THREE.CylinderGeometry(rt, rb, h, seg, 1, false, PI / seg), o, x, y, z);
function sph(r, ws, hs, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) {
  const g = new THREE.SphereGeometry(r, ws, hs, o.ps ?? 0, o.pl ?? PI * 2, o.ts ?? 0, o.tl ?? PI);
  g.scale(sx, sy, sz); return xf(g, o, x, y, z);
}
/** a shoe-shaped block: a box whose corners are rounded off when seen from above (sq: 1 = box, 0 = ellipse) */
function sbox(w, h, d, x, y, z, sq = 0.45) {
  const g = new THREE.CylinderGeometry(1, 1, h, 12, 1, false, PI / 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const cx = p.getX(i), cz = p.getZ(i), m = Math.max(Math.abs(cx), Math.abs(cz)) || 1;
    p.setX(i, lerp(cx, cx / m, sq) * w / 2); p.setZ(i, lerp(cz, cz / m, sq) * d / 2);
  }
  g.translate(x, y, z); return g;
}
/** a cylinder slice with its own half-width/half-depth at the bottom (y0) and the top (y1) */
function ringGeo(y0, y1, w0, d0, w1, d1, seg, x = 0, z = 0, f0 = d0, f1 = d1) { // f0/f1: depth of the front half (belly, bust), d0/d1 the back
  const g = new THREE.CylinderGeometry(1, 1, y1 - y0, seg, 1, false, PI / seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0, fr = p.getZ(i) > 0; p.setX(i, p.getX(i) * (top ? w1 : w0)); p.setZ(i, p.getZ(i) * (fr ? (top ? f1 : f0) : (top ? d1 : d0))); }
  g.translate(x, (y0 + y1) / 2, z); return g;
}

let BODY_MAT = null;
/** shared material: vertex colours, flat shading, skinning (r128 still needs the flag) */
export function bodyMaterial() {
  return BODY_MAT || (BODY_MAT = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6 }));
}

/**
 * Builds the person: { group, mesh, clips, d, tris }.
 * opts.material overrides the shared material; opts.linear converts colours to linear (for sRGB renderers).
 */
export function buildCharacter(s, opts = {}) {
  const parts = [];
  const add = (g, bone, col, blend) => parts.push({ g, bone, col, blend });
  const H = s.H, b = s.build, f = s.sex === 'f', bel = s.belly;
  const footH = 0.055 * H, hipY = H * s.legR, neckY = H * 0.815, T = neckY - hipY;
  const neckLen = 0.04 * H, rh = 0.066 * H * s.headS;
  const hipW = 0.082 * H * b * (f ? 1.12 : 1), waistW = 0.074 * H * b * (f ? 0.9 : 1), chestW = 0.088 * H * b * (f ? 0.9 : 1), shTop = 0.078 * H * b * (f ? 0.86 : 1);
  const upperA = 0.165 * H, foreA = 0.145 * H, handL = 0.058 * H;
  const armR = 0.029 * H * Math.pow(b, 0.75), foreR = 0.024 * H * Math.pow(b, 0.6);
  const legTop = hipY - 0.025 * H, legLen = legTop - footH, thigh = legLen * 0.5, shin = legLen - thigh;
  const thighR = 0.044 * H * Math.pow(b, 0.85) * (f ? 1.05 : 1), shinR = 0.032 * H * Math.pow(b, 0.7);
  const legX = hipW * 0.5;
  const torsoMaxW = Math.max(chestW, waistW * (1 + bel * 0.3));
  const shoulderX = torsoMaxW * 0.97 + armR * 0.55, shoulderY = neckY - 0.03 * H;
  const neckR = 0.028 * H * Math.pow(b, 0.5);
  const headBase = neckY + neckLen, hcY = headBase + rh * 1.0;
  const chestBoneY = hipY + 0.55 * T;
  const skin = s.skin, top = TOPS[s.top], tc = s.topColor;
  const topAt = (i) => (top.pat ? top.pat(i, tc) : tc);

  /* bones: name, parent, bind-pose position in character space */
  const def = [
    ['Root', null, [0, 0, 0]],
    ['Hips', 'Root', [0, hipY, 0]],
    ['Spine', 'Hips', [0, hipY + 0.14 * T, 0]],
    ['Chest', 'Spine', [0, chestBoneY, 0]],
    ['Neck', 'Chest', [0, neckY, 0]],
    ['Head', 'Neck', [0, headBase, 0]],
  ];
  for (const [sd, sl] of [[1, '_L'], [-1, '_R']]) {
    const x = sd * shoulderX;
    def.push(['UpperArm' + sl, 'Chest', [x, shoulderY, 0]], ['LowerArm' + sl, 'UpperArm' + sl, [x, shoulderY - upperA, 0]], ['Hand' + sl, 'LowerArm' + sl, [x, shoulderY - upperA - foreA, 0]]);
  }
  for (const [sd, sl] of [[1, '_L'], [-1, '_R']]) {
    const x = sd * legX;
    def.push(['Thigh' + sl, 'Hips', [x, legTop, 0]], ['Shin' + sl, 'Thigh' + sl, [x, legTop - thigh, 0]], ['Foot' + sl, 'Shin' + sl, [x, footH, 0]]);
  }

  /* torso as a stack of rings */
  const dk = 0.62;
  // torso rings: [y, half-width, back depth, front depth]. The belly and the bust push only the front out.
  const bust = f && !ARCH_KID(s);
  const stops = [
    [hipY - 0.055 * H, hipW * 0.9, hipW * 0.63, hipW * 0.63],
    [hipY + 0.015 * H, hipW, hipW * 0.66, hipW * 0.66 * (1 + bel * 0.35)],
    [hipY + 0.32 * T, waistW * (1 + bel * 0.25), waistW * dk * (1 + bel * 0.2), waistW * dk * (1 + bel * 1.25)],
    [hipY + 0.58 * T, lerp(waistW, chestW, 0.6) * (1 + bel * 0.12), chestW * dk * (1 + bel * 0.1), chestW * dk * (1 + bel * 0.5) * (bust ? 1.0 : 1)],
    [hipY + (bust ? 0.76 : 0.84) * T, chestW, chestW * dk, chestW * dk * (bust ? 1.8 : 1)],
    [neckY, shTop, shTop * 0.58, shTop * 0.58],
  ];
  /** the torso's half-width and back/front depth at height y */
  const at = (y) => { let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++; const a = stops[k], c = stops[k + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (c[0] - a[0]))); return { w: lerp(a[1], c[1], t), d: lerp(a[2], c[2], t), f: lerp(a[3], c[3], t) }; };
  const waistLine = hipY + 0.03 * H;
  const nb = top.bands || 1;
  let ri = 0;
  for (let k = 0; k < stops.length - 1; k++) {
    const [y0, w0, d0, f0] = stops[k], [y1, w1, d1, f1] = stops[k + 1];
    const sub = k === 0 ? 1 : nb;
    for (let j = 0; j < sub; j++) {
      const ta = j / sub, tb = (j + 1) / sub;
      const ya = lerp(y0, y1, ta), yb = lerp(y0, y1, tb), mid = (ya + yb) / 2;
      const bone = mid < hipY + 0.02 * H ? 'Hips' : mid < chestBoneY ? 'Spine' : 'Chest';
      let col;
      if (mid < waistLine) col = s.bottomColor;
      else if (s.top === 'tank' && k === 4 && j === sub - 1) col = skin;
      else col = topAt(ri++);
      add(ringGeo(ya, yb, lerp(w0, w1, ta), lerp(d0, d1, ta), lerp(w0, w1, tb), lerp(d0, d1, tb), 8, 0, 0, lerp(f0, f1, ta), lerp(f0, f1, tb)), bone, col);
    }
  }
  const segBone = (k) => ((stops[k][0] + stops[k + 1][0]) / 2 < chestBoneY ? 'Spine' : 'Chest');
  /** a flat detail lying on the slanted front of torso segment k */
  function front(k, w, hFrac, yFrac, col, dz, x = 0) {
    const [y0, , , d0] = stops[k], [y1, , , d1] = stops[k + 1]; // the front surface
    const yc = lerp(y0, y1, yFrac), h = (y1 - y0) * hFrac, zc = lerp(d0, d1, yFrac) * 0.924;
    const th = Math.atan((d0 - d1) * 0.924 / (y1 - y0));
    add(box(w, h, 0.006 * H, x, yc, zc + dz, { rx: -th }), segBone(k), col);
  }
  if (top.front === 'zip') for (let k = 1; k < 5; k++) front(k, 0.007 * H, 1.0, 0.5, s.top === 'olimp' ? '#ecebe4' : '#b9b8b2', 0.001 * H);
  if (top.front === 'buttons') { const bc = s.top === 'rubaha' ? shade(tc, 0.65) : '#d9d3c0'; for (let k = 1; k < 5; k++) front(k, 0.013 * H, 0.12, 0.5, bc, 0.002 * H); }
  if (top.front === 'brass') for (let k = 1; k < 5; k++) front(k, 0.014 * H, 0.12, 0.5, '#d8b54a', 0.002 * H);
  if (top.front === 'pioneer') { // white shirt-front and the red tie
    front(4, shTop * 0.42, 0.7, 0.62, '#f1efe8', 0.001 * H);
    front(4, 0.03 * H, 0.22, 0.82, '#c8282a', 0.004 * H);
    front(4, 0.012 * H, 0.7, 0.42, '#c8282a', 0.004 * H, 0.012 * H); front(4, 0.012 * H, 0.6, 0.45, '#c8282a', 0.004 * H, -0.014 * H);
  }
  if (top.front === 'pocket') front(3, chestW * 0.42, 0.55, 0.5, shade(tc, 0.82), 0.001 * H, chestW * 0.35);
  if (top.front === 'suit') {
    front(4, shTop * 0.55, 0.95, 0.5, '#e9e6dc', 0.001 * H);
    front(4, 0.024 * H, 0.9, 0.5, '#7a1f22', 0.003 * H);
    front(3, 0.026 * H, 0.6, 0.7, '#7a1f22', 0.003 * H);
    front(2, 0.013 * H, 0.1, 0.35, shade(tc, 0.6), 0.002 * H);
    front(2, 0.013 * H, 0.1, 0.75, shade(tc, 0.6), 0.002 * H);
  }
  if (['tank', 'telnyashka', 'rubaha'].includes(s.top) && ['bryuki', 'dzhinsy'].includes(s.bottom)) {
    add(ringGeo(hipY + 0.006 * H, hipY + 0.03 * H, hipW * 1.05, hipW * 0.7, hipW * 1.04, hipW * 0.69, 8), 'Hips', '#2a1d14');
  }
  if (top.long) add(ringGeo(legTop - thigh * 0.62, hipY + 0.03 * H, hipW * 1.38, hipW * 1.12, hipW * 1.04, hipW * 0.72, 8, 0, 0, hipW * 1.12, Math.max(hipW * 0.72, at(hipY + 0.03 * H).f * 1.04)), 'Hips', tc); // coat skirt (халат); its waist clears the belly
  if (top.belt) {
    const a0 = at(hipY + 0.035 * H), a1 = at(hipY + 0.06 * H), am = at(hipY + 0.048 * H);
    add(ringGeo(hipY + 0.035 * H, hipY + 0.06 * H, a0.w * 1.03 + 0.004 * H, a0.d * 1.05, a1.w * 1.03 + 0.004 * H, a1.d * 1.05, 8, 0, 0, a0.f * 1.05, a1.f * 1.05), 'Spine', '#3a2a1c');
    add(box(0.03 * H, 0.022 * H, 0.008 * H, 0, hipY + 0.048 * H, am.f * 0.97 + 0.006 * H), 'Spine', '#d8b54a');
  }
  if (top.epaulets) for (const sd of [1, -1]) add(box(0.05 * H, 0.008 * H, 0.032 * H, sd * (shoulderX - armR * 0.6), shoulderY + armR * 0.95, 0, { rz: sd * 0.25 }), 'Chest', shade(tc, 0.75));
  if (s.apron) { // apron: cloth laid over the front of the body and the skirt, so it follows their shape
    const ac = s.apronColor, gap = 1.035, gz = 0.003 * H;
    /** a strip of the front of a ring, on the same 8-sided grid as the body (half = 1: the front face, 3: three faces) */
    const arc = (y0, y1, w0, f0, w1, f1, faces, bone) => {
      const a = (faces * PI) / 8, g = new THREE.CylinderGeometry(1, 1, y1 - y0, faces, 1, true, -a, 2 * a), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const tp = q.getY(i) > 0; q.setX(i, q.getX(i) * (tp ? w1 : w0) * gap); q.setZ(i, q.getZ(i) * (tp ? f1 : f0) * gap + gz); }
      g.translate(0, (y0 + y1) / 2, 0); add(g, bone, ac);
    };
    // the bib: waist to the top of the chest, split where the body's rings change slope
    const yW = hipY + 0.04 * H, yTop = lerp(stops[4][0], stops[5][0], 0.35), ys = [yW];
    for (const st of stops) if (st[0] > yW && st[0] < yTop) ys.push(st[0]);
    ys.push(yTop);
    for (let i = 0; i < ys.length - 1; i++) {
      const a0 = at(ys[i]), a1 = at(ys[i + 1]), m = (ys[i] + ys[i + 1]) / 2;
      arc(ys[i], ys[i + 1], a0.w, a0.f, a1.w, a1.f, 1, m < chestBoneY ? 'Spine' : 'Chest');
    }
    // the skirt part: over the skirt / coat cone, or hanging from the waist over trousers
    const top0 = hipY + 0.03 * H, fTop = Math.max(hipW * 0.72, at(top0).f * 1.04);
    const cone = s.bottom === 'skirt' ? [legTop - thigh * 1.05, hipW * 1.45, hipW * 1.25] : top.long ? [legTop - thigh * 0.62, hipW * 1.38, hipW * 1.12] : [legTop - thigh * 0.9, hipW * 1.12, hipW * 1.0];
    const yB = s.bottom === 'skirt' || top.long ? legTop - thigh * 0.85 : legTop - thigh * 0.6, tB = (top0 - yB) / (top0 - cone[0]);
    arc(yB, top0, lerp(hipW * 1.03, cone[1], tB), lerp(fTop, cone[2], tB), hipW * 1.03, fTop, 3, 'Hips');
    arc(top0, yW, hipW * 1.03, fTop, at(yW).w, at(yW).f, 3, 'Hips');
    const t0 = at(hipY + 0.035 * H), t1 = at(hipY + 0.05 * H); // the ties round the waist
    add(ringGeo(hipY + 0.035 * H, hipY + 0.05 * H, t0.w * 1.05, t0.d * 1.08, t1.w * 1.05, t1.d * 1.08, 8, 0, 0, t0.f * 1.08, t1.f * 1.08), 'Spine', ac);
  }
  if (s.bottom === 'skirt') add(ringGeo(legTop - thigh * 1.05, hipY + 0.03 * H, hipW * 1.45, hipW * 1.25, hipW * 1.03, hipW * 0.72, 8, 0, 0, hipW * 1.25, Math.max(hipW * 0.72, at(hipY + 0.03 * H).f * 1.04)), 'Hips', s.bottomColor);

  /* neck, collar */
  add(cyl(neckR, neckR * 1.12, neckLen + 0.03 * H, 7, 0, (neckY - 0.02 * H + headBase + 0.01 * H) / 2, 0), 'Neck', skin);
  if (top.collar) add(ringGeo(neckY - 0.012 * H, neckY + 0.02 * H, neckR * 1.6, neckR * 1.5, neckR * 1.38, neckR * 1.32, 8), 'Chest', top.collar(tc));

  /* limbs */
  function limb(x, yTop, len, r0, r1, n, colFn, bone, parent) {
    for (let i = 0; i < n; i++) {
      const ya = yTop - len * (i + 1) / n, yb = yTop - len * i / n;
      const ra = lerp(r0, r1, (i + 1) / n), rb = lerp(r0, r1, i / n);
      add(ringGeo(ya, yb, ra, ra, rb, rb, 7, x, 0), bone, colFn(i), i === 0 ? parent : null);
    }
  }
  const sleeve = (i) => (s.top === 'tank' ? skin : topAt(i));
  const armBands = nb > 1 ? nb + 1 : 1;
  for (const [sd, sl] of [[1, '_L'], [-1, '_R']]) {
    const sx = sd * shoulderX;
    add(sph(armR * 1.12, 6, 4, sx, shoulderY, 0), 'UpperArm' + sl, sleeve(0));
    limb(sx, shoulderY, upperA, armR, armR * 0.88, armBands, sleeve, 'UpperArm' + sl, 'Chest');
    limb(sx, shoulderY - upperA, foreA, foreR * 1.08, foreR * 0.85, armBands, (i) => sleeve(i + 1), 'LowerArm' + sl, 'UpperArm' + sl);
    const hy = shoulderY - upperA - foreA;
    add(box(foreR * 1.55, handL, foreR * 1.1, sx, hy - handL / 2 + 0.004 * H, 0.002 * H), 'Hand' + sl, skin);
    add(box(foreR * 0.5, handL * 0.45, foreR * 0.6, sx, hy - handL * 0.3, foreR * 0.75), 'Hand' + sl, skin);
    if (top.stripes) for (const dz of [0.007 * H, -0.007 * H]) {
      add(box(0.006 * H, upperA * 0.96, 0.006 * H, sx + sd * armR * 0.92, shoulderY - upperA / 2, dz), 'UpperArm' + sl, '#efefe8');
      add(box(0.006 * H, foreA * 0.96, 0.006 * H, sx + sd * foreR * 0.93, shoulderY - upperA - foreA / 2, dz), 'LowerArm' + sl, '#efefe8');
    }
  }
  const legCol = s.bottom === 'skirt' ? (ARCH[s.arch] && ARCH[s.arch].old ? '#7b6a5a' : shade(skin, 0.93)) : s.bottomColor;
  const fl = 0.15 * H, fw = shinR * 1.9, fz = fl * 0.28;
  for (const [sd, sl] of [[1, '_L'], [-1, '_R']]) {
    const lx = sd * legX;
    const shorts = s.bottom === 'shorty', knee = shorts ? shade(skin, 0.97) : legCol;
    limb(lx, legTop, thigh, thighR, thighR * 0.78, 2, (i) => (shorts && i ? knee : legCol), 'Thigh' + sl, 'Hips');
    limb(lx, legTop - thigh, shin, shinR * 1.05, shinR * 0.78, 2, () => knee, 'Shin' + sl, 'Thigh' + sl);
    if (shorts) add(ringGeo(legTop - thigh * 0.5, legTop - thigh * 0.42, thighR * 1.0, thighR * 1.0, thighR * 0.95, thighR * 0.95, 7, lx, 0), 'Thigh' + sl, shade(legCol, 0.9));
    if (s.bottom === 'sport') for (const dz of [0.006 * H, -0.006 * H]) {
      add(box(0.006 * H, thigh * 0.95, 0.006 * H, lx + sd * thighR * 0.86, legTop - thigh / 2, dz), 'Thigh' + sl, '#efefe8');
      add(box(0.006 * H, shin * 0.9, 0.006 * H, lx + sd * shinR * 0.9, legTop - thigh - shin / 2 + 0.01 * H, dz), 'Shin' + sl, '#efefe8');
    }
    const sc = s.shoeColor, fb = 'Foot' + sl;
    switch (s.shoes) {
      case 'sapogi':
        add(ringGeo(footH * 0.6, footH + shin * 0.8, shinR * 1.18, shinR * 1.18, shinR * 1.3, shinR * 1.3, 7, lx, 0), 'Shin' + sl, sc);
        add(sbox(fw, footH, fl, lx, footH / 2, fz), fb, sc);
        add(sbox(fw * 1.04, footH * 0.3, fl * 1.03, lx, footH * 0.15, fz), fb, shade(sc, 0.6));
        break;
      case 'valenki':
        add(ringGeo(footH * 0.5, footH + shin * 0.72, shinR * 1.35, shinR * 1.35, shinR * 1.42, shinR * 1.42, 7, lx, 0), 'Shin' + sl, sc);
        add(sbox(fw * 1.12, footH * 1.05, fl * 0.98, lx, footH * 0.52, fz - 0.004 * H), fb, sc);
        add(sbox(fw * 1.16, footH * 0.38, fl * 1.02, lx, footH * 0.19, fz), fb, '#141414'); // galoshes over the felt
        break;
      case 'botinki':
        add(ringGeo(footH * 0.6, footH + 0.05 * H, shinR * 1.05, shinR * 1.05, shinR * 0.98, shinR * 0.98, 7, lx, 0), 'Shin' + sl, sc);
        add(sbox(fw, footH, fl, lx, footH / 2, fz), fb, sc);
        add(sbox(fw * 1.05, footH * 0.3, fl * 1.04, lx, footH * 0.15, fz), fb, '#1a1410');
        break;
      case 'kedy':
        add(sbox(fw, footH * 0.75, fl * 0.96, lx, footH * 0.62, fz - 0.003 * H), fb, sc);
        add(sbox(fw * 1.06, footH * 0.35, fl * 1.04, lx, footH * 0.17, fz), fb, '#ecebe4');
        add(sbox(fw * 0.96, footH * 0.45, fl * 0.36, lx, footH * 0.4, fz + fl * 0.335, 0.25), fb, '#ecebe4'); // rubber toe cap
        break;
      default:
        add(sbox(fw * 1.04, footH * 0.9, fl * 1.02, lx, footH * 0.45, fz), fb, sc);
        add(sbox(fw * 0.95, footH * 0.35, fl * 0.25, lx, footH * 0.8, fz + fl * 0.36), fb, shade(sc, 1.6));
    }
  }

  /* head */
  const hb = 'Head', hcol = s.hairColor, sk2 = shade(skin, 0.86);
  add(sph(rh, 8, 6, 0, hcY, 0, 0.92, 1.1, 1.0), hb, skin);
  for (const sd of [1, -1]) {
    add(box(rh * 0.16, rh * 0.13, rh * 0.06, sd * rh * 0.33, hcY + rh * 0.12, rh * 0.84), hb, s.eyes || '#1a1a1a');
    add(box(rh * 0.32, rh * 0.07, rh * 0.08, sd * rh * 0.33, hcY + rh * 0.33, rh * 0.82), hb, shade(hcol, 0.9));
    add(box(rh * 0.12, rh * 0.3, rh * 0.2, sd * rh * 0.9, hcY, 0), hb, sk2);
  }
  add(box(rh * 0.18, rh * 0.3, rh * 0.2, 0, hcY - rh * 0.02, rh * 1.0, { rx: -0.1 }), hb, sk2);
  add(box(rh * 0.35, rh * 0.05, rh * 0.05, 0, hcY - rh * 0.38, rh * 0.88), hb, s.mouth || '#6b3a33');

  const covers = ['helmet', 'kosynka', 'ushanka'].includes(s.hat), anyHat = s.hat !== 'none';
  const topCap = () => add(sph(rh * 1.08, 8, 4, 0, hcY + rh * 0.06, -rh * 0.05, 0.95, 1.08, 1.04, { tl: PI * 0.42 }), hb, hcol);
  const backBand = () => add(sph(rh * 1.06, 8, 3, 0, hcY + rh * 0.02, -rh * 0.04, 0.95, 1.08, 1.04, { ps: PI * 0.85, pl: PI * 1.3, ts: PI * 0.35, tl: PI * 0.33 }), hb, hcol);
  if (!covers) {
    if (['short', 'chub', 'long', 'bun'].includes(s.hair)) { if (!anyHat) topCap(); backBand(); }
    if (s.hair === 'fringe') backBand();
    if (s.hair === 'chub' && !anyHat) add(box(rh * 0.55, rh * 0.16, rh * 0.45, rh * 0.15, hcY + rh * 0.8, rh * 0.5, { rx: 0.35, rz: -0.2 }), hb, hcol);
    if (s.hair === 'bun' && !anyHat) add(sph(rh * 0.4, 6, 4, 0, hcY + rh * 0.62, -rh * 0.82), hb, hcol);
  }
  if (s.hair === 'long' && s.hat !== 'helmet') add(box(rh * 1.7, rh * 1.5, rh * 0.32, 0, hcY - rh * 0.28, -rh * 0.78), hb, hcol);

  const hc = s.hatColor;
  switch (s.hat) {
    case 'kepka':
      add(cyl(rh * 1.12, rh * 0.98, rh * 0.52, 8, 0, hcY + rh * 0.89, -rh * 0.03, { rx: 0.1 }), hb, hc);
      add(box(rh * 1.05, rh * 0.06, rh * 0.58, 0, hcY + rh * 0.64, rh * 1.06, { rx: 0.12 }), hb, shade(hc, 0.78));
      add(box(rh * 0.14, rh * 0.08, rh * 0.14, 0, hcY + rh * 1.17, rh * 0.04), hb, shade(hc, 0.7));
      break;
    case 'ushanka':
      add(cyl(rh * 1.14, rh * 1.12, rh * 0.62, 8, 0, hcY + rh * 0.9, 0), hb, hc);
      add(cyl(rh * 1.0, rh * 1.14, rh * 0.08, 8, 0, hcY + rh * 1.25, 0), hb, shade(hc, 0.8));
      for (const sd of [1, -1]) add(box(rh * 0.2, rh * 0.78, rh * 0.8, sd * rh * 1.03, hcY + rh * 0.25, 0), hb, hc);
      add(box(rh * 1.95, rh * 0.36, rh * 0.24, 0, hcY + rh * 0.82, rh * 1.0), hb, shade(hc, 1.12));
      break;
    case 'helmet':
      add(sph(rh * 1.28, 9, 4, 0, hcY + rh * 0.15, -rh * 0.02, 0.98, 1.0, 1.05, { tl: PI * 0.42 }), hb, hc);
      add(sph(rh * 1.28, 9, 2, 0, hcY + rh * 0.15, -rh * 0.02, 0.98, 1.0, 1.05, { ps: PI * 0.85, pl: PI * 1.3, ts: PI * 0.42, tl: PI * 0.2 }), hb, hc);
      add(box(rh * 1.1, rh * 0.07, rh * 0.4, 0, hcY + rh * 0.62, rh * 1.2, { rx: -0.12 }), hb, shade(hc, 0.7));
      add(box(rh * 0.26, rh * 0.03, rh * 2.3, 0, hcY + rh * 1.43, -rh * 0.05), hb, shade(hc, 1.35));
      for (const sd of [1, -1]) {
        add(box(rh * 0.2, rh * 0.7, rh * 0.8, sd * rh * 1.08, hcY - rh * 0.05, -rh * 0.05), hb, hc);
        add(box(rh * 0.07, rh * 0.6, rh * 0.07, sd * rh * 0.78, hcY - rh * 0.55, rh * 0.3, { rz: sd * 0.3 }), hb, '#2a2522');
      }
      break;
    case 'kosynka':
      add(sph(rh * 1.12, 8, 4, 0, hcY + rh * 0.04, -rh * 0.06, 0.96, 1.06, 1.04, { tl: PI * 0.45 }), hb, hc);
      add(sph(rh * 1.12, 8, 2, 0, hcY + rh * 0.04, -rh * 0.06, 0.96, 1.06, 1.04, { ps: PI * 0.85, pl: PI * 1.3, ts: PI * 0.45, tl: PI * 0.25 }), hb, hc);
      add(cyl(rh * 0.42, rh * 0.04, rh * 0.65, 4, 0, hcY - rh * 0.45, -rh * 0.9, { rx: -0.25 }), hb, shade(hc, 0.9));
      for (const sd of [1, -1]) add(box(rh * 0.1, rh * 0.1, rh * 0.1, sd * rh * 0.12, hcY - rh * 0.95, rh * 0.45), hb, shade(hc, 0.9));
      break;
    case 'shlyapa':
      add(cyl(rh * 0.92, rh * 1.02, rh * 0.55, 8, 0, hcY + rh * 0.98, -rh * 0.02), hb, hc);
      add(cyl(rh * 1.03, rh * 1.04, rh * 0.12, 8, 0, hcY + rh * 0.77, -rh * 0.02), hb, '#1d1a17');
      add(cyl(rh * 1.6, rh * 1.6, rh * 0.05, 10, 0, hcY + rh * 0.7, -rh * 0.02), hb, shade(hc, 0.9));
      break;
    case 'furazhka':
      add(cyl(rh * 1.0, rh * 1.0, rh * 0.22, 9, 0, hcY + rh * 0.78, -rh * 0.02), hb, '#a8282a');
      add(cyl(rh * 1.28, rh * 1.02, rh * 0.32, 9, 0, hcY + rh * 1.04, -rh * 0.06, { rx: 0.08 }), hb, hc);
      add(box(rh * 1.1, rh * 0.06, rh * 0.5, 0, hcY + rh * 0.66, rh * 1.04, { rx: 0.25 }), hb, '#141414');
      add(box(rh * 0.2, rh * 0.2, rh * 0.06, 0, hcY + rh * 0.92, rh * 1.02), hb, '#d8b54a');
      break;
    case 'kolpak':
      add(cyl(rh * 0.95, rh * 1.02, rh * 0.42, 8, 0, hcY + rh * 0.86, -rh * 0.04, { rx: -0.08 }), hb, hc);
      break;
    case 'beret':
      add(sph(rh * 1.18, 8, 4, rh * 0.08, hcY + rh * 0.88, -rh * 0.02, 1, 0.42, 1, { rz: -0.18 }), hb, hc);
      add(box(rh * 0.08, rh * 0.14, rh * 0.08, rh * 0.05, hcY + rh * 1.38, 0), hb, hc);
      break;
  }
  if (s.glasses) {
    const gc = '#22303a', gy = hcY + rh * 0.12;
    for (const sd of [1, -1]) {
      add(box(rh * 0.32, rh * 0.24, rh * 0.05, sd * rh * 0.33, gy, rh * 0.9), hb, gc);
      add(box(rh * 0.04, rh * 0.04, rh * 0.8, sd * rh * 0.86, gy + rh * 0.05, rh * 0.45), hb, gc);
    }
    add(box(rh * 0.2, rh * 0.04, rh * 0.04, 0, gy + rh * 0.05, rh * 0.93), hb, gc);
  }
  if (s.mus) add(box(rh * 0.56, rh * 0.12, rh * 0.12, 0, hcY - rh * 0.24, rh * 0.93), hb, hcol);
  if (s.beard) add(sph(rh * 0.82, 7, 4, 0, hcY - rh * 0.25, rh * 0.1, 0.95, 1.0, 0.95, { ps: 0, pl: PI, ts: PI * 0.5, tl: PI * 0.5 }), hb, hcol);
  if (s.cig) {
    add(cyl(rh * 0.045, rh * 0.045, rh * 0.5, 5, rh * 0.2, hcY - rh * 0.4, rh * 1.1, { rx: PI / 2 - 0.2 }), hb, '#efede6');
    add(box(rh * 0.09, rh * 0.09, rh * 0.07, rh * 0.2, hcY - rh * 0.35, rh * 1.36), hb, '#e0702a');
  }

  /* things carried: hand bags hang from the left hand (the right one smokes, waves and shakes its fist) */
  const kk = H / 1.7, hx = shoulderX, hyB = shoulderY - upperA - foreA - handL * 0.7, HL = 'Hand_L';
  switch (s.bag) {
    case 'avoska': { // string bag: a loaf, two kefir bottles, the net around them
      const top = hyB - 0.1 * kk, bh = 0.2 * kk, cy = top - bh / 2;
      for (const dz of [0.03, -0.03]) add(box(0.006 * kk, top - hyB + 0.02, 0.006 * kk, hx, (top + hyB) / 2, dz * kk), HL, '#6f7f3a');
      add(box(0.09 * kk, 0.075 * kk, 0.22 * kk, hx, cy - 0.04 * kk, 0.01 * kk, { rx: 0.25 }), HL, '#c9944a');
      for (const dz of [-0.05, 0.03]) { add(cyl(0.028 * kk, 0.028 * kk, 0.17 * kk, 6, hx + 0.01 * kk, cy + 0.01 * kk, dz * kk), HL, '#eeede6'); add(cyl(0.016 * kk, 0.016 * kk, 0.02 * kk, 6, hx + 0.01 * kk, cy + 0.1 * kk, dz * kk), HL, dz < 0 ? '#c8c9cb' : '#2f8a4a'); }
      for (const x of [0.055, -0.055]) for (const z of [0.13, 0.043, -0.043, -0.13]) add(box(0.006 * kk, bh, 0.006 * kk, hx + x * kk, cy, z * kk), HL, '#6f7f3a'); // net cords
      add(box(0.12 * kk, 0.008 * kk, 0.26 * kk, hx, top - bh, 0), HL, '#6f7f3a');
      for (const y of [0.33, 0.66]) add(ringGeo(top - bh * y - 0.003 * kk, top - bh * y + 0.003 * kk, 0.062 * kk, 0.132 * kk, 0.062 * kk, 0.132 * kk, 8, hx, 0), HL, '#6f7f3a');
      break;
    }
    case 'portfel': { // briefcase held by its handle, flat against the leg
      const top = hyB - 0.035 * kk;
      add(box(0.01 * kk, 0.035 * kk, 0.1 * kk, hx, top + 0.015 * kk, 0), HL, '#2a1d14');
      add(box(0.075 * kk, 0.25 * kk, 0.34 * kk, hx + 0.012 * kk, top - 0.125 * kk, 0.02 * kk), HL, '#5a3a22');
      add(box(0.08 * kk, 0.09 * kk, 0.345 * kk, hx + 0.012 * kk, top - 0.04 * kk, 0.02 * kk), HL, '#4a2e1a');
      add(box(0.084 * kk, 0.025 * kk, 0.03 * kk, hx + 0.012 * kk, top - 0.085 * kk, 0.02 * kk), HL, '#d8b54a');
      break;
    }
    case 'bidon': { // milk can
      const top = hyB - 0.05 * kk;
      add(box(0.012 * kk, 0.06 * kk, 0.012 * kk, hx, top + 0.02 * kk, 0), HL, '#8a8e90');
      add(cyl(0.05 * kk, 0.085 * kk, 0.06 * kk, 8, hx, top - 0.03 * kk, 0), HL, '#b8bcbe');
      add(cyl(0.09 * kk, 0.09 * kk, 0.24 * kk, 8, hx, top - 0.18 * kk, 0), HL, '#c4c8ca');
      add(cyl(0.055 * kk, 0.055 * kk, 0.03 * kk, 8, hx, top + 0.005 * kk, 0), HL, '#a6aaac');
      break;
    }
    case 'sumka': { // postman's bag on the right hip, strap over the left shoulder
      const zf = stops[3][3] * 1.04 + 0.004 * H, zb = stops[3][2] * 1.04 + 0.004 * H, ax = shTop * 0.75, ay = neckY - 0.005 * H, bx = -hipW * 1.02, by = hipY + 0.05 * H;
      const len = Math.hypot(bx - ax, by - ay), rz = Math.atan2(-(bx - ax), by - ay);
      for (const z of [zf, -zb]) add(box(0.028 * kk, len, 0.008 * kk, (ax + bx) / 2, (ay + by) / 2, z, { rz }), 'Chest', '#3a2a1c');
      add(box(0.09 * kk, 0.27 * kk, 0.34 * kk, -hipW * 1.18, hipY - 0.02 * H, 0.02 * kk), 'Hips', '#5a3a22');
      add(box(0.095 * kk, 0.12 * kk, 0.345 * kk, -hipW * 1.18, hipY + 0.04 * H, 0.02 * kk), 'Hips', '#4a2e1a');
      add(box(0.02 * kk, 0.06 * kk, 0.3 * kk, -hipW * 1.18 - 0.05 * kk, hipY - 0.01 * H, 0.02 * kk), 'Hips', '#e8e2cc'); // newspapers sticking out
      break;
    }
  }

  /* merge into one skinned mesh */
  const BI = {}; def.forEach((d, i) => { BI[d[0]] = i; });
  const pos = [], col = [], si = [], sw = [];
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const a = g.attributes.position;
    let maxY = -1e9; for (let i = 0; i < a.count; i++) maxY = Math.max(maxY, a.getY(i));
    const c = new THREE.Color(p.col); if (opts.linear) c.convertSRGBToLinear();
    const bi = BI[p.bone], pi = p.blend ? BI[p.blend] : 0;
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i)); col.push(c.r, c.g, c.b);
      if (p.blend && a.getY(i) > maxY - 1e-4) { si.push(bi, pi, 0, 0); sw.push(0.5, 0.5, 0, 0); } else { si.push(bi, 0, 0, 0); sw.push(1, 0, 0, 0); }
    }
    if (g !== p.g) g.dispose(); p.g.dispose();
  }
  for (let t = 0; t < col.length / 9; t++) { // faceted look: each face a touch lighter or darker
    let h = Math.sin((t + s.seed * 0.13) * 12.9898) * 43758.5453; h -= Math.floor(h);
    const k = 1 + (h - 0.5) * 0.07;
    for (let v = 0; v < 9; v++) col[t * 9 + v] *= k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.computeVertexNormals(); geo.computeBoundingSphere();

  const bones = [], map = {};
  def.forEach(([n, par, w]) => {
    const bn = new THREE.Bone(); bn.name = n; map[n] = { bone: bn, w };
    if (par) { const pw = map[par].w; bn.position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]); map[par].bone.add(bn); } else bn.position.set(w[0], w[1], w[2]);
    bones.push(bn);
  });
  const mesh = new THREE.SkinnedMesh(geo, opts.material || bodyMaterial());
  mesh.name = 'NPC_body';
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.name = `NPC_${s.arch}_${s.seed}`; group.add(mesh);
  const d = { H, hipY, legTop, thigh, shin, footH, shoulderX, handL, thighR };
  return { group, mesh, d, tris: pos.length / 9, state: s };
}
