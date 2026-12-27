// Aetherbound: a small model kit for the CC0 nature, village and creature models (see models/CREDITS.md).
// It reads glTF 2.0 files (.glb with embedded WebP textures, or .gltf with one .bin), merges each model's
// primitives by material, and places them as instanced meshes, so a forest of one tree type is one draw call
// per material. Models load on first use and are cached; a placement made before its model arrives fills in
// when it does. Every material goes through AB.Sprites.pixelize so the models keep the game's pixel look.
(function () {
  const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const cache = {};

  async function open(url) {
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
    return { g, bin, acc, mats };
  }

  async function parse(url) {
    const THREE = window.THREE;
    const { g, acc, mats } = await open(url);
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
    const THREE = window.THREE, out = t.clone(); out.source = new THREE.TextureSource(null); out.version = 0; // own image: clone() shares t's source, so clearing it here blanked the coloured original too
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

  // ---------------------------------------------------------------- rigged creatures
  // A skinned model (glTF skin, UE mannequin bone names) driven by a procedural gait, since the source kit ships
  // no animation clips: idle breathing, a walk cycle that follows the ground covered, a club swing and a hurt flinch.
  const rigs = {};
  function rigData(url) {
    if (!rigs[url]) rigs[url] = open(url).then(d => {
      const THREE = window.THREE, { g, acc } = d, geos = {};
      g.meshes.forEach((m, mi) => {
        geos[mi] = m.primitives.filter(p => p.mode == null || p.mode === 4).map(p => {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3));
          if (p.attributes.NORMAL != null) geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3));
          if (p.attributes.TEXCOORD_0 != null) geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
          if (p.attributes.JOINTS_0 != null) geo.setAttribute('skinIndex', new THREE.BufferAttribute(acc(p.attributes.JOINTS_0), 4));
          if (p.attributes.WEIGHTS_0 != null) geo.setAttribute('skinWeight', new THREE.BufferAttribute(acc(p.attributes.WEIGHTS_0), 4));
          if (p.indices != null) geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
          if (!geo.attributes.normal) geo.computeVertexNormals();
          geo.computeBoundingBox();
          return { geo, mat: p.material };
        });
      });
      const ibm = (g.skins || []).map(s => { const a = acc(s.inverseBindMatrices); return s.joints.map((j, k) => new THREE.Matrix4().fromArray(a, k * 16)); });
      const box = new THREE.Box3(); Object.values(geos).forEach(l => l.forEach(x => box.union(x.geo.boundingBox)));
      return Object.assign(d, { geos, ibm, box });
    }).catch(e => { console.warn('rig failed', url, e); return null; });
    return rigs[url];
  }

  // M3.creature(parent, url, { h }) -> handle { g, ready, pose({ t, dt, move, speed, atk, hurt, flash }) }
  //   g faces +X (the game's beast convention); move 0..1, speed in metres per second, atk 0..1 through a swing.
  M3.creature = function (parent, url, opt) {
    const THREE = window.THREE; opt = opt || {};
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); parent.add(g);
    inner.rotation.y = Math.PI / 2;   // glTF faces +Z; the game's beasts face +X
    const h = { g, built: false, ph: Math.random() * 6, mats: [] };
    h.ready = rigData(url).then(d => {
      if (!d) return h;
      const { g: G, geos, ibm, mats, box } = d;
      const objs = G.nodes.map((n, i) => {
        const isJ = (G.skins || []).some(s => s.joints.includes(i));
        const o = isJ ? new THREE.Bone() : new THREE.Object3D(); o.name = n.name || '';
        if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
        else { if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); }
        return o;
      });
      G.nodes.forEach((n, i) => (n.children || []).forEach(c => objs[i].add(objs[c])));
      const root = new THREE.Group(); G.scenes[G.scene || 0].nodes.forEach(i => root.add(objs[i]));
      const s = (opt.h || 1) / Math.max(1e-3, box.max.y - box.min.y); root.scale.setScalar(s); root.position.y = -box.min.y * s;
      inner.add(root); g.updateMatrixWorld(true);
      const skels = (G.skins || []).map((sk, k) => new THREE.Skeleton(sk.joints.map(j => objs[j]), ibm[k]));
      const matCache = {};
      const matOf = (k) => {
        if (matCache[k]) return matCache[k];
        const o = Object.assign({}, k != null && mats[k] ? mats[k].o : { roughness: 0.9 }); delete o.side;
        const m = new THREE.MeshStandardMaterial(Object.assign(o, { roughness: 0.85 }));
        if (opt.bright) m.color.multiplyScalar(opt.bright);
        h.mats.push(m); return (matCache[k] = m);
      };
      G.nodes.forEach((n, i) => {
        if (n.mesh == null) return;
        geos[n.mesh].forEach(({ geo, mat }) => {
          const sm = n.skin != null ? new THREE.SkinnedMesh(geo, matOf(mat)) : new THREE.Mesh(geo, matOf(mat));
          sm.castShadow = true; sm.frustumCulled = false;
          objs[i].add(sm);
          // glTF skins map mesh space straight through the joints' world matrices, so the bind matrix is identity
          if (n.skin != null) sm.bind(skels[n.skin], new THREE.Matrix4());
        });
      });
      // bones by name, rest pose, and each bone's rest rotation in the model's own frame
      const B = {}; objs.forEach(o => { if (o.isBone) B[o.name] = o; });
      const rootQ = new THREE.Quaternion(); root.getWorldQuaternion(rootQ); rootQ.invert();
      const restWorld = (b) => { const q = new THREE.Quaternion(); b.getWorldQuaternion(q); return rootQ.clone().multiply(q); };
      const wpos = (b) => { const v = new THREE.Vector3(); b.getWorldPosition(v); return root.worldToLocal(v); };
      // lower the arms from the modelling pose to the sides
      ['l', 'r'].forEach(sd => {
        const ua = B['upperarm_' + sd], la = B['lowerarm_' + sd]; if (!ua || !la) return;
        const dir = wpos(la).sub(wpos(ua)).normalize(), want = new THREE.Vector3(dir.x * 0.75, -0.75, 0.3).normalize();
        const R = new THREE.Quaternion().setFromUnitVectors(dir, want), W = restWorld(ua);
        ua.quaternion.multiply(W.clone().invert().multiply(R).multiply(W)); g.updateMatrixWorld(true);
      });
      const names = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'];
      h.rest = {}; names.forEach(nm => { const b = B[nm]; if (b) h.rest[nm] = { b, q: b.quaternion.clone(), W: restWorld(b), p: b.position.clone() }; });
      // which hand holds the club: the side with the extra mesh (lower x in this kit); fall back to right
      h.club = B.hand_l && wpos(B.hand_l).x < 0 ? 'l' : 'r';
      // optional second skin: another base colour texture from the same kit
      if (opt.skin) {
        // one texture per skin file, shared by every creature that wears it (was a new upload per spawn)
        const SK = M3._skins || (M3._skins = {});
        let t = SK[opt.skin];
        if (!t) { t = SK[opt.skin] = new THREE.TextureLoader().load(opt.skin); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; }
        h.mats.forEach(m => { if (m.map) { m.map = t; m.needsUpdate = true; } });
      }
      h.s = s; h.built = true;
      if (AB.Sprites && AB.Sprites.pixelize) AB.Sprites.pixelize(THREE, inner);
      return h;
    });
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const tq = new THREE.Quaternion(), tw = new THREE.Quaternion();
    // rotate bone nm by angle about a model-frame axis, on top of its rest pose
    function turn(nm, axis, ang) {
      const r = h.rest[nm]; if (!r || !ang) return;
      tq.setFromAxisAngle(axis, ang); tw.copy(r.W).invert().multiply(tq).multiply(r.W);
      r.b.quaternion.multiply(tw);
    }
    h.pose = function (st) {
      if (!h.built) return;
      const R = h.rest; Object.values(R).forEach(r => { r.b.quaternion.copy(r.q); r.b.position.copy(r.p); });
      const t = st.t || 0, mv = st.move || 0, atk = st.atk || 0, hurt = st.hurt || 0;
      h.ph += (st.speed || 0) * (st.dt || 0) * 5.2;
      const p = h.ph, sw = Math.sin(p) * mv, cw = Math.cos(p);
      // legs: thighs swing about the side axis (negative = forward), knees fold on the back swing
      turn('thigh_l', X, -0.7 * sw); turn('thigh_r', X, 0.7 * sw);
      turn('calf_l', X, mv * Math.max(0, cw) * 0.9); turn('calf_r', X, mv * Math.max(0, -cw) * 0.9);
      // arms swing against the legs; the club arm winds up and slams down on an attack
      turn('upperarm_l', X, 0.55 * sw); turn('upperarm_r', X, -0.55 * sw);
      const breathe = Math.sin(t * 2.4 + h.ph * 0.1) * 0.04;
      turn('spine_01', X, 0.14 * mv + breathe); turn('spine_03', X, breathe * 0.6);
      turn('spine_02', Y, Math.sin(p) * 0.12 * mv);
      turn('Head', X, -breathe * 0.8 + Math.sin(t * 0.9) * 0.05); turn('Head', Y, Math.sin(t * 0.7) * 0.25 * (1 - mv));
      if (atk > 0) {
        // wind up overhead, slam down in front, settle back
        const up = atk < 0.45 ? atk / 0.45 : atk < 0.7 ? 1 - 0.8 * (atk - 0.45) / 0.25 : 0.2 * (1 - (atk - 0.7) / 0.3);
        const arm = 'upperarm_' + h.club, fore = 'lowerarm_' + h.club;
        turn(arm, X, -2.5 * up); turn(fore, X, -0.5 * up);
        turn('spine_01', X, atk < 0.45 ? -0.2 * up : 0.3 * (1 - up)); turn('spine_02', Y, (h.club === 'l' ? -1 : 1) * 0.3 * up);
      }
      if (hurt > 0) { turn('spine_01', X, -0.35 * hurt); turn('Head', X, -0.3 * hurt); }
      inner.position.y = Math.abs(Math.sin(p)) * 0.05 * mv;
      h.mats.forEach(m => { m.emissive.set(st.flash ? '#ffffff' : '#000000'); m.emissiveIntensity = st.flash ? 0.7 : 0; });
    };
    return h;
  };

  window.AB = window.AB || {};
  AB.M3 = M3;
})();
