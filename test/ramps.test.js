/* Блоки со стрелками - пологие пирамиды: с хода машина взлетает и садится на колёса, на тихом ходу переваливается, сбоку не втыкается */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { topOf, upOf } from '../src/world.js';
import { buildCity, useMap, TRACKS, FACTORY, ARROWS } from '../src/city.js';
import { KINDS, RAMP } from '../src/config.js';

const HX = 1.8 + RAMP.wide;
function run(kind, v, off = 0, yaw = 0, thr = .5, T = 480) {
  S.reset(); S.solid('hump', 0, 0, HX, RAMP.long, Math.PI / 2, 0, RAMP.h, RAMP.h, 'arrow');
  const c = S.makeCar(kind, 0, [-16 * Math.cos(yaw), 0, off - 16 * Math.sin(yaw)], yaw), y = c.p[1]; let air = 0, up = 0; c.sim = c.driver = true; c.v[0] = v * Math.cos(yaw); c.v[2] = v * Math.sin(yaw);
  for (let t = 0; t < T; t++) { c.in.thr = thr; S.stepWorld([c], 1 / 120); if (t > 30 && !(c.contact[0] || c.contact[1] || c.contact[2] || c.contact[3])) air++; up = Math.max(up, c.p[1] - y); }
  return { c, air: air / 120, up, far: Math.hypot(c.p[0], c.p[2]) };
}
test('все машины с хода прыгают, садятся на колёса и целы хотя бы наполовину', () => {
  for (const kind in KINDS) for (const v of [14, 22, 32]) { const r = run(kind, v), name = `${kind} ${v}`; assert.ok(r.air > .5 && r.up > 1.5, name + ': не прыгнула'); assert.ok(r.up < (kind === 'buggy' ? 18 : 11), name + ': улетела на ' + r.up); assert.ok(r.c.Y[1] > .85, name + ': перевернулась'); assert.ok(r.c.health > .5, name + ': разбилась ' + r.c.health); }
});
test('никто не застревает на вершине: газ или задний ход всегда снимает машину', () => {
  for (const kind in KINDS) for (const yaw of [0, .6, 1.2, Math.PI / 2]) for (const [v, thr] of [[3, .35], [3, 1], [8, 1]]) {
    const { c } = run(kind, v, 0, yaw, thr, 900), was = [...c.p]; if (Math.hypot(was[0], was[2]) > 7) continue; let far = 0;
    for (const back of [1, -1]) for (let t = 0; t < 480; t++) { c.in.thr = back; S.stepWorld([c], 1 / 120); far = Math.max(far, Math.hypot(c.p[0] - was[0], c.p[2] - was[2])); }
    assert.ok(far > 3, `${kind} ${yaw.toFixed(1)} ${v} ${thr}: сидит на ${was.map(e => e.toFixed(1))}`);
  }
});
test('скаты: высота без скачков, нормаль смотрит от вершины', () => {
  S.reset(); const s = S.solid('hump', 0, 0, HX, RAMP.long, .7, 0, RAMP.h, RAMP.h); assert.equal(topOf(s, 0, 0), RAMP.h);
  for (const [u, v] of [[HX, 0], [0, RAMP.long], [-HX, 1], [1, -RAMP.long]]) assert.ok(topOf(s, u, v) < 1e-9);
  const d = 1e-4; for (const [u, v] of [[0, 1.5], [0, -1.5], [HX - .3, 0], [.3 - HX, 0]]) {                  // нормаль сверяется с наклоном высоты
    const at = (x, z) => S.ground(x, z, 9), x = u * s.cs - v * s.sn, z = u * s.sn + v * s.cs, n = upOf(s, u, v);
    assert.ok(Math.abs(-n[0] / n[1] - (at(x + d, z) - at(x - d, z)) / (2 * d)) < 1e-3 && Math.abs(-n[2] / n[1] - (at(x, z + d) - at(x, z - d)) / (2 * d)) < 1e-3, `${u} ${v}`);
  }
});
test('на трассах: пирамиды не налезают на стены', ctx => {
  ctx.after(() => useMap(FACTORY));
  for (const t of TRACKS) {
    useMap(t.map); S.reset(); buildCity(); const humps = S.solids.filter(s => s.t === 'hump'); assert.equal(humps.length, ARROWS.length);
    for (const s of humps) { for (let u = -2.4; u <= 2.4; u += .4) for (let v = -3.4; v <= 3.4; v += .4) { const x = s.cx + u * s.cs - v * s.sn, z = s.cz + u * s.sn + v * s.cs; for (const o of S.solids) if (o.t !== 'hump' && o.y0 < 2 && o.yb < 40 && !o.deck) { const a = (x - o.cx) * o.cs + (z - o.cz) * o.sn, b = (z - o.cz) * o.cs - (x - o.cx) * o.sn; assert.ok(o.t === 'cyl' ? Math.hypot(a, b) > o.hx : Math.abs(a) > o.hx || Math.abs(b) > o.hz, `${t.name}: в блоке что-то стоит, ${x.toFixed(1)} ${z.toFixed(1)}`); } } }
  }
});
test('завод: с трамплина у края карты через забор не перелететь', ctx => {
  ctx.after(() => useMap(FACTORY)); useMap(TRACKS[2].map);
  for (const v of [15, 25, 35]) { S.reset(); buildCity(); const c = S.makeCar('muscle', 0, [165, 0, 0], 0); c.sim = c.driver = true; c.v[0] = v; for (let t = 0; t < 600; t++) { c.in.thr = 1; S.stepWorld([c], 1 / 120); } assert.ok(c.p[0] < 188, `${v}: за забором, ${c.p[0].toFixed(1)}`); }
});
