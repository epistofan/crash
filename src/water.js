/* Вода: берега и дно. Земля в игре плоская (y = 0), а под речкой и прудом уходит вниз. Без three.js.
   Участок: x, z, hx, hz, поворот; у пруда hz нет, hx - радиус. bed() - высота дна, на суше 0 */
import { abs, min, max, hypot, cos, sin, UP } from './math.js';
import { vec, norm } from './vec.js';

export const LEVEL = -.45;                     // поверхность воды, м
export const wet = [];
/* участки из покрытий карты: чем шире вода, тем глубже, у речки в 10 м - 2,5 м, у пруда - 3,2 м */
export const waters = patches => patches.filter(p => p[0] === 'water' || p[0] === 'pond').map(([mat, x, z, hx, hz, a]) => { const r = mat === 'pond' ? hx : min(hx, hz); return { x, z, hx, hz: mat === 'pond' ? 0 : hz, a, cs: cos(a), sn: sin(a), D: min(3.2, r * .5), W: min(7, r * .92), R: mat === 'pond' ? hx : hypot(hx, hz) }; });
export function setWater(patches) { wet.length = 0; wet.push(...waters(patches)); }
/* сколько метров до берега внутрь участка, снаружи меньше нуля */
function shore(w, x, z) { const dx = x - w.x, dz = z - w.z; if (abs(dx) > w.R || abs(dz) > w.R) return -1; return w.hz ? min(w.hx - abs(dx * w.cs + dz * w.sn), w.hz - abs(dz * w.cs - dx * w.sn)) : w.hx - hypot(dx, dz); }
export function bed(x, z, list = wet) {
  let y = 0;
  for (let i = 0; i < list.length; i++) { const w = list[i], d = shore(w, x, z); if (d <= 0) continue; const t = min(1, d / w.W); y = min(y, -w.D * t * t * (3 - 2 * t)); }
  return y;
}
export const bedUp = (x, z) => { const e = .05, a = (bed(x + e, z) - bed(x - e, z)) / (2 * e), b = (bed(x, z + e) - bed(x, z - e)) / (2 * e); return a || b ? norm(vec(-a, 1, -b)) : UP; };
