import { motionIntro } from '../../content/motion.mjs';
const mStat = (i) => motionIntro.stats[i].n; // 0 posts, 1 videos, 2 creatives
// ─────────────────────────────────────────────────────────────────────────────
//  ATS-SAFE CV page (/cv/ats/): strict single-column A4 resume designed for
//  Workday, Greenhouse, Lever & iCIMS parsers. Built from the same content/.
//  Two versions, one per kind of role: product design (/cv/ats/) and visual &
//  motion design (/cv/motion/). Edit VERSIONS below to change what each one says.
// ─────────────────────────────────────────────────────────────────────────────
import { esc } from './components.mjs';

const OPTISPACES = `<li><strong>OptiSpaces.ai Platform &amp; Company-Wide Design System (2026):</strong> Audited legacy “SaaS solutions” workflows and built a company-wide design system (brand clearspace, typography, button sizing, spacing, padding) unifying 7 enterprise modules (Access, Attendance, Visitors, Tenants, Video, Lockers, Elevators) across web portal, iOS, and Android.</li>`;

const VERSIONS = {
  product: {
    pdf: '/assets/cv/Fuzail-Khan-CV-ATS.pdf',
    label: 'Product Design CV',
    other: { href: '/cv/motion/', label: 'Visual &amp; Motion CV' },
    subtitle: 'Senior Product Designer &amp; UI/UX Designer · Enterprise SaaS, Mobile Apps &amp; Design Systems',
    summary: 'Senior Product &amp; UI/UX Designer with 6+ years in design, including 3+ years in product design for enterprise B2B SaaS, mobile apps (100K+ downloads), and hardware-connected products. Owns the work from UX research, competitor benchmarking, and information architecture to design systems, prototypes, and developer handoff. An Electronics &amp; Communication Engineering degree and hands-on HTML, CSS, and JavaScript mean designs arrive buildable and ideas get tested as working prototypes before engineering commits.',
    bullets: () => `${OPTISPACES}
          <li><strong>Spintly V3 Mobile App &amp; Mobile Design System (2025 · 100K+ Play Store Downloads):</strong> Co-designed the iOS/Android redesign and built a dedicated V3 mobile component system. Tested components directly with QA and engineering, taking months off the delivery timeline while shipping 3-tab navigation, GPS attendance, and inline visitor approvals.</li>
          <li><strong>Apple Wallet Employee Badge (2024):</strong> Worked with development and R&amp;D to shape the credential setup flow and trust messaging (Express Mode, 5-hour Power Reserve, Find My suspension), launched in India on iPhone and Apple Watch.</li>
          <li><strong>Spintly Global Website (live at spintly.com, 2026):</strong> Led competitor benchmarking (Verkada, Brivo, Kisi, HID, Avigilon, Swiftlane, Apple), information architecture for two audiences, reusable UI components, and weekly developer and QA handoff through launch.</li>
          <li><strong>Scypher Credential Management (2026):</strong> Rebranded and redesigned Spintly’s standalone credential platform, clarifying how it differs from OptiSpaces.ai for enterprise buyers and system integrators.</li>
          <li><strong>Product Motion &amp; AI-Assisted Prototyping:</strong> Designed micro-interactions and onboarding animations, and used AI-assisted prototyping to test ideas with the team each week.</li>`,
    projects: {
      title: 'Prototyping in Code (Personal Builds)',
      items: (host) => `<li><strong>Portfolio Website (${host}):</strong> Designed and coded a fast, accessible site with scroll-driven interactions, reduced-motion support, and automated PDF tooling in Node.js.</li>
        <li><strong>Interactive Browser Prototypes (2026):</strong> Designed and coded three playable experiences in React, Three.js, and HTML5 Canvas to test 3D UI, gesture micro-interactions, and responsive touch and desktop layouts.</li>`,
    },
    skills: [
      ['Product &amp; UX Design', 'Product Design, UI/UX Design, UX Research, Competitor Analysis, Information Architecture, User Flows, Wireframing, Prototyping, Interaction Design, Design Systems, Responsive Design, SaaS Product Design, Heuristic Evaluation, Accessibility (WCAG)'],
      ['Tools', 'Figma, HTML, CSS &amp; JavaScript, React &amp; Three.js, Adobe Photoshop, Adobe Illustrator, After Effects, Developer Handoff'],
    ],
  },
  motion: {
    pdf: '/assets/cv/Fuzail-Khan-CV-Visual-Motion.pdf',
    label: 'Visual &amp; Motion CV',
    other: { href: '/cv/ats/', label: 'Product Design CV' },
    subtitle: 'Visual &amp; Motion Designer · Brand, Campaigns, Product Films &amp; Social Content',
    summary: 'Visual and motion designer with 6+ years in design, currently a senior designer at Spintly. Has produced 235+ videos and animations and 425+ campaign creatives and carousels in-house since 2023, from product explainers and launch films to festive campaigns and event edits. Handles the full process from concept to design, animation, edit, and delivery, and keeps every piece consistent with the brand. A background in product design makes complex technology easy to explain on screen.',
    bullets: () => `<li><strong>Motion &amp; Video (${mStat(1)} videos and animations since 2023):</strong> Product explainers, launch films, festive campaigns, UI motion, and event edits for Spintly and OptiSpaces.ai, made in After Effects, Premiere Pro, and Blender.</li>
          <li><strong>Campaign &amp; Social Design (${mStat(2)} creatives and carousels):</strong> LinkedIn campaigns, partner program carousels, and comparison posts in Photoshop, Illustrator, and Figma, contributing to ${mStat(0)} LinkedIn posts for the two brands.</li>
          <li><strong>Scypher Rebrand (2026):</strong> Rebranded Spintly’s credential management platform and designed an animated 6-step story that explains its architecture to enterprise buyers and system integrators.</li>
          <li><strong>OptiSpaces.ai Brand &amp; Design System (2026):</strong> Built the company-wide design system, covering logo clearspace, typography, and spacing, and used across 7 product modules on web, iOS, and Android.</li>
          <li><strong>Apple Wallet Employee Badge (2024):</strong> Shaped the trust messaging in the setup flow for the India launch on iPhone and Apple Watch, and designed a 10-page eBook on how the badge works, its benefits, and its use cases.</li>
          <li><strong>Spintly Global Website (live at spintly.com, 2026):</strong> Led competitor benchmarking, page structure, and reusable UI components, working weekly with developers and QA through launch.</li>`,
    projects: {
      title: 'Personal Work',
      items: (host) => `<li><strong>Portfolio Website (${host}):</strong> Designed and coded an accessible site with view transitions and scroll-driven motion. Includes a gallery of motion and campaign work.</li>
        <li><strong>Interactive 3D Experiences (2026):</strong> Art-directed and coded three browser experiences in React, Three.js, and HTML5 Canvas.</li>`,
    },
    skills: [
      ['Visual &amp; Motion Design', 'Motion Graphics, Video Editing, 2D &amp; 3D Animation, Brand Identity, Campaign Design, Social Media Creatives, Presentation &amp; eBook Design, Typography, Layout, Art Direction'],
      ['Tools', 'After Effects, Premiere Pro, Blender, Adobe Photoshop, Adobe Illustrator, Figma, HTML, CSS &amp; JavaScript'],
      ['Also Experienced In', 'UI/UX Design, Design Systems, Responsive Web Design, Prototyping'],
    ],
  },
};

export function cvAtsPage({ site, experience, education, publications, certifications, capabilities, version = 'product' }) {
  const v = VERSIONS[version];
  const c = site.contact;
  const host = site.url.replace(/^https?:\/\//, '');
  const [main, ...earlier] = experience;
  const ai = capabilities.find((g) => /AI/.test(g.title));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(site.name)} · ${v.label}</title>
  <meta name="description" content="${v.label} of ${esc(site.name)}: a single-column resume that applicant tracking systems can read.">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <style>
    @font-face { font-family: 'Inter'; src: url('/assets/fonts/inter-var.woff2') format('woff2'); font-weight: 100 900; font-display: swap; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #e9edf3; color: #111827; font: 400 10.2px/1.44 Inter, Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased; }
    a { color: #1d4ed8; text-decoration: none; }
    .bar { position: sticky; top: 0; z-index: 2; display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; padding: 14px 16px; background: rgba(233,237,243,.92); backdrop-filter: blur(10px); }
    .bar a, .bar button { font: 600 14px Inter, sans-serif; padding: 10px 18px; border-radius: 999px; border: 1px solid #cfd5df; background: #fff; color: #111827; cursor: pointer; }
    .bar .primary { background: #111827; border-color: #111827; color: #fff; }
    .page { width: 210mm; min-height: 297mm; margin: 8px auto 40px; padding: 12mm 14mm; background: #fff; box-shadow: 0 24px 60px rgba(16,24,40,.15); }
    header { border-bottom: 1.5px solid #111827; padding-bottom: 8px; margin-bottom: 10px; }
    h1 { margin: 0; font-size: 21px; font-weight: 800; letter-spacing: -.02em; color: #0b0d12; }
    .subtitle { margin: 2px 0 5px; font-size: 11px; font-weight: 600; color: #1f2937; }
    .contact { margin: 0; font-size: 9.8px; color: #374151; line-height: 1.5; }
    section { margin-bottom: 10px; }
    section:last-child { margin-bottom: 0; }
    h2 { margin: 0 0 5px; font-size: 10px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #0b0d12; border-bottom: 1px solid #d1d5db; padding-bottom: 2.5px; }
    p { margin: 0 0 4px; color: #1f2937; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    h3 { margin: 0; font-size: 10.8px; font-weight: 700; color: #0b0d12; }
    .meta { font-size: 9.5px; color: #4b5563; white-space: nowrap; }
    .progression { margin: 2px 0 5px; font-size: 9.6px; color: #374151; }
    ul { margin: 3px 0 0; padding-left: 16px; }
    li { margin-bottom: 3px; color: #1f2937; }
    .item { margin-bottom: 6px; }
    .item:last-child { margin-bottom: 0; }
    .skills-list { margin: 0; padding: 0; list-style: none; }
    .skills-list li { margin-bottom: 2.5px; }
    .skills-list strong { color: #0b0d12; }
    @page { size: A4; margin: 0; }
    @media print {
      body { background: none; }
      .bar { display: none; }
      .page { margin: 0; box-shadow: none; min-height: 0; }
    }
  </style>
</head>
<body>
  <nav class="bar" aria-label="ATS CV actions">
    <a href="/">← Portfolio</a>
    <a href="/cv/">Designed CV</a>
    <a href="${v.other.href}">${v.other.label}</a>
    <a class="primary" href="${v.pdf}" download>Download PDF</a>
    <button type="button" onclick="window.print()">Print</button>
  </nav>

  <main class="page">
    <header>
      <h1>${esc(site.name)}</h1>
      <p class="subtitle">${v.subtitle}</p>
      <p class="contact">
        Goa, India · Open to on-site, hybrid, and remote roles · Ready to relocate within India · 1-month notice<br>
        ${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''} · ${esc(c.phone)} · Portfolio: <a href="${esc(site.url)}">${esc(host)}</a> · LinkedIn: <a href="${esc(c.linkedin)}">linkedin.com/in/fuzail-360</a> · GitHub: <a href="${esc(c.github)}">github.com/Zak455</a>
      </p>
    </header>

    <section>
      <h2>Summary</h2>
      <p>${v.summary}</p>
    </section>

    <section>
      <h2>Experience</h2>
      <div class="item">
        <div class="row">
          <h3>Spintly India Private Limited - Senior UI/UX Designer</h3>
          <span class="meta">Mar 2023 - Present · Goa, India</span>
        </div>
        <p class="progression"><strong>Progression (4 roles in 3.5 years):</strong> Web Designer (Mar 2023 - Aug 2023) → UI / Graphic Designer (Aug 2023 - Aug 2025) → Senior User Interface Designer (Aug 2025 - Jan 2026) → Senior UI/UX Designer (Jan 2026 - Present)</p>
        <ul>
          ${v.bullets()}
        </ul>
      </div>

      ${earlier.map((e) => `<div class="item">
        <div class="row">
          <h3>${esc(e.company)} - ${esc(e.role)}</h3>
          <span class="meta">${esc(e.period)}</span>
        </div>
        ${e.summary ? `<p>${esc(e.summary)}</p>` : ''}
      </div>`).join('\n      ')}
    </section>

    <section>
      <h2>${v.projects.title}</h2>
      <ul>
        ${v.projects.items(esc(host))}
      </ul>
    </section>

    <section>
      <h2>Skills &amp; Tools</h2>
      <ul class="skills-list">
        ${v.skills.map(([k, t]) => `<li><strong>${k}:</strong> ${t}.</li>`).join('\n        ')}
        <li><strong>AI-Assisted Design Workflow:</strong> ${esc((ai?.items || []).join(', '))}.</li>
      </ul>
    </section>

    <section>
      <h2>Education, Publication &amp; Certifications</h2>
      ${education.map((e) => `<div class="item">
        <div class="row">
          <h3>${esc(e.degree)} - ${esc(e.school)}</h3>
          <span class="meta">${esc(e.period)}</span>
        </div>
      </div>`).join('')}
      ${publications.length ? `<p><strong>Publication:</strong> ${esc(publications[0])}</p>` : ''}
      ${certifications.length ? `<p><strong>Certifications:</strong> ${esc(certifications.join(' · '))}</p>` : ''}
    </section>
  </main>
</body>
</html>
`;
}
