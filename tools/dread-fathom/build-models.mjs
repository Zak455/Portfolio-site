// Sculpts the monsters and writes them where the game loads them:
//   node tools/dread-fathom/build-models.mjs [leviathan] [maw] [arm]
import { writeFileSync } from 'node:fs';
import { BEAST_PARTS } from './beasts.mjs';
import { join, pack } from './clay.mjs';
import { gzipSync } from 'node:zlib';
const out = new URL('../../src/public/play/dread-fathom/assets/', import.meta.url);
const NAMES = ['leviathan', 'maw', 'arm'], want = process.argv.length > 2 ? process.argv.slice(2) : NAMES;
for (const name of want) {
  const { v, i } = join(BEAST_PARTS.filter(([k]) => NAMES[k] === name).map(([, make]) => make()));
  const file = pack({ v, i }, (jaw, mo) => [Math.floor(mo + 1e-4), (mo - Math.floor(mo + 1e-4)) / 0.9, jaw]);
  writeFileSync(new URL(name + '.mesh', out), gzipSync(file, { level: 9 })); console.log(name, v.length / 8, 'vertices', i.length / 3, 'triangles', (file.length / 1024) | 0, 'KB');
}
