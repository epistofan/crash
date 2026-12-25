/* Три машины игрока: кто они и как подменить кузов у уже созданной машины */
import { KINDS } from './config.js';
import { makeCar } from './car.js';
import { addCarMesh } from './carMesh.js';
import { makeDriver } from './driver.js';

export const GARAGE = [{ kind: 'muscle', name: 'Комета', about: 'Быстрый и лёгкий', paint: 0x0c6a80 }, { kind: 'sedan', name: 'Волна', about: 'Спокойный и послушный', paint: 0xc98a1c, stripe: 0x231a16 }, { kind: 'suv', name: 'Зубр', about: 'Тяжёлый, таранит лучше всех', paint: 0x2f5f9c }];
const MAN = { skin: 0xe0a982, suit: 0xd8641e, helmet: 0xf3ead6, stripe: 0x0c6a80, visor: 0x182329 };
let looks;
/* кузова строятся один раз, на экране только выбранный */
export function initGarage(scene) { looks = GARAGE.map(g => { const c = makeCar(g.kind, 0, [0, 0, 0]); addCarMesh(scene, c, g.paint, g.stripe); makeDriver(c, MAN); c.g.visible = false; return c; }); }
export function dress(me, n) { looks.forEach((l, i) => { l.g.visible = i === n; }); const l = looks[n]; me.kind = l.kind; me.s = l.s; me.h = l.h; for (const k of ['paint', 'tex', 'mats', 'geo', 'g', 'man', 'settle']) me[k] = l[k]; me.pp ||= l.pp; me.pq ||= l.pq; me.pd ||= l.pd; me.dirty = true; }
/* полоски в меню, 0..1 */
export const stats = n => { const s = KINDS[GARAGE[n].kind]; return [s.vmax / 71, s.power / s.mass / .1864, s.mass / 2550]; };
