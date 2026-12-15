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

    def test_vystroj_v_pohybu(self):
        # Skutečný WebGL z téhož původu včetně obrázku, měření po převodu do souřadnic modelu.
        result = self.js("""async()=>{
            const canvas=document.createElement('canvas');
            canvas.width=canvas.height=312;
            const g=canvas.getContext('2d',{willReadFrequently:true});
            g.translate(156,248);
            const player={},rows=[],attach=PPSatna.attach;
            PPSatna.attach=(kit,body,t,m,aim)=>{
                attach(kit,body,t,m,aim);
                if(!body.mat.every(Number.isFinite)||!m.every(Number.isFinite))throw Error('Kostra');
                rows.push([t,m[13],m[14],Math.hypot(m[0],m[1],m[2])]);
            };
            async function change(id,armor,gender){
                state.char.gender=gender;
                state.equipped={weapon:id?{id}:null,armor:{id:armor},gloves:{id:'leather'}};
                const kit=PPSatna.outfit();
                await Promise.all([kit.icon?.decode(),PPTela.request('hlava'+kit.head),
                    PPTela.request(kit.cut+'-'+kit.g),PPTela.request('ruce-'+kit.g)]);
            }
            function draw(now,step,d=3){
                g.clearRect(-156,-248,312,312);
                if(!PPSatna.live(g,0,0,213,d,step.aiming?17:0,player,step,now))
                    throw Error('Vykreslení');
                const pixels=g.getImageData(0,0,312,312).data;
                return pixels;
            }
            await change('pipe_rifle','','male');
            const equipped=draw(1000,{});
            draw(1120,{walk:.3});draw(1190,{aiming:true});draw(1260,{aiming:true});
            draw(1290,{});draw(1540,{});
            draw(1560,{aiming:true});draw(1770,{aiming:true});
            draw(1800,{guard:true,ranged:true,attack:.46});
            draw(1890,{guard:true});draw(2140,{guard:true});
            await change('pistol','heavy','female');draw(2300,{});
            await change('pipe_rifle','heavy','female');draw(2400,{});
            await change('','','male');
            const bare=draw(2900,{});
            let different=0;
            for(let i=0;i<bare.length;i+=4)if(Math.abs(equipped[i]-bare[i])>18)different++;
            return {rows,different};
        }""")
        rows = result['rows']
        self.assertIn('/img/items/pipe_rifle.webp', self.js('[...mapy]'))
        self.assertGreater(result['different'], 120)
        self.assertEqual(len(rows), 13)
        self.assertLess(rows[0][3], .71)
        self.assertGreater(min(rows[i][1] for i in [0, 1, 5, 10]), 0)
        self.assertEqual([rows[i][0] for i in [0, 1, 5, 7, 8, 10]], [0, 0, 0, 1, 1, 0])
        self.assertTrue(0 < rows[3][0] < 1)
        self.assertAlmostEqual(rows[3][0], rows[4][0])
        self.assertLess(rows[7][1], -.2)
        self.assertLess(rows[11][3], rows[0][3] / 2)
        self.assertLess(rows[11][2], rows[0][2])
        self.assertGreater(rows[12][1], rows[0][1] + .1)
        self.assertEqual(self.errors, [])

    def test_omezene_animace_vystroje(self):
        self.page.emulate_media(reduced_motion='reduce')
        steps=self.js("""async()=>{
            state.char.gender='male';
            state.equipped={weapon:{id:'pipe_rifle'}};
            const kit=PPSatna.outfit(),owner={},c=document.createElement('canvas'),poses=[];
            await Promise.all([kit.icon.decode(),PPTela.request('hlava0'),PPTela.request('kosile-m')]);
            const attach=PPSatna.attach;
            PPSatna.attach=(...a)=>{attach(...a);poses.push(a[2])};
            for(const [i,aiming] of [false,true,false].entries()){
                PPSatna.live(c.getContext('2d'),90,112,92,3,aiming?17:0,owner,{aiming},1000+33*i);
            }
            return poses;
        }""")
        self.assertEqual(steps, [0, 1, 0])
        self.assertEqual(self.errors, [])
