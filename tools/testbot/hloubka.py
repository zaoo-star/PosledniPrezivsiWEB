"""Místní průchod ovládáním do zadané hloubky, samostatné scénáře a opakování nálezů."""
import argparse
import asyncio
import json
import math
import os
import random
import re
import sys
import time
import tempfile
from urllib.parse import quote
from tym import Coordinator, ROLES, owner, parallelism
from pathlib import Path

from playwright.async_api import async_playwright

from beh import Run, UI
from scenare import prepare, scenarios, tab
from zdroj import Cache, GAME_URL

EXCLUDE = re.compile(
    r"logout|location\s*=|window\.open|\.submit\(|discord|support@|https?://|"
    r"resetAccount|deleteSave|sendChat|sendMessage|reportBug|requestPermission|"
    r"přihlásit|registrace|smazat účet|odhlásit|správa účtu|exportovat|importovat", re.I)


# Lokátor při překreslení vyhledá totožný aktivní prvek znovu ještě před dotykem.
# Playwright ověří viditelnost a překryvy a odešle jediný skutečný dotyk.
SELECTOR = """(() => {
    const inspect = (
""" + UI + """
    );
    function query(root,encoded){
        if(root!==document)return null;
        const request=JSON.parse(decodeURIComponent(encoded));
        try { return inspect(request); }
        catch { return null; }
    }
    return {query,queryAll(root,encoded){
        const element=query(root,encoded);
        return element ? [element] : [];
    }};
})()"""


def control_locator(page,match,modal):
    data=dict(op="get",key=match["key"],modal=modal,expected=match["name"])
    return page.locator("ppcontrol="+quote(json.dumps(data,ensure_ascii=False),safe=""))


def reason(item, skip):
    if item["disabled"]:
        return 'neaktivní'
    if item["link"]:
        return 'odkaz'
    text = item["handler"]+' '+item["name"]
    return 'vynecháno kvůli bezpečnosti' if skip.search(text) or EXCLUDE.search(text) else None


def candidates(run, skip, name, path, screen, previous=None, *, count=True):
    if len(path)>=run.cfg.depth:
        return []
    out=[]
    prev=set()
    if previous and screen["modal"]==previous["modal"]:
        prev={i["key"] for i in previous["items"] if not i["disabled"]}
    for item in screen["items"]:
        key=item["key"]
        why=reason(item,skip)
        if not why and (key in prev or any(el["key"]==key for el in path)):
            why="již dostupné na předchozím kroku"
        if why and not count:
            continue
        if why:
            run.skips[f"{name} · {why} · {item['name']}"]+=1
            run.tabs[name]["skipped"]+=1
            continue
        out.append(path+[dict(key=key,name=item["name"],modal=screen["modal"])])
    # Změna seedu mění pořadí při omezeném rozpočtu. Nezáleží na předchozích záložkách.
    random.Random(str(run.cfg.seed)+name+repr([x['key'] for x in path])).shuffle(out)
    return out


async def manual_update(c,button,timeout):
    """Potvrzení aktualizace záměrně ukončí původní dokument. Ověř nové načtení i stav."""
    p=c.page
    c.step("Aktualizace hry a návrat k uložené postavě")
    # Nepřevedenému uloženému stavu hra při prvním načtení jednou doplní knihu a spacák.
    snapshot="""migrate => {
        const inventory=state.inv.map(x=>[x.id,x.count||1]);
        if (migrate) {
            for (const [id,given] of [['lore_1',state.firstLoreGiven],['sleeping_bag',state.sleepingBagMigrated]])
                if (!given && !inventory.some(([key])=>key===id)) inventory.push([id,1]);
        }
        return {name:state.char.name, classId:state.char.classId, inventory:inventory.sort(), money:state.money};
    }"""
    expected=await p.evaluate(snapshot,True)
    url=p.url
    await button.tap(timeout=timeout)
    c.row["tapped"]=True
    await p.wait_for_url(lambda new: new!=url,wait_until="domcontentloaded",timeout=22000)
    await p.wait_for_function("typeof state!=='undefined' && state.confirmed && document.querySelector('#nav [data-tab]')",timeout=24000)
    await p.wait_for_timeout(1400)
    await c.check("Verze v adrese odpovídá provedené aktualizaci",
                  """() => {const t=Number(localStorage.getItem('lastManualUpdate'));
                     const v=parseInt(new URL(location.href).searchParams.get('v'),36);
                     return t>0 && v>=t && v-t<60000}""")
    actual=await p.evaluate(snapshot,False)
    changed=[key for key in expected if expected[key]!=actual[key]]
    if changed:
        raise AssertionError("Po aktualizaci se změnilo "+", ".join(changed))
    c.step("Zachována postava, inventář a peníze")
    await c.layout()


async def vacation(c):
    """Ověřit skutečnou pauzu, nové načtení i návrat do hry přes viditelné tlačítko."""
    p=c.page
    resume='#main button[onclick="confirmEndVacation()"]'
    await c.check("Dovolená nahradila aktivní záložku a je uložená",
                  """state.vacationMode && !document.querySelector('#main .tab.active')
                     && JSON.parse(localStorage.getItem('survival_hero_save'))?.vacationMode===true""")
    await p.locator(resume).wait_for(state="visible")
    await c.layout(False)
    await c.audit()
    start=await p.evaluate("state.vacationStarted")
    await p.reload(wait_until='domcontentloaded',timeout=22000)
    await p.locator(resume).wait_for(state="visible",timeout=22000)
    if not start or not await p.evaluate("t=>state.vacationMode && state.vacationStarted===t",start):
        raise AssertionError("Po načtení se změnil začátek dovolené")
    c.step("Dovolená zůstala po načtení aktivní")
    await c.tap(resume)
    await p.locator('#main .tab.active').first.wait_for(state="visible")
    await c.check("Hra pokračuje a dovolená je ukončená i v uloženém stavu",
                  """!state.vacationMode && !state.vacationStarted
                     && JSON.parse(localStorage.getItem('survival_hero_save'))?.vacationMode===false""")
    await c.layout(False)


async def rename_settler(c,button,index,timeout):
    p=c.page
    names="()=>state.settlement.settlers.map(s=>s.name)"
    expected=await p.evaluate(names)
    old=expected[index]
    expected[index]="Lukáš" if old!="Lukáš" else "Anna"
    c.settler_prompt=(old,expected[index])
    try:
        await button.tap(timeout=timeout)
        c.row["tapped"]=True
        if c.settler_prompt or await p.evaluate(names)!=expected:
            raise AssertionError("Nesouhlasí přejmenování vybraného osadníka")
    finally:
        c.settler_prompt=None
    await c.audit()
    await c.layout()
    c.step("Uložit a ověřit jména všech osadníků po načtení")
    await p.evaluate("saveGame(true)")
    await p.reload(wait_until="domcontentloaded",timeout=22000)
    await p.wait_for_function("typeof state!=='undefined' && state.confirmed",timeout=22000)
    if await p.evaluate(names)!=expected:
        raise AssertionError("Jména osadníků po načtení neodpovídají uložení")


async def tap_scroll(c,button,direction,timeout):
    # Posun do středu by skryl přichycenou šipku ještě před dotykem.
    arrow=await button.element_handle(timeout=timeout)
    box=None
    try:
        box=await arrow.evaluate_handle("e=>e.parentElement.parentElement")
        before=await box.evaluate("e=>e.scrollTop")
        await arrow.tap(timeout=timeout)
        await c.page.wait_for_function("(data)=>data.dir*(data.el.scrollTop-data.prev)>0",
                                       arg=dict(dir=direction,el=box,prev=before),timeout=timeout)
        c.step("Dotyk šipky posunul obsah správným směrem")
    finally:
        if box is not None:
            await box.dispose()
        await arrow.dispose()


def journal_text(text):
    # Záznam může mít po načtení místo emoji obrázek a v novém profilu jiný čas.
    return re.sub(r"[^\w+%-]+"," ",text.split("› Den ")[0]).strip()


def find_control(screen,el):
    if re.fullmatch(r'\["DIV","showLogDetail\(\d+\)"\]#0',el["key"]):
        # Pořadí současně udělených úspěchů se mění. Nepoužívej samotný index.
        title=journal_text(el["name"])
        same=[it for it in screen["items"] if re.fullmatch(r"showLogDetail\(\d+\)",it["handler"])
              and title and journal_text(it["name"])==title]
        return same[0] if len(same)==1 else None
    direct=next((it for it in screen["items"] if it["key"]==el["key"]),None)
    if direct:
        return direct
    if el["key"].startswith('["SUMMARY","Statistiky '):
        # Po převodu ikon na obrázky mohou mezi ikonou a číslem přibýt mezery.
        same=[it for it in screen["items"] if it["key"].startswith('["SUMMARY","Statistiky ')
              and it["name"].replace(" ","")==el["name"].replace(" ","")]
        return same[0] if len(same)==1 else None
    # Nový profil najme stejného společníka pod novým časovým ID.
    # Pouze pro přesun do kasáren připusť jedinou shodu typu, akce a jména.
    pattern=r"""\["BUTTON","garrisonCompanion\('([a-z0-9_]+)_\d{13}'\)"\]#0"""
    old=re.fullmatch(pattern,el["key"])
    if not old:
        return None
    same=[it for it in screen["items"]
          if re.fullmatch(r"garrisonCompanion\('"+re.escape(old[1])+r"_\d{13}'\)",it["handler"] or "")]
    if len(same)==1 and same[0]["name"]==el["name"]:
        return same[0]
    return None


async def prepare_toggle(c,match,name):
    """Opakovaný dotyk aktivní volby nic nezmění. Nejdřív ověř změnu opačným směrem."""
    p=c.page
    handler=match["handler"]
    if name=="craft" and handler=="filterCraft('all')" and await p.evaluate("(state.craftFilter||'all')==='all'"):
        c.step("Před kontrolou volby Vše přepnout na jinou kategorii")
        await p.locator('button.cr2-cat:not(.on)[onclick^="filterCraft("]').first.tap()
        await p.wait_for_function("state.craftFilter && state.craftFilter!=='all'")
    elif name=="craft" and handler.startswith("state.craftSection="):
        target=control_locator(p,match,False)
        if await target.evaluate("e=>e.classList.contains('on')"):
            c.step("Nejprve otevřít druhou část výroby")
            await p.locator('#tabCraft button.cr2-sec:not(.on)').first.tap()
            await p.wait_for_function("""handler=>document.querySelector('#tabCraft .cr2-sec.on')?.getAttribute('onclick')!==handler
                && !!document.querySelector('#tabCraft .cr2-sec.on')""",arg=handler)
    elif name=="char" and handler.startswith("window._logFilter='all'"):
        c.step("Před kontrolou volby Vše zobrazit hráčův deník")
        await p.locator("""button[onclick^="window._logFilter='player'"]""").first.tap()
        await p.wait_for_function("window._logFilter==='player'")
    elif name=="inv" and handler=="setBulkFilter('all')" and await p.evaluate("(state._bulkFilter||'all')==='all'"):
        c.step("Před opětovným zobrazením celé výbavy vybrat spotřební předměty")
        await c.tap('''button[onclick="setBulkFilter('consumables')"]''')
        await c.check("Použit filtr spotřebních předmětů","state._bulkFilter==='consumables'")
    elif handler.startswith("window._storageTab="):
        target="base" if "'base'" in handler else "player"
        if await p.evaluate("window._storageTab||'base'")==target:
            c.step("Před opětovným výběrem přejít na druhou stranu skladu")
            await c.tap("#storageTabPlayer" if target=="base" else "#storageTabBase")
    elif handler.startswith("switchQuestTab("):
        target=control_locator(p,match,True)
        if await target.evaluate("e=>e.classList.contains('active')"):
            c.step("Zkontrolovat přepnutí na jinou záložku úkolů")
            await p.locator('#modal.show .quest-tab:not(.active):visible').first.tap()
            await p.wait_for_timeout(150)


async def walk(c, name, path, skip, children):
    p=c.page
    await prepare(c,"advanced")
    if name=="char":
        # Běžná kontrola úspěchů probíhá po 10 s. Sjednoť stav deníku už před
        # prvním dotykem, aby se uprostřed průchodu nezměnily řádky ani počty.
        await p.evaluate("()=>{checkAchievements();closeModal();renderGame();closeModal()}")
    await tab(c,name,False)
    screen=await p.evaluate(UI,dict(op='list'))
    if screen['modal']:
        raise AssertionError("Po přípravě záložku zakrývá okno")
    if not path:
        await c.layout(False)
        children.extend(candidates(c.run,skip,name,[],screen,count=not c.attempt))
        if not children:
            c.note('NEÚPLNÉ',"Žádná dostupná bezpečná akce na záložce")
        return
    for i, el in enumerate(path):
        c.step(" → ".join(x["name"] for x in path[:i+1]))
        # Okna průvodce i šipky přibývají se zpožděním. Počkej na
        # přesný klíč a typ okna, nikdy nenahrazuj chybějící tlačítko jiným.
        for poll in range(11):
            if poll:
                await p.wait_for_timeout(175)
                screen=await p.evaluate(UI,dict(op='list'))
            match=find_control(screen,el)
            if match and screen["modal"]==el["modal"]:
                break
        if not match or screen["modal"]!=el["modal"] or reason(match,skip):
            c.note('NEÚPLNÉ',c.last+" · prvek zmizel, je zakázaný nebo v jiném okně")
            return
        await prepare_toggle(c,match,name)
        before=await p.evaluate(UI,dict(op='stamp'))
        button=control_locator(p,match,screen["modal"])
        timeout=5500 if c.run.cfg.workers>=3 else 3500
        if match.get("scroll"):
            await tap_scroll(c,button,match["scroll"],timeout)
            if i==len(path)-1:
                c.row['tapped']=True
            await c.audit()
            await p.wait_for_timeout(250)
            previous=screen
            screen=await p.evaluate(UI,dict(op='list'))
            continue
        await button.evaluate("e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'})",timeout=timeout)
        if match["handler"].strip().rstrip(";")=="performGameUpdate()":
            await manual_update(c,button,timeout)
            return
        rename=re.fullmatch(r"event\.stopPropagation\(\);\s*renameSettler\((\d+)\);?",match["handler"])
        if rename and name=="base" and i==len(path)-1:
            await rename_settler(c,button,int(rename[1]),timeout)
            return
        current_marker = (name=="map" and match["handler"].startswith("showLocationPreview(")
                          and await button.evaluate("e=>e.classList.contains('wm-here')"))
        await button.tap(timeout=timeout)
        if i==len(path)-1:
            c.row['tapped']=True
        if "setTimeout(showGuideModal" in match["handler"]:
            await p.wait_for_function("document.querySelector('#modal.show #modalContent details')",timeout=6000)
        await p.wait_for_timeout(330)
        if match["handler"]=="confirmStartVacation()" and i==len(path)-1:
            await vacation(c)
            return
        if match["handler"].startswith("showLogDetail("):
            c.step("Ověření shody detailu s textem vybrané události")
            body=await p.locator('#modal.show #modalContent').inner_text(timeout=timeout)
            if journal_text(match["name"]) not in journal_text(body):
                raise AssertionError("Detail deníku nepatří vybranému záznamu")
        moved=re.fullmatch(r"garrisonCompanion\('([a-z0-9_]+_\d{13})'\)",match["handler"])
        if moved:
            c.step("Najatý společník je v kasárnách právě jednou a opustil aktivní tým")
            if not await p.evaluate("""id=>(state.settlement.garrison||[]).filter(x=>x.uniqueId===id).length===1
                                     && !state.companions.some(x=>x.uniqueId===id)""",moved[1]):
                raise AssertionError("Nesouhlasí přesun společníka do kasáren")
            c.step("Společník je uložen v kasárnách i po načtení uloženého stavu")
            if not await p.evaluate("""id=>{
                const saved=JSON.parse(localStorage.getItem('survival_hero_save'));
                return saved?.settlement?.garrison?.filter(x=>x.uniqueId===id).length===1
                    && !saved.companions.some(x=>x.uniqueId===id);
            }""",moved[1]):
                raise AssertionError("Společník chybí v uloženém stavu nebo se vyskytuje dvakrát")
        if match["handler"].startswith("changeCraftAmount("):
            await c.check("Souhlasí počet dávek, výsledek, materiál i dostupná tlačítka", """(()=>{
                const panel=document.querySelector('#modal.show .pp-recipe');
                const n=Number(panel.dataset.batches), max=Number(panel.dataset.max);
                return n>=1 && n<=max && Number(panel.querySelector('#craftAmountDisplay').textContent)===n &&
                    Number(panel.querySelector('#craftAmountTotal').textContent)===n*Number(panel.dataset.yield) &&
                    [...panel.querySelectorAll('[data-cost]')].every(e=>Number(e.textContent)===n*Number(e.dataset.cost)) &&
                    [...panel.querySelectorAll('.pp-batches button')].every(e=>
                        e.disabled===(e.hasAttribute('data-minus') ? n===1 : n===max));
            })()""")
        if match["handler"].startswith("window._logFilter='all'"):
            await c.check("Všechny záznamy deníku jsou opět zapnuté","window._logFilter==='all'")
        if match["handler"]=="setBulkFilter('all')":
            await c.check("Výbava ukazuje všechny předměty","state._bulkFilter==='all' && document.querySelectorAll('#bulkActionsScroll button').length>0")
        if match["handler"].startswith("window._storageTab="):
            target="base" if "'base'" in match["handler"] else "player"
            if await p.evaluate("window._storageTab")!=target:
                raise AssertionError("Nepodařilo se přepnout sklad")
        if match["handler"].startswith("switchQuestTab("):
            if not await button.evaluate("e=>e.classList.contains('active')"):
                raise AssertionError("Po dotyku není záložka úkolů aktivní")
        if name=="craft" and match["handler"].startswith("state.craftSection="):
            expected="road" if "'road'" in match["handler"] else "shop"
            if await p.evaluate("state.craftSection")!=expected or not await button.evaluate("e=>e.classList.contains('on')"):
                raise AssertionError("Po přepnutí výroby nesouhlasí obsah a vybraná část")
        if current_marker:
            await c.check("Aktuální místo ukáže detail bez nabídky cesty",
                          '''!!document.querySelector('#modal.show [data-location-here]') &&
                          !document.querySelector('#modal.show button[onclick*="quickTravel("]') &&
                          !document.querySelector('#modalContent').textContent.includes('Není přímá cesta')''')
        if match["handler"]=="filterCraft('all')" and name=="craft":
            await c.check("Karta Vše je po přepnutí znovu aktivní",
                          '''state.craftFilter==='all' && document.querySelector("button.cr2-cat.on")?.getAttribute("onclick")==="filterCraft('all')"''')
        if await p.evaluate(UI,dict(op='stamp'))==before:
            await p.wait_for_timeout(540)
            if await p.evaluate(UI,dict(op='stamp'))==before:
                c.note("PROVĚŘIT",c.last+" · bez měřitelné odezvy po dotyku")
        await c.audit()
        previous=screen
        screen=await p.evaluate(UI,dict(op='list'))
    await c.layout()
    if children is not None and (screen['modal'] or not previous['modal']):
        children.extend(candidates(c.run,skip,name,path,screen,previous,count=not c.attempt))


def checked_path(path):
    if not isinstance(path,list) or len(path)>5:
        raise ValueError()
    result=[]
    for step in path:
        if (not all(isinstance(step[k],str) and step[k] for k in ("name","key"))
                or type(step['modal'])!=bool):
            raise ValueError()
        result.append(dict(name=step["name"],key=step["key"],modal=step["modal"]))
    return result


def options(argv, tabs):
    parser=argparse.ArgumentParser(description="TestBot 3 · hloubkový offline test místní kopie Posledního přeživšího")
    parser.add_argument("--workers",type=int,default=parallelism(),help="maximální počet souběžných profilů (1 až 6)")
    parser.add_argument("--retry",type=int,default=1,help="kolikrát ověřovat nález v novém profilu (0 až 2)")
    parser.add_argument("--bot",help="názvy specializací oddělené čárkami, viz --list")
    parser.add_argument("--real-time",action="store_true",help="běžný hráč skutečně počká na cestu a sběr")
    parser.add_argument("--deep",action="store_true",help="místní režim (výchozí)")
    source=parser.add_mutually_exclusive_group()
    source.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[2],help="složka obsahující hra/index.html")
    source.add_argument("--web",action="store_true",help="číst statické soubory pouze z "+GAME_URL)
    parser.add_argument("--out",type=Path,help="nová složka reportu")
    parser.add_argument("--seed",type=int,default=791,help="číslo pro opakování náhodných voleb")
    parser.add_argument("--minutes",type=float,default=90,help="časový rozpočet v minutách")
    parser.add_argument("--depth",type=int,default=3,help="počet navazujících dotyků (1 až 5)")
    parser.add_argument("--limit",type=int,help="nejvýše cest na záložku (běžně 220, při pokračování celá uložená fronta)")
    parser.add_argument("--shots",type=int,default=80,help="nejvyšší počet snímků problémů")
    parser.add_argument("--only",help="jeden nebo více názvů oddělených čárkou, viz --list")
    parser.add_argument("--list",action="store_true",help="vypsat dostupné testy bez spuštění hry")
    parser.add_argument("--replay",type=Path,help="soubor findings.json z předchozího běhu")
    parser.add_argument("--resume",type=Path,help="dokončit zbývající kontroly z nového findings.json")
    parser.add_argument("--case",type=int,help="číslo případu pro --replay")
    cfg=parser.parse_args(argv)
    cfg.root=cfg.root.resolve()
    cfg.settle=700
    cfg.replay_row=None
    cfg.resume_jobs=None
    explicit_limit=cfg.limit is not None
    if not explicit_limit:
        cfg.limit=220
    available=list(scenarios())+list(tabs)
    if cfg.list:
        for k,(title,_) in ROLES.items():
            print(k,"·",title,"·",", ".join(n for n in available if owner(n)==k))
        print("Scénáře a záložky\n"+", ".join(available))
        return cfg
    if not 1<=cfg.workers<=6 or not 0<=cfg.retry<=2:
        parser.error("Počet profilů musí být 1 až 6, počet opakování 0 až 2.")
    if cfg.bot is not None:
        roles=[v.strip() for v in cfg.bot.split(",")]
        if cfg.only or cfg.replay or any(v not in ROLES for v in roles):
            parser.error("Vyber platné specializace přes --bot bez --only a --replay.")
        cfg.only=",".join(n for n in available if owner(n) in roles)
    if not cfg.web and not (cfg.root/'hra/index.html').is_file():
        parser.error("Chybí hra/index.html. Zadej --root se složkou místní kopie hry.")
    if not (math.isfinite(cfg.minutes) and cfg.minutes>0 and 1<=cfg.depth<=5 and cfg.limit>0 and cfg.shots>=0):
        parser.error("Neplatný čas, hloubka, počet cest nebo snímků.")
    if bool(cfg.replay)!=(cfg.case is not None) or (cfg.replay and cfg.only):
        parser.error("Použij současně --replay a --case, bez --only.")
    if cfg.resume:
        if cfg.replay or cfg.only is not None or cfg.bot is not None:
            parser.error("--resume již určuje kontrolované případy. Nepřidávej --replay, --bot ani --only.")
        try:
            old=json.loads(cfg.resume.read_text(encoding="utf-8"))
            if old["finished"] is not True:
                parser.error("Původní běh ještě neskončil.")
            if not old["pending"]:
                parser.error("V tomto běhu nezůstaly žádné další cesty.")
            if "pending_jobs" not in old:
                parser.error("Starší report neobsahuje klíče zbývajících tlačítek. Samotné názvy nejsou jednoznačné.")
            jobs=old["pending_jobs"]
            if not isinstance(jobs,list) or len(jobs)!=old["pending"]:
                raise ValueError()
            cfg.old_hash=old['game_sha256']
            cfg.seed=int(old['seed'])
            cfg.real_time=bool(old.get('real_time',False))
            seen=set()
            cfg.resume_jobs=[]
            for item in jobs:
                name=item['name']
                path=checked_path(item['path'])
                key=(name,tuple((e['key'],e['modal']) for e in path))
                if name not in available or (path and name not in tabs) or key in seen:
                    raise ValueError()
                seen.add(key)
                cfg.resume_jobs.append(dict(name=name,path=path))
            cfg.only=",".join(dict.fromkeys(item["name"] for item in cfg.resume_jobs))
            if not explicit_limit:
                cfg.limit=max(cfg.limit,len(jobs))
            cfg.depth=max(cfg.depth,max(len(job["path"]) for job in cfg.resume_jobs))
        except (OSError,ValueError,TypeError,KeyError,OverflowError):
            parser.error("Neplatná nebo neúplná fronta kontrol ve findings.json.")
    if cfg.replay:
        try:
            old=json.loads(cfg.replay.read_text(encoding="utf-8"))
            row=next(x for x in old["cases"] if x["id"]==cfg.case)
            cfg.old_hash=old['game_sha256']
            cfg.seed=int(old['seed'])
            cfg.real_time=bool(old.get('real_time',False))
            cfg.workers=1
            if row["status"]=="NEÚPLNÉ" and not row.get("steps") and "seconds" not in row:
                raise ValueError()
            cfg.only=row["name"]
            row["path"]=checked_path(row["path"])
            cfg.replay_row=row
        except (OSError,ValueError,TypeError,KeyError,StopIteration):
            parser.error("Neplatný report nebo číslo případu.")
    cfg.only=list(dict.fromkeys(x.strip() for x in cfg.only.split(","))) if cfg.only is not None else available
    if not cfg.only or any(k not in available for k in cfg.only):
        parser.error("Neznámý název pro --only, viz --list.")
    if cfg.replay_row and len(cfg.only)!=1:
        parser.error("Neplatný případ pro opakování.")
    cfg.seed=cfg.seed%(2**32)
    cfg.out=(cfg.out or Path("testbot-out")/time.strftime("%Y%m%d-%H%M%S")).resolve()
    if cfg.out.exists() and (not cfg.out.is_dir() or any(cfg.out.iterdir())):
        parser.error("Výstupní složka už obsahuje soubory. Použij jinou --out.")
    if any(cfg.out.is_relative_to(cfg.root/k) for k in ("hra","postapo")):
        parser.error("Výsledky patří mimo soubory hry.")
    cfg.out.mkdir(parents=True,exist_ok=True)
    return cfg


async def execute(run,tabs,skip):
    cfg=run.cfg
    tasks=scenarios()
    print("Výsledky",run.out,flush=True)
    run.save()
    try:
        async with async_playwright() as pw:
            await pw.selectors.register("ppcontrol",script=SELECTOR)
            run.browser=await pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),
                args=["--disable-background-networking","--disable-sync","--disable-component-update"])
            try:
                if (cfg.replay_row or cfg.resume_jobs is not None) and cfg.old_hash!=run.game_hash:
                    print("Upozornění · obsah hry se od původního běhu změnil.",flush=True)
                print("Nejvýše",cfg.workers,"souběžných profilů",flush=True)
                await Coordinator(run,tabs,tasks,walk,skip).drive()
            finally:
                await run.browser.close()
        run.interrupted=False
    except Exception as e:
        msg=f"{type(e).__name__} · {str(e)[:700]}"
        print(msg,file=sys.stderr)
        run.incomplete("Běhové prostředí",msg)
    finally:
        run.final_save=True
        code=run.save()
    print(f"Výstupní kód {code} · {run.out/'report.md'}",flush=True)
    return code


async def run_web(cfg,tabs,skip):
    with tempfile.TemporaryDirectory(prefix="pp-testbot-") as tmp:
        cfg.root=Path(tmp).resolve()
        cfg.cache=Cache(cfg.root)
        path=cfg.root/'hra/index.html'
        try:
            await cfg.cache.get(path)
            if not path.exists():
                raise FileNotFoundError("Nenalezeno hra/index.html")
        except Exception as exc:
            print("Hru z /hra/ se nepodařilo načíst. Test zastaven.",exc,file=sys.stderr)
            return 2
        return await execute(Run(cfg),tabs,skip)


def main(argv,tab_pairs,skip):
    tabs=dict(tab_pairs)
    cfg=options(argv,tabs)
    if cfg.list:
        return 0
    try:
        if cfg.web:
            return asyncio.run(run_web(cfg,tabs,skip))
        return asyncio.run(execute(Run(cfg),tabs,skip))
    except KeyboardInterrupt:
        print("Test přerušen. Rozpracovaný report je ve složce",cfg.out)
        return 2
