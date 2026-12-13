"""Izolované běhy, evidence chyb a postupně ukládané výsledky."""
import asyncio
import hashlib
import json
import time
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.async_api import Error as PlaywrightError
from prehled import render
from tym import fingerprint, overview
from zdroj import GAME_URL, ALLOWED

ORIGIN = "http://127.0.0.1:38091"
START = ORIGIN + "/hra/"
UI = Path(__file__).with_name("ovladani.js").read_text(encoding="utf-8")
SIZE = (390, 844)
STATES = ("OK", "PROVĚŘIT", "NEÚPLNÉ", "CHYBA")
# Čistě pasivní kontrola. Herní stav neopravujeme, ani když je poškozený.
AUDIT = """() => {
  const issues=[];
  const num = (k,v) => { if (!Number.isFinite(v) || v<0) issues.push(k+' = '+String(v)); };
  num('peníze', state.money);
  num('úroveň',state.char.level);
  if (state.char.level === 0) issues.push('nulová úroveň');
  for (const [k,v] of Object.entries(state.resources||{})) if (typeof v==='number') num(k,v);
  for (let k of ['hunger','thirst','energy']) num(k,state.status[k]);
  for (const x of state.inv) {
    if (!x || !x.id) issues.push('věc bez ID');
    else if (x.count!=null) num('počet '+x.id,x.count);
  }
  if (state.world?.traveling && (!state.world.travelTo || !(state.world.travelDuration>0)))
    issues.push('cesta bez cíle nebo času');
  const ids = (state.companions||[]).map(c=>c.uniqueId).filter(Boolean);
  if (ids.length!==new Set(ids).size) issues.push('duplicitní společník');
  return issues.slice(0,12);
}"""


def local_file(root, url):
    """Virtuální server pouze pro čtení. Nepovolí zdrojáky bota ani únik přes symlink."""
    u = urlsplit(url)
    if u.scheme + '://' + u.netloc != ORIGIN:
        return None
    raw = unquote(u.path)
    if '\\' in raw or '\0' in raw or '..' in raw.split('/'):
        return None
    if not raw.startswith('/hra/') or raw.startswith('/hra//'):
        return None
    path = (root / raw[1:] / ('index.html' if raw.endswith('/') else '')).resolve()
    if not path.is_relative_to(root / 'hra') or path.suffix.lower() not in ALLOWED:
        return None
    return path


def write_atomically(path, content):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(content, encoding="utf-8")
    tmp.replace(path)


class Run:
    def __init__(self, cfg):
        self.cfg = cfg
        self.out = cfg.out
        self.start = time.monotonic()
        self.deadline = self.start + cfg.minutes * 60
        self.cases = []
        self.tabs = {}
        self.skips = Counter()
        self.blocked = Counter()
        self.interrupted = True
        self.shots = 0
        self.browser = None
        self.serial=0
        self.peak=0
        self.pending=0
        self.pending_jobs=[]
        self.active={}
        self.asset_root=(cfg.root/"hra").resolve()
        self.game_hash = hashlib.sha256((cfg.root/'hra/index.html').read_bytes()).hexdigest()
        self.demo = self.game_hash == hashlib.sha256(Path(__file__).with_name("zkouska.html").read_bytes()).hexdigest()

    def remaining(self):
        return self.deadline - time.monotonic()

    def save(self):
        counts = Counter(c['status'] for c in self.cases)
        if self.interrupted or not self.cases:
            counts["NEÚPLNÉ"] += 1
        status = next(s for s in reversed(STATES) if counts[s])
        bots,issues=overview(self.cases)
        data = dict(bots=bots,issues=issues,workers=self.cfg.workers,peak=self.peak,active=dict(self.active),
                    pending=self.pending,retry=self.cfg.retry,real_time=self.cfg.real_time,status=status, finished=not self.interrupted, game_sha256=self.game_hash,
                    source=GAME_URL if self.cfg.web else 'hra/index.html',
                    seconds=round(time.monotonic()-self.start, 1),
                    seed=self.cfg.seed, depth=self.cfg.depth, limit=self.cfg.limit,
                    minutes=self.cfg.minutes, only=self.cfg.only, tabs=self.tabs,
                    skipped=dict(self.skips), blocked=dict(self.blocked), counts=dict(counts),
                    pending_jobs=self.pending_jobs,cases=self.cases)
        lines = [f"# TestBot 3 · {status}", "",
                 f"{data['source']} · seed {self.cfg.seed} · {data['seconds']} s · {len(self.cases)} kontrolních celků",
                 "", f"SHA-256 hry `{self.game_hash}`", "",
                 "Živý server, cloud, přihlášení a komunikace s hráči jsou mimo rozsah.",
                 "Běžný hráč a tvorba postavy začínají od nuly. Ostatní scénáře používají připravený stav.",
                 "Počty dotyků měří dosažitelnost ovládání. Správnost výsledků ověřují pojmenované scénáře.", "",
                 " · ".join(f"{s} {counts[s]}" for s in STATES), ""]
        lines += [f"Souběžné profily {self.peak} z {self.cfg.workers} · opakování {sum(x['repeats'] for x in bots.values())} · skupiny nálezů {len(issues)}",""]
        for key,stats in bots.items():
            lines.append(f"- {stats['label']} · prošlo {stats['passed']} z {stats['total']} · opakovaný nález {stats['confirmed']}")
        lines.append("")
        if self.interrupted:
            lines += ["**Běh ještě neskončil nebo byl přerušen.**", ""]
        elif self.pending_jobs:
            src="--web " if self.cfg.web else ""
            lines += [f"Navázat na {len(self.pending_jobs)} zbývajících kontrol",
                      f"`python tools/testbot/testbot.py {src}--resume cesta/k/findings.json`",""]
        if self.tabs:
            lines += ["## Průchod ovládáním", "",
                      "| Záložka | Dokončené dotyky | Nalezené cesty v rozsahu | Přeskočené prvky | Zbývá zkusit |",
                      "| --- | ---: | ---: | ---: | ---: |"]
            for name, row in self.tabs.items():
                lines.append(f"| {name} | {row['taps']} | {row['discovered']} | {row['skipped']} | {row['pending']} |")
            lines += ["", f"Maximální hloubka {self.cfg.depth}. Opakování předchozích kroků se do počtu dotyků nezapočítává.",
                      "Zakázané, neaktivní a opakované prvky jsou vypsané zvlášť v JSON.", ""]
        lines += ["## Scénáře a nálezy", ""]
        for c in self.cases:
            if c['status']=='OK' and c['path']:
                continue
            path = " → ".join(x['name'].replace('\n',' ') for x in c['path'])
            lines.append(f"- **{c['status']}** #{c['id']} {c['name']} {path}".rstrip())
            for note in c['notes'][:10]:
                lines.append("  - "+" ".join(note.split())[:350])
            for entry in c.get("journey",[]):
                lines.append(f"  - {entry['step']} · XP {entry['xp']} · peníze {entry['money']} · dřevo {entry['wood']} · úkoly {len(entry['tasks'])}")
            if c.get("verification"):
                lines.append("  - Opakovaná kontrola · "+c['verification'])
            if c.get("shot"):
                lines.append(f"  - [Snímek]({c['shot']})")
            if c['status'] != 'OK' and 'seconds' in c:
                lines.append(f"  - Opakování s parametry `--replay <cesta-k-findings.json> --case {c['id']}`")
        lines += ["", "Úplné kroky, výjimky a vyloučené prvky najdeš ve findings.json."]
        write_atomically(self.out/"findings.json", json.dumps(data, ensure_ascii=False, indent=1))
        write_atomically(self.out/"report.md", "\n".join(lines)+"\n")
        if not self.interrupted or getattr(self,'final_save',False):
            write_atomically(self.out/"report.html", render(data,self.out,self.demo))
        return {"OK":0, "CHYBA":1, "NEÚPLNÉ":2, "PROVĚŘIT":3}[status]

    def _row(self,name,size,path,role=None,slot=1):
        self.serial+=1
        return dict(id=self.serial,name=name,size=list(size),path=path or [],role=role,worker=slot,
                    steps=[],notes=[],status="OK")

    async def case(self,name,routine,*,size=SIZE,path=None,seconds=55,role=None,slot=1,retries=0):
        row=self._row(name,size,path,role,slot)
        t=time.monotonic()
        self.active[slot]=dict(id=row["id"],name=name)
        try:
            await self._attempt(row,routine,seconds,0)
            if retries and (row["status"] in ("CHYBA","PROVĚŘIT") or row.get("transport_error")):
                row["verification"]="nezbýval čas"
                for rep in range(1,retries+1):
                    if self.remaining()<=0:
                        break
                    check=dict(id=row["id"],name=name,size=list(size),path=path or [],
                               steps=[],notes=[],status="OK")
                    await self._attempt(check,routine,seconds,rep)
                    row.setdefault("rechecks",[]).append(check)
                    if fingerprint(row)==fingerprint(check):
                        row["verification"]="opakováno"
                        break
                    if check["status"]=="OK":
                        row["verification"]="neopakovalo se"
                    else:
                        row["verification"]="odlišný výsledek"
                    if check["status"]=="CHYBA" and row["status"]=="PROVĚŘIT":
                        row["status"]="CHYBA"
                        row["notes"].append("Chyba při ověřování · "+" ".join(check["notes"])[:420])
        finally:
            row["total_seconds"]=round(time.monotonic()-t,2)
            self.active.pop(slot,None)
            self.cases.append(row)
            if row['status']!='OK' or not path or row['id']%20==0:
                print(f"[{slot}] #{row['id']} {row['status']} {name}",row.get("verification",""),flush=True)
        return row

    async def _attempt(self,row,routine,seconds,attempt):
        case = Case(self,row)
        case.attempt=attempt
        t = time.monotonic()
        try:
            cap = min(self.remaining(),seconds)
            if cap <= 0:
                case.note("NEÚPLNÉ", "Vypršel čas ještě před zahájením.")
            else:
                await asyncio.wait_for(case.execute(routine),cap)
        except asyncio.CancelledError:
            case.note("NEÚPLNÉ", "Přerušeno během kroku "+case.last)
            raise
        except asyncio.TimeoutError:
            case.note("NEÚPLNÉ" if cap<seconds else "CHYBA", "Časový limit při kroku "+case.last)
        except Exception as exc:
            case.note("CHYBA", f"{case.last} · {type(exc).__name__} · {str(exc)[:900]}")
        finally:
            if case.ctx:
                if case.page and row['status']!='OK' and self.shots < self.cfg.shots:
                    try:
                        self.shots += 1
                        filename = f"problem-{row['id']:05}-{attempt}.jpg"
                        await case.page.screenshot(path=str(self.out/filename), quality=82, timeout=2500)
                        row['shot'] = filename
                    except Exception:
                        row['notes'].append("Snímek nebylo možné pořídit.")
                case.closing=True
                try:
                    await asyncio.wait_for(case.ctx.close(), 5)
                except Exception:
                    case.note("NEÚPLNÉ", "Nepodařilo se uzavřít profil.")
            row['seconds']=round(time.monotonic()-t,2)

    def incomplete(self,name,reason,role=None):
        row=self._row(name,SIZE,[],role)
        row.update(status="NEÚPLNÉ",notes=[reason])
        self.cases.append(row)


class Case:
    def __init__(self, run, row):
        self.run, self.row = run, row
        self.ctx, self.page = None, None
        self.closing=False
        self.settler_prompt=None
        self.last = "Načtení hry"

    def step(self, text):
        self.last = text
        self.row['steps'].append(text)

    def note(self, status, message):
        if STATES.index(status) > STATES.index(self.row['status']):
            self.row['status'] = status
        if message not in self.row['notes'] and len(self.row['notes']) < 60:
            self.row['notes'].append(message)

    async def route(self, route):
        # Pozdní odpověď z už zavřeného profilu může vyvolat výjimku až
        # při další akci Playwrightu v úplně jiném testu.
        try:
            if not self.closing:
                return await self.serve(route)
        except PlaywrightError as exc:
            if not self.closing:
                self.row['transport_error']=True
                self.note('NEÚPLNÉ', f"{self.last} · přenos v prohlížeči · {str(exc)[:240]}")
        # I po zavření musíme požadavek dokončit, jinak Playwright stále
        # čeká na odpověď z obsluhy a po skončení hlásí nedokončené úlohy.
        try:
            await route.abort("blockedbyclient")
        except PlaywrightError:
            pass  # Playwright už mohl daný požadavek uvolnit.

    async def serve(self, route):
        req = route.request
        if not self.run.cfg.web and req.url.startswith("file:"):
            from urllib.request import url2pathname
            u=urlsplit(req.url)
            path=Path(url2pathname(u.path)).resolve()
            if (not u.netloc and path.is_relative_to(self.run.asset_root)
                    and path.suffix.lower() in ALLOWED and req.method in ("GET","HEAD")):
                if not path.is_file():
                    rel=path.relative_to(self.run.asset_root)
                    self.note('CHYBA', f"{self.last} · chybějící soubor /hra/{rel.as_posix()}")
                    return await route.abort("blockedbyclient")
                return await route.continue_()
        path = local_file(self.run.cfg.root, req.url) if self.run.cfg.web else None
        if not path or req.method not in ('GET','HEAD'):
            self.run.blocked[urlsplit(req.url).hostname or 'jiné'] += 1
            await route.abort("blockedbyclient")
            return
        if self.run.cfg.web and not path.is_file():
            try:
                await self.run.cfg.cache.get(path, active=lambda: not self.closing)
            except Exception as exc:
                if not self.closing:
                    self.note('NEÚPLNÉ',f"Nelze získat {path.name} · {exc}")
                return await route.abort("blockedbyclient")
            if self.closing:
                return await route.abort("blockedbyclient")
        if path.is_file():
            await route.fulfill(path=path)
        else:
            self.note('CHYBA', f"{self.last} · chybějící soubor {urlsplit(req.url).path[:160]}")
            await route.fulfill(status=404,body="Chybí")

    async def execute(self, routine):
        w,h=self.row['size']
        self.ctx=await self.run.browser.new_context(
            viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,locale="cs-CZ",
            timezone_id="Europe/Prague",service_workers="block",offline=True,accept_downloads=False)
        await self.ctx.route("**/*",self.route)
        async def block_socket(ws):
            self.run.blocked['WebSocket'] += 1
            await ws.close()
        await self.ctx.route_web_socket("**/*", block_socket)
        # Každá větev začíná stejným náhodným proudem. Skutečné hodiny běží dál.
        seed = self.run.cfg.seed
        await self.ctx.add_init_script("""(() => {
           let n = %d;
           Math.random = () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296);
        })()""" % seed)
        p = self.page = await self.ctx.new_page()
        p.set_default_timeout(14000 if self.run.cfg.workers>=3 else 8500)
        p.on("pageerror", lambda e:self.note("CHYBA", f"{self.last} · JS · {(e.stack or str(e))[:700]}"))
        p.on("crash", lambda _:self.note("CHYBA", "Pád stránky"))
        p.on("console", self.console)
        p.on("dialog", self.dialog)
        target=START if self.run.cfg.web else (self.run.asset_root/"index.html").as_uri()
        await p.goto(target,wait_until="domcontentloaded",timeout=22000)
        await p.wait_for_function("typeof state !== 'undefined' && !!state.char",timeout=14000)
        await p.wait_for_timeout(self.run.cfg.settle)
        await routine(self)
        await p.wait_for_timeout(160)
        if await p.evaluate("!!state.confirmed"):
            await self.audit()

    async def dialog(self, d):
        # Jednorázová odpověď jen na očekávaný dotaz při přejmenování osadníka.
        prompt,self.settler_prompt=self.settler_prompt,None
        if (prompt and d.type=="prompt" and d.message.strip()=="Zadej nové jméno:"
                and d.default_value==prompt[0]):
            self.step("Ověřeno původní jméno v dotazu na přejmenování osadníka")
            await d.accept("  "+prompt[1]+"  ")
            return
        self.note("PROVĚŘIT", "Odmítnutý systémový dialog · "+d.message[:100])
        await d.dismiss()

    def console(self, m):
        if m.type != "error":
            return
        if "ERR_BLOCKED_BY_CLIENT" in m.text or "ERR_INTERNET_DISCONNECTED" in m.text:
            return
        self.note("PROVĚŘIT",f"{self.last} · konzole · {m.text[:340]}")

    async def audit(self):
        for issue in await self.page.evaluate(AUDIT):
            self.note("CHYBA", f"{self.last} · {issue}")

    async def check(self, label, js):
        self.step(label)
        value = await self.page.evaluate(js)
        if not value:
            raise AssertionError(f"Nesplněno · {label} ({str(value)[:100]})")

    async def tap(self, selector):
        self.step("Dotyk "+selector)
        await self.page.locator(selector).first.tap()
        await self.page.wait_for_timeout(260)

    async def layout(self, modal=None):
        data = await self.page.evaluate(UI,dict(op='layout'))
        if modal is not None and modal!=data['modal']:
            self.note("CHYBA",self.last+" · neočekávaný typ okna")
        if data['width']>3:
            self.note("CHYBA",f"{self.last} · přesah o {data['width']} px")
        if data['clipped']:
            self.note("PROVĚŘIT",self.last+" · mimo obrazovku "+", ".join(data['clipped']))
        if data['images']:
            self.note("CHYBA",self.last+" · poškozené obrázky "+str(data['images']))
