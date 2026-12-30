"""Náhodné události na cestě: odměna po boji, výměna vzácného předmětu, placení jednou. Zastavárna a společníci."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh
OKNO="document.getElementById('modalContent').innerText"
VOL="""([u,c,los])=>{checkForDynamicEvent();checkAchievements=()=>{};addXP=()=>{};const e=DYNAMIC_EVENTS.find(x=>x.id===u);state.dynamicEvents.currentEvent=e;const r=Math.random;Math.random=()=>los;try{handleDynamicEventChoice(e.choices.findIndex(x=>x.id===c))}finally{Math.random=r}}"""

class Udalosti(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js

    def test_vyhrany_boj_da_odmenu_jednou(self):
        self.start('cs');self.js("()=>{window._boj=0;startDynamicEventCombat=()=>_boj++;closeModal();state.money=100}");self.js(VOL,['caravan_attack','help_fight',.5]);self.assertEqual(self.js("_boj"),1)
        self.js("()=>eventBattleWon([{id:'wolf'}])");self.page.wait_for_timeout(900);self.assertEqual(self.js("state.money"),100,'jiný boj odměnu nedá')
        self.js("()=>{showModal('Vítězství','bitva');eventBattleWon([{enemyId:'raider',id:7},{enemyId:'raider'},{enemyId:'bandit'}])}");self.page.wait_for_timeout(1500)
        self.assertIn('bitva',self.js(OKNO));self.assertEqual(self.js("state.money"),100);self.js("()=>closeModal()");self.page.wait_for_timeout(1600)
        self.assertIn('Obchodníci ti dávají odměnu',self.js(OKNO));self.assertEqual(self.js("state.money"),250)
        self.js("()=>{closeModal();eventBattleWon([{enemyId:'raider'},{enemyId:'raider'},{enemyId:'bandit'}])}");self.page.wait_for_timeout(1500);self.assertEqual(self.js("state.money"),250);self.assertEqual(self.errors,[])

    def test_vzacny_predmet_se_opravdu_da(self):
        self.start('cs');R="ITEMS.filter(i=>['rare','epic'].includes(i.rarity)&&i.type==='weapon'&&!i.cantSell).slice(0,2)"
        self.js("()=>{state.inv=[];state.money=0}");self.js(VOL,['mysterious_trader','trade_item',.1]);self.assertEqual(self.js("state.money"),0,'bez předmětu nic')
        self.js("()=>{state.inv="+R+".map((i,n)=>({...i,price:n?900:100}));state.lockedItems=[]}");self.js(VOL,['mysterious_trader','trade_item',.1]);self.assertEqual(self.js("[state.money,state.inv.map(i=>i.price)]"),[250,[900]])
        self.js("()=>{state.lockedItems=[state.inv[0].id];state.money=0}");self.js(VOL,['mysterious_trader','trade_item',.1]);self.assertEqual(self.js("[state.money,state.inv.length]"),[0,1],'zamčené se nedává')

    def test_kazda_volba_neco_udela_a_plati_se_jednou(self):
        self.start('cs');self.js("()=>{state.money=1000;state.resources={}}");self.js(VOL,['mysterious_trader','trade_money',.99]);self.assertEqual(self.js("[state.money,state.resources.scrap]"),[800,4])
        self.js(VOL,['burning_village','loot',.95]);self.assertIn('Odcházíš s prázdnou',self.js(OKNO))
        chyby=self.js("""()=>DYNAMIC_EVENTS.flatMap(e=>e.choices.flatMap(c=>{const o=c.outcome,r=[];if(o.success&&o.success.chance<1&&!o.failure)r.push('bez neúspěchu');const w=p=>{for(const i of p?.reward?.items||[])if(!ITEMS.some(x=>x.id===i)&&!['rare_item','rare_weapon','rare_armor','legendary_weapon','weapon','ammo'].includes(i))r.push('neznámý '+i);if(p?.penalty?.money&&c.requirements?.money)r.push('dvojí platba')};[o,o.success,o.failure,o.victory,...(o.random||[])].forEach(w);return r.map(x=>e.id+'/'+c.id+' '+x)}))""")
        self.assertEqual(chyby,[])

    def test_mapa_odkryje_nove_misto(self):
        self.start('cs');self.js("()=>{state.world.revealedLocations=[];state.world.visitedLocations=['shelter']}");self.js(VOL,['dying_stranger','search',.1])
        r=self.js("state.world.revealedLocations");self.assertEqual(len(r),1);self.assertTrue(self.js("id=>WORLD_LOCATIONS.some(l=>l.id===id)",r[0]));self.assertNotIn('undefined',self.js(OKNO))

    def test_zastavarna_plati_cely_stoh_a_nebere_zamcene(self):
        self.start('cs');self.js("""()=>{const m=ITEMS.find(i=>i.id==='medkit');window._c=Math.max(1,Math.floor(m.price*.1));state.lockedItems=['stimpack'];state.resources={};state.money=0;
            state.inv=[{...m,count:10},{...ITEMS.find(i=>i.id==='stimpack'),count:3},{id:'f',name:'f',type:'quest'},{...ITEMS.find(i=>i.type==='weapon'),_ownedByCompanion:'x'}];_sellAllToPawnShopNow()}""")
        self.assertEqual(self.js("state.money/_c"),10);self.assertEqual(self.js("state.inv.length"),3)

    def test_spolecnik_se_dovednost_nauci_jen_jednou(self):
        self.start('cs');self.assertEqual(self.js("""()=>{state.companions=[];state.money=1e6;hireCompanion('dog');const k=state.companions[0];k.level=20;k.skillPoints=9;const s=Object.values(COMPANION_SKILL_TREES.dog.trees).flatMap(t=>t.skills).find(x=>x.tier===1);learnCompanionSkill('dog',s.id);learnCompanionSkill('dog',s.id);return [k.skills.length,k.skillPoints]}"""),[1,8])

    def test_kodex_odemkne_legendarni_recepty(self):
        self.start('cs');self.js("()=>{hasWorkshopAccess=()=>true;state.craftFilter='legendary';state.inv=[];state.resources={};window._rec=()=>{const d=document.createElement('div');d.innerHTML=renderCraftingRecipes();return +(d.textContent.replace(/\\s+/g,' ').match(/sklad ?\\d+\\/(\\d+)/)||[])[1]||0}}")
        a=self.js("_rec()");self.js("()=>{state.exoticBonuses={legendarySmith:true}}");b=self.js("_rec()");self.assertEqual(a,0);self.assertEqual(b,17)

if __name__=='__main__': unittest.main()
