"""Nový hráč: cizí jméno si nevezme, oznámení mu chodí hned a po online stavu nezůstane duch."""
import unittest
try: from . import test_krajina as zaklad, test_trziste as trh
except ImportError: import test_krajina as zaklad, test_trziste as trh

class Jmeno(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    js=trh.Trziste.js
    def go(self,d=None,ucet=False,lang='cs'):
        self.start(lang);self.js(trh.DB,{'registeredNicks':{'milan':{'odid':'u9'}},'online':{'Gromm':{'name':'Gromm','lastSeen':9e12}},'leaderboard':{'user_u7':{'name':'Shunker'},'user_u1':{'name':'Pepa'}},**(d or {})})
        self.js("""u=>{localStorage.removeItem('ppMojeJmena');window._var=[];const w=notifyWarning;notifyWarning=(a,b)=>_var.push(a+'|'+b);window._ppAccountNick=null;
            if(!u)currentUser=null;state.confirmed=false;delete state._characterFinalized;Object.assign(state.char,{name:'',gender:'male',classId:'survivor',points:0});window._ppBoundName=window._friendsName=undefined}""",ucet)
    def tvor(self,n): self.js("async n=>{state.char.name=n;window._confirmingCharacter=false;await confirmCharacter()}",n);return self.js("!!state.confirmed")

    def test_cizi_jmeno_host_nedostane(self):
        self.go()
        for n in ('Gromm','Shunker','Milan','MILAN'): self.assertFalse(self.tvor(n),n);self.assertIn('zabrané',self.js("_var.at(-1)"))
        for n in ('ab','a.b.c','<b>x</b>','x'*21): self.assertFalse(self.tvor(n),n);self.assertIn('nejde použít',self.js("_var.at(-1)"))
        self.assertTrue(self.tvor('Nový Hráč'))

    def test_vlastni_jmeno_po_smrti_zustane(self):
        self.go();self.assertTrue(self.tvor('Karel'));self.js("()=>{ppSyncName();_db.online.Karel={name:'Karel',lastSeen:Date.now()};state.confirmed=false;delete state._characterFinalized;state.char.points=0}")
        self.assertTrue(self.tvor('Karel'))

    def test_ucet_hraje_pod_svym_jmenem_a_zapise_se(self):
        self.go({'users':{'u1':{'nick':'Pepa'}}},True);self.js("()=>ppAccountReady(currentUser)")
        self.assertEqual(self.js("_db.registeredNicks.pepa.odid"),'u1');self.assertEqual(self.js("state.char.name"),'Pepa')
        self.assertTrue(self.tvor('Gromm'));self.assertEqual(self.js("state.char.name"),'Pepa')

    def test_google_jmeno_bez_prezdivky_se_nezverejni(self):
        self.go(None,True);self.js("()=>{currentUser.displayName='Jan Skutečný';currentUser.providerData=[{providerId:'google.com'}];return ppAccountReady(currentUser)}")
        self.assertNotIn('Skute',self.js("JSON.stringify(_db)"));self.assertIsNone(self.js("_ppAccountNick"))

    def test_cizi_zapis_v_registru_zustane(self):
        self.go({'registeredNicks':{'pepa':{'odid':'u5'}},'users':{'u1':{'nick':'Pepa'}}},True);self.js("()=>ppAccountReady(currentUser)");self.assertEqual(self.js("_db.registeredNicks.pepa.odid"),'u5')

    def test_oznameni_a_online_se_prepnou(self):
        self.go();self.js("""()=>{window._on=[];const r=firebaseDB.ref;const w=(p,x)=>({...x,on:(e,f)=>_on.push('+'+p),off:()=>_on.push('-'+p),orderByChild:f=>w(p,x.orderByChild(f)),limitToLast:n=>w(p,x)});firebaseDB={ref:p=>w(p,r(p))};
            safeSetInterval=(f,t)=>{if(t===10000)window._tik=f};window._onlineSetupDone=false;initFriendsSystem();setupOnlineStatus()}""")
        self.assertEqual([x for x in self.js("_on") if 'Nezn' in x or 'notif' in x],[]);self.assertEqual(self.js("Object.keys(_db.online)"),['Gromm'])
        self.js("()=>{state.char.name='Karel';state.confirmed=true;ppSyncName();setupOnlineStatus();_tik()}");self.assertIn('+notifications/Karel',self.js("_on"));self.assertIn('Karel',self.js("_db.online"))
        self.js("async()=>{currentUser={uid:'u1',displayName:'Pepa'};ppSyncName();_tik();await new Promise(r=>setTimeout(r,200));_tik()}")
        o=self.js("_on");self.assertIn('-notifications/Karel',o);self.assertIn('+notifications/Pepa',o);self.assertEqual(o.count('+notifications/Pepa'),1)
        self.assertEqual(sorted(self.js("Object.keys(_db.online)")),['Gromm','Pepa'])

if __name__=='__main__': unittest.main()
