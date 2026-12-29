/* Покраска: палитра, что разрешено и как это хранится. Только вид, на физику не влияет. Без DOM и three.js */
export const PAINTS = [[0x0c6a80, 'Бирюза'], [0x2f5f9c, 'Синий'], [0x5f9a2a, 'Зелёный'], [0xc98a1c, 'Охра'], [0xe8c22e, 'Жёлтый'], [0xc6281c, 'Красный'], [0xe07a9a, 'Розовый'], [0x5c3a78, 'Фиолетовый'], [0xf0ece0, 'Белый'], [0x231f20, 'Чёрный']];
export const STRIPES = [[null, 'Без полос'], [0xf6ecd6, 'Белые'], [0x231a16, 'Чёрные'], [0xc6281c, 'Красные'], [0xf2c230, 'Жёлтые']];
const has = (list, c) => list.some(e => e[0] === c);
/* заводской вид машины из GARAGE */
export const factory = g => ({ paint: g.paint, stripe: g.stripe ?? null, spikes: false, num: g.num ?? 0 });
export const pack = l => [l.paint, l.stripe ?? '-', l.spikes ? 1 : 0, l.num || '-'].join();
/* из памяти браузера; чего в палитре нет, то заводское; num - номер от 1 до 99, 0 - без него */
export function unpack(s, g) {
  const f = factory(g), [p, t, k, n] = (s || '').split(','), paint = p ? +p : NaN, stripe = t === '-' ? null : t ? +t : NaN;
  return { paint: has(PAINTS, paint) ? paint : f.paint, stripe: has(STRIPES, stripe) ? stripe : f.stripe, spikes: k === '1', num: n === '-' ? 0 : /^[1-9]\d?$/.test(n) ? +n : f.num };
}
