"""Frakce: sleva roste s reputací, vojáci prodávají spojencům elitní zbraně a texty sedí s kódem."""
import os,unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

class Frakce(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    ELITA=['double_barrel','sniper','assault_rifle_craft']
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def foto(self,n):
        if os.environ.get('FOTO'): self.page.wait_for_timeout(900);self.page.screenshot(path=os.environ['FOTO']+'/'+n+'.png')
    def obchod(self,f,rep):
        self.js("([f,r])=>{closeModal();state.factions[f]=r;state.money=100000;state.factionShopTab='buy';state.factionShopPage=0;openFactionShop(f)}",[f,rep]);self.page.wait_for_timeout(300)
        return self.page.locator('#modal').inner_text()
    def ceny(self): return self.js("""()=>Object.fromEntries([...document.querySelectorAll('#modal button[onclick^="buyFromFactionShop"]')].map(b=>{const m=b.getAttribute('onclick').match(/'([^']+)', '([^']+)', (\\d+)/);return [m[2],+m[3]]}))""")

    def test_sleva_roste(self):
        self.start()
        for f in ('traders','scientists','mutants','military'):
            soucty=[]
            for rep in (0,20,49,50,99,100):
                x=self.obchod(f,rep);c=self.ceny();self.assertTrue(c,f)
                k={0:1,20:.8,49:.8,50:.7,99:.7,100:.6}[rep]
                for i,cena in c.items():
                    zaklad_=self.js("i=>{const x=ITEMS.find(q=>q.id===i);return Math.abs(x.price||x.value||50)}",i)*(3 if i in self.ELITA else 1)
                    self.assertAlmostEqual(cena,int(zaklad_*k),delta=1,msg=f'{f} {rep} {i}')
                if rep in(50,99): self.assertIn('-30% sleva',x)
        # obchodníci: obecné ceny nesmí s vyšší reputací podražit
        m=[self.js("r=>{state.factions.traders=r;return getPriceModifier()}",r) for r in(0,20,50,99,100)]
        self.assertEqual(m,sorted(m,reverse=True));self.assertLess(m[2],1)
        self.assertEqual(self.errors,[])

    def test_elitni_zbrane(self):
        self.start()
        x=self.obchod('military',99);self.assertIn('až při reputaci 100',x);self.assertFalse(set(self.ELITA)&set(self.ceny()));self.foto('vojaci-99')
        x=self.obchod('military',100);self.assertIn('jen pro spojence',x);c=self.ceny();self.assertEqual(list(c)[:3],self.ELITA);self.foto('vojaci-100')
        self.page.locator('#modal button[onclick*="double_barrel"]').tap();self.page.wait_for_timeout(500)
        self.assertEqual(self.js("state.money"),100000-c['double_barrel']);self.assertTrue(self.js("state.inv.some(i=>i.id==='double_barrel'&&i.price===600)"))
        self.assertLess(self.js("calculateNpcSellPrice(600)"),c['double_barrel'],'nákup a prodej nesmí vydělávat')
        # +5 % poškození se opravdu počítá
        d=self.js("()=>{const p=r=>{state.factions.military=r;return getFactionBonuses().tacticalBonus};return [p(99),p(100)]}");self.assertEqual(d,[0,.05])
        self.assertNotIn('+4%',self.js("()=>FACTIONS.map(f=>f.bonuses.allied.desc).join()"))
        self.assertEqual(self.errors,[])

    def test_okno_frakci(self):
        for lang,sleva,elita in (('cs','-20% v obchodě frakce','Elitní zbraně v obchodě'),('en','-20% in the faction shop','Elite weapons in the shop')):
            self.start(lang)
            self.js("()=>{Object.assign(state.factions,{traders:30,scientists:60,mutants:0,raiders:0,military:100});const f=Object.keys(window).find(k=>/^show\\w*Factions?\\w*$/i.test(k)&&String(window[k]).includes('getFactionBonusText(faction.id)'));window[f]()}")
            self.page.wait_for_timeout(500);x=self.page.locator('#modal').inner_text();self.foto('frakce-'+lang)
            self.assertNotIn('trusted',x);self.assertIn('Důvěryhodný' if lang=='cs' else 'Trusted',x)
            self.assertIn(sleva,x);self.assertIn(elita,x)
            self.assertIn('+5% efektivita' if lang=='cs' else '+5%',x)
            self.obchod('military',100);x=self.page.locator('#modal').inner_text();self.foto('vojaci-'+lang)
            if lang=='en':
                self.assertIn('Elite weapons, for the Military',x);self.assertIn('-40% discount',x);self.assertNotIn('sleva',x)
                self.assertIn('-30% discount',self.obchod('military',60))
        self.assertEqual(self.errors,[])

if __name__=='__main__': unittest.main()
