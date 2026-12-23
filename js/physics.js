// Fyzika letu, větru a termiky. Bez závislosti na grafice, jde spustit i v Node.
// Osy: x = východ, y = nahoru, z = jih. Kurz h: směr (sin h, 0, -cos h).
(function (root) {
  'use strict';
  const G = 9.81, RHO = 1.2, S = 0.21, AR = 10.7;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const len = (a) => Math.hypot(a.x, a.y, a.z);
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
  const mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
  const norm = (a) => { const l = len(a) || 1; return mul(a, 1 / l); };
  const dirOf = (h) => V(Math.sin(h), 0, -Math.cos(h));

  const NEAR = 7, FAR = 17; // kolik stoupáků je blízko a kolik dál
  const MAXWIND = 8; // víc než 8 m/s nefouká nikdy
  class Air {
    // wind: m/s v 10 m; random: vítr se mění sám; thermals: násobek síly termiky
    constructor({ wind = 3, from = 0, random = false, thermals = 1, rng = Math.random } = {}) {
      this.rng = rng; this.random = random; this.strength = thermals;
      this.U = this.targetU = clamp(wind, 0, MAXWIND); this.from = this.targetFrom = from;
      this.t = 0; this.nextChange = 15 + rng() * 20; this.list = [];
      this.seed = rng() * 100;
      this.populate(V());
    }
    windVec() { return mul(dirOf(this.from), -this.U); }
    makeThermal(x, z, mature) {
      const r = this.rng, life = 170 + r() * 200;
      return {
        x, z, life, age: mature ? life * (0.2 + r() * 0.2) : 0,
        W: (1.5 + r() * 1.6) * this.strength / (1 + this.U * 0.035),
        R: 24 + r() * 16, birds: r() < 0.6, spin: r() < 0.5 ? 1 : -1, id: r(),
      };
    }
    populate(c) {
      // První bublina je vždy na dohled od pilota, aby šla najít z prvního hodu.
      const r = this.rng, a = this.from + (r() - 0.5) * 1.8, d = 60 + r() * 35, k = dirOf(a);
      const first = this.makeThermal(c.x + k.x * d, c.z + k.z * d, true); first.birds = true;
      this.list.push(first);
      while (this.list.length < NEAR + FAR) this.spawn(c, true, this.list.length >= NEAR);
    }
    // far: vzdálený prstenec 310 až 950 m, ať je kam letět i daleko od letiště
    spawn(c, mature, far) {
      const r = this.rng;
      for (let i = 0; i < 12; i++) {
        const a = r() * 6.283, d = far ? Math.sqrt(310 ** 2 + r() * (950 ** 2 - 310 ** 2)) : 80 + Math.sqrt(r()) * 230, up = mature ? 0 : Math.min(160, this.U * 25);
        const k = dirOf(this.from), x = c.x + Math.sin(a) * d + k.x * up, z = c.z + Math.cos(a) * d + k.z * up;
        if (i === 11 || this.list.every((t) => Math.hypot(t.x - x, t.z - z) > 85)) {
          this.list.push(this.makeThermal(x, z, mature)); return;
        }
      }
    }
    update(dt, center) {
      this.t += dt;
      if (this.random && this.t > this.nextChange) {
        const r = this.rng;
        this.nextChange = this.t + 18 + r() * 35;
        this.targetU = clamp(this.targetU + (r() - 0.5) * 6, 0.3, MAXWIND);
        this.targetFrom += (r() - 0.5) * 1.3;
      }
      const k = Math.min(1, dt / 6);
      this.U += (this.targetU - this.U) * k; this.from += (this.targetFrom - this.from) * k;
      const w = this.windVec();
      for (const t of this.list) { t.age += dt; t.x += w.x * 0.85 * dt; t.z += w.z * 0.85 * dt; }
      const far = (t) => Math.hypot(t.x - center.x, t.z - center.z);
      this.list = this.list.filter((t) => t.age < t.life && far(t) < 1150);
      // Kolem letadla je vždy aspoň NEAR stoupáků; když je plno, ustoupí jim ten nejvzdálenější
      for (let n = this.list.filter((t) => far(t) < 480).length; n < NEAR; n++) {
        if (this.list.length >= NEAR + FAR) this.list.splice(this.list.reduce((m, t, i, l) => (far(t) > far(l[m]) ? i : m), 0), 1);
        this.spawn(center, false);
      }
      while (this.list.length < NEAR + FAR) this.spawn(center, false, true);
    }
    power(t) { return t.W * smooth(t.age / 35) * smooth((t.life - t.age) / 50); }
    // Stoupák se po větru naklání.
    centerAt(t, h) {
      const w = this.windVec(), k = Math.min(h, 250) * 0.16 / Math.max(1, t.W);
      return { x: t.x + w.x * k, z: t.z + w.z * k };
    }
    radiusAt(t, h) { return t.R * (0.6 + 0.4 * Math.min(1.5, h / 60)); }
    at(p) {
      const h = Math.max(0.3, p.y), t = this.t + this.seed, U = this.U;
      const prof = clamp(Math.pow(h / 10, 0.16), 0.6, 1.45);
      const gust = 1 + 0.10 * Math.sin(t * 0.53 + p.x * 0.02) + 0.07 * Math.sin(t * 1.37 + p.z * 0.03);
      const sway = 0.10 * Math.sin(t * 0.31 + p.z * 0.015) + 0.05 * Math.sin(t * 0.97);
      const o = mul(dirOf(this.from + sway), -U * prof * gust);
      o.y = (0.05 + 0.025 * U) * Math.sin(t * 1.9 + p.x * 0.11) * Math.sin(t * 1.1 + p.z * 0.09) * Math.min(1, h / 8) - 0.08 * Math.min(1, h / 10);
      for (const th of this.list) {
        const c = this.centerAt(th, h), R = this.radiusAt(th, h);
        const dx = c.x - p.x, dz = c.z - p.z, r = Math.hypot(dx, dz), q = (r * r) / (R * R);
        if (q > 9) continue;
        const P = this.power(th);
        const hf = Math.pow(Math.min(1, h / 22), 0.6) * (1 - smooth((h - 260) / 160));
        o.y += P * hf * (1 - q) * Math.exp(-q);
        // U země se vzduch nasává do bubliny: tohle ukazují fáborky.
        const inflow = 0.75 * P * Math.exp(-q / 2.5) * Math.min(1, r / (0.5 * R)) * Math.max(0.1, 1 - h / 30);
        if (r > 0.1) { o.x += dx / r * inflow; o.z += dz / r * inflow; }
      }
      return o;
    }
  }

  // Režimy klapek: speed, cestovní, termika
  // Síla hodu podle toho, o kolik sekund se spínač pustí mimo ideální okamžik: celé žluté pole (±0,06 s) je běžný hod, střed dokonalý.
  const throwPower = (late, spin) => { const o = Math.max(0, Math.abs(late) - 0.06), base = late < 0 ? Math.pow(clamp((spin - o) / spin, 0.15, 1), 1.25) : 1 - o * 0.9; return base * (1 + 0.08 * (1 - smooth((Math.abs(late) - 0.015) / 0.045))); };
  const FLAPS = [
    { name: 'Speed', trim: 0.27, cd0: 0.0165, clm: 0.15, max: 0.82 },
    { name: 'Cesta', trim: 0.52, cd0: 0.0185, clm: 0.42, max: 0.98 },
    { name: 'Termika', trim: 0.74, cd0: 0.0225, clm: 0.75, max: 1.18 },
  ];

  class Glider {
    constructor(mass) { this.m = mass; this.p = V(); this.v = V(); this.u = V(0, 1, 0); this.f = V(0, 0, -1); this.mode = 'idle'; this.flap = 1; this.CL = 0.5; this.rate = 0; this.speed = 0; this.gust = 0; this.stalled = false; }
    // heading: skutečný směr výletu, power 0..1.08 (1 = běžný dobrý hod)
    launch(pos, heading, power, air) {
      const w = air.at(pos), U = Math.hypot(w.x, w.z), d = dirOf(heading);
      // Hod napříč větrem: letadlo jde bokem a ztrácí energii.
      const side = U > 0.1 ? Math.abs(d.x * w.z - d.z * w.x) / U : 0;
      const head = Math.max(0, -(d.x * w.x + d.z * w.z) - 2);
      // Naladěno podle skutečných hodů: běžně 63 m, dokonale 70 m. Silnější protivítr ani balast strop už nezvedají.
      const v0 = power * (42.05 * Math.pow(this.m / 0.24, -0.2) * (1 - 0.2 * side * Math.min(1, U / 8)) - 1.15 * head);
      const e = 0.5;
      this.p = { ...pos }; this.v = V(d.x * Math.cos(e) * v0, Math.sin(e) * v0, d.z * Math.cos(e) * v0);
      const va = add(this.v, w, -1); this.f = norm(va);
      const right = norm(cross(this.f, V(0, 1, 0))); this.u = cross(right, this.f);
      this.mode = 'zoom'; this.t = 0; this.rate = 0; this.dive = 0; this.stalled = false; this.top = pos.y;
      this.launchHeight = 0; this.gust = 0; this.pushed = null; this.speed = len(va);
    }
    push() { if (this.mode === 'zoom' && this.t > 0.6) { this.mode = 'push'; this.pushed = this.speed; } }
    get right() { return cross(this.f, this.u); }
    get bank() { return Math.atan2(-this.right.y, this.u.y); }
    step(dt, c, air) {
      const w = air.at(this.p), va = add(this.v, w, -1), sp = Math.max(0.5, len(va)), m = this.m;
      this.air = w; this.speed = sp; this.t += dt;
      const f = norm(va); let u = this.u; u = norm(add(u, f, -dot(u, f)));
      const q = 0.5 * RHO * sp * sp * S, sg = f.y, cg = Math.sqrt(Math.max(0, 1 - sg * sg));
      let fl = FLAPS[this.flap], CL, rollCmd = 0, yaw = 0;
      if (this.mode === 'zoom') {
        fl = FLAPS[0];
        const gam = Math.asin(clamp(sg, -1, 1));
        CL = clamp(m * (sp * 2.6 * (1.38 - gam) + G * cg) / q, -0.3, 0.75);
        // Kdo nepřetlačí, visí na ocase a padá.
        if (sp < 3.4) { this.mode = 'flop'; this.flopT = 0; }
      } else if (this.mode === 'push') {
        CL = -0.65;
        if (sg < 0.05 || this.t > 14) this.mode = 'fly';
      } else if (this.mode === 'flop') {
        CL = 0.05; this.flopT += dt;
        if (this.flopT > 1.7) {
          // Narovnej křídla, ať pád končí čitelně.
          this.mode = 'fly';
          const lr = cross(f, V(0, 1, 0)); if (len(lr) > 0.05) u = cross(norm(lr), f);
        }
      } else {
        const s = clamp(c.pitch, -1, 1);
        CL = fl.trim + (s > 0 ? s * (fl.max * 1.06 - fl.trim) : s * (fl.trim + (c.acro ? 0.6 : 0.15))); // akrobacie: potlačení stačí i na let na zádech
        // Držené potlačení: ťuknutí je jemné, ale kdo výškovku drží, jde do střemhlavu
        this.dive = s < -0.5 ? (this.dive || 0) + dt : 0; const dv = smooth((this.dive - 0.45) / 0.7); CL -= 0.2 * dv;
        // Tlumení klopení: po puštění výškovky se letadlo hned uklidní a nehoupe se
        const own = CL;
        CL -= clamp(3 * (sg + 0.038), -0.45, 0.45) * (1 - dv) * (c.acro ? Math.max(0, u.y) * (1 - Math.min(1, Math.abs(s) * 1.3)) : 1 - 0.7 * Math.abs(s)) * smooth((this.t - 1) / 1);
        CL = Math.min(CL, Math.max(own, fl.max * 0.94)); // samo si letadlo do pádu nepřitáhne
        rollCmd = clamp(c.roll, -1, 1) * (c.acro ? 3.4 : 2.1) * clamp(sp / 6.5, 0.35, 1.4);
        // Směrovka: stáčí let do strany a přes vzepětí křídla letadlo naklání.
        yaw = clamp(c.yaw || 0, -1, 1); rollCmd += yaw * 0.55 * clamp(sp / 6.5, 0.35, 1.4);
        // Kraj stoupáku nadzvedne bližší křídlo a letadlo se od něj samo odklání; v rozjetém kruhu už to neruší
        const R1 = this.right, wl = air.at(add(this.p, R1, -0.5)).y, wr = air.at(add(this.p, R1, 0.5)).y;
        this.gust = wl - wr; rollCmd += clamp(this.gust * 4, -0.5, 0.5) * (1 - smooth(Math.abs(this.bank) / 0.22));
        if (c.assist) {
          const b = this.bank, over = Math.max(0, Math.abs(b) - 0.7);
          if (!c.acro) rollCmd -= Math.sign(b) * over * 5;
          if (Math.abs(c.roll) < 0.05 && Math.abs(yaw) < 0.05 && Math.abs(b) < 0.17 && cg > 0.6) rollCmd -= b * 0.9;
        }
      }
      const bk = this.mode === 'fly' ? clamp(+c.brake || 0, 0, 1) : 0; CL += 0.15 * bk; // brzdy jdou i částečně
      this.CL += (CL - this.CL) * Math.min(1, dt * (this.mode === 'fly' ? 26 : 14));
      CL = this.CL;
      let cd = fl.cd0 * Math.pow(clamp(sp / 7, 0.5, 6), -0.38) + 0.028 * (CL - fl.clm) ** 2 + CL * CL / (Math.PI * AR * 0.88) + 0.0028;
      const lim = fl.max + 0.12 * bk;
      this.stalled = this.mode === 'fly' && CL > lim;
      if (this.stalled) { cd += (CL - lim) * 1.5 + 0.05; CL = lim - (CL - lim) * 3.5; rollCmd += Math.sin(this.t * 2.7) * 1.1; }
      cd += 0.13 * bk;
      this.rate += (rollCmd - this.rate) * Math.min(1, dt * 20);
      cd += 0.012 * yaw * yaw; this.yaw = yaw;
      const L = q * CL, D = q * cd;
      this.v = add(add(this.v, u, L / m * dt), f, -D / m * dt); this.v.y -= G * dt;
      if (yaw) this.v = add(this.v, cross(f, u), q * 0.13 * yaw / m * dt);
      this.p = add(this.p, this.v, dt);
      const nf = norm(add(this.v, w, -1)); u = norm(add(u, nf, -dot(u, nf)));
      const a = this.rate * dt, r = cross(nf, u);
      this.u = add(mul(u, Math.cos(a)), r, Math.sin(a)); this.f = nf;
      this.top = Math.max(this.top, this.p.y);
      if (this.mode !== 'fly' || this.t < 6) this.launchHeight = Math.max(this.launchHeight, this.t < 14 && (this.mode !== 'fly' || this.v.y > 0.8) ? this.p.y : 0);
    }
  }
  root.F3K = { Air, Glider, FLAPS, V, add, mul, len, norm, cross, dot, dirOf, clamp, smooth, throwPower };
})(typeof window !== 'undefined' ? window : globalThis);
