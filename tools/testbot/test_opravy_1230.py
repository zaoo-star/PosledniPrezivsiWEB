"""Chyby nahlášené hráči a nalezené kontrolou dat 30. 12.: zvěř z lovu, mutace, vozidla, opravy, obchodníci."""
import os,unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

class Opravy(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def foto(self,n):
        if os.environ.get('FOTO'): self.page.wait_for_timeout(700);self.page.screenshot(path=os.environ['FOTO']+'/'+n+'.png')

    def test_zver_z_lovu_v_boji(self):
        for zvire,model in (('bear','medved'),('boar','medved'),('wolf_pack','vlk'),('mutant_beast','bestie')):
            self.start()
            # opravdu minout: zvíře zaútočí samo a jen jedno
            self.js("""id=>{state.companions=[];state.skills_secondary={hunting:0};checkHuntingLoadout=()=>({ammoType:null,text:''});
              const r=Math.random;Math.random=()=>.99;huntAnimal(id);Math.random=r}""",zvire)
            self.page.wait_for_function("window.combatState?.units?.some(u=>u.team==='enemy')");self.page.wait_for_timeout(1500)
            self.assertEqual(self.js("combatState.units.filter(u=>u.team==='enemy').length"),1,zvire)
            self.assertEqual(self.js("PPTvorove.unit(combatState.units.find(u=>u.team==='enemy')).name"),model,zvire);self.foto('lov-'+zvire)
            pred=self.js("[state.resources.raw_meat||0,state.resources.leather||0,state.resources.fur||0]")
            self.js("()=>{combatState.units.filter(u=>u.team==='enemy').forEach(u=>{u.hp=0;u.alive=false});handleCombatVictory()}");self.page.wait_for_timeout(1500)
            po=self.js("[state.resources.raw_meat||0,state.resources.leather||0,state.resources.fur||0]")
            cekam=self.js("id=>{const l=HUNTABLE_ANIMALS.find(x=>x.id===id).loot,k=state.char.classId==='hunter'?2:1,n=x=>x?Math.max(1,Math.floor(x*.7*k)):0;return [n(l.meat),n(l.leather),n(l.fur)]}",zvire)
            self.assertEqual([b-a for a,b in zip(pred,po)],cekam,zvire);self.foto('lov-korist-'+zvire)
            self.assertEqual(self.errors,[])

    def test_utok_zvirat_jsou_zvirata(self):
        self.start()
        jmena=self.js("""()=>{const o=new Set(),e=RANDOM_EVENTS.find(x=>x.id==='animal_attack'),m=showModal;showModal=(t,h)=>o.add(h.match(/startCombat\\(\\{id: '(\\w+)'/)[1]);
          for(let i=0;i<400;i++)e.trigger();showModal=m;return [...o]}""")
        self.assertGreater(len(jmena),4)
        self.assertTrue(set(jmena)<=set('rat giant_rat mutant_rat wild_dog feral_cat snake bat wolf'.split()),jmena)

    def test_mutace(self):
        self.start()
        r=self.js("""()=>{const o={},g=getCurrentDayPhase;state.equipped.weapon={id:'x',type:'weapon',damage:200,durability:100,maxDurability:100,name:'x'};
          state.weather.current='cloudy';const d=(m,p)=>{state.mutations=m;getCurrentDayPhase=()=>DAY_PHASES.find(x=>x.id===p);window._cachedDamage=null;return calculateDamage()};
          o.den=d([],'day');o.noc=d([],'night');o.nvden=d(['night_vision'],'day');o.nvnoc=d(['night_vision'],'night');o.nvusvit=d(['night_vision'],'dawn')===d([],'dawn');getCurrentDayPhase=g;
          state.mutations=[];o.per=getEffectiveAttr('per');state.mutations=['eagle_eyes'];o.per2=getEffectiveAttr('per');
          state.char.classId='mutant';state.mutations=['radiation_immunity','toxic_blood','thick_skin'];checkInvalidMutant();o.mut=state.mutations;return o}""")
        self.assertGreater(r['nvnoc'],r['noc']);self.assertLess(r['nvden'],r['den']);self.assertTrue(r['nvusvit'])
        self.assertEqual(r['per2']-r['per'],3)
        self.assertEqual(len(set(r['mut'])),5);self.assertIn('thick_skin',r['mut'])
        self.assertTrue(self.js("state.mutations.every(id=>MUTATIONS.some(m=>m.id===id))"))
        self.assertEqual(self.errors,[])

    def test_cena_opravy_zbrane(self):
        self.start()
        r=self.js("""()=>{state.companions=[];if(state.settlement)state.settlement.settlers=[];const w={...ITEMS.find(i=>i.id==='sword'),durability:20,maxDurability:100};state.inv=[w];state.equipped.weapon=null;
          const old=getSkillLevel;getSkillLevel=n=>n==='repair'?1:old(n);state.money=100;showWeaponOptionsByIndex(0);
          const b=document.querySelector('#modal button[onclick^="repairItemForMoney"]');const cena=+b.innerText.match(/\\d+/)[0],lze=!b.disabled;repairItemForMoney(0);getSkillLevel=old;return [cena,lze,100-state.money,w.durability]}""")
        self.assertEqual(r,[100,True,100,100])

    def test_dekoder_ma_tlacitko(self):
        self.start()
        self.assertIn('showRuneDecoder()',self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='rune_decoder')}];showComponentOptionsByIndex(0);return document.querySelector('#modal').innerHTML}"))

    def test_obchodnici_chodi_casteji(self):
        self.start()
        r=self.js("""()=>{let n=0;const t=triggerSettlementEvent;triggerSettlementEvent=e=>{if(e.id==='merchant')n++};const hp=hasPower;hasPower=()=>true;
          state.settlement=state.settlement||{};Object.assign(state.settlement,{settlers:[{type:'farmer'},{type:'medic_s'},{type:'guard'}],morale:50,activeEvent:null});state.base=[];
          const m=b=>{n=0;state.settlement.buildings=b;for(let i=0;i<9000;i++){state.settlement.lastEventTime=0;state.settlement.activeEvent=null;checkSettlementEvents()}return n};
          const o=[m([]),m(['comms']),m(['trade_caravan_hub'])];triggerSettlementEvent=t;hasPower=hp;return o}""")
        self.assertGreater(r[0],300,r);self.assertAlmostEqual(r[1]/r[0],1.5,delta=.25,msg=r);self.assertAlmostEqual(r[2]/r[0],2,delta=.35,msg=r)

    def test_korist_existuje(self):
        self.start()
        self.assertEqual(self.js("""()=>{const I=new Set(ITEMS.map(i=>i.id)),R=new Set(Object.keys(RESOURCE_NAMES)),K='weapon rare_weapon legendary_weapon armor rare_armor legendary_armor legendary legendary_item rare rare_item ammo medkit food radaway radx tech unique stimpak stimpack poison acid money'.split(' '),o=[];
          const z=(n,l)=>(Array.isArray(l)?l:[]).forEach(x=>{if(!I.has(x)&&!R.has(x)&&!K.includes(x))o.push(n+':'+x)});
          ENEMIES.forEach(e=>z(e.id,e.loot));Object.entries(DUNGEON_BOSSES).forEach(([k,e])=>z(k,e.loot));Object.entries(DUNGEON_FLOORS).forEach(([k,d])=>(d.floors||d).forEach(f=>z(k,f.loot)));return o}"""),[])

if __name__=='__main__': unittest.main()
