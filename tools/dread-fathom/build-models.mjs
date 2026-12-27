// Sculpts the monsters and the ski and writes them where the game loads them:
//   node tools/dread-fathom/build-models.mjs
import { writeFileSync } from 'node:fs';
import { BEAST_PARTS, beastJoin } from './beasts.mjs';
import { ski } from './ski.mjs';
import { pack } from './clay.mjs';
import { gzipSync } from 'node:zlib';
const out = new URL('../../src/public/play/dread-fathom/assets/', import.meta.url);
const all = beastJoin(BEAST_PARTS.map(([, make]) => make()));
all.at.forEach((r, k) => {
  const idx = all.i.subarray(r.first, r.first + r.count), map = new Map(), v = [], i = new Uint32Array(idx.length);
  idx.forEach((x, n) => { let q = map.get(x); if (q === undefined) { q = v.length / 8; map.set(x, q); for (let d = 0; d < 8; d++) v.push(all.v[x * 8 + d]); } i[n] = q; });
  const file = pack({ v: new Float32Array(v), i }, (jaw, mo) => [Math.floor(mo + 1e-4), (mo - Math.floor(mo + 1e-4)) / 0.9, jaw]);
  writeFileSync(new URL(['leviathan', 'maw', 'arm'][k] + '.mesh', out), gzipSync(file, { level: 9 })); console.log(['leviathan', 'maw', 'arm'][k], v.length / 8, 'vertices', idx.length / 3, 'triangles', (file.length / 1024) | 0, 'KB');
});
const s = ski(), file = pack(s, (ao, m) => [Math.round(m), ao, 0]); writeFileSync(new URL('ski.mesh', out), gzipSync(file, { level: 9 })); console.log('ski', s.v.length / 8, s.i.length / 3, (file.length / 1024) | 0, 'KB');
