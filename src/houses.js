/* Пятиэтажка серии 1-464 из мопедной игры (epistofan/mopeds_race, src/world/khrushchevka.js), переделанная под район:
   длина любая, дом собирается из панелей по 3 м, пять панелей - подъезд. Без three.js: грани отдаёт в put(углы, цвет, слой), слой 0 даёт тень, слой 1 - мелочь без тени */
import { cos, sin, max } from './math.js';

const BASE = .9, FLOOR = 2.7;                  // цоколь и этаж, м
export const WALLS = [0xc9c4b6, 0xb7c0c2, 0xd6c9a8, 0xc3b8a6];
export const houseTop = floors => BASE + FLOOR * floors;
const rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], mul = (c, k) => c.map(v => v * k);
const FRAME = [[.92, .92, .9], [.6, .47, .34]], RAILS = [[.66, .65, .62], [.42, .56, .7], [.5, .63, .48], [.74, .66, .5], [.62, .45, .4]];
const CONCRETE = [.66, .65, .62], SILL = [.55, .56, .58], PLINTH = [.47, .45, .43], ROOF = [.3, .3, .32], IRON = [.35, .36, .38], DOOR = [.45, .29, .19], DARK = [.3, .2, .14], CHIMNEY = [.6, .35, .28], LOGGIA = [.5, .62, .68], WHITE = [.9, .9, .88];

/* h: { x, z, hx, hz, a, low, floors, wall, seed, left, right }. Подъезды смотрят в +v (в осях дома), балконы в -v.
   only: 1 или -1 - видна только эта сторона, вторую не рисуем;
   low > 0 - дом над аркой, начинается с этой высоты; left, right - рисовать ли торцы; busy(x, z) - занято ли место у стены столбом или соседом */
export function panelHouse(h, put, busy) {
  const { x, z, hx, hz, a, low = 0, only = 0, floors, wall, left = true, right = true } = h, cs = cos(a), sn = sin(a), at = (u, y, v) => [x + u * cs - v * sn, y, z + u * sn + v * cs];
  let r = h.seed * 7919 % 2147483646 + 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, jit = (c, k) => mul(c, 1 + (rnd() - .5) * k);
  const panel = rgb(wall), seam = mul(panel, .72), top = houseTop(floors), n = max(1, Math.round(hx * 2 / 3)), w = hx * 2 / n, m = max(1, Math.round(hz * 2 / 3)), d = hz * 2 / m;
  const from = low ? Math.ceil((low - BASE) / FLOOR) : 0, foot = low || 0, y0 = f => BASE + f * FLOOR;       // нижний целый этаж
  /* прямоугольник на стене: side 1 - подъезды, -1 - балконы; out - насколько выступает */
  const face = (side, u0, u1, b, t, out, c, layer = 1) => { const v = side * (hz + out), [p, q] = side > 0 ? [u0, u1] : [u1, u0]; put([at(p, b, v), at(q, b, v), at(q, t, v), at(p, t, v)], c, layer); };
  const gable = (side, v0, v1, b, t, out, c, layer = 1) => { const u = side * (hx + out), [p, q] = side > 0 ? [v1, v0] : [v0, v1]; put([at(u, b, p), at(u, b, q), at(u, t, q), at(u, t, p)], c, layer); };
  /* ящик в осях дома; дно рисуется, если его видно снизу */
  const box = (u0, u1, b, t, v0, v1, c, layer = 0, bottom = false) => {
    put([at(u0, b, v1), at(u1, b, v1), at(u1, t, v1), at(u0, t, v1)], c, layer); put([at(u1, b, v0), at(u0, b, v0), at(u0, t, v0), at(u1, t, v0)], c, layer);
    put([at(u1, b, v1), at(u1, b, v0), at(u1, t, v0), at(u1, t, v1)], c, layer); put([at(u0, b, v0), at(u0, b, v1), at(u0, t, v1), at(u0, t, v0)], c, layer);
    put([at(u0, t, v1), at(u1, t, v1), at(u1, t, v0), at(u0, t, v0)], c, layer); if (bottom) put([at(u0, b, v0), at(u1, b, v0), at(u1, b, v1), at(u0, b, v1)], c, layer);
  };
  const glass = () => { const g = rnd(); return g < .16 ? [.62, .54, .44] : mul([.22, .29, .37], .8 + g * .4); };
  const window = (side, u, y, W, H) => {
    const fr = FRAME[rnd() < .6 ? 0 : 1], q = W / 2; face(side, u - q, u + q, y, y + H, .03, fr); face(side, u - q + .09, u + q - .09, y + .09, y + H - .09, .05, glass());
    face(side, u - .04, u + .04, y + .09, y + H - .09, .07, fr); face(side, u - q + .09, u, y + H * .68 - .03, y + H * .68 + .03, .07, fr); face(side, u - q - .06, u + q + .06, y - .06, y, .1, SILL);
  };
  const taken = (side, u, half, out) => [-half, 0, half].some(k => busy(...at(u + k, 0, side * (hz + out)).filter((_, i) => i !== 1)));
  const balcony = (u, y) => {
    const B = 1.35, v = -hz, o = v - 1.1, rail = RAILS[rnd() * RAILS.length | 0];
    box(u - B, u + B, y - .15, y + 1, o, v, rail, 0, true);
    if (rnd() < .35) { box(u - B, u + B, y + 1, y + 2.45, o + .04, v, LOGGIA); box(u - B, u + B, y + 2.45, y + 2.55, o, v, WHITE); for (const k of [-.9, 0, .9]) face(-1, u + k - .04, u + k + .04, y + 1, y + 2.45, 1.09, WHITE); }
    else { window(-1, u + .45, y + .85, 1.1, 1.45); face(-1, u - 1.05, u - .25, y + .05, y + 2.25, .03, WHITE); face(-1, u - .97, u - .33, y + 1.1, y + 2.17, .05, [.2, .26, .33]); }
  };

  /* ---- стены ---- */
  for (const s of [1, -1]) {
    if (only === -s) continue;
    if (low) face(s, -hx, hx, low, y0(from), 0, seam, 0); else face(s, -hx, hx, 0, BASE, .06, PLINTH, 0);
    for (let f = from; f < floors; f++) for (let i = 0; i < n; i++) face(s, -hx + i * w, -hx + (i + 1) * w, y0(f), y0(f + 1), 0, jit(panel, .08), 0);
    for (let f = from + 1; f < floors; f++) face(s, -hx, hx, y0(f) - .05, y0(f) + .05, .02, seam);
    for (let i = 1; i < n; i++) face(s, -hx + i * w - .05, -hx + i * w + .05, y0(from), top, .02, seam);
    face(s, -hx, hx, top, top + .5, 0, mul(panel, .94), 0); face(-s, -hx, hx, top, top + .5, -hz * 2 + .25, mul(panel, .8), 0);
  }
  for (const [s, on] of [[1, right], [-1, left]]) {
    if (!on) continue;
    if (low) gable(s, -hz, hz, low, y0(from), 0, seam, 0); else gable(s, -hz, hz, 0, BASE, .06, PLINTH, 0);
    for (let f = from; f < floors; f++) for (let i = 0; i < m; i++) gable(s, -hz + i * d, -hz + (i + 1) * d, y0(f), y0(f + 1), 0, jit(panel, .08), 0);
    for (let f = from + 1; f < floors; f++) gable(s, -hz, hz, y0(f) - .05, y0(f) + .05, .02, seam);
    for (let i = 1; i < m; i++) gable(s, -hz + i * d - .05, -hz + i * d + .05, y0(from), top, .02, seam);
    gable(s, -hz, hz, top, top + .5, 0, mul(panel, .94), 0); gable(-s, -hz, hz, top, top + .5, -hx * 2 + .25, mul(panel, .8), 0);
  }
  if (low) put([at(-hx, foot, -hz), at(hx, foot, -hz), at(hx, foot, hz), at(-hx, foot, hz)], CONCRETE, 0);     // потолок арки

  /* ---- окна, подъезды, балконы ---- */
  const front = only >= 0, rear = only <= 0;
  for (let i = 0; i < n; i++) {
    const u = -hx + (i + .5) * w, k = i - i % 5 + 5 <= n ? i % 5 : 0, W = Math.min(1.5, w - .7);               // k: 2 - лестница, 1 и 3 - балконы, лишние панели просто с окнами
    if (front && k === 2 && !low) {
      for (let f = 0; f < floors - 1; f++) window(1, u, y0(f) + 2.25, 1.2, 1.2);
      face(1, u - .72, u + .72, .2, 2.48, .08, DARK); face(1, u - .6, u + .6, .2, 2.4, .1, DOOR); face(1, u - .02, u + .02, .2, 2.4, .12, DARK); face(1, u - .25, u + .25, 2.86, 3.08, .05, [.16, .32, .62]);
      if (!taken(1, u, 1.5, .9)) { box(u - 1.3, u + 1.3, 0, .2, hz, hz + .35, CONCRETE); box(u - 1.5, u + 1.5, 2.6, 2.78, hz, hz + 1.3, CONCRETE, 0, true); }                                  // крыльцо мельче, чем в мопедах: оно не твёрдое
    } else if (front) for (let f = from; f < floors; f++) window(1, u, y0(f) + .85, W, 1.45);
    if (!rear) continue;
    const out = (k === 1 || k === 3) && !low && !taken(-1, u, 1.35, .9);
    for (let f = from; f < floors; f++) if (out && f) balcony(u, y0(f)); else window(-1, u, y0(f) + .85, k === 2 ? 1.1 : W, k === 2 ? 1.3 : 1.45);
  }

  /* ---- крыша ---- */
  put([at(-hx, top, hz), at(hx, top, hz), at(hx, top, -hz), at(-hx, top, -hz)], ROOF, 0);
  if (hz < 4) return;
  for (let i = 0; i + 5 <= n; i += 5) {
    const u = -hx + (i + 2.5) * w; box(u - 1.2, u + 1.2, top, top + 2.1, -1.2, 1.2, mul(panel, .88)); box(u - 1.3, u + 1.3, top + 2.1, top + 2.2, -1.3, 1.3, IRON);
    box(u - 4.5, u - 3.7, top, top + 1.1, -3.6, -2.8, CHIMNEY); box(u + 3.7, u + 4.5, top, top + 1.1, 2.8, 3.6, CHIMNEY);
    if (rnd() < .6) { const e = u - 3 + rnd() * 1.5, v = 1.8 + rnd() * 2; box(e - .04, e + .04, top, top + 3.2, v - .04, v + .04, IRON, 1); box(e - .9, e + .9, top + 2.6, top + 2.67, v - .03, v + .03, IRON, 1); box(e - .6, e + .6, top + 2.95, top + 3.02, v - .03, v + .03, IRON, 1); }
  }
}
