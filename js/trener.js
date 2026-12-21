// Trenér: sleduje, co letadlo dělá, a podle toho řve. Čistá logika bez grafiky.
(function (root) {
  'use strict';
  const LINES = {
    padas: ['Padáš! Padáš! Tahej!', 'Zem! Zem! Tahej!'],
    hrne: ['Hrne ti to letadlo!', 'Hrne ti to! Povol výškovku!', 'Vždyť to hrneš jak pluh! Potlač!'],
    neotacej: ['Neotáčej se! Leť dál!', 'Kam se otáčíš? Ještě leť!', 'Neotáčej to! Musíš letět tam!'],
    tam: ['Leť dál! Tam je termika!', 'Musíš tam letět! Tam je termika!', 'Ještě leť! Tam to nese!'],
    dal: ['Leť dál!', 'Ještě leť! Ještě!', 'Dál! Ještě kousek!'],
    couvas: ['Couváš! Dej tam speed!', 'Letíš pozpátku, vidíš to?'],
    nadojeny: ['Máš to nadojený jako kráva!', 'Je to nadojený jako kráva, to nemůže letět!', 'Nadojený jako kráva! Vyndej ten balast!'],
    krava: ['Máš to nadojený jako kráva!'],
    neleti: ['To letadlo vůbec neletí!', 'Máš to nadojený jako kráva!', 'Vždyť to padá jak šutr!', 'To není let, to je zpomalený pád!', 'Vůbec to neletí! Co s tím děláš?'],
    lamat: ['Nelámej to tolik!', 'Moc náklonu! Srovnej to!'],
    levou: ['Toč levou! A tady!', 'Levou! Levou! A tady toč!'],
    pravou: ['Toč pravou! A tady!', 'Pravou! Pravou! A tady toč!'],
    obracene: ['Na druhou stranu! Toč {s}!', 'Opačně! {S}! Ta druhá!'],
    posun: ['Kroužíš vedle! Posuň to!', 'Půlka kruhu nese, půlka ne. Posuň to!', 'Vedle! Povol to a posuň ten kruh!'],
    toc: ['Stoupá ti to! Tak toč!', 'A tady! Toč, dokud to nese!'],
    klesa: ['Tady to padá, uteč odsud!', 'Co tam děláš? Tam nic není!'],
    dobre: ['Jo! Tady to je! Takhle to drž.', 'No vidíš, že to jde.', 'Hezky. Nic nedělej a nesahej na to.'],
    pretlac: ['Přetlač to! Teď!'],
    pozdeTlak: ['Zaspals přetlačení. Deset metrů v háji.', 'Pověsils to na ocas!'],
    hodSuper: ['Ty jo, to byl hod!', 'To letí! To letí!'],
    hodBrzo: ['Pustils to brzo! To letí na východ!', 'Kam to házíš? Brzo!'],
    hodPozde: ['Pozdě! Málem jsem to měl v hlavě!', 'Držels to moc dlouho!'],
    hodPoVetru: ['Po větru? Vážně? Hází se proti!', 'Otoč se! Vítr fouká odtamtud!'],
    hodBokem: ['Házíš to bokem k větru!', 'Trochu víc proti větru, příště!'],
    chyceno: ['Chyceno! A hned znova!', 'Do ruky! Tak se to dělá!'],
    pristani: ['Dobrý, je to celý.', 'Přistání. Do ruky by to bylo hezčí.'],
    daleko: ['Tak hezkou procházku.', 'Vem si svačinu, je to daleko.'],
    naraz: ['A je to v hlíně. Máš vteřiňák?', 'Tak. A teď budeš lepit.'],
    strom: ['Strom! Kdo ho tam dal?', 'Je to na stromě. Žebřík nemám.'],
    rybnik: ['Do rybníka? Vážně? Do rybníka?', 'Litožnice. Plavky máš?'],
    sit: ['V síti! Od toho tam je!', 'Síť zachránila lidi. Letadlo ne.', 'Ryby se chytaj vedle, v rybníku!'],
    bouda: ['Do boudy? Tam jsou lidi!', 'Tu boudu jsme stavěli dva roky!'],
    premet: ['Přemet! Tohle je házedlo, ne akrobat!', 'Hezkej přemet! A teď hledej termiku!', 'Kdo ti dovolil přemet?'],
    vykrut: ['Výkrut! Ještě že drží křídla!', 'Frajeřina! Za výkrut body nejsou!', 'Zamotal ses?'],
    zada: ['Máš to vzhůru nohama, víš o tom?', 'Letíš na zádech! Otoč to!'],
    ceka: ['Tak hoď! Na co čekáš?', 'Koukej na rukáv, ukazuje k bublině.'],
  };
  const COOL = { hrne: 7, neotacej: 13, tam: 15, dal: 18, nadojeny: 22, neleti: 17, krava: 35, levou: 9, pravou: 9, obracene: 8, posun: 14, toc: 10, klesa: 16, dobre: 28, lamat: 9, couvas: 10, padas: 5 };
  // Pořadí = důležitost, číslo = jak dlouho musí stav trvat (s)
  const ORDER = [['padas', 0.1], ['hrne', 0.7], ['couvas', 2], ['lamat', 1], ['obracene', 1.6], ['posun', 1], ['levou', 0.8], ['pravou', 0.8], ['toc', 1.2], ['neotacej', 1.2], ['tam', 2], ['dal', 3], ['nadojeny', 4], ['neleti', 4], ['klesa', 4], ['krava', 5], ['dobre', 6]];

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
      if (!centered) {
        // V rozjetém kruhu je střed střídavě vlevo a vpravo, tam se strana nehlásí.
        if (turning && (s.turned || 0) > 4) c.posun = th.dist > th.R * 0.55;
        else if (turning && turn !== th.side && th.dist > th.R * 0.7) c.obracene = true;
        else if (!turning) c[th.side < 0 ? 'levou' : 'pravou'] = true;
      } else if (!turning) c.toc = true;
    }
    // Zpátky trenér nikdy neposílá: dokud je výška, letí se dál. O termice mluví, jen když před letadlem opravdu je.
    if (s.h > 8 && !(th && th.dist < th.R * 1.7)) {
      if (s.dist > 45 && s.closing > 2.5) c.neotacej = true;
      else if (th && th.power > 0.8 && th.ahead > 0.75 && th.dist < 260) c.tam = true;
      else if (s.dist > 45 && s.closing < 0) c.dal = true;
    }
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
  const allLines = () => [...new Set(Object.values(LINES).flat().flatMap((x) => (/\{s\}/i.test(x) ? ['levou', 'pravou'].map((w) => x.replace('{s}', w).replace('{S}', w[0].toUpperCase() + w.slice(1))) : [x])))];
  root.TRENER = { allLines, Figures, Trener, judge, LINES };
})(typeof window !== 'undefined' ? window : globalThis);
