/* Редактор карты: вид сверху, прямоугольники домов, точки вещей, дороги, круг и чекпоинты. Правит копию map.json, город по ней собирает compose.js.
   Открывается openEditor({ map, factory, file, draft, at, done }), закрывается вызовом done(карта или null, как продолжить, x, z) */
import './editor.css';
import { KINDS, GROUPS, full, inside, cuts } from './kinds.js';
import { GRID, TARGET, CRASH, START_ROAD, FIXED, EDGE, toAxis } from './compose.js';
import { checkMap } from './mapCheck.js';
import { readMap, mapText } from './mapFile.js';

const { PI, abs, min, max, hypot, round, sin, cos, atan2 } = Math, RAD = PI / 180, clamp = (v, a, b) => min(b, max(a, v)), snap = (v, k = 1) => round(v / k) * k, turn = a => { a = snap(a, 1) % 360; return a > 180 ? a - 360 : a <= -180 ? a + 360 : a; };
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) if (k === 'on') for (const t in o.on) e.addEventListener(t, o.on[t]); else if (k in e) e[k] = o[k]; else e.setAttribute(k, o[k]); e.append(...kids.filter(q => q != null)); return e; };
const COVER = { yard: '#8a8472', grass: '#7b8450', pave: '#91887a', tile: '#a79c88', tile2: '#8d8073', dirt: '#857762', dust: '#a98f63', water: '#4f6f84', gravel: '#7d756a', asphalt: '#6b6862', parking: '#c8bda6' };
const ROAD_KIND = [['', 'асфальт'], ['dirt', 'просёлок'], ['square', 'дорожка']], HINT = {
  select: 'Нажми на вещь, дорогу или кружок перекрёстка. Тяни, чтобы сдвинуть. Пустое место двигает карту.',
  road: 'Нажимай по точкам, где пройдёт дорога. Можно начать или закончить на готовом перекрёстке или посреди другой дороги.',
  route: 'Нажимай перекрёстки по порядку езды, путь между ними проложится сам. Круг закончится, когда вернёшься на первый перекрёсток после старта.',
  gate: 'Нажми на дорогу, где поставить чекпоинт. Готовые можно таскать.',
};
/* черновик у каждой трассы свой */
const keeper = key => ({ get() { try { return localStorage.getItem(key); } catch { return null; } }, set(v) { try { v ? localStorage.setItem(key, v) : localStorage.removeItem(key); } catch { } } });

export function openEditor({ map: start, factory, file = 'map.json', draft = 'map', at, done }) {
  const kept = keeper(draft === 'map' ? 'crash-draft' : 'crash-draft-' + draft), clone = m => readMap(JSON.stringify(m)), before = JSON.stringify(clone(start)); let M = JSON.parse(before), resumed = false;
  try { const d = kept.get(); if (d && d !== before) { M = readMap(d); resumed = true; } } catch { }
  let saved = JSON.stringify(M), sel = null, tool = 'select', city = null, list = [], ghost = null, chain = null, W = 0, H = 0, dirty = true, open = true, closing = false, wantCheck = 0;
  const hist = [], fut = [], view = { x: at?.[0] ?? 0, z: at?.[1] ?? 0, s: 0 }, road = { w: 12, kind: '' }, touch = matchMedia('(pointer:coarse)').matches;

  /* ---- разметка ---- */
  const cv = el('canvas'), g = cv.getContext('2d'), side = el('aside', { className: 'ed-props' }), pal = el('aside', { className: 'ed-pal' }), note = el('div', { className: 'ed-note', hidden: true, role: 'status' }), sheet = el('div', { className: 'ed-sheet', hidden: true });
  const btn = (text, f, cls = '', title = '') => el('button', { type: 'button', className: cls, title, on: { click: e => { f(e); if (e.currentTarget?.blur) e.currentTarget.blur(); } } }, text);
  const undoB = btn('↶', undo, 'sq', 'Отменить, Ctrl+Z'), redoB = btn('↷', redo, 'sq', 'Вернуть, Ctrl+Y'), warnB = btn('', showProblems, 'warn'); undoB.ariaLabel = 'Отменить'; redoB.ariaLabel = 'Вернуть';
  const top = el('header', { className: 'ed-top' }, btn('В меню', () => finish('menu')), undoB, redoB, warnB, el('span', { className: 'gap' }), btn('Файл', showFile), btn(el('span', {}, 'Ехать ', el('span', { className: 'wide' }, 'отсюда')), () => finish('here'), 'go', 'Начать с дороги в середине экрана'), btn('Заезд', () => finish('race'), 'go'));
  const TOOLS = [['select', 'Выбор'], ['road', 'Дорога'], ['route', 'Круг'], ['gate', 'Чекпоинт']], tools = el('div', { className: 'ed-tools' }, ...TOOLS.map(([k, n]) => { const b = btn(n, () => setTool(k)); b.dataset.tool = k; return b; }), btn('+ Вещь', () => root.classList.toggle('pick'), 'more'));
  const icon = K => { const k = 26 / max(K.w, K.d, 4), s = el('i'); s.style.cssText = `width:${max(5, K.w * k)}px;height:${max(5, K.d * k)}px;background:${K.c};border-radius:${K.round ? '50%' : '1px'}`; return el('span', {}, s); };
  for (const [gk, name] of GROUPS) pal.append(el('h3', {}, name), el('div', {}, ...Object.entries(KINDS).filter(([, K]) => K.g === gk).map(([k, K]) => { const b = btn('', () => { setTool('+' + k); root.classList.remove('pick'); }); b.dataset.tool = '+' + k; b.append(icon(K), K.n); return b; })));
  const root = el('div', { id: 'ed' }, cv, top, el('div', { className: 'ed-left' }, tools, pal), side, note, sheet); document.body.append(root);

  /* ---- карта: правки и отмена ---- */
  function commit() {                          // после каждого законченного действия
    const now = JSON.stringify(M); if (now !== saved) { hist.push(saved); if (hist.length > 200) hist.shift(); fut.length = 0; saved = now; kept.set(now); }
    recheck(); props(); buttons();
  }
  function jump(from, to) { if (!from.length) return; to.push(saved); saved = from.pop(); M = JSON.parse(saved); sel = chain = ghost = null; kept.set(saved); recheck(); props(); buttons(); }
  function undo() { jump(hist, fut); } function redo() { jump(fut, hist); }
  function recheck() { dirty = true; clearTimeout(wantCheck); wantCheck = setTimeout(check, 200); }
  function check() { clearTimeout(wantCheck); const r = checkMap(M); if (r.city) city = r.city; list = r.list; buttons(); dirty = true; }
  function buttons() {
    undoB.disabled = !hist.length; redoB.disabled = !fut.length; const bad = list.filter(p => p.bad).length;
    warnB.textContent = W < 760 ? list.length ? '! ' + list.length : 'ОК' : list.length ? `Замечаний: ${list.length}` : 'Всё в порядке'; warnB.ariaLabel = 'Замечаний: ' + list.length; warnB.classList.toggle('bad', bad > 0); warnB.classList.toggle('some', list.length > 0);
    for (const b of root.querySelectorAll('[data-tool]')) { const on = b.dataset.tool === tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  }
  let hush; function tell(text) { note.textContent = text; note.hidden = false; clearTimeout(hush); hush = setTimeout(() => { note.hidden = true; }, 4200); }
  function setTool(t) { tool = t; chain = ghost = null; if (t !== 'select') sel = null; if (t === 'route') chain = []; root.classList.remove('pick'); props(); buttons(); dirty = true; }
  function pickOne(s) { sel = s; props(); dirty = true; }

  /* ---- дороги ---- */
  const fresh = () => { let i = 1; while (M.nodes['n' + i]) i++; return 'n' + i; }, inX = v => clamp(snap(v), 6 - EDGE, EDGE - 6);
  const nodeAt = (x, z, r) => { let best = r, k = null; for (const q in M.nodes) { const d = hypot(M.nodes[q][0] - x, M.nodes[q][1] - z); if (d < best) { best = d; k = q; } } return k; };
  const roadAt = (x, z, pad = 0) => { let best = 1e9, i = -1; M.roads.forEach(([a, b, w], k) => { const q = toAxis(M.nodes[a], M.nodes[b], x, z); if (q.d < w / 2 + pad && q.d < best) { best = q.d; i = k; } }); return i; };
  const onAxis = (i, x, z) => { const [a, b] = M.roads[i], A = M.nodes[a], B = M.nodes[b], { t } = toAxis(A, B, x, z); return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]; };
  function split(i, x, z) {                    // новый перекрёсток посреди дороги; круг продолжает идти через него
    const [a, b, ...rest] = M.roads[i], k = fresh(); M.nodes[k] = onAxis(i, x, z).map(v => snap(v, .5)); M.roads.splice(i, 1, [a, k, ...rest], [k, b, ...rest]);
    const R = M.route; for (let q = 0; q < R.length; q++) { const p = R[q], n = R[(q + 1) % R.length]; if (p === a && n === b || p === b && n === a) { R.splice(q + 1, 0, k); q++; } } return k;
  }
  const linked = (a, b) => M.roads.some(r => r[0] === a && r[1] === b || r[0] === b && r[1] === a), tidy = () => { for (const k in M.nodes) if (!FIXED[k] && !M.roads.some(r => r[0] === k || r[1] === k)) { delete M.nodes[k]; M.route = M.route.filter(q => q !== k); } };
  const once = R => R.filter((k, i) => R.length < 2 || k !== R[(i + 1) % R.length]);
  function dropNode(k) {                       // точка на прямой просто исчезает, дорога остаётся целой
    const mine = M.roads.filter(r => r[0] === k || r[1] === k), ends = mine.map(r => r[0] === k ? r[1] : r[0]); if (mine.some(r => r[3] === 'start')) return;
    M.roads = M.roads.filter(r => !mine.includes(r)); if (mine.length === 2 && ends[0] !== ends[1] && !linked(...ends)) M.roads.push([...ends, ...mine[0].slice(2)]);
    delete M.nodes[k]; M.route = once(M.route.filter(q => q !== k)); tidy();
  }
  function merge(k, to) {                      // точку бросили на другой перекрёсток
    const have = []; M.roads = M.roads.map(r => [r[0] === k ? to : r[0], r[1] === k ? to : r[1], ...r.slice(2)]).filter(r => { const id = [r[0], r[1]].sort().join(); if (r[0] === r[1] || have.includes(id)) return false; have.push(id); return true; });
    M.route = once(M.route.map(q => q === k ? to : q)); delete M.nodes[k]; tidy();
  }
  function path(a, b, ban) {                   // кратчайший путь по улицам, без разворота на месте
    const best = { [a]: 0 }, prev = {}, todo = new Set([a]);
    while (todo.size) { let k = null; for (const q of todo) if (k === null || best[q] < best[k]) k = q; todo.delete(k); if (k === b) { const w = [b]; while (w[0] !== a) w.unshift(prev[w[0]]); return w; }
      for (const r of M.roads) { const n = r[0] === k ? r[1] : r[1] === k ? r[0] : null; if (n === null || r[3] === 'start' || k === a && n === ban) continue; const c = best[k] + hypot(M.nodes[n][0] - M.nodes[k][0], M.nodes[n][1] - M.nodes[k][1]) * (r[3] === 'square' ? 3 : 1); if (!(c >= best[n])) { best[n] = c; prev[n] = k; todo.add(n); } } }
    return null;
  }
  function roadClick(x, z, r) {
    let k = nodeAt(x, z, r); if (!k) { const i = roadAt(x, z); if (i >= 0 && M.roads[i][3] === 'start') return tell('Стартовая улица закреплена, начни от её конца'); k = i >= 0 ? split(i, x, z) : fresh(); if (i < 0) M.nodes[k] = [inX(x), inX(z)]; }
    if (chain && chain !== k && !linked(chain, k)) M.roads.push(road.kind ? [chain, k, road.w, road.kind] : [chain, k, road.w]);
    chain = k; commit();
  }
  function endRoad() { chain = null; tidy(); commit(); }
  function routeClick(x, z, r) {
    let k = nodeAt(x, z, max(r, 9)); if (!k) return tell('Нажимай на перекрёстки'); if (k === 'a3') return tell('Начни с перекрёстка в конце стартовой улицы');
    if (!chain.length) { if (k !== 'b3') chain = ['b3']; else { chain = ['b3']; dirty = true; props(); return; } }
    if (k === chain.at(-1)) return; const w = path(chain.at(-1), k, chain.at(-2)); if (!w) return tell('Туда нет дороги'); chain.push(...w.slice(1));
    if (chain.at(-1) === 'b3' && chain.length > 3) { chain.pop(); M.route = chain; autoGates(); setTool('select'); commit(); tell('Круг готов, чекпоинты расставлены. Лишние удали, остальные можно таскать.'); return; } dirty = true; props();
  }
  /* чекпоинты посреди улиц круга, не чаще чем через 90 м */
  function autoGates() {
    const R = M.route, G = []; let since = 60; R.forEach((k, i) => { const A = M.nodes[k], B = M.nodes[R[(i + 1) % R.length]], l = hypot(B[0] - A[0], B[1] - A[1]); if (since + l / 2 >= 90 && l > 28) { G.push([snap((A[0] + B[0]) / 2, .5), snap((A[1] + B[1]) / 2, .5)]); since = l / 2; } else since += l; }); if (G.length) M.gates = G;
  }
  const along = (x, z) => { const R = M.route; let best = 1e9, p = 1e9; R.forEach((k, i) => { const q = toAxis(M.nodes[k], M.nodes[R[(i + 1) % R.length]], x, z); if (q.d < best) { best = q.d; p = i + q.t; } }); return p; };
  function gateClick(x, z) { const i = roadAt(x, z, 1); if (i < 0) return tell('Чекпоинт ставится на дорогу'); const p = onAxis(i, x, z).map(v => snap(v, .5)), n = along(...p); let k = M.gates.findIndex(q => along(...q) > n); if (k < 0) k = M.gates.length; M.gates.splice(k, 0, p); sel = { t: 'gate', i: k }; commit(); }

  /* ---- вещи ---- */
  const local = (o, x, z) => { const a = (o.a || 0) * RAD, dx = x - o.x, dz = z - o.z; return [dx * cos(a) + dz * sin(a), dz * cos(a) - dx * sin(a)]; }, world = (o, u, v) => { const a = (o.a || 0) * RAD; return [o.x + u * cos(a) - v * sin(a), o.z + u * sin(a) + v * cos(a)]; };
  function itemAt(x, z, pad) {                 // мелкое важнее крупного, верхнее важнее нижнего
    let best = 1e9, i = -1; M.items.forEach((o, k) => { const K = KINDS[o.k], f = full(o); if (!inside(o, x, z, f.w * f.d < 40 ? pad : 0)) return; const v = f.w * f.d + (K.big ? 1e5 : 0) - k * 1e-3; if (v < best) { best = v; i = k; } }); return i;
  }
  function handles(o) {                        // за что тянуть: углы, торцы, поворот
    const K = KINDS[o.k], f = full(o), out = [], u = f.w / 2, v = f.d / 2, k = K.off || 0;
    if (K.rect) if (K.fix) for (const s of [-1, 1]) out.push({ s, r: 0, p: world(o, s * u, 0) }); else for (const s of [-1, 1]) for (const r of [-1, 1]) out.push({ s, r, p: world(o, s * u, r * v) });
    if (!K.round && o.k !== 'barrel') out.push({ rot: true, p: world(o, k, v + 26 / view.s) }); return out;
  }
  function resize(o, h, x, z, was) {
    const K = KINDS[o.k], f = full(was), a = (was.a || 0) * RAD, [ax, az] = world(was, -h.s * f.w / 2, -h.r * f.d / 2), dx = x - ax, dz = z - az, step = f.w < 8 || f.d < 3 ? .5 : 1, w = max(K.min, snap((dx * cos(a) + dz * sin(a)) * h.s, step)), d = h.r ? max(K.min, snap((dz * cos(a) - dx * sin(a)) * h.r, step)) : f.d, u = h.s * w / 2, v = h.r * d / 2;
    o.w = w; o.d = d; o.x = ax + u * cos(a) - v * sin(a); o.z = az + u * sin(a) + v * cos(a);
  }
  function drawn(k, x0, z0, x1, z1) {          // новая вещь: протянули или просто нажали
    const K = KINDS[k], o = { k, x: snap(x1), z: snap(z1) }; x0 = snap(x0); z0 = snap(z0); x1 = snap(x1); z1 = snap(z1); const dx = x1 - x0, dz = z1 - z0; if (!K.rect) return o; o.w = K.w; o.d = K.d; if (hypot(dx, dz) < 3) return o;
    o.x = (x0 + x1) / 2; o.z = (z0 + z1) / 2;
    if (K.fix) { o.w = max(K.min, snap(hypot(dx, dz))); o.a = turn(snap(atan2(dz, dx) / RAD, 5)); return o; }
    const tall = abs(dz) > abs(dx), L = abs(tall ? dz : dx), D = abs(tall ? dx : dz); if (K.big) { o.w = max(K.min, abs(dx)); o.d = max(K.min, abs(dz)); return o; }
    o.w = max(K.min, L); o.d = max(K.min, D >= 1 ? D : K.d); o.a = tall ? dz > 0 || k !== 'ramp' ? 90 : -90 : dx < 0 && k === 'ramp' ? 180 : 0; return o;
  }
  function remove() {
    if (!sel) return; if (sel.t === 'item') M.items.splice(sel.i, 1); else if (sel.t === 'gate') { if (M.gates.length < 2) return tell('Хотя бы один чекпоинт нужен'); M.gates.splice(sel.i, 1); }
    else if (sel.t === 'node') { if (FIXED[sel.k]) return tell('Стартовая улица закреплена'); dropNode(sel.k); } else { if (M.roads[sel.i][3] === 'start') return tell('Стартовая улица закреплена'); M.roads.splice(sel.i, 1); tidy(); } sel = null; commit();
  }
  function copy() { if (sel?.t !== 'item') return; const o = structuredClone(M.items[sel.i]), f = full(o); o.x += min(20, f.w) * .5 + 2; o.z += 3; M.items.push(o); sel = { t: 'item', i: M.items.length - 1 }; commit(); }
  function rotate(d) { if (sel?.t !== 'item') return; const o = M.items[sel.i]; o.a = turn((o.a || 0) + d); commit(); }
  function order(d) { if (sel?.t === 'gate') { const j = sel.i + d; if (j < 0 || j >= M.gates.length) return; [M.gates[sel.i], M.gates[j]] = [M.gates[j], M.gates[sel.i]]; sel.i = j; } else { const [o] = M.items.splice(sel.i, 1); if (d > 0) M.items.push(o); else M.items.unshift(o); sel.i = d > 0 ? M.items.length - 1 : 0; } commit(); }

  /* ---- правая панель ---- */
  function props() {
    const kids = [], head = t => kids.push(el('h2', {}, t)), row = (...b) => kids.push(el('div', { className: 'btns' }, ...b)), text = t => kids.push(el('p', {}, t));
    const num = (name, get, set, o = {}) => { const i = el('input', { type: 'number', inputMode: 'decimal', step: o.step || 1, value: +get().toFixed(2), on: { input: () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { set(clamp(v, o.min ?? -260, o.max ?? 260)); dirty = true; } }, change: commit } }); kids.push(el('label', {}, name, i)); };
    const pick = (name, now, opts, set) => { const s = el('select', { on: { change: () => { set(opts[s.selectedIndex][0]); commit(); } } }, ...opts.map(([v, n]) => el('option', { selected: v === now }, n))); kids.push(el('label', {}, name, s)); };
    const kill = () => btn('Удалить', remove, 'bad', 'Delete');
    if (!sel) {
      if (tool[0] === '+') { const K = KINDS[tool.slice(1)]; head(K.n); text(K.fix ? 'Протяни линию от края до края.' : K.rect ? 'Протяни прямоугольник или просто нажми.' + (tool === '+ramp' ? ' Подъём пойдёт туда, куда тянешь.' : '') : 'Нажимай на карту, каждое нажатие ставит одну вещь.'); row(btn('Готово', () => setTool('select'), 'go')); }
      else {
        head({ select: 'Карта', road: 'Дорога', route: 'Круг', gate: 'Чекпоинты' }[tool]); text(HINT[tool]);
        if (tool === 'road') { num('Ширина, м', () => road.w, v => { road.w = v; }, { min: 6, max: 24 }); pick('Покрытие', road.kind, ROAD_KIND, v => { road.kind = v; }); row(btn(chain ? 'Закончить дорогу' : 'Готово', () => chain ? endRoad() : setTool('select'), 'go')); }
        if (tool === 'route') row(chain.length > 1 && btn('Шаг назад', () => { chain.pop(); dirty = true; props(); }), btn('Отмена', () => setTool('select')));
        if (tool === 'gate') row(btn('Расставить по кругу', () => { autoGates(); commit(); }), btn('Готово', () => setTool('select'), 'go'));
        if (tool === 'select') { num('Кругов в заезде', () => M.laps, v => { M.laps = round(v); }, { min: 1, max: 9 }); text(`Вещей: ${M.items.length}. Дорог: ${M.roads.length}. Чекпоинтов: ${M.gates.length}. Круг ${round(lapLength())} м.`); }
      }
    } else if (sel.t === 'item') {
      const o = M.items[sel.i], K = KINDS[o.k], f = full(o); head(K.n);
      if (K.rect) { num(o.k === 'ramp' ? 'Длина подъёма, м' : 'Длина, м', () => f.w, v => { o.w = v; }, { min: K.min, max: 400, step: .5 }); if (!K.fix) num('Ширина, м', () => f.d, v => { o.d = v; }, { min: .2, max: 400, step: .5 }); }
      for (const p of K.p) if (p.opts) pick(p.n, f[p.k], p.opts, v => { o[p.k] = v; }); else num(p.n, () => f[p.k], v => { o[p.k] = v; }, p);
      if (!K.round) { num('Поворот, °', () => o.a || 0, v => { o.a = v; }, { min: -360, max: 360, step: 5 }); row(btn('↺ 15°', () => rotate(-15)), btn('↻ 15°', () => rotate(15)), btn('↻ 90°', () => rotate(90), '', 'R')); }
      num('X', () => o.x, v => { o.x = v; }); num('Z', () => o.z, v => { o.z = v; }); row(btn('Копия', copy, '', 'Ctrl+D'), kill()); if (o.k === 'ground') row(btn('Вниз', () => order(-1)), btn('Наверх', () => order(1)));
      if (o.k === 'glade') text('Внутри поляны лес не растёт.');
    } else if (sel.t === 'node') {
      const p = M.nodes[sel.k]; head('Перекрёсток'); if (FIXED[sel.k]) text('Стартовая улица закреплена, эту точку двигать нельзя. Новую дорогу от неё вести можно.'); else { num('X', () => p[0], v => { p[0] = v; }, { min: -185, max: 185 }); num('Z', () => p[1], v => { p[1] = v; }, { min: -185, max: 185 }); }
      row(btn('Дорога отсюда', () => { const k = sel.k; setTool('road'); chain = k; props(); }), !FIXED[sel.k] && kill());
    } else if (sel.t === 'road') {
      const r = M.roads[sel.i], A = M.nodes[r[0]], B = M.nodes[r[1]]; head('Дорога'); text(`Длина ${round(hypot(A[0] - B[0], A[1] - B[1]))} м.`);
      if (r[3] === 'start') text('Стартовая улица закреплена.'); else { num('Ширина, м', () => r[2], v => { r[2] = v; }, { min: 6, max: 24 }); pick('Покрытие', r[3] || '', ROAD_KIND, v => { if (v) r[3] = v; else r.length = 3; }); row(btn('Точка посередине', () => { const i = sel.i; sel = { t: 'node', k: split(i, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2) }; commit(); }), kill()); }
    } else { head(`Чекпоинт ${sel.i + 1} из ${M.gates.length}`); row(btn('Раньше', () => order(-1)), btn('Позже', () => order(1))); row(kill(), tool === 'gate' && btn('Готово', () => setTool('select'), 'go')); }
    side.replaceChildren(...kids.map(k => { k.querySelectorAll?.('false').forEach(e => e.remove()); return k; })); root.classList.toggle('chosen', !!sel || tool !== 'select');
  }
  function lapLength() { let s = 0; const R = M.route; R.forEach((k, i) => { const a = M.nodes[k], b = M.nodes[R[(i + 1) % R.length]]; s += hypot(a[0] - b[0], a[1] - b[1]); }); return s; }

  /* ---- окна поверх ---- */
  function panel(...kids) { sheet.replaceChildren(el('div', {}, ...kids)); sheet.hidden = false; }
  const shut = () => { sheet.hidden = true; };
  function showProblems() { check(); if (!list.length) return tell('Замечаний нет, можно ехать'); panel(el('h2', {}, 'Замечания'), el('p', {}, 'Красные не дадут начать заезд, с остальными ехать можно.'), el('ul', {}, ...list.map(p => el('li', {}, btn(p.text, () => { shut(); look(p.x, p.z); }, p.bad ? 'bad' : '')))), btn('Закрыть', shut)); }
  function look(x, z) { view.x = x; view.z = z; view.s = max(view.s, 5); mark = { x, z, till: performance.now() + 2500 }; dirty = true; }
  let mark = null, cloud = null, saver = null; const used = n => { try { return Promise.resolve(window.claude?.use?.(n)).catch(() => null); } catch { return Promise.resolve(null); } };
  used('db').then(d => { cloud = d; }); used('downloads').then(d => { saver = d; });
  function showFile() {
    const area = el('textarea', { id: 'ed-map-text', rows: 6, spellcheck: false, placeholder: 'Сюда можно вставить map.json и нажать «Загрузить»' }), load = m => { M = m; sel = chain = null; tool = 'select'; commit(); shut(); }; let sure = false;
    const text = () => mapText(readMap(JSON.stringify(M))), say = f => async () => { try { await f(); } catch (e) { tell('Не вышло: ' + (e?.message || e)); } }, b = [];
    if (import.meta.env.DEV) b.push(btn('Записать в проект', say(async () => { const r = await fetch('/__map?' + file, { method: 'POST', body: JSON.stringify(M) }); if (!r.ok) throw new Error(await r.text()); tell('Записано в src/' + file); }), 'go'));
    if (cloud) b.push(btn('Отдать Клоду', say(async () => { await cloud.doc('maps/current').set({ name: M.name, map: text(), saved: Date.now() }); tell('Сохранено. Напиши Клоду в чат: «забери карту»'); }), 'go'));
    if (saver || window.top === window) b.push(btn('Скачать ' + file, say(async () => { if (saver) await saver.save({ filename: file, data: text() }); else { const u = URL.createObjectURL(new Blob([text()], { type: 'application/json' })); el('a', { href: u, download: file }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } })));
    b.push(btn('Скопировать', say(async () => { const t = text(); try { await navigator.clipboard.writeText(t); tell('Карта скопирована'); } catch { area.value = t; area.focus(); area.select(); tell('Скопируй текст из поля'); } })));
    const back = btn('Вернуть исходную карту', () => { if (!sure) { sure = true; back.textContent = 'Точно? Нажми ещё раз'; return; } load(clone(factory)); tell('Исходная карта. Свою можно вернуть отменой'); }, 'bad');
    panel(el('h2', {}, 'Файл карты'), el('p', {}, 'Черновик сам хранится в этом браузере. В игру карта из репозитория попадает из файла src/' + file + '.'), el('div', { className: 'btns' }, ...b), area, el('div', { className: 'btns' }, btn('Загрузить', say(() => { if (!area.value.trim()) throw new Error('поле пустое'); let m; try { m = JSON.parse(area.value); } catch { throw new Error('это не JSON'); } load(readMap(m)); tell('Карта загружена'); })), back, btn('Закрыть', shut)));
  }
  function finish(how) {
    if (closing) return; if (chain && tool === 'road') endRoad(); check(); const bad = list.find(p => p.bad); if (bad) { look(bad.x, bad.z); return tell(bad.text); }
    const now = JSON.stringify(M), same = now === before, home = now === JSON.stringify(clone(factory)); closing = true; root.classList.add('busy'); tell('Строю район…');
    setTimeout(() => { let out = null; if (!same) out = home ? factory : readMap(now); try { done(out, how, view.x, view.z); close(); kept.set(''); } catch (e) { closing = false; root.classList.remove('busy'); tell('Не вышло построить: ' + e.message); throw e; } }, 60);          // дать экрану показать надпись
  }
  function close() { open = false; clearTimeout(wantCheck); clearTimeout(hush); ro.disconnect(); removeEventListener('keydown', key, true); removeEventListener('keyup', mute, true); root.remove(); }

  /* ---- мышь и пальцы ---- */
  const px = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, wx = X => (X - W / 2) / view.s + view.x, wz = Y => (Y - H / 2) / view.s + view.z, fingers = new Map(); let act = null, pinch = null;
  const zoom = (k, X, Y) => { const x = wx(X), z = wz(Y); view.s = clamp(view.s * k, min(W, H) / 520, 40); view.x = clamp(x - (X - W / 2) / view.s, -230, 230); view.z = clamp(z - (Y - H / 2) / view.s, -230, 230); dirty = true; };
  function grab(x, z, r) {                      // что под пальцем: ручка, чекпоинт, перекрёсток, вещь, дорога
    if (sel?.t === 'item') { const h = handles(M.items[sel.i]).find(h => hypot(h.p[0] - x, h.p[1] - z) < r); if (h) return { h }; }
    let i = M.gates.findIndex(p => hypot(p[0] - x, p[1] - z) < max(r, 2.5)); if (i >= 0) return { s: { t: 'gate', i } };
    const k = nodeAt(x, z, max(r * .9, 3)); if (k) return { s: { t: 'node', k } };
    i = itemAt(x, z, r * .5); if (i >= 0 && !KINDS[M.items[i].k].big) return { s: { t: 'item', i } }; const q = roadAt(x, z); if (q >= 0) return { s: { t: 'road', i: q } }; return i >= 0 ? { s: { t: 'item', i }, big: true } : null;
  }
  const same = (a, b) => a && b && a.t === b.t && a.i === b.i && a.k === b.k;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); const [X, Y] = px(e), x = wx(X), z = wz(Y), r = (e.pointerType === 'touch' ? 22 : 11) / view.s; fingers.set(e.pointerId, [X, Y]);
    if (fingers.size === 2) { if (act?.was) { M = JSON.parse(act.was); } act = ghost = null; const [a, b] = [...fingers.values()]; pinch = { d: hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; dirty = true; return; } if (fingers.size > 2) return;
    act = { X, Y, x, z, r, touch: e.pointerType === 'touch', vx: view.x, vz: view.z, moved: false }; if (e.button === 1 || e.button === 2 || space) { act.pan = true; act.only = true; return; }
    if (tool[0] === '+') { act.add = tool.slice(1); return; }
    const f = tool === 'select' || tool === 'gate' ? grab(x, z, r) : null; if (f?.h) act.h = f.h; else if (f) { act.s = f.s; if (same(f.s, sel) || !act.touch && !f.big) act.drag = f.s; } if (tool === 'gate' && f?.s?.t !== 'gate') act.s = act.drag = null; if (!act.h && !act.drag) act.pan = true;
  });
  cv.addEventListener('pointermove', e => {
    const [X, Y] = px(e); if (!fingers.has(e.pointerId)) { hover = [wx(X), wz(Y)]; if (chain) dirty = true; return; } fingers.set(e.pointerId, [X, Y]);
    if (pinch && fingers.size >= 2) { const [a, b] = [...fingers.values()], d = hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; view.x -= (mx - pinch.x) / view.s; view.z -= (my - pinch.y) / view.s; zoom(d / (pinch.d || 1), mx, my); pinch = { d, x: mx, y: my }; return; }
    if (!act) return; if (!act.moved && hypot(X - act.X, Y - act.Y) < (act.touch ? 9 : 4)) return; const x = wx(X), z = wz(Y);
    if (!act.moved) { act.moved = true; if (act.h || act.drag) { act.was = JSON.stringify(M); if (act.drag && !same(act.drag, sel)) pickOne(act.drag); const o = sel.t === 'item' ? M.items[sel.i] : null; act.from = o ? structuredClone(o) : sel.t === 'node' ? [...M.nodes[sel.k]] : sel.t === 'road' ? [0, 1].map(i => [...M.nodes[M.roads[sel.i][i]]]) : [...M.gates[sel.i]]; } }
    dirty = true;
    if (act.add) { ghost = KINDS[act.add].rect ? drawn(act.add, act.x, act.z, x, z) : { k: act.add, x: snap(x), z: snap(z) }; return; }
    if (act.pan) { view.x = clamp(act.vx - (X - act.X) / view.s, -230, 230); view.z = clamp(act.vz - (Y - act.Y) / view.s, -230, 230); return; }
    const dx = x - act.x, dz = z - act.z, w = act.from; 
    if (act.h?.rot) { const o = M.items[sel.i]; o.a = turn(snap(atan2(z - o.z, x - o.x) / RAD - 90, e.shiftKey ? 1 : 5)); }
    else if (act.h) resize(M.items[sel.i], act.h, x, z, w);
    else if (sel.t === 'item') { const o = M.items[sel.i], k = e.altKey ? .1 : full(o).w < 4 ? .5 : 1; o.x = clamp(w.x + snap(dx, k), -215, 215); o.z = clamp(w.z + snap(dz, k), -215, 215); }
    else if (sel.t === 'node') { if (!FIXED[sel.k]) M.nodes[sel.k] = [inX(w[0] + dx), inX(w[1] + dz)]; }
    else if (sel.t === 'road') { const q = M.roads[sel.i]; for (const i of [0, 1]) if (!FIXED[q[i]]) M.nodes[q[i]] = [inX(w[i][0] + dx), inX(w[i][1] + dz)]; }
    else { const i = roadAt(x, z, 14); M.gates[sel.i] = (i >= 0 ? onAxis(i, x, z) : [x, z]).map(v => snap(v, .5)); }
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return; if (pinch) { if (!fingers.size) pinch = null; return; } const a = act; act = null; if (!a) return; const [X, Y] = px(e), x = wx(X), z = wz(Y);
    if (e.type === 'pointercancel') { if (a.was) M = JSON.parse(a.was); ghost = null; dirty = true; return; }
    if (a.add) { const K = KINDS[a.add], o = a.moved && K.rect ? drawn(a.add, a.x, a.z, x, z) : drawn(a.add, x, z, x, z); ghost = null; M.items.push(o); if (K.rect) { tool = 'select'; sel = { t: 'item', i: M.items.length - 1 }; } commit(); return; }
    if (a.moved) { if (a.was) { if (sel.t === 'node') { const p = M.nodes[sel.k], k = Object.keys(M.nodes).find(q => q !== sel.k && hypot(M.nodes[q][0] - p[0], M.nodes[q][1] - p[1]) < 3.5); if (k && !FIXED[sel.k]) { const from = sel.k; sel = { t: 'node', k }; merge(from, k); if (!M.nodes[k]) sel = null; } } else if (sel.t === 'road' && (M.nodes[M.roads[sel.i][0]] + '') === (M.nodes[M.roads[sel.i][1]] + '')) M = JSON.parse(a.was); commit(); } return; }
    if (a.only) return; if (tool === 'road') return roadClick(x, z, a.r); if (tool === 'route') return routeClick(x, z, a.r); if (tool === 'gate') return a.s ? pickOne(a.s) : gateClick(x, z); if (a.h) return; if ((!a.s || a.s.t === 'item' && KINDS[M.items[a.s.i].k].big) && pinned(x, z)) { pickOne(null); return tell('Это закреплено: угловые дома и отбойники сужают стартовую улицу'); } pickOne(a.s || null);
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('dblclick', () => { if (tool === 'road' && chain) endRoad(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .002), ...px(e)); }, { passive: false });
  let hover = null, space = false;
  function mute(e) { if (e.code === 'Space') space = false; e.stopImmediatePropagation(); }
  function key(e) {                             // игра этих нажатий не видит
    e.stopImmediatePropagation(); if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.code === 'Escape' || e.code === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); return; } const ctrl = e.ctrlKey || e.metaKey, c = e.code; if (!sheet.hidden) { if (c === 'Escape') shut(); return; }
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[c];
    if (ctrl && c === 'KeyZ') e.shiftKey ? redo() : undo(); else if (ctrl && c === 'KeyY') redo(); else if (ctrl && c === 'KeyD') copy(); else if (ctrl) return; else if (c === 'Delete' || c === 'Backspace') remove(); else if (c === 'KeyR') rotate(e.shiftKey ? 15 : 90); else if (c === 'Space') { if (e.target.tagName === 'BUTTON') return; space = true; }
    else if (c === 'Escape') { if (tool === 'road' && chain) endRoad(); else if (tool !== 'select') setTool('select'); else pickOne(null); } else if (move) { if (sel?.t === 'item') { const o = M.items[sel.i]; o.x += move[0]; o.z += move[1]; commit(); } else if (sel?.t === 'node' && !FIXED[sel.k]) { const p = M.nodes[sel.k]; p[0] = inX(p[0] + move[0]); p[1] = inX(p[1] + move[1]); commit(); } else { view.x += move[0] * 40 / view.s; view.z += move[1] * 40 / view.s; dirty = true; } }
    else if (c === 'Equal' || c === 'NumpadAdd') zoom(1.25, W / 2, H / 2); else if (c === 'Minus' || c === 'NumpadSubtract') zoom(.8, W / 2, H / 2); else return; e.preventDefault();
  }
  addEventListener('keydown', key, true); addEventListener('keyup', mute, true);

  /* ---- картинка ---- */
  const rect = (x, z, w, d, a, c) => { g.save(); g.translate(x, z); g.rotate(a); if (c) { g.fillStyle = c; g.fillRect(-w / 2, -d / 2, w, d); } else g.strokeRect(-w / 2, -d / 2, w, d); g.restore(); }, dot = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  const label = (t, x, z, size = 12, c = '#231a16', back = '#f6ecd6d9') => { g.save(); g.translate(x, z); g.scale(1 / view.s, 1 / view.s); g.font = `600 ${size}px Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + 8; if (back) { g.fillStyle = back; g.fillRect(-w / 2, -size * .7, w, size * 1.4); } g.fillStyle = c; g.fillText(t, 0, .5); g.restore(); };
  const pinned = (x, z) => city?.PINNED.some(([, cx, cz, hx, hz, a]) => { const dx = x - cx, dz = z - cz; return abs(dx * cos(a) + dz * sin(a)) < hx + 1 && abs(dz * cos(a) - dx * sin(a)) < hz + 1; });
  const rowName = (o, f) => { const n = cuts(o.k, f.w).length - 1; return KINDS[o.k].n + (n > 1 ? ' × ' + n : ''); };
  function drawItem(o, hot) {
    const K = KINDS[o.k], f = full(o), a = (o.a || 0) * RAD, s = view.s, thin = 1 / s; if (o.k === 'barrel') { for (let i = 0; i < f.n; i++) { const u = i === 2 ? .33 : i * .66, v = i === 2 ? .58 : 0; dot(o.x + u * cos(a) - v * sin(a), o.z + u * sin(a) + v * cos(a), max(.35, 1.6 / s), K.c); } if (hot) ring(o, f, a); return; }
    if (o.k === 'tree') { dot(o.x, o.z, 1.7 * f.s, ['#35573a', '#7c9a48', '#5d7d3c', '#56713a', '#6f7d3a'][f.sort]); if (hot) ring(o, f, a); return; }
    g.save(); g.translate(o.x, o.z); g.rotate(a); g.translate(K.off || 0, 0); const w = max(f.w, 3 / s), d = max(f.d, 3 / s);
    if (o.k === 'ramp' || o.k === 'hill') { const q = g.createLinearGradient(-w / 2, 0, w / 2, 0); if (o.k === 'ramp') { q.addColorStop(0, '#7a4a22'); q.addColorStop(1, '#ffc46b'); } else { q.addColorStop(0, '#8a7040'); q.addColorStop(.5, '#ffe09a'); q.addColorStop(1, '#8a7040'); } g.fillStyle = q; g.fillRect(-w / 2, -d / 2, w, d); if (o.k === 'ramp' && w * s > 16) { g.fillStyle = '#231a16'; const m = min(w, d) * .28; g.beginPath(); g.moveTo(m, 0); g.lineTo(-m, -m); g.lineTo(-m * .4, 0); g.lineTo(-m, m); g.fill(); } }
    else if (K.round) { g.fillStyle = K.c; g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fill(); }
    else {
      g.fillStyle = o.k === 'container' ? { boxRed: '#9c3f2c', boxBlue: '#3f6272', boxGreen: '#5c6e47' }[f.mat] : K.c; if (o.k === 'panel' && f.arch) g.globalAlpha = .45; if (o.k === 'station') { g.fillRect(-11.3, -23, 22.6, 14); g.fillStyle = '#b9b2a4'; g.fillRect(-w / 2, -9.3, w, 6); } else g.fillRect(-w / 2, -d / 2, w, d); g.globalAlpha = 1;
      if (K.g === 'home' && f.d * s > 8 && o.k !== 'slab') { const v = o.k === 'station' ? -23 : d / 2 - 1.4, c = cuts(o.k, f.w); g.fillStyle = '#231a1699'; for (let i = 1; i < c.length; i++) g.fillRect(c[i - 1] + (c[i] - c[i - 1]) * .2, o.k === 'townhouse' && !(i & 1) ? .5 - d / 2 : v, (c[i] - c[i - 1]) * .6, .9); }       // тёмная полоса у каждого дома - фасад с дверями
      { const c = cuts(o.k, f.w); g.fillStyle = '#231a16'; for (let i = 1; i < c.length - 1; i++) g.fillRect(c[i] - 1 / s, -d / 2, 2 / s, d); }                                  // стены между домами ряда
      if (o.k === 'arrow') { g.fillStyle = '#231a16'; const q = f.dir; g.beginPath(); g.moveTo(-q * 1, -.3); g.lineTo(q * 1.2, 0); g.lineTo(-q * 1, .3); g.fill(); }
      if (o.k === 'crane') { g.fillStyle = '#d29a2c99'; g.fillRect(-28, -.6, 42, 1.2); } g.strokeStyle = '#231a1666'; g.lineWidth = thin; if (o.k !== 'station') g.strokeRect(-w / 2, -d / 2, w, d);
    }
    g.restore(); if (hot) ring(o, f, a);
  }
  function ring(o, f, a) { g.strokeStyle = '#c6281c'; g.lineWidth = 2.5 / view.s; const k = KINDS[o.k].off || 0; rect(o.x + k * cos(a), o.z + k * sin(a), f.w + 3 / view.s, f.d + 3 / view.s, a); }
  function drawRoads() {
    const country = M.style === 'village', SIDE = country ? '#7b8450' : '#a39a8a', TAR = country ? '#7a5a3c' : '#5a5854';
    const line = (r, w, c) => { const A = M.nodes[r[0]], B = M.nodes[r[1]]; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); }; g.lineCap = 'round';
    for (const r of M.roads) if (!r[3]) line(r, r[2] + 6, SIDE); for (const r of M.roads) if (r[3] === 'dirt') line(r, r[2] - .8, '#7a5a3c'); for (const r of M.roads) if (r[3] === 'square') { g.lineCap = 'butt'; line(r, 5.2, '#8d8073'); g.lineCap = 'round'; } for (const r of M.roads) if (!r[3]) line(r, r[2], TAR);
    const { wide, narrow, from, to } = START_ROAD; g.fillStyle = TAR; g.beginPath(); for (const [x, z] of [[-174, wide], [from, wide], [to, narrow], [-60, narrow], [-60, -narrow], [to, -narrow], [from, -wide], [-174, -wide]]) g.lineTo(x, z); g.fill(); dot(-60, 0, 7, TAR);
    g.strokeStyle = '#d9cfba'; g.lineWidth = max(.18, .7 / view.s); g.setLineDash([3, 4]); g.lineCap = 'butt'; for (const r of M.roads) if (!r[3]) { g.beginPath(); g.moveTo(...M.nodes[r[0]]); g.lineTo(...M.nodes[r[1]]); g.stroke(); } g.setLineDash([]);
    g.fillStyle = '#f6ecd6'; for (const [x, z] of GRID) g.fillRect(x - 2.4, z - 1, 4.8, 2); for (let i = 0; i < 2; i++) for (let j = -9; j < 9; j++) if (i + j & 1) g.fillRect(-152 + i * .8, j * .8, .8, .8); rect(TARGET[0], TARGET[1], 5, 2, TARGET[2], '#b8451b'); rect(CRASH.wall - 12, CRASH.z, 24, 6.8, 0, '#cf9f3455'); rect(CRASH.wall + 1, CRASH.z, 2, 14, 0, '#c6281c');
  }
  function paint() {
    const s = view.s; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2c4a30'; g.fillRect(0, 0, cv.width, cv.height); const k = cv.width / W; g.setTransform(k * s, 0, 0, k * s, k * (W / 2 - view.x * s), k * (H / 2 - view.z * s));
    rect(0, 0, EDGE * 2, EDGE * 2, 0, '#7b8450'); const items = M.items, hot = sel?.t === 'item' ? sel.i : -1, seen = (x, z, r) => abs(x - view.x) < W / 2 / s + r && abs(z - view.z) < H / 2 / s + r;
    for (const o of items) if (KINDS[o.k].g === 'ground') { const f = full(o), a = (o.a || 0) * RAD; if (o.k === 'rails') { rect(o.x, o.z, f.w, f.d, a, '#7d756a'); for (const q of [-.76, .76]) rect(o.x - q * sin(a), o.z + q * cos(a), f.w, .3, a, '#c9ced2'); } else if (o.k === 'pond') dot(o.x, o.z, f.w / 2, COVER.water); else { if (f.mat === 'parking') g.globalAlpha = .4; rect(o.x, o.z, f.w, f.d, a, COVER[f.mat]); g.globalAlpha = 1; } }
    drawRoads();
    if (city) { for (const t of city.TREES) if (!t[4] && seen(t[0], t[1], 3)) dot(t[0], t[1], 1.7 * t[2], ['#35573a', '#7c9a48', '#5d7d3c', '#56713a', '#6f7d3a'][t[3]]); }
    for (const o of items) if (o.k === 'forest' || o.k === 'glade') { g.strokeStyle = o.k === 'forest' ? '#1d3a22' : '#e8f0a0'; g.lineWidth = 1.5 / s; g.setLineDash([6 / s, 5 / s]); const f = full(o); rect(o.x, o.z, f.w, f.d, (o.a || 0) * RAD); g.setLineDash([]); }
    if (city) for (const [, x, z, hx, hz, a, , , , mat] of city.PINNED) {                                        // закреплено у старта: угловые дома, отбойники, стена краш-теста
      if (mat) { rect(x, z, hx * 2, max(hz * 2, 2 / s), a, mat === 'hazard' ? '#c6281c' : '#a59b8b'); continue; }
      rect(x, z, hx * 2, hz * 2, a, KINDS.panel.c); g.strokeStyle = '#231a16'; g.lineWidth = 1 / s; rect(x, z, hx * 2, hz * 2, a); if (s > 4) label('Угловой дом', x, z, 11);
    }
    items.forEach((o, i) => { const K = KINDS[o.k]; if (K.g === 'ground' || o.k === 'forest' || o.k === 'glade') return; if (seen(o.x, o.z, 60)) drawItem(o, false); });
    if (city) { for (const [x, z, a, dir] of city.ARROWS) { rect(x, z, 3.6, max(.9, 3 / s), a, '#e0a21c'); if (s > 5) { g.save(); g.translate(x, z); g.rotate(a); g.fillStyle = '#231a16'; g.beginPath(); g.moveTo(-dir, -.35); g.lineTo(dir * 1.2, 0); g.lineTo(-dir, .35); g.fill(); g.restore(); } } if (s > 2.5) for (const b of city.BLOCKS) if (b[9] === 'lamp' && seen(b[1], b[2], 2)) dot(b[1], b[2], max(.4, 1.6 / s), '#f2d58a'); }
    if (s > 4) for (const o of items) { const K = KINDS[o.k], f = full(o); if (K.g !== 'ground' && K.g !== 'nature' && max(f.w, f.d) * s > 60 && seen(o.x, o.z, 5)) label(rowName(o, f), o.x, o.z, 11); }
    /* круг заезда */
    const R = tool === 'route' ? chain : M.route; if (R.length > 1) { const closed = tool !== 'route'; g.lineJoin = 'round'; for (const [w, c] of [[5, '#231a16aa'], [3, '#ffb21c']]) { g.strokeStyle = c; g.lineWidth = w / s; g.beginPath(); for (const q of R) g.lineTo(...M.nodes[q]); if (closed) g.closePath(); g.stroke(); }
      R.forEach((q, i) => { if (!closed && i === R.length - 1) return; const A = M.nodes[q], B = M.nodes[R[(i + 1) % R.length]], x = A[0] + (B[0] - A[0]) * .3, z = A[1] + (B[1] - A[1]) * .3; g.save(); g.translate(x, z); g.rotate(atan2(B[1] - A[1], B[0] - A[0])); g.fillStyle = '#ffb21c'; g.strokeStyle = '#231a16'; g.lineWidth = 1 / s; const m = 7 / s; g.beginPath(); g.moveTo(m, 0); g.lineTo(-m, -m); g.lineTo(-m, m); g.closePath(); g.fill(); g.stroke(); g.restore(); }); }
    if (sel?.t === 'road') { const r = M.roads[sel.i]; g.strokeStyle = '#c6281c'; g.lineWidth = 3 / s; const A = M.nodes[r[0]], B = M.nodes[r[1]], l = hypot(B[0] - A[0], B[1] - A[1]) || 1; rect((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, l, r[2], atan2(B[1] - A[1], B[0] - A[0])); }
    const nodeR = (tool === 'road' || tool === 'route' ? 6 : 4.5) / s; for (const q in M.nodes) { const p = M.nodes[q], on = sel?.t === 'node' && sel.k === q || chain === q; dot(...p, nodeR * (on ? 1.6 : 1) + 1.5 / s, '#231a16'); dot(...p, nodeR * (on ? 1.6 : 1), on ? '#c6281c' : FIXED[q] ? '#a8a8a8' : '#fff'); }
    if (typeof chain === 'string' && hover && !touch) { g.strokeStyle = '#ffffffaa'; g.lineWidth = road.w; g.beginPath(); g.moveTo(...M.nodes[chain]); g.lineTo(...hover); g.stroke(); }
    M.gates.forEach((p, i) => { const on = sel?.t === 'gate' && sel.i === i; dot(...p, 12 / s, '#231a16'); dot(...p, 10.5 / s, on ? '#c6281c' : '#f2c230'); label(String(i + 1), ...p, 12, on ? '#fff' : '#231a16', null); });
    if (hot >= 0) { const o = items[hot]; if (KINDS[o.k].big) ring(o, full(o), (o.a || 0) * RAD); else drawItem(o, true); for (const h of handles(o)) { if (h.rot) { g.strokeStyle = '#c6281c'; g.lineWidth = 1.5 / s; g.beginPath(); g.moveTo(...world(o, KINDS[o.k].off || 0, full(o).d / 2)); g.lineTo(...h.p); g.stroke(); dot(...h.p, 8 / s, '#c6281c'); dot(...h.p, 5 / s, '#fff'); } else { rect(...h.p, 13 / s, 13 / s, (o.a || 0) * RAD, '#c6281c'); rect(...h.p, 9 / s, 9 / s, (o.a || 0) * RAD, '#fff'); } } }
    if (ghost) { g.globalAlpha = .75; if (KINDS[ghost.k].big) rect(ghost.x, ghost.z, ghost.w, ghost.d, (ghost.a || 0) * RAD, KINDS[ghost.k].c); else drawItem(ghost, true); g.globalAlpha = 1; if (KINDS[ghost.k].rect) label(`${round(ghost.w)} × ${round(ghost.d)} м${cuts(ghost.k, ghost.w).length > 2 ? ', домов: ' + (cuts(ghost.k, ghost.w).length - 1) : ''}`, ghost.x, ghost.z, 13); }
    for (const p of list) { g.strokeStyle = p.bad ? '#ff2a1a' : '#ffb21c'; g.lineWidth = 3 / s; g.beginPath(); g.arc(p.x, p.z, 15 / s, 0, 7); g.stroke(); }
    if (mark) { const q = (mark.till - performance.now()) / 2500; if (q <= 0) mark = null; else { g.strokeStyle = '#fff'; g.lineWidth = 4 / s; g.beginPath(); g.arc(mark.x, mark.z, (18 + 40 * (q * 4 % 1)) / s, 0, 7); g.stroke(); dirty = true; } }
    /* линейка */
    g.setTransform(k, 0, 0, k, 0, 0); const step = [5, 10, 20, 50, 100].find(v => v * s > 60) || 100, X = root.clientWidth < 760 ? 12 : 236, Y = H - (root.clientWidth < 760 ? 74 : 16); g.fillStyle = '#f6ecd6'; g.fillRect(X, Y, step * s, 4); g.font = '600 12px Arial,sans-serif'; g.textAlign = 'left'; g.fillText(step + ' м', X, Y - 6);
  }
  function size() { const r = root.getBoundingClientRect(), k = min(2, devicePixelRatio || 1); if (!r.width || !r.height) return; W = r.width; H = r.height; cv.width = round(W * k); cv.height = round(H * k); if (!view.s) { view.s = at ? 4 : min(W - (W < 760 ? 10 : 480), H - (W < 760 ? 120 : 70)) / 400; if (!at) view.z = (W < 760 ? 0 : -27) / view.s; } dirty = true; }
  const ro = new ResizeObserver(size); ro.observe(root); size();
  function loop() { if (!open) return; if (dirty && W) { dirty = false; paint(); } requestAnimationFrame(loop); }
  check(); props(); buttons(); loop(); if (resumed) tell('Продолжаем с того места, где ты остановился');
  if (import.meta.env.DEV || location.hash === '#lab') window.ED = { get map() { return M; }, get sel() { return sel; }, get list() { return list; }, get tool() { return tool; }, view, setTool, at: (x, z) => [(x - view.x) * view.s + W / 2, (z - view.z) * view.s + H / 2], finish, cv };
}
