"""Placení, pozemky, sklad a odměny: nic zadarmo, nic dvakrát, nic se neztratí."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh

def zem(**k): return {'owner':'Pepa','claimedAt':1000,'boughtAt':1000,'ownerCharCreatedAt':900,'locationName':'Les','pendingEarnings':0,'buildings':{'storage':{'id':'storage'}},**k}

class Penize(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    def go(self,d=None):
        self.start();self.js(trh.DB,d or {});self.js("""()=>{state.inv=[];state.money=5000;state.char.createdAt=Date.now()-9e6;window.landOwnershipCache=JSON.parse(JSON.stringify(_db.landOwnership||{}));window.landOwnershipCacheTime=Date.now();showLandsOverview=async()=>{};loadLandOwnership=()=>{};checkAchievements=()=>{};window._sl=0;showLandStorage=async()=>{_sl++}}""")
    def penize(self): return self.js("state.money")

    def test_frakcni_sluzby_se_plati(self):
        self.go();self.js("()=>{state.factions={};for(const k of ['traders','military','survivors','scientists','mutants'])state.factions[k]=60;isPoliticalFreeHealing=()=>false;getFactionBonuses=()=>({})}")
        for co,cena in (("giveFactionGift('traders')",100),("buyMutationStabilizer()",750),("getRadiationMap()",100)):
            p=self.penize();self.js("()=>{"+co+"}");self.assertEqual(p-self.penize(),cena,co)
        zdroj=self.js("document.documentElement.outerHTML");self.assertNotIn('addMoney(-',zdroj)

    def test_pozemek_od_hrace_zaplati_jeden_a_zustane_mu(self):
        self.go({'landOwnership':{'l':zem(offer={'seller':'Eva','price':800,'active':True},owner='Eva')},'players':{'Eva':{'pendingMoney':10}}})
        self.js("()=>Promise.all([buyLandFromPlayer('l',800),buyLandFromPlayer('l',800)])")
        self.assertEqual(self.penize(),4200);self.assertEqual(self.js("_db.players.Eva.pendingMoney"),810);self.assertEqual(self.js("_db.landOwnership.l.owner"),'Pepa');self.assertNotIn('offer',self.js("_db.landOwnership.l"))
        self.js("()=>{_db.landOwnership.l.pendingEarnings=70;return withdrawLandEarnings('l')}")
        self.assertEqual(self.penize(),4270);self.assertEqual(self.js("_db.landOwnership.l?.owner"),'Pepa','koupený pozemek nesmí zmizet')

    def test_pozemek_uz_koupil_nekdo_jiny(self):
        self.go({'landOwnership':{'l':zem(owner='Jan')}});self.js("()=>buyLandFromPlayer('l',800)");self.assertEqual(self.penize(),5000);self.assertEqual(self.js("_db.landOwnership.l.owner"),'Jan')

    def test_prodej_systemu_jen_vlastni_a_jednou(self):
        self.go({'landOwnership':{'l':zem()}});c=self.js("Math.floor(calculateLandValue(getLandData('l')).total*.5)")
        self.js("()=>Promise.all([sellLandToSystem('l'),sellLandToSystem('l')])");self.assertEqual(self.penize(),5000+c)
        self.js("()=>{_db.landOwnership.l={owner:'Eva'};window.landOwnershipCache.l={owner:'Pepa'};return sellLandToSystem('l')}");self.assertEqual(self.js("_db.landOwnership.l.owner"),'Eva')

    def test_prijem_jen_jednou(self):
        self.go({'landOwnership':{'l':zem(claimedAt=9e15,boughtAt=9e15,ownerCharCreatedAt=9e15,pendingEarnings=300)}})
        self.js("()=>Promise.all([withdrawLandEarnings('l'),withdrawLandEarnings('l')])");self.assertEqual(self.penize(),5300)

    def test_sklad_na_pozemku(self):
        self.go({'landOwnership':{'l':zem()}});self.js(trh.MEC);self.js("()=>{state.inv.push({id:'medkit',name:'L',type:'consumable',icon:'x',count:3});delete state.inv[1].rarity}")
        self.js("async()=>{await putToLandStorage('l',1);await putToLandStorage('l',0)}");self.assertEqual(self.js("[state.inv.length,_db.landOwnership.l.storage.length]"),[0,2])
        self.js("()=>Promise.all([takeFromLandStorage('l',1),takeFromLandStorage('l',1)])");self.assertEqual(self.js("state.inv.length"),1)
        z=self.js("state.inv[0]");self.assertEqual((z['damage'],z.get('_smithyUpgrades'),z.get('enchantment'),z.get('durability')),(99,3,'fire',40))
        self.js("()=>{state.equipped.weapon=state.inv[0];return putToLandStorage('l',0)}");self.assertEqual(self.js("state.inv.length"),1,'nasazená věc zůstává')

    def test_stavba_se_plati_jednou_a_pri_chybe_vrati(self):
        self.go({'landOwnership':{'l':zem(buildings={})}});self.js("()=>{for(const b of Object.values(LAND_CONFIG.buildings))for(const r in b.cost)if(r!=='money')state.resources[r]=9999}")
        cena=self.js("LAND_CONFIG.buildings.campfire.cost.money||0");d=self.js("({...state.resources})")
        self.js("()=>{_spadni=1;return buildOnLand('l','campfire')}");self.assertEqual(self.penize(),5000);self.assertEqual(self.js("({...state.resources})"),d)
        self.js("()=>{_spadni=0;return Promise.all([buildOnLand('l','campfire'),buildOnLand('l','campfire')])}");self.assertEqual(self.penize(),5000-cena)

    def test_poklad_a_odmena_jen_jednou(self):
        self.go({'treasure':{'endTime':9e15,'locationId':'shelter','money':500},'notifications':{'Pepa':{'k':{'type':'admin_reward','money':1000}}}})
        self.js("()=>Promise.all([claimTreasure(),claimTreasure()])");self.assertEqual(self.penize(),5500)
        self.js("async()=>{const r=_db.notifications.Pepa.k;processAdminReward({...r},'k');processAdminReward({...r},'k');await new Promise(r=>setTimeout(r,900))}");self.assertEqual(self.penize(),6500)

    def test_platba_za_sluzbu_dojde_majiteli(self):
        self.go({'landOwnership':{'l':zem(owner='Eva',buildings={'rest_stop':{'id':'rest_stop'}},fees={'rest_stop':25},pendingEarnings=5)}})
        self.js("()=>useLandService('l','rest_stop')");self.assertEqual(self.penize(),4975);l=self.js("_db.landOwnership.l")
        self.assertEqual((l['pendingEarnings'],l['totalEarnings'],l['visitors'],l['buildingStats']['rest_stop']),(30,25,1,{'uses':1,'earnings':25}))

if __name__=='__main__': unittest.main()
