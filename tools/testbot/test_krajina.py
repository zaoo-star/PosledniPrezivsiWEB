"""Izolované ověření map, dotykového ovládání a podkladů bez účtu a sítě."""
import os
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"
URL = (HRA / "index.html").as_uri()


class Krajina(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"),
            args=["--disable-gpu", "--disable-software-rasterizer", "--mute-audio"])
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.ctx = self.browser.new_context(
            offline=True, is_mobile=True, has_touch=True, locale="cs-CZ",
            service_workers="block", viewport={"width": 360, "height": 800})
        self.addCleanup(self.ctx.close)
        for pattern in ["https://**", "http://**"]:
            self.ctx.route(pattern, lambda route: route.abort())
        self.ctx.route_web_socket("**/*", lambda ws: ws.close())
        self.page = self.ctx.new_page()
        self.page.set_default_timeout(30000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))

    def start(self, lang="cs"):
        self.page.goto(URL + "?lang=" + lang + "&qa=1", wait_until="domcontentloaded")
        self.page.evaluate("""() => {
            Object.assign(state.char,{name:'Test',gender:'male',classId:'survivor'});
            Object.assign(state,{money:2000,confirmed:true,starterToolChosen:true,activeTab:'map',
                firstTravelDone:true,guide:{enabled:false,done:{}},equipped:{},inv:[],baseItems:[]});
            Object.assign(state.world,{currentLocation:'shelter',
                visitedLocations:['shelter','bucovice','forest_edge'],revealedLocations:[]});
            window.guestsDisabled=false;window.creatingNewCharacter=false;
            renderGame();closeModal();
        }""")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def check_atlas(self, lang):
        self.start(lang)
        page = self.page
        self.assertFalse(page.evaluate("""performance.getEntriesByType('resource')
            .some(x=>x.name.endsWith('atlas-sveta.webp'))"""))
        page.evaluate("document.querySelector('.pp-otevrit-atlas').click()")
        atlas = page.locator(".pp-atlas-sveta")
        atlas.wait_for()
        self.assertEqual(atlas.locator("option").count(), page.locator("#worldMapGrid .wm-tile[data-loc]").count())
        self.assertLess(atlas.locator("option").count(), page.evaluate("WORLD_LOCATIONS.length"))
        hidden = page.evaluate("document.querySelector('#worldMapGrid .wm-unknown').dataset.loc")
        self.assertIn("Unknown location" if lang == "en" else "Neznámé místo",
                      atlas.locator(f'option[value="{hidden}"]').text_content())
        for size in [(360, 800), (844, 390), (412, 860)]:
            page.set_viewport_size(dict(zip(("width", "height"), size)))
            self.assertTrue(atlas.evaluate("""d=>d.scrollWidth<=d.clientWidth &&
                d.scrollHeight<=d.clientHeight && d.querySelector('canvas').clientHeight>=200"""))
        for key in ["fit", "plus", "minus", "eye", "hero"]:
            atlas.locator(f"[data-a={key}]").tap()
        atlas.locator("select").select_option("bucovice")
        self.assertIn("Bučovice", atlas.locator("footer").inner_text())
        atlas.locator("[data-a=go]").tap()
        atlas.wait_for(state="detached")
        self.assertIn("bučovice", page.locator("#modal.show").inner_text().lower())
        self.assertTrue(page.evaluate("state.world.currentLocation==='shelter'&&!state.world.traveling"))
        page.evaluate("""() => {
            closeModal();state.world.visitedLocations=WORLD_LOCATIONS.map(l=>l.id);
            renderGame();closeModal();PPAtlasSveta.open()
        }""")
        self.assertEqual(atlas.locator("option").count(), page.evaluate("WORLD_LOCATIONS.length"))
        atlas.locator("[data-a=close]").tap()
        atlas.wait_for(state="detached")

    def test_map_cs(self):
        self.check_atlas("cs")

    def test_map_en(self):
        self.check_atlas("en")

    def test_pinch_town(self):
        self.start()
        page=self.page
        page.evaluate("""() => {
            const init=PPMestoArt.init;
            PPMestoArt.init=m=>{window.cityCheck=m;init(m)};
            state.world.currentLocation='bucovice';PPMesto.open();
        }""")
        page.wait_for_function("window.cityCheck?.w>0 && cityCheck?.h>0")
        # Ruční gesto mimo střed, posun oběma prsty a návrat k postavě.
        center = page.evaluate("""() => {
            const m=cityCheck,b=m.canvas.getBoundingClientRect();
            m.follow=false;
            window.worldPoint=(x,y)=>[m.camera.x+(x-b.left-m.w/2)/m.z,
                                    m.camera.y+(y-b.top-m.h/2)/m.z];
            return [Math.round(b.left+m.w*.34),Math.round(b.top+m.h*.38)];
        }""")
        cdp=self.ctx.new_cdp_session(page)
        x,y=center
        before=page.evaluate("p=>worldPoint(...p)",center)
        def send(kind,points):
            cdp.send("Input.dispatchTouchEvent",dict(type="touch"+kind,
                touchPoints=[dict(x=a,y=b,id=n) for n,(a,b) in enumerate(points)]))
        send("Start",[(x-32,y),(x+32,y)])
        for i in range(1,7):
            send("Move",[(x-32-i*2,y+2*i),(x+32+i*8,y+2*i)])
        send("End",[])
        after=page.evaluate("p=>worldPoint(...p)", [x+18,y+12])
        for a,b in zip(before,after):
            self.assertAlmostEqual(a,b,delta=2)
        self.assertTrue(page.evaluate("cityCheck.z>1.3 && !cityCheck.hero.path.length"))
        page.locator('#ppCity [data-cmd=stred]').tap()
        self.assertTrue(page.evaluate("cityCheck.follow"))
        page.locator('#ppCity [data-cmd=zpet]').first.tap()
        page.locator('#ppCity').wait_for(state="detached")

    def test_materials(self):
        self.start()
        self.assertTrue(self.page.evaluate("""async () => {
            // Slabý stroj zapne úsporný režim, který kulisy schválně nekreslí.
            fieldArt.eco=()=>false;
            await Promise.all([PPPodlozi.prepare(),PPKulisy.load(),PPKulisy.load('haj'),
                PPKulisy.load('teren-boje')].map(img=>img.decode()));
            const c=document.createElement('canvas'),g=c.getContext('2d');
            c.width=420;c.height=280;
            const zones=new Set(WORLD_LOCATIONS.map(loc=>PPLes.terrain(loc)));
            for(const zone of zones){
                const surface=c.cloneNode(),ctx=surface.getContext('2d');
                let count=0;
                const draw=ctx.drawImage.bind(ctx);
                ctx.drawImage=(...args)=>{count++;draw(...args)};
                PPPodlozi.bake(surface,zone,'test');
                if(!count)return false;
                // Opakované vykreslení nesmí nanést druhou vrstvu.
                count=0;PPPodlozi.bake(surface,zone,'test');
                if(count)return false;
            }
            const cell={x:200,y:120,cw:84,rh:48};
            if(!PPKulisy.prop(g,12,100,200,.65,'snih')||!PPKulisy.prop(g,22,200,200,.7,'sopka'))return false;
            for(const type of ['fire','crate','mud','bush','wire','machine','bones','crater']){
                if(!PPKulisy.combat(g,cell,{type},false))return false;
            }
            return !PPKulisy.combat(g,cell,{type:'missing'},false)&&zones.size>=13;
        }"""))

    def test_mobile_scaling(self):
        self.start()
        # Stejné plátno, nejprve pomalé kreslení, pak stabilních třicet snímků.
        original, slow, fast, manual = self.page.evaluate("""() => {
            const c=document.createElement('canvas'),fixed=document.createElement('canvas');
            const native=Object.getOwnPropertyDescriptor(window,'devicePixelRatio');
            try{
                Object.defineProperty(window,'devicePixelRatio',{configurable:true,value:3});
                let t=1000,original=PPDetail.ratio(c,t,2,true),slow,fast,manual;
                for(let i=0;i<32;i++){
                    slow=PPDetail.ratio(c,t+=60,2,true);
                    manual=PPDetail.ratio(fixed,t,2,false);
                }
                for(let i=0;i<195;i++)fast=PPDetail.ratio(c,t+=33,2,true);
                return [original,slow,fast,manual];
            }finally{
                if(native)Object.defineProperty(window,'devicePixelRatio',native);
                else delete window.devicePixelRatio;
            }
        }""")
        self.assertLess(slow, original)
        self.assertEqual(fast, original)
        self.assertEqual(manual, original)

    def test_slow_frames(self):
        self.start()
        # Prodleva mezi snímky není cena kreslení. Změna se smí týkat jen
        # právě vykreslovaného plátna a ruční volbu kvality musí respektovat.
        trace=self.page.evaluate("""() => {
            const a=document.createElement('canvas'),b=document.createElement('canvas');
            let now=1000;
            const clock=Object.getOwnPropertyDescriptor(performance,'now');
            try{
                Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
                function paint(cv,cost,auto=true){
                    now+=500;
                    PPDetail.ratio(cv,now,2,auto);
                    now+=cost;PPDetail.finishFrame(cv);
                    return PPDetail.sprites(cv);
                }
                for(let i=0;i<20;i++)paint(a,8);
                const rest=PPDetail.sprites(a);
                paint(a,410);paint(a,9);
                const busy=[];
                for(let i=0;i<6;i++)busy.push(paint(a,170));
                for(let i=0;i<12;i++)paint(b,130,false);
                return [rest,busy,PPDetail.sprites(b),paint(a,10),paint(a,10,false)];
            }finally{
                if(clock)Object.defineProperty(performance,'now',clock);
                else delete performance.now;
            }
        }""")
        self.assertEqual(trace,[False,[False]*5+[True],False,True,False])

    def test_cold_forest_without_optional_textures(self):
        self.ctx.route("**/rez/{kulisy,podlozi,haj}.webp", lambda route: route.abort())
        self.start()
        self.page.evaluate("""() => {
            state.world.currentLocation='forest_edge';show3DExploration('forest_edge')
        }""")
        self.page.wait_for_function("!!window._explore3D?.les && !!_explore3D.running")
        self.assertFalse(self.page.evaluate("!!PPPodlozi.prepare().naturalWidth"))
        self.assertEqual(self.page.evaluate("_explore3D.les.locationId"), "forest_edge")


if __name__ == "__main__":
    unittest.main()
