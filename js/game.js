// Hra: stav, vstupy, kamera, zvuk, panel a menu.
KRAJINA.load().then(function () {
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
  const hq = store.get('cfg', {}).hq !== false; // hezká nebo úsporná grafika, mění se v menu
  renderer.setPixelRatio(hq ? Math.min(devicePixelRatio, 2) : 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.15, 9000);
  const W = KRAJINA.make(scene, renderer, hq); AREAL.make(scene, W); SKLADKA.make(scene, W);
  const plane = MODELS.makePlane(), wreck = MODELS.makeWreck(scene, plane); scene.add(plane);
  const pilot = MODELS.makePerson({ shirt: 0xf3f4f2, shorts: 0x2d3440, cap: 0xff4a1c, glasses: true });
  const coach = MODELS.makePerson({ shirt: 0x3f5877, shorts: 0x6f6650, cap: 0x17181b, glasses: true, watch: true, vest: 0xffd21f });
  scene.add(pilot.root, coach.root);
  const blob = new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-1.571), new T.MeshBasicMaterial({ color: 0x0c2004, transparent: true, opacity: 0.35, depthWrite: false }));
  blob.renderOrder = 2; scene.add(blob);
  const lineOf = (n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
  const trail = { n: 90, pts: [], acc: 0, l: new T.Line(lineOf(90), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })) };
  trail.l.frustumCulled = false; scene.add(trail.l);
  const TH = 24, PN = 90;
  const slots = new Map(); // který mrak a káně patří ke kterému stoupáku
  const dots = new T.Points(lineOf(TH * PN), new T.PointsMaterial({ color: 0xffe94d, map: W.dot, size: 1.6, transparent: true, opacity: 0.75, depthWrite: false }));
  dots.frustumCulled = false; dots.visible = false; scene.add(dots);
  const sky = Array.from({ length: TH }, () => { const c = W.makeCloud(1.1), b = [MODELS.makeBird(), MODELS.makeBird()]; scene.add(c, ...b); return { c, b }; });

  // ---------- Stav ----------
  const saved = store.get('cfg', {}); if (!saved.camFov) for (const k of ['camUp', 'camDist', 'acro']) delete saved[k]; // starší uložené nastavení kamery a řízení
  if (saved.camV !== 2) delete saved.camUp; // výchozí úhel kamery se změnil na 0°
  const cfg = Object.assign({ mass: 240, wind: 3, random: false, th: 1, see: false, sound: true, coach: true, camUp: 0, camDist: 5.2, camFov: 40, acro: false, hq: true, vario: false, cam: 2 }, saved, { camV: 2 }); cfg.wind = Math.min(cfg.wind, 8);
  const best = Object.assign({ time: 0, launch: 0, high: 0, catches: 0 }, store.get('best', {}));
  const HOME = V(0, 0, 0), COACH = V(), STEPS = [0.42, 0.78, 1.1], LEN = [0.85, 1.15, 1.4], RUN = STEPS[2], SPIN = 1.75, LATE = 0.42; // tři kroky, na třetím otočka na noze a hod
  let air = new Air({ wind: 3, from: 0.5 }), g = new Glider(0.24), tr = new TRENER.Trener(), fig = new TRENER.Figures(), figs = { premet: 0, vykrut: 0 };
  const gy = (p) => W.h(p.x, p.z), hodH = () => Math.max(0, g.launchHeight - base); let base = 0; // výška terénu; výšky se počítají od místa hodu
  let state = 'menu', paused = false, last = 0, t = 0, st = 0, aim = 0, pos = V(), camMode = cfg.cam, acc = 0, flight = 0, maxH = 0;
  let bubble = 0, mood = 'idle', moodT = 0, idleSaid = false, lift = 0, varioS = 0, tail = 0, liftS = 0, gustS = 0, turned = 0, headPrev = 0, running = false, runDir = 0;
  let broken = false, afoot = false, armed = false, runDt = 0, runFrom = V(), pushOk = false, walkN = 0, walkA = 0, coachWalk = 0, coachDir = 0;
  let downKind = 'land', fetchFrom = V(), fetchTo = V(), fetchT = 1;
  const camPos = new T.Vector3(0, 3, 8), camLook = new T.Vector3(); let camHead = 0, camSnap = true;

  // ---------- Vstupy ----------
  const keys = {}, stick = { roll: 0, pitch: 0, yaw: 0, brake: 0, assist: true, acro: true }, padBtn = {};
  let pad = store.get('pad', null), tap = false, act = false, actPrev = false, padFlap = null, padWas = null;
  const isDown = (...k) => k.some((x) => keys[x]);
  const nextCam = () => { camMode = cfg.cam = (camMode + 1) % 3; camSnap = true; orb.yaw = orb.pitch = 0; save(); note('Kamera ' + ['za letadlem', 'z odstupu', 'od pilota'][camMode]); };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyN' && !e.repeat && $('dhelp').open) { $('dhelp').close(); return; }
    if (state === 'menu' || document.querySelector('dialog[open]')) return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { e.preventDefault(); setPause(!paused); return; }
    if (paused) return;
    if (e.code === 'KeyN') { freeze(); $('dhelp').showModal(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space') tap = true; // i ťuknutí kratší než snímek
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (n !== undefined) g.flap = n;
    if (e.code === 'KeyC') nextCam();
    if (e.code === 'KeyR') reset();
    if (e.code === 'KeyX') { cfg.acro = !cfg.acro; setMode(); save(); note(cfg.acro ? 'Řízení Akro: plné výchylky, náklon hlídáš ty' : 'Řízení Jemné: klidné reakce, náklon do 50°'); }
    if (e.code === 'KeyT') { cfg.see = !cfg.see; $('see').checked = cfg.see; save(); }
    if (e.code === 'KeyH') { cfg.vario = !cfg.vario; $('vario').checked = cfg.vario; save(); note(cfg.vario ? 'Trénink: vario, výška a mapka zapnuté' : 'Jako na soutěži: jen stopky'); }
    if (e.code === 'KeyM') { cfg.sound = $('snd').checked = !cfg.sound; save(); if (!cfg.sound) hush(); }
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // Úhel a odstup kamery: F/G a kolečko; tažení myší ji volně otáčí dokola
  const orb = { yaw: 0, pitch: 0, drag: false };
  const camMove = (up, dist) => { cfg.camUp = clamp(cfg.camUp + up, -12, 40); cfg.camDist = clamp(cfg.camDist * dist, 2.8, 14); };
  let saveT = 0; const camSave = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); };
  addEventListener('wheel', (e) => { if (state === 'menu' || paused) return; const z = Math.exp(clamp(e.deltaY, -200, 200) * 0.001); if (state === 'air' && camMode === 2) cfg.camFov = clamp(cfg.camFov * z, 22, 75); else camMove(0, z); camSave(); }, { passive: true });
  const view = $('c'), drop = () => { orb.drag = false; view.style.cursor = ''; };
  view.addEventListener('pointerdown', (e) => { if (state === 'menu' || paused || e.button > 2) return; orb.drag = true; orb.id = e.pointerId; orb.x = e.clientX; orb.y = e.clientY; view.style.cursor = 'grabbing'; try { view.setPointerCapture(e.pointerId); } catch { /* ukazatel už zmizel */ } });
  view.addEventListener('pointermove', (e) => { if (!orb.drag || e.pointerId !== orb.id) return; const k = 0.006 * clamp(cam.fov / 45, 0.3, 1.2); orb.yaw = Math.atan2(Math.sin(orb.yaw - (e.clientX - orb.x) * k), Math.cos(orb.yaw - (e.clientX - orb.x) * k)); orb.pitch = clamp(orb.pitch + (e.clientY - orb.y) * k, -2, 2); orb.x = e.clientX; orb.y = e.clientY; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, drop);
  view.addEventListener('dblclick', () => { orb.yaw = orb.pitch = 0; }); view.addEventListener('contextmenu', (e) => { if (state !== 'menu') e.preventDefault(); });
  const gp = () => (navigator.getGamepads ? VYSILACKA.choose(navigator.getGamepads(), pad && pad.id) : null);
  function setMode() { for (const r of document.getElementsByName('ctl')) r.checked = (r.value === 'acro') === cfg.acro; }
  function readInput(dt) {
    let r = (isDown('KeyD', 'ArrowRight') ? 1 : 0) - (isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    let q = (isDown('KeyS', 'ArrowDown') ? 0.85 : 0) - (isDown('KeyW', 'ArrowUp') ? 0.85 : 0);
    let brake = 0, analog = false; act = isDown('Space') || tap; tap = false;
    let y2 = (isDown('KeyE') ? 1 : 0) - (isDown('KeyQ') ? 1 : 0);
    const p = gp();
    if (p) {
      const n = p.axes.length, m = pad || { a: n > 2 ? 2 : 0, as: 1, a0: 0, e: n > 3 ? 3 : 1, es: 1, e0: 0, y: n > 3 ? 0 : -1, ys: 1, y0: 0 }, c = VYSILACKA.read(p, m, pad && pad.v ? 0.015 : 0.06);
      if (!r && !q && (c.roll || c.pitch)) { r = c.roll; q = c.pitch; analog = true; }
      if (!y2) y2 = c.yaw;
      // Tlačítka gamepadu platí, jen když nejsou nastavená vlastní; přepínače vysílačky by je jinak mačkaly omylem
      const own = pad && pad.v && p.mapping !== 'standard', b = (i) => !own && !!p.buttons[i]?.pressed, edge = (i) => { const v = b(i), o = padBtn[i]; padBtn[i] = v; return v && !o; };
      act = act || (c.act ?? b(0)); brake = c.brake ?? (b(1) || (!own && (p.buttons[7]?.value ?? 0) > 0.4) ? 1 : 0);
      if (c.flap !== null && c.flap !== padWas) { g.flap = c.flap; padWas = c.flap; } padFlap = c.flap;
      if (edge(5)) g.flap = Math.min(2, g.flap + 1);
      if (edge(4)) g.flap = Math.max(0, g.flap - 1);
      if (edge(3)) nextCam();
    } else padFlap = padWas = null;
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
    if (cfg.vario && fly && g.mode === 'fly') {
      if (varioS > 0.15) { au.ph += dt * (2.2 + varioS * 2.2); v = au.ph % 1 < 0.5 ? 0.11 : 0; au.o.frequency.setTargetAtTime(480 + varioS * 210, now, 0.02); }
      else if (varioS < -1.3) { v = 0.035; au.o.frequency.setTargetAtTime(Math.max(120, 230 + varioS * 25), now, 0.05); }
    }
    au.vg.gain.setTargetAtTime(v * on * (talking ? 0.3 : 1), now, 0.008);
  }
  // Trenér má namluvené hlášky; kde nahrávka chybí nebo nejde přehrát, mluví českým hlasem systému
  const synth = window.speechSynthesis; let voice = null;
  // Přednost mají přirozené hlasy (Edge: Antonin), pak ostatní české
  const rank = (v) => (/natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/anton[ií]n|jakub/i.test(v.name) ? 1 : 0);
  const findVoice = () => { voice = synth.getVoices().filter((v) => /^cs/i.test(v.lang)).sort((a, b) => rank(b) - rank(a))[0] || null; };
  let talkTimer = 0, talking = false;
  const tape = new Audio(), TAPE = window.HLAS || {};
  tape.onplaying = () => { talking = true; }; tape.onended = tape.onpause = () => { talking = false; };
  function hush() { clearTimeout(talkTimer); tape.pause(); if (synth) synth.cancel(); talking = false; }
  const HOT = TRENER.HOT;
  function talk(text, key) {
    if (!cfg.sound) return;
    if (TAPE[text]) { hush(); tape.src = 'data:audio/mpeg;base64,' + TAPE[text]; tape.play().catch((e) => { if (e.name !== 'AbortError') speak(text, key); }); } else speak(text, key);
  }
  function speak(text, key) {
    if (!voice) return; clearTimeout(talkTimer); const busy = synth.speaking || synth.pending; if (busy) synth.cancel();
    const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; const hot = HOT[key] || 1.08; u.rate = hot; u.pitch = 0.78 + (hot - 1) * 0.5; u.volume = 1; u.onstart = () => { talking = true; }; u.onend = u.onerror = () => { talking = false; };
    talkTimer = setTimeout(() => synth.speak(u), busy ? 120 : 0); // hned po zrušení by prohlížeč usekl začátek věty
  }
  if (synth) { findVoice(); synth.addEventListener?.('voiceschanged', findVoice); }
  const CALM = ['chyceno', 'dobre', 'hodSuper', 'pristani', 'ceka'], POINT = ['levou', 'pravou', 'obracene', 'toc', 'posun'];
  function shout(m) {
    if (!cfg.coach) return;
    if (!m) return; $('say').textContent = m.text;
    const e = $('coach'); e.hidden = false; e.classList.remove('shout'); void e.offsetWidth; if (!CALM.includes(m.key)) e.classList.add('shout');
    bubble = Math.max(3.8, 1.6 + m.text.length * 0.08); moodT = 2.8; mood = POINT.includes(m.key) ? 'point' : CALM.includes(m.key) ? 'idle' : 'yell';
    talk(m.text, m.key);
  }
  const say = (k) => shout(tr.say(k));

  // ---------- Průběh ----------
  const setState = (s) => { state = s; st = 0; };
  const showMenu = (on) => { $('front').hidden = !on; $('hud').hidden = on; };
  const reset = () => { pos = V(); $('res').hidden = true; hush(); idleSaid = true; actPrev = true; toAim(); }; // zpátky na letiště s letadlem v ruce
  // Hra stojí: pauza nebo vysvětlivky
  const freeze = () => { for (const k in keys) keys[k] = false; tape.pause(); if (synth) synth.pause(); if (au) au.ctx.suspend(); };
  const thaw = () => { last = performance.now(); actPrev = true; if (au) au.ctx.resume(); if (synth) synth.resume(); };
  // Pauza ukáže stejný panel jako menu, let zůstane tak, jak je
  const TITLE = $('title').innerHTML, LEAD = $('lead').textContent;
  function setPause(on) {
    paused = on; $('front').hidden = !on; document.body.classList.toggle('paused', on); orb.drag = false;
    $('title').innerHTML = on ? 'Pauza' : TITLE; $('lead').textContent = on ? 'Let počká. Co tu změníš, platí hned, jak se do něj vrátíš.' : LEAD;
    $('go').textContent = on ? 'Pokračovat' : 'Jdeme házet'; $('again').hidden = $('quit').hidden = !on; $('hqn').hidden = !on || cfg.hq === hq;
    if (on) { freeze(); showRec(); $('go').focus(); } else { save(); document.activeElement?.blur(); thaw(); }
  }
  // Nastavení změněné v pauze: vítr se k nové síle plynule dotáhne, zbytek platí hned
  function applyCfg() {
    save(); if (!paused) return;
    g.m = cfg.mass / 1000; air.strength = cfg.th; air.random = cfg.random; if (!cfg.random) air.targetU = cfg.wind;
    $('hqn').hidden = cfg.hq === hq; hud(0.06);
  }
  function start() {
    audio(); save();
    air = new Air({ wind: cfg.random ? 1 + Math.random() * 6 : cfg.wind, from: Math.random() * 6.283, random: cfg.random, thermals: cfg.th });
    g = new Glider(cfg.mass / 1000); tr = new TRENER.Trener(); pos = V();
    aim = air.from + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random()); // vítr si musí najít hráč
    { const d = dirOf(air.from); COACH.x = d.x * 4.6 + d.z * 4.2; COACH.z = d.z * 4.6 - d.x * 4.2; coachWalk = 0; pos = V(); }
    showMenu(false); $('res').hidden = true; $('go').blur(); idleSaid = false; actPrev = true; toAim();
  }
  function toMenu() { if (cfg.hq !== hq) { save(); location.reload(); return; } setState('menu'); showMenu(true); $('coach').hidden = true; hush(); for (const k in keys) keys[k] = false; camSnap = true; showRec(); $('go').focus(); }
  function toAim() { broken = afoot = false; wreck.hide(); setState('aim'); g.flap = 0; camHead = aim; trail.pts.length = 0; camSnap = true; orb.yaw = orb.pitch = 0; }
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
    const d = dirOf(air.from), o = state === 'spin' ? runFrom : pos; let to = V(o.x + d.x * 4.6 + d.z * 4.2, 0, o.z + d.z * 4.6 - d.x * 4.2);
    if (state === 'air') { const q = dirOf(Math.atan2(g.p.x - pos.x, -(g.p.z - pos.z)) - 2.1); to = V(pos.x + q.x * 2.6, 0, pos.z + q.z * 2.6); } // za letu stojí šikmo za pilotem
    const dx = to.x - COACH.x, dz = to.z - COACH.z, L = Math.hypot(dx, dz); if (L > 2.5) coachWalk = 1; if (L < 0.15) coachWalk = 0;
    if (coachWalk) { const s = Math.min(L, dt * (L > 8 ? 5.5 : 2.6)); const q = V(COACH.x + dx / L * s, 0, COACH.z + dz / L * s); if (L > 25 || W.canWalk(COACH, q)) { COACH.x = q.x; COACH.z = q.z; } else coachWalk = 0; coachDir = Math.atan2(dx, -dz); }
  }
  const END_AT = ['citigo', 'vrak', 'dum'];
  function release() {
    const late = st - SPIN, power = F3K.throwPower(late, SPIN);
    const h = aim + clamp(-late * 2.4, -0.6, 0.6); // brzy = doprava, pozdě = doleva
    base = gy(pos); g.launch(V(pos.x + Math.cos(aim) * 1.5, base + 1.5, pos.z + Math.sin(aim) * 1.5), h, power, air);
    g.flap = 0; flight = maxH = varioS = tail = liftS = gustS = 0; tr.reset(); fig.reset(); figs = { premet: 0, vykrut: 0 }; trail.pts.length = 0; pushOk = false; setState('air'); blip(520, 0.35, 'sawtooth', 0.12);
    const into = Math.cos(h - air.from), windy = air.U > 1.5;
    if (late < -0.22) say('hodBrzo'); else if (late > 0.16) say('hodPozde');
    else if (windy && into < -0.3) say('hodPoVetru'); else if (windy && into < 0.6) say('hodBokem'); else if (g.m > 0.262 + air.U * 0.013) say('krava'); else if (Math.abs(late) < 0.035) say('hodSuper');
  }
  function finish(kind) {
    const d = Math.hypot(g.p.x - pos.x, g.p.z - pos.z), on = W.onField(g.p.x, g.p.z); downKind = kind; running = false; afoot = armed = false; setState('down');
    // Náraz do země, stromu nebo boudy letadlo rozbije, síť jen v rychlosti
    broken = kind === 'crash' || ((kind === 'tree' || kind === 'build' || kind === 'citigo' || kind === 'vrak' || kind === 'dum') && g.speed > 4.5) || ((kind === 'net' || kind === 'plot') && g.speed > 9);
    if (broken) { setPlane(); wreck.burst(plane.position, plane.quaternion, g.v, kind === 'crash' ? 0.35 : -0.12, W.h); [190, 120, 260, 80].forEach((q, i) => setTimeout(() => blip(q, 0.12, 'sawtooth', 0.22), i * 55)); }
    const END = { catch: ['Do ruky!', 'chyceno'], tree: ['Na stromě', 'strom'], crash: ['Rozbitý!', 'naraz'], water: ['V rybníku', 'rybnik'], net: ['V síti', 'sit'], build: ['V boudě', 'bouda'], vrak: ['Mezi vraky', 'naraz'], dum: ['V domku', 'naraz'], plot: ['V plotě', 'naraz'], citigo: ['V Citigu', 'citigo'] };
    const [title, line0] = END[kind] || (on ? ['Přistání', d > 60 ? 'daleko' : 'pristani'] : ['V poli', 'daleko']);
    if (kind === 'catch') { best.catches++; blip(900, 0.12, 'square', 0.12); } else if (kind !== 'land') blip(110, 0.4, 'square', 0.3);
    const rec = [];
    if ((kind === 'catch' || kind === 'land') && flight > best.time) { best.time = flight; rec.push('nejdelší let'); }
    if (hodH() > best.launch) { best.launch = hodH(); rec.push('nejvyšší hod'); }
    if (maxH > best.high) { best.high = maxH; rec.push('největší výška'); }
    store.set('best', best); say(rec.includes('nejdelší let') && flight > 30 ? 'rekord' : line0);
    const cnt = (n, a, b, c) => (n ? [`${n} ${n === 1 ? a : n < 5 ? b : c}`] : []), done = [...cnt(figs.premet, 'přemet', 'přemety', 'přemetů'), ...cnt(figs.vykrut, 'výkrut', 'výkruty', 'výkrutů')].join(' a ');
    $('res').innerHTML = `<strong>${title}</strong>${broken ? '<p>Letadlo je na kusy, vezmeš si druhé.</p>' : ''}<dl><div><dd>${mmss(flight)}</dd><dt>ve vzduchu</dt></div><div><dd>${cs(hodH(), 0)} m</dd><dt>hod</dt></div><div><dd>${cs(maxH, 0)} m</dd><dt>nejvýš</dt></div></dl>${done ? `<p>Figury: ${done}</p>` : ''}${rec.length ? `<p class="rec">Osobní rekord: ${rec.join(', ')}</p>` : ''}`;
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
      if (P > 0.6 && (!thermal || d < thermal.dist)) thermal = { dist: d, R: air.radiusAt(th, p.y), power: P, bird: th.birds && P > 0.7, ahead: (dx * f.x + dz * f.z) / (fl * (d || 1)), side: (dx * -f.z + dz * f.x) / fl < 0 ? -1 : 1, x: c.x, z: c.z };
    }
    const near = air.at({ x: pos.x, y: gy(pos) + 2, z: pos.z }), base0 = air.windVec(), shift = air.U > 0.8 ? Math.abs(Math.atan2(near.x * base0.z - near.z * base0.x, near.x * base0.x + near.z * base0.z)) : 0;
    return {
      gust: gustS, tail, shift, h: p.y - gy(p), vy: g.v.y, speed: g.speed, stallSpeed: Math.sqrt(2 * g.m * 9.81 / (1.2 * 0.21 * FLAPS[g.flap].max)), stalled: g.stalled, pitch: stick.pitch, dist,
      closing: (g.v.x * hx + g.v.z * hz) / dist,
      ground: (g.v.x * f.x + g.v.z * f.z) / fl, wind: Math.hypot(w.x, w.z), bank: g.bank, thermal, mass: g.m, lift, turned: Math.abs(turned), brake: stick.brake > 0.25, acro: cfg.acro,
    };
  }

  function flyStep(dt) {
    acc += dt;
    while (acc > 1 / 240) {
      const old = g.mode, was = g.p; g.step(1 / 240, stick, air); acc -= 1 / 240;
      if (old === 'zoom' && g.mode === 'flop') say('pozdeTlak');
      if (old !== 'fly' && g.mode === 'fly') g.flap = padFlap ?? 1;
      if (g.mode === 'fly' && g.t > 3) { const k = fig.update(1 / 240, g.f, g.u, g.rate); if (k) { if (k in figs) figs[k]++; if (!talking) say(k); } }
      const p = g.p, min = Math.floor(flight / 60); flight += 1 / 240; if (Math.floor(flight / 60) > min && g.mode === 'fly') { const k = min === 0 ? 'cas1' : min === 1 ? 'cas2' : min === 2 ? 'cas3' : 'cas'; say(k); } if (p.y - base > maxH) maxH = p.y - base;
      if (p.y < gy(p) + 0.07) return finish(W.inWater(p.x, p.z) ? 'water' : g.v.y < -3.2 || g.speed > 12 ? 'crash' : 'land');
      const net = g.t > 1 && W.hitNet(was, p); if (net) return finish(net === 'plot' ? 'plot' : 'net');
      const hit = g.t > 1 && W.hitBuild(p); if (hit) return finish(END_AT.includes(hit) ? hit : 'build');
      if (g.t > 1 && W.treeAt(p)) return finish('tree');
      if (g.mode === 'fly' && g.t > 5 && p.y - gy(pos) < 2.5 && g.speed < 11 && Math.hypot(p.x - pos.x, p.z - pos.z) < 1.5) return finish('catch');
    }
    // Kolik radiánů už se točí jedním směrem
    const hd = Math.atan2(g.f.x, -g.f.z), dh = Math.atan2(Math.sin(hd - headPrev), Math.cos(hd - headPrev)); headPrev = hd;
    turned = Math.abs(g.bank) < 0.2 || dh * turned < 0 ? dh : turned + dh;
    lift = g.air.y; { const o = liftS; liftS += (lift - liftS) * Math.min(1, dt * 3); if (dt > 0) tail += ((liftS - o) / dt - tail) * Math.min(1, dt * 3); gustS += (g.gust - gustS) * Math.min(1, dt * 5); } varioS += (g.v.y - varioS) * Math.min(1, dt * 2.5);
    // Nízko a blízko: pilot letadlu nadběhne.
    const dx = g.p.x + g.v.x * 0.5 - pos.x, dz = g.p.z + g.v.z * 0.5 - pos.z, d = Math.hypot(dx, dz);
    running = g.mode === 'fly' && g.t > 5 && g.p.y - gy(pos) < 7 && d < 28 && d > 0.4;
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
    if (act && state === 'air' && g.mode === 'fly' && !(pad && pad.br && pad.th)) stick.brake = 1; // mezerník za letu brzdí
    if (state === 'aim' || state === 'spin' || (state === 'air' && g.mode === 'fly')) coachFollow(dt); else coachWalk = 0;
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
  // Menu se odehrává na trávníku mezi sítěmi a boudou: bod tak daleko před kamerou a tak daleko vpravo
  const MENU = V(26.2, 0, -3.2), menuSpot = (far, right) => V(MENU.x + 0.72 * far - 0.69 * right, 0, MENU.z + 0.69 * far + 0.72 * right);
  function setPlane() {
    plane.visible = !(broken && (state === 'down' || state === 'fetch'));
    const P = plane.position, R = plane.rotation, y0 = gy(pos);
    if (state === 'menu') { // trenér ho drží čumákem nahoru za nosník hned za křídlem
      const m = menuSpot(4.3, 0.7), a = Math.atan2(m.x - MENU.x, m.z - MENU.z), f = new T.Vector3(-Math.sin(a), 0, -Math.cos(a)), r = new T.Vector3(Math.cos(a), 0, -Math.sin(a)), n = r.clone().multiplyScalar(Math.sin(0.16)).add(tmp.set(0, Math.cos(0.16), 0));
      mtx.makeBasis(new T.Vector3().crossVectors(n, f), f, n.clone().negate()); plane.quaternion.setFromRotationMatrix(mtx); P.set(m.x, gy(m) + 1.0 + Math.sin(t * 1.3) * 0.005, m.z).addScaledVector(r, 0.3).addScaledVector(f, 0.36).addScaledVector(n, 0.17); }
    else if (state === 'aim') { const b = aim - 0.1; P.set(pos.x + Math.cos(b) * 1.5, y0 + 1.22 + Math.abs(Math.sin(Math.PI * walkN)) * 0.03 * walkA, pos.z + Math.sin(b) * 1.5); R.set(0, -aim, -0.12); }
    else if (state === 'spin') { const a = smooth(st / RUN), b = smooth((st - RUN) / (SPIN - RUN)), y = spinYaw() - 0.1 + a * 0.4 - b * 0.3; P.set(pos.x + Math.cos(y) * 1.53, y0 + 1.22 + 0.06 * a + 0.16 * b, pos.z + Math.sin(y) * 1.53); R.set(0.1 * b, -y, -0.12 + 0.18 * b); }
    else if (state === 'fetch') { R.set(0, 0, 0); }
    else {
      const a = clamp(g.CL / 5.4 - [0.02, 0.05, 0.08][g.flap] + (g.stalled ? 0.08 : 0), -0.2, 0.25);
      mtx.makeBasis(v3(g.right), v3(g.u), v3(g.f).negate()); plane.quaternion.setFromRotationMatrix(mtx); plane.rotateX(a - (state === 'air' && g.mode === 'fly' ? clamp(tail * 0.17, -0.09, 0.13) : 0)); if (state === 'air' && g.mode === 'fly') plane.rotateZ(-clamp(gustS * 1.2, -0.12, 0.12) * (1 - smooth(Math.abs(g.bank) / 0.4))); if (state === 'air') plane.rotateY(-(g.yaw || 0) * 0.16); P.copy(v3(g.p));
      if (state === 'down') {
        if (downKind === 'catch') { const y = -pilot.root.rotation.y; P.set(pos.x + Math.cos(y) * 0.3, y0 + 1.95, pos.z + Math.sin(y) * 0.3); R.set(0, -y, 0); }
        else if (downKind === 'land') { R.set(0, Math.atan2(-g.f.x, -g.f.z), 0.1); P.y = gy(P) + 0.06; }
        else if (downKind === 'crash') P.y = gy(P) + 0.3;

      }
    }
  }
  function drawPeople() {
    const p = plane.position, flying = state === 'air', el = Math.atan2(p.y - gy(pos) - 1.6, Math.hypot(p.x - pos.x, p.z - pos.z)), R = pilot.root.rotation;
    pilot.root.position.set(pos.x, 0, pos.z); pilot.tx.visible = true; pilot.root.visible = (state !== 'menu' || !cfg.coach) && !(flying && camMode === 2 && g.mode === 'fly');
    pilot.sticks(flying ? stick.roll : 0, flying ? stick.pitch : 0, flying ? stick.yaw : 0);
    if (state === 'aim') { if (walkA > 0.03) pilot.pose('walk', walkN, walkA); else pilot.pose('aim'); R.y = -aim; }
    else if (state === 'spin') { if (st < RUN) pilot.pose('runup', stepsAt(st), Math.min(1, st / 0.25)); else pilot.pose('pivot', 0, (st - RUN) / (SPIN - RUN)); R.y = -spinYaw(); }
    else if (state === 'fetch') { pilot.pose('run', t); R.y = -Math.atan2(fetchTo.x - fetchFrom.x, -(fetchTo.z - fetchFrom.z)); }
    else if (flying && running) { pilot.pose('run', t); R.y = -runDir; }
    else if (state === 'down' && afoot) { pilot.pose('stroll', walkN, walkA); R.y = -aim; }
    else if (state === 'down' && downKind === 'catch') pilot.pose('catch');
    else { pilot.pose('fly', t, clamp(el, -0.3, 1)); R.y = -Math.atan2(p.x - pos.x, -(p.z - pos.z)); }
    pilot.root.position.y += gy(pos); if (state === 'aim' || state === 'spin') { plane.updateMatrixWorld(true); pilot.grab(plane.localToWorld(tmp.copy(plane.userData.peg))); } else if (state === 'down' && downKind === 'catch') pilot.grab(tmp.copy(p)); const q = coach.root.position, C = coach.root.rotation;
    coach.root.visible = cfg.coach;
    if (state === 'menu') { const m = menuSpot(4.3, 0.7), talks = Math.sin(t * 0.4) > 0.5; q.set(m.x, gy(m), m.z); C.y = Math.atan2(q.x - MENU.x, q.z - MENU.z); const who = cfg.coach ? coach : pilot; who.root.position.copy(q); who.root.rotation.y = C.y; pilot.tx.visible = false; who.pose('show', t); plane.updateMatrixWorld(true); who.grip(plane.localToWorld(tmp.set(0, 0.004, 0.17)), new T.Vector3(0, 0, -1).applyQuaternion(plane.quaternion)); /* bez trenéra drží letadlo pilot */ coach.mouth.scale.y = talks ? 0.35 + Math.abs(Math.sin(t * 15)) * 0.8 : 0.15; return; }
    q.set(COACH.x, 0, COACH.z); const th = moodT > 0 && mood === 'point' && flying ? situation().thermal : null, x = th ? th.x : p.x, z = th ? th.z : p.z;
    C.y = -Math.atan2(x - q.x, -(z - q.z)); if (coachWalk) { coach.pose('run', t * 0.7); C.y = -coachDir; } else coach.pose(moodT > 0 ? mood : 'idle', t, th ? 0.6 : clamp(el, -0.2, 1));
    // Do pohledu pilota nikdy nevleze
    if (flying && camMode === 2 && g.mode === 'fly' && cfg.coach) { const dx = q.x - pos.x, dz = q.z - pos.z, L = Math.hypot(dx, dz), a = camLook.x - camPos.x, b = camLook.z - camPos.z; coach.root.visible = L > 14 || (dx * a + dz * b) / (L * Math.hypot(a, b) || 1) < 0.35; }
    q.y += gy(q); coach.mouth.scale.y = moodT > 0.6 ? 0.35 + Math.abs(Math.sin(t * 15)) * 0.8 : 0.15;
  }
  function drawThermals() {
    dots.visible = cfg.see && state !== 'menu'; const dp = dots.geometry.attributes.position;
    for (const th of slots.keys()) if (!air.list.includes(th)) slots.delete(th);
    const free = [...Array(TH).keys()].filter((i) => ![...slots.values()].includes(i)); for (const th of air.list) if (!slots.has(th)) slots.set(th, free.shift());
    for (const [th, i] of slots) {
      const s = sky[i]; const P = air.power(th), c = air.centerAt(th, 250);
      s.c.position.set(c.x, 430, c.z); s.c.visible = P > 0.1; for (const q of s.c.children) q.material.opacity = 0.8 * clamp(P / 1.5, 0, 1);
      s.b.forEach((b, k) => {
        const h = gy(th) + 38 + th.id * 60 + k * 9 + Math.min(120, th.age * 0.25), cc = air.centerAt(th, h), a = th.spin * (t * 0.62 + k * 2.6 + th.id * 6), R = 9 + k * 4;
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
    blob.visible = flying && p.y < 160; const ph = Math.max(0, p.y - gy(p)), bs = 0.3 + ph * 0.012; blob.position.set(p.x, gy(p) + 0.08, p.z); blob.scale.set(bs + 0.35, 1, bs); blob.material.opacity = clamp(0.38 - ph * 0.002, 0.1, 0.38);
    const tp = trail.l.geometry.attributes.position; trail.l.visible = cfg.vario && flying && g.mode === 'fly' && trail.pts.length > 3;
    if (trail.l.visible) { for (let i = 0; i < trail.n; i++) { const j = Math.min(i * 3, trail.pts.length - 3); tp.setXYZ(i, trail.pts[j], trail.pts[j + 1], trail.pts[j + 2]); } tp.needsUpdate = true; }
    W.updateSock(air, t); camera(dt); W.update(cam, t, W.wind);
    W.aimSun(state === 'menu' ? menuSpot(8, 1) : flying && p.y > 12 ? p : pos);
    { const fly = flying && g.mode === 'fly', br = flying ? +stick.brake : 0; plane.userData.control(flying ? stick.roll : 0, flying ? stick.pitch : 0, flying ? stick.yaw : 0, [-0.03, 0.05, 0.13][g.flap] * (1 - br) + 0.95 * br, flying ? clamp(g.CL * g.speed * g.speed * 0.6 * 0.21 / (g.m * 9.81), -2, 8) : state === 'spin' ? 2 : 0, fly || state === 'menu' ? dt : Math.max(dt, 0.01)); }
    renderer.render(scene, cam);
  }
  // Volné otáčení: kolem letadla (na zemi kolem pilota), v pohledu pilota se točí jen hlava. Mezi -8 a 86 stupni, ať se obraz nepřevrátí.
  const orbA = new T.Vector3(), orbB = new T.Vector3(), orbUp = new T.Vector3(0, 1, 0), orbR = new T.Vector3();
  function orbit(want, look, dt) {
    if (state === 'menu') return false; const head = state === 'spin' || (state === 'air' && (camMode === 2 || g.mode !== 'fly'));
    if (head && !orb.drag) { const q = Math.exp(-dt * 5); orb.yaw *= q; orb.pitch *= q; if (Math.abs(orb.yaw) + Math.abs(orb.pitch) < 0.002) orb.yaw = orb.pitch = 0; }
    if (!orb.yaw && !orb.pitch) return false;
    const onFoot = state === 'aim' || state === 'fetch' || afoot, c = head ? orbB.copy(want) : onFoot ? orbB.set(pos.x, gy(pos) + 1.5, pos.z) : orbB.copy(plane.position);
    const d = orbA.copy(head ? look : want).sub(c), el = Math.asin(clamp(d.y / (d.length() || 1), -1, 1)), to = clamp(el + (head ? -orb.pitch : orb.pitch), head ? -0.6 : -0.14, 1.5); orb.pitch = head ? el - to : to - el;
    orbR.crossVectors(orbUp, d).normalize(); const turn = (v) => v.sub(c).applyAxisAngle(orbR, el - to).applyAxisAngle(orbUp, orb.yaw).add(c); if (head) turn(look); else { turn(want); turn(look); if (onFoot) look.lerp(c, 0.5); }
    return true;
  }
  let downCam = null;
  function camera(dt) {
    const want = new T.Vector3(), look = new T.Vector3(), p = plane.position, y0 = gy(pos), ease = (r) => (camSnap ? 1 : 1 - Math.exp(-dt * r)); let fov = 55, k = ease(5); if (state !== 'down' || afoot) downCam = null;
    if (state === 'menu') { const m = menuSpot(6, innerWidth > 1000 ? -0.5 : 0.7); want.set(MENU.x, 1.62, MENU.z); look.set(m.x, innerWidth > 1000 ? 1.2 : -0.4, m.z); fov = 50; k = 1; }
    else if (state === 'aim' || state === 'spin' || state === 'fetch' || afoot) { if (state === 'aim' || afoot) camHead = aim; const d = dirOf(camHead); want.set(pos.x - d.x * 5.6 - d.z * 0.5, y0 + 2.7, pos.z - d.z * 5.6 + d.x * 0.5); look.set(pos.x + d.x * 5, y0 + 1.9, pos.z + d.z * 5); }
    else if (state === 'air' && (camMode === 2 || g.mode !== 'fly')) { // výlet a pohled od pilota: stojíme na zemi
      const d = dirOf(aim), b = camMode === 2 && g.mode === 'fly' ? 0 : 5.6; want.set(pos.x - d.x * b, y0 + (b ? 2.1 : 1.72), pos.z - d.z * b); look.copy(p);
      { const D = Math.max(3, want.distanceTo(p)); fov = b ? clamp(2 * Math.atan((5 + Math.max(0, 45 - D) * 0.2) / D) * 57.3, 7, 60) : clamp(clamp(2 * Math.atan(11 / D) * 57.3, 17, 58) * cfg.camFov / 40, 8, 75); } k = ease(9);
    } else if (state === 'air') {
      const fh = Math.atan2(g.f.x, -g.f.z), d = Math.atan2(Math.sin(fh - camHead), Math.cos(fh - camHead)); // Při přemetu a na zádech drží kamera směr, ať se netočí hlava
      if (camSnap || (g.u.y > 0.15 && Math.hypot(g.f.x, g.f.z) > 0.5)) camHead += d * ease(5);
      const q = dirOf(camHead), far = camMode === 1, D = cfg.camDist * (far ? 3.4 : 1), up = (cfg.camUp + (far ? 3 : 0)) / 57.3, B = D * Math.cos(up), H = D * Math.sin(up);
      want.set(p.x - q.x * B, p.y + H, p.z - q.z * B); look.set(p.x + q.x * 3, p.y + 0.3 - H * 0.12, p.z + q.z * 3); fov = cfg.camFov; k = ease(16);
    } else { // po přistání stojí kamera na místě; natočení myší se počítá od něj, jinak by se každý snímek přičítalo znovu
      if (!downCam) { downCam = camPos.clone(); orb.yaw = orb.pitch = 0; }
      want.copy(downCam); if (downCam.distanceTo(p) > 12) want.set(p.x + 4, gy(p) + 2.6, p.z + 6); if (downKind === 'catch') { const y = -pilot.root.rotation.y + 0.5, d = dirOf(y); want.set(pos.x + d.x * 3.6, y0 + 2, pos.z + d.z * 3.6); } const w0 = gy(want); want.y = Math.max(w0 + 1.7, Math.min(want.y, downKind === 'tree' ? p.y + 6 : w0 + 4)); look.copy(p); fov = 50; k = ease(3); }
    const free = orbit(want, look, dt); if (free) k = Math.max(k, ease(18));
    if (state === 'air' && camPos.distanceTo(want) > 60) { camPos.copy(want); camLook.copy(look); }
    camPos.lerp(want, k); camLook.lerp(look, ease(16)); camPos.y = Math.max(camPos.y, gy(camPos) + 0.45); cam.position.copy(camPos); cam.lookAt(camLook);
    // V menu je střed obrazu uprostřed místa vedle panelu
    if (state === 'menu' && innerWidth > 1000) cam.setViewOffset(innerWidth, innerHeight, -$('front').offsetWidth / 2, 0, innerWidth, innerHeight); else if (cam.view) cam.clearViewOffset();
    cam.fov += (fov - cam.fov) * ease(4); cam.updateProjectionMatrix(); camSnap = state === 'menu';
  }

  // ---------- Panel ----------
  let noteT = 0, noteTxt = ''; const note = (s) => { noteTxt = s; noteT = 2.5; };
  const hintFor = () => (noteT > 0 ? noteTxt : ''); // jen krátké potvrzení po změně nastavení
  let lastHint = null, hudT = 0;
  const hexPath = (c, x, y, r, a = 0) => { c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + Math.cos(k * Math.PI / 3 + a) * r, y + Math.sin(k * Math.PI / 3 + a) * r); c.closePath(); };
  const pen = (id) => { const e = $(id), n = Math.round(e.clientWidth * Math.min(devicePixelRatio, 2)); if (n && e.width !== n) e.width = e.height = n; const c = e.getContext('2d'); c.setTransform(e.width / 200, 0, 0, e.height / 200, 0, 0); c.clearRect(0, 0, 200, 200); return c; };
  // Mapka: pilot uprostřed, nahoře je směr pohledu; měřítko se natahuje podle vzdálenosti letadla
  let span = 90;
  function drawMap(wh, look, shown) {
    const c = pen('map'), d = Math.hypot(g.p.x - pos.x, g.p.z - pos.z), want = shown ? clamp(d * 1.3, 90, 1500) : 90; span += (want - span) * 0.12; const k = 84 / span;
    c.save(); hexPath(c, 100, 100, 90); c.fillStyle = '#5d6240'; c.fill(); c.clip(); c.translate(100, 100); c.rotate(-look); c.scale(k, k); c.translate(-pos.x, -pos.z); c.drawImage(W.mapWide, -3072, -3072, 6144, 6144); c.drawImage(W.map, -1280, -1280, 2560, 2560); if (span < 700) c.drawImage(W.mapNear, -200, -200, 400, 400);
    if (cfg.see) for (const th of air.list) { const P = air.power(th); if (P < 0.4) continue; const q = air.centerAt(th, 60); c.fillStyle = `rgba(255,210,31,${clamp(P * 0.28, 0.15, 0.6)})`; c.beginPath(); c.arc(q.x, q.z, Math.max(air.radiusAt(th, 60), 5 / k), 0, 7); c.fill(); }
    const lw = (n) => n / k; if (shown && trail.pts.length > 5) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = lw(1.6); c.beginPath(); for (let i = 0; i < trail.pts.length; i += 3) c.lineTo(trail.pts[i], trail.pts[i + 2]); c.stroke(); }
    c.fillStyle = '#17181b'; c.beginPath(); c.arc(pos.x, pos.z, lw(6.5), 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(pos.x, pos.z, lw(4), 0, 7); c.fill();
    if (shown) { c.translate(g.p.x, g.p.z); c.scale(1 / k, 1 / k); c.rotate(Math.atan2(g.f.x, -g.f.z)); c.fillStyle = '#ff4a1c'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath(); for (const [x, y] of [[0, -9], [2, -3], [13, 0], [13, 3], [2, 3], [1.5, 9], [5, 11], [-5, 11], [-1.5, 9], [-2, 3], [-13, 3], [-13, 0], [-2, -3]]) c.lineTo(x, y); c.closePath(); c.stroke(); c.fill(); }
    c.restore(); hexPath(c, 100, 100, 91); c.strokeStyle = '#17181b'; c.lineWidth = 9; c.lineJoin = 'round'; c.stroke();
    // Šipka větru jede po obvodu: ukazuje, odkud fouká
    c.save(); c.translate(100, 100); c.rotate(wh - look + Math.PI); c.fillStyle = '#ffd21f'; c.strokeStyle = '#17181b'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -56); c.lineTo(-12, -78); c.lineTo(-4.5, -78); c.lineTo(-4.5, -97); c.lineTo(4.5, -97); c.lineTo(4.5, -78); c.lineTo(12, -78); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  // Přístroj: ručička stoupání, uvnitř výška a rychlost
  function drawVario(v, h, sp) {
    const c = pen('gauge'), A = (x) => Math.PI - clamp(x / 4, -1, 1) * -2.1, at = (x, r) => [100 + Math.cos(A(x)) * r, 100 + Math.sin(A(x)) * r];
    hexPath(c, 100, 100, 96); c.fillStyle = 'rgba(23,24,27,.86)'; c.fill(); c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(100, 100, 70, A(-4), A(4)); c.stroke();
    if (Math.abs(v) > 0.04) { c.strokeStyle = v > 0 ? '#ffd21f' : '#8fc8ee'; c.beginPath(); c.arc(100, 100, 70, A(Math.min(0, v)), A(Math.max(0, v))); c.stroke(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; const F = 'Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif'; for (let i = -4; i <= 4; i++) { const [x0, y0] = at(i, 65), [x1, y1] = at(i, 75); c.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    const [nx, ny] = at(v, 78), [mx, my] = at(v, 54); c.strokeStyle = '#ff4a1c'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(mx, my); c.lineTo(nx, ny); c.stroke(); c.lineCap = 'butt';
    c.font = `700 44px ${F}`; c.fillText(cs(h, 0), 100, 90); c.font = `400 15px ${F}`; c.fillText('metrů', 100, 116); c.font = `700 19px ${F}`; c.fillText(cs(sp) + ' m/s', 100, 140); c.font = `700 19px ${F}`; c.fillStyle = v > 0.05 ? '#ffd21f' : '#fff'; c.fillText((v > 0.05 ? '+' : '') + cs(v), 100, 56);
  }
  function hud(dt) {
    const pc = (x) => x / (SPIN + LATE) * 100 + '%', th = $('throw').children; $('throw').hidden = state !== 'spin' && state !== 'aim'; th[2].style.left = state === 'spin' ? pc(st) : '0';
    if ((hudT += dt) < 0.05) return; noteT -= hudT; hudT = 0; const fly = state === 'air', shown = fly || state === 'down';
    STEPS.forEach((s, i) => { th[3 + i].style.left = pc(s); });
    th[0].style.cssText = `left:${pc(SPIN - 0.22)};width:${pc(0.38)}`; th[1].style.cssText = `left:${pc(SPIN - 0.06)};width:${pc(0.12)}`;
    $('time').textContent = mmss(shown ? flight : 0); $('nd').textContent = cs(shown ? Math.hypot(g.p.x - pos.x, g.p.z - pos.z) : 0, 0) + ' m'; $('nl').textContent = cs(shown ? hodH() : 0, 0) + ' m';
    const w = air.at({ x: pos.x, y: 3, z: pos.z }), wh = Math.atan2(w.x, -w.z), look = Math.atan2(camLook.x - camPos.x, -(camLook.z - camPos.z));
    $('wtxt').textContent = `Vítr ${cs(Math.hypot(w.x, w.z))} m/s`; $('clock').hidden = $('dials').hidden = state === 'down';
    $('hud').classList.toggle('real', !cfg.vario); if (cfg.vario) drawMap(wh, look, shown); if (cfg.vario) drawVario(fly && g.mode === 'fly' ? varioS : 0, shown ? Math.max(0, g.p.y - base) : 0, fly ? g.speed : 0);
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
  const windName = (w) => (w < 0.6 ? 'Bezvětří a komáři' : w < 3.5 ? 'Pohodový vánek' : w < 6.5 ? 'Už to fouká' : w < 7.5 ? 'Balast s sebou' : 'Ostatní sedí v autě');
  function save() { store.set('cfg', cfg); }
  function sync() { $('massv').textContent = cfg.mass + ' g'; $('massn').textContent = massNote(); $('windv').textContent = cs(cfg.wind) + ' m/s'; $('windn').textContent = windName(cfg.wind); $('windset').hidden = cfg.random; drawScale(); }
  function showRec() { $('rec').textContent = best.launch ? `Tvoje rekordy: let ${mmss(best.time)}, hod ${cs(best.launch, 0)} m, výška ${cs(best.high, 0)} m, chyceno ${best.catches}×` : ''; }
  $('mass').value = cfg.mass; $('wind').value = cfg.wind; $('see').checked = cfg.see; setMode(); for (const r of document.getElementsByName('ctl')) r.onchange = () => { cfg.acro = r.value === 'acro'; };
  document.querySelector(`[name=wm][value=${cfg.random ? 'rnd' : 'set'}]`).checked = true;
  for (const r of document.getElementsByName('hq')) { r.checked = (r.value === '1') === hq; r.onchange = () => { cfg.hq = r.value === '1'; save(); if (!paused) location.reload(); }; }
  for (const r of document.querySelectorAll('[name=th]')) { r.checked = +r.value === cfg.th; r.onchange = () => { if (r.checked) cfg.th = +r.value; }; }
  for (const r of document.querySelectorAll('[name=wm]')) r.onchange = () => { if (r.checked) { cfg.random = r.value === 'rnd'; sync(); } };
  $('mass').oninput = (e) => { cfg.mass = +e.target.value; sync(); }; $('wind').oninput = (e) => { cfg.wind = +e.target.value; sync(); }; $('vario').checked = cfg.vario; $('vario').onchange = (e) => { cfg.vario = e.target.checked; }; $('see').onchange = (e) => { cfg.see = e.target.checked; };
  $('snd').checked = cfg.sound; $('snd').onchange = (e) => { cfg.sound = e.target.checked; if (!cfg.sound) hush(); };
  $('coachon').checked = cfg.coach; $('coachon').onchange = (e) => { cfg.coach = e.target.checked; if (!cfg.coach) { hush(); bubble = 0; $('coach').hidden = true; } };
  $('sets').addEventListener('input', applyCfg); $('sets').addEventListener('change', applyCfg);
  $('go').onclick = () => (paused ? setPause(false) : start()); $('pause').onclick = () => setPause(true); $('again').onclick = () => { setPause(false); reset(); }; $('quit').onclick = () => { setPause(false); toMenu(); };
  $('help').onclick = () => $('dhelp').showModal();
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

  // Nastavení vysílačky: hráč pohne pákou a hra si najde osu i smysl
  let cal = null; const WAIT = 'Připoj vysílačku nebo gamepad přes USB a pohni pákou. Jeti DS-12: na vysílačce otevři Menu, Systém, USB a propoj ji kabelem s počítačem. Prohlížeč ji uvidí až po prvním pohybu.';
  $('cal').onclick = () => { cal = new VYSILACKA.Setup(); if (pad && pad.v && gp()) { cal.map = pad; cal.go(VYSILACKA.STEPS.length - 1); } $('dcal').showModal(); };
  $('dcal').onclose = () => { cal = null; };
  $('calrev').onclick = () => { pad = padWas = null; store.set('pad', null); $('dcal').close(); };
  $('calnew').onclick = () => { cal.reset(); }; $('calok').onclick = () => { const p = gp(); if (p) cal.confirm(p); }; $('calskip').onclick = () => { cal.skip(gp()); };
  function calibrate(dt) {
    if (!cal) return; const p = gp(), was = cal.done;
    if (p) { cal.update(dt, p); if (cal.done && !was) { cal.map.id = p.id; pad = cal.map; padWas = null; store.set('pad', pad); } } else if (!cal.done) cal.reset();
    $('calt').textContent = p ? cal.text : WAIT; $('calname').textContent = p ? p.id.replace(/\s*\(.*$/, '') : ''; $('calbar').firstElementChild.style.width = (p ? cal.part * 100 : 0) + '%';
    $('calbar').hidden = !p || cal.manual || cal.done; $('calok').hidden = !p || !cal.manual; $('calskip').hidden = !p || !cal.canSkip; $('calnew').hidden = !cal.done; $('calrev').hidden = !pad; $('calview').hidden = !p || !cal.done; if (p && cal.done) drawRadio(VYSILACKA.read(p, cal.map, 0));
  }
  // Náhled kniplů: vlevo směrovka a brzdy, vpravo křidélka a výškovka
  function drawRadio(r) {
    const e = $('calview'), c = e.getContext('2d'); c.clearRect(0, 0, 600, 220); c.lineWidth = 3; c.textAlign = 'center'; c.font = '700 20px Bahnschrift, "Arial Narrow", sans-serif';
    for (const [x, u, v, t] of [[110, r.yaw, r.brake === null ? 0 : r.brake * 2 - 1, r.brake === null ? 'směrovka' : 'směrovka a brzdy'], [490, r.roll, r.pitch, 'křidélka a výškovka']]) { c.strokeStyle = '#17181b'; c.strokeRect(x - 80, 10, 160, 160); c.strokeStyle = '#ccc'; c.beginPath(); c.moveTo(x, 12); c.lineTo(x, 168); c.moveTo(x - 78, 90); c.lineTo(x + 78, 90); c.stroke(); c.fillStyle = '#ff4a1c'; c.beginPath(); c.arc(x + u * 72, 90 + v * 72, 11, 0, 7); c.fill(); c.fillStyle = '#17181b'; c.fillText(t, x, 202); }
    if (r.flap !== null) c.fillText(['Speed', 'Cesta', 'Termika'][r.flap], 300, 78); if (r.act !== null) { c.fillStyle = r.act ? '#ff4a1c' : '#999'; c.fillText(r.act ? 'Hod!' : 'hod', 300, 118); }
  }
  const padSeen = () => { const p = gp(); $('cal').textContent = !p ? 'Nastavit vysílačku' : pad && pad.id === p.id ? 'Vyzkoušet vysílačku' : 'Nastavit vysílačku'; };
  addEventListener('gamepadconnected', padSeen); addEventListener('gamepaddisconnected', padSeen); $('dcal').addEventListener('close', padSeen);

  // ---------- Smyčka ----------
  function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; camSnap = true; }
  // Tlačítko Start na gamepadu
  let startWas = false; const startBtn = () => { const p = gp(), v = !!p && p.mapping === 'standard' && !!p.buttons[9]?.pressed, hit = v && !startWas; startWas = v; if (hit && state !== 'menu' && !document.querySelector('dialog[open]')) setPause(!paused); };
  function tick(dt) { startBtn(); if (paused) { calibrate(dt); draw(0); return; } if (state === 'menu') { t += dt; calibrate(dt); air.update(dt, HOME); } else update(dt); draw(dt); if (state !== 'menu') hud(dt); sound(dt); }
  function loop(now) { const dt = clamp((now - last) / 1000, 0.001, 0.05); last = now; if (!window.__game.manual && !(state !== 'menu' && $('dhelp').open)) tick(dt); requestAnimationFrame(loop); }
  // Pro ladění a testy v prohlížeči
  window.__game = { tick, sim: update, keys, world: W, situation, manual: false, get voice() { return voice && voice.name; }, renderer, scene, cam, get s() { return { state, paused, st, g, air, aim, pos, flight, cfg, best, cal, pad, info: renderer.info.render }; }, setAim(v) { aim = v; }, setPos(x, z) { pos = V(x, 0, z); } };
  // Vysvětlivky za letu: N je otevře i zavře, Esc zavře, hra mezitím stojí
  $('dhelp').onclose = () => { if (!paused) thaw(); };
  addEventListener('resize', resize); resize(); sync(); showRec(); requestAnimationFrame(loop);
}).catch((e) => { console.error(e); document.querySelector('.lead').textContent = 'Hru se nepodařilo načíst. Zkus stránku obnovit.'; });
