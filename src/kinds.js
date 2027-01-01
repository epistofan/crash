/* Из чего собирается карта: что умеет ставить map.json и редактор. Без three.js.
   Вещь в map.json: { k: вид, x, z, a: поворот в градусах, w и d: длина и глубина в метрах, ... }. В осях вещи u вдоль фасада, v вперёд (перед смотрит в +v).
   build(L, o) ставит вещь: L.box, L.cyl, L.ramp - твёрдое, с L.decor - только картинка; L.prop - модель, L.thing - рисунок из things.js, L.flat - пятиэтажка */
import { WALLS } from './houses.js';
import { HALL, COOLER } from './plant.js';
import { ROW as BAYS, PASSAGE, SAG, sconces } from './coop.js';

const { PI, max, round, hypot } = Math;
const num = (k, n, def, min, max, step = 1) => ({ k, n, def, min, max, step }), list = (k, n, def, opts) => ({ k, n, def, opts });
const MATS = [['concrete', 'бетон'], ['garage', 'рифлёный'], ['wood', 'доски'], ['steel', 'железо'], ['stone', 'камень'], ['brick', 'кирпич'], ['fence', 'забор'], ['hazard', 'полосатый'], ['sand', 'песок'], ['dust', 'опилки'], ['earth', 'земля'], ['ruin', 'руины'], ['coal', 'уголь'], ['slag', 'шлак']];
/* где кончается один дом ряда и начинается другой: края домов вдоль фасада, от -w / 2 до w / 2. По ним строит игра и рисует редактор */
const ROW = { panel: 45, stalinka: 24.2, townhouse: 19 };
export function cuts(k, w) { const n = ROW[k] ? max(1, round(w / ROW[k])) : 1; return Array.from({ length: n + 1 }, (_, i) => i === n ? w / 2 : -w / 2 + (k === 'panel' ? 3 * round(w * i / n / 3) : w * i / n)); }
const model = (name, ...body) => L => { L.prop(name); for (const b of body) L.part(...b); }, thing = (kind, par, ...body) => (L, o) => { L.thing(kind, par ? o[par] : 0); for (const b of body) L.part(...b); };
/* подъезд сталинки выступает из стены: выступ фасада, крыльцо, ступени, две колонны и балкон на них. Размеры сняты с модели, k - её растяжение вдоль */
function porch(L, u, k) {
  L.box(u, 6.25, 3.2 * k, .25, 0, 24, null); L.box(u, 7.45, 1.9 * k, .95, 0, .8, null); L.ramp(u, 8.8, .4, 1.3 * k, -PI / 2, 0, .7, null);
  for (const e of [-1.5, 1.5]) L.box(u + e * k, 8, .25 * k, .25, .8, 3.58, null); L.box(u, 7.45, 1.9 * k, .95, 3.58, 4.8, null);
}
export const GROUPS = [['home', 'Дома'], ['plant', 'Завод'], ['coop', 'Кооператив'], ['jump', 'Трамплины'], ['thing', 'Вещи'], ['nature', 'Лес'], ['ground', 'Земля']];
export const GROUND = { yard: 'двор с газонами', grass: 'трава', pave: 'тротуар', tile: 'светлая плитка', tile2: 'тёмная плитка', dirt: 'глина', dust: 'опилки', gravel: 'щебень', asphalt: 'асфальт', parking: 'разметка стоянки', water: 'вода, глубоко' };

/* двускатная крыша: скаты поднимаются от свесов к коньку вдоль фасада */
const gable = (L, w, d, h, up, mat) => { for (const s of [-1, 1]) L.slope(0, s * d / 4, d / 4, w / 2, -s * PI / 2, h, h + .12, h + up, mat); };
/* номер - поле kind у знака и клетка картинки в signMesh.js */
export const ROAD_SIGNS = ['главная дорога', 'уступи дорогу', 'стоп', 'въезд запрещён', 'не быстрее 60', 'поворот направо', 'поворот налево', 'переход', 'лось', 'переезд', 'зомби'];
const HUTS = ['голубая', 'жёлтая', 'зелёная', 'бурая', 'серая', 'рыжая'], ROOFS = ['шифер', 'красная', 'синяя', 'бурая'];
/* n - имя, g - раздел, w и d - размер новой вещи; rect - прямоугольник, его тянут за углы (fix: 'd' - глубина не меняется); c - цвет в редакторе, p - остальные поля */
/* сортиры: вид, полуширина и полуглубина; рисует toiletMesh.js в том же порядке */
export const TOILETS = [['скворечник', .62, .66], ['шалаш', .92, .66], ['домик', .7, .72]];
/* рынок: size - полуширина, полуглубина и высота твёрдого тела, sorts - какие бывают; рисует marketMesh.js в том же порядке */
export const MARKET = { stall: { size: [1.35, 1, 2.6], sorts: ['пиво', 'шаурма', 'цветы', 'кассеты', 'табак', 'хлеб'] }, tray: { size: [1.25, .7, 1], sorts: ['красный', 'синий', 'зелёный', 'жёлтый', 'розовый', 'бирюзовый'] }, crates: { size: [.75, .55, 1.15], sorts: ['апельсины', 'яблоки', 'картошка', 'бутылки', 'коробки', 'арбузы'] } };
const goods = (k, n, c) => ({ n, g: 'coop', w: MARKET[k].size[0] * 2, d: MARKET[k].size[1] * 2, c, late: true, p: [list('kind', 'Какой', 0, MARKET[k].sorts.map((s, i) => [i, s]))] });
const SODIUM = 0xffab54, LAMP = 0xffc98a, NEON = 0xff4f80;
export const KINDS = {
  panel: { n: 'Пятиэтажка', g: 'home', rect: true, w: 45, d: 12, min: 6, c: '#8d8a85', p: [list('floors', 'Этажей', 5, [[5, '5'], [9, '9']]), list('wall', 'Цвет', 0, WALLS.map((_, i) => [i, ['бежевый', 'голубой', 'жёлтый', 'розовый'][i]])), list('arch', 'Арка внизу', 0, [[0, 'нет'], [1, 'да']])],
    build(L, o) {
      const { w, d } = o, low = o.arch ? 5 : 0, c = cuts('panel', w), n = c.length - 1; L.box(0, 0, w / 2, d / 2, low, 24, null);
      for (let i = 0; i < n; i++) L.flat((c[i] + c[i + 1]) / 2, (c[i + 1] - c[i]) / 2, d / 2, { low, floors: o.floors, wall: WALLS[o.wall] ?? WALLS[0], left: i === 0, right: i === n - 1 });
    } },
  stalinka: { n: 'Сталинка', g: 'home', rect: true, fix: 'd', w: 48, d: 12, min: 18, c: '#c9a56a', p: [],
    build(L, o) {
      const n = cuts('stalinka', o.w).length - 1, s = o.w / n, k = s / 24.2; L.box(0, 0, o.w / 2, 6, 0, 24, null);
      for (let i = 0; i < n; i++) { const u = -o.w / 2 + s * (i + .5); L.prop('stalinka', u, 0, 0, k); porch(L, u, k); }
    } },
  townhouse: { n: 'Двухэтажки', g: 'home', rect: true, fix: 'd', w: 38, d: 12, min: 14, c: '#a2a99a', p: [], 
    build(L, o) {                              // стены модели уже участка: 5 м от оси и по полметра с торцов. Дома через один стоят задом наперёд, у каждого два крыльца с козырьками
      const n = cuts('townhouse', o.w).length - 1, s = o.w / n, k = s / 19; L.box(0, 0, o.w / 2 - .45 * k, 5.05, 0, 24, null);
      for (let i = 0; i < n; i++) {
        const u = -o.w / 2 + s * (i + .5), f = i & 1 ? -1 : 1; L.prop('townhouse', u, 0, (i & 1) * PI, k);
        for (const e of [-4.5, 4.5]) { L.box(u + e * k, f * 5.7, 1.1 * k, .7, 0, .15, null); L.box(u + e * k, f * 5.7, 1.3 * k, .7, 2.79, 2.95, null); }
      }
    } },
  brick: { n: 'Склад', g: 'home', rect: true, w: 24, d: 16, min: 5, c: '#8a5a48', p: [list('mat', 'Стены', 'brick', [['brick', 'кирпич'], ['plaster', 'штукатурка'], ['ochre', 'охра'], ['grey', 'серые'], ['green', 'зелёные'], ['rust', 'ржавые'], ['whitebrick', 'белый кирпич']]), num('h', 'Высота', 10, 4, 20, 1)],
    build(L, o) { const { w, d } = o, h = round(o.h / 3.2) * 3.2 + .8; L.box(0, 0, w / 2, d / 2, 0, h + .5, null); L.box(0, 0, w / 2, d / 2, 0, h, o.mat, 0, L.decor); L.box(0, 0, w / 2 + .25, d / 2 + .25, h, h + .5, 'trim', 0, L.decor); L.box(w / 6, 0, 1.5, 1.2, h + .5, h + 2.6, 'steel', 0, L.decor); } },
  privat: { n: 'Частный дом', g: 'home', w: 13, d: 11, c: '#b9b4a6', p: [], build: model('privat', ['box', 0, 0, 5.4, 3.7, 5.5], ['box', .1, 5.2, 6.5, 1.75, 1.2]) },
  grocery: { n: 'Магазин', g: 'home', w: 12.4, d: 8.4, c: '#4f8a94', p: [], build: model('grocery', ['box', 0, 0, 6.2, 4.2, 4.6], ['box', 0, 5, 1.9, .9, .5], ['box', 6.9, -1.8, .7, 1, 1.1]) },
  culture: { n: 'Дом культуры', g: 'home', w: 34.6, d: 20, c: '#e6dcc2', p: [], build(L) { L.thing('culture', 0); L.part('box', 0, -2, 17.3, 8.3, 11.5); L.part('box', 0, 7.4, 10.5, 2.1, 9); L.sign('ДОМ КУЛЬТУРЫ', 0, 9.9, 9.58, 0, 12, 1.5, '#f3efe6', '#9d2b2f'); } },
  station: { n: 'Вокзал', g: 'home', w: 78, d: 34, c: '#4f8a5c', p: [], build(L) { L.prop('station'); L.part('box', 0, -16.2, 11.3, 6.9, 9); L.part('box', 0, -6.4, 39.3, 2.95, 1.1); L.sign('ГЛУШКОВО', 0, 5.15, -20.15, PI, 6.4, 1.1, '#1d3d7a', '#f3efe2'); } },
  forester: { n: 'Избушка', g: 'home', w: 7.4, d: 8.8, c: '#7a6a4a', p: [], build: model('forester', ['box', 0, .6, 3.7, 4.4, 5]) },
  garages: { n: 'Гаражи', g: 'home', w: 20, d: 6, off: 2.17, c: '#b5442e', p: [], build: model('garages', ['box', 2.17, .08, 9.83, 2.97, 2.7]) },
  market: { n: 'Прилавок', g: 'home', w: 8.4, d: 7.2, c: '#3f7f9a', p: [], build: model('market', ['box', 0, 0, 4.2, 3.6, 2.8]) },
  kiosk: { n: 'Киоск', g: 'home', w: 3.2, d: 4.8, c: '#4f7a78', p: [], build(L) { L.box(0, 0, 1.6, 2.4, 0, 2.7, 'kiosk'); L.box(0, 0, 2.1, 2.9, 2.7, 3, 'trim', 0, L.decor); } },
  slab: { n: 'Недострой', g: 'home', w: 32, d: 26, c: '#a59b8b', p: [], build(L) {
    L.box(0, 0, 16, 13, 3.2, 3.6, 'concrete'); for (const u of [-15, 0, 15]) for (const v of [-12, 0, 12]) { L.box(u, v, .4, .4, 0, 3.2, 'concrete'); if (v < 0) L.box(u, v, .3, .3, 3.6, 7.2, 'concrete'); } L.box(0, -12.7, 16, .3, 6.8, 7.2, 'concrete', 0, L.decor); } },

  hut: { n: 'Изба', g: 'home', w: 7.2, d: 6, c: '#9fc0cf', p: [list('wall', 'Стены', 0, HUTS.map((n, i) => [i, n])), list('roof', 'Крыша', 0, ROOFS.map((n, i) => [i, n]))], build(L, o) { L.thing('hut', o.wall + o.roof * 6); L.part('box', 0, 0, 3.5, 2.9, 4); } },
  selmag: { n: 'Сельмаг', g: 'home', w: 9, d: 6.4, c: '#e9e4d8', p: [], build(L) { L.thing('selmag', 0); L.part('box', 0, 0, 4.4, 3, 4.2); L.part('box', 0, 3.72, 2.1, .72, .3); for (const u of [-1.98, 1.98]) L.part('cyl', u, 4.25, .06, .06, 2.7); L.sign('МАГАЗИН', 0, 3.22, 4.4, 0, 4, .9, '#1d3d7a', '#f3efe2'); } },
  barn: { n: 'Сарай', g: 'home', rect: true, w: 8, d: 5, min: 3, c: '#7a5a3a', p: [num('h', 'Высота стен', 2.8, 2, 6, .1), list('mat', 'Стены', 'wood', [['wood', 'доски'], ['lime', 'побелка'], ['redbrick', 'кирпич']])],
    build(L, o) { const up = Math.min(2.2, o.d * .36); L.box(0, 0, o.w / 2, o.d / 2, 0, o.h + up * .6, null); L.box(0, 0, o.w / 2, o.d / 2, 0, o.h, o.mat, 0, L.decor); gable(L, o.w + .7, o.d + .8, o.h, up, 'slate'); L.box(0, o.d / 2 + .03, 1.2, .05, 0, 2.2, 'gate', 0, L.decor); } },
  workshop: { n: 'Мастерская', g: 'home', w: 10.6, d: 7.6, c: '#9b5b43', p: [], build(L) { L.box(0, 0, 5, 3.5, 0, 4.45, null); L.box(0, 0, 5, 3.5, 0, 4.2, 'redbrick', 0, L.decor); L.box(0, 0, 5.3, 3.8, 4.2, 4.45, 'slate', 0, L.decor); L.box(-1.8, 3.54, 2, .06, 0, 3.3, 'gate', 0, L.decor); L.sign('МАСТЕРСКАЯ', 2.6, 3.5, 3.58, 0, 4, .9, '#1d3d7a', '#f3efe2'); } },
  silo: { n: 'Силосная башня', g: 'home', w: 3.2, d: 3.2, round: true, c: '#a4aaa9', p: [], build(L) { L.box(0, 0, 1.6, 1.6, 0, 7, 'tin', 0, L.solid, 'cyl'); L.box(0, 0, 1.75, 1.75, 7, 8.4, 'slate', 0, L.decor, 'cone'); } },

  /* ---- у старта, рисунки в gates.js: w поперёк улицы ---- */
  arch: { n: 'Арка города', g: 'home', w: 32, d: 16, c: '#d8bd86', soft: true, p: [], build(L) {
    L.thing('arch', 0); for (const s of [-14.3, 14.3]) { L.part('box', s, 0, 1.7, 8, 1.4); L.part('box', s, 0, 1.7, 3.8, 12, 1.4); } L.part('box', 0, 0, 16, 3.2, 16.4, 11.8);
    L.sign('ГЛУШКОВО', 0, 14.35, 3.27, 0, 17, 2.3, '#8a2420', '#f6e7c0'); L.sign('СЧАСТЛИВОГО ПУТИ!', 0, 14.35, -3.27, PI, 20, 1.9, '#8a2420', '#f6e7c0');
  } },
  welcome: { n: 'Въезд в село', g: 'home', w: 16, d: 3.4, c: '#dca93a', p: [list('kind', 'Какой', 0, [[0, 'колосья'], [1, 'трактор']]), list('side', 'Лицом', -1, [[-1, 'влево'], [1, 'вправо']])], build(L, o) {
    L.thing('welcome', { kind: o.kind, side: o.side }); L.part('box', 0, 0, 8, 1.7, 1.1); const f = o.side;
    if (o.kind) { L.part('box', f * 3.6, 0, 2.8, 1.5, 2.85, 1.1); L.prop('tractor', f * 4.6, 0, f < 0 ? 0 : PI, 1, 2.85); L.part('box', f * 3.6, 0, 2.1, 1.25, 5.2, 2.85); L.sign('СЛАВА ХЛЕБОРОБАМ!', -f * 3.9, 2.9, -.19, 0, 6.2, .68, '#2f5a3a', '#f3efe2'); }
    else { L.part('cyl', f * 5.2, 0, 1, 1, 6, 1.1); L.part('box', -f * 2.4, -.3, 4.4, .12, 4.8, 1.1); L.sign('КОЛХОЗ «РАССВЕТ»', -f * 2.4, 5.35, -.05, 0, 8.4, .9, '#a8241d', '#f6ecd6'); }
  } },

  /* ---- завод, рисунки в plant.js ---- */
  hall: { n: 'Цех', g: 'plant', rect: true, w: 96, d: 36, min: 24, c: '#9a5140', soft: true, p: [list('open', 'Ворота', 1, [[1, 'открыты, проезд'], [0, 'закрыты']])],
    build(L, o) {                              // длина кратна 12 м: шаг колонн и крыши. Проезд вдоль по оси, поперёк посередине
      const { h, door, gate, side, tooth, col } = HALL, w = max(2, round(o.w / tooth)) * tooth, d = max(24, o.d), W = w / 2, D = d / 2; L.thing('hall', { w, d, open: o.open });
      if (!o.open) { L.box(0, 0, W, D, 0, h + 2, null); return; }
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) { L.box(e * (W + side) / 2, s * (D - .2), (W - side) / 2, .2, 0, h, null); L.box(s * (W - .2), e * (D + gate) / 2, .2, (D - gate) / 2, 0, h, null); for (let u = side; u < W; u += tooth) L.box(e * u, s * col, .3, .3, 0, h, null); }
        L.box(0, s * (D - .2), side, .2, door, h, null); L.box(s * (W - .2), 0, .2, gate, door, h, null);
      }
      L.box(0, 0, W, D, h, h + .4, null);
    } },
  office: { n: 'Заводоуправление', g: 'plant', w: 48, d: 14, c: '#9c3d2a', p: [], build(L) { L.box(0, 0, 24, 7, 0, 14.1, null); L.box(0, 0, 24, 7, 0, 13.6, 'brickwork', 0, L.decor); L.box(0, 0, 24.25, 7.25, 13.6, 14.1, 'trim', 0, L.decor); L.thing('office', 0); for (const s of [-4, 4]) L.box(s, 9.6, .2, .2, 0, 3.6, null); L.sign('ЗАВОДОУПРАВЛЕНИЕ', 0, 4.5, 7.08, 0, 13, 1.1, '#7a1f1b', '#f3ead2'); } },
  stela: { n: 'Стела', g: 'plant', w: 16, d: 3.4, c: '#86605a', p: [list('kind', 'Какая', 0, [[0, 'космос'], [1, 'труд']]), list('side', 'Лицом', -1, [[-1, 'влево'], [1, 'вправо']])], build(L, o) {
    L.thing('stela', { kind: o.kind, side: o.side }); L.part('box', 0, 0, 8, 1.7, 1.4); L.part('box', 0, -.6, 7.3, .25, 5, 1.4); if (o.kind) L.part('box', o.side * 4.2, 0, .85, 1.45, 17.5, 1.4); else L.part('box', o.side * 3.6, 0, 1.6, 1.1, 8, 1.4);
    L.sign(o.kind ? 'ПЯТИЛЕТКУ ЗА ДВА КРУГА!' : 'ВПЕРЁД, К ЗВЁЗДАМ!', -o.side * (o.kind ? 2 : 3.2), 5.7, -.42, 0, o.kind ? 10.4 : 8, o.kind ? .95 : .85, o.kind ? '#a8241d' : '#173a5c', '#f6ecd6'); L.sign('СССР', o.side * 8.01, .55, 0, o.side < 0 ? PI / 2 : -PI / 2, 2.8, .8, '#5a201c', '#f0d9a0');
  } },
  stack: { n: 'Труба', g: 'plant', w: 5.8, d: 5.8, c: '#b32b22', p: [num('h', 'Высота', 40, 20, 60, 2)], build(L, o) { L.thing('stack', o.h); L.part('box', 0, 0, 2.9, 2.9, 1.4); L.part('cyl', 0, 0, 2.3, 2.3, o.h); } },
  cooler: { n: 'Градирня', g: 'plant', w: 48, d: 48, round: true, c: '#a9a294', soft: true, p: [], build(L) { L.thing('cooler', 0); for (let i = 0; i < COOLER.n; i++) { const q = i / COOLER.n * 2 * PI; L.part('cyl', Math.cos(q) * COOLER.r, Math.sin(q) * COOLER.r, .85, .85, COOLER.y); } } },
  silos: { n: 'Силосы', g: 'plant', w: 15.6, d: 4.8, c: '#b0b4b2', p: [], build(L) { L.thing('silos', 3); for (const u of [-5.4, 0, 5.4]) L.part('cyl', u, 0, 2.4, 2.4, 14.8); } },
  gantry: { n: 'Козловой кран', g: 'plant', w: 6.2, d: 27, c: '#dba02a', soft: true, p: [], build(L) { L.thing('gantry', 26); for (const v of [-13, 13]) { for (const u of [-2.4, 2.4]) L.part('box', u, v, .7, .3, 3); L.part('box', 0, v, 2.1, .15, 2.75, 2.45); } } },
  rack: { n: 'Трубы на эстакаде', g: 'plant', rect: true, fix: 'd', w: 36, d: 2.6, min: 9, c: '#dba02a', soft: true, p: [], build(L, o) { const n = round(o.w / 9); L.thing('rack', o.w); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) L.part('box', -o.w / 2 + .3 + i * (o.w - .6) / n, s * 1.1, .18, .18, 5.6); } },
  slabs: { n: 'Бетонный забор', g: 'plant', rect: true, fix: 'd', w: 24, d: .32, min: 3, c: '#a9a294', p: [], build(L, o) { L.thing('slabs', o.w); L.part('box', 0, 0, o.w / 2, .16, 2.6); } },
  gateway: { n: 'Ворота завода', g: 'plant', w: 21.4, d: 1.7, c: '#9a5140', soft: true, p: [], build(L) { L.thing('gateway', 20); for (const s of [-10, 10]) L.part('box', s, 0, .85, .85, 7.5); for (const s of [-1, 1]) L.sign('СЛАВА ТРУДУ', 0, 8.2, s * .1, s < 0 ? PI : 0, 18.4, 1.7, '#a8241d', '#f6ecd6'); } },
  tank: { n: 'Бак с мазутом', g: 'plant', w: 10.8, d: 10.8, round: true, c: '#e6e0d2', p: [], build(L) { L.thing('tank', 0); L.part('cyl', 0, 0, 5.4, 5.4, 7.4); } },
  pipes: { n: 'Штабель труб', g: 'plant', w: 9.4, d: 5.2, c: '#7f4c35', p: [], build(L) { L.thing('pipes', 3); L.part('box', 0, 0, 4.6, 2.6, 1.3); L.part('box', 0, 0, 4.6, 1.3, 3.5); } },
  machine: { n: 'Станок', g: 'plant', w: 4.8, d: 4.4, c: '#4d6b58', p: [list('kind', 'Какой', 0, [[0, 'токарный'], [1, 'пресс'], [2, 'серый'], [3, 'печь']])], build(L, o) { L.thing('machine', o.kind); L.part('box', 0, 0, o.kind === 3 ? 2.4 : 2.2, o.kind === 3 ? 2.2 : 1.2, o.kind & 1 ? 5 : 2.5); } },

  /* ---- гаражный кооператив и рынок, рисунки в coop.js ---- */
  garagerow: { n: 'Ряд гаражей', g: 'coop', rect: true, w: 36, d: 6, min: 4, c: '#7a3a2a', p: [list('two', 'Ворота', 0, [[0, 'с одной стороны'], [1, 'с двух сторон']]), num('no', 'Номер первого', 1, 1, 900)], build(L, o) { L.thing('garagerow', { w: o.w, d: o.d, two: o.two, no: o.no }); L.part('box', 0, 0, o.w / 2, o.d / 2, BAYS.h + .27); for (const [u, f] of sconces(o.w, o.two)) L.light(u, BAYS.h - .25, f * (o.d / 2 + .5), LAMP, 1.5, 9, .8); } },
  passage: { n: 'Сквозной гараж', g: 'coop', rect: true, w: 9.6, d: 12, min: 6, c: '#8c5a48', soft: true, p: [], build(L, o) { const { half, door, h } = PASSAGE; L.thing('passage', o.d); for (const s of [-1, 1]) L.part('box', s * (half + .25), 0, .25, o.d / 2, h); L.part('box', 0, 0, half + .5, o.d / 2, h + .2, door); for (let v = -o.d / 2 + 2; v < o.d / 2; v += 4) L.light(0, door - .2, v, 0xcfe2ff, 1.3, 9, .8); } },
  tyreshop: { n: 'Шиномонтаж', g: 'coop', w: 12, d: 7, c: '#9a8f80', p: [], build(L) { L.thing('tyreshop', 0); L.part('box', 0, 0, 6, 3.5, 4.2); for (let k = 0; k < 2; k++) L.part('cyl', 5, 4.1 + k * .85, .4, .4, 1.3); L.sign('ШИНОМОНТАЖ 24', 0, 5, 3.3, 0, 9, 1.2, '#16301f', '#8dffb0'); L.light(-2.9, 2.4, 4.4, LAMP, 0, 13, 1.3); L.light(2.6, 5, 4, 0x8dffb0, 3, 10, .5); } },
  boutiques: { n: 'Торговый ряд', g: 'coop', rect: true, fix: 'd', w: 18, d: 2.5, min: 3, c: '#3f6272', p: [], build(L, o) { L.thing('boutiques', o.w); L.part('box', 0, 0, o.w / 2, 1.25, 2.7); for (let u = -o.w / 2 + 3; u < o.w / 2; u += 6) L.light(u, 2.2, 2.2, 0xffe2b8, 0, 9, .9); } },
  garland: { n: 'Гирлянда', g: 'coop', rect: true, fix: 'd', w: 20, d: .2, min: 8, c: '#ffc247', soft: true, p: [], build(L, o) { L.thing('garland', o.w); const n = max(6, round(o.w / 1.1)), C = [0xff5a3c, 0xffc247, 0x59d86a, 0x4aa8ff]; for (const s of [-1, 1]) L.part('cyl', s * o.w / 2, 0, .08, .08, 5.6); for (let i = 1; i < n; i++) L.light((i / n - .5) * o.w, SAG(i / n, o.w) - .12, 0, C[i % 4], .8); L.light(0, 4.3, 0, 0xffb877, 0, 12, .8); } },
  coopgate: { n: 'Ворота кооператива', g: 'coop', w: 16, d: 3.4, c: '#b32b22', p: [list('kind', 'Какие', 0, [[0, 'будка сторожа'], [1, 'щит рынка']]), list('side', 'Лицом', -1, [[-1, 'влево'], [1, 'вправо']])], build(L, o) {
    const f = o.side; L.thing('coopgate', { kind: o.kind, side: f }); L.part('box', 0, 0, 8, 1.7, 1.1);
    if (o.kind) { L.part('box', 0, -.3, 7.3, .15, 8.4, 3.9); L.sign('РЫНОК', 0, 6.9, -.16, 0, 12.5, 2.1, '#3a0f22', '#ff8fb0'); L.sign('24 ЧАСА · ВСЁ ЕСТЬ', 0, 4.9, -.16, 0, 12.5, 1.2, '#17181c', '#ffd27a'); L.light(0, 5.5, 2.6, NEON, 0, 17, 1.1); for (const s of [-1, 1]) L.light(s * 7.3, 8.4, .2, NEON, 3); }
    else { L.part('box', f * 4.4, 0, 2.5, 1.4, 4.5, 1.1); L.part('box', f * 4.4, 0, 3.7, .15, 6.9, 5.3); L.sign('ГСК «КООПЕРАТИВ»', f * 4.4, 6.1, .14, 0, 7.2, 1.3, '#0f2a1b', '#8dffb0'); L.sign('ГСК «КООПЕРАТИВ»', f * 4.4, 6.1, -.14, PI, 7.2, 1.3, '#0f2a1b', '#8dffb0'); L.light(f * 4.4, 3.2, 2.6, LAMP, 0, 15, 1.2); L.light(f * 4.4, 6.1, .6, 0x5dff9a, 4); }
  } },
  stall: goods('stall', 'Ларёк', '#c8322a'), tray: goods('tray', 'Лоток под тентом', '#2f6fa8'), crates: goods('crates', 'Ящики', '#c79f6a'),

  ramp: { n: 'Пандус', g: 'jump', rect: true, w: 12, d: 6, min: 2, c: '#c98a4a', p: [num('h', 'Высота конца', 2, .3, 12, .1), num('lo', 'Высота начала', 0, 0, 12, .1), num('y', 'Низ над землёй', 0, 0, 12, .1), list('mat', 'Из чего', 'wood', MATS)], build(L, o) { L.ramp(0, 0, o.w / 2, o.d / 2, 0, o.lo, o.h, o.mat, o.y); } },
  roof: { n: 'Плоская крыша', g: 'jump', rect: true, w: 40, d: 14, min: 3, c: '#9a8f7e', p: [num('h', 'Высота', 3.6, .3, 12, .1)], build(L, o) { L.box(0, 0, o.w / 2, o.d / 2, 0, o.h, 'garage'); } },
  hill: { n: 'Горка', g: 'jump', rect: true, w: 36, d: 12, min: 8, c: '#cfae74', p: [num('h', 'Высота', 2.2, .3, 6, .1), list('mat', 'Из чего', 'sand', MATS)], build(L, o) { for (const s of [-1, 1]) L.ramp(s * o.w / 4, 0, o.w / 4, o.d / 2, s > 0 ? PI : 0, 0, o.h, o.mat); } },

  block: { n: 'Стена, блок', g: 'thing', rect: true, w: 6, d: 1, min: .2, c: '#7d766a', p: [num('h', 'Высота', 1.2, .2, 20, .1), num('y', 'Низ над землёй', 0, 0, 20, .1), list('mat', 'Из чего', 'concrete', MATS)], build(L, o) { L.box(0, 0, o.w / 2, o.d / 2, o.y, o.y + o.h, o.mat); } },
  fence: { n: 'Забор', g: 'thing', rect: true, fix: 'd', w: 12, d: .3, min: 1, c: '#6d5a3a', p: [num('h', 'Высота', 1.5, .5, 4, .1)], build(L, o) { L.box(0, 0, o.w / 2, o.d / 2, 0, o.h, 'fence'); } },
  picket: { n: 'Штакетник', g: 'thing', rect: true, fix: 'd', w: 11, d: .16, min: 2.2, c: '#b9a98a', p: [], build(L, o) { const n = max(1, round(o.w / 2.2)); for (let i = 0; i < n; i++) L.box((i - (n - 1) / 2) * 2.2, 0, 1.1, .08, 0, 1, 'picket'); } },
  bridge: { n: 'Мост', g: 'thing', rect: true, w: 16, d: 13, min: 4, c: '#8a6a44', big: true, soft: true, p: [], build(L, o) { L.box(0, 0, o.w / 2, o.d / 2, -.3, .012, 'wood'); for (const u of [-o.w * .17, o.w * .17]) for (const v of [-.36, 0, .36]) L.box(u, v * o.d, .16, .16, -3.4, -.3, 'wood', 0, L.decor); for (const s of [-1, 1]) L.box(0, s * (o.d / 2 + .12), o.w / 2, .12, 0, 1, 'wood'); } },
  jetty: { n: 'Мостки', g: 'thing', w: 1.6, d: 5.4, c: '#8a6a44', p: [], build(L) { L.box(0, 0, .8, 2.7, .18, .34, 'wood'); for (const u of [-.7, .7]) for (const v of [-2.3, 0, 2.3]) L.box(u, v, .07, .07, -3.3, .18, 'wood', 0, L.decor); } },
  barrel: { n: 'Бочки', g: 'thing', w: 1.4, d: 1.4, c: '#d3301a', late: true, p: [list('n', 'Сколько', 3, [[1, '1'], [2, '2'], [3, '3']])] },
  arrow: { n: 'Блок со стрелкой', g: 'thing', w: 5.4, d: 7, c: '#e0a21c', p: [list('dir', 'Куда', 1, [[-1, 'влево'], [1, 'вправо']])], build(L, o) { L.arrow(o.dir, 1.8); } },
  container: { n: 'Контейнер', g: 'thing', w: 6, d: 2.5, c: '#9c3f2c', p: [list('mat', 'Цвет', 'boxRed', [['boxRed', 'красный'], ['boxBlue', 'синий'], ['boxGreen', 'зелёный']])], build(L, o) { L.box(0, 0, 3, 1.25, 0, 2.6, o.mat); } },
  booth: { n: 'Телефон', g: 'thing', w: 1.02, d: 1.02, c: '#b3362c', late: true, p: [] },
  lamp: { n: 'Фонарь', g: 'thing', w: .9, d: .9, c: '#f2d58a', p: [], build(L) { L.box(0, 0, .13, .13, 0, 6.4, 'lamp', PI / 2, L.solid, 'cyl'); } },
  lights: { n: 'Светофор', g: 'thing', w: .9, d: .9, c: '#3f9a52', late: true, p: [] },
  sign: { n: 'Дорожный знак', g: 'thing', w: .9, d: .9, c: '#2f5fae', late: true, p: [list('kind', 'Какой', 0, ROAD_SIGNS.map((n, i) => [i, n]))] },
  logs: { n: 'Брёвна', g: 'thing', w: 6.2, d: 3, c: '#8a6a44', p: [num('n', 'Рядов', 4, 2, 6)], build(L, o) { L.thing('logs', o.n); L.part('box', 0, 0, 3.1, (o.n + 1) * .3, .5 + o.n * .45); } },
  boards: { n: 'Доски', g: 'thing', w: 4.4, d: 1.9, c: '#d9b98a', p: [], build: thing('boards', '', ['box', 0, 0, 2.2, .95, 1.5]) },
  lorry: { n: 'Лесовоз', g: 'thing', w: 2.4, d: 9.8, c: '#3d5f7a', p: [], build: thing('lorry', '', ['box', 0, -.3, 1.2, 4.9, 2.7]) },
  tractor: { n: 'Трактор', g: 'thing', w: 4.2, d: 2.5, off: 1.06, c: '#3f6fa0', p: [], build: model('tractor', ['box', 1.06, 0, 2.1, 1.25, 2.4]) },
  scrap: { n: 'Металлолом', g: 'thing', w: 3.4, d: 3.4, round: true, c: '#6b4a3a', p: [], build(L) { L.prop('scrap', 0, 0, 0, 1, -.57); L.part('cyl', 0, 0, 1.7, 1.7, 1.8); } }, // земляная горка в модели висит на полметра, поэтому утоплена
  playground: { n: 'Детская площадка', g: 'thing', w: 8, d: 6, c: '#d9553a', p: [], build: model('playground', ['cyl', -3.3, 1.2, .15, .15, 2.3], ['cyl', 1.4, 2.2, 1.1, 1.1, 1], ['box', -.5, -1.8, .15, .75, 2.3], ['box', 2.1, -1.8, .15, .75, 2.3]) },
  kvas: { n: 'Квас', g: 'thing', w: 4.8, d: 2, c: '#e0b52a', p: [], build: model('kvas', ['box', .38, 0, 2.4, 1, 2.6]) },
  marketgate: { n: 'Вывеска рынка', g: 'thing', w: 14.4, d: .8, c: '#2f5a6e', p: [], build(L) { for (const u of [-7, 7]) L.box(u, 0, .16, .16, 0, 5, 'steel', 0, L.solid, 'cyl'); for (const s of [-1, 1]) L.sign('РЫНОК', 0, 4.4, s * .2, s < 0 ? PI : 0, 13.6, 1.5, '#2f5a6e', '#f6ecd6'); } },
  monument: { n: 'Памятник', g: 'thing', w: 10, d: 10, round: true, c: '#8e8a80', p: [], build(L) { L.box(0, 0, 5, 5, 0, .8, 'concrete', 0, L.solid, 'cyl'); L.thing('monument', 0); L.part('box', 0, 0, 1.4, 1.4, 8); } },
  bench: { n: 'Скамейка', g: 'thing', w: 1.8, d: .6, c: '#7a5a3a', p: [], build(L) { L.box(0, 0, .9, .3, 0, .5, 'bench'); } },
  toilet: { n: 'Сортир', g: 'thing', w: 1.9, d: 1.6, c: '#8c6a44', late: true, p: [list('kind', 'Какой', 0, TOILETS.map(([n], i) => [i, n]))] },
  flowers: { n: 'Клумба', g: 'thing', w: 5.4, d: 7, round: true, c: '#c84a7a', p: [], build(L) { L.thing('flowers', 2.2); L.part('cyl', 0, 0, 2.3, 2.3, .25); } },
  garden: { n: 'Огород', g: 'thing', w: 8.4, d: 6.4, c: '#5f7a36', soft: true, p: [], build: thing('garden', '') },
  hay: { n: 'Стог', g: 'thing', w: 3, d: 3, round: true, c: '#c9a852', p: [], build(L) { L.thing('hay', 1); L.part('cyl', 0, 0, 1.1, 1.1, 2.2); } }, // твёрдое уже сена: машина задевает край и мнёт его, а не бьётся о воздух
  tower: { n: 'Водокачка', g: 'thing', w: 13.2, d: 13.2, c: '#c9c2b4', p: [], build: model('tower', ['box', 0, 0, 6.6, 6.6, .4], ['cyl', 0, 0, 1.9, 1.9, 20]) },
  crane: { n: 'Башенный кран', g: 'thing', w: 4, d: 4, c: '#d29a2c', p: [], build(L) { L.box(0, 0, 2, 2, 0, 1.4, 'concrete'); L.box(0, 0, .8, .8, 1.4, 34, 'crane', 0, L.decor); L.box(-7, 0, 21, .6, 34, 35.2, 'crane', 0, L.decor); L.box(14, 0, 2, 1.2, 31.5, 34, 'concrete', 0, L.decor); } },
  wagon: { n: 'Вагон', g: 'thing', w: 3, d: 14, c: '#6b4a34', p: [list('n', 'Какой', 0, [[0, 'бурый'], [1, 'зелёный'], [2, 'цистерна'], [3, 'серый']])], build: thing('wagon', 'n', ['box', 0, 0, 1.5, 7, 4.2]) },
  loco: { n: 'Тепловоз', g: 'thing', w: 3.1, d: 16.6, c: '#a8322a', p: [], build: thing('loco', '', ['box', 0, 0, 1.55, 8.3, 4.3]) },

  tree: { n: 'Дерево', g: 'nature', w: 3, d: 3, round: true, c: '#4f8040', p: [list('sort', 'Какое', 0, [[0, 'ель'], [1, 'берёза'], [2, 'липа'], [3, 'куст']]), num('s', 'Рост', 1, .5, 2, .1)], build(L, o) { L.tree(0, 0, o.sort, o.s); } },
  forest: { n: 'Лес', g: 'nature', rect: true, w: 60, d: 40, min: 8, c: '#2f5a34', big: true, late: true, p: [num('gap', 'Шаг, м', 6.4, 5, 20, .2), num('birch', 'Берёз, %', 30, 0, 100, 5)] },
  glade: { n: 'Поляна', g: 'nature', rect: true, w: 40, d: 14, min: 4, c: '#a9b86a', big: true, late: true, p: [] },

  ground: { n: 'Покрытие', g: 'ground', rect: true, w: 40, d: 30, min: 2, c: '#91887a', big: true, soft: true, p: [list('mat', 'Какое', 'grass', Object.entries(GROUND))], build(L, o) { L.ground(o.mat, o.w / 2, o.d / 2); } },
  pond: { n: 'Пруд', g: 'ground', w: 30, d: 30, round: true, c: '#4f6f84', big: true, soft: true, p: [], build(L) { L.ground('pond', 15, 15); } },
  rails: { n: 'Рельсы', g: 'ground', rect: true, fix: 'd', w: 100, d: 4.6, min: 10, c: '#6d665c', big: true, soft: true, p: [], build(L, o) { L.ground('rails', o.w / 2, 2.3); } },
};
/* вещь со всеми полями: чего нет в файле, берётся из таблицы */
export function full(o) { const K = KINDS[o.k], r = { a: 0, w: K.w, d: K.d, ...o }; if (!K.rect) { r.w = K.w; r.d = K.d; } for (const p of K.p) r[p.k] ??= p.def; return r; }
/* внутри ли точка прямоугольника вещи, с запасом pad */
export function inside(o, x, z, pad = 0) { const K = KINDS[o.k], q = (o.a || 0) * PI / 180, c = Math.cos(q), s = Math.sin(q), dx = x - o.x, dz = z - o.z, u = dx * c + dz * s - (K.off || 0), v = dz * c - dx * s; if (K.round) return hypot(u, v) < K.w / 2 + pad; const w = K.rect ? o.w ?? K.w : K.w, d = K.rect ? o.d ?? K.d : K.d; return Math.abs(u) < w / 2 + pad && Math.abs(v) < d / 2 + pad; }
