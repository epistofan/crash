/* Музыка: в меню спокойная, в заезде быстрая (tools/metal_menu.py, tools/metal.py). Идёт через общий выход, поэтому слушается кнопки «Звук» и притихает на взрывах */
import menu from './assets/menu.mp3?inline';
import race from './assets/metal.mp3?inline';
import { MUSIC } from './config.js';
import { sound } from './audio.js';

const files = { menu, race }, songs = {};      // songs: разобранные mp3
let now = null;                                // что играет: { name, s, g }
async function load(ac) {
  for (const name in files) songs[name] = null;                      // не разобрался - без музыки
  for (const name in files) try { const d = files[name]; songs[name] = await ac.decodeAudioData(Uint8Array.from(atob(d.slice(d.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer); } catch (e) { console.warn(name, e); }
}
/* раз в кадр: 'menu', 'race' или null - молчать. Каждый раз с начала */
export function music(name) {
  const ac = sound.ac; if (!ac) return; if (!('menu' in songs)) load(ac); if (now?.name === name || !now && !songs[name]) return;
  const t = ac.currentTime;
  if (now) { const { fade } = MUSIC[now.name], { s, g } = now; g.gain.setTargetAtTime(0, t, fade / 4); s.stop(t + fade); now = null; }
  if (!songs[name]) return;
  const m = MUSIC[name], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = songs[name]; s.loop = true; s.loopStart = m.from; s.loopEnd = m.from + m.length;
  if (m.rise) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(m.gain, t, m.rise / 3); } else g.gain.value = m.gain;
  s.connect(g).connect(sound.out); s.onended = () => g.disconnect(); s.start(t, m.from); now = { name, s, g };
}
