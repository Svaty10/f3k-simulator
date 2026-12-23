// Krajina kolem letiště: terén z výškopisu, ortofoto, tráva, stromy, domy, obloha.
(function (root) {
  'use strict';
  const K = {}, HALF = 1280, WIDE = 3072, NEAR = 200, clamp01 = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  const rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const inside = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > z) !== (f > z) && x < (e - a) * (z - b) / (f - b) + a) r = !r; } return r; };

  // ---------- Výška terénu ----------
  // Valy severně od letiště ve výškopisu nejsou (navezli je později), tvar je podle ortofota: x1, z1, x2, z2, poloměr, výška
  const MOUNDS = [[-183, -93, -124, -121, 8, 2.6], [-107, -146, -72, -173, 8, 2.8], [-66, -184, -38, -205, 8, 2.8], [-179, -224, -162, -199, 7, 2.2], [-298, -192, -277, -153, 8, 2.4], [-269, -139, -269, -105, 7, 2.2], [-306, -388, -332, -331, 7, 2], [-227, -506, -227, -505, 15, 2.4], [-149, -644, -110, -598, 8, 2.2], [-90, -587, -57, -547, 7, 2]];
  // Haldy na skládce u cesty, bez zarostlého porostu
  const HEAPS = [[75, -123.3, 83.5, -106.7, 6.5, 2.3], [24, -137.5, 28.5, -139.5, 5, 1.8], [30, -134, 34.5, -133.5, 4.5, 1.6], [37, -136.5, 40, -135, 4, 1.3], [48, -142, 55, -142, 4, 1.5], [29, -106.5, 31, -105, 5, 1.7], [36.5, -114.2, 37, -114, 2.8, 1], [35.5, -124.5, 39.5, -129.5, 2.4, 0.9], [43, -120, 54, -129, 3.6, 1.3], [70, -143, 77, -137, 6, 1.9], [80, -131, 85, -127, 4.5, 1.4], [48, -115, 56, -121, 5, 1.2]];
  const bump = (list, x, z) => { let m = 0; for (const [a, b, c, d, r, h] of list) { const ux = c - a, uz = d - b, u = clamp01(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz)), q = Math.hypot(a + ux * u - x, b + uz * u - z) / r; if (q < 1) m = Math.max(m, h * smooth((1 - q) * 1.25) * (0.88 + 0.12 * Math.sin(x * 0.31 + z * 0.23))); } return m; };
  const mound = (x, z) => bump(MOUNDS, x, z), heap = (x, z) => bump(HEAPS, x, z);
  const M = 321;
  // dem: 321 × 321 bodů na 2,56 km, wide: 385 × 385 bodů na 6,1 km, obojí v cm od výšky letiště.
  // Až za okrajem širšího výřezu se krajina zrcadlí a zvedá do kopců.
  const grid = (d, m, half) => {
    const mirror = (v) => { v = Math.abs(((v + half) % (4 * half) + 4 * half) % (4 * half)); return v > 2 * half ? 4 * half - v : v; };
    return (x, z) => { const i = Math.min(m - 1.001, mirror(x) / (2 * half) * (m - 1)), j = Math.min(m - 1.001, mirror(z) / (2 * half) * (m - 1)), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * m + a; return ((d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + m] * (1 - u) + d[k + m + 1] * u) * v) / 100; };
  };
  K.heightOf = (dem, wide) => {
    const A = grid(dem, M, HALF), Z = grid(wide, 385, WIDE);
    return (x, z) => {
      const q = Math.max(Math.abs(x), Math.abs(z)), e = smooth((q - 1100) / 160); let h = e < 1 ? A(x, z) * (1 - e) : 0; if (e > 0) h += Z(x, z) * e;
      const o = Math.max(Math.abs(x - 6) - 50, Math.abs(z) - 95); if (o < 45) h *= smooth(o / 45); // plocha letiště je rovná
      const far = clamp01((q - 3100) / 2900); if (far) h += far * (70 + 38 * Math.sin(x * 0.0013 + 1) + 30 * Math.cos(z * 0.0017));
      return h + (Math.abs(x) < 360 ? mound(x, z) + (x > 15 && x < 95 && z < -95 && z > -150 ? heap(x, z) : 0) : 0);
    };
  };
  if (typeof document === 'undefined') { root.KRAJINA = K; return; }

  // ---------- Načtení podkladů ----------
  const T = root.THREE, P = root.PODKLADY, img = {};
  const bin = (n) => { const s = atob(P[n].split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Int16Array(a.buffer); };
  K.load = () => Promise.all(Object.keys(P).filter((n) => P[n].startsWith('data:image')).map((n) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => { img[n] = i; ok(); }; i.onerror = () => bad(new Error('Podklad ' + n)); i.src = P[n]; })));
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; };
  const tex = (c, srgb = true, wrap = false) => { const t = new T.Texture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
  K.tex = (n, wrap = true) => tex(img[n], true, wrap); K.canvas = canvas; K.texOf = tex;
  // Barva a průhlednost jsou dva obrázky, složí se tady. Kraje se roztáhnou barvou, ať listí nemá tmavý lem.
  const cutout = (n) => { const a = img[n], b = img[n + '_a'], w = a.width, h = a.height; return canvas(w, h, (q) => {
    q.drawImage(b, 0, 0, w, h); const A = q.getImageData(0, 0, w, h).data; q.drawImage(a, 0, 0); const D = q.getImageData(0, 0, w, h), d = D.data; for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.max(0, Math.min(255, (A[i] - 40) * 1.4)); q.putImageData(D, 0, 0); }); };

  // Společné světlo pro všechno zelené: slunce, obloha a prosvítání listí
  const SUN = new T.Vector3(18, 26, 16).normalize(), wind = { uT: { value: 0 }, uW: { value: new T.Vector2(1, 0) } };
  K.SUN = SUN;

  K.make = (scene, renderer, high) => {
    const B = root.BECHOVICE, W = { high }, rnd = rand(4242), H = K.heightOf(bin('vyska'), bin('vyska2')), c = new T.Color(), m4 = new T.Matrix4(), qu = new T.Quaternion(), e = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
    // Voda mimo blízký snímek: počet obrysů, pak počet bodů a body v decimetrech; první obrys je břeh, další ostrovy
    const lakes = []; { const D = bin('voda'); for (let k = 0; k < D.length;) { const r = []; for (let n = D[k++]; n > 0; n--) { const p = []; for (let m = D[k++]; m > 0; m--, k += 2) p.push([D[k] / 10, D[k + 1] / 10]); r.push(p); } if (r.length) lakes.push(r); } }
    W.h = H; W.onField = (x, z) => B.field.some((p) => inside(p, x, z)); W.inWater = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 1500 && B.water.some((p) => inside(p, x, z))) || lakes.some((r) => inside(r[0], x, z) && !r.slice(1).some((p) => inside(p, x, z)));

    // ---------- Obloha a světlo ----------
    const HAZE = new T.Color(0xc4d6e2); scene.background = HAZE; scene.fog = new T.Fog(HAZE, 350, 5600);
    const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, uT: wind.uT },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 sun;uniform float uT;
        float h2(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
        float ns(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 q){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(q);q=q*2.03+vec2(1.7,9.2);a*=.5;}return s;}
        void main(){vec3 d=normalize(p);float h=max(d.y,0.),mu=dot(d,sun);
          vec3 c=mix(vec3(.55,.67,.76),vec3(.17,.38,.72),1.-exp(-h*4.8));c=mix(c,vec3(.10,.24,.52),smoothstep(.25,1.,h));
          c+=vec3(1.,.86,.62)*(pow(max(mu,0.),6.)*.10+pow(max(mu,0.),48.)*.22);
          vec2 q=d.xz/(d.y+.12)*1.1+uT*.0012;float ci=smoothstep(.50,.92,fb(q*vec2(.7,2.1)+fb(q*1.7)*1.3))*smoothstep(.06,.35,d.y);c=mix(c,vec3(.93,.95,.98),ci*.42);
          c+=vec3(1.,.95,.85)*smoothstep(.99965,.9999,mu)*14.;
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const sky = new T.Mesh(new T.SphereGeometry(7800, 32, 20), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
    { // Odrazy a rozptýlené světlo z téže oblohy
      const es = new T.Scene(), s2 = new T.Mesh(new T.SphereGeometry(50, 24, 16), skyMat.clone()); s2.material.uniforms.sun.value = SUN; s2.material.fragmentShader = s2.material.fragmentShader.replace('*14.', '*0.'); es.add(s2, new T.Mesh(new T.CircleGeometry(49, 24).rotateX(-Math.PI / 2).translate(0, -1.5, 0), new T.MeshBasicMaterial({ color: 0x5b6340 })));
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.02, 0.1, 100).texture; scene.environmentIntensity = 0.55; }
    scene.add(new T.HemisphereLight(0xdde8f6, 0x74734a, 1.2));
    const sun = new T.DirectionalLight(0xffe9c8, 3.5), S = high ? 38 : 14; sun.castShadow = true; sun.shadow.mapSize.set(high ? 4096 : 1024, high ? 4096 : 1024); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 190 }); scene.add(sun, sun.target); W.sun = sun;
    // Stíny drží na mřížce, jinak při chůzi plavou
    W.aimSun = (p) => { const q = S / 32; v1.set(Math.round(p.x / q) * q, H(p.x, p.z), Math.round(p.z / q) * q); sun.target.position.copy(v1); sun.position.copy(v1).addScaledVector(SUN, 95); };

    // ---------- Zem ----------
    const shrink = (i, n) => (Math.min(i.width, renderer.capabilities.maxTextureSize) > n ? canvas(n, n, (q) => q.drawImage(i, 0, 0, n, n)) : i);
    // Střechy ze snímku by prosvítaly pod modely, překryje je kus trávy odvedle
    const clean = (i) => canvas(i.width, i.height, (q, w) => { q.drawImage(i, 0, 0); const k = w / 400; for (const [x, z, rx, rz, dx] of [[34.7, 11.4, 6.5, 9.5, -15], [37.6, -21.5, 4.5, 5, -12]]) { const W2 = Math.ceil(rx * 2 * k), H2 = Math.ceil(rz * 2 * k); q.drawImage(canvas(W2, H2, (r) => { r.drawImage(i, (x + dx - rx + 200) * k, (z - rz + 200) * k, W2, H2, 0, 0, W2, H2); r.globalCompositeOperation = 'destination-in'; r.filter = `blur(${k}px)`; r.fillRect(1.6 * k, 1.6 * k, W2 - 3.2 * k, H2 - 3.2 * k); }), (x - rx + 200) * k, (z - rz + 200) * k); } });
    const farT = tex(shrink(img.okoli, high ? 4096 : 2048)), nearT = tex(shrink(clean(img.letiste), high ? 4096 : 1024)); const wideT = tex(shrink(img.dalka, high ? 4096 : 2048)); wideT.wrapS = wideT.wrapT = T.MirroredRepeatWrapping;
    W.mapNear = canvas(1024, 1024, (q) => { q.filter = 'saturate(1.35) brightness(.82)'; q.drawImage(img.letiste, 0, 0, 1024, 1024); });
    W.map = canvas(1024, 1024, (q) => { q.filter = 'saturate(1.35) brightness(.82)'; q.drawImage(img.okoli, 0, 0, 1024, 1024); }); // zmenšený snímek pro mapku, 2,5 m na bod
    W.mapWide = canvas(1024, 1024, (q) => { q.filter = 'saturate(1.35) brightness(.82)'; q.drawImage(img.dalka, 0, 0, 1024, 1024); });
    const G = { tWide: { value: wideT }, tFar: { value: farT }, tNear: { value: nearT }, tGrass: { value: tex(img.trava, false, true) }, tSoil: { value: tex(img.hlina, false, true) } };
    // Barva země v bodě xz: ortofoto, zblízka jeho ostřejší výřez, mírně oteplené
    const GCOL = `uniform sampler2D tWide,tFar,tNear;
      vec3 grade(vec3 c){float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.32);return max(c*vec3(.93,.94,.67),0.);}
      float lawn(vec2 p){vec2 a=abs(p-vec2(3.,0.));return (1.-smoothstep(34.,42.,a.x))*(1.-smoothstep(88.,94.,a.y));}
      vec3 orto(vec2 p){vec2 a=abs(p);float e=smoothstep(1130.,1270.,max(a.x,a.y));vec3 f=vec3(0.);if(e<1.)f=texture2D(tFar,vec2(p.x+1280.,1280.-p.y)/2560.).rgb*(1.-e);if(e>0.)f+=texture2D(tWide,vec2(p.x+3072.,3072.-p.y)/6144.).rgb*e;float k=1.-smoothstep(170.,196.,max(a.x,a.y));if(k>0.)f=mix(f,texture2D(tNear,vec2(p.x+200.,200.-p.y)/400.).rgb,k);f=grade(f);float g=dot(f,vec3(.3,.6,.1));return mix(f,g*vec3(.90,1.12,.42),.5*lawn(p));}\n`;
    const groundMat = mat(0xffffff, { roughness: 1, envMapIntensity: 0.35 });
    groundMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, G); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW;uniform sampler2D tGrass,tSoil;\n' + GCOL + s.fragmentShader.replace('#include <map_fragment>', `
        vec3 o=orto(vW.xz);float dist=distance(vW,cameraPosition),gr=max(lawn(vW.xz),smoothstep(-.012,.012,o.g-o.r*.985)),gy=1.-smoothstep(.02,.055,max(max(o.r,o.g),o.b)-min(min(o.r,o.g),o.b));
        mat2 R=mat2(.8,-.6,.6,.8);vec2 u=vW.xz;
        float a=dot(texture2D(tGrass,u/1.9).rgb,vec3(.333)),b=dot(texture2D(tGrass,R*u/7.3).rgb,vec3(.333)),d=dot(texture2D(tSoil,u/2.7).rgb,vec3(.333)),w=dot(texture2D(tGrass,R*u/41.).rgb,vec3(.333));
        float g1=(a/.47)*.55+(b/.47)*.45,g2=d/.36,k=mix(g2,g1,gr);k=mix(k,1.,gy*.75);
        float f1=1.-smoothstep(25.,190.,dist),f2=1.-smoothstep(250.,1400.,dist);
        k=mix(1.,k,.85*f1);k*=mix(1.,w/.47,.45*f2);
        diffuseColor.rgb=o*k;`);
    };
    // Mřížka je u letiště hustá a k obzoru řídne
    { const N = high ? 560 : 280, U = (i) => { const u = i / N * 2 - 1, a = Math.abs(u); return Math.sign(u) * 6200 * (0.05 * a + 0.95 * a ** 3); }, pos = new Float32Array((N + 1) ** 2 * 3), idx = new Uint32Array(N * N * 6); let k = 0;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = U(i), z = U(j); pos[k++] = x; pos[k++] = H(x, z) - (W.inWater(x, z) ? 2 : 0); pos[k++] = z; } k = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1; idx[k++] = a + 1; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals(); const o = new T.Mesh(g, groundMat); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
    // Valy mají vlastní hustší síť, aby nebyly hranaté
    for (const [a, b, cc, d, r] of [...MOUNDS, ...HEAPS]) { const L = Math.hypot(cc - a, d - b) || 1, ux = (cc - a) / L, uz = (d - b) / L, nu = Math.ceil((L + 2 * r + 2) / 1.2), nv = Math.ceil((2 * r + 2) / 1.2), g = new T.PlaneGeometry(1, 1, nu, nv), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const s = (q.getX(i) + 0.5) * (L + 2 * r + 2) - r - 1, t = q.getY(i) * (2 * r + 2), x = a + ux * s + uz * t, z = b + uz * s - ux * t; q.setXYZ(i, x, H(x, z) + (mound(x, z) + heap(x, z) > 0.05 ? 0.06 : -0.35), z); }
      g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } const o = new T.Mesh(g, groundMat); o.receiveShadow = true; scene.add(o); }
    // Voda
    const wm = mat(0x2f443f, { roughness: 0.07, metalness: 0.1, envMapIntensity: 1.5 });
    wm.onBeforeCompile = (s) => { s.uniforms.uT = wind.uT; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vW;uniform float uT;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `{float f=1./(1.+distance(vW,cameraPosition)*.012);vec2 q=vW.xz;vec2 n=vec2(sin(q.x*1.3+q.y*.7+uT*1.6)+sin(q.x*-.6+q.y*2.1+uT*2.1),cos(q.x*.9-q.y*1.5+uT*1.3)+sin(q.y*2.7+uT*1.9))*.03*f;normal=normalize(normal+(viewMatrix*vec4(n.x,0.,n.y,0.)).xyz);}`); };
    for (const r of lakes) { let y = 1e9; for (const [x, z] of r[0]) y = Math.min(y, H(x, z)); const V2 = (p) => p.map(([x, z]) => new T.Vector2(x, -z)), s = new T.Shape(V2(r[0])); s.holes = r.slice(1).map((p) => new T.Path(V2(p))); const o = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), wm); o.position.y = y + 0.4; scene.add(o); }
    for (const p of B.water) { let y = 1e9; for (const [x, z] of p) y = Math.min(y, H(x, z)); const o = new T.Mesh(new T.ShapeGeometry(new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z)))).rotateX(-Math.PI / 2), wm); o.position.y = y + 0.25; o.receiveShadow = true; scene.add(o); }

    // ---------- Stromy ----------
    // Trs listí poskládaný z vyfocených listů; z trsů je koruna. Normály míří od středu koruny, aby se strom stínoval jako celek.
    const leafT = cutout('list'), twigT = cutout('vetvicka'), LEAF = [[0.02, 0, 0.35, 0.3], [0.38, 0.09, 0.32, 0.25], [0, 0.29, 0.44, 0.37], [0.02, 0.67, 0.34, 0.28], [0.6, 0.34, 0.2, 0.24]];
    const cluster = (kind) => canvas(512, 512, (q, w) => { const r = rand(77 + kind), src = kind === 1 ? twigT : leafT, lit = [0.55, 0.7, 0.85, 1].map((b) => canvas(src.width, src.height, (p) => { p.filter = `brightness(${b}) hue-rotate(${kind === 1 ? 0 : 24}deg) saturate(${kind === 1 ? 0.85 : 0.72})`; p.drawImage(src, 0, 0); })), NL = kind === 1 ? 130 : 1100;
      for (let i = 0; i < NL; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * w * 0.38, lt = lit[Math.min(3, i / NL * 4 | 0)]; q.save(); q.translate(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d); q.rotate(a + 1.57 + (r() - 0.5) * 1.6);
        if (kind === 1) { const s = 85 + r() * 40; q.drawImage(lt, 40 + (r() < 0.5 ? 0 : 200), 0, 230, 512, -s * 0.25, -s / 2, s * 0.5, s); } else { const [x, y, ww, hh] = LEAF[(r() * 5) | 0], s = (kind === 2 ? 22 : 24) * (0.7 + r() * 0.6); q.drawImage(lt, x * 512, y * 512, ww * 512, hh * 512, -s / 2, -s / 2, s, s); } q.restore(); } });
    const GREEN = `
      vec3 L=normalize((viewMatrix*vec4(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)},0.)).xyz);`;
    const SWAY = 'uniform float uT;uniform vec2 uW;\n';
    // kinds: poměr šířky ku výšce, spodek koruny, počet trsů, velikost trsu, tvar
    const KIND = [{ tx: 0, w: 0.62, lo: 0.2, n: 130, s: 0.27, tint: [0.27, 0.16, 0.37] }, { tx: 1, w: 0.52, lo: 0.24, n: 115, s: 0.28, tint: [0.27, 0.18, 0.38] }, { tx: 2, w: 0.26, lo: 0.08, n: 110, s: 0.17, tint: [0.27, 0.20, 0.36] }, { tx: 0, w: 1.05, lo: 0.0, n: 46, s: 0.50, tint: [0.25, 0.16, 0.37] }];
    const clT = [0, 1, 2].map((k) => { const t = tex(cluster(k)); return t; }), bark = tex(img.kura, true, true);
    const crown = (k, seed) => { const r = rand(seed), p = [], n = [], u = [], col = [], ix = [], q = new T.Quaternion(), a = new T.Vector3(), nn = new T.Vector3(), cy = (1 + k.lo) / 2, ry = (1 - k.lo) / 2, lobes = Array.from({ length: 8 }, () => [r() * 6.283, (r() - 0.5) * 1.4, 0.15 + r() * 0.32]);
      for (let i = 0; i < k.n; i++) { const t = r() * 6.283, y = 2 * (i + 0.5) / k.n - 1, bulge = 1 + lobes.reduce((s, [la, ly, amp]) => s + amp * Math.max(0, Math.cos(t - la)) * Math.exp(-((y - ly) ** 2) * 4), -0.3), rr = Math.sqrt(1 - y * y) * (0.55 + 0.45 * Math.cbrt(r())) * bulge * k.w / 2 * (y < 0 ? 1 : 0.95);
        const cx = Math.cos(t) * rr, cz = Math.sin(t) * rr, yy = cy + y * ry * 0.88, s = k.s * (0.7 + r() * 0.5) * 0.5, b = p.length / 3; q.setFromEuler(e.set((r() - 0.5) * 1.6, r() * 6.283, r() * 6.283));
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set(sx * s, sy * s, 0).applyQuaternion(q); a.x += cx; a.y += yy; a.z += cz; a.y = Math.max(0.01, a.y); p.push(a.x, a.y, a.z); nn.set(a.x / k.w * 2, (a.y - cy) / ry * 0.9 + 0.15, a.z / k.w * 2).normalize(); n.push(nn.x, nn.y, nn.z); u.push((sx + 1) / 2, (sy + 1) / 2); const ao = 0.42 + 0.58 * clamp01(Math.hypot(a.x / k.w * 2, (a.y - cy) / ry) * 0.95) * (0.7 + 0.3 * clamp01((a.y - k.lo) / (1 - k.lo) + 0.3)); col.push(ao, ao, ao); }
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g; };
    const wood = (k, seed) => { const r = rand(seed + 5), parts = [], tube = (a, b, r0, r1) => { const d = new T.Vector3().subVectors(b, a), g = new T.CylinderGeometry(r1, r0, d.length(), 7, 1, true); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); parts.push(g); }; const top = new T.Vector3((r() - 0.5) * 0.06, 0.55, (r() - 0.5) * 0.06);
      const o = new T.Vector3(0, -0.02, 0), mid = new T.Vector3(top.x * 0.4, k.lo + 0.08, top.z * 0.4); tube(o, mid, 0.026, 0.018); tube(mid, top, 0.018, 0.008); for (let i = 0; i < 6; i++) { const t = i * 1.05 + r(), h = k.lo + 0.02 + r() * 0.25; tube(new T.Vector3(top.x * h, h, top.z * h), new T.Vector3(Math.cos(t) * k.w * 0.34, h + 0.12 + r() * 0.16, Math.sin(t) * k.w * 0.34), 0.010, 0.003); }
      const g = new T.BufferGeometry(), P2 = [], N2 = [], U2 = [], I2 = []; for (const q of parts) { const b = P2.length / 3; P2.push(...q.attributes.position.array); N2.push(...q.attributes.normal.array); U2.push(...q.attributes.uv.array); I2.push(...[...q.index.array].map((x) => x + b)); } g.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N2, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U2, 2)); g.setIndex(I2); return g; };
    const swayMat = (o, amp) => { const m = new T.MeshLambertMaterial({ side: T.DoubleSide, alphaTest: 0.42, ...o }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, wind); s.vertexShader = SWAY + s.vertexShader.replace('#include <project_vertex>', `
        #ifdef USE_INSTANCING
        { vec3 ip=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float ph=ip.x*.13+ip.z*.17+position.x*5.+position.z*4.;float sp=length(uW),k=${amp.toFixed(3)}*position.y*(.35+sp*.16);transformed.x+=sin(uT*(1.2+sp*.12)+ph)*k;transformed.z+=cos(uT*(1.05+sp*.1)+ph*1.3)*k; }
        #endif
        #include <project_vertex>`);
      // Normála koruny platí z obou stran listu; slunce listím trochu prosvítá
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', `{${GREEN}float t=max(0.,dot(normalize(-vViewPosition),L));outgoingLight+=diffuseColor.rgb*vec3(1.,1.1,.55)*(.06+.5*t*t*t);}\n#include <opaque_fragment>`); }; return m; };
    const barkM = mat(0xb9a893, { map: bark }), protos = []; KIND.forEach((k, i) => { for (let v = 0; v < 2; v++) protos.push({ k, i, leaf: crown(k, 31 + i * 7 + v), wood: wood(k, 91 + i * 5 + v), mat: swayMat({ map: clT[k.tx], vertexColors: true }, i === 3 ? 0.02 : 0.012) }); });

    const cells = new Map(), cell = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12), solidAdd = (q) => { const k = cell(q.x, q.z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); };
    const trees = []; W.trees = trees;
    { const D = bin('stromy'), isPoplar = (x, z) => B.poplars.some(([a, b]) => Math.hypot(a - x, b - z) < 26);
      const add = (x, z, h, kind) => { const w = kind === 3 ? 1 : 0.88 + rnd() * 0.3, k = KIND[kind], t = { x, z, h, p: kind * 2 + (rnd() < 0.5 ? 0 : 1), a: rnd() * 6.283, w, y: H(x, z), c: new T.Color().setHSL(k.tint[0] + (rnd() - 0.5) * 0.035, k.tint[1] + (rnd() - 0.5) * 0.12, k.tint[2] + (rnd() - 0.5) * 0.11) }; trees.push(t); const r = h * k.w * w / 2; solidAdd({ x, z, y: t.y, r: r * 0.86, h: h * 0.97, lo: h * k.lo * 0.8, t: kind === 3 ? r * 0.8 : Math.max(0.2, h * 0.03) }); };
      for (let i = 0; i < D.length; i += 3) { const x = D[i] / 10, z = D[i + 1] / 10, h = D[i + 2] / 10; if (!high && Math.hypot(x, z) > 500 && i % 2) continue; if (x > 26 && x < 46 && Math.abs(z) < 60) continue; if (isPoplar(x, z)) continue; add(x, z, h, h < 3.2 ? 3 : rnd() < 0.62 ? 0 : 1); }
      { const D2 = bin('stromy2'); for (let i = 0; i < D2.length; i += high ? 3 : 9) add(D2[i] / 10, D2[i + 1] / 10, D2[i + 2] / 10, rnd() < 0.55 ? 0 : 1); } // dál než 1,3 km od letiště
      for (let i = 1; i < B.poplars.length; i++) { const [a, b] = [B.poplars[i - 1], B.poplars[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; for (let d = 0; d < L; d += 8.5) { const u = d / L; add(a[0] + (b[0] - a[0]) * u + nx * 7 + rnd() - 0.5, a[1] + (b[1] - a[1]) * u + nz * 7 + rnd() - 0.5, 21 + rnd() * 6, 2); } }
      // Zarostlé valy
      for (const [a, b, cc, d, r, h] of MOUNDS) { const L = Math.hypot(cc - a, d - b); for (let i = 0; i < L * 0.55 + 6; i++) { const u = rnd(), an = rnd() * 6.283, q = Math.sqrt(rnd()) * r * 0.8; add(a + (cc - a) * u + Math.cos(an) * q, b + (d - b) * u + Math.sin(an) * q, 0.6 + rnd() * 1.1, 3); } } }

    // Vzdálené stromy: obrázky vyfocené ze stejných modelů, natáčejí se ke kameře
    const IM = high ? 256 : 128, atlas = new T.WebGLRenderTarget(IM * 8, IM, { colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 4 });
    { const s = new T.Scene(), oc = new T.OrthographicCamera(-0.6, 0.6, 1.1, -0.1, 0.1, 10), col = renderer.getClearColor(new T.Color()), al = renderer.getClearAlpha(), tm = renderer.toneMapping; oc.position.set(0, 0, 4); renderer.toneMapping = T.NoToneMapping; renderer.setClearColor(0x4a5a2c, 0); renderer.setRenderTarget(atlas); renderer.clear(); atlas.scissorTest = true;
      protos.forEach((p, i) => { s.clear(); s.add(new T.Mesh(p.leaf, new T.MeshBasicMaterial({ map: clT[p.k.tx], alphaTest: 0.42, vertexColors: true, side: T.DoubleSide })), new T.Mesh(p.wood, new T.MeshBasicMaterial({ map: bark, color: 0x8a7a66 }))); atlas.viewport.set(i * IM, 0, IM, IM); atlas.scissor.set(i * IM, 0, IM, IM); renderer.setRenderTarget(atlas); renderer.render(s, oc); });
      renderer.setRenderTarget(null); renderer.setClearColor(col, al); renderer.toneMapping = tm; }
    const LOD = { value: new T.Vector4(0, 0, high ? 150 : 60, 0) };
    { const n = trees.length, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.6, -0.1, 0, 0.6, -0.1, 0, 0.6, 1.1, 0, -0.6, 1.1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
      const A = new Float32Array(n * 4), Cc = new Float32Array(n * 4); trees.forEach((t, i) => { A.set([t.x, t.y, t.z, t.h], i * 4); Cc.set([t.c.r, t.c.g, t.c.b, t.p + (t.w - 0.5) * 0.5], i * 4); }); g.setAttribute('iA', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(Cc, 4));
      const im = new T.MeshLambertMaterial({ map: atlas.texture, alphaTest: 0.35, side: T.DoubleSide }); im.onBeforeCompile = (s) => { s.uniforms.uLod = LOD;
        s.vertexShader = 'attribute vec4 iA,iC;uniform vec4 uLod;varying vec3 vC;varying vec2 vQ;varying vec3 vR,vU,vF;\n' + s.vertexShader.replace('#include <begin_vertex>', `
          float pi_=floor(iC.w),wd=fract(iC.w)*2.+.5;vC=iC.rgb;vec3 to=cameraPosition-iA.xyz;vec2 f=normalize(to.xz+1e-4);vec3 rt=vec3(f.y,0.,-f.x);
          float on=step(uLod.z,distance(iA.xz,uLod.xy));vec3 transformed=iA.xyz+(rt*position.x*wd+vec3(0.,position.y,0.))*iA.w*on;
          vQ=vec2(position.x*2.4,(position.y-.55)*2.);vR=(viewMatrix*vec4(rt,0.)).xyz;vU=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;vF=(viewMatrix*vec4(f.x,0.,f.y,0.)).xyz;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((uv.x+floor(iC.w))/8.,uv.y);');
        s.fragmentShader = 'varying vec3 vC;varying vec2 vQ;varying vec3 vR,vU,vF;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx=texture2D(map,vMapUv);diffuseColor=vec4(tx.rgb/max(tx.a,.05)*vC*LEAFK,tx.a);').replace('LEAFK', '2.6').replace('#include <normal_fragment_begin>', 'vec2 q=vQ*.95;vec3 normal=normalize(vR*q.x+vU*(q.y+.15)+vF*sqrt(max(.05,1.-dot(q,q))));vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', `{${GREEN}float t=max(0.,dot(normalize(-vViewPosition),L));outgoingLight+=diffuseColor.rgb*vec3(1.,1.1,.55)*(.06+.35*t*t*t);}\n#include <opaque_fragment>`); };
      const o = new T.Mesh(g, im); o.frustumCulled = false; scene.add(o); }
    // Blízké stromy celé z listí; seznam se přepočítá, když se kamera posune
    const CAP = high ? 260 : 60, near = protos.map((p) => { const mk = (g, m) => { const o = new T.InstancedMesh(g, m, CAP); o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; scene.add(o); return o; }; const l = mk(p.leaf, p.mat); l.setColorAt(0, c.set(1, 1, 1)); l.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: clT[p.k.tx], alphaTest: 0.42, side: T.DoubleSide }); return { l, w: mk(p.wood, barkM) }; });
    let lodX = 1e9, lodZ = 1e9;
    const lod = (x, z) => { if (Math.hypot(x - lodX, z - lodZ) < 14) return; lodX = x; lodZ = z; const R0 = high ? 150 : 60, list = []; for (const t of trees) { const d = Math.hypot(t.x - x, t.z - z); if (d < R0) list.push([d, t]); } list.sort((a, b) => a[0] - b[0]); for (const q of near) q.l.count = q.w.count = 0;
      let R = R0; for (const [d, t] of list) { const q = near[t.p], i = q.l.count; if (i >= CAP) { R = d; break; } m4.compose(v1.set(t.x, t.y, t.z), qu.setFromEuler(e.set(0, t.a, 0)), v2.set(t.h * t.w, t.h, t.h * t.w)); q.l.setMatrixAt(i, m4); q.w.setMatrixAt(i, m4); q.l.setColorAt(i, c.copy(t.c).multiplyScalar(2.6)); q.l.count = q.w.count = i + 1; }
      for (const q of near) { q.l.instanceMatrix.needsUpdate = q.w.instanceMatrix.needsUpdate = q.l.instanceColor.needsUpdate = true; } LOD.value.set(x, z, R, 0); };

    // Pěšky neprojdeš kmenem, křovím ani vodou
    const around = function* (x, z) { const a = Math.floor(x / 12), b = Math.floor(z / 12); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) yield* cells.get((a + i) + ',' + (b + j)) || []; };
    W.solid = (x, z) => { if (W.inWater(x, z)) return true; for (const q of around(x, z)) if (Math.hypot(x - q.x, z - q.z) < q.t + 0.2) return true; return false; };
    W.treeAt = (p) => { for (const q of around(p.x, p.z)) { const y = p.y - q.y, d = Math.hypot(p.x - q.x, p.z - q.z); if (y < q.h && (d < q.t || (y > q.lo && d < q.r * Math.sqrt(Math.max(0.05, 1 - ((y - (q.h + q.lo) / 2) / ((q.h - q.lo) / 2)) ** 2))))) return true; } return false; };

    // ---------- Tráva ----------
    // Mapa kolem letiště: R = výška stébel, G = výška terénu. Barvu bere tráva z ortofota pod sebou.
    const roads = B.road.concat(B.track).flatMap((p) => p.slice(1).map((b, i) => [p[i], b])).filter(([a, b]) => Math.min(Math.hypot(...a), Math.hypot(...b)) < 520);
    const roadD = (x, z) => { let d = 99; for (const [a, b] of roads) { const ux = b[0] - a[0], uz = b[1] - a[1], u = clamp01(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)); d = Math.min(d, Math.hypot(a[0] + ux * u - x, a[1] + uz * u - z)); } return d; };
    const run = B.runway[0], RU = [run[1][0] - run[0][0], run[1][1] - run[0][1]], RL = Math.hypot(...RU), onRun = (x, z) => { const s = ((x - run[0][0]) * RU[0] + (z - run[0][1]) * RU[1]) / RL, t = ((x - run[0][0]) * RU[1] - (z - run[0][1]) * RU[0]) / RL; return s > -3 && s < RL + 3 && Math.abs(t) < 14; };
    const under = (x, z) => [[34.8, 11.7, 3, 5.5], [37.4, -21.4, 1.8, 2.7]].some(([a, b, e1, l1]) => Math.abs((x - a) * 0.991 - (z - b) * 0.133) < e1 && Math.abs((x - a) * 0.133 + (z - b) * 0.991) < l1);
    const GN = 401, GA = 200, gd = new Uint16Array(GN * GN * 4), half = T.DataUtils.toHalfFloat;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = i - GA, z = j - GA, d = roadD(x, z), f = W.onField(x, z), site = x > 24 && x < 45 && z > -40 && z < 70; let g = f ? (under(x, z) ? 0 : onRun(x, z) ? 0.05 : site ? 0.075 : 0.095) : d < 9 ? 0.26 : mound(x, z) > 0.1 ? 0.42 : z < -110 && x < 10 ? 0.16 : 0.1; if (d < 3.1) g = 0; gd.set([half(g), half(H(x, z)), 0, half(1)], (j * GN + i) * 4); }
    const gmap = new T.DataTexture(gd, GN, GN, T.RGBAFormat, T.HalfFloatType); gmap.minFilter = gmap.magFilter = T.LinearFilter; gmap.needsUpdate = true;
    const grassU = { tMap: { value: gmap }, uC: { value: new T.Vector3() } };
    { const TILE = high ? 34 : 20, N = high ? 60000 : 12000, v = [], nr = [], BL = 5; for (let i = 0; i < BL; i++) { const a = i * 2.4 + 0.3, dx = Math.cos(a), dz = Math.sin(a), o = 0.012 + i * 0.013, w = 0.0042, h = 0.75 + (i % 3) * 0.2, bx = dx * (o + 0.045), bz = dz * (o + 0.045); v.push(dx * o - dz * w, 0, dz * o + dx * w, dx * o + dz * w, 0, dz * o - dx * w, bx, h, bz); nr.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nr, 3)); g.instanceCount = N; const A = new Float32Array(N * 4); for (let i = 0; i < N; i++) A.set([rnd() * TILE, rnd() * TILE, rnd() * 6.283, rnd()], i * 4); g.setAttribute('iA', new T.InstancedBufferAttribute(A, 4));
      const gm = new T.MeshLambertMaterial({ side: T.DoubleSide }); gm.onBeforeCompile = (s) => { Object.assign(s.uniforms, wind, grassU, { tFar: G.tFar, tNear: G.tNear });
        s.vertexShader = SWAY + `attribute vec4 iA;uniform sampler2D tMap;uniform vec3 uC;varying vec3 vC;\n` + GCOL.replaceAll('texture2D(', 'textureLod(').replace('/2560.)', '/2560.,1.)').replace('/6144.)', '/6144.,1.)').replace('/400.)', '/400.,1.)') + s.vertexShader.replace('#include <begin_vertex>', `
          vec2 q=uC.xz+mod(iA.xy-uC.xz,${TILE.toFixed(1)})-${(TILE / 2).toFixed(1)};vec4 mp=textureLod(tMap,(q+200.5)/401.,0.);float r=distance(q,uC.xz)/${(TILE / 2).toFixed(1)};
          float ed=1.-smoothstep(.62,1.,r),hh=mp.r*(.55+iA.w*.8)*ed*step(max(abs(q.x),abs(q.y)),198.);float ca=cos(iA.z),sa=sin(iA.z),wd=1.+mp.r*3.;
          vec3 transformed=vec3((position.x*ca-position.z*sa)*wd,position.y*hh,(position.x*sa+position.z*ca)*wd);
          float sp=length(uW);vec2 wn=uW/max(sp,.1);float gust=sin(uT*(2.2+sp*.25)-dot(q,wn)*.55+iA.w*1.5)*.5+.6;transformed.xz+=wn*position.y*position.y*hh*min(.9,sp*.09)*gust;
          transformed+=vec3(q.x,mp.g-.004,q.y);if(hh<.004)transformed=vec3(0.,-90.,0.);
          vC=orto(q)*mix(.72,1.5,position.y)*(.82+.36*iA.w)*mix(vec3(1.),vec3(1.12,1.05,.8),iA.w*iA.w);`);
        s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
      const o = new T.Mesh(g, gm); o.frustumCulled = false; o.receiveShadow = high; scene.add(o); }
    // Vyšší trsy a kytky podél silnice a na valech
    { const N = high ? 5200 : 1400, g = new T.BufferGeometry(), p = [], u = [], n = [], ix = []; for (let i = 0; i < 3; i++) { const a = i * 1.047, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, b = i * 4; p.push(-x, 0, -z, x, 0, z, x, 0.62, z, -x, 0.62, -z); u.push(0, 0, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 4; k++) n.push(0, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix);
      const cut = cutout('trs'), tt = tex(canvas(512, 256, (q) => { q.drawImage(cut, 210, 0, 300, 100, 0, 20, 512, 236); })), o = new T.InstancedMesh(g, swayMat({ map: tt, alphaTest: 0.3 }, 0.12), N), fl = new T.InstancedMesh(new T.IcosahedronGeometry(0.03, 0), mat(0xffffff), N); let k = 0, f = 0;
      for (let i = 0; i < 90000 && k < N; i++) { const x = (rnd() - 0.5) * 380, z = (rnd() - 0.5) * 390, d = roadD(x, z), md = mound(x, z); if (W.onField(x, z) || d < 3.6 || (d > 9 && md < 0.3) || heap(x, z) > 0.05 || (z > -141 && z < -78 && x > 3 + (z + 160) * 0.35 && x < (z < -92 ? 90 : 38)) || W.inWater(x, z)) continue; const s = 0.45 + rnd() * 0.75, y = H(x, z) - 0.03; m4.compose(v1.set(x, y, z), qu.setFromEuler(e.set(0, rnd() * 6, 0)), v2.set(s, s * (0.8 + rnd() * 0.6), s)); o.setMatrixAt(k, m4); o.setColorAt(k++, c.setHSL(0.17 + rnd() * 0.07, 0.3, 0.55 + rnd() * 0.25).multiplyScalar(2));
        if (rnd() < 0.22) { fl.setMatrixAt(f, m4.compose(v1.set(x + 0.1, y + 0.36 * s, z), qu, v2.set(1, 0.6, 1))); fl.setColorAt(f++, c.setHex([0xd8261c, 0xf4f1e6, 0xf2c924, 0x6a7fd6][(rnd() * 4) | 0])); } }
      o.count = k; fl.count = f; o.frustumCulled = fl.frustumCulled = false; o.receiveShadow = true; scene.add(o, fl); }

    // ---------- Domy ----------
    // Nejmenší obdélník kolem půdorysu, delší stranou podél u
    const frame = (P0) => { let best = null; for (let i = 0; i < P0.length; i++) { const [px, pz] = P0[i], [nx, nz] = P0[(i + 1) % P0.length], dx = nx - px, dz = nz - pz, L = Math.hypot(dx, dz); if (L < 1) continue; const ux = dx / L, uz = dz / L; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [a, b] of P0) { const s = a * ux + b * uz, t = -a * uz + b * ux; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); } const S = (a1 - a0) * (b1 - b0); if (!best || S < best.S) best = { S, ux, uz, a0, a1, b0, b1 }; }
      if (best && best.a1 - best.a0 < best.b1 - best.b0) { const { S, ux, uz, a0, a1, b0, b1 } = best; best = { S, ux: -uz, uz: ux, a0: b0, a1: b1, b0: -a1, b1: -a0 }; } return best; };
    { const wall = (base) => { const t = tex(canvas(256, 192, (q, w, h) => { q.fillStyle = base; q.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},.035)`; q.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 20, 2 + rnd() * 8); } for (const x of [40, 150]) { q.fillStyle = '#f3f1ea'; q.fillRect(x, 52, 66, 84); q.fillStyle = '#2c3a44'; q.fillRect(x + 6, 58, 25, 72); q.fillRect(x + 35, 58, 25, 72); } }), true, true); t.repeat.set(1 / 5.5, 1 / 3); return mat(0xffffff, { map: t }); };
      const tile = (col) => { const t = tex(canvas(64, 64, (q) => { q.fillStyle = col; q.fillRect(0, 0, 64, 64); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { q.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.14})`; q.fillRect(i * 16, j * 16, 15, 4); q.fillRect(i * 16, j * 16, 2, 16); } }), true, true); t.repeat.set(0.7, 0.7); return mat(0xffffff, { map: t, side: T.DoubleSide }); };
      // Všechny domy v jednom kuse; vzdálenější jsou uložené jako počet bodů, výška a půdorys v decimetrech
      const D = bin('domy'), wl = { p: [], u: [], c: [] }, rf = { p: [], u: [], c: [] }, tri = (o, col, ...v) => { for (const [x, y, z, a, b] of v) { o.p.push(x, y, z); o.u.push(a, b); o.c.push(col.r, col.g, col.b); } }, quad = (o, col, a, b, c2, d) => tri(o, col, a, b, c2, a, c2, d);
      const WC = [0xe9dfc8, 0xe6e2da, 0xd9c7a2, 0xcfd3cf, 0xf0ece2].map((h) => new T.Color(h)), RC = [0x9c4a30, 0x84402f, 0x6f6a66, 0xa4553a, 0x7a4636].map((h) => new T.Color(h)), GREY = [0x8d8f8e, 0xa3a5a2, 0x77797a].map((h) => new T.Color(h)), pick = (l) => l[(rnd() * l.length) | 0];
      const list = []; for (let k = 0; k < D.length;) { const p = [], n = D[k++], h = D[k++] / 10; for (let i = 0; i < n; i++, k += 2) p.push([D[k] / 10, D[k + 1] / 10]); list.push({ p, h }); }
      for (const h of B.house) { const [x, z] = h.p[0]; if (Math.abs(x) < HALF && Math.abs(z) < HALF && Math.hypot(x, z) > 60) list.push(h); }
      for (const { p, h: h0 } of list) { const hh = Math.max(2.8, h0); const q0 = p[0], q1 = p[p.length - 1], P0 = q0[0] === q1[0] && q0[1] === q1[1] ? p.slice(0, -1) : p, n = P0.length;
        let y = 1e9; for (const [a, b] of P0) y = Math.min(y, H(a, b)); const v2 = P0.map(([a, b]) => new T.Vector2(a, b)), S = Math.abs(T.ShapeUtils.area(v2)), f = frame(P0), big = S > 420 || !f || S < f.S * 0.62, eave = big ? hh : hh * 0.62, top = y + eave, wc = pick(WC); let run = 0;
        for (let i = 0; i < n; i++) { const [a, b] = P0[i], [q, r] = P0[(i + 1) % n], L = Math.hypot(q - a, r - b); quad(wl, wc, [a, y - 1.5, b, run, -1.5], [q, y - 1.5, r, run + L, -1.5], [q, top, r, run + L, eave], [a, top, b, run, eave]); run += L; }
        if (big) { const col = pick(GREY); for (const t of T.ShapeUtils.triangulateShape(v2, [])) tri(rf, col, ...t.map((i) => [P0[i][0], top, P0[i][1], 0.02, 0.6])); continue; }
        const { ux, uz } = f, a0 = f.a0 - 0.4, a1 = f.a1 + 0.4, b0 = f.b0 - 0.4, b1 = f.b1 + 0.4, bm = (b0 + b1) / 2, y0 = top - 0.1, y1 = top + Math.min(4.5, (b1 - b0) * 0.42), len = a1 - a0, sl = Math.hypot(b1 - bm, y1 - y0), Q = (s, t, yy, u, v) => [s * ux - t * uz, yy, s * uz + t * ux, u, v], rc = pick(RC);
        quad(rf, rc, Q(a0, b0, y0, 0, 0), Q(a1, b0, y0, len, 0), Q(a1, bm, y1, len, sl), Q(a0, bm, y1, 0, sl)); quad(rf, rc, Q(a0, bm, y1, 0, sl), Q(a1, bm, y1, len, sl), Q(a1, b1, y0, len, 0), Q(a0, b1, y0, 0, 0));
        for (const e2 of [a0 + 0.4, a1 - 0.4]) tri(wl, wc, Q(e2, b0, y0, 0, 0.1), Q(e2, bm, y1, 0.1, 0.2), Q(e2, b1, y0, 0.2, 0.1)); }
      for (const [o, m] of [[wl, wall('#ffffff')], [rf, tile('#ffffff')]]) { m.vertexColors = true; m.side = T.DoubleSide; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); g.computeVertexNormals(); const q = new T.Mesh(g, m); q.frustumCulled = false; scene.add(q); } }

    // ---------- Mraky ----------
    // Kumulus: shluk koulí s plochou základnou, osvětlený shora, okraje rozbité šumem
    const puff = [0, 1, 2, 3].map((n) => tex(canvas(320, 176, (q, w, h) => { const r = rand(900 + n * 17), D = q.createImageData(w, h), d = D.data, balls = []; for (let i = 0; i < 46; i++) { const u = (r() - 0.5) * 2, top = (1 - u * u) * (0.55 + 0.45 * r()), R = 13 + r() * 25 * (1 - Math.abs(u) * 0.6); balls.push([w / 2 + u * w * 0.38, h * 0.74 - r() * top * h * 0.5, R, (r() - 0.5) * 30]); }
      const g = new Float32Array(70 * 40).map(() => r()), ns = (x, y) => { const a = x | 0, b = y | 0, u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), G2 = (i, j) => g[(j % 40) * 70 + (i % 70)]; return (G2(a, b) * (1 - s) + G2(a + 1, b) * s) * (1 - t) + (G2(a, b + 1) * (1 - s) + G2(a + 1, b + 1) * s) * t; }, fb = (x, y) => ns(x / 16, y / 16) * 0.5 + ns(x / 8 + 9, y / 8 + 5) * 0.27 + ns(x / 4 + 3, y / 4 + 7) * 0.15 + ns(x / 2.1, y / 2.1) * 0.08;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = fb(x, y) - 0.5, xx = x + f * 26, yy = y + (fb(x + 60, y + 30) - 0.5) * 24; let z = -99, nx = 0, ny = 0, a = 0; for (const [bx, by, R, bz] of balls) { const dx = (xx - bx) / R, dy = (yy - by) / R, s = 1 - dx * dx - dy * dy; if (s <= 0) continue; a += s * 0.9; const zz = bz + Math.sqrt(s) * R; if (zz > z) { z = zz; nx = dx; ny = dy; } }
        const base = clamp01((h * 0.84 - y + f * 14) / 16), al = smooth(a * 1.5 + f * 0.5) * base * smooth(Math.min(x, w - x, y, h - y) / 14), up = clamp01((h * 0.8 - y) / (h * 0.55)), l = clamp01(0.50 + 0.36 * up - ny * 0.2 + nx * 0.07 + f * 0.25), i = (y * w + x) * 4; d[i] = 168 + 87 * l; d[i + 1] = 178 + 77 * l; d[i + 2] = 194 + 61 * l; d[i + 3] = 255 * al; } q.putImageData(D, 0, 0); })));
    W.dot = tex(canvas(32, 32, (q) => { q.fillStyle = '#fff'; q.beginPath(); q.arc(16, 16, 14, 0, 7); q.fill(); }));
    W.makeCloud = (s = 1) => { const o = new T.Group(); for (let i = 0; i < 3; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: puff[(rnd() * 4) | 0], transparent: true, depthWrite: false, fog: false, opacity: 0.85 })), k = (i ? 62 + rnd() * 40 : 120) * s; sp.material.color.setScalar(1.25); sp.scale.set(k * 1.5 * (rnd() < 0.5 ? -1 : 1), k * 0.82, 1); sp.position.set(i ? (rnd() - 0.5) * 120 * s : 0, i ? (rnd() - 0.6) * 12 * s : 6 * s, (rnd() - 0.5) * 50 * s); o.add(sp); } return o; };
    for (let i = 0; i < 22; i++) { const o = W.makeCloud(1.7 + rnd() * 1.6), a = rnd() * 6.283, r = 1300 + rnd() * 3600; o.position.set(Math.cos(a) * r, 470 + rnd() * 330, Math.sin(a) * r); for (const q of o.children) q.material.color.lerp(c.setRGB(0.82, 0.88, 0.94), clamp01(r / 6500)); scene.add(o); }

    W.update = (cam, t, w) => { wind.uT.value = t; if (w) wind.uW.value.set(w.x, w.z); grassU.uC.value.copy(cam.position); lod(cam.position.x, cam.position.z); sky.position.copy(cam.position); };
    return W;
  };
  root.KRAJINA = K;
})(typeof window !== 'undefined' ? window : globalThis);
