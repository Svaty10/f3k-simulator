// Letadlo, lidé a ptáci.
(function () {
  'use strict';
  const T = THREE, M = {};
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

  // ---------- Maat 4: karbon, oranžový střed, bílé šestiúhelníky ----------
  const SPAN = 1.499, CH = 0.1642;
  function wingTexture(top) {
    return canvas(4096, 470, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);
      [[0, '#fff'], [0.16, '#fff'], [0.28, '#ff8a4a'], [0.34, '#f52f02'], [0.66, '#f52f02'], [0.72, '#ff8a4a'], [0.84, '#fff'], [1, '#fff']].forEach(([a, c]) => gr.addColorStop(a, c));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const R = 112, dx = R * 1.5, dy = R * Math.sqrt(3);
      for (let i = -1; i < w / dx + 1; i++) for (let j = -1; j < 4; j++) {
        const x = i * dx, y = j * dy + (i % 2 ? dy / 2 : 0) + 24;
        if (Math.abs(x - w / 2) < w * 0.2) continue;
        g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * Math.PI / 3) * (R - 12), y + Math.sin(k * Math.PI / 3) * (R - 12)); g.closePath();
        g.fillStyle = '#17181b'; g.fill(); g.save(); g.clip(); g.fillStyle = '#26282d';
        for (let a = -3; a < 3; a++) for (let b = -3; b < 3; b++) if ((a + b) & 1) g.fillRect(x + a * 24, y + b * 24, 24, 24);
        g.restore();
      }
      // Spáry křidélek a žebra
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5; for (const d of [-1, 1]) { const x0 = w / 2 + d * w * 0.03, x1 = w / 2 + d * w * 0.45; g.beginPath(); g.moveTo(x0, h); g.lineTo(x0, h * 0.72); g.lineTo(x1, h * 0.72); g.lineTo(x1, h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, h * 0.28, w, 5);
      if (top) {
        g.fillStyle = '#fff'; g.font = 'italic 900 210px Bahnschrift, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('MAAT 4', w / 2, h * 0.4);
      }
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(w * 0.05, h * 0.72, w * 0.9, 2);
    });
  }
  function surface(half, chord, yOf, leOf, thick, uv, sections = 26) {
    // Loftovaná plocha se zaoblenými konci, sx -1..1, horní a dolní strana zvlášť.
    // Tenký prohnutý profil; body jsou hustší u náběžky a u závěsu klapky (0,72)
    const prof = [0, 0.004, 0.015, 0.035, 0.07, 0.12, 0.2, 0.3, 0.42, 0.55, 0.66, 0.715, 0.725, 0.8, 0.9, 1], th = prof.map((x) => Math.max(0, 2.62 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * 3.72 * (x > 0.71 && x < 0.73 ? 0.93 : 1))), cam = (x) => 0.022 * 4 * x * (1 - x) * (thick > 0.07 && half > 0.3 ? 1 : 0);
    const side = (sg) => {
      const pos = [], uvs = [], idx = [], n = prof.length;
      for (let i = 0; i <= sections * 2; i++) {
        const e = i / sections - 1, s = Math.sign(e) * (1 - Math.pow(1 - Math.abs(e), 1.5)), c = chord(Math.abs(s)), le = leOf(Math.abs(s));
        for (let k = 0; k < n; k++) {
          const z = le + prof[k] * c;
          pos.push(s * half, yOf(Math.abs(s)) + (sg * th[k] * thick * (half > 0.3 ? (sg > 0 ? 0.62 : 0.38) : 0.5) + cam(prof[k])) * c, z);
          uvs.push((s + 1) / 2, 1 - (z - uv[0]) / uv[1]);
          if (i && k) { const a = i * n + k, b = a - 1, d = a - n, f = d - 1; sg > 0 ? idx.push(f, b, d, d, b, a) : idx.push(f, d, b, d, a, b); }
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData = { n, prof, rest: Float32Array.from(pos), half }; return g;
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
      burst(at, quat, vel, bounce, ground) { this.h = ground; this.on = true; const r = () => Math.random() - 0.5;
        for (const q of pieces) { v.copy(q.c).applyQuaternion(quat); q.o.position.copy(at).add(v); q.o.position.y = Math.max(ground(q.o.position.x, q.o.position.z) + 0.05, q.o.position.y); q.o.quaternion.copy(quat); q.o.visible = true; q.rest = false;
          q.v.set(vel.x * bounce + r() * 4 + v.x * 2.5, Math.abs(vel.y) * 0.25 + 1 + Math.random() * 2.6, vel.z * bounce + r() * 4 + v.z * 2.5); q.w.set(r() * 16, r() * 16, r() * 16); } },
      update(dt) { if (!this.on) return; for (const q of pieces) { if (q.rest) continue; const p = q.o.position; q.v.y -= 9.81 * dt; q.v.multiplyScalar(1 - 0.5 * dt); p.addScaledVector(q.v, dt); const wl = q.w.length(); if (wl > 0.01) q.o.rotateOnWorldAxis(v.copy(q.w).divideScalar(wl), wl * dt);
        const y0 = this.h(p.x, p.z) + 0.04; if (p.y < y0) { p.y = y0; q.v.set(q.v.x * 0.5, -q.v.y * 0.28, q.v.z * 0.5); q.w.multiplyScalar(0.4); if (Math.abs(q.v.y) < 0.35) { q.rest = true; const y = Math.random() * 6.28; q.o.rotation.set(r2() * 0.12, y, r2() * 0.12); } } } } };
  };
  const r2 = () => Math.random() - 0.5;
  // Výchylka kormidla: body za závěsem se otočí kolem něj; bend(s) = zvednutí v rozpětí
  function deflect(g, angle, bend) {
    const { n, prof, rest, half } = g.userData, P = g.attributes.position, h = 11;
    for (let i = 0; i < P.count; i += n) { const s = rest[i * 3] / half, a = angle(s), up = bend ? bend(s) : 0, zy = rest[(i + h) * 3 + 1], zz = rest[(i + h) * 3 + 2], c = Math.cos(a), q = Math.sin(a);
      for (let k = 0; k < n; k++) { const j = (i + k) * 3; let y = rest[j + 1], z = rest[j + 2]; if (k > h) { const dy = y - zy, dz = z - zz; y = zy + dy * c - dz * q; z = zz + dz * c + dy * q; } P.setY(i + k, y + up); P.setZ(i + k, z); } }
    P.needsUpdate = true; g.computeVertexNormals();
  }
  M.makePlane = () => {
    const G = new T.Group(), weave = canvas(128, 128, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const v = (i + j) % 4 < 2, q = g.createLinearGradient(i * 8, j * 8, i * 8 + (v ? 8 : 0), j * 8 + (v ? 0 : 8)); q.addColorStop(0, v ? '#34373d' : '#1b1c20'); q.addColorStop(1, v ? '#23252a' : '#101114'); g.fillStyle = q; g.fillRect(i * 8, j * 8, 8, 8); } });
    weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(3, 16);
    const carbon = new T.MeshPhysicalMaterial({ map: weave, roughness: 0.42, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }), steel = mat(0xc9ccd0, { metalness: 0.8, roughness: 0.3 }), paint = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 }), orange = paint(0xff3d10);
    const chord = (s) => Math.max(0.005, CH * (1 - 0.16 * s) * Math.pow(1 - Math.pow(s, 4.2), 0.6));
    const le = (s) => -0.055 + (CH - chord(s)) * (0.36 + 0.22 * s * s);
    const y = (s) => 0.0165 + s * 0.0787; // výkres výrobce: jediný lom uprostřed, 6° na každou stranu, křídlo leží přímo na trupu
    const gloss = { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.12, envMapIntensity: 0.4, side: T.DoubleSide }, wing = surface(SPAN / 2, chord, y, le, 0.075, [-0.055, CH], 40);
    G.add(...wing.map((g, i) => mesh(g, new T.MeshPhysicalMaterial({ map: wingTexture(!i), ...gloss }))));
    // Trup podle výkresu výrobce: délka 1053 mm, čumák 196 mm před křídlem o průměru asi 31 mm, osa se od čumáku k ocasu zvedá
    const axis = new T.SplineCurve([[-0.251, -0.017], [-0.16, -0.0095], [-0.06, -0.003], [0.03, 0], [0.13, 0.003], [0.4, 0.015], [0.62, 0.021], [0.8, 0.024]].map(([z, h]) => new T.Vector2(z, h))).getPoints(160);
    const mid = (z) => { let i = 1; while (i < 160 && axis[i].x < z) i++; const a = axis[i - 1], b = axis[i]; return a.y + (b.y - a.y) * Math.min(1, Math.max(0, (z - a.x) / (b.x - a.x))); };
    const prof = new T.SplineCurve([[0, -0.251], [0.0034, -0.2498], [0.0062, -0.245], [0.0099, -0.226], [0.0131, -0.19], [0.0149, -0.15], [0.0153, -0.11], [0.0145, -0.068], [0.0122, 0], [0.0095, 0.09], [0.0083, 0.16], [0.0066, 0.36], [0.0052, 0.6], [0.0042, 0.735]].map(([r, z]) => new T.Vector2(r, z))).getPoints(160);
    const rad = (z) => { let i = 1; while (i < 160 && prof[i].y < z) i++; return prof[i].x; };
    const body = (from, to, m, grow = 0) => { const g = new T.LatheGeometry(prof.filter((q) => q.y >= from && q.y <= to).map((q) => new T.Vector2(Math.max(0, q.x + grow), q.y)), 36); g.rotateX(Math.PI / 2); g.scale(1, 1.06, 1); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + mid(P.getZ(i))); g.computeVertexNormals(); G.add(mesh(g, m)); };
    body(-1, 1, carbon); const seam = mesh(new T.TorusGeometry(rad(-0.073) + 0.0001, 0.00035, 6, 40), mat(0x050506), 0, mid(-0.073), -0.073); seam.scale.y = 1.06; G.add(seam); // sundávací kornout
    // Šrouby křídla a páky klapek u kořene
    for (const z of [-0.03, 0.074]) G.add(mesh(new T.CylinderGeometry(0.0035, 0.0035, 0.0016, 14), steel, 0, 0.0225 - (z > 0 ? 0.0035 : 0), z));
    for (const d of [-1, 1]) { const horn = mesh(new T.BoxGeometry(0.0012, 0.009, 0.007), steel, d * 0.022, 0.0255, 0.064); horn.rotation.x = -0.4; const rod = mesh(new T.CylinderGeometry(0.0006, 0.0006, 0.034, 5).rotateX(Math.PI / 2), steel, d * 0.022, 0.0265, 0.047); rod.rotation.x = 0.16; G.add(horn, rod); }
    // Výškovka 332 × 75 mm na pylonu pod nosníkem, směrovka 238 × 100 mm až za ní, obojí holý karbon
    const tail = canvas(512, 128, (g) => { for (let i = 0; i < 128; i++) for (let j = 0; j < 32; j++) { g.fillStyle = (i + j) % 4 < 2 ? '#2c2f34' : '#1c1d21'; g.fillRect(i * 4, j * 4, 4, 4); } g.fillStyle = 'rgba(190,195,200,.55)'; g.fillRect(0, 74, 512, 1.5); }), tm = new T.MeshPhysicalMaterial({ map: tail, ...gloss });
    const EZ = 0.6206, EY = mid(EZ) - 0.018, ch2 = (s) => Math.max(0.004, 0.0749 * Math.pow(1 - s ** 3.6, 0.5)), stab = surface(0.166, ch2, () => EY, (s) => EZ + (0.0749 - ch2(s)) * 0.45, 0.06, [EZ, 0.0749], 14); G.add(...stab.map((g) => mesh(g, tm)));
    { const o = mesh(new T.CylinderGeometry(0.0022, 0.003, 0.017, 14), carbon, 0, EY + 0.0085, EZ + 0.034); o.scale.z = 8; G.add(o); }
    const RZ = 0.7016, ch3 = (s) => Math.max(0.012, 0.1 * Math.pow(1 - s ** 3, 0.42)), rud = surface(0.119, ch3, () => 0, (s) => RZ + (0.1 - ch3(s)) * 0.8, 0.06, [RZ, 0.1], 14), fin = new T.Group(); fin.add(...rud.map((g) => mesh(g, tm))); fin.rotation.z = Math.PI / 2; fin.position.y = mid(RZ); G.add(fin);
    // Karbonová čepelka na konci křídla, za kterou se hází
    { const s = 0.985, o = mesh(new T.CylinderGeometry(0.0085, 0.0085, 0.066, 18), carbon, -SPAN / 2 * s, y(s), le(s) + chord(s) * 0.5); o.scale.x = 0.17; o.rotation.x = 0.12; G.add(o); }
    G.traverse((o) => { if (o.material) o.material.side = T.DoubleSide; });
    // Kormidla: roll, pitch, yaw -1..1, flap v radiánech dolů, load = zatížení křídla v g
    const now = { a: 0, f: 0, e: 0, r: 0, b: 0 }, was = { a: 9, f: 9, e: 9, r: 9, b: 9 };
    G.userData.peg = new T.Vector3(-SPAN / 2 * 0.985, y(0.985), le(0.985) + chord(0.985) * 0.5);
    G.userData.control = (roll, pitch, yaw, flap, load, dt) => { const k = Math.min(1, dt * 18), to = { a: roll * 0.32, f: flap, e: pitch * 0.3, r: yaw * 0.42, b: Math.max(-0.006, Math.min(0.02, load * 0.0035)) }; for (const q in to) now[q] += (to[q] - now[q]) * k; const diff = (...q) => q.some((x) => Math.abs(now[x] - was[x]) > 0.002);
      if (diff('a', 'f', 'b')) { for (const g of wing) deflect(g, (s) => { const m = Math.abs(s); return m < 0.06 || m > 0.9 ? 0 : now.f - Math.sign(s) * now.a * (now.a * s > 0 ? 1 : 0.6); }, (s) => now.b * s * s); was.a = now.a; was.f = now.f; was.b = now.b; }
      if (diff('e')) { for (const g of stab) deflect(g, () => -now.e); was.e = now.e; } if (diff('r')) { for (const g of rud) deflect(g, () => now.r); was.r = now.r; } };
    return G;
  };

  // ---------- Lidé ----------
  M.makePerson = ({ shirt, shorts, cap, skin = 0xe0a582, hair = 0x4a3424, glasses, watch, vest }) => {
    const root = new T.Group(), P = { root }, sk = mat(skin), sh = mat(shirt), pa = mat(shorts), dark = mat(0x222429);
    const body = new T.Group(); body.position.y = 0.88; root.add(body); P.body = body;
    // Hladký tvar z oválných řezů [y, šířka, hloubka, posun dopředu]; u = 0,75 je vpředu. warp(p) dotvaruje body a vrátí barvu.
    const loft = (rows, m, par, seg = 24, warp, fine = 4) => { const v = [], ix = [], uv = [], col = [], q = new T.CatmullRomCurve3(rows.map(([y, w, d]) => new T.Vector3(w, y, d))), qz = new T.CatmullRomCurve3(rows.map(([y, , , z = 0]) => new T.Vector3(z, y, 0))), n = rows.length * fine, p = new T.Vector3();
      for (let j = 0; j <= n; j++) { const a = q.getPoint(j / n), o = qz.getPoint(j / n).x; for (let i = 0; i <= seg; i++) { const t = i / seg * 6.28319; p.set(Math.cos(t) * Math.max(0.0005, a.x), a.y, Math.sin(t) * Math.max(0.0005, a.z) + o); if (warp) col.push(...(warp(p) || [1, 1, 1])); v.push(p.x, p.y, p.z); uv.push(i / seg, j / n); } }
      const S = seg + 1, down = rows[0][0] > rows[rows.length - 1][0]; for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * S + i, b = a + 1; down ? ix.push(a, b, a + S, b, b + S, a + S) : ix.push(a, a + S, b, b, a + S, b + S); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (warp) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
      const N = g.attributes.normal; for (let j = 0; j <= n; j++) { const a = j * S, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
      const o = mesh(g, m); o.receiveShadow = true; par.add(o); return o; };
    // Látka: úplet v barvě a záhyby jako reliéf
    const rr = rand(shirt % 9973 + 11), knit = canvas(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${rr() * 0.08})`; g.fillRect(rr() * 128, rr() * 128, 1, 3); } });
    const folds = canvas(256, 256, (g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); g.filter = 'blur(5px)'; g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = rr() * 256, y = rr() * 256, a = (rr() - 0.5) * 1.5, L = 25 + rr() * 70; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.55)'; g.lineWidth = 3 + rr() * 7; for (const ox of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + Math.cos(a) * L * 0.5, y + 14, x + ox + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } } }); folds.colorSpace = T.NoColorSpace;
    knit.wrapS = knit.wrapT = T.RepeatWrapping; knit.repeat.set(10, 8); sk.roughness = 0.58; for (const m of [sh, pa]) { m.map = knit; m.bumpMap = folds; m.bumpScale = 0.5; }
    const TOR = [[0.0, 0.166, 0.118], [0.12, 0.162, 0.115, -0.008], [0.24, 0.168, 0.117, -0.01], [0.34, 0.186, 0.123, -0.008], [0.43, 0.2, 0.116, 0], [0.485, 0.188, 0.1, 0.006], [0.52, 0.142, 0.083, 0.01], [0.55, 0.086, 0.068, 0.01], [0.568, 0.066, 0.06, 0.008]];
    const chest = (p) => { if (p.z < 0) { p.z -= 0.012 * Math.exp(-(((Math.abs(p.x) - 0.075) / 0.06) ** 2) - ((p.y - 0.37) / 0.07) ** 2); } else p.z += 0.008 * Math.exp(-(((Math.abs(p.x) - 0.09) / 0.05) ** 2) - ((p.y - 0.4) / 0.08) ** 2); };
    loft(TOR, sh, body, 36, chest); loft([[0.552, 0.076, 0.068, 0.009], [0.566, 0.07, 0.064, 0.008], [0.574, 0.061, 0.056, 0.006]], sh, body, 30);
    if (vest) { // Reflexní vesta: véčko, zip, pásky a nápis jsou v textuře
      const v = mat(0xffffff, { roughness: 0.6, bumpMap: folds, bumpScale: 0.8, map: canvas(1024, 512, (g, w, h) => { const C = '#' + vest.toString(16).padStart(6, '0'), S = '#' + shirt.toString(16).padStart(6, '0'), Y = (u) => h * (1 - u); g.fillStyle = C; g.fillRect(0, 0, w, h);
        for (const u of [0.2, 0.47]) { g.fillStyle = '#ff7a1a'; g.fillRect(0, Y(u) - 32, w, 64); g.fillStyle = '#dfe5e8'; g.fillRect(0, Y(u) - 22, w, 44); g.fillStyle = 'rgba(120,135,145,.35)'; for (let x = 0; x < w; x += 8) g.fillRect(x, Y(u) - 22, 2, 44); }
        for (const x of [w * 0.61, w * 0.89, w * 0.16, w * 0.34]) { g.fillStyle = '#dfe5e8'; g.fillRect(x - 13, 0, 26, Y(0.47)); }
        g.fillStyle = S; g.beginPath(); g.moveTo(w * 0.75 - 84, 0); g.lineTo(w * 0.75, h * 0.36); g.lineTo(w * 0.75 + 84, 0); g.fill(); g.strokeStyle = '#d9a900'; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#3a3d42'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.75, h * 0.36); g.lineTo(w * 0.75, h); g.stroke();
        g.translate(w * 0.25, h * 0.36); g.scale(-1, 1); g.fillStyle = '#17181b'; g.font = '700 46px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText('TRENÉR', 0, 0); }) }); v.map.wrapS = T.RepeatWrapping;
      loft(TOR.slice(0, 7).map(([y, w, d, z = 0]) => [y + (y < 0.1 ? 0.035 : 0), w + 0.01, d + 0.012, z]), v, body, 40, chest); }
    else { const o = new T.Mesh(new T.PlaneGeometry(0.2, 0.075, 12, 1), mat(0xffffff, { transparent: true, map: canvas(512, 192, (g) => { g.clearRect(0, 0, 512, 192); g.fillStyle = '#ff4a1c'; g.font = 'italic 900 150px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAAT', 256, 100); }) })), P0 = o.geometry.attributes.position; for (let i = 0; i < P0.count; i++) { const x = P0.getX(i); P0.setZ(i, -x * x * 2.6); } o.position.set(0, 0.36, 0.128); body.add(o); }
    // Kraťasy
    loft([[-0.1, 0.03, 0.05], [-0.085, 0.13, 0.098], [-0.03, 0.172, 0.12], [0.03, 0.172, 0.123], [0.06, 0.168, 0.12]], pa, body, 32); loft([[0.035, 0.171, 0.123, -0.002], [0.05, 0.1725, 0.1245, -0.003], [0.066, 0.17, 0.122, -0.004]], mat(0x3a2b1e, { roughness: 0.6 }), body, 32); body.add(mesh(new T.BoxGeometry(0.04, 0.03, 0.008), mat(0xb9bcc0, { metalness: 0.8, roughness: 0.3 }), 0, 0.05, -0.128));
    const head = new T.Group(); head.position.y = 0.678; body.add(head); P.head = head; const flesh = mat(skin, { roughness: 0.55, vertexColors: true });
    loft([[-0.16, 0.07, 0.064, 0.014], [-0.12, 0.054, 0.056, 0.014], [-0.07, 0.05, 0.054, 0.012], [-0.02, 0.052, 0.058, 0.012]], sk, body).position.y = 0.678;
    // Obličej: vejčitá hlava dotvarovaná nosem, obočím, lícními kostmi, rty a bradou
    const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((Math.abs(x) - cx) / sx) ** 2) - ((y - cy) / sy) ** 2), beard = vest ? 0.42 : 0.12;
    loft([[-0.086, 0.004, 0.006, -0.05], [-0.082, 0.026, 0.034, -0.048], [-0.066, 0.046, 0.06, -0.032], [-0.035, 0.062, 0.081, -0.014], [0.01, 0.071, 0.094, -0.002], [0.055, 0.077, 0.101, 0.003], [0.105, 0.078, 0.101, 0.006], [0.145, 0.063, 0.083, 0.008], [0.168, 0.03, 0.04, 0.008], [0.173, 0.001, 0.001, 0.008]], flesh, head, 96, (p) => {
      const { x, y } = p; if (p.z > -0.015) { const b = beard * Math.max(0, Math.min(1, (0.012 - y) / 0.03)); return [1 - b * 0.45, 1 - b * 0.5, 1 - b * 0.5]; }
      const f = Math.min(1, (-0.015 - p.z) / 0.035), ramp = Math.max(0, Math.min(1, (0.062 - y) / 0.058)), nose = y > 0.003 ? ramp : Math.exp(-(((y - 0.003) / 0.0055) ** 2));
      p.z -= f * (0.027 * nose * Math.exp(-((x / (0.0075 + 0.005 * ramp)) ** 2)) + 0.009 * bump(x, y, 0.0125, 0.004, 0.006, 0.007) + 0.006 * bump(x, y, 0.028, 0.071, 0.024, 0.009) - 0.008 * bump(x, y, 0.031, 0.05, 0.014, 0.011) + 0.005 * bump(x, y, 0.044, 0.018, 0.018, 0.014) + 0.0055 * bump(x, y, 0, -0.033, 0.017, 0.0045) + 0.0065 * bump(x, y, 0, -0.0455, 0.015, 0.0055) - 0.004 * bump(x, y, 0, -0.0392, 0.022, 0.0022) - 0.004 * bump(x, y, 0, -0.057, 0.02, 0.006) + 0.007 * bump(x, y, 0, -0.074, 0.018, 0.011));
      p.x *= 1 + 0.035 * bump(x, y, 0.06, 0.02, 0.03, 0.015); const lip = Math.max(bump(x, y, 0, -0.034, 0.019, 0.0042), bump(x, y, 0, -0.0455, 0.0165, 0.005)), red = 0.5 * nose * Math.exp(-((x / 0.014) ** 2)) + 0.45 * bump(x, y, 0.042, 0.012, 0.02, 0.014), st = beard * Math.max(0, Math.min(1, (-0.012 - y + Math.max(0, Math.abs(x) - 0.03) * 0.9) / 0.012)) * (1 - lip);
      return [(1 - 0.12 * lip) * (1 - st * 0.55), (1 - 0.42 * lip - 0.12 * red) * (1 - st * 0.6), (1 - 0.40 * lip - 0.12 * red) * (1 - st * 0.58)]; }, 8);
    const hm = mat(hair, { roughness: 0.95, bumpMap: folds, bumpScale: 4 });
    for (const d of [-1, 1]) { const ear = new T.Group(); ear.position.set(d * 0.078, 0.032, 0.008); ear.rotation.set(0.12, d * 0.35, 0); const rim = mesh(new T.TorusGeometry(0.0165, 0.0045, 8, 20, 4.6).rotateY(Math.PI / 2), sk); rim.scale.set(1, 1.35, 1); rim.rotation.x = -0.8; const cup = mesh(new T.SphereGeometry(0.015, 12, 10), sk, 0, -0.003, 0); cup.scale.set(0.35, 1.25, 0.9); ear.add(rim, cup, mesh(new T.SphereGeometry(0.0075, 10, 8), sk, 0, -0.022, -0.004)); head.add(ear);
      const br = mesh(new T.CapsuleGeometry(0.0042, 0.026, 4, 10), hm, d * 0.031, 0.077, -0.1); br.rotation.set(0, d * 0.3, Math.PI / 2 + d * 0.14); br.scale.z = 0.7; head.add(br); const sb = mesh(new T.CapsuleGeometry(0.007, 0.026, 4, 8), hm, d * 0.0735, 0.036, -0.012); sb.scale.x = 0.45; head.add(sb); }
    loft([[-0.045, 0.044, 0.03, 0.062], [-0.01, 0.066, 0.05, 0.052], [0.04, 0.08, 0.078, 0.032], [0.09, 0.083, 0.095, 0.017], [0.15, 0.068, 0.085, 0.01], [0.18, 0.004, 0.004, 0.01]], hm, head);
    if (cap) { const hex = '#' + cap.toString(16).padStart(6, '0'), accent = cap === 0xff4a1c ? '#fff' : '#ff4a1c', c = mat(0xffffff, { bumpMap: knit, bumpScale: 0.6, map: canvas(1024, 256, (g, w, h) => { g.fillStyle = hex; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo((i + 0.5) * w / 6 + 0.5, 0); g.lineTo((i + 0.5) * w / 6, h); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.setLineDash([7, 5]); for (const o of [-9, 9]) { g.beginPath(); g.moveTo((i + 0.5) * w / 6 + o, 0); g.lineTo((i + 0.5) * w / 6 + o, h); g.stroke(); } g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.45)'; }
        g.fillStyle = accent; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(w * 0.75 + Math.cos(k * 1.0472) * 62, h * 0.6 + Math.sin(k * 1.0472) * 44); g.fill(); g.fillStyle = accent === '#fff' ? hex : '#fff'; g.font = 'italic 900 46px Bahnschrift, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(w * 0.75, h * 0.61); g.scale(-1, 1); g.fillText('F3K', -3, 0); g.restore(); }) });
      loft([[0.08, 0.0865, 0.109, 0.005], [0.095, 0.0885, 0.111, 0.005], [0.125, 0.0865, 0.108, 0.006], [0.16, 0.071, 0.088, 0.008], [0.186, 0.04, 0.05, 0.008], [0.196, 0.001, 0.001, 0.008]], c, head, 48); head.add(mesh(new T.SphereGeometry(0.007, 10, 8), mat(cap), 0, 0.197, 0.008));
      // Kšilt: prohnutá skořepina navázaná na okraj čepice
      { const U = 28, V2 = 8, v = [], ix = []; for (let j = 0; j <= V2; j++) for (let i = 0; i <= U; i++) { const f = (i / U * 2 - 1) * 1.12, k = j / V2, L = 0.074 * Math.pow(Math.max(0, Math.cos(f / 1.12 * 1.5708)), 0.55), x = Math.sin(f) * 0.0875 * (1 + 0.05 * k); v.push(x, 0.0875 - x * x * 2.4 * (0.35 + k * 0.65) - 0.016 * k, -Math.cos(f) * 0.11 + 0.005 - L * k); if (i && j) { const a = j * (U + 1) + i; ix.push(a - U - 2, a - 1, a - U - 1, a - U - 1, a - 1, a); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const up = mesh(g, mat(cap, { side: T.DoubleSide })), lo = up.clone(); lo.position.y = -0.003; head.add(up, lo); } }
    if (glasses) { // Sportovní brýle: jedno zahnuté zrcadlové sklo, obruba a nožičky
      const U = 36, v = [], ix = [], lens = new T.MeshPhysicalMaterial({ color: vest ? 0x10141a : 0x5a2208, roughness: 0.04, metalness: 0.75, envMapIntensity: 2.4, clearcoat: 1, side: T.DoubleSide }), fr = mat(0x111215, { roughness: 0.4 }), at = (u, y) => { const f = u * 1.18; return [Math.sin(f) * 0.0835, y, -Math.cos(f) * 0.112 + 0.008]; }, topY = (u) => 0.0665 - 0.004 * u * u, botY = (u) => 0.029 + 0.02 * Math.exp(-((u / 0.13) ** 2)) + 0.018 * Math.pow(Math.abs(u), 5);
      for (let i = 0; i <= U; i++) { const u = i / U * 2 - 1; v.push(...at(u, topY(u)), ...at(u, botY(u))); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); head.add(mesh(g, lens));
      for (const y of [topY, botY]) head.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const u = i / 20 - 1; return new T.Vector3(...at(u, y(u))); })), 60, y === topY ? 0.0022 : 0.0012, 6), fr)); for (const d of [-1, 1]) { const t = mesh(new T.BoxGeometry(0.003, 0.009, 0.05), fr, d * 0.0805, 0.056, -0.012); head.add(t); } }
    const mouth = mesh(new T.SphereGeometry(0.02, 16, 12), mat(0x5a1c1a), 0, -0.0395, -0.0935); mouth.scale.set(1, 0.15, 0.4); head.add(mouth); P.mouth = mouth;
    const joint = (x, yy, l1, parent) => { const a = new T.Group(); a.position.set(x, yy, 0); parent.add(a); const b = new T.Group(); b.position.y = -l1; a.add(b); return { a, b }; };
    const arm = (x) => { const d = Math.sign(x), l = joint(x * 0.83, 0.462, 0.27, body); loft([[0.054, 0.001, 0.001], [0.046, 0.034, 0.038], [0.02, 0.054, 0.058], [-0.03, 0.058, 0.062], [-0.1, 0.056, 0.06], [-0.18, 0.058, 0.061], [-0.183, 0.053, 0.056], [-0.17, 0.05, 0.053]], sh, l.a, 26); loft([[-0.14, 0.041, 0.044], [-0.22, 0.038, 0.041], [-0.275, 0.036, 0.039]], sk, l.a);
      loft([[0.02, 0.034, 0.036], [-0.03, 0.038, 0.041], [-0.1, 0.037, 0.037], [-0.19, 0.027, 0.026], [-0.235, 0.025, 0.021]], sk, l.b); const h = new T.Group(); h.position.y = -0.235; l.b.add(h); loft([[0.01, 0.024, 0.02], [-0.03, 0.02, 0.038], [-0.075, 0.017, 0.042], [-0.09, 0.012, 0.036]], sk, h, 14);
      l.h = h; l.f = [0, 1, 2, 3].map((i) => { const g = new T.Group(), g2 = new T.Group(), L = 0.036 - Math.abs(i - 1.4) * 0.004; g.position.set(0, -0.086, -0.028 + i * 0.0185); g2.position.y = -L; g.add(mesh(new T.CapsuleGeometry(0.0085, L, 4, 10).translate(0, -L / 2, 0), sk), g2); g2.add(mesh(new T.CapsuleGeometry(0.0078, L * 0.95, 4, 10).translate(0, -L / 2, 0), sk)); h.add(g); return [g, g2]; });
      const th = new T.Group(); th.position.set(-d * 0.006, -0.03, -0.034); th.add(mesh(new T.CapsuleGeometry(0.0095, 0.052, 5, 10).translate(0, -0.026, 0), sk)); h.add(th); const heel = mesh(new T.SphereGeometry(0.019, 12, 10), sk, -d * 0.004, -0.03, -0.022); heel.scale.set(0.9, 1.4, 1); h.add(heel); l.th = th; l.d = d;
      l.curl = (a, b = a) => { for (const [g, g2] of l.f) { g.rotation.z = -d * a; g2.rotation.z = -d * b; } }; l.rest = () => { h.quaternion.identity(); l.curl(0.22, 0.35); th.rotation.set(0.45, 0, -d * 0.1); th.scale.y = 1; }; l.rest(); return l; };
    P.armL = arm(-0.23); P.armR = arm(0.23);
    const sock = mat(0xe9e8e2), sole = mat(0xe6e4dc), shoe = mat(0x2a2d33, { roughness: 0.7 });
    const leg = (x) => { const l = joint(x, 0.9, 0.43, root); loft([[0.0, 0.06, 0.09], [-0.045, 0.086, 0.112], [-0.12, 0.092, 0.112], [-0.25, 0.088, 0.1], [-0.385, 0.092, 0.1], [-0.39, 0.086, 0.094], [-0.37, 0.08, 0.088]], pa, l.a, 28); l.a.add(mesh(new T.BoxGeometry(0.006, 0.1, 0.085), pa, Math.sign(x) * 0.09, -0.2, 0)); loft([[-0.34, 0.056, 0.062], [-0.43, 0.05, 0.057]], sk, l.a);
      loft([[0.03, 0.047, 0.053], [-0.02, 0.05, 0.055, -0.003], [-0.1, 0.053, 0.06, 0.012], [-0.2, 0.046, 0.05, 0.01], [-0.33, 0.032, 0.036, 0.004], [-0.4, 0.033, 0.04]], sk, l.b); loft([[-0.31, 0.036, 0.04, 0.004], [-0.4, 0.037, 0.044]], sock, l.b);
      const s = new T.Group(); s.position.y = -0.43; l.b.add(s); const f = (rows, m) => { const o = loft(rows, m, s, 20); o.rotation.x = -Math.PI / 2; return o; }; f([[-0.085, 0.012, 0.018, 0.005], [-0.07, 0.036, 0.04, 0.008], [-0.01, 0.041, 0.05, 0.014], [0.05, 0.043, 0.04, 0.004], [0.12, 0.049, 0.031, -0.006], [0.165, 0.042, 0.024, -0.012], [0.19, 0.014, 0.012, -0.016]], shoe); const g = f([[-0.09, 0.02, 0.011], [-0.06, 0.042, 0.013], [0.05, 0.044, 0.013], [0.12, 0.053, 0.013], [0.17, 0.045, 0.013], [0.198, 0.016, 0.009]], sole); g.position.y = -0.03; const lace = mat(0xf2f2ee), ac = mat(cap || 0xff4a1c); for (let i = 0; i < 4; i++) { const o = mesh(new T.CapsuleGeometry(0.0028, 0.034, 3, 6), lace, 0, 0.03 - i * 0.0065, -0.045 - i * 0.02); o.rotation.set(0, i % 2 ? 0.25 : -0.25, Math.PI / 2); s.add(o); } for (const d of [-1, 1]) { const o = mesh(new T.BoxGeometry(0.004, 0.012, 0.07), ac, d * 0.044, -0.004, -0.03); o.rotation.x = 0.35; s.add(o); } return l; };
    P.legL = leg(-0.095); P.legR = leg(0.095);
    if (watch) P.armL.b.add(mesh(new T.CylinderGeometry(0.032, 0.032, 0.024, 18), mat(0x1b1c1f), 0, -0.2, 0), mesh(new T.CylinderGeometry(0.021, 0.021, 0.012, 18).rotateZ(Math.PI / 2), mat(0xffd21f), -0.034, -0.2, 0));
    // Jeti Duplex DS-12 Carbon Red (194 × 215 mm): červený kovový rám, karbonový panel, displej nahoře uprostřed. Líc míří k pilotovi (+z).
    P.tx = new T.Group(); const TX = [[-0.074, -0.1055], [0.074, -0.1055], [0.0955, -0.076], [0.0955, 0.054], [0.086, 0.0625], [0.057, 0.064], [0.051, 0.072], [0.050, 0.101], [0.044, 0.1075], [-0.044, 0.1075], [-0.050, 0.101], [-0.051, 0.072], [-0.057, 0.064], [-0.086, 0.0625], [-0.0955, 0.054], [-0.0955, -0.076]], sticks = [];
    { const red = new T.MeshPhysicalMaterial({ color: 0xd9120c, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 }), blk = mat(0x101114, { roughness: 0.5 }), al = mat(0xc9cdd1, { metalness: 0.9, roughness: 0.25 }), add = (g, m, x, y, z) => { const o = mesh(g, m, x, y, z); P.tx.add(o); return o; }, shape = (k) => new T.Shape(TX.map(([x, y]) => new T.Vector2(x * k, y * k)));
      add(new T.ExtrudeGeometry(shape(0.985), { depth: 0.036, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.003, bevelSegments: 3 }), red, 0, 0, -0.018);
      const face = canvas(776, 860, (g, w, h) => { const X = (x) => (x + 0.097) * 4000, Y = (y) => (0.1075 - y) * 4000; for (let i = 0; i < 98; i++) for (let j = 0; j < 108; j++) { g.fillStyle = (i + j) % 4 < 2 ? '#2a2c31' : '#17181b'; g.fillRect(i * 8, j * 8, 8, 8); }
        g.lineWidth = 5; for (const d of [-1, 1]) { g.fillStyle = '#0c0d0f'; g.beginPath(); g.arc(X(d * 0.06), Y(0.002), 102, 0, 7); g.fill(); g.strokeStyle = '#d5d9dc'; g.stroke(); }
        g.fillStyle = '#08090a'; g.fillRect(X(-0.041), Y(0.099), 328, 268); const sc = g.createLinearGradient(0, Y(0.094), 0, Y(0.04)); sc.addColorStop(0, '#e8efe9'); sc.addColorStop(1, '#b9c9c4'); g.fillStyle = sc; g.fillRect(X(-0.036), Y(0.094), 288, 208); g.fillStyle = '#23303a'; g.font = '700 30px Bahnschrift, Arial'; g.fillText('MAAT 4', X(-0.033), Y(0.084)); g.font = '700 54px Bahnschrift, Arial'; g.fillText('10:00', X(-0.033), Y(0.066)); g.font = '600 24px Bahnschrift, Arial'; g.fillText('Vario  Rx 4,1 V', X(-0.033), Y(0.054)); g.fillStyle = '#d9120c'; g.fillRect(X(0.012), Y(0.092), 84, 34); g.fillStyle = '#fff'; g.font = '700 25px Bahnschrift, Arial'; g.fillText('F3K', X(0.0165), Y(0.0855));
        g.textAlign = 'center'; g.fillStyle = '#e9ecee'; g.font = '700 46px Bahnschrift, Arial'; g.fillText('duplex', X(0), Y(-0.079)); g.font = '600 20px Bahnschrift, Arial'; g.fillText('DS-12', X(0), Y(-0.088)); g.strokeStyle = '#d9120c'; g.lineWidth = 9; g.beginPath(); g.arc(X(0), Y(-0.048), 40, 0, 7); g.stroke(); g.strokeStyle = '#dfe3e6'; g.lineWidth = 6; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(X(d * 0.013), Y(-0.043 - i * 0.004)); g.lineTo(X(d * (0.034 - i * 0.005)), Y(-0.040 - i * 0.004)); g.stroke(); } g.fillStyle = '#54e07a'; g.beginPath(); g.arc(X(0), Y(-0.066), 7, 0, 7); g.fill();
        g.fillStyle = '#050506'; for (let r = 1; r < 4; r++) for (let i = 0; i < r * 6; i++) { g.beginPath(); g.arc(X(-0.068) + Math.cos(i / r) * r * 11, Y(-0.07) + Math.sin(i / r) * r * 11, 4, 0, 7); g.fill(); } });
      const pg = new T.ShapeGeometry(shape(0.93)), P2 = pg.attributes.position, U2 = pg.attributes.uv; for (let i = 0; i < P2.count; i++) U2.setXY(i, (P2.getX(i) + 0.097) / 0.194, (P2.getY(i) + 0.1075) / 0.215); add(pg, new T.MeshPhysicalMaterial({ map: face, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12 }), 0, 0, 0.0216);
      for (const d of [-1, 1]) { const st = new T.Group(); st.position.set(d * 0.06, 0.002, 0.018); add(new T.SphereGeometry(0.013, 18, 12), blk, d * 0.06, 0.002, 0.016); st.add(mesh(new T.CylinderGeometry(0.0024, 0.0024, 0.026, 10).rotateX(Math.PI / 2), al, 0, 0, 0.013), mesh(new T.CylinderGeometry(0.0055, 0.0045, 0.008, 14).rotateX(Math.PI / 2), al, 0, 0, 0.026)); P.tx.add(st); sticks.push(st);
        for (const [x, y, a] of [[0.077, 0.066, 0.2], [0.09, 0.061, 0.5]]) { const q = add(new T.CylinderGeometry(0.0016, 0.0026, 0.026, 8), al, d * (x + 0.003), y + 0.012, 0.004); q.rotation.z = -d * a; } add(new T.CylinderGeometry(0.007, 0.007, 0.012, 16).rotateX(Math.PI / 2), blk, d * 0.082, 0.043, 0.026); add(new T.CylinderGeometry(0.005, 0.0055, 0.01, 14).rotateX(Math.PI / 2), blk, d * 0.02, -0.025, 0.026); add(new T.BoxGeometry(0.014, 0.008, 0.02), blk, d * 0.046, -0.1085, 0); }
      for (let i = 0; i < 5; i++) add(new T.CylinderGeometry(0.0036, 0.0036, 0.004, 12).rotateX(Math.PI / 2), blk, -0.024 + i * 0.012, 0.0335, 0.023); add(new T.CylinderGeometry(0.0125, 0.0125, 0.006, 24).rotateX(Math.PI / 2), blk, 0.066, -0.066, 0.024); add(new T.CylinderGeometry(0.004, 0.004, 0.005, 12).rotateX(Math.PI / 2), al, 0, -0.006, 0.024); }
    body.add(P.tx); P.tx.visible = false;
    // Ruce se dopočítávají: rameno a loket tak, aby zápěstí bylo přesně na místě (vše v prostoru trupu)
    const DOWN = new T.Vector3(0, -1, 0), q1 = new T.Quaternion(), q2 = new T.Quaternion(), qh = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), bm = new T.Matrix4(), A1 = 0.27, A2 = 0.235;
    const reach = (l, wrist, hand) => { const S = l.a.position; v1.copy(wrist).sub(S); const D = Math.min(A1 + A2 - 0.002, Math.max(0.09, v1.length())); v1.normalize(); const along = (A1 * A1 - A2 * A2 + D * D) / (2 * D), off = Math.sqrt(Math.max(0, A1 * A1 - along * along)); v2.set(l.d * 0.55, -1, 0.5); v2.addScaledVector(v1, -v2.dot(v1)).normalize();
      v3.copy(v1).multiplyScalar(along).addScaledVector(v2, off); v4.copy(v1).multiplyScalar(D).sub(v3).normalize(); q1.setFromUnitVectors(DOWN, v3.normalize()); q2.setFromUnitVectors(DOWN, v4); l.a.quaternion.copy(q1); l.b.quaternion.copy(q1).invert().multiply(q2); if (hand) l.h.quaternion.copy(q2).invert().multiply(hand); };
    const F = new T.Vector3(0, 0.25, -0.968), w = new T.Vector3(), tip = new T.Vector3();
    // Držení vysílačky: dlaň na boku, prsty za tělem, palec na kniplu
    const hold = (l) => { const d = l.d, st = sticks[d < 0 ? 0 : 1]; P.tx.updateMatrix(); w.set(d * 0.1145, -0.030, -0.006).addScaledVector(F, -0.058); bm.makeBasis(v1.set(1, 0, 0), v2.copy(F).negate(), v3.set(0, -0.968, -0.25)); qh.setFromRotationMatrix(bm).premultiply(P.tx.quaternion); const W0 = w.clone().applyMatrix4(P.tx.matrix), Q0 = qh.clone(); reach(l, W0, Q0); l.curl(1.15, 0.75);
      st.updateMatrix(); tip.set(d * 0.003, 0, 0.036).applyMatrix4(st.matrix).applyMatrix4(P.tx.matrix).sub(W0).applyQuaternion(Q0.invert()).sub(l.th.position); const L = tip.length(); l.th.quaternion.setFromUnitVectors(DOWN, tip.normalize()); l.th.scale.y = L / 0.056; };
    const txAt = (x, y, z, rx = -0.8, ry = 0, rz = 0) => { P.tx.position.set(x, y, z); P.tx.rotation.set(rx, ry, rz); };
    P.sticks = (roll, pitch, yaw) => { sticks[1].rotation.set(pitch * 0.38, roll * 0.38, 0); sticks[0].rotation.set(0, yaw * 0.38, 0); };
    // Pravá ruka chytne bod ve světě (kolík na křídle)
    P.grab = (at) => { root.updateMatrixWorld(true); const q = body.worldToLocal(tip.copy(at)), S = P.armR.a.position; v1.copy(q).sub(S); const L = v1.length(); w.copy(q).addScaledVector(v1.normalize(), -0.105); if (L > 0.72) return; reach(P.armR, w.clone()); P.armR.h.quaternion.identity(); P.armR.curl(1.0, 1.2); P.armR.th.rotation.set(0.1, 0, -0.9); };
    // Pózy
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    // Dlaň sevřená kolem tyče v bodě at; dir je směr tyče na straně palce
    P.grip = (at, dir) => { root.updateMatrixWorld(true); body.getWorldQuaternion(qh).invert(); const n = v1.copy(dir).applyQuaternion(qh).normalize().clone(), y = new T.Vector3(0.4, 0, 0.92); y.addScaledVector(n, -y.dot(n)).normalize(); const z = n.negate(), q = new T.Quaternion().setFromRotationMatrix(bm.makeBasis(new T.Vector3().crossVectors(y, z), y, z)), k = new T.Vector3(-0.024, -0.088, 0).applyQuaternion(q);
      reach(P.armR, body.worldToLocal(tip.copy(at)).sub(k).clone(), q); P.armR.curl(1.45, 1.5); P.armR.th.rotation.set(0.35, 0, -1.0); };
    P.pose = (name, t = 0, look = 0) => {
      const s = (l, x, z, bx = 0) => { l.a.rotation.set(x, 0, z); l.b.rotation.set(bx, 0, 0); if (l.rest) l.rest(); }; txAt(0, 0.2, -0.31);
      body.rotation.set(0, 0, 0); s(P.legL, 0, -0.05); s(P.legR, 0, 0.05); head.rotation.set(0, 0, 0); P.root.position.y = 0;
      if (name === 'run') { const w = Math.sin(t * 13); s(P.legL, w * 0.9, 0, -0.5 - w * 0.5); s(P.legR, -w * 0.9, 0, -0.5 + w * 0.5); s(P.armL, -w * 0.8, -0.15, 1.4); s(P.armR, w * 0.8, 0.15, 1.4); body.rotation.x = -0.12; P.root.position.y = Math.abs(w) * 0.05; txAt(-0.13, 0.2 + w * 0.02, -0.28, -0.6, 0.25); }
      if (name === 'fly') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 0.5, -0.35, 1.0); head.rotation.x = look; }
      if (name === 'aim') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 0, 1.35); body.rotation.y = -0.1; }
      // Chůze s letadlem v pravé ruce; t = počet kroků, look = délka kroku 0..1
      if (name === 'walk' || name === 'runup') {
        const w = -Math.cos(Math.PI * t) * look, run = name === 'runup', A = run ? 0.85 : 0.5, bend = (x) => -0.12 - Math.max(0, -x) * (run ? 0.9 : 0.35);
        s(P.legL, w * A, 0, bend(w)); s(P.legR, -w * A, 0, bend(-w)); s(P.armL, run ? -w * 0.7 : 0.5, run ? -0.35 : 0.35, 1); s(P.armR, 0, run ? 1.5 : 1.35);
        body.rotation.set(run ? -0.16 * look : -0.03, run ? -0.3 * look : -0.1, 0); P.root.position.y = Math.abs(Math.sin(Math.PI * t)) * (run ? 0.07 : 0.025) * look; if (run) txAt(-0.15, 0.2 + w * 0.02, -0.27, -0.6, 0.3);
      }
      if (name === 'stroll') { txAt(-0.13, 0.17, -0.28, -0.7, 0.2); const w = -Math.cos(Math.PI * t) * look; s(P.legL, w * 0.5, 0, -0.12 - Math.max(0, -w) * 0.4); s(P.legR, -w * 0.5, 0, -0.12 - Math.max(0, w) * 0.4); s(P.armL, -w * 0.4, -0.1, 0.25); s(P.armR, w * 0.4, 0.1, 0.25); P.root.position.y = Math.abs(Math.sin(Math.PI * t)) * 0.025 * look; }
      // Otočka na levé noze: ta stojí, pravá visí ve vzduchu a obíhá; look = průběh 0..1
      if (name === 'pivot') { const h = Math.sin(Math.PI * clamp01(look)); s(P.legL, 0.05, 0.1, -0.12); s(P.legR, -0.35 - 0.2 * h, 0.28 + 0.3 * h, -0.5 - 0.6 * h); s(P.armL, 0.35, -1.0, 0.5); s(P.armR, 0, 1.6); body.rotation.set(-0.05, 0, 0.16); txAt(-0.2, 0.22, -0.27, -0.5, 0.4, 0.15); }
      if (name === 'catch') { s(P.armL, 0.5, 0.35, 1.0); s(P.armR, 2.5, 0.1); head.rotation.x = 0.4; }
      if (name === 'idle') { s(P.armL, 0.7, 0.2, 1.3); s(P.armR, Math.sin(t * 1.3) * 0.06, 0.12, 0.15); head.rotation.x = look; }
      if (name === 'show') { s(P.armL, Math.sin(t * 1.3) * 0.05, -0.14, 0.22); head.rotation.y = Math.sin(t * 0.5) * 0.12; }
      if (name === 'point') { s(P.armR, 1.5 + look + Math.sin(t * 14) * 0.07, 0); s(P.armL, 0.7, 0.2, 1.3); head.rotation.x = look; }
      if (name === 'yell') { s(P.armL, 2.6, -0.35, 0.6 + Math.sin(t * 11) * 0.3); s(P.armR, 2.6, 0.35, 0.6 - Math.sin(t * 11) * 0.3); head.rotation.x = look; }
      if (P.tx.visible) { hold(P.armL); if (name === 'fly') hold(P.armR); }
    };
    P.pose('idle'); return P;
  };

  // Káně, které krouží ve stoupáku
  M.makeBird = () => { const g = new T.Group(), b = mat(0x4a3626, { side: T.DoubleSide }), pale = mat(0xb79c7c, { side: T.DoubleSide });
    // Široká křídla s prstovitými letkami, vějířovitý ocas
    const flat = (pts, m, y) => { const o = new T.Mesh(new T.ShapeGeometry(new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)))).rotateX(-Math.PI / 2), m), P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, y(P.getX(i))); o.geometry.computeVertexNormals(); return o; };
    const lift = (x) => Math.abs(x) * 0.16 + x * x * 0.08; for (const s of [-1, 1]) { const F = [[0, -0.12], [0.25, -0.17], [0.42, -0.15], [0.68, -0.08], [0.60, -0.045], [0.70, 0], [0.60, 0.02], [0.66, 0.07], [0.56, 0.07], [0.58, 0.13], [0.42, 0.14], [0.2, 0.15], [0, 0.12]].map(([x, z]) => [x * s, z]); g.add(flat(F, b, lift)); g.add(flat([[0.05, -0.05], [0.4, -0.07], [0.44, 0.06], [0.05, 0.06]].map(([x, z]) => [x * s, z]), pale, (x) => lift(x) - 0.006)); }
    g.add(flat([[-0.03, 0.12], [0.03, 0.12], [0.13, 0.36], [0, 0.40], [-0.13, 0.36]], b, () => 0.005)); const t = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), b); t.scale.set(0.85, 0.8, 3); const h = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), b); h.position.set(0, 0.01, -0.23); g.add(t, h); return g; };
  window.MODELS = M;
})();
