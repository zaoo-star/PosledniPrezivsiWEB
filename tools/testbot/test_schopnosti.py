"""Schopnosti tříd a bonusy společníků musí platit v dnešním boji, při skutečném útoku hráče (playerAttackTarget)."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh
OKNO="document.getElementById('modalContent').innerText"

class Schopnosti(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    def boj(self,priprava='',hp=9000):
        self.start('cs');self.js("()=>{Object.assign(state.char,{name:'Karel',level:40,createdAt:1});state.confirmed=true;state.char.attrs={str:30,end:20,agi:20,per:30,int:20,lck:5,cha:5};state.char.hp=300;diceRoll=async()=>({success:true,total:20});Math.random=()=>.5;closeModal();"+priprava+"}")
        self.js("hp=>{const w=ENEMIES.find(e=>e.id==='raider');startCombatWithGroup([1,2,3].map(()=>({...w,hp,maxHp:hp,defense:0})),'normal',true)}",hp)
        for _ in range(10):
            if self.js("!!window.combatState?.units?.length"): break
            b=self.page.locator('button:visible',has_text='BOJ')
            if b.count(): b.last.click(force=True)
            self.page.wait_for_timeout(500)
        self.js("hp=>{triggerEnemyTurn=()=>{};const c=combatState;window._p=c.units.find(u=>u.isPlayer);window._e=c.units.filter(u=>u.team==='enemy');_e.forEach((u,k)=>{u.hp=u.maxHp=hp;u.defense=0;u.dodge=0;u.x=_p.x+1;u.y=_p.y+k-1});window._uder=()=>{window._cachedDamage=null;state.equipped.weapon={...ITEMS.find(i=>i.id==='axe'),damage:300};c.selectedUnit=_p;_p.actionsLeft=2;c._lastPlayerAttackAt=0;c._actionInProgress=false;const b=_e.map(u=>u.hp);playerAttackTarget(_e[1]);return _e.map((u,i)=>b[i]-u.hp)}}",hp)
    def schopnost(self,trida): self.boj("state.char.classId='"+trida+"';state.char.abilityLastUsed=0;state.combatBonuses={};useClassAbilityCore();closeModal();")

    def test_mega_bomba_a_radiacni_vybuch(self):
        for trida,dmg in (('demolitionist',100),('mutant',35)):
            self.schopnost(trida);a=self.js("_uder()");self.assertEqual((a[0],a[2]),(dmg,dmg),trida);b=self.js("_uder()");self.assertEqual((b[0],b[2]),(0,0),'jen jednou');self.assertEqual(self.errors,[]);self.tearDown();self.setUp()

    def test_pevnostni_amulet_tlumi_zasahy(self):
        self.boj("");R="()=>{Math.random=()=>.999;state.char.hp=_p.hp=300;_e[0].damage=60;performCombatAttack(_e[0],_p);return 300-_p.hp}"
        a=self.js(R);b=self.js("()=>{state.inv.push({id:'fortress_pendant',type:'accessory',name:'Pevnostní amulet',bonus:{damageReduction:.5},count:1});state.equippedAccessory='fortress_pendant';return ("+R+")()}")
        self.assertGreater(a,20);self.assertAlmostEqual(b/a,.5,delta=.06);self.assertEqual(self.errors,[])

    def test_krvava_lazen_jed_a_mysl(self):
        self.schopnost('berserker');a=self.js("_uder()");self.assertGreater(a[0],50);self.assertEqual(a[0],a[2]);self.assertEqual(self.js("_uder()")[0],0);self.tearDown();self.setUp()
        self.schopnost('alchemist');self.js("_uder()");self.assertTrue(self.js("_e.every(u=>u.poisoned>0)"));self.tearDown();self.setUp()
        self.schopnost('psychic');self.js("_uder()");self.assertEqual(self.js("[_e[1].stunned===true,state.combatBonuses.mindBlast]"),[True,False])

    def test_bomba_ktera_zabije_vsechny_ukonci_boj_vyhrou(self):
        self.boj("state.char.classId='demolitionist';state.char.abilityLastUsed=0;state.combatBonuses={};useClassAbilityCore();closeModal();",20);self.js("_uder()");self.assertTrue(self.js("_e.every(u=>!u.alive)"))
        for _ in range(16):
            self.page.wait_for_timeout(400)
            if 'VÍTĚZSTVÍ' in self.js(OKNO).upper(): break
        self.assertIn('VÍTĚZSTVÍ',self.js(OKNO).upper());self.assertEqual(self.errors,[])

    def test_kazajka_na_zvirata_a_valecnik_na_bosse(self):
        self.boj('',900000);self.js("()=>{for(let i=0;i<3;i++)_uder();const f=getActiveSetEffects,g=getAllCompanionBonuses;window._b={};getActiveSetEffects=()=>({...f(),animalDamage:_b.z||0});getAllCompanionBonuses=()=>({...g(),bossDamageBonus:_b.v||0});window._pomer=(jmeno,boss,b)=>{_e[1].name=jmeno;_e[1].isBoss=boss;_b={};const a=_uder()[1];_b=b;const c=_uder()[1];return c/a}}")
        for args,cil in ((['Vlk',False,{'z':.5}],1.5),(['Nájezdník',False,{'z':.5}],1),(['Boss',True,{'v':.2}],1.2),(['Nájezdník',False,{'v':.2}],1)): self.assertAlmostEqual(self.js("a=>_pomer(...a)",args),cil,delta=.03,msg=str(args))

    def test_dovednosti_spolecniku_po_vyhre(self):
        def vyhra(x):
            self.boj(x);self.js("()=>{state.status.radiation=50;window._m=state.money;checkAchievements=()=>{};_e.forEach(u=>{u.hp=0;u.alive=false});Math.random=()=>.3;handleCombatVictory()}");self.page.wait_for_timeout(500);return self.js("state.money-_m")
        a=vyhra("getAllCompanionBonuses=(f=>()=>({...f(),fetchLoot:false,stealChance:0,moneyBonus:0,doubleMoneyLoot:false,radReduction:0}))(getAllCompanionBonuses);");self.assertNotIn('Aport',self.js(OKNO));self.tearDown();self.setUp()
        b=vyhra("getAllCompanionBonuses=(f=>()=>({...f(),fetchLoot:true,stealChance:1,moneyBonus:.5,doubleMoneyLoot:true,radReduction:.2,cureDisease:true}))(getAllCompanionBonuses);state.diseases={active:[{id:DISEASES[0].id,startedAt:Date.now()}],immune:[],totalCured:0};state.helpingSurvivor=Date.now();")
        self.assertEqual(b,a*3);self.assertIn('Aport',self.js(OKNO));self.assertIn('Krádež',self.js(OKNO));self.assertAlmostEqual(self.js("state.status.radiation"),40,delta=1);self.assertEqual(self.js("getActiveDiseases().length"),0)
        self.js("()=>{_cleanupCombatState();closeModal()}");self.page.wait_for_timeout(1700);self.assertIn('děkuje za záchranu',self.js(OKNO));self.assertEqual(self.errors,[])

if __name__=='__main__': unittest.main()
