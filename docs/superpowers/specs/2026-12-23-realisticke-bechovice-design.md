# Realistické RC Běchovice: návrh

Schváleno 23. 12. 2026.

## Záměr

Letiště má vypadat tak, aby ho místní na první pohled poznali. Dnes sedí půdorys,
ale barvy, stromy, terén a modely jsou kreslené.

## Cíle

1. **Zem** z ortofota ČÚZK, zblízka detailní tráva, která se hýbe ve větru.
2. **Stromy a keře** s opravdovým listím, rozmístěné podle snímku, v dálce zjednodušené.
   Okolí je otevřené, u silnice jen jednotlivé stromy.
3. **Světlo a obloha:** letní odpoledne, měkčí stíny, opar, hezčí kumuly.
   Mraky dál ukazují stoupáky.
4. **Areál podle fotek klubu:** přístřešek (tmavě červené dřevo, zelená stínovka,
   nástěnka, červený trapézový plech), kostkovaný kontejner se soláry, sítě,
   stůl s lavicí, parkoviště, silnice.
5. **Žlutá Škoda Citigo** mezi přístřeškem a kontejnerem. Výslovné přání uživatele.
   Nahrazuje dosavadní zelené auto.
6. **Lepší 3D modely** obecně, tedy i postavy a letadlo. Výslovné přání uživatele.
7. **Terén s valy** severně od plochy, až nakonec, protože ovlivní přistání a chůzi.
   Bez výškopisu se valy odhadnou podle snímku a kamery.

## Co se nemění

Fyzika letu, ovládání, trenér a jeho hlášky, rozměry a poloha zázemí a sítí
(závisí na nich kolize). Na letišti nejsou vlajky, jen větrný rukáv vpravo od přístřešku.

## Omezení

- Hra zůstane jedním souborem `dist/index.html`, který jde spustit dvojklikem bez
  internetu. Cíl velikosti 10–15 MB.
- Přepínač kvality pro slabší počítače.
- Fotky z webu klubu jen jako předloha, do hry nepatří.
- Ortofoto a výškopis: ČÚZK, CC BY 4.0, zdroj uvedený ve hře i v README.
  Licenci konkrétní služby ověřit před zveřejněním.
- Textury jen CC0 (Poly Haven, ambientCG).

## Zvažované cesty

- **Ortofoto a detailní modely (vybráno):** věrné místo, rozumná velikost.
- Jen lepší kreslená grafika: malý soubor, ale Běchovice by nepřipomínala.
- Fotogrammetrie z dronu: nejvěrnější, ale nutné focení a vysoké nároky na výkon.

## Na uvážení při stavbě

Rozlišení a komprese snímku, počet stromů a trsů trávy, tvar valů, drobné vybavení areálu.

## Doplněno během práce

- Termika: 24 stoupáků, 7 v okolí letiště a 17 dál, do 950 m od středu.
- Maat 4 podle výkresu výrobce (rcglider.eu): rozpětí 1498 mm, délka 1053 mm, hloubka 164 mm, jeden lom uprostřed, vzepětí 6° na stranu, průměr čumáku asi 31 mm (odečteno z výkresu, není kótovaný), výškovka pod nosníkem.
- Vysílačka Jeti DS-12 Carbon Red 194 × 215 mm. Ruce se dopočítávají, takže ji i křídlo opravdu drží.
- Postavy, menu a letové přístroje předělané, malé displeje ošetřené.

- Výchozí let je bez varia, výšky a mapky a z pohledu pilota. Vario je volitelný trénink (klávesa H). Termiku prozradí křídlo, ocas, káně, vítr a trenér.
- Vysílačka (`js/vysilacka.js`): průvodce nastaví kniply, páku brzd, třípolohový přepínač klapek a spínač hodu. Funguje rozsah -100 až 100 % i 0 až 100 %.
- Trenér má 160 hlášek namluvených hlasem Supertonic 3 (M2), systémový hlas je záloha. Hlásí celé minuty a osobní rekord.

## Doplněk: širší krajina a pauza

- Skutečná krajina 6,1 × 6,1 km: ortofoto 1,5 m na bod, výškopis 16 m, 4 967 domů a vodní plochy ze ZABAGED, 19 tisíc stromů z modelu povrchu. Zrcadlí se a zvedá až za okrajem.
- Menu je panel vlevo, stejný panel slouží jako pauza. Změny platí za letu hned, vítr se dotáhne plynule, grafika se přepne až v hlavním menu.
- Trenér jde vypnout. Za letu stojí šikmo za pilotem a v pohledu pilota se do záběru nekreslí.
