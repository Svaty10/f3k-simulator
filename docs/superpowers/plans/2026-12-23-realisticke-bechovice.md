# Realistické RC Běchovice: plán

**Cíl:** letiště a okolí podle skutečných dat, lepší modely, žluté Citigo mezi boudou a kontejnerem.

**Návrh:** [2026-12-23-realisticke-bechovice-design.md](../specs/2026-12-23-realisticke-bechovice-design.md)

**Stavba:** Three.js (už v repu), bez dalších knihoven. Podklady jsou v `js/podklady.js`
jako data URI, takže `tools/build.js` ani vydávání balíčku se nemění a hra zůstane jedním souborem.

## Platí všude

- Souřadnice: metry od středu letiště, x = východ, z = jih, y = 0 je výška plochy.
- Fyzika (`js/physics.js`) se nemění. Rozměry sítí, boudy a kontejneru také ne.
- Slunce svítí od jihovýchodu, stejně jako na ortofotu.

## Části

1. **`tools/podklady.py` a `js/podklady.js`**: zabalí ortofoto (celé okolí a detail letiště),
   výškopis (Int16 v cm), seznam stromů (x, z, výška) a textury.
   `window.PODKLADY = { název: 'data:…' }`
2. **`js/krajina.js`**: `KRAJINA.load(): Promise` a `KRAJINA.make(scene, renderer, high)`, vrací `W`:
   `h(x, z)`, `onField`, `inWater`, `solid`, `treeAt`, `sun`, `sky`, `dot`, `makeCloud`, `update(cam, t, wind)`.
   Terén, valy, tráva, stromy ve dvou úrovních detailu, domy, obloha.
3. **`js/areal.js`**: `AREAL.make(scene, W)` doplní do `W` `hitNet`, `hitBuild`, `canWalk`, `behindNet`,
   `updateSock`. Přístřešek, kontejner, sítě, stůl, ohniště, Citigo.
4. **`js/models.js`**: zůstane letadlo, postavy a ptáci, s lepší geometrií. `makeWorld` zmizí.
5. **`js/game.js`**: počká na podklady, zem je `W.h(x, z)` místo 0, volba kvality v menu.
6. **Kontrola**: testy fyziky a trenéra, terén (`test/krajina.test.js`: plocha je rovná, rybník níž,
   valy vystupují), průlet ve hře, výkon, velikost `dist/index.html`.

## Na co dát pozor

- Přistání mimo letiště ve svahu: letadlo musí dosednout na terén, ne do vzduchu.
- Kamera nesmí pod zem.
- Vypnutá akcelerace nebo slabá grafika: nižší kvalita musí jet.
- Náraz do Citiga nesmí hlásit boudu.
- Reset (R) z údolí vrátí pilota na plochu do správné výšky.
