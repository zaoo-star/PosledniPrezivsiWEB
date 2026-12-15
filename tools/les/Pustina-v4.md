# Pustina • zdroje pro náhled

## Co změna obsahuje

- Kostry nesou geometrii 22 druhů tvorů a strojů. Patnáct lidských rolí používá tělo a klouby hrdiny s vlastní výbavou. Společníkova nasazená výstroj má přednost. Atlas rozlišuje i barevné varianty a oděvy.
- Mutace se načtou až při prvním použití. Síť každé mutace přebírá matice přímo z modelu těla. Po změně kostry vždy znovu vytvoř i její mutace. Záložní ploché animace rozlišují základní druhy.
- Průzkum v revizi 6 používá větší půdorysy, volné průchody a rozptýlené počáteční trasy hlídek. Starší rozehrané plány s poškozením si ponechají své rozložení. Ponech proto na serveru i původní atlasy.
- Procházka osadou čte stav a čas z rodičovské hry. O dokončení i odměně dál rozhoduje původní funkce `processBuildQueue`. Průběh stavby se promítá do čtyř fází společného rámu, lešení a postupného odkrývání konkrétní stavby. Stavby používají vrstvy vykreslené předem. Poloha při procházce se neukládá.

## Obnovení dat

Hotová data jsou součástí změny. Pro nový export spusť příkazy z kořene repozitáře. Použité prostředí zahrnuje Blender 4.3, Python 3 s NumPy, Pillow, SciPy a Playwright, Chromium, Node.js a ImageMagick.

```bash
python3 tools/les/kostry.py
python3 tools/les/profese.py
python3 tools/les/mutace.py
python3 tools/les/zaloha.py
```

Budovy exportuj po vrstvách. První příkaz vypočítá také upravitelné soubory Blenderu a modely GLB. Proměnnou DVORCE nastav jen pro širší domy a navazující balení jejich vrstev.

```bash
vystup=$(mktemp -d)
DVORCE=1 SAMPLES=8 blender -b -t 6 --python-exit-code 1 -P tools/les/domy.py -- "$vystup" 0 1 2 3 4
DVORCE=1 node tools/les/atlas-domy.js "$vystup"
blender -b -t 6 --python-exit-code 1 -P tools/les/interiery.py -- "$vystup"
blender -b -t 6 --python-exit-code 1 -P tools/les/stavba.py -- "$vystup"
blender -b -t 6 --python-exit-code 1 -P tools/les/nadvori.py -- "$vystup"
```

## Kontroly

Pro vlastní instalaci Chromia nastav `CHROMIUM` na cestu k binárnímu souboru. Testy používají místní kopii hry bez připojení k účtům.

```bash
python3 -m unittest discover -s tools/testbot -v
cmp hra/index.html hra/Index.html
```

Pro vizuální kontrolu otevři `hra/rez/postavy.html` a zapni srovnání s hrdinou. V osadě lze klepnutím na ukazatel průběhu zaostřit rozestavěnou budovu. Tlačítko Plán vrací původní přehled.
