"""Stavby na cizím pozemku: tlačítko Použít přímo v okně Info, jedna platba a žádná platba za nic."""
import os,unittest
try: from . import test_krajina as zaklad; from .test_schopnost import DB
except ImportError: import test_krajina as zaklad; from test_schopnost import DB

class Pozemek(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def foto(self,n):
        if os.environ.get('FOTO'): self.page.wait_for_timeout(900);self.page.screenshot(path=os.environ['FOTO']+'/'+n+'.png')
    def priprav(self,lang='cs'):
        self.start(lang);self.js(DB,{'landOwnership':{'billboard':None}})
        self.js("""()=>{isGuest=false;currentUser={displayName:'Zaoo'};state.char.name='Zaoo';state.money=100;state.inv=[];state.resources.raw_meat=0;state.resources.fish=0;
            const l=WORLD_LOCATIONS.find(l=>/billboard/i.test(l.id+l.name))||WORLD_LOCATIONS[5];window.LID=l.id;state.world.currentLocation=l.id;state.world.traveling=false;state.world.visitedLocations.push(l.id);
            const land={owner:'Milc3k',locationName:l.name,visitors:4,totalEarnings:13,pendingEarnings:13,buildings:{campfire:true,storage:true,bulletin:true,rest_stop:true,repair_shop:true},fees:{campfire:4}};
            _db.landOwnership={[l.id]:land};window.landOwnershipCache=JSON.parse(JSON.stringify(_db.landOwnership));window.landOwnershipCacheTime=Date.now();
            window.firebase={...(window.firebase||{}),database:{ServerValue:{TIMESTAMP:1,increment:n=>({__inc:n})}}};const r=firebaseDB.ref;firebaseDB={ref:p=>{const x=r(p);if(p.startsWith('landOwnership/'))x.update=async u=>{const ted=(await r(p).once('value')).val()||{};for(const k in u)if(u[k]?.__inc)u[k]=(ted[k]||0)+u[k].__inc;(window._platby??=[]).push(u)};return x}}}""")
    def okno(self): self.js("()=>{closeModal();window.landOwnershipCacheTime=Date.now();showLandManagement(LID)}");self.page.wait_for_timeout(500)
    def pouzij(self,b='campfire'): return self.page.locator(f'#modal button[onclick*="useLandService"][onclick*="{b}"]')

    def test_pouzit_ohniste(self):
        self.priprav();self.okno()
        self.assertIn('použít za 4',self.pouzij().inner_text().lower());self.pouzij().scroll_into_view_if_needed();self.foto('cizi-cs')
        if os.environ.get('FOTO'): self.page.set_viewport_size({'width':1280,'height':800});self.okno();self.pouzij().scroll_into_view_if_needed();self.foto('pc');self.page.set_viewport_size({'width':360,'height':800});self.okno()
        self.assertEqual(self.pouzij('storage').count(),0,'cizí sklad nejde použít')
        x=self.page.locator('#modal').inner_text().lower();self.assertIn('jen pro majitele',x);self.assertIn('použít zdarma',x)
        # bez hrnce ani bez surovin se neplatí
        self.pouzij().tap();self.page.wait_for_timeout(500);self.assertEqual(self.js("state.money"),100)
        self.js("()=>{state.inv.push({id:'cooking_pot',name:'Hrnec',type:'tool'})}");self.okno();self.pouzij().tap();self.page.wait_for_timeout(500)
        self.assertEqual(self.js("state.money"),100)
        self.okno();self.pouzij('repair_shop').tap();self.page.wait_for_timeout(400);self.assertEqual(self.js("state.money"),100,'opravna bez poškozené věci')
        # se surovinami zaplatí přesně jednou, i při dvojitém klepnutí
        self.js("()=>{state.resources.raw_meat=2}");self.okno()
        self.pouzij().tap();self.js("()=>useLandService(LID,'campfire')");self.page.wait_for_timeout(900)
        self.assertEqual(self.js("state.money"),96);self.assertEqual(self.js("_platby.length"),1);self.assertEqual(self.js("_platby[0].pendingEarnings"),17)
        self.page.locator('#modal button[onclick*="cooked_meat"]').wait_for(state='visible');self.foto('vareni')
        self.page.locator('#modal button[onclick*="cooked_meat"]').tap();self.page.wait_for_timeout(500)
        self.assertTrue(self.js("state.inv.some(i=>i.id==='cooked_meat')||state.resources.raw_meat<2"))
        self.assertEqual(self.errors,[])

    def test_z_dalky_a_anglicky(self):
        self.priprav('en');self.okno();x=self.page.locator('#modal').inner_text();self.pouzij().scroll_into_view_if_needed();self.foto('cizi-en');self.assertNotIn('nepostaveno',x);self.assertNotIn('energie na',x)
        for t in ('Use for 4','Use for free','Owner only'): self.assertIn(t.lower(),x.lower())
        self.js("()=>{state.world.currentLocation='home'}");self.okno();self.assertEqual(self.pouzij().count(),0)
        self.assertIn('once you get there',self.page.locator('#modal').inner_text())
        self.js("()=>{landOwnershipCache[LID].owner='Zaoo'}");self.okno();self.assertEqual(self.page.locator('#modal button[onclick*="useLandService"]').count(),0)
        self.assertEqual(self.errors,[])

if __name__=='__main__': unittest.main()
