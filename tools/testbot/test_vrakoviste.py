"""Počasí, čitelnost vrstev, návrat z boje a verze starých map. Bez přístupu k účtu."""
from pathlib import Path
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Vrakoviste(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)

    def setUp(self):
        base.Osudy.setUp(self)
        self.page.on('console', lambda m: self.errors.append(m.text) if
                     'TypeError:' in m.text or 'Efekty počasí' in m.text else None)
        self.js("""() => {
            window.junk=WORLD_LOCATIONS.find(x=>x.id==='junkyard');
            state.world.currentLocation=junk.id;
            state.time.hours=14;
            state.weather={current:'storm',lastChange:Date.now(),duration:86400000};
            state.equipped.weapon=ITEMS.find(i=>i.id==='bow');
            state.inv=[{id:'ammo_arrow',type:'ammo',ammoType:'arrow',count:45}];
            window.painted=()=>document.getElementById('ve2mini')?.getContext('2d').getImageData(57,85,1,1).data[3]===255;
            setupExplore3DCombatHook();
            ve2Start(junk);
            window.E=_explore3D;
        }""")
        self.page.wait_for_function('painted()')

    def tearDown(self):
        self.assertFalse(self.errors[:2])

    def test_pocasi_postavy_a_navrat(self):
        p=self.page
        self.js("""() => {
            E.ve2.hero={x:6,y:4};
            Object.assign(E.enemies[0],{enemyId:'raider',cell:{x:7,y:2}});
            Object.assign(E.enemies[1],{enemyId:'wild_dog',cell:{x:4,y:3}});
            E.running=false;E.inCombat=true;
            const orig=_cv2Actor;
            window.drawn=[];
            _cv2Actor=(g,G,cs,it,...args)=>{
                orig(g,G,cs,it,...args);
                drawn.push(it.u.isPlayer?'ja':it.u.enemyId);
            };
            start3DCombat(E.enemies[0]);
        }""")
        p.wait_for_function('window._explore3D_combatStarted && drawn.includes("ja")')
        for weather in ('sunny','rain','storm','radstorm','fog'):
            result=self.js("""w=>{
                state.weather.current=w;
                drawn=[];
                _cv2Draw(document.getElementById('cv2c'),combatState,performance.now());
                return [drawn.length,combatState.units.filter(u=>u.alive).length,drawn.includes('ja')];
            }""",weather)
            self.assertGreaterEqual(result[0],3)
            self.assertEqual(result[0],result[1])
            self.assertTrue(result[2])
        self.js("state.weather.current='storm'; window.combatState=null")
        p.wait_for_function("E.running&&!E.inCombat&&painted()")
        p.locator('.ve2-radar').tap()
        self.assertGreater(self.js("document.querySelector('#ve2over canvas').width"),160)

    def test_rozmisteni_a_stary_boj(self):
        # Staré bojiště bylo odvozeno z ID místa. Po načtení zůstane stejné i bez revize.
        data=self.js("""()=>{
            const objects=q=>PPLes.scenery(q).targets;
            const lights=q=>objects(q).filter(o=>o.i===21);
            const old={locationId:'junkyard',les:{locationId:'junkyard'}};
            const reopened=JSON.parse(JSON.stringify({les:E.les,locationId:'junkyard'}));
            const now=lights(E);
            return [now.length,lights(old).length,objects(E).map(o=>o.key).join()===objects(reopened).map(o=>o.key).join(),
                new Set(objects(E).map(o=>o.p.sprite).filter(Number.isInteger)).size,
                now.every(a=>now.every(b=>a===b||PPLes.dist(a,b)>6))];
        }""")
        self.assertEqual(data,[4,40,True,9,True])

    def test_sloupy_ve_starem_a_novem_pruzkumu(self):
        self.assertEqual(self.js("""[2,3].map(revision=>{
            const locationId='hunters_cabin';
            return PPLes.scenery({locationId,les:{locationId,revision}}).targets.filter(o=>o.i===33).length;
        })"""),[18,1])

    def test_pruchodnost_map(self):
        # Jen pro test zpřístupníme výsledky generátoru bez dalších dat v uložené hře.
        src=(base.HRA/'rez/les.js').read_text()
        src=src.replace('window.PPLes =','window.testles =').replace(
            'return {point,init,scenery','window.plan={houses,props,gates,home,reachable,lootCells,patrols,valid,dist};return {point,init,scenery')
        self.js("(()=>{"+src+"})()")
        bad=self.js("""()=>{
            const failures=[];
            for(const loc of WORLD_LOCATIONS){
                const ex=ve2Create(loc);testles.init(ex);
                const q=window.plan;
                const goals=[q.home,...q.gates,...q.houses.flatMap(h=>[h.door,h.cab,h.cell]),...q.lootCells,...q.patrols.flat()];
                const lights=q.props.filter(o=>o.i===21);
                const inside=q.props.filter(o=>[32,33,34,35].includes(o.i)&&q.valid(o.cell));
                const tooClose=(items,gap)=>items.some(a=>items.some(b=>a!==b&&a.i===b.i&&q.dist(a.cell,b.cell)<gap));
                if(ex.les.revision!==3||goals.some(p=>!q.reachable.has(p.y*39+p.x))||
                    lights.length>6||lights.some(o=>!q.valid(o.cell))||tooClose(lights,6)||
                    inside.filter(o=>o.i===33).length>3||inside.filter(o=>o.i===34).length>4||
                    tooClose(inside,2))failures.push(loc.id);
            }
            return failures;
        }""")
        self.assertEqual(bad,[])
