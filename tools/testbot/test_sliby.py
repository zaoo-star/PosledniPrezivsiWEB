"""Co postavy a léčebna slíbí, musí platit. Okno s koncem příběhu se nesmí hned zavřít."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh
OKNO="document.getElementById('modalContent').innerText"

class Sliby(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    DMG="()=>{window._cachedDamage=null;return calculateDamage()}"

    def test_novak_a_vestba_pridaji_poskozeni(self):
        self.start('cs');a=self.js(self.DMG);self.js("()=>getMilitaryTraining()");b=self.js(self.DMG);self.assertGreaterEqual(b-a,4)
        self.js("()=>{const r=Math.random;Math.random=()=>0.21;state.lastFortune=0;getFortune();Math.random=r}");self.assertGreater(self.js(self.DMG),b)
        self.js("()=>{state.fortuneDamageUntil=Date.now()-1}");self.assertEqual(self.js(self.DMG),b,'věštba po 24 h skončí')

    def test_marta_zlevni_jen_super_stimpak(self):
        self.start('cs');C="()=>['super_stim','bandage'].map(id=>CRAFTING.find(r=>r.id===id)).filter(Boolean).map(r=>craftCosts(r,1).reduce((s,c)=>s+c.cost,0))"
        a=self.js(C);self.js("()=>learnSecretRecipe()");b=self.js(C);self.assertEqual(a[0],11);self.assertEqual(b[0],6);self.assertEqual(a[1:],b[1:])

    def test_viktor_prida_ctvrtinu_koristi(self):
        self.start('cs');L="()=>{state.resources={};for(let i=0;i<40;i++)giveHuntLoot({id:'x',name:'x',loot:{meat:3},xp:1});return state.resources.raw_meat}"
        a=self.js(L);self.js("()=>getHuntingTips()");b=self.js(L);self.assertEqual(a,80);self.assertTrue(88<=b<=112,b)

    def test_lecebna_da_imunitu_na_48_hodin(self):
        self.start('cs');I="DISEASES.filter(d=>isImmuneTo(d.id)).length===DISEASES.length"
        self.js("()=>{state.diseases={active:[{id:'flu'}],immune:[],totalCured:0};state.money=9999;state.lastFactionDiseaseCureTime=0;doFactionHeal('disease')}")
        self.assertTrue(self.js(I));self.js("()=>{state.diseaseImmunityUntil=Date.now()-1}");self.assertFalse(self.js(I))

    def test_vitezny_konec_pribehu_zustane_na_obrazovce(self):
        for k,n in (('kory','KORYHO'),('koudy','KOUDYHO')):
            self.start('cs');self.js("""k=>{const [id]=Object.entries(NPC_QUESTS).find(([,q])=>q.reward?.['karma_'+k]>0&&q.requirement.money||q.reward?.['karma_'+k]>0&&q.requirement.resource);window._id=id;const q=NPC_QUESTS[id];
                state.storyKarma={kory:0,koudy:0,questsDone:{kory:0,koudy:0}};state.storyKarma[k]=99;state.storyKarma.questsDone[k]=3;state.npcQuests={[k]:{id,completed:[]}};state.money=5000;if(q.requirement.resource)state.resources[q.requirement.resource]=q.requirement.amount;turnInStoryQuest(k,id)}""",k)
            self.page.wait_for_timeout(300);self.assertIn(n+' VÍTĚZSTVÍ',self.js(OKNO).upper())
            m=self.js("state.money");self.js("k=>turnInStoryQuest(k,_id)",k);self.assertEqual(self.js("state.money"),m,'podruhé odevzdat nejde');self.assertEqual(self.errors,[])
            self.tearDown();self.setUp()

    def test_nova_uroven_reputace_pocka_na_volnou_obrazovku(self):
        self.start('cs');self.js("()=>{closeModal();state.factions={military:18};changeReputation('military',10,'x');showModal('Trénink','hotovo')}")
        self.page.wait_for_timeout(1700);self.assertIn('hotovo',self.js(OKNO));self.js("()=>closeModal()");self.page.wait_for_timeout(1700);self.assertIn('REPUTACE',self.js(OKNO).upper())

    def test_dvoji_klepnuti_v_tombole_a_pokeru(self):
        self.start('cs');self.js(trh.DB,{'tombola':{'active':{'status':'active','name':'T','ticketPrice':100,'endsAt':9e12,'maxTickets':20,'maxTicketsPerPlayer':20,'tickets':{}}},'pokerTables':{'s':{'maxBuyIn':1000,'state':'waiting','players':{'Karel':{'chips':100,'initialBuyIn':100}}}}})
        r=self.js("""async()=>{const f=firebaseDB.ref;firebaseDB={ref:p=>{const x=f(p);return {...x,once:async(...a)=>{await new Promise(r=>setTimeout(r,30));return x.once(...a)}}}};getPlayerName=()=>'Karel';state.char.name='Karel';state.char.level=30;state.money=150;state.inv=[];
            await Promise.all([buyTombolaTicket(1),buyTombolaTicket(1)]);const a=[state.money,_db.tombola.active.tickets.Karel?.count];state.money=1000;state._pokerDailyBuyIn=0;_currentPokerTable='s';await Promise.all([pokerRebuy(200),pokerRebuy(200)]);return [a,[state.money,_db.pokerTables.s.players.Karel.chips]]}""")
        self.assertEqual(r,[[50,1],[800,300]])

if __name__=='__main__': unittest.main()
