// Skládka u cesty, dvůr plný vraků jihovýchodně od letiště a osada za polem. Polohy, natočení a barvy jsou opsané z ortofota ČÚZK.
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

    // ---------- Osada u cesty jižně od pole ---------- domky, zahrady a bazén podle ortofota
    // Domek se sedlovou střechou; hřeben míří podél místní osy z, střecha smí mít víc barevných pruhů
    const homes = [], home = (x, z, w, d, h, roof, wall, deg = 0) => { const a = deg * Math.PI / 180, rise = Math.min(1.6, w * 0.2), e = 0.3, n = roof.length; place(x, z, a, 0);
      box(w, h + 0.4, d, wall, 'plain', 0, h / 2 - 0.2, 0); put(side([[-w / 2, h], [0, h + rise], [w / 2, h]], d), wall, 'plain');
      const t = Math.atan2(rise, w / 2), L = w / 2 + e, at = (s, u) => [s * u * Math.cos(t), h + rise + 0.06 - u * Math.sin(t)];
      for (const s of [-1, 1]) { const c = s < 0 ? roof.slice(0, Math.ceil(n / 2)).reverse() : roof.slice(n >> 1); c.forEach((q, i) => { const [X, Y] = at(s, (i + 0.5) * L / c.length); box(L / c.length + 0.02, 0.09, d + 2 * e, q, 'rust', X, Y, 0, 0, 0, -s * t); }); }
      for (const s of [-1, 1]) { for (let u = -d / 2 + 1.2; u < d / 2 - 0.8; u += 2.4) { box(0.05, 0.95, 1.05, 0xe9e7df, 'plain', s * w / 2, h * 0.58, u); box(0.07, 0.8, 0.9, GL, 'plain', s * w / 2, h * 0.58, u); } box(0.95, Math.min(2, h - 0.15), 0.06, 0x5c4a3a, 'plain', w * 0.18, Math.min(2, h - 0.15) / 2, s * d / 2); if (w > 4.5) { box(1, 0.8, 0.06, GL, 'plain', -w * 0.22, h * 0.58, s * d / 2); } }
      homes.push({ x, z, c: Math.cos(a), s: Math.sin(a), l: w / 2, w: d / 2, h: h + rise }); };
    home(95.5, 307.8, 8.5, 11, 2.7, [0x8f9698, 0x6d5a52, 0x6d5a52, 0x9a4238], 0xd9cfb8, -3); home(15.6, 305.6, 8, 8.4, 2.8, [0x4d5054, 0x5c6064], 0xcfc7b4, -3); home(35.8, 303.4, 3.4, 7.8, 2.4, [0xd3d8da, 0xe0e3e4], 0xc9bfa6, 90); home(42.3, 284, 4, 4.8, 2.3, [0x4b525a, 0x565d65], 0xb59a74, -4); home(48.1, 284, 5.3, 5.3, 2.4, [0x8a7566, 0x9a4238], 0xcdbb98, -4); home(56.5, 281.4, 3.3, 8, 2.3, [0xa9b8bc, 0xb6c2c5], 0xa98f6c, 86);
    home(86.7, 282, 1.6, 1.6, 2, [0xb04a38, 0xa04232], 0x8d6f4e); home(115, 311.9, 2.2, 5.3, 2.1, [0x9c3f36, 0x8f3a32], 0x9a7d5a, 87); home(70, 312, 2.4, 3, 2.1, [0x8b8178, 0x7d746c], 0xa98f6c); home(20.6, 315.4, 2.2, 2, 2, [0x9c3f36, 0x9c3f36], 0x8d6f4e);
    place(35.1, 283.3, 1.48, 0); K.karavan(WH, 5.8); homes.push({ x: 35.1, z: 283.3, c: Math.cos(1.48), s: Math.sin(1.48), l: 3, w: 1.1, h: 2.4 });
    place(54.3, 290.8, 0, 0); put(new T.CylinderGeometry(2, 2, 0.95, 28, 1, true), 0x3b7fc0, 'plain', 0, 0.47, 0); put(new T.CylinderGeometry(1.94, 1.94, 0.02, 28), 0x4fb4e0, 'plain', 0, 0.8, 0); put(new T.TorusGeometry(2, 0.05, 6, 28).rotateX(Math.PI / 2), 0xe6ebee, 'plain', 0, 0.95, 0); homes.push({ x: 54.3, z: 290.8, c: 1, s: 0, l: 1.9, w: 1.9, h: 0.95 });
    for (const [x, z, R] of [[100.7, 305.8, 0.75], [103.1, 305, 0.95]]) { place(x, z, 0, 0); put(new T.CylinderGeometry(R, R, 1.3, 18), 0xe4e6e2, 'plain', 0, 0.65, 0); homes.push({ x, z, c: 1, s: 0, l: R, w: R, h: 1.3 }); }
    for (const [x, z, L] of [[45.2, 302.6, 4.4], [71.6, 302.6, 6]]) { place(x, z, 0, 0); box(L, 0.06, 1.5, 0x1b2430, 'plain', 0, 0.75, 0, 0.45, 0, 0); for (const s of [-1, 0, 1]) { box(0.06, 0.95, 0.06, 0x8d9194, 'plain', s * (L / 2 - 0.2), 0.5, -0.45); box(0.06, 0.4, 0.06, 0x8d9194, 'plain', s * (L / 2 - 0.2), 0.2, 0.5); } } // solární panely
    place(63.2, 304.5, 0, 0); put(side([[-1.3, 0], [-1.3, 1.4], [0, 2], [1.3, 1.4], [1.3, 0]], 1.8), 0xa9c9bf, 'plain'); homes.push({ x: 63.2, z: 304.5, c: 1, s: 0, l: 1.3, w: 0.9, h: 2 }); // skleník
    for (const [x, z, w, d] of [[31, 295, 3, 1.6], [27.5, 295, 2.4, 1.6], [76.5, 313, 4, 3], [74, 282.5, 4, 2.4], [32.5, 313.5, 1.6, 2.4], [42, 313.5, 2, 3.6]]) { place(x, z, 0, 0); box(w, 0.14, d, 0x5a4634, 'plain', 0, 0.05, 0); for (let i = 0; i < w * d * 3; i++) { const s = r(0.12, 0.3); put(chunk[i % 3].clone().scale(s, s, s), pick([0x4f7a35, 0x5f8a3c, 0x3f6a30]), 'plain', r(-w / 2, w / 2) * 0.9, 0.18, r(-d / 2, d / 2) * 0.9); } } // záhony

    // ---------- Ploty ---------- drátěné panely jsou poloprůhledné, plný plot je z plechu
    const wire = { p: [], n: [], c: [], u: [] }, segs = [];
    const fence = (pts, h, color, solid = false) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], D = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(D / 2.5)), a = Math.atan2(bz - az, bx - ax);
      for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (i < n || k === pts.length - 2) { place(x, z, a, 0); box(0.07, h + 0.35, 0.07, color, 'plain', 0, h / 2 - 0.1, 0); } if (i === n) break;
        const X = ax + (bx - ax) * (i + 1) / n, Z = az + (bz - az) * (i + 1) / n, y = H(x, z), Y = H(X, Z), b = solid ? buf.plain : wire, nx = -Math.sin(a), nz = Math.cos(a), w = D / n; col.set(color);
        const quad = (y0, y1, to) => { for (const [e, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { to.p.push(e ? X : x, (e ? Y : y) + (t ? y1 : y0), e ? Z : z); to.n.push(nx, 0, nz); to.c.push(col.r, col.g, col.b); to.u.push(e * w / 0.5, t * h / 0.5); } };
        quad(-0.1, h, b); if (!solid) for (const t of [0.12, h]) quad(t - 0.05, t, buf.plain); segs.push([x, z, X, Z, (y + Y) / 2, h]); } } };
    const gate = (x, z, X, Z, w, h, color) => { for (const [px, pz, qx, qz] of [[x, z, X, Z], [X, Z, x, z]]) { const a = Math.atan2(qz - pz, qx - px) + (px === x ? 1 : -1) * 1.75; fence([[px, pz], [px + Math.cos(a) * w, pz + Math.sin(a) * w]], h, color); } }; // otevřená křídla brány
    const GREEN = 0x1f7a3d, DARK = 0x24503a;
    fence([[22.1, -112.2], [22.8, -110], [28.8, -93.5], [31, -91.5], [62, -90.5], [93, -94], [94, -108], [90.5, -128], [86, -141], [78, -151], [62, -150], [44, -149], [30, -146], [15.5, -144.5], [14.6, -141], [17, -128], [20, -118.7]], 2, GREEN); gate(22.1, -112.2, 20, -118.7, 3.2, 2, GREEN);
    fence([[16.5, 297.4], [13, 297.4], [13, 279], [45.5, 278.8], [88, 278.6], [89, 294]], 1.6, DARK); fence([[20.5, 297.4], [46.8, 296.8], [45.5, 278.8]], 1.6, DARK); fence([[46.8, 294.4], [74, 294.2]], 1.8, DARK, true); fence([[78, 294.2], [89, 294]], 1.6, DARK);
    fence([[58, 300.9], [72, 300.3], [104, 299.8]], 1.8, DARK, true); fence([[108, 299.7], [134, 299.2]], 1.8, DARK, true); fence([[134, 299.2], [134.6, 304.5]], 1.8, DARK);
    fence([[-29, 303], [7.5, 301.8], [9.5, 301.7]], 1.6, DARK); fence([[-34, 303.2], [-34, 319.5], [7.5, 318], [20, 317.2], [58, 316.6], [80, 315], [120, 314]], 1.6, DARK); fence([[7.5, 301.8], [7.5, 318]], 1.6, DARK); fence([[24, 301.3], [40, 301.2], [53.5, 301]], 1.6, DARK); fence([[43.4, 301.2], [43.3, 316.8]], 1.4, DARK); fence([[57.8, 300.9], [57.8, 316.6]], 1.6, DARK);

    // Vybledlý lak: jemná špína, měkké mapy rzi s oprýskaným okrajem a stékance
    const u0 = (a) => Math.sin(a * 7) * 0.6;
    const tex = KRAJINA.texOf(KRAJINA.canvas(512, 512, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512); const wrap = (f) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.save(); g.translate(dx, dy); f(); g.restore(); } };
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '70,60,50' : '255,255,255'},${r(0.04, 0.16)})`; g.fillRect(rnd() * 512, rnd() * 512, r(1, 5), r(1, 5)); }
      for (let i = 0; i < 13; i++) { const x = rnd() * 512, y = rnd() * 512, W0 = r(14, 60), c = pick(['120,66,36', '98,54,32', '142,86,50']); // mapa z mnoha malých skvrn, dole stéká
        const bits = Array.from({ length: 90 }, () => { const u = r(-1, 1) * rnd(), v = r(-1, 1) * rnd(); return [x + u * W0, y + v * W0 * 0.45, r(1.5, 7) * (1.1 - Math.abs(u)), r(0.08, 0.3), rnd() < 0.16 ? r(12, 55) : 0]; });
        wrap(() => { for (const [a, b, q, o, run] of bits) { g.fillStyle = `rgba(${c},${o})`; g.beginPath(); g.ellipse(a, b, q * 1.5, q, u0(a), 0, 7); g.fill(); if (run) { const l = g.createLinearGradient(0, b, 0, b + run); l.addColorStop(0, `rgba(${c},.35)`); l.addColorStop(1, `rgba(${c},0)`); g.fillStyle = l; g.fillRect(a, b, 2.5, run); } } }); } }), true, true);
    for (const [k, m] of [['rust', new T.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.75, side: T.DoubleSide, envMapIntensity: 0.6 })], ['plain', new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide, envMapIntensity: 0.6 })]]) { const b = buf[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); }

    { const mesh = KRAJINA.texOf(KRAJINA.canvas(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; for (let i = 0; i < 128; i += 16) g.fillRect(i, 0, 3, 128); for (let i = 0; i < 128; i += 43) g.fillRect(0, i, 128, 4); }), true, true), g = new T.BufferGeometry(); for (const [k, a, n] of [['position', wire.p, 3], ['normal', wire.n, 3], ['color', wire.c, 3], ['uv', wire.u, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
      const o = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, map: mesh, transparent: true, depthWrite: false, roughness: 0.7, side: T.DoubleSide })); o.receiveShadow = true; scene.add(o); }

    // Ploty: přes drát se neprojde ani neproletí, chůze posílá výšku 0
    const net = W.hitNet, turn = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
    W.hitNet = (p, q) => net(p, q) || (segs.some(([a, b, c, d, y, h]) => { if (Math.max(a, c) < Math.min(p.x, q.x) || Math.min(a, c) > Math.max(p.x, q.x) || Math.max(b, d) < Math.min(p.z, q.z) || Math.min(b, d) > Math.max(p.z, q.z) || (p.y !== 0 && Math.min(p.y, q.y) - y > h)) return false;
      return turn(a, b, c, d, p.x, p.z) * turn(a, b, c, d, q.x, q.z) < 0 && turn(p.x, p.z, q.x, q.z, a, b) * turn(p.x, p.z, q.x, q.z, c, d) < 0; }) ? 'plot' : false);
    // Do vraků se naráží pěšky i s letadlem
    const was = W.hitBuild; W.hitBuild = (p) => { const hit = was(p); const yard = p.x > 135 && p.x < 245 && p.z > 170 && p.z < 252; if (hit || !(yard || (p.x > 0 && p.x < 125 && p.z > 275 && p.z < 320))) return hit; const y = p.y === 0.5 ? 0.5 : p.y - H(p.x, p.z); // chůze posílá výšku 0,5 m nad zemí
      return (yard ? blocks : homes).some((b) => { const dx = p.x - b.x, dz = p.z - b.z; return y < b.h && Math.abs(dx * b.c + dz * b.s) < b.l && Math.abs(-dx * b.s + dz * b.c) < b.w; }) ? (yard ? 'vrak' : 'dum') : null; };
    A.count = YARD.length;
  };
  window.SKLADKA = A;
})();
