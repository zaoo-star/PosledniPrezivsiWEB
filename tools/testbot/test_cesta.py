"""Místní průchod cestovními okny bez účtu a bez připojení k serveru."""
from datetime import datetime
import os
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"


class Cesta(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        c = self.browser.new_context(
            offline=True, service_workers="block", locale="cs-CZ", timezone_id="Europe/Prague",
            viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
        )
        self.addCleanup(c.close)
        prefix = HRA.as_uri() + "/"
        c.route("**/*", lambda r: r.continue_() if r.request.method == 'GET' and
                r.request.url.startswith(prefix) else r.abort())
        c.route_web_socket("**/*", lambda ws: ws.close())
        self.page = p = c.new_page()
        self.errors = []
        p.on("pageerror", lambda e: self.errors.append(e.stack))
        p.set_default_timeout(6000)
        p.goto((HRA / 'index.html').as_uri(), timeout=30000)
        p.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T14:07:00+01:00'))
        self.js = p.evaluate
        self.js("""() => {
            Object.assign(state.char,{name:'Hráč',gender:'male',classId:'survivor'});
            Object.assign(state,{confirmed:true,starterToolChosen:true,activeTab:'map',firstTravelDone:true});
            state.guide={enabled:false,done:{}};
            state.time.hours=14;
            state.weather={current:'storm',lastChange:Date.now(),duration:86400000};
            state.injuries={active:['sprain','cut'].map(id=>({id,startTime:Date.now(),duration:86400000}))};
            state.char.attrs.agi=6;
            state.equipped.boots=ITEMS.find(i=>i.id==='sandals');
            state.mutations=['iron_bones'];
            state.inv=[];
            window.dest=WORLD_LOCATIONS.find(q=>q.x===-4 && q.y===-1);
            window.road=WORLD_PATHS.find(r=>[r.from,r.to].includes(dest.id) && r.time===34 && r.danger===1);
            const start=road.from===dest.id?road.to:road.from;
            Object.assign(state.world,{currentLocation:start,visitedLocations:['shelter',start],revealedLocations:[]});
            renderGame();checkAchievements();closeModal();
        }""")
        self.go = p.locator('.ct-window footer button:first-child')

    def tearDown(self):
        self.assertFalse(self.errors)

    def test_time_and_layout(self):
        p = self.page
        self.js("document.querySelector('#worldMapGrid').scrollIntoView({block:'center',behavior:'instant'})")
        self.js('quickTravel(dest.id)')
        self.assertNotIn(self.js('dest.name'),p.locator('.ct-window').inner_text())
        self.assertEqual(p.locator('[data-ct-total]').inner_text(),'2 h 7 min')
        self.assertEqual(p.locator('[data-ct-minutes]').inner_text(),'16:14')
        self.assertEqual(self.js('PPCesta.plan(road,dest.id).steps.map(s=>s.delta)'),[30,33,19])
        self.assertFalse(self.js('state.world.traveling'))
        p.locator('.ct-more summary').tap()
        self.assertIn('127 min',p.locator('.ct-total').inner_text())
        for w,h in [(320,568),(360,700),(667,375),(844,390),(1024,768),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            self.assertTrue(self.js("""() => {
                const win=document.querySelector('.ct-window'), box=win.getBoundingClientRect();
                const buttons=[...win.querySelectorAll('footer button')];
                for(const e of win.querySelectorAll('.ct-scroll,.ct-body')) e.scrollTop=e.scrollHeight;
                return box.top>=0 && box.bottom<=innerHeight && buttons.length===2 &&
                    !win.querySelector('.scroll-arrow-btn') &&
                    [...win.querySelectorAll('.ct-scroll,.ct-body,.ct-hero,.ct-button,.ct-stats,.ct-more')]
                        .every(e=>e.scrollWidth<=e.clientWidth+1) &&
                    buttons.every(b=>{
                        const r=b.getBoundingClientRect();
                        return r.height>=44 && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                    });
            }"""),str(w))
        self.go.tap()
        self.assertEqual(self.js('state.world.travelDuration'),127*60000)
        self.assertEqual(self.js('state.world.travelTo'),self.js('dest.id'))
        self.assertNotIn(self.js('dest.name'),p.locator('#journey').inner_text())
        self.assertIn('16:14',p.locator('[data-arrival]').inner_text())
        p.wait_for_function("""() => {
            const rect=document.querySelector('#journey').getBoundingClientRect();
            return rect.top>=0 && rect.bottom<innerHeight-65;
        }""")
        self.js('state.world.travelStart-=state.world.travelDuration/2;updateJourney()')
        self.assertEqual(p.locator('#journey [data-progress]').inner_text(),'50 %')
        self.assertIn('1:03:30',p.locator('#journey [data-left]').inner_text())
        p.locator('#journey [onclick="cancelTravel()"]').tap()
        self.assertFalse(self.js('state.world.traveling || state.world.travelTo'))

    def test_known_place_and_next_leg(self):
        self.js("""() => {
            // Třetí návštěva by automaticky otevřela okno dokončeného úvodu.
            state.world.visitedLocations=[state.world.currentLocation,dest.id];
            window.landOwnershipCache={[dest.id]:{customName:'Továrna <test>',owner:'Ota'}};
            showLocationPreview(dest.id);
        }""")
        self.assertIn('továrna <test>',self.page.locator('#ct-title').inner_text().lower())
        self.assertFalse(self.js("!!document.querySelector('.ct-window test')"))
        self.page.locator('.ct-window details:nth-of-type(2) summary').tap()
        self.assertIn('Ota',self.page.locator('.ct-window').inner_text())
        self.page.locator('.ct-window footer [data-plate=back]').tap()
        self.assertFalse(self.js('state.world.traveling'))
        self.js('showLocationPreview(state.world.currentLocation)')
        self.assertEqual(self.page.locator('[data-location-here]').count(),1)
        self.assertEqual(self.page.locator('.ct-window footer button').count(),1)
        self.js("""() => {
            const from=state.world.currentLocation;
            const far=WORLD_LOCATIONS.find(q=>q.id!==from&&!WORLD_PATHS.some(p=>
                [p.from,p.to].includes(from)&&[p.from,p.to].includes(q.id)));
            showCoordsInfo(far.x,far.y);
        }""")
        self.assertIn('Není přímá cesta',self.page.locator('.ct-window').inner_text())
        self.go.tap()
        self.assertFalse(self.js('state.world.traveling'))
        self.assertTrue(self.page.locator('[data-ct-total]').is_visible())

    def test_guards(self):
        self.js("""() => {
            const from=state.world.currentLocation;
            const high=WORLD_PATHS.find(p=>p.danger>=3 && [p.from,p.to].includes(from));
            window.dangerId=high.from===from?high.to:high.from;
            startTravel(dangerId);
        }""")
        self.assertEqual(self.go.get_attribute('data-plate'),'danger')
        self.js('window._pvpCombatRaidId="test"')
        self.go.tap()
        self.assertFalse(self.js('state.world.traveling'))
        self.js("window._pvpCombatRaidId=null;state.weather.current='sunny'")
        self.go.tap()
        self.assertFalse(self.js('state.world.traveling'))
        self.assertIn('Podmínky se změnily',self.page.locator('.ct-window').inner_text())
        self.go.tap()
        self.assertTrue(self.js('state.world.traveling && state.world.travelTo===dangerId'))

    def test_first_and_overnight(self):
        self.page.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T23:59:00+01:00'))
        self.js("""() => {
            state.world.currentLocation='shelter';
            state.world.visitedLocations=['shelter'];
            state.firstTravelDone=false;
            state.carryWeight=53.2;state.maxCarryWeight=50;
            quickTravel('forest_edge');
        }""")
        self.assertIn('3,2 kg',self.page.locator('.ct-window').inner_text())
        self.assertEqual(self.page.locator('.ct-window [onclick*="startTravel"]').count(),0)
        self.js("state.carryWeight=0;quickTravel('forest_edge')")
        self.assertEqual(self.page.locator('[data-ct-total]').inner_text(),'3 min')
        self.assertEqual(self.page.locator('[data-ct-minutes]').inner_text(),'zítra 00:02')
        self.go.tap()
        self.assertEqual(self.js('state.world.travelDuration'),180000)
        self.assertIn('zítra 00:02',self.page.locator('#journey [data-arrival]').inner_text())
