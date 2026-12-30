"""Dovednosti společníků platí v boji stejně při automatickém i ručním ovládání."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh, test_schopnosti as sch
except ImportError: import test_krajina as zaklad, test_trziste as trh, test_schopnosti as sch

class Parta(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    boj=sch.Schopnosti.boj

    def priprav(self):
        self.boj("");self.js("""()=>{for(const n of ['combatAttackVisual','combatHitEffect','combatBubble','playCombatSound'])window[n]=()=>0;getCompanionStat=()=>100;
          window._pes=(rezim,klice,akce=2)=>{const id=Object.keys(COMPANION_SKILL_TREES).find(k=>Object.values(COMPANION_SKILL_TREES[k].trees).some(t=>t.skills.some(s=>s.id===klice[0])));
            state.companions=[{id,uniqueId:'p1',name:'Parťák',hp:100,maxHp:100,skills:klice,level:20,bond:50}];
            combatState.units=combatState.units.filter(u=>!u.isCompanion);const u={..._p,id:'pp',isPlayer:false,isCompanion:true,companionId:'p1',team:'player',name:'Parťák',hp:100,maxHp:100,damage:100,actionsLeft:akce,x:_p.x,y:_p.y};combatState.units.push(u);window._s=u;
            combatState.round=2;combatState._killStacks=0;_e.forEach(e=>{e.hp=e.maxHp=9000;e.alive=true;e.defense=0;e.bleeding=0});
            window._utok=(n=.999)=>{Math.random=()=>n;const b=_e.map(e=>e.hp);if(rezim==='ai')performCombatAttack(u,_e[1]);else{combatState.manualCompanions=true;combatState.selectedUnit=u;u.actionsLeft=Math.max(u.actionsLeft,akce);combatState._lastPlayerAttackAt=0;combatState._actionInProgress=false;combatState._turnLocked=false;playerAttackTarget(_e[1])}return _e.map((e,i)=>b[i]-e.hp)}}}""")

    def test_oba_rezimy(self):
        self.priprav();useA="()=>{useAction=(u,n=1)=>{u.actionsLeft-=n}}";self.js(useA)
        for r in ('ai','rucne'):
            with self.subTest(rezim=r):
                P=lambda *s:self.js("([r,k])=>_pes(r,k)",[r,list(s)])
                z=(P('warlord'),self.js("_utok()"))[1];self.assertGreater(z[1],50);self.assertEqual(sorted([z[0],z[2]]),[0,int(z[1]*.6)],'dva cíle')
                a=(P('avatar_of_war'),self.js("_utok()"))[1];self.assertTrue(a[0]>0 and a[2]>0,'tři cíle')
                P('beast_mode');self.assertEqual(self.js("[_utok(.999)[1]<150,_utok(.2)[1]>=170]"),[True,True],'dvojitý útok')
                P('assassinate');t=self.js("[_utok()[1],_utok()[1],_utok()[1]]");self.assertEqual(t[0],t[1]);self.assertGreater(t[2],t[0]*3,'každý třetí')
                P('lethal');self.js("()=>{_utok();_utok();_utok()}");self.assertEqual(self.js("[_e[1].bleeding,_e[1].bleedRounds]"),[8,3])
                P('overkill');self.js("()=>{_e[1].hp=10}");self.assertGreater(sum(self.js("_utok()")),40,'přeliv')
                P('death_dealer');n=self.js("_utok()[1]");self.assertAlmostEqual(self.js("()=>{_s.hp=40;return _utok()[1]}")/n,1.3,places=1)
                for d,hp in (('grim_reaper',100),('fate_master',100)):
                    P(d);self.js("h=>{_e[1].hp=h}",hp);x=self.js("()=>{const a=_s.actionsLeft;_utok("+('0' if d=='fate_master' else '.999')+");return [_s._bonusRound,_s.actionsLeft-a]}")
                    self.assertEqual(x[0],2,d)
                    if r=='rucne': self.assertEqual(x[1],0,'akce se vrátila')
        self.assertEqual(self.errors,[])

    def test_prvni_utok_krit_a_vztek_po_prezti(self):
        self.priprav();self.js("()=>{_pes('ai',['silent_death']);combatState.round=1}");a,b=self.js("[_utok()[1],_utok()[1]]");self.assertGreater(a,b*1.8)
        self.js("()=>_pes('ai',['undying'])");n=self.js("_utok()[1]");self.assertAlmostEqual(self.js("()=>{_s.hp=0;_tryUndyingSave(_s,combatState);return [_s.hp,_utok()[1]]}")[1]/n,1.5,places=1)
        self.js("()=>{combatState.round=9}");self.assertEqual(self.js("()=>{_s.hp=100;return _utok()[1]}"),n);self.assertEqual(self.errors,[])

    def test_technik(self):
        self.start('cs')
        self.js("()=>{window._t=s=>{state.companions=[{id:'engineer_npc',uniqueId:'t',name:'Technik',hp:90,maxHp:90,skills:s,level:20}];window._cachedDamage=null;return calculateDamage()}}")
        a=self.js("_t([])");self.assertEqual([self.js("_t(['turret'])"),self.js("_t(['siege_engine'])"),self.js("_t(['mech_suit'])")],[a,a,a],'věžička střílí sama, k útoku hráče nepřidává')
        self.js("()=>{closeModal();showAttackInfo()}");self.assertNotIn('Věžička',self.js("document.body.innerText"));self.tearDown();self.setUp()
        for sk,past,vez,robot in ((['trap','turret','robot'],(10,20),0,12),(['trap','siege_engine'],(30,50),20,0),(['mech_suit'],(50,80),0,35)):
            self.boj("state.companions=[{id:'engineer_npc',uniqueId:'t',name:'Technik',hp:90,maxHp:90,skills:%s,level:20}];"%sk)
            log=' '.join(self.js("combatState.log"));import re
            d=int(re.search(r"Past zasáhla .* za (\d+) DMG",log)[1]);self.assertTrue(past[0]<=d<=past[1],(sk,d));self.assertEqual(self.js("[combatState.turretDamage||0,combatState.robotDamage||0]"),[vez,robot],sk);self.tearDown();self.setUp()

if __name__=='__main__': unittest.main()
