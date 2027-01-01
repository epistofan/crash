/* Приборы и отладочная строка (F3, на телефоне - нажать на спидометр) */
import { drawGauge } from './gauge.js';
import { drawClock } from './clock.js';
import { race } from './rules.js';
import { COURSE } from './config.js';
import { nearest } from './marks.js';
import { solids } from './world.js';
import { T } from './text.js';
import { bonus, NAMES } from './bonus.js';

const $ = q => document.querySelector(q);
const st = { t: 0, frames: 0, ms: 0 };
export function toggleDebug() { $('#debug').hidden = !$('#debug').hidden; }
export function countPhysics(ms) { st.ms += ms; }
/* крупные слова по центру и всплывающие очки */
let bigT = 0, best = 0; try { best = +localStorage.getItem('crash-best') || 0; } catch { }
export function say(text, time) { $('#big').textContent = text; $('#big').classList.toggle('long', text.length > 9); bigT = time; }
export function pop(text) { const p = $('#pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
export function showRace(on) { $('#race').hidden = !on; document.body.classList.toggle('racing', on); $('#rev').hidden = !race.held; $('#run').hidden = on; $('#menu .home').textContent = T(on ? 'Стоп' : 'Меню'); if (!on) say('', 0); }
export function showEnd(title, total, more = []) {  // more - строки про кошелёк
  const record = race.pts > best; if (record) { best = race.pts; try { localStorage.setItem('crash-best', best); } catch { } }
  $('#end h1').textContent = title; $('#end p').textContent = [record ? T('Очки: {0}, новый рекорд!', race.pts) : T('Очки: {0}\nРекорд: {1}', race.pts, best), T('Соперников разбито: {0}', race.wrecks), T('Кругов: {0} из {1}', race.lap, COURSE.laps), T('Сбито зомби: {0} из {1}', race.kills, total), T('Лучшая серия: {0}', race.best), ...race.grazes ? [T('Миллиметраж: {0}, ближе всего {1} см', race.grazes, Math.round(race.closest * 100))] : [], ...more].join('\n'); $('#end').hidden = false;
}
export function hud(c, dt, info, cars, junk, sharp, left, rivals) {
  if (bigT > 0 && (bigT -= dt) <= 0) $('#big').textContent = '';
  if (race.on) { if (race.held) $('#rev i').style.width = race.rev * 100 + '%'; else $('#rev').hidden = true; drawClock(); if (st.frames % 4 === 0) { $('#pts').textContent = race.pts; $('#lap').textContent = `${race.lap + 1}/${COURSE.laps}`; $('#point').textContent = `${race.gate + 1}/${COURSE.gates.length}`;
    const foe = nearest(c, rivals); let on = 0; for (const o of rivals) if (o.health > 0) on++; $('#bar2 i').style.width = (foe ? foe.health : 0) * 100 + '%'; $('#foe').textContent = foe ? T('{0}, в строю {1}', T(foe.name), on) : T('Соперников нет'); } }
  st.t += dt; st.frames++; drawGauge(c, dt);
  if (st.frames % 4 === 0) {
    $('#state').textContent = T(c.fixing > 0 ? 'Выправляю кузов' : c.health <= 0 ? 'Мотор мёртв. Чини!' : c.health < .35 ? 'Еле едет' : c.bent ? 'Кузов помят' : 'Кузов цел');
    $('#use').hidden = bonus.slot < 0 && bonus.turbo <= 0 && bonus.heavy <= 0; $('#use').disabled = bonus.slot < 0; $('#use b').textContent = bonus.slot >= 0 ? T(NAMES[bonus.slot]) : bonus.turbo > 0 ? `${T('Турбо')} ${Math.ceil(bonus.turbo)}` : `${T('Тяжёлая масса')} ${Math.ceil(bonus.heavy)}`;
  }
  if (st.t < .5) return;
  if (!$('#debug').hidden) $('#debug').textContent = `${Math.round(st.frames / st.t)} FPS\n${info.render.calls} draw calls, чёткость ${sharp.toFixed(1)}\nмашин ${cars}, обломков ${junk}, зомби ${left}, препятствий ${solids.length}\nрасчёт ${(st.ms / st.frames).toFixed(2)} мс на кадр`;
  st.t = st.frames = st.ms = 0;
}
