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
    <span class="mo-meta"><span class="mo-title">${esc(m.title)}</span><span class="mo-client">${esc(m.client)}</span>${m.text ? `<span class="mo-text">${esc(m.text)}</span>` : ''}</span>
  </button>`;
}

const RATIO = { wide: 16 / 9, square: 1, tall: 9 / 16 };

// One tile on the wall. Every tile in a row ends up the same height: width grows with --r (see .mw-wall in main.css).
function wallTile({ cat, anchor, r, attrs, title, client, text, media, badge }) {
  return `<button class="mw-tile" type="button"${anchor ? ` id="${anchor}"` : ''} style="--r:${r.toFixed(4)}" data-cat="${cat}" ${attrs} data-mo-title="${esc(title)}" data-mo-client="${esc(client)}"${text ? ` data-mo-text="${esc(text)}"` : ''} title="${esc(`${title} · ${client}`)}">
    <span class="mw-media">${media}${badge ? `<span class="mo-badge">${esc(badge)}</span>` : ''}<span class="mw-play">${play}</span></span>
    <span class="mw-title">${esc(title)}</span><span class="mw-client">${esc(client)}</span>
  </button>`;
}

const videoTile = (m, cat, i) => wallTile({
  cat, anchor: i ? '' : cat, r: RATIO[m.shape], title: m.title, client: m.client, text: m.text,
  attrs: `data-mo-open="${V}${m.id}.mp4"`,
  media: `<video muted loop playsinline preload="none" poster="${V}${m.id}.webp" data-mo-loop data-src="${V}${m.id}-loop.mp4" aria-hidden="true"></video>`,
});

const creativeTile = (c, i) => {
  const files = pageFiles(c);
  return wallTile({
    cat: 'creatives', anchor: i ? '' : 'creatives', r: c.shape === 'wide' ? 1080 / 764 : c.shape === 'portrait' ? 3 / 4 : 4 / 5, title: c.title, client: c.client, text: c.text,
    attrs: `data-mo-gallery="${files.map((f) => `${I}${f}.webp`).join(',')}"`,
    media: `<img src="${I}${files[0]}-540.webp" alt="" loading="lazy" width="540" height="${c.shape === 'wide' ? 382 : c.shape === 'portrait' ? 720 : 675}">`,
    badge: files.length > 1 ? `${files.length}` : '',
  });
};

// The whole page is one wall of thumbnails with filters. Without JS every tile shows and the filters jump to their group.
export function motionPage({ site, motionIntro, motionGroups, creatives, wallOrder = [] }) {
  const rank = (m) => wallOrder.indexOf(m.id); // -1 (not listed) sorts first
  const videos = motionGroups.flatMap((g) => g.items.map((m) => ({ ...m, cat: g.id }))).sort((a, b) => rank(a) - rank(b));
  const firstOf = (v, i) => (videos.findIndex((x) => x.cat === v.cat) === i ? 0 : 1);
  const posts = [...creatives].sort((a, b) => b.client.startsWith('Spintly') - a.client.startsWith('Spintly'));
  const count = motionGroups.reduce((n, g) => n + g.items.length, 0);
  const filters = [
    { id: 'all', label: 'All videos', n: count, intro: 'Everything in one place. Pick one to play it with sound, then use the arrows to move to the next.' },
    ...motionGroups.map((g) => ({ id: g.id, label: g.label, n: g.items.length, intro: g.intro })),
    { id: 'creatives', label: 'Social creatives', n: creatives.length, intro: 'LinkedIn carousels and single posts for Spintly and OptiSpaces.ai. Open one to swipe through every slide.' },
  ];
  const band = ctaBand(site, { title: 'Need a designer who can also make it move?', text: 'I design the product, then animate it for launches, campaigns and onboarding. Happy to walk you through any of these files.', tone: 'tint' });
  return `<section class="mw" aria-labelledby="mo-title">
  <div class="wrap mw-wide">
    <header class="mw-head">
      <div>
        <h1 class="mw-h1" id="mo-title">${esc(motionIntro.title)}</h1>
        <p class="mw-lead">${esc(motionIntro.lead)}</p>
      </div>
      <ul class="mw-facts" role="list">
        ${motionIntro.stats.map((s) => `<li><b>${esc(s.n)}</b> <span>${esc(s.l)}</span></li>`).join('')}
      </ul>
    </header>
  </div>
  <nav class="mw-bar" aria-label="Filter motion work" data-mw-bar>
    <div class="wrap mw-wide"><div class="mw-filters">${filters.map((f) => `<a class="mo-chip" href="#${f.id === 'all' ? 'wall' : f.id}" data-mw-filter="${f.id}" data-mw-intro="${esc(f.intro)}"${f.id === 'all' ? ' aria-current="true"' : ''}>${esc(f.label)} <span class="mw-n">${f.n}</span></a>`).join('')}</div></div>
  </nav>
  <div class="wrap mw-wide" id="wall">
    <p class="mw-intro" aria-live="polite" data-mw-note>${esc(filters[0].intro)}</p>
    <div class="mw-wall" data-mw-wall>${videos.map((v, i) => videoTile(v, v.cat, firstOf(v, i))).join('')}${posts.map(creativeTile).join('')}</div>
    <p class="mo-tools"><b>Tools</b> ${esc(motionIntro.tools.join(' · '))}</p>
  </div>
</section>
${band}`;
}

// Motion section on /work/: six picks, newest first and then Spintly, with a link to the full wall.
export function motionWorkSection(motionGroups) {
  const all = motionGroups.flatMap((g) => g.items);
  const picks = ['ad-phantom', 'ad-lovable', 'ad-flowpay', 'kreo', 'floor-key', 'mesh-io'].map((id) => all.find((m) => m.id === id)).filter(Boolean);
  return `<section class="section section--soft" id="motion" aria-labelledby="mw-t"><div class="wrap">
  <header class="mo-group-head" data-fade><h2 class="mo-h2" id="mw-t">Motion</h2><p>Concept ads, product films and launch videos. Pick one to play it with sound.</p></header>
  <div class="mo-grid mo-grid--work">${picks.map((m) => motionTile(m)).join('')}</div>
  <p class="mo-more" data-fade><a class="btn btn-dark" href="/motion/">See all ${all.length} videos <span aria-hidden="true">→</span></a></p>
</div></section>`;
}

// Home section: one big lead and five more, newest and best first, then Spintly.
export function motionTeaser(motionGroups) {
  const pick = ['ad-phantom', 'ad-flowpay', 'kreo', 'ad-lovable', 'floor-key', 'christmas'];
  const all = motionGroups.flatMap((g) => g.items);
  const items = pick.map((id) => all.find((m) => m.id === id)).filter(Boolean);
  return `<section class="section section--soft mo-teaser" id="motion" aria-labelledby="motion-title" data-section="motion">
  <div class="wrap">
    <header class="sec-head" data-fade>
      <h2 class="sec-title" id="motion-title">Motion</h2>
      <p class="sec-intro">Concept ads, product films and launch videos. Pick one to play it with sound.</p>
    </header>
    <div class="mo-grid mo-grid--teaser">${items.map((m) => motionTile(m)).join('')}</div>
    <p class="mo-more" data-fade><a class="btn btn-dark" href="/motion/">See all ${all.length} videos <span aria-hidden="true">→</span></a></p>
  </div>
</section>`;
}
