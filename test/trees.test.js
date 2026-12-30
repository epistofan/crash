/* Ближние ели и берёзы из генератора: стоят на земле, нужного роста и не тяжелее, чем проверено на телефоне */
import test from 'node:test';
import assert from 'node:assert/strict';
import { growTree } from '../src/trees.js';

for (const [name, tris, low, high] of [['spruce', 160, 6, 7.5], ['birch', 230, 6, 8]]) test(`дерево ${name}: рост, вес, без дыр в числах`, () => {
  for (let i = 0; i < 8; i++) {
    const f = growTree(name, 131 + i * 7919), y = f.flatMap(q => q.p.map(p => p[1]));
    assert.ok(f.every(q => [...q.p.flat(), ...q.c].every(Number.isFinite))); assert.equal(Math.min(...y), 0);
    assert.ok(Math.max(...y) > low && Math.max(...y) < high, `рост ${Math.max(...y)}`); assert.ok(f.reduce((a, q) => a + q.p.length - 2, 0) <= tris);
  }
});
