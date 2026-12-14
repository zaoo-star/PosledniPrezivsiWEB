"""Místní průchody kasinem. Bez spojení s Firebase, účtů a skutečných hráčů."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Kasino(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)

    def setUp(self):
        base.Osudy.setUp(self)
        self.page.on('console', lambda m: self.errors.append(m.text) if
                     'TypeError:' in m.text or 'ReferenceError:' in m.text else None)
        self.js("""() => {
            checkAchievements(); closeModal();
            window.btn=a=>document.querySelector('#ka-page [data-act="'+a+'"]');
            window.tap=a=>{if(!btn(a))throw Error('Chybí '+a);btn(a).click()};
            window.wager=(values=[],a='start')=>{
                const save=Math.random;
                try { Math.random=()=>values.length?values.shift():save(); tap('play-'+a); }
                finally { Math.random=save; }
            };
            window.deck=items=>{createDeck=()=>items.map(value=>({value,suit:'♠',
                score:parseInt(value)||(value==='A'?11:10)})).reverse()};
            window.saved=()=>JSON.parse(localStorage.getItem('survival_hero_save'));
            window.resume=()=>{
                tap('close');
                state.casinoRound=saved().casinoRound;
                showCasinoMain();tap('open-'+state.casinoRound.game);
            };
            window.screenKA=()=>document.getElementById('ka-page').dataset.screen;
        }""")
        self.page.wait_for_timeout(240)
        self.js("""() => {
            state.money=2000;
            state.casinoStats={totalWon:0,totalLost:0};
            state.dailyQuests.progress.gambled=0;
            showCasino();
        }""")

    def tearDown(self):
        self.assertFalse(self.errors[:2])

    def ledger(self, money, rounds, won, lost):
        self.assertEqual(self.js("""[state.money,saved().money,state.dailyQuests.progress.gambled,
                                  state.casinoStats.totalWon,state.casinoStats.totalLost]"""),
                         [money, money, rounds, won, lost])

    def test_automaty_a_dvojklik(self):
        won = 0
        for i, mult in enumerate([8,12,25,40,60,18]):
            self.js("""i=>{
                PPKasino.open('slots');const b=btn('play-start');
                wager(Array(3).fill((i+.5)/6));b.click();btn('play-start').click();
            }""", i)
            won += (mult-1)*10
            self.ledger(2000+won, i+1, won, 0)
        self.js("showSlotMachine();wager([0,0,.7]);tap('close')")
        self.page.wait_for_timeout(1280)
        self.ledger(1990+won,7,won,10)
        self.assertFalse(self.js("!!document.querySelector('#modal.show #ka-page')"))

    def test_vsechna_pole_kola(self):
        won = lost = 0
        for i, payout in enumerate([0,32,0,0,37,0,45,0,0,50,0,62]):
            angle=self.js("""i=>{showWheelOfFortune();tap('bet-25');wager([(i+.5)/12]);
                return document.querySelector('.ka-wheel>div').style.getPropertyValue('--end')}""",i)
            self.assertEqual(angle,str(-30*i-15)+'deg')
            won += max(0, payout-25)
            lost += max(0, 25-payout)
            self.ledger(2000+won-lost,i+1,won,lost)

    def test_keno(self):
        self.js("showKeno();wager()")
        self.assertEqual(self.js('state.money'),2000)
        self.js("tap('pick-1');tap('pick-15');wager(Array(10).fill(0))")
        self.assertEqual(self.page.locator('.ka-drawn,.ka-hit').count(),10)
        self.ledger(1995,1,0,5)
        self.js("showKeno();for(let i=1;i<=11;i++)tap('pick-'+i);wager(Array(10).fill(0))")
        self.assertEqual(self.page.locator('.ka-hit').count(),10)
        self.ledger(151985,2,149990,5)

    def test_tip_a_craps(self):
        self.js("showHighLowGame();wager([0,.99],'seven');showHighLowGame();wager([.99,.99],'high')")
        self.js("showHighLowGame();wager([.1,.1],'low')")
        self.ledger(2060,3,60,0)
        self.assertEqual(self.js('state.casinoStats.highLowWins'),3)
        self.js("showCraps();tap('side-dont');wager([.99,.99])")
        self.ledger(2060,4,60,0)
        self.js("showCraps();wager([.2,.2]);resume();wager([.4,.4],'roll');resume()")
        self.assertEqual(self.js('state.casinoRound.point'),4)
        self.ledger(2050,5,60,0)
        self.js("wager([.2,.2],'roll')")
        self.ledger(2070,5,70,0)
        self.js("showCraps();tap('side-dont');wager([.4,.4]);resume();wager([0,.99],'roll')")
        self.ledger(2080,6,80,0)
        self.js("showCraps();wager([0,0])")
        self.ledger(2070,7,80,10)

    def test_valka(self):
        self.js("showWarGame();tap('bet-25');wager([.5,.5]);tap('home')")
        self.assertTrue(self.js("btn('open-wheel').disabled"))
        self.js("tap('open-war');wager([],'surrender')")
        self.ledger(1987,1,0,13)
        self.js("showWarGame();wager([0,0]);resume();wager([.9,.9],'match')")
        self.ledger(1997,2,10,13)
        self.js("showWarGame();wager([0,0]);resume();wager([0,.9],'match')")
        self.ledger(1977,3,10,33)

    def test_blackjack(self):
        self.js("showBlackjack();deck(['A','K','9','3']);wager()")
        self.ledger(2030,1,30,0)
        self.js("showBlackjack();deck(['A','K','A','10']);wager()")
        self.ledger(2030,2,30,0)
        self.js("showBlackjack();deck(['5','6','10','9','K']);wager();resume();tap('play-double')")
        self.ledger(2070,3,70,0)
        self.js("showBlackjack();deck(['4','4','9','8','7','9']);wager();resume();tap('play-hit');resume()")
        self.assertFalse(self.js("!!btn('play-double')"))
        self.js("tap('play-hit')")
        self.ledger(2050,4,70,20)
        self.js("showBlackjack();deck(['A','7','9','7','K']);wager();resume();tap('play-stand')")
        self.ledger(2070,5,90,20)

    def test_nedostatek_penez(self):
        self.js("state.money=9;showSlotMachine();wager()")
        self.assertEqual(self.js("state.money"),9)
        self.js("state.money=20;showBlackjack();deck(['2','3','K','K']);wager();resume();tap('play-double')")
        self.assertEqual(self.js("[state.money,btn('play-double').disabled]"),[0,True])
        self.js("tap('play-stand')")
        self.ledger(0,1,0,20)

    def test_poker(self):
        self.js("tap('solo');tap('buy-500');soloPokerBuyIn(500);tap('home')")
        self.assertEqual(self.js("state.money"),1500)
        self.page.wait_for_function("state.soloTable.handOver || state.soloTable.toAct==='player'")
        self.assertEqual(self.js("screenKA()"),'home')
        self.js("state.soloTable=saved().soloTable;tap('solo')")
        for _ in range(12):
            self.page.wait_for_function("state.soloTable.handOver || state.soloTable.toAct==='player'")
            if self.js("state.soloTable.handOver"):
                break
            self.js("tap('soloact-call')")
        self.assertTrue(self.js("saved().soloTable.handOver"))
        self.assertEqual(self.js("((s)=>s.dealerStack+s.playerStack+(s.rakeTotal||0))(state.soloTable)"),1000)
        stack=self.js("state.soloTable.playerStack")
        self.js("tap('leave');soloPokerLeave()")
        self.assertEqual(self.js("[state.money,saved().money,!!saved().soloTable]"),[1500+stack,1500+stack,False])

    def test_poker_hodnoceni(self):
        self.assertEqual(self.js("""()=>{
            const score=t=>evaluatePokerHand(t.split(' ').map(rank=>({rank,suit:'♠'})));
            const lo=score('A 2 3 4 5'),hi=score('2 3 4 5 6');
            return [lo.rank,compareHands(hi,lo)>0,score('10 J Q K A 5 7').rank,
                renderCard(null,true).includes('cas-card')];
        }"""),[8,True,9,True])

    def test_rozmery(self):
        for w,h in [(320,568),(390,844),(667,375)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            for g in ['home','slots','blackjack','highlow','war','wheel','craps','keno','buyin']:
                self.js("""g=>g==='home'?showCasinoMain():g==='buyin'?startSoloPoker():PPKasino.open(g)""",g)
                self.page.wait_for_timeout(95)
                sizes=self.js("""()=>{
                    const s=document.querySelector('.ka-scroll'),f=document.querySelector('#ka-page footer');
                    return [screenKA(),s.scrollWidth-s.clientWidth,f.scrollWidth-f.clientWidth,
                        f.getBoundingClientRect().bottom<=innerHeight+1];
                }""")
                self.assertEqual(sizes,[g,0,0,True],(w,h,g,sizes))

    def test_sitovy_stul_lokalne(self):
        # Skutečné herní akce. Místo Firebase použijeme jediný lokální záznam.
        self.js("""() => {
            window.drawOnline=num=>{
                const name=getPlayerName(),players={};
                for(let i=0;i<num;i++){
                    let n=i?'Host '+i:name;
                    players[n]={name:n,seat:i,chips:480,currentBet:20,totalBetInHand:20,hasCards:true,status:'active'};
                }
                players['Host 1'].currentBet=40;
                _myPokerHoleCards=[{rank:'K',suit:'♣'},{rank:'Q',suit:'♠'}];
                window.testTable={id:'local',players,currentTurn:name,turnStartTime:Date.now(),smallBlind:10,bigBlind:20,
                    state:'playing',phase:'flop',dealerPos:0,currentBet:40,pot:num*20+20,communityCards:
                    [{rank:'3',suit:'♦'},{rank:'9',suit:'♥'},{rank:'A',suit:'♣'}]};
                renderPokerTable(testTable);
            };
            _currentPokerTable='local';
            firebaseDB={ref:path=>({once:async()=>({val:()=>null,exists:()=>false}),transaction:async f=>{
                if(path!=='pokerTables/local')throw Error('Neočekávaný zápis');
                testTable=f(structuredClone(testTable))||testTable;
                return {committed:true};
            }})};
            checkRoundEnd=()=>{};
        }""")
        for w,h in [(390,844),(320,568),(667,375)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            for n in (2,6):
                self.js('n=>drawOnline(n)',n)
                self.page.wait_for_timeout(120)
                self.assertEqual(self.js("""()=>{
                    const cards=[...document.querySelectorAll('.ka-live .cas-card')].map(e=>e.getBoundingClientRect());
                    const s=document.querySelector('.ka-scroll');
                    return [cards.length,document.querySelectorAll('.ka-rivals [aria-label="?"]').length,
                        cards.some((a,i)=>cards.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)),
                        s.scrollWidth-s.clientWidth];
                }"""),[2*n+3,2*(n-1),False,0])
        self.js("tap('amt-3');tap('raise')")
        self.assertEqual(self.js("[testTable.pot,testTable.currentBet,testTable.currentTurn]"),[300,180,'Host 1'])
        self.js("pokerAction('fold',0,'Host 1')")
        self.assertEqual(self.js("testTable.currentTurn"),'Host 2')
        self.js("pokerAction('allin',0,'Host 2')")
        self.assertEqual(self.js("testTable.currentTurn"),'Host 3')
        self.js("drawOnline(2);tap('call')")
        self.assertEqual(self.js("[testTable.pot,testTable.players[getPlayerName()].chips]"),[80,460])

    def test_online_vstup_a_navrat(self):
        self.js("tap('online')")
        self.assertTrue(self.js("!!btn('solo')"))
        # Aktivovat náhražku databáze jen na dobu čtení herny, nikoli pro
        # nesouvisející časovače počasí, přátel a událostí celého světa.
        result=self.js("""async()=>{
            const db=firebaseDB,mp=multiplayerEnabled;
            const t={id:'local',minBuyIn:200,smallBlind:10,bigBlind:20,maxPlayers:6,
                    players:{Host:{name:'Host',chips:300}},state:'waiting'};
            try {
                state.char.level=10;
                multiplayerEnabled=true;
                firebaseDB={ref:path=>({once:async()=>({val:()=>path==='pokerTables'?{local:t}:path==='pokerTables/local'?t:null})})};
                await showPokerLobby();
                tap('create-low');
                const createAmount=document.getElementById('ka-amount').valueAsNumber;
                await showPokerLobby();
                tap('join-0');await Promise.resolve();
                const n=document.getElementById('ka-amount');
                const initial=n.valueAsNumber;
                tap('value-0');
                const min=n.valueAsNumber;
                tap('home');await Promise.resolve();await Promise.resolve();
                tap('bot');tap('low');
                return [createAmount,initial,min,screenKA(),state.money];
            } finally { firebaseDB=db;multiplayerEnabled=mp; }
        }""")
        self.assertEqual(result,[1000,1000,200,'entry',2000])

    def test_skutecne_obnoveni_stranky(self):
        self.js("showBlackjack();deck(['5','6','10','9','K'])")
        self.page.locator('#ka-stake').fill('137')
        self.js("wager()")
        self.page.reload(timeout=30000)
        self.js("loadGame();showCasinoMain()")
        self.assertEqual(self.js("[state.money,state.casinoRound?.game,state.casinoRound?.player.length]"),
                         [1863,'blackjack',2])
        self.page.locator('.ka-resume [data-act="open-blackjack"]').tap()
        self.page.locator('[data-act="play-double"]').tap()
        self.page.reload(timeout=30000)
        self.js("loadGame();showCasinoMain()")
        self.assertEqual(self.js("[state.money,!!state.casinoRound,state.casinoStats.totalWon]"),
                         [2274,False,274])

    def test_vlastni_castky(self):
        won=0
        for i,(game,play,payout) in enumerate([
            ('slots','wager([0,0,0])',1096),
            ('wheel','wager([.1])',178),
            ('highlow',"wager([0,.99],'seven')",685),
            ('blackjack',"deck(['A','K','9','3']);wager()",342),
            ('war','wager([.99,0])',274),
            ('craps','wager([0,.99])',274),
            ('keno',"tap('pick-1');wager(Array(10).fill(0))",479)
        ]):
            with self.subTest(game=game):
                self.js('g=>PPKasino.open(g)',game)
                self.page.locator('#ka-stake').fill('137')
                self.js(play)
                won+=payout-137
                self.ledger(2000+won,i+1,won,0)

    def test_chybny_vstup_a_maximum(self):
        self.js('showSlotMachine()')
        field=self.page.locator('#ka-stake')
        for value in ('','0','-3','1.2','2e3','1abc','2001','9007199254740993'):
            field.fill(value)
            self.assertTrue(self.js("btn('play-start').disabled"))
            self.js("wager()")
        self.js("tap('maximum')")
        self.assertEqual(field.input_value(),'2000')
        self.assertEqual(self.js('state.money'),2000)
        self.js("tap('bet-25')")
        self.assertEqual(field.input_value(),'25')
        field.fill('1')
        self.js("wager([0,0,.7])")
        self.ledger(1999,1,0,1)
        self.js("showWarGame();tap('maximum');wager([0,0]);resume()")
        self.assertEqual(self.js("[state.money,state.casinoRound.stake,btn('play-match').disabled]"),[0,1999,True])
        self.assertEqual(field.count(),0)
        self.js("wager([],'surrender')")
        self.ledger(999,2,0,1001)

    def test_vlastni_vklad_a_zvyseni(self):
        self.js("tap('solo')")
        field=self.page.locator('#ka-stake')
        field.fill('49')
        self.assertTrue(self.js("btn('buy-custom').disabled"))
        field.fill('373')
        self.js("tap('buy-custom');clearTimeout(_soloTimer);_soloApplyAction('dealer','call')")
        self.assertEqual(self.js("[state.money,state.soloTable.pot,state.soloTable.playerStack]"),[1627,40,353])
        for bad in ['0','19','354','21.5']:
            field.fill(bad)
            self.assertTrue(self.js("btn('soloact-raise').disabled"))
            self.js("tap('soloact-raise')")
        field.fill('77')
        self.js("tap('soloact-raise');clearTimeout(_soloTimer)")
        self.assertEqual(self.js("((s)=>[s.pot,s.playerStreet,s.playerStack,s.lastRaise])(saved().soloTable)"),[117,97,276,77])
        self.js("_soloApplyAction('dealer','raise')")
        self.assertEqual(field.input_value(),'77')
        self.js("tap('maximum')")
        self.assertEqual(field.input_value(),'199')
        self.assertIn('276',self.page.locator('#ka-limit').inner_text())
        self.js("tap('soloact-raise');clearTimeout(_soloTimer);_soloApplyAction('dealer','call')")
        self.assertEqual(self.js("((s)=>[s.handOver,s.pot,s.playerStack+s.dealerStack+(s.rakeTotal||0)])(saved().soloTable)"),[True,0,746])

    def test_navrat_nevyrovnane_sazky(self):
        self.js('''tap('solo');tap('buy-500');clearTimeout(_soloTimer);_soloApplyAction('dealer','call');
            tap('maximum');tap('soloact-raise');clearTimeout(_soloTimer);_soloApplyAction('dealer','fold');tap('leave')''')
        self.assertEqual(self.js('[state.money,saved().money]'),[2020,2020])
