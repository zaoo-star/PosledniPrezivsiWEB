"""Lokální integrace Litavy. Python + Playwright, CHROMIUM ukazuje na spustitelný soubor."""
from pathlib import Path
import os, unittest
from playwright.sync_api import sync_playwright

GAME=Path(__file__).resolve().parents[2]/'hra'


class Svet(unittest.TestCase):
    def setUp(self):
        pw=sync_playwright().start()
        self.addCleanup(pw.stop)
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
            args=['--disable-gpu','--mute-audio','--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader'])
        self.addCleanup(browser.close)
        self.page=p=browser.new_page(offline=True,service_workers='block',has_touch=True,is_mobile=True,
            locale='cs-CZ',viewport={'width':390,'height':844})
        p.route('https://**',lambda r:r.abort())
        p.route('http://**',lambda r:r.abort())
        p.route_web_socket('**/*',lambda ws:ws.close())
        self.errors=[]
        p.on('pageerror',lambda e:self.errors.append(e.stack))
        p.goto((GAME/'index.html').as_uri()+'?qa=1&lang=cs',wait_until='domcontentloaded',timeout=90000)
        p.evaluate("""()=>{
            Object.assign(state.char,{gender:'male',classId:'survivor',name:'Test',hp:100});
            Object.assign(state,{activeTab:'map',confirmed:true,starterToolChosen:true});
            Object.assign(state.world,{currentLocation:'bucovice',traveling:false,visitedLocations:['bucovice']});
            state.guide={enabled:false,done:{}};
            state.equipped.weapon={...ITEMS.find(i=>i.id==='stalker_set_weapon')};
            state.inv=[{id:'ammo_arrow',type:'ammo',ammoType:'arrow',count:45}];
            state.settings??={};state.settings.batterySaver='off';document.body.classList.remove('pa-eco');
            state.time.hours=20;state.weather.current='rain';
            closeModal();
            const init=PPMestoArt.init;PPMestoArt.init=m=>{window.city=m;init(m)};
            PPMesto.open();
        }""")
        p.wait_for_function('window.city?.targets?.length>5',timeout=60000)

    def tearDown(self):
        self.assertEqual(self.errors,[])

    def test_povrchy_a_strop_pameti(self):
        p=self.page
        p.wait_for_function('PPLitavaModely.stats().cached>=3||PPLitavaModely.stats().failed',timeout=75000)
        stats=p.evaluate("PPLitavaModely.stats()")
        self.assertFalse(stats['failed'])
        self.assertLessEqual(stats['bytes'],22*1024*1024)
        self.assertGreaterEqual(stats['ready'],3)
        p.evaluate("""()=>{
            const hero=city.hero,p=city.byId.hotel;
            hero.x=p.x;hero.y=p.y-12;city.camera={x:p.x,y:p.y};city.follow=false;
            PPMestoArt.draw(city,performance.now()+700);
        }""")
        self.assertLess(p.evaluate("city.byId.hotel.opacity"),.5)

    def test_mestske_nosniky(self):
        p=self.page
        result=p.evaluate("""()=>{
            document.querySelector('#ppCity [data-cmd="mirit"]').click();
            const m=city,p=m.byId.trh;
            for(let i=0;i<3;i++){PPUlice.pick(m,[{p}],p.tiles[0],p.x,p.y);PPUlice.fire(m)}
            const sim=m.sim;const count=sim.parts.length;
            const t=performance.now(),highest=()=>Math.max(...sim.parts.map(a=>a.body.position.z));
            const initial=highest();
            const before=JSON.stringify(state.cityDamage);
            for(let n=0;n<=120;n++)sim.tick(t+16.67*n);
            return [count,highest()<initial,p.gone,!!m.path(m.hero.cell,[p.tiles[0]]),
                JSON.stringify(state.cityDamage)===before,getAmmoCount('arrow')];
        }""")
        self.assertGreaterEqual(result[0],16)
        self.assertLessEqual(result[0],64)
        self.assertEqual(result[1:],[True,True,True,True,42])


if __name__=='__main__':
    unittest.main()
