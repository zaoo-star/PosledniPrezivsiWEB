"""TestBot pro Poslední Přeživší.

Projde web a hru jako host (bez účtu): vytvoří postavu, proklikne hlavní
záložky, udělá screenshoty a sepíše chyby z konzole. Nic nekupuje, neprodává
ani nemaže. Firebase je při testu zablokovaný (hra běží offline), takže bot
nic nezapíše do databáze – neobjeví se v online seznamu, žebříčku ani chatu. Výsledek: testbot-out/report.md + screenshoty.

Spuštění:  python tools/testbot/testbot.py [BASE_URL]
"""
import asyncio, json, os, random, sys, time
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://posledniprezivsi.cz").rstrip("/")
OUT = os.environ.get("TESTBOT_OUT", "testbot-out")
os.makedirs(OUT, exist_ok=True)

TABS = [("map", "Mapa"), ("inv", "Výbava"), ("char", "Postava"),
        ("craft", "Výroba"), ("base", "Osada"), ("multiplayer", "Online")]

# Hlášky, které nejsou chyby hry (blokované reklamy/analytika apod.)
IGNORE = ("favicon", "ERR_BLOCKED_BY_CLIENT", "google-analytics", "googletagmanager",
          # očekávané kvůli zablokovanému Firebase
          "firebase is not defined", "ERR_FAILED", "firebasejs", "firebasedatabase")

results = []      # (krok, ok, poznámka)
problems = []     # chyby z konzole / stránky
shots = []


def log(step, ok, note=""):
    results.append((step, ok, note))
    print(("OK  " if ok else "FAIL"), step, note, flush=True)


def attach(page, where):
    def on_console(msg):
        if msg.type == "error" and not any(i in msg.text for i in IGNORE):
            problems.append(f"[{where()}] console: {msg.text[:300]}")
    page.on("console", on_console)
    def on_perr(e):
        if not any(i in str(e) for i in IGNORE):
            problems.append(f"[{where()}] JS chyba: {str(e)[:300]}")
    page.on("pageerror", on_perr)

    def on_resp(r):
        try:
            if r.status >= 400 and BASE.split("//")[1] in r.url and not any(i in r.url for i in IGNORE):
                problems.append(f"[{where()}] HTTP {r.status}: {r.url}")
        except Exception:
            pass
    page.on("response", on_resp)

    async def on_dialog(d):
        problems.append(f"[{where()}] dialog ({d.type}): {d.message[:200]}")
        await d.accept()
    page.on("dialog", lambda d: asyncio.ensure_future(on_dialog(d)))


async def shot(page, name):
    path = f"{OUT}/{len(shots)+1:02d}-{name}.jpg"
    await page.screenshot(path=path, type="jpeg", quality=70)
    shots.append(path)


async def close_modals(page):
    """Zavře otevřená okna (úvodní tipy, odměny…), max pár pokusů."""
    for _ in range(6):
        closed = await page.evaluate("""() => {
            const vis = e => e && e.offsetParent !== null;
            const m = document.getElementById('modal');
            const po = document.getElementById('postApoModalOverlay');
            if (po) { po.remove(); return true; }
            if (m && m.classList.contains('show')) {
                if (typeof closeModal === 'function') { closeModal(); return true; }
                m.classList.remove('show'); return true;
            }
            return false;
        }""")
        if not closed:
            return
        await page.wait_for_timeout(600)


async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={"width": 412, "height": 915}, locale="cs-CZ",
                                        user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
                                                   "(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 PPTestBot")
        # Zablokuj Firebase (SDK i databázi/přihlášení) – bot nesmí nic zapsat do hry
        async def block(route):
            await route.abort()
        for pat in ["**/firebasejs/**", "**/*firebasedatabase.app/**", "**/*firebaseio.com/**",
                    "**/identitytoolkit.googleapis.com/**", "**/securetoken.googleapis.com/**"]:
            await ctx.route(pat, block)
        page = await ctx.new_page()
        where = {"v": "start"}
        attach(page, lambda: where["v"])

        # --- 1) Web (CZ + EN) ---
        for path, name in [("/", "web-cz"), ("/en/", "web-en"), ("/soukromi/", "soukromi"), ("/smazani-uctu/", "smazani-uctu")]:
            where["v"] = name
            t = time.time()
            try:
                r = await page.goto(BASE + path, wait_until="domcontentloaded", timeout=45000)
                await page.wait_for_timeout(2500)
                ok = r is not None and r.status < 400
                log(f"Stránka {path}", ok, f"HTTP {r.status if r else '?'}, {time.time()-t:.1f}s")
                if name.startswith("web"):
                    await shot(page, name)
            except Exception as e:
                log(f"Stránka {path}", False, str(e)[:150])

        # --- 2) Hra: tvorba postavy ---
        where["v"] = "hra-start"
        t = time.time()
        await page.goto(BASE + "/hra/", wait_until="domcontentloaded", timeout=60000)
        try:
            await page.wait_for_function("typeof state !== 'undefined' && typeof confirmCharacter === 'function'", timeout=45000)
            log("Hra se načetla", True, f"{time.time()-t:.1f}s")
        except Exception as e:
            log("Hra se načetla", False, str(e)[:150])
            await shot(page, "hra-nenacetla")
            return await finish(browser)
        await page.wait_for_timeout(4000)
        await shot(page, "hra-uvod")

        already = await page.evaluate("!!(state && state.confirmed)")
        if not already:
            where["v"] = "tvorba-postavy"
            nick = f"TestBot{random.randint(1000, 9999)}"
            try:
                await page.evaluate(f"state.char.name = '{nick}'")
                await page.click("[onclick=\"ccPickGender('male')\"]", timeout=8000)
                await page.click("[onclick=\"ccPickClass('survivor')\"]", timeout=8000)
                await page.click("[onclick=\"ccRollAttrs(false)\"]", timeout=8000)
                await page.wait_for_timeout(1500)
                # rozdej zbylé body
                for _ in range(40):
                    pts = await page.evaluate("state.char.points || 0")
                    if pts <= 0:
                        break
                    await page.evaluate("changeAttr('str', 1)")
                await shot(page, "tvorba-postavy")
                await page.click("[onclick=\"confirmCharacter()\"]", timeout=8000)
                await page.wait_for_function("state && state.confirmed", timeout=30000)
                log("Vytvoření postavy", True, nick)
            except Exception as e:
                log("Vytvoření postavy", False, str(e)[:150])
                await shot(page, "tvorba-chyba")
                return await finish(browser)
        await page.wait_for_timeout(3000)
        await shot(page, "po-vstupu")
        await close_modals(page)

        # --- 3) Záložky ---
        for tab, label in TABS:
            where["v"] = f"zalozka-{tab}"
            before = len(problems)
            try:
                await page.evaluate(f"switchTab('{tab}')")
                await page.wait_for_timeout(2000)
                await close_modals(page)
                txt = await page.evaluate("document.body.innerText.length")
                ok = txt > 200 and len(problems) == before
                log(f"Záložka {label}", ok, "" if ok else f"nové chyby: {len(problems)-before}, text {txt} zn.")
                await shot(page, f"zalozka-{tab}")
            except Exception as e:
                log(f"Záložka {label}", False, str(e)[:150])

        # --- 4) Přihlašovací okno (jen otevřít, nic nevyplňovat) ---
        where["v"] = "prihlaseni"
        try:
            await page.evaluate("showAuthModal()")
            await page.wait_for_timeout(1500)
            has_google = await page.evaluate("document.body.innerHTML.includes('doGoogleLogin()')")
            log("Okno přihlášení (tlačítko Google)", has_google)
            await shot(page, "prihlaseni")
            await close_modals(page)
        except Exception as e:
            log("Okno přihlášení", False, str(e)[:150])

        return await finish(browser)


async def finish(browser):
    await browser.close()
    fails = [r for r in results if not r[1]]
    uniq = list(dict.fromkeys(problems))
    lines = ["# 🤖 TestBot – Poslední Přeživší", "",
             f"Web: {BASE} · {time.strftime('%d.%m.%Y %H:%M UTC', time.gmtime())}", "",
             f"**Výsledek: {'✅ vše OK' if not fails and not uniq else f'⚠️ {len(fails)} neúspěšných kroků, {len(uniq)} chyb'}**", "",
             "| Krok | Stav | Poznámka |", "|---|---|---|"]
    lines += [f"| {s} | {'✅' if ok else '❌'} | {n} |" for s, ok, n in results]
    lines += ["", "## Chyby z konzole a stránky", ""]
    lines += [f"- {x}" for x in uniq[:80]] or ["- žádné"]
    lines += ["", f"Screenshoty: {len(shots)} (v artefaktu testbot-out)"]
    md = "\n".join(lines)
    open(f"{OUT}/report.md", "w", encoding="utf-8").write(md)
    json.dump({"results": results, "problems": uniq}, open(f"{OUT}/report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(md)
    summ = os.environ.get("GITHUB_STEP_SUMMARY")
    if summ:
        open(summ, "a", encoding="utf-8").write(md + "\n")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(run()) or 0)
