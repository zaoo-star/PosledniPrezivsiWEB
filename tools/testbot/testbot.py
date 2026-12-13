"""TestBot pro Poslední Přeživší.

Bez argumentů nebo s --deep spustí hloubkové testy místní kopie hry.
Následující popis platí pro původní režim se zadanou webovou adresou.

Fáze 1 (kontrola): projde web a hru jako host, vytvoří postavu a otevře hlavní záložky.
Fáze 2 (průzkumník): postavu nadopuje (level, peníze, suroviny) a v každé záložce
proklikne každé tlačítko a okna o úroveň hlouběji. Hledá JS chyby, zamrznutí a
tlačítka, která nic nedělají.

Firebase je při testu zablokovaný (hra běží offline), takže bot nic nezapíše do
databáze – neobjeví se v online seznamu, žebříčku ani chatu. Postava je jen
dočasná v prohlížeči bota, proto smí klikat i na prodat/rozebrat atd.

Výstup: testbot-out/report.md, findings.json, screenshoty.
Spuštění:  python tools/testbot/testbot.py [BASE_URL]
Proměnné:  TESTBOT_OUT, TESTBOT_MAX_CLICKS (výchozí 1500), TESTBOT_MAX_MIN (výchozí 45)
"""
import asyncio, json, os, random, re, sys, time
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://posledniprezivsi.cz").rstrip("/")
OUT = os.environ.get("TESTBOT_OUT", "testbot-out")
MAX_CLICKS = int(os.environ.get("TESTBOT_MAX_CLICKS", "1500"))
MAX_MIN = float(os.environ.get("TESTBOT_MAX_MIN", "45"))
LANG = os.environ.get("TESTBOT_LANG", "cs")   # "en" = hra v angličtině + seznam nepřeložených textů
I18N_MISSING = {}
T0 = time.time()

TABS = [("map", "Mapa"), ("inv", "Výbava"), ("char", "Postava"),
        ("craft", "Výroba"), ("base", "Osada"), ("multiplayer", "Online")]

# Hlášky, které nejsou chyby hry (blokované reklamy/analytika, zablokovaný Firebase)
IGNORE = ("favicon", "ERR_BLOCKED_BY_CLIENT", "google-analytics", "googletagmanager",
          "firebase is not defined", "ERR_FAILED", "firebasejs", "firebasedatabase",
          "identitytoolkit", "securetoken")
# Chyby, které vznikají jen proto, že bot hraje offline (kód sahá na Firebase bez kontroly)
OFFLINE_HINT = re.compile(r"firebase|firebaseDB|firebaseAuth|reading '(ref|once|on|set|update|push|transaction|currentUser)'|database\(\)", re.I)

# Tlačítka, na která bot neklikne (odhlášení, reload, jiný web, tvorba postavy, admin…)
SKIP = re.compile(r"location\.|reload\(|window\.open|signOut|logout|odhl|requestAccountDeletion|deleteAccount|"
                  r"resetGame|newGame|skipToCharacterCreation|confirmCharacter|ccPick|ccRoll|changeAttr|editName|"
                  r"showLanguageSelector|setLang|switchLang|PP_LANG|admin|navigator\.share|\.print\(|"
                  r"exportSave|importSave|downloadSave|mailto:|tel:|doGoogleLogin|doLogin|doRegister|doResetPassword|"
                  r"showLoginForm|showRegisterForm|showForgotPassword|showAuthModal|switchTab\(", re.I)

results, shots = [], []
findings = []   # {"where","button","kind","detail"}


def log(step, ok, note=""):
    results.append((step, ok, note))
    print(("OK  " if ok else "FAIL"), step, note, flush=True)


def time_left():
    return MAX_MIN * 60 - (time.time() - T0)


class Watch:
    def __init__(self):
        self.buf = []
        self.where = "start"

    def add(self, kind, text):
        if any(i in text for i in IGNORE):
            return
        self.buf.append((self.where, kind, text[:400]))

    def take(self):
        b, self.buf = self.buf, []
        return b


W = Watch()


def attach(page):
    page.on("console", lambda m: W.add("console", m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: W.add("js", str(e)))

    def on_resp(r):
        try:
            if r.status >= 400 and BASE.split("//")[1] in r.url and "favicon" not in r.url:
                W.add("http", f"HTTP {r.status}: {r.url}")
        except Exception:
            pass
    page.on("response", on_resp)

    async def on_dialog(d):
        W.add("dialog", f"{d.type}: {d.message[:200]}")
        try:
            await d.accept()
        except Exception:
            pass
    page.on("dialog", lambda d: asyncio.ensure_future(on_dialog(d)))


async def shot(page, name):
    path = f"{OUT}/{len(shots)+1:02d}-{re.sub(r'[^a-z0-9_-]', '', name.lower())[:40]}.jpg"
    try:
        await page.screenshot(path=path, type="jpeg", quality=60)
        shots.append(path)
    except Exception:
        pass


CLOSE_JS = """() => {
    let n = 0;
    const po = document.getElementById('postApoModalOverlay'); if (po) { po.remove(); n++; }
    const m = document.getElementById('modal');
    if (m && m.classList.contains('show')) { try { closeModal(); } catch (e) { m.classList.remove('show'); } n++; }
    document.querySelectorAll('.modal.show').forEach(x => { x.classList.remove('show'); n++; });
    return n;
}"""


async def close_modals(page):
    for _ in range(6):
        try:
            if not await asyncio.wait_for(page.evaluate(CLOSE_JS), 8):
                return
        except Exception:
            return
        await page.wait_for_timeout(300)


MODAL_ROOT = "document.getElementById('postApoModalOverlay') || document.querySelector('#modal.show') || document.querySelector('.modal.show')"

LIST_JS = """(inModal) => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' && e.offsetParent !== null; };
    let root = document;
    if (inModal) { root = """ + MODAL_ROOT + """; if (!root) return []; }
    const els = [...root.querySelectorAll('button,[onclick],.btn')].filter(vis);
    const out = []; const seen = new Set();
    for (const e of els) {
        if (e.disabled || e.closest('.bottom-nav,#bottomNav,.tab-bar')) continue;
        const oc = e.getAttribute('onclick') || '';
        const txt = (e.innerText || e.title || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
        const key = oc ? 'oc:' + oc : 'tx:' + e.tagName + ':' + txt;
        if (!oc && !txt) continue;
        if (seen.has(key)) continue; seen.add(key);
        out.push({ key, oc, txt });
    }
    return out;
}"""

CLICK_JS = """([key, inModal]) => {
    let root = document;
    if (inModal) root = """ + MODAL_ROOT + """ || document;
    const els = [...root.querySelectorAll('button,[onclick],.btn')].filter(e => e.offsetParent !== null);
    for (const e of els) {
        const oc = e.getAttribute('onclick') || '';
        const txt = (e.innerText || e.title || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
        const k = oc ? 'oc:' + oc : 'tx:' + e.tagName + ':' + txt;
        if (k === key) { e.scrollIntoView({block: 'center'}); e.click(); return true; }
    }
    return false;
}"""

FP_JS = """() => {
    const m = """ + MODAL_ROOT + """;
    let s = 0; try { s = JSON.stringify(state).length; } catch (e) {}
    const toasts = document.querySelectorAll('.notification,.toast,.notify,[class*=notif]').length;
    return [document.body.innerHTML.length, m ? (m.innerText || '').slice(0, 200) : '', s, toasts, (typeof state !== 'undefined' && state.activeTab) || ''];
}"""


async def fingerprint(page):
    try:
        return await asyncio.wait_for(page.evaluate(FP_JS), 8)
    except Exception:
        return None


async def responsive(page):
    try:
        await asyncio.wait_for(page.evaluate("1+1"), 8)
        return True
    except Exception:
        return False


def finding(where, button, kind, detail):
    findings.append({"where": where, "button": button, "kind": kind, "detail": detail})


def record_errors(where, button):
    for (w, kind, text) in W.take():
        finding(where, button, "offline" if OFFLINE_HINT.search(text) else kind, text)


async def new_game(page):
    W.where = "hra-start"
    await page.goto(BASE + "/hra/", wait_until="domcontentloaded", timeout=60000)
    await page.wait_for_function("typeof state !== 'undefined' && typeof confirmCharacter === 'function'", timeout=45000)
    await page.wait_for_timeout(2500)
    if await page.evaluate("!!(state && state.confirmed)"):
        return "už existuje"
    nick = f"TestBot{random.randint(1000, 9999)}"
    await page.evaluate(f"state.char.name = '{nick}'")
    await page.click("[onclick=\"ccPickGender('male')\"]", timeout=8000)
    await page.click("[onclick=\"ccPickClass('survivor')\"]", timeout=8000)
    await page.click("[onclick=\"ccRollAttrs(false)\"]", timeout=8000)
    await page.wait_for_timeout(1200)
    for _ in range(40):
        if await page.evaluate("state.char.points || 0") <= 0:
            break
        await page.evaluate("changeAttr('str', 1)")
    await page.click("[onclick=\"confirmCharacter()\"]", timeout=8000)
    await page.wait_for_function("state && state.confirmed", timeout=30000)
    await page.wait_for_timeout(2500)
    await close_modals(page)
    return nick


BOOST_JS = """() => {
    const done = [];
    try { for (let i = 0; i < 400 && (state.char.level || 1) < 40; i++) addXP(Math.max(500, state.char.xpNeed || 1000), {silent: true}); done.push('xp'); } catch (e) {}
    try { addMoney(500000); done.push('money'); } catch (e) { try { state.money = 500000; } catch (_) {} }
    try { for (const k of Object.keys(state.resources || {})) addResource(k, 400, true); done.push('res'); } catch (e) {}
    try { state.status.hunger = 100; state.status.thirst = 100; state.status.energy = 100; state.char.hp = state.char.maxHp; } catch (e) {}
    try { if (state.baseStorage) { state.baseStorage.food = 200; state.baseStorage.water = 200; } } catch (e) {}
    try { saveGame(true); } catch (e) {}
    try { renderFull(); } catch (e) {}
    return {done, level: state.char.level, money: state.money};
}"""

CLICKED = set()


async def goto_tab(page, tab):
    try:
        await asyncio.wait_for(page.evaluate(f"switchTab('{tab}')"), 10)
        await page.wait_for_timeout(400)
        await close_modals(page)
    except Exception:
        pass


async def explore(page):
    n_clicks = 0
    todo = [t for t in TABS]
    for idx, (tab, label) in enumerate(todo):
        if time_left() < 60 or n_clicks >= MAX_CLICKS:
            break
        tab_deadline = time.time() + max(60, (time_left() - 30) / (len(todo) - idx))
        W.where = label
        await goto_tab(page, tab)
        W.take()
        items = await page.evaluate(LIST_JS, False)
        random.shuffle(items)   # každý běh jiné pořadí → za pár dní pokryje vše
        tab_clicks = 0
        for it in items:
            if time_left() < 60 or n_clicks >= MAX_CLICKS or time.time() > tab_deadline:
                break
            key = it["key"]
            name = it["txt"] or it["oc"][:60]
            if key in CLICKED or SKIP.search(it["oc"] + " " + it["txt"]):
                continue
            CLICKED.add(key)
            await goto_tab(page, tab)
            W.take()
            before = await fingerprint(page)
            W.where = f"{label} › {name}"
            try:
                ok = await asyncio.wait_for(page.evaluate(CLICK_JS, [key, False]), 10)
            except Exception:
                ok = False
                if not await responsive(page):
                    finding(label, name, "zamrznutí", "Stránka po kliknutí přestala reagovat (>10 s).")
                    return "freeze", n_clicks
            if not ok:
                continue
            n_clicks += 1
            tab_clicks += 1
            await page.wait_for_timeout(500)
            if not await responsive(page):
                finding(label, name, "zamrznutí", "Stránka po kliknutí přestala reagovat.")
                return "freeze", n_clicks
            after = await fingerprint(page)
            record_errors(label, name)
            if before and after and before[:4] == after[:4]:
                await page.wait_for_timeout(1500)   # pomalejší odezva ≠ chyba
                after = await fingerprint(page) or after
            if before and after and before[:4] == after[:4]:
                finding(label, name, "nereaguje", "Po kliknutí se nic nezměnilo (žádné okno, hláška ani změna stavu).")
            if after and after[1]:
                sub = await page.evaluate(LIST_JS, True)
                sub = [s for s in sub if not re.search(r"zavřít|zpět|zrušit|close|^[✕×x]$|^ok$", s["txt"], re.I)
                       and not SKIP.search(s["oc"] + " " + s["txt"])][:10]
                for s in sub:
                    if time_left() < 60 or n_clicks >= MAX_CLICKS or time.time() > tab_deadline:
                        break
                    skey = key + " » " + s["key"]
                    if skey in CLICKED:
                        continue
                    CLICKED.add(skey)
                    sname = s["txt"] or s["oc"][:60]
                    await goto_tab(page, tab)
                    try:
                        await asyncio.wait_for(page.evaluate(CLICK_JS, [key, False]), 10)
                        await page.wait_for_timeout(500)
                    except Exception:
                        pass
                    W.take()
                    b2 = await fingerprint(page)
                    W.where = f"{label} › {name} › {sname}"
                    try:
                        ok2 = await asyncio.wait_for(page.evaluate(CLICK_JS, [s["key"], True]), 10)
                    except Exception:
                        ok2 = False
                        if not await responsive(page):
                            finding(f"{label} › {name}", sname, "zamrznutí", "Stránka po kliknutí přestala reagovat (>10 s).")
                            return "freeze", n_clicks
                    if not ok2:
                        continue
                    n_clicks += 1
                    await page.wait_for_timeout(600)
                    a2 = await fingerprint(page)
                    record_errors(f"{label} › {name}", sname)
                    if b2 and a2 and b2[:4] == a2[:4]:
                        await page.wait_for_timeout(1500)
                        a2 = await fingerprint(page) or a2
                    if b2 and a2 and b2[:4] == a2[:4]:
                        finding(f"{label} › {name}", sname, "nereaguje", "Po kliknutí se nic nezměnilo.")
                await close_modals(page)
        log(f"Průzkum: {label}", True, f"{tab_clicks} tlačítek z {len(items)}")
        await shot(page, f"pruzkum-{tab}")
    return "ok", n_clicks


async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch()

        async def new_ctx():
            ctx = await browser.new_context(viewport={"width": 412, "height": 915}, locale="cs-CZ",
                                            user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
                                                       "(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 PPTestBot")
            for pat in ["**/firebasejs/**", "**/*firebasedatabase.app/**", "**/*firebaseio.com/**",
                        "**/identitytoolkit.googleapis.com/**", "**/securetoken.googleapis.com/**"]:
                await ctx.route(pat, lambda r: asyncio.ensure_future(r.abort()))
            if LANG == "en":
                await ctx.add_init_script("try{localStorage.setItem('pp_lang','en')}catch(e){}")
            pg = await ctx.new_page()
            attach(pg)
            return ctx, pg

        async def grab_missing(pg):
            if LANG != "en":
                return
            try:
                for k, v in await pg.evaluate("[...(window.PP_I18N_MISSING||new Map()).entries()]"):
                    I18N_MISSING[k] = I18N_MISSING.get(k, 0) + (v or 1)
            except Exception:
                pass

        ctx, page = await new_ctx()

        # --- Fáze 1: web ---
        for path, name in [("/", "web-cz"), ("/en/", "web-en"), ("/soukromi/", "soukromi"), ("/smazani-uctu/", "smazani-uctu")]:
            W.where = name
            t = time.time()
            try:
                r = await page.goto(BASE + path, wait_until="domcontentloaded", timeout=45000)
                await page.wait_for_timeout(2500)
                log(f"Stránka {path}", r is not None and r.status < 400, f"HTTP {r.status if r else '?'}, {time.time()-t:.1f}s")
                if name.startswith("web"):
                    await shot(page, name)
            except Exception as e:
                log(f"Stránka {path}", False, str(e)[:150])
            record_errors(name, "(načtení stránky)")

        # --- Fáze 1: hra ---
        try:
            nick = await new_game(page)
            log("Vytvoření postavy", True, nick)
        except Exception as e:
            log("Vytvoření postavy", False, str(e)[:150])
            await shot(page, "tvorba-chyba")
            record_errors("tvorba postavy", "")
            return await finish(browser)
        record_errors("tvorba postavy", "")
        await shot(page, "po-vstupu")

        for tab, label in TABS:
            W.where = label
            try:
                await page.evaluate(f"switchTab('{tab}')")
                await page.wait_for_timeout(1500)
                await close_modals(page)
                errs = W.take()
                for (w, kind, text) in errs:
                    finding(label, "(otevření záložky)", "offline" if OFFLINE_HINT.search(text) else kind, text)
                real = [e for e in errs if not OFFLINE_HINT.search(e[2])]
                log(f"Záložka {label}", not real, "" if not real else f"{len(real)} chyb")
            except Exception as e:
                log(f"Záložka {label}", False, str(e)[:150])

        W.where = "přihlášení"
        try:
            await page.evaluate("showAuthModal()")
            await page.wait_for_timeout(1200)
            log("Okno přihlášení (tlačítko Google)", await page.evaluate("document.body.innerHTML.includes('doGoogleLogin()')"))
            await close_modals(page)
        except Exception as e:
            log("Okno přihlášení", False, str(e)[:150])
        record_errors("přihlášení", "")

        # --- Fáze 2: průzkumník ---
        async def boost(pg):
            W.where = "nadopování"
            b = await pg.evaluate(BOOST_JS)
            await pg.wait_for_timeout(1500)
            await close_modals(pg)
            record_errors("nadopování", "")
            return b
        try:
            b = await boost(page)
            log("Nadopování postavy", True, f"level {b.get('level')}, peníze {b.get('money')}")
        except Exception as e:
            log("Nadopování postavy", False, str(e)[:150])

        total = 0
        for attempt in range(3):
            if time_left() < 90:
                break
            res, n = await explore(page)
            total += n
            if res != "freeze":
                break
            await grab_missing(page)
            try:
                await ctx.close()
            except Exception:
                pass
            ctx, page = await new_ctx()
            try:
                await new_game(page)
                await boost(page)
            except Exception:
                break
        log("Průzkum celkem", True, f"{total} kliknutí, {len(findings)} záznamů, {time.time()-T0:.0f}s")
        await grab_missing(page)
        return await finish(browser)


def summarize():
    groups = {}
    for f in findings:
        key = (f["kind"], re.sub(r"\d{4,}", "#", f["detail"])[:200])
        groups.setdefault(key, []).append(f"{f['where']} › {f['button']}" if f["button"] else f["where"])
    order = {"zamrznutí": 0, "js": 1, "console": 2, "http": 3, "dialog": 4, "nereaguje": 5, "offline": 6}
    return sorted(groups.items(), key=lambda kv: (order.get(kv[0][0], 9), -len(kv[1])))


async def finish(browser):
    try:
        await browser.close()
    except Exception:
        pass
    fails = [r for r in results if not r[1]]
    groups = summarize()
    serious = [g for g in groups if g[0][0] in ("zamrznutí", "js", "console", "http")]
    minor = [g for g in groups if g[0][0] in ("dialog", "nereaguje")]
    offline = [g for g in groups if g[0][0] == "offline"]
    label = {"zamrznutí": "🧊 Zamrznutí", "js": "💥 JS chyba", "console": "⚠️ Chyba v konzoli", "http": "🔗 Chybějící soubor",
             "dialog": "💬 Vyskakovací hláška", "nereaguje": "😶 Nereaguje", "offline": "📴 Offline"}
    L = ["# 🤖 TestBot – Poslední Přeživší" + (" (🇬🇧 English)" if LANG == "en" else ""), "",
         f"Web: {BASE} · {time.strftime('%d.%m.%Y %H:%M UTC', time.gmtime())} · běh {time.time()-T0:.0f} s", "",
         f"**Chyby: {len(serious)} · Drobnosti: {len(minor)} · Jen offline: {len(offline)} · Neúspěšné kroky: {len(fails)}**", "",
         "## Kroky", "", "| Krok | Stav | Poznámka |", "|---|---|---|"]
    L += [f"| {s} | {'✅' if ok else '❌'} | {n} |" for s, ok, n in results]

    def block(title, gs, maxn):
        out = ["", f"## {title}", ""]
        if not gs:
            return out + ["- nic 🎉"]
        for (kind, detail), places in gs[:maxn]:
            pl = "; ".join(dict.fromkeys(places))
            out.append(f"- **{label.get(kind, kind)}** `{detail[:180].replace('`', '')}`  \n  ↳ {pl[:400]}{' …' if len(pl) > 400 else ''} ({len(places)}×)")
        if len(gs) > maxn:
            out.append(f"- … a dalších {len(gs)-maxn}")
        return out

    L += block("Chyby (opravit)", serious, 60)
    L += block("Drobnosti (zkontrolovat)", minor, 80)
    L += block("Jen kvůli offline režimu bota (nízká priorita)", offline, 25)
    if LANG == "en":
        miss = sorted(I18N_MISSING.items(), key=lambda kv: -kv[1])
        L += ["", f"## 🇬🇧 Nepřeložené texty ({len(miss)})", ""]
        L += [f"- `{k[:160].replace('`', '')}`" for k, _ in miss[:200]] or ["- nic 🎉"]
        if len(miss) > 200:
            L.append(f"- … a dalších {len(miss)-200}")
        json.dump(miss, open(f"{OUT}/i18n_missing.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    L += ["", f"Screenshoty: {len(shots)} (artefakt testbot-out)"]
    md = "\n".join(L)
    open(f"{OUT}/report.md", "w", encoding="utf-8").write(md)
    json.dump({"results": results, "findings": findings}, open(f"{OUT}/findings.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(md)
    summ = os.environ.get("GITHUB_STEP_SUMMARY")
    if summ:
        open(summ, "a", encoding="utf-8").write(md + "\n")
    return 0


if __name__ == "__main__":
    # Stávající naplánovaná úloha předává pouze doménu. Tým se v ní automaticky nespustí.
    if len(sys.argv)==2 and sys.argv[1].rstrip("/")=="https://posledniprezivsi.cz":
        os.makedirs(OUT,exist_ok=True)
        sys.exit(asyncio.run(run()) or 0)

    from hloubka import main
    from zdroj import GAME_URL
    argv=sys.argv[1:]
    if argv and argv[0].rstrip("/")==GAME_URL.rstrip("/"):
        argv[0]="--web"
    sys.exit(main(argv,TABS,SKIP))
