/* Город, по которому сейчас ездим: собран из map.json (compose.js) или из черновика редактора. Массивы и объекты здесь одни и те же всегда, useMap() меняет их содержимое. Без three.js, рисует cityMesh.js */
import MAP from './map.json' with { type: 'json' };
import VILLAGE from './village.json' with { type: 'json' };
import { solid } from './world.js';
import { abs, cos, sin, hypot, clamp, atan2 } from './math.js';
import { compose, START } from './compose.js';
import { COURSE } from './config.js';

export { EDGE, GRID, START, TARGET, CRASH, START_ROAD } from './compose.js';
export const NODES = {}, LINKS = {}, ROADS = [], ROUTE = [], BLOCKS = [], DECOR = [], HOUSES = [], PROPS = [], THINGS = [], TREES = [], SIGNS = [], ARROWS = [], PATCHES = [], LOOK = {};
export const FACTORY = MAP;                    // карта из репозитория
/* трассы в меню: key - под каким именем браузер помнит правки игрока, file - откуда карта */
export const TRACKS = [{ name: 'Глушково', key: 'map', file: 'map.json', map: MAP }, { name: 'Село', key: 'map-village', file: 'village.json', map: VILLAGE }];
const live = { NODES, LINKS, ROADS, ROUTE, BLOCKS, DECOR, HOUSES, PROPS, THINGS, TREES, SIGNS, ARROWS, PATCHES, LOOK, GATES: COURSE.gates };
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
/* мелкая вода под точкой: мост над речкой не в счёт */
export const inWater = (x, z) => PATCHES.some(([mat, cx, cz, hx, hz, a]) => mat === 'pond' ? hypot(x - cx, z - cz) < hx : mat === 'water' && within(x, z, cx, cz, hx, hz, a)) && !DECOR.some(b => b[6] < -.2 && within(x, z, b[1], b[2], b[3], b[4], b[5]));
const within = (x, z, cx, cz, hx, hz, a) => abs((x - cx) * cos(a) + (z - cz) * sin(a)) < hx && abs((z - cz) * cos(a) - (x - cx) * sin(a)) < hz;
export function buildCity() { for (const [t, cx, cz, hx, hz, a, y0, ya, yb, mat] of BLOCKS) { const s = solid(t, cx, cz, hx, hz, a, y0, ya, yb); s.lamp = mat === 'lamp'; s.booth = mat === 'booth'; s.picket = mat === 'picket'; s.bench = mat === 'bench' || s.picket; s.barrel = mat === 'barrel'; } }
