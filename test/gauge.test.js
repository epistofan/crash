/* Шкала спидометра: у каждой машины хватает делений, стрелка не уходит за край */
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../src/config.js';
import { scaleOf, angleOf } from '../src/gauge.js';
import { turnOf } from '../src/clock.js';

test('шкала кончается не раньше, чем скорость машины', () => {
  for (const k in KINDS) { const full = scaleOf(KINDS[k]), top = KINDS[k].vmax * 3.6; assert.ok(full >= top && full < top + 20 && full % 20 === 0, k); }
});
test('стрелка: ноль слева, половина вверху, с турбо упирается чуть дальше конца шкалы', () => {
  assert.equal(angleOf(0, 200), -128); assert.equal(angleOf(100, 200), 0); assert.equal(angleOf(200, 200), 128); assert.ok(angleOf(900, 200) < 140);
});
test('секундомер: полный оборот за минуту, при нуле стрелка вверху', () => { assert.equal(turnOf(0), 0); assert.equal(turnOf(15), 90); assert.equal(turnOf(90), 180); assert.ok(turnOf(59.9) > 350); });
