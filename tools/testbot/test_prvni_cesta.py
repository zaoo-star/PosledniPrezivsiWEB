"""První kroky v mobilním rozhraní CS/EN, bez spojení s herním serverem."""
import os
import unittest
from pathlib import Path
try:
    from . import test_litava
except ImportError:
    import test_litava


class PrvniCesta(unittest.TestCase):
    setUpClass = classmethod(test_litava.Litava.setUpClass.__func__)
    tearDown = test_litava.Litava.tearDown

    def start(self, lang):
        test_litava.Litava.start(self, lang)
        self.lang = lang
        self.p.set_default_timeout(20000)
        self.js("""() => {
            Object.assign(state.char, {name:'TestLitava15', gender:'female', classId:'stalker', level:1, totalXP:0});
            Object.assign(state, {activeTab:'multiplayer', confirmed:false, guide:null,
                starterToolChosen:false, companions:[], inv:[{...ITEMS.find(i=>i.id==='lore_1')}]});
            renderGame();
        }""")

    def tap(self, selector):
        self.p.locator(selector).first.tap()

    def screen(self, name):
        if os.environ.get('PP_CAPTURE'):
            self.p.wait_for_timeout(550)
            self.p.screenshot(path=str(Path(os.environ['PP_CAPTURE'])/(self.lang+name+'.jpg')),quality=88)

    def test_prehled_appka_web(self):
        self.start('cs');js=self.js
        js("""()=>{window._lb={};const snap=v=>({val:()=>v,exists:()=>v!=null});
            window.firebase={...(window.firebase||{}),database:{ServerValue:{TIMESTAMP:Date.now()}}};
            firebaseDB={ref:p=>({once:async()=>snap(p==='leaderboard'?_lb:null),set:async v=>{_lb[p.split('/')[1]]=v},remove:async()=>{},update:async()=>{},push:async()=>{},transaction:async()=>({}),on(){},off(){},orderByChild(){return this},equalTo(){return this},limitToLast(){return this}})};multiplayerEnabled=true}""")
        for twa,cekam in ((True,'app'),(False,'web')):
            js("async t=>{window.PP_TWA=t;await submitScore()}",twa);z=js("Object.values(_lb).at(-1)");self.assertEqual(z['zdroj'],cekam)
            self.assertTrue(z['zalozeno'] is None or z['zalozeno']>1e12)
        js("async()=>{const t=Date.now();_lb={a:{name:'<b>Apka',level:2,zdroj:'app',zalozeno:t-1e6,timestamp:t},b:{name:'Webák',level:9,zdroj:'web',zalozeno:t-9e9,timestamp:t-5},c:{name:'Starý',level:5,timestamp:t-9},d:{name:'Dávný',level:5,timestamp:t-2e9}};window._ia=isAdmin;isAdmin=()=>false;await adminNoviHraci()}")
        self.assertNotIn('Hráli za 14 dní',js("document.getElementById('modalContent')?.innerText||''"))
        self.p.set_viewport_size({'width':390,'height':844});js("async()=>{isAdmin=()=>true;closeModal();await adminNoviHraci()}");self.p.wait_for_timeout(400);self.p.screenshot(path='/tmp/prehled.png')
        t=' '.join(js("document.getElementById('modalContent').innerText").split());self.assertIn('Hráli za 14 dní: 3',t);self.assertIn('appka 1 • 🌐 web 1 • ❔ zatím nevím 1',t);self.assertIn('7 dní: 1',t);self.assertIn('📱 <b>Apka',t);self.assertNotIn('Dávný',t)

    def test_novy_hrac_se_hned_ohlasi_v_chatu(self):
        self.start('en');js=self.js
        js("""()=>{window._psano=[];localStorage.removeItem('pp_ohlasen');
            window._db={ref:p=>({push:async v=>{_psano.push([p,v])},once:async()=>({val:()=>null,exists:()=>false}),set:async()=>{},update:async()=>{},transaction:async()=>({committed:false}),on(){},off(){}})};
            window.firebase={...(window.firebase||{}),database:{ServerValue:{TIMESTAMP:1}}};
            multiplayerEnabled=false;finalizeCharacterCreation()}""")
        self.p.wait_for_timeout(2500);self.assertEqual(js("_psano.length"),0,'bez spojení se čeká')
        js("()=>{firebaseDB=_db;multiplayerEnabled=true}")
        self.p.wait_for_function("_psano.some(x=>x[0]==='chat/messages')",timeout=9000)
        z=js("_psano.filter(x=>x[0]==='chat/messages').map(x=>x[1])")
        self.assertEqual(len(z),1);self.assertIn('TestLitava15',z[0]['text']);self.assertTrue(z[0]['system'])
        js("t=>{const d=document.createElement('div');d.id='zk';d.textContent=t;document.body.appendChild(d)}",z[0]['text']);self.p.wait_for_timeout(300)
        self.assertEqual(js("document.getElementById('zk').textContent"),'👋 A new survivor has joined the game: TestLitava15. Welcome to the wasteland!')
        js("()=>{state._characterFinalized=false;finalizeCharacterCreation()}");self.p.wait_for_timeout(2500)
        self.assertEqual(js("_psano.filter(x=>x[0]==='chat/messages').length"),1,'stejné jméno se nehlásí podruhé')

    def test_zacatek(self):
        self.start('cs')
        p, js = self.p, self.js
        js("finalizeCharacterCreation()")
        self.tap('#modalContent [onclick*="offerTutorial"]')
        js("guideTick()")
        self.assertFalse(js("!!state.guide.done.equip_weapon"))
        self.screen('start')
        self.tap('.pg-start .pg-main')
        self.assertTrue(js("!!state.equipped.weapon && !!state.equipped.armor && !!state.equipped.boots"))
        self.assertIn('Otevři Výbavu', p.locator('#guideBar').inner_text())
        self.tap('#nav [data-tab=inv]')
        p.locator('.pg-choice').first.wait_for()
        self.assertIn('Druhý luk',p.locator('.pg-tools').inner_text())
        self.assertFalse(p.locator('#guideBar').is_visible())
        self.screen('tools')
        self.tap('.pg-choice[onclick*=pickaxe]')
        js("chooseStarterTool('bow');guideTick();guideTick()")
        self.assertEqual(js("""[state.inv.filter(i=>i.id==='bow').length, state.inv.filter(i=>i.id==='pickaxe').length,
                              getGuideCurrentStep().step.id,JSON.parse(localStorage.survival_hero_save).starterToolChosen]"""),
                         [1,1,'travel',True])
        self.assertFalse(js("!!document.querySelector('#guideCoachTip')"))
        self.screen('bag')
        self.tap('#guideBar [onclick*=readLoreBook]')
        self.assertTrue(js("state.readBooks.includes('lore_1')"))
        js('closeModal();guideTick()')
        self.assertEqual(js('state.activeTab'),'inv')
        self.tap('#guideBar .pg-fold')
        self.tap('#guideBar')
        self.tap('#modalContent [onclick*="guideMinimize(false)"]')
        self.tap('#nav [data-tab=map]')
        p.wait_for_function("state.activeTab==='map' && _guideTravelTarget()?.el")
        self.assertNotIn('Průvodce přeživšího',p.locator('#tabMap').inner_text())
        self.screen('map')
        target=js('_guideTravelTarget().loc.id')
        self.tap('.wm-tile[data-loc="'+target+'"]')
        p.locator('#modal [onclick*=startTravel]').first.wait_for()
        self.screen('journey')
        self.assertFalse(p.locator('#guideBar').is_visible())
        self.assertFalse(js("state.world.traveling"))
        js('closeModal();guideTick()')
        self.assertEqual(js('getGuideCurrentStep().step.id'),'travel')

    def test_sad(self):
        self.start('cs')
        js, p = self.js, self.p
        js("""()=>{
            Object.assign(state, {confirmed:true, starterToolChosen:true, activeTab:'map',
                guide:{enabled:true,done:{open_inv:1,equip_weapon:1,travel:1},flags:{tab_inv:1},chaptersDone:{}}});
            Object.assign(state.world,{currentLocation:'old_orchard',visitedLocations:['shelter','old_orchard']});
            Object.assign(state.status,{hunger:100,thirst:100,energy:100});
            renderGame();closeModal();guideTick();_guideCoachTick();
        }""")
        self.assertIn('sběr', p.locator('#guideBar').inner_text())
        self.screen('orchard')
        # Stejná částka jako u nové postavy po cestě. Při 500 se vyplácí i úspěch Spořivec.
        js("state.money=420;checkAchievements()")
        before=js("state.money")
        self.tap('#tabMap button[onclick*="showActionModal"][onclick*="gather"]')
        js("closeModal();guideTick();state.world.locationCooldowns={water_old_orchard:Date.now()};collectWater();guideTick()")
        self.assertEqual(js("[!!state.guide.done.explore,state.money]"),[False,before])
        js("show3DExploration('junkyard');guideTick()")
        self.assertFalse(js("!!state.guide.done.explore"))
        js("startTimedAction('gather');closeModal();guideTick()")
        self.assertEqual(js('state.currentAction?.type'),'gather')
        self.assertFalse(js("!!state.guide.done.explore"))
        self.screen('running')
        self.tap('#tabMap button[onclick="showActionProgressModal()"]')
        first=js("document.querySelector('#actionProgressText').textContent")
        p.wait_for_function("""initial=>{
            const clocks=[...document.querySelectorAll('[data-action-clock]')];
            return clocks.length>=3 && clocks.every(el=>el.textContent===clocks[0].textContent) && clocks[0].textContent!==initial;
        }""",arg=first)
        self.screen('detail')
        js('closeModal()')
        js("""() => {
            state.currentAction.endTime=Date.now()-1;
            completeTimedAction('gather');closeModal();guideTick();
        }""")
        self.assertEqual(js('[!!state.guide.done.explore,state.money]'),[True,before+30])
        js("""()=>{
            state.inv.push({...ITEMS.find(i=>i.id==='water'),count:2});
            state.status.hunger=100;state.status.thirst=99;renderFull();guideTick();
        }""")
        self.assertIn('Počkej',p.locator('#guideBar').inner_text())
        js("completeTimedAction('gather');guideTick()")
        self.assertEqual(js('state.money'),before+30)
        js("state.status.thirst=75;guideTick()")
        self.assertIn('Vypít',p.locator('#guideBar').inner_text())
        self.screen('drink')
        self.tap('#nav [data-tab=inv]')
        p.wait_for_function('PPFieldGuide.portion().idx != null')
        self.screen('water')
        idx=js('PPFieldGuide.portion().idx')
        self.tap('#tabInv [onclick="confirmUseItemByIndex('+str(idx)+')"]')
        self.tap('#modalContent [onclick^="showPartialUseDialog"]')
        self.screen('quarter')
        self.assertFalse(js('!!state.guide.done.eat_drink'))
        self.tap('.pg-portions button')
        js('guideTick()')
        self.assertEqual(js('[!!state.guide.done.eat_drink, !!state.guide.chaptersDone[1],Math.round(state.status.thirst)]'),[True,True,88])

    def test_cancel_en(self):
        self.start('en')
        p,js=self.p,self.js
        js("""()=>{
            Object.assign(state,{activeTab:'map',confirmed:true,starterToolChosen:true,
                guide:{enabled:true,done:{open_inv:1,equip_weapon:1,travel:1},flags:{tab_inv:1},chaptersDone:{}}});
            Object.assign(state.world,{currentLocation:'old_orchard',visitedLocations:['shelter','old_orchard']});
            renderGame();closeModal();guideTick();
            startTimedAction('gather');closeModal();resumeCurrentAction();
        }""")
        self.assertFalse(p.locator('#modal').is_visible())
        self.tap('#tabMap button[onclick="showActionProgressModal()"]')
        self.screen('clock')
        self.assertIn('continues',p.locator('#modalContent').inner_text())
        self.tap('#modal [onclick="cancelTimedAction()"]')
        self.screen('cancel')
        self.tap('#modal [onclick="confirmCancelTimedAction()"]')
        js('guideTick()')
        self.assertEqual(js("""[!!state.currentAction, !!JSON.parse(localStorage.survival_hero_save).currentAction,
                               !!state.guide.done.explore,checkDailyActionLimit('gather','old_orchard').remaining]"""),
                         [False,False,False,3])
        js("""()=>{
            state.inv=[{...ITEMS.find(i=>i.id==='water')}];
            state.status.thirst=99;showPartialUseDialog(0);
        }""")
        self.screen('quarter')
        self.assertIn('Even a quarter',p.locator('#modalContent').inner_text())
        self.assertIn('¼ portion',p.locator('.pg-portions').inner_text().lower())
        self.assertNotIn('porce',p.locator('#modalContent').inner_text().lower())

    def test_en(self):
        self.start('en')
        p,js=self.p,self.js
        p.set_viewport_size(dict(width=320,height=640))
        js("finalizeCharacterCreation()")
        self.tap('#modalContent [onclick*="offerTutorial"]')
        self.screen('welcome')
        self.tap('.pg-start .pg-main')
        self.screen('first')
        self.tap('#nav [data-tab=inv]')
        p.locator('.pg-choice').first.wait_for()
        self.assertIn('Spare bow',p.locator('.pg-tools').inner_text())
        self.screen('tools')
        self.tap('.pg-choice[onclick*=bow]')
        self.assertEqual(js("state.inv.filter(i=>i.id==='bow').length"),2)
        self.screen('bag')
        self.assertIn('Open Map',p.locator('#guideBar').inner_text())
        js("showGuideModal()")
        self.screen('book')
        self.assertIn('Choose a tool',p.locator('#modalContent').inner_text())
        js("showCraftDetail('bait')")
        self.screen('bait')
        self.assertIn('each cast',p.locator('#modalContent').inner_text())
        self.assertNotIn('Ammo',p.locator('#modalContent').inner_text())
        for i in range(12):
            js('showTutorial('+str(i)+')')
            if i in (4,5,6,11):
                self.screen('help'+str(i))
            body=p.locator('#modalContent').inner_text().lower()
            self.assertIn('% complete',body)
            self.assertNotRegex(body,'čtvercovém|mapa & pustina|dokončeno')
            self.assertEqual(js("document.getElementById('modalContent').scrollTop"),0)
            js("document.getElementById('modalContent').scrollTop=9999")
        js("closeModal();guideTick()")
        for w,h in [(320,640),(360,740),(412,915),(740,360)]:
            p.set_viewport_size(dict(width=w,height=h))
            js('_guideRenderBar()')
            self.assertTrue(js("""()=>{
                const r=document.querySelector('#guideBar').getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=document.querySelector('#nav').getBoundingClientRect().top;
            }"""))
