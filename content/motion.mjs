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
  lead: 'Product films, launch videos, festive campaigns, UI motion and social creatives, made in-house for Spintly and OptiSpaces.ai and for my own channels. The company work was mostly published on LinkedIn; the horror reels and explainers are my own.',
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
    id: 'horror',
    label: 'Horror shorts & series',
    intro: 'Animated reels for my page, Two Sentence Horror Stories. Characters, sets and motion are built in code, finished with Remotion and mixed with layered sound. Narration is AI-generated. Reddit stories are credited to their writers.',
    items: [
      { id: 'wolf-series', title: 'The Wolf in Our House', client: 'Personal · 6-part series', shape: 'tall', text: 'An original werewolf mystery, all six parts back to back. Every part hides a clue to who the wolf is.' },
      { id: 'vourdalak', title: 'The Vourdalak', client: 'Personal · 3-part series', shape: 'tall', text: 'A folk horror series after the 19th-century tale by A. K. Tolstoy, all three parts back to back.' },
      { id: 'neverending-ball', title: 'The Neverending Ball', client: 'Personal · Reel', shape: 'tall', text: 'A masked ball where nobody stops dancing. Story by u/AuthorAsksQuestions.' },
      { id: 'fortune-teller', title: 'The Blind Fortune Teller', client: 'Personal · Reel', shape: 'tall', text: 'A night market, a fortune and money handed back. Story by u/Suspicious_Nature520.' },
      { id: '96-years', title: '96 Years', client: 'Personal · Reel', shape: 'tall', text: 'One broken egg a day, and a reason to keep count. Story by u/LumpyTouch.' },
      { id: 'boy-in-jar', title: 'The Boy in the Jar', client: 'Personal · Reel', shape: 'tall', text: 'A dark fairy tale in an office library. Story by u/Trash_Tia.' },
      { id: 'red-hat', title: 'Red Hat', client: 'Personal · Reel', shape: 'tall', text: 'A Christmas reel staged partly in silhouette. Story by u/Naromyx.' },
      { id: 'hold-her', title: 'Hold Her', client: 'Personal · Reel', shape: 'tall', text: 'A woman in a green sari under the banyan trees asks for a favour. Story by u/GrantGorewood.' },
      { id: 'loose-hair', title: 'The Loose Hair', client: 'Personal · Reel', shape: 'tall', text: 'Medical horror in cold clinic light. Story by u/MonkeyChoker80.' },
      { id: 'unplugged', title: 'Unplugged', client: 'Personal · Reel', shape: 'tall', text: 'A child who runs on mains power. Story by u/Extension-Okra5822.' },
      { id: 'woodcut', title: 'Picked Up, in woodcut', client: 'Personal · Style study', shape: 'tall', text: 'One of my reels recut as black woodcut prints with a single red accent. Story by u/juicylips336.' },
      { id: 'at-the-latch', title: 'At the Latch', client: 'Personal · Style study', shape: 'tall', text: 'A paper lightbox: layers of cut card, lit from behind, with real depth in Three.js.' },
    ],
  },
  {
    id: 'explainers',
    label: 'Explainers & pixel worlds',
    intro: 'Longer stories told through diagrams, stick figures and 3D sets, all animated in code with AI-generated narration.',
    items: [
      { id: 'faces-in-dark', title: 'Why your brain sees faces in the dark', client: 'Personal · Explainer', shape: 'wide', text: 'The science of pareidolia in three and a half minutes, from newborn babies to the Face on Mars.' },
      { id: 'adrenaline', title: 'What adrenaline does to you in 10 seconds', client: 'Personal · Explainer', shape: 'tall', text: 'A chase, slowed down to show what happens inside the body.' },
      { id: 'hd2d-forest', title: 'Snow forest, in HD-2D', client: 'Personal · Style study', shape: 'tall', text: 'A pixel-art character in a 3D forest with fog and firelight. Story by u/Crystal_Spammer.' },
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
