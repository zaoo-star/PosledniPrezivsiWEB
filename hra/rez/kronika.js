// Pořadí postav určuje jen pořadí nabídek. Uložená volba je vždy ID obyvatele.
// Všechny repliky včetně pouličních hlášek mají oba jazyky přímo u sebe.
window.PPKronika=(()=>{
    'use strict';
    const t=(cs,en)=>window.PP_LANG==='en'?en:cs;
    const stories=[
        {site:'trh',title:t('Poslední bedna','The last crate'),
        dilemma:t('V bedně z Maref je pod jablky pytlík osiva. Tři lidé s ním počítají.','There’s a bag of seed under the apples from Marefy. Three people are counting on it.'),
        cast:{
            ela:{
                ask:t('Proč máš pod pultem hlínu?','Why is there soil under your counter?'),
                voice:t('Půjč mi na chvíli dlaň. Vidíš ty čtyři klíčky? Z celé hrsti vzešly čtyři. Potřebuju na jaře vysít všechno, co nám zbylo.','Hold out your hand. See those four sprouts? Four out of a whole handful. Come spring I need to sow every last seed we have.'),
                probe:t('A co lidé, co mají hlad teď?','What about people who are hungry now?'),
                detail:t('Do jara vydržíme na sušených jablkách. Ota se mi směje. Jenže ten džbán na osivo je po mámě a já ho nikdy neviděla prázdný.','Dried apples will get us through. Ota laughs at me. But that seed jar was Mum’s and I’ve never seen it empty.'),
                plan:t('Schovat zrní na jarní výsev','Save the grain for spring'),
                result:t('Pod plachtou stojí zapečetěný džbán. Ela do hlíny na víčku otiskla tvoji dlaň.','A sealed jar sits under the awning. Ela pressed your handprint into the clay on the lid.'),
                win:t('Něco ti ukážu. Ten poslední klíček nakonec vyrazil taky.','Look at this. That last little seed sprouted after all.'),
                other:t('Džbán je teď prázdný. Dala jsem do něj aspoň větvičku jabloně.','The jar is empty now. I put a sprig of apple blossom in it.'),
                call:t('Už to klíčí!','It’s sprouting!'),job:t('Přebírá osivo','Sorting seed'),
                work:t('Udržíš mi plachtu? S větrem se hádám od rána.','Hold this awning for me? I’ve been arguing with the wind all morning.'),
                thanks:t('Tak. Konečně vidím na váhu.','There. I can finally see my scales.'),pay:'cloth'
            },
            otakar:{
                ask:t('Pro koho je ta třetí miska?','Who’s the third bowl for?'),
                voice:t('Pro chlapa, co každou noc spí za hospodou. Nevezme si nic zadarmo. Tak ho nechám zamést. Dneska už mu ale nemám co dát.','The man sleeping behind my pub. He won’t take charity, so I let him sweep up. Tonight I’ve nothing to give him.'),
                probe:t('Kolik vás nakrmí jeden pytlík?','How many mouths can one bag feed?'),
                detail:t('Samotnej sotva tři. Ale když nechám zrní nabobtnat a přidám řepu, bude polívka pro celý podloubí.','Three, if that. But let the grain swell, throw in a beet and there’s soup for everyone under the arches.'),
                plan:t('Uvařit večeři pro celé podloubí','Cook supper for everyone under the arches'),
                result:t('Mezi stánky stojí dlouhý stůl. Muž s koštětem dolévá posledním příchozím polévku.','A long table runs between the stalls. The man with the broom serves soup to the latecomers.'),
                win:t('Ten můj metař dělá lepší polívku než já. Zítra mu půjčím i zástěru.','My sweeper makes better soup than I do. Tomorrow he gets the apron too.'),
                other:t('Misku jsem dal stranou. Zítra zkusím sehnat pár brambor.','I put his bowl aside. Tomorrow I’ll try to get a few potatoes.'),
                call:t('Zbylo i na tebe!','Saved you a bowl!'),job:t('Rozlévá polévku','Serving soup'),
                work:t('Zamícháš mi to ode dna? Potřebuju si na chvíli sednout.','Stir it right down to the bottom, will you? I need a minute off my feet.'),
                thanks:t('Nic se nepřichytilo. Nechceš tu zůstat?','Didn’t catch once. Want a permanent job?'),pay:'wood'
            },
            sara:{
                ask:t('Proč je na bedně tvoje adresa?','Why is your address on that crate?'),
                voice:t('Protože nám ji půjčili. V Marefách už třetí týden čekají na osivo zpátky. A já jim třetí týden vozím prázdný košík.','Because they lent it to us. Marefy has been waiting three weeks for the seed back. For three weeks I’ve taken them an empty basket.'),
                probe:t('Kdo ti to podepsal?','Who signed for it?'),
                detail:t('Táta. Vidíš tu kaňku? Vždycky se mu třásla ruka. Jestli to teď nevrátíme, na podzim nám nikdo nic nesvěří.','Dad. See the ink blot? His hand always shook. If we don’t return it now nobody will trust us with anything this autumn.'),
                plan:t('Vrátit zápůjčku do Maref','Repay the loan to Marefy'),
                result:t('Z Maref přišel košík s modrou stuhou. Pod ní je na dva kusy roztržený dlužní úpis.','A basket arrives from Marefy tied with blue ribbon. Under it lies a promissory note torn in half.'),
                win:t('Táta by ti potřásl rukou. A oběma by vám na ní zůstal inkoust.','Dad would’ve shaken your hand. You’d both have ink on your fingers.'),
                other:t('Dneska nesu do Maref omluvu. Nechtěj vědět, kolikrát jsem ji přepisovala.','I’m taking an apology to Marefy. Don’t ask how many times I rewrote it.'),
                call:t('Z Maref děkují!','Thanks from Marefy!'),job:t('Přebírá poštu z Maref','Collecting mail from Marefy'),
                work:t('Rozdělíš mi dopisy podle ulic? Ty s otiskem boty jsou všechny na nádraží.','Sort the letters by street? Anything with a boot print goes to the station.'),
                thanks:t('Konečně se dá ta brašna zavřít.','I can finally buckle this bag.'),pay:'leather'
            }
        }},
        {site:'zamek',title:t('Za pět dvanáct','Five to midnight'),
        dilemma:t('Zámecké hodiny mají v sobě jedinou pružinu, která ve městě ještě funguje.','The castle clock holds the town’s last working spring.'),
        cast:{
            jan:{
                ask:t('Proč máš na dlani puchýře?','What happened to your hands?'),
                voice:t('Zvoním ručně. I ve tři ráno. Když hlídce na druhým břehu neodpovím, myslí si, že se sem něco dostalo.','I ring the bell by hand. Even at three in the morning. If I don’t answer the watch across the river they think something got in.'),
                probe:t('Proč nejdou hodiny natáhnout?','Why can’t you wind the clock?'),
                detail:t('Pružina je celá. Stačí ji vrátit do stroje. Jenže Urban ji zamkl a klíč svěřil zámečníkovi. To mi udělali schválně.','The spring is fine. It just needs putting back. But Urban locked it away and gave the key to the locksmith. They did it on purpose.'),
                plan:t('Znovu spustit věžní hodiny','Restart the tower clock'),
                result:t('Ručička se poprvé po letech pohnula. Odpověď od řeky přijde dřív, než dozní zvon.','The hand moves for the first time in years. A reply comes from the river before the last chime fades.'),
                win:t('Včera jsem celou hodinu spal. Jen tak na lavičce. To byl luxus.','Yesterday I slept for a whole hour. Right there on a bench. Sheer luxury.'),
                other:t('Pořídil jsem si na ten provaz rukavice. Jestli je propálím, zašiju je.','Got gloves for the rope. If they wear through, I’ll stitch them up.'),
                call:t('Už jdou přesně!','Right on time!'),job:t('Kontroluje čas','Checking the time'),
                work:t('Pohlídáš vchod, než si vyzuju botu? Od mostu jdu s kamínkem pod patou.','Watch the gate while I take my boot off? I’ve had a pebble under my heel since the bridge.'),
                thanks:t('Takovej malej hajzl a tolik trápení.','All that trouble from one little pebble.'),pay:'leather'
            },
            urban:{
                ask:t('Co je v těch složených novinách?','What’s inside that newspaper?'),
                voice:t('Jména. Jedenáct sousedů se nám loni nevrátilo. Jen jednou za rok bych chtěl, aby za každého z nich zazněl zvon sám.','Names. Eleven neighbours never came home last year. Just once a year I’d like the bell to toll for each of them on its own.'),
                probe:t('Proč nezazvoníš sám?','Why not ring it yourself?'),
                detail:t('Protože u posledního jména mi vždycky dojde síla. Je tam moje žena. Pružina do zvonkohry by tu práci zvládla.','Because my hands give out at the last name. It’s my wife’s. A spring in the chime box could do it for me.'),
                plan:t('Rozeznít zvonkohru za pohřešované','Set the chimes to honour the missing'),
                result:t('Nad nádvořím se rozlehne jedenáct tónů. Během posledního nechá Urban vrata kostela dokořán.','Eleven notes drift over the courtyard. On the last one Urban throws the church doors wide.'),
                win:t('Dneska jsem její jméno dočetl nahlas. Poprvé.','I read her name out loud today. First time.'),
                other:t('Lístek mám pořád u sebe. Po večerech jim ta jména čtu.','I still carry the list. I read the names to them at dusk.'),
                call:t('Slyšíš ty zvony?','Hear the bells?'),job:t('Čte jména pohřešovaných','Reading the names of the missing'),
                work:t('Podržíš mi žebřík? Vlaštovka se nad vraty zamotala do nitě.','Steady this ladder? A swallow got tangled in thread above the door.'),
                thanks:t('Podívej, už je s ostatními.','Look, she’s back with the others.'),pay:'cloth'
            },
            vitek:{
                ask:t('Co to v kapse tak cinká?','What’s jingling in your pocket?'),
                voice:t('Klíč k hodinám. Urban mi ho svěřil, ale dole v krytu jsou dveře, co se za tebou zabouchnou. Zevnitř nejdou otevřít.','The clock key. Urban left it with me. But down in the shelter there’s a door that slams shut behind you. You can’t open it from inside.'),
                probe:t('Jak souvisí dveře s hodinami?','What’s a door got to do with a clock?'),
                detail:t('Pružina by tu západku udržela nahoře. Minule jsem tam seděl dva dny, než mě Jan uslyšel klepat. Dva dny ve tmě.','The spring would hold the latch up. Last time I sat in there for two days before Jan heard me knocking. Two days in the dark.'),
                plan:t('Zajistit dveře zámeckého krytu','Make the castle shelter safe'),
                result:t('Na spodních dveřích je křídou napsáno „Zkus to“. Poprvé je otevřeš zevnitř dvěma prsty.','Someone chalked “Try it” on the cellar door. For once, it opens from inside with two fingers.'),
                win:t('Zkusil jsem to dvacetkrát. A dneska tam poprvé v klidu přespím.','Tried it twenty times. Tonight I’ll finally sleep down there in peace.'),
                other:t('Do sklepa chodíme po dvou. Jeden drží dveře, druhej si pospíší.','We go down in pairs now. One holds the door, the other moves fast.'),
                call:t('Už se nezaseknou!','No more jams!'),job:t('Zkouší dveře krytu','Testing the shelter door'),
                work:t('Udělej mi otisk toho klíče do vosku. Mně se po noční klepou ruce.','Press that key into the wax for me. My hands are shaking after the night shift.'),
                thanks:t('I poslední zoubek je tam vidět.','I can see the very last notch.'),pay:'metal'
            }
        }},
        {site:'park',title:t('Co rozkvete za zdí','What blooms behind the wall'),
        dilemma:t('Ve stínu zámecké zdi zbývá poslední záhon, na který dosáhne voda.','Only one bed in the shade of the castle wall is still within reach of the water.'),
        cast:{
            karla:{
                ask:t('Proč počítáš ty bílé květy?','Why count the white blossoms?'),
                voice:t('Mámina hrušeň mi letos dala jediný zdravý roub. Potřebuje vlhko. A Boris si zrovna na ten kousek země nastěhoval úly.','Mum’s pear tree gave me one healthy graft this year. It needs damp soil. Now Boris has put his hives on that very patch.'),
                probe:t('Stojí jeden strom za hádku?','Is one tree worth a fight?'),
                detail:t('Z týhle odrůdy jsme dělávali křížaly na celou zimu. Zkus jednu. Poslední. Dala jsem ji do kapsy, než jsem šla z domu.','We dried those pears for winter. Try one. The last slice. I slipped it in my pocket before I left the house.'),
                plan:t('Zachránit starou odrůdu hrušek','Save the old pear variety'),
                result:t('U zdi přibyl kolík s malým stromkem. Na mosazné cedulce stojí jediné slovo. Marie.','A small tree stands against a stake by the wall. Its brass tag bears a single word. Marie.'),
                win:t('Ještě tu budu muset pár let vydržet. Někdo ti přece musí dát tu první hrušku.','I’ll have to stick around a few more years. Somebody has to give you that first pear.'),
                other:t('Roub jsem dala do hrnku na okno. Třeba mi tam ještě chvilku vydrží.','I put the graft in a mug on my windowsill. Maybe it’ll last a little longer.'),
                call:t('Má první lístek!','Its first leaf!'),job:t('Vyvazuje hrušeň','Tying up the pear sapling'),
                work:t('Vytáhneš mi z hlíny ty provázky? Loni tu rostly fazole.','Pull those strings out of the soil for me? Last year this bed was all beans.'),
                thanks:t('Na jaře už mi je rýč nezamotá.','My spade won’t snag on those come spring.'),pay:'herbs'
            },
            boris:{
                ask:t('Proč máš včely až ve městě?','Why bring the bees into town?'),
                voice:t('Pole jsou po posledním dešti žlutá od prachu. Zbylo mi jediné včelstvo. Do večera mu musím najít místo.','The fields are yellow with dust after the last rain. I’ve one colony left. I need a place for it by nightfall.'),
                probe:t('Co potřebují zrovna tady?','Why this particular spot?'),
                detail:t('Za zdí nefouká. Zaseju jim svazenku a na jaře ti opylují celou zahradu. Jen s úlem nesmím pořád sem a tam.','No wind behind the wall. I’ll sow bee forage and come spring they’ll pollinate the whole garden. I can’t keep moving the hive.'),
                plan:t('Nechat v zahradě úl a květnatý pás','Keep a hive and wildflowers here'),
                result:t('Ve zdi přibyla žlutá letová šipka. Mezi ní a úlem visí ve vzduchu stříbrná nit včel.','A yellow arrow marks the wall. A silver thread of bees hangs between it and the hive.'),
                win:t('Už nosí pyl. Vypadají, jako by měly na každé noze malou žlutou botu.','They’re bringing in pollen. Looks like they’ve got tiny yellow boots on.'),
                other:t('Vrátil jsem úl za řeku. Vždycky když zafouká, musím přidržet víko.','I took the hive back across the river. Every gust of wind has me holding the lid down.'),
                call:t('Už nosí pyl!','They found pollen!'),job:t('Pozoruje včely','Watching the bees'),
                work:t('Počítej včely, které se vrátí s pylem, než dopíšu štítek.','Count the bees coming back with pollen while I finish this label.'),
                thanks:t('O dvě víc než minule. To rád slyším.','Two more than last time. Glad to hear it.'),pay:'wood'
            },
            milena:{
                ask:t('Ty tu taky něco pěstuješ?','Are you growing something too?'),
                voice:t('Mám v kapse sedm sazenic měsíčku a v ordinaci sedm prázdných truhlíků. Všechno mi tam uschlo.','Seven marigold seedlings in my pocket and seven empty boxes at the clinic. Everything dried out.'),
                probe:t('Pro koho jsou ty květy?','Who are the flowers for?'),
                detail:t('Pro lidi z lůžek u zdi. Měsíce neviděli ven. Záhon by měli na očích a já bych měla důvod je vytáhnout na slunko.','The patients along the wall. They haven’t been out in months. They could see this bed and I’d have a reason to get them into the sun.'),
                plan:t('Založit zahrádku pro pacienty','Make a garden for the patients'),
                result:t('Kolem sedmi měsíčků stojí židle z čekárny. Z ordinace sem vede vyšlapaná pěšina.','Waiting room chairs surround seven marigolds. A new footpath leads here from the clinic.'),
                win:t('Dva pacienti se dneska pohádali o konev. Před týdnem jim bylo jedno úplně všechno.','Two patients quarrelled over the watering can today. A week ago they didn’t care about a thing.'),
                other:t('Na parapet jsem aspoň nakreslila žluté květy. Truhlíky zatím počkají.','I painted yellow flowers on the sill instead. The window boxes can wait.'),
                call:t('Už chodí ven!','They’re out walking!'),job:t('Věnuje se pacientům','Visiting patients'),
                work:t('Přečteš pánovi u okna kousek novin? Klidně i starých, hlavně sport.','Read the man by the window a bit of the paper? Any year will do. Just make it the sports page.'),
                thanks:t('Tak hlasitě se tu ještě nikdo nesmál.','Nobody’s ever laughed that loud in here.'),pay:'herbs'
            }
        }},
        {site:'vlak',title:t('Cestující bez jména','The nameless passenger'),
        dilemma:t('V nádražní knize někdo přeškrtl jméno ženy, kterou už léta hledá její bratr.','Someone crossed a woman’s name out of the station ledger. Her brother has been searching for her for years.'),
        cast:{
            zora:{
                ask:t('Proč zavíráš knihu přede mnou?','Why shut the ledger on me?'),
                voice:t('Je tu poslední podpis mojí kamarádky. Bratr se mi po ní ptá každou neděli. Ani neví, že se dostala až sem.','It’s the last signature I have from my friend. Her brother asks every Sunday. He doesn’t even know she made it here.'),
                probe:t('Co bys mu vlastně řekla?','What would you actually tell him?'),
                detail:t('Jenom že přežila přechod. Kde spí, to nevím. Taky jsem kdysi čekala na někoho, kdo nepřijel.','Only that she survived the crossing. I don’t know where she sleeps. I once waited for someone who never came, too.'),
                plan:t('Potvrdit bratrovi, že dorazila','Tell her brother she arrived'),
                result:t('Na peróně sedí muž s lístkem od Zory. Po chvíli složí fotografie do kapsy a odejde.','A man sits on the platform with a note from Zora. After a while he pockets his photographs and leaves.'),
                win:t('Nedělní odpoledne mám teď volné. Je to zvláštní pocit.','I’ve got my Sunday afternoons back. Feels strange.'),
                other:t('Až přijde zase v neděli, aspoň mu uvařím kafe.','When he comes back on Sunday I’ll make him some coffee.'),
                call:t('Už to ví.','He knows now.'),job:t('Vyřizuje dotazy rodin','Answering families’ questions'),
                work:t('Podržíš mi druhý konec jízdního řádu? Z druhé strany píšeme vzkazy pro příchozí.','Hold the other end of the timetable? We write messages on the back for new arrivals.'),
                thanks:t('Teď se tam vejde ještě celý jeden řádek.','Now we can fit another whole line.'),pay:'scrap'
            },
            lea:{
                ask:t('Proč u sebe nosíš prázdný klíčový štítek?','Why carry a blank key tag?'),
                voice:t('Patřil k pokoji sedm. Poslední hostka mě prosila, ať po ní nikde nezůstane jméno. Přeškrtla jsem ho i na nádraží.','Room seven. The last guest begged me to leave no trace of her name. I crossed it out at the station too.'),
                probe:t('Řekla ti, před kým utíká?','Did she say who she was running from?'),
                detail:t('Ne. A není to podmínka, abych někomu věřila. Ta stránka v knize je proti světlu pořád čitelná.','No. I don’t need her reasons to believe her. Hold that page up to the light and you can still read it.'),
                plan:t('Odstranit záznam a zachovat tajemství','Remove the entry and keep her secret'),
                result:t('Na místě jména zbývá úzká mezera. Pod sklem přepážky leží prázdný štítek od sedmičky.','A narrow slit is all that remains of the name. A blank key tag lies under the glass at the ticket window.'),
                win:t('Poprvé za dlouhou dobu dokážu hostům slíbit, že tady mají klid.','For once I can promise my guests peace and quiet.'),
                other:t('Klíč od sedmičky už nevydávám. Některé pokoje je lepší nechat prázdné.','I don’t hand out the key to seven any more. Some rooms are better left empty.'),
                call:t('Je v bezpečí.','She’s safe.'),job:t('Chrání soukromí hostů','Checking guest records'),
                work:t('Zkus mi podle zvuku najít klíč od komory. Jediný má prasklý kroužek.','Find the storeroom key by ear for me. It’s the only one with a cracked ring.'),
                thanks:t('Přesně ten. Ještě že nebydlíš nad mojí hlavou.','That’s the one. Good thing you don’t have the room over my head.'),pay:'cloth'
            },
            rosa:{
                ask:t('Proč je tahle karta přeložená?','Why is this card folded?'),
                voice:t('Ta žena mi ji vrátila s adresou uvnitř. Od té doby leží v balíčku lícem dolů. Pořád nevím, jestli jí napsat.','She gave it back with an address inside. It’s been face down in my deck ever since. I still don’t know whether to write to her.'),
                probe:t('A co kdyby se rozhodla sama?','What if she gets to decide?'),
                detail:t('Přesně to stálo na rubu. Pošli mi dopis, až mě někdo bude hledat. Adresu znát nemusíš. Obálku zalepím sama.','That’s what it says on the back. Send me a letter if anyone comes looking. You don’t need the address. I’ll seal the envelope myself.'),
                plan:t('Poslat jí dopis bez prozrazení adresy','Send her a letter without sharing the address'),
                result:t('Zora předá zalepenou obálku pošťačce. Na spodní straně přepážky je křídou nakreslená malá karta.','Zora passes a sealed envelope to the courier. A tiny playing card is chalked under the ticket counter.'),
                win:t('Přišlo mi zpátky srdcové eso. Jestli je to odpověď? Pro mě ano.','I got the ace of hearts back. Is that an answer? It is to me.'),
                other:t('Kartu jsem založila zpátky. Některé otázky musí počkat.','I put the card back. Some questions have to wait.'),
                call:t('Přišlo mi eso!','I got an ace!'),job:t('Čeká na psaní','Waiting for a letter'),
                work:t('Promícháš mi karty? Když to dělám sama, vím přesně, kde je spodek.','Shuffle for me? When I do it, I always know what’s on the bottom.'),
                thanks:t('Vida. Tuhle jsem nahoře nečekala.','Well. That’s not the card I expected on top.'),pay:'herbs'
            }
        }},
        {site:'kasna',title:t('Až se zvedne vítr','When the wind picks up'),
        dilemma:t('Mlýn utáhne přes noc jediný okruh. U kašny se rozhodne, kam poteče proud.','The mill can power just one circuit overnight. Choose where to send the power at the fountain.'),
        cast:{
            rada:{
                ask:t('Proč kašna po setmění ztichne?','Why does the fountain go quiet at dusk?'),
                voice:t('Na noc vypnou čerpadlo. Voda pod náměstím pak stoupá a já ráno vylévám boty. Jednou nám to vyplaví dílnu.','They turn the pump off at night. Water rises under the square and I empty my boots every morning. One day it’ll flood the workshop.'),
                probe:t('Jak vysoko už voda byla?','How high has the water been?'),
                detail:t('Vidíš tu rezavou čáru na vratech? Tam měla malá ségra před válkou značku, jak vyrostla. Do pasu dospělýmu.','See the rust line on the door? That’s where we marked my little sister’s height before the war. Waist high on a grown-up.'),
                plan:t('Nechat čerpadlo běžet i v noci','Run the pump through the night'),
                result:t('Pod dlažbou zaburácí voda. U dílny zůstaly na slunci dva páry konečně suchých bot.','Water rumbles under the paving stones. Two pairs of boots sit in the sun by the workshop, finally dry.'),
                win:t('Dneska jsem na podlaze našla tátovy kombinačky. Rok jsem na nich stála po kotníky ve vodě.','Found Dad’s pliers on the floor today. I’d stood on them in ankle-deep water for a year.'),
                other:t('Ponky už máme na cihlách. Zvykám si pracovat ve stoje.','The benches are up on bricks now. Getting used to working on my feet.'),
                call:t('Dílna je suchá!','The shop’s dry!'),job:t('Měří hladinu vody','Measuring the water level'),
                work:t('Posviť mi na tu stupnici. Přes umaštěné brýle vidím všechno dvakrát.','Shine a light on the dial. I see double through these greasy goggles.'),
                thanks:t('Tak přece jen šestka. Díky.','So it was a six. Thanks.'),pay:'metal'
            },
            kuba:{
                ask:t('Co hledáš v té mokré brašně?','What’s in the wet bag?'),
                voice:t('Odrazky na most. Včera šel přes Litavu kluk s vozíkem a ve tmě sjel z prken. Vozík je ještě dole.','Reflectors for the bridge. A lad took a cart over the Litava in the dark yesterday and went off the edge. The cart’s still down there.'),
                probe:t('Kluk je v pořádku?','Is the lad all right?'),
                detail:t('Jo. Vytáhl jsem ho za popruh. Teď sedí na břehu a čeká, až mu někdo rozsvítí cestu domů.','Yes. I pulled him out by the strap. Now he sits on the bank waiting for someone to light the way home.'),
                plan:t('Rozsvítit přechod přes Litavu','Light the crossing over the Litava'),
                result:t('Od kašny k řece vede řada rozsvícených luceren. Kluk z druhého břehu přijde sám vrátit vypůjčený kabát.','Lanterns light the way to the river. The boy from the far bank comes back on his own to return a borrowed coat.'),
                win:t('Ten kluk teď vodí přes most ostatní. A vozík jsme včera vylovili.','That lad walks other people across now. We fished out his cart yesterday.'),
                other:t('Postavil jsem před most lavičku. Ve dvou se i potmě jde líp.','I put a bench by the bridge. It’s easier crossing in pairs after dark.'),
                call:t('Až na druhý břeh!','All the way across!'),job:t('Kontroluje lucerny','Checking the lanterns'),
                work:t('Pomůžeš mi s tou cedulí? Jeden konec na zábradlí, druhej mi podej.','Help me with this sign? Rest one end on the railing and pass me the other.'),
                thanks:t('Aspoň už nebude ukazovat přímo do řeky.','At least it won’t point straight into the river now.'),pay:'wood'
            },
            tibor:{
                ask:t('Co to z toho rádia praská?','What’s that crackle on the radio?'),
                voice:t('Někdo se každý večer hlásí z kopce nad Slavkovem. Jakmile chci odpovědět, spadne proud. Potřebuju vysílat celou noc.','Someone calls every evening from the hill above Slavkov. Every time I try to answer the power cuts out. I need a full night on air.'),
                probe:t('Rozuměl jsi aspoň jednomu slovu?','Did you catch a single word?'),
                detail:t('Mlýn. A potom moje jméno. Před třemi zimami od nás odešla dcera. Nikdo jiný tomu tady neříká starej mlýn.','Mill. And then my name. My daughter left three winters ago. Nobody else calls this place the old mill.'),
                plan:t('Pustit proud do vysílačky','Power the radio'),
                result:t('Z reproduktoru nad kašnou se po dlouhém šumu ozve ženský hlas. „Tati, slyšíš mě?“','After a long hiss a woman’s voice comes over the speaker above the fountain. “Dad, can you hear me?”'),
                win:t('Hodinu jsme spolu mluvili o tom, čím topí. Na nic důležitějšího jsem si nevzpomněl.','We spent an hour talking about what she burns for heat. I couldn’t think of anything more important.'),
                other:t('Každý večer si k rádiu stejně sednu. Co kdyby náhodou.','I sit by the radio every evening anyway. Just in case.'),
                call:t('Ozvala se!','She called back!'),job:t('Ladí vzdálenou stanici','Tuning the receiver'),
                work:t('Přidrž chvilku tu tužku na mapě, než ji zatížím. Vítr mi odnesl už dvě.','Hold the pencil on the map till I weigh it down. The wind’s taken two already.'),
                thanks:t('Tak. Konečně vím, kterým směrem leží ten kopec.','There. Now I know which way that hill lies.'),pay:'scrap'
            }
        }}
    ];
    // Po uzavření sporu může vítěz pomoci jednomu ze zbývajících dvou.
    // Pozornost je součást příběhu a nezabírá místo v inventáři.
    const after={
        ela:[t('Zbytek hlíny ze skleníku','A little greenhouse soil'),
            t('Tohle voní jako doma. Pár zrnek se mi zašilo do švu zástěry. Třeba z nich ještě něco bude.','Smells like home. A few grains got caught in the seam of my apron. Maybe they’ll grow after all.')],
        sara:[t('Písemná záruka za dluh','A written guarantee for the debt'),
            t('I s podpisem? Tak tu omluvu přece jen nemusím do Maref nést sama.','Signed and everything? I guess I won’t have to face Marefy alone.')],
        otakar:[t('Svazek sušených hub','A string of dried mushrooms'),
            t('Houbovka! Tu měl náš metař jako malej nejradši. Na, ochutnej první.','Mushroom soup! Our sweeper loved that as a boy. Here, have the first taste.')],
        jan:[t('Kožené chrániče na dlaně','Leather palm guards'),
            t('Pasujou. Dneska poprvé zazvoním, aniž bych u toho zatínal zuby.','Perfect fit. Tonight I can ring the bell without gritting my teeth.')],
        urban:[t('Jedenáct malých svíček','Eleven little candles'),
            t('Jedenáct. Ani jednu jsem ti nemusel připomínat. Zůstaneš tu, než dohoří ta poslední?','Eleven. You remembered every one. Stay with me till the last one goes out?')],
        vitek:[t('Dubový klín pod dveře','An oak doorstop'),
            t('Já si nad tím lámu hlavu půl roku. A ty mi přineseš řešení v kapse.','Six months trying to solve this and you walk in with the answer in your pocket.')],
        karla:[t('Hliněný květináč','A clay pot'),
            t('Taková nádhera na jeden malý roub. Dám ho k oknu, ať tě může vyhlížet.','All that room for one tiny graft. I’ll put it by the window so it can watch for you.')],
        boris:[t('Plátno na zakrytí úlu','Canvas to cover the hive'),
            t('Víš, že i včely poznají, když se o ně někdo stará? Poslechni si je teď.','Bees know when someone cares for them, you know. Just listen to them now.')],
        milena:[t('Starý obrázkový herbář','An illustrated book of wildflowers'),
            t('Už se o něj na pokoji přetahují. Na jedné stránce někdo kdysi vylisoval měsíček.','They’re already fighting over it on the ward. Someone pressed a marigold between the pages long ago.')],
        zora:[t('Plechová konvice na kávu','A tin coffee pot'),
            t('V neděli přines hrnek. Místo na peróně se pro tebe najde.','Bring a cup on Sunday. We’ll make room on the platform.')],
        lea:[t('Sada nečíslovaných klíčů','A set of unnumbered keys'),
            t('Nikdo z nich nevyčte číslo pokoje. Takhle se dá zase někomu otevřít.','Nobody can read a room number off these. Maybe I can open my doors again.')],
        rosa:[t('Čistá karta do balíčku','A blank card for the deck'),
            t('Na tuhle nic nenapíšu. Až přijde čas, vyplní si ji sama.','I’ll leave this one blank. When it’s time she’ll fill it in herself.')],
        rada:[t('Pár vysokých holínek','A pair of tall rubber boots'),
            t('Obě na správnou nohu a ani jedna neteče. Takový štěstí už jsem dlouho neměla.','A left and a right, and neither leaks. Best luck I’ve had in ages.')],
        kuba:[t('Plechové odrazky','Tin reflectors'),
            t('Koukej na most. Stačí měsíc mezi mraky a každý prkno je vidět.','Look at the bridge. One sliver of moon and you can see every board.')],
        tibor:[t('Volný lístek na příští karavanu','A seat on the next caravan'),
            t('Do Slavkova? Tolik let čekám na její hlas. Možná už je čas, aby slyšela ona ten můj.','To Slavkov? I’ve waited years to hear her voice. Maybe it’s time she heard mine.')]
    };
    for(const s of stories)for(const [id,c] of Object.entries(s.cast)){
        [c.token,c.reply]=after[id];
    }
    return stories;
})();
