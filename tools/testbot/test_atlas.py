"""Interaktivní mapa a zachování cest při změně měřítka. Bez sítě a účtu."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Atlas(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    tearDown = base.Osudy.tearDown

    def setUp(self):
        base.Osudy.setUp(self)
        self.js("""() => {
            checkAchievements();
            Object.assign(state.world,{currentLocation:'shelter',visitedLocations:['shelter'],revealedLocations:[]});
            renderGame();closeModal();
        }""")
        self.page.wait_for_function("document.querySelector('pp-atlas')?.ready")
        # Prvotní přepočet úkolů překresluje celý obsah včetně mapy.
        self.page.wait_for_timeout(800)
        self.page.locator('pp-atlas').evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        self.page.wait_for_function("""() => {
            const node = document.querySelector('.wm-here');
            const r = node.getBoundingClientRect();
            return node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }""")

    def button(self, name):
        self.page.locator('[data-view='+name+']').tap()
        self.page.wait_for_timeout(85)

    def test_mobile(self):
        p = self.page
        self.assertEqual(p.locator('.wm-known').count(),1)
        self.assertEqual(p.locator('.wm-unknown').count(),p.locator('line[data-road]').count())
        self.assertIn('Neznámé místo',p.locator('[data-loc=old_farm]').get_attribute('aria-label'))
        before = self.js('JSON.stringify([state.mapLayoutSeed,state.world.currentLocation,WORLD_PATHS])')
        for w,h in [(320,568),(390,844),(844,390),(1180,860)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_timeout(120)
            self.button('home')
            self.assertTrue(self.js("""() => {
                const b=s=>document.querySelector(s).getBoundingClientRect();
                const c=b('.wm-here'),v=b('.ma-port'), t=document.querySelector('.ma-tools');
                return Math.abs(c.left+c.width/2-v.left-v.width/2)<2 &&
                  Math.abs(c.top+c.height/2-v.top-v.height/2)<2 && t.scrollWidth<=t.clientWidth+1;
            }"""),str(w))
            self.button('fit')
            self.assertTrue(self.js("""() => {
                const v=document.querySelector('.ma-port');
                return v.scrollWidth<=v.clientWidth+1 && v.scrollHeight<=v.clientHeight+1;
            }"""))
            self.button('eye')
            self.assertFalse(p.locator('.wm-unknown').first.is_visible())
            self.assertTrue(p.locator('.wm-here').is_visible())
            self.button('eye')
            p.locator('[data-loc=old_farm]').tap()
            self.assertEqual(p.locator('pp-atlas.ma-fit').count(),0)
            self.assertFalse(p.locator('#modalContent').is_visible())
        self.assertEqual(self.js('JSON.stringify([state.mapLayoutSeed,state.world.currentLocation,WORLD_PATHS])'),before)
        p.set_viewport_size(dict(width=390,height=844))
        self.button('home')
        self.button('in')
        self.button('in')
        self.assertTrue(self.js("""() => {
            const box=s=>document.querySelector(s).getBoundingClientRect();
            const g=box('#worldMapGrid'), paper=box('.ma-paper'), here=box('.wm-here'), v=box('.ma-port');
            return Math.abs(g.left-paper.left)<1 && Math.abs(g.right-paper.right)<1 &&
              Math.abs(here.left+here.width/2-v.left-v.width/2)<2 &&
              Math.abs(here.top+here.height/2-v.top-v.height/2)<2;
        }"""))
        self.assertTrue(p.locator('[data-view=in]').is_disabled())
        self.button('out')
        p.locator('[data-loc=old_farm]').tap()
        self.assertIn('neznámá lokace',p.locator('#modalContent').inner_text().lower())
        self.js('closeModal()')
        self.assertEqual(self.js('state.world.currentLocation'),'shelter')

    def test_position(self):
        self.js("""()=>{state.mapLayoutSeed=86;_ensureMapLayout();
            state.world.visitedLocations=WORLD_LOCATIONS.map(l=>l.id);
            renderGame();closeModal();}""")
        self.page.wait_for_timeout(230)
        self.assertEqual(self.page.locator('.wm-tile').count(),self.js('WORLD_LOCATIONS.length'))
        self.button('in')
        scroll = "(()=>{const v=document.querySelector('.ma-port');return [v.scrollLeft,v.scrollTop,v.scrollWidth]})()"
        self.js("document.querySelector('.ma-port').scrollTo(0,375)")
        self.page.wait_for_timeout(120)
        pos = self.js(scroll)
        self.js('renderFull()')
        self.page.wait_for_timeout(320)
        self.assertEqual(pos,self.js(scroll))
        self.button('home')
        self.js("""()=>{state.mapFilter='dungeon';renderGame();closeModal();}""")
        self.page.wait_for_timeout(150)
        self.assertGreater(self.page.locator('.ma-muted').count(),0)
        self.assertEqual(self.js("""()=>WORLD_LOCATIONS.filter(l=>l.type==='dungeon').every(l=>{
            const n=document.querySelector('.wm-tile[data-loc="'+l.id+'"]');
            return getComputedStyle(n).opacity==='1';
        })"""),True)
        self.js("""()=>{
            state.mapFilter='all';state.world.travelTo='bucovice';
            window.travelingPlayers=[{name:'Host',travelFrom:'shelter',travelTo:'bucovice',progress:.5}];
            renderGame();closeModal();
        }""")
        self.page.wait_for_timeout(150)
        self.assertTrue(self.js("""() => {
            const b=id=>document.querySelector('.wm-tile[data-loc="'+id+'"]').getBoundingClientRect();
            const r=document.querySelector('.ma-going').getBoundingClientRect();
            const a=b('shelter'),c=b('bucovice');
            const person=document.querySelector('[data-traveling-player]');
            return Math.abs(a.x+a.width/2-r.right)<1 && Math.abs(c.x+c.width/2-r.left)<1 &&
                Math.abs(c.y+c.height/2-r.bottom)<1 && person && Number(person.dataset.fromX)===552;
        }"""))

    def test_drag(self):
        p=self.page
        loc=p.locator('[data-loc=old_farm]').bounding_box()
        x,y=loc['x']+loc['width']/2,loc['y']+loc['height']/2
        old=self.js("document.querySelector('.ma-port').scrollLeft")
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+72,y+33,steps=6)
        p.mouse.up()
        self.assertLess(self.js("document.querySelector('.ma-port').scrollLeft"),old-60)
        self.assertFalse(p.locator('#modalContent').is_visible())
        self.button('home')
        p.locator('.wm-here').press('Enter')
        self.assertIn('Tady právě jsi',p.locator('#modalContent').inner_text())


if __name__ == '__main__':
    unittest.main()
