// Zázemí letiště podle plánku a fotek klubu: přístřešek, kontejner, sítě, stůl, ohniště, rukáv a žluté Citigo.
(function () {
  'use strict';
  const T = THREE, A = {};
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  const rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const paint = (w, h, draw) => { const t = KRAJINA.texOf(KRAJINA.canvas(w, h, draw)); return t; };
  // Trám mezi dvěma body
  const beam = (a, b, w, m) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), d = new T.Vector3().subVectors(q, p), o = mesh(new T.BoxGeometry(w, d.length(), w), m); o.position.copy(p).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; };

  // ---------- Škoda Citigo ----------
  // Karoserie je hladký plášť z vodorovných řezů, na něj se promítá lak, okna a světla z boku, shora, zepředu a zezadu.
  A.makeCitigo = () => {
    const G = new T.Group(), YEL = '#f0b400', DARK = '#14181c';
    //        výška, předek, zadek, půlka šířky, hranatost
    const RAW = [[0.14, 1.58, -1.60, 0.70, 5], [0.18, 1.69, -1.69, 0.77, 5], [0.31, 1.755, -1.755, 0.80, 5], [0.48, 1.775, -1.775, 0.818, 5], [0.60, 1.77, -1.775, 0.822, 5], [0.70, 1.74, -1.765, 0.82, 5], [0.77, 1.68, -1.755, 0.815, 5], [0.825, 1.57, -1.75, 0.81, 5], [0.87, 1.42, -1.74, 0.805, 5], [0.91, 1.24, -1.735, 0.798, 5.2], [0.945, 1.08, -1.73, 0.785, 5.5], [0.975, 0.99, -1.725, 0.765, 6], [1.05, 0.88, -1.71, 0.748, 6], [1.15, 0.735, -1.685, 0.725, 6], [1.25, 0.585, -1.655, 0.70, 6], [1.33, 0.455, -1.625, 0.672, 6], [1.385, 0.34, -1.59, 0.64, 5.5], [1.425, 0.2, -1.53, 0.59, 5], [1.452, 0.0, -1.43, 0.50, 4.5], [1.468, -0.22, -1.25, 0.36, 4], [1.474, -0.45, -1.0, 0.18, 3]];
    const spl = [0, 1, 2, 3, 4].map((k) => new T.CatmullRomCurve3(RAW.map((q, i) => new T.Vector3(q[k], i, 0)))), RINGS = Array.from({ length: 81 }, (_, i) => spl.map((c) => c.getPoint(i / 80).x));
    const N = 256, P = [], idx = [], sp = (v, n) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n);
    RINGS.forEach(([y, f, r, w, n]) => { for (let i = 0; i < N; i++) { const a = i / N * 6.28319, cx = (f + r) / 2, l = (f - r) / 2, X = cx + sp(Math.cos(a), n) * l; P.push(X, y, sp(Math.sin(a), n) * w * (1 - 0.05 * Math.max(0, (X - 0.9) / 0.9))); } });
    for (let j = 0; j < RINGS.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
    const top = P.length / 3; P.push(-0.72, 1.476, 0); for (let i = 0; i < N; i++) idx.push((RINGS.length - 1) * N + i, top, (RINGS.length - 1) * N + (i + 1) % N);
    const base = new T.BufferGeometry(); base.setAttribute('position', new T.Float32BufferAttribute(P, 3)); base.setIndex(idx); base.computeVertexNormals();
    const q = base.toNonIndexed(), p = q.attributes.position, nr = q.attributes.normal, side = [[], [], [], []];
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.sub(a)).normalize(); const X = p.getX(i), Y = p.getY(i), end = (X > 1.42 && Y > 0.54 && Y < 0.825) || (X < -1.56 && Y > 0.66 && Y < 1.03) || (Math.abs(n.x) > 0.5 && n.y < 0.75 && Math.abs(X) > 1.36); const k = end ? (X > 0 ? 2 : 3) : Math.abs(n.z) > 0.6 ? 0 : n.y > 0.42 && X > -1.3 ? 1 : n.x > 0 ? 2 : 3; side[k].push(i, i + 1, i + 2); }
    const uv = [(x, y) => [(x + 1.78) / 3.56, y / 1.5], (x, y, z) => [(x + 1.78) / 3.56, (0.83 - z) / 1.66], (x, y, z) => [(0.83 - z) / 1.66, y / 1.5], (x, y, z) => [(z + 0.83) / 1.66, y / 1.5]];
    const S = 560, poly = (g, X, Y, pts, fill, stroke, lw) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(X(x), Y(y)); g.closePath(); g.lineJoin = 'round'; if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
    const badge = (g, x, y, r) => { g.fillStyle = '#d9dde0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#1c2a22'; g.beginPath(); g.arc(x, y, r * 0.82, 0, 7); g.fill(); g.strokeStyle = '#d9dde0'; g.lineWidth = r * 0.16; g.beginPath(); g.moveTo(x - r * 0.45, y + r * 0.25); g.lineTo(x + r * 0.5, y - r * 0.1); g.moveTo(x - r * 0.1, y + r * 0.1); g.lineTo(x - r * 0.35, y - r * 0.45); g.moveTo(x + r * 0.05, y + r * 0.05); g.lineTo(x - r * 0.12, y - r * 0.52); g.stroke(); };
    const glass = (g, y0, y1) => { const s = g.createLinearGradient(0, y1, 0, y0); s.addColorStop(0, '#31424d'); s.addColorStop(1, '#10161a'); return s; };
    const tex = [
      paint(3.56 * S, 1.5 * S, (g, w, h) => { const X = (x) => (x + 1.78) * S, Y = (y) => h - y * S; g.fillStyle = YEL; g.fillRect(0, 0, w, h);
        const gl = glass(g, Y(0.97), Y(1.4)); poly(g, X, Y, [[0.80, 0.985], [0.30, 1.375], [-0.30, 1.40], [-1.00, 1.375], [-1.20, 1.28], [-1.27, 1.04], [-1.10, 0.985]], DARK, DARK, 14); poly(g, X, Y, [[0.72, 1.0], [0.29, 1.355], [-0.25, 1.38], [-0.25, 1.0]], gl); poly(g, X, Y, [[-0.33, 1.0], [-0.33, 1.38], [-0.98, 1.355], [-1.14, 1.26], [-1.2, 1.05], [-1.09, 1.0]], gl);
        g.strokeStyle = 'rgba(60,40,0,.75)'; g.lineWidth = 4; const L = (...l) => { g.beginPath(); l.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.stroke(); };
        L([0.86, 0.97], [0.84, 0.62], [0.76, 0.33], [-0.27, 0.33], [-0.29, 0.98]); L([-0.29, 0.33], [-0.80, 0.33], [-0.98, 0.62], [-1.19, 0.80], [-1.22, 1.0]); L([1.22, 0.905], [0.9, 0.95]);
        g.strokeStyle = 'rgba(80,55,0,.28)'; g.lineWidth = 9; L([1.55, 0.72], [0.4, 0.80], [-1.72, 0.84]); g.strokeStyle = 'rgba(255,255,220,.35)'; g.lineWidth = 7; L([1.55, 0.735], [0.4, 0.815], [-1.72, 0.855]);
        for (const x of [-0.17, -0.98]) { g.fillStyle = 'rgba(70,45,0,.6)'; g.beginPath(); g.ellipse(X(x), Y(0.875), 44, 14, 0, 0, 7); g.fill(); g.fillStyle = '#ffd93a'; g.fillRect(X(x) - 52, Y(0.882), 104, 11); }
        g.fillStyle = '#1b1c1e'; g.fillRect(0, Y(0.20), w, h); for (const x of [-1.21, 1.21]) { g.fillStyle = '#0b0c0d'; g.beginPath(); g.arc(X(x), Y(0.3), 0.342 * S, 0, 7); g.fill(); g.strokeStyle = 'rgba(90,60,0,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(X(x), Y(0.3), 0.37 * S, Math.PI, 0); g.stroke(); }
        g.fillStyle = '#e8741a'; g.fillRect(X(0.93), Y(0.80), 34, 14); }),
      paint(3.56 * S, 1.66 * S, (g, w, h) => { const X = (x) => (x + 1.78) * S, Y = (z) => h / 2 - z * S; g.fillStyle = YEL; g.fillRect(0, 0, w, h);
        poly(g, X, Y, [[1.04, 0.70], [1.085, 0.35], [1.09, 0], [1.085, -0.35], [1.04, -0.70], [0.40, -0.585], [0.36, 0], [0.40, 0.585]], DARK); const gl = g.createLinearGradient(X(0.36), 0, X(1.05), 0); gl.addColorStop(0, '#34454f'); gl.addColorStop(1, '#141b20'); poly(g, X, Y, [[0.99, 0.665], [1.025, 0], [0.99, -0.665], [0.43, -0.555], [0.39, 0], [0.43, 0.555]], gl);
        g.strokeStyle = '#08090a'; g.lineWidth = 9; for (const [z0, z1] of [[0.45, -0.12], [-0.12, -0.62]]) { g.beginPath(); g.moveTo(X(1.04), Y(z0)); g.lineTo(X(0.93), Y(z1)); g.stroke(); }
        g.strokeStyle = 'rgba(60,40,0,.6)'; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(1.07), Y(s * 0.72)); g.lineTo(X(1.45), Y(s * 0.68)); g.lineTo(X(1.68), Y(s * 0.52)); g.stroke(); } g.strokeStyle = 'rgba(90,60,0,.25)'; g.lineWidth = 12; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(1.12), Y(s * 0.42)); g.lineTo(X(1.62), Y(s * 0.30)); g.stroke(); } }),
      paint(1.66 * S, 1.5 * S, (g, w, h) => { const X = (z) => w / 2 + z * S, Y = (y) => h - y * S; g.fillStyle = YEL; g.fillRect(0, 0, w, h);
        poly(g, X, Y, [[-0.36, 0.735], [0.36, 0.735], [0.30, 0.625], [-0.30, 0.625]], '#0d0e10', '#d5dadd', 9); g.strokeStyle = '#4a4e52'; g.lineWidth = 5; for (let i = -7; i < 8; i++) { g.beginPath(); g.moveTo(X(i * 0.04), Y(0.72)); g.lineTo(X(i * 0.036), Y(0.64)); g.stroke(); }
        for (const s of [-1, 1]) { poly(g, X, Y, [[s * 0.42, 0.75], [s * 0.60, 0.80], [s * 0.80, 0.79], [s * 0.80, 0.61], [s * 0.58, 0.59], [s * 0.45, 0.65]], '#c3ced4', '#1f2225', 8); for (const [z, r, col] of [[0.60, 0.062, '#f7fbff'], [0.715, 0.038, '#ffb648']]) { g.fillStyle = '#5b666c'; g.beginPath(); g.arc(X(s * z), Y(0.695), r * S * 1.2, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(X(s * z), Y(0.695), r * S, 0, 7); g.fill(); } poly(g, X, Y, [[s * 0.52, 0.45], [s * 0.70, 0.45], [s * 0.68, 0.34], [s * 0.54, 0.34]], '#17191b'); g.fillStyle = '#e8eef2'; g.beginPath(); g.arc(X(s * 0.61), Y(0.395), 22, 0, 7); g.fill(); }
        poly(g, X, Y, [[-0.44, 0.44], [0.44, 0.44], [0.38, 0.30], [-0.38, 0.30]], '#111315', '#2a2d30', 5); g.fillStyle = '#1b1c1e'; g.fillRect(0, Y(0.19), w, h); g.fillStyle = '#f5f6f4'; g.fillRect(X(-0.26), Y(0.575), 0.52 * S, 0.11 * S); g.fillStyle = '#1c4fa0'; g.fillRect(X(-0.26), Y(0.575), 0.04 * S, 0.11 * S); g.fillStyle = '#111'; g.font = `700 ${0.095 * S}px Bahnschrift, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F3K 240', X(0.02), Y(0.517)); badge(g, X(0), Y(0.785), 24); }),
      paint(1.66 * S, 1.5 * S, (g, w, h) => { const X = (z) => w / 2 + z * S, Y = (y) => h - y * S; g.fillStyle = YEL; g.fillRect(0, 0, w, h);
        poly(g, X, Y, [[-0.60, 1.0], [0.60, 1.0], [0.55, 1.34], [-0.55, 1.34]], DARK, DARK, 16); poly(g, X, Y, [[-0.57, 1.02], [0.57, 1.02], [0.52, 1.32], [-0.52, 1.32]], glass(g, Y(1.0), Y(1.34))); g.strokeStyle = '#08090a'; g.lineWidth = 8; g.beginPath(); g.moveTo(X(0), Y(1.02)); g.lineTo(X(0.34), Y(1.07)); g.stroke();
        g.strokeStyle = 'rgba(60,40,0,.7)'; g.lineWidth = 4; g.beginPath(); for (const [x, y] of [[-0.62, 1.38], [-0.64, 0.98], [-0.60, 0.50], [0.60, 0.50], [0.64, 0.98], [0.62, 1.38]]) g.lineTo(X(x), Y(y)); g.stroke();
        for (const s of [-1, 1]) { poly(g, X, Y, [[s * 0.80, 1.0], [s * 0.66, 1.0], [s * 0.62, 0.88], [s * 0.66, 0.70], [s * 0.80, 0.70]], '#b3121a', '#5a0a0d', 6); poly(g, X, Y, [[s * 0.79, 0.90], [s * 0.70, 0.90], [s * 0.70, 0.82], [s * 0.79, 0.82]], '#f3d9c8'); }
        g.fillStyle = '#1b1c1e'; g.fillRect(0, Y(0.24), w, h); g.fillStyle = 'rgba(60,40,0,.35)'; g.fillRect(X(-0.32), Y(0.70), 0.64 * S, 0.17 * S); g.fillStyle = '#f5f6f4'; g.fillRect(X(-0.26), Y(0.665), 0.52 * S, 0.11 * S); g.fillStyle = '#1c4fa0'; g.fillRect(X(-0.26), Y(0.665), 0.04 * S, 0.11 * S); g.fillStyle = '#111'; g.font = `700 ${0.095 * S}px Bahnschrift, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F3K 240', X(0.02), Y(0.607));
        badge(g, X(0), Y(0.88), 30); g.fillStyle = '#e4e8ea'; g.font = `600 ${0.06 * S}px Bahnschrift, Arial, sans-serif`; g.fillText('CITIGO', X(0.40), Y(0.80)); g.fillText('ŠKODA', X(-0.40), Y(0.80)); })];
    side.forEach((l, k) => { const g = new T.BufferGeometry(), pp = [], nn = [], uu = []; for (const i of l) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); pp.push(x, y, z); nn.push(nr.getX(i), nr.getY(i), nr.getZ(i)); uu.push(...uv[k](x, y, z)); } g.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uu, 2));
      G.add(mesh(g, new T.MeshPhysicalMaterial({ map: tex[k], roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.85 }))); });
    const black = mat(0x141517, { roughness: 0.7 }), yel = new T.MeshPhysicalMaterial({ color: 0xf0b400, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.06 }), tyre = mat(0x17181a, { roughness: 0.95 });
    G.add(box(3.0, 0.1, 1.2, black, 0, 0.18, 0));
    const rim = mat(0xffffff, { roughness: 0.35, metalness: 0.55, map: paint(256, 256, (g) => { g.fillStyle = '#16181a'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#c9ced2'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.arc(0, 0, 104, 0, 7, true); g.fill(); for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.moveTo(-20, 0); g.lineTo(-30, -112); g.lineTo(30, -112); g.lineTo(20, 0); g.fill(); g.fillStyle = '#3a3e42'; g.fillRect(-4, -106, 8, 66); g.fillStyle = '#c9ced2'; } g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill(); g.fillStyle = '#25302a'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); }) });
    const tp = [[0.19, -0.08], [0.255, -0.085], [0.28, -0.07], [0.29, -0.04], [0.29, 0.04], [0.28, 0.07], [0.255, 0.085], [0.19, 0.08]].map(([x, y]) => new T.Vector2(x, y)), tg = new T.LatheGeometry(tp, 36).rotateX(Math.PI / 2), rg = new T.CircleGeometry(0.2, 32);
    for (const x of [-1.21, 1.21]) for (const s of [-1, 1]) { const w = new T.Group(); w.add(mesh(tg, tyre), mesh(rg, rim, 0, 0, 0.07)); w.position.set(x, 0.29, s * 0.705); w.rotation.y = s > 0 ? 0 : Math.PI; w.rotation.z = x; G.add(w); }
    for (const s of [-1, 1]) { const m = mesh(new T.SphereGeometry(0.1, 18, 12), yel, 0.66, 1.03, s * 0.86); m.scale.set(0.6, 0.72, 1); const g = mesh(new T.CircleGeometry(0.06, 16).rotateY(-Math.PI / 2), mat(0x9fb0ba, { roughness: 0.05, metalness: 0.9 }), 0.602, 1.03, s * 0.87); G.add(m, g, box(0.05, 0.03, 0.12, black, 0.68, 0.99, s * 0.78)); }
    const ant = mesh(new T.CylinderGeometry(0.004, 0.006, 0.2, 6), black, -1.28, 1.52, 0); ant.rotation.z = 0.7; G.add(ant);
    return G;
  };

  A.make = (scene, W) => {
    const rnd = rand(77);
    const AX = [0.133, 0.991], EX = [0.991, -0.133], C0 = [34.8, 11.7]; // osa podél dráhy a kolmo k silnici, střed = přístřešek
    const site = (e, l) => ({ x: C0[0] + EX[0] * e + AX[0] * l, z: C0[1] + EX[1] * e + AX[1] * l }), YAW = Math.atan2(AX[0], AX[1]);
    const put = (o, e, l, turn = 0) => { const q = site(e, l); o.position.x = q.x; o.position.z = q.z; o.rotation.y = YAW + turn; scene.add(o); return o; };
    const local = (p) => { const x = p.x - C0[0], z = p.z - C0[1]; return { e: x * EX[0] + z * EX[1], l: x * AX[0] + z * AX[1] }; };
    const planks = (rx, ry, tint) => { const t = KRAJINA.tex('prkna'); t.repeat.set(rx, ry); const m = mat(tint, { map: t }); m.color.multiplyScalar(2.4); return m; }, upright = (rx, ry, tint) => { const m = planks(ry, rx, tint); m.map.rotation = Math.PI / 2; return m; };
    const wood = planks(1, 1, 0xa8604a), wood2 = planks(1.6, 0.5, 0xb98a6a), steel = mat(0x9aa0a4, { roughness: 0.45, metalness: 0.6 });

    // ---------- Sítě ----------
    const NET_H = 1.1, rows = [{ e: -9.2, spans: [[-27, -7.4], [-5, 5], [7.4, 27]] }, { e: -15.2, spans: [[-33.5, -3.2], [3.2, 33.5]] }];
    const band = paint(8, 128, (q, w, h) => { for (let i = 0; i < 6; i++) { q.fillStyle = i % 2 ? '#ecebe4' : '#b3322f'; q.fillRect(0, i * h / 6, w, h / 6 + 1); } }), pm = mat(0xffffff, { map: band, roughness: 0.6 }), pg = new T.CylinderGeometry(0.02, 0.024, NET_H + 0.2, 10);
    const netTex = paint(128, 128, (q, w) => { q.clearRect(0, 0, w, w); q.strokeStyle = '#3f9b62'; q.lineWidth = 6; q.strokeRect(0, 0, w, w); q.lineWidth = 4; q.beginPath(); q.moveTo(0, w / 2); q.lineTo(w, w / 2); q.moveTo(w / 2, 0); q.lineTo(w / 2, w); q.stroke(); }); netTex.wrapS = netTex.wrapT = T.RepeatWrapping;
    for (const r of rows) for (const [l0, l1] of r.spans) {
      const L = l1 - l0, n = Math.round(L / 3.3), tx = netTex.clone(), net = new T.Group(), g = new T.PlaneGeometry(L, NET_H, n * 8, 1).rotateY(Math.PI / 2), P = g.attributes.position; tx.needsUpdate = true; tx.repeat.set(L / 0.3, NET_H / 0.3);
      // Síť se mezi tyčemi mírně prověšuje a vlní
      const line = [[], []]; for (let i = 0; i < P.count; i++) { const u = (P.getZ(i) + L / 2) / L * n % 1, sag = Math.sin(u * Math.PI), up = P.getY(i) > 0; P.setY(i, up ? NET_H - 0.07 * sag : 0.02); P.setX(i, sag * 0.05 * Math.sin(i * 1.7)); line[up ? 0 : 1].push(P.getX(i), P.getY(i), P.getZ(i)); }
      const m = new T.Mesh(g, mat(0xffffff, { map: tx, transparent: true, side: T.DoubleSide, depthWrite: false })); net.add(m);
      for (const l of line) { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(l, 3)); net.add(new T.Line(lg, new T.LineBasicMaterial({ color: 0x2f7d4d }))); }
      for (let i = 0; i <= n; i++) { const o = mesh(pg, pm, 0, NET_H / 2 + 0.08, -L / 2 + L * i / n); o.rotation.set((rnd() - 0.5) * 0.07, 0, (rnd() - 0.5) * 0.07); net.add(o); }
      put(net, r.e, (l0 + l1) / 2);
    }
    W.hitNet = (p, q) => { if (Math.min(p.y, q.y) > NET_H) return false; const a = local(p), b = local(q); return rows.some((r) => (a.e - r.e) * (b.e - r.e) <= 0 && r.spans.some(([u, v]) => b.l > u - 0.4 && b.l < v + 0.4)); };
    W.behindNet = (p) => { const q = local(p); return q.e > -16 && Math.abs(q.l) < 35; };

    // ---------- Přístřešek ----------
    { const s = new T.Group(), top = (x) => 2.62 - x * 0.1, fence = upright(3.2, 1, 0x9a5442);
      for (const z of [-4.5, -1.5, 1.5, 4.5]) { for (const x of [-2, 2]) s.add(box(0.14, top(x) - 0.12, 0.14, wood, x, (top(x) - 0.12) / 2, z)); s.add(beam([-2.6, top(-2.6) - 0.1, z], [2.6, top(2.6) - 0.1, z], 0.12, wood)); }
      for (const x of [-2, 2]) { s.add(box(0.12, 0.14, 9.4, wood, x, top(x) - 0.22, 0)); for (const z of [-4.5, -1.5, 1.5, 4.5]) for (const d of [-1, 1]) if (Math.abs(z + d * 0.7) < 4.5) s.add(beam([x, top(x) - 0.95, z], [x, top(x) - 0.27, z + d * 0.7], 0.08, wood)); }
      for (const x of [-1.7, -0.6, 0.6, 1.7]) s.add(box(0.06, 0.05, 10, wood2, x, top(x) - 0.02, 0));
      // Trapézový plech
      { const n = 44, g = new T.PlaneGeometry(5.5, 10.4, 1, n * 4).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.floor(i / 2) % 4; P.setY(i, (r === 1 || r === 2 ? 0.035 : 0) + 0.03); P.setY(i, P.getY(i) + top(P.getX(i))); } g.computeVertexNormals();
        s.add(mesh(g, mat(0xa9343a, { roughness: 0.42, metalness: 0.15, side: T.DoubleSide }))); s.add(box(0.02, 0.16, 10.4, mat(0x8d2a30, { roughness: 0.5 }), -2.75, top(-2.75), 0)); }
      // Zadní a boční stěny: prkna po pás, nad nimi zelená stínovka
      const net = mat(0x5fae93, { side: T.DoubleSide, transparent: true, opacity: 0.82, map: paint(256, 128, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { q.fillStyle = `rgba(20,60,50,${0.08 + rnd() * 0.22})`; q.fillRect(0, y, w, 1.5); } for (let i = 0; i < 16; i++) { q.fillStyle = 'rgba(255,255,255,.18)'; q.fillRect(rnd() * w, 0, 4 + rnd() * 16, h); } }) });
      s.add(box(0.03, 1.0, 9, fence, 2.05, 0.56, 0)); { const o = mesh(new T.PlaneGeometry(9, 1.15).rotateY(Math.PI / 2), net, 2.06, 1.62, 0); o.castShadow = true; s.add(o); } s.add(box(0.1, 0.06, 9.1, wood, 2.05, 1.08, 0));
      for (const z of [-4.5, 4.5]) { const f = upright(1.4, 1, 0x9a5442); s.add(box(4, 1.0, 0.03, f, 0, 0.56, z), box(4.1, 0.06, 0.09, wood, 0, 1.08, z)); }
      // Pult, lavice, nástěnka, lékárnička
      s.add(box(0.75, 0.05, 8.4, planks(0.6, 5, 0x9c6a52), 1.6, 0.86, 0)); for (const z of [-4, -2, 0, 2, 4]) s.add(box(0.08, 0.84, 0.08, wood, 1.3, 0.42, z)); s.add(box(0.36, 0.05, 6, planks(0.4, 4, 0x9c6a52), 0.7, 0.46, 0)); for (const z of [-2.7, 0, 2.7]) s.add(box(0.3, 0.44, 0.07, wood, 0.7, 0.22, z));
      const board = mat(0xffffff, { roughness: 0.4, map: paint(384, 288, (q, w, h) => { q.fillStyle = '#c98a45'; q.fillRect(0, 0, w, h); q.fillStyle = '#eef0ec'; q.fillRect(12, 12, w - 24, h - 24); q.fillStyle = '#26303a'; q.font = '700 27px Bahnschrift, Arial'; q.textAlign = 'center'; q.fillText('RC LETIŠTĚ BĚCHOVICE', w / 2, 46); q.fillStyle = '#d5dcc9'; q.fillRect(26, 62, 100, 200); q.fillStyle = '#7bbf3f'; q.beginPath(); q.moveTo(44, 84); q.lineTo(82, 76); q.lineTo(108, 236); q.lineTo(66, 244); q.fill(); for (const x of [140, 220, 300]) { q.fillStyle = '#fff'; q.fillRect(x, 66, 66, 92); q.fillStyle = '#9aa3a8'; for (let i = 0; i < 9; i++) q.fillRect(x + 6, 76 + i * 9, 30 + rnd() * 24, 3); } q.fillStyle = '#cfe0ee'; q.fillRect(140, 172, 226, 86); q.fillStyle = '#ff4a1c'; q.font = '700 24px Bahnschrift, Arial'; q.fillText('F3K házedla', 252, 222); }) });
      { const o = mesh(new T.PlaneGeometry(1.5, 1.1).rotateY(-Math.PI / 2), board, 1.98, 1.62, -1.0); s.add(o, box(0.18, 0.4, 0.34, mat(0xf2f4f3), 1.94, 1.45, 0.3)); const c = mat(0x1f8a4c); s.add(box(0.01, 0.16, 0.05, c, 1.845, 1.45, 0.3), box(0.01, 0.05, 0.16, c, 1.845, 1.45, 0.3)); }
      s.add(box(0.5, 0.18, 0.75, mat(0x35506b), 1.6, 0.98, 2.2), box(0.3, 0.12, 0.42, mat(0xb9bdc0, { metalness: 0.5, roughness: 0.4 }), 1.6, 0.95, 1.2), mesh(new T.CylinderGeometry(0.035, 0.03, 0.1, 14), mat(0x2b5fb0), 1.42, 0.94, -2.1));
      s.add(box(4.6, 0.04, 9.6, mat(0x8c8a82), 0, 0.0, 0)); put(s, 0, 0); }

    // ---------- Kontejner ----------
    { const g0 = new T.Group(), checks = (nx) => paint(nx * 64, 6 * 64, (q, w, h) => { for (let i = 0; i < nx; i++) for (let j = 0; j < 6; j++) { q.fillStyle = (i + j) % 2 ? '#b3262f' : '#efeee8'; q.fillRect(i * 64, j * 64, 64, 64); } for (let x = 0; x < w; x += 16) { q.fillStyle = 'rgba(0,0,0,.10)'; q.fillRect(x, 0, 4, h); q.fillStyle = 'rgba(255,255,255,.10)'; q.fillRect(x + 5, 0, 3, h); } const s = q.createLinearGradient(0, h * 0.75, 0, h); s.addColorStop(0, 'rgba(70,55,35,0)'); s.addColorStop(1, 'rgba(70,55,35,.4)'); q.fillStyle = s; q.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { q.fillStyle = 'rgba(90,50,30,.12)'; q.fillRect(rnd() * w, rnd() * h, 2, 10 + rnd() * 50); } });
      const cm = (n) => mat(0xffffff, { map: checks(n), roughness: 0.55 }), white = mat(0xd9d9d3), a = cm(10), b = cm(6); g0.add(mesh(new T.BoxGeometry(2.5, 2.35, 4.4), [a, a, white, white, b, b], 0, 1.27, 0));
      const fr = mat(0xe4e3dc, { roughness: 0.5 }); for (const x of [-1.25, 1.25]) for (const z of [-2.2, 2.2]) g0.add(box(0.1, 2.45, 0.1, fr, x, 1.27, z)); for (const y of [0.1, 2.46]) { for (const x of [-1.25, 1.25]) g0.add(box(0.09, 0.12, 4.4, fr, x, y, 0)); for (const z of [-2.2, 2.2]) g0.add(box(2.5, 0.12, 0.09, fr, 0, y, z)); }
      for (const z of [-0.55, 0.05, 0.62]) g0.add(mesh(new T.CylinderGeometry(0.018, 0.018, 2.2, 8), steel, -1.29, 1.27, z)); g0.add(box(0.05, 0.05, 0.3, steel, -1.31, 1.15, 0.2));
      const pv = mat(0xffffff, { roughness: 0.12, metalness: 0.3, map: paint(256, 256, (q) => { q.fillStyle = '#c4cacd'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { q.fillStyle = '#14233d'; q.fillRect(6 + i * 41, 6 + j * 41, 38, 38); q.fillStyle = 'rgba(200,215,230,.35)'; q.fillRect(6 + i * 41 + 18, 6 + j * 41, 1.5, 38); } }) });
      for (const z of [-1.1, 1.1]) { const q = box(1.9, 0.045, 1.85, [steel, steel, pv, steel, steel, steel], 0, 2.78, z); q.rotation.z = 0.16; g0.add(q, box(0.05, 0.36, 0.05, steel, 0.85, 2.7, z), box(0.05, 0.12, 0.05, steel, -0.85, 2.55, z)); } put(g0, 7, -32.5); }

    // ---------- Stůl s lavicí a ohniště ----------
    { const t = new T.Group(), dark = mat(0x6d2f28), top = planks(0.35, 1, 0x8e7264); for (let i = 0; i < 6; i++) t.add(box(0.125, 0.045, 2.1, top, -0.35 + i * 0.14, 0.75, 0)); for (let i = 0; i < 2; i++) t.add(box(0.15, 0.045, 2, top, -1.0 + i * 0.17, 0.45, 0)); for (const z of [-0.8, 0.8]) t.add(box(0.12, 0.72, 0.12, dark, -0.3, 0.36, z), box(0.12, 0.72, 0.12, dark, 0.3, 0.36, z), box(0.72, 0.08, 0.1, dark, 0, 0.69, z), box(0.3, 0.42, 0.1, dark, -0.92, 0.21, z)); put(t, -4.8, -6); }
    { const f = new T.Group(), st = mat(0xb9b3a6, { flatShading: true }); for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, o = mesh(new T.DodecahedronGeometry(0.17 + rnd() * 0.06, 0), st, Math.cos(a) * 0.75, 0.08, Math.sin(a) * 0.75); o.rotation.set(rnd() * 3, rnd() * 3, 0); f.add(o); } f.add(mesh(new T.CircleGeometry(0.68, 20).rotateX(-Math.PI / 2), mat(0x24211e), 0, 0.03, 0)); for (const a of [0.4, 2.6, 4.6]) { const o = mesh(new T.CylinderGeometry(0.16, 0.18, 1.3, 12).rotateZ(Math.PI / 2), planks(1, 1, 0x8b7a66), Math.cos(a) * 1.9, 0.17, Math.sin(a) * 1.9); o.rotation.y = -a + Math.PI / 2; f.add(o); } put(f, 6.2, -27.2); }

    // ---------- Žluté Citigo mezi boudou a kontejnerem ----------
    const CAR = { e: 2.6, l: -11.2, turn: Math.PI }, car = A.makeCitigo(); put(car, CAR.e, CAR.l, CAR.turn); W.car = car;

    // e, l, půlka šířky, půlka délky, výška, co to je
    const boxAt = [[0, 0, 2.6, 5.1, 2.75, 'bouda'], [7, -32.5, 1.4, 2.3, 2.6, 'bouda']];
    W.hitBuild = (p) => { if (p.y > 2.8) return null; const q = local(p), b = boxAt.find(([e, l, a, d, h]) => Math.abs(q.e - e) < a && Math.abs(q.l - l) < d && p.y < h); if (b) return b[5];
      const c = Math.cos(CAR.turn), s = Math.sin(CAR.turn), x = q.e - CAR.e, z = q.l - CAR.l, X = x * c - z * s, Z = x * s + z * c; return Math.abs(X) < 1.85 && Math.abs(Z) < 0.95 && p.y < (X < 1 ? 1.5 : 0.95) ? 'citigo' : null; };
    // Pěšky se sítěmi projít nedá, jen vstupy; dovnitř budov a auta taky ne
    W.canWalk = (p, q) => !W.hitNet({ x: p.x, y: 0, z: p.z }, { x: q.x, y: 0, z: q.z }) && !W.hitBuild({ x: q.x, y: 0.5, z: q.z }) && !W.solid(q.x, q.z) && Math.max(Math.abs(q.x), Math.abs(q.z)) < 1260;

    // ---------- Větrný rukáv ----------
    // Vpravo od přístřešku: natáčí se po místním větru, v bezvětří visí
    { const q0 = site(0, 8), H = 5.2, R = 20, S = 16, LEN = 2.1, o = new T.Group(); o.position.set(q0.x, 0, q0.z);
      o.add(mesh(new T.CylinderGeometry(0.028, 0.045, H, 12), mat(0xd9dad6, { roughness: 0.4, metalness: 0.4 }), 0, H / 2, 0)); const ring = mesh(new T.TorusGeometry(0.27, 0.012, 8, 28), steel, 0, H, 0); o.add(ring);
      const stripes = paint(8, 160, (q, w, h) => { for (let i = 0; i < 5; i++) { q.fillStyle = i % 2 ? '#f4f2ec' : '#f0501f'; q.fillRect(0, i * h / 5, w, h / 5 + 1); } });
      const geo = new T.CylinderGeometry(1, 1, 1, R, S, true), sock = new T.Mesh(geo, mat(0xffffff, { map: stripes, side: T.DoubleSide, emissive: 0x3a1a10 })); sock.castShadow = true; sock.frustumCulled = false; o.add(sock); scene.add(o);
      const f = new T.Vector3(), r = new T.Vector3(), n = new T.Vector3(), Z = new T.Vector3(0, 0, 1); W.sock = o;
      W.updateSock = (air, t) => {
        const w = air.at({ x: q0.x, y: H, z: q0.z }), sp = Math.hypot(w.x, w.z), a = Math.atan2(w.x, w.z), P = geo.attributes.position; let x = 0, y = H, z = 0; W.wind = w;
        for (let i = 0; i <= S; i++) {
          const k = i / S, drop = 1.45 * Math.exp(-sp / 2.6) * (0.35 + 0.65 * Math.min(1, k * 2)) + Math.sin(t * (2 + sp * 0.6) - k * 4) * 0.07 * k, b = a + Math.sin(t * (1.6 + sp * 0.5) - k * 3) * 0.12 * k;
          f.set(Math.sin(b) * Math.cos(drop), -Math.sin(drop), Math.cos(b) * Math.cos(drop)); r.set(Math.cos(b), 0, -Math.sin(b)); n.crossVectors(f, r);
          if (i === 0) ring.quaternion.setFromUnitVectors(Z, f); else { x += f.x * LEN / S; y += f.y * LEN / S; z += f.z * LEN / S; }
          const rad = 0.27 - 0.14 * k; for (let j = 0; j <= R; j++) { const p = j / R * 6.2832, wob = 1 + 0.05 * Math.sin(p * 3 + k * 9 + t * 5) * k, c1 = Math.cos(p) * rad * wob, s1 = Math.sin(p) * rad * wob; P.setXYZ(i * (R + 1) + j, x + r.x * c1 + n.x * s1, y + r.y * c1 + n.y * s1, z + r.z * c1 + n.z * s1); }
        } P.needsUpdate = true; geo.computeVertexNormals();
      }; }
  };
  window.AREAL = A;
})();
