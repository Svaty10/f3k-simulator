// Převede výřez z OpenStreetMap na data okolí letiště. Použití: node tools/mapa.js osm.json
// Výřez: https://api.openstreetmap.org/api/0.6/map.json?bbox=14.600,50.055,14.636,50.079
const fs = require('fs'), all = JSON.parse(fs.readFileSync(process.argv[2])).elements, N = {}, Y = {};
for (const e of all) { if (e.type === 'node') N[e.id] = e; if (e.type === 'way') Y[e.id] = e; }
const LA = 50.0671, LO = 14.6173, kx = 111320 * Math.cos(LA * Math.PI / 180), kz = 111200;
const xy = (ids) => ids.map((i) => N[i]).filter(Boolean).map((g) => [+((g.lon - LO) * kx).toFixed(1), +(-(g.lat - LA) * kz).toFixed(1)]);
const out = { wood: [], scrub: [], meadow: [], farm: [], water: [], wet: [], built: [], orchard: [], field: [], runway: [], stream: [], road: [], track: [], path: [], works: [], rows: [], poplars: [], hedge: [], house: [] };
const kind = (t) => t['aeroway:model_aerodrome'] === 'runway' ? 'runway' : t.leisure === 'sports_centre' && /RC/.test(t.name || '') ? 'field' : t.building ? 'house'
  : t.landuse === 'forest' || t.natural === 'wood' ? 'wood' : t.natural === 'scrub' ? 'scrub' : t.natural === 'water' || t.landuse === 'basin' ? 'water' : t.natural === 'wetland' ? 'wet' : t.landuse === 'orchard' ? 'orchard'
  : ['meadow', 'grass', 'village_green'].includes(t.landuse) || t.natural === 'grassland' || t.leisure === 'park' ? 'meadow' : t.landuse === 'farmland' ? 'farm' : ['residential', 'industrial', 'construction'].includes(t.landuse) ? 'built'
  : t.natural === 'tree_row' ? 'rows' : t.waterway && !['weir', 'dam'].includes(t.waterway) ? 'stream' : t.highway === 'construction' ? 'works'
  : ['tertiary', 'unclassified', 'residential', 'living_street', 'service', 'cycleway'].includes(t.highway) || (t.highway === 'track' && t.surface === 'asphalt') ? 'road' : t.highway === 'track' ? 'track' : ['path', 'footway'].includes(t.highway) ? 'path' : null;
const area = ['wood', 'scrub', 'water', 'wet', 'orchard', 'meadow', 'farm', 'built', 'house', 'field'];
const put = (k, p, t) => { if (p.length < 2 || (area.includes(k) && p.length < 4)) return; if (k === 'house') out.house.push({ p, h: Math.min(24, +(t.height || 0) || (+(t['building:levels'] || 0) * 3 + 1.5) || 5.5) }); else out[k].push(p); };
for (const e of all) {
  const t = e.tags || {}, k = kind(t); if (!k) continue;
  if (e.type === 'way') put(k, xy(e.nodes), t);
  if (e.type === 'relation' && area.includes(k)) {
    let ws = e.members.filter((m) => m.type === 'way' && m.role !== 'inner' && Y[m.ref]).map((m) => [...Y[m.ref].nodes]);
    while (ws.length) { let r = ws.shift(), go = true; while (go && r[0] !== r[r.length - 1]) { go = false; for (let i = 0; i < ws.length; i++) { const w = ws[i], z = r[r.length - 1]; if (w[0] === z || w[w.length - 1] === z) { r = r.concat((w[0] === z ? w : w.reverse()).slice(1)); ws.splice(i, 1); go = true; break; } } } put(k, xy(r), t); }
  }
}
// Topoly v mapě nejsou: vysázíme je podél silnice Ke Kolodějskému zámku (od západu k východu).
out.poplars = Object.values(Y).filter((w) => /Kolodějskému zámku/.test((w.tags || {}).name || '')).flatMap((w) => xy(w.nodes)).filter(([x, z]) => x > -400 && x < 181 && z > 440 && z < 500).sort((a, b) => a[0] - b[0]).filter((p, i, l) => !i || p[0] - l[i - 1][0] > 1);
// Křoví a pár stromků podél silnice od letiště na sever (v mapě nejsou)
const near = ([x, z]) => Math.hypot(x - 7, z + 142) < 6; out.hedge = out.road.filter((p) => (near(p[0]) || near(p[p.length - 1])) && p.some(([, z]) => z < -400)).flat();
fs.writeFileSync('js/bechovice.js', '// Okolí RC letiště Běchovice, metry od středu letiště (x = východ, z = jih).\n// Data © přispěvatelé OpenStreetMap, licence ODbL: https://www.openstreetmap.org/copyright\nwindow.BECHOVICE = ' + JSON.stringify(out) + ';\n');
for (const k in out) console.log(k, out[k].length); console.log('dráha', JSON.stringify(out.runway), '\nletiště', JSON.stringify(out.field)); console.log('baráky do 250 m', JSON.stringify(out.house.filter((h) => Math.hypot(...h.p[0]) < 250)));
