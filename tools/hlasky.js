// Vypíše všechny hlášky trenéra a jejich naléhavost pro tools/hlas.py
require('../js/trener.js'); const { LINES, HOT, variants } = globalThis.TRENER, m = new Map();
for (const [k, l] of Object.entries(LINES)) for (const x of l.flatMap(variants)) m.set(x, Math.max(m.get(x) || 1, HOT[k] || 1.05));
process.stdout.write(JSON.stringify([...m]));
