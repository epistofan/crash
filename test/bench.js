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

/* 150 зомби, семь машин, до 32 тел */
{
  const { fillPeds, stepPeds } = await import('../src/peds.js'), { posts, initPosts, snapPosts, stepPosts } = await import('../src/posts.js'), none = () => { };
  S.reset(); buildCity(); initPosts(); let r = 5; Math.random = () => (r = r * 16807 % 2147483647) / 2147483647;
  const cars = Array.from({ length: 7 }, (_, i) => { const c = S.makeCar(['muscle', 'sedan', 'suv'][i % 3], i, [-158 - (i >> 1) * 6.4, 0, i & 1 ? 2.6 : -2.6], 0, 14); c.sim = c.driver = true; return c; }), peds = fillPeds([], cars[0].p);
  let phys = 0, crowd = 0, worst = 0, most = 0; const N = 2400;
  for (let t = 0; t < N; t++) { for (const c of cars) { c.in.thr = .8; if (c.health < .2) c.health = 1; } S.EV.length = 0; const a = performance.now(); snapPosts(cars, 1 / 120, none); S.stepWorld(cars, 1 / 120); stepPosts(1 / 120, none); const b = performance.now(); stepPeds(peds, cars, cars[0], 1 / 120, none, none); const e = performance.now(); phys += b - a; crowd += e - b; if (t > 300) worst = Math.max(worst, e - a); most = Math.max(most, peds.filter(p => p.doll && !p.doll.sleep).length); }
  globalThis.gc?.(); const h = process.memoryUsage().heapUsed; for (let t = 0; t < 240; t++) stepPeds(peds, cars, cars[0], 1 / 120, none, none);
  console.log('150 зомби, 7 машин', `машины ${(phys / N).toFixed(3)}, зомби ${(crowd / N).toFixed(3)} мс/шаг, худший шаг ${worst.toFixed(1)}, тел в движении до ${most}, мусор ${((process.memoryUsage().heapUsed - h) / 240 / 1024).toFixed(1)} КБ/шаг, фонарей снесено ${posts.filter(p => p.down).length}`);
}
