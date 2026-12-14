"""Odchod z mapy včetně dotyku mimo síť, bojového přerušení a vydání kořisti."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Hranice(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def scena(self):
        self.page.on('console', lambda m:self.errors.append(m.text)
                     if 'TypeError:' in m.text or 'ReferenceError:' in m.text else None)
        self.js("""() => {
            checkAchievements();closeModal();
            const loc=WORLD_LOCATIONS.find(x=>x.id==='junkyard');
            state.world.currentLocation=loc.id;
            const create=PPHranice.create;
            PPHranice.create=options=>{
                const result=create(options);window.edges=result.paths;
                return result;
            };
            ve2Start(loc);
            window.E=_explore3D;
            E.enemies.forEach(e=>e.alive=false);
            E.loot.push({items:[{...ITEMS.find(i=>i.id==='scrap'),count:3}]});
            _exploreLootInsure(E);
            const before=state.resources.scrap;
            window.given=()=>state.resources.scrap-before;
            window.edgePoint=e=>{
                const p=PPLes.point(E,e.gate),b=document.querySelector('#ve2c').getBoundingClientRect();
                return [b.x+p.x+(e.x+e.dx*23-64*e.gate.x-32*(e.gate.y&1))*p.z,
                    b.y+p.y+(e.y+e.dy*23-30*e.gate.y)*p.z];
            };
        }""")
        self.page.wait_for_function('!!PPLes.point(E,E.ve2.hero)')

    def test_pruchody_vsech_lokaci(self):
        src=(base.HRA/'rez/les.js').read_text().replace('window.PPLes =','window.testles =').replace(
            'return {point,init,scenery','window.plan={passages,solid,area,valid,reachable,id,pos,eq,update,exit,session,go};return {point,init,scenery')
        self.js("(()=>{"+src+"})()")
        counts=self.js("""()=>{
            const dirs=new Set();
            let checked=0;
            for(const loc of WORLD_LOCATIONS){
                const E=ve2Create(loc);testles.init(E);
                const {passages,reachable,id,valid,solid,pos,area,eq}=plan;
                if(passages.length<2||area&&passages.length!==6)throw Error('Chybí průchod '+loc.id);
                for(const e of passages){
                    for(const q of [e.gate,e.last])if(!valid(q)||solid(q)||!reachable.has(id(q)))throw Error(loc.id);
                    const w=PPHranice.stride(e,pos(e.last),4,100,338);
                    if(!Number.isFinite(w.duration)||(w.end.x-e.x)*e.dx+(w.end.y-e.y)*e.dy<60)throw Error('Krok '+loc.id);
                    const G={z:.75,left:7,top:21},q={x:(e.x+24*e.dx-7)*.75,y:(e.y+24*e.dy-21)*.75};
                    if(PPHranice.hit(passages,G,q)!==e)throw Error('Pás '+loc.id);
                    dirs.add(e.dx+','+e.dy);checked++;
                }
            }
            return [dirs.size,checked,WORLD_LOCATIONS.length];
        }""")
        self.assertEqual(counts[0],4)
        self.assertGreaterEqual(counts[1],counts[2]*4)

    def test_primy_dotyk_za_okrajem(self):
        self.scena()
        p=self.page
        self.js("E.ve2.hero=edges[0].gate;ve2Kick(600)")
        p.wait_for_function('edgePoint(edges[0])[1]<260')
        p.wait_for_timeout(330)
        p.touchscreen.tap(*self.js("edgePoint(edges[0])"))
        p.wait_for_function('!!document.querySelector("#cv2.les-out")')
        self.assertEqual(self.js('[given(),E.exitReached,E._exitConfirmPending]'),[0,False,False])
        self.js('ve2ExitBtn();confirm3DExit(true);ve2Leave();ve2Map()')
        p.wait_for_selector('.les-haul')
        self.assertEqual(self.js('[given(),E.exitReached,window._explore3D]'),[3,True,None])

    def test_plan_zustat_a_potvrdit(self):
        self.scena()
        p=self.page
        self.js("E.ve2.hero=edges[1].gate;ve2Kick(550);ve2Map()")
        x,y=self.js("""()=>{
            const g=edges[1].gate,b=document.querySelector('#ve2big').getBoundingClientRect();
            return [b.x+(17+(g.x+.5*(g.y&1))*386/39)*b.width/420,b.y+(17+g.y*306/56)*b.height/340];
        }""")
        p.touchscreen.tap(x,y)
        p.locator('[onclick="confirm3DExit(false)"]').tap()
        self.assertEqual(self.js('[given(),E.exitReached,E.ve2.busy,E._exitConfirmPending]'),[0,False,False,False])
        p.locator('[onclick="ve2ExitBtn()"]').tap()
        p.set_viewport_size({'width':800,'height':360})
        p.locator('[onclick="confirm3DExit(true)"]').tap()
        p.wait_for_selector('.les-haul')
        self.assertEqual(self.js('[given(),E.exitReached]'),[3,True])

    def test_prekazka_a_souboj(self):
        self.scena()
        stopped=self.js("""()=>{
            const a=edges.find(o=>o.dx===-1);
            const q={x:a.gate.x+1,y:a.gate.y};
            E.ve2.hero=q;
            Object.assign(E.enemies[0],{alive:true,cell:{x:a.gate.x,y:a.gate.y+1}});
            window.encounter=null;
            start3DCombat=e=>window.encounter=e;
            PPLes.exit(E,a,true);
            PPLes.draw(E,document.querySelector('#ve2c'),performance.now()+650);
            return [E.inCombat,encounter===E.enemies[0],E.exitReached,E._exitConfirmPending,given()];
        }""")
        self.assertEqual(stopped,[True,True,False,False,0])

    def test_smer_a_omezeny_pohyb(self):
        self.page.emulate_media(reduced_motion='reduce')
        self.scena()
        self.js("""()=>{
            const a=edges.find(e=>e.dx===1);
            E.ve2.hero={x:a.gate.x-5,y:a.gate.y};
            PPLes.exit(E,a,true);
        }""")
        self.page.wait_for_function('E.ve2.route.length>0')
        self.js("""()=>{
            const c=E.ve2.route[0];
            ve2Map();
            const cv=document.querySelector('#ve2big'),b=cv.getBoundingClientRect();
            cv.onclick({clientX:b.x+(17+(c.x+.5*(c.y&1))*386/39)*b.width/420,clientY:b.y+(17+c.y*306/56)*b.height/340});
        }""")
        self.page.wait_for_timeout(1050)
        self.assertEqual(self.js('[E.exitReached,E._exitConfirmPending,given()]'),[False,False,0])
        self.js('PPLes.exit(E,edges.find(e=>e.dx===1),true)')
        self.page.wait_for_function('!window._explore3D')
        self.assertEqual(self.js('given()'),3)
