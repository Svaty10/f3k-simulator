// Hra: stav, vstupy, kamera, zvuk, panel a menu.
(function () {
  'use strict';
  const T = THREE, { Air, Glider, FLAPS, V, dirOf, clamp, smooth } = F3K, $ = (id) => document.getElementById(id);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('hrne.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('hrne.' + k, JSON.stringify(v)); } catch { /* soukromé okno */ } },
  };
  const cs = (n, d = 1) => { const s = Math.abs(n).toFixed(d); return (n < 0 && +s !== 0 ? '−' : '') + s.replace('.', ','); };
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // ---------- Scéna ----------
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true }); } catch {
    document.querySelector('.lead').textContent = 'Hra potřebuje WebGL a prohlížeč ho nemá zapnuté. Zapni hardwarovou akceleraci nebo zkus Chrome či Edge.';
    $('go').disabled = true; return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.1, 9000);
  const W = MODELS.makeWorld(scene), plane = MODELS.makePlane(), wreck = MODELS.makeWreck(scene, plane); scene.add(plane);
  const pilot = MODELS.makePerson({ shirt: 0xf3f4f2, shorts: 0x2d3440, cap: 0xff4a1c, glasses: true });
  const coach = MODELS.makePerson({ shirt: 0x3f5877, shorts: 0x6f6650, cap: 0x17181b, glasses: true, watch: true, vest: 0xffd21f });
  scene.add(pilot.root, coach.root);
  const blob = new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-1.571), new T.MeshBasicMaterial({ color: 0x0c2004, transparent: true, opacity: 0.35, depthWrite: false }));
  blob.renderOrder = 2; scene.add(blob);
  const lineOf = (n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
  const trail = { n: 90, pts: [], acc: 0, l: new T.Line(lineOf(90), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })) };
  trail.l.frustumCulled = false; scene.add(trail.l);
  const TH = 7, PN = 130;
  const dots = new T.Points(lineOf(TH * PN), new T.PointsMaterial({ color: 0xffe94d, map: W.dot, size: 1.6, transparent: true, opacity: 0.75, depthWrite: false }));
  dots.frustumCulled = false; dots.visible = false; scene.add(dots);
  const sky = Array.from({ length: TH }, () => { const c = W.makeCloud(1.1), b = [MODELS.makeBird(), MODELS.makeBird()]; scene.add(c, ...b); return { c, b }; });

  // ---------- Stav ----------
  const saved = store.get('cfg', {}); if (!saved.camFov) for (const k of ['camUp', 'camDist', 'acro']) delete saved[k]; // starší uložené nastavení kamery a řízení
  if (saved.camV !== 2) delete saved.camUp; // výchozí úhel kamery se změnil na 0°
  const cfg = Object.assign({ mass: 240, wind: 3, random: false, th: 1, see: false, sound: true, camUp: 0, camDist: 5.2, camFov: 40, acro: false }, saved, { camV: 2 });
  const best = Object.assign({ time: 0, launch: 0, high: 0, catches: 0 }, store.get('best', {}));
  const HOME = V(0, 0, 0), COACH = V(), STEPS = [0.42, 0.78, 1.1], LEN = [0.85, 1.15, 1.4], RUN = STEPS[2], SPIN = 1.75, LATE = 0.42; // tři kroky, na třetím otočka na noze a hod
  let air = new Air({ wind: 3, from: 0.5 }), g = new Glider(0.24), tr = new TRENER.Trener(), fig = new TRENER.Figures(), figs = { premet: 0, vykrut: 0 };
  let state = 'menu', t = 0, st = 0, aim = 0, pos = V(), camMode = 0, acc = 0, flight = 0, maxH = 0;
  let bubble = 0, mood = 'idle', moodT = 0, idleSaid = false, lift = 0, varioS = 0, turned = 0, headPrev = 0, running = false, runDir = 0;
  let broken = false, afoot = false, armed = false, runDt = 0, runFrom = V(), pushOk = false, walkN = 0, walkA = 0, coachWalk = 0, coachDir = 0;
  let downKind = 'land', fetchFrom = V(), fetchTo = V(), fetchT = 1;
  const camPos = new T.Vector3(0, 3, 8), camLook = new T.Vector3(); let camHead = 0, camSnap = true;

  // ---------- Vstupy ----------
  const keys = {}, stick = { roll: 0, pitch: 0, yaw: 0, brake: false, assist: true, acro: true }, padBtn = {};
  let pad = store.get('pad', null), tap = false, act = false, actPrev = false;
  const isDown = (...k) => k.some((x) => keys[x]);
  const nextCam = () => { camMode = (camMode + 1) % 3; camSnap = true; };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyN' && !e.repeat && $('dhelp').open) { $('dhelp').close(); return; }
    if (state === 'menu' || document.querySelector('dialog[open]')) return;
    if (e.code === 'KeyN') { for (const k in keys) keys[k] = false; if (synth) synth.pause(); if (au) au.ctx.suspend(); $('dhelp').showModal(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space') tap = true; // i ťuknutí kratší než snímek
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (n !== undefined) g.flap = n;
    if (e.code === 'KeyC') nextCam();
    if (e.code === 'KeyR') { pos = V(); $('res').hidden = true; hush(); idleSaid = true; actPrev = true; toAim(); } // reset: zpátky na letiště s letadlem v ruce
    if (e.code === 'KeyX') { cfg.acro = !cfg.acro; setMode(); save(); note(cfg.acro ? 'Řízení Akro: plné výchylky, náklon hlídáš ty' : 'Řízení Jemné: klidné reakce, náklon do 50°'); }
    if (e.code === 'KeyT') { cfg.see = !cfg.see; $('see').checked = cfg.see; save(); }
    if (e.code === 'KeyM') { cfg.sound = !cfg.sound; save(); if (!cfg.sound) hush(); }
    if (e.code === 'Escape') toMenu();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // Úhel a odstup kamery: F/G nebo tažení myší, kolečko
  const camMove = (up, dist) => { cfg.camUp = clamp(cfg.camUp + up, -12, 40); cfg.camDist = clamp(cfg.camDist * dist, 2.8, 14); };
  let saveT = 0; const camSave = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); };
  addEventListener('wheel', (e) => { if (state === 'menu') return; camMove(0, Math.exp(clamp(e.deltaY, -200, 200) * 0.001)); camSave(); }, { passive: true });
  addEventListener('pointermove', (e) => { if (state === 'menu' || !(e.buttons & 1)) return; camMove(e.movementY * 0.12, 1); camSave(); });
  const gp = () => (navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected) : null);
  function setMode() { for (const r of document.getElementsByName('ctl')) r.checked = (r.value === 'acro') === cfg.acro; }
  function readInput(dt) {
    let r = (isDown('KeyD', 'ArrowRight') ? 1 : 0) - (isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    let q = (isDown('KeyS', 'ArrowDown') ? 0.85 : 0) - (isDown('KeyW', 'ArrowUp') ? 0.85 : 0);
    let brake = false, analog = false; act = isDown('Space') || tap; tap = false;
    let y2 = (isDown('KeyE') ? 1 : 0) - (isDown('KeyQ') ? 1 : 0);
    const p = gp();
    if (p) {
      const m = pad || { a: p.axes.length > 2 ? 2 : 0, as: 1, a0: 0, e: p.axes.length > 3 ? 3 : 1, es: 1, e0: 0, y: p.axes.length > 3 ? 0 : -1, ys: 1, y0: 0 };
      const ax = (i, s, c) => { const v = clamp(((p.axes[i] ?? 0) - c) * s, -1, 1); return Math.abs(v) < 0.06 ? 0 : v; };
      const x = ax(m.a, m.as, m.a0), y = ax(m.e, m.es, m.e0);
      if (!r && !q && (x || y)) { r = x; q = y; analog = true; }
      if (!y2 && m.y >= 0) y2 = ax(m.y, m.ys, m.y0);
      const b = (i) => !!p.buttons[i]?.pressed, edge = (i) => { const v = b(i), o = padBtn[i]; padBtn[i] = v; return v && !o; };
      act = act || b(0); brake = brake || b(1) || (p.buttons[7]?.value ?? 0) > 0.4;
      if (edge(5)) g.flap = Math.min(2, g.flap + 1);
      if (edge(4)) g.flap = Math.max(0, g.flap - 1);
      if (edge(3)) nextCam();
    }
    // Jemné řízení: menší výchylky a pomalejší náběh (při míření na zemi neplatí)
    const soft = !cfg.acro && state === 'air'; if (soft) { r *= 0.6; q *= 0.65; y2 *= 0.65; }
    // Klávesa nabíhá svižně a po puštění se vrací skoro hned, jinak letadlo plave
    const go = (v, to, kin = soft ? 9 : 12) => v + (to - v) * Math.min(1, dt * (analog ? 30 : Math.abs(to) < Math.abs(v) || to * v < 0 ? 30 : kin));
    stick.roll = go(stick.roll, r); stick.pitch = go(stick.pitch, q, soft ? 9 : 6); stick.yaw = go(stick.yaw, y2); stick.acro = cfg.acro; stick.brake = brake; stick.assist = !analog || !cfg.acro;
  }

  // ---------- Zvuk ----------
  let au = null;
  function audio() {
    if (au) { au.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = new C(), out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    const wg = ctx.createGain(); wg.gain.value = 0; n.connect(f).connect(wg).connect(out); n.start();
    const o = ctx.createOscillator(); o.type = 'triangle'; const vg = ctx.createGain(); vg.gain.value = 0; o.connect(vg).connect(out); o.start();
    au = { ctx, out, f, wg, o, vg, ph: 0 };
  }
  function blip(freq, dur, type, vol) {
    if (!au || !cfg.sound) return; const { ctx } = au, o = ctx.createOscillator(), a = ctx.createGain(), n = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, n); o.frequency.exponentialRampToValueAtTime(freq * 0.4, n + dur);
    a.gain.setValueAtTime(vol, n); a.gain.exponentialRampToValueAtTime(0.001, n + dur); o.connect(a).connect(au.out); o.start(); o.stop(n + dur);
  }
  function sound(dt) {
    if (!au) return; const now = au.ctx.currentTime, fly = state === 'air', on = cfg.sound && state !== 'menu' ? 1 : 0;
    const sp = fly ? g.speed : state === 'spin' ? 5 + st * 16 : 2, d = fly ? Math.max(1, cam.position.distanceTo(plane.position) / 7) : 1;
    au.f.frequency.setTargetAtTime(250 + sp * 75, now, 0.05); au.wg.gain.setTargetAtTime(on * (talking ? 0.5 : 1) * clamp(sp * sp * 0.0011, 0.008, 0.5) / d, now, 0.05);
    let v = 0;
    if (fly && g.mode === 'fly') {
      if (varioS > 0.15) { au.ph += dt * (2.2 + varioS * 2.2); v = au.ph % 1 < 0.5 ? 0.11 : 0; au.o.frequency.setTargetAtTime(480 + varioS * 210, now, 0.02); }
      else if (varioS < -1.3) { v = 0.035; au.o.frequency.setTargetAtTime(Math.max(120, 230 + varioS * 25), now, 0.05); }
    }
    au.vg.gain.setTargetAtTime(v * on * (talking ? 0.3 : 1), now, 0.008);
  }
  // Trenér mluví českým hlasem systému, pokud ho prohlížeč má
  const synth = window.speechSynthesis; let voice = null;
  // Přednost mají přirozené hlasy (Edge: Antonin), pak ostatní české
  const rank = (v) => (/natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/anton[ií]n|jakub/i.test(v.name) ? 1 : 0);
  const findVoice = () => { voice = synth.getVoices().filter((v) => /^cs/i.test(v.lang)).sort((a, b) => rank(b) - rank(a))[0] || null; };
  let talkTimer = 0, talking = false;
  function hush() { clearTimeout(talkTimer); if (synth) synth.cancel(); talking = false; }
  function talk(text) {
    if (!cfg.sound || !voice) return; clearTimeout(talkTimer); const busy = synth.speaking || synth.pending; if (busy) synth.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 1.05; u.onstart = () => { talking = true; }; u.onend = u.onerror = () => { talking = false; };
    talkTimer = setTimeout(() => synth.speak(u), busy ? 120 : 0); // hned po zrušení by prohlížeč usekl začátek věty
  }
  if (synth) { findVoice(); synth.addEventListener?.('voiceschanged', findVoice); }
  const CALM = ['chyceno', 'dobre', 'hodSuper', 'pristani', 'ceka'], POINT = ['levou', 'pravou', 'obracene', 'toc', 'posun'];
  function shout(m) {
    if (!m) return; $('say').textContent = m.text;
    const e = $('coach'); e.hidden = false; e.classList.remove('shout'); void e.offsetWidth; if (!CALM.includes(m.key)) e.classList.add('shout');
    bubble = Math.max(3.8, 1.6 + m.text.length * 0.08); moodT = 2.8; mood = POINT.includes(m.key) ? 'point' : CALM.includes(m.key) ? 'idle' : 'yell';
    talk(m.text);
  }
  const say = (k) => shout(tr.say(k));

  // ---------- Průběh ----------
  const setState = (s) => { state = s; st = 0; };
  const showMenu = (on) => { $('menu').hidden = !on; $('hex').style.display = on ? '' : 'none'; $('osm').hidden = !on; $('hud').hidden = on; };
  function start() {
    audio(); save();
    air = new Air({ wind: cfg.random ? 1 + Math.random() * 6 : cfg.wind, from: Math.random() * 6.283, random: cfg.random, thermals: cfg.th });
    g = new Glider(cfg.mass / 1000); tr = new TRENER.Trener(); pos = V();
    aim = air.from + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random()); // vítr si musí najít hráč
    { const d = dirOf(air.from); COACH.x = d.x * 4.6 + d.z * 4.2; COACH.z = d.z * 4.6 - d.x * 4.2; coachWalk = 0; pos = V(); }
    showMenu(false); $('res').hidden = true; $('go').blur(); idleSaid = false; actPrev = true; toAim();
  }
  function toMenu() { setState('menu'); showMenu(true); $('coach').hidden = true; hush(); for (const k in keys) keys[k] = false; camSnap = true; showRec(); $('go').focus(); }
  function toAim() { broken = afoot = false; wreck.hide(); setState('aim'); g.flap = 0; camHead = aim; trail.pts.length = 0; camSnap = true; }
  // Kolikátý krok rozběhu a kolik metrů za sebou
  const stepsAt = (s) => { let a = 0; for (let i = 0; i < 3; i++) { if (s < STEPS[i]) return i + (s - a) / (STEPS[i] - a); a = STEPS[i]; } return 3; };
  const runAt = (s) => { const n = stepsAt(s), i = Math.floor(n); let d = 0; for (let j = 0; j < i; j++) d += LEN[j]; if (i < 3) { const u = n - i; d += LEN[i] * (i ? u : u * u * 0.6 + u * 0.4); } return d + 0.35 * smooth((s - RUN) / (SPIN - RUN)); };
  // Posun pilota: do překážky nevejde, ale sveze se podél ní
  function moveTo(x, z) {
    for (const q of [V(x, 0, z), V(x, 0, pos.z), V(pos.x, 0, z)]) if (W.canWalk(pos, q)) { pos = q; return; }
  }
  function runUp() {
    const d = dirOf(aim), r = runAt(st), was = stepsAt(st - 1 / 60) | 0; const r0 = runAt(Math.max(0, st - runDt)); moveTo(pos.x + d.x * (r - r0), pos.z + d.z * (r - r0));
    if ((stepsAt(st) | 0) > was) blip(95, 0.07, 'sine', 0.16);
  }
  // Chození: W a S dopředu a dozadu, se Shiftem poklusem. Q a E úkroky do stran.
  function walk(dt) {
    const from = pos, sx = stick.yaw * 1.8;
    const v = -stick.pitch / 0.85 * (stick.pitch > 0 ? 1.3 : isDown('ShiftLeft', 'ShiftRight') ? 6 : 2.4), d = dirOf(aim);
    if (Math.abs(v) > 0.15 || Math.abs(sx) > 0.15) moveTo(pos.x + (d.x * v - d.z * sx) * dt, pos.z + (d.z * v + d.x * sx) * dt);
    const ds = Math.hypot(pos.x - from.x, pos.z - from.z);
    walkN += (v < 0 ? -1 : 1) * ds / (Math.abs(v) > 3 ? 1.3 : 0.72); walkA += ((ds > 0.001 ? 1 : 0) - walkA) * Math.min(1, dt * 10); if (ds > 0.001) st = Math.min(st, 5);
  }
  // Trenér chodí s pilotem a drží se vlevo vpředu, mimo rozběh a křídlo
  function coachFollow(dt) {
    const d = dirOf(air.from), o = state === 'spin' ? runFrom : pos, to = V(o.x + d.x * 4.6 + d.z * 4.2, 0, o.z + d.z * 4.6 - d.x * 4.2);
    const dx = to.x - COACH.x, dz = to.z - COACH.z, L = Math.hypot(dx, dz); if (L > 2.5) coachWalk = 1; if (L < 0.15) coachWalk = 0;
    if (coachWalk) { const s = Math.min(L, dt * (L > 8 ? 5.5 : 2.6)); const q = V(COACH.x + dx / L * s, 0, COACH.z + dz / L * s); if (L > 25 || W.canWalk(COACH, q)) { COACH.x = q.x; COACH.z = q.z; } else coachWalk = 0; coachDir = Math.atan2(dx, -dz); }
  }
  function release() {
    const late = st - SPIN, power = late < 0 ? Math.pow(clamp(st / SPIN, 0.15, 1), 1.25) : 1 - late * 0.9;
    const h = aim + clamp(-late * 2.4, -0.6, 0.6); // brzy = doprava, pozdě = doleva
    g.launch(V(pos.x + Math.cos(aim) * 1.5, 1.5, pos.z + Math.sin(aim) * 1.5), h, power * (1 + 0.12 * (1 - smooth((Math.abs(late) - 0.015) / 0.06))), air);
    g.flap = 0; flight = maxH = varioS = 0; tr.reset(); fig.reset(); figs = { premet: 0, vykrut: 0 }; trail.pts.length = 0; pushOk = false; setState('air'); blip(520, 0.35, 'sawtooth', 0.12);
    const into = Math.cos(h - air.from), windy = air.U > 1.5;
    if (late < -0.22) say('hodBrzo'); else if (late > 0.16) say('hodPozde');
    else if (windy && into < -0.3) say('hodPoVetru'); else if (windy && into < 0.6) say('hodBokem'); else if (g.m > 0.262 + air.U * 0.013) say('krava'); else if (Math.abs(late) < 0.035) say('hodSuper');
  }
  function finish(kind) {
    const d = Math.hypot(g.p.x - pos.x, g.p.z - pos.z), on = W.onField(g.p.x, g.p.z); downKind = kind; running = false; afoot = armed = false; setState('down');
    // Náraz do země, stromu nebo boudy letadlo rozbije, síť jen v rychlosti
    broken = kind === 'crash' || ((kind === 'tree' || kind === 'build') && g.speed > 4.5) || (kind === 'net' && g.speed > 9);
    if (broken) { setPlane(); wreck.burst(plane.position, plane.quaternion, g.v, kind === 'crash' ? 0.35 : -0.12); [190, 120, 260, 80].forEach((q, i) => setTimeout(() => blip(q, 0.12, 'sawtooth', 0.22), i * 55)); }
    const END = { catch: ['Do ruky!', 'chyceno'], tree: ['Na stromě', 'strom'], crash: ['Rozbitý!', 'naraz'], water: ['V rybníku', 'rybnik'], net: ['V síti', 'sit'], build: ['V boudě', 'bouda'] };
    const [title, line] = END[kind] || (on ? ['Přistání', d > 60 ? 'daleko' : 'pristani'] : ['V poli', 'daleko']); say(line);
    if (kind === 'catch') { best.catches++; blip(900, 0.12, 'square', 0.12); } else if (kind !== 'land') blip(110, 0.4, 'square', 0.3);
    const rec = [];
    if ((kind === 'catch' || kind === 'land') && flight > best.time) { best.time = flight; rec.push('nejdelší let'); }
    if (g.launchHeight > best.launch) { best.launch = g.launchHeight; rec.push('nejvyšší hod'); }
    if (maxH > best.high) { best.high = maxH; rec.push('největší výška'); }
    store.set('best', best);
    const cnt = (n, a, b, c) => (n ? [`${n} ${n === 1 ? a : n < 5 ? b : c}`] : []), done = [...cnt(figs.premet, 'přemet', 'přemety', 'přemetů'), ...cnt(figs.vykrut, 'výkrut', 'výkruty', 'výkrutů')].join(' a ');
    $('res').innerHTML = `<strong>${title}</strong>${broken ? 'Letadlo je na kusy, vezmeš si druhé.<br>' : ''}${mmss(flight)} ve vzduchu, hod ${cs(g.launchHeight, 0)} m, maximum ${cs(maxH, 0)} m${done ? `<br>Figury: ${done}` : ''}${rec.length ? `<br>Osobní rekord: ${rec.join(', ')}` : ''}`;
    $('res').hidden = false;
  }
  function fetchPlane() {
    $('res').hidden = true; if (downKind === 'catch') { backToAim(); return; }
    fetchFrom = { ...pos }; fetchTo = W.onField(g.p.x, g.p.z) && !W.behindNet(g.p) && !W.behindNet(pos) ? V(g.p.x, 0, g.p.z) : { ...pos }; // mimo letiště ho donese zpátky na místo hodu
    fetchT = clamp(Math.hypot(fetchTo.x - pos.x, fetchTo.z - pos.z) / 9, 0.3, 4); setState('fetch');
  }
  function backToAim() { idleSaid = true; toAim(); }

  // Co trenér vidí
  function situation() {
    const p = g.p, w = g.air || V(), f = g.f, hx = pos.x - p.x, hz = pos.z - p.z, dist = Math.hypot(hx, hz) || 0.01, fl = Math.hypot(f.x, f.z) || 1;
    let thermal = null;
    for (const th of air.list) {
      const c = air.centerAt(th, p.y), dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), P = air.power(th);
      if (P > 0.6 && (!thermal || d < thermal.dist)) thermal = { dist: d, R: air.radiusAt(th, p.y), power: P, ahead: (dx * f.x + dz * f.z) / (fl * (d || 1)), side: (dx * -f.z + dz * f.x) / fl < 0 ? -1 : 1, x: c.x, z: c.z };
    }
    return {
      h: p.y, vy: g.v.y, speed: g.speed, stallSpeed: Math.sqrt(2 * g.m * 9.81 / (1.2 * 0.21 * FLAPS[g.flap].max)), stalled: g.stalled, pitch: stick.pitch, dist,
      closing: (g.v.x * hx + g.v.z * hz) / dist,
      ground: (g.v.x * f.x + g.v.z * f.z) / fl, wind: Math.hypot(w.x, w.z), bank: g.bank, thermal, mass: g.m, lift, turned: Math.abs(turned), brake: stick.brake, acro: cfg.acro,
    };
  }

  function flyStep(dt) {
    acc += dt;
    while (acc > 1 / 240) {
      const old = g.mode, was = g.p; g.step(1 / 240, stick, air); acc -= 1 / 240;
      if (old === 'zoom' && g.mode === 'flop') say('pozdeTlak');
      if (old !== 'fly' && g.mode === 'fly') g.flap = 1;
      if (g.mode === 'fly' && g.t > 3) { const k = fig.update(1 / 240, g.f, g.u, g.rate); if (k) { if (k in figs) figs[k]++; if (!talking) say(k); } }
      const p = g.p; flight += 1 / 240; if (p.y > maxH) maxH = p.y;
      if (p.y < 0.07) return finish(W.inWater(p.x, p.z) ? 'water' : g.v.y < -3.2 || g.speed > 12 ? 'crash' : 'land');
      if (g.t > 1 && W.hitNet(was, p)) return finish('net');
      if (g.t > 1 && W.hitBuild(p)) return finish('build');
      if (g.t > 1 && W.treeAt(p)) return finish('tree');
      if (g.mode === 'fly' && g.t > 5 && p.y < 2.5 && g.speed < 11 && Math.hypot(p.x - pos.x, p.z - pos.z) < 1.5) return finish('catch');
    }
    // Kolik radiánů už se točí jedním směrem
    const hd = Math.atan2(g.f.x, -g.f.z), dh = Math.atan2(Math.sin(hd - headPrev), Math.cos(hd - headPrev)); headPrev = hd;
    turned = Math.abs(g.bank) < 0.2 || dh * turned < 0 ? dh : turned + dh;
    lift = g.air.y; varioS += (g.v.y - varioS) * Math.min(1, dt * 2.5);
    // Nízko a blízko: pilot letadlu nadběhne.
    const dx = g.p.x + g.v.x * 0.5 - pos.x, dz = g.p.z + g.v.z * 0.5 - pos.z, d = Math.hypot(dx, dz);
    running = g.mode === 'fly' && g.t > 5 && g.p.y < 7 && d < 28 && d > 0.4;
    if (running) { const s = Math.min(5.5 * dt, d); moveTo(pos.x + dx / d * s, pos.z + dz / d * s); runDir = Math.atan2(dx, -dz); }
    if (g.mode === 'fly' && g.t > 3) shout(tr.update(dt, situation()));
    trail.acc += dt; if (trail.acc > 0.12) { trail.acc = 0; trail.pts.push(g.p.x, g.p.y, g.p.z); if (trail.pts.length > trail.n * 3) trail.pts.splice(0, 3); }
  }
  function update(dt) {
    t += dt; st += dt; readInput(dt);
    const cu = (isDown('KeyF') ? 1 : 0) - (isDown('KeyG') ? 1 : 0); if (cu) { camMove(cu * 22 * dt, 1); camSave(); note(`Úhel kamery ${Math.round(cfg.camUp)}°`); }
    const cf = (isDown('KeyB') ? 1 : 0) - (isDown('KeyV') ? 1 : 0); if (cf) { cfg.camFov = clamp(cfg.camFov + cf * 25 * dt, 22, 75); camSave(); note(`Šířka záběru ${Math.round(cfg.camFov)}°`); }
    air.update(dt, state === 'air' ? { x: (g.p.x + pos.x) / 2, z: (g.p.z + pos.z) / 2 } : pos);
    const press = act && !actPrev, rel = !act && actPrev; actPrev = act;
    if (act && state === 'air' && g.mode === 'fly') stick.brake = true; // mezerník za letu brzdí
    if (state === 'aim' || state === 'spin') coachFollow(dt); else coachWalk = 0;
    if (state === 'aim') { aim += stick.roll * 1.5 * dt; walk(dt); if (press) { runFrom = { ...pos }; setState('spin'); } else if (!idleSaid && st > 9) { idleSaid = true; say('ceka'); } }
    else if (state === 'spin') { runDt = dt; runUp(); if (rel && st < 0.3) { pos = { ...runFrom }; toAim(); } else if (rel || st > SPIN + LATE) release(); }
    else if (state === 'air') { if (stick.pitch > -0.08) pushOk = true; if (pushOk && stick.pitch < (cfg.acro ? -0.35 : -0.22)) g.push(); flyStep(dt); }
    else if (state === 'down') {
      // Po přistání se dá volně chodit a pro letadlo si dojít, mezerník doběhne sám
      const moving = Math.abs(stick.pitch) + Math.abs(stick.roll) + Math.abs(stick.yaw) > 0.3; if (!moving) armed = true;
      if (!afoot && armed && moving && st > 0.5 && downKind !== 'catch') { afoot = true; aim = Math.atan2(g.p.x - pos.x, -(g.p.z - pos.z)); $('res').hidden = true; }
      if (afoot) { aim += stick.roll * 1.5 * dt; walk(dt); }
      const near = Math.hypot(g.p.x - pos.x, g.p.z - pos.z); if (afoot && st > 1 && near < 1.4) { blip(520, 0.1, 'square', 0.1); backToAim(); }
      else if (press && st > 0.5) { if (afoot && near < 4) backToAim(); else fetchPlane(); }
    }
    else if (state === 'fetch') { const k = smooth(st / fetchT); pos = V(fetchFrom.x + (fetchTo.x - fetchFrom.x) * k, 0, fetchFrom.z + (fetchTo.z - fetchFrom.z) * k); if (st > fetchT) backToAim(); }
    wreck.update(dt);
    if (bubble > 0 && (bubble -= dt) <= 0) $('coach').hidden = true;
    moodT -= dt;
  }

  // ---------- Kreslení ----------
  const mtx = new T.Matrix4(), v3 = (a) => new T.Vector3(a.x, a.y, a.z), tmp = new T.Vector3();
  // Otočka: tělo jde rovně, dokud nedošlápne třetí krok, pak jedna otáčka doleva na levé noze
  const spinYaw = () => { const k = clamp((st - RUN) / (SPIN - RUN), 0, 1); return aim + (st < RUN ? 0 : st < SPIN ? 2 * Math.PI * (1 - Math.pow(k, 1.6)) : -(st - SPIN) * 12); };
  function setPlane() {
    plane.visible = !(broken && (state === 'down' || state === 'fetch'));
    const P = plane.position, R = plane.rotation;
    if (state === 'menu') { P.set(0.6, 1.72, 0); R.set(0.72, Math.PI + 0.7 + Math.sin(t * 0.35) * 0.3, Math.sin(t * 0.5) * 0.08); }
    else if (state === 'aim') { const b = aim - 0.1; P.set(pos.x + Math.cos(b) * 1.5, 1.22 + Math.abs(Math.sin(Math.PI * walkN)) * 0.03 * walkA, pos.z + Math.sin(b) * 1.5); R.set(0, -aim, -0.12); }
    else if (state === 'spin') { const a = smooth(st / RUN), b = smooth((st - RUN) / (SPIN - RUN)), y = spinYaw() - 0.1 + a * 0.4 - b * 0.3; P.set(pos.x + Math.cos(y) * 1.53, 1.22 + 0.06 * a + 0.16 * b, pos.z + Math.sin(y) * 1.53); R.set(0.1 * b, -y, -0.12 + 0.18 * b); }
    else if (state === 'fetch') { R.set(0, 0, 0); }
    else {
      const a = clamp(g.CL / 5.4 - [0.02, 0.05, 0.08][g.flap] + (g.stalled ? 0.08 : 0), -0.2, 0.25);
      mtx.makeBasis(v3(g.right), v3(g.u), v3(g.f).negate()); plane.quaternion.setFromRotationMatrix(mtx); plane.rotateX(a); if (state === 'air') plane.rotateY(-(g.yaw || 0) * 0.16); P.copy(v3(g.p));
      if (state === 'down') {
        if (downKind === 'catch') { const y = -pilot.root.rotation.y; P.set(pos.x + Math.cos(y) * 0.3, 1.95, pos.z + Math.sin(y) * 0.3); R.set(0, -y, 0); }
        else if (downKind === 'land') { R.set(0, Math.atan2(-g.f.x, -g.f.z), 0.1); P.y = 0.06; }
        else if (downKind === 'crash') P.y = 0.3;

      }
    }
  }
  function drawPeople() {
    const p = plane.position, flying = state === 'air', el = Math.atan2(p.y - 1.6, Math.hypot(p.x - pos.x, p.z - pos.z)), R = pilot.root.rotation;
    pilot.root.position.set(pos.x, 0, pos.z); pilot.tx.visible = true; pilot.root.visible = state !== 'menu' && !(flying && camMode === 2 && g.mode === 'fly');
    if (state === 'aim') { if (walkA > 0.03) pilot.pose('walk', walkN, walkA); else pilot.pose('aim'); R.y = -aim; }
    else if (state === 'spin') { if (st < RUN) pilot.pose('runup', stepsAt(st), Math.min(1, st / 0.25)); else pilot.pose('pivot', 0, (st - RUN) / (SPIN - RUN)); R.y = -spinYaw(); }
    else if (state === 'fetch') { pilot.pose('run', t); R.y = -Math.atan2(fetchTo.x - fetchFrom.x, -(fetchTo.z - fetchFrom.z)); }
    else if (flying && running) { pilot.pose('run', t); R.y = -runDir; }
    else if (state === 'down' && afoot) { pilot.pose('stroll', walkN, walkA); R.y = -aim; }
    else if (state === 'down' && downKind === 'catch') pilot.pose('catch');
    else { pilot.pose('fly', t, clamp(el, -0.3, 1)); R.y = -Math.atan2(p.x - pos.x, -(p.z - pos.z)); }
    const q = coach.root.position, C = coach.root.rotation;
    if (state === 'menu') { q.set(1.25, 0, -1.3); C.y = Math.PI + 0.25; coach.pose(Math.sin(t * 0.4) > 0.5 ? 'yell' : 'idle', t, 0); coach.mouth.scale.y = Math.sin(t * 0.4) > 0.5 ? 0.35 + Math.abs(Math.sin(t * 15)) * 0.8 : 0.15; return; }
    q.set(COACH.x, 0, COACH.z); const th = moodT > 0 && mood === 'point' && flying ? situation().thermal : null, x = th ? th.x : p.x, z = th ? th.z : p.z;
    C.y = -Math.atan2(x - q.x, -(z - q.z)); if (coachWalk) { coach.pose('run', t * 0.7); C.y = -coachDir; } else coach.pose(moodT > 0 ? mood : 'idle', t, th ? 0.6 : clamp(el, -0.2, 1));
    coach.mouth.scale.y = moodT > 0.6 ? 0.35 + Math.abs(Math.sin(t * 15)) * 0.8 : 0.15;
  }
  function drawThermals() {
    dots.visible = cfg.see && state !== 'menu'; const dp = dots.geometry.attributes.position;
    for (let i = 0; i < TH; i++) {
      const th = air.list[i], s = sky[i]; if (!th) continue; const P = air.power(th), c = air.centerAt(th, 250);
      s.c.position.set(c.x, 430, c.z); s.c.visible = P > 0.1; for (const q of s.c.children) q.material.opacity = 0.8 * clamp(P / 1.5, 0, 1);
      s.b.forEach((b, k) => {
        const h = 38 + th.id * 60 + k * 9 + Math.min(120, th.age * 0.25), cc = air.centerAt(th, h), a = th.spin * (t * 0.62 + k * 2.6 + th.id * 6), R = 9 + k * 4;
        b.visible = th.birds && P > 0.7; b.position.set(cc.x + Math.cos(a) * R, h, cc.z + Math.sin(a) * R); b.rotation.set(0, -a + (th.spin > 0 ? Math.PI : 0), 0); b.rotateZ(-th.spin * 0.5); b.scale.setScalar(1.7);
      });
      if (dots.visible) for (let k = 0; k < PN; k++) {
        const u = (k * 0.618034) % 1, h = (k * 1.7 + t * (1.5 + P * 2)) % 150, cc = air.centerAt(th, h), R = air.radiusAt(th, h) * Math.sqrt(u) * 0.85, a = k * 2.4 + t * 0.35 * th.spin;
        dp.setXYZ(i * PN + k, cc.x + Math.cos(a) * R, P > 0.4 ? h : -50, cc.z + Math.sin(a) * R);
      }
    }
    dp.needsUpdate = dots.visible;
  }
  function draw(dt) {
    setPlane(); drawPeople(); drawThermals(); const p = plane.position, flying = state === 'air';
    blob.visible = flying && p.y < 160; const bs = 0.3 + p.y * 0.012; blob.position.set(p.x, 0.08, p.z); blob.scale.set(bs + 0.35, 1, bs); blob.material.opacity = clamp(0.38 - p.y * 0.002, 0.1, 0.38);
    const tp = trail.l.geometry.attributes.position; trail.l.visible = flying && g.mode === 'fly' && trail.pts.length > 3;
    if (trail.l.visible) { for (let i = 0; i < trail.n; i++) { const j = Math.min(i * 3, trail.pts.length - 3); tp.setXYZ(i, trail.pts[j], trail.pts[j + 1], trail.pts[j + 2]); } tp.needsUpdate = true; }
    W.updateSock(air, t); camera(dt); W.sky.position.copy(cam.position);
    const near = flying && p.y > 12 ? p : tmp.set(pos.x, 0, pos.z); W.sun.target.position.copy(near); W.sun.position.set(near.x + 18, near.y + 30, near.z + 14);
    renderer.render(scene, cam);
  }
  function camera(dt) {
    const want = new T.Vector3(), look = new T.Vector3(), p = plane.position, ease = (r) => (camSnap ? 1 : 1 - Math.exp(-dt * r)); let fov = 55, k = ease(5);
    if (state === 'menu') { const wide = innerWidth > 900; want.set(0.2, 1.8, 3.1); look.set(wide ? -0.3 : 0.6, 1.55, 0); fov = 50; k = 1; }
    else if (state === 'aim' || state === 'spin' || state === 'fetch' || afoot) { if (state === 'aim' || afoot) camHead = aim; const d = dirOf(camHead); want.set(pos.x - d.x * 5.6 - d.z * 0.5, 2.7, pos.z - d.z * 5.6 + d.x * 0.5); look.set(pos.x + d.x * 5, 1.9, pos.z + d.z * 5); }
    else if (state === 'air' && (camMode === 2 || g.mode !== 'fly')) { // výlet a pohled od pilota: stojíme na zemi
      const d = dirOf(aim), b = camMode === 2 && g.mode === 'fly' ? 0 : 5.6; want.set(pos.x - d.x * b, b ? 2.1 : 1.72, pos.z - d.z * b); look.copy(p);
      { const D = Math.max(3, want.distanceTo(p)); fov = clamp(2 * Math.atan((5 + Math.max(0, 45 - D) * 0.2) / D) * 57.3, 7, 60); } k = ease(9);
    } else if (state === 'air') {
      const fh = Math.atan2(g.f.x, -g.f.z), d = Math.atan2(Math.sin(fh - camHead), Math.cos(fh - camHead)); // Při přemetu a na zádech drží kamera směr, ať se netočí hlava
      if (camSnap || (g.u.y > 0.15 && Math.hypot(g.f.x, g.f.z) > 0.5)) camHead += d * ease(5);
      const q = dirOf(camHead), far = camMode === 1, D = cfg.camDist * (far ? 3.4 : 1), up = (cfg.camUp + (far ? 3 : 0)) / 57.3, B = D * Math.cos(up), H = D * Math.sin(up);
      want.set(p.x - q.x * B, Math.max(0.5, p.y + H), p.z - q.z * B); look.set(p.x + q.x * 3, p.y + 0.3 - H * 0.12, p.z + q.z * 3); fov = cfg.camFov; k = ease(16);
    } else { want.copy(camPos); if (camPos.distanceTo(p) > 12) want.set(p.x + 4, 2.6, p.z + 6); if (downKind === 'catch') { const y = -pilot.root.rotation.y + 0.5, d = dirOf(y); want.set(pos.x + d.x * 3.6, 2, pos.z + d.z * 3.6); } want.y = Math.max(1.7, Math.min(want.y, downKind === 'tree' ? 14 : 4)); look.copy(p); fov = 50; k = ease(3); }
    if (state === 'air' && camPos.distanceTo(want) > 60) { camPos.copy(want); camLook.copy(look); }
    camPos.lerp(want, k); camLook.lerp(look, ease(16)); cam.position.copy(camPos); cam.lookAt(camLook);
    cam.fov += (fov - cam.fov) * ease(4); cam.updateProjectionMatrix(); camSnap = state === 'menu';
  }

  // ---------- Panel ----------
  let noteT = 0, noteTxt = ''; const note = (s) => { noteTxt = s; noteT = 2.5; };
  const hintFor = () => (noteT > 0 ? noteTxt : ''); // jen krátké potvrzení po změně nastavení
  let lastHint = null, hudT = 0;
  function hud(dt) {
    const pc = (x) => x / (SPIN + LATE) * 100 + '%', th = $('throw').children; $('throw').hidden = state !== 'spin' && state !== 'aim'; th[2].style.left = state === 'spin' ? pc(st) : '0';
    if ((hudT += dt) < 0.05) return; noteT -= hudT; hudT = 0; const fly = state === 'air', shown = fly || state === 'down';
    STEPS.forEach((s, i) => { th[3 + i].style.left = pc(s); });
    th[0].style.cssText = `left:${pc(SPIN - 0.22)};width:${pc(0.38)}`; th[1].style.cssText = `left:${pc(SPIN - 0.06)};width:${pc(0.12)}`;
    $('time').textContent = mmss(shown ? flight : 0); $('nh').textContent = cs(shown ? Math.max(0, g.p.y) : 0, 0) + ' m'; $('ns').textContent = cs(fly ? g.speed : 0) + ' m/s';
    $('nd').textContent = cs(shown ? Math.hypot(g.p.x - pos.x, g.p.z - pos.z) : 0, 0) + ' m'; $('nl').textContent = cs(shown ? g.launchHeight : 0, 0) + ' m';
    const w = air.at({ x: pos.x, y: 3, z: pos.z }), wh = Math.atan2(w.x, -w.z), look = Math.atan2(camLook.x - camPos.x, -(camLook.z - camPos.z));
    $('warr').setAttribute('transform', `rotate(${(wh - look) * 57.3 + 180})`); $('wtxt').textContent = `vítr ${cs(Math.hypot(w.x, w.z))} m/s`;
    const v = fly && g.mode === 'fly' ? varioS : 0, a = clamp(Math.abs(v) / 4, 0, 1) * 50; $('vario').hidden = !fly; $('nums').hidden = state === 'down';
    $('vario').firstElementChild.style.cssText = v >= 0 ? `bottom:50%;height:${a}%` : `top:50%;height:${a}%;background:#fff`; $('vario').lastElementChild.textContent = (v > 0.05 ? '+' : '') + cs(v);
    [...$('flaps').children].forEach((e, i) => e.classList.toggle('on', i === g.flap));
    const x = hintFor(); if (x !== lastHint) { $('hint').innerHTML = x; lastHint = x; }
  }

  // ---------- Menu ----------
  function drawScale() { // bohyně Maat váží proti peříčku
    const a = clamp((cfg.mass - 210) / 170, 0, 1) * 13 * Math.PI / 180, L = 128, px = (s) => 200 + s * Math.cos(a) * L, py = (s) => 24 + s * Math.sin(a) * L;
    const pan = (x, y) => `<path d="M${x} ${y} L${x - 34} ${y + 38} H${x + 34}Z" fill="none" stroke="#17181b" stroke-width="2"/><path d="M${x - 40} ${y + 38} H${x + 40} L${x + 26} ${y + 47} H${x - 26}Z" fill="#17181b"/>`;
    const fx = px(-1), fy = py(-1), mx = px(1), my = py(1);
    $('scale').innerHTML = `<path d="M196 20 H204 L208 100 H228 V108 H172 V100 H192Z" fill="#17181b"/><path d="M${fx} ${fy} L${mx} ${my}" stroke="#17181b" stroke-width="6"/><circle cx="200" cy="24" r="7" fill="#fff"/>${pan(fx, fy)}${pan(mx, my)}
      <g transform="translate(${fx + 6} ${fy + 36}) rotate(38)"><path d="M0 2 Q-15 -14 -8 -44 Q9 -36 6 -8Z" fill="#fff"/><path d="M0 4 L-6 -38" stroke="#17181b" stroke-width="1.3"/></g>
      <g transform="translate(${mx} ${my + 27})"><path d="M-46 0 Q-44 -8 0 -9 Q44 -8 46 0 Q44 6 0 5 Q-44 6 -46 0Z" fill="#17181b"/><path d="M-16 -8.7 H16 V5 H-16Z" fill="#fff"/><path d="M-1.5 -22 H1.5 V18 H-1.5Z" fill="#17181b"/></g>`;
  }
  function massNote() {
    const m = cfg.mass, w = cfg.wind, s = m < 228 ? 'Lehká, do 3 m/s. Skoro peříčko.' : m < 256 ? 'Střední, do 6 m/s. S tou nic nezkazíš.' : m <= 330 ? 'Těžká, na vítr. Letí rychleji, ale víc padá.' : 'Těžká a plná balastu. Nadojená jako kráva.';
    if (cfg.random) return s;
    return s + (m >= 270 && w < 3 ? ' V tomhle větru si to od trenéra vyslechneš.' : m < 228 && w > 6 ? ' V tomhle větru poletíš pozpátku.' : '');
  }
  const windName = (w) => (w < 0.6 ? 'Bezvětří a komáři' : w < 3.5 ? 'Pohodový vánek' : w < 6.5 ? 'Už to fouká' : w < 9 ? 'Balast s sebou' : 'Ostatní sedí v autě');
  function save() { store.set('cfg', cfg); }
  function sync() { $('massv').textContent = cfg.mass + ' g'; $('massn').textContent = massNote(); $('windv').textContent = cs(cfg.wind) + ' m/s'; $('windn').textContent = windName(cfg.wind); $('windset').hidden = cfg.random; drawScale(); }
  function showRec() { $('rec').textContent = best.launch ? `Tvoje rekordy: let ${mmss(best.time)}, hod ${cs(best.launch, 0)} m, výška ${cs(best.high, 0)} m, chyceno ${best.catches}×` : ''; }
  function drawHex() {
    const R = 34, dy = R * Math.sqrt(3), dx = R * 1.5; let s = '';
    const hx = (x, y, r) => Array.from({ length: 6 }, (_, k) => `${(x + Math.cos(k * Math.PI / 3) * r).toFixed(1)},${(y + Math.sin(k * Math.PI / 3) * r).toFixed(1)}`).join(' ');
    for (let i = 2; i >= 0; i--) for (let j = -1; j < innerHeight / dy + 1; j++) {
      if ((i === 2 && (j * 7 + 10) % 5 < 2) || (i === 1 && (j * 5 + 10) % 9 === 0)) continue;
      const y = j * dy + (i % 2 ? dy / 2 : 0), x = i * dx; s += `<polygon points="${hx(x, y, R + 0.6)}" fill="${['#ff4a1c', '#ff8a5e', '#fff'][i]}"/><polygon points="${hx(x, y, R - 5)}" fill="#17181b"/>`;
    }
    $('hex').innerHTML = s;
  }
  $('mass').value = cfg.mass; $('wind').value = cfg.wind; $('see').checked = cfg.see; setMode(); for (const r of document.getElementsByName('ctl')) r.onchange = () => { cfg.acro = r.value === 'acro'; };
  document.querySelector(`[name=wm][value=${cfg.random ? 'rnd' : 'set'}]`).checked = true;
  for (const r of document.querySelectorAll('[name=th]')) { r.checked = +r.value === cfg.th; r.onchange = () => { if (r.checked) cfg.th = +r.value; }; }
  for (const r of document.querySelectorAll('[name=wm]')) r.onchange = () => { if (r.checked) { cfg.random = r.value === 'rnd'; sync(); } };
  $('mass').oninput = (e) => { cfg.mass = +e.target.value; sync(); }; $('wind').oninput = (e) => { cfg.wind = +e.target.value; sync(); }; $('see').onchange = (e) => { cfg.see = e.target.checked; };
  $('go').onclick = start; $('help').onclick = () => $('dhelp').showModal();
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

  // Nastavení vysílačky: hráč pohne pákou a hra si najde osu i smysl
  let cal = null;
  $('cal').onclick = () => { cal = { step: 0, h: 0, a: -1, e: -1, i: -1 }; $('calrev').hidden = !pad; $('dcal').showModal(); };
  $('dcal').onclose = () => { cal = null; };
  $('calrev').onclick = () => { pad = null; store.set('pad', null); $('dcal').close(); };
  const CAL = ['Dej kniply do středu a chvíli je nech.', 'Křidélka doprava a drž.', 'Zpátky do středu.', 'Přitáhni výškovku a drž.', 'Zpátky do středu.', 'Směrovku doprava a drž.', 'Hotovo. Házíš mezerníkem nebo prvním tlačítkem.'], NEED = [1.5, 0.8, 0.4, 0.8, 0.4, 0.8, 1];
  function calibrate(dt) {
    if (!cal) return; const p = gp(); let msg = CAL[cal.step];
    if (!p) { msg = 'Připoj vysílačku přes USB jako joystick (nebo gamepad) a pohni pákou. Prohlížeč ji uvidí až po prvním pohybu nebo stisku tlačítka.'; cal.step = cal.h = 0; cal.b = null; }
    else if (cal.step < 6) {
      const ax = p.axes; let ok;
      if (cal.step === 0) { ok = !!cal.b && ax.every((v, i) => Math.abs(v - cal.b[i]) < 0.04); if (!ok) cal.b = [...ax]; }
      else if (cal.step === 2 || cal.step === 4) { const k = cal.step === 2 ? cal.a : cal.e; ok = Math.abs(ax[k] - cal.b[k]) < 0.12; }
      else { let i = -1, m = 0.45; ax.forEach((v, k) => { const d = Math.abs(v - cal.b[k]); if (d > m && k !== cal.a && k !== cal.e) { m = d; i = k; } }); ok = i >= 0 && i === cal.i; cal.i = i; }
      cal.h = ok ? cal.h + dt : 0;
      if (cal.h > NEED[cal.step]) {
        const s = cal.i >= 0 ? 1 / (ax[cal.i] - cal.b[cal.i]) : 1;
        if (cal.step === 1) { cal.a = cal.i; cal.as = s; }
        if (cal.step === 3) { cal.e = cal.i; cal.es = s; }
        if (cal.step === 5) { pad = { a: cal.a, as: cal.as, a0: cal.b[cal.a], e: cal.e, es: cal.es, e0: cal.b[cal.e], y: cal.i, ys: s, y0: cal.b[cal.i] }; store.set('pad', pad); $('calrev').hidden = false; }
        cal.step++; cal.h = 0; cal.i = -1;
      }
    }
    $('calt').textContent = msg; $('calbar').firstElementChild.style.width = (cal.step >= 6 ? 100 : clamp(cal.h / NEED[cal.step], 0, 1) * 100) + '%';
  }

  // ---------- Smyčka ----------
  function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); drawHex(); }
  function tick(dt) { if (state === 'menu') { t += dt; calibrate(dt); air.update(dt, HOME); } else update(dt); draw(dt); if (state !== 'menu') hud(dt); sound(dt); }
  let last = 0;
  function loop(now) { const dt = clamp((now - last) / 1000, 0.001, 0.05); last = now; if (!window.__game.manual && !(state !== 'menu' && $('dhelp').open)) tick(dt); requestAnimationFrame(loop); }
  // Pro ladění a testy v prohlížeči
  window.__game = { tick, sim: update, keys, world: W, situation, manual: false, get voice() { return voice && voice.name; }, get s() { return { state, st, g, air, aim, pos, flight, cfg, best, cal, pad, info: renderer.info.render }; }, setAim(v) { aim = v; } };
  // Vysvětlivky za letu: N je otevře i zavře, Esc zavře, hra mezitím stojí
  $('dhelp').onclose = () => { last = performance.now(); actPrev = true; if (au) au.ctx.resume(); if (synth) synth.resume(); };
  addEventListener('resize', resize); resize(); sync(); showRec(); requestAnimationFrame(loop);
})();
