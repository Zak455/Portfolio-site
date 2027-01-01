// Zero-dependency static site build: content/*.mjs + src/templates → dist/
// Run: npm run build   (Vercel runs this on every push)
import { rm, mkdir, cp, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { site } from '../content/site.mjs';
import { projects, sectionOrder, additionalWork } from '../content/projects.mjs';
import { about, experience, education, publications, certifications, capabilities, tools } from '../content/profile.mjs';
import { playground } from '../content/playground.mjs';
import { story, services, faq } from '../content/studio.mjs';
import { layout } from '../src/templates/layout.mjs';
import { homePage } from '../src/templates/home.mjs';
import { caseStudyPage, notFoundPage } from '../src/templates/case-study.mjs';
import { cvPage } from '../src/templates/cv.mjs';
import { cvAtsPage } from '../src/templates/cv-ats.mjs';
import { deckPage } from '../src/templates/deck.mjs';
import { motionPage } from '../src/templates/motion.mjs';
import { workIndexPage, playIndexPage } from '../src/templates/hub.mjs';
import { motionIntro, motionGroups, creatives, wallOrder } from '../content/motion.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('src/assets/', root), new URL('assets/', dist), { recursive: true });
await cp(new URL('src/public/', root), dist, { recursive: true });

// Cache-busting version from the CSS + JS contents.
const hash = createHash('sha1');
for (const f of ['src/assets/css/main.css', 'src/assets/js/main.js']) hash.update(await readFile(new URL(f, root)));
const assetVersion = hash.digest('hex').slice(0, 10);

const pages = [];
const write = async (path, html) => {
  const file = new URL(`.${path}${path.endsWith('/') ? 'index.html' : ''}`, dist);
  await mkdir(new URL('./', file), { recursive: true });
  await writeFile(file, html);
  pages.push(path);
};

await write('/', layout({
  site, path: '/', assetVersion, bodyClass: 'page-home',
  body: homePage({ site, projects, additionalWork, about, experience, education, publications, certifications, capabilities, tools, story, services, faq, motionGroups, motionIntro }),
}));

await write('/work/', layout({
  site, path: '/work/', home: false, assetVersion, bodyClass: 'page-hub',
  title: 'Work',
  description: `UI/UX case studies, motion work and playable browser games by ${site.name}.`,
  body: workIndexPage({ site, projects, motionGroups }),
}));

await write('/play/', layout({
  site, path: '/play/', home: false, assetVersion, bodyClass: 'page-hub',
  title: 'Playable browser games',
  description: `Browser games designed and built by ${site.name}.`,
  body: playIndexPage({ site, projects }),
}));

await write('/motion/', layout({
  site, path: '/motion/', home: false, assetVersion, bodyClass: 'page-motion',
  title: 'Motion & campaign work',
  description: `Product films, launch videos, festive campaigns, UI motion and social creatives by ${site.name}.`,
  body: motionPage({ site, motionIntro, motionGroups, creatives, wallOrder }),
}));

for (const [i, project] of projects.entries()) {
  const next = projects[(i + 1) % projects.length];
  await write(`/work/${project.slug}/`, layout({
    site, path: `/work/${project.slug}/`, home: false, assetVersion, bodyClass: 'page-case',
    title: `${project.name} · ${project.category}`,
    description: `${project.summary} Case study by ${site.name}.`,
    body: caseStudyPage({ site, project, next, sectionOrder }),
  }));
}

// Standalone CV pages (visual + ATS-safe single-column; PDFs are printed from them).
await write('/cv/', cvPage({ site, about, experience, education, publications, certifications, capabilities, tools, projects, coreExpertise: additionalWork.coreExpertise }));
await write('/cv/ats/', cvAtsPage({ site, experience, education, publications, certifications, capabilities }));
await write('/cv/motion/', cvAtsPage({ site, experience, education, publications, certifications, capabilities, version: 'motion' }));

// Unlisted 45-minute Portfolio Interview Deck + Prep Kit (excluded from sitemap.xml).
await write('/deck/', deckPage({ site }));

await writeFile(new URL('404.html', dist), layout({
  site, path: '/404', home: false, assetVersion, bodyClass: 'page-404', title: 'Not found', body: notFoundPage(),
}));

await writeFile(new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .filter((p) => p !== '/deck/')
    .map((p) => `  <url><loc>${site.url}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);

// Cache-bust images: browsers keep /assets/img for a week, so every image URL in
// the generated HTML gets ?v=<content hash>. A replaced screenshot gets a new URL
// and shows straight away; unchanged images stay cached.
const imgHash = new Map();
async function versioned(url) {
  if (!imgHash.has(url)) {
    try { imgHash.set(url, createHash('sha1').update(await readFile(new URL(`.${url}`, dist))).digest('hex').slice(0, 8)); }
    catch { imgHash.set(url, null); }
  }
  const h = imgHash.get(url);
  return h ? `${url}?v=${h}` : url;
}
for (const p of [...pages, '/404.html']) {
  const file = new URL(`.${p}${p.endsWith('/') ? 'index.html' : ''}`, dist);
  let html;
  try { html = await readFile(file, 'utf8'); } catch { continue; }
  // Site rule: never allow long dashes (em-dash or en-dash) in rendered pages.
  if (/[\u2013\u2014]/.test(html)) {
    throw new Error(`Long dash (em-dash or en-dash) found in generated page ${p}. Use short hyphens (-), colons (:) or commas instead.`);
  }
  const urls = [...new Set(html.match(/\/assets\/(?:img|video)\/[^"'\s,)?]+\.(?:webp|png|jpe?g|svg|avif|mp4)(?![?\w])/g) || [])];
  for (const u of urls) html = html.split(u).join(await versioned(u));
  await writeFile(file, html);
}

console.log(`Built ${pages.length} pages -> dist/ (assets v${assetVersion}, ${imgHash.size} images versioned, 0 long dashes)`);
