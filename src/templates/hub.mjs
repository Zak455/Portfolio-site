import { esc, ctaBand, arrowRight } from './components.mjs';
import { moreCard } from './home.mjs';
import { motionWorkSection } from './motion.mjs';

// Index pages for /work/ and /play/, so the parent of every case study and game URL works.
function hubHead({ title, lead, crumb }) {
  return `<section class="mo-hero" aria-labelledby="hub-title">
  <div class="wrap">
    <h1 class="mo-h1" id="hub-title">${esc(title)}</h1>
    <p class="sec-intro">${esc(lead)}</p>
    ${crumb ? `<nav class="mo-chips" aria-label="Related">${crumb}</nav>` : ''}
  </div>
</section>`;
}

export function workIndexPage({ site, projects, motionGroups }) {
  const videos = motionGroups.reduce((n, g) => n + g.items.length, 0);
  const product = projects.filter((p) => !p.personal);
  const lab = projects.filter((p) => p.personal);
  const chip = (href, label, n) => `<a class="mo-chip" href="${href}">${label} <span class="mw-n">${n}</span></a>`;
  // Order: UI/UX, then motion, then games.
  return `${hubHead({ title: 'Work', lead: `${product.length} product case studies from Spintly and OptiSpaces.ai, ${videos} motion pieces, and ${lab.length} playable browser games I designed and engineered.`, crumb: chip('#product-work', 'UI/UX', product.length) + chip('#motion', 'Motion', videos) + chip('#games', 'Games', lab.length) })}
<section class="section" id="product-work" aria-labelledby="pw-t"><div class="wrap">
  <header class="mo-group-head" data-fade><h2 class="mo-h2" id="pw-t">UI/UX</h2><p>Product case studies, from research and flows to the shipped interface.</p></header>
  <div class="more-grid">${product.map(moreCard).join('')}</div>
</div></section>
${motionWorkSection(motionGroups)}
${ctaBand(site, { title: 'Want a walkthrough of any of these?', text: 'Happy to take you through the process, decisions and outcomes of any case study live.', tone: 'tint' })}
<section class="section section--soft" id="games" aria-labelledby="gw-t"><div class="wrap">
  <header class="mo-group-head" data-fade><h2 class="mo-h2" id="gw-t">Games</h2><p>Browser games I designed and engineered. Each one is fully playable.</p><p><a class="text-link" href="/play/">Play all games ${arrowRight}</a></p></header>
  <div class="lab-grid">${lab.map(moreCard).join('')}</div>
</div></section>`;
}

export function playIndexPage({ site, projects }) {
  const games = projects.filter((p) => p.play);
  return `${hubHead({ title: 'Playable browser games', lead: 'Games I designed and built to explore game UX, motion, sound and tactile feel directly in code. Each runs in the browser, no install needed.', crumb: '<a class="mo-chip" href="/work/">All case studies</a><a class="mo-chip" href="/motion/">Motion work</a>' })}
<section class="section" aria-label="Games"><div class="wrap">
  <div class="lab-grid">${games.map(moreCard).join('')}</div>
</div></section>`;
}
