import { esc, ctaBand, arrowRight } from './components.mjs';
import { moreCard } from './home.mjs';

// Index pages for /work/ and /play/, so the parent of every case study and game URL works.
function hubHead({ eyebrow, title, lead, crumb }) {
  return `<section class="mo-hero" aria-labelledby="hub-title">
  <div class="wrap">
    <p class="eyebrow">${esc(eyebrow)}</p>
    <h1 class="mo-h1" id="hub-title">${esc(title)}</h1>
    <p class="sec-intro">${esc(lead)}</p>
    ${crumb ? `<nav class="mo-chips" aria-label="Related">${crumb}</nav>` : ''}
  </div>
</section>`;
}

export function workIndexPage({ site, projects }) {
  const product = projects.filter((p) => !p.personal);
  const lab = projects.filter((p) => p.personal);
  return `${hubHead({ eyebrow: 'Work', title: 'All case studies', lead: `${product.length} product case studies from Spintly and OptiSpaces.ai, plus ${lab.length} playable browser builds I designed and engineered.`, crumb: '<a class="mo-chip" href="#product-work">Product work</a><a class="mo-chip" href="#games">Games &amp; prototypes</a><a class="mo-chip" href="/motion/">Motion work</a>' })}
<section class="section" id="product-work" aria-labelledby="pw-t"><div class="wrap">
  <header class="mo-group-head" data-fade><h2 class="mo-h2" id="pw-t">Product work</h2></header>
  <div class="more-grid">${product.map(moreCard).join('')}</div>
</div></section>
<section class="section section--soft" id="games" aria-labelledby="gw-t"><div class="wrap">
  <header class="mo-group-head" data-fade><h2 class="mo-h2" id="gw-t">Games &amp; interactive prototypes</h2><p>Browser games I designed and engineered. Each one is fully playable.</p><p><a class="text-link" href="/play/">Play all games ${arrowRight}</a></p></header>
  <div class="lab-grid">${lab.map(moreCard).join('')}</div>
</div></section>
${ctaBand(site, { eyebrow: 'Hiring?', title: 'Want a walkthrough of any of these?', text: 'Happy to take you through the process, decisions and outcomes of any case study live.', tone: 'tint' })}`;
}

export function playIndexPage({ site, projects }) {
  const games = projects.filter((p) => p.play);
  return `${hubHead({ eyebrow: 'Play', title: 'Playable browser games', lead: 'Games I designed and built to explore game UX, motion, sound and tactile feel directly in code. Each runs in the browser, no install needed.', crumb: '<a class="mo-chip" href="/work/">All case studies</a><a class="mo-chip" href="/motion/">Motion work</a>' })}
<section class="section" aria-label="Games"><div class="wrap">
  <div class="lab-grid">${games.map(moreCard).join('')}</div>
</div></section>
${ctaBand(site, { eyebrow: 'Design engineering', title: 'Need a designer who ships in code?', text: 'I prototype interactions, motion and whole products directly in the browser.', tone: 'tint' })}`;
}
