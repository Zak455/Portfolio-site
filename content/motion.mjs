// ─────────────────────────────────────────────────────────────────────────────
//  MOTION & CAMPAIGN WORK
//  Videos and social creatives from my LinkedIn posts and the Spintly /
//  OptiSpaces.ai posts I made in-house. Files live in
//  src/assets/video/motion/<id>.mp4 (full, with sound), <id>-loop.mp4 (6 s muted
//  preview) and <id>.webp (poster); creatives in src/assets/img/motion/.
//  shape: 'wide' (16:9), 'square' or 'tall' (9:16) sets the tile shape.
// ─────────────────────────────────────────────────────────────────────────────

export const motionIntro = {
  title: 'Motion & campaign work',
  lead: 'Product films, launch videos, festive campaigns, UI motion and social creatives, made in-house for Spintly and OptiSpaces.ai and for my own channels. Most of it was published on LinkedIn.',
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

// Order on the Motion page wall, in every filter: newest and best first, then Spintly, then everything else.
// A video that isn't listed here counts as new and goes to the very front.
export const wallOrder = [
  // New and best
  'geo-explainer', 'coach-testimonials', 'ad-phantom', 'ad-lovable', 'ad-flowpay', 'ad-spotify', 'ad-framer', 'family-photo', 'horror-promo',
  // Spintly
  'wrapped-2026', 'dear-santa', 'kreo', 'ble-mesh', 'face-reader', 'floor-key', 'activity-logs', 'goa-liberation', 'mesh-io', 'website-launch', 'christmas', 'scypher', 'year-end', 'why-spintly', 'new-look', 'partner-connect',
  'product-starts', 'diwali-2024', 'dussehra', 'wireless', 'mumbai-recap', 'ifsec-recap', 'annual-gala',
  // Everything else
  // (the tall and square ones sit early so the columns end level)
  'cafeteria', 'facility-platform', 'dashboard', 'saas-motion', 'parallax-forest', 'vfx', 'elevator-locker', 'eid',
];

export const motionGroups = [
  {
    id: 'concept-ads',
    label: 'Concept ads',
    intro: 'Self-initiated product ads, ten seconds or so each. Practice pieces, not commissioned by the brands shown.',
    items: [
      { id: 'ad-phantom', title: 'Phantom', client: 'Personal · Concept ad', shape: 'wide', text: 'Crypto wallet spot: soft gradients, kinetic type and glassy payment cards, ending on the product page.' },
      { id: 'ad-spotify', title: 'Spotify', client: 'Personal · Concept ad', shape: 'wide', text: 'From too many songs to one place: playlist and player cards driven by an animated cursor.' },
      { id: 'ad-flowpay', title: 'FlowPay', client: 'Personal · Concept ad', shape: 'wide', text: 'Offline payments idea, from a failed payment to a successful one, in glowing line work.' },
      { id: 'ad-framer', title: 'Framer', client: 'Personal · Concept ad', shape: 'wide', text: 'Website builder spot: a prompt box, a description and a site that comes together on screen.' },
      { id: 'ad-lovable', title: 'Lovable', client: 'Personal · Concept ad', shape: 'wide', text: 'App building with AI: bright colour shapes, project cards and a build timer, ending on the logo.' },
    ],
  },
  {
    id: 'launch',
    label: 'Launches & brand',
    intro: 'Short, punchy pieces for launches, partner programs and my own motion explorations.',
    items: [
      { id: 'wrapped-2026', title: 'Spintly Wrapped 2026', client: 'Spintly · Year in review', shape: 'wide', text: 'The year in kinetic type: unlock counters, new products, partnerships and team moments.' },
      { id: 'website-launch', title: 'Our new website is live', client: 'Spintly', shape: 'wide', text: 'Launch film for the redesigned spintly.com, animating real page sections in 3D space.' },
      { id: 'new-look', title: 'We locked our own website', client: 'Spintly', shape: 'tall', text: 'Teaser reel for the website relaunch, built around a playful locked-site gag.' },
      { id: 'partner-connect', title: 'Partner Connect, Mumbai', client: 'Spintly', shape: 'tall', text: 'Event promo for the partner meet, mixing city footage with kinetic type.' },
      { id: 'saas-motion', title: 'SaaS product promo', client: 'Personal', shape: 'wide', text: 'Glow-style product motion study: kinetic type, device line art and soft 3D shapes.' },
      { id: 'family-photo', title: 'The Family Photo', client: 'Personal · Short film', shape: 'tall', text: 'An illustrated horror short: one family photo a year, and a stranger who stands closer each time. AI-generated scenes, built and finished in After Effects.' },
      { id: 'horror-promo', title: 'Two Sentence Horror Stories promo', client: 'Personal · Promo', shape: 'tall', text: 'Collage-style promo for my horror page: cut-outs, torn paper and kinetic type timed to the voice, animated in After Effects. AI-generated art and narration.' },
      { id: 'geo-explainer', title: 'GEO: marketing for AI answers', client: 'Personal · Explainer', shape: 'tall', text: 'Motion explainer on Generative Engine Optimization: editorial typography, 3D props, interactive UI and custom sound design, built and animated in After Effects.' },
    ],
  },
  {
    id: 'product',
    label: 'Product films',
    intro: 'Explainers that show hardware and software working together, from first prototype to the finished platform.',
    items: [
      { id: 'ble-mesh', title: 'The door has a network', client: 'Spintly', shape: 'tall', text: 'Illustrated explainer on Bluetooth mesh: wired and wireless floor plans side by side, from the reader to the cloud.' },
      { id: 'face-reader', title: 'Not the card. The person.', client: 'Spintly', shape: 'tall', text: 'Illustrated film for the Face Recognition reader: a busy office gate, liveness check and access managed from anywhere.' },
      { id: 'activity-logs', title: 'Who made the change?', client: 'OptiSpaces.ai', shape: 'tall', text: 'Activity Logs explained with animated UI: who changed access, when, and what exactly moved.' },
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
    id: 'festive',
    label: 'Festive & seasonal',
    intro: 'Seasonal campaigns that still sell the product, with the app and hardware written into every greeting.',
    items: [
      { id: 'dear-santa', title: 'Dear Santa, I want…', client: 'Spintly · Christmas 2026', shape: 'tall', text: 'A Santa hat reveals the reader lineup, one wish at a time.' },
      { id: 'goa-liberation', title: 'Goa Liberation Day', client: 'Spintly', shape: 'tall', text: 'A line-drawn map turns into a watercolour Goan house and a sunset.' },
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
      { id: 'coach-testimonials', title: 'How video testimonials win clients', client: 'Talking head · Motion edit', shape: 'tall', text: 'High-retention talking-head edit for an online fitness coach: roto cutout, kinetic typography, SaaS UI cards, colour grade and custom sound design in After Effects.' },
      { id: 'mumbai-recap', title: 'Partner Network Meet, Mumbai', client: 'Spintly', shape: 'wide', text: 'Event recap with title design, photo grids and animated captions.' },
      { id: 'wireless', title: 'Why we went wireless', client: 'Spintly', shape: 'wide', text: 'Founder interview edit with animated captions and lower thirds.' },
      { id: 'ifsec-recap', title: 'IFSEC India recap', client: 'Spintly', shape: 'wide', text: 'Event recap: booth turnout, hands-on demos and conversations, cut to music.' },
      { id: 'annual-gala', title: 'Annual Gala', client: 'Spintly', shape: 'wide', text: 'Long-form culture film of the company gala, awards and celebrations.' },
    ],
  },
];

// Social carousels & single creatives (LinkedIn document posts and images).
export const creatives = [
  { id: 'new-year-2027', title: 'Happy New Year 2027', client: 'Spintly · New Year', pages: 0, shape: 'portrait' },
  { id: 'anti-passback', title: 'Anti-Passback for pharma', client: 'Spintly', pages: 6, shape: 'portrait', text: 'Six-slide explainer: what anti-passback is, why pharma sites need it and how the rules work at the door.' },
  { id: 'cmda-expo', title: 'Meet us at CMDA IT Expo 2027', client: 'Spintly · Event', pages: 0, shape: 'portrait' },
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
