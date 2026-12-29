/* Музыка: в меню спокойная, в заезде быстрая, у каждой трассы своя (tools/metal_menu.py, metal.py, metal_village.py, metal_plant.py; какая где - song в TRACKS в city.js). Идёт через общий выход, поэтому слушается кнопки «Звук» и притихает на взрывах */
import menu from './assets/menu.mp3?inline';
import race from './assets/metal.mp3?inline';
import village from './assets/metal-village.mp3?inline';
import plant from './assets/metal-plant.mp3?inline';
import { MUSIC } from './config.js';
import { sound } from './audio.js';

const files = { menu, race, village, plant }, songs = {};      // songs: разобранные mp3
let now = null;                                // что играет: { name, s, g }
async function load(ac, name) {
  if (!name || name in songs) return; songs[name] = null;             // не разобрался - без музыки
  try { const d = files[name]; songs[name] = await ac.decodeAudioData(Uint8Array.from(atob(d.slice(d.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer); } catch (e) { console.warn(name, e); }
}
/* раз в кадр: name - что играть ('menu', 'race', 'village', 'plant') или null - молчать, каждый раз с начала; race - музыка выбранной трассы, готовится заранее.
   Разобранная песня занимает около 35 МБ, поэтому музыка другой трассы выбрасывается */
export function music(name, race) {
  const ac = sound.ac; if (!ac) return; load(ac, name); load(ac, race);
  if (race) for (const s in songs) if (s !== 'menu' && s !== race && s !== name && songs[s]) delete songs[s];
  if (now?.name === name || !now && !songs[name]) return;
  const t = ac.currentTime;
  if (now) { const { fade } = MUSIC[now.name], { s, g } = now; g.gain.setTargetAtTime(0, t, fade / 4); s.stop(t + fade); now = null; }
  if (!songs[name]) return;
  const m = MUSIC[name], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = songs[name]; s.loop = true; s.loopStart = m.from; s.loopEnd = m.from + m.length;
  if (m.rise) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(m.gain, t, m.rise / 3); } else g.gain.value = m.gain;
  s.connect(g).connect(sound.out); s.onended = () => g.disconnect(); s.start(t, m.from); now = { name, s, g };
}
