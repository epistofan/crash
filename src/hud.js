/* Приборы и отладочная строка (F3, на телефоне - нажать на спидометр) */
import { hypot } from './math.js';
import { solids } from './world.js';

const $ = q => document.querySelector(q);
const st = { t: 0, frames: 0, ms: 0 };
export function toggleDebug() { $('#debug').hidden = !$('#debug').hidden; }
export function countPhysics(ms) { st.ms += ms; }
export function hud(c, dt, info) {
  st.t += dt; st.frames++;
  if (st.frames % 4 === 0) {
    $('#kmh').textContent = Math.round(hypot(c.v[0], c.v[2]) * 3.6); $('#bar i').style.width = c.health * 100 + '%';
    $('#state').textContent = c.health <= 0 ? 'Мотор мёртв. Жми «Заново»' : c.health < .35 ? 'Еле едет' : c.bent ? 'Кузов помят' : 'Кузов цел';
  }
  if (st.t < .5) return;
  if (!$('#debug').hidden) $('#debug').textContent = `${Math.round(st.frames / st.t)} FPS\n${info.render.calls} draw calls\nтел: 1 машина, ${solids.length} препятствий\nфизика ${(st.ms / st.frames).toFixed(2)} мс на кадр`;
  st.t = st.frames = st.ms = 0;
}
