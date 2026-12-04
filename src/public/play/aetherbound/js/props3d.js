// Aetherbound: Quaternius models (CC0, Fantasy Props MegaKit + Stylized Nature MegaKit) for the set dressing.
// Barrels, crates and rocks in the zones listed below, plus the 'pk' props placed by dressZone() in js/world.js
// (produce, sacks, workbenches, weapon stands), are drawn from models/props/. A model's files load only when a zone
// that uses it is built; until a model arrives its spot is an empty group that fills in when it does.
(function () {
  const ZONES = { thornwick: 1, greyhollow: 1, ostrel: 1, ashroads: 1 };   // the Root Archive keeps its own ink furniture
  const DIR = 'models/props/';
  const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const models = {}, pending = {}, mats = {}, texs = {};

  // a small glTF 2.0 reader for static models: one .bin buffer, triangle primitives, base-colour textures
  async function read(name) {
    const THREE = window.THREE;
    const g = await (await fetch(DIR + name + '.gltf')).json();
    const bin = await (await fetch(DIR + g.buffers[0].uri)).arrayBuffer();
    const acc = (i) => {
      const a = g.accessors[i], bv = g.bufferViews[a.bufferView], Ty = TYPE[a.componentType], n = NC[a.type], B = Ty.BYTES_PER_ELEMENT;
      const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * B;
      if (stride === n * B) return new Ty(bin.slice(off, off + a.count * n * B));
      const out = new Ty(a.count * n), all = new Ty(bin);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = all[(off + k * stride) / B + c];
      return out;
    };
    const mat = (mi) => {
      const m = g.materials[mi], pbr = m.pbrMetallicRoughness || {};
      const uri = pbr.baseColorTexture ? g.images[g.textures[pbr.baseColorTexture.index].source].uri : '';
      const key = uri + '|' + m.name;
      if (mats[key]) return mats[key];
      const o = { roughness: 0.9, metalness: 0, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide };
      if (pbr.baseColorFactor) o.color = new THREE.Color(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]);
      if (uri) {
        if (!texs[uri]) {
          const t = new THREE.TextureLoader().load(DIR + uri);
          t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
          texs[uri] = t;
        }
        o.map = texs[uri];
      }
      if (m.alphaMode === 'MASK') o.alphaTest = m.alphaCutoff != null ? m.alphaCutoff : 0.5;
      // leaves read too dark under the diorama light; lift them to sit with the game's own bushes
      if (/Lea(f|ves)/.test(m.name)) { o.color = new THREE.Color(1.55, 1.6, 1.25); o.roughness = 1; }
      return (mats[key] = new THREE.MeshStandardMaterial(o));
    };
    const prims = [], box = new THREE.Box3();
    const walk = (ni, parentM) => {
      const n = g.nodes[ni], L = new THREE.Matrix4();
      if (n.matrix) L.fromArray(n.matrix);
      else L.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
      const W = new THREE.Matrix4().multiplyMatrices(parentM, L);
      if (n.mesh != null) g.meshes[n.mesh].primitives.forEach(p => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3));
        if (p.attributes.NORMAL != null) geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3));
        if (p.attributes.TEXCOORD_0 != null) geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
        if (p.indices != null) geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
        geo.applyMatrix4(W);
        if (!geo.attributes.normal) geo.computeVertexNormals();
        geo.computeBoundingBox(); box.union(geo.boundingBox);
        prims.push({ geo, mat: p.material != null ? mat(p.material) : new THREE.MeshStandardMaterial({ roughness: 0.9 }) });
      });
      (n.children || []).forEach(c => walk(c, W));
    };
    g.scenes[g.scene || 0].nodes.forEach(ni => walk(ni, new THREE.Matrix4()));
    return { prims, box, size: box.getSize(new THREE.Vector3()) };
  }

  // fill a spot with its model, scaled to height h (or footprint width w), standing on the ground
  function fill(spot) {
    const THREE = window.THREE, md = models[spot.name];
    if (!md || !spot.g.parent) return;
    const inner = new THREE.Group();
    // leaf cards shade each other into a dark blob, so they cast shadows but don't receive them
    md.prims.forEach(p => { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; m.receiveShadow = !p.mat.alphaTest; inner.add(m); });
    const k = spot.h ? spot.h / md.size.y : spot.w / Math.max(md.size.x, md.size.z);
    inner.scale.setScalar(k); inner.position.y = -md.box.min.y * k;
    spot.g.add(inner);
    // keep the pixel look: models arrive after the world was pixelized, so shade them here
    if (AB.Sprites && AB.Sprites.pixelize) AB.Sprites.pixelize(THREE, inner);
  }
  function want(spot) {
    if (models[spot.name]) return fill(spot);
    if (!pending[spot.name]) {
      pending[spot.name] = [];
      read(spot.name).then(md => { models[spot.name] = md; pending[spot.name].forEach(fill); pending[spot.name] = null; })
        .catch(e => { console.warn('prop model failed', spot.name, e); });
    }
    if (pending[spot.name]) pending[spot.name].push(spot);
  }

  // which model and size each world prop uses (sizes in world units; one tile is half a unit)
  function pick(p) {
    const s = p.s || 1, n = Math.abs(Math.round(p.x * 3 + p.y * 7));
    if (p.type === 'barrel') return { name: 'Barrel', h: 0.46 };
    if (p.type === 'crate') return { name: 'Crate_Wooden', h: 0.4 * s };
    if (p.type === 'rock') return n % 2 ? { name: 'Rock_Medium_' + (1 + n % 3), w: 0.8 * s } : { glb: 'models/nature/un_Rock_Moss_' + (1 + (n >> 1) % 3) + '.glb', w: 0.85 * s };
    if (p.type === 'pk') return { name: p.m, h: p.h };
    return null;
  }

  AB.Props3D = {
    // called by render3d for each world prop; true when this file draws it
    prop(land, p, wx, wz, zone) {
      if (!ZONES[zone] || !window.THREE) return false;
      const k = pick(p); if (!k) return false;
      const g = new THREE.Group();
      g.position.set(wx(p.x), 0, wz(p.y));
      g.rotation.y = p.rot != null ? p.rot : (p.x * 0.013 + p.y * 0.021) * 6;
      land.add(g);
      if (k.glb) { AB.M3.instances(g, k.glb, [{ p: [0, 0, 0] }], { w: k.w }); return true; }
      want(Object.assign({ g }, k));
      return true;
    },
  };
})();
