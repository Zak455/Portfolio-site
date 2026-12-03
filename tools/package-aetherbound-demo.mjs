// Packages the Aetherbound web build as a self-contained Chapter 1 demo zip for game portals.
//
//   node tools/package-aetherbound-demo.mjs            -> itch.io + CrazyGames zips
//   node tools/package-aetherbound-demo.mjs itch       -> one target
//
// Output: dist/aetherbound-demo/<target>/ (unzipped) and dist/aetherbound-demo-<target>.zip
// Each zip has index.html at its root, relative paths only, and the Google fonts bundled locally,
// so it runs from any folder or CDN. Demo mode (window.AB_DEMO) ends the game after Chapter 1.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src/public/play/aetherbound');
const OUT = join(ROOT, 'dist/aetherbound-demo');

// Where the end card's "Get the full game" button points. CrazyGames does not allow links out to
// other game sites, so it gets none; swap in the Steam page once it exists.
const TARGETS = {
  itch: { fullUrl: 'https://fuzailgfx.vercel.app/play/aetherbound/' },
  // CrazyGames build also loads their SDK: Data Module saves, mute setting, gameplay events
  crazygames: { fullUrl: '', sdk: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
};
const SKIP = new Set(['STORY.md']); // design notes with spoilers for later chapters
// the demo only reaches Chapter 1, so it ships only Thornwick's music
const skipFile = rel => SKIP.has(rel) || (/^audio\/music-/.test(rel) && rel !== 'audio/music-thornwick.mp3');

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Almendra:wght@400;700&family=Lora:wght@400;500;600;700&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function bundleFonts(dir) {
  const css = await (await fetch(FONT_CSS, { headers: { 'User-Agent': UA } })).text();
  // keep only the latin subset: the game text is English
  const blocks = css.split('/* ').filter(b => b.startsWith('latin */'));
  mkdirSync(join(dir, 'fonts'), { recursive: true });
  let out = '', n = 0;
  for (const b of blocks) {
    const url = b.match(/url\((https:[^)]+)\)/)[1];
    const name = `f${n++}.woff2`;
    writeFileSync(join(dir, 'fonts', name), Buffer.from(await (await fetch(url)).arrayBuffer()));
    out += "/* " + b.replace(url, name);
  }
  if (!n) throw new Error('No fonts found in the Google Fonts CSS');
  writeFileSync(join(dir, 'fonts/fonts.css'), out);
}

function dirSize(d) {
  return readdirSync(d).reduce((s, f) => { const p = join(d, f), st = statSync(p); return s + (st.isDirectory() ? dirSize(p) : st.size); }, 0);
}

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TARGETS);
for (const name of wanted) {
  const t = TARGETS[name];
  if (!t) throw new Error(`Unknown target ${name}; use ${Object.keys(TARGETS).join(', ')}`);
  const dir = join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(SRC, dir, { recursive: true, filter: s => !skipFile(s.slice(SRC.length + 1)) });
  await bundleFonts(dir);
  if (t.sdk) cpSync(join(ROOT, 'tools/crazygames-sdk-glue.js'), join(dir, 'js/portal-sdk.js'));

  let html = readFileSync(join(dir, 'index.html'), 'utf8');
  html = html
    .replaceAll('/play/aetherbound/', '')
    .replace(/<link rel="preconnect"[^>]*>\r?\n/g, '')
    .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link href="fonts/fonts.css" rel="stylesheet">')
    .replace('<title>Aetherbound · Chapter 1: Childhood</title>', '<title>Aetherbound · Demo</title>')
    .replace('<script src="js/data.js"></script>',
      `<script>window.AB_DEMO = true; window.AB_FULL_URL = ${JSON.stringify(t.fullUrl)};</script>\n` +
      (t.sdk ? `<script src="${t.sdk}"></script>\n<script src="js/portal-sdk.js"></script>\n` : '') +
      '<script src="js/data.js"></script>');
  if (/(src|href)="\/(?!\/)/.test(html) || html.includes('fonts.googleapis')) throw new Error('index.html still has an absolute or external path');
  writeFileSync(join(dir, 'index.html'), html);

  const zip = join(ROOT, `dist/aetherbound-demo-${name}.zip`);
  rmSync(zip, { force: true });
  // zip on Linux/macOS; Windows has no zip CLI, so fall back to PowerShell's Compress-Archive
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${dir}\\*' -DestinationPath '${zip}' -Force`]);
  else execFileSync('zip', ['-qr9', zip, '.'], { cwd: dir });
  console.log(`${name}: ${(dirSize(dir) / 1e6).toFixed(1)} MB unpacked, ${(statSync(zip).size / 1e6).toFixed(1)} MB zip -> ${zip}`);
}
