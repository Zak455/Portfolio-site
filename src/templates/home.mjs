import { esc, arrow, arrowRight, picture, productShot, ctaBand } from './components.mjs';
import { serviceIcon } from './motion-graphics.mjs';
import { motionTeaser } from './motion.mjs';

// One section heading style everywhere: clear title, optional intro.
function head({ title, intro, id, center = false }) {
  return `<header class="sec-head${center ? ' sec-head--center' : ''}" data-fade>
    <h2 class="sec-title" id="${id}">${title}</h2>
    ${intro ? `<p class="sec-intro">${esc(intro)}</p>` : ''}
  </header>`;
}

const mail = (site) => (site.contact.email ? `mailto:${esc(site.contact.email)}` : '#contact');

/* ── Hero ─────────────────────────────────────────────────────────────────── */
function hero(site, about) {
  return `<section class="hero" aria-labelledby="hero-title" data-spotlight>
  <div class="hero-dots" aria-hidden="true"></div>
  <div class="wrap hero-grid">
    <div class="hero-copy" data-fade>
      <h1 class="hero-title" id="hero-title"><span class="line"><span>Product designer</span></span> <span class="line"><span>for <span class="accent">web and</span></span></span> <span class="line"><span><span class="accent">mobile apps</span></span></span></h1>
      <p class="hero-lead">I’m ${esc(site.name)}. I design Spintly’s access control software, from research to working prototypes.</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${mail(site)}" data-magnetic>Email me about a role ${arrow}</a>
      </div>
    </div>
    <figure class="hero-photo" data-fade>
      ${picture({ base: '/assets/img/about/portrait-photo', widths: [560, 1000], sizes: '(min-width: 960px) 34vw, 88vw', alt: about.portrait.alt, ratio: [1000, 1501], className: 'hero-img', priority: true })}
      <figcaption class="hero-badge"><strong>${esc(site.name)}</strong><span>${esc(site.title)} · Spintly</span></figcaption>
      <p class="hero-chip hero-chip--time" aria-label="Local time in Goa"><span class="pill-dot" aria-hidden="true"></span>Goa · <time data-clock>IST</time></p>
      <p class="hero-chip hero-chip--tag" aria-hidden="true">UX → UI → Motion → Code</p>
    </figure>
  </div>
</section>`;
}

/* ── Core expertise marquee ─────────────────────────────────────────────── */
function areas(extra) {
  const items = extra.coreExpertise.map((a) => `<li>${esc(a)}</li>`).join('<li class="sep" aria-hidden="true">✦</li>');
  return `<section class="areas" aria-label="Core expertise">
  <p class="sr-only">Core expertise: ${esc(extra.coreExpertise.join(', '))}</p>
  <div class="marquee" aria-hidden="true">
    <ul class="marquee-track" role="list">${items}<li class="sep">✦</li>${items}<li class="sep">✦</li></ul>
  </div>
</section>`;
}

/* ── Showreel ─────────────────────────────────────────────────────────────── */
// The 2026 reel (made in video-workflow/videos/fuzail-portfolio-reel). A light silent loop plays in the
// phone while it is on screen (motion on only); a click opens the full 1080p cut with sound in the motion dialog.
const REEL = '/assets/video/reel/showreel-2026';
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" fill="currentColor"/></svg>';
function showreel() {
  const open = `data-mo-open="${REEL}-1080.mp4" data-mo-poster="${REEL}-frame0.webp" data-mo-title="Showreel 2026" data-mo-client="Fuzail Khan · 0:56 · sound on"`;
  return `<section class="section section--dark reel" id="showreel" aria-labelledby="reel-title">
  <div class="reel-dots" aria-hidden="true"></div>
  <div class="wrap reel-grid">
    <div class="reel-copy" data-fade>
      <h2 class="sec-title reel-title" id="reel-title">56 seconds of <span class="reel-accent">what I make<span class="reel-dot" aria-hidden="true"></span></span></h2>
      <p class="sec-intro">Product systems, identity, motion and playable games, cut to one beat.</p>
      <div class="btn-row">
        <button class="btn btn-primary" type="button" ${open} data-magnetic><span class="reel-btn-icon">${playIcon}</span>Watch with sound</button>
      </div>
    </div>
    <div class="reel-stage" data-fade>
      <button class="reel-phone" type="button" ${open} data-cursor="Play" aria-label="Play the 2026 showreel with sound">
        <span class="reel-screen">
          <video muted loop playsinline preload="none" poster="${REEL}-poster.webp" data-mo-loop data-src="${REEL}-preview.mp4" aria-hidden="true"></video>
        </span>
        <span class="reel-play" aria-hidden="true"><span class="reel-play-btn">${playIcon}</span>Play with sound</span>
      </button>
    </div>
  </div>
</section>`;
}

/* ── Work ─────────────────────────────────────────────────────────────────── */
// The first 4 enterprise/product projects get the big stacking cards; the remaining
// product work sits in a compact grid; playable code builds get their own Design Engineering showcase.
const FEATURED = 4;
export function moreCard(p) {
  return `<article class="more-card" aria-labelledby="m-${esc(p.slug)}" data-fade>
  <a class="more-visual" href="/work/${esc(p.slug)}/" tabindex="-1" aria-hidden="true" data-cursor="View case">${productShot(p, { sizes: '(min-width: 960px) 44vw, 92vw' })}</a>
  <h3 class="more-name" id="m-${esc(p.slug)}"><a href="/work/${esc(p.slug)}/">${esc(p.name)}</a></h3>
  <p class="more-summary">${esc(p.short || p.summary)}</p>
  <p class="more-links"><a class="text-link" href="/work/${esc(p.slug)}/">Case study ${arrowRight}<span class="sr-only">: ${esc(p.name)}</span></a>${p.play ? `<a class="text-link" href="${esc(p.play)}" target="_blank" rel="noopener">Play ${arrowRight}<span class="sr-only">: ${esc(p.name)} (opens in a new tab)</span></a>` : ''}</p>
</article>`;
}

function workCard(p, i) {
  return `<article class="work-card" style="--i:${i}" aria-labelledby="w-${esc(p.slug)}" data-stack>
  <a class="work-visual" href="/work/${esc(p.slug)}/" tabindex="-1" aria-hidden="true" data-cursor="View case" style="view-transition-name:shot-${esc(p.slug)}">${productShot(p, { sizes: '(min-width: 960px) 58vw, 92vw' })}</a>
  <div class="work-text">
    <h3 class="work-title" id="w-${esc(p.slug)}"><a href="/work/${esc(p.slug)}/">${esc(p.name)}</a></h3>
    <p class="work-summary">${esc(p.short || p.summary)}</p>
    <a class="text-link" href="/work/${esc(p.slug)}/">Read the case study ${arrowRight}<span class="sr-only">: ${esc(p.name)}</span></a>
    ${p.play ? `<a class="text-link" href="${esc(p.play)}" target="_blank" rel="noopener">Play the game ${arrowRight}<span class="sr-only">: ${esc(p.name)} (opens in a new tab)</span></a>` : ''}
  </div>
</article>`;
}

// Category order everywhere on the site: UI/UX, then motion (motionTeaser), then games.
function work(projects) {
  const product = projects.filter((p) => !p.personal);
  return `<section class="section" id="work" aria-labelledby="work-title" data-section="work">
  <div class="wrap">
    ${head({ title: 'UI/UX', intro: 'Product case studies, from research and flows to the shipped interface.', id: 'work-title' })}
    <div class="work-stack">${product.slice(0, FEATURED).map((p, i) => workCard(p, i)).join('')}</div>
    ${product.length > FEATURED ? `<div class="more-grid more-grid--after">${product.slice(FEATURED).map(moreCard).join('')}</div>` : ''}
    <p class="hub-more hub-more--center" data-fade><a class="btn btn-dark" href="/work/">See all case studies ${arrowRight}</a></p>
  </div>
</section>`;
}

function games(projects) {
  const lab = projects.filter((p) => p.personal);
  if (!lab.length) return '';
  return `<section class="section" id="games" aria-labelledby="games-title" data-section="games">
  <div class="wrap">
    ${head({ title: 'Games', intro: 'Browser games I designed and built in code.', id: 'games-title' })}
    <div class="lab-grid">${lab.map(moreCard).join('')}</div>
    <p class="hub-more hub-more--center" data-fade><a class="btn btn-dark" href="/play/">See all playable games ${arrowRight}</a></p>
  </div>
</section>`;
}

/* ── About: scroll-lit statement + bento grid ─────────────────────────────── */
function aboutSection(site, about) {
  const words = (t) => esc(t).split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  return `<section class="section section--soft" id="about" aria-labelledby="about-title" data-section="about">
  <div class="wrap">
    <h2 class="sr-only" id="about-title">About</h2>
    <p class="statement" data-scrub>${words(about.statement)}</p>
    <div class="bento">
      <blockquote class="tile tile--quote" data-fade><p>“${esc(about.philosophy)}”</p></blockquote>
      <div class="tile tile--blue" data-fade><p class="tile-label">Designing since</p><p class="tile-big" data-count="${esc(site.designingSince)}">${esc(site.designingSince)}</p></div>
      <div class="tile" data-fade><p class="tile-label">Product design</p><p class="tile-big"><span data-count="${esc(site.experienceYears)}">${esc(site.experienceYears)}</span>+ yrs</p></div>
      <div class="tile tile--dark" data-fade><p class="tile-label">Right now in Goa</p><p class="tile-big"><time data-clock>IST</time></p><p class="tile-small">${esc(site.place.coords)} · ${esc(site.place.timezone)}</p></div>
      ${about.principles.map((p, i) => `<div class="tile" data-fade><span class="card-num">0${i + 1}</span><h3 class="card-title">${esc(p.title)}</h3><p class="tile-text">${esc(p.text)}</p></div>`).join('')}
    </div>
  </div>
</section>`;
}

/* ── Story: scroll-driven journey ─────────────────────────────────────────────
   A sticky stage (year counter, chapter, role, meter) beside a rail that fills
   as you scroll. Without JS or with motion off, every chapter is simply shown. */
const JOURNEY_ICONS = {
  pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z"/><path d="M13.5 7.5l3 3"/>',
  node: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.3 7.2l7.4 3.6M8.3 16.8l7.4-3.6"/>',
  cursor: '<path d="M5 4l13 6-5.5 1.8L10.7 18z"/><path d="M13 13l5 5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.8 2.8M14.9 14.9l2.8 2.8M6.3 17.7l2.8-2.8M14.9 9.1l2.8-2.8"/>',
};
const journeyIcon = (name) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${JOURNEY_ICONS[name] || JOURNEY_ICONS.spark}</svg>`;

function storySection(story, site) {
  const nowYear = new Date().getFullYear();
  const total = String(story.length + 1).padStart(2, '0'); // + the "what's next" chapter
  const first = story[0];
  return `<section class="section journey-section" id="story" aria-labelledby="story-title">
  <div class="wrap">
    ${head({ title: 'How I got here', id: 'story-title' })}
    <div class="journey" data-journey>
      <div class="journey-stage" aria-hidden="true">
        <p class="journey-count"><span data-j-index>01</span><span class="journey-count-total"> / ${total}</span></p>
        <p class="journey-year" data-j-year>${first.years[0]}</p>
        <p class="journey-role" data-j-role>${esc(first.label)}</p>
        <div class="journey-meter"><span></span></div>
        <p class="journey-hint">Scroll the story</p>
      </div>
      <ol class="journey-list" role="list">
        <li class="journey-rail" aria-hidden="true"><span class="journey-fill"></span></li>
        ${story
          .map((c, i) => `<li class="journey-item" data-j-item data-y0="${c.years[0]}" data-y1="${c.years[1] ?? nowYear}" data-label="${esc(c.label)}" style="--i:${i}">
          <span class="journey-node">${journeyIcon(c.glyph)}<svg class="journey-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg></span>
          <article class="journey-card">
            <p class="journey-period"><span>${esc(c.period)}</span> · ${esc(c.label)}</p>
            <h3 class="journey-title">${esc(c.title)}</h3>
            <p class="journey-text">${esc(c.text)}</p>
          </article>
        </li>`)
          .join('')}
        <li class="journey-item journey-item--next" data-j-item data-y0="${nowYear}" data-y1="${nowYear}" data-label="What’s next">
          <span class="journey-node">${journeyIcon('spark')}</span>
          <article class="journey-card journey-card--next">
            <p class="journey-period"><span>Chapter ${String(story.length + 1).padStart(2, '0')}</span> · What’s next</p>
            <h3 class="journey-title">Maybe your team?</h3>
            <p class="journey-text">${site.availability?.enabled ? `${esc(site.availability.label)}. ` : ''}</p>
            <a class="text-link" href="#contact">Get in touch ${arrowRight}</a>
          </article>
        </li>
      </ol>
    </div>
  </div>
</section>`;
}

/* ── Services (dark) ──────────────────────────────────────────────────────── */
function servicesSection(services, tools = []) {
  return `<section class="section section--dark" id="services" aria-labelledby="services-title" data-section="services">
  <div class="wrap">
    ${head({ title: 'How I help a team', id: 'services-title' })}
    <ol class="card-grid card-grid--3" role="list">${services
      .map((s, i) => `<li class="card card--dark" data-fade data-glow>
        <div class="card-top"><span class="mg" data-mg>${serviceIcon(i)}</span></div>
        <h3 class="card-title">${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </li>`)
      .join('')}</ol>
    <div class="kit" data-fade>
      <div class="kit-row"><p class="kit-label">Tools</p><ul class="chips chips--dark" role="list">${tools.map((t) => `<li>${esc(t.name)}</li>`).join('')}</ul></div>
    </div>
  </div>
</section>`;
}

/* ── FAQ ──────────────────────────────────────────────────────────────────── */
function faqSection(faq, site) {
  return `<section class="section" id="faq" aria-labelledby="faq-title">
  <div class="wrap faq-grid">
    <div>
      ${head({ title: 'Questions', id: 'faq-title' })}
      <a class="text-link" href="${mail(site)}" data-fade>Something else? Ask me ${arrow}</a>
    </div>
    <div class="accordion" data-fade>${faq
      .map((f, i) => `<details class="acc-item"${i === 0 ? ' open' : ''}><summary><span>${esc(f.q)}</span><span class="acc-icon" aria-hidden="true"></span></summary><p>${esc(f.a)}</p></details>`)
      .join('')}</div>
  </div>
</section>`;
}

/* ── Toolkit ──────────────────────────────────────────────────────────────── */

/* ── Experience ───────────────────────────────────────────────────────────── */
function experienceSection(experience, learning = '') {
  const rows = experience
    .map((e, i) => {
      const current = /present/i.test(e.period);
      const role = e.roles?.length ? e.roles[0].title : e.role;
      const detail = [
        e.summary && !e.highlights?.length ? `<p>${esc(e.summary)}</p>` : '',
        e.roles?.length ? `<ol class="xp-roles" role="list">${e.roles.map((r) => `<li><span>${esc(r.title)}</span><span class="xp-dim">${esc(r.period)}</span></li>`).join('')}</ol>` : '',
        e.highlights?.length ? `<p class="xp-label">Selected work</p><ul class="xp-list" role="list">${e.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : '',
      ].join('');
      const top = `<span class="xp-company">${esc(e.company)}${current ? ' <span class="xp-now">Current</span>' : ''}</span>
        <span class="xp-role">${esc(role)}</span>
        <span class="xp-period">${esc(e.period)}</span>`;
      return detail.trim()
        ? `<li><details class="xp"${i === 0 ? ' open' : ''}><summary class="xp-row">${top}<span class="acc-icon" aria-hidden="true"></span></summary><div class="xp-detail">${detail}</div></details></li>`
        : `<li><div class="xp"><div class="xp-row">${top}<span></span></div></div></li>`;
    })
    .join('');
  return `<section class="section" id="experience" aria-labelledby="xp-title" data-section="experience">
  <div class="wrap">
    ${head({ title: 'Where I’ve worked', id: 'xp-title' })}
    <div class="xp-grid">
      <ol class="xp-list-wrap" role="list" data-fade>${rows}</ol>
      ${learning}
    </div>
  </div>
</section>`;
}

/* ── Credentials ──────────────────────────────────────────────────────────── */
function learningColumn(education, publications, certifications) {
  const group = (label, items) => (items.length ? `<div class="learn-group"><p class="xp-label">${label}</p><ul class="learn-list" role="list">${items.join('')}</ul></div>` : '');
  return `<aside class="learn" aria-labelledby="learn-title" data-fade>
    <h3 class="learn-title" id="learn-title">Education &amp; learning</h3>
    ${group('Degree', education.map((e) => `<li><b>${esc(e.degree)}</b><span>${esc(e.school)} · ${esc(e.period)}</span></li>`))}
    ${group('Publication', publications.map((t) => `<li><b>${esc(t)}</b></li>`))}
    ${group('Certificates', certifications.map((t) => { const [title, by = ''] = t.split(' · '); return `<li><b>${esc(title)}</b>${by ? `<span>${esc(by)}</span>` : ''}</li>`; }))}
  </aside>`;
}

export function homePage({ site, projects, additionalWork, about, experience, education = [], publications = [], certifications = [], tools, story = [], services = [], faq = [], motionGroups = [] }) {
  return [
    hero(site, about),
    areas(additionalWork),
    showreel(),
    work(projects),
    motionGroups.length ? motionTeaser(motionGroups) : '',
    games(projects),
    aboutSection(site, about),
    ctaBand(site, { title: 'Liked the work?', text: 'I can walk you through any of it on a call.' }),
    storySection(story, site),
    servicesSection(services, tools),
    ctaBand(site, { title: 'Hiring a product designer?', text: 'Remote from Goa, or open to moving within India.', tone: 'tint' }),
    experienceSection(experience, learningColumn(education, publications, certifications)),
    faqSection(faq, site),
  ].join('\n');
}
