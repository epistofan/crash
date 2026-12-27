/* Музыка заезда: tools/metal.py. Идёт через общий выход, поэтому слушается кнопки «Звук» и притихает на взрывах */
import data from './assets/metal.mp3?inline';
import { MUSIC } from './config.js';
import { sound } from './audio.js';

let song = null, now = null;                   // song: разобранный mp3, now: что играет
async function load(ac) {
  song = 'wait';                               // не разобрался - едем без музыки
  try { song = await ac.decodeAudioData(Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer); } catch (e) { console.warn('metal.mp3', e); }
}
/* раз в кадр: играть или молчать. Каждый заезд начинается с начала */
export function music(on) {
  const ac = sound.ac; if (!ac) return; if (!song) load(ac); if (on === !!now || on && song === 'wait') return;
  const t = ac.currentTime;
  if (!on) { now.g.gain.setTargetAtTime(0, t, MUSIC.fade / 4); now.s.stop(t + MUSIC.fade); now = null; return; }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = song; s.loop = true; s.loopStart = MUSIC.from; s.loopEnd = MUSIC.from + MUSIC.length; g.gain.value = MUSIC.gain;
  s.connect(g).connect(sound.out); s.onended = () => g.disconnect(); s.start(t, MUSIC.from); now = { s, g };
}
