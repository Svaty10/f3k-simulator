// Skládka u cesty a dvůr plný vraků jihovýchodně od letiště. Polohy, natočení a barvy jsou opsané z ortofota ČÚZK.
(function () {
  'use strict';
  const T = THREE, A = {}, rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  A.make = (scene, W) => {
    const rnd = rand(4711), r = (a, b) => a + rnd() * (b - a), pick = (l) => l[(rnd() * l.length) | 0], H = W.h;
    // Vše se slévá do dvou sítí: plechy s rzí a ostatní (skla, gumy, beton)
    const buf = { rust: { p: [], n: [], c: [], u: [] }, plain: { p: [], n: [], c: [], u: [] } }, M = new T.Matrix4(), m2 = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1), col = new T.Color(); let off = 0;
    const put = (g, color, kind = 'rust', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m2.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1)); const P = q.attributes.position, b = buf[kind];
      for (let i = 0; i < P.count; i++) b.u.push((P.getX(i) + P.getZ(i) * 0.7) / 3.2 + off, (P.getY(i) + P.getZ(i) * 0.4) / 3.2 + off * 1.7);
      q.applyMatrix4(M); b.p.push(...P.array); b.n.push(...q.attributes.normal.array); col.set(color); for (let i = 0; i < P.count; i++) b.c.push(col.r, col.g, col.b);
    };
    const box = (w, h, d, color, kind, ...at) => put(new T.BoxGeometry(w, h, d), color, kind, ...at);
    const side = (pts, w) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2);
    const place = (x, z, a, tilt = 0.03) => { off = rnd(); M.compose(new T.Vector3(x, H(x, z), z), Q.setFromEuler(E.set(r(-tilt, tilt), -a, r(-tilt, tilt), 'YXZ')), S1); };
    const WG = new T.CylinderGeometry(0.31, 0.31, 0.19, 14).rotateX(Math.PI / 2), HG = new T.CylinderGeometry(0.18, 0.18, 0.2, 10).rotateX(Math.PI / 2), GL = 0x1d262b, BK = 0x1b1c1d, RUST = [0x6e3a22, 0x7d4a2c, 0x5a3425, 0x86583a];
    const wheels = (xs, w, lost = 0.25) => { for (const x of xs) for (const s of [-1, 1]) if (rnd() > lost) { put(WG, BK, 'plain', x, 0.31, s * w); put(HG, 0x8b8d8c, 'rust', x, 0.31, s * w); } };

    // Příď: světla, maska, nárazník a značka; bok: spáry dveří
    const nose = (x, y, w) => { for (const s of [-1, 1]) { box(0.05, 0.2, 0.26, 0xcfd6d8, 'plain', x, y, s * w * 0.37); box(0.052, 0.08, 0.26, 0xb8752a, 'plain', x, y - 0.15, s * w * 0.37); } box(0.05, 0.2, w * 0.44, 0x141617, 'plain', x, y, 0); box(0.14, 0.16, w + 0.04, 0x3a3c3d, 'plain', x, y - 0.32, 0); };
    const seams = (xs, y0, y1, w) => { for (const x of xs) for (const s of [-1, 1]) box(0.025, y1 - y0, 0.012, 0x1a1a1a, 'plain', x, (y0 + y1) / 2, s * (w / 2 + 0.002)); };
    // ---------- Vozidla ---------- (předek míří na +x)
    const K = {
      auto(c, L = 4.2) { const l = L / 2, e = rnd() < 0.5 ? 0.55 : 0; // kombi nebo sedan
        put(side([[-l, 0.3], [-l + 0.02, 0.86], [-l + 0.9, 0.93], [l - 1.25, 0.9], [l - 0.12, 0.74], [l, 0.6], [l, 0.3]], 1.62), c);
        put(side([[-l + 0.85 - e, 0.9], [-l + 1.3 - e, 1.36], [l - 1.95, 1.37], [l - 1.2, 0.89]], 1.42), GL, 'plain'); box(L - 3.15 + e, 0.05, 1.38, c, 'rust', -0.33 - e / 2, 1.39, 0);
        for (const s of [-1, 1]) { box(0.09, 0.46, 0.04, c, 'rust', -0.15, 1.13, s * 0.715); box(0.05, 0.13, 0.2, 0x9c1f1b, 'plain', -l, 0.74, s * 0.66); }
        nose(l - 0.01, 0.6, 1.6); box(0.12, 0.14, 1.62, 0x3a3c3d, 'plain', -l, 0.42, 0); seams([-1.05, -0.12, 0.82], 0.36, 0.89, 1.62); for (const x of [-l + 0.8, l - 0.85]) for (const s of [-1, 1]) put(new T.CircleGeometry(0.38, 16), 0x111213, 'plain', x, 0.34, s * 0.815, 0, s > 0 ? 0 : Math.PI, 0);
        if (rnd() < 0.3) box(1.05, 0.04, 1.4, c, 'rust', l - 0.98, 1.28, 0, 0, 0, -0.95); // otevřená kapota
        wheels([-l + 0.8, l - 0.85], 0.74); },
      dodavka(c, L = 5) { const l = L / 2; put(side([[-l, 0.35], [-l, 2.05], [-l + 0.1, 2.15], [l - 1.35, 2.15], [l - 0.55, 1.2], [l - 0.05, 1.0], [l, 0.35]], 1.85), c);
        put(new T.BoxGeometry(0.03, 1.02, 1.6), GL, 'plain', l - 0.93, 1.68, 0, 0, 0, 0.7); for (const s of [-1, 1]) box(0.85, 0.5, 0.03, GL, 'plain', l - 1.65, 1.6, s * 0.93); box(0.03, 0.55, 1.4, GL, 'plain', -l - 0.01, 1.6, 0); nose(l, 0.78, 1.8); seams([l - 2.15, l - 1.15], 0.45, 1.95, 1.85); wheels([-l + 0.95, l - 0.95], 0.86); },
      nakladak(c, L = 8, b = 0x9a968c, open = false) { const l = L / 2, n = L - 2.3; box(L - 0.3, 0.22, 0.9, 0x2a2522, 'rust', 0, 0.75, 0); put(side([[l - 2, 0.6], [l - 2, 2.55], [l - 0.35, 2.55], [l, 1.6], [l, 0.6]], 2.2), c); put(new T.BoxGeometry(0.04, 0.85, 1.95), GL, 'plain', l - 0.17, 2.08, 0, 0, 0, 0.35); for (const s of [-1, 1]) box(0.75, 0.6, 0.03, GL, 'plain', l - 0.95, 2.0, s * 1.105); nose(l, 1.05, 2.1); seams([l - 1.4, l - 0.5], 0.65, 1.7, 2.2);
        if (open) { box(n, 0.12, 2.3, b, 'rust', -l + n / 2, 0.98, 0); for (const s of [-1, 1]) { box(n, 0.65, 0.07, b, 'rust', -l + n / 2, 1.35, s * 1.15); box(0.07, 0.65, 2.3, b, 'rust', -l + n / 2 + s * n / 2, 1.35, 0); } heap(-l + n / 2, 1.1, n * 0.7, 1.5, 9); } else box(n, 1.95, 2.3, b, 'rust', -l + n / 2, 1.9, 0);
        M.multiply(m2.makeScale(1, 1.4, 1.35)); wheels([-l + 0.9, -l + 1.9, l - 1.1], 0.72, 0.12); },
      karavan(c, L = 4.6) { const l = L / 2; put(side([[-l, 0.5], [-l - 0.08, 1.3], [-l + 0.25, 2.3], [l - 0.3, 2.35], [l + 0.05, 1.5], [l - 0.1, 0.5]], 2.05), c); for (const s of [-1, 1]) { box(L * 0.28, 0.55, 0.03, GL, 'plain', -L * 0.22, 1.6, s * 1.03); box(L * 0.2, 0.55, 0.03, GL, 'plain', L * 0.2, 1.6, s * 1.03); box(L * 0.98, 0.12, 0.02, 0x8a5a3a, 'rust', 0, 1.1, s * 1.035); } box(0.5, 0.08, 0.5, 0xb9b8b0, 'rust', 0, 2.38, 0); box(1.1, 0.07, 0.09, 0x3a3532, 'rust', l + 0.5, 0.5, 0); wheels([0], 0.95, 0.1); },
      vlek(c, L = 4.6) { const l = L / 2; box(L, 0.1, 1.9, c, 'rust', 0, 0.7, 0); for (const s of [-1, 1]) { box(L, 0.5, 0.06, c, 'rust', 0, 1.0, s * 0.95); box(0.06, 0.5, 1.9, c, 'rust', s * l, 1.0, 0); } box(1.2, 0.08, 0.1, c, 'rust', l + 0.6, 0.6, 0); wheels([-0.4, 0.4], 1.05, 0.2); heap(0, 0.8, L * 0.7, 1.2, 8); },
      kontejner(c, L = 4.5, w = 2.3) { box(L, 2.2, w, c, 'rust', 0, 1.25, 0); for (let i = 0; i < L / 0.45; i++) for (const s of [-1, 1]) box(0.12, 2.1, 0.05, c, 'rust', -L / 2 + 0.25 + i * 0.45, 1.25, s * w / 2); },
      srot(c, L = 4) { heap(0, 0, L, L * 0.6, 26); },
      prkna(c, L = 4) { for (let i = 0; i < 14; i++) box(L * r(0.7, 1), 0.05, r(0.15, 0.3), pick([0xb08a55, 0x9b7a4c, 0xc29a63, 0x7d6848]), 'plain', r(-0.2, 0.2), 0.08 + i * 0.055, r(-0.6, 0.6), 0, r(-0.12, 0.12), 0); },
      bagr(c) { for (const s of [-1, 1]) box(3, 0.65, 0.5, 0x26221f, 'rust', 0, 0.35, s * 0.9); box(2.5, 0.95, 2, c, 'rust', -0.3, 1.25, 0); box(1.2, 1.3, 0.95, c, 'rust', 0.35, 2.3, 0.45); box(1.24, 0.7, 0.8, GL, 'plain', 0.36, 2.45, 0.45); box(3, 0.32, 0.3, c, 'rust', 2.0, 2.5, -0.4, 0, 0, 0.55); box(2.3, 0.26, 0.26, c, 'rust', 3.9, 2.4, -0.4, 0, 0, -1.1); box(0.7, 0.6, 0.8, 0x4a3a30, 'rust', 4.35, 1.15, -0.4, 0, 0, 0.4); },
    };
    // Hromádka šrotu: plechy, trubky a krabice
    function heap(x, y, L, w, n) { for (let i = 0; i < n; i++) { const u = r(-1, 1), v = r(-1, 1), h = y + (1 - Math.max(Math.abs(u), Math.abs(v))) * 0.8 * rnd(), at = [x + u * L / 2, h + 0.1, v * w / 2, r(-0.5, 0.5), r(0, 3.1), r(-0.5, 0.5)], c = pick([...RUST, 0x7f8583, 0x4d565a, 0xa65a24, 0x3f5a6e]); if (i % 3 === 0) put(new T.CylinderGeometry(0.05, 0.05, r(0.8, 2), 6).rotateZ(Math.PI / 2), c, 'rust', ...at); else box(r(0.3, 1.3), r(0.03, 0.35), r(0.3, 0.9), c, 'rust', ...at); } }
    // Druh, poloha na snímku (12 bodů na metr od 140, 150), úhel osy ve stupních, barva, délka
    const RED = 0xa8261f, BLUE = 0x2c5aa8, WH = 0xdcdcd6, NAVY = 0x25384a, SIL = 0x98a4aa;
    const YARD = [['dodavka', 551, 760, -45, WH, 5.4], ['auto', 614, 752, -20, 0x7f93a3], ['auto', 599, 780, -20, 0xd07a1c, 4], ['auto', 604, 806, -20, SIL, 4.3], ['nakladak', 682, 665, 95, RED, 8.6, 0xa39d90], ['dodavka', 668, 762, 100, BLUE, 5.8], ['nakladak', 645, 852, 105, RED, 10, 0xb0493a], ['dodavka', 736, 760, 90, 0xa8705c, 4.8], ['auto', 792, 752, 90, NAVY], ['dodavka', 818, 757, 92, WH, 5.6], ['auto', 790, 805, 92, 0x2e4c60], ['auto', 813, 826, 88, WH, 4.8], ['auto', 785, 856, 88, RED], ['vlek', 805, 665, 105, 0xa79a90, 4], ['nakladak', 838, 685, 92, 0xc7622a, 5.6, 0xb5562a, true], ['auto', 915, 680, -50, WH, 3.4],
      ['karavan', 316, 1088, 0, WH, 5.2], ['karavan', 249, 1090, 180, 0xd6cba6, 3.4], ['dodavka', 329, 1032, 3, 0x34609c, 4.8], ['nakladak', 385, 1088, 180, 0x4f93a6, 5.4, 0xb0a490, true], ['auto', 400, 1135, 0, 0x9c2030, 4.7], ['auto', 461, 1095, -35, WH], ['auto', 509, 1067, -38, WH, 4], ['nakladak', 545, 1127, 0, 0xbf5a2c, 8.4, 0x8d8a82, true], ['karavan', 631, 1113, -10, WH, 3.4], ['dodavka', 635, 1163, 15, RED, 4.2], ['auto', 536, 1177, 3, 0xe3c21c, 4.4], ['karavan', 445, 1178, 0, 0xcabf9c, 2.9], ['auto', 299, 1182, 90, WH, 3.6], ['auto', 481, 948, 38, WH, 4.2], ['karavan', 571, 930, 110, WH, 3.6], ['vlek', 397, 1018, -20, 0x7d5a48, 5], ['vlek', 442, 1003, 65, 0x6d4c3e, 3.8], ['srot', 352, 972, 30, 0, 3], ['srot', 392, 938, 30, 0, 4.4], ['srot', 420, 962, 70, 0, 3], ['srot', 475, 885, 60, 0, 4.5], ['auto', 634, 968, 100, 0x7a3528, 4], ['prkna', 650, 941, 0, 0, 3.4], ['prkna', 695, 930, -8, 0, 4], ['srot', 666, 978, 110, 0, 4.4], ['karavan', 807, 1013, -50, 0xc9cdca, 2.8], ['srot', 920, 1037, -35, 0, 3.6],
      ['dodavka', 1081, 740, 95, WH, 4.7], ['auto', 1107, 775, 100, SIL], ['kontejner', 1168, 738, 100, 0xa79a55, 5], ['kontejner', 1203, 748, 100, 0x9c8f58, 5], ['nakladak', 1160, 490, 95, 0x4a86b8, 5.8, 0xb59a72], ['auto', 1175, 328, 70, 0xc3d2da, 4], ['auto', 1155, 388, 100, 0x6a1c26, 3.8], ['bagr', 1005, 632, 25, 0xc2ab7c], ['dodavka', 1192, 612, 5, WH, 4.4], ['srot', 837, 525, -8, 0, 5.5], ['srot', 912, 527, 30, 0, 2.8], ['srot', 1056, 945, 60, 0, 6.5], ['srot', 905, 850, 100, 0, 5], ['srot', 885, 722, 100, 0, 3.4], ['srot', 660, 690, 100, 0, 5], ['srot', 720, 520, 90, 0, 4], ['srot', 1095, 1112, 0, 0, 3.4],
      ['karavan', 40, 1190, 4, 0x9a9488, 4], ['vlek', 125, 1184, 0, 0x8f877a, 3.6], ['srot', 172, 1178, 0, 0, 3.6], ['vlek', 215, 1177, 5, 0x8b8276, 3.6], ['srot', 262, 1181, 40, 0, 3.6]];
    const blocks = [];
    for (const [k, px, py, deg, c, L, ...more] of YARD) { const x = 140 + px / 12, z = 150 + py / 12, a = deg * Math.PI / 180; place(x, z, a, k === 'auto' ? 0.05 : 0.025); K[k](c, L, ...more); const l = (L || 4.2) / 2; if (k !== 'prkna') blocks.push({ x, z, c: Math.cos(a), s: Math.sin(a), l: l + 0.15, w: { auto: 0.9, srot: l * 0.6 }[k] || 1.2, h: { auto: 1.4, srot: 0.8, vlek: 1.3 }[k] || 2.4 }); }
    // Pneumatiky a drobnosti kolem domu
    const tyre = new T.TorusGeometry(0.24, 0.09, 6, 14).rotateX(Math.PI / 2), drum = new T.CylinderGeometry(0.29, 0.29, 0.88, 14);
    const tyres = (x, z, n, w) => { for (let i = 0; i < n; i++) { const a = r(0, 6.3), d = w * Math.sqrt(rnd()); place(x + Math.cos(a) * d, z + Math.sin(a) * d, 0, 0); put(tyre, pick([0x1d1e1f, 0x26272a]), 'plain', 0, 0.09 + ((1 - d / w) * 3 | 0) * 0.17, 0, r(-0.15, 0.15), 0, r(-0.15, 0.15)); } };
    tyres(212.5, 222, 26, 1.5); tyres(198, 229, 16, 1.2); tyres(231, 231.5, 18, 1.4);
    for (let i = 0; i < 26; i++) { place(r(188, 236), r(204, 246), r(0, 3), 0.08); const c = pick([0x2d5f8c, 0x8a3a22, 0x6b6f6c, 0x3d5b3c]); if (rnd() < 0.5) put(drum, c, 'rust', 0, 0.44, 0); else put(drum, c, 'rust', 0, 0.29, 0, 0, 0, 1.57); }

    // ---------- Skládka ---------- jen hlína, štěrk a písek: haldy jsou v terénu (krajina.js), tady jsou kamínky a hroudy na nich
    const chunk = [0, 1, 2].map((k) => { const g = new T.IcosahedronGeometry(0.5, 0), P = g.attributes.position, seen = {}; for (let i = 0; i < P.count; i++) { const key = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(2)).join(), f = seen[key] ||= r(0.65, 1.2); P.setXYZ(i, P.getX(i) * f * (1 + k * 0.35), P.getY(i) * f * 0.75, P.getZ(i) * f); } g.computeVertexNormals(); return g; });
    const spread = (x, z, rx, rz, n, cols, a, b) => { for (let i = 0; i < n; i++) { const t = r(0, 6.3), d = Math.sqrt(rnd()), s = a + (b - a) * rnd() ** 3; place(x + Math.cos(t) * d * rx, z + Math.sin(t) * d * rz, r(0, 6.3), 0.2); put(chunk[i % 3].clone().scale(s, s, s), pick(cols), 'plain', 0, s * 0.12, 0, r(0, 3), r(0, 3), 0); } };
    const GRAVEL = [0x9a9a96, 0x86878a, 0xaaa79e, 0x77797b], SOIL = [0x7a5a42, 0x6b4e3a, 0x866650], SAND = [0xcdbf9f, 0xbfae8c];
    spread(30, -106, 5.5, 5, 420, GRAVEL, 0.06, 0.22); spread(36.8, -114, 3, 2.6, 160, GRAVEL, 0.06, 0.2); spread(52, -118, 6, 5, 220, GRAVEL, 0.06, 0.2);
    spread(32, -133.7, 5, 4.5, 150, SOIL, 0.08, 0.38); spread(74, -140, 8, 6, 220, SOIL, 0.08, 0.4); spread(51.5, -142, 6, 4, 140, SOIL, 0.08, 0.35); spread(82.5, -129, 5, 4.5, 110, SOIL, 0.08, 0.35);
    spread(26, -138.5, 5, 4, 70, SAND, 0.05, 0.16); spread(79, -115, 7, 11, 130, SAND, 0.05, 0.18);

    // Vybledlý lak: jemná špína, měkké mapy rzi s oprýskaným okrajem a stékance
    const u0 = (a) => Math.sin(a * 7) * 0.6;
    const tex = KRAJINA.texOf(KRAJINA.canvas(512, 512, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); const wrap = (f) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.save(); g.translate(dx, dy); f(); g.restore(); } };
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '70,60,50' : '255,255,255'},${r(0.04, 0.16)})`; g.fillRect(rnd() * 512, rnd() * 512, r(1, 5), r(1, 5)); }
      for (let i = 0; i < 13; i++) { const x = rnd() * 512, y = rnd() * 512, W0 = r(14, 60), c = pick(['120,66,36', '98,54,32', '142,86,50']); // mapa z mnoha malých skvrn, dole stéká
        const bits = Array.from({ length: 90 }, () => { const u = r(-1, 1) * rnd(), v = r(-1, 1) * rnd(); return [x + u * W0, y + v * W0 * 0.45, r(1.5, 7) * (1.1 - Math.abs(u)), r(0.08, 0.3), rnd() < 0.16 ? r(12, 55) : 0]; });
        wrap(() => { for (const [a, b, q, o, run] of bits) { g.fillStyle = `rgba(${c},${o})`; g.beginPath(); g.ellipse(a, b, q * 1.5, q, u0(a), 0, 7); g.fill(); if (run) { const l = g.createLinearGradient(0, b, 0, b + run); l.addColorStop(0, `rgba(${c},.35)`); l.addColorStop(1, `rgba(${c},0)`); g.fillStyle = l; g.fillRect(a, b, 2.5, run); } } }); } }), true, true);
    for (const [k, m] of [['rust', new T.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.75, side: T.DoubleSide, envMapIntensity: 0.6 })], ['plain', new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide, envMapIntensity: 0.6 })]]) { const b = buf[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); }

    // Do vraků se naráží pěšky i s letadlem
    const was = W.hitBuild; W.hitBuild = (p) => { const hit = was(p); if (hit || p.x < 135 || p.x > 245 || p.z < 170 || p.z > 252) return hit; const y = p.y === 0.5 ? 0.5 : p.y - H(p.x, p.z); // chůze posílá výšku 0,5 m nad zemí
      return blocks.some((b) => { const dx = p.x - b.x, dz = p.z - b.z; return y < b.h && Math.abs(dx * b.c + dz * b.s) < b.l && Math.abs(-dx * b.s + dz * b.c) < b.w; }) ? 'vrak' : null; };
    A.count = YARD.length;
  };
  window.SKLADKA = A;
})();
