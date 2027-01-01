/* Пустые машины у обочин гоночного круга: места считаются по карте, стоят вдоль дороги, сторона чередуется. Без three.js */
import { NODES, ROADS, ROUTE, GRID, TARGET } from './city.js';
import { nearby, solids } from './world.js';
import { REST } from './config.js';
import { abs, hypot, atan2, floor } from './math.js';

const SORTS = [['sedan', 0x4f6b7a], ['hatch', 0xb9b2a0], ['van', 0x6b4a34], ['sedan', 0x4f5e48], ['hatch', 0x7a3a2a], ['van', 0x8a8f92], ['sedan', 0xc7a13a], ['hatch', 0x3d5f7a], ['van', 0x59643a], ['sedan', 0xd8cdb8], ['hatch', 0x5d6064], ['van', 0x4a5c6b]];   // кузов и краска
export const PARKED = Array.from({ length: 20 }, (_, k) => SORTS[k % SORTS.length]);
const STEP = 6, CURB = 1.3, ENDS = 16, PAD = 2.9, near = [];                                                    // шаг проб, отступ от края дороги, отступ от перекрёстка, запас вокруг, м
/* знаки и светофоры у края не мешают, если не стоят в самой машине */
function busy(x, z, ux, uz) { const n = nearby(x - PAD, x + PAD, z - PAD, z + PAD, near); for (let i = 0; i < n; i++) { const s = solids[near[i]]; const a = s.cx - x, b = s.cz - z; if (!s.light || abs(a * ux + b * uz) < PAD && abs(b * ux - a * uz) < 1.25) return true; } return false; }
/* n мест [x, z, поворот] поровну по кругу; вызывать после buildCity() */
export function parkedSpots(n) {
  const all = [];
  ROUTE.forEach((a, i) => {
    const b = ROUTE[(i + 1) % ROUTE.length], road = ROADS.find(r => r[0] === a && r[1] === b || r[0] === b && r[1] === a); if (!road) return;
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, l = hypot(dx, dz), ux = dx / l, uz = dz / l, off = road[2] / 2 - CURB;
    for (let t = ENDS; t < l - ENDS; t += STEP) for (const s of [-1, 1]) {
      const x = ax + ux * t - uz * off * s, z = az + uz * t + ux * off * s;
      if (hypot(x - TARGET[0], z - TARGET[1]) < 14 || GRID.some(g => hypot(g[0] - x, g[1] - z) < 25) || busy(x, z, ux, uz)) continue;
      all.push([x, z, atan2(uz, ux), s]);
    }
  });
  const out = [];
  const free = p => !out.some(o => hypot(o[0] - p[0], o[1] - p[1]) < 8);
  for (let i = 0; i < n && all.length; i++) {  // ближайшее свободное место вперёд по кругу, лучше на другой стороне
    const from = floor(i * all.length / n), side = i & 1 ? 1 : -1, next = all.slice(from).concat(all.slice(0, from)).filter(free), p = next.slice(0, 6).find(q => q[3] === side) || next[0]; if (p) out.push(p.slice(0, 3));
  }
  return out;
}
/* после шага: мятая машина без водителя стоит - засыпает. Сам металл успокаивается редко, и каждая задетая считалась бы до конца заезда */
export function restIdle(cars, dt) {
  for (const c of cars) {
    if (c.driver || c.prop || !c.sim && !c.soft) continue;
    c.calm = c.hitT > REST.after && hypot(...c.v) < REST.speed && hypot(...c.w) < REST.speed ? (c.calm || 0) + dt : 0; if (c.calm < REST.time) continue;
    c.calm = 0; c.d.set(c.set); c.dv.fill(0); c.soft = c.sim = false; c.dirty = true; c.v.fill(0); c.w.fill(0); c.wv.fill(0);
  }
}
