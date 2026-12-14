# TestBot 3 pro Posledního přeživšího

TestBot 3 kontroluje ostrou verzi z adresáře **hra**. Jeho spuštění je ruční. Každý profil pracuje na izolované kopii. Přihlášení, cloudové ukládání a komunikace s jinými hráči nejsou součástí tohoto běhu.

## Windows

Vyžaduje Python 3.10 nebo novější. Ve staženém repozitáři otevři **tools\testbot\spustit.cmd**. Při prvním spuštění připraví ve složce %LOCALAPPDATA%\PP-TestBot-3 vlastní prostředí s Playwrightem a Chromiem. Poté zahájí kontrolu místních souborů z **hra**.

Pokud chceš podklady z aktuálně nasazené verze, spusť z kořene repozitáře **tools\testbot\spustit.cmd --web**. Stejně můžeš doplnit parametry pro výběr rolí a počtu profilů.

## Rozdělení práce

Koordinátor střídá 13 specializací a jednoho běžného hráče. Jakmile se profil uvolní, přebírá další úlohu. I několik cest ze stejné nabídky může běžet souběžně. Každý případ má vlastní úložiště a vlastní postavu. Uvnitř jedné cesty zůstávají všechny kroky ve správném pořadí.

| Přepínač pro --bot | Co zkouší |
| --- | --- |
| hrac | První kapitolu od založení postavy až po načtení uložené hry |
| cesty | Mapu, cestu a její zrušení |
| boj | Průběh střetu, sestavy nepřátel a životy podle stupně nebezpečí |
| pruzkum | Trasy z radaru, varování před střetem, bedny a dotykové ovládání průzkumu i boje |
| podzemi | Patra, bossy, Propast a předání kořisti do batohu |
| inventar | Výbavu, postavu, úrovně a shodu deníku s otevřenými detaily při střídání událostí hráče a osady |
| obchod | Nákup, prodej a výrobu včetně odečtení materiálu z batohu, surovin hráče a skladu osady |
| osada | Budovy a sklad |
| druzina | Společníky a úkoly |
| online | Místní rozhraní záložky Online |
| grafika | Mobilní zobrazení, hody D20 a katalog obsahu |
| ulozeni | Vytvoření postavy, obnovení cesty a opakované přesuny zásob |
| hranice | Nedostatek peněz, překryvy oken a dvojí dokončení odpočinku |
| souboje | Boje dohrané do konce: párové kombinace zbraní, typů boje, společníků, vzhledu a zásahů (reload, skrytí aplikace, výměna zbraně…) |

- Počet souběžných profilů upravíš přes `--workers 1` až `--workers 6`. Výchozí hodnota odpovídá polovině dostupných logických procesorů zaokrouhlené dolů, nejméně jednomu a nejvýše šesti. Na vytíženém počítači zkus dva profily. Vyšší počet může prodlužovat odezvy nebo způsobit časové limity.
- Při chybě nebo podezřelém výsledku se stejný postup standardně jednou zopakuje v čistém profilu. `--retry 0` opakování vypne, `--retry 2` umožní nejvýše dva další pokusy. Při shodě bot skončí dřív. Původní výsledek zůstává v přehledu i po úspěšném opakování. Výsledek „opakováno“ znamená shodné hlášení a sám neurčuje příčinu.
- Jeden hráč přes ovládání vytvoří postavu, přijme průvodce, vybere krumpáč, cestuje se psem, nasbírá dřevo, doplní zásobu jídla či vody a ověří dokončení první kapitoly po načtení. Nedostává od bota žádné předměty, zkušenosti ani peníze. Standardně se urychlí jen čekání na cestě a sběr pomocí hodin prohlížeče. Přepínačem `--real-time` toto zrychlení u hráče vypneš. Ostatní specializace mohou používat připravené stavy a zkrácené časovače.
- Časový rozpočet platí pro celý tým dohromady. Otevření dalšího okna programu založí další nezávislý běh, proto stačí spustit jeden.

## Příkazový řádek

Příkazy spouštěj ze složky obsahující tools. Pro místní běh musí vedle tools ležet hra/index.html včetně obrázků a skriptů.

```sh
python -m pip install -r tools/testbot/requirements.txt
python -m playwright install chromium
python tools/testbot/testbot.py --list
```

Kontrola průzkumu na pěti velikostech displeje včetně orientace naležato

```sh
python tools/testbot/testbot.py --only odolnost,vyprava-320,vyprava-360,vyprava-390,vyprava-430,vyprava-844
```

Scénář `sber-boj` ověří dokončení sběru při boji, návrat do průzkumu, okno s kořistí a následné připsání surovin. `sber-obnova` ověří stejný denní limit po načtení hry. `osada-limit` místně simuluje opakované doručení zprávy o uprchlíkovi a kontroluje i starší osadu s osmi lidmi na první úrovni.

Scénář `svet-mapy` kontroluje dostupnost a odlišnost všech map průzkumu včetně čtyř hlídek a pěti nálezů. Scénář `svet-chuze` ověřuje fáze kroku a směry skutečně vykreslené při dotyku.

Scénáře `mesto-*` ověřují celé Bučovice, dosažitelnost všech míst a obyvatel, výběr kolemjdoucího dotykem, odpovědi v rozhovoru, tržiště i Rosu, přechod přes Litavu a návrat beze ztráty peněz nebo průzkumu.

Scénáře `les-*` ověřují v Okraji lesa vstup do hájovny, otevření skříně, přechod do boje, šest směrů pohybu, kryt, cenu kroku a návrat s kořistí.

Scénář `taktika` kontroluje cenu akcí, značku pro družinu, oslabení a kryt z různých směrů.

Scénář `odolnost` ověřuje životy nepřátel, ochranu bossů před úpravou obtížnosti a odpočet cesty. Scénáře `vyprava` projdou od volby cíle na radaru přes první bednu až po návrat z boje bez vítězství. Zkoušejí také podržení prstu, pohyb kolem překážek a varování před vstupem do ohně.

Jen kontrola samotného bota na umělé stránce bez hry

```sh
python tools/testbot/test_hloubka.py
```

Celý test pracovních souborů z místní složky hra

```sh
python tools/testbot/testbot.py --deep
```

Kontrola ostré verze z webu

```sh
python tools/testbot/testbot.py https://posledniprezivsi.cz/hra/
```

Stejnou adresu používá parametr --web. Stahují se jen potřebné statické soubory GET pod /hra/ do dočasné složky. Stahování odmítne přesměrování, PHP i úvodní stránku se značkou noindex nebo bez očekávaných funkcí hry. Všechny profily sdílejí stažené statické podklady, současně se stahují nejvýše tři soubory. Při nedostupnosti verze se test zastaví. Prohlížeč dostává soubory z izolované kopie, má vypnutou síť, service workery a připojení WebSocket. Každý scénář i každá větev ovládání používá čerstvý profil. Lokální režim bez --web žádný obsah z webu nestahuje.

## Rozsah a limity

- V režimu dovolené nahradí záložky obrazovka s návratem do hry. Bot ověří začátek dovolené po načtení i uložený stav po návratu. Při přejmenování osadníka odpoví jednou na přesný dotaz se správným původním jménem a porovná jména celé osady po uložení a načtení. Jiné systémové dialogy odmítne a zaznamená.
- U navazujících šipek bot kontroluje každý jednotlivý posun a jeho směr. Při přesunu do kasáren ověří, že společník opustil aktivní tým a v uložené posádce je právě jednou.
- Nový hráč i samostatný test vytvoření postavy začínají s čistým profilem. Ostatní scénáře používají připravenou postavu a kombinují dotyky s přímým voláním herních funkcí. Termíny událostí se v některých scénářích posouvají. Zvlášť se kontroluje zachování reálného časovače během obnovení.
- Cestování zahrnuje zrušení, přijetí, odložení i odmítnutí psa, příjezd a obnovení. Další případy kontrolují obchod, jídlo, vodu, výrobu, výbavu, úrovně, úkoly, odpočinek, souběh oken a sklad. Dlouhý test porovnává 80 přesunů se samostatným výpočtem, včetně čtyř obnovení.
- Průzkum zkouší pohyb, bednu, společníka, připravený poslední tah a návrat. Další zkoušky kontrolují začátek souboje s bossem, obnovu v Propasti, grafiku a každé definované patro. Kontrola sestav zachytí protivníky těsně před zahájením každého boje, aniž by za hráče odehrála všechna patra.
- Kontrola rozhraní zahrnuje šest záložek, dvacet oken a rozměry 320 × 640, 360 × 800, 390 × 844, 430 × 932 a 844 × 390. Jde o simulaci v Chromiu. Skutečný výkon telefonu, iOS, cloud a živý multiplayer vyžadují zvláštní ověření.
- Mobilní kontroly sledují také obrázky stavové lišty, mapy, surovin, statistik a osady. Porovnají rámy tlačítek v osadě a ověří, že neznámá místa neprozradí ilustraci.
- Scénář `osada` porovnává přehled a detail při morálce 0 a 100 %. Scénář `dobeh-tahu` ověřuje v izolovaném profilu opožděné dokončení tahu po ukončení boje, začátku nového boje, změně kola či změně aktivní postavy.
- U nabídky Online bot ověřuje načtení ikon a pozadí, popisky a akce tlačítek. Sdílená pozadí a emoji zaznamená k posouzení. Chybějící či nečitelné obrázky a oříznutý text označí jako chybu.
- Výchozí rozpočet je 90 minut, nejvýše 220 cest na záložku a tři navazující dotyky. Ve frontě mají nejdřív přednost hlavní tlačítka. Překročení limitu se označí jako neúplný běh. Zkoušej další čísla seed pro jiná pořadí při omezeném čase. Seed řídí část náhody, reálné hodiny běží dál.
- Výsledky nedokazují bezchybnost celé hry. Bot přeskočí zakázané prvky, odkazy, správu účtu a opakování. Akce bez měřitelné odezvy označí k prověření. Záložku bez dostupné akce neoznačí za úspěšnou.

## Výběr případů

`--bot` vybírá celé role, `--only` jednotlivé scénáře nebo záložky. Tyto dva přepínače používej samostatně. Bez výběru se naplánují všechny scénáře, kombinace soubojů a průchod šesti záložkami. Aktuální výčet zobrazí `--list`.

```sh
python tools/testbot/testbot.py --workers 4 --retry 1
python tools/testbot/testbot.py --bot hrac --real-time
python tools/testbot/testbot.py --bot boj,pruzkum,podzemi --workers 3
python tools/testbot/testbot.py --web --only pruzkum-boj,propast,boss,sestavy
python tools/testbot/testbot.py --only mobil-320,mobil-390,mobil-844
python tools/testbot/testbot.py --only kostky-320,kostky-360,kostky-390,kostky-430,kostky-844
python tools/testbot/testbot.py --only multiplayer --depth 4 --limit 350 --minutes 45 --seed 42
```

## Pokračování po vyčerpání limitu

Nový `findings.json` vedle názvů uchovává i identifikátory kroků. Na dokončený běh, kterému zůstaly nevyzkoušené cesty, navážeš příkazem

```sh
python tools/testbot/testbot.py --web --resume testbot-out/NAZEV_BEHU/findings.json
```

Bot načte původní seed a zkouší zbývající cesty v nových profilech. U známých cest končí posledním uloženým dotykem. Po cestě dál kontroluje dostupnost a povolené akce. Vynechaná záložka, kterou ještě ani neotevřel, se prochází běžným způsobem. Nový výstup ukládá zvlášť. Změnu verze hry ohlásí.

Výchozí limit při pokračování pokryje uloženou frontu. Čas a velikost další dávky lze změnit přes `--minutes` a `--limit`. Po dalším dosažení limitu použij výstup z poslední dávky. Pro místní verzi vynech `--web`. Ve starých hlášeních bez `pending_jobs` chybí přesné klíče a samotný popisek může patřit více tlačítkům.

## Hlášení a opakování chyby

Výsledky jsou v nové podsložce testbot-out. Soubor `report.html` otevřeš i na telefonu. Má filtr podle role i stavu, deník běžného hráče, seskupené nálezy a snímky. V `findings.json` najdeš také opakované pokusy v poli `rechecks`. Čísla případů se přidělují při zahájení, proto nemusejí být v pořadí dokončení. Soubory report.md a findings.json se průběžně obnovují. Parametrem --out můžeš zvolit novou prázdnou složku. Výchozí limit snímků je 80, mění jej --shots. Při zamrznutí nemusí být možné snímek získat.

```sh
python tools/testbot/testbot.py --web --replay testbot-out/NAZEV_BEHU/findings.json --case 7
```

Ruční opakování spouští jen jeden profil a neprovádí další automatické pokusy. Načte původní seed, režim hodin i identifikátory tlačítek. Na změnu hlavního souboru upozorní. Parametr --web používej jen pro stažení aktuální ostré verze. K přesnému opakování na starších souborech zvol místní kopii přes --root.

| Kód | Význam |
| --- | --- |
| 0 | Vybrané kontroly prošly |
| 1 | Nalezena chyba nebo selhal krok scénáře |
| 2 | Neúplný běh, chybí podklady nebo došel čas |
| 3 | Některé chování vyžaduje kontrolu |

## Kompatibilita

Stávající úloha v GitHub Actions předává pouze doménu https://posledniprezivsi.cz a nadále používá původní režim včetně kontroly překladu. Plán ani oprávnění úlohy se nemění. Pro TestBot 3 použij výše uvedené příkazy z kořene repozitáře.
