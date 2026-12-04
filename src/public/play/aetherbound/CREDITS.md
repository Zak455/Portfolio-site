# Aetherbound: asset credits

Every third-party asset in the game is released under **CC0 1.0** (public domain). No attribution is required,
but here it is with thanks. Only the pieces the game places are shipped, converted to `.glb` with small WebP
textures (or kept as the kit's own `.glb`), so the download stays lean.

More detail per folder: `models/props/CREDITS.md` (set dressing) and `fx/CREDITS.md` (effect sprites).

## Nature (`models/nature/`)

| Pack | Author | Licence | Used for |
|---|---|---|---|
| Kenney Nature Kit | Kenney (https://kenney.nl) | CC0 1.0 | trees (`kn_tree_*`), flowers (`kn_flower_*`) |
| Stylized Nature MegaKit (Standard) | Quaternius (https://quaternius.com) | CC0 1.0 | grass clumps, ferns, pebbles (`qn_*`), plus the rocks, bush and mushroom in `models/props/` |
| Ultimate Nature Pack | Quaternius (https://quaternius.com) | CC0 1.0 | wall shrubs and mossy rocks (`un_*`) |

Trees come from the Kenney kit only. Leaves, petals and grass take the zone's own colour as a tint, and every
material is drawn through the game's pixel shader.

## Village (`models/village/`)

| Pack | Author | Licence | Used for |
|---|---|---|---|
| Medieval Village MegaKit (Standard) | Quaternius (https://quaternius.com) | CC0 1.0 | house walls, windows, doors, timber corners, round-tile roofs, chimneys, fences, the well roof and posts, market stall posts and counters, stone walls (`mv_*`), plus the wagon in `models/props/` |

Roofs and stone walls take the zone's own colour: their texture is turned grey in game and then tinted. The lit
window panes and doorways are still the game's own, set into the kit's openings.

## Interface (`ui/`)

| Pack | Author | Licence | Used for |
|---|---|---|---|
| Fantasy UI Borders | Kenney (https://kenney.nl) | CC0 1.0 | gold panel frames on the menus, HUD, dialogue box and Ledger, and the title divider |
| Rune Pack | Kenney (https://kenney.nl) | CC0 1.0 | the rune crests on the title and pause cards |
| UI Pack: RPG Expansion | Kenney (https://kenney.nl) | CC0 1.0 | health, mana and experience bars |
| UI Pack: Adventure | Kenney (https://kenney.nl) | CC0 1.0 | buttons, the dialogue name plate and the minimap ring |

The border pieces are recoloured gold and the plain buttons darkened to sit on the game's dark plates. No Kenney
icons are used. The fonts are unchanged: Almendra for titles, bold upright Lora for text.

## Monsters (`models/monsters/`)

| Pack | Author | Licence | Used for |
|---|---|---|---|
| Bestiary: Dungeon Monsters Kit (Standard) | Quaternius (https://quaternius.com) | Quaternius Asset License (QAL) v1.0 | the Ash Goblin (the Puglin, in its green, red and blue skins) and the Ash Imp (`bq_*`) |

This pack is **not CC0**. The QAL lets the models be used inside a game, free and with no credit required, but
they must not be passed on as assets by themselves. The kit ships no animation clips, so the game moves each
model's own skeleton in code: idle, walk, club swing or cast, and flinch.

## Village pets

The dogs and cats in the towns are not from a pack. None of the CC0 kits has a dog or a cat, so they are drawn
in code as pixel sprites in the game's own style (`js/sprites.js`, `js/pets.js`), like the wolves and slimes.
Petting one plays the game's existing interface sounds.
