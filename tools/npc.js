/* Генератор людей из мопедной игры (epistofan/mopeds_race, src/npc/gen.js) -> src/npcGen.js. Подписи и анимации не нужны, цвета под нынешний three.js, глаза и рот можно задать.
   Запуск: node tools/npc.js ../mopeds_race */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('Нужен путь к mopeds_race');
let s = readFileSync(join(dir, 'src/npc/gen.js'), 'utf8'); const rng = readFileSync(join(dir, 'src/core/util.js'), 'utf8').match(/export function rng\(seed\) \{[\s\S]*?\n\}/)[0].replace('export ', '');
const swap = (a, b) => { const n = s.replace(a, b); if (n === s) throw new Error('В gen.js не нашлось: ' + a); s = n; };
swap(/^import \{ rng \}.*\n/m, ''); swap(/^import \{ tr \}.*\n/m, rng + '\n'); swap(/\/\* -+ animation clips[\s\S]*$/, ''); swap(', clips: makeClips(d)', ''); swap(', skinning: true', '');
swap(/ l: tr\('[^']*'\),/g, ''); swap(/tr\('[^']*'\)/g, "''"); swap(/ \("[^"]*"\)\. One seed/, '. One seed');
swap(/export function shade\(hex, k\) \{.*\}\n/, "export function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(b => Math.min(255, Math.round((n >> b & 255) * k)).toString(16).padStart(2, '0')).join(''); }\n");
swap("rh * 0.84), hb, '#1a1a1a')", "rh * 0.84), hb, s.eyes || '#1a1a1a')"); swap("rh * 0.88), hb, '#6b3a33')", "rh * 0.88), hb, s.mouth || '#6b3a33')");
writeFileSync(new URL('../src/npcGen.js', import.meta.url), '/* Собрано tools/npc.js из мопедной игры, руками не править */\n' + s.trimEnd() + '\n'); console.log('src/npcGen.js', s.length);
