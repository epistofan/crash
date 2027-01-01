/* Фонари, светофоры, знаки, телефонные будки, скамейки и бочки: машина сносит их с ходу. Столб падает и остаётся лежать, светофор и знак отлетают, будка и скамейка разлетаются (куски в boothMesh.js и woodMesh.js), бочка взрывается (barrels.js). Без three.js */
import { POST, LIGHTS, SIGN, BOOTH, BENCH, PICKET, TOILET, GOODS, BARREL, CAR_G } from './config.js';
import { abs, max, min, hypot, sgn } from './math.js';
import { vec } from './vec.js';
import { solids, nearby, takeOut, putBack, ground } from './world.js';
import { pose, toLocal } from './contacts.js';
import { dent } from './lattice.js';
import { smashed } from './rules.js';
import { topple, burstBodies } from './crumple.js';

const POLES = { lamp: { ...POST, low: 1.05, high: .12, up: [1.2, .05] }, lights: LIGHTS, sign: SIGN };
export const posts = [];                       // pole - lamp, lights или sign, K - его числа; a, b - низ и верх столба; pa, pb - они же шаг назад
export const booths = [];                      // { id, booth: true, down, body - смятая, если свалили, а не разбили }
export const benches = [];                     // { id, bench: true, picket - это секция штакетника, toilet - сортир, goods - ларёк, лоток или ящики, kind - какой, down }
export const barrels = [];                     // { id, barrel: true, down, fuse - сколько до взрыва, -1 - не горит, press - сколько секунд её давят, by - кто взорвал }
export function initPosts() {
  posts.length = booths.length = benches.length = barrels.length = 0;
  solids.forEach((s, id) => { if (s.booth) booths.push({ id, booth: true, down: false, body: null }); if (s.bench) benches.push({ id, bench: true, picket: s.picket, toilet: s.toilet, goods: s.goods, kind: s.kind, down: false, press: 0 }); if (s.barrel) barrels.push({ id, barrel: true, down: false, fuse: -1, press: 0, by: null }); if (s.lamp) posts.push({ id, pole: s.pole, sign: s.sign, K: POLES[s.pole], press: 0, down: false, rest: true, yaw: s.a, a: new Float64Array(3), b: new Float64Array(3), pa: new Float64Array(3), pb: new Float64Array(3) }); });
  standPosts();
}
export function standPosts() {
  for (const p of posts) { const s = solids[p.id]; if (p.down) putBack(p.id); p.down = false; p.rest = true; p.a[0] = p.b[0] = s.cx; p.a[2] = p.b[2] = s.cz; p.a[1] = 0; p.press = 0; p.b[1] = p.K.len; p.pa.set(p.a); p.pb.set(p.b); }
  for (const p of [...booths, ...benches]) { if (p.down) putBack(p.id); p.down = false; p.press = 0; if (p.booth) p.body = null; }
  for (const p of barrels) { if (p.down) putBack(p.id); p.down = false; p.fuse = -1; p.press = 0; p.by = null; }
}
const list = [];
export const nameOf = p => p.pole ? p.pole === 'lamp' ? 'post' : p.pole : p.booth ? 'booth' : p.picket ? 'fence' : p.toilet ? 'toilet' : p.goods || 'bench';                                     // ключ в SMASH
/* до шага физики: снести столбы, будки и скамейки, в которые машина въедет за этот шаг. hit(что снесли, машина, скорость); me - игрок, ему идут секунды и очки */
export function snapPosts(cars, dt, hit, me) {
  burstBodies(cars, booths, dt, hit);
  for (const c of cars) {
    if (c.prop) continue;
    const v = hypot(c.v[0], c.v[2]); if (!c.sim || v < BARREL.snap && abs(c.in.thr) < .3) continue;
    const R = c.s.half[0] + 1, n = nearby(c.p[0] - R, c.p[0] + R, c.p[2] - R, c.p[2] + R, list); let posed = false;
    for (let i = 0; i < n; i++) {
      const s = solids[list[i]]; if (!s.lamp && !s.booth && !s.bench && !s.barrel || !s.barrel && !s.soft && v < (s.booth ? BOOTH.tip : POST.snap) || c.p[1] > s.yb) continue;
      const press = s.barrel && v < BARREL.snap || s.soft && v < POST.snap;                                                               // упёрлась в бочку и газует: бочка, штакетник, сортир, светофор и знак держат недолго, иначе машину может зажать
      if (!posed) { pose(c); posed = true; }
      const l = toLocal(c, vec(s.cx, c.p[1] + .5, s.cz)), vx = c.v[0] * c.X[0] + c.v[2] * c.X[2], vz = c.v[0] * c.Z[0] + c.v[2] * c.Z[2];
      const flat = s.booth || s.bench, wide = A => !flat ? s.hx + .04 : s.hx * abs(A[0] * s.cs + A[2] * s.sn) + s.hz * abs(A[2] * s.cs - A[0] * s.sn) + .04;       // половина ширины вдоль оси машины
      const gx = abs(l[0]) - c.s.half[0] - wide(c.X) - max(0, sgn(l[0]) * vx * dt), gz = abs(l[2]) - c.s.half[2] - wide(c.Z) - max(0, sgn(l[2]) * vz * dt); if (gx > 0 || gz > 0) continue;
      const ax = sgn(l[0]) * vx, az = sgn(l[2]) * vz, nose = !flat ? gx > gz : ax > az, into = nose ? ax : az;       // будка и скамейка широкие: на скорости их край бывает уже сбоку от капота if (!press && into < (s.barrel ? BARREL.snap * .3 : s.booth ? BOOTH.tip * .6 : POST.snap * .6)) continue;
      const K = s.lamp ? POLES[s.pole] : s.booth ? BOOTH : s.picket ? PICKET : s.toilet ? TOILET : s.goods ? GOODS[s.goods] : s.bench ? BENCH : BARREL, p = (s.lamp ? posts : s.booth ? booths : s.bench ? benches : barrels).find(q => q.id === list[i]); if (!p || press && (p.press += dt) < K.press) continue;
      takeOut(p.id); p.down = true;
      if (s.booth && into < BOOTH.burst && topple(p, s, c, cars)) { if (c === me) smashed('booth'); hit(p, c, v); continue; }      // дальше её мнёт и толкает обычная физика
      const k = 1450 / c.s.mass * K.drag, side = (nose ? 0 : sgn(vx) * .15);
      if (s.light) {                           // лёгкое летит вперёд машины, вбок от неё и кувыркается
        const f = min(1, K.fast / max(v, .1)), o = (l[2] < 0 ? -1 : 1) * min(K.out, v * .2); p.rest = false;
        for (let j = 0; j < 3; j++) { p.pa[j] = p.a[j] - (j === 1 ? K.up[0] + v * f * K.up[1] : c.v[j] * f * K.low + c.Z[j] * o) * dt; p.pb[j] = p.b[j] - (j === 1 ? K.up[0] : c.v[j] * f * K.high + c.Z[j] * o) * dt; }
      } else if (s.lamp) { p.rest = false; for (let j = 0; j < 3; j++) { p.pa[j] = p.a[j] - (j === 1 ? K.up[0] + v * K.up[1] : c.v[j] * K.low) * dt; p.pb[j] = p.b[j] - (j === 1 ? 0 : c.v[j] * (K.high + side)) * dt; } }
      for (let j = 0; j < 3; j++) c.v[j] *= 1 - k;
      if (s.barrel) { p.fuse = 0; p.by = c; continue; }                                                        // вмятину и урон добавит взрыв
      if (v > 7) dent(c, -1, vec(nose ? sgn(l[0]) * c.s.half[0] : l[0], c.s.cy - .1, nose ? l[2] : sgn(l[2]) * c.s.half[2]), nose ? vec(-sgn(l[0]), 0, 0) : vec(0, 0, -sgn(l[2])), min(K.dent, v * .006));
      c.health = max(0, c.health - K.harm * min(1, v / 20)); if (c === me) smashed(nameOf(p)); hit(p, c, v);
    }
  }
}
function end(q, o, dt) {                       // один конец падающего столба: полёт и земля
  for (let j = 0; j < 3; j++) { const v = q[j] - o[j]; o[j] = q[j]; q[j] += v * .999 - (j === 1 ? CAR_G * dt * dt : 0); }
  const y = ground(q[0], q[2], q[1] + .5) + .13;
  if (q[1] < y) { q[1] = y; o[1] = y + (q[1] - o[1]) * .2; o[0] += (q[0] - o[0]) * .09; o[2] += (q[2] - o[2]) * .09; return true; }
  return false;
}
/* fall(столб) - конец грохнулся о землю */
export function stepPosts(dt, fall) {
  for (const p of posts) {
    if (p.rest) continue;
    const { a, b, pa, pb } = p, was = b[1] - pb[1], A = end(a, pa, dt), B = end(b, pb, dt), x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = hypot(x, y, z) || 1, e = (l - p.K.len) / l * .5;
    a[0] += x * e; a[1] += y * e; a[2] += z * e; b[0] -= x * e; b[1] -= y * e; b[2] -= z * e;
    if (B && was < -.02) fall(p);
    if (A && B && abs(a[0] - pa[0]) + abs(a[2] - pa[2]) + abs(b[0] - pb[0]) + abs(b[2] - pb[2]) < .002) p.rest = true;
  }
}
