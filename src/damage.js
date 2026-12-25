/* Что и когда отваливается */
import { ARMOR, REPAIR, SHED, SUSP_REST } from './config.js';
import { PART } from './parts.js';
import { id3, latticeAt, wheelHub, nodeNoise, toeOf } from './lattice.js';
import { max, exp, hypot, clamp, dot, len } from './math.js';
import { add, mul, qrot } from './vec.js';

/* ---- что отваливается ---- */
export const EV = [];                                 // события шага: {t:'part'|'crash'|'scrape', ...}
export const hasPart = (s, p) => !((p === 6 || p === 7) && !s.rear);
export function tearOff(c, part, kick = [0, 0, 0]) { if (c.broken >> part & 1 || !hasPart(c.s, part)) return; c.broken |= 1 << part; c.loose &= ~(1 << part); EV.push({ t: 'part', c, part, kick }); }
export const NEVER = 9;                               // смятие, которого не бывает
const hubShift = (s, d, w) => { const h = wheelHub(s, w, SUSP_REST, null); return latticeAt(s, d, h[0], h[1], h[2]); };
export function shed(c, bang, out) {
  const { d, dv, s } = c, D = (i, j, k, a) => d[id3(i, j, k) * 3 + a], L = (i, j, k) => { const n = id3(i, j, k) * 3; return hypot(d[n], d[n + 1], d[n + 2]); };
  const test = (p, amt, loose, gone) => { if (c.broken >> p & 1) return; if (amt > gone) tearOff(c, p, out); else if (amt > loose && hasPart(s, p)) c.loose |= 1 << p; };
  const S = SHED, off = o => bang > o.bang ? o.off : NEVER;
  let f = 0, b = 0, hood = 0, boot = 0;
  for (let k = 0; k < 4; k++) {
    for (let j = 0; j < 2; j++) { f = max(f, -D(6, j, k, 0)); b = max(b, D(0, j, k, 0)); }
    hood = max(hood, -D(6, 2, k, 0) * .8, D(5, 2, k, 1) * 2); boot = max(boot, D(0, 2, k, 0) * .8, D(1, 2, k, 1) * 2);
  }
  test(0, f, S.bumper.loose, off(S.bumper)); test(1, b, S.bumper.loose, off(S.bumper)); test(2, hood, S.hood.loose, off(S.hood)); test(3, boot, S.trunk.loose, off(S.trunk));
  test(16, L(6, 1, 0), NEVER, S.lamp); test(17, L(6, 1, 3), NEVER, S.lamp);
  for (let p = 4; p < 8; p++) {
    const rt = p & 1, i = clamp(Math.round(((s.doorX + (p > 5 ? -1.05 : .1)) / s.half[0] * .5 + .5) * 6), 1, 5);
    test(p, D(i, 1, rt ? 3 : 0, 2) * (rt ? -1 : 1), S.door.loose, off(S.door));
  }
  const sh = (i, k) => { const n = id3(i, 2, k) * 3; return L(i, 2, k) + hypot(dv[n], dv[n + 1], dv[n + 2]) * .012; };
  let gf = 0, gr = 0, gl = 0, gt = 0;
  for (let k = 0; k < 4; k++) { gf = max(gf, sh(4, k)); gr = max(gr, sh(1, k)); }
  for (let i = 2; i < 5; i++) { gl = max(gl, sh(i, 0)); gt = max(gt, sh(i, 3)); }
  test(8, gf, NEVER, S.glassF); test(9, gr, NEVER, S.glassR); test(10, gl, NEVER, S.glassSide); test(11, gt, NEVER, S.glassSide);
  if (bang > S.wheel.bang && !(c.sturdy && c.health > 0)) for (let w = 0; w < 4; w++) if (len(hubShift(s, d, w)) > S.wheel.off + S.wheel.spread * nodeNoise(c.gen, w, 7)) tearOff(c, PART.WHEEL + w, add(out, mul(c.Z, w & 1 ? 2 : -2)));
}

/* ---- сторона удара: таранишь носом - бережёшь себя, подставил бок или зад - получаешь больше ---- */
export const noseHit = e => dot(e.away, qrot(e.c.q, [1, 0, 0])) < -.6;
const armOf = (e, foe) => foe ? e.foe ? noseHit(e) ? ARMOR.foe.nose : ARMOR.foe.side : ARMOR.foe.wall : e.foe ? noseHit(e) ? ARMOR.nose : ARMOR.side : 0;
export function afterStep(c, hp, dt) {         // hp - здоровье до шага; у соперников (c.pers) броня своя
  for (const e of EV) if (e.t === 'crash' && e.c === c && c.sturdy) { c.arm = armOf(e, !!c.pers); c.armT = ARMOR.time; }
  if ((c.armT = (c.armT || 0) - dt) > 0 && c.health < hp && hp > 0) c.health = clamp(hp - (hp - c.health) * (1 - c.arm), 0, 1);
}

/* ---- ремонт: форма плавно возвращается, детали сразу на местах ---- */
export function startRepair(c) { c.fixing = REPAIR.time; c.broken = c.loose = 0; c.health = 1; c.soft = false; }
export function stepRepair(c, dt) {
  if (!(c.fixing > 0)) return;
  c.fixing -= dt; const k = c.fixing > 0 ? exp(-REPAIR.speed * dt) : 0;
  for (let n = 0; n < c.d.length; n++) { c.d[n] *= k; c.set[n] = c.d[n]; c.dv[n] = 0; }
  c.soft = false; c.dirty = true; for (let w = 0; w < 4; w++) c.toe[w] = k ? toeOf(c.s, w, c.d) : 0;
  if (!k) { c.bent = false; c.health = 1; c.broken = c.loose = 0; }
}
