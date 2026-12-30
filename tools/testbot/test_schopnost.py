"""Superschopnost: cena, účet a nick na webu, skrytí v appce a zapnutí po platbě (i během zkoušky)."""
import os,unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

DB="""data=>{window._db=data;window._psano=[];
 const get=p=>p.split('/').reduce((o,k)=>o==null?null:o[k],window._db)??null;
 const put=(p,v)=>{const k=p.split('/'),l=k.pop();let o=window._db;for(const x of k)o=o[x]??={};if(v===null)delete o[l];else o[l]=v;window._psano.push([p,v])};
 const ref=p=>({once:async()=>({val:()=>get(p)}),set:async v=>put(p,v),update:async()=>{},remove:async()=>put(p,null),on(){},off(){},push(){return ref(p+'/x')},transaction:async()=>({}),orderByChild(){return this},limitToLast(){return this},onDisconnect(){return{remove:async()=>{},set:async()=>{}}}});
 firebaseConfig.apiKey='TVUJ_API_KEY';multiplayerEnabled=true;firebaseDB={ref};}"""

class Schopnost(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def okno(self):
        self.js("()=>{closeModal();document.querySelectorAll('.postapo-modal-overlay').forEach(e=>e.remove());showSuperAbility()}");self.page.wait_for_timeout(700)
        return self.page.locator('body').inner_text()
    def foto(self,n):
        self.page.get_by_text('SCHOPNOST ',exact=False).last.scroll_into_view_if_needed();self.page.wait_for_timeout(1500 if os.environ.get('FOTO') else 0)
        if os.environ.get('FOTO'): self.page.screenshot(path=os.environ['FOTO']+'/'+n+'.png')

    def test_cena_ucet_a_nick(self):
        for lang in ('cs','en'):
            self.start(lang)
            self.js("()=>{state.char.name='Pepa';state.superAbility=null;state.superTrialUsed=true;isGuest=false;currentUser={displayName:'Pepa'}}")
            x=self.okno();self.foto('cena-'+lang)
            self.assertIn('150 Kč' if lang=='cs' else '150 CZK',x);self.assertNotIn('120',x)
            for castka in ('6,50 €','7 $','BIC: GIBACZPX','CZ63 0800 0000 0031 0314 3163'): self.assertIn(castka,x)
            self.assertIn('Ze zahraničí' if lang=='cs' else 'From abroad',x)
            self.assertIn('3103143163/0800',x);self.assertIn('SCHOPNOST Pepa',x)
            self.assertNotIn('host' if lang=='cs' else 'guest',x.lower())
            self.js("()=>{isGuest=true;currentUser=null}");x=self.okno();self.foto('host-'+lang)
            if os.environ.get('FOTO') and lang=='cs': self.page.set_viewport_size({'width':1280,'height':800});self.js("()=>{isGuest=false;currentUser={displayName:'Pepa'}}");self.okno();self.foto('pc');self.page.set_viewport_size({'width':360,'height':800})
            self.assertIn('Hraješ jako host' if lang=='cs' else 'playing as a guest',x)
        # nick se značkami se jen vypíše
        self.js("()=>{isGuest=false;currentUser={displayName:'<b>Z</b>'}}");self.assertIn('SCHOPNOST <b>Z</b>',self.okno())
        self.assertEqual(self.errors,[])

    def test_appka_skryva_cenu_jen_v_appce(self):
        self.start();self.js("()=>localStorage.setItem('pp_twa','1')")
        url=self.page.url.split('?')[0]
        self.page.goto(url+'?lang=cs');self.page.wait_for_function("typeof state!=='undefined'")
        self.assertFalse(self.js("window.PP_TWA"),'stará značka schovává cenu na webu');self.assertIsNone(self.js("localStorage.getItem('pp_twa')"))
        self.page.goto(url+'?lang=cs&src=twa');self.page.wait_for_function("typeof state!=='undefined'&&typeof showSuperAbility==='function'")
        self.assertTrue(self.js("window.PP_TWA"));self.page.wait_for_timeout(1500)
        self.js("()=>{state.superAbility=null;state.superTrialUsed=true}");x=self.okno()
        self.assertNotIn('3103143163',x);self.assertNotIn('150 Kč',x);self.assertNotIn('GIBACZPX',x);self.assertNotIn('6,50 €',x)
        self.js("()=>_ppTwaHelpFilter()");self.assertNotRegex(self.js("JSON.stringify(GAME_HELP_DATA)"),r'150 Kč|6,50 €|GIBACZPX|3103143163')
        self.page.goto(url+'?lang=cs');self.page.wait_for_function("typeof state!=='undefined'")
        self.assertTrue(self.js("window.PP_TWA"),'v appce musí zůstat i po novém načtení')

    def test_nova_appka_nema_platby(self):
        """Appka z Google Play (WebView) se pozná podle PPApp v prohlížeči, i bez ?src=twa."""
        zakaz=r'3103143163|CZ63|GIBACZPX|150 Kč|6,50 €|spořitelna'
        self.page.add_init_script("Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (Linux; Android 16; wv) Chrome/140 Mobile Safari/537.36 PPApp/1.0.3'})")
        self.start()
        self.assertTrue(self.js("window.PP_TWA"))
        self.js("()=>{state.superAbility=null;state.superTrialUsed=true;isGuest=false;currentUser={displayName:'Pepa'}}")
        self.assertNotRegex(self.okno(),zakaz)
        for i in range(1,5):
            self.js("i=>{closeModal();window['showDonateStep'+i]()}",i);self.page.wait_for_timeout(300)
            self.assertNotRegex(self.page.locator('body').inner_text(),zakaz)
        self.assertFalse(self.js("()=>{showDonateStep4();return document.body.innerText.toUpperCase().includes('LEGENDA!')}"))
        self.js("()=>_ppTwaHelpFilter()");h=self.js("JSON.stringify(GAME_HELP_DATA)")
        self.assertNotRegex(h,zakaz+r'|tip jar|Vrácení peněz|Platba je')
        self.assertEqual(self.errors,[])

    def test_web_platby_dal_ukazuje(self):
        self.start();self.assertFalse(self.js("window.PP_TWA"))
        self.js("()=>showDonateStep4()");self.page.wait_for_timeout(300)
        self.assertIn('3103143163/0800',self.page.locator('body').inner_text())

    def test_zapnuti_po_platbe(self):
        self.start()
        ZAPNI="async n=>{isAdmin=()=>true;await adminGrantSuperAbility(n);isAdmin=()=>false}"
        VEM="async()=>{_checkingPendingRewards=false;_lastPendingRewardsCheck=0;await checkPendingRewards();return state.superAbility}"
        self.js("()=>{state.char.name='Pepa';isGuest=false;currentUser={displayName:'PepaZ'}}")
        self.js(DB,{'registeredNicks':{'pepaz':{'nick':'PepaZ','odid':'u'}}})
        self.js(ZAPNI,'neexistuje');self.assertFalse(self.js("!!_db.players"),'zapsal neexistujícímu hráči')
        for pred in (None,{'active':True,'trial':True,'trialUntil':9e15}):
            self.js("a=>{state.superAbility=a;state.superTrialUsed=true}",pred);self.js(ZAPNI,' pepaz ')
            self.assertTrue(self.js("_db.players.PepaZ.superAbility.active"))
            sa=self.js(VEM);self.assertTrue(sa['active']);self.assertNotIn('trial',sa)
            self.assertFalse(self.js("!!_db.players.PepaZ.superAbility"));self.assertTrue(self.js("canUseSuperAbility('teleport')"))
        self.assertEqual(self.errors,[])

if __name__=='__main__': unittest.main()
