// Fetching and unpacking. Shapes come zipped, stored as steps from one point to the next (tools/dread-fathom/pack3d.py).
import * as T from '../vendor/three.module.min.js';
const url = (f) => new URL('../assets/' + f, import.meta.url), KIND = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array, i8: Int8Array, u32: Uint32Array };

export async function bytes(file) {
  const res = await fetch(url(file)); if (!res.ok) throw new Error('Could not load ' + file); let b = await res.arrayBuffer();
  if (new Uint16Array(b, 0, 1)[0] === 0x8b1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return b; // some servers unpack it for us
}
// adds the steps up again. Lists of three are padded to four, which graphics cards read faster
function unpack(b, at, type, n, c) {
  const A = KIND[type], S = A.BYTES_PER_ELEMENT, raw = new Uint8Array(b, at, n * c * S), w = c === 3 ? 4 : c, o = new A(n * w);
  for (let k = 0; k < c; k++) { let v = 0; const q = k * S * n; for (let i = 0, j = k; i < n; i++, j += w) { let d = raw[q + i]; if (S > 1) d |= raw[q + n + i] << 8; if (S > 2) d |= (raw[q + 2 * n + i] << 16) | (raw[q + 3 * n + i] << 24); v = (v + d) | 0; o[j] = v; } } return [o, w];
}
export async function shapes(name) {
  const b = await bytes(name + '.mesh'), n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), base = 8 + n, out = {};
  for (const [k, m] of Object.entries(head)) {
    const g = new T.BufferGeometry(); for (const [a, [at, type, c, norm]] of Object.entries(m.a)) { const [o, w] = unpack(b, base + at, type, m.n, c); g.setAttribute(a, new T.BufferAttribute(o, w, norm)); }
    const ix = unpack(b, base + m.i[0], 'u32', m.i[1], 1)[0]; g.setIndex(new T.BufferAttribute(m.n < 65536 ? Uint16Array.from(ix) : ix, 1)); g.userData = m; out[k] = g;
  } return out;
}
export async function picture(name) { const i = new Image(); i.src = url(name + '.webp'); await i.decode(); return i; }
