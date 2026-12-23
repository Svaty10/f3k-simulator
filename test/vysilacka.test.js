const test = require('node:test'), assert = require('node:assert');
require('../js/vysilacka.js'); const { read, choose, Setup } = globalThis.VYSILACKA;
// Napodobenina DS-12: 8 kanálů jako osy, bez tlačítek; lo..hi podle režimu joysticku ve vysílačce
const radio = (lo, hi) => { const ch = { ail: 0, ele: 0, rud: 0, thr: 1, sw: -1, trg: -1, x: 0, y: -1 }, mid = (lo + hi) / 2, half = (hi - lo) / 2; return { ch, id: 'DC/DS Transmitter', connected: true, buttons: [], get axes() { return Object.values(ch).map((v) => mid + v * half); } }; };
const hold = (s, r, o, t = 1.2) => { Object.assign(r.ch, o); for (let i = 0; i < t * 60; i++) s.update(1 / 60, r); };
const sticks = (s, r) => { hold(s, r, {}, 2); for (const [k, v] of [['ail', 1], ['ele', -1], ['rud', 1]]) { hold(s, r, { [k]: v }); hold(s, r, { [k]: 0 }, 0.6); } };
const full = (r) => { const s = new Setup(); sticks(s, r); s.confirm(r); r.ch.thr = -1; s.confirm(r); r.ch.thr = 1; for (const v of [-1, 0, 1]) { r.ch.sw = v; s.confirm(r); } hold(s, r, { trg: 1 }); r.ch.trg = -1; return s; };
for (const [name, lo, hi] of [['-100 až 100 %', -1, 1], ['0 až 100 %', 0, 1]]) test('DS-12, joystick ' + name, () => {
  const r = radio(lo, hi), s = full(r), m = JSON.parse(JSON.stringify(s.map)); assert.ok(s.done, s.text);
  Object.assign(r.ch, { ail: -0.5, ele: 0.25, rud: 0, thr: 0, sw: 0 }); const q = read(r, m);
  assert.ok(Math.abs(q.roll + 0.5) < 0.01 && Math.abs(q.pitch + 0.25) < 0.01 && q.yaw === 0 && Math.abs(q.brake - 0.5) < 0.01); assert.equal(q.flap, 1); assert.equal(q.act, false);
  Object.assign(r.ch, { thr: 1, sw: 1, trg: 1 }); const w = read(r, m); assert.equal(w.brake, 0); assert.equal(w.flap, 2); assert.equal(w.act, true);
  r.ch.sw = -1; assert.equal(read(r, m).flap, 0);
});
test('brzdy, klapky i hod jdou přeskočit', () => { const r = radio(-1, 1), s = new Setup(); sticks(s, r); s.skip(); s.skip(); s.skip(); assert.ok(s.done); const q = read(r, s.map); assert.deepEqual([q.brake, q.flap, q.act], [null, null, null]); });
test('nehybná páka se ohlásí a jde to znovu', () => { const r = radio(-1, 1), s = new Setup(); sticks(s, r); s.confirm(r); s.confirm(r); assert.match(s.text, /nepohnula/); s.confirm(r); r.ch.thr = -1; s.confirm(r); assert.ok(s.map.br); });
test('hod umí i tlačítko a Jeti má přednost', () => {
  const r = radio(-1, 1), s = new Setup(); r.buttons = [{ value: 0, pressed: false }]; sticks(s, r); s.skip(); s.skip(); s.update(0.02, r); r.buttons[0] = { value: 1, pressed: true }; hold(s, r, {}); assert.ok(s.done && read(r, s.map).act);
  const x = { id: 'Xbox', connected: true }; assert.equal(choose([null, x, { id: 'JETI DC/DS', connected: true }]).id, 'JETI DC/DS'); assert.equal(choose([x, r], r.id), r); assert.equal(choose([null]), null);
});
