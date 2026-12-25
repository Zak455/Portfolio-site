// Reprints the downloadable PDFs from their pages, so they always match the site:
//   /cv/      → src/assets/cv/Fuzail-Khan-CV.pdf             (must stay 1 page)
//   /cv/ats/  → src/assets/cv/Fuzail-Khan-CV-ATS.pdf         (must stay 1 page)
//   /cv/motion/ → src/assets/cv/Fuzail-Khan-CV-Visual-Motion.pdf (must stay 1 page)
//   /deck/    → src/assets/cv/Fuzail-Khan-Portfolio-Deck.pdf (one page per slide)
// A PDF whose page count comes out wrong is NOT replaced; the old one stays and a
// warning is printed (and shown on the GitHub Actions run).
//
// Run from the repo root after `npm run build`, with `npm run preview` on :4173:
//   node tools/refresh-pdfs.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, copyFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BASE || 'http://localhost:4173';
const BROWSER = process.env.BROWSER || process.env.EDGE
  || (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : 'google-chrome');

const pages = (file) => (readFileSync(file, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const slides = () => (readFileSync(path.join(root, 'dist', 'deck', 'index.html'), 'utf8').match(/<section class="slide[\s"]/g) || []).length;

const JOBS = [
  { url: '/cv/', file: 'Fuzail-Khan-CV.pdf', expect: () => 1 },
  { url: '/cv/ats/', file: 'Fuzail-Khan-CV-ATS.pdf', expect: () => 1 },
  { url: '/cv/motion/', file: 'Fuzail-Khan-CV-Visual-Motion.pdf', expect: () => 1 },
  { url: '/deck/', file: 'Fuzail-Khan-Portfolio-Deck.pdf', expect: slides },
];

const tmp = mkdtempSync(path.join(tmpdir(), 'pdf-'));
let warned = 0;
for (const job of JOBS) {
  const out = path.join(tmp, job.file);
  const args = ['--headless=new', '--no-pdf-header-footer', '--virtual-time-budget=8000', `--user-data-dir=${path.join(tmp, 'profile')}`,
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
    `--print-to-pdf=${out}`, BASE + job.url];
  spawnSync(BROWSER, args, { stdio: 'ignore', timeout: 120000 });
  if (!existsSync(out)) { console.log(`::warning::${job.file}: the browser produced no PDF; kept the old one`); warned++; continue; }
  const got = pages(out), want = job.expect();
  if (got !== want) { console.log(`::warning::${job.file}: ${got} page(s), expected ${want}; kept the old one. Fix the layout, then rerun.`); warned++; continue; }
  let finalOut = out;
  if (job.file === 'Fuzail-Khan-Portfolio-Deck.pdf') {
    const opt = path.join(tmp, 'opt-' + job.file);
    const gs = spawnSync('gs', ['-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.4', '-dPDFSETTINGS=/ebook', '-dNOPAUSE', '-dQUIET', '-dBATCH', `-sOutputFile=${opt}`, out], { stdio: 'ignore' });
    if (gs.status === 0 && existsSync(opt) && pages(opt) === want) finalOut = opt;
  }
  copyFileSync(finalOut, path.join(root, 'src', 'assets', 'cv', job.file));
  console.log(`${job.file}: ${got} page(s), updated`);
}
if (warned) console.log(`${warned} PDF(s) left unchanged.`);
