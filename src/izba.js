/* Сельские дома: изба и сельмаг.
   Изба: сруб или обшивка доской, двускатная крыша фронтоном к улице, окна с наличниками, сени с крыльцом, поленница. Без three.js.
   Оси: u вдоль фасада, y вверх, v к улице; всё в пределах 7×5,8 м. Слои: 0 - стены и крыша, дают тень; 1 - окна и доски; 2 - мелочь, видна только вблизи.
   Сени стоят справа или слева, число окон, ставни, антенна и оттенок у каждого дома свои */
const rgb = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], tone = (c, k) => c.map(v => Math.min(1, v * k)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const HUT = [0x9fc0cf, 0xd9c56a, 0x7ea27a, 0x9a7650, 0x8f8a80, 0xc98a62].map(rgb), ROOF = [0x85888a, 0x84382c, 0x4f5e6b, 0x6d5c47].map(rgb), LOG = [0, 0, 0, 1, 1, 0];     // цвета стен по порядку HUTS в kinds.js; бурая и серая - бревенчатые
const TRIM = [0xece6d6, 0xe6e2d8, 0xdfe6ea].map(rgb), SHUT = [0x3f6f96, 0x4f7a52, 0x8a4a34, 0xb9bfb8].map(rgb), WOOD = rgb(0x7d6549), OLD = rgb(0x6b5f52), CUT = rgb(0xc7a272), BARK = rgb(0x5a4634), STONE = rgb(0x8b867c), GLASS = rgb(0x26364a), LACE = rgb(0xcfcdc4), DOOR = rgb(0x5f4630), BRICK = rgb(0x8f5142), SOOT = rgb(0x35302c), IRON = rgb(0x6f7478);

/* кисти дома: ящик и грань; m = -1 отражает дом слева направо */
function pens(b, m) {
  const box = (u, y, v, w, h, d, c, l = 0) => b.box(u * m, y, v, w, h, d, c, l);
  /* грань с подсказкой, куда она смотрит: порядок углов подбирается сам, в том числе у отражённого дома */
  const face = (pts, out, c, l = 0) => { const p = pts.map(([u, y, v]) => [u * m, y, v]), [A, B, C] = p, e = B.map((q, i) => q - A[i]), f = C.map((q, i) => q - A[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * out[0] * m + n[1] * out[1] + n[2] * out[2] < 0) p.reverse(); b.put(p.map(q => b.at(...q)), c, l); };
  return { box, face };
}
export function izba(b, k, rnd) {
  const kind = k % 6, log = LOG[kind], m = rnd() < .5 ? 1 : -1, wall = tone(HUT[kind], .93 + rnd() * .12), slate = (k / 6 | 0) === 0, roof = tone(ROOF[k / 6 | 0] || ROOF[0], .92 + rnd() * .14), trim = TRIM[rnd() * 3 | 0], shut = SHUT[rnd() * 4 | 0], plank = log ? tone(OLD, .95 + rnd() * .2) : mix(wall, OLD, .3);
  const { box, face } = pens(b, m);
  const UL = -3.3, UR = 1.6, U = (UL + UR) / 2, HW = (UR - UL) / 2, V = 2.8, Y0 = .42, Y1 = 2.95 + rnd() * .2, RISE = 1.9 + rnd() * .35, TOP = Y1 + RISE, up = s => RISE / HW * s;                       // up - на сколько скат ниже конька в s метрах от него

  /* ---- изба: цоколь, стены, фронтоны ---- */
  box(U, Y0 / 2, 0, HW * 2 + .14, Y0, V * 2 + .14, STONE); box(U, (Y0 + Y1) / 2, 0, HW * 2, Y1 - Y0, V * 2, log ? tone(wall, .62) : wall);
  for (const s of [-1, 1]) face([[UL, Y1, s * V], [UR, Y1, s * V], [U, TOP, s * V]], [0, 0, s], plank);
  if (log) {                                   // венцы выпуклые, торцы брёвен торчат на углах через один
    const n = 9, h = (Y1 - Y0) / n, r = .085;
    for (let i = 0; i < n; i++) {
      const y = Y0 + i * h, c = tone(wall, .88 + rnd() * .22);
      for (const s of [-1, 1]) {
        const v = s * V, w = s * (V + r), u = s > 0 ? UR : UL, q = u + s * r; for (const [ya, oa, yb, ob] of [[y, 0, y + h / 2, 1], [y + h / 2, 1, y + h, 0]]) { const t = ya > y ? 1 : -1; face([[UL, ya, oa ? w : v], [UR, ya, oa ? w : v], [UR, yb, ob ? w : v], [UL, yb, ob ? w : v]], [0, t * .3, s], c, 2); face([[oa ? q : u, ya, -V], [oa ? q : u, ya, V], [ob ? q : u, yb, V], [ob ? q : u, yb, -V]], [s, t * .3, 0], c, 2); }
        for (const e of [-1, 1]) if (i & 1) box(e > 0 ? UR : UL, y + h / 2, s * (V + .12), .23, h * .84, .3, tone(CUT, .72 + rnd() * .2), 2); else if (i < n - 1) box((e > 0 ? UR : UL) + e * .12, y + h / 2, s * V, .3, h * .84, .23, tone(CUT, .72 + rnd() * .2), 2);
      }
    }
    box(U, .3, V + .17, HW * 2, .5, .3, WOOD, 1);                                                              // завалинка
  } else {                                     // обшивка: швы досок и белые углы
    const dark = tone(wall, .74); for (let y = Y0 + .24; y < Y1 - .1; y += .24) for (const s of [-1, 1]) { const v = s * (V + .012), u = s > 0 ? UR + .012 : UL - .012; face([[UL, y, v], [UR, y, v], [UR, y + .03, v], [UL, y + .03, v]], [0, 0, s], dark, 2); face([[u, y, -V], [u, y, V], [u, y + .03, V], [u, y + .03, -V]], [s, 0, 0], dark, 2); }
    for (const u of [UL, UR]) for (const s of [-1, 1]) box(u, (Y0 + Y1) / 2 - .08, s * V, .2, Y1 - Y0 - .16, .2, trim, 1);
  }
  for (const s of [-1, 1]) {                   // фронтон: доски стоймя, карниз, чердачное окошко
    for (let u = UL + .3; u < UR; u += .3) { const y = TOP - up(Math.abs(u - U)) - .04, v = s * (V + .012); if (y > Y1 + .1) face([[u, Y1, v], [u + .035, Y1, v], [u + .035, y, v], [u, y, v]], [0, 0, s], tone(plank, .7), 2); }
    box(U, Y1 - .03, s * (V + .05), HW * 2 - .1, .16, .16, trim, 1); if (s < 0) continue; box(U, Y1 + .78, V + .03, .8, .78, .1, trim, 1); box(U, Y1 + .78, V + .06, .54, .52, .1, GLASS, 1); box(U, Y1 + .78, V + .08, .05, .52, .1, trim, 2); box(U, Y1 + .78, V + .08, .54, .05, .1, trim, 2);
  }

  /* ---- крыша: два ската со свесами, причелины, конёк ---- */
  const E = HW + .42, VF = V + .5, T = .09, ey = TOP - up(E);
  for (const s of [-1, 1]) {
    const e = U + s * E, out = [s * RISE, HW, 0], P = (q, y, v) => [U + s * E * q, TOP - up(E * q) + T + y, v]; face([P(0, 0, VF), P(1, 0, VF), P(1, 0, -VF), P(0, 0, -VF)], out, roof);
    face([[U, TOP, VF], [e, ey, VF], [e, ey, -VF], [U, TOP, -VF]], [-out[0], -out[1], 0], tone(WOOD, .7), 1); face([[e, ey, VF], [e, ey + T, VF], [e, ey + T, -VF], [e, ey, -VF]], [s, 0, 0], tone(roof, .7), 1);
    for (const f of [-1, 1]) { const v = f * (VF + .02); face([[U, TOP + T + .02, v], [e, ey + T + .02, v], [e, ey - .16, v], [U, TOP - .16, v]], [0, 0, f], trim, 1); face([[U, TOP - .16, v - f * .05], [e, ey - .16, v - f * .05], [e, ey + T, v - f * .05], [U, TOP + T, v - f * .05]], [0, 0, -f], tone(trim, .7), 1); }
    const step = slate ? .3 : .62, wide = slate ? .14 : .05, rib = tone(roof, slate ? .84 : .72); for (let v = -VF + step / 2; v < VF - wide; v += step) face([P(0, .014, v), P(1, .014, v), P(1, .014, v + wide), P(0, .014, v + wide)], out, rib, 2);        // волна шифера или фальцы железа
    if (slate) { for (const q of [.36, .7]) face([P(q, .02, VF), P(q + .02, .02, VF), P(q + .02, .02, -VF), P(q, .02, -VF)], out, tone(roof, .6), 2); if (rnd() < .5) { const v = -1.8 + rnd() * 2.4, q = rnd() < .5 ? .02 : .38; face([P(q, .024, v), P(q + .32, .024, v), P(q + .32, .024, v + 1.05), P(q, .024, v + 1.05)], out, tone(roof, 1.2), 2); } }
  }
  box(U, TOP + T + .02, 0, .26, .1, VF * 2 + .04, tone(roof, .75), 1);
  { const u = U + .62, y = TOP + .62; box(u, (y + Y1 + .6) / 2, -.7, .56, y - Y1 - .6, .56, BRICK); box(u, y - .12, -.7, .7, .16, .7, tone(BRICK, .85), 1); box(u, y + .03, -.7, .4, .08, .4, SOOT, 1); }

  /* ---- окна: наличник, козырёк, переплёт, занавески, ставни. s - вдоль стены, o - наружу ---- */
  const side = { front: (s, y, o, w, h, d, c, l) => box(U + s, y, V + o, w, h, d, c, l), back: (s, y, o, w, h, d, c, l) => box(U + s, y, -V - o, w, h, d, c, l), end: (s, y, o, w, h, d, c, l) => box(UL - o, y, s, d, h, w, c, l) }, pad = log ? .06 : 0;
  const pane = (at, s, y, w, h, wings, fancy) => {
    const p = side[at]; p(s, y, .03 + pad, w + .26, h + .24, .1, trim, 1); p(s, y, .05 + pad, w, h, .1, GLASS, 1); p(s, y - h / 2 - .15, .09 + pad, w + .4, .07, .2, trim, 1); p(s, y + h / 2 + .16, .08 + pad, w + .44, .1, .2, trim, 1);
    p(s, y + h * .18, .07 + pad, w, .05, .1, trim, 2); p(s, y - h * .16, .07 + pad, .05, h * .68, .1, trim, 2); for (const q of [-1, 1]) p(s + q * w * .36, y, .054 + pad, w * .24, h, .1, LACE, 2);
    if (fancy) { const v = V + .1 + pad, y0 = y + h / 2 + .2; face([[U + s - w / 2 - .18, y0, v], [U + s + w / 2 + .18, y0, v], [U + s, y0 + .26, v]], [0, 0, 1], trim, 1); }
    if (wings) for (const q of [-1, 1]) { const c = s + q * (w / 2 + .32); p(c, y, .03 + pad, .36, h + .06, .08, shut, 1); for (const r of [-1, 1]) p(c, y + r * h * .25, .05 + pad, .24, h * .36, .08, tone(shut, .8), 2); }
  };
  const two = rnd() < .5, y = 1.72, wings = rnd() < .7; for (const s of two ? [-1.12, 1.12] : [-1.55, 0, 1.55]) pane('front', s, y, two ? .86 : .78, 1.16, two && wings, true); for (const s of [-1.25, 1.25]) pane('end', s, y, .82, 1.12, wings && !two, false); pane('back', -.6, y, .8, 1.05, false, false);

  /* ---- сени под односкатной крышей, крыльцо, поленница за сенями ---- */
  const A = 3.42, yi = 2.72, yo = 2.24, F = 1.3, R = -1.75, sen = u => yi + (yo - yi) * (u - UR) / (A - UR), body = tone(plank, .95);
  for (const [v, s] of [[F, 1], [R, -1]]) face([[UR, .1, v], [A, .1, v], [A, yo, v], [UR, yi, v]], [0, 0, s], body); face([[A, .1, R], [A, .1, F], [A, yo, F], [A, yo, R]], [1, 0, 0], body);
  for (let u = UR + .24; u < A; u += .26) for (const [v, s] of [[F, 1], [R, -1]]) face([[u, .1, v + s * .012], [u + .03, .1, v + s * .012], [u + .03, sen(u), v + s * .012], [u, sen(u), v + s * .012]], [0, 0, s], tone(body, .68), 2); for (let v = R + .24; v < F; v += .26) face([[A + .012, .1, v], [A + .012, .1, v + .03], [A + .012, yo, v + .03], [A + .012, yo, v]], [1, 0, 0], tone(body, .68), 2);
  { const a = A + .26, ya = sen(a), v0 = -2.85, v1 = 2.72, t = .07, n = [yi - yo, A - UR, 0]; face([[UR, yi + t, v0], [a, ya + t, v0], [a, ya + t, v1], [UR, yi + t, v1]], n, tone(roof, .95)); face([[UR, yi, v0], [a, ya, v0], [a, ya, v1], [UR, yi, v1]], [-n[0], -n[1], 0], tone(WOOD, .7), 1); for (const [v, s] of [[v0, -1], [v1, 1]]) face([[UR, yi - .06, v], [a, ya - .06, v], [a, ya + t, v], [UR, yi + t, v]], [0, 0, s], trim, 1); face([[a, ya - .06, v0], [a, ya - .06, v1], [a, ya + t, v1], [a, ya + t, v0]], [1, 0, 0], tone(roof, .7), 1);
    for (let v = v0 + .3; v < v1; v += slate ? .3 : .62) face([[UR, yi + t + .012, v], [a, ya + t + .012, v], [a, ya + t + .012, v + (slate ? .14 : .05)], [UR, yi + t + .012, v + (slate ? .14 : .05)]], n, tone(roof, .8), 2); }
  const D = 2.46; box(D, 1.32, F + .03, 1.06, 2.06, .08, trim, 1); box(D, 1.28, F + .05, .84, 1.92, .1, DOOR, 1); for (const q of [-.21, .21]) box(D + q, 1.3, F + .07, .3, 1.6, .1, tone(DOOR, 1.25), 2); box(D - .33, 1.25, F + .13, .05, .16, .06, IRON, 2); box(A + .03, 1.6, -.2, .1, .62, .62, trim, 1); box(A + .05, 1.6, -.2, .1, .44, .44, GLASS, 1);
  box((UR + A) / 2, .17, 1.9, A - UR, .34, 1.2, WOOD); box(D, .09, 2.64, 1.1, .18, .3, tone(WOOD, .85), 1); for (let u = UR + .2; u < A; u += .24) box(u, .345, 1.9, .02, .01, 1.2, tone(WOOD, .55), 2);
  for (const u of [UR + .14, A - .07]) box(u, (.34 + sen(u)) / 2, 2.44, .11, sen(u) - .34, .11, trim, 1); for (const h of [.62, 1.1]) box(A - .07, h, 1.87, .06, .07, 1.1, trim, 1); for (let v = 1.5; v < 2.4; v += .2) box(A - .07, .86, v, .04, .46, .06, trim, 2);
  box(2.45, .62, -2.32, 1.5, 1.24, .9, tone(BARK, .8)); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const u = 1.82 + i * .21, h = .12 + j * .2, r = .08 + rnd() * .02; face([[u - r, h - r, -2.785], [u + r, h - r, -2.785], [u + r, h + r, -2.785], [u - r, h + r, -2.785]], [0, 0, -1], tone(CUT, .75 + rnd() * .35), 2); }

  if (rnd() < .45) { const u = U - .5, h = TOP + 1.5; box(u, (h + Y1) / 2, -V - .08, .05, h - Y1, .05, IRON, 1); box(u, h - .1, -V - .08, .04, .04, 1.1, IRON, 2); for (let i = 0; i < 5; i++) box(u, h - .1, -V - .58 + i * .25, .8 - i * .1, .03, .03, IRON, 2); }           // антенна
}

/* Сельмаг: побелённый кирпич, конёк вдоль улицы, две витрины с решётками, крыльцо под навесом (вывеска на нём - в kinds.js), сзади склад с ящиками. 8,8×6 м и крыльцо до v = 4,45 */
const LIME = rgb(0xe9e4d8), PLINTH = rgb(0x6d7f8a), BLUE = rgb(0x3a668c), SLATE = rgb(0x85888a), CEMENT = rgb(0x9c968a), GOODS = [0xb8402f, 0xd9a83a, 0x4f7f52, 0xd8d3c4, 0x3f6f96].map(rgb);
export function selmag(b, k, rnd) {
  const { box, face } = pens(b, 1), W = 4.4, V = 3, Y0 = .5, Y1 = 3.3, RISE = 1.75, TOP = Y1 + RISE, EU = W + .4, EV = V + .5, T = .1, drop = s => RISE / V * s, ey = TOP - drop(EV);
  box(0, Y0 / 2, 0, W * 2 + .16, Y0, V * 2 + .16, PLINTH); box(0, (Y0 + Y1) / 2, 0, W * 2, Y1 - Y0, V * 2, LIME); for (const s of [-1, 1]) face([[s * W, Y1, -V], [s * W, Y1, V], [s * W, TOP, 0]], [s, 0, 0], LIME);
  for (const s of [-1, 1]) for (const f of [-1, 1]) { box(s * (W - .22), (Y0 + Y1) / 2 - .1, f * V, .5, Y1 - Y0 - .2, .16, LIME, 1); box(s * W, (Y0 + Y1) / 2 - .1, f * (V - .22), .16, Y1 - Y0 - .2, .5, LIME, 1); }                // углы толще стены
  for (const f of [-1, 1]) { box(0, Y1 - .26, f * (V + .05), W * 2, .12, .14, LIME, 1); for (let u = -W + .2; u < W; u += .3) box(u, Y1 - .4, f * (V + .03), .14, .16, .1, LIME, 2); }                                                   // кирпичный карниз с сухариками
  /* где побелка отвалилась, виден кирпич; внизу подтёки */
  const bare = (at, s, y, w, h) => { const P = (q, e, o) => at === 'end' ? [-W - o, y + e * h, s + q * w] : [s + q * w, y + e * h, (at === 'front' ? 1 : -1) * (V + o)], out = at === 'end' ? [-1, 0, 0] : [0, 0, at === 'front' ? 1 : -1]; face([P(-.5, -.3, .012), P(-.15, -.5, .012), P(.42, -.42, .012), P(.5, .1, .012), P(.12, .5, .012), P(-.38, .32, .012)], out, mix(BRICK, LIME, .38), 1); for (const e of [-.26, -.02, .22]) face([P(-.36, e, .02), P(.38, e, .02), P(.38, e + .03 / h, .02), P(-.36, e + .03 / h, .02)], out, tone(LIME, .86), 2); };
  bare('front', -4, .98, .62, .7); bare('front', 1.42, .8, .5, .46); bare('end', 1.9, 1, 1.3, .85); bare('end', -2.2, 2.6, .8, .5); bare('back', -3.4, 1.1, 1.2, .9); bare('back', 3.6, 2.4, .7, .55);
  for (let i = 0; i < 9; i++) { const u = -W + .4 + i * 1.02 + rnd() * .3, w = Math.min(.3 + rnd() * .5, W - u - .05); if (w > .1) for (const f of [-1, 1]) if (f < 0 || Math.abs(u) > 1.2) face([[u, Y0, f * (V + .009)], [u + w, Y0, f * (V + .009)], [u + w * .7, Y0 + .12 + rnd() * .2, f * (V + .009)], [u + w * .2, Y0 + .1 + rnd() * .2, f * (V + .009)]], [0, 0, f], tone(LIME, .92), 2); }

  /* крыша: шифер волной, свесы, доски по торцам, слуховое окно на фронтоне */
  for (const f of [-1, 1]) {
    const e = f * EV, out = [0, V, f * RISE], P = (q, y, u) => [u, TOP - drop(EV * q) + T + y, e * q]; face([P(0, 0, -EU), P(1, 0, -EU), P(1, 0, EU), P(0, 0, EU)], out, SLATE); face([[-EU, TOP, 0], [-EU, ey, e], [EU, ey, e], [EU, TOP, 0]], [0, -V, -f * RISE], tone(WOOD, .7), 1); face([[-EU, ey, e], [EU, ey, e], [EU, ey + T, e], [-EU, ey + T, e]], [0, 0, f], tone(SLATE, .7), 1);
    for (const s of [-1, 1]) { const u = s * (EU + .02); face([[u, TOP + T + .02, 0], [u, ey + T + .02, e], [u, ey - .16, e], [u, TOP - .16, 0]], [s, 0, 0], BLUE, 1); face([[u - s * .05, TOP + T, 0], [u - s * .05, ey + T, e], [u - s * .05, ey - .16, e], [u - s * .05, TOP - .16, 0]], [-s, 0, 0], tone(BLUE, .7), 1); }
    for (let u = -EU + .15; u < EU - .14; u += .3) face([P(0, .014, u), P(1, .014, u), P(1, .014, u + .14), P(0, .014, u + .14)], out, tone(SLATE, .84), 2); for (const q of [.36, .7]) face([P(q, .02, -EU), P(q + .02, .02, -EU), P(q + .02, .02, EU), P(q, .02, EU)], out, tone(SLATE, .6), 2);
    for (const [q, u, c] of f > 0 ? [[.38, -3.1, 1.2], [.02, 2.2, .72]] : [[.38, 1.4, .74]]) face([P(q, .024, u), P(q + .32, .024, u), P(q + .32, .024, u + 1.05), P(q, .024, u + 1.05)], out, tone(SLATE, c), 2);
  }
  box(0, TOP + T + .02, 0, EU * 2 + .04, .1, .26, tone(SLATE, .75), 1); for (const s of [-1, 1]) { const u = s * (W + .04); box(u, Y1 + .75, 0, .1, .7, .7, BLUE, 1); for (let i = 0; i < 4; i++) box(u + s * .04, Y1 + .52 + i * .15, 0, .06, .05, .56, tone(BLUE, .6), 2); }
  box(2.5, TOP - .1, -1, .56, 1.7, .56, LIME); box(2.5, TOP + .72, -1, .7, .16, .7, tone(BRICK, .85), 1); box(2.5, TOP + .84, -1, .4, .08, .4, SOOT, 1);

  /* витрины: товар в стекле и решётка-солнышко. s - середина окна вдоль стены */
  const rod = (p, q, o, at) => { const [x0, y0] = p, [x1, y1] = q, l = Math.hypot(x1 - x0, y1 - y0), a = (y0 - y1) / l * .017, c = (x1 - x0) / l * .017; face([[x0 - a, y0 - c], [x1 - a, y1 - c], [x1 + a, y1 + c], [x0 + a, y0 + c]].map(([x, y]) => at === 'front' ? [x, y, V + o] : [at * (W + o), y, x]), at === 'front' ? [0, 0, 1] : [at, 0, 0], IRON, 2); };
  const show = (at, s, y, w, h, goods) => {
    const p = at === 'front' ? (q, e, o, w, h, d, c, l) => box(s + q, y + e, V + o, w, h, d, c, l) : (q, e, o, w, h, d, c, l) => box(at * (W + o), y + e, s + q, d, h, w, c, l);
    p(0, 0, .03, w + .24, h + .24, .1, BLUE, 1); p(0, 0, .05, w, h, .1, GLASS, 1); p(0, -h / 2 - .16, .09, w + .4, .08, .22, CEMENT, 1); for (const q of goods ? [-.17, .17] : [0]) p(q * w, 0, .07, .06, h, .1, BLUE, 2); p(0, h * .24, .07, w, .06, .1, BLUE, 2);
    if (goods) for (const r of [0, 1]) for (let i = 0; i < 9; i++) if (rnd() < .85) { const hh = .16 + rnd() * .16; p((i - 4) * w / 9.4, -h / 2 + hh / 2 + r * h * .36, .054, w / 9 * .72, hh, .1, tone(GOODS[rnd() * 5 | 0], .62), 2); }
    const x0 = s - w / 2, y0 = y - h / 2, R = [[w, 0], [w, h * .3], [w, h * .68], [w * .92, h], [w * .56, h], [w * .24, h], [0, h]]; for (const [u, e] of R) rod([x0, y0], [x0 + u, y0 + e], .13, at); const arc = [0, 1, 2, 3, 4].map(i => { const a = i / 4 * Math.PI / 2; return [x0 + Math.cos(a) * h * .42, y0 + Math.sin(a) * h * .42]; }); for (let i = 0; i < 4; i++) rod(arc[i], arc[i + 1], .13, at);
  };
  show('front', -2.8, 1.85, 1.9, 1.45, true); show('front', 2.8, 1.85, 1.9, 1.45, true); show(-1, .2, 1.95, 1.1, 1.1, false); show(1, .2, 1.95, 1.1, 1.1, false);

  /* вход: двойная дверь, крыльцо со ступенью, навес на трубах, режим работы и объявления */
  box(0, 1.42, V + .03, 1.7, 2.28, .1, tone(BLUE, .8), 1); for (const s of [-1, 1]) { box(s * .39, 1.36, V + .06, .72, 2.08, .1, BLUE, 1); box(s * .39, 1.86, V + .08, .46, .72, .1, GLASS, 2); box(s * .39, .84, V + .08, .5, .6, .1, tone(BLUE, .82), 2); box(s * .1, 1.36, V + .13, .04, .3, .05, LIME, 2); }
  box(1.18, 1.75, V + .03, .42, .56, .06, LIME, 1); box(1.18, 1.95, V + .05, .34, .1, .06, BLUE, 2); for (let i = 0; i < 4; i++) box(1.18, 1.82 - i * .08, V + .05, .3, .025, .06, SOOT, 2); box(-1.2, 1.7, V + .03, .5, .66, .06, WOOD, 1); for (const [q, e, c] of [[-.1, .14, LIME], [.12, .1, rgb(0xe2cf8a)], [-.08, -.16, rgb(0xc9d6da)], [.12, -.18, LIME]]) box(-1.2 + q, 1.7 + e, V + .05, .17, .23, .06, c, 2);
  box(0, .15, 3.72, 4.2, .3, 1.44, CEMENT); box(0, .4, 3.28, 2, .2, .56, tone(CEMENT, 1.08)); for (const s of [-1, 1]) { box(s * 1.98, 1.5, 4.25, .09, 2.4, .09, BLUE, 1); box(s * 1.98, 1.15, 3.65, .06, .06, 1.2, BLUE, 1); for (const v of [3.35, 3.65, 3.95]) box(s * 1.98, .72, v, .035, .84, .035, BLUE, 2); }
  { const y0 = 2.92, y1 = 2.68, v1 = 4.45, U = 2.2, n = [0, v1 - V, y0 - y1]; face([[-U, y0 + .07, V], [U, y0 + .07, V], [U, y1 + .07, v1], [-U, y1 + .07, v1]], n, tone(SLATE, .9)); face([[-U, y0, V], [U, y0, V], [U, y1, v1], [-U, y1, v1]], n.map(v => -v), tone(WOOD, .7), 1); face([[-U, y1 - .06, v1], [U, y1 - .06, v1], [U, y1 + .07, v1], [-U, y1 + .07, v1]], [0, 0, 1], BLUE, 1); for (const s of [-1, 1]) face([[s * U, y0 - .05, V], [s * U, y1 - .06, v1], [s * U, y1 + .07, v1], [s * U, y0 + .07, V]], [s, 0, 0], BLUE, 1); }
  box(0, 3.22, 4.36, 4.08, .98, .06, tone(BLUE, .6), 1); for (const s of [-1.4, 1.4]) box(s, 2.98, 4.1, .05, .5, .05, IRON, 2); box(0, 2.62, V + .32, .26, .1, .26, IRON, 2);

  /* задняя дверь склада, ящики с тарой, бочка под водостоком */
  box(-1.2, 1.4, -V - .03, 1.3, 2, .1, tone(WOOD, .8), 1); box(-1.2, 1.36, -V - .05, 1.1, 1.86, .1, OLD, 1); for (const e of [.8, 1.9]) box(-1.2, e, -V - .08, 1.1, .09, .1, IRON, 2); box(-1.2, .2, -V - .42, 1.6, .4, .8, CEMENT); box(.9, 1.95, -V - .03, .9, .8, .1, BLUE, 1); box(.9, 1.95, -V - .05, .7, .6, .1, GLASS, 1); for (const q of [-.2, 0, .2]) box(.9 + q, 1.95, -V - .1, .03, .62, .03, IRON, 2);
  for (const [u, y, a] of [[2.2, 0, 1], [2.82, 0, .86], [3.44, 0, 1.08], [2.5, .36, .94], [3.12, .36, 1.1], [2.8, .72, 1]]) { const c = tone(CUT, a * .82); box(u, y + .18, -V - .36, .56, .34, .44, c); for (const e of [.1, .23]) box(u, y + e, -V - .585, .57, .03, .02, tone(c, .55), 2); }
}
