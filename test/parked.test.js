/* Пустые машины у обочин: стоят на круге, не в стенах, не мешают старту, помещаются в запись повтора */
import test from 'node:test';
import assert from 'node:assert/strict';
import S from './src.js';
import { setup, bot, ride } from './ride.js';
import { buildCity, useMap, TRACKS, FACTORY, NODES, ROADS, GRID } from '../src/city.js';
import { toAxis } from '../src/compose.js';
import { nearby, solids } from '../src/world.js';
import { PARKED, parkedSpots } from '../src/parked.js';
import { race } from '../src/rules.js';
import { clearReplay, record, noteCrash, startReplay, showReplay, replay } from '../src/replay.js';

for (const track of TRACKS) test(`${track.name}: места на обочинах свободны`, ctx => {
  ctx.after(() => useMap(FACTORY)); useMap(track.map); S.reset(); buildCity(); const spots = parkedSpots(PARKED.length); assert.equal(spots.length, PARKED.length);
  spots.forEach((p, i) => spots.slice(0, i).forEach(o => assert.ok(Math.hypot(o[0] - p[0], o[1] - p[1]) >= 8)));
  for (const [x, z, a] of spots) {
    const list = [], n = nearby(x - 2.6, x + 2.6, z - 2.6, z + 2.6, list), ux = Math.cos(a), uz = Math.sin(a);      // знак на обочине может стоять рядом, но не в машине
    for (const s of list.slice(0, n).map(i => solids[i])) assert.ok(s.light && (Math.abs((s.cx - x) * ux + (s.cz - z) * uz) > 2.7 || Math.abs((s.cz - z) * ux - (s.cx - x) * uz) > 1.1), `${x} ${z} занято`);
    assert.ok(ROADS.some(([a, b, w]) => toAxis(NODES[a], NODES[b], x, z).d < w / 2)); assert.ok(GRID.every(g => Math.hypot(g[0] - x, g[1] - z) > 20));
  }
});
test('повтор помнит все машины', () => {
  const g = setup(3), parked = parkedSpots(PARKED.length).map((p, k) => S.makeCar(PARKED[k][0], 20 + k, [p[0], 0, p[1]], p[2]));
  g.cars.push(S.makeCar('sedan', 1, [-112, 0, 5]), ...parked); for (const c of g.cars) { c.pp = [0, 0, 0]; c.pq = [0, 0, 0, 1]; c.pd = new Float64Array(252); }      // в игре их заводит carMesh.js
  clearReplay();
  let n = 0; ride(g, 10, bot('gates'), () => { record(g, []); if (n++ === 600) noteCrash(20); });
  startReplay(); assert.ok(replay.on); showReplay(g, [], () => { });
  g.cars.slice(7).forEach(c => { assert.ok([...c.p, ...c.q].every(Number.isFinite) && Math.abs(Math.hypot(...c.q) - 1) < .02); });
});
test('задетые машины засыпают, а не считаются до конца заезда', () => {
  const g = setup(1), parked = parkedSpots(PARKED.length).map((p, k) => S.makeCar(PARKED[k][0], 20 + k, [p[0], 0, p[1]], p[2])); g.cars.push(...parked);
  const late = []; ride(g, 60, bot('gates'), () => { race.t = Math.max(race.t, 50); for (const c of parked) { c.awake = c.sim || c.soft ? (c.awake || 0) + 1 : 0; if (c.hitT > 8 && c.awake > 120 * 8 && Math.hypot(...c.v) < .1) late.push(c.id); } });
  assert.ok(parked.some(c => c.bent && !c.sim && !c.soft), 'ни одну не задели'); assert.deepEqual([...new Set(late)], []);
});
