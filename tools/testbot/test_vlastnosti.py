"""Vlastnosti, sety a odolnosti: co hra slibuje, to i počítá – jednou a včetně výbavy."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh

CISTO="""window.cisto=c=>{state.char.classId=c||'raider';state.equipped={};state.equippedAccessory=state.equippedAccessory2=null;state.inv=[];state.buffs={};state.mutations=[];state.skillTree={};state.skills={};state.companions=[];for(const a in state.char.attrs)state.char.attrs[a]=5;window._cachedDamage=null;state.char.gender='male'};
window.dej=(id,slot)=>{const it={...ITEMS.find(i=>i.id===id),count:1};state.equipped[slot]=it;return it};"""

class Vlastnosti(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    def priprav(self,jazyk='cs'): self.start(jazyk);self.js("()=>{"+CISTO+"cisto()}")

    def test_dily_setu_se_pocitaji_jednou(self):
        self.priprav()
        for trida,slot,id_,ceka in (('stalker','helmet','stalker_set_helmet',22),('assassin','helmet','assassin_set_helmet',16),('assassin','weapon','assassin_set_weapon',15),('hunter','helmet','hunter_set_helmet',22)):
            self.assertAlmostEqual(self.js("([t,s,i])=>{cisto(t);const a=calculateCritChance();dej(i,s);return (calculateCritChance()-a)*100}",[trida,slot,id_]),ceka,msg=id_)
        self.assertAlmostEqual(self.js("()=>{cisto('nomad');dej('nomad_set_helmet','helmet');return radiationResistance()}"),.3)

    def test_set_obchodnika_zlevni(self):
        self.priprav()
        self.assertEqual(self.js("()=>{cisto('trader');const a=calculateItemPrice(1000);dej('trader_set_armor','armor');const b=calculateItemPrice(1000);dej('trader_set_helmet','helmet');return [a-b,a-calculateItemPrice(1000)]}"),[150,200],'strop slev je 50 %')

    def test_vybava_pridava_k_vlastnostem_vsude(self):
        self.priprav()
        V="""()=>({xp:(()=>{state.char.xp=0;const a=state.char.totalXP||0;addXP(100);return (state.char.totalXP||0)-a})(),lek:healingPreview({value:1000}).healAmount??healingPreview({value:1000}),vyroba:getCraftCostMultiplier(),nosnost:packCapacity(false),obrana:calculateDefense()})"""
        a=self.js(V);b=self.js("()=>{cisto();state.activeBuffs=null;state.equipped.gloves=null;state.equipped.helmet={id:'x',type:'helmet',defense:0,bonus:{int:5,end:5,str:4}};return ("+V+")()}")
        self.assertGreaterEqual(b['xp'],a['xp']*1.45,(a,b));self.assertAlmostEqual(b['lek']/a['lek'],1.1,places=2);self.assertAlmostEqual(a['vyroba']-b['vyroba'],.15);self.assertEqual(b['nosnost']-a['nosnost'],20);self.assertEqual(b['obrana']-a['obrana'],5)

    def test_radiace_prehled_i_zisk_souhlasi(self):
        self.priprav()
        for uprava,ceka in (("dej('gas_mask_craft','helmet')",30),("state.skillTree={defense:{rad_resistance:1}}",30),("state.mutations=['rad_immunity']",70),("(state.inv=[{...ITEMS.find(i=>i.id==='plague_heart'),id:'plague_heart',type:'accessory',bonus:{radResist:.1},count:1}],state.equippedAccessory='plague_heart')",10)):
            z=self.js("()=>{cisto();"+uprava+";state.status.radiation=0;addRadiation(100);showStatInfo('name');const r=document.getElementById('modalContent').innerText.split('\\n');return [state.status.radiation,r[r.findIndex(x=>x.includes('Odolnost radiaci'))+1]]}")
            self.assertEqual(z,[100-ceka,f'{ceka}%'],uprava)

    def test_alkohol_a_lektvary_plati_popis(self):
        self.priprav()
        for id_,zizen in (('alcohol',20),('vodka',25),('wine',-15),('whiskey',20)):
            z=self.js("id=>{cisto();state.intoxication=null;state.status.thirst=50;const i=ITEMS.find(x=>x.id===id);state.inv=[{...i,count:1}];showItemDetails(0);const okno=document.getElementById('modalContent').innerText;closeModal();useItem(id,0);return [state.status.thirst-50,i.desc,okno]}",id_)
            self.assertEqual(z[0],zizen,id_);self.assertIn(f'{zizen:+d} žízeň',z[1]);self.assertIn(f'{zizen:+d} žízeň',z[2])
        D="()=>{const r=RECIPES.find(x=>x.id==='strength_elixir').result;state.inv=[{id:'strength_elixir',name:'E',icon:'x',type:'consumable',count:1,...r}];useItem('strength_elixir',0);return Math.round((state.buffs.strength.until-Date.now())/3.6e6*10)/10}"
        self.assertEqual(self.js("()=>{cisto('raider');return ("+D+")()}"),2);self.assertEqual(self.js("()=>{cisto('alchemist');return ("+D+")()}"),4)
        self.assertEqual(self.js("()=>{cisto('alchemist');dej('alchemist_set_armor','armor');return ("+D+")()}"),7,'nápověda slibuje 7 hodin')
        self.assertEqual(self.errors,[])

    def test_recepty_lektvaru_jdou_otevrit_a_uvarit(self):
        self.priprav('en');self.js("()=>{cisto();Object.assign(state.resources,{herbs:9,raw_meat:1});state.inv=[{...ITEMS.find(i=>i.id==='alchemy_set'),count:1}];showActionModal('alchemy')}")
        self.page.locator('button:visible',has_text='Potion recipes').click();self.page.wait_for_timeout(300)
        t=self.js("document.getElementById('modalContent').innerText");self.assertIn('Elixir of strength',t);self.assertNotIn('Phoenix',t,'vzácné jen s Medikem')
        self.assertEqual(self.js("()=>{document.querySelector(`#modalContent [onclick=\"brew('strength_elixir')\"]`).click();const i=state.inv.at(-1);return [i.id,i.value,state.resources.herbs,state.resources.raw_meat]}"),['strength_elixir',3,7,0])
        self.assertEqual(self.js("()=>{const f=getAllCompanionBonuses;getAllCompanionBonuses=()=>({...f(),rareRecipes:true});state.resources.raw_meat=1;brew('strength_elixir');return state.inv.filter(i=>i.id==='strength_elixir').map(i=>[i.value,i.count])}"),[[3,1],[4,1]])
        self.assertEqual(self.errors,[])

    def test_michani_nebere_z_maleho_stohu(self):
        self.priprav();self.assertEqual(self.js("()=>{cisto();state.resources.herbs=0;state.inv=[{id:'herbs',name:'B',count:1},{id:'herbs',name:'B',count:5}];brew('antidote');return state.inv.filter(i=>i.id==='herbs').map(i=>i.count)}"),[1,2])

    def test_okno_vlastnosti_anglicky(self):
        self.priprav('en')
        for a in ('str','end','agi','per','int','lck'):
            self.js("a=>showAttrInfo(a)",a);self.page.wait_for_timeout(250);t=self.js("document.getElementById('modalContent').innerText")
            for cesky in ('za bod','Odolnost','Poklad','spotřebu','náhodu','vybavení'): self.assertNotIn(cesky,t)
        self.assertEqual(self.errors,[])

    def test_legendarni_zbroj_a_cisla_celych_setu(self):
        self.priprav()
        self.assertEqual(self.js("()=>{const a=calculateMaxHp();state.equipped.armor={id:'legendary_armor',type:'armor',defense:45};return calculateMaxHp()-a}"),30)
        chybi=self.js("""()=>{const o=[];for(const [c,set] of Object.entries(CLASS_SETS)){cisto(c);const want={};for(const [s,p] of Object.entries(set.pieces))state.equipped[s==='accessory1'?'accessory':s]={...(ITEMS.find(i=>i.id===p.id)||p)};
            for(const b of [...Object.values(set.pieces).map(p=>p.bonus),set.setBonus2,set.setBonus3])for(const k in b||{})if(k!=='desc'&&k!=='name')want[k]=typeof b[k]==='number'?(want[k]||0)+b[k]:b[k];
            const g=getActiveSetEffects();for(const k in want)if(typeof want[k]==='number'?Math.abs((g[k]||0)-want[k])>1e-6:!g[k])o.push(c+'.'+k)}return o}""")
        self.assertEqual(chybi,[],'bonus setu slíbený v popisu se nedostane do výpočtu')

    def test_kradez_da_co_ukaze(self):
        self.priprav()
        for npc,i,kde in (('doc_harris',0,"state.inv.find(i=>i.id==='stimpack')?.count"),('vet_dasa',0,"state.inv.find(i=>i.id==='stimpack')?.count"),('grandma_marta',0,"state.resources.herbs"),('tech_mila',0,"state.resources.electronics")):
            n=self.js("async([n,i])=>{cisto();state.resources={};state.confirmed=true;PPVztahy.here=()=>true;Math.random=()=>.1;await attemptSteal(n,i);return "+kde+"}",[npc,i]);self.assertGreater(n or 0,0,npc)
        self.assertGreater(self.js("async()=>{state.stats.totalThefts=0;const a=state.char.totalXP||0;await attemptSteal('grandma_marta',1);return (state.char.totalXP||0)-a}"),49,'recept dá skutečné XP')
        for _ in range(3): self.assertTrue(self.js("()=>{const i=randomRareItem();return !!i&&!i.cantBuy&&i.type!=='quest'&&!isExclusiveItem(i)}"))

    def test_trezor_ma_poklady(self):
        self.priprav();self.assertEqual(self.js("()=>{const l=WORLD_LOCATIONS.find(l=>l.id==='ancient_vault');return generate3DLootBatch(l,400).length}"),400)
        self.assertEqual(self.js("()=>WORLD_LOCATIONS.flatMap(l=>(l.loot||[]).filter(x=>x!=='rare'&&!ITEMS.some(i=>i.id===x)).map(x=>l.id+':'+x))"),[])

if __name__=='__main__': unittest.main()
