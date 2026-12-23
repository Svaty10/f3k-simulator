const test = require('node:test'), assert = require('node:assert');
require('../js/physics.js');
const { Air, Glider, V } = globalThis.F3K;
const rngOf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const calm = (wind = 0) => { const a = new Air({ wind, from: 0, thermals: 0, rng: rngOf(7) }); return a; };
const N = { roll: 0, pitch: 0, brake: false, assist: true }, dt = 1 / 240;
function toss(m, wind, heading = 0, power = 1, pushAt = 8.5) {
  const air = calm(wind), g = new Glider(m); g.launch(V(0, 1.6, 0), heading, power, air);
  for (let i = 0; i < 240 * 9 && g.mode !== 'fly'; i++) { if (g.speed < pushAt) g.push(); g.step(dt, N, air); }
  return { g, air, h: g.launchHeight };
}
function glide(m, flap, pitch = 0, wind = 0) {
  const { g, air } = toss(m, wind); g.flap = flap;
  const c = { ...N, pitch };
  for (let i = 0; i < 240 * 14; i++) g.step(dt, c, air);
  const y = g.p.y, x = g.p.z, sp0 = g.speed; for (let i = 0; i < 240 * 20; i++) g.step(dt, c, air);
  return { sink: (y - g.p.y) / 20, v: Math.abs(g.p.z - x) / 20, speed: sp0, left: g.p.y };
}
test('přehled čísel', () => {
  for (const m of [.21, .24, .3, .38]) console.log(m, 'hod 0/4/8 m/s:', [0, 4, 8].map((w) => toss(m, w).h.toFixed(0)).join(' '), '| klouzání', [0, 1, 2].map((f) => { const g = glide(m, f); return `${g.v.toFixed(1)}m/s -${g.sink.toFixed(2)}`; }).join('  '));
  console.log('240 g, 6 m/s: proti/bokem/po větru', [0, Math.PI / 2, Math.PI].map((h) => toss(.24, 6, h).h.toFixed(0)).join(' '), 'nepřetlačeno', toss(.24, 0, 0, 1, 0).g.p.y.toFixed(0));
});
test('dobrý hod je 50 až 75 m a proti větru je vyšší než po větru', () => {
  const h = toss(.24, 0).h; assert.ok(h > 50 && h < 75, String(h));
  const [a, b, c] = [0, Math.PI / 2, Math.PI].map((x) => toss(.24, 6, x).h); assert.ok(a > b && b > c, `${a} ${b} ${c}`);
});
test('těžší letadlo letí rychleji a víc klesá', () => {
  const a = glide(.21, 2), b = glide(.38, 2); assert.ok(b.v > a.v * 1.2); assert.ok(b.sink > a.sink * 1.2);
  assert.ok(a.sink > .2 && a.sink < .5, String(a.sink));
});
test('kroužení v termice stoupá, mimo ni klesá', () => {
  const run = (W) => {
    const { g, air } = toss(.24, 0); air.strength = 1; g.flap = 2;
    const y0 = g.p.y; let bubble = null;
    for (let i = 0; i < 240 * 60; i++) {
      const c = { ...N, roll: g.bank < .55 ? .6 : 0, pitch: .15 };
      if (i === 480) { const r = g.right; bubble = { x: g.p.x + r.x * 8, z: g.p.z + r.z * 8, age: 60, life: 900, W, R: 30 }; }
      air.list = bubble ? [bubble] : []; g.step(dt, c, air);
    }
    return g.p.y - y0;
  };
  const up = run(2), down = run(0); console.log('60 s kroužení:', up.toFixed(0), 'm v termice,', down.toFixed(0), 'm mimo'); assert.ok(up > 25, String(up)); assert.ok(down < -8, String(down));
});
test('směrovka stáčí a naklání na správnou stranu', () => {
  for (const s of [1, -1]) {
    const { g, air } = toss(.24, 0); g.flap = 1; for (let i = 0; i < 480; i++) g.step(dt, N, air);
    const r = g.right, v0 = { ...g.v }; for (let i = 0; i < 360; i++) g.step(dt, { ...N, yaw: s }, air);
    const side = (g.v.x * r.x + g.v.z * r.z) * s; assert.ok(side > 1, String(side)); assert.ok(g.bank * s > .15 && g.bank * s < 1.1, String(g.bank)); assert.ok(g.speed > 3.5);
  }
});
require('../js/trener.js');
test('akrobacie: přemet, výkrut a let na zádech jen když je povolená', () => {
  const { Figures } = globalThis.TRENER;
  const run = (plan, acro) => {
    const { g, air } = toss(.24, 0); g.p.y = 90; g.flap = 1; for (let i = 0; i < 480; i++) g.step(dt, { ...N, acro }, air);
    const y0 = g.p.y, fig = new Figures(), seen = []; let minUp = 1, vmax = 0;
    for (const [sec, c] of plan) for (let i = 0; i < sec * 240; i++) { g.step(dt, { ...N, ...c, acro }, air); const k = fig.update(dt, g.f, g.u, g.rate); if (k) seen.push(k); minUp = Math.min(minUp, g.u.y); vmax = Math.max(vmax, g.speed); }
    console.log(acro ? 'akro' : 'běžně', seen.join(',') || '-', 'ztráta', (y0 - g.p.y).toFixed(0), 'm, max', vmax.toFixed(0), 'm/s'); return { seen, minUp };
  };
  const loop = [[1.4, { pitch: -.85 }], [3, { pitch: .85 }], [1, {}]], roll = [[.8, { pitch: -.85 }], [.5, { pitch: .5 }], [2.2, { roll: 1 }], [1, {}]];
  assert.ok(run(loop, true).seen.includes('premet')); assert.ok(run(roll, true).seen.includes('vykrut')); assert.ok(run(roll, false).minUp > 0);
  const inv = [[.8, { pitch: -.85 }], [.4, { pitch: .5 }], [1.02, { roll: 1 }], [3, { pitch: -.8 }]]; assert.ok(run(inv, true).minUp < -.8);
  assert.deepEqual(run([[12, { roll: .12, pitch: .1 }]], true).seen, []);
});
test('jemné řízení: náklon zůstane pod 60° a utočí kruh bez pádu', () => {
  const { g, air } = toss(.24, 0); g.p.y = 90; g.flap = 2; for (let i = 0; i < 480; i++) g.step(dt, N, air);
  const y0 = g.p.y; let max = 0, turn = 0, h = Math.atan2(g.f.x, -g.f.z);
  for (let i = 0; i < 240 * 20; i++) { g.step(dt, { ...N, acro: false, roll: Math.abs(g.bank) < .7 ? .6 : 0, pitch: .3 }, air); max = Math.max(max, Math.abs(g.bank)); const n = Math.atan2(g.f.x, -g.f.z); turn += Math.atan2(Math.sin(n - h), Math.cos(n - h)); h = n; }
  console.log('jemné: náklon', (max * 57.3).toFixed(0), '°, kruhů', (turn / 6.283).toFixed(1), 'ztráta', (y0 - g.p.y).toFixed(0), 'm'); assert.ok(max < 1.05); assert.ok(turn > 6.283 * 2); assert.ok(y0 - g.p.y < 25);
});
test('letadlo neplave: po krátkém ťuknutí se hned uklidní', () => {
  const tap = (acro, axis, val) => {
    const { g, air } = toss(.24, 0); g.p.y = 90; g.flap = 1; for (let i = 0; i < 3600; i++) g.step(dt, { ...N, acro }, air);
    const read = () => (axis === 'roll' ? g.bank : Math.asin(g.f.y)) * 57.3, zero = read(); for (let i = 0; i < 36; i++) g.step(dt, { ...N, acro, [axis]: val }, air);
    const at = read() - zero; let more = 0, back = 0; for (let i = 0; i < 1200; i++) { g.step(dt, { ...N, acro }, air); const e = (read() - zero) * Math.sign(val); more = Math.max(more, e - Math.abs(at)); back = Math.min(back, e); }
    return { more, back };
  };
  for (const acro of [false, true]) { const r = tap(acro, 'roll', acro ? 1 : .6); assert.ok(r.more < (acro ? 11 : 5), 'dotáčení ' + r.more); }
  for (const v of [.5, -.5]) { const r = tap(false, 'pitch', v); assert.ok(r.back > -1.5, 'houpání ' + r.back); }
});
test('běžný hod dá kolem 63 m, dokonalý kolem 70 m a výš už to nejde ani s balastem a ve větru', () => {
  const P = globalThis.F3K.throwPower, h = (late, m = .24, w = 3) => toss(m, w, 0, P(late, 1.75), 7).h;
  for (const late of [-.06, .06]) assert.ok(Math.abs(h(late) - 63) < 1, late + ': ' + h(late));
  assert.ok(Math.abs(h(0) - 70) < 1, String(h(0))); assert.ok(h(-.2) < 57 && h(.2) < 57);
  for (const m of [.21, .24, .3, .38]) for (const w of [0, 3, 5, 8]) assert.ok(h(0, m, w) < 71.5, `${m} ${w}: ${h(0, m, w)}`);
});
test('náhodný vítr se mění a drží meze, termika se doplňuje', () => {
  const air = new Air({ wind: 4, random: true, rng: rngOf(3) }); let lo = 99, hi = 0;
  for (let i = 0; i < 6000; i++) { air.update(.1, V()); lo = Math.min(lo, air.U); hi = Math.max(hi, air.U); assert.equal(air.list.length, 24); }
  assert.ok(hi - lo > 2 && lo >= 0 && hi <= 11, `${lo} ${hi}`);
});
test('divoké řízení nevyrobí NaN', () => {
  const rng = rngOf(11), air = new Air({ wind: 8, rng }), g = new Glider(.21); g.launch(V(0, 1.6, 0), 1, 1, air); g.push();
  let c = { ...N }; for (let i = 0; i < 240 * 60; i++) { if (i % 50 === 0) c = { roll: rng() * 2 - 1, pitch: rng() * 2 - 1, brake: rng() < .3 }; g.step(dt, c, air); if (g.p.y < 20) g.p.y = 60; if (g.speed < 8) g.push(); assert.ok(Number.isFinite(g.p.x + g.p.y + g.u.x + g.speed)); assert.ok(g.speed < 60); }
});

test('ťuknutí do výškovky letadlo jen popostrčí, držené potlačení ho pošle k zemi', () => {
  const { Air, Glider, V } = globalThis.F3K, run = (hold) => {
    const air = new Air({ wind: 0, from: 0, thermals: 0 }), g = new Glider(0.24); g.launch(V(0, 1.5, 0), 0, 1, air);
    const c = { roll: 0, pitch: 0, yaw: 0, brake: false, assist: true, acro: false };
    for (let i = 0; i < 240 * 14; i++) { if (g.speed < 8.5) g.push(); g.step(1 / 240, c, air); }
    let vy = 0, v = 0; for (let i = 0; i < 240 * 4; i++) { c.pitch = i < 240 * hold ? -0.65 : 0; g.step(1 / 240, c, air); vy = Math.min(vy, g.v.y); v = Math.max(v, g.speed); } return { vy, v };
  };
  const tap = run(0.25), held = run(4);
  assert.ok(tap.vy > -2.5, 'ťuknutí ' + tap.vy); assert.ok(held.vy < -6 && held.v > 12, 'držení ' + JSON.stringify(held));
});
test('termika je i daleko od letiště a letadlo ji má kolem sebe i po přeletu', () => {
  const near = (a, c, d) => a.list.filter((t) => Math.hypot(t.x - c.x, t.z - c.z) < d).length;
  for (let k = 1; k <= 20; k++) {
    const air = new Air({ wind: 3, rng: rngOf(k * 91) }); assert.ok(near(air, V(), 100) >= 1); assert.ok(near(air, V(), 480) >= 7);
    assert.ok(air.list.filter((t) => Math.hypot(t.x, t.z) > 500).length >= 6);
    const c = V(); for (let i = 0; i < 1800; i++) { c.x += 0.8; air.update(.1, c); assert.ok(near(air, c, 480) >= 6, String(near(air, c, 480))); assert.equal(air.list.length, 24); }
  }
});
test('stoupák nadzvedne bližší křídlo a letadlo odkloní', () => {
  for (const side of [-1, 1]) {
    const air = new Air({ wind: 0 }), g = new Glider(0.24);
    air.list = [{ x: side * 22, z: 0, life: 400, age: 150, W: 2.5, R: 28, birds: false, spin: 1, id: 0 }];
    g.p = V(0, 60, 25); g.v = V(0, 0, -7); g.u = V(0, 1, 0); g.f = V(0, 0, -1); g.mode = 'fly'; g.t = 5;
    let bank = 0, gust = 0;
    for (let i = 0; i < 240 * 4; i++) { g.step(1 / 240, { roll: 0, pitch: 0, yaw: 0, assist: true }, air); if (Math.abs(g.bank) > Math.abs(bank)) bank = g.bank; if (Math.abs(g.gust) > Math.abs(gust)) gust = g.gust; }
    assert.ok(gust * -side > 0.05, `gust ${gust}`); // stoupák vlevo zvedá levé křídlo
    assert.ok(bank * -side > 0.05 && Math.abs(bank) < 0.35, `náklon ${bank}`);
  }
});
