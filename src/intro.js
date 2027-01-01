/* Заставки: плакат при запуске, пока строится город, и карточка трассы перед заездом (камера плывёт у приметного места, в углу схема круга). Любое касание или клавиша пропускает */
import { INTRO, COURSE } from './config.js';
import { NODES, ROUTE, START } from './city.js';
import { max, min, cos, sin } from './math.js';
import { T } from './text.js';

const $ = q => document.querySelector(q), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---- запуск ---- */
export const translateSplash = () => { for (const e of document.querySelectorAll('#splash [data-i]')) e.textContent = T(e.dataset.i ||= e.textContent); };
/* игра готова: досмотреть плакат и убрать. performance.now() идёт от открытия страницы, поэтому долгая загрузка заставку не удлиняет */
export function endSplash() {
  const s = $('#splash'); let done = false; const off = e => { if (e?.type === 'keydown') e.stopImmediatePropagation(); if (done) return; done = true; removeEventListener('keydown', off, true); s.classList.add('off'); setTimeout(() => s.remove(), 450); };
  s.classList.add('ready'); s.addEventListener('pointerdown', off); addEventListener('keydown', off, true); setTimeout(off, max(INTRO.ready, INTRO.splash - performance.now()));
}

/* ---- карточка трассы ---- */
export const intro = { on: false, t: 0, shot: null };
/* схема круга: линия по перекрёсткам, рисуется сама; кружок - старт */
function plan() {
  const P = ROUTE.map(k => NODES[k]), X = P.map(p => p[0]), Z = P.map(p => p[1]), x = min(...X), z = min(...Z), w = max(...X) - x, h = max(...Z) - z, k = 100 / max(w, h), at = p => [(p[0] - x) * k + (100 - w * k) / 2, (p[1] - z) * k + (100 - h * k) / 2].map(v => v.toFixed(1));
  const d = 'M' + P.map(p => at(p).join(' ')).join('L') + 'Z', [sx, sy] = at(P[0]); return `<svg viewBox="-9 -9 118 118" aria-hidden="true"><path class="under" d="${d}"/><path class="line" pathLength="1" d="${d}"/><circle cx="${sx}" cy="${sy}" r="6"/></svg>`;
}
/* track - строка из TRACKS; своя карта игрока могла всё перестроить, поэтому на ней камера смотрит на старт */
export function startIntro(track, rivals, hunt = []) {
  const own = !!track.own, [x, z, a] = START, near = (f, y, s) => [x + cos(a) * f - sin(a) * s, y, z + sin(a) * f + cos(a) * s];
  Object.assign(intro, { on: true, t: 0, shot: own ? [near(30, 11, -13), near(17, 5, -8), near(-3, 1, 0)] : track.shot });
  $('#intro h2').textContent = T(track.name); $('#intro p').textContent = T(own ? 'Твоя карта' : track.about); $('#plan').innerHTML = plan();
  $('#facts').textContent = [T('Кругов: {0}', COURSE.laps), T('Чекпоинтов: {0}', COURSE.gates.length), T('Соперников: {0}', rivals), ...hunt.length ? [T('Новые машины: {0}', hunt.map(n => T(n)).join(', '))] : []].join('\n'); $('#intro').hidden = false; document.body.classList.add('intro');
}
/* true - заставка только что кончилась */
export function stepIntro(dt) { return intro.on && (intro.t += dt) >= INTRO.track && stopIntro(); }
export function stopIntro() { if (!intro.on) return false; intro.on = false; $('#intro').hidden = true; document.body.classList.remove('intro'); return true; }
export function aimIntro(cam, aim) { const [A, B, L] = intro.shot, k = calm ? 1 : min(1, intro.t / INTRO.track), e = 1 - (1 - k) ** 2; cam.position.set(...A.map((v, i) => v + (B[i] - v) * e)); aim.set(...L); cam.lookAt(aim); }
