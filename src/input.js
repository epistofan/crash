/* Клавиатура и сенсорные кнопки. Геймпад - на этапе 6 */
import { DT, STEER } from './config.js';
import { damp } from './math.js';

const keys = {}, K = { KeyW: 'G', ArrowUp: 'G', KeyS: 'B', ArrowDown: 'B', KeyA: 'L', ArrowLeft: 'L', KeyD: 'R', ArrowRight: 'R', Space: 'H' };
export const gas = () => !!keys.G;
export const clear = () => { for (const k in keys) keys[k] = 0; };
export function initInput(commands) {          // commands: { KeyT: функция, ... }
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; if (K[e.code]) { keys[K[e.code]] = 1; e.preventDefault(); } if (!e.repeat && commands[e.code]) { if (commands[e.code]() !== false) e.preventDefault(); } });
  addEventListener('keyup', e => { if (K[e.code]) keys[K[e.code]] = 0; });
  addEventListener('blur', clear);
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k, up = () => { keys[k] = 0; b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = 1; b.classList.add('on'); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, up);
  });
}
export function drive(i) {                     // раз в шаг физики пишет c.in
  const st = (keys.R ? 1 : 0) - (keys.L ? 1 : 0);
  i.steer = damp(i.steer, st, st ? STEER.press : STEER.release, DT); i.thr = (keys.G ? 1 : 0) - (keys.B ? 1 : 0); i.brk = 0; i.hand = !!keys.H;
}
