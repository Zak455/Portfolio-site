// ─────────────────────────────────────────────────────────────────────────────
//  MOTION & CAMPAIGN WORK
//  Videos and social creatives from my LinkedIn posts and the Spintly /
//  OptiSpaces.ai posts I made in-house. Files live in
//  src/assets/video/motion/<id>.mp4 (full, with sound), <id>-loop.mp4 (6 s muted
//  preview) and <id>.webp (poster); creatives in src/assets/img/motion/.
//  Horror reels are named reel-<name>; add only ones already posted on the page.
//  shape: 'wide' (16:9), 'square' or 'tall' (9:16) sets the tile shape.
// ─────────────────────────────────────────────────────────────────────────────

export const motionIntro = {
  title: 'Motion & campaign work',
  lead: 'Product films, launch videos, festive campaigns, UI motion and social creatives, made in-house for Spintly and OptiSpaces.ai and for my own channels, plus animated horror shorts for my Instagram page. Most of it was published on LinkedIn.',
  // Counted from Spintly's LinkedIn page, Mar 2023 (when I joined) to Dec 2026.
  // Videos and carousels are complete counts; LinkedIn only lists image posts back
  // to Sep 2024, so the image figure is a floor.
  stats: [
    { n: '660+', l: 'LinkedIn posts for Spintly & OptiSpaces.ai since 2023' },
    { n: '235+', l: 'videos & animations' },
    { n: '425+', l: 'campaign creatives & carousels' },
  ],
  tools: ['After Effects', 'Premiere Pro', 'Blender', 'Figma', 'Photoshop', 'Illustrator'],
};

export const motionGroups = [
  {
    id: 'product',
    label: 'Product films',
    intro: 'Explainers that show hardware and software working together, from first prototype to the finished platform.',
    items: [
      { id: 'facility-platform', title: 'One platform for the whole facility', client: 'OptiSpaces.ai', shape: 'wide', text: 'Character-led explainer walking through access, visitors, attendance and analytics across a building portfolio.' },
      { id: 'kreo', title: 'KREO: one reader, more possibilities', client: 'Spintly', shape: 'wide', text: 'Product film for the KREO reader: access methods, keypad options, IP65 build, mesh networking and security, explained scene by scene.' },
      { id: 'floor-key', title: 'Your face is your floor key', client: 'Spintly', shape: 'wide', text: 'Animated film on face-based lift access: the problem, how the VISIO reader works, and who can reach which floor.' },
      { id: 'why-spintly', title: 'Why Spintly', client: 'Spintly', shape: 'wide', text: 'Brand explainer contrasting wired access control with Spintly’s wireless, cloud-managed approach.' },
      { id: 'scypher', title: 'People forget cards. Not phones.', client: 'Spintly · Scypher', shape: 'wide', text: 'Credential management film: cards, QR, phone, NFC wallet and biometrics in one system.' },
      { id: 'mesh-io', title: 'Introducing Mesh IO', client: 'Spintly', shape: 'wide', text: 'Product launch film for the Mesh IO controller, with 3D renders and animated spec callouts.' },
      { id: 'product-starts', title: 'Where the product starts', client: 'Spintly', shape: 'wide', text: 'Behind-the-scenes cut of hardware R&D: 3D-printed prototypes, testing and integration.' },
      { id: 'elevator-locker', title: 'Elevator & locker access', client: 'OptiSpaces.ai', shape: 'wide', text: 'Feature announcement for floor-level elevator control and smart locker access.' },
      { id: 'cafeteria', title: 'Cafeteria management', client: 'OptiSpaces.ai', shape: 'tall', text: 'Vertical UI walkthrough of zone planning and headcount for workplace cafeterias.' },
    ],
  },
  {
    id: 'launch',
    label: 'Launches & brand',
    intro: 'Short, punchy pieces for launches, partner programs and my own motion explorations.',
    items: [
      { id: 'website-launch', title: 'Our new website is live', client: 'Spintly', shape: 'wide', text: 'Launch film for the redesigned spintly.com, animating real page sections in 3D space.' },
      { id: 'new-look', title: 'We locked our own website', client: 'Spintly', shape: 'tall', text: 'Teaser reel for the website relaunch, built around a playful locked-site gag.' },
      { id: 'partner-connect', title: 'Partner Connect, Mumbai', client: 'Spintly', shape: 'tall', text: 'Event promo for the partner meet, mixing city footage with kinetic type.' },
      { id: 'saas-motion', title: 'SaaS product promo', client: 'Personal', shape: 'wide', text: 'Glow-style product motion study: kinetic type, device line art and soft 3D shapes.' },
    ],
  },
  {
    id: 'reels',
    label: 'Animated horror reels',
    intro: 'Drawn and animated shorts from my page Two Sentence Horror Stories, each built shot by shot: characters, sets, lighting, word-timed captions, scares and sound. The narration is AI-generated. Stories by other writers are credited below their reels.',
    link: { href: 'https://www.instagram.com/twosentencehorror.reels/', label: 'See the page on Instagram' },
    items: [
      { id: 'reel-wolf-1', title: 'Wolf in Our House 1: Five Nights Before', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'One of them is a werewolf, and it does not know it.' },
      { id: 'reel-wolf-2', title: 'Wolf in Our House 2: The Flour', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'Flour on the floor, to catch its footprints.' },
      { id: 'reel-wolf-3', title: 'Wolf in Our House 3: The Bell', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'She ties a bell to her husband’s ankle.' },
      { id: 'reel-wolf-4', title: 'Wolf in Our House 4: The Red Wool', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'It left a piece of red wool behind.' },
      { id: 'reel-wolf-5', title: 'Wolf in Our House 5: The Cage', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'Her husband is building a cage, and it is for her.' },
      { id: 'reel-wolf-6', title: 'Wolf in Our House 6: The Full Moon', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'The last night, and the answer.' },
      { id: 'reel-96-years', title: '96 Years', client: 'Two Sentence Horror', shape: 'tall', text: 'Same store, same eggs, until today. Story by u/LumpyTouch.' },
      { id: 'reel-boy-in-the-jar', title: 'The Boy in the Jar', client: 'Two Sentence Horror', shape: 'tall', text: 'Never open what your mother keeps sealed. Story by u/Trash_Tia.' },
      { id: 'reel-vourdalak-1', title: 'Vourdalak 1: The Tenth Day', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'After ten days, do not let him in. After A. K. Tolstoy, 1839.' },
      { id: 'reel-vourdalak-2', title: 'Vourdalak 2: Let Me In', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'Never answer when family knocks at night. After A. K. Tolstoy.' },
      { id: 'reel-vourdalak-3', title: 'Vourdalak 3: Sdenka', client: 'Two Sentence Horror · Series', shape: 'tall', text: 'He went back for her. After A. K. Tolstoy.' },
      { id: 'reel-blind-fortune-teller', title: 'The Blind Fortune Teller', client: 'Two Sentence Horror', shape: 'tall', text: 'He never takes money from the dying. Story by u/Suspicious_Nature520.' },
      { id: 'reel-santa-tracker', title: 'Santa Tracker', client: 'Two Sentence Horror', shape: 'tall', text: 'He is almost at your block. Story by u/Positive-Speech5228.' },
      { id: 'reel-forty-years', title: 'Forty Years', client: 'Two Sentence Horror', shape: 'tall', text: 'She knows what you will say. Story by u/Unger_J_R.' },
      { id: 'reel-andy', title: 'Andy', client: 'Two Sentence Horror', shape: 'tall', text: 'Who is the boy in the photos? Story by u/Special_Donut_1228.' },
      { id: 'reel-picked-up', title: 'Picked Up', client: 'Two Sentence Horror', shape: 'tall', text: 'Who picked him up? Story by u/juicylips336.' },
    ],
  },
  {
    id: 'festive',
    label: 'Festive & seasonal',
    intro: 'Seasonal campaigns that still sell the product, with the app and hardware written into every greeting.',
    items: [
      { id: 'christmas', title: 'Unlock doors with your phone', client: 'Spintly · Christmas', shape: 'wide', text: '3D festive set with the mobile app as the hero: digital wallet, profile and access control.' },
      { id: 'year-end', title: 'Seamless beginnings, 2026', client: 'Spintly · New Year', shape: 'wide', text: 'A door opens into the new year, ending on a particle-built 2026 lockup.' },
      { id: 'diwali-2024', title: 'Happy Diwali', client: 'Spintly · Diwali', shape: 'wide', text: 'The app floats in from the dark before fireworks and diyas take over.' },
      { id: 'dussehra', title: 'Let smarter access triumph', client: 'Spintly · Dussehra', shape: 'square', text: 'Illustrated festive animation that lands on the product message.' },
      { id: 'eid', title: 'Eid Mubarak', client: 'Personal', shape: 'wide', text: 'Lantern, light rays and Arabic calligraphy, ending on my logo reveal.' },
    ],
  },
  {
    id: 'ui',
    label: 'UI motion & VFX',
    intro: 'Interface animation and compositing experiments.',
    items: [
      { id: 'dashboard', title: 'Portfolio dashboard micro-interaction', client: 'Personal', shape: 'square', text: 'Skeleton-to-data loading state with counting figures and a drawing chart line.' },
      { id: 'parallax-forest', title: 'Parallax Fairy Forest', client: 'Personal', shape: 'wide', text: 'Scroll-driven layered parallax website, recorded in the browser.' },
      { id: 'vfx', title: 'Upskill yourself', client: 'Personal', shape: 'wide', text: 'Live footage with tracked screen replacement and glitch compositing.' },
    ],
  },
  {
    id: 'edits',
    label: 'Edits & event films',
    intro: 'Interview, event and culture edits: pacing, captions and music for real footage.',
    items: [
      { id: 'wireless', title: 'Why we went wireless', client: 'Spintly', shape: 'wide', text: 'Founder interview edit with animated captions and lower thirds.' },
      { id: 'ifsec-recap', title: 'IFSEC India recap', client: 'Spintly', shape: 'wide', text: 'Event recap: booth turnout, hands-on demos and conversations, cut to music.' },
      { id: 'annual-gala', title: 'Annual Gala', client: 'Spintly', shape: 'wide', text: 'Long-form culture film of the company gala, awards and celebrations.' },
    ],
  },
];

// Social carousels & single creatives (LinkedIn document posts and images).
export const creatives = [
  { id: 'future-buildings', title: 'The future of buildings', client: 'OptiSpaces.ai', pages: 9, text: 'Nine-slide product suite tour: access, attendance, visitors, tenants, elevators, lockers and integrations.' },
  { id: 'visio5', title: 'Which of these can fool Visio 5?', client: 'Spintly', pages: 5, text: 'Launch carousel for the Visio 5 face reader, built around a liveness-detection quiz.' },
  { id: 'old-systems', title: 'Same office, very different experiences', client: 'OptiSpaces.ai', pages: 6, text: 'Before / after stories showing everyday access problems and how the platform fixes them.' },
  { id: 'best-access', title: 'Smart buildings need smarter partnerships', client: 'Spintly', pages: 5, text: 'Partner program carousel for software, technology and channel partners.' },
  { id: 'one-or-ten', title: 'On-prem vs cloud access control', client: 'Spintly', pages: 5, text: 'Side-by-side comparison carousel explaining what changes with cloud access.' },
  { id: 'replace-infra', title: 'What’s Scypher?', client: 'Spintly · Scypher', pages: 4, text: 'Explainer for credential management: what it replaces, what stays and why it matters.' },
  { id: 'vendor-day3', title: 'Same visitor, different experience', client: 'OptiSpaces.ai', pages: 3, text: 'Visitor management carousel comparing a manual front desk with pre-approved passes.' },
  { id: 'valentines', title: 'Whatever your type, there’s a reader for you', client: 'Spintly · Valentine’s Day', pages: 8, text: 'Valentine’s campaign matching personalities to the reader lineup: UNO, KREO, ZEON, HALO, 3-in-1 and Facial Recognition.' },
  { id: 'ebook-wallet', title: 'The impact of Employee Badge in Apple Wallet', client: 'Spintly · eBook', pages: 10, shape: 'wide', text: 'Ten-page landscape eBook: how it works, where it works, benefits and use cases across industries.' },
  { id: 'monday-35', title: 'Your Monday has 35 visitors', client: 'OptiSpaces.ai', pages: 1 },
  { id: 'cloud-onprem', title: 'Cloud or on-prem?', client: 'Spintly', pages: 0 },
  { id: 'mobile-creds', title: 'Every delayed rollout', client: 'OptiSpaces.ai', pages: 0 },
  { id: 'plastic-cards', title: 'Plastic cards feel older every quarter', client: 'Spintly', pages: 0 },
  { id: 'pays-with-tap', title: 'A generation that pays with a tap', client: 'Spintly', pages: 0 },
  { id: 'series-a', title: 'Series A: welcoming Lead Invest', client: 'Spintly', pages: 0 },
  { id: 'nvidia', title: 'Spintly joins NVIDIA Inception', client: 'Spintly', pages: 1 },
  { id: 'versionx', title: 'Spintly × VersionX partnership', client: 'Spintly', pages: 1 },
];
