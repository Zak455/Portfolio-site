// Packages Hollowmere (the full game: Case 01 and Case 02) as upload-ready zips for game portals.
//
//   node tools/package-hollowmere.mjs              -> itch.io + CrazyGames zips
//   node tools/package-hollowmere.mjs crazygames   -> one target
//
// Output: dist/hollowmere/<target>/ (unzipped) and dist/hollowmere-<target>.zip
// Each zip has index.html at its root and relative paths only, so it runs from any folder or CDN.
// The game has no outbound links, so both builds are the same game.
// The CrazyGames build also loads their SDK v3 (Data Module saves, mute setting, gameplay events);
// its game script moves to js/game.js so it can start after the SDK, and gore starts switched off there.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src/public/play/hollowmere');
const OUT = join(ROOT, 'dist/hollowmere');
const TARGETS = {
  itch: {},
  crazygames: { sdk: 'https://sdk.crazygames.com/crazygames-sdk-v3.js', goreDefault: false },
};

function dirSize(d) {
  return readdirSync(d).reduce((s, f) => { const p = join(d, f), st = statSync(p); return s + (st.isDirectory() ? dirSize(p) : st.size); }, 0);
}
function fileCount(d) {
  return readdirSync(d).reduce((s, f) => { const p = join(d, f); return s + (statSync(p).isDirectory() ? fileCount(p) : 1); }, 0);
}
function replaceOnce(s, a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`Expected one "${a.slice(0, 50)}", found ${n}`);
  return s.replace(a, b);
}

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TARGETS);
for (const name of wanted) {
  const t = TARGETS[name];
  if (!t) throw new Error(`Unknown target ${name}; use ${Object.keys(TARGETS).join(', ')}`);
  const dir = join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(SRC, dir, { recursive: true });

  let html = readFileSync(join(dir, 'index.html'), 'utf8').replaceAll('/play/hollowmere/', '');
  if (t.sdk) {
    const open = '<script>(()=>{', close = '</script>\n</body>';
    const a = html.indexOf(open), b = html.lastIndexOf(close);
    if (a < 0 || b < a || html.indexOf(open, a + 1) >= 0) throw new Error('Could not find the single game script');
    let js = html.slice(a + '<script>'.length, b);
    // saves and settings go through window.HM_STORE (the SDK Data Module, or localStorage)
    const n = js.split('localStorage.').length - 1;
    if (n !== 5) throw new Error(`Expected 5 localStorage calls in the game, found ${n}`);
    js = js.replaceAll('localStorage.', 'HM_STORE.');
    if (t.goreDefault === false) js = replaceOnce(js, 'x2("hm-gore", !0)', 'x2("hm-gore", !1)');
    mkdirSync(join(dir, 'js'), { recursive: true });
    writeFileSync(join(dir, 'js/game.js'), js);
    cpSync(join(ROOT, 'tools/crazygames-hollowmere-glue.js'), join(dir, 'js/portal-sdk.js'));
    html = html.slice(0, a) + `<script src="${t.sdk}"></script>\n<script src="js/portal-sdk.js"></script>\n` + html.slice(b + '</script>\n'.length);
  }
  if (/(src|href)="\/(?!\/)/.test(html)) throw new Error('index.html still has an absolute path');
  writeFileSync(join(dir, 'index.html'), html);

  const zip = join(ROOT, `dist/hollowmere-${name}.zip`);
  rmSync(zip, { force: true });
  // zip on Linux/macOS; Windows has no zip CLI, so fall back to PowerShell's Compress-Archive
  if (process.platform === 'win32') execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${dir}\\*' -DestinationPath '${zip}' -Force`]);
  else execFileSync('zip', ['-qr9', zip, '.'], { cwd: dir });
  console.log(`${name}: ${fileCount(dir)} files, ${(dirSize(dir) / 1e6).toFixed(1)} MB unpacked, ${(statSync(zip).size / 1e6).toFixed(1)} MB zip -> ${zip}`);
}
