/* map.json: запись в файл (вещь - строка, чтобы правки читались в git) и проверка чужого файла */
import { KINDS, GROUND } from './kinds.js';
import { EDGE, FIXED } from './compose.js';

const round = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v, line = o => JSON.stringify(o, (k, v) => round(v)), ROAD = ['', 'dirt', 'square', 'start'];
export function mapText(m) {
  const rows = (l, k = 1) => { const out = []; for (let i = 0; i < l.length; i += k) out.push('    ' + l.slice(i, i + k).join(', ')); return out.join(',\n'); };
  return `{\n  "name": ${JSON.stringify(m.name || 'Без имени')},\n${m.style ? `  "style": ${JSON.stringify(m.style)},\n` : ''}  "laps": ${m.laps},\n  "nodes": {\n${rows(Object.entries(m.nodes).map(([k, p]) => `${JSON.stringify(k)}: ${line(p)}`), 6)}\n  },\n  "roads": [\n${rows(m.roads.map(line), 4)}\n  ],\n  "route": ${line(m.route)},\n  "gates": ${line(m.gates)},\n  "items": [\n${rows(m.items.map(line))}\n  ]\n}\n`;
}
/* чужой или испорченный файл не должен ронять игру: возвращает чистую копию или бросает ошибку с понятным текстом */
export function readMap(raw) {
  const m = typeof raw === 'string' ? JSON.parse(raw) : raw, no = t => { throw new Error(t); }, ok = v => Number.isFinite(v) && Math.abs(v) <= 260, name = k => typeof k === 'string' && /^[\w-]{1,12}$/.test(k) && !(k in Object.prototype);
  if (!m || typeof m.nodes !== 'object' || !Array.isArray(m.roads) || !Array.isArray(m.items) || !Array.isArray(m.gates) || !Array.isArray(m.route)) no('Это не карта: нет дорог или вещей');
  const nodes = {}; for (const [k, p] of Object.entries(m.nodes)) { if (!name(k) || !Array.isArray(p) || !ok(p[0]) || !ok(p[1])) no('Испорчен перекрёсток ' + String(k).slice(0, 20)); nodes[k] = [clampTo(p[0]), clampTo(p[1])]; } Object.assign(nodes, structuredClone(FIXED));
  const has = k => typeof k === 'string' && Object.hasOwn(nodes, k), roads = m.roads.filter(r => Array.isArray(r) && has(r[0]) && has(r[1]) && r[0] !== r[1] && !(nodes[r[0]][0] === nodes[r[1]][0] && nodes[r[0]][1] === nodes[r[1]][1])).map(([a, b, w, kind]) => { const q = [a, b, Math.min(24, Math.max(4, +w || 12))]; if (kind && ROAD.includes(kind)) q.push(kind); return q; });
  if (!roads.some(r => r[3] === 'start')) roads.unshift(['a3', 'b3', 12, 'start']);
  const items = m.items.filter(o => o && Object.hasOwn(KINDS, o.k) && ok(o.x) && ok(o.z)).slice(0, 3000).map(o => {
    const K = KINDS[o.k], q = { k: o.k, x: o.x, z: o.z }; if (Number.isFinite(o.a) && o.a) q.a = o.a;
    if (K.rect) { q.w = Math.min(400, Math.max(K.min, +o.w || K.w)); q.d = K.fix ? K.d : Math.min(400, Math.max(.16, +o.d || K.d)); }
    for (const p of K.p) if (p.k in o) { if (p.opts) { if (p.opts.some(e => e[0] === o[p.k])) q[p.k] = o[p.k]; } else if (Number.isFinite(o[p.k])) q[p.k] = Math.min(p.max, Math.max(p.min, o[p.k])); }
    return q;
  });
  const gates = m.gates.filter(g => Array.isArray(g) && ok(g[0]) && ok(g[1])).slice(0, 60).map(g => [g[0], g[1]]); if (!gates.length) no('На карте нет ни одного чекпоинта');
  return { name: String(m.name || 'Без имени').slice(0, 40), laps: Math.min(9, Math.max(1, m.laps | 0 || 3)), ...(['village', 'plant', 'coop'].includes(m.style) && { style: m.style }), nodes, roads, route: m.route.filter(has).slice(0, 200), gates, items };
}
const clampTo = v => Math.min(EDGE - 6, Math.max(6 - EDGE, v));
export { GROUND };
