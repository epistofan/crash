/* Город, по которому сейчас ездим: собран из map.json (compose.js) или из черновика редактора. Массивы и объекты здесь одни и те же всегда, useMap() меняет их содержимое. Без three.js, рисует cityMesh.js */
import MAP from './map.json' with { type: 'json' };
import VILLAGE from './village.json' with { type: 'json' };
import PLANT from './zavod.json' with { type: 'json' };
import COOP from './coop.json' with { type: 'json' };
import { solid, soaked } from './world.js';
import { setWater, LEVEL } from './water.js';
import { abs, cos, sin, hypot, clamp, atan2 } from './math.js';
import { compose, START } from './compose.js';
import { COURSE, GOODS } from './config.js';

export { EDGE, GRID, START, TARGET, CRASH, START_ROAD } from './compose.js';
export const NODES = {}, LINKS = {}, ROADS = [], ROUTE = [], BLOCKS = [], DECOR = [], HOUSES = [], PROPS = [], THINGS = [], TREES = [], SIGNS = [], ARROWS = [], PATCHES = [], GLOWS = [], LOOK = {};
export const FACTORY = MAP;                    // карта из репозитория
/* трассы в меню: key - под каким именем браузер помнит правки игрока, file - откуда карта */
/* shot - кадр для карточки трассы: откуда камера, куда приплывёт, на что смотрит */
export const TRACKS = [{ name: 'Глушково', key: 'map', file: 'map.json', map: MAP, song: 'race', about: 'Дворы, рынок и вечная стройка', shot: [[-50, 17, -24], [-38, 9, -8], [2, 7, 48]] }, { name: 'Село', key: 'map-village', file: 'village.json', map: VILLAGE, song: 'village', about: 'Избы, грунтовка и пруд', shot: [[-50, 14, 62], [-62, 8, 72], [-100, 2, 100]] }, { name: 'Завод', key: 'map-zavod', file: 'zavod.json', map: PLANT, song: 'plant', about: 'Сквозь цех, под кран и через градирню', shot: [[-8, 15, 162], [-28, 7, 158], [-92, 16, 108]] }, { name: 'Кооператив', key: 'map-coop', file: 'coop.json', map: COOP, song: 'plant', about: 'Ночь, гаражи и рынок, который можно снести', shot: [[-14, 13, 66], [-6, 6, 78], [40, 2, 88]] }];
const live = { NODES, LINKS, ROADS, ROUTE, BLOCKS, DECOR, HOUSES, PROPS, THINGS, TREES, SIGNS, ARROWS, PATCHES, GLOWS, LOOK, GATES: COURSE.gates };
export function useMap(map) {
  const c = compose(map);                      // упадёт - старый город останется целым
  for (const k in live) { const to = live[k]; if (Array.isArray(to)) { to.length = 0; for (const v of c[k]) to.push(v); } else { for (const q in to) delete to[q]; Object.assign(to, c[k]); } }
  COURSE.laps = map.laps;
}
useMap(MAP);

/* ближайшая точка на оси дороги: x, z, поворот вдоль неё */
export function nearestRoad(x, z) {
  let best = 1e9, r = START;
  for (const [a, b] of ROADS) {
    const [ax, az] = NODES[a], dx = NODES[b][0] - ax, dz = NODES[b][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), .08, .92), X = ax + dx * t, Z = az + dz * t, d = hypot(x - X, z - Z);
    if (d < best) { best = d; r = [X, Z, atan2(dz, dx)]; }
  }
  return r;
}
/* вода под точкой: мост над речкой не в счёт. Работает после buildCity() */
export const inWater = (x, z) => soaked(x, z, -LEVEL);
export function buildCity() { setWater(PATCHES); for (const [t, cx, cz, hx, hz, a, y0, ya, yb, mat, kind] of BLOCKS) { const s = solid(t, cx, cz, hx, hz, a, y0, ya, yb); s.tree = kind === 'tree'; s.light = mat === 'lights' || mat === 'sign'; s.lamp = mat === 'lamp' || s.light; s.pole = s.lamp ? mat : null; s.sign = s.light ? kind : undefined; s.kind = kind; s.booth = mat === 'booth'; s.picket = mat === 'picket'; s.toilet = mat === 'toilet'; s.goods = GOODS[mat] ? mat : null; s.soft = s.picket || s.toilet || s.light || !!s.goods; s.bench = mat === 'bench' || s.picket || s.toilet || !!s.goods; s.barrel = mat === 'barrel'; s.deck = yb < .1; } }
