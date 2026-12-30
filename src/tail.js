/* Стоп-сигналы: когда горят и где стоят у каждого кузова. Только вид, на физику не влияет. Без three.js.
   Сами фонари - куски кузова цвета TAIL: по этому цвету их зажигает шейдер в bendMaterial.js; ореол рисует flare.js */
import { KINDS, WATER } from './config.js';
import { PART } from './parts.js';
import { abs, dot, qrot } from './math.js';

export const TAIL = 0xb11511;                  // ни краска, ни мотор такого цвета не имеют
/* фонари одной стороны: x, y, z (вторая сторона - с минусом), половина ширины и высоты, деталь, с которой отлетают */
const usual = (kind, x, y) => { const W = KINDS[kind].half[2]; return [x - .035, y - .155, W * .61, W * .25, .065]; };
export const LAMPS = {
  muscle: [usual('muscle', -2.38, .92)], suv: [usual('suv', -2.41, 1.18)], sedan: [usual('sedan', -2.56, .98)], hatch: [usual('hatch', -1.95, .93)],
  van: [usual('van', -2.53, 1.04), [-2.47, 1.42, .74, .055, .25]], pickup: [[-2.46, 1.49, .765, .05, .15]], loaf: [[-2.165, .90, .784, .078, .18]], retro: [[-2.305, .80, .70, .06, .06]],
  buggy: [[-1.78, .58, .30, .07, .045, PART.BUMP_R]], baron: [[-2.055, .76, .78, .055, .055]], rod: [[-2.05, .66, .36, .05, .05, PART.BUMP_R]], wedge: [[-2.038, .725, .4575, .157, .06]],
};
/* тормозит ли водитель: педаль против хода или ручник на ходу. Задний ход и стоянка не в счёт */
export function braking(c) {
  if (!c.driver || c.health <= 0 || c.flood > WATER.stall) return false;
  const sp = dot(c.v, qrot(c.q, [1, 0, 0])), i = c.in; return i.thr < -.1 && sp > 1.2 || i.thr > .1 && sp < -1.2 || i.brk > .1 && abs(sp) > .5 || i.hand && abs(sp) > 2;
}
