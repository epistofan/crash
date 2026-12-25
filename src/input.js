/* Клавиатура, сенсорные кнопки и геймпад */
import { DT, STEER } from './config.js';
import { damp, abs, max, sgn } from './math.js';

const keys = {}, K = { KeyW: 'G', ArrowUp: 'G', KeyS: 'B', ArrowDown: 'B', KeyA: 'L', ArrowLeft: 'L', KeyD: 'R', ArrowRight: 'R', Space: 'H' };
/* стандартная раскладка: левый стик или крестовина - руль, RT газ, LT тормоз, A ручник, X бонус, Y ремонт, Start заезд или меню */
const pad = { gas: 0, brake: 0, steer: 0, hand: false, was: [], on: false }, HOT = { 2: 'KeyE', 3: 'KeyR', 9: 'Start', 0: 'PadA', 14: 'PadLeft', 15: 'PadRight' }; let commands = {};
const held = b => b ? b.pressed ? max(b.value, .01) : b.value : 0;
/* раз в кадр: браузер отдаёт новое состояние только по запросу */
export function pollPad() {
  const list = navigator.getGamepads?.() || []; let g = null; for (const q of list) if (q && q.connected && q.mapping === 'standard') { g = q; break; }
  pad.on = !!g; if (!g) { pad.gas = pad.brake = pad.steer = 0; pad.hand = false; return; }
  const x = g.axes[0] || 0, B = g.buttons; pad.steer = abs(x) < STEER.dead ? 0 : sgn(x) * ((abs(x) - STEER.dead) / (1 - STEER.dead)) ** STEER.curve; if (B[14]?.pressed) pad.steer = -1; if (B[15]?.pressed) pad.steer = 1;
  pad.gas = held(B[7]); pad.brake = held(B[6]); pad.hand = !!B[0]?.pressed;
  for (const k in HOT) { const now = !!B[k]?.pressed; if (now && !pad.was[k]) commands[HOT[k]]?.(); pad.was[k] = now; }
}
export const gas = () => !!keys.G || pad.gas > .3;
export const clear = () => { for (const k in keys) keys[k] = 0; };
export function initInput(list) {              // list: { KeyT: функция, ... }
  commands = list;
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
  const st = (keys.R ? 1 : 0) - (keys.L ? 1 : 0) || pad.steer;
  i.steer = damp(i.steer, st, st ? STEER.press : STEER.release, DT); i.thr = max(keys.G ? 1 : 0, pad.gas) - max(keys.B ? 1 : 0, pad.brake); i.brk = 0; i.hand = !!keys.H || pad.hand;
}
