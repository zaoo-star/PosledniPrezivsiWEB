"""Přihlášení přes Google pro appku: stránka vrátí token jen naší appce a hra ho umí převzít."""
import unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad
STAV='123e4567-e89b-12d3-a456-426614174000'
FALES="""window.firebase={auth:Object.assign(()=>({}),{Auth:{Persistence:{NONE:'none'}},GoogleAuthProvider:function(){this.setCustomParameters=()=>{}}}),
 initializeApp:()=>({auth:()=>({setPersistence:async()=>{},signInWithPopup:async()=>({credential:{idToken:'tok.en+1'}})})})};"""
class Prihlaseni(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def stranka(self,q):
        self.page.route('**/firebase-*-compat.js',lambda r:r.fulfill(body='',content_type='text/javascript'))
        self.page.add_init_script(FALES);self.page.goto(self.base+'prihlaseni.html'+q)
    def test_navrat_do_spravne_appky(self):
        self.start();self.base=self.page.url.split('?')[0].rsplit('/',1)[0]+'/'
        for q,balik in (('','cz.posledniprezivsi.hra'),('&app=test','cz.posledniprezivsi.hra.test'),('&app=com.zlo','cz.posledniprezivsi.hra')):
            self.stranka('?stav='+STAV+q);self.page.locator('#g:not([disabled])').click();self.page.wait_for_selector('#z:not([hidden])')
            u=self.page.locator('#z').get_attribute('href')
            self.assertIn(';package='+balik+';',u);self.assertIn('S.stav='+STAV,u);self.assertIn('S.token=tok.en%2B1;end',u)
        self.stranka('?stav=neco');self.assertTrue(self.page.locator('#c').inner_text());self.assertTrue(self.page.locator('#g').is_disabled())
    def test_hra_prevezme_token(self):
        self.start()
        self.page.evaluate("""()=>{window._t=[];firebase=window.firebase=Object.assign(window.firebase||{},{auth:{GoogleAuthProvider:{credential:t=>({t})}}});
          window.firebaseReady=true;firebaseAuth={signInWithCredential:async c=>{window._t.push(c.t);return {}}};window.PPApp={google:()=>window._t.push('appka')};}""")
        self.page.evaluate("()=>ppAppGoogleFinish('abc')");self.page.evaluate("()=>doGoogleLogin()");self.page.wait_for_timeout(300)
        self.assertEqual(self.page.evaluate("_t"),['abc','appka'])
if __name__=='__main__': unittest.main()
