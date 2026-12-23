"""Zabalí podklady krajiny do js/podklady.js, aby hra zůstala jedním souborem.

Použití: python tools/podklady.py SLOŽKA        zabalí obrázky .jpg a data .bin
         python tools/podklady.py --rozbal SLOŽKA   vytáhne je zpátky k úpravám

okoli.jpg, letiste.jpg  ortofoto 2560 × 2560 m a 400 × 400 m, střed = střed letiště
vyska.bin               výškopis 321 × 321, Int16, cm od výšky letiště
dalka.jpg               ortofoto 6144 × 6144 m pro vzdálené okolí
vyska2.bin              výškopis 385 × 385 na 6144 m
domy.bin, voda.bin      budovy a voda mimo blízký snímek (ZABAGED), body v dm
stromy.bin, stromy2.bin stromy a keře: x, z, výška, Int16, desetiny metru
"""
import base64, json, pathlib, sys

CIL = pathlib.Path(__file__).resolve().parent.parent / 'js' / 'podklady.js'
HLAVA = ('// Podklady krajiny, generuje tools/podklady.py. Ortofoto, výškopis, model povrchu, budovy a voda (ZABAGED): © ČÚZK, CC BY 4.0, upraveno.\n'
         '// Textury rostlin, dřeva a hlíny: Poly Haven, CC0.\nwindow.PODKLADY = ')
TYP = {'.jpg': 'image/jpeg', '.bin': 'application/octet-stream'}

if sys.argv[1] == '--rozbal':
    slozka = pathlib.Path(sys.argv[2]); slozka.mkdir(parents=True, exist_ok=True)
    data = json.loads(CIL.read_text('utf8').split('window.PODKLADY = ', 1)[1].rstrip().rstrip(';'))
    for jmeno, uri in data.items():
        hlava, telo = uri.split(',', 1)
        pripona = next(p for p, t in TYP.items() if t in hlava)
        (slozka / (jmeno + pripona)).write_bytes(base64.b64decode(telo))
else:
    data = {f.stem: f'data:{TYP[f.suffix]};base64,' + base64.b64encode(f.read_bytes()).decode()
            for f in sorted(pathlib.Path(sys.argv[1]).iterdir()) if f.suffix in TYP}
    CIL.write_text(HLAVA + json.dumps(data, indent=0) + ';\n', 'utf8', newline='\n')
    print(CIL.name, len(data), 'podkladů', round(CIL.stat().st_size / 1e6, 2), 'MB')
