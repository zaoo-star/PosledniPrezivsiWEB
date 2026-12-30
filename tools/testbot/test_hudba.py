"""Hudba na pozadí: střídání scén, vypínač, hlasitost, smyčka a návrat na stejné místo. Potřebuje HTTP, soubor:// zvuk nepustí."""
import functools,http.server,threading,unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad
HRA=zaklad.HRA

class Tichy(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass

class Hudba(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    tearDown=zaklad.Krajina.tearDown
    def setUp(self):
        s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Tichy,directory=str(HRA)))
        threading.Thread(target=s.serve_forever,daemon=True).start();self.addCleanup(s.server_close);self.addCleanup(s.shutdown)
        self.ctx=self.browser.new_context(is_mobile=True,has_touch=True,locale='cs-CZ',service_workers='block',viewport={'width':360,'height':800})
        self.addCleanup(self.ctx.close)
        self.ctx.route('https://**',lambda r:r.abort());self.ctx.route_web_socket('**/*',lambda w:w.close())
        self.page=self.ctx.new_page();self.page.set_default_timeout(30000);self.errors=[];self.stazeno=[]
        self.page.on('pageerror',lambda e:self.errors.append(str(e)))
        self.page.on('request',lambda r:self.stazeno.append(r.url) if '/zvuk/' in r.url else None)
        old=zaklad.URL
        zaklad.URL=f'http://127.0.0.1:{s.server_port}/index.html'
        try: zaklad.Krajina.start(self)
        finally: zaklad.URL=old
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def st(self): return self.js('PPHudba.state')
    def play(self,name):
        self.page.wait_for_function("n=>PPHudba.state.playing===n&&PPHudba.state.volume>.05",arg=name)
        return self.st()

    def test_sceny_a_vypinac(self):
        self.page.touchscreen.tap(180,8)
        a=self.play('mesto');self.assertEqual(a['level'],2)
        self.js('window.combatState={units:[]}');self.play('boj')
        self.js('window.combatState=null');b=self.play('mesto')
        self.assertGreater(b['at'],a['at']);self.assertLessEqual(len(b['cached']),2)
        self.js("PPHudba.cycle()");self.assertEqual(self.js("PPHudba.label()"),'Nahlas')
        self.js("PPHudba.cycle()");self.assertEqual(self.st()['playing'],'')
        self.assertEqual(self.js("localStorage.getItem('pp_music')"),'0')
        self.js("PPHudba.cycle()");self.play('mesto')
        self.js("toggleSound()");self.page.wait_for_function("PPHudba.state.playing===''")
        self.js("toggleSound()");self.play('mesto')

    def test_vyber_sceny(self):
        self.assertEqual(self.js("""()=>{
            const w=state.world,out=[],see=()=>out.push(PPHudba.scene());
            state.time.hours=12;w.currentLocation='shelter';see();w.currentLocation='bucovice';see();
            w.currentLocation='forest_edge';see();window._explore3D={};see();
            state.time.hours=23;see();state.time.hours=12;w.currentLocation='abandoned_mine';see();
            window.combatState={};see();window.combatState=null;window._explore3D=null;return out;
        }"""),['mesto','mesto','pustina','pustina','podzemi','podzemi','boj'])

    def test_skutecny_boj(self):
        self.page.touchscreen.tap(180,8);self.play('mesto')
        self.js("""()=>{
            state.time.hours=12;state.world.actionLimits={};
            const l=WORLD_LOCATIONS.find(q=>q.enemies?.length&&q.type!=='home'&&!/mine|bunker|cave/.test(q.id));
            state.world.currentLocation=l.id;state.world.visitedLocations.push(l.id);
            switchTab('map');closeModal();show3DExploration(l.id);
        }""")
        self.page.wait_for_function("window._explore3D?.ve2?.hero&&_explore3D.enemies?.length");self.play(self.js("PPHudba.scene()"))
        self.assertEqual(self.js("PPHudba.scene()"),'podzemi' if self.js("state.time.hours>=22||state.time.hours<5") else 'pustina')
        self.js("()=>{const E=_explore3D;E.inCombat=true;start3DCombat(E.enemies.find(e=>e.alive!==false))}")
        self.play('boj');self.assertTrue(self.js("!!window.combatState"))

    def test_smycky(self):
        # Konec smyčky plynule navazuje na začátek a délky v kódu sedí se soubory.
        for n in ('pustina','mesto','podzemi','boj'):
            d=self.js("""async n=>{
                const b=await new OfflineAudioContext(2,1,24000).decodeAudioData(await(await fetch('zvuk/'+n+'.mp3')).arrayBuffer());
                const src=await(await fetch('rez/hudba.js')).text(),D=Function('return '+src.match(new RegExp(n+':([0-9.*/]+)'))[1])(),x=b.getChannelData(0);
                const a=1.5*24000|0,z=Math.round((1.5+D)*24000);let s=0,e=0;
                for(let i=-12000;i<12000;i++){s+=x[a+i]**2;e+=(x[a+i]-x[z+i])**2;}
                return [b.duration-D,Math.sqrt(e/s)];
            }""",n)
            self.assertAlmostEqual(d[0],3,delta=.12,msg=n);self.assertLess(d[1],.2,n)
if __name__=='__main__': unittest.main()
