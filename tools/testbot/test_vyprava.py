"""Mobilní regrese osady a Propasti na lokální české i anglické verzi."""
import os
from pathlib import Path
import unittest

try:
    from . import test_litava
except ImportError:
    import test_litava


class Vyprava(unittest.TestCase):
    setUpClass = classmethod(test_litava.Litava.setUpClass.__func__)
    tearDown = test_litava.Litava.tearDown

    def start(self, lang):
        test_litava.Litava.start(self, lang)
        self.lang = lang
        self.p.set_default_timeout(45000)
        self.p.set_viewport_size(dict(width=320 if lang == 'en' else 360, height=694))
        self.js("""() => {
            state.money=1800;
            state.base=[];
            state.buildQueue=[];
            state.settlement.firstVisit=false;
            Object.assign(state.settlement, {buildings:[],level:6,resources:{},
                settlers:[{type:'builder',name:'Eva',skillLevel:1}]});
            Object.assign(state.resources, {wood:100,cloth:100,rope:100});
            window.savedTown=()=>JSON.parse(localStorage.survival_hero_save);
            window.creatingNewCharacter=false;
            checkAchievements();
            closeModal();
        }""")

    def tap(self, selector):
        self.p.locator('#modal.show ' + selector).first.tap()

    def screen(self, name):
        self.p.wait_for_timeout(350)
        root = self.p.locator('#modal.show #modalContent')
        if os.environ.get('PP_CAPTURE'):
            self.p.screenshot(path=str(Path(os.environ['PP_CAPTURE'])/(self.lang+name+'.jpg')), quality=87)
        self.assertEqual(root.evaluate("""el=>[...el.querySelectorAll('button,.pp-sites,.pp-depth,.pp-stock')]
            .filter(b=>b.offsetWidth && (b.scrollWidth>b.clientWidth+3 || (b.tagName==='BUTTON' && b.offsetHeight<44)))
            .map(b=>[b.innerText.slice(0,40),b.offsetHeight,b.scrollWidth,b.clientWidth])"""), [])
        self.assertLessEqual(self.js('document.documentElement.scrollWidth'), self.p.viewport_size['width']+1)
        return root.inner_text()

    def test_druzina(self):
        self.start('en')
        js = self.js
        js('''()=>{
            state.resources.raw_meat=2;
            state.inv=['water','food','medkit','sleeping_bag','pot'].map(id=>({...ITEMS.find(i=>i.id===id),count:1}));
            const dog=state.companions.find(c=>c.id==='dog');
            dog.uniqueId='testDog';dog.hp=30;dog.maxHp=40;
            showFeedCompanionDialog(dog.uniqueId);
        }''')
        text = self.screen('feed')
        self.assertIn('+10 HP',text)
        self.assertNotIn('+50 HP',text)
        self.tap('.pp-feed button[onclick*="food"][onclick*="testDog"]')
        self.assertEqual(js('''()=>{
            const dog=state.companions.find(c=>c.id==='dog');
            return [dog.hp,!!dog.lastFed,state.inv.length,!!state.inv.find(i=>i.id==='food')];
        }'''),[40,True,4,False])
        js("showCompanionInventory('testDog')")
        text = self.screen('bag')
        self.assertIn('Capacity',text)
        self.assertNotIn('batohu',text)
        self.tap('.pp-bag button[onclick^="transferToCompanion"]')
        self.assertEqual(js("[state.inv.length,state.companions[1].inventory.length]"),[3,1])
        self.tap('.pp-bag button[onclick^="transferFromCompanion"]')
        self.assertEqual(js("[state.inv.length,state.companions[1].inventory.length]"),[4,0])
        js("""()=>{filterCompanionInvBySearch('testDog','water');openSkillTree()}""")
        self.p.wait_for_timeout(400)
        self.assertFalse(js("!!document.querySelector('#modal.show .pp-bag')"))
        self.screen('talent')
        self.tap('[onclick^="showSkillBranch"][onclick*="explor"]')
        self.assertTrue(js("!!document.querySelector('#skillBranchContent button')"))

    def test_radio(self):
        self.start('en')
        js = self.js
        js("""() => {
            state.world.currentLocation='forest_edge';
            state.settlement.resources={wood:27,cloth:17,rope:7};
            showBuildingsModal();
        }""")
        text = self.screen('radio')
        self.assertIn('27/28', text)
        self.assertIn('2 h 33 min', text)
        self.assertNotIn('Postaveno', text)
        self.assertTrue(self.p.locator('[data-site=bed] button').is_disabled())
        self.assertEqual(js("""()=>{
            buildUnifiedBuilding('bed');
            return [state.buildQueue.length,state.settlement.resources.wood,state.resources.wood,!!state.stats._lastRemoteBuildDay];
        }"""), [0,27,100,False])
        js("""()=>{state.settlement.resources.wood=28;showBuildingsModal()}""")
        self.tap('[data-site=bed] button')
        self.screen('order')
        self.assertEqual(js("""()=>{
            let q=state.buildQueue[0],stock=state.settlement.resources;
            return [q.id, [153,230].includes(q.duration/60000),stock.wood,stock.cloth,stock.rope,
                state.resources.wood,savedTown().buildQueue[0].duration===q.duration];
        }"""), ['bed',True,0,0,0,100,True])
        self.tap('.pp-confirm button[onclick*="showBuildingsModal"]')
        js("""()=>{const q=state.buildQueue[0];q.startTime=Date.now()-q.duration*.51;processBuildQueue()}""")
        self.assertGreaterEqual(js("document.querySelector('.pp-work progress').value"), 51)
        self.assertFalse(js("!!document.querySelector('.pp-buildings [onclick*=buildUnifiedBuilding]')"))
        self.assertEqual(js("""()=>{
            let q=state.buildQueue[0];q.startTime=Date.now()-q.duration-1;
            const before=state.stats.itemsCrafted;
            processBuildQueue();processBuildQueue();
            const saved=savedTown();
            return [state.stats.itemsCrafted===before,saved.buildQueue.length,saved.base.filter(id=>id==='bed').length,
                !!document.querySelector('.pp-work'),!!document.querySelector('.pp-buildings [onclick*=buildUnifiedBuilding]')];
        }"""), [True,0,1,False,False])

    def test_doma(self):
        self.start('cs')
        js = self.js
        js("""()=>{state.settlement.resources={wood:9,cloth:4};showBuildingsModal()}""")
        text = self.screen('stavba')
        self.assertIn('109/22', text)
        self.assertIn('1 h 42 min', text)
        self.tap('[data-site=bed] button')
        self.assertEqual(js("""()=>{
            const q=state.buildQueue[0];q.startTime=Date.now()-q.duration-1;
            showModal('Obchod','<b id="stillHere">Test</b>');processBuildQueue();
            return [q.duration/60000,!!document.querySelector('#modal.show #stillHere'),state.resources.wood,
                state.resources.cloth,state.resources.rope,state.settlement.resources.wood];
        }"""), [102,True,87,91,95,0])
        js("""()=>{
            state.guide={enabled:true,done:{},flags:{}};
            for(const id in BUILDINGS.find(b=>b.id==='purifier').cost)state.settlement.resources[id]=300;
            buildUnifiedBuilding('purifier');
        }""")
        self.assertFalse(js("!!state.guide.flags.build"))
        self.tap('[onclick*=confirmBuildWithoutPower]')
        self.assertEqual(js("[state.buildQueue[0]?.id,!!state.guide.flags.build,!!savedTown().guide.flags.build]"),
                         ['purifier',True,True])
        js('showSettlersModal()')
        self.screen('obyvatele')

    def test_propasti(self):
        self.start('en')
        js = self.js
        js("""()=>{state.abyss={};state.char.level=2;startAbyssRun()}""")
        self.assertFalse(js("!!state.abyss.inProgress"))
        self.assertEqual(js("""()=>{
            const xp=getTotalXPForLevel(20);
            state.char.totalXP=xp;recalculateLevelFromTotalXP();
            // Nejdřív vyplatit odměny za úroveň, ať během měření nezmění zůstatek.
            checkAchievements();
            showAbyssEntrance();
            return [getLevelFromTotalXP(xp-1),getLevelFromTotalXP(xp),state.char.level,
                    state.char.xpNeed===getXPForNextLevel(20)];
        }"""), [19,20,20,True])
        text = self.screen('vstup')
        self.assertIn('25%', text)
        self.tap('[onclick="startAbyssRun()"]')
        self.assertIn('×1.15',self.screen('patro'))
        js("""()=>{
            const a=state.abyss;
            a.currentFloor=16;a.activeModifiers=[];showAbyssFloor();showAbyssFloor();startAbyssRun();
        }""")
        self.assertEqual(js("[state.abyss.runs,state.abyss.activeModifiers.length,state.abyss.currentFloor]"),[1,1,16])
        self.assertEqual(js("""()=>{
            const a=state.abyss;a.currentFloor=3;a.activeModifiers=[];
            state.companions.forEach(c=>c.hp=c.maxHp);
            const m=getMoney();abyssRestHealCompanions();
            const c=state.companions[0];c.hp=15;
            a.activeModifiers=['no_heal'];showAbyssFloor();abyssRestHealCompanions();abyssRestHeal();
            return [getMoney()-m,c.hp];
        }"""),[0,15])
        self.assertIn('blocked',self.screen('zakaz'))
        js("""()=>{
            state.abyss.activeModifiers=[];state.char.hp=state.char.maxHp-3;
            state.companions[1].isDead=true;state.companions[1].hp=0;
            window.coinsBefore=getMoney();showAbyssFloor();
        }""")
        text = self.screen('zdravi')
        self.assertIn('24',text)
        self.tap('[onclick="abyssRestHealCompanions()"]')
        self.assertEqual(js('[coinsBefore-getMoney(),state.companions[0].hp,state.companions[1].hp]'),[24,35,0])
        self.tap('[onclick="abyssRestHeal()"]')
        self.assertEqual(js('[coinsBefore-getMoney(),state.char.hp===state.char.maxHp]'),[60,True])
        self.assertEqual(js("""()=>{
            const a=state.abyss;a.currentFloor=4;a.loot=['money','food'];
            const before=getMoney();exitAbyss();exitAbyss();exitAbyssWithPenalty();showAbyssFloor();
            return [getMoney()-before,a.loot.length,a.inProgress,!!a.lastRunEnd,!!document.querySelector('#modal.show .pp-depth')];
        }"""),[90,0,False,True,False])
        js('showAbyssEntrance()')
        self.assertTrue(self.p.locator('[onclick="startAbyssRun()"]').is_disabled())

        self.assertEqual(js('''()=>{
            const a=state.abyss;
            Object.assign(a,{inProgress:true,currentFloor:5,loot:['money'],maxFloor:4,deaths:0});
            const before=getMoney();
            const sync=window.syncAbyssLeaderboard;
            const sent=[];
            window.syncAbyssLeaderboard=floor=>sent.push(floor);
            try {
                handleAbyssDefeat();handleAbyssDefeat();exitAbyss();
                return [sent,a.deaths,getMoney()-before,state.char.hp===Math.floor(state.char.maxHp*.3)];
            } finally {window.syncAbyssLeaderboard=sync;}
        }'''), [[4],1,100,True])
        self.assertIn('Floors cleared 4',self.screen('porazka'))


if __name__ == '__main__':
    unittest.main()
