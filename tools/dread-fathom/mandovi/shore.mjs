// Prints where the water meets each bank, metre by metre, so the walls can be built along it.
//   node shore.mjs > OUT_DIR/shore.json
import { south, north, ground, lineX, STAKES } from '../../../src/public/play/dread-fathom/js/course.js';
const z = Array.from({ length: 3100 }, (_, i) => i - 200), r = (x) => +x.toFixed(3);
process.stdout.write(JSON.stringify({ from: -200, line: z.map((q) => r(lineX(q))), south: z.map((q) => r(south(q))), north: z.map((q) => r(north(q))), rise: z.map((q) => r(ground(q, -1, 14))), stakes: STAKES.map((q) => [r(q.x), r(q.z), r(q.h), r(q.lean), q.row]) }));
