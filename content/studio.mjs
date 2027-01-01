// ─────────────────────────────────────────────────────────────────────────────
//  STORY, SERVICES & FAQ
//  Original copy, written only from facts in the CV and LinkedIn profile.
//  Edit freely - keep claims to things you can back up in an interview.
// ─────────────────────────────────────────────────────────────────────────────

// The scroll story on the home page. years drives the year counter (null = now).
export const story = [
  { label: 'The maker', period: '2020 - 2023', years: [2020, 2023], glyph: 'pen', title: 'Posters and logos', text: 'Freelance clients on Fiverr, and head of media production for Team Phoenix.' },
  { label: 'The researcher', period: '2023 - 2025', years: [2023, 2025], glyph: 'node', title: 'Questions before pixels', text: 'At Spintly I went from web designer to UI designer, and learned to start with research.' },
  { label: 'The product designer', period: '2025 - now', years: [2025, null], glyph: 'cursor', title: 'Whole products', text: 'Senior UI/UX Designer on OptiSpaces.ai, Scypher and the Spintly app redesign, across web and mobile.' },
];

// "How I help" - three cards on the home page.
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
