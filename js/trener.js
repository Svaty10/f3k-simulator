// Trenér: sleduje, co letadlo dělá, a podle toho řve. Čistá logika bez grafiky.
(function (root) {
  'use strict';
  const LINES = {
    padas: ['Padáš! Padáš! Tahej!', 'Zem! Zem! Tahej!', 'Pozor, země! Tahej!', 'Tahej! Jsi u země!'],
    hrne: ['Hrne ti to letadlo!', 'Hrne ti to! Povol výškovku!', 'Netahej tolik! Potlač!', 'Potlač, ať se to rozletí!', 'Povol to! Vždyť to skoro stojí!', 'Zase ti to hrne! Potlač!'],
    neotacej: ['Neotáčej se! Leť dál!', 'Kam se otáčíš? Ještě leť!', 'Neotáčej to! Musíš letět tam!', 'Proč se otáčíš? Leť dál!', 'Ještě se neotáčej! Ještě!'],
    tam: ['Leť dál! Tam je termika!', 'Musíš tam letět! Tam je termika!', 'Ještě leť! Tam to nese!', 'Dál! Tam to stoupá!', 'Rovně! Tam je termika!'],
    dal: ['Leť dál!', 'Ještě leť! Ještě!', 'Dál! Ještě kousek!', 'Leť dál, máš výšku!', 'Leť! Leť! Leť!', 'Neboj se a leť dál!'],
    couvas: ['Couváš! Dej tam speed!', 'Letíš pozpátku, vidíš to?', 'Vždyť couváš! Speed!', 'Proti větru musíš na speed!'],
    nadojeny: ['Máš to nadojený jako kráva!', 'Je to nadojený jako kráva, to nemůže letět!', 'Nadojený jako kráva! Vyndej ten balast!', 'Kolik jsi tam dal balastu? Nadojený jako kráva!'],
    krava: ['Máš to nadojený jako kráva!'],
    neleti: ['To letadlo vůbec neletí!', 'Vždyť to padá jak šutr!', 'Vůbec to neletí! Co s tím děláš?', 'Tady nic není, leť jinam!', 'Padá ti to! Leť pryč odsud!', 'Co to je? Vždyť to vůbec neletí!'],
    lamat: ['Nelámej to tolik!', 'Moc náklonu! Srovnej to!', 'Co to lámeš? Srovnej to!', 'Povol ten náklon! Padá ti to!'],
    levou: ['Toč levou! A tady!', 'Levou! Levou! A tady toč!', 'Doleva! Tam to je!', 'Levou! Toč levou! Teď!'],
    pravou: ['Toč pravou! A tady!', 'Pravou! Pravou! A tady toč!', 'Doprava! Tam to je!', 'Pravou! Toč pravou! Teď!'],
    obracene: ['Na druhou stranu! Toč {s}!', 'Opačně! Toč {s}!', 'Točíš na špatnou stranu! Toč {s}!'],
    posun: ['Kroužíš vedle! Posuň to!', 'Půlka kruhu nese, půlka ne. Posuň to!', 'Jsi na kraji! Posuň ten kruh!', 'Vedle! Posuň ten kruh!', 'Skoro! Ještě to kousek posuň!'],
    kridlo: ['Zvedá ti to křídlo! Toč {s}!', 'Vidíš to křídlo? Toč {s}!', 'Něco ti zvedlo křídlo! Toč {s}!'],
    ocas: ['Zvedá ti to ocas! Něco tam je!', 'Vidíš ten ocas? Tam to nese!', 'Cuklo ti to ocasem! Tam to je!'],
    kane: ['Vidíš to káně? Leť za ním!', 'Támhle krouží káně! Tam to nese!', 'Káně to našlo! Leť k němu!'],
    vitr: ['Stočil se vítr, někde tu jde termika.', 'Cítíš ten vítr? Něco se utrhlo.'],
    toc: ['Stoupá ti to! Tak toč!', 'A tady! Toč, dokud to nese!', 'Máš to! Toč! Toč!', 'Toč! Toč! Stoupá to!', 'Nesrovnávej to! Toč dál!'],
    klesa: ['Tady to padá, uteč odsud!', 'Co tam děláš? Tam nic není!', 'Pryč odsud! Tady to padá!', 'Tady to nenese! Leť jinam!'],
    dobre: ['Jo! Tady to je! Takhle to drž!', 'No vidíš, že to jde!', 'Hezky. Nic nedělej a nesahej na to.', 'Krásně to stoupá! Drž to tam!', 'Jo! To je ono! Toč dál!', 'Vidíš? A stoupá to!', 'Drž to! Drž to! Nese to!'],
    pretlac: ['Přetlač to! Teď!'],
    pozdeTlak: ['Pozdě jsi to přetlačil!', 'Zaspals přetlačení. Deset metrů v háji.', 'Kde bylo přetlačení? Vždyť se ti to zastavilo!'],
    hodSuper: ['Ty jo, to byl hod!', 'To letí! To letí!', 'Pecka! Krásnej hod!', 'Jo! Takhle se hází!'],
    hodBrzo: ['Pustils to brzo!', 'Kam to házíš? Brzo!', 'Brzo! Drž to o kousek dýl!'],
    hodPozde: ['Pozdě! Málem jsem to měl v hlavě!', 'Držels to moc dlouho!', 'Pozdě! Pusť to dřív!'],
    hodPoVetru: ['Po větru? Vážně? Hází se proti!', 'Otoč se! Vítr fouká odtamtud!'],
    hodBokem: ['Házíš to bokem k větru!', 'Příště víc proti větru!'],
    chyceno: ['Chyceno! A hned znova!', 'Do ruky! Tak se to dělá!', 'Máš ho! Házej znova!', 'Hezky chycený! A znova!'],
    pristani: ['Dobrý, je to celý.', 'Přistání. Do ruky by to bylo hezčí.', 'Dobrý. Zvedni to a házej znova.'],
    daleko: ['Tak hezkou procházku.', 'Vem si svačinu, je to daleko.', 'Kam jsi to posadil? To se projdeš.'],
    naraz: ['A je to v hlíně. Máš vteřiňák?', 'Tak. A teď budeš lepit.', 'No nazdar. Máš náhradní?', 'Vždyť jsem říkal, tahej!'],
    strom: ['Strom! Kdo ho tam dal?', 'Je to na stromě. Žebřík nemám.', 'Na strom? Vážně? Na strom?'],
    rybnik: ['Do rybníka? Vážně? Do rybníka?', 'Je to v rybníku. Plavky máš?', 'A je to ve vodě. Umíš plavat?'],
    sit: ['V síti! Od toho tam je!', 'Tak to skončilo v síti.'],
    bouda: ['Do boudy? Tam jsou lidi!', 'Tu boudu jsme stavěli dva roky!', 'Bouda! Tu nevidíš?'],
    citigo: ['Do Citiga? To je moje auto!', 'Ty jsi mi trefil auto!', 'Moje auto! Vidíš to? Moje auto!'],
    premet: ['Přemet! Hezky! A teď hledej termiku!', 'Kdo ti dovolil přemet?'],
    vykrut: ['Výkrut! Ještě že drží křídla!', 'Za výkrut body nejsou!', 'Co to bylo? Výkrut?'],
    zada: ['Máš to vzhůru nohama, víš o tom?', 'Letíš na zádech! Otoč to!'],
    ceka: ['Tak hoď! Na co čekáš?', 'Koukej na rukáv, než hodíš.', 'Tak házíš, nebo ne?', 'Dělej! Hoď to!'],
    cas1: ['Minuta! Leť dál!', 'Máš minutu!'],
    cas2: ['Dvě minuty! Hezky!', 'Máš dvě minuty!'],
    cas3: ['Tři minuty! Ty jo!', 'Máš tři minuty! Paráda!'],
    cas: ['Další minuta! Pořád letíš!', 'A další minuta!'],
    rekord: ['To je tvůj rekord!', 'Nejdelší let! Paráda!'],
  };
  const COOL = { hrne: 7, neotacej: 13, tam: 15, dal: 18, nadojeny: 22, neleti: 17, krava: 35, kridlo: 16, ocas: 20, kane: 26, vitr: 40, levou: 9, pravou: 9, obracene: 8, posun: 14, toc: 10, klesa: 16, dobre: 28, lamat: 9, couvas: 10, padas: 5 };
  // Pořadí = důležitost, číslo = jak dlouho musí stav trvat (s)
  const ORDER = [['padas', 0.1], ['hrne', 0.7], ['couvas', 2], ['lamat', 1], ['obracene', 1.6], ['posun', 1], ['kridlo', 0.35], ['levou', 1.5], ['pravou', 1.5], ['toc', 1.2], ['ocas', 0.3], ['neotacej', 1.2], ['kane', 2], ['tam', 2], ['dal', 3], ['vitr', 2], ['nadojeny', 4], ['neleti', 4], ['klesa', 4], ['krava', 5], ['dobre', 6]];

  // s: stav letu; vrací množinu platných výtek
  function judge(s) {
    const c = {};
    c.padas = s.h < 9 && s.vy < -4;
    c.hrne = s.stalled || (s.pitch > 0.3 && s.speed < s.stallSpeed * 1.1 && s.h > 2);
    c.couvas = s.ground < 0.4 && s.h > 5 && s.wind > 4;
    c.lamat = !s.acro && Math.abs(s.bank) > 0.98;
    const th = s.thermal; // { dist, R, side: -1 vlevo / 1 vpravo, power }
    if (th && s.h > 6 && th.power > 0.8 && th.dist < th.R * 1.7 && !(s.acro && Math.abs(s.bank) > 1.1)) {
      const turning = Math.abs(s.bank) > 0.25, turn = Math.sign(s.bank);
      const centered = th.dist < th.R * 0.45;
      // Náznaky z letadla: gust > 0 = zvedá se levé křídlo, tail = jak rychle přibývá stoupání
      if (!turning && Math.abs(s.gust || 0) > 0.04 && Math.sign(-s.gust) === th.side) c.kridlo = true;
      if (!turning && (s.tail || 0) > 0.35) c.ocas = true;
      if (!centered) {
        // V rozjetém kruhu je střed střídavě vlevo a vpravo, tam se strana nehlásí.
        if (turning && (s.turned || 0) > 4) c.posun = th.dist > th.R * 0.55;
        else if (turning && turn !== th.side && th.dist > th.R * 0.7) c.obracene = true;
        else if (!turning && th.dist < th.R * 1.25) c[th.side < 0 ? 'levou' : 'pravou'] = true; // stranu řekne, až to na letadle může být vidět
      } else if (!turning) c.toc = true;
    }
    // Zpátky trenér nikdy neposílá: dokud je výška, letí se dál. O termice mluví, jen když před letadlem opravdu je.
    if (s.h > 8 && !(th && th.dist < th.R * 1.7)) {
      if (s.dist > 45 && s.closing > 2.5) c.neotacej = true;
      else if (th && th.power > 0.8 && th.ahead > 0.75 && th.dist < 260) c.tam = true;
      else if (s.dist > 45 && s.closing < 0) c.dal = true;
    }
    // Káně hlásí, jen když je před letadlem; vítr u pilota se stáčí do bubliny
    c.kane = !!th && !!th.bird && s.h > 8 && th.power > 0.8 && th.ahead > 0.3 && th.dist > th.R * 1.7 && th.dist < 300;
    c.vitr = (s.shift || 0) > 0.4 && s.h > 8;
    c.nadojeny = s.mass > 0.262 + s.wind * 0.013 && s.vy < -0.35 && s.h > 5;
    c.neleti = s.vy < -0.62 && s.h > 7 && !s.brake && !c.nadojeny;
    // Oblíbená hláška padne i s běžnou vahou, když to mimo stoupák jen klouže dolů
    c.krava = !c.nadojeny && !c.neleti && s.mass > 0.235 + Math.max(0, s.wind - 4) * 0.02 && s.vy < -0.36 && s.h > 5 && !s.brake && !(th && th.dist < th.R * 1.7);
    c.klesa = s.lift < -0.35 && s.vy < -0.7 && s.h > 10;
    c.dobre = s.vy > 0.7 && s.lift > 0.8;
    return c;
  }
  // Pozná přemet, výkrut a let na zádech z polohy letadla (f = kam míří, u = kde má vršek)
  class Figures {
    constructor() { this.reset(); }
    reset() { this.stage = 0; this.age = 0; this.roll = 0; this.inv = 0; }
    update(dt, f, u, rate) {
      let out = null; this.age += dt; if (this.age > 7) this.stage = 0;
      const level = u.y > 0.6 && Math.abs(f.y) < 0.55;
      // Přemet: nosem nahoru, na záda, nosem dolů, rovně
      if (this.stage === 0 && f.y > 0.75) { this.stage = 1; this.age = 0; }
      else if (this.stage === 1) { if (u.y < -0.6) this.stage = 2; else if (level) this.stage = 0; }
      else if (this.stage === 2) { if (f.y < -0.7) this.stage = 3; else if (level) this.stage = 0; }
      else if (this.stage === 3 && level) { this.stage = 0; out = 'premet'; }
      if (Math.abs(rate) < 0.35 || rate * this.roll < 0) this.roll = 0;
      this.roll += rate * dt; if (Math.abs(this.roll) > 6.1) { this.roll = 0; this.inv = 0; out = 'vykrut'; }
      this.inv = u.y < -0.7 && Math.abs(f.y) < 0.6 ? this.inv + dt : 0;
      if (this.inv > 1.8) { this.inv = -9; out = 'zada'; }
      return out;
    }
  }
  class Trener {
    constructor(rng = Math.random) { this.rng = rng; this.t = 0; this.quiet = 0; this.hold = {}; this.last = {}; this.prev = {}; }
    pick(key, side) {
      const a = LINES[key]; let i = Math.floor(this.rng() * a.length);
      if (a.length > 1 && i === this.prev[key]) i = (i + 1) % a.length;
      this.prev[key] = i;
      const w = side < 0 ? 'levou' : 'pravou';
      return a[i].replace('{s}', w).replace('{S}', w[0].toUpperCase() + w.slice(1));
    }
    // Další hláška až po domluvení té předchozí
    say(key, side) { const text = this.pick(key, side); this.quiet = this.t + 1.8 + text.length * 0.08; this.last[key] = this.t; return { key, side, text }; }
    reset() { this.hold = {}; }
    update(dt, s) {
      this.t += dt; const c = judge(s); let out = null;
      for (const [k, need] of ORDER) {
        this.hold[k] = c[k] ? (this.hold[k] || 0) + dt : 0;
        if (out || this.hold[k] < need) continue;
        if (this.t < this.quiet && k !== 'padas') continue;
        if (this.t - (this.last[k] ?? -99) < COOL[k]) continue;
        out = this.say(k, s.thermal ? s.thermal.side : 0);
      }
      return out;
    }
  }
  // Všechny věty, které může říct (pro namluvení)
  // Čím naléhavější hláška, tím rychleji a výš ji vykřikne
  const HOT = { padas: 1.35, pretlac: 1.35, hrne: 1.25, naraz: 1.2, obracene: 1.25, levou: 1.25, pravou: 1.25, kridlo: 1.25, toc: 1.22, ocas: 1.22, hodSuper: 1.2, chyceno: 1.2, rekord: 1.2, cas: 1.18, cas1: 1.18, cas2: 1.18, cas3: 1.25, premet: 1.2, vykrut: 1.2, citigo: 1.2, bouda: 1.2 };
  const variants = (x) => (/\{s\}/i.test(x) ? ['levou', 'pravou'].map((w) => x.replace('{s}', w).replace('{S}', w[0].toUpperCase() + w.slice(1))) : [x]);
  const allLines = () => [...new Set(Object.values(LINES).flat().flatMap(variants))];
  root.TRENER = { allLines, variants, HOT, Figures, Trener, judge, LINES };
})(typeof window !== 'undefined' ? window : globalThis);
