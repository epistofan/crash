import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readMap, mapText } from './src/mapFile.js';

/* npm run dev: кнопка «Записать в проект» в редакторе пишет сюда. Файл собирается заново из проверенных полей, чужого в него не попадёт */
const FILES = Object.fromEntries(['map.json', 'village.json', 'zavod.json', 'coop.json'].map(f => [f, fileURLToPath(new URL('./src/' + f, import.meta.url))])); let mine = 0;
const saveMap = {
  name: 'save-map', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__map', (req, res) => {
      const end = (code, text) => { res.statusCode = code; res.setHeader('content-type', 'text/plain; charset=utf-8'); res.end(text); }, from = req.headers.origin;
      if (req.method !== 'POST' || !from || new URL(from).host !== req.headers.host) return end(403, 'Только из редактора');
      const to = FILES[req.url.split('?')[1] || 'map.json']; if (!to) return end(400, 'Нет такой карты'); const parts = []; let size = 0; req.on('data', d => { size += d.length; if (size < 2e6) parts.push(d); });
      req.on('end', () => { try { const text = mapText(readMap(Buffer.concat(parts).toString('utf8'))); mine = Date.now(); fs.writeFileSync(to, text); end(200, 'ok'); } catch (e) { end(400, e.message); } });
    });
  },
  handleHotUpdate({ file }) { if (Object.values(FILES).some(f => f.replaceAll('\\', '/') === file) && Date.now() - mine < 3000) return []; },       // своя запись не перезагружает страницу
};
export default defineConfig({ base: './', assetsInclude: ['**/*.bin'], plugins: [saveMap, viteSingleFile()], build: { target: 'es2022' } });
