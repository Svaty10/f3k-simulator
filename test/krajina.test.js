const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; require('../js/podklady.js'); require('../js/bechovice.js'); require('../js/krajina.js');
const bin = (n) => { const b = Buffer.from(PODKLADY[n].split(',')[1], 'base64'); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, h = KRAJINA.heightOf(bin('vyska'), bin('vyska2'));
test('plocha letiště i zázemí jsou rovné', () => { for (let x = -38; x <= 45; x += 5) for (let z = -88; z <= 88; z += 8) assert.equal(h(x, z) === 0, true, `${x} ${z}`); });
test('rybník Litožnice leží hluboko pod letištěm', () => assert.ok(h(-640, -100) < -20 && h(-640, -100) > -30));
test('valy na severu vystupují z pole', () => { assert.ok(h(-90, -160) - h(-90, -145) > 1.7); assert.ok(h(-153, -107) - h(-153, -90) > 1.5); });
test('terén nikde neskáče, ani za okrajem mapy', () => { for (let a = 0; a < 6.28; a += 0.21) { let p = h(0, 0); for (let r = 0; r < 6000; r += 4) { const q = h(Math.cos(a) * r, Math.sin(a) * r); assert.ok(Number.isFinite(q) && Math.abs(q - p) < 5, `${a} ${r} ${p} ${q}`); p = q; } } });
test('vzdálené domy jsou celé a leží jen mimo blízký snímek', () => {
  const D = bin('domy'); let n = 0; for (let k = 0; k < D.length; n++) { const m = D[k++], v = D[k++]; assert.ok(m >= 3 && v >= 30 && v <= 400); let x = 0, z = 0; for (let i = 0; i < m; i++, k += 2) { x += D[k] / m; z += D[k + 1] / m; } assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 12500, `${x} ${z}`); assert.ok(k <= D.length); }
  assert.ok(n > 4000);
});
