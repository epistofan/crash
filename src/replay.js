/* Повтор лучшей аварии: пишем последние секунды заезда в кольцо и оставляем отрезок вокруг самого сильного удара. Без three.js.
   Кадры лежат в заранее выделенных массивах; запись раз в REPLAY.every шагов физики */
import { REPLAY as R, PEDS, BOOTH, DT } from './config.js';
import { mix, min, max } from './math.js';
import { PARKED } from './parked.js';
import { AWAY } from './crumple.js';

const CARS = 7 + PARKED.length + BOOTH.most, DOLLS = PEDS.dolls, JUNK = 34, CAR = 280, PED = 6, DOLL = 46, BIT = 7, FRAME = 1 + CARS * CAR + PEDS.count * PED + 1 + DOLLS * DOLL + 1 + JUNK * BIT, RATE = 1 / DT / R.every, SIZE = Math.ceil((R.before + R.after) * RATE);
const tape = () => ({ a: new Float32Array(FRAME * SIZE), refs: new Array(SIZE * JUNK).fill(null), n: 0, head: 0, hits: [], at: 0, score: 0 });        // head - сколько кадров записано за всё время, n - сколько из них цело
let live = tape(), best = tape(), left = 0, beat = 0, pending = 0;
export const replay = { on: false, t: 0, has: false };
export function clearReplay() { for (const s of [live, best]) { s.n = s.head = s.score = 0; s.hits.length = 0; s.refs.fill(null); } left = pending = beat = 0; replay.has = replay.on = false; }
function keep() { const s = live; live = best; best = s; best.score = pending; pending = left = 0; live.n = live.head = 0; live.hits.length = 0; replay.has = true; }
/* авария с оценкой score; если она сильнее лучшей, через R.after секунд отрезок сохранится */
export function noteCrash(score) { if (score < R.least || score <= max(best.score * (replay.has ? 1 : 0), pending)) return; pending = score; left = R.after * RATE | 0; live.at = live.head; }
/* что показать заново: искры и звук */
export function noteHit(e) { if (live.hits.length < 400) live.hits.push({ n: live.head, at: [...e.at], v: [...e.v], bang: e.bang, paint: e.paint, boom: !!e.boom }); }
export function record(g, junk) {
  if (beat++ % R.every) return;
  const { a, refs } = live, i = live.head % SIZE; let o = i * FRAME; a[o++] = g.cars.length;
  for (let k = 0; k < CARS; k++) {
    const c = g.cars[k]; if (!c) { o += CAR; continue; }
    a.set(c.p, o); a.set(c.q, o + 3); a.set(c.d, o + 7); a.set(c.susp, o + 259); a.set(c.spin, o + 263); a.set(c.toe, o + 267); a.set(c.v, o + 271); a[o + 274] = c.broken; a[o + 275] = c.loose; a[o + 276] = c.steer; a[o + 277] = c.bent || c.soft ? 1 : 0; a[o + 278] = c.health; a[o + 279] = c.braking ? 1 : 0; o += CAR;
  }
  let n = 0; const dolls = o + PEDS.count * PED;
  for (let k = 0; k < PEDS.count; k++, o += PED) {
    const p = g.peds[k]; a[o] = p.state === 'walk' ? 1 : p.state === 'doll' && n < DOLLS ? 2 : 0; a[o + 1] = p.x; a[o + 2] = p.z; a[o + 3] = p.a; a[o + 4] = p.ph; a[o + 5] = p.t;
    if (a[o] === 2) { const d = dolls + 1 + n++ * DOLL; a[d] = k; a.set(p.doll.p, d + 1); }
  }
  a[dolls] = n; o = dolls + 1 + DOLLS * DOLL; const m = a[o++] = min(JUNK, junk.length);
  for (let k = 0; k < JUNK; k++, o += BIT) { const j = k < m ? junk[k] : null; refs[i * JUNK + k] = j; if (j) { a[o] = j.p.x; a[o + 1] = j.p.y; a[o + 2] = j.p.z; a[o + 3] = j.q.x; a[o + 4] = j.q.y; a[o + 5] = j.q.z; a[o + 6] = j.q.w; } }
  live.head++; live.n = min(SIZE, live.n + 1); if (left > 0 && --left === 0) keep();
}
export function endRecord() { if (pending && live.n > 2) keep(); }                                          // заезд кончился раньше, чем дописали
const puppets = Array.from({ length: DOLLS }, () => ({ p: new Float64Array(45), q: new Float64Array(45) }));
export function startReplay() { replay.on = replay.has; replay.t = 0; replay.shown = 0; }
export const replayLength = () => (best.n - 2) / RATE;
export const hitTime = () => (best.at - (best.head - best.n)) / RATE;                                        // когда в отрезке сам удар
/* поставить мир в момент replay.t; возвращает долю между кадрами. onHit(удар) зовётся, когда проигрывание его проходит */
export function showReplay(g, junk, onHit) {
  const { a, refs } = best, first = best.head - best.n, f = min(replay.t * RATE, best.n - 1.001), i0 = first + (f | 0), k = f - (f | 0), A = i0 % SIZE, B = (i0 + 1) % SIZE; let o = A * FRAME + 1, q = B * FRAME + 1;
  const cars = min(g.cars.length, a[o - 1]);
  for (let n = 0; n < cars; n++, o += CAR, q += CAR) {
    const c = g.cars[n]; for (let j = 0; j < 3; j++) { c.pp[j] = a[o + j]; c.p[j] = a[q + j]; c.v[j] = a[q + 271 + j]; } for (let j = 0; j < 4; j++) { c.pq[j] = a[o + 3 + j]; c.q[j] = a[q + 3 + j]; c.susp[j] = a[q + 259 + j]; c.spin[j] = mix(a[o + 263 + j], a[q + 263 + j], k); c.toe[j] = a[q + 267 + j]; }
    for (let j = 0; j < 252; j++) { c.pd[j] = a[o + 7 + j]; c.d[j] = a[q + 7 + j]; } c.broken = a[o + 274]; c.loose = a[o + 275]; c.steer = a[q + 276]; c.bent = a[q + 277] > 0; c.health = a[q + 278]; c.braking = a[q + 279] > 0; c.soft = false; c.dirty = true; c.settle = 0; c.fixing = 0;
  }
  for (let n = cars; n < g.cars.length; n++) if (g.cars[n].prop) g.cars[n].p[1] = g.cars[n].pp[1] = AWAY;       // эту будку ещё не свалили
  o = A * FRAME + 1 + CARS * CAR; q = B * FRAME + 1 + CARS * CAR; const da = o + PEDS.count * PED, db = q + PEDS.count * PED;
  for (let n = 0; n < PEDS.count; n++, o += PED, q += PED) { const p = g.peds[n], near = a[q] === a[o]; p.state = a[o] === 1 ? 'walk' : 'gone'; p.doll = null; p.x = near ? mix(a[o + 1], a[q + 1], k) : a[o + 1]; p.z = near ? mix(a[o + 2], a[q + 2], k) : a[o + 2]; p.a = a[o + 3]; p.ph = a[o + 4]; p.t = a[o + 5]; }
  for (let n = 0; n < a[da]; n++) {            // тело в следующем кадре могло лежать под другим номером
    const x = da + 1 + n * DOLL, id = a[x], d = puppets[n], p = g.peds[id]; let y = x; for (let m = 0; m < a[db]; m++) if (a[db + 1 + m * DOLL] === id) y = db + 1 + m * DOLL;
    for (let j = 0; j < 45; j++) { d.q[j] = a[x + 1 + j]; d.p[j] = a[y + 1 + j]; } p.state = 'doll'; p.doll = d;
  }
  o = da + 1 + DOLLS * DOLL + 1; for (const j of junk) j.o.visible = false;
  for (let n = 0; n < a[o - 1]; n++) {
    const j = refs[A * JUNK + n]; if (!j) continue; const x = o + n * BIT; let y = x; for (let m = 0; m < JUNK; m++) if (refs[B * JUNK + m] === j) y = B * FRAME + (o - A * FRAME) + m * BIT;
    j.o.visible = true; j.p.set(mix(a[x], a[y], k), mix(a[x + 1], a[y + 1], k), mix(a[x + 2], a[y + 2], k)); j.q.set(a[y + 3], a[y + 4], a[y + 5], a[y + 6]);
  }
  for (; replay.shown < best.hits.length && best.hits[replay.shown].n <= i0; replay.shown++) if (best.hits[replay.shown].n >= first) onHit(best.hits[replay.shown]);
  return k;
}
