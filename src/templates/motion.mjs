import { esc, ctaBand } from './components.mjs';

const V = '/assets/video/motion/';
const I = '/assets/img/motion/';
const play = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';

const pageFiles = (c) => (c.pages ? Array.from({ length: c.pages }, (_, i) => `${c.id}-${String(i + 1).padStart(2, '0')}`) : [c.id]);

// One video tile: a muted 6 s loop that plays while on screen; click opens the full cut with sound.
export function motionTile(m, { eager = false } = {}) {
  return `<button class="mo-tile mo-tile--${m.shape}" type="button" data-mo-open="${V}${m.id}.mp4" data-mo-title="${esc(m.title)}" data-mo-client="${esc(m.client)}" data-mo-shape="${m.shape}" data-cursor="Play">
    <span class="mo-media">
      <video muted loop playsinline preload="none" poster="${V}${m.id}.webp" data-mo-loop data-src="${V}${m.id}-loop.mp4"${eager ? ' data-eager' : ''} aria-hidden="true"></video>
      <span class="mo-play">${play}<span class="sr-only">Play ${esc(m.title)} with sound</span></span>
    </span>
    <span class="mo-meta"><span class="mo-client">${esc(m.client)}</span><span class="mo-title">${esc(m.title)}</span>${m.text ? `<span class="mo-text">${esc(m.text)}</span>` : ''}</span>
  </button>`;
}

function creativeCard(c) {
  const files = pageFiles(c);
  return `<button class="mo-card${c.shape === 'wide' ? ' mo-card--wide' : ''}" type="button" data-mo-gallery="${files.map((f) => `${I}${f}.webp`).join(',')}" data-mo-title="${esc(c.title)}" data-mo-client="${esc(c.client)}">
    <span class="mo-card-img"><img src="${I}${files[0]}-540.webp" alt="${esc(c.title)}: ${esc(c.client)} social creative" loading="lazy" width="540" height="${c.shape === 'wide' ? 382 : 675}">${files.length > 1 ? `<span class="mo-badge">${files.length} slides</span>` : ''}</span>
    <span class="mo-meta"><span class="mo-client">${esc(c.client)}</span><span class="mo-title">${esc(c.title)}</span>${c.text ? `<span class="mo-text">${esc(c.text)}</span>` : ''}</span>
  </button>`;
}

export function motionPage({ site, motionIntro, motionGroups, creatives }) {
  const count = motionGroups.reduce((n, g) => n + g.items.length, 0);
  const chips = [...motionGroups.map((g) => [g.id, g.label]), ['creatives', 'Social creatives']]
    .map(([id, label]) => `<a class="mo-chip" href="#${id}">${esc(label)}</a>`).join('');
  // Sits between sections, never last: the footer is already a contact block.
  const band = ctaBand(site, { eyebrow: 'Motion + product', title: 'Need a designer who can also make it move?', text: 'I design the product, then animate it for launches, campaigns and onboarding. Happy to walk you through any of these files.', tone: 'tint' });
  return `<section class="mo-hero" aria-labelledby="mo-title">
  <div class="wrap">
    <p class="eyebrow">Motion design</p>
    <h1 class="mo-h1" id="mo-title">${esc(motionIntro.title)}</h1>
    <p class="sec-intro">${esc(motionIntro.lead)}</p>
    <ul class="mo-facts" role="list">
      ${motionIntro.stats.map((s) => `<li><b>${esc(s.n)}</b><span>${esc(s.l)}</span></li>`).join('')}
    </ul>
    <p class="mo-tools">A selection of ${count} films and ${creatives.length} creatives is below.</p>
    <p class="mo-tools"><b>Tools</b> ${esc(motionIntro.tools.join(' · '))}</p>
    <nav class="mo-chips" aria-label="Motion categories">${chips}</nav>
  </div>
</section>
${motionGroups.map((g, gi) => `<section class="section mo-group${gi % 2 ? ' section--soft' : ''}" id="${g.id}" aria-labelledby="${g.id}-t">
  <div class="wrap">
    <header class="mo-group-head" data-fade><h2 class="mo-h2" id="${g.id}-t">${esc(g.label)}</h2><p>${esc(g.intro)}</p></header>
    <div class="mo-grid">${g.items.map((m) => motionTile(m)).join('')}</div>
  </div>
</section>${gi === 1 ? `\n${band}` : ''}`).join('\n')}
<section class="section mo-group" id="creatives" aria-labelledby="creatives-t">
  <div class="wrap">
    <header class="mo-group-head" data-fade><h2 class="mo-h2" id="creatives-t">Social creatives &amp; carousels</h2><p>LinkedIn carousels and single posts for Spintly and OptiSpaces.ai. Open one to swipe through every slide.</p></header>
    <div class="mo-cards">${creatives.map(creativeCard).join('')}</div>
  </div>
</section>`;
}

// Home teaser: four loops and a link to the full page.
export function motionTeaser(motionGroups, motionIntro) {
  const pick = ['facility-platform', 'christmas', 'mesh-io', 'website-launch'];
  const all = motionGroups.flatMap((g) => g.items);
  const items = pick.map((id) => all.find((m) => m.id === id)).filter(Boolean);
  return `<section class="section section--soft mo-teaser" id="motion" aria-labelledby="motion-title" data-section="motion">
  <div class="wrap">
    <header class="sec-head" data-fade>
      <p class="eyebrow">Motion design</p>
      <h2 class="sec-title" id="motion-title">I make products move, too.</h2>
      <p class="sec-intro">Product films, launch videos and campaign creatives for Spintly and OptiSpaces.ai: ${motionIntro ? `${esc(motionIntro.stats[1].n)} videos and ${esc(motionIntro.stats[2].n)} creatives since 2023, all published on LinkedIn.` : `${all.length} pieces, all published.`}</p>
    </header>
    <div class="mo-grid mo-grid--teaser">${items.map((m) => motionTile(m)).join('')}</div>
    <p class="mo-more" data-fade><a class="btn btn-dark" href="/motion/">See all motion work <span aria-hidden="true">→</span></a></p>
  </div>
</section>`;
}
