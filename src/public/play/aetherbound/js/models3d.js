// Aetherbound: a small model kit for the CC0 nature, village and creature models (see models/CREDITS.md).
// It reads glTF 2.0 files (.glb with embedded WebP textures, or .gltf with one .bin), merges each model's
// primitives by material, and places them as instanced meshes, so a forest of one tree type is one draw call
// per material. Models load on first use and are cached; a placement made before its model arrives fills in
// when it does. Every material goes through AB.Sprites.pixelize so the models keep the game's pixel look.
(function () {
  const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const cache = {};

  async function parse(url) {
    const THREE = window.THREE;
    const buf = await (await fetch(url)).arrayBuffer();
    let g, bin;
    if (/\.glb$/i.test(url)) {
      const dv = new DataView(buf), jl = dv.getUint32(12, true);
      g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      const bo = 20 + jl + ((4 - jl % 4) % 4);
      bin = bo + 8 <= buf.byteLength ? buf.slice(bo + 8, bo + 8 + dv.getUint32(bo, true)) : new ArrayBuffer(0);
    } else {
      g = JSON.parse(new TextDecoder().decode(buf));
      const dir = url.slice(0, url.lastIndexOf('/') + 1);
      bin = await (await fetch(dir + g.buffers[0].uri)).arrayBuffer();
      g._dir = dir;
    }
    const acc = (i) => {
      const a = g.accessors[i], bv = g.bufferViews[a.bufferView], Ty = TYPE[a.componentType], n = NC[a.type], B = Ty.BYTES_PER_ELEMENT;
      const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * B;
      let out;
      if (stride === n * B) out = new Ty(bin.slice(off, off + a.count * n * B));
      else { out = new Ty(a.count * n); const all = new Ty(bin, 0, Math.floor(bin.byteLength / B)); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = all[(off + k * stride) / B + c]; }
      if (a.normalized && Ty !== Float32Array) { const f = new Float32Array(out.length), mx = Ty === Uint8Array ? 255 : Ty === Uint16Array ? 65535 : Ty === Int8Array ? 127 : 32767; for (let k = 0; k < out.length; k++) f[k] = Math.max(out[k] / mx, -1); return f; }
      return out;
    };
    const texs = {};
    const tex = (ti) => {
      if (texs[ti]) return texs[ti];
      const im = g.images[(g.textures[ti].extensions && g.textures[ti].extensions.EXT_texture_webp) ? g.textures[ti].extensions.EXT_texture_webp.source : g.textures[ti].source];
      let src;
      if (im.bufferView != null) { const bv = g.bufferViews[im.bufferView]; src = URL.createObjectURL(new Blob([new Uint8Array(bin, bv.byteOffset || 0, bv.byteLength)], { type: im.mimeType })); }
      else src = (g._dir || '') + im.uri;
      const t = new THREE.TextureLoader().load(src);
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.NearestFilter;
      return (texs[ti] = t);
    };
    const mats = (g.materials || []).map(m => {
      const pbr = m.pbrMetallicRoughness || {}, o = { roughness: 0.9, metalness: 0, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide };
      if (pbr.baseColorFactor) o.color = new THREE.Color().setRGB(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2], THREE.LinearSRGBColorSpace);
      if (pbr.baseColorTexture) o.map = tex(pbr.baseColorTexture.index);
      if (m.alphaMode === 'MASK' || (m.alphaMode === 'BLEND' && o.map)) o.alphaTest = m.alphaCutoff != null ? m.alphaCutoff : 0.5;
      return { name: m.name || '', o };
    });
    const groups = new Map(), box = new THREE.Box3();
    const walk = (ni, parentM) => {
      const n = g.nodes[ni], L = new THREE.Matrix4();
      if (n.matrix) L.fromArray(n.matrix);
      else L.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
      const W = new THREE.Matrix4().multiplyMatrices(parentM, L);
      if (n.mesh != null) g.meshes[n.mesh].primitives.forEach(p => {
        if (p.mode != null && p.mode !== 4) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3));
        if (p.attributes.NORMAL != null) geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3));
        if (p.attributes.TEXCOORD_0 != null) geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
        if (p.indices != null) geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
        geo.applyMatrix4(W);
        if (!geo.attributes.normal) geo.computeVertexNormals();
        geo.computeBoundingBox(); box.union(geo.boundingBox);
        const k = p.material != null ? p.material : -1;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(geo);
      });
      (n.children || []).forEach(c => walk(c, W));
    };
    g.scenes[g.scene || 0].nodes.forEach(ni => walk(ni, new THREE.Matrix4()));
    const parts = [...groups].map(([k, geos]) => ({ geo: merge(geos), mat: k >= 0 ? mats[k] : { name: '', o: { roughness: 0.9 } } }));
    return { parts, box, size: box.getSize(new THREE.Vector3()) };
  }

  // join geometries that share a material into one (position, normal, uv; indexed)
  function merge(geos) {
    const THREE = window.THREE;
    if (geos.length === 1 && geos[0].index) return geos[0];
    let nv = 0, ni = 0; geos.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
    let v = 0, i = 0;
    geos.forEach(g => {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
      if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[i++] = a[k] + v; } else for (let k = 0; k < c; k++) idx[i++] = v + k;
      v += c;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }

  const greys = new Map();
  function grey(t) {
    if (greys.has(t)) return greys.get(t);
    const THREE = window.THREE, out = t.clone(); out.image = null;
    const make = () => {
      const im = t.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      let sum = 0; for (let i = 0; i < a.length; i += 4) sum += a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114;
      const mean = sum / (a.length / 4) || 1;
      for (let i = 0; i < a.length; i += 4) { const l = Math.min(255, (a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114) * 200 / mean); a[i] = a[i + 1] = a[i + 2] = l; }
      x.putImageData(d, 0, 0); out.image = c; out.needsUpdate = true;
    };
    if (t.image && t.image.width) make(); else { const iv = setInterval(() => { if (t.image && t.image.width) { clearInterval(iv); make(); } }, 50); }
    greys.set(t, out); return out;
  }

  const M3 = {};
  M3.load = function (url) { if (!cache[url]) cache[url] = parse(url).catch(e => { console.warn('model failed', url, e); return null; }); return cache[url]; };

  // Instanced placements of one model.
  //   list: [{ p:[x,y,z], r:[x,y,z] (euler), s: number | [x,y,z], c: tint colour }]
  //   opt.h / opt.w: the model is scaled so its height (or footprint) is this, standing on y = 0, centred
  //   opt.tint: RegExp of material names that take the per-instance colour (their own colour turns white)
  //   opt.lift: brightness for tinted textured parts (texture x tint), default 1
  //   opt.recolor: { matName: '#hex' } fixed colours; opt.mat(material, partName) returns the material to use
  //   opt.shadow / opt.receive: shadow flags; opt.yaw: extra turn of the model in its own frame
  M3.instances = function (parent, url, list, opt) {
    opt = opt || {};
    const THREE = window.THREE, h = { list, meshes: [], built: false };
    const tmp = new THREE.Object3D(), col = new THREE.Color();
    function setOne(m, i, it, tinted) {
      tmp.position.set(it.p[0], it.p[1], it.p[2]);
      if (it.r) tmp.rotation.set(it.r[0], it.r[1], it.r[2]); else tmp.rotation.set(0, 0, 0);
      const s = it.s == null ? 1 : it.s;
      if (Array.isArray(s)) tmp.scale.set(s[0], s[1], s[2]); else tmp.scale.setScalar(s);
      tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix);
      if (tinted) { col.set(it.c || '#ffffff'); if (opt.lift) col.multiplyScalar(opt.lift); m.setColorAt(i, col); }
    }
    h.place = function (i, it) { if (it) list[i] = it; if (!h.built) return; h.meshes.forEach(m => setOne(m, i, list[i], m.userData.tinted)); };
    h.update = function () { h.meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); };
    h.setAll = function (fn) { if (!h.built) return; list.forEach((it, i) => h.meshes.forEach(m => setOne(m, i, fn(it, i) || it, false))); h.update(); };
    h.ready = M3.load(url).then(md => {
      if (!md || !list.length) return h;
      const k = opt.h ? opt.h / md.size.y : opt.w ? opt.w / Math.max(md.size.x, md.size.z) : 1;
      const cx = (md.box.min.x + md.box.max.x) / 2, cz = (md.box.min.z + md.box.max.z) / 2;
      // opt.raw keeps the kit's own origin and units (modular pieces line up on it)
      const fit = opt.raw ? new THREE.Matrix4() : new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-cx, -md.box.min.y, -cz));
      if (opt.yaw) fit.premultiply(new THREE.Matrix4().makeRotationY(opt.yaw));
      md.parts.forEach(pt => {
        const geo = pt.geo.clone(); geo.applyMatrix4(fit);
        const o = Object.assign({}, pt.mat.o);
        const tinted = !!(opt.tint && opt.tint.test(pt.mat.name));
        if (tinted) o.color = new THREE.Color('#ffffff');
        if (opt.recolor && opt.recolor[pt.mat.name]) o.color = new THREE.Color(opt.recolor[pt.mat.name]);
        if (opt.bright) for (const k in opt.bright) if (pt.mat.name.indexOf(k) >= 0) o.color = (o.color || new THREE.Color(1, 1, 1)).clone().multiplyScalar(opt.bright[k]);
        // a tinted texture is turned grey first, so the tint gives the colour and the texture only the detail
        if (tinted && o.map && opt.grey) o.map = grey(o.map);
        let mat = new THREE.MeshStandardMaterial(o);
        if (opt.mat) mat = opt.mat(mat, pt.mat.name) || mat;
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        m.userData.tinted = tinted;
        m.castShadow = opt.shadow !== false; m.receiveShadow = opt.receive !== false && !o.alphaTest; m.frustumCulled = false;
        list.forEach((it, i) => setOne(m, i, it, tinted));
        parent.add(m); h.meshes.push(m);
      });
      h.built = true; h.update();
      if (AB.Sprites && AB.Sprites.pixelize) AB.Sprites.pixelize(THREE, { traverse: (f) => h.meshes.forEach(f) });
      return h;
    });
    return h;
  };

  // A single model in a group (for one-off pieces): scaled to height h or footprint w, base on y = 0.
  M3.single = function (parent, url, opt) {
    const THREE = window.THREE, g = new THREE.Group(); parent.add(g);
    const it = { p: [0, 0, 0] };
    g.userData.h = M3.instances(g, url, [it], opt);
    return g;
  };

  // Collect placements of many pieces (keyed by model and options) and make one instanced set per key.
  // add(url, key, opt, item); flush(parent, [dx, dy, dz]) places them all, offset into the parent's frame.
  M3.collector = function () {
    const groups = new Map();
    return {
      add(url, key, opt, item) { const k = url + '|' + key; if (!groups.has(k)) groups.set(k, { url, key, opt, list: [] }); groups.get(k).list.push(item); },
      flush(parent, off) {
        groups.forEach(g => { if (off) g.list.forEach(it => { it.p = [it.p[0] + off[0], it.p[1] + off[1], it.p[2] + off[2]]; }); M3.instances(parent, g.url, g.list, g.opt); });
        groups.clear();
      },
      into(other, off) { groups.forEach(g => g.list.forEach(it => other.add(g.url, g.key, g.opt, Object.assign({}, it, { p: [it.p[0] + off[0], it.p[1] + off[1], it.p[2] + off[2]] })))); groups.clear(); },
      groups,
    };
  };
  // one shared collector per parent that flushes itself once the current build finishes (a microtask later)
  const shared = new WeakMap();
  M3.shared = function (parent) {
    let c = shared.get(parent);
    if (!c) {
      c = M3.collector(); shared.set(parent, c);
      Promise.resolve().then(() => { shared.delete(parent); c.flush(parent); });
    }
    return c;
  };

  window.AB = window.AB || {};
  AB.M3 = M3;
})();
