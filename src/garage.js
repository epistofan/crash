/* Машины игрока: кто они, как подменить кузов у уже созданной машины и как его перекрасить */
import { KINDS } from './config.js';
import { makeCar } from './car.js';
import { addCarMesh, paintCar } from './carMesh.js';
import { makeDriver } from './driver.js';

export const GARAGE = [{ kind: 'muscle', name: 'Комета', about: 'Быстрый и лёгкий', paint: 0x0c6a80, stripe: 0xf6ecd6 }, { kind: 'sedan', name: 'Волна', about: 'Спокойный и послушный', paint: 0xc98a1c }, { kind: 'suv', name: 'Зубр', about: 'Тяжёлый, таранит лучше всех', paint: 0x2f5f9c }, { kind: 'hatch', name: 'Оса', about: 'Короткая и вертлявая', paint: 0xe8c22e }, { kind: 'van', name: 'Пеликан', about: 'Семейный, но не уступает дорогу', paint: 0xf0ece0, stripe: 0xc6281c }, { kind: 'loaf', name: 'Батон', about: 'Высокий и валкий, зато везде пролезет', paint: 0x5f9a2a, stripe: 0xf6ecd6 }, { kind: 'buggy', name: 'Блоха', about: 'Прыгает лучше всех, брони почти нет', paint: 0xc6281c, stripe: 0xf2c230, num: 7 }, { kind: 'retro', name: 'Плёс', about: 'Плывёт неспешно, железо толстое', paint: 0x0c6a80, stripe: 0xf6ecd6 }, { kind: 'rod', name: 'Лихач', about: 'Рвёт с места, зад живёт своей жизнью', paint: 0x231f20, stripe: 0xf2c230 }, { kind: 'wedge', name: 'Стриж', about: 'Быстрее всех на прямой, крыши нет, кузов нежный', paint: 0xe8c22e, stripe: null }, { kind: 'pickup', name: 'Лось', about: 'Большие колёса, кузов открыт, ям не замечает', paint: 0xc6281c, stripe: 0xf6ecd6 }, { kind: 'baron', name: 'Барон', about: 'Солидный с виду, а на ручнике ходит боком', paint: 0x231f20 }];
const MAN = { skin: 0xe0a982, suit: 0xd8641e, helmet: 0xf3ead6, stripe: 0x0c6a80, visor: 0x182329 };
let looks;
/* кузова строятся один раз, на экране только выбранный */
export function initGarage(scene, wear) { looks = GARAGE.map((g, i) => { const c = makeCar(g.kind, 0, [0, 0, 0]), l = wear[i]; addCarMesh(scene, c, l.paint, l.stripe, l.spikes, l.num); makeDriver(c, MAN); c.g.visible = false; return c; }); }
/* перекрасить машину n; после этого её надо снова надеть через dress */
export const repaint = (n, l) => paintCar(looks[n], l.paint, l.stripe, l.spikes, l.num);
export function dress(me, n) { looks.forEach((l, i) => { l.g.visible = i === n; }); const l = looks[n]; me.kind = l.kind; me.s = l.s; me.h = l.h; for (const k of ['paint', 'tex', 'mats', 'geo', 'g', 'man', 'settle']) me[k] = l[k]; me.pp ||= l.pp; me.pq ||= l.pq; me.pd ||= l.pd; me.dirty = true; }
/* полоски в меню, 0..1 */
export const stats = n => { const s = KINDS[GARAGE[n].kind]; return [s.vmax / 80, s.power / s.mass / .2415, s.mass / 2550]; };
