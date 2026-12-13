"""Samostatný test Průvodce přeživšího v místní kopii hry bez připojení k serveru."""
import os
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"


class Pruvodce(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(
            offline=True, service_workers="block", locale="cs-CZ",
            is_mobile=True, has_touch=True, viewport={"width": 360, "height": 720},
        )
        self.addCleanup(context.close)
        prefix = HRA.as_uri() + "/"

        def local_only(route):
            if route.request.method == "GET" and route.request.url.startswith(prefix):
                route.continue_()
            else:
                route.abort()

        context.route("**/*", local_only)
        context.route_web_socket("**/*", lambda ws: ws.close())
        self.page = context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda exc: self.errors.append(str(exc)))
        self.page.set_default_timeout(10000)
        self.page.goto((HRA / "index.html").as_uri(), wait_until="load", timeout=30000)
        self.page.wait_for_function("window.PPFieldGuide && typeof state !== 'undefined' && state.char")
        self.js = self.page.evaluate
        self.js("""() => {
            Object.assign(state.char, {name:'Poustevník', gender:'male', classId:'survivor'});
            Object.assign(state, {confirmed:true, starterToolChosen:true, money:200});
            state.inv = ['water','food'].map(id => ({...ITEMS.find(i=>i.id===id), count:2}));
            state.guide = {enabled:true, minimized:false, done:{}, flags:{}, chaptersDone:{}};
            renderGame();
            closeModal();
            guideTick();
        }""")

    def snapshot(self):
        return self.js("""() => ({
            progress:[state.guide.done, state.guide.chaptersDone, state.guide.flags],
            xp:state.char.totalXP, money:state.money, inv:state.inv.map(i=>[i.id,i.count]),
            party:state.companions.map(c=>[c.id,c.hp,c.loyalty,c.skillPoints,c.inventory])
        })""")

    def click(self, selector):
        self.page.locator(selector).click()

    def adopt(self):
        self.js("""handleCompanionEvent({
            icon:'', name:'Setkání', text:'Zatoulaný pes', companionId:'dog'
        })""")
        self.click('#modal [onclick*="adoptCompanion"]')
        # Odměna za první zvíře patří k přijetí, nikoli k přečtení návodu.
        self.js("checkAchievements(); guideTick()")

    def test_mobile(self):
        self.adopt()
        before = self.snapshot()
        self.click("#guideBar.pg-prompt .pg-main")
        for selector in ('#statusBars [onclick*="_hudExpanded"]', '#hudGrid [onclick*="showCompanionsInfo"]'):
            self.page.wait_for_function("s => PPFieldGuide.target()?.el === document.querySelector(s)", arg=selector)
            self.click(selector)
        for i in range(6):
            self.assertEqual(self.js("state.guide.buddyLesson.step"), i)
            self.assertTrue(self.page.locator("#pg-lesson").is_visible())
            self.assertTrue(self.js("document.documentElement.scrollWidth <= innerWidth"))
            self.assertFalse(self.page.locator("#guideCoachTip").is_visible())
            if i in (1, 3, 4):
                self.click(".pg-open")
                self.click(".pg-return")
                self.assertIn(f"{i+1} / 6", self.page.locator(".pg-hero").inner_text())
            self.click(".pg-card .pg-main")
        self.assertEqual(self.js("state.guide.buddyLesson.phase"), "done")
        self.assertEqual(before, self.snapshot())
        self.js("""closeModal(); state.char.totalXP = GAME_CONSTANTS.BASE_XP_REQUIREMENT;
            recalculateLevelFromTotalXP(); checkAchievements(); guideTick(); showGuideModal()""")
        self.assertEqual(self.page.locator(".pg-chapter").count(), 7)
        self.assertEqual(self.page.locator(".pg-detail").count(), 19)
        self.assertTrue(self.js("!!state.guide.done.companion"))
        self.assertEqual(self.js("state.inv.find(i=>i.id==='food').count"), 4)
        after = self.snapshot()
        self.click(".pg-entry")
        for _ in range(6):
            self.click(".pg-card .pg-main")
        self.js("closeModal(); guideTick(); guideTick()")
        self.assertEqual(after, self.snapshot())
        self.assertFalse(self.errors, self.errors)

    def test_resume(self):
        self.adopt()
        self.click(".pg-later")
        self.js("guideTick(); showCompanionsInfo()")
        self.click(".pg-entry")
        self.click(".pg-card .pg-main")
        self.click(".pg-card .pg-main")
        self.js("closeModal()")
        self.page.reload(wait_until="load", timeout=30000)
        self.page.wait_for_function("typeof state !== 'undefined' && state.guide?.buddyLesson?.step === 2")
        self.js("closeModal(); showCompanionsInfo()")
        self.click(".pg-entry")
        self.assertIn("3 / 6", self.page.locator(".pg-hero").inner_text())
        self.assertFalse(self.errors, self.errors)


if __name__ == "__main__":
    unittest.main()
