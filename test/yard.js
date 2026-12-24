/* Учебная площадка этапов 1 и 2: на ней проверяем стыки, ступеньку и долгую езду */
import { solid } from '../src/world.js';

export const YARD = { x: 60, z: 42 };          // половина размера площадки, м
export const START = [-34, 0, 0];              // x, z, поворот
const { PI } = Math;
/* t, cx, cz, hx, hz, поворот, y0, ya, yb, материал. Первые восемь - как в пробнике */
export const BLOCKS = [
  ['box', 34, 0, 1, 7, 0, 0, 3.2, 3.2, 'hazardEnds'],
  ['wedge', -6, 24, 6, 3, 0, 0, 0, 2, 'wood'],
  ['cyl', 12, -19, .45, .45, 0, 0, 4, 4, 'hazard'], ['cyl', 24, -24, .45, .45, 0, 0, 4, 4, 'hazard'],
  ['box', 0, -YARD.z, YARD.x, 1, 0, 0, 1.7, 1.7, 'concrete'], ['box', 0, YARD.z, YARD.x, 1, 0, 0, 1.7, 1.7, 'concrete'],
  ['box', -YARD.x, 0, 1, YARD.z, 0, 0, 1.7, 1.7, 'concrete'], ['box', YARD.x, 0, 1, YARD.z, 0, 0, 1.7, 1.7, 'concrete'],
  // эстакада: въезд, полка, съезд. На ней видно, не подбрасывает ли на стыках
  ['wedge', -36, -18, 6, 3, 0, 0, 0, 1.5, 'wood'], ['box', -26, -18, 4, 3, 0, 0, 1.5, 1.5, 'concrete'], ['wedge', -16, -18, 6, 3, PI, 0, 0, 1.5, 'wood'],
  ['box', -34, 14, 6, 3, 0, 0, .16, .16, 'concrete'],                                                        // низкая ступенька
  ['box', 34, 18, .8, .8, .2, 0, 1.3, 1.3, 'wood'], ['box', 36.2, 20.4, .8, .8, -.3, 0, 1.3, 1.3, 'wood'], ['box', 33, 22, .8, .8, .5, 0, 1.3, 1.3, 'wood'],   // ящики
];
export function buildYard() { for (const [t, cx, cz, hx, hz, a, y0, ya, yb] of BLOCKS) solid(t, cx, cz, hx, hz, a, y0, ya, yb); }
