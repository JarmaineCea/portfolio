// The services viewer: click a row to pick a category, arrows to step through its models,
// drag to turn the model all the way round. One WebGL context, models loaded on demand.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MODELS = {
  vehicles: [['bulwark', 'Bulwark'], ['wolverine', 'Wolverine'], ['caribou', 'Caribou'], ['tamarack', 'Tamarack'],
    ['badger', 'Badger'], ['bison', 'Bison'], ['pika', 'Pika'], ['raptor', 'Raptor'],
    ['marten', 'Marten'], ['kestrel', 'Kestrel'], ['dunewright', 'Dunewright'], ['glacier', 'Glacier']],
  characters: [['candygirl-horror', 'CandyGirl, horror'], ['candygirl', 'CandyGirl'], ['puppet', 'Horror puppet'],
    ['tophat', 'TopHat Toon'], ['twisted', 'Twisted']],
  buildings: [['mountainhut', 'Mountain hut'], ['garage', 'Outpost garage'], ['basecamp', 'Base camp garage'],
    ['ranger', 'Ranger station'], ['lookout', 'Fire lookout'], ['aframe', 'A-frame cabin'], ['logcabin', 'Log cabin'],
    ['lodge', 'Lodge'], ['barn', 'Barn'], ['bridge', 'Covered bridge'], ['cottage', 'Keeper cottage'],
    ['lakeside', 'Lakeside lodge'], ['timber', 'Timber outpost'], ['lighthouse', 'Lighthouse']],
  nature: [['broadleaf', 'Broadleaf trees'], ['birch', 'Birch trees'], ['conifer', 'Conifers'], ['dead', 'Dead trees'],
    ['rocks', 'Rocks'], ['shrubs', 'Shrubs'], ['plants', 'Ground plants'], ['logs', 'Stumps and logs']],
  wheels: [['wheelset', 'Wheel set'], ['gunmetal', 'Beadlock, gunmetal'], ['bronze', 'Beadlock, bronze'],
    ['silver', 'Beadlock, silver'], ['black', 'Steelie, black'], ['cream', 'Steelie, cream'], ['suspension', 'Suspension kit']],
  ugc: [['fringe', 'Brown fringe hair'], ['blackhair', 'Black shaggy hair'], ['blackhair2', 'Black wavy hair'],
    ['blackhair3', 'Black braided ponytail'], ['blackhair4', 'Black messy hair'],
    ['yellowhair', 'Yellow twin-tail hair'], ['bunnyhat', 'Leather bunny hat'], ['beret', 'Red beret'],
    ['crossnecklace', 'Silver cross necklace']],
  swords: [['heliodor', 'Heliodor'], ['moontide', 'Moontide'], ['briarheart', 'Briarheart'],
    ['viridiancanopy', 'Viridian Canopy'], ['vesperneedle', 'Vesper Needle'], ['gildedcipher', 'Gilded Cipher']],
};

const GATHER = new Set(['nature', 'wheels']);

async function fetchModel(id) {
  const res = await fetch(`assets/models/${id}.json`);
  if (!res.ok) throw new Error('model ' + id + ' ' + res.status);
  const json = await res.json();
  const uri = json.buffers[0].uri; delete json.buffers[0].uri;
  const bin = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const pad = (n) => (4 - (n % 4)) % 4;
  let jb = new TextEncoder().encode(JSON.stringify(json));
  const jl = jb.length + pad(jb.length), bl = bin.length + pad(bin.length);
  const out = new Uint8Array(12 + 8 + jl + 8 + bl); const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546C67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true);
  v.setUint32(12, jl, true); v.setUint32(16, 0x4E4F534A, true); out.fill(0x20, 20, 20 + jl); out.set(jb, 20);
  v.setUint32(20 + jl, bl, true); v.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl);
  return out.buffer;
}
const root = document.querySelector('[data-viewer]');
if (root) {
  const rows = [...root.querySelectorAll('[data-cat]')];
  const stage = root.querySelector('.viewer__stage');
  const poster = root.querySelector('.viewer__poster');
  const nameEl = root.querySelector('[data-viewer-name]');
  const countEl = root.querySelector('[data-viewer-count]');
  const prev = root.querySelector('[data-viewer-prev]');
  const next = root.querySelector('[data-viewer-next]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cat = 'vehicles', idx = 0, three = null, token = 0;

  function label() {
    const list = MODELS[cat];
    if (!root.classList.contains('is-3d')) { poster.src = `assets/posters/${list[idx][0]}.jpg`; poster.alt = list[idx][1]; }
    nameEl.textContent = list[idx][1];
    countEl.textContent = `${idx + 1} of ${list.length}`;
  }

  function init() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    stage.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Model viewer: drag to turn the model');
    renderer.domElement.setAttribute('role', 'img');
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.radius = 6;
    scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0xb9b4a6, 0.6));
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false;
    controls.minPolarAngle = 0.15; controls.maxPolarAngle = Math.PI / 2 - 0.02;
    const loader = new GLTFLoader();
    let model = null, spin = 0;
    controls.addEventListener('start', () => { spin = 0; });

    function size() {
      const w = stage.clientWidth, h = stage.clientHeight;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    new ResizeObserver(size).observe(stage); size();

    // a kit laid out in one long row in Blender is gathered into a compact grid, so every piece reads
  function gather(obj) {
    const parts = obj.children.filter((c) => new THREE.Box3().setFromObject(c, true).isEmpty() === false);
    if (parts.length < 3) return;
    const boxes = parts.map((c) => new THREE.Box3().setFromObject(c, true));
    const total = new THREE.Box3(); boxes.forEach((b) => total.union(b));
    const span = total.getSize(new THREE.Vector3());
    if (Math.max(span.x, span.z) < 2.5 * Math.max(...boxes.map((b) => { const z = b.getSize(new THREE.Vector3()); return Math.max(z.x, z.z); }))) return;
    const cols = Math.ceil(Math.sqrt(parts.length));
    const cell = Math.max(...boxes.map((b) => { const z = b.getSize(new THREE.Vector3()); return Math.max(z.x, z.z); })) * 1.15;
    parts.forEach((c, i) => {
      const b = boxes[i], ctr = b.getCenter(new THREE.Vector3());
      const col = i % cols, row = Math.floor(i / cols);
      c.position.x += (col - (cols - 1) / 2) * cell - ctr.x;
      c.position.z += (row - (Math.ceil(parts.length / cols) - 1) / 2) * cell - ctr.z;
      c.position.y += -b.min.y;
    });
  }

  function frame(pivot) {
      const obj = pivot.children[0];
      if (GATHER.has(cat)) { gather(obj.children.length === 1 && obj.children[0].children.length > 2 ? obj.children[0] : obj); }
      pivot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj, true);
      const c = box.getCenter(new THREE.Vector3());
      obj.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
      const s = box.getBoundingSphere(new THREE.Sphere()).radius;
      const h = box.max.y - box.min.y;
      const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
      const d = s / Math.sin(Math.min(vf, hf) / 2) * 0.95, az = THREE.MathUtils.degToRad(35), el = THREE.MathUtils.degToRad(16);
      controls.target.set(0, h / 2, 0);
      camera.position.set(Math.sin(az) * Math.cos(el) * d, h / 2 + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
      camera.near = d / 100; camera.far = d * 10; camera.updateProjectionMatrix();
      ground.scale.setScalar(s * 8);
      sun.position.set(-s * 2, s * 3.5, s * 2.5); sun.target.position.set(0, 0, 0);
      const cam = sun.shadow.camera; cam.left = cam.bottom = -s * 1.6; cam.right = cam.top = s * 1.6;
      cam.near = 0.01; cam.far = s * 10; cam.updateProjectionMatrix();
      controls.update();
    }

    function dispose(obj) {
      obj.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); });
      });
    }

    function load(id) {
      const my = ++token;
      root.classList.add('is-loading');
      fetchModel(id).then((buf) => new Promise((ok, bad) => loader.parse(buf, '', ok, bad))).then((g) => {
        if (my !== token) { dispose(g.scene); return; }
        if (model) { scene.remove(model); dispose(model); }
        model = new THREE.Group(); model.add(g.scene);
        model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(model); frame(model);
        model.rotation.y = reduce ? 0 : -Math.PI / 2;
        root.classList.add('is-3d'); root.classList.remove('is-loading');
        spin = reduce ? 0 : Math.PI / 2;   // one quarter turn on arrival, then it rests
      }).catch((e) => { console.error('viewer load', id, e); if (my === token) root.classList.remove('is-loading'); });
    }

    let last = performance.now();
    renderer.setAnimationLoop((t) => {
      const dt = Math.min((t - last) / 1000, 0.05); last = t;
      if (spin > 0 && model) { const step = Math.min(spin, dt * 1.1); spin -= step; model.rotation.y = -spin; }
      controls.update(); renderer.render(scene, camera);
    });
    return { load };
  }

  function show() {
    label();
    if (!three) { try { three = init(); } catch (e) { console.error('viewer 3D off', e); three = { load() {} }; root.classList.add('is-still'); } }
    three.load(MODELS[cat][idx][0]);
  }

  rows.forEach((row) => row.addEventListener('click', () => {
    if (row.dataset.cat === cat && three) return;
    cat = row.dataset.cat; idx = 0;
    rows.forEach((r) => { const on = r === row; r.classList.toggle('is-on', on); r.setAttribute('aria-pressed', on); });
    show();
  }));
  prev.addEventListener('click', () => { const n = MODELS[cat].length; idx = (idx - 1 + n) % n; show(); });
  next.addEventListener('click', () => { idx = (idx + 1) % MODELS[cat].length; show(); });
  label();

  // start the 3D view once the section comes near the screen
  new IntersectionObserver((es, io) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); if (!three) show(); }
  }, { rootMargin: '200px' }).observe(stage);
}
