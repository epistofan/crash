/* Стог: край сена машина задевает свободно, в серёдку - упирается */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import S from './src.js';
import { compose } from '../src/compose.js';
import { drawThing } from '../src/things.js';
import { KINDS, DT } from '../src/config.js';
import { setWater } from '../src/water.js';

const map = JSON.parse(fs.readFileSync(new URL('../src/village.json', import.meta.url))), h = map.items.find(o => o.k === 'hay');
const stack = compose(map).BLOCKS.find(([t, x, z]) => t === 'cyl' && x === h.x && z === h.z);
/* машина едет вдоль x мимо стога со сдвигом side, вернёт, где оказалась и сколько потеряла скорости */
function pass(kind, side, v) {
  S.reset(); setWater([]); S.solid('cyl', 0, 0, stack[3], stack[4], 0, 0, stack[7], stack[8]); const c = S.makeCar(kind, 0, [-9, 0, side], 0, v); S.resetCar(c, -9, side, 0, v); c.sim = c.driver = true;
  for (let i = 0; i < 1.2 / DT; i++) S.stepWorld([c], DT); return { x: c.p[0], v: Math.hypot(...c.v), y: c.p[1], health: c.health, half: (c.hi[2] - c.lo[2]) / 2 };
}
test('стог твёрд только в середине', () => {
  assert.ok(stack && stack[3] > .9 && stack[3] < 1.2, 'радиус ' + stack?.[3]);
  for (const kind of Object.keys(KINDS)) {
    const { half } = pass(kind, 20, 15), by = pass(kind, stack[3] + half + .1, 15), into = pass(kind, 0, 15);
    assert.ok(by.x > 5 && by.health === 1, `${kind}: мимо ${JSON.stringify(by)}`); assert.ok(into.x < 0, `${kind}: насквозь ${JSON.stringify(into)}`);
  }
});
test('нарисованный стог шире твёрдого, стоит на земле, разные не одинаковы', () => {
  const pts = seed => { const r = []; drawThing(['hay', 0, 0, 0, 1], q => { for (const p of q) { assert.ok(p.every(Number.isFinite)); r.push(p); } }, seed); return r; };
  const a = pts(1), b = pts(2), top = Math.max(...a.map(p => p[1])), wide = Math.max(...a.filter(p => p[1] > .5 && p[1] < 1).map(p => Math.hypot(p[0], p[2])));
  assert.ok(top > 2.8 && top < 4 && wide > stack[3] + .2 && wide < 1.9, `${top} ${wide}`); assert.ok(Math.min(...a.map(p => p[1])) > -.01); assert.notDeepEqual(a, b);
});
