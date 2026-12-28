# The ski, the bars and the rider's arms

Everything the rider sees in front of them is made here, in this order. `py` is any Python with numpy and Pillow,
`bl` is a Python with Blender 5 as a module (`bpy`).

1. `py deck.py OUT`: hood and deck, painted and lettered
2. `py bars.py OUT`: handlebars, levers, switches, sonar housing, lamps, cables, the red cord
3. `py -I body.py base.pack OUT`: takes the left arm out of the MakeHuman base body (CC0)
4. `bl weights.py OUT/mh.npz OUT`: works out how the skin follows our own bones
5. `py grip.py OUT`: closes the hand round the grip, first finger on the lever, elbow bent
6. `py glove.py OUT`: turns the bare hand into a rescue glove
7. `bl sleeve.py OUT`: drapes the jacket sleeve with a cloth simulation
8. `py arms.py OUT`: adds wrist strap and cuff, paints everything into one set of pictures
9. `bl finish.py OUT ../../../src/public/play/dread-fathom/assets`: works out the daylight in every corner and packs it

In the game `js/rider.js` moves the arms and `js/shaders.js` (GEAR, DECK, BARS, ARM) lights them.
