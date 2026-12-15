"""Průchod osobními příběhy na lokálním klientovi, bez sítě a účtu."""
from datetime import datetime
import os
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"


class Osudy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        c = self.browser.new_context(
            offline=True, service_workers="block", locale="cs-CZ", timezone_id="Europe/Prague",
            viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
        )
        self.addCleanup(c.close)
        prefix = HRA.as_uri() + "/"
        c.route("**/*", lambda r: r.continue_() if r.request.method == 'GET' and
                r.request.url.startswith(prefix) else r.abort())
        c.route_web_socket("**/*", lambda ws: ws.close())
        self.page = p = c.new_page()
        self.errors = []
        p.on("pageerror", lambda e: self.errors.append(e.stack))
        p.set_default_timeout(6000)
        p.goto((HRA / 'index.html').as_uri(), timeout=30000)
        p.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T11:00:00+01:00'))
        self.js = p.evaluate
        self.js("""() => {
            Object.assign(state.char,{name:'Hráč',gender:'male',classId:'survivor'});
            Object.assign(state,{money:2000,confirmed:true, starterToolChosen:true,activeTab:'map'});
            state.guide={enabled:false,done:{}};
            state.time.hours=11;
            state.inv=['water','food'].map(id=>({...ITEMS.find(i=>i.id===id),count:100}));
            Object.assign(state.resources,{metal:100,cloth:100,herbs:100,scrap:100});
            state.npcRelations={grandma_marta:{trust:60,visitCount:2,gifts:1,talkedTopics:['old']}};
            window.at = id => {
                const loc=PPVztahy.spot(PPVztahy.find(id));
                state.world.currentLocation=loc;
                if(!state.world.visitedLocations.includes(loc)) state.world.visitedLocations.push(loc);
            };
            window.choose = (key,id='grandma_marta')=>{
                const choice=PPDohody.options(id).find(c=>c.key===key);
                if(!choice || choice.lock) throw Error(id+' / '+key+' / '+choice?.lock);
                const result=PPDohody.execute(id,choice);
                if(!result) throw Error(id+' / '+key+' / akce neproběhla');
                return result;
            };
            at('grandma_marta');
            renderGame();closeModal();
        }""")

    def tearDown(self):
        self.assertFalse(self.errors)

    def click(self, css):
        self.page.locator(css).click()

    def test_mobile(self):
        self.js("showNPCDetail('grandma_marta')")
        self.click('[data-life=featured]')
        self.click('.li-detail')
        self.click('[data-choice=supply]')
        self.assertEqual(self.js('state.resources.herbs'), 100)
        self.click('.sk-back')
        self.click('[data-choice=supply]')
        self.js("""() => {const b=document.querySelector('[data-life=confirm]');b.click();b.click()}""")
        self.assertEqual(self.js("state.resources.herbs"),97)
        self.assertEqual(self.js("PPVztahy.trust('grandma_marta')"),72)
        self.click('.sk-main')
        self.click('[data-choice=letter]')
        self.click('[data-life=confirm]')
        self.js("at('doc_harris');showNPCDetail('doc_harris')")
        self.click('[data-life=featured]')
        self.click('[data-choice=deliver-grandma_marta]')
        self.click('[data-life=confirm]')
        self.assertIn('Pár hodin spánku',self.page.locator('.li-speech').inner_text())
        self.js("at('grandma_marta');showNPCDetail('grandma_marta')")
        self.click('[data-life=featured]')
        self.click('[data-choice=return]')
        self.click('[data-life=confirm]')
        self.assertIn('Všichni tři chodí?',self.page.locator('.li-speech').inner_text())
        self.click('.sk-back')
        self.click('[data-life=journal]')
        self.assertIn('Uzavřený příběh',self.page.locator('.sk-screen').inner_text())
        self.assertEqual(self.js("state.npcRelations.grandma_marta.talkedTopics"),['old'])
        for w,h in [(320,568),(360,720),(844,390),(1024,768)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            overflow=self.js("""() => {
                const errors=[];
                for (const id of ['grandma_marta','mysterious_woman','engineer_klara','cartographer_ludvik']) {
                    at(id);
                    for (const screen of ['profile','story','help','shop','finance','journal','gifts']) {
                        if(screen==='profile') showNPCDetail(id);
                        else if(screen==='gifts') giveGiftToNPC(id);
                        else PPLide.show(id,screen);
                        const el=document.querySelector('.sk-screen');
                        if(!el || [...el.querySelectorAll('.sk-panel,.sk-body,.sk-btn,.sk-hero')].some(b=>b.scrollWidth>b.clientWidth+3)) errors.push([id,screen]);
                    }
                }
                return errors;
            }""")
            self.assertEqual(overflow,[],str(w))

    def test_tip(self):
        p = self.page
        self.js("""() => {
            state.resources.scrap=2;
            at('brewer_honza'); renderGame(); checkAchievements(); showNPCDetail('brewer_honza');
        }""")
        self.click('[data-life=help]')
        self.click('[data-choice=info]')
        self.js("""() => {
            const random=Math.random;
            try {Math.random=()=>0;document.querySelector('[data-life=confirm]').click();}
            finally {Math.random=random;}
        }""")
        self.assertIn('generátor',p.locator('.li-speech').inner_text())
        self.assertEqual(p.locator('.sk-screen').inner_text().lower().count('generátor'),1)
        self.assertIn('Mechanik Pepa',p.locator('.li-destination').inner_text())
        self.assertIn('Vrakoviště',p.locator('.li-destination').inner_text())
        self.assertIn('4 kusy šrotu',p.locator('.li-stock').inner_text())
        self.assertIn('Chybí 2',p.locator('.li-stock').inner_text())
        self.assertIn('Tři vteřiny ticha',p.locator('.li-step').inner_text())
        self.assertEqual(p.locator('.li-owner').inner_text(),'Pivovarník Honza')
        self.assertEqual(p.locator('.li-outcome span').inner_text(),'Sympatie +1')
        self.assertEqual(p.locator('.sk-main').get_attribute('data-plate'),'ok')
        self.assertEqual(p.locator('.sk-back').get_attribute('data-plate'),'back')
        self.assertEqual(self.js("""[PPVztahy.stats('brewer_honza').like,PPVztahy.stats('mechanic_pepa').like,
            state.resources.scrap,!!PPVztahy.life('mechanic_pepa').promise,!!PPVztahy.life('mechanic_pepa').done]"""),
            [1,0,2,False,False])
        for w,h in [(320,568),(375,667),(667,375),(844,390),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            self.assertTrue(self.js("""() => {
                const rect=s=>document.querySelector(s).getBoundingClientRect();
                const d=rect('.li-destination'), face=rect('.li-destination .sk-face');
                return rect('#sk-name').top>=rect('.sk-x').bottom && d.height>=face.height &&
                    d.bottom<=rect('.li-step').top &&
                    [...document.querySelectorAll('.sk-panel,.sk-body,.sk-btn,.li-stock,.li-destination')]
                       .every(b=>b.scrollWidth<=b.clientWidth+1);
            }"""),str(w))
        travel='[state.world.currentLocation,state.world.traveling,state.world.visitedLocations]'
        before=self.js(travel)
        self.click('[data-locate=mechanic_pepa]')
        p.locator('.li-map-pin').wait_for()
        self.assertIn('Vrakoviště',p.locator('.li-map-pin').inner_text())
        self.assertEqual(self.js(travel),before)
        self.click('.li-map-pin button')
        self.assertEqual(p.locator('.li-map-pin').count(),0)
        self.js('state.resources.scrap=7;showNPCRelations()')
        self.click('.li-tips summary')
        self.click('.li-tips .sk-contact')
        self.assertIn('Máš 7',p.locator('.li-stock').inner_text())
        self.assertIn('Máš dost',p.locator('.li-stock').inner_text())
        self.assertEqual(p.locator('.li-outcome').count(),0)
        self.assertEqual(self.js("PPVztahy.stats('brewer_honza').like"),1)
        self.js("""() => {
            PPVztahy.write('brewer_honza').tip='Původní neaktuální zpráva';
            at('mechanic_pepa');choose('supply','mechanic_pepa');
            PPLide.saved('brewer_honza');
        }""")
        self.assertEqual(p.locator('.li-stock').count(),0)
        self.assertIn('vzkaz',p.locator('.li-step').inner_text())
        self.assertNotIn('šrot',p.locator('.li-speech').inner_text())
        self.click('[data-locate=mechanic_pepa]')
        self.assertTrue(p.locator('.sk-profile [data-life=featured]').is_visible())

    def test_all_tips(self):
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T13:15:00+01:00'))
        tips=self.js("""() => {
            const random=Math.random, lines=[];
            try {
                Math.random=()=>0;
                for(const {id} of FRIENDLY_NPCS) {
                    const {to,tip}=PPOsudy[id];
                    at(id);
                    const result=choose('info',id);
                    if(!tip || result.reply!==tip || result.target!==to || PPVztahy.life(id).tip.to!==to ||
                       !PPDohody.options(id).find(c=>c.key==='info').lock) throw Error(id);
                    PPLide.saved(id);
                    const supply=document.querySelector('.li-stock strong').textContent;
                    if(supply!==PPVztahy.supplies(PPOsudy[to].need) || supply.includes('undefined')) throw Error(id);
                    lines.push(tip);
                }
            } finally {Math.random=random;}
            return lines;
        }""")
        self.assertEqual(len(set(tips)),31)

    def test_all_stories(self):
        # Radek přes den dospává noční obchody.
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T13:15:00+01:00'))
        cases=self.js("""() => {
            const finished=[];
            for(const npc of FRIENDLY_NPCS) {
                const id=npc.id, s=PPOsudy[id];
                if(!s || !s.reply || !s.end || !PPVztahy.find(s.to) || s.need===s.avoid) throw Error(id);
                at(id);
                showNPCDetail(id);
                if(!document.querySelector('[data-life=featured]')) throw Error('Profil '+id);
                const before=PPVztahy.count(s.need);
                choose('supply',id);
                if(PPVztahy.count(s.need)!==before-PPVztahy.quantity(s.need)) throw Error('Cena '+id);
                choose('letter',id);
                at(s.to);
                choose('deliver-'+id,s.to);
                at(id);
                choose('return',id);
                if(PPVztahy.life(id).letter!=='closed' || PPDohody.options(id).some(o=>['supply','return'].includes(o.key))) throw Error('Opakování '+id);
                finished.push(s.title);
            }
            return finished;
        }""")
        self.assertEqual(len(set(cases)),31)

    def test_gift_and_guards(self):
        self.js("""() => {
            state.inv=[{id:'food',count:1},{id:'food',count:2},{id:'water',count:1}];
            giveGiftToNPC('grandma_marta');
        }""")
        self.click('[data-gift=food]')
        self.click('.sk-confirm')
        self.assertEqual(self.js("PPVztahy.count('food')"),1)
        self.assertEqual(self.js("PPVztahy.trust('grandma_marta')"),70)
        self.assertEqual(self.js("PPVztahy.life('doc_harris').news.from"),'grandma_marta')
        self.assertLess(self.js("PPVztahy.life('kory').like"),0)
        self.js("giveGiftToNPC('grandma_marta')")
        self.assertTrue(self.page.locator('[data-gift=food]').is_disabled())
        self.assertTrue(self.page.locator('[data-gift=water]').is_disabled())
        self.click('[data-gift=metal]')
        self.click('.sk-confirm')
        self.assertEqual(self.js("PPVztahy.life('grandma_marta').like"),1)
        self.assertEqual(self.js("""() => {
            const id='grandma_marta', old=PPDohody.options(id).find(o=>o.key==='buy');
            state.world.traveling=true;
            const guards=[PPDohody.execute(id,old),PPSetkani.available(id,'herbs')];
            state.world.traveling=false;
            state.money=0;
            guards.push(PPDohody.execute(id,old));
            at('doc_harris');
            guards.push(PPDohody.execute(id,old),PPSetkani.available(id,'herbs'));
            return guards;
        }"""),[None,False,None,None,False])

    def test_time_save_and_debt(self):
        # Úspěchy mohou připsat peníze mezi dvěma voláními prohlížeče.
        self.assertEqual(self.js("""()=>{
            choose('promise');
            const before=state.money;
            choose('borrow');saveGame(true);
            return state.money-before;
        }"""),50)
        self.assertEqual(self.js("JSON.parse(localStorage.survival_hero_save).npcRelations.grandma_marta.life.loan.amount"),55)
        self.js("state.npcRelations={};loadGame()")
        self.assertEqual(self.js("PPVztahy.life('grandma_marta').loan.amount"),55)
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-16T11:01:00+01:00'))
        self.js("PPVztahy.settle();PPVztahy.settle()")
        self.assertEqual(self.js("PPVztahy.trust('grandma_marta')"),40)
        self.assertEqual(self.js("PPVztahy.karma()"),-6)
        self.assertTrue(self.js("PPDohody.options('grandma_marta').find(o=>o.key==='buy').lock"))
        # Mimo dohodu mohou dorazit odměny za úspěchy. Změříme přesně tuto platbu.
        self.assertEqual(self.js("""() => {
            const before=state.money;
            choose('repay'); choose('supply');
            return before-state.money;
        }"""),55)
        self.assertFalse(self.js("PPVztahy.life('grandma_marta').promise || PPVztahy.life('grandma_marta').loan"))
        self.assertEqual(self.js("PPVztahy.trust('grandma_marta')"),47)

    def test_training_trade_and_investment(self):
        self.js("""() => {
            const rand=Math.random;
            try {
                Math.random=()=>0;
                choose('learn');choose('skill');choose('haggle');choose('buy');choose('invest');
            } finally {Math.random=rand;}
        }""")
        self.assertEqual(self.js("PPVztahy.lessonBonus('per')"),1)
        self.assertEqual(self.js("state.resources.cloth"),103)
        self.assertTrue(self.js("PPDohody.options('grandma_marta').find(o=>o.key==='barter').lock"))
        self.assertTrue(self.js("PPDohody.options('grandma_marta').find(o=>o.key==='collect').lock"))
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-15T11:00:01+01:00'))
        # Mezi dvěma voláními prohlížeče může přijít i odměna za úspěch.
        self.assertEqual(self.js("""()=>{
            const before=state.money;
            PPVztahy.settle();choose('collect');
            return state.money-before;
        }"""),115)
        self.assertFalse(self.js("PPDohody.options('grandma_marta').some(o=>o.key==='collect')"))
        self.js("at('mechanic_pepa');choose('barter','mechanic_pepa')")
        self.assertEqual(self.js('[state.resources.scrap,state.resources.metal]'),[96,103])

    def test_visit_and_escort(self):
        self.js("choose('invite')")
        self.assertIn("Příchod".lower(),self.js("PPLide.visitors('shelter').toLowerCase()"))
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T11:10:01+01:00'))
        self.js("PPVztahy.settle();state.world.currentLocation='shelter'")
        self.assertEqual(self.js("findNPCLocation('grandma_marta')"),'shelter')
        self.assertIn("grandma_marta",self.js("getLocationActionButtons(WORLD_LOCATIONS.find(x=>x.id==='shelter'))"))
        self.js("showNPCDetail('grandma_marta')")
        self.click('[data-life=featured]')
        self.click('[data-choice=guest]')
        self.click('[data-life=confirm]')
        self.assertEqual(self.js('state.settlement.resources.cloth'),6)
        self.assertFalse(self.js("PPDohody.options('grandma_marta').some(o=>o.key==='guest')"))
        self.js("choose('leave');at('grandma_marta')")
        self.assertEqual(self.js("state.world.currentLocation"),'old_farm')
        data=self.js("""() => {
            state.firstTravelDone=true;
            const path=WORLD_PATHS.find(p=>p.from==='old_farm'||p.to==='old_farm');
            const to=path.from==='old_farm'?path.to:path.from;
            const before=calculateFinalTravelTime(path,to);
            choose('escort');
            const after=calculateFinalTravelTime(path,to);
            confirmTravel(to);
            const data=[before,after,state.world.travelDuration/60000,state.world.npcGuide,!!state.npcEscort];
            state.world.travelStart-=state.world.travelDuration+1000;
            checkTravelComplete();
            return [...data,!!state.world.npcGuide,state.world.currentLocation===to];
        }""")
        self.assertLess(data[1],data[0])
        self.assertEqual(data[1],data[2])
        self.assertEqual(data[3:],['grandma_marta',False,False,True])

    def test_failure_and_recovery(self):
        self.js("""() => {
            const rand=Math.random;
            try {Math.random=()=>0.999; choose('lie');}
            finally {Math.random=rand;}
        }""")
        self.assertLess(self.js("PPVztahy.life('doc_harris').like"),0)
        self.assertTrue(self.js("PPDohody.options('grandma_marta').find(o=>o.key==='learn').lock"))
        self.js("choose('sorry');choose('pressure')")
        self.assertEqual(self.js("PPVztahy.life('grandma_marta').fear"),20)
        self.assertTrue(self.js("PPVztahy.life('grandma_marta').offense"))
        self.js("at('kid_peta')")
        self.assertFalse(self.js("PPDohody.options('kid_peta').some(o=>['lie','pressure','borrow','invest'].includes(o.key))"))

    def test_paid_return(self):
        self.js("choose('supply');choose('letter');at('doc_harris');choose('deliver-grandma_marta','doc_harris');at('grandma_marta')")
        # Měříme jen samotné předání. V dalším snímku mapa vyhodnocuje i jiné úkoly.
        delta=self.js("""() => {
            const money=state.money, xp=state.char.totalXP;
            choose('fee');
            return [state.money-money,state.char.totalXP-xp];
        }""")
        self.assertEqual(delta,[20,0])
        self.assertFalse(self.js("PPDohody.options('grandma_marta').some(o=>['fee','return'].includes(o.key))"))

    def test_sleep(self):
        self.js("at('smuggler_radek');showNPCDetail('smuggler_radek')")
        self.assertIn('Spí do 12',self.page.locator('#npcAIStatus').inner_text())
        self.assertEqual(self.js("PPDohody.options('smuggler_radek')"),[])
        self.click('.sk-talk')
        self.assertIn('Zkusit probudit',self.page.locator('.sk-screen').text_content())
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T13:00:00+01:00'))
        self.js("showNPCDetail('smuggler_radek')")
        self.assertTrue(self.page.locator('[data-life=shop]').is_visible())
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T23:15:00+01:00'))
        self.js("at('grandma_marta');showNPCDetail('grandma_marta')")
        self.assertFalse(self.js("PPSetkani.available('grandma_marta','food')"))
        self.assertFalse(self.js("PPDohody.options('grandma_marta').length"))

    def test_old_quests_and_events(self):
        self.js("showNPCDetail('grandma_marta')")
        self.click('.sk-quest')
        self.assertIn('Přijmout',self.page.locator('.sk-screen').text_content())
        self.click('button[onclick^="acceptNPCQuest"]')
        self.assertTrue(self.js("state.npcQuests.grandma_marta.id"))
        self.js("""() => {
            state.world.visitedLocations=WORLD_LOCATIONS.map(n=>n.id);
            for(const n of FRIENDLY_NPCS) {
                PPVztahy.write(n.id).metAt=Date.now()-3*PPVztahy.DAY;
            }
        }""")
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T20:00:00+01:00'))
        for typ in ['pub','move','sick','fight']:
            self.assertTrue(self.js("t=>FRIENDLY_NPCS.some(n=>PPVztahy.schedule(n).type===t)",typ),typ)
        self.assertEqual(self.js("findNPCLocation('grandma_marta')"),'old_farm')
        # Po přijetí na farmě nejdřív ukonči rozhovor a přesuň postavu do města.
        # Rozvrh i zobrazené hosty kontroluj ve stejném herním okamžiku.
        expected,shown=self.js("""()=>{
            closeModal();
            state.world.currentLocation='bucovice';
            const guests=FRIENDLY_NPCS.filter(n=>PPVztahy.schedule(n).type==='pub');
            visitBucoviceTavern();
            return [guests.length,document.querySelectorAll('#modal.show .li-visitor').length];
        }""")
        self.assertGreater(expected,0)
        self.assertEqual(shown,expected)
        self.js("""() => {
            const n=FRIENDLY_NPCS.find(n=>PPVztahy.schedule(n).type==='sick');
            at(n.id);choose('cure',n.id);
            if(PPVztahy.schedule(n).type!=='home') throw Error('Nemoc neodezněla');
        }""")


if __name__ == "__main__":
    unittest.main()
