"""Rozložení šestiúhelníků, mobilní procházka a živé hodiny stavby. Bez účtu."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Dvorce(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def osada(self):
        self.js("""()=>{
            state.base=['bed','firepit'];
            Object.assign(state.settlement,{name:'Hrádek',buildings:['garden','water'],settlers:[{type:'guard'},{type:'medic_s'}]});
            state.buildQueue=[{id:'workshop',name:'Dílna',duration:120000,startTime:Date.now()-30000,category:'settlement'}];
            window.puvodni=state.stats.itemsCrafted;
            window.stavbyPred=state.stats.buildingsCompleted || 0;
            const a=document.createElement('button');document.body.appendChild(a);a.textContent='Prohlídka';
            PPOsada.open(a);
        }""")
        f=self.page.locator('.rez-town iframe').element_handle().content_frame()
        f.wait_for_function("document.querySelector('#street')?.dataset.position!=null",timeout=17000)
        return f

    def test_hodiny_bez_dvoji_odmeny(self):
        f=self.osada()
        b=f.locator('#project')
        self.assertIn('25 %',b.inner_text())
        start=self.js('Date.now()')
        self.page.clock.set_fixed_time((start+60000)/1000)
        f.wait_for_function("document.querySelector('#project').textContent.includes('75 %')")
        self.assertEqual(self.js('state.buildQueue.length'),1)
        self.page.clock.set_fixed_time((start+92000)/1000)
        self.js("()=>{processBuildQueue();processBuildQueue()}")
        f.wait_for_function("document.querySelector('#project').hidden")
        self.assertEqual(self.js("[state.settlement.buildings,state.stats.itemsCrafted-puvodni,state.stats.buildingsCompleted-stavbyPred]"),
                         [['garden','water','workshop'],0,1])
        self.assertEqual(self.js('''()=>{
            const score=calculateMultiplayerScore();
            state.stats.buildingsCompleted--;
            const gain=score-calculateMultiplayerScore();
            state.stats.buildingsCompleted++;
            return gain;
        }'''),5)
        self.assertIn('5 / 38',f.locator('#summary').inner_text())
        self.assertTrue(f.locator('#street').is_visible())

    def test_pohyb_plan_a_zpet(self):
        p=self.page
        f=self.osada()
        c=f.locator('#street')
        before=c.get_attribute('data-position')
        c.tap(position={'x':73,'y':466})
        f.wait_for_function("pos=>document.querySelector('#street').dataset.position!==pos",arg=before)
        f.locator('#plus').tap();f.locator('#minus').tap()
        f.locator('#project').tap()
        c.tap(position={'x':192,'y':310})
        self.assertIn('25 %',f.locator('dialog #progress').inner_text())
        f.locator('#close').tap()
        f.locator('#walk').tap()
        self.assertEqual(f.locator('#scene .lot').count(),10)
        f.locator('#walk').tap()
        f.locator('#weather').tap();f.locator('#light').tap()
        p.set_viewport_size(dict(width=844,height=390))
        f.wait_for_function("innerWidth>innerHeight && document.querySelector('#street').width>500")
        self.assertFalse(f.evaluate("document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight"))
        p.locator('.rez-town>button').tap()
        self.assertEqual(p.locator('.rez-town').count(),0)
        self.assertEqual(self.js('state.buildQueue.length'),1)

    def test_stary_teren_a_nova_mista(self):
        src=(base.HRA/'rez/les.js').read_text().replace('window.PPLes =','window.testles =').replace(
            'return {point,init,scenery','window.plan={houses,patrols,dist,solid,near};return {point,init,scenery')
        self.js("(()=>{"+src+"})()")
        result=self.js("""()=>{
            let failures=[],min=99;
            for(const loc of WORLD_LOCATIONS){
                const E=ve2Create(loc);testles.init(E);
                const {houses,patrols,dist,solid,near}=plan;
                for(const h of houses){
                    if(h.size!==1.44||solid(h.door)||h.inside(h.door)||!near(h.door).some(h.inside)||
                      !near(h.door).some(p=>!h.inside(p)&&!solid(p)))failures.push(loc.id);
                }
                patrols.forEach((a,i)=>patrols.slice(i+1).forEach(b=>{
                    const d=Math.min(...a.flatMap(p=>b.map(q=>dist(p,q))));
                    if(d<5)failures.push(loc.id);
                    min=Math.min(min,d);
                }));
            }
            const loc=WORLD_LOCATIONS.find(q=>q.id==='junkyard');
            state.world.kraj={places:{junkyard:{revision:5,damage:{objects:{d0s1:1}}}}};
            const before=ve2Create(loc);testles.init(before);
            const saved=plan.houses[0].model.parts.length;
            state.world.kraj.places.junkyard.damage={objects:{},marks:[]};
            const next=ve2Create(loc);testles.init(next);
            return [failures,min,before.les.revision,saved,next.les.revision,plan.houses[0].model.parts.length];
        }""")
        self.assertEqual(result[0],[])
        self.assertGreaterEqual(result[1],5)
        self.assertEqual(result[2:],[5,13,6,17])
