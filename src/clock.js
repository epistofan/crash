/* Секундомер заезда: стрелка идёт назад, последние секунды на красном, дуга внизу - чекпоинты круга */
import { RACE, COURSE } from './config.js';
import { race } from './rules.js';
import { INK, CREAM, RED, RIM, YELLOW, ICE, ALARM, EMPTY, at, pt, arc } from './gauge.js';

const $ = q => document.querySelector(q), SECONDS = 60, FROM = 218, TO = 142;        // полный оборот стрелки, с; края дуги чекпоинтов, градусы
export const turnOf = t => t % SECONDS / SECONDS * 360;

function face(gates) {
  let s = `<rect x="61" y="-11" width="18" height="14" rx="3" fill="${INK}"/><rect x="56" y="-15" width="28" height="9" rx="3" fill="${INK}"/><rect x="109" y="2" width="15" height="11" rx="3" transform="rotate(43 116 8)" fill="${INK}"/><circle cx="70" cy="70" r="69" fill="${INK}"/><circle cx="70" cy="70" r="65.5" stroke="${RIM}" stroke-width="2"/><circle id="glass" cx="70" cy="70" r="63"/><path d="${arc(58.5, 0, turnOf(RACE.low))}" stroke="${RED}" stroke-width="7"/>`;
  for (let v = 0; v < SECONDS; v += 2) {
    const a = turnOf(v), big = v % 10 === 0; if (a > TO && a < FROM) continue;       // внизу вместо делений чекпоинты
    s += `<path d="M${pt(62, a)}L${pt(big ? 52 : 57, a)}" stroke="${INK}" stroke-width="${big ? 3 : 1.6}"/>`; if (big) { const [x, y] = at(43, a); s += `<text x="${x}" y="${+y + 4}" font-size="11.5" fill="${INK}">${v}</text>`; }
  }
  const step = (TO - FROM) / gates, gap = Math.min(.8, -step / 8); for (let i = 0; i < gates; i++) s += `<path class="gate" d="${arc(57, FROM + step * i - gap, FROM + step * (i + 1) + gap)}" stroke-width="7"/>`;
  return `<g fill="none" text-anchor="middle">${s}<rect x="44" y="84" width="52" height="26" rx="3" fill="${INK}"/><text id="clock" x="70" y="104.5" font-size="23" fill="${CREAM}"></text><path id="hand" d="M67 84 69 14H71L73 84Z" fill="${RED}"/><circle cx="70" cy="70" r="8.5" fill="${INK}"/><circle cx="70" cy="70" r="3" fill="${RIM}"/></g>`;
}

let gates = 0, turned = '', shown = '', parts = null;
/* раз в кадр; страницу трогаем, только когда на приборе что-то изменилось */
export function drawClock() {
  if (COURSE.gates.length !== gates) { gates = COURSE.gates.length; $('#watchface').innerHTML = face(gates); parts = { hand: $('#hand'), clock: $('#clock'), glass: $('#glass'), gates: document.querySelectorAll('.gate') }; turned = shown = ''; }
  const a = turnOf(race.t).toFixed(1), t = Math.ceil(race.t), glass = race.frozen > 0 ? ICE : race.t < RACE.low ? ALARM : CREAM, now = [t, glass, race.gate].join();
  if (a !== turned) parts.hand.setAttribute('transform', `rotate(${turned = a} 70 70)`);
  if (now === shown) return; shown = now; parts.clock.textContent = t; parts.glass.setAttribute('fill', glass); parts.gates.forEach((e, i) => e.setAttribute('stroke', i < race.gate ? YELLOW : EMPTY));
}
