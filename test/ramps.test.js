/* Блоки со стрелками - пологие пирамиды: с хода машина взлетает и садится на колёса, на тихом ходу переваливается, сбоку не втыкается */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { topOf, upOf } from '../src/world.js';
import { buildCity, useMap, TRACKS, FACTORY, ARROWS } from '../src/city.js';
import { buildNav, fits } from '../src/nav.js';
import { KINDS, RAMP } from '../src/config.js';

const HX = 1.8 + RAMP.wide;
function run(kind, v, off = 0, yaw = 0, thr = .5, T = 480) {
  S.reset(); S.solid('hump', 0, 0, HX, RAMP.long, Math.PI / 2, 0, RAMP.h, RAMP.h, 'arrow');
  const c = S.makeCar(kind, 0, [-14 * Math.cos(yaw), 0, off - 14 * Math.sin(yaw)], yaw), y = c.p[1]; let air = 0, up = 0; c.sim = c.driver = true; c.v[0] = v * Math.cos(yaw); c.v[2] = v * Math.sin(yaw);
  for (let t = 0; t < T; t++) { c.in.thr = thr; S.stepWorld([c], 1 / 120); if (t > 30 && !(c.contact[0] || c.contact[1] || c.contact[2] || c.contact[3])) air++; up = Math.max(up, c.p[1] - y); }
  return { c, air: air / 120, up, far: Math.hypot(c.p[0], c.p[2]) };
}
test('все машины с хода прыгают, садятся на колёса и почти целы', () => {
  for (const kind in KINDS) for (const v of [14, 22, 32]) { const r = run(kind, v), name = `${kind} ${v}`; assert.ok(r.air > .3 && r.up > .8, name + ': не прыгнула'); assert.ok(r.up < 5, name + ': улетела на ' + r.up); assert.ok(r.c.Y[1] > .9, name + ': перевернулась'); assert.ok(r.c.health > .9, name + ': разбилась ' + r.c.health); }
});
test('на тихом ходу никто не застревает: ни носом, ни сбоку, ни углом', () => {
  for (const kind in KINDS) for (const yaw of [0, .6, Math.PI / 2]) { const r = run(kind, 3, 0, yaw, .35, 1200); assert.ok(r.far > 8 && Math.cos(yaw) * r.c.p[0] + Math.sin(yaw) * r.c.p[2] > 0, `${kind} ${yaw}: застряла, ${r.far}`); assert.ok(r.c.health > .97, kind); }
});
test('скаты: высота без скачков, нормаль смотрит от вершины', () => {
  S.reset(); const s = S.solid('hump', 0, 0, HX, RAMP.long, .7, 0, RAMP.h, RAMP.h); assert.equal(topOf(s, 0, 0), RAMP.h);
  for (const [u, v] of [[HX, 0], [0, RAMP.long], [-HX, 1], [1, -RAMP.long]]) assert.ok(topOf(s, u, v) < 1e-9);
  const d = 1e-4; for (const [u, v] of [[0, 1.5], [0, -1.5], [HX - .3, 0], [.3 - HX, 0]]) {                  // нормаль сверяется с наклоном высоты
    const at = (x, z) => S.ground(x, z, 9), x = u * s.cs - v * s.sn, z = u * s.sn + v * s.cs, n = upOf(s, u, v);
    assert.ok(Math.abs(-n[0] / n[1] - (at(x + d, z) - at(x - d, z)) / (2 * d)) < 1e-3 && Math.abs(-n[2] / n[1] - (at(x, z + d) - at(x, z - d)) / (2 * d)) < 1e-3, `${u} ${v}`);
  }
});
test('на трассах: пирамиды не налезают на стены, соперники едут через них', ctx => {
  ctx.after(() => useMap(FACTORY));
  for (const t of TRACKS) {
    useMap(t.map); S.reset(); buildCity(); buildNav(); const humps = S.solids.filter(s => s.t === 'hump'); assert.equal(humps.length, ARROWS.length); let open = 0;
    for (const s of humps) { if (fits(s.cx, s.cz)) open++; for (let u = -2.2; u <= 2.2; u += .4) for (let v = -2.2; v <= 2.2; v += .4) { const x = s.cx + u * s.cs - v * s.sn, z = s.cz + u * s.sn + v * s.cs; for (const o of S.solids) if (o.t !== 'hump' && o.y0 < 2 && !o.deck) { const a = (x - o.cx) * o.cs + (z - o.cz) * o.sn, b = (z - o.cz) * o.cs - (x - o.cx) * o.sn; assert.ok(o.t === 'cyl' ? Math.hypot(a, b) > o.hx : Math.abs(a) > o.hx || Math.abs(b) > o.hz, `${t.name}: в блоке что-то стоит, ${x.toFixed(1)} ${z.toFixed(1)}`); } } }
    assert.ok(open > humps.length / 2, t.name);
  }
});
