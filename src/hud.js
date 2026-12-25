/* Приборы и отладочная строка (F3, на телефоне - нажать на спидометр) */
import { hypot, max } from './math.js';
import { race } from './rules.js';
import { RACE, COURSE } from './config.js';
import { nearest } from './marks.js';
import { solids } from './world.js';
import { T } from './text.js';
import { bonus, NAMES } from './bonus.js';

const $ = q => document.querySelector(q);
const st = { t: 0, frames: 0, ms: 0 };
export function toggleDebug() { $('#debug').hidden = !$('#debug').hidden; }
export function countPhysics(ms) { st.ms += ms; }
const hit = { v: 0, t: 0 };                    // последний удар
export function showHit(v) { hit.v = v; hit.t = 0; if (!v) $('#note').hidden = true; }
/* крупные слова по центру и всплывающие очки */
let bigT = 0, best = 0; try { best = +localStorage.getItem('crash-best') || 0; } catch { }
export function say(text, time) { $('#big').textContent = text; $('#big').classList.toggle('long', text.length > 9); bigT = time; }
export function pop(text) { const p = $('#pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
export function showRace(on) { $('#race').hidden = $('#foeBox').hidden = !on; $('#rev').hidden = !race.held; $('#run').textContent = T(on ? 'Стоп' : 'Заезд'); $('#run').classList.toggle('go', !on); if (!on) say('', 0); }
export function showEnd(title, total) {
  const record = race.pts > best; if (record) { best = race.pts; try { localStorage.setItem('crash-best', best); } catch { } }
  $('#end h1').textContent = title; $('#end p').textContent = [record ? T('Очки: {0}, новый рекорд!', race.pts) : T('Очки: {0}\nРекорд: {1}', race.pts, best), T('Соперников разбито: {0}', race.wrecks), T('Кругов: {0} из {1}', race.lap, COURSE.laps), T('Сбито зомби: {0} из {1}', race.kills, total), T('Лучшая серия: {0}', race.best)].join('\n'); $('#end').hidden = false;
}
export function hud(c, dt, info, cars, junk, sharp, left, rivals) {
  if (bigT > 0 && (bigT -= dt) <= 0) $('#big').textContent = '';
  if (race.on) { if (race.held) $('#rev i').style.width = race.rev * 100 + '%'; else $('#rev').hidden = true; if (st.frames % 4 === 0) { $('#clock').textContent = Math.ceil(race.t); $('#race').classList.toggle('low', race.t < RACE.low); $('#race').classList.toggle('ice', race.frozen > 0); $('#score').textContent = T('{0} очков, зомби: {1}\nкруг {2} из {3}, чекпоинт {4} из {5}', race.pts, left, race.lap + 1, COURSE.laps, race.gate + 1, COURSE.gates.length);
    const foe = nearest(c, rivals); let on = 0; for (const o of rivals) if (o.health > 0) on++; $('#bar2 i').style.width = (foe ? foe.health : 0) * 100 + '%'; $('#foe').textContent = foe ? T('{0}, в строю {1}', T(foe.name), on) : T('Соперников нет'); } }
  st.t += dt; st.frames++;
  if (st.frames % 4 === 0) {
    $('#kmh').textContent = Math.round(hypot(c.v[0], c.v[2]) * 3.6); $('#bar i').style.width = c.health * 100 + '%';
    $('#state').textContent = T(c.fixing > 0 ? 'Выправляю кузов' : c.health <= 0 ? 'Мотор мёртв. Жми «Починить»' : c.health < .35 ? 'Еле едет' : c.bent ? 'Кузов помят' : 'Кузов цел');
    $('#use').hidden = bonus.slot < 0 && bonus.turbo <= 0 && bonus.heavy <= 0; $('#use').disabled = bonus.slot < 0; $('#use b').textContent = bonus.slot >= 0 ? T(NAMES[bonus.slot]) : bonus.turbo > 0 ? `${T('Турбо')} ${Math.ceil(bonus.turbo)}` : `${T('Тяжёлая масса')} ${Math.ceil(bonus.heavy)}`;
  }
  if (hit.v) {
    if ((hit.t += dt) > 7) showHit(0);
    else if (st.frames % 4 === 0) { let m = 0; for (let n = 0; n < c.d.length; n += 3) m = max(m, hypot(c.d[n], c.d[n + 1], c.d[n + 2])); $('#note').hidden = false; $('#note b').textContent = T('Удар {0} км/ч', Math.round(hit.v * 3.6)); $('#note span').textContent = T('Смятие до {0} см', Math.round(m * 100)); }
  }
  if (st.t < .5) return;
  if (!$('#debug').hidden) $('#debug').textContent = `${Math.round(st.frames / st.t)} FPS\n${info.render.calls} draw calls, чёткость ${sharp.toFixed(1)}\nмашин ${cars}, обломков ${junk}, зомби ${left}, препятствий ${solids.length}\nрасчёт ${(st.ms / st.frames).toFixed(2)} мс на кадр`;
  st.t = st.frames = st.ms = 0;
}
