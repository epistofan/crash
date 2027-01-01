/* Спидометр: рисунок SVG, стрелка и шкалы двигаются каждый кадр */
import { hypot, min, max, damp, sat } from './math.js';

const $ = q => document.querySelector(q), INK = '#231a16', CREAM = '#f6ecd6', RED = '#c6281c', YEL = '#f2c230';
const pt = (x, y, r, a) => { const t = (a - 90) * Math.PI / 180; return `${(x + r * Math.cos(t)).toFixed(2)} ${(y + r * Math.sin(t)).toFixed(2)}`; };
const arc = (x, y, r, a, b) => `M${pt(x, y, r, a)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${pt(x, y, r, b)}`;
const fullOf = c => Math.ceil(c.s.vmax * 3.6 / 20) * 20;
const unit = (x, y, size, fill) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" data-i>км/ч</text>`;
const DIG = ['M12 3C3 3 3 37 12 37S21 3 12 3Z', 'M7 9 13 3V37', 'M4 11C4 0 20 0 20 11 20 20 4 28 4 37H20', 'M4 4H19L11 17C23 17 23 37 11 37 7 37 4 34 3 30', 'M16 37V3L3 27H21', 'M19 3H6L5 18C10 13 20 15 20 26 20 38 7 40 3 32', 'M17 3C8 10 4 18 4 27 4 40 20 40 20 27 20 15 6 15 4 26', 'M3 3H20L9 37', 'M12 3C3 3 3 18 12 18S21 3 12 3ZM12 18C1 18 1 37 12 37S23 18 12 18Z', 'M7 37C16 30 20 22 20 13 20 0 4 0 4 13 4 25 18 25 20 14'];

const A = 128;
const STYLES = {
  dial: {
    box: [140, 140], draw(full) {
      let s = `<circle cx="70" cy="70" r="69" fill="${INK}"/><circle cx="70" cy="70" r="65.5" fill="none" stroke="#b9ad95" stroke-width="2"/><circle cx="70" cy="70" r="63" fill="${CREAM}"/><path d="${arc(70, 70, 58.5, A * 2 * .84 - A, A)}" stroke="${RED}" stroke-width="7" fill="none"/>`;
      for (let v = 0; v <= full; v += 10) { const a = v / full * 2 * A - A, big = v % 40 === 0, mid = v % 20 === 0; s += `<path d="M${pt(70, 70, 62, a)}L${pt(70, 70, big ? 51 : mid ? 54 : 57, a)}" stroke="${INK}" stroke-width="${big ? 3 : 1.6}"/>`; if (big) { const [x, y] = pt(70, 70, 41.5, a).split(' '); s += `<text x="${x}" y="${+y + 4}" font-size="11.5" text-anchor="middle">${v}</text>`; } }
      return s + unit(70, 117.5, 8.5, INK) + `<path d="${arc(70, 70, 57, 218, 142)}" stroke="#231a1633" stroke-width="7" fill="none"/><path id="hp" pathLength="100" stroke-dasharray="100 200" d="${arc(70, 70, 57, 218, 142)}" stroke="#5f9a2a" stroke-width="7" fill="none"/>
<rect x="49" y="86" width="42" height="22" rx="3" fill="${INK}"/><text id="kmh" x="70" y="103.5" font-size="19" fill="${CREAM}" text-anchor="middle">0</text>
<g id="needle"><path d="M67 84 69 14H71L73 84Z" fill="${RED}"/></g><circle cx="70" cy="70" r="8.5" fill="${INK}"/><circle cx="70" cy="70" r="3" fill="#b9ad95"/>
<g fill="none" stroke-linejoin="bevel"><g id="crack1"><path d="M104 22 92 38 97 47 83 58M92 38 78 35 70 24M97 47 112 52 121 64" stroke="#fff" stroke-width="2.6"/><path d="M104 22 92 38 97 47 83 58M92 38 78 35 70 24M97 47 112 52 121 64" stroke="${INK}" stroke-width="1.1"/></g><g id="crack2"><path d="M14 88 32 84 42 92 55 84M32 84 36 66 26 52M42 92 40 108 48 122M36 66 48 60" stroke="#fff" stroke-width="2.6"/><path d="M14 88 32 84 42 92 55 84M32 84 36 66 26 52M42 92 40 108 48 122M36 66 48 60" stroke="${INK}" stroke-width="1.1"/></g></g>`;
    }, move(v, full, c) { turn('needle', min(1.03, v / full) * 2 * A - A, 70, 70); $('#crack1').style.display = c.health < .7 ? '' : 'none'; $('#crack2').style.display = c.health < .35 ? '' : 'none'; },
  },
  ribbon: {
    box: [220, 92], draw(full) {
      let s = `<rect width="220" height="92" rx="7" fill="${INK}"/><rect x="2.5" y="2.5" width="215" height="87" rx="5" fill="none" stroke="#b9ad95" stroke-width="1.5"/><text id="kmh" x="12" y="36" font-size="32" fill="${CREAM}">0</text><text x="76" y="36" font-size="13" fill="${CREAM}" data-i>км/ч</text>
<rect x="128" y="16" width="80" height="18" rx="2" fill="#0006"/><path id="hp" pathLength="100" stroke-dasharray="100 200" d="M131 25H205" stroke="#7fb53a" stroke-width="11"/>`; for (let i = 1; i < 8; i++) s += `<path d="M${131 + i * 9.25} 17V33" stroke="${INK}" stroke-width="2"/>`;
      s += `<rect x="9" y="45" width="202" height="37" rx="3" fill="${CREAM}"/><rect x="16" y="68" width="188" height="9" fill="#231a162e"/><rect id="band" x="16" y="68" width="188" height="9" fill="${RED}"/>`;
      for (let v = 0; v <= full; v += 10) { const x = 16 + v / full * 188, big = v % 40 === 0; s += `<path d="M${x} 66V${big ? 60 : 63}" stroke="${INK}" stroke-width="${big ? 2.4 : 1.3}"/>`; if (big) s += `<text x="${max(x, 19)}" y="57.5" font-size="11" text-anchor="${v > full - 8 ? 'end' : 'middle'}">${v}</text>`; }
      return s;
    }, move(v, full) { $('#band').setAttribute('width', (min(1, v / full) * 188).toFixed(1)); },
  },
  tach: {
    box: [150, 132], draw() {
      let s = `<circle cx="75" cy="75" r="74" fill="#231a16c4"/><g fill="none" stroke-width="13">`; const N = 26;
      for (let i = 0; i < N; i++) { const a = -125 + i * 250 / N; s += `<path class="seg" d="${arc(75, 75, 62, a + 1.4, a + 250 / N - 1.4)}" stroke="${i > 21 ? RED : i > 17 ? YEL : CREAM}"/>`; }
      return s + `</g><text id="kmh" x="75" y="88" font-size="42" fill="${CREAM}" text-anchor="middle" transform="translate(15 0) skewX(-10)">0</text>` + unit(75, 104, 12, CREAM) + `<g transform="rotate(-6 75 41)"><rect x="61" y="27" width="28" height="26" rx="3" fill="${RED}"/><text id="gear" x="75" y="47.5" font-size="20" fill="${CREAM}" text-anchor="middle">1</text></g>
<path d="M44 119H106" stroke="#f6ecd63a" stroke-width="9"/><path id="hp" pathLength="100" stroke-dasharray="100 200" d="M44 119H106" stroke="#7fb53a" stroke-width="9"/>`;
    }, move(v, full, c) { const r = sat(c.rpm / (c.s.feel.red * 1.06)) * 26; document.querySelectorAll('.seg').forEach((e, i) => e.setAttribute('opacity', i < r ? 1 : .16)); $('#gear').textContent = c.gear < 1 ? 'R' : c.gear; },
  },
  lamps: {
    box: [176, 104], draw() {
      let s = `<defs><linearGradient id="tube" x1="0" x2="1"><stop offset="0" stop-color="#ffffff55"/><stop offset=".18" stop-color="#ffffff10"/><stop offset=".8" stop-color="#ffffff08"/><stop offset="1" stop-color="#ffffff33"/></linearGradient></defs><rect width="176" height="104" rx="8" fill="${INK}"/><rect x="2.5" y="2.5" width="171" height="99" rx="6" fill="none" stroke="#8d6a3a" stroke-width="1.5"/>`;
      for (let i = 0; i < 3; i++) { const x = 11 + i * 41; s += `<path d="M${x} 78V27C${x} 4 ${x + 36} 4 ${x + 36} 27V78Z" fill="#120b08"/><g transform="translate(${x + 6} 27) scale(1 1.08)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${DIG[8]}" stroke="#ff8a2a1c" stroke-width="2"/><path class="glow" stroke="#ff5a1255" stroke-width="9"/><path class="glow" stroke="#ff7a1c" stroke-width="4.4"/><path class="glow" stroke="#ffe0a0" stroke-width="1.7"/></g><path d="M${x} 78V27C${x} 4 ${x + 36} 4 ${x + 36} 27V78Z" fill="url(#tube)"/><rect x="${x - 1}" y="76" width="38" height="5" fill="#8d6a3a"/>`; }
      s += unit(152, 74, 13, '#ffb066'); for (let i = 0; i < 10; i++) s += `<circle class="neon" cx="${15 + i * 16.2}" cy="92" r="4.2" fill="#ff7a1c"/>`; return s;
    }, move(v, full, c) { const n = String(Math.round(v)).padStart(3, ' '); document.querySelectorAll('.glow').forEach((e, i) => { const d = n[i / 3 | 0]; e.setAttribute('d', d === ' ' ? '' : DIG[d]); }); document.querySelectorAll('.neon').forEach((e, i) => e.setAttribute('opacity', i < Math.ceil(c.health * 10) ? 1 : .18)); },
  },
};
const turn = (id, a, x, y) => $('#' + id).setAttribute('transform', `rotate(${a.toFixed(1)} ${x} ${y})`);
let now = '', full = 0, shown = 0;
export const look = { style: 'dial' };
export function drawGauge(c, dt) {
  const S = STYLES[look.style], key = look.style + fullOf(c);
  if (key !== now) { now = key; full = fullOf(c); const g = $('#dial'); g.setAttribute('viewBox', `0 0 ${S.box.join(' ')}`); $('#gauge').className = look.style; g.innerHTML = S.draw(full); for (const e of g.querySelectorAll('[data-i]')) e.dataset.i = 'км/ч'; }
  const v = hypot(c.v[0], c.v[2]) * 3.6; shown = damp(shown, v, 18, dt); S.move(shown, full, c);
  const k = $('#kmh'); if (k) k.textContent = Math.round(v); $('#hp')?.setAttribute('stroke-dasharray', `${(c.health * 100).toFixed(1)} 200`); $('#hp')?.setAttribute('visibility', c.health > 0 ? 'visible' : 'hidden');
  if (c.health < .35) $('#hp')?.setAttribute('stroke', RED); else $('#hp')?.setAttribute('stroke', '#6fa832');
}
