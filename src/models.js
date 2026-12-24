/* Модели из мопедной игры, упакованные tools/models.js: одноцветные грани, без текстур */
import data from './assets/models.bin?inline';

const raw = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0)), size = new DataView(raw.buffer).getUint32(0, true), up = n => n + 3 & ~3;
/* имя -> { pos: int16 в мм, nor: int8, col: номер цвета, idx, colors, min, max }; перед модели смотрит в +z */
export const MODELS = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size)));
let at = 4 + size;
for (const m of Object.values(MODELS)) {
  m.pos = new Int16Array(raw.buffer, at, m.v * 3); at += up(m.v * 6); m.nor = new Int8Array(raw.buffer, at, m.v * 3); at += up(m.v * 3);
  m.col = raw.subarray(at, at + m.v); at += up(m.v); m.idx = new Uint16Array(raw.buffer, at, m.i); at += up(m.i * 2);
}
