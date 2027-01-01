/* Один шаг игры целиком: машины, фонари, зомби, соперники, правила. Без three.js, поэтому заезд можно прогнать в тестах.
   g: { me, rivals, fighters, cars, peds, left }; on - что показать: snapped, fell, splat, again, bang, wreck, put */
import { DT, PEDS, RIVAL as R, PERS, COURSE, WATER } from './config.js';
import { nearestRoad } from './city.js';
import { stepWorld } from './step.js';
import { EV, noseHit, afterStep, stepRepair } from './damage.js';
import { snapPosts, stepPosts } from './posts.js';
import { stepBarrels } from './barrels.js';
import { stepPeds, placePed } from './peds.js';
import { race, NEWS, beforeStep, stepRace, rammed, wrecked } from './rules.js';
import { T } from './text.js';
import { stepBonus } from './bonus.js';
import { stepGraze } from './graze.js';
import { restIdle } from './parked.js';
import { driveRivals, holdRivals, launch, rescue } from './rivals.js';

export function stepRound(g, gas, on) {
  const { me, rivals, fighters, cars, peds } = g, racing = race.on, held = race.held; stepBarrels(g, DT, on); me.hp = me.health; me.gate = race.lap * COURSE.gates.length + race.gate;
  beforeStep(me, DT); stepBonus(me, DT); if (racing) driveRivals(rivals, fighters, me, peds, cars);
  EV.length = 0; snapPosts(cars, DT, on.snapped, me); stepWorld(cars, DT); if (!held) stepGraze(me, cars, DT); restIdle(cars, DT); stepPosts(DT, on.fell);
  if (racing) for (const e of EV) if (e.t === 'crash' && e.foe && e.c.sturdy && e.foe.sturdy) {
    e.c.by = e.foe; e.c.byT = race.clock; if (e.c === me && !held && e.foe.health > 0 && e.bang > R.ram && noseHit(e)) rammed(e.bang);
  }
  for (const c of cars) {                      // тонут: игрока вытаскивают на дорогу, соперник выбывает
    if (c.wade > 0) c.fellT ??= race.clock; else c.fellT = null;
    if (!(c.flood > WATER.drown)) continue;
    if (c === me) { const h = c.health; on.sunk?.(c); on.put(c, ...nearestRoad(c.p[0], c.p[2])); c.health = h; NEWS.push({ t: 'say', text: T('Утонул! Вытащили на дорогу'), time: 2.4 }); } else if (c.ai && c.health > 0) { c.health = 0; c.sunk = true; }
  }
  let foes = 0; for (const c of rivals) if (c.health > 0) foes++;
  if (held) holdRivals(rivals);
  stepRace(me, gas, g.left, DT, foes); if (held && !race.held && race.on) launch(rivals, PERS);
  stepPeds(peds, cars, me, DT, on.splat, on.again);
  g.left = 0; for (const p of peds) { if (p.state === 'gone' && (race.on ? !p.mine : p.t < -PEDS.back)) placePed(p, undefined, undefined, me.p, 45); if (p.state === 'walk' || race.on && !p.mine) g.left++; }     // в заезде сбитый тобой не возвращается
  afterStep(me, me.hp, DT); stepRepair(me, DT);
  if (!racing) return;
  for (const c of rivals) {
    afterStep(c, c.hp, DT); if (c.health > 0) { stepRepair(c, DT); if (!race.held) rescue(c, cars, me, on.put); continue; }
    if (c.down) continue;
    c.down = true; c.driver = false; const mine = c.by === me && (c.sunk ? c.fellT ?? race.clock : race.clock) - c.byT < R.blame; wrecked(c.name, mine, c.sunk); on.wreck(c, mine);
  }
  if (me.health > 0) me.down = false; else if (!me.down) { me.down = true; const by = me.by && race.clock - me.byT < 4 ? me.by : null; NEWS.push({ t: 'say', text: by ? T('{0} тебя разбил', T(by.name)) : T('Мотор мёртв'), time: 3 }); }
}
