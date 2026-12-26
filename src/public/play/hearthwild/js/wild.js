// Hearthwild · the forager's field guide. Wild notes for every ingredient (how to know it,
// where it grows, what it can be mistaken for, how to take it kindly and what the kitchen
// wants from it), a chef's "why" for every prep task and cooking step, and the little
// paper cards that show them. Written for a cozy game, not as a safety manual: the
// lookalike lines always end in the same rule real foragers live by.
'use strict';

const WILD = {
  chanterelle: {
    latin: 'Cantharellus cibarius', season: 'Late summer to autumn',
    look: 'Egg-yolk gold, smells faintly of apricots. Under the cap run blunt, forked ridges, not true gills, and they flow down the stem.',
    where: 'Mossy ground under birch, beech and oak, often in the same spot year after year.',
    lookalike: 'The false chanterelle has thin, crowded true gills and a deeper orange. The jack-o\'-lantern grows in clusters on wood and is poisonous.',
    kind: 'Cut at the base with a knife and leave the small ones to grow. Never pull up the whole patch.',
    kitchen: 'Never wash them. Dry-fry first so their water cooks off, then add butter.',
  },
  garlic: {
    latin: 'Allium ursinum · ramsons', season: 'Early spring, before the trees leaf',
    look: 'Broad, soft, bright green leaves, each on its own stalk from the ground. Crush one and it smells of garlic straight away.',
    where: 'Damp, shady woodland floors and stream banks, often in great carpets.',
    lookalike: 'Lily of the valley and lords-and-ladies look similar and are poisonous. Neither smells of garlic, so if a leaf does not, leave it.',
    kind: 'Take a leaf or two from each plant and never dig up the bulbs.',
    kitchen: 'It wilts in seconds. Add it right at the end, off the hottest part of the pan.',
  },
  trout: {
    latin: 'Salvelinus fontinalis', season: 'Spring to early autumn',
    look: 'Olive back marbled like worm tracks, red spots ringed in blue, and a bright white edge on the lower fins.',
    where: 'Cold, clear, oxygen-rich water, holding in the slow seam behind a rock or under a cut bank.',
    lookalike: 'Brown trout have black and red spots and no white fin edges. Both are good to eat.',
    kind: 'Wet your hands before you touch a fish, keep only what you will eat, and follow the local size and catch limits.',
    kitchen: 'Pat the skin bone dry, then lay it skin side down in a hot pan and press gently so it stays flat.',
  },
  sorrel: {
    latin: 'Oxalis acetosella', season: 'Spring to autumn',
    look: 'Three heart-shaped leaflets that fold down at night and in rain, and small white flowers veined with lilac.',
    where: 'Shady woodland, mossy banks and the feet of old trees.',
    lookalike: 'Clover has rounded leaflets and tastes of nothing. Sorrel tastes sharply of lemon peel.',
    kind: 'Pinch the leaves and leave the roots. A handful is plenty, it is strong.',
    kitchen: 'Its sourness comes from oxalic acid, so use it as a seasoning, not a salad. Heat turns it khaki, so add it last.',
  },
  rabbit: {
    latin: 'Oryctolagus cuniculus', season: 'Autumn and winter are best',
    look: 'A wild rabbit is leaner and darker than a farmed one, with almost no fat.',
    where: 'Meadow edges near hedges and banks, grazing at dawn and dusk.',
    lookalike: 'Hares are bigger, with long black-tipped ears, and are protected in many places.',
    kind: 'Follow the local seasons and rules, take a clean shot, and wear gloves to dress it.',
    kitchen: 'Lean meat dries out fast. Brown it, then braise it low and slow so it falls from the bone.',
  },
  carrot: {
    latin: 'Daucus carota · Queen Anne\'s lace', season: 'Roots in autumn of the first year',
    look: 'A hairy stem, a lacy white flower head with one dark purple floret in the very centre, and a root that smells of carrot.',
    where: 'Sunny meadows, field margins and dry roadside banks.',
    lookalike: 'Poison hemlock and fool\'s parsley look alike and are deadly. Hemlock has a smooth stem with purple blotches and smells musty. If the stem is not hairy, walk away.',
    kind: 'Dig only where there are many, and only the young rosettes. Old roots go woody.',
    kitchen: 'Wild roots are thin and fibrous, so peel them and cut them small. They are sweeter than you expect.',
  },
  thyme: {
    latin: 'Thymus serpyllum', season: 'Early summer, as it flowers',
    look: 'Low cushions of tiny oval leaves on wiry stems, with pink-purple flowers buzzing with bees.',
    where: 'Dry, sunny grassland, ant hills and thin soil over rock.',
    lookalike: 'Few risky lookalikes. The smell on your fingers settles it.',
    kind: 'Snip a few tips from each mat. Pulling tears the whole plant up.',
    kitchen: 'Strip the leaves against the way they grow. The woody stems can flavour the stock.',
  },
  pheasant: {
    latin: 'Phasianus colchicus', season: 'Autumn and winter shooting season',
    look: 'The cock is copper and green with a red face. The hen is speckled brown and a little more tender.',
    where: 'Hedgerows, field edges and woodland rides in the late light.',
    lookalike: 'Partridges are small and round. Grouse live on moorland heather.',
    kind: 'Only in season, only what you will eat, and use the whole bird. The carcass makes a fine stock.',
    kitchen: 'The breast cooks in minutes and dries if pushed. Sear it, then let it rest so it stays blushing.',
  },
  blackberry: {
    latin: 'Rubus fruticosus', season: 'Late summer into early autumn',
    look: 'Clusters of shiny black drupelets. A ripe one is dull-black and falls into your hand at a touch.',
    where: 'Sunny hedgerows, scrub and wood edges, on thorny arching stems.',
    lookalike: 'A good first forage: no risky lookalikes in these hedges.',
    kind: 'Pick the ones at chest height and leave the low ones for birds, foxes and dogs.',
    kitchen: 'Old country lore says stop picking after Michaelmas, late September, when they turn watery.',
  },
  juniper: {
    latin: 'Juniperus communis', season: 'Autumn to winter',
    look: 'Sharp needles in whorls of three and berries that take two or three years to turn from green to dusty blue-black.',
    where: 'Chalk downs, moors and open pine woods.',
    lookalike: 'Yew has soft, flat needles and red berries, and almost every part of it is poisonous.',
    kind: 'Juniper is slow to grow and declining. Take a few ripe berries from each bush, never the green ones.',
    kitchen: 'Crush them just before cooking to wake the piney oils. A classic with game. Skip it if you are pregnant.',
  },
  deer: {
    latin: 'Capreolus capreolus', season: 'Managed by season and sex',
    look: 'Small and russet with a white rump patch and a black nose. The buck carries short, rough antlers.',
    where: 'Woodland edges and clearings at dawn and dusk.',
    lookalike: 'Muntjac are smaller and hunched. Red deer are much bigger.',
    kind: 'With no natural predators left, careful culling keeps a wood healthy. Respect every animal and waste nothing.',
    kitchen: 'Venison is very lean. Cook it fast and pink or slow and soft, never in between, and always rest it.',
  },
  porcini: {
    latin: 'Boletus edulis · penny bun', season: 'Late summer to autumn',
    look: 'A brown cap like a glazed bun, sponge-like pores instead of gills, and a fat stem with a fine white net near the top.',
    where: 'Under pine, spruce, birch and oak, often after warm rain.',
    lookalike: 'The bitter bolete has pinkish pores and a dark net, and one can ruin a whole pan. Avoid any bolete with red pores. If you are not sure, leave it.',
    kind: 'Twist it gently from the ground and cover the hole so the threads underground stay damp.',
    kitchen: 'Slice it lengthways and check for little tunnels. Sear the slices hot and dry.',
  },
  rosemary: {
    latin: 'Salvia rosmarinus', season: 'All year',
    look: 'Woody stems of narrow, leathery needles, dark green above and silvery below, with pale blue flowers.',
    where: 'Not a native of pinewoods: this bush has gone wild by the old keeper\'s cottage.',
    lookalike: 'Yew sprigs can look a little like rosemary and are poisonous. Rosemary smells of pine and resin when rubbed.',
    kind: 'Snip soft tips and leave the woody frame to keep growing.',
    kitchen: 'Chop it very fine. Big needles stay tough and shout over everything else.',
  },
  strawberry: {
    latin: 'Fragaria vesca', season: 'Early to mid summer',
    look: 'Fruit no bigger than a fingertip, seeds standing proud on the skin, and five white petals.',
    where: 'Sunny banks, woodland clearings and old walls.',
    lookalike: 'The mock strawberry has yellow flowers and tastes of nothing. Harmless, just disappointing.',
    kind: 'Eat a few where you stand and leave the rest. They are a feast for birds.',
    kitchen: 'Too precious to cook. Scatter them raw at the very end.',
  },
  hazelnut: {
    latin: 'Corylus avellana', season: 'Early autumn',
    look: 'Nuts in a frilly green husk, in twos and threes, ripe when the husk turns brown.',
    where: 'Hedgerows and the coppiced edges of old woods.',
    lookalike: 'None to worry about. The squirrels will have found them first.',
    kind: 'Gather from the ground and the low branches, and leave plenty for the dormice and jays.',
    kitchen: 'Toast them in a dry pan until the skins crackle, then rub the skins off in a cloth.',
  },
  elderflower: {
    latin: 'Sambucus nigra', season: 'Late spring to early summer',
    look: 'Flat, creamy plates of tiny flowers on a woody shrub, smelling of honey and muscat.',
    where: 'Hedges, wood edges and wasteland, wherever birds have dropped the seeds.',
    lookalike: 'Hemlock and hogweed carry similar flat heads on soft stems near the ground. Elder is always a woody shrub or small tree.',
    kind: 'Pick on a dry, sunny morning and take a few heads from each bush, so there will be elderberries later.',
    kitchen: 'Shake out the insects but do not wash it, or the scent goes. The leaves, stems and raw berries are not for eating.',
  },
};

// Lookalikes planted near the real thing. They never glow; tapping one teaches instead of gathering.
const DECOYS = { toast: ['jackolantern'], trout: ['clover'], stew: ['hemlock'], pheasant: ['yew'], pies: ['flyagaric'] };
const DECOY = {
  jackolantern: { name: 'Jack-o\'-lantern', latin: 'Omphalotus olearius', twin: 'chanterelle', tell: 'It grows in tight clusters on wood or buried roots, and has sharp, true gills. Chanterelles grow singly from the soil with blunt ridges.', level: 'Poisonous', harm: 'A day of stomach cramps and sickness.' },
  clover: { name: 'White clover', latin: 'Trifolium repens', twin: 'sorrel', tell: 'Rounded leaflets, often with a pale chevron, and a round white pompom flower. Wood sorrel has heart-shaped leaflets and tastes of lemon.', level: 'Harmless', harm: 'Safe, but it tastes of grass, not lemon. Wrong for the butter.' },
  hemlock: { name: 'Poison hemlock', latin: 'Conium maculatum', twin: 'carrot', tell: 'A tall, smooth stem blotched with purple, a musty smell, and no single dark floret in the flower. Wild carrot has a hairy stem.', level: 'Deadly', harm: 'Even a little can kill. Do not touch it with bare hands.' },
  yew: { name: 'Yew', latin: 'Taxus baccata', twin: 'juniper', tell: 'Soft, flat, glossy needles in two rows and fleshy red berries. Juniper needles are sharp, in threes, and its berries are dusty blue-black.', level: 'Deadly', harm: 'Almost every part can kill, the seeds most of all.' },
  flyagaric: { name: 'Fly agaric', latin: 'Amanita muscaria', twin: 'porcini', tell: 'A scarlet cap with white flecks and white gills underneath. Porcini have a brown cap and a sponge of pores, never gills.', level: 'Poisonous', harm: 'Its Amanita relatives are the deadliest mushrooms of all.' },
};

// Where the forager would start looking, per day's outing: the host's briefing.
const BRIEF = {
  toast: 'Mushrooms follow the trees. Look in the moss right where the birch roots run, and listen for the stream: the garlic loves the damp.',
  trout: 'Trout face upstream and wait in the slow water behind rocks. Keep low and let your shadow stay off the pool.',
  stew: 'Rabbits graze where the meadow meets the hedge. Carrots and thyme want the open sun, away from the trees.',
  pheasant: 'In the golden hour the birds walk the hedgerows. The juniper stands on the open, stony ground beyond.',
  pies: 'Porcini push up under the pines after rain. The deer come to the clearing as the light goes, so move slowly.',
};

// A chef's reason for each prep task, by type and mode, with a few per-dish overrides.
const WHY_PREP = {
  'rub:brush': 'Mushrooms soak up water like sponges. A dry brush keeps them firm, so they sear instead of steaming.',
  'rub:scale': 'Scraping tail to head lifts each scale against its grain. Without them the skin crisps like glass.',
  'rub:pluck': 'Small pinches against the lie of the feathers keep the skin whole, so it browns evenly.',
  'trace:fillet': 'Let the blade ride the spine. The bones guide the knife, so it needs no force.',
  'trace:joint': 'Look for the joint, not the bone. A knife slips between joints with almost no effort.',
  'trace:breast': 'Follow the keel bone down the middle. Each breast lifts away in one clean piece.',
  'trace:strip': 'Pull against the way the leaves grow and they fall away from the woody stem.',
  'peel:': 'Wild carrot skin is bitter and tough. Long, even strokes take the least flesh.',
  'grind:': 'Crushing cracks the waxy skin and frees the piney oils inside.',
  'roll:': 'Roll from the middle outwards and turn a quarter each time, so it stays round and even.',
  'chop:chanterelle': 'Slice along the ridges so each piece keeps its trumpet shape in the pan.',
  'chop:garlic': 'Wild garlic bruises and darkens quickly, so it is cut just before it goes in.',
  'chop:sorrel': 'Rolled up and sliced thin, the leaves become ribbons. Chefs call it a chiffonade.',
  'chop:carrot': 'Even coins cook evenly. Odd sizes go soft and hard in the same spoonful.',
  'chop:venison': 'Small, even dice brown fast and stay tender inside the pastry.',
  'chop:porcini': 'Thick slices keep their meaty bite. Check each cut face for little tunnels.',
};
function whyPrep(def) {
  return WHY_PREP[def.type + ':' + (def.mode || (def.type === 'chop' ? def.ing : ''))] || WHY_PREP[def.type + ':'] || '';
}
// And for each cooking step.
const WHY_COOK = {
  add: { butter: 'Butter foams as its water boils away. When the foam settles and smells of hazelnuts, it is ready.' },
  heat: 'Steady heat matters more than high heat. Keep the fire in the band and the pan does the work.',
  stir: 'Stirring moves everything across the hottest spots, so nothing catches and burns.',
  toss: 'A flick of the wrist turns everything at once, without breaking the soft pieces.',
  baste: 'Spooning foaming butter over the top cooks it gently while the skin crisps below.',
  pour: 'The stock lifts the brown bits stuck to the pot. That is where the flavour lives.',
  simmer: 'Small, lazy bubbles. A rolling boil would tighten lean meat and make it tough.',
  fold: 'Seal the edges firmly and crimp them, or the filling bubbles out in the heat.',
  finish: 'Food keeps cooking after it leaves the fire. Take it off a moment before it looks done.',
  glaze: 'Berry juice and butter cook down into a glossy sauce that clings to the meat.',
};
const WHY_STEP = {
  'trout:0': 'A hot pan sets the skin at once, so it lifts away cleanly instead of sticking.',
  'trout:2': 'Most of the cooking happens skin side down. The flesh turns from glassy to pearly as heat creeps up.',
  'pheasant:3': 'A hard sear browns the outside. The browning is flavour, chefs call it the Maillard reaction.',
  'pies:4': 'Pastry wants strong, even heat to puff and set before the filling makes it soggy.',
  'toast:1': 'Gentle heat. Too hot and the butter burns before it turns nutty.',
};
function whyCook(r, i) {
  const s = r.cook[i]; if (!s) return '';
  if (WHY_STEP[r.id + ':' + i]) return WHY_STEP[r.id + ':' + i];
  if (s.glaze) return WHY_COOK.glaze;
  const w = WHY_COOK[s.type];
  return typeof w === 'string' ? w : (w && w[s.ing]) || '';
}

// ── the paper cards ──────────────────────────────────────────────────────────
const Notes = {
  on() { return Save.data.notes !== false; },
  shown: {},
  // a field-guide card for an ingredient, pinned at the left like a page torn from a notebook
  field(id, extra) {
    const w = WILD[id]; if (!w || !this.on()) return;
    Save.data.guide = Save.data.guide || {}; Save.data.guide[id] = (Save.data.guide[id] || 0) + 1; Save.store();
    if (this.shown[id]) return; this.shown[id] = 1;
    const first = Save.data.guide[id] === 1;
    this.card(`<p class="fn-eye">${first ? 'New in your field guide' : 'Field guide'}</p>
      <div class="fn-head"><img alt="" src="${iconURL(BASKET_ICON[id] || id)}"><div><b>${NAMES[id]}</b><i>${w.latin}</i></div></div>
      <p><em>Know it</em>${w.look}</p>
      <p class="fn-warn"><em>Mistaken for</em>${w.lookalike}</p>
      <p><em>Take it kindly</em>${w.kind}</p>
      ${extra ? `<p class="fn-extra">${extra}</p>` : ''}`, 9);
  },
  // a lookalike, found and left alone
  decoy(id) {
    const d = DECOY[id]; if (!d) return;
    Save.data.lessons = Save.data.lessons || {}; Save.data.lessons[id] = 1; Save.store();
    this.card(`<p class="fn-eye" style="color:#b0451e">Lookalike · leave it</p>
      <div class="fn-head"><img alt="" src="${iconURL(BASKET_ICON[d.twin] || d.twin)}" style="filter:grayscale(1) sepia(.6) hue-rotate(-30deg) saturate(2.4)"><div><b>${d.name}</b><i>${d.latin}</i></div></div>
      <p class="fn-warn"><em>${d.level}</em>${d.harm}</p>
      <p><em>How to tell it from ${NAMES[d.twin].toLowerCase()}</em>${d.tell}</p>
      <p class="fn-extra">The forager's rule: if you are not completely sure, leave it. The judges noticed.</p>`, 10, 'warn');
  },
  // a short chef's note (prep and cook "whys")
  chef(text, label = 'Chef\'s note') {
    if (!text || !this.on()) return;
    this.card(`<p class="fn-eye">${label}</p><p class="fn-chef">${text}</p>`, 6, 'chef');
  },
  card(html, secs, kind = '') {
    let box = document.getElementById('notes');
    if (!box) { box = document.createElement('div'); box.id = 'notes'; document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'fnote ' + kind; el.innerHTML = html + '<button class="fn-x" aria-label="Close">×</button>';
    el.style.setProperty('--tilt', (Math.random() * 2.4 - 1.2).toFixed(2) + 'deg');
    const close = () => { if (el.out) return; el.out = 1; el.classList.add('out'); setTimeout(() => el.remove(), 600); };
    el.onclick = close;
    while (box.children.length > 1) box.firstChild.remove();
    box.appendChild(el);
    setTimeout(close, secs * 1000);
    if (window.Audio2 && Audio2.sfxPage) Audio2.sfxPage();
  },
  clear() { const b = document.getElementById('notes'); if (b) b.innerHTML = ''; this.shown = {}; },
};
