"""Podzemí, Propast a vaření: nic se nestrhne nadarmo a slíbené bonusy platí."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh

class Hlubina(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js

    def test_naboje_v_propasti_neberou_suroviny_nadarmo(self):
        self.start('cs');self.js("()=>{state.resources={metal:9};state.inv=[];abyssDocraft('ammo_762',8,{metal:3,copper:1})}");self.assertEqual(self.js("[state.resources.metal,state.inv.length]"),[9,0])
        self.js("()=>{state.resources.copper=1;abyssDocraft('ammo_762',8,{metal:3,copper:1})}");self.assertEqual(self.js("[state.resources.metal,state.resources.copper,state.inv.filter(i=>i.id==='ammo_762').reduce((a,i)=>a+i.count,0)]"),[6,0,8])

    def test_ohniste(self):
        self.start('cs');self.js("()=>{state.inv=[];state.resources={fish:2};cook('fish_soup');state.status.hunger=10;state.status.thirst=10;useItem('fish_soup',0)}");self.assertAlmostEqual(self.js("state.status.thirst"),50,delta=1)
        self.js("()=>{const r=RECIPES.find(r=>r.id==='stew');state.resources={herbs:9};const m=ITEMS.find(i=>i.id==='raw_meat')||{id:'raw_meat',name:'m',type:'resource'};state.inv=[{...m,id:'raw_meat',count:1},{...m,id:'raw_meat',count:r.requires.raw_meat}];cook('stew')}")
        self.assertEqual(self.js("state.inv.filter(i=>i.id==='raw_meat').map(i=>i.count)"),[1],'vezme stoh, který stačí')

    def test_odmeny_podzemi_existuji(self):
        self.start('cs');import re
        z=zaklad.HRA.joinpath('index.html').read_text(encoding='utf8');ids=re.findall(r"'(\w+)'",re.search(r"const consumablePool = \[('medkit'[^\]]+)\]",z)[1])
        self.assertGreater(len(ids),8);self.assertEqual(self.js("a=>a.filter(id=>!ITEMS.some(i=>i.id===id))",ids),[])
        self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='repair_kit'),count:1}];state.dungeon={active:Object.keys(DUNGEON_FLOORS)[0],floor:1,cleared:{},loot:[]};showDungeonRestPhase()}");self.assertIn('OPRAVIT VYBAVENÍ',self.js("document.getElementById('modalContent').innerText.toUpperCase()"))

    def test_granat_z_propasti_dojde_do_batohu(self):
        self.start('cs');self.js("()=>{state.inv=[];state.abyss={loot:['grenade','medkit']};collectAbyssLoot(12,false)}");self.assertEqual(sorted(self.js("state.inv.map(i=>i.id)")),['grenade','medkit']);self.assertEqual(self.js("state.inv.find(i=>i.id==='grenade').type"),'throwable')

    def test_stesti_zvysi_korist_a_paserakovy_posily_plati(self):
        self.start('cs');N="()=>{let n=0;for(let i=0;i<3000;i++)n+=_fxRollLootEntry({locationId:'forest_edge'}).items.length;return n}"
        a=self.js(N);self.js("()=>{state.exoticBonuses={luck:.15};state.buffs={luck:{value:20,until:Date.now()+9e5}}}");b=self.js(N);self.assertAlmostEqual(self.js("lootLuck()"),.35);self.assertTrue(1.25<b/a<1.45,(a,b))
        self.js("()=>{state.buffs={};state.exoticBonuses={}}");D="()=>{window._cachedDamage=null;state.equipped={weapon:{id:'x',damage:100}};return calculateDamage()}";d=self.js(D)
        self.js("()=>{for(const [t,v] of [['damage',.15],['lootBonus',.2],['ambushReduction',.3]])applyTipReward({reward:{buff:{type:t,value:v,durationMin:30,name:t}}});applyTipReward({reward:SECRET_TIPS_POOL.find(t=>t.locationId==='trader_camp'&&t.reward.item).reward})}")
        self.assertGreater(self.js(D),d*1.1);self.assertAlmostEqual(self.js("lootLuck()"),.2);self.assertEqual(self.js("smugglerBuff('ambushReduction')"),.3);self.assertEqual(self.js("state.inv.find(i=>i.id==='stimpack').count"),3)
        self.js("()=>{for(const k in state.buffs)state.buffs[k].until=1}");self.assertEqual(self.js("lootLuck()+smugglerBuff('damage')"),0)

if __name__=='__main__': unittest.main()
