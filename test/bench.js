/* Время и мусор на шаг физики: node --expose-gc --max-semi-space-size=256 test/bench.js */
import S from './src.js';
import { buildCity } from '../src/city.js';

function run(name, n, far, input) {
  S.reset(); buildCity(); let r = 77; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const cars = Array.from({ length: n }, (_, i) => { const c = S.makeCar(['muscle', 'sedan', 'suv'][i % 3], i, [-20 + (i % 4) * far, 0, (i >> 2) * far - 8], i); c.sim = c.driver = c.sturdy = true; return c; });
  const step = t => { if (t % 60 === 0) for (const c of cars) { input(c, rnd); if (c.health < .1) c.health = 1; } S.EV.length = 0; S.stepWorld(cars, 1 / 120); };
  for (let t = 0; t < 2400; t++) step(t);
  const N = 3600, a = performance.now(); for (let t = 0; t < N; t++) step(t);
  const ms = (performance.now() - a) / N; globalThis.gc?.(); const h = process.memoryUsage().heapUsed; for (let t = 0; t < 240; t++) step(t);     // мусор меряем коротко, чтобы сборщик не успел прийти
  console.log(name.padEnd(22), ms.toFixed(3) + ' мс/шаг', ((process.memoryUsage().heapUsed - h) / 240 / 1024).toFixed(1) + ' КБ/шаг');
}
const go = (c, rnd) => Object.assign(c.in, { thr: rnd() < .85 ? 1 : -1, steer: rnd() * 2 - 1, hand: rnd() < .1 });
run('одна стоит', 1, 6, () => { }); run('одна ездит', 1, 6, go); run('семь дерутся', 7, 6, go);
