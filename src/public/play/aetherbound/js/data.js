// Aetherbound: static game data (skills, abilities, titles, quests, dialogue).
window.AB = window.AB || {};

AB.TILE = 32;

// Skill trees. Each skill levels only by doing the thing.
AB.TREES = [
  { id: 'blade',   name: 'Blade',     skills: ['oneHand'] },
  { id: 'arcane',  name: 'Arcane',    skills: ['water', 'healing', 'manaSense'] },
  { id: 'hunter',  name: 'Hunter',    skills: ['tracking', 'stealth'] },
  { id: 'survival',name: 'Survival',  skills: ['foraging', 'woodcutting'] },
  { id: 'earth',   name: 'Earthborn', skills: ['science'] },
];

AB.SKILLS = {
  oneHand:     { name: 'One-Hand',      how: 'Land sword hits on living things. The training dummy only teaches so much.' },
  water:       { name: 'Water Magic',   how: 'Cast Water Bolt. Hitting a real enemy teaches more than hitting air.' },
  healing:     { name: 'Healing Magic', how: 'Heal real wounds. XP scales with the HP you restore.' },
  manaSense:   { name: 'Mana Sense',    how: 'Spend mana, or stand still and breathe while your mana refills.' },
  tracking:    { name: 'Tracking',      how: 'Walk along fresh animal tracks in the forest.' },
  stealth:     { name: 'Stealth',       how: 'Move close to enemies that have not noticed you.' },
  foraging:    { name: 'Foraging',      how: 'Pick herbs, berries and mushrooms.' },
  woodcutting: { name: 'Woodcutting',   how: 'Chop marked dead trees with the hatchet.' },
  science:     { name: 'Science',       how: 'Apply knowledge from your first life to this world, and read the patterns inside the Ledger.' },
};

// Ledger Offers: pick 1 of 3. Granted at birth, then every 5 levels.
AB.ABILITIES = {
  appraise:    { name: 'Appraise',       type: 'Utility', desc: 'See the level and HP of every creature you look at.' },
  bloodSense:  { name: 'Blood Sense',    type: 'Active [Q]', desc: 'Reveal every living thing nearby for 6 s, even through trees.' },
  secondWind:  { name: 'Second Wind',    type: 'Passive', desc: 'Once per rest, survive a killing blow with 1 HP.' },
  aquaDash:    { name: 'Tide Step',      type: 'Active [Space]', desc: 'Dash a short distance on a burst of water. Costs 8 mana.' },
  manaFont:    { name: 'Mana Font',      type: 'Passive', desc: 'Mana refills 60% faster.' },
  keenEdge:    { name: 'Keen Edge',      type: 'Passive', desc: '20% chance for sword hits to crit for double damage.' },
  herbalist:   { name: 'Green Thumb',    type: 'Passive', desc: 'Gathering yields double, and herbs show on the minimap.' },
  splitBolt:   { name: 'Split Bolt',     type: 'Passive', desc: 'Water Bolt fires three bolts in a fan for the same mana.' },
  ironSkin:    { name: 'Iron Skin',      type: 'Passive', desc: 'Take 25% less damage.' },
  quickStudy:  { name: 'Quick Study',    type: 'Passive', desc: 'All skills gain 25% more XP.' },
};

AB.TITLES = {
  reborn:      { name: 'The Reborn',     how: 'Wake up in a new life.',               effect: 'No effect. Yet.' },
  prodigy:     { name: 'Prodigy',        how: 'Cast 40 spells.',                      effect: '+10% Water Magic damage' },
  slimeBane:   { name: 'Slime-Bane',     how: 'Kill 12 slimes.',                      effect: '+15% damage to slimes' },
  littleHealer:{ name: 'Little Healer',  how: 'Restore 150 HP with Healing Magic.',   effect: 'Heals cost 3 less mana' },
  physician:   { name: 'Well-Boiler',    how: 'Stop the fever in Thornwick.',         effect: 'Villagers greet you warmly' },
  wolfbane:    { name: 'Wolfbane',       how: 'Kill the Ash Wolf Alpha.',             effect: '+10% damage to beasts' },
  steelBearer: { name: 'Steel-Bearer',   how: 'Survive Greyhollow and carry Garrick\'s blade.', effect: '+15% sword damage' },
  archiveBreaker: { name: 'Margin-Writer', how: 'Execute your first Reverse-Write in Ostrel.', effect: 'Reverse-Write costs 4 less mana' },
  ashWalker:   { name: 'Ash-Walker',     how: 'Forge the Cross-Reference Anchor on the Ash Roads.', effect: '+15% max HP' },
  bridgeKeeper:{ name: 'Bridge-Keeper',  how: 'Hold Thornwick against the Pruning.', effect: '+15% all damage' },
  unwritten:   { name: 'Unwritten',      how: '???',                                  effect: 'Free of the Ledger.' },
};

// Enemies.
AB.ENEMIES = {
  slime: { name: 'Bog Slime', lvl: 1, hp: 14, dmg: 4, speed: 38, aggro: 120, xp: 3, color: '#5f9a4a', r: 11, kind: 'slime' },
  wolf:  { name: 'Ash Wolf',  lvl: 4, hp: 34, dmg: 8, speed: 92, aggro: 190, xp: 8, color: '#55555e', r: 13, kind: 'beast' },
  alpha: { name: 'Ash Wolf Alpha', lvl: 9, hp: 220, dmg: 14, speed: 104, aggro: 260, xp: 40, color: '#3b3b44', r: 22, kind: 'beast', boss: true },
  // Chapter 2: the Ashblight has reached the river and Greyhollow.
  ashslime:   { name: 'Ashen Slime',   lvl: 5, hp: 38, dmg: 8,  speed: 44,  aggro: 140, xp: 9,  color: '#8a7f98', r: 12, kind: 'slime' },
  blightwolf: { name: 'Blighted Wolf', lvl: 8, hp: 72, dmg: 12, speed: 100, aggro: 210, xp: 16, color: '#3e3648', r: 14, kind: 'beast' },
  wisp:       { name: 'Ash Wisp',      lvl: 9, hp: 58, dmg: 12, speed: 78,  aggro: 220, xp: 20, color: '#b7a6d6', r: 12, kind: 'wisp', ranged: true, boltColor: '#c8b4ff' },
  miner:      { name: 'Blighted Miner',lvl: 10, hp: 105, dmg: 15, speed: 74, aggro: 195, xp: 26, color: '#5c5864', r: 14, kind: 'human', look: { body: '#4a464e', trim: '#8a7f98', hair: '#38343a', hat: 'cap', capCol: '#5b565e', outfit: 'overalls', skin: '#b5a8b0', eye: '#c07aff' } },
  stag:       { name: 'The Hollow Stag', lvl: 14, hp: 420, dmg: 22, speed: 112, aggro: 300, xp: 85, color: '#463f52', r: 26, kind: 'stag', boss: true, ranged: true, boltColor: '#b99cff' },
  // Chapter 3: Ostrel and the Order.
  warden:     { name: 'Order Warden',  lvl: 14, hp: 145, dmg: 18, speed: 88, aggro: 215, xp: 34, color: '#3b242c', r: 14, kind: 'human', shielded: true, look: { body: '#2d2430', trim: '#c8323c', hair: '#2a1d1a', hat: 'helmet', outfit: 'armor', cape: '#7a1f28', pants: '#242028' } },
  archivist:  { name: 'Bind Archivist',lvl: 15, hp: 110, dmg: 20, speed: 72, aggro: 240, xp: 38, color: '#4a2030', r: 13, kind: 'human', ranged: true, shielded: true, boltColor: '#ff4d57', look: { body: '#251a28', trim: '#c8323c', hair: '#1d1a24', hat: 'hood', outfit: 'robe', staff: true, eye: '#ff3b45' } },
  mara1:      { name: 'Mara Solis',    lvl: 17, hp: 360, dmg: 22, speed: 108, aggro: 280, xp: 90, color: '#6a1e26', r: 15, kind: 'human', boss: true, ranged: true, shielded: true, boltColor: '#ff3b45', look: { body: '#221c24', trim: '#c8323c', hair: '#1c1820', hat: 'hair', style: 'long', outfit: 'armor', cape: '#c8323c', eye: '#ff3b45' } },
  // Chapter 4: The Ash Roads and Tomas Lind's Refinery.
  enforcer:   { name: 'Refinery Enforcer', lvl: 18, hp: 180, dmg: 22, speed: 92, aggro: 220, xp: 46, color: '#52463a', r: 14, kind: 'human', look: { body: '#4e4438', trim: '#d89a42', hair: '#322820', hat: 'cap', capCol: '#3a322c', outfit: 'coat', pants: '#2e2a28' } },
  golem:      { name: 'Ash Construct', lvl: 19, hp: 230, dmg: 26, speed: 66, aggro: 200, xp: 54, color: '#6b6572', r: 18, kind: 'slime', shielded: true },
  lind:       { name: 'Tomas Lind',    lvl: 21, hp: 560, dmg: 26, speed: 94, aggro: 300, xp: 120, color: '#6b5038', r: 16, kind: 'human', boss: true, ranged: true, shielded: true, boltColor: '#f0b040', look: { body: '#3a3e48', trim: '#e0b15a', hair: '#4a4640', hat: 'hair', style: 'short', outfit: 'coat', eye: '#ff3b45', pants: '#252830' } },
  // Chapters 5 & 6: The Pruning & Root Archive.
  mara2:      { name: 'Mara Solis, Near-Pillar', lvl: 24, hp: 720, dmg: 30, speed: 116, aggro: 320, xp: 150, color: '#7a1622', r: 16, kind: 'human', boss: true, ranged: true, shielded: true, boltColor: '#ff2a3a', look: { body: '#1a141c', trim: '#ff3b45', hair: '#1c1820', hat: 'hair', style: 'long', outfit: 'armor', cape: '#c8323c', eye: '#ff2a3a' } },
  redactor:   { name: 'Archive Redactor', lvl: 25, hp: 220, dmg: 28, speed: 96, aggro: 250, xp: 62, color: '#1e1620', r: 15, kind: 'human', ranged: true, shielded: true, boltColor: '#ff3b45', look: { body: '#18141c', trim: '#ff4d57', hair: '#101014', hat: 'hood', outfit: 'robe', staff: true, eye: '#ff2a3a' } },
  archmonolith:{ name: 'High Archivist', lvl: 28, hp: 960, dmg: 34, speed: 98, aggro: 360, xp: 240, color: '#c8323c', r: 19, kind: 'human', boss: true, ranged: true, shielded: true, boltColor: '#ff2a3a', look: { body: '#140f18', trim: '#e8b04a', hair: '#e8e1d3', hat: 'wizard', hatCol: '#24121c', outfit: 'robe', cape: '#c8323c', staff: true, eye: '#ff2a3a' } },
};

AB.CHAPTERS = [
  { id: '1',   ch: 1, part: 1, age: 6,  zone: 'thornwick',  tag: 'CHAPTER 1 · CHILDHOOD',           title: 'Childhood',             sub: 'Thornwick · Age 6' },
  { id: '2p1', ch: 2, part: 1, age: 12, zone: 'thornwick',  tag: 'CHAPTER 2 · PART 1 · YOUTH',      title: 'Youth: Thornwick',      sub: 'Thornwick · Age 12' },
  { id: '2p2', ch: 2, part: 2, age: 12, zone: 'greyhollow', tag: 'CHAPTER 2 · PART 2 · GREYHOLLOW', title: 'Youth: Greyhollow',     sub: 'Greyhollow Mines · Age 12' },
  { id: '3',   ch: 3, part: 1, age: 15, zone: 'ostrel',     tag: 'CHAPTER 3 · THE INK AND THE ORDER', title: 'The Ink and the Order', sub: 'Ostrel Citadel · Age 15' },
  { id: '4',   ch: 4, part: 1, age: 18, zone: 'ashroads',   tag: 'CHAPTER 4 · THE ASH ROADS',       title: 'The Ash Roads',         sub: 'The Continental March · Age 18' },
  { id: '5',   ch: 5, part: 1, age: 21, zone: 'thornwick',  tag: 'CHAPTER 5 · THE PRUNING',         title: 'The Pruning',           sub: 'Thornwick Under Siege · Age 21' },
  { id: '6',   ch: 6, part: 1, age: 24, zone: 'archive',    tag: 'CHAPTER 6 · UNWRITTEN',           title: 'Unwritten',             sub: 'The Root Archive · Age 24' },
];

// Full 6-chapter canon outline (see STORY.md):
//   Ch 1 (built, age 6): Childhood in Thornwick. Family systems, well fever, Sable's test, Ash Wolf Alpha.
//   Ch 2 Part 1 (built, age 12): Youth in Thornwick. Sable's letter (Varn's Ford tear-in), Garrick's steel trial,
//     first refusable timed Directive, and Mira hearing the black trees (Index mismatch, sealed entry).
//   Ch 2 Part 2 (next, age 12): Greyhollow, a march fort and mining town on the north road. Ash Wisps, blighted
//     miners, mine-shaft dungeon. Boss: the Hollow Stag. Garrick falls holding the line; Mira's fading worsens.
//   Ch 3 (age 15): Ostrel. Reunite with Sable, infiltrate the Order's Citadel, unlock two-way Ledger-Marked access.
//   Ch 4 (age 18): The Ash Roads. Pillar shrines, staggered 2026-Delta arrivals (Tomas Lind, Nadia Okafor).
//   Ch 5 (age 21): The Pruning. The Ash War, defending Thornwick against the Order and Mara Solis, final refusal.
//   Ch 6 (age 24): Unwritten. Enter the Root Archive, execute Living Ink rewrite, earn Unwritten and wake mortal.

// Quests. Each step has a check, read by the quest system each frame.
AB.QUESTS = [
  // Chapter 2 · Youth, part 1
  { id: 'q2_letter', kind: 'Earthborn', title: 'A letter from Sable',  text: 'Your mother has something for you.', reward: '???' },
  { id: 'q2_steel',  kind: 'World',     title: 'Steel, not water',     text: 'Kill 4 creatures east of the river with the sword. Casting resets the count.', reward: "Garrick's respect" },
  { id: 'q2_ash',    kind: 'Directive', title: 'Purge the ash',        text: 'Kill 6 Ashen Slimes before the time runs out.', reward: '+1 stat point' },
  { id: 'q2_dusk',   kind: 'World',     title: 'Where Mira goes',      text: 'Mira did not come home. Find her.', reward: '?' },
  { id: 'q_walk',   kind: 'Directive', title: 'Stand on your own feet', text: 'Walk to your mother in the garden.', reward: '+1 stat point' },
  { id: 'q_water',  kind: 'World',     title: "Mother's lesson",        text: 'Cast Water Bolt 10 times. [K / right-click]', reward: 'Healing Magic' },
  { id: 'q_sword',  kind: 'World',     title: "Father's drills",        text: 'Hit the training dummy 20 times. [J / left-click]', reward: 'Wooden sword upgrade' },
  { id: 'q_hesk',   kind: 'World',     title: "Old Hesk's errand",      text: 'Gather 6 herbs and chop 3 dead trees.', reward: 'Hesk teaches Tracking' },
  { id: 'q_slime',  kind: 'Directive', title: 'Cull the bog',           text: 'Kill 6 slimes east of the river.', reward: '+1 stat point' },
  { id: 'q_fever',  kind: 'Earthborn', title: 'The fever well',         text: 'Find out why the village is sick.', reward: 'Science' },
  { id: 'q_mira',   kind: 'Directive', title: 'Find Mira',              text: 'Mira followed the wolf tracks into the deep forest. Reach the stone circle.', reward: '???' },
  // Chapter 2 · Part 2 · Greyhollow
  { id: 'q2_fort',  kind: 'World',     title: 'The north road',         text: 'Report to Garrick Break at the Greyhollow march fort.', reward: 'Mine orders' },
  { id: 'q2_mines', kind: 'World',     title: 'Clear the mine shafts',  text: 'Defeat 5 blighted foes in the Greyhollow mine approaches.', reward: 'Quarry access' },
  { id: 'q2_stag',  kind: 'Directive', title: 'The Hollow Stag',        text: 'Slay the Hollow Stag in the deep quarry before the breach collapses.', reward: "Garrick's Steel" },
  // Chapter 3 · Ostrel
  { id: 'q3_ostrel',kind: 'World',     title: 'Ostrel West Alley',      text: 'Find Sable Vorne in her West Alley bookshop.', reward: 'Archive briefing' },
  { id: 'q3_dir',   kind: 'Directive', title: 'Submit to calibration',  text: 'Defeat 4 Order Wardens before time runs out.', reward: '+1 stat point' },
  { id: 'q3_vault', kind: 'Earthborn', title: 'The Under-Vault Pillar', text: 'Cross the canal and inspect Frozen Pillar 2026-Delta-03.', reward: 'Reverse-Write [R]' },
  { id: 'q3_write', kind: 'Earthborn', title: 'Write in the margins',   text: 'Use Reverse-Write [R] to break 3 Order shields or Archive seals.', reward: 'Margin-Writer' },
  { id: 'q3_mara',  kind: 'World',     title: 'Break out of Ostrel',    text: 'Defeat Mara Solis (2026-Delta-01) blocking the east gate.', reward: 'Escape north' },
  // Chapter 4 · The Ash Roads
  { id: 'q4_nadia', kind: 'Earthborn', title: 'The triage camp',        text: 'Speak with Nadia Okafor (2026-Delta-06) at the southwest camp.', reward: '2026 truth' },
  { id: 'q4_dir',   kind: 'Directive', title: 'Confiscate anomaly aid', text: 'Seize the refugee supplies for the Order, or refuse.', reward: '+2 stat points' },
  { id: 'q4_lind',  kind: 'World',     title: 'The Ash Refinery',       text: 'Cross the canyon and defeat Tomas Lind (2026-Delta-04).', reward: 'Refinery shut' },
  { id: 'q4_anchor',kind: 'Earthborn', title: 'Anchor her name',        text: 'Return to Sable and Nadia. Together you can make an anchor that stops Mira\'s name from fading.', reward: 'Ash-Walker' },
  // Chapter 5 · The Pruning
  { id: 'q5_siege', kind: 'World',     title: 'Hold Thornwick Bridge',  text: 'Defeat 6 vanguard foes pressing toward the village.', reward: 'Bridge held' },
  { id: 'q5_directive', kind: 'Directive', title: 'The Final Pruning',  text: 'Reach the Stone Circle and answer the Ledger\'s final Directive.', reward: '???' },
  { id: 'q5_mara2', kind: 'World',     title: 'The Last Pillar',        text: 'Defeat Mara Solis, Near-Pillar, to tear open the Root Archive.', reward: 'Archive breach' },
  // Chapter 6 · Unwritten
  { id: 'q6_echo',  kind: 'Earthborn', title: 'Page 2026-Delta-00',     text: 'Inspect your original Earth page in the Void.', reward: 'Science +' },
  { id: 'q6_anchors',kind:'Earthborn', title: 'Prepare Living Ink',     text: 'Use Reverse-Write [R] on 3 Root Pillar Seals in the eastern Void.', reward: 'Schema unlocked' },
  { id: 'q6_monolith',kind:'World',    title: 'The Root Monolith',      text: 'Defeat the High Archivist and decide the fate of the Ledger.', reward: 'Unwritten' },
];

AB.NPCS = [
  { id: 'elowen', name: 'Elowen Break', role: 'Mother, village healer', color: '#3f6f8f', hair: '#c9a46a', x: 23.5, y: 17.5 },
  { id: 'garrick', name: 'Garrick Break', role: 'Father, border knight', color: '#4a5563', hair: '#3a2416', x: 15.5, y: 24.5 },
  { id: 'hesk',   name: 'Old Hesk', role: 'Family retainer, hunter', color: '#5a4a32', hair: '#cfcfcf', x: 33.5, y: 13.5 },
  { id: 'mira',   name: 'Mira Break', role: 'Little sister', color: '#b56a8a', hair: '#c9a46a', x: 21.5, y: 18.8 },
  { id: 'sable',  name: 'Sable Vorne', role: 'Wandering mage, your tutor', color: '#2b2440', hair: '#101014', x: 30.5, y: 25.5 },
  { id: 'villager', name: 'Bren the Miller', role: 'Villager', color: '#6d6248', hair: '#4a3a2a', x: 30.5, y: 20.5 },
];

AB.ZONE_NPCS = {
  greyhollow: [
    { id: 'garrick', name: 'Garrick Break', role: 'Border knight commander', color: '#4a5563', hair: '#3a2416', x: 16.5, y: 39.6 },
    { id: 'bram',    name: 'Captain Bram', role: 'Greyhollow watch', color: '#5b6676', hair: '#6a4a34', x: 23.5, y: 25.6 },
  ],
  ostrel: [
    { id: 'sable',    name: 'Sable Vorne', role: 'Defected Archivist', color: '#2b2440', hair: '#101014', x: 11.5, y: 30.4 },
    { id: 'pillar03', name: 'Frozen Pillar 2026-Δ-03', role: 'Completed Earthborn Pillar', color: '#8a2a34', hair: '#cfcfcf', x: 79.5, y: 50.5 },
  ],
  ashroads: [
    { id: 'nadia',   name: 'Nadia Okafor (2026-Δ-06)', role: 'Paramedic, Earthborn ally', color: '#3b6a64', hair: '#1c1816', x: 16.5, y: 48.6 },
    { id: 'sable',   name: 'Sable Vorne', role: 'Defected Archivist', color: '#2b2440', hair: '#101014', x: 24.5, y: 48.6 },
    { id: 'refugee', name: 'Displaced Villager', role: 'Ash Roads survivor', color: '#7a6e5a', hair: '#5a4a3a', x: 18.5, y: 53.5 },
  ],
  thornwick_siege: [
    { id: 'elowen',   name: 'Elowen Break', role: 'Mother, village healer', color: '#3f6f8f', hair: '#c9a46a', x: 23.5, y: 17.5 },
    { id: 'hesk',     name: 'Old Hesk', role: 'Family retainer, hunter', color: '#5a4a32', hair: '#cfcfcf', x: 33.5, y: 13.5 },
    { id: 'miraAdult',name: 'Mira Break', role: 'Blade and water fighter', color: '#b56a8a', hair: '#c9a46a', x: 26.5, y: 20.5 },
    { id: 'sable',    name: 'Sable Vorne', role: 'Defected Archivist', color: '#2b2440', hair: '#101014', x: 30.5, y: 24.5 },
    { id: 'nadia',    name: 'Nadia Okafor', role: 'Field healer', color: '#3b6a64', hair: '#1c1816', x: 20.5, y: 22.5 },
  ],
  thornwick_epilogue: [
    { id: 'elowen',   name: 'Elowen Break', role: 'Mother, village healer', color: '#3f6f8f', hair: '#c9a46a', x: 23.5, y: 17.5 },
    { id: 'hesk',     name: 'Old Hesk', role: 'Family retainer', color: '#5a4a32', hair: '#cfcfcf', x: 33.5, y: 13.5 },
    { id: 'miraAdult',name: 'Mira Break', role: 'Your sister, fully here', color: '#b56a8a', hair: '#c9a46a', x: 21.5, y: 18.8 },
    { id: 'sable',    name: 'Sable Vorne', role: 'Scholar, free of the Order', color: '#2b2440', hair: '#101014', x: 30.5, y: 25.5 },
    { id: 'nadia',    name: 'Nadia Okafor', role: 'Thornwick apothecary', color: '#3b6a64', hair: '#1c1816', x: 27.5, y: 21.5 },
    { id: 'villager', name: 'Bren the Miller', role: 'Villager', color: '#6d6248', hair: '#4a3a2a', x: 30.5, y: 20.5 },
  ],
  archive: [
    { id: 'sable',      name: 'Sable Vorne', role: 'Defected Archivist', color: '#2b2440', hair: '#101014', x: 14.5, y: 30.2 },
    { id: 'miraAdult',  name: 'Mira Break', role: 'Unindexed survivor', color: '#b56a8a', hair: '#c9a46a', x: 15.5, y: 34.8 },
    { id: 'memoryEcho', name: 'ENTRY 2026-Δ-00', role: 'Your original Earth page', color: '#e8e1d3', hair: '#2a1d14', x: 26.5, y: 32.5 },
  ],
};
