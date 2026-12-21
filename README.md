# F3K simulátor

F3K simulátor na RC letišti Běchovice. Volné lítání s Maatem 4, ty hážeš a kroužíš, trenér říká, co děláš blbě.

## Spuštění

- **Na počítači:** otevři `dist/index.html` dvojklikem. Nic dalšího nepotřebuje, ani internet.
- **Na Synology (Container Manager):**
  1. Ve File Station vytvoř složku, třeba `docker/f3k-simulator`, a nahraj do ní `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `.dockerignore` a složku `dist`.
  2. Container Manager > Projekt > Vytvořit, vyber tu složku a použij nalezený `docker-compose.yml`.
  3. Hra běží na `http://IP-SYNOLOGY:8085`. Port změníš v `docker-compose.yml`.

  Vysílačka a gamepad fungují v prohlížeči jen přes HTTPS nebo z `localhost`. Pro ně nastav na Synology reverzní proxy: Ovládací panel > Přihlašovací portál > Pokročilé > Reverzní proxy, zdroj HTTPS, cíl `http://localhost:8085`.

## Ven na internet přes Cloudflare Tunnel

Tunel navazuje spojení sám zevnitř, takže na routeru neotvírej žádný port.

1. V Cloudflare Zero Trust vytvoř tunel a spusť jeho kontejner `cloudflared` na Synology.
2. V tunelu přidej jednu veřejnou adresu, třeba `f3k.tvoje-domena.cz`, s cílem `http://IP-SYNOLOGY:8085`.
3. Nepřidávej adresu pro DSM (port 5000 a 5001) ani pro jiné služby a nezapínej privátní sítě (CIDR).
4. Token tunelu nikam neveřejni a občas aktualizuj `cloudflared` i tenhle kontejner.

Cloudflare rovnou dodá HTTPS, takže půjde i vysílačka a gamepad.

## Úpravy

- `js/trener.js`: hlášky trenéra a kdy padnou
- `js/physics.js`: let, vítr a termika
- `js/models.js`: letadlo, postavy a krajina
- `js/game.js`: ovládání, kamera, zvuk, panel
- `js/bechovice.js`: okolí letiště z OpenStreetMap (generuje `tools/mapa.js`)

Po každé úpravě spusť `node tools/build.js`, tím se obnoví `dist/index.html`. Testy: `node --test "test/*.test.js"`.

Mapová data © přispěvatelé OpenStreetMap, licence ODbL. Three.js, licence MIT.
