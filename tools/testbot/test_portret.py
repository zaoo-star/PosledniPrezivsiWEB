"""Offline prohlídka na výšku i na šířku. Podklady ze stejného původu jako hra."""
import unittest
from urllib.parse import unquote, urlsplit
from datetime import datetime
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


HRA = base.HRA


class Portret(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)

    def setUp(self):
        self.errors = []
        ctx = self.browser.new_context(
            offline=True, service_workers="block", locale="cs-CZ", timezone_id="Europe/Prague",
            viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
        )
        self.addCleanup(ctx.close)
        def local(route):
            request = route.request
            url = urlsplit(request.url)
            path = (HRA / unquote(url.path).lstrip('/')).resolve()
            if request.method == 'GET' and url.netloc == 'nahled.invalid' and path.is_relative_to(HRA) and path.is_file():
                return route.fulfill(path=path)
            route.abort()
        ctx.route("**/*", local)
        ctx.route_web_socket("**/*", lambda ws: ws.close())
        p = self.page = ctx.new_page()
        p.on("pageerror", lambda e: self.errors.append(e.stack))
        p.set_default_timeout(10000)
        p.add_init_script("""(()=>{
          const proto=window.WebGL2RenderingContext?.prototype;
          if(!proto)return;
          const orig=proto.texImage2D;
          window.mapy=new Set;
          proto.texImage2D=function(...a){
            const r=orig.apply(this,a);
            if(a.at(-1)?.src)mapy.add(new URL(a.at(-1).src).pathname);
            return r
          }
        })()""")
        p.goto("https://nahled.invalid/index.html")
        p.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T15:00:00+01:00'))
        self.js = p.evaluate
        if not self.js("!!document.createElement('canvas').getContext('webgl2')"):
            self.skipTest("Vyžaduje WebGL 2")

    def otevrit(self, gender, helmet):
        self.js("""([gender,helm])=>{
            Object.assign(state.char,{name:'Zao',gender,classId:'survivor'});
            Object.assign(state,{confirmed:true,starterToolChosen:true,firstTravelDone:true});
            state.guide={enabled:false,done:{}};
            state.equipped={armor:{id:'combat_armor'},helmet:helm?{id:helm}:null,boots:{id:'combat_boots'}};
            closeModal();
            state.inv=[];renderGame();closeModal();switchTab('inv');
        }""", [gender, helmet])
        self.page.locator('.pp-body.model-ready').tap()
        self.page.wait_for_function("""()=>document.querySelector('.pp-zoom canvas')?.height===1056""")
        self.page.locator('[data-pose=portrait]').tap()
        self.page.locator('[data-pose=portrait][aria-pressed=true]').wait_for()
        self.page.wait_for_timeout(180)
        self.assertIn('/rez/poutnik-heads.webp', self.js('[...mapy]'))
        self.assertIn('/rez/poutnik-body%d.webp' % (2 if gender == 'female' else 0), self.js('[...mapy]'))
        self.assertEqual(self.errors, [])

    def test_otevrena_helma(self):
        self.otevrit('male', 'ballistic_helmet')
        self.assertEqual(self.js('PPSatna.outfit().head'), 7)
        self.assertTrue(self.js("""()=>document.querySelector('.pp-zoom canvas').getContext('2d').getImageData(330,260,1,1).data[3]===255"""))
        self.page.set_viewport_size({'width':844,'height':390})
        for pose in ('walk','guard','idle'):
            self.page.locator('[data-pose='+pose+']').tap()
            self.page.locator('[data-pose='+pose+'][aria-pressed=true]').wait_for()
        self.assertTrue(self.js("()=>[...document.querySelectorAll('.pp-zoom button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight+1)"))
        self.page.locator('.pp-zoom .close-pp').tap()
        self.page.locator('.pp-zoom').wait_for(state='detached')
        self.assertEqual(self.errors, [])

    def test_bez_helmy(self):
        self.otevrit('female', None)
        self.assertEqual(self.js('PPSatna.outfit().head'), 1)
        self.page.locator('.pp-zoom .close-pp').tap()
        self.page.locator('.pp-zoom').wait_for(state='detached')
        self.assertEqual(self.errors, [])
