/* Сельские зомби: только взрослые, лёгкие, каждый кусок тела привязан к рэгдоллу; рост рэгдолла свой */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOLK, SEGS, farBody } from '../src/folk.js';
import { ARCH } from '../src/npcGen.js';
import { PEDS, DT } from '../src/config.js';
import { newDoll, startDoll, stepDoll } from '../src/dolls.js';
import { clearWorld } from '../src/world.js';
import { setWater } from '../src/water.js';

test('в толпе только взрослые, разные и не тяжелее, чем можно', () => {
  assert.equal(FOLK.length, 24); assert.ok(FOLK.every(f => !ARCH[f.s.arch].kid && f.H >= 1.55 && f.H < 2.15)); assert.ok(new Set(FOLK.map(f => f.s.arch)).size >= 10);
  assert.ok(FOLK.reduce((n, f) => n + f.tris, 0) / 24 < 1700 && farBody().attributes.position.count / 3 < 260);
  for (let i = 0; i < 24; i++) assert.notEqual(FOLK[i].s.arch, FOLK[(i + 1) % 24].s.arch, 'двое одинаковых рядом');
});
test('у модели на месте все куски, сапоги на земле, руки по бокам', () => {
  for (const { geo, H, s } of FOLK) {
    const p = geo.attributes.position, g = geo.attributes.pt, seen = new Set(); let lo = 9, hi = -9; for (let i = 0; i < p.count; i++) { const k = g.getX(i), z = p.getZ(i); seen.add(k); lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); assert.ok(Number.isFinite(p.getX(i)) && p.getX(i) < 1); if (k > 1 && k < 6 && s.bag === 'none') assert.ok(k & 1 ? z > .02 : z < -.02, 'рука не с той стороны'); }
    assert.equal(seen.size, SEGS); assert.ok(Math.abs(lo) < .02 && hi > H * .95 && hi < H * 1.2, `${s.arch} ${lo} ${hi}`);
  }
});
test('сбитые падают в свой рост и успокаиваются', () => {
  clearWorld(); setWater([]);
  for (const size of [1.48 / 1.82, 1, 1.9 / 1.82]) {
    const d = startDoll(newDoll(), { x: 0, z: 0, a: 0, size }, { v: [14, 0, 0] }, 14, DT), span = (a, b) => Math.hypot(d.p[a * 3] - d.p[b * 3], d.p[a * 3 + 1] - d.p[b * 3 + 1], d.p[a * 3 + 2] - d.p[b * 3 + 2]);
    for (let i = 0; i < 1500; i++) stepDoll(d, [], DT, () => { }); assert.ok(d.sleep && !d.dead); assert.ok(Math.abs(span(3, 5) / size - .28) < .04 && Math.abs(span(13, 9) / size - .39) < .05, `${size}: ${span(3, 5)} ${span(13, 9)}`); for (let i = 1; i < 45; i += 3) assert.ok(d.p[i] > 0 && d.p[i] < .9);
  }
  assert.equal(PEDS.count, 150);
});
