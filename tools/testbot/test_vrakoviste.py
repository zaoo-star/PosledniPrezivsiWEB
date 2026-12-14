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
            'return {point,init,scenery','window.plan={houses,props,gates,home,reachable,lootCells,patrols,valid,dist,solid};return {point,init,scenery')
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
                if(ex.les.revision!==4||goals.some(p=>!q.reachable.has(p.y*39+p.x))||
                    lights.length>6||lights.some(o=>!q.valid(o.cell))||tooClose(lights,6)||
                    inside.filter(o=>o.i===33).length>3||inside.filter(o=>o.i===34).length>4||
                    tooClose(inside,2))failures.push(loc.id);
                const field=testles.scenery(ex);
                for(const h of q.houses){
                    const m=h.model;
                    if(m.parts.length!==13||m.walls.some(w=>!m.parts.some(o=>o.wall===w))){
                        failures.push(loc.id);continue;
                    }
                    for(const wall of m.walls.slice(0,2))field.breakAt(m.parts.find(o=>o.wall===wall),true);
                    if(!m.fallen||m.parts.some(o=>!o.gone||q.solid(o)))failures.push(loc.id);
                }
            }
            return failures;
        }""")
        self.assertEqual(bad,[])

    def test_dotyk_na_stenu_a_pruchod(self):
        # Skutečné dotyky na fasádu, včetně zrušení bez útraty a zásahu druhé stěny.
        self.js("E.enemies.forEach(e=>e.alive=false)")
        self.page.wait_for_function("!!PPLes.point(E,E.ve2.hero)")
        def tap_wall(x):
            xy=self.js("""x=>{
                const a=PPLes.point(E,{x:5,y:8}),b=document.getElementById('ve2c').getBoundingClientRect();
                return [b.x+a.x+a.z*x,b.y+a.y+a.z*(40-Math.abs(x)*.51)];
            }""",x)
            self.page.touchscreen.tap(*xy)
            self.assertIn('Plechová dílna',self.page.locator('#ve2choice').inner_text())
        tap_wall(-63)
        self.page.locator('#ve2choice .ok-off').tap()
        self.assertEqual(self.js("getAmmoCount('arrow')"),45)
        for i,x in enumerate([-63,-63,36,36]):
            tap_wall(x)
            if i==3:
                self.assertIn('zřítí',self.page.locator('#ve2choice').inner_text())
            self.page.locator('#ve2choice .ok-fire').tap()
            self.page.wait_for_function('!E.ve2.busy')
            self.assertEqual(self.js("getAmmoCount('arrow')"),44-i)
        self.assertTrue(self.js('PPLes.scenery(E).targets.filter(o=>o.wall?.house===0).every(o=>o.gone)'))
        self.assertTrue(self.js("E.lootItems.some(o=>o.kind==='Skříň'&&!o.collected&&o.cell.x===5&&o.cell.y===7)"))
        xy=self.js("""()=>{
            const a=PPLes.point(E,{x:5,y:11}),b=document.getElementById('ve2c').getBoundingClientRect();
            return [a.x+b.x,a.y+b.y];
        }""")
        self.page.touchscreen.tap(*xy)
        self.page.wait_for_function("E.ve2.hero.x===5&&E.ve2.hero.y===11")

    def test_poskozena_stena_po_obnoveni_boje(self):
        result=self.js("""()=>{
            E._pendingEnemy=E.enemies[0];
            const cs={units:[{isPlayer:true,alive:true},{team:'enemy',alive:true}],log:[]};
            PPLes.fight(cs,E);
            const f=PPLes.scenery(cs),a=f.targets.find(o=>o.wall?.key==='d0s0');
            const initial=cs.terrain[a.y][a.x].blocked;
            const from={x:4,y:12},into={x:5,y:8};
            const before=f.clear(from,into);
            const chip=f.breakAt(a,false), part=JSON.parse(JSON.stringify(cs));
            const test=PPLes.scenery(part);
            const cracked=test.targets.find(o=>o.key===a.key);
            const left=PPSkody.remaining(cracked);
            const breach=test.breakAt(cracked,false);
            const next=JSON.parse(JSON.stringify(part));
            const opened=PPLes.scenery(next);
            const gone=opened.targets.filter(o=>o.wall?.key===a.wall.key);
            const free=gone.every(o=>o.gone&&!next.terrain[o.y][o.x].blocked);
            const impact=opened.targets.find(o=>o.wall?.key==='d0s1');
            const plan=PPSkody.plan(next,opened,impact,1);
            const sections=[...plan.broken.keys()].map(o=>o.wall).filter(Boolean);
            opened.breakAt(impact,true);
            const rubble=JSON.parse(JSON.stringify(next));
            const parts=PPLes.scenery(rubble).targets.filter(o=>o.wall?.house===0);
            return [initial,before,chip,left,breach,free,test.clear(from,into),sections.length===new Set(sections).size,
                parts.length,parts.every(o=>o.gone&&!rubble.terrain[o.y][o.x].blocked),
                PPLes.scenery({locationId:'junkyard',les:{revision:3}}).targets.some(o=>o.wall)];
        }""")
        self.assertEqual(result,[True,False,False,1,True,True,True,True,13,True,False])
