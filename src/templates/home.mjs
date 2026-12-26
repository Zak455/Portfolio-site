import { esc, arrow, arrowRight, picture, productShot } from './components.mjs';
import { motionTeaser } from './motion.mjs';

const mail = (site) => (site.contact.email ? `mailto:${esc(site.contact.email)}` : '#contact');

/* ── Hero: what I do, who I am, one button ────────────────────────────────── */
function hero(site, about) {
  return `<section class="hero" aria-labelledby="hero-title">
  <div class="hero-in">
    <div class="hero-copy">
      <h1 class="hero-title" id="hero-title">Product designer <span class="hero-sub">for web and mobile apps</span></h1>
      <div class="hero-foot">
        <p class="hero-lead">I’m ${esc(site.name)}. I design Spintly’s access control software, from research to working prototypes.</p>
        <a class="btn btn-lg btn-on-color" href="${mail(site)}">Email me about a role ${arrow}</a>
      </div>
    </div>
    ${picture({ base: '/assets/img/about/portrait-photo', widths: [560, 1000], sizes: '(min-width: 900px) 44vw, 100vw', alt: about.portrait.alt, ratio: [1000, 1501], className: 'hero-img', priority: true })}
  </div>
</section>`;
}

/* ── Showreel ─────────────────────────────────────────────────────────────── */
// The 2026 reel (made in video-workflow/videos/fuzail-portfolio-reel). A light silent loop plays in the
// phone while it is on screen (motion on only); a click opens the full 1080p cut with sound in the motion dialog.
const REEL = '/assets/video/reel/showreel-2026';
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" fill="currentColor"/></svg>';
function showreel() {
  const open = `data-mo-open="${REEL}-1080.mp4" data-mo-poster="${REEL}-frame0.webp" data-mo-title="Showreel 2026" data-mo-client="Fuzail Khan · 0:36 · sound on"`;
  return `<section class="section section--dark reel" id="showreel" aria-labelledby="reel-title">
  <div class="reel-dots" aria-hidden="true"></div>
  <div class="wrap reel-grid">
    <div class="reel-copy" data-fade>
      <h2 class="sec-title reel-title" id="reel-title">36 seconds of <span class="reel-accent">what I make<span class="reel-dot" aria-hidden="true"></span></span></h2>
      <p class="sec-intro">Logos, product UI, websites and games, cut to one beat.</p>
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
// Card used on the /work/ and /play/ index pages.
export function moreCard(p) {
  return `<article class="more-card" aria-labelledby="m-${esc(p.slug)}" data-fade>
  <a class="more-visual" href="/work/${esc(p.slug)}/" tabindex="-1" aria-hidden="true" data-cursor="View case">${productShot(p, { sizes: '(min-width: 960px) 44vw, 92vw' })}</a>
  <h3 class="more-name" id="m-${esc(p.slug)}"><a href="/work/${esc(p.slug)}/">${esc(p.name)}</a></h3>
  <p class="more-summary">${esc(p.short || p.summary)}</p>
  <p class="more-links"><a class="text-link" href="/work/${esc(p.slug)}/">Case study ${arrowRight}<span class="sr-only">: ${esc(p.name)}</span></a>${p.play ? `<a class="text-link" href="${esc(p.play)}" target="_blank" rel="noopener">Play ${arrowRight}<span class="sr-only">: ${esc(p.name)} (opens in a new tab)</span></a>` : ''}</p>
</article>`;
}

// Four lead projects, each in its own size and colour; the rest are plain rows.
const FEATURED = 4;
function workBlock(p, i) {
  return `<article class="wk wk--${i + 1}" aria-labelledby="w-${esc(p.slug)}" data-fade>
  <div class="wk-text">
    <h3 class="wk-name" id="w-${esc(p.slug)}"><a href="/work/${esc(p.slug)}/">${esc(p.name)}</a></h3>
    <p>${esc(p.short)}</p>
    <span class="wk-more" aria-hidden="true">Read the case study ${arrowRight}</span>
  </div>
  <div class="wk-shot" aria-hidden="true" style="view-transition-name:shot-${esc(p.slug)}">${productShot(p, { sizes: '(min-width: 900px) 56vw, 92vw' })}</div>
</article>`;
}

function work(projects) {
  const product = projects.filter((p) => !p.personal);
  return `<section class="section" id="work" aria-labelledby="work-title" data-section="work">
  <div class="wrap">
    <h2 class="sec-title" id="work-title">Work</h2>
    <div class="wk-grid">${product.slice(0, FEATURED).map(workBlock).join('')}</div>
    <ul class="rows" role="list" data-fade>${product.slice(FEATURED).map((p) => `<li><h3 class="row-name"><a href="/work/${esc(p.slug)}/">${esc(p.name)}</a></h3><p>${esc(p.short)}</p>${arrowRight}</li>`).join('')}</ul>
  </div>
</section>`;
}

/* ── Games: one large, two small ──────────────────────────────────────────── */
function games(projects) {
  const list = projects.filter((p) => p.play);
  if (!list.length) return '';
  return `<section class="section games" id="prototypes" aria-labelledby="games-title">
  <div class="wrap">
    <h2 class="sec-title" id="games-title">Games I built in code</h2>
    <div class="gm-grid">${list.map((p) => `<article class="gm" data-fade>
      <a class="gm-img" href="${esc(p.play)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true" data-cursor="Play">${picture({ base: p.shot.base, widths: [800, 1440], sizes: '(min-width: 900px) 60vw, 92vw', alt: '', ratio: [1440, 900] })}</a>
      <h3 class="gm-name">${esc(p.name)}</h3>
      <p>${esc(p.short)}</p>
      <p class="gm-links"><a href="${esc(p.play)}" target="_blank" rel="noopener">Play now<span class="sr-only">: ${esc(p.name)} (opens in a new tab)</span></a><a href="/work/${esc(p.slug)}/">How I made it<span class="sr-only">: ${esc(p.name)}</span></a></p>
    </article>`).join('')}</div>
  </div>
</section>`;
}

/* ── About: one scroll-lit statement ──────────────────────────────────────── */
function aboutSection(about) {
  const words = esc(about.statement).split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
  return `<section class="section about" id="about" aria-labelledby="about-title" data-section="about">
  <div class="wrap">
    <h2 class="sr-only" id="about-title">About</h2>
    <p class="statement" data-scrub>${words}</p>
  </div>
</section>`;
}

/* ── How I help ───────────────────────────────────────────────────────────── */
function servicesSection(services, tools = []) {
  return `<section class="section" id="services" aria-labelledby="services-title" data-section="services">
  <div class="wrap help-grid">
    <h2 class="sec-title" id="services-title">How I help a team</h2>
    <div data-fade>
      <ol class="help" role="list">${services.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
      <p class="help-tools"><b>Tools:</b> ${esc(tools.map((t) => t.name).join(', '))}, and AI for research and prototyping.</p>
    </div>
  </div>
</section>`;
}

/* ── FAQ ──────────────────────────────────────────────────────────────────── */
function faqSection(faq, site) {
  return `<section class="section" id="faq" aria-labelledby="faq-title">
  <div class="wrap faq-grid">
    <div>
      <h2 class="sec-title" id="faq-title">Questions</h2>
      <a class="text-link" href="${mail(site)}" data-fade>Something else? Ask me ${arrow}</a>
    </div>
    <div class="accordion" data-fade>${faq
      .map((f, i) => `<details class="acc-item"${i === 0 ? ' open' : ''}><summary><span>${esc(f.q)}</span><span class="acc-icon" aria-hidden="true"></span></summary><p>${esc(f.a)}</p></details>`)
      .join('')}</div>
  </div>
</section>`;
}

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
    <h2 class="sec-title" id="xp-title">Where I’ve worked</h2>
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

export function homePage({ site, projects, about, experience, education = [], publications = [], certifications = [], tools, services = [], faq = [], motionGroups = [] }) {
  return [
    hero(site, about),
    work(projects),
    showreel(),
    motionGroups.length ? motionTeaser(motionGroups) : '',
    games(projects),
    aboutSection(about),
    servicesSection(services, tools),
    experienceSection(experience, learningColumn(education, publications, certifications)),
    faqSection(faq, site),
  ].join('\n');
}
