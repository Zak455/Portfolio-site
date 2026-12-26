// ─────────────────────────────────────────────────────────────────────────────
//  STORY, SERVICES & FAQ
//  Original copy, written only from facts in the CV and LinkedIn profile.
//  Edit freely - keep claims to things you can back up in an interview.
// ─────────────────────────────────────────────────────────────────────────────

// Three-part story scroll. Each chapter pins on screen while you scroll.
export const story = [
  {
    label: 'The maker',
    period: '2020 - 2023',
    // Drive the animated year counter in the journey section (end: null = now).
    years: [2020, 2023],
    title: 'Pixels first.',
    glyph: 'pen',
    highlights: ['Freelance on Fiverr', 'Head of media, Team Phoenix', 'Posters, brand & video'],
    text:
      'I started in 2020 as a freelance graphic designer on Fiverr and as head of media production for Team Phoenix: posters, brand visuals and video. Real clients, real deadlines, and a lot of learning what makes people stop and look.',
  },
  {
    label: 'The researcher',
    period: '2023 - 2025',
    years: [2023, 2025],
    title: 'Questions before pixels.',
    glyph: 'node',
    highlights: ['Web Designer → UI Designer', 'Competitor analysis', 'User flows & heuristics'],
    text:
      'At Spintly I grew from web designer to UI designer on complex access-control products. I learned to start with competitor analysis, user flows and heuristics, so the interface answers a real question instead of decorating one.',
  },
  {
    label: 'The product designer',
    period: '2025 - now',
    years: [2025, null],
    title: 'Research into high-impact interfaces.',
    glyph: 'cursor',
    highlights: ['Senior UI/UX Designer', 'OptiSpaces.ai · Scypher · V3', 'Web, mobile & motion'],
    text:
      'Today, as Senior UI/UX Designer, I connect research, product UI, branding and motion across web and mobile, and stay close to development and R&D so the work ships the way it was designed.',
  },
];

// "How I help" - three plain rows on the home page.
export const services = [
  { title: 'Find the problem', text: 'UX research, competitor analysis and user flows before I draw a screen.' },
  { title: 'Design the product', text: 'Web and mobile UI on one design system. At Spintly it covers 7 product modules.' },
  { title: 'Prove it in code', text: 'Prototypes your team can click, built in React and Three.js, plus the motion.' },
];

export const faq = [
  { q: 'What roles are you looking for?', a: 'Full-time Product Designer or Design Engineer roles on SaaS, mobile, AI or hardware products.' },
  { q: 'Remote or relocation?', a: 'I’m based in Porvorim, Goa. I prefer remote, and I’m open to relocating anywhere in India.' },
  { q: 'What is your notice period?', a: '1 month (30 days).' },
  { q: 'Do you build your own prototypes?', a: 'Yes, in HTML, CSS, JavaScript, React and Three.js. I built this site and its three games.' },
  { q: 'How do you work with engineers?', a: 'Side by side, from the first idea to launch. I have an engineering degree, so I share early and design what can be built.' },
];
