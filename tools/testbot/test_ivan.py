"""Kovář Ivan: od důvěry 100 sleva 25 % na suroviny při výrobě z plánku, bez slibu hotové legendárky."""
import datetime,os,unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

class Ivan(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def foto(self,n):
        if os.environ.get('FOTO'): self.page.wait_for_timeout(700);self.page.screenshot(path=os.environ['FOTO']+'/'+n+'.png')
    def trust(self,t): self.js("t=>{state.npcRelations=state.npcRelations||{};state.npcRelations.blacksmith_ivan={...(state.npcRelations.blacksmith_ivan||{}),met:true,trust:t}}",t)
    def zasoby(self,m):
        self.js("""m=>{state.inv=[{...ITEMS.find(i=>i.type==='blueprint'&&i.weaponId==='gauss_rifle')}];
            Object.assign(state.resources,{metal:m.metal,electronics:m.electronics,copper:m.copper,scrap:m.scrap});state.money=m.money}""",m)
    def stav(self): return self.js("()=>({metal:state.resources.metal,electronics:state.resources.electronics,copper:state.resources.copper,scrap:state.resources.scrap,money:state.money,inv:state.inv.map(i=>i.fromBlueprint||i.id)})")

    def test_sleva_plati_od_100(self):
        self.start()
        sleva=dict(metal=60,electronics=30,copper=23,scrap=45,money=1500)
        self.trust(99);self.zasoby(sleva);self.js("craftFromBlueprint(0)")
        s=self.stav();self.assertEqual(s['metal'],60);self.assertEqual(s['money'],1500);self.assertNotIn('prewar_gauss_rifle',s['inv'])
        self.trust(100)
        for chybi in ('copper','money'):
            self.zasoby({**sleva,chybi:sleva[chybi]-1});self.js("craftFromBlueprint(0)")
            self.assertNotIn('prewar_gauss_rifle',self.stav()['inv'],chybi)
        self.zasoby(sleva);self.js("closeModal();showBlueprintInfo(0)")
        self.assertIn('60/60',self.page.locator('#modal').inner_text());self.foto('planek-100')
        self.page.locator('#modal button[onclick^="craftFromBlueprint"]').tap()
        s=self.stav();s.pop('money') # první výroba z plánku dává peníze za úspěch
        self.assertEqual(s,dict(metal=0,electronics=0,copper=0,scrap=0,inv=['prewar_gauss_rifle']))
        # bez slevy se bere plná cena a recept v paměti zůstal nezměněný
        self.trust(50);self.zasoby(dict(metal=80,electronics=40,copper=30,scrap=60,money=1500))
        self.js("closeModal();showBlueprintInfo(0)");self.assertIn('80/80',self.page.locator('#modal').inner_text())
        self.js("craftFromBlueprint(0)");self.assertEqual(self.stav()['metal'],0)
        self.assertEqual(self.errors,[])

    def test_karta_a_preklad(self):
        self.page.clock.set_fixed_time(datetime.datetime(2026,12,23,12,0)) # v noci Ivan spí
        for lang in ('cs','en'):
            self.start(lang)
            self.js("()=>{state.time.hours=12;state.world.currentLocation='workshop';state.world.visitedLocations.push('workshop')}")
            for t in (20,100):
                self.trust(t);self.zasoby(dict(metal=99,electronics=99,copper=99,scrap=99,money=9999))
                self.js("closeModal();showNPCDetail('blacksmith_ivan')");self.page.wait_for_timeout(900)
                x=self.page.locator('body').inner_text();self.foto(f'ivan-{lang}-{t}')
                self.assertNotRegex(x,r'(?i)legendary craft|legendární výroba')
                if lang=='en': self.assertNotIn('Najmi',x)
                self.assertIn('Sleva 25 % na plánky' if lang=='cs' else '25% off blueprints',x)
            b=self.page.locator('button[onclick*="showBlueprintsList"]:visible, button:visible',has_text='Moje plánky' if lang=='cs' else 'My blueprints')
            self.assertGreater(b.count(),0,'chybí tlačítko plánků '+lang)
            self.assertTrue(b.first.is_enabled());b.first.scroll_into_view_if_needed();self.foto('dole-'+lang);b.first.tap();self.page.wait_for_timeout(700);self.foto('seznam-'+lang)
            x=self.page.locator('#modal').inner_text();self.assertIn('Pre-War',x)
            if lang=='en': self.assertNotRegex(x,r'[ěščřžůĚŠČŘŽŮ]|Klikni')
            self.js("closeModal();showBlueprintInfo(0)");self.page.wait_for_timeout(500);x=self.page.locator('#modal').inner_text();self.foto('plan-'+lang)
            self.assertIn('Ivanova sleva' if lang=='cs' else 'Ivan’s 25%',x)
            if lang=='en': self.assertNotRegex(x,r'[ěščřžůĚŠČŘŽŮ]')
        self.assertEqual(self.errors,[])

if __name__=='__main__': unittest.main()
