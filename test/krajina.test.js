const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; require('../js/podklady.js'); require('../js/bechovice.js'); require('../js/krajina.js');
const b = Buffer.from(PODKLADY.vyska.split(',')[1], 'base64'), h = KRAJINA.heightOf(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
test('plocha letiště i zázemí jsou rovné', () => { for (let x = -38; x <= 45; x += 5) for (let z = -88; z <= 88; z += 8) assert.equal(h(x, z) === 0, true, `${x} ${z}`); });
test('rybník Litožnice leží hluboko pod letištěm', () => assert.ok(h(-640, -100) < -20 && h(-640, -100) > -30));
test('valy na severu vystupují z pole', () => { assert.ok(h(-90, -160) - h(-90, -145) > 1.7); assert.ok(h(-153, -107) - h(-153, -90) > 1.5); });
test('terén nikde neskáče, ani za okrajem mapy', () => { for (let a = 0; a < 6.28; a += 0.21) { let p = h(0, 0); for (let r = 0; r < 6000; r += 4) { const q = h(Math.cos(a) * r, Math.sin(a) * r); assert.ok(Number.isFinite(q) && Math.abs(q - p) < 5, `${a} ${r} ${p} ${q}`); p = q; } } });
