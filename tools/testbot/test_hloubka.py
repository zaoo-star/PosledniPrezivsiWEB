"""Kontrola bota na umělé stránce. Nikdy nenačítá skutečnou hru."""
import asyncio
import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from beh import ORIGIN, Run, local_file
from hloubka import execute, options
from testbot import TABS, SKIP


class Testy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.root=Path(cls.tmp.name)
        (cls.root/"hra").mkdir()
        shutil.copyfile(Path(__file__).with_name('zkouska.html'),cls.root/"hra/index.html")
        cls.code, cls.report=cls.invoke("prvni","--workers","4","--only","vyroba,sklad,dlouhy-sklad,map,inv,char,craft,base,multiplayer")
        cls.rows=cls.report["cases"]

    @classmethod
    def invoke(cls,folder,*args):
        tabs=dict(TABS)
        out=cls.root/folder
        cfg=options(["--root",str(cls.root),"--out",str(out),"--minutes","2",*args],tabs)
        cfg.settle=20
        code=asyncio.run(execute(Run(cfg),tabs,SKIP))
        return code,json.loads((out/"findings.json").read_text(encoding="utf-8"))

    def test_isolated(self):
        for key in ["inv","char"]:
            self.assertEqual(self.report["tabs"][key]["taps"],1)
            self.assertEqual([x['status'] for x in self.rows if x['name']==key],['OK','OK'])
        self.assertNotIn("Neizolovaný profil",str(self.rows))

    def test_exceptions(self):
        self.assertEqual(self.code,1)
        row=next(x for x in self.rows if len(x["path"])==3)
        self.assertEqual(row["status"],"CHYBA")
        self.assertIn("ZÁMĚRNÁ VÝJIMKA",str(row["notes"]))
        self.assertTrue((self.root/"prvni"/row["shot"]).is_file())

    def test_blocked(self):
        self.assertGreater(self.report['blocked'].get('blokovane.invalid',0),0)
        self.assertGreater(self.report['blocked'].get('WebSocket',0),0)
        self.assertNotIn('resetGame',str([x['path'] for x in self.rows]))
        self.assertEqual(self.report['tabs']['map']['skipped'],3)

    def test_empty(self):
        self.assertTrue(any(x["name"]=="base" and x["status"]=="NEÚPLNÉ" for x in self.rows))

    def test_controls(self):
        self.assertIn("bez měřitelné odezvy",str(self.rows))
        self.assertIn("cloth = -1",str(self.rows))
        self.assertIn("peníze = NaN",str(self.rows))
        self.assertIn("chybějící soubor /hra/chybi.webp",str(self.rows))
        self.assertIn("přesah o",str(self.rows))

    def test_mechanics(self):
        self.assertEqual([x['status'] for x in self.rows if x['name'] in ('vyroba','sklad')],['OK','OK'])

    def test_long(self):
        long=next(x for x in self.rows if x['name']=='dlouhy-sklad')
        self.assertEqual(long['status'],'OK',long["notes"])
        self.assertEqual(sum('/80' in k for k in long['steps']),80)
        self.assertEqual(sum('nové načtení' in k for k in long['steps']),4)

    def test_replay(self):
        row=next(x for x in self.rows if len(x["path"])==3)
        code,report=self.invoke('opakovani','--replay',str(self.root/'prvni/findings.json'),'--case',str(row['id']))
        self.assertEqual(code,1)
        self.assertEqual(len(report["cases"]),1)
        self.assertEqual(report["cases"][0]["path"],row["path"])
        self.assertEqual(report["peak"],1)
        self.assertNotIn("rechecks",report["cases"][0])
        self.assertIn("ZÁMĚRNÁ VÝJIMKA",str(report["cases"][0]["notes"]))

    def test_partial(self):
        code,d=self.invoke("limit","--limit","1","--only","map")
        self.assertEqual(code,2)
        self.assertEqual(d["tabs"]["map"]["pending"],1)
        self.assertEqual(d["tabs"]["map"]["taps"],1)
        pending=d["pending_jobs"]
        self.assertEqual(len(pending),1)
        self.assertEqual(len(pending[0]["path"]),2)
        code,resumed=self.invoke("navazani","--resume",str(self.root/"limit/findings.json"))
        self.assertEqual(code,0)
        self.assertEqual(resumed["pending"],0)
        self.assertEqual(resumed["pending_jobs"],[])
        self.assertEqual([x["path"] for x in resumed["cases"]],[pending[0]["path"]])
        self.assertTrue(resumed["cases"][0]["tapped"])

    def test_navazani_rozlisuje_podobna_tlacitka(self):
        source=self.root/"dve-cesty.json"
        def action(k):
            return dict(name="map",path=[dict(key=k,name="Stejný popisek",modal=False)])
        old=dict(seed=42,game_sha256="soubor",finished=True,pending=2,
                 pending_jobs=[action("prvni"),action("druhe")])
        source.write_text(json.dumps(old),encoding="utf-8")
        args=["--root",str(self.root),"--out",str(self.root/"zepredu"),"--resume",str(source)]
        cfg=options(args,dict(TABS))
        self.assertEqual(cfg.resume_jobs,old["pending_jobs"])
        self.assertEqual(cfg.seed,42)
        for invalid in [dict(finished=False),dict(pending=0),dict(pending=3),dict(pending_jobs=None),
                        dict(pending_jobs=[action("a"),action("a")]),dict(pending_jobs=[action("a"),action(1)])]:
            source.write_text(json.dumps(dict(old,**invalid)),encoding="utf-8")
            with contextlib.redirect_stderr(io.StringIO()),self.assertRaises(SystemExit):
                options(args,dict(TABS))
        del old["pending_jobs"]
        source.write_text(json.dumps(old),encoding="utf-8")
        with contextlib.redirect_stderr(io.StringIO()),self.assertRaises(SystemExit):
            options(args,dict(TABS))

    def test_clean(self):
        code,d=self.invoke("uspech","--only","inv","--shots","0")
        self.assertEqual(code,0)
        self.assertEqual(d["status"],"OK")
        self.assertTrue(d["finished"])

    def test_mobile_report(self):
        from playwright.sync_api import sync_playwright
        import os
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=b.new_page(viewport={"width":320,"height":640},offline=True)
            p.goto((self.root/"prvni/report.html").as_uri())
            self.assertIn("UKÁZKA NA UMĚLÉ STRÁNCE",p.locator("aside").inner_text())
            p.locator('nav button.s0').click()
            self.assertEqual(p.locator('details:visible').count(),self.report["counts"]["CHYBA"])
            p.locator('input').fill("výjimka")
            self.assertEqual(p.locator('details:visible').count(),1)
            p.locator('details:visible summary').click()
            shot=p.locator('details:visible img')
            shot.scroll_into_view_if_needed()
            shot.evaluate("e=>e.decode()")
            self.assertTrue(p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
            p.locator('#all').click()
            self.assertEqual(p.locator('details:visible').count(),len(self.rows))
            p.locator('.crew button[value="online"]').click()
            self.assertEqual(p.locator('details:visible').count(),self.report['bots']['online']['total'])
            link=p.locator('a.group').first
            target=link.get_attribute('href')
            link.click()
            self.assertTrue(p.locator(target).evaluate('el=>el.open && !el.hidden'))
            b.close()

    def test_online_tiles(self):
        import os
        from playwright.sync_api import sync_playwright
        from scenare import ONLINE_AUDIT
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=b.new_page(offline=True)
            p.set_content("""<style>.ol2-t:before{content:'';background-image:var(--art)}</style>
                <main id="tabMultiplayer"><button class="ol2-t" onclick="void 0"><b>Jedna</b></button>
                <button class="ol2-t" onclick="void 0"><b>Druhá</b></button></main>""")
            p.evaluate("""()=>document.querySelectorAll('button').forEach((el,i)=>{
                const canvas=document.createElement('canvas');canvas.width=i+1;
                el.style.setProperty('--art','url("'+canvas.toDataURL()+'")');
            })""")
            self.assertEqual(p.evaluate(ONLINE_AUDIT),dict(tiles=2,images=2,icons=0,bad=[],review=[]))
            p.evaluate("""()=>{const [a,b]=document.querySelectorAll('button');
                b.style.cssText=a.style.cssText;
                for (const el of [a,b]) {
                    const icon=new Image();
                    icon.src=document.createElement('canvas').toDataURL();
                    el.prepend(icon);
                }}""")
            result=p.evaluate(ONLINE_AUDIT)
            self.assertEqual(result['images'],1)
            self.assertEqual(result['icons'],2)
            self.assertEqual(result['bad'],[])
            self.assertIn("Stejné pozadí",str(result['review']))
            p.evaluate("""()=>document.querySelector('img').src='data:image/png;base64,AAAA'""")
            self.assertIn("Nečitelná ikona",str(p.evaluate(ONLINE_AUDIT)['bad']))
            p.add_style_tag(content="button b{display:block;width:2px;white-space:nowrap;overflow:hidden}")
            self.assertIn("Oříznutý text",str(p.evaluate(ONLINE_AUDIT)['bad']))
            b.close()

    def test_files(self):
        self.assertEqual(local_file(self.root,ORIGIN+"/hra/?a=1"),(self.root/"hra/index.html").resolve())
        for s in [ORIGIN+"/hra/%2e%2e/tools/file", ORIGIN+"/hra/%5c..%5cfile",
                  ORIGIN+"/postapo/index.html",ORIGIN+"/hra/a.php",ORIGIN+"/hra/../postapo/index.html",
                  ORIGIN+"/tools/testbot", ORIGIN+"/other", "https://server/hra/"]:
            self.assertIsNone(local_file(self.root,s))

    def test_ostry_zdroj(self):
        from unittest.mock import patch
        from zdroj import read_static, GAME_URL, NoRedirect
        self.assertIsNone(NoRedirect().redirect_request(None,None,302,"",None,"/postapo/"))
        with patch("zdroj.build_opener") as opener:
            response=opener.return_value.open.return_value.__enter__.return_value
            response.status=200
            response.geturl.return_value=GAME_URL+"index.html"
            game=b"function renderGame(){} function confirmCharacter(){} function switchTab(t){}"
            response.read.return_value=game
            self.assertEqual(read_static(Path("index.html")),game)
            req=opener.return_value.open.call_args[0][0]
            self.assertEqual(req.full_url,"https://posledniprezivsi.cz/hra/index.html")
            self.assertEqual(req.get_method(),"GET")
            for page in [b"<html>Chybova stranka</html>",b'<meta name="robots" content="noindex">'+game]:
                response.read.return_value=page
                with self.assertRaises(ValueError):
                    read_static(Path("index.html"))
            response.geturl.return_value="https://posledniprezivsi.cz/postapo/index.html"
            response.read.return_value=game
            with self.assertRaises(ValueError):
                read_static(Path("index.html"))
            for path in ["../postapo/index.html","/postapo/","data.php","%2e%2e/hra/index.html","../hra/index.html"]:
                with self.assertRaises(ValueError):
                    read_static(Path(path))
            self.assertEqual(opener.return_value.open.call_count,4)

    def test_prednost_dokumentu(self):
        from zdroj import Cache
        async def run():
            cache=Cache(self.root)
            order=[]
            image=Path("img/test.webp")
            async def waiting(path):
                async with cache.slot(path):
                    order.append(path.suffix)
            async with cache.slot(image),cache.slot(image),cache.slot(image):
                jobs=[asyncio.create_task(waiting(path)) for path in (image,Path("rez/osada.html"))]
                await asyncio.sleep(0)
                self.assertEqual(order,[])
            await asyncio.wait_for(asyncio.gather(*jobs),2)
            self.assertEqual(order,[".html",".webp"])
            self.assertEqual(cache.slots,3)
        asyncio.run(run())

    def test_ukonceny_profil(self):
        from unittest.mock import AsyncMock, patch
        from beh import Case, PlaywrightError
        from zdroj import Cache
        async def run():
            cache=Cache(self.root)
            path=cache.base/"img/zpozdeny.webp"
            with patch("zdroj.read_static",return_value=b"data") as read:
                await cache.get(path,active=lambda: False)
                read.assert_not_called()
                self.assertFalse(path.exists())
                await cache.get(path,active=lambda: True)
                read.assert_called_once()
            row=dict(status="OK",notes=[])
            case=Case(None,row)
            route=AsyncMock()
            async def close_before_reply(route):
                case.closing=True
                raise PlaywrightError("Route.fulfill: collected")
            case.serve=close_before_reply
            await case.route(route)
            self.assertEqual(row["status"],"OK")
            route.abort.assert_awaited_once_with("blockedbyclient")
            route.reset_mock()
            case.closing=False
            case.serve=AsyncMock(side_effect=PlaywrightError("Route.fulfill: collected"))
            await case.route(route)
            self.assertEqual(row["status"],"NEÚPLNÉ")
            route.abort.assert_awaited_once()
            self.assertTrue(row["transport_error"])
        asyncio.run(run())

    def test_web_cache(self):
        from unittest.mock import patch
        from hloubka import run_web
        tabs=dict(TABS)
        out=self.root/"web"
        cfg=options(["--web","--only","inv","--out",str(out)],tabs)
        with patch("zdroj.read_static",return_value=(self.root/"hra/index.html").read_bytes()) as read:
            self.assertEqual(asyncio.run(run_web(cfg,tabs,SKIP)),0)
            read.assert_called_once_with(Path("index.html"))
        self.assertFalse(cfg.root.exists())

    def test_syntax(self):
        # Přeloží vložené funkce JavaScriptu v izolovaném dokumentu bez hry.
        import ast
        from hloubka import SELECTOR
        from hrac import SNAPSHOT
        from playwright.sync_api import sync_playwright
        import os
        folder=Path(__file__).parent
        scripts=[(folder/name).read_text(encoding="utf-8") for name in ['obsah.js','ovladani.js']]
        scripts.extend((SELECTOR,SNAPSHOT))
        class Templates(ast.NodeTransformer):
            # Šablony se musí přeložit vcelku. Zástupné hodnoty se pouze parsují.
            def visit_JoinedStr(self, node):
                return ast.Constant(''.join(part.value if isinstance(part, ast.Constant)
                                            else 'sample' for part in node.values))

            def visit_BinOp(self, node):
                if not isinstance(node.op, ast.Add):
                    return self.generic_visit(node)
                left, right = self.visit(node.left), self.visit(node.right)
                if all(isinstance(v, (ast.Name, ast.Constant)) for v in (left, right)):
                    parts = [v.id if isinstance(v, ast.Name) else v.value for v in (left, right)]
                    if all(isinstance(v, str) for v in parts):
                        return ast.Constant(''.join(parts))
                return node

        for file in ('scenare.py','beh.py','hloubka.py','test_osudy.py'):
            tree=Templates().visit(ast.parse((folder/file).read_text(encoding='utf-8')))
            for node in ast.walk(tree):
                if isinstance(node,ast.Constant) and isinstance(node.value,str) and '=>' in node.value:
                    scripts.append(node.value.replace("let n = %d;", "let n = 791;"))
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=browser.new_page(offline=True)
            for script in scripts:
                with self.subTest(script=script[:65]):
                    p.evaluate("s=>{new Function(s)}",script)
            browser.close()

    def test_souběh(self):
        self.assertEqual(self.report['peak'],4)
        self.assertFalse(self.report['pending'])
        self.assertFalse(self.report['active'])
        self.assertEqual(sum(r['total'] for r in self.report['bots'].values()),len(self.rows))
        self.assertEqual(len(set(x['id'] for x in self.rows)),len(self.rows))
        self.assertEqual(len(set(x['worker'] for x in self.rows)),4)
        for row in self.rows:
            if row["status"]=="CHYBA":
                self.assertEqual(len(row["rechecks"]),1)
                self.assertNotIn("rechecks",row["rechecks"][0])
        tagged=next(x for x in self.rows if 'ZÁMĚRNÁ VÝJIMKA' in str(x['notes']))
        self.assertEqual(tagged['verification'],'opakováno')
        self.assertTrue(any(tagged['id'] in group['confirmed'] for group in self.report['issues']))

    def test_role(self):
        from tym import ROLES, owner
        from scenare import scenarios
        self.assertEqual(len(ROLES),14)
        self.assertEqual({owner(k) for k in [*scenarios(),*dict(TABS)]},set(ROLES))
        cfg=options(["--root",str(self.root),"--out",str(self.root/"role"),"--bot","hrac,online","--workers","2","--retry","0"],dict(TABS))
        self.assertEqual(set(cfg.only),{"hrac","multiplayer"})
        self.assertEqual(cfg.retry,0)
        self.assertEqual(cfg.workers,2)

    def test_slouceni(self):
        from tym import overview
        def row(n,width,text):
            return dict(id=n,name=f'mobil-{width}',path=[],status='CHYBA',notes=[text],role='grafika')
        rows=[row(1,320,'přesah o 3 px'),row(2,390,'přesah o 20 px'),row(3,360,'chybějící obrázek')]
        rows[0]['verification']='opakováno'
        rows[1]['verification']='neopakovalo se'
        bots,issues=overview(rows)
        self.assertEqual([x['ids'] for x in issues],[[1,2],[3]])
        self.assertEqual(issues[0]['confirmed'],[1])
        self.assertEqual(bots['grafika']['confirmed'],1)

    def test_limit_a_fronty(self):
        from tym import Coordinator, Work
        cfg=options(["--root",str(self.root),"--out",str(self.root/"fronty"),"--only","map","--limit","1"],dict(TABS))
        run=Run(cfg)
        scheduling=Coordinator(run,dict(TABS),{},None,None)
        for k in ["a","a","b"]:
            scheduling.enqueue(Work("map",(dict(key=k,name=k,modal=False),)))
        self.assertEqual(run.tabs["map"]["discovered"],2)
        self.assertEqual(scheduling.take().path[0]["key"],"a")
        self.assertIsNone(scheduling.take())
        self.assertEqual(len(scheduling.limited['map']),1)
        run.deadline=0
        asyncio.run(scheduling.drive())
        self.assertEqual(run.pending,2)
        self.assertEqual(run.cases[0]['status'],'NEÚPLNÉ')

    def test_rozbaleni(self):
        import os
        from beh import UI
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=b.new_page(offline=True)
            p.set_content('<main class="tab active"><details><summary>Rozbalit</summary><button>Dále</button></details></main>')
            self.assertEqual([v['name'] for v in p.evaluate(UI,dict(op="list"))["items"]],["Rozbalit"])
            p.locator("summary").click()
            self.assertEqual([v['name'] for v in p.evaluate(UI,dict(op="list"))["items"]],["Rozbalit","Dále"])
            b.close()

    def test_dovolena_bez_zalozek(self):
        import os
        from beh import UI
        from playwright.sync_api import Error, sync_playwright
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=b.new_page(offline=True)
            p.set_content("""<main id="main"><button onclick="confirmEndVacation()">Vrátit se</button></main>
                <script>window.state={confirmed:true,vacationMode:true}</script>""")
            self.assertEqual(p.evaluate(UI,dict(op="list"))["items"][0]["handler"],"confirmEndVacation()")
            p.evaluate("state.vacationMode=false")
            with self.assertRaisesRegex(Error,"Chybí viditelné okno"):
                p.evaluate(UI,dict(op="list"))
            p.evaluate("state.vacationMode=true")
            p.locator("button").evaluate("e=>e.remove()")
            with self.assertRaisesRegex(Error,"Chybí viditelné okno"):
                p.evaluate(UI,dict(op="list"))
            b.close()

    def test_denik_po_zmene_poradi(self):
        from hloubka import find_control
        def entry(n,label):
            return dict(handler=f"showLogDetail({n})",key=f'["DIV","showLogDetail({n})"]#0',name=label)
        old=entry(1,"🏆 Architekt (+400 XP) › Den 0, 22:35")
        other=entry(1,"🏆 Architekt (+500 XP) › Den 0, 22:35")
        new=entry(2,"Architekt (+400 XP) › Den 0, 23:09")
        self.assertEqual(find_control(dict(items=[other,new]),old),new)
        self.assertIsNone(find_control(dict(items=[other]),old))
        self.assertIsNone(find_control(dict(items=[old,new]),old))

    def test_jednorazove_jmeno_osadnika(self):
        from unittest.mock import AsyncMock
        from beh import Case
        c=Case(None,dict(status="OK",notes=[],steps=[]))
        def dialog():
            return AsyncMock(type="prompt",message="Zadej nové jméno:",default_value="Pavel")
        d=dialog()
        c.settler_prompt=("Pavel","Lukáš")
        asyncio.run(c.dialog(d))
        d.accept.assert_awaited_once_with("  Lukáš  ")
        d.dismiss.assert_not_awaited()
        for field,value in [("default_value","Pavel"),("type","confirm"),("message","Pokračovat?"),("default_value","Jan")]:
            if value!="Pavel":
                c.settler_prompt=("Pavel","Lukáš")
            d=dialog()
            setattr(d,field,value)
            asyncio.run(c.dialog(d))
            d.dismiss.assert_awaited_once()
            d.accept.assert_not_awaited()
            self.assertIsNone(c.settler_prompt)

    def test_nestala_chyba(self):
        from unittest.mock import patch
        from beh import Case
        cfg=options(["--root",str(self.root),"--out",str(self.root/"nestala"),"--only","cesta"],dict(TABS))
        run=Run(cfg)
        async def pretend(case,routine):
            if case.attempt==0:
                case.note("CHYBA","Ojedinělý problém")
        with patch.object(Case,"execute",pretend):
            row=asyncio.run(run.case('cesta',None,role='cesty',retries=1))
        self.assertEqual(row['verification'],'neopakovalo se')
        self.assertEqual(row['status'],'CHYBA')
        self.assertEqual(len(run.cases),1)
        self.assertEqual(row['rechecks'][0]['status'],'OK')

    def test_prekresleni_pred_dotykem(self):
        import os
        from beh import UI
        from hloubka import SELECTOR,control_locator
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            pw.selectors.register("ppcontrol",script=SELECTOR)
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
            p=b.new_page(offline=True,has_touch=True)
            p.set_content("""<main class="tab active"><button onclick="window.pocet++">Průvodce</button></main>
             <script>window.pocet=0</script>""")
            item=p.evaluate(UI,dict(op="list"))["items"][0]
            button=control_locator(p,item,False)
            button.evaluate("e=>e.replaceWith(e.cloneNode(true))")
            button.tap(timeout=2500)
            self.assertEqual(p.evaluate("window.pocet"),1)
            self.assertEqual(control_locator(p,item,True).count(),0)
            button.evaluate("e=>e.textContent='📘 Průvodce'")
            self.assertEqual(button.count(),1)
            button.evaluate("e=>e.textContent='📘 Jiná volba'")
            self.assertEqual(button.count(),0)
            p.locator('button').evaluate("e=>e.textContent='Průvodce'")
            button.evaluate("e=>e.disabled=true")
            self.assertEqual(button.count(),0)
            b.close()

    def test_spolecnik_po_opakovani(self):
        from hloubka import find_control
        def button(kind,stamp):
            handler=f"garrisonCompanion('{kind}_{stamp}')"
            return dict(key=json.dumps(["BUTTON",handler],separators=(',',':'))+"#0",name=kind,handler=handler)
        old=button('trader_npc',1700000000000)
        new=button('trader_npc',1700000000001)
        other=button('cat',1700000000002)
        self.assertIs(find_control(dict(items=[new,other]),old),new)
        self.assertIsNone(find_control(dict(items=[other]),old))
        self.assertIsNone(find_control(dict(items=[new,button('trader_npc',1700000000003)]),old))
        self.assertIsNone(find_control(dict(items=[dict(new,name='jiný')]),old))

    def test_rozliseni_koristi(self):
        from scenare import classify_loot
        data={"review":["Kořist mimo běžný katalog · sklep · "+v for v in ("weapon","wood","neznama","antidote")]}
        classify_loot(data,"const resourceTypes=['wood']; if(lootType==='weapon'){} else if(lootType==='antidote'){}")
        self.assertEqual(len(data["loot_categories"]),2)
        self.assertEqual(len(data["review"]),2)
        self.assertIn("neznama",data["review"][0])
        self.assertIn("antidote",data["review"][1])

    def test_spotreba(self):
        from hrac import verify_consumption
        first=dict(food=5,water=5)
        verify_consumption(first,first,"water")
        verify_consumption(first,dict(food=4,water=6),"food")
        with self.assertRaises(AssertionError):
            verify_consumption(first,first,"food")
        with self.assertRaises(AssertionError):
            verify_consumption(first,dict(food=5,water=6),"water")

    def test_invalid_args(self):
        for args in [('--workers','0'),('--workers','7'),('--retry','3'),('--bot','neznama'),('--bot','boj','--only','char'),('--depth','0'),('--limit','-1'),('--minutes','nan'),('--only','mimo'),('--replay','soubor')]:
            with contextlib.redirect_stderr(io.StringIO()),self.assertRaises(SystemExit):
                options(["--root",str(self.root),*args],dict(TABS))


if __name__=="__main__":
    unittest.main(verbosity=2)
