/* Архив для itch.io: npm run itch кладёт dist/crash-itch.zip, внутри один index.html */
import fs from 'node:fs';
import zlib from 'node:zlib';

const name = Buffer.from('index.html'), data = fs.readFileSync(new URL('../dist/index.html', import.meta.url)), packed = zlib.deflateRawSync(data, { level: 9 }), crc = zlib.crc32(data);
const common = b => { b.writeUInt16LE(20, 0); b.writeUInt16LE(8, 4); b.writeUInt16LE(0x21, 8); b.writeUInt32LE(crc, 10); b.writeUInt32LE(packed.length, 14); b.writeUInt32LE(data.length, 18); b.writeUInt16LE(name.length, 22); return b; };       // версия, сжатие, дата 1980-01-01
const local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
local.writeUInt32LE(0x04034b50, 0); common(local.subarray(4)); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); common(entry.subarray(6));
const at = local.length + name.length + packed.length; end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(entry.length + name.length, 12); end.writeUInt32LE(at, 16);
const zip = Buffer.concat([local, name, packed, entry, name, end]); fs.writeFileSync(new URL('../dist/crash-itch.zip', import.meta.url), zip); console.log('dist/crash-itch.zip,', Math.round(zip.length / 1024), 'КБ');
