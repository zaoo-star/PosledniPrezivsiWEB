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
        self.start('cs');self.js("()=>{Date.prototype.getHours=()=>12;state.time.hours=12;Object.assign(state.char,{name:'Karel',level:40,totalXP:getTotalXPForLevel(40),createdAt:1});state.confirmed=true;state.char.attrs={str:30,end:20,agi:20,per:30,int:20,lck:5,cha:5};state.char.hp=300;diceRoll=async()=>({success:true,total:20});Math.random=()=>.5;closeModal();"+priprava+"}")
        self.js("hp=>{const w=ENEMIES.find(e=>e.id==='raider');startCombatWithGroup([1,2,3].map(()=>({...w,hp,maxHp:hp,defense:0})),'normal',true)}",hp)
        for _ in range(10):
            if self.js("!!window.combatState?.units?.length"): break
            b=self.page.locator('button:visible',has_text='BOJ')
            if b.count(): b.last.click(force=True)
            self.page.wait_for_timeout(500)
        self.js("hp=>{triggerEnemyTurn=()=>{};const c=combatState;window._p=c.units.find(u=>u.isPlayer);window._e=c.units.filter(u=>u.team==='enemy');_e.forEach((u,k)=>{u.hp=u.maxHp=hp;u.defense=0;u.dodge=0;u.x=_p.x+1;u.y=_p.y+k-1});window._uder=()=>{window._cachedDamage=null;state.equipped.weapon={...ITEMS.find(i=>i.id==='axe'),damage:300};c.selectedUnit=_p;_p.actionsLeft=2;c._lastPlayerAttackAt=0;c._actionInProgress=false;const b=_e.map(u=>u.hp);playerAttackTarget(_e[1]);return _e.map((u,i)=>b[i]-u.hp)}}",hp)
    def schopnost(self,trida): self.boj("state.char.classId='"+trida+"';state.char.abilityLastUsed=0;state.combatBonuses={};useClassAbilityCore();closeModal();")

    def test_dungeon_boss_je_nejsilnejsi_a_nikdo_neni_zesileny_dvakrat(self):
        self.boj('');z=self.js("""async()=>{const chyby=[];let silnych=0;for(const [d,F] of Object.entries(DUNGEON_FLOORS))for(const f of F.floors){
            const l=F.level||10;Object.assign(state.char,{level:l,hp:1e6});state.time.days=25;state.dungeon={active:d,floor:f.floor};let g=null;const o=startCombatWithGroup;
            try{startCombatWithGroup=u=>{g=u};exploreDungeonFloor()}finally{startCombatWithGroup=o}
            const pred=g.map(e=>e.maxHp);window.combatState=null;startCombatWithGroup(g,'dungeon',true);for(let i=0;i<80&&!combatState;i++)await new Promise(r=>setTimeout(r,15));
            const E=combatState.units.filter(u=>u.team==='enemy');E.forEach((u,i)=>{if(u.isBoss){silnych++;if(u.maxHp!==pred[i])chyby.push(d+f.floor+' '+u.name+' '+pred[i]+'→'+u.maxHp)}});
            const h=E.find(u=>u.dungeonGuardian);if(f.boss&&!h)chyby.push(d+' bez bosse');if(h)for(const u of E)if(u!==h&&u.isPreScaled&&(u.maxHp>=h.maxHp||u.damage>h.damage))chyby.push(d+f.floor+' '+u.name+' silnější než boss')}
            return {chyby,silnych}}""")
        self.assertGreater(z['silnych'],40);self.assertEqual(z['chyby'],[]);self.assertEqual(self.errors,[])

    def test_povlaky_zbrane(self):
        # Jed, zápalná pasta i zesílený povlak: jeden boj z počítadla, účinek po celý boj – i v tom posledním.
        for priprava,zisk,jed,pole in (("",0,0,""),("state.weaponCoating={effect:'poison',uses:2}",0,6,"state.weaponCoating.uses"),("state.weaponCoating={effect:'fire',uses:1}",5,0,"state.weaponCoating"),("state.weaponBuff={damage:10,fights:1}",10,0,"state.weaponBuff")):
            self.boj(priprava);x=self.js("()=>{Math.random=()=>.999;const o=[];for(let i=0;i<3;i++){_e.forEach(e=>e.poisoned=0);o.push(Math.max(..._uder()),Math.max(..._e.map(e=>e.poisoned||0)))}return o}")
            if not priprava: zaklad_=x[0]
            else: self.assertEqual(x,[zaklad_+zisk,jed]*3,priprava);self.assertEqual(self.js(pole),1 if jed else None)
            self.assertEqual(self.errors,[]);self.tearDown();self.setUp()

    def test_mega_bomba_a_radiacni_vybuch(self):
        for trida,dmg in (('demolitionist',100),('mutant',35)):
            self.schopnost(trida);a=self.js("_uder()");self.assertEqual((a[0],a[2]),(dmg,dmg),trida);b=self.js("_uder()");self.assertEqual((b[0],b[2]),(0,0),'jen jednou');self.assertEqual(self.errors,[]);self.tearDown();self.setUp()

    def test_podminky_boje_plati_i_pro_utok_hrace(self):
        self.boj("");R="n=>{let x=Math.random;Math.random=()=>n;_e.forEach(u=>u.hp=9000);try{return _uder()[1]}finally{Math.random=x}}"
        z=self.js(R,.999);self.assertGreater(z,200)
        cm="m=>{combatState.combatModifier=m;combatState.round=1}";zmena=lambda m,n=.999:(self.js(cm,m),self.js(R,n))[1]
        self.assertAlmostEqual(zmena({'effect':'firstRound','value':.1})/z,1.1,places=1)
        self.js("()=>_e.forEach(u=>u.defense=100)");self.assertEqual(zmena({'effect':'defense','value':-.05})-zmena(None),5);self.js("()=>_e.forEach(u=>u.defense=0)")
        krit=self.js("calculateCritChance()");self.assertAlmostEqual(zmena(None,krit+.01)/z,1,places=1,msg='nad šancí už krit není');self.assertGreater(zmena({'effect':'crit','value':.15},krit+.01)/z,1.8)
        for m,sance in (({'effect':'accuracy','value':-.15},.15),({'effect':'miss','value':.1},.1),(None,0)):
            self.js(cm,m);self.assertAlmostEqual(self.js("manualMissChance(_p)"),sance)
        self.js("()=>{state.buffs.drunk={level:3,until:Date.now()+1e6}}");self.assertAlmostEqual(self.js("manualMissChance(_p)"),.2);self.assertEqual(self.js(R,.1),0,'opilý mine');self.js("()=>{state.buffs.drunk=null}")
        self.js("()=>{state.abyss={inProgress:true,activeModifiers:['double_dmg','fog']}}");self.assertAlmostEqual(self.js("manualMissChance(_p)"),.2);self.assertAlmostEqual(self.js(R,.999)/z,1.5,places=1);self.js("()=>{state.abyss=null}")
        self.js("()=>{combatState.terrain[_p.y][_p.x]={type:'glass',attackBonus:.1,name:'Střepy'}}");self.assertAlmostEqual(self.js(R,.999)/z,1.1,places=1);self.assertEqual(self.errors,[])

    def test_krit_z_doplnku_a_bot_jen_jednou(self):
        self.boj("state.inv.push({id:'leviathan_eye',type:'accessory',name:'Oko',bonus:{critChance:.15},count:1});state.equippedAccessory='leviathan_eye';state.char.attrs.per=5;state.char.attrs.lck=5;")
        z=self.js("()=>{Math.random=()=>.999;return _uder()[1]}");k=self.js("calculateCritChance()")
        self.assertAlmostEqual(self.js("k=>{Math.random=()=>k+.02;return _uder()[1]}",k)/z,1,places=1);self.assertGreater(self.js("k=>{Math.random=()=>k-.02;return _uder()[1]}",k)/z,1.8)

    def test_souhra_a_poprava_spolecnika(self):
        self.boj("");z=self.js("()=>{Math.random=()=>.999;return _uder()[1]}")
        self.js("()=>{const g=getAllCompanionBonuses;getAllCompanionBonuses=()=>({...g(),synergyBonus:.25,executeBonus:.25})}")
        self.assertAlmostEqual(self.js("_uder()[1]")/z,1.25,places=2);self.js("()=>{_e[1].hp=2240}");self.assertAlmostEqual(self.js("_uder()[1]")/z,1.5625,places=2)

    def test_sud_pod_cilem_vybuchne(self):
        self.boj("",400);self.js("()=>{Math.random=()=>.999;_e[1].hp=60;combatState.terrain[_e[1].y][_e[1].x]={type:'barrel',explode:true,name:'Výbušný sud',i:6}}")
        k=self.js("state.stats.enemiesKilled||state.stats.kills||0");d=self.js("_uder()");self.page.wait_for_timeout(600)
        self.assertGreater(d[0],0,'výbuch zasáhl souseda');self.assertFalse(self.js("_e[1].alive"));self.assertEqual(self.js("combatState.terrain[_e[1].y][_e[1].x].type"),'scorched')
        self.js("()=>{_e[0].hp=_e[2].hp=1;_e[0].x=_e[2].x=_p.x+1;for(const u of [_e[0],_e[2]]){combatState.selectedUnit=_p;_p.actionsLeft=2;combatState._lastPlayerAttackAt=0;combatState._actionInProgress=false;playerAttackTarget(u)}}")
        for _ in range(16):
            self.page.wait_for_timeout(400)
            if 'VÍTĚZSTVÍ' in self.js(OKNO).upper(): break
        self.assertIn('VÍTĚZSTVÍ',self.js(OKNO).upper());self.assertEqual(self.errors,[])

    def test_ochranna_vybava_a_runy(self):
        self.boj("");self.js("""()=>{for(const n of ['combatAttackVisual','combatHitEffect','combatBubble','playCombatSound'])window[n]=()=>0;
          window._zasah=(kdo={},n=.999)=>{Math.random=()=>n;state.char.maxHp=_p.maxHp=300;state.char.hp=_p.hp=300;_p.alive=true;_p.stunned=false;_p.poisoned=0;state.char.stunCooldown=0;for(const k of ['canStun','canPoison','poisonDamage','weapon','enemyId'])delete _e[0][k];Object.assign(_e[0],{damage:100,hp:9000,alive:true},kdo);performCombatAttack(_e[0],_p);return 300-_p.hp};
          window._ber=(slot,sp)=>{state.equipped={};if(slot)state.equipped[slot]={id:'x',type:slot,special:sp,defense:0}}}""")
        z=self.js("()=>{_ber();state.char.attrs.end=5;state.char.attrs.agi=5;return _zasah()}")
        for sp,kdo in (('insulated',{'enemyId':'electric_mutant','weapon':'elektřina'}),('fireproof',{'enemyId':'fire_mutant','weapon':'žhavé pařáty'})):
            self.assertAlmostEqual(self.js("([s,k])=>{_ber('armor',s);return _zasah(k)}",[sp,kdo])/z,.3,places=1,msg=sp);self.assertEqual(self.js("()=>_zasah()"),z,'jiného nepřítele netlumí')
        self.assertTrue(self.js("()=>{_ber();_zasah({canStun:true},.06);return _p.stunned}"));self.assertFalse(self.js("()=>{_ber('helmet','flash_protect');_zasah({canStun:true},.06);return _p.stunned}"))
        self.assertEqual(self.js("()=>{_ber();_zasah({poisonDamage:10});const a=_p.poisoned;_ber('armor','mutant');_zasah({poisonDamage:10});const b=_p.poisoned;_ber('helmet','gas_filter');_zasah({poisonDamage:10});return [a,b,_p.poisoned]}"),[10,5,0])
        self.assertEqual(self.js("()=>{_ber();state.activeRunewords=['rw_stin'];const r=[_zasah({},.18)>0,_zasah({},.16)];state.activeRunewords=['rw_tvrz'];_zasah({},.5);r.push(_p.defense-_zakl());state.activeRunewords=[];return r}".replace("_zakl()","5")),[True,0,10])
        self.assertEqual(self.errors,[])

    def test_otrava_spolecnika_neotravi_hrace(self):
        self.boj("");self.assertEqual(self.js("()=>{Math.random=()=>.999;state.char.poisoned=0;const s={..._p,id:'pes',isPlayer:false,isCompanion:true,team:'player',name:'Pes',hp:100,maxHp:100,poisoned:0,defense:0};combatState.units.push(s);Object.assign(_e[0],{damage:20,poisonDamage:8});performCombatAttack(_e[0],s);return [s.poisoned,state.char.poisoned||0]}"),[8,0]);self.assertEqual(self.errors,[])

    def test_granaty_demolicniho_experta(self):
        G="async()=>{state.inv=[{id:'grenade',type:'throwable',name:'Granát',count:5}];combatState._actionInProgress=false;combatState.selectedUnit=_p;_p.actionsLeft=2;const a=_e[0].hp;await throwGrenade('grenade');return [a-_e[0].hp,state.inv[0].count]}"
        self.boj("state.char.classId='raider';");self.js("()=>{Math.random=()=>.5}");a=self.js(G);self.tearDown();self.setUp()
        self.boj("state.char.classId='demolitionist';");self.js("()=>{Math.random=()=>.5}");b=self.js(G);self.assertGreater(a[0],20);self.assertGreater(b[0]/a[0],1.35)
        self.js("()=>{diceRoll=async()=>({success:false,fumble:true,d:1})}");self.assertGreater(self.js(G)[0],0,'nikdy neselže');self.assertEqual(self.errors,[])

    def test_elixir_a_leceni_v_boji(self):
        self.boj("");self.js("()=>{state.inv=[{id:'crystal_elixir',type:'consumable',name:'Silný elixír',effect:'all_stats',value:10,count:1}];Math.random=()=>.999}")
        a=self.js("_uder()[1]");self.js("()=>{combatState._actionInProgress=false;combatState.selectedUnit=_p;_p.actionsLeft=2;useCombatBuff('crystal_elixir')}")
        self.assertAlmostEqual(self.js("(state.buffs.allStats.until-Date.now())/36e5"),1,places=2);self.assertGreater(self.js("_uder()[1]"),a+15);self.assertEqual(self.js("state.inv.length"),0)
        L="()=>{state.inv=[{id:'medkit',type:'consumable',name:'Lékárnička',effect:'health',value:40,count:1}];state.char.maxHp=_p.maxHp=900;_p.hp=100;combatState._actionInProgress=false;combatState.selectedUnit=_p;_p.actionsLeft=2;useItemInCombat('medkit');return [_p.hp-100,healingPreview({value:40}).healAmount]}"
        x=self.js("()=>{state.equipped.armor={id:'v',type:'armor',special:'medic',defense:1};return ("+L+")()}");self.assertEqual(x[0],x[1]);self.assertGreater(x[0],60);self.assertEqual(self.errors,[])

    def test_fenix_vstane_i_kdyz_spolecnik_bojuje(self):
        self.boj("");x=self.js("()=>{state.equipped.armor={id:'f',type:'armor',special:'phoenix',defense:1};const s={..._p,id:'pes',isPlayer:false,isCompanion:true,name:'Pes',hp:100,maxHp:100};combatState.units.push(s);const smrt=()=>{_p.hp=0;_p.alive=false;const k=checkCombatEnd();return [_p.alive,_p.hp>0,k]};return [smrt(),smrt()]}")
        self.assertEqual(x,[[True,True,False],[False,False,False]]);self.assertEqual(self.errors,[])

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
