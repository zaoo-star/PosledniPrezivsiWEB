"""Anglická verze hry v izolovaném mobilním prohlížeči. Bez sítě i přihlášení."""
import os
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"
URL = (HRA / "index.html").as_uri()


class EnglishGame(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"),
            args=["--disable-gpu", "--disable-software-rasterizer", "--mute-audio"])
        cls.addClassCleanup(cls.browser.close)
        cls.ctx = cls.browser.new_context(
            offline=True, locale="cs-CZ", service_workers="block", has_touch=True,
            is_mobile=True, viewport={"width": 360, "height": 800})
        cls.addClassCleanup(cls.ctx.close)
        cls.ctx.route("https://**", lambda r: r.abort())
        cls.ctx.route("http://**", lambda r: r.abort())
        cls.ctx.route_web_socket("**/*", lambda ws: ws.close())
        cls.page = cls.ctx.new_page()
        cls.page.set_default_timeout(45000)
        cls.errors = []
        cls.page.on("pageerror", lambda error: cls.errors.append(str(error)))
        cls.page.goto(URL + "?lang=en&qa=1", wait_until="domcontentloaded")
        cls.page.wait_for_function("typeof ppT === 'function' && typeof state !== 'undefined'")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_entries(self):
        self.assertEqual((HRA / "index.html").read_bytes(), (HRA / "Index.html").read_bytes())
        self.assertEqual(self.page.evaluate("[PP_LANG,document.documentElement.lang,getLanguage()]"),
                         ["en", "en", "en"])
        self.assertIn("The Last Survivor", self.page.title())
        examples = {
            "Průzkum": "Exploration", "Kořist 2 / 8 • Nepřátelé 6": "Loot 2 / 8 • Enemies 6",
            "Rosa · Důvěra +3": "Rosa · Trust +3", "Šance na úspěch 78 % (Vnímání). Pokus stojí 5 energie.":
                "Success chance 78% (Perception). Costs 5 energy per attempt.",
            "Směnit zásoby za Látka × 3": "Trade supplies for Cloth × 3",
            "Koupit · Malorian Arms 3516 × 3": "Buy · Malorian Arms 3516 × 3",
            "1 akce": "1 action", "1 krok": "1 step",
            "📌 constructor": "📌 constructor",
            "Osada → Budovy → Postavit": "Settlement → Buildings → Build",
            "Krysa, 136 životů, zobrazit dalšího nepřítele": "Rat, 136 HP, show next enemy",
            "  Plán cesty\nPrvní cesta ": "  Travel plan\nFirst trip ",
            "Patro 3 / 3": "Floor 3 / 3", "Noc": "Night", "Brus": "Whetstone",
            "Ztracené město XYZZY": "Ztracené město XYZZY", "Bučovice": "Bučovice",
            "constructor": "constructor", "BUBLINY V BOJI [ZAPNUTO]": "COMBAT BUBBLES [ON]",
        }
        for source, expected in examples.items():
            with self.subTest(source=source):
                actual = self.page.evaluate("s => ppT(s)", source)
                self.assertEqual(actual, expected)
                self.assertEqual(self.page.evaluate("s => ppT(s)", actual), actual)

    def test_new_dialogues(self):
        count, missing = self.page.evaluate("""() => {
            const keys=['title','lesson','start','detail','action','thanks','message','reply','end','tip'];
            const lines=Object.values(PPOsudy).flatMap(s=>keys.map(k=>s[k]));
            return [lines.length, lines.filter(s=>!s || ppT(s)===s)];
        }""")
        self.assertGreaterEqual(count, 310)
        self.assertEqual(missing, [])

    def test_offline_questions(self):
        replies = self.page.evaluate("""() => {
            const questions = ['Where do I find water?', 'How can I heal?', 'How do I get quests?'];
            return questions.map(msg => ppT(offlineNpcReply('marta', msg)));
        }""")
        for reply, keyword in zip(replies, ("water", "bandage", "quests")):
            self.assertIn(keyword, reply.lower())

    def test_observer_and_user_text(self):
        values = self.page.evaluate("""async () => {
            const div=document.createElement('div');
            div.innerHTML='<button title="Zavřít město">Důvěra</button><textarea placeholder="Tvoje heslo">Šrot</textarea>'+
                '<p data-noi18n>Moje postava</p><img alt="První cesta">';
            document.body.append(div);
            const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
            await tick();
            const btn=div.firstChild, input=div.querySelector('textarea');
            const out=[btn.title,btn.textContent,input.placeholder,input.value,
                       div.querySelector('p').textContent,div.lastChild.alt];
            btn.firstChild.nodeValue='Vztah a vzpomínky';
            btn.setAttribute('aria-label','Zavřít panel');
            await tick();
            out.push(btn.textContent,btn.getAttribute('aria-label'));
            div.remove();
            return out;
        }""")
        self.assertEqual(values, ["Close town", "Trust", "Your password", "Šrot", "Moje postava",
                                  "First trip", "Relationship and memories", "Close panel"])

    def test_search(self):
        values = self.page.evaluate("""() => {
            const obj=ITEMS.find(i=>i.id==='gas_mask');
            const raw=obj.name, terms=itemSearchTerms([raw],obj);
            const root=document.createElement('section');
            root.innerHTML='<div class="shop-category"><div data-shop-item-name=""></div></div>'+
                '<div data-sell-item-name=""></div><div data-inv-item-name=""></div>';
            root.querySelector('[data-shop-item-name]').dataset.shopItemName=terms;
            root.querySelector('[data-sell-item-name]').dataset.sellItemName=raw;
            root.lastChild.dataset.invItemName=terms;
            document.body.append(root);
            const matches=q=>{
                filterShopBySearch(q);filterSellBySearch(q);filterInventoryBySearch(q);
                return [...root.querySelectorAll('[data-shop-item-name],[data-inv-item-name],[data-sell-item-name]')]
                    .every(x=>x.style.display!=='none') && matchesItemName(raw,q.toLowerCase());
            };
            const result=[matches('gas mask'),matches(raw),matches('xyzzy'),obj.name===raw];
            filterShopBySearch('');filterSellBySearch('');filterInventoryBySearch('');
            root.remove();
            return result;
        }""")
        self.assertEqual(values, [True, True, False, True])

    def test_switch_from_link(self):
        p = self.ctx.new_page()
        self.addCleanup(p.close)
        p.on("pageerror", lambda error: self.errors.append(str(error)))
        p.goto(URL + "?lang=en&qa=1", wait_until="domcontentloaded")
        for lang in ("cs", "en"):
            p.locator('button[onclick="showLanguageSelector()"]').first.tap()
            p.locator('#modalContent button[lang="'+lang+'"]').first.tap()
            p.wait_for_function("l => document.documentElement.lang===l && window.PP_LANG===l", arg=lang)
            p.wait_for_load_state("domcontentloaded")
            self.assertEqual(p.evaluate("localStorage.getItem('pp_lang')"), lang)
            self.assertEqual(p.evaluate("new URLSearchParams(location.search).get('qa')"), "1")
            self.assertEqual(p.evaluate("typeof window.ppT"), "function" if lang == "en" else "undefined")
            self.assertIn("The Last Survivor" if lang == "en" else "Poslední přeživší", p.title())


if __name__ == "__main__":
    unittest.main()
