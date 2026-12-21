// Letadlo, lidé a krajina.
(function () {
  'use strict';
  const T = THREE, M = {};
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // ---------- Maat 4: karbon, oranžový střed, bílé šestiúhelníky ----------
  const SPAN = 1.499, CH = 0.172;
  function wingTexture(top) {
    return canvas(2048, 236, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);
      [[0, '#fff'], [0.16, '#fff'], [0.28, '#ff8a4a'], [0.34, '#ff3d10'], [0.66, '#ff3d10'], [0.72, '#ff8a4a'], [0.84, '#fff'], [1, '#fff']].forEach(([a, c]) => gr.addColorStop(a, c));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const R = 62, dx = R * 1.5, dy = R * Math.sqrt(3);
      for (let i = -1; i < w / dx + 1; i++) for (let j = -1; j < 4; j++) {
        const x = i * dx, y = j * dy + (i % 2 ? dy / 2 : 0) + 12;
        if (Math.abs(x - w / 2) < w * 0.2) continue;
        g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * Math.PI / 3) * (R - 7), y + Math.sin(k * Math.PI / 3) * (R - 7)); g.closePath();
        g.fillStyle = '#17181b'; g.fill(); g.save(); g.clip(); g.fillStyle = '#26282d';
        for (let a = -3; a < 3; a++) for (let b = -3; b < 3; b++) if ((a + b) & 1) g.fillRect(x + a * 24, y + b * 24, 24, 24);
        g.restore();
      }
      if (top) {
        g.fillStyle = '#fff'; g.font = 'italic 900 104px Bahnschrift, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('MAAT 4', w / 2, h * 0.42);
      }
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h * 0.7, w, 2);
    });
  }
  function surface(half, chord, yOf, leOf, thick, uv, sections = 26) {
    // Loftovaná plocha se zaoblenými konci, sx -1..1, horní a dolní strana zvlášť.
    const prof = [0, 0.03, 0.12, 0.3, 0.55, 0.8, 1], th = [0, 0.35, 0.8, 1, 0.75, 0.32, 0];
    const side = (sg) => {
      const pos = [], uvs = [], idx = [], n = prof.length;
      for (let i = 0; i <= sections * 2; i++) {
        const e = i / sections - 1, s = Math.sign(e) * (1 - Math.pow(1 - Math.abs(e), 1.5)), c = chord(Math.abs(s)), le = leOf(Math.abs(s));
        for (let k = 0; k < n; k++) {
          const z = le + prof[k] * c;
          pos.push(s * half, yOf(Math.abs(s)) + sg * th[k] * thick * c * (sg > 0 ? 0.7 : 0.3), z);
          uvs.push((s + 1) / 2, 1 - (z - uv[0]) / uv[1]);
          if (i && k) { const a = i * n + k, b = a - 1, d = a - n, f = d - 1; sg > 0 ? idx.push(f, b, d, d, b, a) : idx.push(f, d, b, d, a, b); }
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    return [side(1), side(-1)];
  }
  // Rozbité letadlo: rozdělí model na kusy a nechá je rozletět a dopadnout
  M.makeWreck = (scene, plane) => {
    plane.position.set(0, 0, 0); plane.rotation.set(0, 0, 0); plane.updateMatrixWorld(true);
    const part = (x, y, z) => (z > 0.2 ? 5 : Math.abs(x) < 0.03 ? 4 : x < -0.36 ? 0 : x < 0 ? 1 : x < 0.44 ? 2 : 3), bins = [], v = new T.Vector3();
    plane.traverse((o) => { if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld), P = q.attributes.position, U = q.attributes.uv, by = {};
      for (let i = 0; i < P.count; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += P.getX(i + k) / 3; cy += P.getY(i + k) / 3; cz += P.getZ(i + k) / 3; } const b = by[part(cx + Math.sin(cz * 60) * 0.02, cy, cz)] ||= { p: [], u: [] }; for (let k = 0; k < 3; k++) { b.p.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); b.u.push(U ? U.getX(i + k) : 0, U ? U.getY(i + k) : 0); } }
      for (const n in by) (bins[n] ||= []).push({ ...by[n], mat: o.material }); });
    const pieces = bins.filter(Boolean).map((list) => { const c = new T.Vector3(); let n = 0; for (const b of list) for (let i = 0; i < b.p.length; i += 3) { c.x += b.p[i]; c.y += b.p[i + 1]; c.z += b.p[i + 2]; n++; } c.divideScalar(n);
      const o = new T.Group(); for (const b of list) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(b.p.map((x, i) => x - [c.x, c.y, c.z][i % 3]), 3)); q.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); q.computeVertexNormals(); const s = new T.Mesh(q, b.mat); s.castShadow = true; o.add(s); } return { o, c, flat: true }; });
    const foam = mat(0xf2efe6), carbon = mat(0x141518); for (let i = 0; i < 22; i++) { const s = 0.02 + Math.random() * 0.05, o = mesh(new T.BoxGeometry(s * 2, 0.008, s), i % 2 ? foam : carbon); pieces.push({ o, c: new T.Vector3((Math.random() - 0.5) * 0.7, 0, (Math.random() - 0.5) * 0.3) }); }
    for (const q of pieces) { q.v = new T.Vector3(); q.w = new T.Vector3(); q.o.visible = false; scene.add(q.o); }
    return { on: false,
      hide() { this.on = false; for (const q of pieces) q.o.visible = false; },
      burst(at, quat, vel, bounce) { this.on = true; const r = () => Math.random() - 0.5;
        for (const q of pieces) { v.copy(q.c).applyQuaternion(quat); q.o.position.copy(at).add(v); q.o.position.y = Math.max(0.05, q.o.position.y); q.o.quaternion.copy(quat); q.o.visible = true; q.rest = false;
          q.v.set(vel.x * bounce + r() * 4 + v.x * 2.5, Math.abs(vel.y) * 0.25 + 1 + Math.random() * 2.6, vel.z * bounce + r() * 4 + v.z * 2.5); q.w.set(r() * 16, r() * 16, r() * 16); } },
      update(dt) { if (!this.on) return; for (const q of pieces) { if (q.rest) continue; const p = q.o.position; q.v.y -= 9.81 * dt; q.v.multiplyScalar(1 - 0.5 * dt); p.addScaledVector(q.v, dt); const wl = q.w.length(); if (wl > 0.01) q.o.rotateOnWorldAxis(v.copy(q.w).divideScalar(wl), wl * dt);
        if (p.y < 0.04) { p.y = 0.04; q.v.set(q.v.x * 0.5, -q.v.y * 0.28, q.v.z * 0.5); q.w.multiplyScalar(0.4); if (Math.abs(q.v.y) < 0.35) { q.rest = true; const y = Math.random() * 6.28; q.o.rotation.set(r2() * 0.12, y, r2() * 0.12); } } } } };
  };
  const r2 = () => Math.random() - 0.5;
  M.makePlane = () => {
    const G = new T.Group(), carbon = mat(0x141518, { roughness: 0.32, metalness: 0.2 });
    const chord = (s) => Math.max(0.006, CH * Math.pow(1 - Math.pow(s, 2.7), 0.62));
    const le = (s) => -0.055 + (CH - chord(s)) * 0.42;
    const y = (s) => 0.028 + s * 0.082;
    const [a, b] = surface(SPAN / 2, chord, y, le, 0.075, [-0.055, CH]);
    const gloss = { roughness: 0.28, side: T.DoubleSide };
    G.add(mesh(a, new T.MeshStandardMaterial({ map: wingTexture(true), ...gloss })), mesh(b, new T.MeshStandardMaterial({ map: wingTexture(false), ...gloss })));
    // Trup: gondola a tenký nosník
    const pts = [[0, -0.33], [0.009, -0.325], [0.016, -0.29], [0.021, -0.22], [0.022, -0.12], [0.018, 0], [0.011, 0.11], [0.0075, 0.2], [0.0045, 0.71]].map(([r, z]) => new T.Vector2(r, z));
    const pod = mesh(new T.LatheGeometry(pts, 14), carbon); pod.rotation.x = Math.PI / 2; pod.scale.set(1, 1, 1.25); G.add(pod);
    const ch2 = (s) => Math.max(0.004, 0.068 * Math.pow(1 - s * s, 0.55));
    const [ha, hb] = surface(0.165, ch2, () => 0.012, (s) => 0.6 + (0.068 - ch2(s)) * 0.45, 0.06, [0.6, 0.07], 12);
    G.add(mesh(ha, carbon), mesh(hb, carbon));
    const [va, vb] = surface(0.13, (s) => Math.max(0.004, 0.095 * Math.pow(1 - s * s, 0.5)), () => 0, (s) => 0.655 + 0.04 * s, 0.07, [0.6, 0.1], 12);
    const fin = new T.Group(); fin.add(mesh(va, carbon), mesh(vb, carbon)); fin.rotation.z = Math.PI / 2; fin.position.y = 0.035; G.add(fin);
    // Kolík na konci křídla
    const peg = mesh(new T.CylinderGeometry(0.004, 0.004, 0.06, 6), carbon, -SPAN / 2 + 0.012, 0.108, 0.02); G.add(peg);
    G.traverse((o) => { if (o.material) o.material.side = T.DoubleSide; });
    return G;
  };

  // ---------- Lidé ----------
  M.makePerson = ({ shirt, shorts, cap, skin = 0xe0a582, hair = 0x4a3424, glasses, watch, vest }) => {
    const root = new T.Group(), P = { root }, sk = mat(skin), sh = mat(shirt), pa = mat(shorts), dark = mat(0x222429);
    const body = new T.Group(); body.position.y = 0.88; root.add(body); P.body = body;
    const torso = mesh(new T.CapsuleGeometry(0.17, 0.34, 6, 14), sh, 0, 0.3, 0); torso.scale.set(1.12, 1, 0.78); body.add(torso);
    if (vest) { const v = mesh(new T.CapsuleGeometry(0.177, 0.2, 6, 14), mat(vest), 0, 0.3, 0); v.scale.set(1.14, 1, 0.82); body.add(v); }
    const hips = mesh(new T.SphereGeometry(0.175, 14, 10), pa, 0, 0.03, 0); hips.scale.set(1.08, 0.75, 0.82); body.add(hips);
    const head = new T.Group(); head.position.y = 0.72; body.add(head); P.head = head;
    head.add(mesh(new T.CylinderGeometry(0.05, 0.055, 0.12, 10), sk, 0, -0.1, 0));
    const skull = mesh(new T.SphereGeometry(0.115, 18, 14), sk, 0, 0.04, 0); skull.scale.set(0.92, 1.12, 1); head.add(skull);
    head.add(mesh(new T.SphereGeometry(0.02, 8, 6), sk, 0, 0.025, -0.115));
    const hr = mesh(new T.SphereGeometry(0.12, 16, 10, 0, 6.3, 0, 1.75), mat(hair), 0, 0.055, 0.014); hr.scale.set(0.95, 1.05, 1); head.add(hr);
    if (cap) { const c = mat(cap); const k = mesh(new T.SphereGeometry(0.126, 16, 8, 0, 6.3, 0, 1.45), c, 0, 0.075, 0.004); head.add(k); const b = mesh(new T.CylinderGeometry(0.1, 0.1, 0.012, 16), c, 0, 0.085, -0.1); head.add(b); }
    if (glasses) for (const s of [-1, 1]) { const g = mesh(new T.SphereGeometry(0.036, 10, 8), mat(0x111318, { roughness: 0.15 }), s * 0.045, 0.05, -0.095); g.scale.z = 0.5; head.add(g); }
    const mouth = mesh(new T.SphereGeometry(0.03, 10, 8), mat(0x5a1c1a), 0, -0.03, -0.098); mouth.scale.set(1, 0.15, 0.4); head.add(mouth); P.mouth = mouth;
    const limb = (x, yy, r, l1, l2, m1, m2, parent) => {
      const a = new T.Group(); a.position.set(x, yy, 0); parent.add(a); a.add(mesh(new T.CapsuleGeometry(r, l1 - r, 4, 10), m1, 0, -l1 / 2, 0));
      const b = new T.Group(); b.position.y = -l1; a.add(b); b.add(mesh(new T.CapsuleGeometry(r * 0.8, l2 - r, 4, 10), m2, 0, -l2 / 2, 0)); return { a, b };
    };
    P.armL = limb(-0.23, 0.48, 0.052, 0.27, 0.27, sh, sk, body); P.armR = limb(0.23, 0.48, 0.052, 0.27, 0.27, sh, sk, body);
    P.legL = limb(-0.095, 0.9, 0.078, 0.43, 0.42, pa, sk, root); P.legR = limb(0.095, 0.9, 0.078, 0.43, 0.42, pa, sk, root);
    for (const l of [P.legL, P.legR]) l.b.add(mesh(new T.BoxGeometry(0.1, 0.07, 0.24), dark, 0, -0.44, -0.04));
    if (watch) P.armL.b.add(mesh(new T.CylinderGeometry(0.04, 0.04, 0.02, 12).rotateX(1.57), mat(0xffd21f), 0, -0.3, -0.03));
    P.tx = new T.Group(); P.tx.add(mesh(new T.BoxGeometry(0.2, 0.14, 0.045), dark), mesh(new T.BoxGeometry(0.09, 0.045, 0.01), mat(0x9fd4e8), 0, -0.035, 0.026), mesh(new T.CylinderGeometry(0.006, 0.006, 0.12), dark, 0, 0.12, 0));
    P.tx.position.set(0, 0.2, -0.3); P.tx.rotation.x = -0.6; body.add(P.tx); P.tx.visible = false;
    // Pózy
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    P.pose = (name, t = 0, look = 0) => {
      const s = (l, x, z, bx = 0) => { l.a.rotation.set(x, 0, z); l.b.rotation.x = bx; };
      body.rotation.set(0, 0, 0); s(P.legL, 0, -0.05); s(P.legR, 0, 0.05); head.rotation.set(0, 0, 0); P.root.position.y = 0;
      if (name === 'run') { const w = Math.sin(t * 13); s(P.legL, w * 0.9, 0, -0.5 - w * 0.5); s(P.legR, -w * 0.9, 0, -0.5 + w * 0.5); s(P.armL, -w * 0.8, -0.15, 1.4); s(P.armR, w * 0.8, 0.15, 1.4); body.rotation.x = -0.12; P.root.position.y = Math.abs(w) * 0.05; }
      if (name === 'fly') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 0.5, -0.35, 1.0); head.rotation.x = look; }
      if (name === 'aim') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 0, 1.35); body.rotation.y = -0.1; }
      // Chůze s letadlem v pravé ruce; t = počet kroků, look = délka kroku 0..1
      if (name === 'walk' || name === 'runup') {
        const w = -Math.cos(Math.PI * t) * look, run = name === 'runup', A = run ? 0.85 : 0.5, bend = (x) => -0.12 - Math.max(0, -x) * (run ? 0.9 : 0.35);
        s(P.legL, w * A, 0, bend(w)); s(P.legR, -w * A, 0, bend(-w)); s(P.armL, run ? -w * 0.7 : 0.5, run ? -0.35 : 0.35, 1); s(P.armR, 0, run ? 1.5 : 1.35);
        body.rotation.set(run ? -0.16 * look : -0.03, run ? -0.3 * look : -0.1, 0); P.root.position.y = Math.abs(Math.sin(Math.PI * t)) * (run ? 0.07 : 0.025) * look;
      }
      if (name === 'stroll') { const w = -Math.cos(Math.PI * t) * look; s(P.legL, w * 0.5, 0, -0.12 - Math.max(0, -w) * 0.4); s(P.legR, -w * 0.5, 0, -0.12 - Math.max(0, w) * 0.4); s(P.armL, -w * 0.4, -0.1, 0.25); s(P.armR, w * 0.4, 0.1, 0.25); P.root.position.y = Math.abs(Math.sin(Math.PI * t)) * 0.025 * look; }
      // Otočka na levé noze: ta stojí, pravá visí ve vzduchu a obíhá; look = průběh 0..1
      if (name === 'pivot') { const h = Math.sin(Math.PI * clamp01(look)); s(P.legL, 0.05, 0.1, -0.12); s(P.legR, -0.35 - 0.2 * h, 0.28 + 0.3 * h, -0.5 - 0.6 * h); s(P.armL, 0.35, -1.0, 0.5); s(P.armR, 0, 1.6); body.rotation.set(-0.05, 0, 0.16); }
      if (name === 'catch') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 2.5, 0.1); head.rotation.x = 0.4; }
      if (name === 'idle') { s(P.armL, 0.7, 0.2, 1.3); s(P.armR, Math.sin(t * 1.3) * 0.06, 0.12, 0.15); head.rotation.x = look; }
      if (name === 'point') { s(P.armR, 1.5 + look + Math.sin(t * 14) * 0.07, 0); s(P.armL, 0.7, 0.2, 1.3); head.rotation.x = look; }
      if (name === 'yell') { s(P.armL, 2.6, -0.35, 0.6 + Math.sin(t * 11) * 0.3); s(P.armR, 2.6, 0.35, 0.6 - Math.sin(t * 11) * 0.3); head.rotation.x = look; }
    };
    P.pose('idle'); return P;
  };

  // ---------- Krajina ----------
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  M.makeWorld = (scene) => {
    const rnd = rand(4242), W = {};
    scene.background = new T.Color(0xa9d3ee); scene.fog = new T.Fog(0xc3dcea, 500, 5200);
    const sky = new T.Mesh(new T.SphereGeometry(7500, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;void main(){float h=max(p.y,0.);vec3 c=mix(vec3(.80,.90,.95),vec3(.22,.53,.83),pow(h,.55));float s=max(dot(normalize(p),normalize(vec3(.45,.75,.35))),0.);c+=vec3(1.,.9,.7)*(pow(s,900.)*1.5+pow(s,14.)*.14);gl_FragColor=vec4(c,1.);}' }));
    scene.add(sky); W.sky = sky;
    scene.add(new T.HemisphereLight(0xd5ebff, 0x6d8048, 1.7));
    const sun = new T.DirectionalLight(0xfff0d2, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 90 }); scene.add(sun, sun.target); W.sun = sun;

    // Zem podle mapy: letiště Běchovice a okolí (js/bechovice.js)
    const B = window.BECHOVICE, HALF = 1280, PX = 4096, K = PX / (HALF * 2);
    const mapTex = canvas(PX, PX, (q) => {
      const path = (p, close) => { q.beginPath(); for (const [x, z] of p) q.lineTo((x + HALF) * K, (z + HALF) * K); if (close) q.closePath(); };
      const fill = (list, color) => { for (const p of list) { path(p, true); q.fillStyle = typeof color === 'function' ? color() : color; q.fill(); } };
      const line = (list, color, w) => { q.strokeStyle = color; q.lineWidth = w * K; q.lineJoin = q.lineCap = 'round'; for (const p of list) { path(p); q.stroke(); } };
      const crops = ['#9db152', '#a2b055', '#86a54c', '#cfc04c', '#8fa853', '#a3ad58']; let n = 0;
      q.fillStyle = '#93a556'; q.fillRect(0, 0, PX, PX);
      for (const p of B.farm) { // pole s řádky
        path(p, true); q.save(); q.fillStyle = crops[n++ % crops.length]; q.fill(); q.clip(); q.strokeStyle = 'rgba(70,60,20,.10)'; q.lineWidth = 2;
        const a = 0.25 + n * 0.5, xs = p.map((o) => (o[0] + HALF) * K), zs = p.map((o) => (o[1] + HALF) * K), x0 = (Math.min(...xs) + Math.max(...xs)) / 2, z0 = (Math.min(...zs) + Math.max(...zs)) / 2, L = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
        q.translate(x0, z0); q.rotate(a); q.beginPath(); for (let i = -L; i < L; i += 9) { q.moveTo(-L, i); q.lineTo(L, i); } q.stroke(); q.restore();
      }
      fill(B.meadow, '#8aa750'); fill(B.built, '#c9c2ad'); fill(B.orchard, '#7f9d4d'); fill(B.wet, '#6f8a58'); fill(B.scrub, '#66853f'); fill(B.wood, '#4b6c35');
      line(B.stream, '#5d8aa3', 3); fill(B.water, '#4f7f9b');
      line(B.path, 'rgba(190,170,120,.8)', 1.4); line(B.track, '#b7a57c', 3); line(B.works, '#b9ab93', 11); line(B.road, '#8b8c8c', 5);
      fill(B.field, '#7ba546');
    });
    const ground = new T.Mesh(new T.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: mapTex, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
    // Za okrajem mapy už jen pole a kopce na obzoru
    const outer = new T.PlaneGeometry(12000, 12000, 120, 120).rotateX(-Math.PI / 2), op = outer.attributes.position;
    const hillAt = (x, z) => { const k = clamp01((Math.max(Math.abs(x), Math.abs(z)) - 1500) / 3500); return k * (60 + 38 * Math.sin(x * 0.0013 + 1) + 30 * Math.cos(z * 0.0017)) - 1.5; };
    for (let i = 0; i < op.count; i++) op.setY(i, hillAt(op.getX(i), op.getZ(i)));
    const flat = outer.toNonIndexed(), fp = flat.attributes.position, fc = new Float32Array(fp.count * 3), c = new T.Color(), pal = [0x8fa852, 0xb0b05c, 0x4b6c35, 0x9db152, 0x779a48, 0x527a3a];
    for (let i = 0; i < fp.count; i += 6) { c.setHex(pal[Math.floor(rnd() * pal.length)]); for (let k = 0; k < 6; k++) fc.set([c.r, c.g, c.b], (i + k) * 3); }
    flat.setAttribute('color', new T.BufferAttribute(fc, 3)); flat.computeVertexNormals(); scene.add(new T.Mesh(flat, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

    // Tráva letiště zblízka a hrubší porost okolo
    const shapeGeo = (p, tile) => { const s = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z))), g = new T.ShapeGeometry(s); if (tile) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / tile, u.getY(i) / tile); } return g.rotateX(-Math.PI / 2); };
    const grass = canvas(1024, 1024, (q, w) => {
      q.fillStyle = '#75a043'; q.fillRect(0, 0, w, w);
      for (let i = 0; i < 26000; i++) { const s = rnd(); q.fillStyle = `hsla(${78 + s * 26},${40 + rnd() * 20}%,${28 + rnd() * 26}%,.5)`; q.fillRect(rnd() * w, rnd() * w, 1.5, 3 + rnd() * 6); }
      for (let i = 0; i < 60; i++) { q.fillStyle = i % 3 ? 'rgba(255,255,255,.7)' : 'rgba(255,225,60,.8)'; q.fillRect(rnd() * w, rnd() * w, 4, 4); }
    }); grass.wrapS = grass.wrapT = T.RepeatWrapping;
    for (const p of B.field) { const m = new T.Mesh(shapeGeo(p, 7), new T.MeshStandardMaterial({ map: grass, roughness: 1 })); m.position.y = 0.02; m.receiveShadow = true; scene.add(m); }
    const rough = canvas(512, 512, (q, w) => { for (let i = 0; i < 9000; i++) { q.fillStyle = rnd() < 0.5 ? 'rgba(40,55,10,.28)' : 'rgba(255,250,190,.22)'; q.fillRect(rnd() * w, rnd() * w, 2, 4 + rnd() * 8); } }); rough.wrapS = rough.wrapT = T.RepeatWrapping; rough.repeat.set(110, 110);
    const rg = new T.Mesh(new T.CircleGeometry(400, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: rough, transparent: true, depthWrite: false })); rg.position.y = 0.012; scene.add(rg);
    // Posečená dráha
    for (const p of B.runway) { const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const st = canvas(256, 1024, (q, w, h) => { for (let i = 0; i < 6; i++) { q.fillStyle = i % 2 ? 'rgba(240,255,170,.32)' : 'rgba(200,240,120,.14)'; q.fillRect(i * w / 6, 0, w / 6 + 1, h); } });
      const m = new T.Mesh(new T.PlaneGeometry(21, L).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false })); m.position.set((a[0] + b[0]) / 2, 0.03, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); scene.add(m); }
    for (const p of B.water) { const m = new T.Mesh(shapeGeo(p), new T.MeshStandardMaterial({ color: 0x4d86a6, roughness: 0.08, metalness: 0.35 })); m.position.y = 0.06; scene.add(m); }

    const inside = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > z) !== (f > z) && x < (e - a) * (z - b) / (f - b) + a) r = !r; } return r; };
    W.onField = (x, z) => B.field.some((p) => inside(p, x, z));
    W.inWater = (x, z) => B.water.some((p) => inside(p, x, z));

    // Stromy a křoví v lesních plochách, stromořadí a břehy
    const spots = [];
    const scatter = (list, per, lo, hi) => { for (const p of list) {
      const xs = p.map((o) => o[0]), zs = p.map((o) => o[1]), x0 = Math.max(-HALF, Math.min(...xs)), x1 = Math.min(HALF, Math.max(...xs)), z0 = Math.max(-HALF, Math.min(...zs)), z1 = Math.min(HALF, Math.max(...zs)); if (x1 <= x0 || z1 <= z0) continue;
      const n = Math.min(4000, (x1 - x0) * (z1 - z0) / per); for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (inside(p, x, z) && !W.onField(x, z) && !W.inWater(x, z)) spots.push([x, z, lo + rnd() * (hi - lo)]); }
    } };
    scatter(B.wood, 95, 1.3, 2.3); scatter(B.scrub, 42, 0.45, 1.15); scatter(B.meadow, 520, 0.6, 1.3); scatter(B.orchard, 60, 0.5, 0.8); scatter(B.built, 900, 0.7, 1.4);
    const along = (list, step, lo, hi, side) => { for (const p of list) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = rnd() * step; d < L; d += step * (0.6 + rnd() * 0.8)) { const x = a[0] + (b[0] - a[0]) * d / L + (rnd() - 0.5) * side, z = a[1] + (b[1] - a[1]) * d / L + (rnd() - 0.5) * side; if (Math.abs(x) < HALF && Math.abs(z) < HALF && Math.hypot(x, z) > 110 && !W.onField(x, z) && !W.inWater(x, z)) spots.push([x, z, lo + rnd() * (hi - lo)]); } } };
    along(B.rows, 9, 0.9, 1.5, 1); along(B.stream, 12, 0.6, 1.35, 9); along(B.track, 34, 0.6, 1.2, 14);
    // Křoví ve shlucích: hustě podél silnice na sever, řidčeji kolem ostatních cest a potoků
    const bushes = [], site0 = (x, z) => x > 8 && x < 52 && z > -45 && z < 62; // zázemí letiště necháme volné
    const hedge = (list, thr, w0, w1, tree) => { for (const p of list) for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; if (Math.hypot(a[0], a[1]) > 1150) continue;
      for (let d = 0; d < L; d += 2.2) for (const side of [-1, 1]) {
        const x0 = a[0] + ux * d, z0 = a[1] + uz * d, dens = Math.sin(x0 * 0.05 + z0 * 0.061 + side * 2) + 0.6 * Math.sin(z0 * 0.17 + x0 * 0.13 + side); if (dens < thr || rnd() > 0.75) continue;
        const o = side * (w0 + rnd() * (w1 - w0)), x = x0 - uz * o, z = z0 + ux * o; if (W.onField(x, z) || W.inWater(x, z) || site0(x, z)) continue;
        if (rnd() < tree && Math.hypot(x, z) > 100) spots.push([x, z, 0.55 + rnd() * 0.6]); else bushes.push([x, z, 0.7 + rnd() * 0.9]);
      }
    } };
    hedge([B.hedge], 0.1, 5, 9.5, 0.08); hedge(B.road.filter((p) => !p.some(([x, z]) => Math.abs(z + 142) < 1 && x < 8 && p.length > 20)), 0.75, 5, 10, 0.08); hedge(B.track, 0.7, 3, 7, 0.05); hedge(B.stream, 0.45, 2.5, 6, 0);
    // Blízko hustě, v dálce řidčeji, ať to utáhne i slabší grafika
    { const near = spots.filter(([x, z]) => !(x > 5 && x < 60 && z > -75 && z < 75) && rnd() < Math.min(1, (480 / Math.max(1, Math.hypot(x, z))) ** 1.3)); near.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])); spots.length = 0; for (let i = 0; i < Math.min(near.length, 7500); i++) spots.push(near[i]); W.treeCount = near.length; }
    const inst = (g, m) => { const o = new T.InstancedMesh(g, m, spots.length); o.frustumCulled = false; return o; };
    const trunk = inst(new T.CylinderGeometry(0.2, 0.32, 3, 5), mat(0x6b4d33)), crown = inst(new T.IcosahedronGeometry(2.6, 1), mat(0xffffff, { flatShading: true })), crown2 = inst(new T.IcosahedronGeometry(1.9, 0), mat(0xffffff, { flatShading: true }));
    const m = new T.Matrix4(), qu = new T.Quaternion(), e = new T.Euler(), cells = new Map(), v3t = new T.Vector3();
    spots.forEach(([x, z, s], i) => {
      qu.setFromEuler(e.set(0, rnd() * 6, 0)); const v = new T.Vector3(s, s, s);
      trunk.setMatrixAt(i, m.compose(new T.Vector3(x, 1.4 * s, z), qu, v));
      crown.setMatrixAt(i, m.compose(new T.Vector3(x, 4.4 * s, z), qu, new T.Vector3(s, s * 1.15, s)));
      crown2.setMatrixAt(i, m.compose(new T.Vector3(x + (rnd() - 0.5) * 2 * s, 6.7 * s, z + (rnd() - 0.5) * 2 * s), qu, v));
      c.setHSL(0.23 + rnd() * 0.07, 0.34 + rnd() * 0.12, 0.25 + rnd() * 0.1); crown.setColorAt(i, c); crown2.setColorAt(i, c.offsetHSL(0, 0, 0.03));
      const k = Math.floor(x / 12) + ',' + Math.floor(z / 12); if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ x, z, r: 2.3 * s, h: 8.4 * s, t: 0.45 * s });
    }); scene.add(trunk, crown, crown2);
    { const bm = new T.InstancedMesh(new T.IcosahedronGeometry(1.35, 1), mat(0xffffff, { flatShading: true }), bushes.length); bm.frustumCulled = false; W.bushCount = bushes.length;
      bushes.forEach(([x, z, s], i) => { qu.setFromEuler(e.set(0, rnd() * 6, 0)); bm.setMatrixAt(i, m.compose(new T.Vector3(x, 0.75 * s, z), qu, new T.Vector3(s * (0.9 + rnd() * 0.5), s * (0.75 + rnd() * 0.35), s))); bm.setColorAt(i, c.setHSL(0.21 + rnd() * 0.08, 0.3 + rnd() * 0.14, 0.24 + rnd() * 0.11));
        const k = Math.floor(x / 12) + ',' + Math.floor(z / 12); if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ x, z, r: 1.3 * s, h: 1.9 * s, t: 1.2 * s }); }); scene.add(bm); }
    // Vysoká tráva a kytky na mezích kolem letiště
    { const blade = new T.BufferGeometry(), v = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a), o = 0.04 + (i % 4) * 0.06; v.push(dx * o - dz * 0.022, 0, dz * o + dx * 0.022, dx * o + dz * 0.022, 0, dz * o - dx * 0.022, dx * (o + 0.1), 0.2 + (i % 3) * 0.09, dz * (o + 0.1)); }
      blade.setAttribute('position', new T.Float32BufferAttribute(v, 3)); blade.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      const N = 15000, tuft = new T.InstancedMesh(blade, new T.MeshBasicMaterial({ side: T.DoubleSide }), N), flower = new T.InstancedMesh(new T.IcosahedronGeometry(0.04, 0), mat(0xffffff), 2600); let k = 0, f = 0; const roads = B.road.concat(B.track).flatMap((p) => p.slice(1).map((b, i) => [p[i], b])).filter(([a]) => Math.hypot(a[0], a[1]) < 420);
      const onRoad = (x, z) => roads.some(([a, b]) => { const ux = b[0] - a[0], uz = b[1] - a[1], u = clamp01(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)); return Math.hypot(a[0] + ux * u - x, a[1] + uz * u - z) < 3.2; });
      for (let i = 0; i < 60000 && k < N; i++) { const a = rnd() * 6.283, r = 30 + 150 * rnd() ** 1.3, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.15; if (W.onField(x, z) || W.inWater(x, z) || site0(x, z) || onRoad(x, z)) continue; const s = 0.7 + rnd() * 0.9; v3t.set(s, s, s); qu.setFromEuler(e.set(0, rnd() * 6, 0));
        tuft.setMatrixAt(k, m.compose(new T.Vector3(x, 0, z), qu, v3t)); tuft.setColorAt(k++, c.setHSL(0.21 + rnd() * 0.06, 0.4, 0.2 + rnd() * 0.12));
        if (f < 2600 && rnd() < 0.18) { flower.setMatrixAt(f, m.compose(new T.Vector3(x + 0.08, 0.38 * s, z), qu, v3t)); flower.setColorAt(f++, c.setHex([0xd8261c, 0xf4f1e6, 0xf2c924, 0x6a7fd6][Math.floor(rnd() * 4)])); } }
      tuft.count = k; flower.count = f; tuft.frustumCulled = flower.frustumCulled = false; scene.add(tuft, flower); }
    // Pěšky neprojdeš kmenem, křovím ani vodou
    W.solid = (x, z) => { if (W.inWater(x, z)) return true; const a = Math.floor(x / 12), b = Math.floor(z / 12); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(x - q.x, z - q.z) < q.t + 0.2) return true; return false; };
    W.treeAt = (p) => { if (p.y > 30) return false; const a = Math.floor(p.x / 12), b = Math.floor(p.z / 12); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((a + i) + ',' + (b + j)) || []) if (p.y < q.h && Math.hypot(p.x - q.x, p.z - q.z) < q.r) return true; return false; };

    // Baráky podle půdorysů z mapy
    const wall = mat(0xeee5d3), roofs = [mat(0xa9502f), mat(0x8c4a38), mat(0x7b7a78)];
    for (const h of B.house) { const [x, z] = h.p[0]; if (Math.abs(x) > HALF || Math.abs(z) > HALF || Math.hypot(x, z) < 60) continue; const s = new T.Shape(h.p.map(([a, b]) => new T.Vector2(a, -b))); const o = new T.Mesh(new T.ExtrudeGeometry(s, { depth: h.h, bevelEnabled: false }).rotateX(-Math.PI / 2), [roofs[Math.floor(rnd() * 3)], wall]); scene.add(o); }
    // Zázemí letiště podle plánku klubu: osa podél dráhy, e = k přístřešku
    const AX = [0.133, 0.991], EX = [0.991, -0.133], C0 = [34.8, 11.7];
    const site = (e, l) => ({ x: C0[0] + EX[0] * e + AX[0] * l, z: C0[1] + EX[1] * e + AX[1] * l }), YAW = Math.atan2(AX[0], AX[1]);
    const put = (o, e, l) => { const q = site(e, l); o.position.x = q.x; o.position.z = q.z; o.rotation.y = YAW; o.traverse((m) => { m.receiveShadow = true; }); scene.add(o); return o; };
    const local = (p) => { const x = p.x - C0[0], z = p.z - C0[1]; return { e: x * EX[0] + z * EX[1], l: x * AX[0] + z * AX[1] }; };
    // Dvě řady záchranných sítí. Blíž k přístřešku dva vstupy, blíž k dráze jeden větší.
    const NET_H = 1.1, rows = [{ e: -9.2, spans: [[-27, -7.4], [-5, 5], [7.4, 27]] }, { e: -15.2, spans: [[-33.5, -3.2], [3.2, 33.5]] }];
    const netTex = canvas(128, 128, (q, w) => { q.strokeStyle = '#1f8a4c'; q.lineWidth = 7; q.strokeRect(0, 0, w, w); q.lineWidth = 5; q.beginPath(); q.moveTo(0, w / 2); q.lineTo(w, w / 2); q.moveTo(w / 2, 0); q.lineTo(w / 2, w); q.stroke(); }); netTex.wrapS = netTex.wrapT = T.RepeatWrapping;
    const band = canvas(8, 128, (q, w, h) => { for (let i = 0; i < 6; i++) { q.fillStyle = i % 2 ? '#f6f6f2' : '#d3222a'; q.fillRect(0, i * h / 6, w, h / 6 + 1); } }), pm = new T.MeshStandardMaterial({ map: band, roughness: 0.6 }), pg = new T.CylinderGeometry(0.028, 0.028, NET_H + 0.15, 8);
    for (const r of rows) for (const [l0, l1] of r.spans) {
      const L = l1 - l0, n = Math.round(L / 3.3), tex = netTex.clone(); tex.repeat.set(L / 0.3, NET_H / 0.3);
      const net = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(L, NET_H).rotateY(Math.PI / 2), new T.MeshStandardMaterial({ map: tex, transparent: true, side: T.DoubleSide, roughness: 0.9 })); m.position.y = NET_H / 2; net.add(m);
      for (const y of [0.03, NET_H]) net.add(new T.Mesh(new T.BoxGeometry(0.014, 0.014, L), new T.MeshBasicMaterial({ color: 0x1b7a43 })).translateY(y));
      for (let i = 0; i <= n; i++) net.add(mesh(pg, pm, 0, NET_H / 2 + 0.07, -L / 2 + L * i / n));
      put(net, r.e, (l0 + l1) / 2);
    }
    W.hitNet = (p, q) => { if (Math.min(p.y, q.y) > NET_H) return false; const a = local(p), b = local(q); return rows.some((r) => (a.e - r.e) * (b.e - r.e) <= 0 && r.spans.some(([u, v]) => b.l > u - 0.4 && b.l < v + 0.4)); };
    // Pěšky se sítěmi projít nedá, jen vstupy; dovnitř budov taky ne
    W.canWalk = (p, q) => !W.hitNet({ x: p.x, y: 0, z: p.z }, { x: q.x, y: 0, z: q.z }) && !W.hitBuild({ x: q.x, y: 0.5, z: q.z }) && !W.solid(q.x, q.z) && Math.max(Math.abs(q.x), Math.abs(q.z)) < HALF - 20;
    W.behindNet = (p) => { const q = local(p); return q.e > -16 && Math.abs(q.l) < 35; };
    // Přístřešek: dřevěné sloupky, červená plechová střecha
    const wood = mat(0x7a4a2a), shed = new T.Group(), tin = canvas(256, 64, (q, w, h) => { for (let i = 0; i < 32; i++) { q.fillStyle = i % 2 ? '#c23b3f' : '#9c2a2f'; q.fillRect(i * 8, 0, 8, h); } });
    for (const x of [-2, 2]) for (const z of [-4.5, -1.5, 1.5, 4.5]) shed.add(mesh(new T.BoxGeometry(0.16, x < 0 ? 2.75 : 2.35, 0.16), wood, x, x < 0 ? 1.37 : 1.17, z));
    const roofM = mesh(new T.BoxGeometry(5.4, 0.08, 10.4), new T.MeshStandardMaterial({ map: tin, roughness: 0.5 }), 0, 2.62, 0); roofM.rotation.z = -0.1; shed.add(roofM);
    shed.add(mesh(new T.BoxGeometry(0.06, 2.1, 9), mat(0x4e6152), 2, 1.1, 0)); for (const z of [-4.5, 4.5]) shed.add(mesh(new T.BoxGeometry(4, 1, 0.05), wood, 0, 0.55, z)); shed.add(mesh(new T.BoxGeometry(0.9, 0.06, 5), wood, 0.6, 0.76, 0), mesh(new T.BoxGeometry(0.4, 0.05, 5), wood, -0.4, 0.46, 0));
    put(shed, 0, 0);
    // Kostkovaný kontejner se solárními panely
    const checks = (nx, ny) => canvas(nx * 32, ny * 32, (q) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { q.fillStyle = (i + j) % 2 ? '#c3202c' : '#f7f6f2'; q.fillRect(i * 32, j * 32, 32, 32); } });
    const cm = (nx) => new T.MeshStandardMaterial({ map: checks(nx, 6), roughness: 0.6 }), white = mat(0xe8e8e4), box = new T.Group();
    box.add(mesh(new T.BoxGeometry(2.5, 2.4, 4.4), [cm(6), cm(6), white, white, cm(4), cm(4)], 0, 1.2, 0)); for (const z of [-1.1, 1.1]) { const q = mesh(new T.BoxGeometry(1.9, 0.05, 1.8), mat(0x1c2f4f, { roughness: 0.2 }), 0, 2.62, z); q.rotation.z = 0.16; box.add(q); }
    put(box, 7, -32.5);
    const boxAt = [[0, 0, 2.6, 5.1, 2.75], [7, -32.5, 1.4, 2.3, 2.6]]; W.hitBuild = (p) => { if (p.y > 2.8) return false; const q = local(p); return boxAt.some(([e, l, a, b, h]) => Math.abs(q.e - e) < a && Math.abs(q.l - l) < b && p.y < h); };
    // Stůl s lavicí
    const table = new T.Group(); table.add(mesh(new T.BoxGeometry(0.8, 0.07, 2.1), wood, 0, 0.75, 0), mesh(new T.BoxGeometry(0.35, 0.06, 2), wood, -0.85, 0.45, 0)); for (const z of [-0.8, 0.8]) table.add(mesh(new T.BoxGeometry(0.5, 0.72, 0.1), wood, 0, 0.36, z), mesh(new T.BoxGeometry(0.25, 0.42, 0.1), wood, -0.85, 0.21, z)); put(table, -4.8, -6);

    // Topoly podél silnice Ke Kolodějskému zámku, na straně k letišti
    const poplars = []; for (let i = 1; i < B.poplars.length; i++) { const [a, b] = [B.poplars[i - 1], B.poplars[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; for (let d = 0; d < L; d += 8.5) { const u = d / L; poplars.push([a[0] + (b[0] - a[0]) * u + nx * 7 + rnd() - 0.5, a[1] + (b[1] - a[1]) * u + nz * 7 + rnd() - 0.5, 0.85 + rnd() * 0.3]); } }
    { const prof = [[0, 2], [1.3, 3.5], [2.1, 7], [2.2, 11], [1.7, 17], [0.9, 22], [0, 25.5]].map(([x, y]) => new T.Vector2(x, y));
      const pt = new T.InstancedMesh(new T.CylinderGeometry(0.25, 0.45, 5, 6), mat(0x6f5a44), poplars.length), pc = new T.InstancedMesh(new T.LatheGeometry(prof, 8), mat(0xffffff, { flatShading: true }), poplars.length); pt.frustumCulled = pc.frustumCulled = false;
      poplars.forEach(([x, z, s], i) => { qu.setFromEuler(e.set(0, rnd() * 6, 0)); const v = new T.Vector3(s, s, s); pt.setMatrixAt(i, m.compose(new T.Vector3(x, 2.5 * s, z), qu, v)); pc.setMatrixAt(i, m.compose(new T.Vector3(x, 0, z), qu, v)); pc.setColorAt(i, c.setHSL(0.26 + rnd() * 0.03, 0.36, 0.23 + rnd() * 0.05));
        const k = Math.floor(x / 12) + ',' + Math.floor(z / 12); if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ x, z, r: 2 * s, h: 24 * s, t: 0.6 }); });
      scene.add(pt, pc); }

    // Větrný rukáv vpravo od přístřešku: natáčí se po místním větru, v bezvětří visí
    { const q0 = site(0, 8), H = 5.2, R = 12, S = 10, LEN = 2.1, o = new T.Group(); o.position.set(q0.x, 0, q0.z);
      o.add(mesh(new T.CylinderGeometry(0.03, 0.05, H, 8), mat(0xe9e9e4), 0, H / 2, 0)); const ring = mesh(new T.TorusGeometry(0.27, 0.015, 6, 18), mat(0x555555), 0, H, 0); o.add(ring);
      const stripes = canvas(8, 160, (q, w, h) => { for (let i = 0; i < 5; i++) { q.fillStyle = i % 2 ? '#ffffff' : '#ff4a1c'; q.fillRect(0, i * h / 5, w, h / 5 + 1); } });
      const geo = new T.CylinderGeometry(1, 1, 1, R, S, true), sock = new T.Mesh(geo, new T.MeshStandardMaterial({ map: stripes, side: T.DoubleSide, roughness: 0.8 })); sock.castShadow = true; sock.frustumCulled = false; o.add(sock); scene.add(o);
      const f = new T.Vector3(), r = new T.Vector3(), n = new T.Vector3(), Z = new T.Vector3(0, 0, 1); W.sock = o;
      W.updateSock = (air, t) => {
        const w = air.at({ x: q0.x, y: H, z: q0.z }), sp = Math.hypot(w.x, w.z), a = Math.atan2(w.x, w.z), P = geo.attributes.position; let x = 0, y = H, z = 0;
        for (let i = 0; i <= S; i++) {
          const k = i / S, drop = 1.45 * Math.exp(-sp / 2.6) * (0.35 + 0.65 * Math.min(1, k * 2)) + Math.sin(t * (2 + sp * 0.6) - k * 4) * 0.07 * k, b = a + Math.sin(t * (1.6 + sp * 0.5) - k * 3) * 0.12 * k;
          f.set(Math.sin(b) * Math.cos(drop), -Math.sin(drop), Math.cos(b) * Math.cos(drop)); r.set(Math.cos(b), 0, -Math.sin(b)); n.crossVectors(f, r);
          if (i === 0) ring.quaternion.setFromUnitVectors(Z, f); else { x += f.x * LEN / S; y += f.y * LEN / S; z += f.z * LEN / S; }
          const rad = 0.27 - 0.14 * k; for (let j = 0; j <= R; j++) { const p = j / R * 6.2832, c1 = Math.cos(p) * rad, s1 = Math.sin(p) * rad; P.setXYZ(i * (R + 1) + j, x + r.x * c1 + n.x * s1, y + r.y * c1 + n.y * s1, z + r.z * c1 + n.z * s1); }
        } P.needsUpdate = true; geo.computeVertexNormals();
      }; }

    // Auto vedle přístřešku
    const car = new T.Group(); car.position.set(38.5, 0, 26); car.rotation.y = 0.05; const paint = mat(0x3d6f63, { roughness: 0.35, metalness: 0.3 }), glass = mat(0x1a2830, { roughness: 0.1 });
    car.add(mesh(new T.BoxGeometry(4.3, 0.62, 1.7), paint, 0, 0.66, 0), mesh(new T.BoxGeometry(2.9, 0.55, 1.5), glass, 0.45, 1.22, 0), mesh(new T.BoxGeometry(2.7, 0.06, 1.45), paint, 0.5, 1.52, 0));
    for (const [x, z] of [[-1.35, -0.8], [-1.35, 0.8], [1.35, -0.8], [1.35, 0.8]]) car.add(mesh(new T.CylinderGeometry(0.33, 0.33, 0.2, 18).rotateX(1.57), mat(0x1c1c1e), x, 0.33, z));
    scene.add(car); car.traverse((o) => { o.receiveShadow = true; });

    // Mraky nad stoupáky a pár jen tak
    const puff = canvas(128, 128, (q) => { const r = q.createRadialGradient(64, 60, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.5, 'rgba(250,252,255,.6)'); r.addColorStop(1, 'rgba(240,246,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); });
    W.dot = canvas(32, 32, (q) => { q.fillStyle = '#fff'; q.beginPath(); q.arc(16, 16, 14, 0, 7); q.fill(); });
    W.makeCloud = (s = 1) => { const o = new T.Group(); for (let i = 0; i < 16; i++) { const a = i / 16, sp = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.85 })); const k = (34 + rnd() * 34) * s; sp.scale.set(k * 1.5, k, 1); sp.position.set((rnd() - 0.5) * 90 * s, (1 - Math.abs(a - 0.5) * 2) * rnd() * 34 * s, (rnd() - 0.5) * 60 * s); o.add(sp); } o.userData.s = s; return o; };
    for (let i = 0; i < 15; i++) { const o = W.makeCloud(1.6 + rnd()), a = rnd() * 6.283, r = 1100 + rnd() * 2200; o.position.set(Math.cos(a) * r, 430 + rnd() * 260, Math.sin(a) * r); scene.add(o); }
    return W;
  };

  // Káně, které krouží ve stoupáku
  M.makeBird = () => { const g = new T.Group(), b = new T.MeshStandardMaterial({ color: 0x3a2a1e, side: T.DoubleSide }); const wing = (s) => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.18, s * 0.75, 0.13, -0.14, 0, 0, 0.2, s * 0.75, 0.13, -0.14, s * 0.7, 0.12, 0.16, 0, 0, 0.2], 3)); geo.computeVertexNormals(); return new T.Mesh(geo, b); }; g.add(wing(1), wing(-1)); const t = new T.Mesh(new T.ConeGeometry(0.09, 0.75, 6).rotateX(-1.57), b); g.add(t); return g; };
  window.MODELS = M;
})();
