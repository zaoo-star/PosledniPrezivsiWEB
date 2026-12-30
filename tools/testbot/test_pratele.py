"""Přátelé: databáze je jediná pravda, odebraný i přejmenovaný ze seznamu zmizí. Služba na pozemku nečeká na síť."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh, test_jmeno as jm
except ImportError: import test_krajina as zaklad, test_trziste as trh, test_jmeno as jm

class Pratele(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    def go(self,db,mistni='[]'):
        self.start('cs');self.js(trh.DB,db)
        self.js('''l=>{const r=firebaseDB.ref;window._posl={};const w=(p,x)=>({...x,on:(e,f)=>{const s=()=>r(p).once('value').then(f);_posl[p]=s;s()},off:()=>{},orderByChild:f=>w(p,x.orderByChild(f)),limitToLast:n=>w(p,x)});firebaseDB={ref:p=>w(p,r(p))};
            window._ok=[];notifySuccess=(a,b)=>_ok.push(a+'|'+b);notifyWarning=(a,b)=>_ok.push('!'+a+'|'+b);localStorage.setItem('friendsList_Karel',l);localStorage.removeItem('ppFriendsSynced_Karel');
            window._ppBoundName=window._friendsName=undefined;state.char.name='Karel';state.confirmed=true;state.char.createdAt=0;currentUser=null;initFriendsSystem()}''',mistni)
        self.page.wait_for_timeout(250)

    def test_odebrany_a_prejmenovany_zmizi(self):
        self.go({'friends':{'Karel':{'Eva':{'name':'Eva'},'Pepa':{'name':'Pepa'}}}},'["Duch"]')
        self.assertEqual(self.js("friendsList"),['Eva','Pepa'])
        self.js("async()=>{delete _db.friends.Karel.Eva;_db.friends.Karel.Nova=_db.friends.Karel.Pepa;delete _db.friends.Karel.Pepa;await _posl['friends/Karel']()}")
        self.assertEqual(self.js("friendsList"),['Nova']);self.assertEqual(self.js("Object.keys(_db.friends.Karel)"),['Nova']);self.assertEqual(self.js("localStorage.getItem('friendsList_Karel')"),'["Nova"]')

    def test_stari_pratele_z_prohlizece_se_nahraji_jen_jednou(self):
        self.go({'friends':{}},'["Eva"]');self.assertEqual(self.js("Object.keys(_db.friends.Karel)"),['Eva'])
        self.js("async()=>{_db.friends={};await _posl['friends/Karel']()}");self.assertEqual(self.js("[friendsList,Object.keys(_db.friends)]"),[[],[]])

    def test_prijeti_se_ohlasi_jednou_a_uklidi(self):
        self.go({'friends':{'Karel':{'Eva':{'name':'Eva'}}},'notifications':{'Karel':{'a':{'type':'friend_accepted','from':'Eva','timestamp':9e12},'b':{'type':'friend_request','from':'Jan','timestamp':9e12}}}})
        self.js("()=>_posl['notifications/Karel']()");self.page.wait_for_timeout(150)
        self.assertEqual(len([x for x in self.js("_ok") if 'přijal' in x]),1);self.assertEqual(list(self.js("_db.notifications.Karel")),['b']);self.assertEqual(self.js("friendRequests.map(f=>f.from)"),['Jan'])

    def test_hrace_na_prvni_urovni_jde_pridat(self):
        self.go({'registeredNicks':{'novacek':{'odid':'u8','nick':'Nováček'},'nováček':{'odid':'u8','nick':'Nováček'}},'online':{'Host':{'name':'Host','lastSeen':9e12}}})
        for n,k in (('nováček','Nováček'),('Host','Host')):
            self.js("n=>sendFriendRequest(n)",n);self.assertEqual([x['type'] for x in self.js("k=>Object.values(_db.notifications?.[k]||{})",k)],['friend_request'],n)
        self.js("()=>sendFriendRequest('Nikdo')");self.assertIn('nenalezen',self.js("_ok.at(-1)"))

    def test_zaplacena_sluzba_probehne_i_bez_spojeni(self):
        self.go({});self.js('''()=>{getLandData=()=>({owner:'Eva',buildings:{rest_stop:{id:'rest_stop'}},fees:{rest_stop:25}});firebaseDB={ref:()=>({once:()=>new Promise(()=>{}),push:()=>new Promise(()=>{}),update:()=>new Promise(()=>{})})};
            window._landServiceAt=0;state.money=100;state.status.energy=5;useLandService('forest_edge','rest_stop')}''')
        self.page.wait_for_timeout(100);self.assertEqual(self.js("state.money"),75);self.assertGreater(self.js("state.status.energy"),95)

    def test_zadna_zprava_nejde_do_vetve_kterou_nikdo_necte(self):
        z=zaklad.HRA.joinpath('index.html').read_text(encoding='utf8')
        self.assertNotIn("ref('chat/global')",z);self.assertNotIn('ref(`privateMessages`)',z);self.assertNotIn("player: '💎 POKLAD'",z)

if __name__=='__main__': unittest.main()
