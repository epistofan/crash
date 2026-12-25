/* 8 сценариев из proto/test/phys.test.js. T - набор функций физики: из proto/ или из src/ */
export const SCENARIOS = 8;
export function setup(T, sc) {
  T.reset();
  const cars = []; let N = 240, drive = null;
  const mk = (k, i, p, y, v, g) => { const c = T.makeCar(k, i, p, y, v, g); c.sim = true; c.driver = true; c.gear = 3; cars.push(c); return c; };
  if (sc < 3) { T.solid('box', 10, 0, 1, 8, 0, 0, 3, 3); mk('muscle', 0, [5, 0, .2], 0, [10, 20, 30][sc], 7); }
  if (sc === 3) { mk('muscle', 0, [-6, 0, 0], 0, 20, 7); mk('sedan', 1, [0, 0, .4], Math.PI / 2, 0, 8).in.hand = true; }
  if (sc === 4) mk('muscle', 0, [0, 3, 0], 0, 12, 7);
  if (sc === 5) { T.solid('cyl', 9, .3, .45, .45, 0, 0, 4, 4); mk('muscle', 0, [3, 0, 0], 0, 22, 9); }
  if (sc === 6) { N = 600; T.solid('wedge', 40, 0, 6, 4, 0, 0, 0, 2.2); const c = mk('muscle', 0, [0, 0, 0], 0, 0, 9); c.in.thr = 1; c.gear = 1; }
  if (sc === 7) { N = 480; mk('muscle', 0, [0, 0, 0], 0, 25, 9).in.thr = .6; drive = t => { cars[0].in.steer = t > 60 && t < 300 ? 1 : 0; cars[0].in.hand = t > 120 && t < 200; }; }
  return { cars, N, drive };
}
