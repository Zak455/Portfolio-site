# The river: Ribandar, Panjim, the bridges, the boats and Aguada

Everything that stands in or beside the Mandovi is made here, in this order. `py` is any Python with numpy and
Pillow, `bl` is a Python with Blender 5 as a module (`bpy`). `OUT` is any empty folder.

1. `node shore.mjs > OUT/shore.json`: where the water meets each bank, taken from the game's own map
2. `py -I pictures.py PHOTOS KIT`: paints the ten surfaces (limewash, laterite, roof tiles, concrete, hull plates and so on).
   `PHOTOS` is the `asset` folder of the npm package `aframe-enviropacks`; its Poly Haven photos (CC0) are used for the
   wood, mud, rock and grass. Copy `KIT/kit-c.webp` and `KIT/kit-n.webp` to the game's `assets` folder
3. `py town.py OUT`: the old houses, the church, the tower, quays, lamp posts and power poles
4. `py bridges.py OUT`: the old bridge and Atal Setu
5. `py ships.py OUT`: ore barges, casino ship, ferry, trawler, canoe and the beacons
6. `py coast.py OUT`: walls that follow the banks, the ramparts of Aguada and the lighthouse
7. `bl pack.py OUT ../../../src/public/play/dread-fathom/assets [part ...]`: works out how much daylight reaches every
   corner, then packs it all into `town.mesh`. Naming parts only works those out again

`build.py` is the kit they all use: walls with real openings, tiled roofs, columns, railings, hulls, broken masonry.

In the game `js/course.js` is the map (banks, trees, what you can hit), `js/places.js` puts the models on it and
`js/shaders.js` (SOLID, KIT) lights them. The river is a film version of the real one: places stand closer together
than they do in Goa.

The skies are made by `../sky/sky.c` (light scattered through clouds) and packed by `../sky/pack.py`. The trees are
grown and lit by `bl ../blender/trees.py`, then packed by `../blender/pack_trees.py`.
