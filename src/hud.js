/* Приборы и отладочная строка (F3, на телефоне - нажать на спидометр) */
import { hypot, max } from './math.js';
import { solids } from './world.js';

const $ = q => document.querySelector(q);
const st = { t: 0, frames: 0, ms: 0 };
export function toggleDebug() { $('#debug').hidden = !$('#debug').hidden; }
export function countPhysics(ms) { st.ms += ms; }
const hit = { v: 0, t: 0 };                    // последний удар
export function showHit(v) { hit.v = v; hit.t = 0; if (!v) $('#note').hidden = true; }
export function hud(c, dt, info, cars, junk, sharp) {
  st.t += dt; st.frames++;
  if (st.frames % 4 === 0) {
    $('#kmh').textContent = Math.round(hypot(c.v[0], c.v[2]) * 3.6); $('#bar i').style.width = c.health * 100 + '%';
    $('#state').textContent = c.fixing > 0 ? 'Выправляю кузов' : c.health <= 0 ? 'Мотор мёртв. Жми «Починить»' : c.health < .35 ? 'Еле едет' : c.bent ? 'Кузов помят' : 'Кузов цел';
  }
  if (hit.v) {
    if ((hit.t += dt) > 7) showHit(0);
    else if (st.frames % 4 === 0) { let m = 0; for (let n = 0; n < c.d.length; n += 3) m = max(m, hypot(c.d[n], c.d[n + 1], c.d[n + 2])); $('#note').hidden = false; $('#note b').textContent = `Удар ${Math.round(hit.v * 3.6)} км/ч`; $('#note span').textContent = `Смятие до ${Math.round(m * 100)} см`; }
  }
  if (st.t < .5) return;
  if (!$('#debug').hidden) $('#debug').textContent = `${Math.round(st.frames / st.t)} FPS\n${info.render.calls} draw calls, чёткость ${sharp.toFixed(1)}\nмашин ${cars}, обломков ${junk}, препятствий ${solids.length}\nфизика ${(st.ms / st.frames).toFixed(2)} мс на кадр`;
  st.t = st.frames = st.ms = 0;
}
