# F3K simulátor

F3K simulátor na RC letišti Běchovice. Volné lítání s Maatem 4, ty hážeš a kroužíš, trenér říká, co děláš blbě.

## Spuštění

- **Na počítači:** otevři `dist/index.html` dvojklikem. Nic dalšího nepotřebuje, ani internet.
- **Na Synology (Container Manager):**
  1. Ve File Station vytvoř složku `docker/f3k-simulator` a nahraj do ní jen `docker-compose.yml`.
  2. Container Manager > Projekt > Vytvořit, název `f3k-simulator`, vyber tu složku a použij nalezený `docker-compose.yml`. Hotový balíček se stáhne sám.
  3. Hra běží na `http://IP-SYNOLOGY:8085`. Port změníš v `docker-compose.yml`.

  Vysílačka a gamepad fungují v prohlížeči jen přes HTTPS nebo z `localhost`. Pro ně nastav na Synology reverzní proxy: Ovládací panel > Přihlašovací portál > Pokročilé > Reverzní proxy, zdroj HTTPS, cíl `http://localhost:8085`.

## Jak se létá

Výchozí let je jako na soutěži: díváš se očima pilota a máš jen stopky. Vario pravidla F3K na palubě zakazují, výšku hodu se proto dozvíš až po přistání. Stoupák poznáš podle nadzvednutého křídla nebo ocasu, káněte, mraku, rukávu a trenéra. Na trénink zapneš klávesou H nebo v menu vario, výšku a mapku. Kameru přepíná C, tažením myši ji volně otáčíš a dvojklikem vrátíš.

## Vysílačka (Jeti DS-12 a jiné)

1. Na DS-12 otevři Menu > Systém > USB a propoj ji kabelem s počítačem. Ohlásí se jako joystick.
2. V menu hry nebo v pauze (Esc) klikni na Nastavit vysílačku a pohybuj kniply podle pokynů. Nastavíš i páku brzd, třípolohový přepínač klapek a spínač pro hod, každé z toho jde přeskočit.
3. Házíš tak, že spínač hodu podržíš a ve žlutém poli pustíš.

Když knipl nejde do plné výchylky, přepni na vysílačce v obrazovce USB (F2, další nastavení) režim joysticku mezi 0 až 100 % a -100 až 100 % a nastav ji ve hře znovu.

## Automatické aktualizace

Po každé změně v tomhle repozitáři GitHub hru otestuje a vydá nový balíček. Synology si ho stáhne naplánovanou úlohou:

1. Ovládací panel > Plánovač úloh > Vytvořit > Naplánovaná úloha > Uživatelem definovaný skript.
2. Uživatel `root`, plán třeba každý den ve 4:00.
3. Skript (když máš složku jinde než na `volume1`, uprav cestu):

```sh
cd /volume1/docker/f3k-simulator && /usr/local/bin/docker compose pull -q && /usr/local/bin/docker compose up -d
```

Když nic nového není, hra běží dál bez restartu.

## Ven na internet přes Cloudflare Tunnel

Tunel navazuje spojení sám zevnitř, takže na routeru neotvírej žádný port.

1. V Cloudflare Zero Trust vytvoř tunel a spusť jeho kontejner `cloudflared` na Synology.
2. V tunelu přidej jednu veřejnou adresu, třeba `f3k.tvoje-domena.cz`, s cílem `http://IP-SYNOLOGY:8085`.
3. Nepřidávej adresu pro DSM (port 5000 a 5001) ani pro jiné služby a nezapínej privátní sítě (CIDR).
4. Token tunelu nikam neveřejni a občas aktualizuj i `cloudflared`.

Cloudflare rovnou dodá HTTPS, takže půjde i vysílačka a gamepad.

## Úpravy

- `js/trener.js`: hlášky trenéra a kdy padnou
- `js/hlas.js`: strojově namluvené hlášky trenéra (Supertonic 3). Když změníš text hlášky, řekne ji systémový hlas, dokud ji znovu nenamluvíš přes `tools/hlasky.js` a `tools/hlas.py`
- `js/vysilacka.js`: nastavení a čtení vysílačky
- `js/physics.js`: let, vítr a termika
- `js/models.js`: letadlo, postavy, vysílačka a káně
- `js/krajina.js`: terén, tráva, stromy, obloha a světlo
- `js/areal.js`: bouda, kontejner, sítě, Citigo a větrný rukáv
- `js/skladka.js`: skládka u cesty, dvůr s vraky, osada a ploty podle ortofota
- `js/podklady.js`: letecký snímek, výškopis a textury v jednom souboru (generuje `tools/podklady.py`)
- `js/game.js`: ovládání, kamera, zvuk, panel
- `js/bechovice.js`: okolí letiště z OpenStreetMap (generuje `tools/mapa.js`)

Po každé úpravě spusť `node tools/build.js`, tím se obnoví `dist/index.html`. Testy: `node --test "test/*.test.js"`.

Na slabším počítači přepni v menu Grafiku na Úspornou. Esc nebo P let pozastaví: vítr, hmotnost, termiku i ostatní nastavení změníš bez nového startu a trenéra tam jde i vypnout.

Mapová data © přispěvatelé OpenStreetMap, licence ODbL. Ortofoto, výškopis, budovy a vodní plochy © ČÚZK, CC BY 4.0, upraveno. Textury a listí z Poly Haven a ambientCG, CC0. Three.js, licence MIT.
