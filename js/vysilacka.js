// Vysílačka nebo gamepad: průvodce nastavením a převod kanálů na povely. Čistá logika bez grafiky.
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // Všechny kanály v jedné řadě: nejdřív osy, pak tlačítka
  const channels = (p) => [...p.axes, ...p.buttons.map((b) => (typeof b === 'number' ? b : b.value || (b.pressed ? 1 : 0)))];
  const axis = (v, i, s, c, dead) => { const x = clamp(((v[i] ?? c) - c) * s, -1, 1); return Math.abs(x) < dead ? 0 : x; };
  // map: { a, as, a0, e, es, e0, y, ys, y0, br, fl, th }; co není nastavené, vrátí null
  function read(p, m, dead = 0.02) {
    const v = channels(p), part = (q) => (v[q.i] === undefined ? 0 : clamp((v[q.i] - q.off) / (q.on - q.off), 0, 1));
    let flap = null;
    if (m.fl) { const d = m.fl.v.map((w) => m.fl.i.reduce((s, k, n) => s + Math.abs((v[k] ?? 0) - w[n]), 0)); flap = d.indexOf(Math.min(...d)); }
    const b = m.br ? part(m.br) : null;
    return { roll: axis(v, m.a, m.as, m.a0, dead), pitch: axis(v, m.e, m.es, m.e0, dead), yaw: m.y >= 0 ? axis(v, m.y, m.ys, m.y0, dead) : 0, brake: b === null ? null : b < 0.06 ? 0 : b, flap, act: m.th ? part(m.th) > 0.5 : null };
  }
  // Při více zařízeních má přednost to nastavené, pak Jeti
  const choose = (list, id) => { const l = [...list].filter((p) => p && p.connected !== false); return l.find((p) => id && p.id === id) || l.find((p) => /jeti|duplex/i.test(p.id)) || l[0] || null; };

  const STEPS = [
    { k: 'stred', t: 'Kniply křidélek, výškovky a směrovky nech ve středu.', need: 1.5 },
    { k: 'a', t: 'Křidélka naplno doprava a drž.', need: 0.8 }, { k: 'zpet', t: 'Zpátky do středu.', need: 0.4 },
    { k: 'e', t: 'Výškovku naplno přitáhni a drž.', need: 0.8 }, { k: 'zpet', t: 'Zpátky do středu.', need: 0.4 },
    { k: 'y', t: 'Směrovku naplno doprava a drž.', need: 0.8 }, { k: 'zpet', t: 'Zpátky do středu.', need: 0.4 },
    { k: 'snap', g: 'br', t: 'Páku brzd dej nahoru (brzdy zavřené) a potvrď.' }, { k: 'snap', g: 'br', t: 'Páku brzd stáhni úplně dolů (plné brzdy) a potvrď.' },
    { k: 'snap', g: 'fl', t: 'Přepínač klapek dej na Speed a potvrď.' }, { k: 'snap', g: 'fl', t: 'Teď na Cestu a potvrď.' }, { k: 'snap', g: 'fl', t: 'A na Termiku a potvrď.' },
    { k: 'th', g: 'th', t: 'Stiskni a chvíli drž přepínač nebo tlačítko, kterým budeš házet.', need: 0.4 },
    { k: 'hotovo', t: 'Hotovo. Vyzkoušej si výchylky, na obrázku se hýbe všechno, co jsi nastavil.' },
  ];
  class Setup {
    constructor() { this.reset(); }
    reset() { this.n = 0; this.h = 0; this.base = null; this.i = -1; this.map = { v: 2 }; this.snaps = []; this.error = ''; }
    get step() { return STEPS[this.n]; }
    get text() { return this.error || this.step.t; }
    get done() { return this.step.k === 'hotovo'; }
    get manual() { return this.step.k === 'snap'; } // čeká na potvrzení
    get canSkip() { return !!this.step.g; }
    get part() { return this.done ? 1 : this.manual ? 0 : clamp(this.h / this.step.need, 0, 1); }
    go(n) { this.n = n; this.h = 0; this.i = -1; this.error = ''; this.hold = null; }
    skip(p) { const g = this.step.g; if (!g) return; this.snaps = []; let n = this.n; while (STEPS[n].g === g) n++; this.go(n); if (p) this.hold = channels(p); }
    // Nejvíc vychýlený kanál, který ještě není obsazený
    moved(v, from, min) { const m = this.map, used = [m.a, m.e, m.y, m.br && m.br.i, ...(m.fl ? m.fl.i : [])]; let i = -1, d = min; v.forEach((x, k) => { const q = Math.abs(x - from[k]); if (q > d && !used.includes(k)) { d = q; i = k; } }); return i; }
    confirm(p) {
      if (!this.manual) return; const v = channels(p), m = this.map; this.snaps.push(v); const last = STEPS[this.n + 1].g !== this.step.g;
      if (!last) { this.go(this.n + 1); return; }
      const s = this.snaps, first = STEPS.findIndex((q) => q.g === this.step.g); this.snaps = [];
      if (this.step.g === 'br') { const i = this.moved(s[1], s[0], 0.25); if (i < 0) { this.go(first); this.error = 'Páka se nepohnula. Dej brzdy nahoru a zkus to znovu.'; return; } m.br = { i, off: s[0][i], on: s[1][i] }; }
      else {
        const used = [m.a, m.e, m.y, m.br && m.br.i], i = v.map((_, k) => k).filter((k) => !used.includes(k) && Math.max(...s.map((w) => w[k])) - Math.min(...s.map((w) => w[k])) > 0.2), w = s.map((q) => i.map((k) => q[k]));
        const far = (a, b) => a.reduce((t, x, k) => t + Math.abs(x - b[k]), 0) > 0.2;
        if (!i.length || !far(w[0], w[1]) || !far(w[1], w[2]) || !far(w[0], w[2])) { this.go(first); this.error = 'Tři polohy nejsou rozeznat. Dej přepínač na Speed a zkus to znovu.'; return; }
        m.fl = { i, v: w };
      }
      this.go(this.n + 1); this.hold = v; // výchozí poloha spínače hodu
    }
    update(dt, p) {
      const v = channels(p), q = this.step, m = this.map; let ok = false;
      if (q.k === 'hotovo' || q.k === 'snap') return;
      if (q.k === 'stred') { ok = !!this.base && v.every((x, k) => Math.abs(x - this.base[k]) < 0.04); if (!ok) this.base = v; }
      else if (q.k === 'zpet') { const k = this.last; ok = Math.abs(v[k] - this.base[k]) < 0.12; }
      else { if (q.k === 'th' && !this.hold) this.hold = v; const from = q.k === 'th' ? this.hold : this.base, i = this.moved(v, from, 0.3); ok = i >= 0 && i === this.i; this.i = i; }
      this.h = ok ? this.h + dt : 0; if (this.h < q.need) return;
      const i = this.i;
      if (q.k === 'th') m.th = { i, off: this.hold[i], on: v[i] };
      else if (q.k !== 'stred' && q.k !== 'zpet') { m[q.k] = i; m[q.k + 's'] = 1 / (v[i] - this.base[i]); m[q.k + '0'] = this.base[i]; this.last = i; }
      this.go(this.n + 1); if (this.done) m.id = p.id;
    }
  }
  root.VYSILACKA = { channels, read, choose, Setup, STEPS };
})(typeof window !== 'undefined' ? window : globalThis);
