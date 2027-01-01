/* Спидометр: круглый циферблат SVG. Шкала своя у каждой машины, внизу дуга целости кузова, стекло трескается от ударов */
import { hypot, min, damp } from './math.js';
import { T } from './text.js';

export const INK = '#231a16', CREAM = '#f6ecd6', RED = '#c6281c', GREEN = '#6fa832', RIM = '#b9ad95', YELLOW = '#e0a81c', ICE = '#b4d8e6', ALARM = '#f0a08f', EMPTY = '#231a1633';
const SWEEP = 128, CRACKS = [.7, .35], LOW = .35;      // размах стрелки в градусах в каждую сторону; целость, ниже которой появляется трещина; ниже LOW дуга красная
const $ = q => document.querySelector(q), rad = a => (a - 90) * Math.PI / 180;
export const at = (r, a) => [70 + r * Math.cos(rad(a)), 70 + r * Math.sin(rad(a))].map(v => v.toFixed(2)), pt = (r, a) => at(r, a).join(' ');
export const arc = (r, a, b) => `M${pt(r, a)}A${r} ${r} 0 0 ${b > a ? 1 : 0} ${pt(r, b)}`;
const crack = d => `<g class="crack"><path d="${d}" stroke="#fff" stroke-width="2.6"/><path d="${d}" stroke="${INK}" stroke-width="1.1"/></g>`;
export const scaleOf = s => Math.ceil(s.vmax * 3.6 / 20) * 20;       // конец шкалы, км/ч
export const angleOf = (v, full) => min(1.03, v / full) * 2 * SWEEP - SWEEP;

function face(full) {
  let s = `<circle cx="70" cy="70" r="69" fill="${INK}"/><circle cx="70" cy="70" r="65.5" stroke="${RIM}" stroke-width="2"/><circle cx="70" cy="70" r="63" fill="${CREAM}"/><path d="${arc(58.5, angleOf(.84, 1), SWEEP)}" stroke="${RED}" stroke-width="7"/>`;
  for (let v = 0; v <= full; v += 10) {
    const a = angleOf(v, full), big = v % 40 === 0; s += `<path d="M${pt(62, a)}L${pt(big ? 51 : v % 20 ? 57 : 54, a)}" stroke="${INK}" stroke-width="${big ? 3 : 1.6}"/>`;
    if (big) { const [x, y] = at(41.5, a); s += `<text x="${x}" y="${+y + 4}" font-size="11.5">${v}</text>`; }
  }
  return `<g fill="none" text-anchor="middle">${s.replaceAll('<text', `<text fill="${INK}"`)}<text x="70" y="117.5" font-size="8.5" fill="${INK}" data-i="км/ч">${T('км/ч')}</text><path d="${arc(57, 218, 142)}" stroke="${EMPTY}" stroke-width="7"/><path id="hp" pathLength="100" d="${arc(57, 218, 142)}" stroke-width="7"/>
<rect x="49" y="86" width="42" height="22" rx="3" fill="${INK}"/><text id="kmh" x="70" y="103.5" font-size="19" fill="${CREAM}">0</text><path id="needle" d="M67 84 69 14H71L73 84Z" fill="${RED}"/><circle cx="70" cy="70" r="8.5" fill="${INK}"/><circle cx="70" cy="70" r="3" fill="${RIM}"/>
${crack('M104 22 92 38 97 47 83 58M92 38 78 35 70 24M97 47 112 52 121 64')}${crack('M14 88 32 84 42 92 55 84M32 84 36 66 26 52M42 92 40 108 48 122M36 66 48 60')}</g>`;
}

let full = 0, shown = 0, turned = '', kmh = -1, health = -1, parts = null;
/* раз в кадр; страницу трогаем, только когда на приборе что-то изменилось */
export function drawGauge(c, dt) {
  if (scaleOf(c.s) !== full) { full = scaleOf(c.s); $('#dial').innerHTML = face(full); parts = { needle: $('#needle'), kmh: $('#kmh'), hp: $('#hp'), cracks: document.querySelectorAll('.crack') }; turned = ''; kmh = health = -1; }
  const v = hypot(c.v[0], c.v[2]) * 3.6, n = Math.round(v); shown = damp(shown, v, 18, dt);
  const a = angleOf(shown, full).toFixed(1); if (a !== turned) parts.needle.setAttribute('transform', `rotate(${turned = a} 70 70)`);
  if (n !== kmh) parts.kmh.textContent = kmh = n;
  if (c.health === health) return; health = c.health;
  parts.hp.setAttribute('stroke-dasharray', `${(health * 100).toFixed(1)} 200`); parts.hp.setAttribute('stroke', health > 0 ? health < LOW ? RED : GREEN : 'none');
  parts.cracks.forEach((e, i) => e.setAttribute('visibility', health < CRACKS[i] ? 'visible' : 'hidden'));
}
