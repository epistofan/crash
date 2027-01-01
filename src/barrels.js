/* Бочки с горючим: взрываются от удара машиной или от соседнего взрыва. Волна мнёт и подбрасывает машины, валит зомби, фонари, будки и скамейки. Без three.js.
   Удар по бочке ловит snapPosts в posts.js, здесь фитиль и сама волна */
import { BARREL as B, POST } from './config.js';
import { hypot, max, min, sgn, abs } from './math.js';
import { vec } from './vec.js';
import { solids, takeOut, clearPart } from './world.js';
import { pose, push, toLocal, turnIn } from './contacts.js';
import { dent } from './lattice.js';
import { posts, booths, benches, barrels, nameOf } from './posts.js';
import { blastPeds } from './peds.js';
import { race, smashed } from './rules.js';

const WAVE = { v: [0, 0, 0] };                 // волна вместо машины там, где ждут того, кто снёс
/* сила волны в точке: 1 вплотную, 0 на краю или за стеной; направление остаётся в WAVE.v */
function reach(s, x, z, near = 0) {
  const dx = x - s.cx, dz = z - s.cz, d = hypot(dx, dz), k = 1 - max(0, d - near) / B.radius; if (k <= 0 || clearPart(s.cx, 1, s.cz, x, 1, z) < .97) return 0;
  WAVE.v[0] = dx / (d || 1); WAVE.v[1] = 0; WAVE.v[2] = dz / (d || 1); return k;
}
function shove(c, s, k, by) {                  // машину качнуло от взрыва: толчок, вмятина, урон
  const [x, , z] = WAVE.v; pose(c); c.sim = true; c.idle = 0; c.root = null;
  const m = c.s.mass * min(1, 1650 / c.s.mass) * k, l = turnIn(c, vec(x, 0, z)), nose = abs(l[0]) * c.s.half[2] > abs(l[2]) * c.s.half[0];
  push(c, vec(c.G[0] - x * B.lever, c.G[1], c.G[2] - z * B.lever), vec(x * B.push * m, B.lift * m, z * B.push * m));
  const at = toLocal(c, vec(s.cx, c.p[1] + c.s.cy, s.cz)), hx = c.s.half[0], hz = c.s.half[2];                    // ближняя к бочке точка борта
  dent(c, -1, vec(nose ? -sgn(l[0]) * hx : max(-hx, min(hx, at[0])), c.s.cy - .1, nose ? max(-hz, min(hz, at[2])) : -sgn(l[2]) * hz), nose ? vec(sgn(l[0]), 0, 0) : vec(0, 0, sgn(l[2])), B.dent * k);
  c.health = max(0, c.health - (!c.pers ? B.harm.me : by && !by.pers ? B.harm.foe : B.harm.own) * k);
  if (c.pers && by && by !== c) { c.by = by; c.byT = race.clock; }                                               // добил бочкой - засчитан тому, кто её взорвал
}
function blow(b, g, dt, on) {
  const s = solids[b.id], by = b.by, mine = by === g.me; if (!b.down) { takeOut(b.id); b.down = true; } if (mine) smashed('barrel');
  for (const c of g.cars) if (c.p[1] < 3 && c.p[1] > -10) { const k = reach(s, c.p[0], c.p[2], B.near); if (k > 0) shove(c, s, k, by); }
  blastPeds(g.peds, p => { const k = reach(s, p.x, p.z); if (k > 0) for (let i = 0; i < 3; i += 2) WAVE.v[i] *= B.fling * (.5 + .5 * k); return k > 0 ? WAVE : null; }, dt, (p, v) => on.splat(p, by, v));
  for (const o of barrels) if (!o.down && o.fuse < 0) { const q = solids[o.id], k = reach(s, q.cx, q.cz); if (k > 0) { o.fuse = B.fuse[0] + (1 - k) * (B.fuse[1] - B.fuse[0]); o.by = by; } }
  for (const p of posts) if (!p.down && reach(s, p.a[0], p.a[2]) > 1 - B.fell) {
    takeOut(p.id); p.down = true; p.rest = false; for (let j = 0; j < 3; j++) { p.pa[j] = p.a[j] - WAVE.v[j] * 2 * dt; p.pb[j] = p.b[j] - WAVE.v[j] * 4 * dt; } WAVE.v[0] *= 5; WAVE.v[2] *= 5; if (mine) smashed(nameOf(p)); on.snapped(p, WAVE, POST.snap);
  }
  for (const p of [...booths, ...benches]) if (!p.down && reach(s, solids[p.id].cx, solids[p.id].cz) > 1 - B.fell) { takeOut(p.id); p.down = true; WAVE.v[0] *= 7; WAVE.v[2] *= 7; if (mine) smashed(nameOf(p)); on.snapped(p, WAVE, 7); }
  on.bang(b, by);
}
/* раз в шаг, до физики */
export function stepBarrels(g, dt, on) { for (const b of barrels) if (b.fuse >= 0 && (b.fuse -= dt) <= 0) { b.fuse = -1; blow(b, g, dt, on); } }
