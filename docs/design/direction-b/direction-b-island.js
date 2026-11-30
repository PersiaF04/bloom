/* Bloom island preview: a low-poly island where each finished focus session is a plant.
   Shared by the three directions. Needs three.js r128 (global THREE).
   Plant rules (issue PersiaF04/bloom#3): species and height from session length, colour from the hour
   the session started, an abandoned session is a wilted stem. Deterministic from the session seed. */
(function () {
  'use strict';

  // ---------- sample garden (labelled as a sample wherever it is shown)
  const SAMPLE = [
    { date: '2026-11-17', hour: 9,  minutes: 25, task: 'Lit review: intro paragraph', done: true },
    { date: '2026-11-17', hour: 14, minutes: 50, task: 'Problem set 4, questions 1-3', done: true },
    { date: '2026-11-18', hour: 8,  minutes: 15, task: 'Inbox triage', done: true },
    { date: '2026-11-18', hour: 20, minutes: 25, task: 'Read chapter 7', done: true },
    { date: '2026-11-19', hour: 10, minutes: 50, task: 'Refactor the login form', done: true },
    { date: '2026-11-20', hour: 15, minutes: 25, task: 'Slides for Thursday', done: false },
    { date: '2026-11-21', hour: 7,  minutes: 25, task: 'Spanish flashcards', done: true },
    { date: '2026-11-21', hour: 23, minutes: 15, task: 'Tidy the reading list', done: true },
    { date: '2026-11-23', hour: 11, minutes: 50, task: 'Thesis chapter 2 outline', done: true },
    { date: '2026-11-24', hour: 16, minutes: 15, task: 'Expense report', done: true },
    { date: '2026-11-25', hour: 9,  minutes: 25, task: 'Lit review: methods', done: true },
    { date: '2026-11-26', hour: 19, minutes: 50, task: 'Portfolio case study', done: true },
    { date: '2026-11-27', hour: 13, minutes: 25, task: 'Problem set 5', done: true },
    { date: '2026-11-28', hour: 8,  minutes: 15, task: 'Plan the week', done: true },
  ];

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // hour -> palette of the plant (the colour rule)
  function hourPalette(h) {
    if (h >= 5 && h < 11) return { name: 'morning', leaf: 0x86b84a, bloom: 0xf2c84b, bloom2: 0xfff1c2 };
    if (h >= 11 && h < 17) return { name: 'afternoon', leaf: 0x3d8b3d, bloom: 0xe8643a, bloom2: 0xf6a07a };
    if (h >= 17 && h < 22) return { name: 'evening', leaf: 0x2f6f55, bloom: 0x8f6fe0, bloom2: 0xd6c8ff };
    return { name: 'night', leaf: 0x2e6168, bloom: 0xdbe9ff, bloom2: 0x9fc0ea };
  }
  function species(min) { return min >= 45 ? 'tree' : min >= 20 ? 'shrub' : 'flower'; }

  let TOON = false, toonMap = null;
  function mat(color, extra) {
    if (TOON) { if (!toonMap) { toonMap = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 255, 255]), 3, 1, THREE.LuminanceFormat); toonMap.minFilter = toonMap.magFilter = THREE.NearestFilter; toonMap.needsUpdate = true; }
      return new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: toonMap }, extra ? { transparent: extra.transparent, opacity: extra.opacity } : {})); }
    return new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: 0.92, metalness: 0 }, extra || {})); }

  function jitter(geo, amt, seed, keepTopY) {
    const p = geo.attributes.position; const r = rng(seed);
    const cache = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => (Math.abs(v) < 0.002 ? 0 : v).toFixed(2)).join(',');
      if (!cache.has(k)) cache.set(k, [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]);
      const o = cache.get(k);
      p.setX(i, p.getX(i) + o[0]); p.setZ(i, p.getZ(i) + o[2]);
      if (keepTopY === undefined || Math.abs(p.getY(i) - keepTopY) > 0.01) p.setY(i, p.getY(i) + o[1]);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function buildPlant(s, i) {
    const seed = hash(s.date + s.hour + s.task + i);
    const r = rng(seed);
    const pal = hourPalette(s.hour);
    const sp = species(s.minutes);
    const g = new THREE.Group();
    const h = 0.32 + (s.minutes / 50) * 1.35 * (0.85 + r() * 0.3);
    if (!s.done) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, h * 0.7, 4), mat(0x8a6a44));
      stem.position.y = h * 0.3; stem.rotation.z = 0.9; stem.position.x = 0.12; g.add(stem);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), mat(0x7b6a52));
      head.position.set(0.36, h * 0.38, 0); g.add(head);
      g.userData = { s, sp: 'wilted', h }; return g;
    }
    if (sp === 'tree') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, h * 0.45, 5), mat(0x7a5536));
      trunk.position.y = h * 0.22; g.add(trunk);
      if (r() < 0.55) { // pine
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(0.46 - k * 0.12, h * 0.4, 7), mat(pal.leaf));
          c.position.y = h * (0.42 + k * 0.2); c.rotation.y = r() * 3; g.add(c);
        }
      } else { // round crown with blossoms
        for (let k = 0; k < 3; k++) {
          const b = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.32 + r() * 0.12, 1), 0.03, seed + k), mat(pal.leaf));
          b.position.set((r() - 0.5) * 0.35, h * 0.62 + r() * 0.2, (r() - 0.5) * 0.35); g.add(b);
        }
        for (let k = 0; k < 6; k++) {
          const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 0), mat(pal.bloom));
          const a = r() * Math.PI * 2; f.position.set(Math.cos(a) * 0.33, h * 0.6 + r() * 0.35, Math.sin(a) * 0.33); g.add(f);
        }
      }
    } else if (sp === 'shrub') {
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.19 + r() * 0.08, 1), 0.02, seed + k), mat(pal.leaf));
        b.position.set((r() - 0.5) * 0.3, 0.14 + r() * h * 0.35, (r() - 0.5) * 0.3); g.add(b);
      }
      for (let k = 0; k < 5; k++) {
        const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat(k % 2 ? pal.bloom : pal.bloom2));
        const a = r() * Math.PI * 2; f.position.set(Math.cos(a) * 0.2, 0.25 + r() * h * 0.4, Math.sin(a) * 0.2); g.add(f);
      }
    } else {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, h, 4), mat(pal.leaf));
      stem.position.y = h / 2; g.add(stem);
      for (let k = 0; k < 5; k++) {
        const pet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), mat(pal.bloom));
        const a = (k / 5) * Math.PI * 2; pet.scale.set(1, 0.55, 1); pet.position.set(Math.cos(a) * 0.1, h + 0.02, Math.sin(a) * 0.1); g.add(pet);
      }
      const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), mat(pal.bloom2));
      eye.position.y = h + 0.05; g.add(eye);
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 1), mat(pal.leaf)); leaf.scale.set(1.6, 0.35, 0.8); leaf.position.set(0.09, h * 0.45, 0); g.add(leaf);
      for (let k = 0; k < 3; k++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 3), mat(pal.leaf));
        blade.position.set((r() - 0.5) * 0.14, 0.1, (r() - 0.5) * 0.14); blade.rotation.z = (r() - 0.5) * 0.6; g.add(blade);
      }
    }
    g.userData = { s, sp, h };
    return g;
  }

  // light by hour: sun colour, intensity, ambient sky/ground
  function lightFor(h) {
    if (h >= 5 && h < 8) return { sun: 0xffc58a, si: 0.9, sky: 0xcfe1f2, gnd: 0x6b5a48, hi: 0.55, el: 0.35 };
    if (h >= 8 && h < 17) return { sun: 0xfff3dc, si: 1.05, sky: 0xd8ecff, gnd: 0x6e6450, hi: 0.6, el: 0.9 };
    if (h >= 17 && h < 20) return { sun: 0xffa868, si: 0.95, sky: 0xf3cfb8, gnd: 0x5a4a52, hi: 0.5, el: 0.3 };
    return { sun: 0xb8c9ff, si: 0.45, sky: 0x5d6f9e, gnd: 0x1f2433, hi: 0.5, el: 0.7 };
  }

  function create(canvas, opts) {
    opts = Object.assign({ sessions: SAMPLE, hour: new Date().getHours(), camera: 'perspective', autoRotate: true, distance: 11, height: 5.2, fov: 34, target: [0, 0.4, 0], water: 0x3f8fa6, waterAlpha: 1, showWater: true, azimuth: 0.7, zoom: 1, plantScale: 1.35, onFrame: null }, opts || {});
    let gl;
    try { gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); } catch (e) { gl = null; }
    if (!gl || !window.THREE) return null;
    TOON = !!opts.toon;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    let camera;
    const tgt = new THREE.Vector3().fromArray(opts.target);
    if (opts.camera === 'ortho') camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    else camera = new THREE.PerspectiveCamera(opts.fov, 1, 0.1, 200);
    let az = opts.azimuth;

    // lights
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1); scene.add(sun);
    function setHour(h) {
      const L = lightFor(h);
      hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); hemi.intensity = L.hi;
      sun.color.setHex(L.sun); sun.intensity = L.si;
      const ang = ((h - 6) / 12) * Math.PI;
      sun.position.set(Math.cos(ang) * 10, 4 + L.el * 8, 6);
    }
    setHour(opts.hour);

    // island
    const island = new THREE.Group(); scene.add(island);
    const top = jitter(new THREE.CylinderGeometry(4, 3.7, 0.5, 18, 1), 0.28, 7, 0.25);
    const grass = new THREE.Mesh(top, mat(opts.grass || 0x74b04f)); grass.position.y = 0.0; island.add(grass);
    const cliff = jitter(new THREE.CylinderGeometry(3.75, 2.0, 2.6, 14, 3), 0.45, 11);
    const rock = new THREE.Mesh(cliff, mat(opts.rock || 0xa8927a)); rock.position.y = -1.5; island.add(rock);
    const beach = new THREE.Mesh(jitter(new THREE.CylinderGeometry(4.55, 4.7, 0.3, 20, 1), 0.3, 3), mat(0xe6d3a3)); beach.position.y = -0.62; island.add(beach);
    // rocks and a path of stepping stones
    const rr = rng(99);
    for (let k = 0; k < 7; k++) {
      const a = rr() * Math.PI * 2, d = 4.4 + rr() * 0.8;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + rr() * 0.28, 0), mat(0x8c8478));
      st.position.set(Math.cos(a) * d, -0.55, Math.sin(a) * d); island.add(st);
    }

    // clouds: chunky, slow
    const clouds = [];
    if (opts.clouds) {
      const cr = rng(7);
      for (let k = 0; k < opts.clouds; k++) {
        const c = new THREE.Group();
        for (let j = 0; j < 3; j++) { const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + cr() * 0.5, 1), new THREE.MeshBasicMaterial({ color: 0xffffff })); puff.position.set(j * 0.9 - 0.9, cr() * 0.3, cr() * 0.4); puff.scale.y = 0.7; c.add(puff); }
        const a = opts.azimuth + Math.PI + (k / Math.max(1, opts.clouds - 1) - 0.5) * 2.6; c.position.set(Math.cos(a) * (13 + cr() * 4), 5 + cr() * 2, Math.sin(a) * (13 + cr() * 4));
        c.userData.a = a; scene.add(c); clouds.push(c);
      }
    }

    // water
    let water = null, wpos = null, wbase = null;
    if (opts.showWater) {
      const wg = new THREE.PlaneGeometry(70, 70, 36, 36); wg.rotateX(-Math.PI / 2);
      water = new THREE.Mesh(wg, mat(opts.water, { transparent: opts.waterAlpha < 1, opacity: opts.waterAlpha, roughness: 0.55 }));
      water.position.y = -0.7; scene.add(water);
      wpos = wg.attributes.position; wbase = Float32Array.from(wpos.array);
    }

    // plants
    const plants = [];
    const placeR = rng(4242);
    const spots = [];
    function nextSpot() {
      for (let tries = 0; tries < 200; tries++) {
        const a = placeR() * Math.PI * 2, d = Math.sqrt(placeR()) * 3.2;
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (spots.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 > 0.62)) { spots.push([x, z]); return [x, z]; }
      }
      const a = placeR() * Math.PI * 2; return [Math.cos(a) * 2, Math.sin(a) * 2];
    }
    function addPlant(s, animate) {
      const g = buildPlant(s, plants.length);
      const [x, z] = s.spot || nextSpot();
      const w = new THREE.Group(); w.position.set(x, 0.25, z); w.rotation.y = placeR() * Math.PI * 2; w.scale.setScalar(opts.plantScale); w.add(g);
      g.userData.phase = placeR() * 6.28; g.userData.born = animate && !reduce ? performance.now() : 0;
      if (g.userData.born) g.scale.setScalar(0.001);
      island.add(w); plants.push(g);
      return g;
    }
    opts.sessions.forEach((s) => addPlant(s, false));

    // camera framing
    function frame() {
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      renderer.setSize(w, h, false);
      if (camera.isOrthographicCamera) {
        const half = 6.2 / opts.zoom; const asp = w / h;
        camera.left = -half * asp; camera.right = half * asp; camera.top = half; camera.bottom = -half;
      } else camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    function place() {
      camera.position.set(Math.cos(az) * opts.distance, opts.height, Math.sin(az) * opts.distance).add(tgt);
      camera.lookAt(tgt);
    }
    frame(); place();
    if (window.ResizeObserver) new ResizeObserver(frame).observe(canvas);
    else window.addEventListener('resize', frame);

    // orbit: drag and arrow keys
    let drag = null, idleUntil = 0;
    canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); idleUntil = Infinity; });
    canvas.addEventListener('pointermove', (e) => { if (drag !== null) { az += (e.clientX - drag) * 0.008; drag = e.clientX; } });
    canvas.addEventListener('pointerup', () => { drag = null; idleUntil = performance.now() + 4000; });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { az -= 0.15; idleUntil = performance.now() + 4000; e.preventDefault(); }
      if (e.key === 'ArrowRight') { az += 0.15; idleUntil = performance.now() + 4000; e.preventDefault(); }
    });

    const v = new THREE.Vector3();
    function project(i) {
      const g = plants[i]; if (!g) return null;
      v.set(0, g.userData.h + 0.1, 0); g.localToWorld(v); v.project(camera);
      return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight, s: g.userData.s, sp: g.userData.sp };
    }

    let paused = false;
    const t0 = performance.now();
    function tick(now) {
      const t = (now - t0) / 1000;
      if (!reduce && opts.autoRotate && now > idleUntil && drag === null) az += 0.0012;
      place();
      for (const g of plants) {
        if (!reduce) g.rotation.z = Math.sin(t * 1.3 + g.userData.phase) * 0.035;
        if (g.userData.born) {
          const k = Math.min(1, (now - g.userData.born) / 1400);
          const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); // ease-out-back
          const sq = 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.25; // squash and stretch, settles
          g.scale.set(Math.max(0.001, e / Math.sqrt(sq)), Math.max(0.001, e * sq), Math.max(0.001, e / Math.sqrt(sq)));
          if (k >= 1) { g.userData.born = 0; g.scale.setScalar(1); }
        } else if (!reduce) { const b = 1 + Math.sin(t * 1.6 + g.userData.phase) * 0.018; g.scale.set(1, b, 1); }
      }
      if (!reduce) clouds.forEach((c, k) => { c.position.y += Math.sin(t * 0.5 + k) * 0.002; c.rotation.y = Math.sin(t * 0.2 + k) * 0.1; });
      if (water && !reduce) {
        for (let i = 0; i < wpos.count; i++) {
          const x = wbase[i * 3], z = wbase[i * 3 + 2];
          wpos.array[i * 3 + 1] = Math.sin(x * 0.5 + t * 0.9) * 0.08 + Math.cos(z * 0.6 + t * 0.7) * 0.08;
        }
        wpos.needsUpdate = true;
      }
      renderer.render(scene, camera);
      if (opts.onFrame) opts.onFrame(api);
      if (!paused) requestAnimationFrame(tick);
    }
    // a static first frame for reduced motion, then keep rendering for orbit by drag
    requestAnimationFrame(tick);

    const api = { addPlant: (s) => addPlant(s, true), setHour, project, plants, renderer, count: () => plants.length,
      pause: (p) => { paused = p; if (!p) requestAnimationFrame(tick); }, rotate: (d) => { az += d; } };
    return api;
  }

  window.BloomIsland = { create, SAMPLE, hourPalette, species };
})();
