"""Role „souboje“: boje dohrané do konce přes ovládání hry.

Kombinace se generují PÁROVĚ (každá dvojice voleb zbraň + typ boje, typ boje + zásah, zásah + vzhled…
se vyzkouší aspoň jednou). Třídy se střídají dokola, takže každá přijde na řadu několikrát.
Zásahy uprostřed boje: znovunačtení stránky, skrytí aplikace, výměna zbraně, přepnutí vzhledu, menu boje.

Hlídá: černou obrazovku (otevřené okno bez viditelného obsahu), zaseknutý boj, boj, který zmizel,
neobnovený boj po znovunačtení, konec boje bez obrazovky výsledku a výhru bez odměny.
Stav hry (peníze, suroviny, inventář…) navíc kontroluje společný AUDIT po každém kole.
"""
import asyncio
import itertools
import json
import random
import time

CLASSES = ["raider", "berserker", "survivor", "tank", "stalker", "assassin", "medic", "alchemist", "scavenger",
           "hunter", "engineer", "demolitionist", "trader", "nomad", "mutant", "psychic"]
FACTORS = {
    "zbran": ["pesti", "melee", "melee_spec", "pistole", "davka", "luk", "energie", "tezka"],
    "boj": ["normal", "prepadeni", "skupina", "boss", "cesta", "dungeon"],
    "spolecnici": ["0", "1", "2_rucne"],
    "zasah": ["nic", "reload", "skryti", "zbran", "vzhled", "menu"],
    "vzhled": ["novy", "stary"],
}
SIZES = [(390, 844), (360, 800), (844, 390)]
PLAY_LIMIT = 220          # s na samotné hraní; zbytek limitu případu na přípravu a kontrolu konce
STUCK = 30                # s bez jakékoli změny, než se boj označí za zaseknutý


def pairwise(factors, seed=2026):
    """Deterministický párový výběr – stejné názvy případů v každém běhu (nutné pro --replay)."""
    rng = random.Random(seed)
    names = list(factors)
    todo = set()
    for a, b in itertools.combinations(range(len(names)), 2):
        for va in factors[names[a]]:
            for vb in factors[names[b]]:
                todo.add((a, va, b, vb))
    rows = []
    while todo:
        pool = sorted(todo, key=str)
        best, best_n = None, -1
        for _ in range(60):
            a, va, b, vb = rng.choice(pool)
            row = [rng.choice(factors[n]) for n in names]
            row[a], row[b] = va, vb
            n = sum((i, row[i], j, row[j]) in todo for i, j in itertools.combinations(range(len(names)), 2))
            if n > best_n:
                best, best_n = row, n
        for i, j in itertools.combinations(range(len(names)), 2):
            todo.discard((i, best[i], j, best[j]))
        rows.append(dict(zip(names, best)))
    for i, r in enumerate(rows):
        r["trida"] = CLASSES[i % len(CLASSES)]
    return rows


ROWS = pairwise(FACTORS)

# --- JavaScript --------------------------------------------------------------------------------------
SETUP = """r => {
  // třída, zbraň (vždy s municí), pár léčiv, společníci, vzhled boje
  state.char.classId = r.trida;
  // body za level rozdělit jako běžný hráč (připravená postava je má nerozdělené → síla a výdrž z levelu 1)
  const attrs = ['str', 'end', 'agi', 'per'];
  for (let i = 0; i < 400 && (state.char.levelUpPoints || 0) > 0; i++) { try { levelUpAttr(attrs[i % attrs.length]) } catch (e) { break } }
  state.char.hp = state.char.maxHp = Math.max(state.char.maxHp || 0, 900);
  Object.assign(state.status, {hunger: 100, thirst: 100, energy: 100});
  const W = ITEMS.filter(i => i.type === 'weapon');
  const mag = w => typeof weaponHasMagazine === 'function' && weaponHasMagazine(w);
  const pools = {
    melee: W.filter(w => !w.ammoType && !w.special),
    melee_spec: W.filter(w => !w.ammoType && w.special),
    pistole: W.filter(w => w.ammoType && mag(w) && !w.burstFire),
    davka: W.filter(w => w.burstFire),
    luk: W.filter(w => w.ammoType && !mag(w)),
    energie: W.filter(w => ['energy','plasma_burn','chain_lightning','freeze'].includes(w.special) || w.ammoType === 'cell'),
    tezka: W.filter(w => ['fuel','rocket'].includes(w.ammoType) || ['splash','devastation'].includes(w.special)),
  };
  let picked = 'pěsti';
  state.equipped.weapon = null;
  if (r.zbran !== 'pesti') {
    const pool = pools[r.zbran] || [];
    if (!pool.length) throw Error('Žádná zbraň v kategorii ' + r.zbran);
    const d = pool[r.index % pool.length];
    addItemToInventory(JSON.parse(JSON.stringify(d)), 1, true);
    const inv = state.inv.find(i => i.id === d.id);
    try { equipItem(inv.id, 'weapon') } catch (e) {}
    if (state.equipped.weapon?.id !== d.id) state.equipped.weapon = inv;  // požadavky třídy výbavu mohou odmítnout
    if (d.ammoType) { const am = ITEMS.find(i => i.type === 'ammo' && i.ammoType === d.ammoType); if (am) addItemToInventory({...am}, 150, true); }
    picked = d.id + (d.ammoType ? ' (' + d.ammoType + ')' : '') + (d.special ? ' [' + d.special + ']' : '');
  }
  // zbroj na úrovni ~70 % nejlepších kusů každého slotu (bez zbroje končila většina bojů smrtí dřív, než šlo něco otestovat)
  for (const slot of ['armor', 'helmet', 'gloves', 'boots']) {
    const pool = ITEMS.filter(i => i.type === slot && (i.defense || 0) > 0).sort((a, b) => (a.defense || 0) - (b.defense || 0));
    if (!pool.length) continue;
    const d = pool[Math.floor(pool.length * 0.7)];
    addItemToInventory(JSON.parse(JSON.stringify(d)), 1, true);
    const inv = state.inv.find(i => i.id === d.id);
    try { equipItem(inv.id, slot) } catch (e) {}
    if (state.equipped[slot]?.id !== d.id) state.equipped[slot] = inv;
  }
  const heal = ITEMS.find(i => i.type === 'consumable' && i.effect === 'health');
  if (heal) addItemToInventory({...heal}, 3, true);
  window._cachedDamage = null;
  const n = r.spolecnici === '0' ? 0 : r.spolecnici === '1' ? 1 : 2;
  const ids = ['dog','survivor','warrior','scout','medic_npc','crow','cat','engineer_npc','trader_npc'];
  state.companions = [];
  for (let k = 0; k < n; k++) {
    const c = COMPANIONS.find(x => x.id === ids[(r.index + k * 4) % ids.length]); if (!c) continue;
    const o = JSON.parse(JSON.stringify(c)); o.uniqueId = 'tb' + k; o.level = o.level || 3;
    o.hp = o.maxHp = o.maxHp || o.hp || 60; o.active = true; state.companions.push(o);
  }
  state.settings = state.settings || {};
  state.settings.manualCompanions = r.spolecnici === '2_rucne';
  state.settings.oldCombatLook = r.vzhled === 'stary';
  state.world.currentLocation = 'forest_edge';
  state.abyss = {}; state.dungeon = null; state.time.days = 0;
  closeModal(); renderGame(); closeModal();
  return {zbran: picked, spolecnici: state.companions.map(c => c.id)};
}"""

START = {
    "normal": "() => startCombat(ENEMIES.find(e => e.tier === 2 && !e.isBoss) || ENEMIES[3])",
    "prepadeni": "() => startCombat(ENEMIES.find(e => e.id === 'wolf') || ENEMIES[2], true)",
    "skupina": "() => startCombatWithGroup(ENEMIES.filter(e => !e.isBoss && e.tier <= 2).slice(0, 3).map(d => ({...d})), 'normal', true)",
    "boss": "() => startCombat(ENEMIES.find(e => e.isBoss || e.boss))",
    "cesta": "() => startCombatDuringTravel('bandit')",
    "dungeon": """() => { const ids = Object.keys(DUNGEON_FLOORS); const id = ids[(window.__tbIndex || 0) % ids.length];
        state.world.currentLocation = 'old_cellar'; window.isDungeonCombat = true;
        state.dungeon = {active: id, floor: 1, cleared: {}, loot: []}; exploreDungeonFloor(); }""",
}

SNAP = """() => {
  const m = document.getElementById('modal'), c = document.getElementById('modalContent'), cs = window.combatState;
  const shown = !!m && m.classList.contains('show');
  let visible = 0;
  if (shown && c) for (const el of c.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width > 20 && r.height > 10 && r.bottom > 0 && r.top < innerHeight) {
      const st = getComputedStyle(el); if (st.visibility !== 'hidden' && st.opacity !== '0') { if (++visible > 4) break; } } }
  const cur = cs?.selectedUnit;
  const dice = document.getElementById('diceOverlay');
  return {
    shown, visible, cv2: !!document.getElementById('cv2'),
    txt: shown ? (c?.innerText || '').replace(/\\s+/g, ' ').slice(0, 160) : '',
    cs: !!cs, round: cs?.round || 0,
    my: !!(cs && cur && cur.isPlayer && cur.actionsLeft > 0 && !cs._turnLocked && !cs._actionInProgress),
    comp: !!(cs && cur && cur.isCompanion && cs.manualCompanions && cur.actionsLeft > 0 && !cs._turnLocked && !cs._actionInProgress),
    cur: cur ? (cur.name || '?') + ':' + cur.actionsLeft : null,
    progress: cs ? JSON.stringify([cs.round, cs.currentTurnIndex, cs.units.map(u => [u.hp, u.actionsLeft, u.x, u.y, u.alive ? 1 : 0])]) : '',
    dice: !!dice && dice.classList.contains('show'),
    prep: !!document.querySelector('#modal.show [onclick="confirmPreCombatSetup()"]'),
    xp: state.char.totalXP || 0, money: state.money || 0,
  };
}"""

TURN = """() => {
  const cs = window.combatState; if (!cs) return null; const p = cs.selectedUnit; const w = state.equipped?.weapon;
  return {hp: p.hp, maxHp: p.maxHp, mag: p.magazine, hasMag: !!(w && typeof weaponHasMagazine === 'function' && weaponHasMagazine(w)),
          burst: !!w?.burstFire, heal: state.inv.some(i => i.type === 'consumable' && i.effect === 'health'),
          weapons: state.inv.filter(i => i.type === 'weapon').length};
}"""

MOVE = """() => { const cs = window.combatState; if (!cs) return null; const p = cs.selectedUnit;
  const near = u => Math.abs(u.x - p.x) + Math.abs(u.y - p.y);
  const e = cs.units.filter(u => u.team === 'enemy' && u.alive).sort((a, b) => near(a) - near(b))[0];
  const m = (cs.validMoves || []).slice().sort((a, b) => e ? (Math.abs(a.x - e.x) + Math.abs(a.y - e.y)) - (Math.abs(b.x - e.x) + Math.abs(b.y - e.y)) : 0)[0];
  return m ? [m.x, m.y] : null }"""

CELL = """([x, y]) => { const cs = window.combatState, cv = document.getElementById('cv2c');
  if (cv && cs?._cv2G?.center) { const r = cv.getBoundingClientRect(), c = cs._cv2G.center(x, y); return {pt: [r.left + c.x, r.top + c.y]}; }
  return {old: true} }"""

HIDE = """h => { Object.defineProperty(document, 'hidden', {value: h, configurable: true});
  Object.defineProperty(document, 'visibilityState', {value: h ? 'hidden' : 'visible', configurable: true});
  document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event(h ? 'blur' : 'focus')); }"""

OLD = {"Útok": "selectAction('attack')", "Pohyb": "selectAction('move')", "Obrana": "selectAction('defend')",
       "Konec tahu": "selectAction('wait')", "Přebít": "selectAction('reload')", "Zbraň": "selectAction('weapon')"}


# --- ovládání ----------------------------------------------------------------------------------------
async def snap(p):
    return await p.evaluate(SNAP)


async def tap_fresh(c, find, label):
    """Klepnutí, které přežije překreslení okna: při odpojení prvku ho najde znovu (max. 2 pokusy)."""
    for attempt in range(2):
        try:
            loc = await find()
            if loc is None:
                return False
            await loc.tap(force=True, timeout=4000)
            return True
        except Exception as exc:
            if attempt or not any(k in str(exc) for k in ("detached", "Timeout", "not attached", "not visible")):
                raise
            c.step(f"{label} · prvek se překreslil, znovu")
            await c.page.wait_for_timeout(400)
    return False


async def button(c, text):
    """Dotyk tlačítka boje v novém (#cv2) i starém vzhledu. Vrací False, když tlačítko není."""
    p = c.page
    c.step("Dotyk " + text)

    async def find():
        loc = await _button(p, text)
        if loc is None or not await loc.count() or await loc.is_disabled():
            return None
        return loc
    ok = await tap_fresh(c, find, text)
    if ok:
        await p.wait_for_timeout(350)
    return ok


async def _button(p, text):
    if await p.locator('#cv2').count():
        loc = p.locator('#cv2 button:visible').filter(has_text=text).first
    elif text in OLD:
        loc = p.locator(f'#modalContent [onclick="{OLD[text]}"]:visible').first
    else:
        loc = p.locator('#modalContent button:visible').filter(has_text=text).first
    return loc                    # tlačítka v boji blikají (např. Přebít) → tap(force), viditelnost hlídáme sami


async def cell(c, x, y):
    p = c.page
    where = await p.evaluate(CELL, [x, y])
    c.step(f"Dotyk pole {x},{y}")
    if where.get("pt"):
        await p.touchscreen.tap(*where["pt"])
    else:
        loc = p.locator(f'#modalContent [onclick="clickCell({x},{y})"]').first
        if not await loc.count():
            return False
        await loc.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        await loc.tap()
    await p.wait_for_timeout(450)
    return True


async def back(c):
    p = c.page
    loc = p.locator('#modalContent button:visible').filter(has_text="Zpět").first
    if not await loc.count():
        loc = p.locator('#modalContent button:visible').filter(has_text="Zrušit").first
    if await loc.count():
        await loc.tap()
    else:
        await p.evaluate("()=>{ try { renderHeroesCombatUI() } catch (e) {} }")
    await p.wait_for_timeout(400)


async def dice(c):
    p = c.page
    for sel in ('#diceOverlay .dice-opt', '#diceOverlay .dice-go', '#diceOverlay button'):
        loc = p.locator(sel + ':visible').first
        if await loc.count():
            c.step("Kostky · " + sel)
            await loc.tap()
            await p.wait_for_timeout(1100)


async def turn(c, used, rng):
    """Jeden tah hráče: léčení, přebití, dávka, obrana, výměna zbraně, útok, jinak pohyb k nepříteli."""
    p = c.page
    t = await p.evaluate(TURN)
    if not t:
        return
    r = rng.random()
    if t["heal"] and t["hp"] < t["maxHp"] * 0.35 and await button(c, "Item"):
        loc = p.locator('#modalContent button[onclick*="useCombatItem"]:visible').first
        if await loc.count():
            used.add("předmět")
            await loc.tap()
            await p.wait_for_timeout(700)
            return
        await back(c)
    if t["hasMag"] and (t["mag"] or 0) <= 0 and await button(c, "Přebít"):
        used.add("přebití")
        return
    if t["burst"] and r < 0.25 and await button(c, "Dávka"):
        used.add("dávka")
    if r < 0.12 and await button(c, "Obrana"):
        used.add("obrana")
        return
    # na Útok klepni, jen když je někdo v dosahu (jako hráč); jinak hra zaloguje „ŽÁDNÉ CÍLE“
    reach = await p.evaluate("""() => { const cs = window.combatState; if (!cs || typeof calculateValidTargets !== 'function') return 0;
        if (!cs.selectedUnit?.isPlayer || cs._turnLocked || cs._actionInProgress) return 0;   // tah mezitím přešel na společníka
        const keep = cs.validTargets; calculateValidTargets(cs.selectedUnit); const n = (cs.validTargets || []).length; cs.validTargets = keep; return n }""")
    if reach and await button(c, "Útok"):
        targets = await p.evaluate("() => (window.combatState?.validTargets || []).map(u => [u.x, u.y])")
        if targets:
            used.add("útok")
            await cell(c, *targets[rng.randrange(len(targets))])
            return
    if await button(c, "Pohyb"):
        mv = await p.evaluate(MOVE)
        if mv:
            used.add("pohyb")
            await cell(c, *mv)
            # Když hra varuje před vstupem, potvrď jen stejný krok aktivního hráče.
            confirm=await p.evaluate("""([x,y])=>{
                const cs=window.combatState;
                if (!cs?.selectedUnit?.isPlayer || cs.selectedAction!=='move' ||
                    !document.getElementById('cv2c') || typeof cv2Detail!=='function') return false;
                const m=cv2Detail(cs).path?.[0];
                return m?.x===x && m?.y===y && cv2Risk(cs.terrain?.[y]?.[x]) && cv2CanAct(cs);
            }""",mv)
            if confirm:
                used.add("potvrzení nebezpečí")
                await cell(c, *mv)
            return
    if await button(c, "Konec tahu"):
        used.add("konec tahu")


async def wait_restored(c, what):
    p = c.page
    try:
        await p.wait_for_function("() => window.combatState && document.querySelector('#modal.show')", timeout=12000)
    except Exception:
        raise AssertionError("Boj se neobnovil · " + what)
    await p.wait_for_timeout(900)


async def chaos(c, kind, used):
    from scenare import reload_save
    p = c.page
    used.add("zásah:" + kind)
    c.step("Zásah uprostřed boje · " + kind)
    if kind == "reload":
        await p.evaluate("() => { if (window.combatState) state.activeCombat = window.combatState }")
        await reload_save(c)
        await wait_restored(c, "po znovunačtení stránky")
    elif kind == "skryti":
        await p.evaluate(HIDE, True)
        await p.wait_for_timeout(2500)
        await p.evaluate(HIDE, False)
        await p.wait_for_timeout(1500)
        s = await snap(p)
        if not s["cs"]:
            raise AssertionError("Po návratu do aplikace boj zmizel")
    elif kind == "zbran":
        if await button(c, "Zbraň"):
            await p.wait_for_timeout(500)
            s = await snap(p)
            if s["shown"] and not s["visible"]:
                raise AssertionError("Černá obrazovka při výběru zbraně")
            loc = p.locator('#modalContent button[onclick^="switchCombatWeapon"]:visible:not([disabled])').first
            if await loc.count():
                await loc.tap()
                await p.wait_for_timeout(700)
            else:
                await back(c)
    elif kind == "vzhled":
        await p.evaluate("() => cv2ToggleOldLook()")
        await p.wait_for_timeout(1000)
        await guard(c, await snap(p), "po přepnutí vzhledu")
        await p.evaluate("() => cv2ToggleOldLook()")
        await p.wait_for_timeout(800)
    elif kind == "menu":
        more = p.locator('#cv2 .cv2-more:visible').first
        if await more.count():
            for label in ("Historie boje", "Legenda terénu"):
                await more.tap()
                await p.wait_for_timeout(350)
                item = p.locator('#cv2 .cv2-menu button:visible').filter(has_text=label).first
                if await item.count():
                    await item.tap()
                    await p.wait_for_timeout(600)
                    await guard(c, await snap(p), "menu " + label)
                    await back(c)
            await p.evaluate("() => { try { cv2Menu(false) } catch (e) {} }")


async def guard(c, s, where):
    if s["shown"] and s["visible"] == 0 and not s["dice"]:
        await c.page.wait_for_timeout(800)          # okno se mohlo zrovna překreslovat
        s2 = await snap(c.page)
        if s2["shown"] and s2["visible"] == 0 and not s2["dice"]:
            raise AssertionError(f"Černá obrazovka · {where} · boj={s2['cs']} · cv2={s2['cv2']}")


ENDS = (("PROHRA", "smrt"), ("PÁD DO TEMNOTY", "smrt"), ("ZEMŘEL", "smrt"), ("SMRT", "smrt"),
        ("VÍTĚZSTVÍ", "výhra"), ("KOŘIST", "výhra"), ("KONTROLA MYSLI", "schopnost třídy"), ("VYKLOUZL", "schopnost třídy"))


async def play(c, row, used, rng):
    p = c.page
    t0 = time.monotonic()
    last, changed = None, time.monotonic()
    pending = row["zasah"] != "nic"
    while time.monotonic() - t0 < PLAY_LIMIT:
        s = await snap(p)
        await guard(c, s, f"kolo {s['round']}")
        up = s["txt"].upper()
        if s["dice"]:
            await dice(c)
            continue
        if s["prep"]:
            used.add("rozmístění")
            choose = p.locator('#modal select:visible').first
            if await choose.count():
                await choose.select_option(index=1)
            await c.tap('#modal [onclick="confirmPreCombatSetup()"]')
            await p.wait_for_timeout(1200)
            continue
        hit = next((res for key, res in ENDS if key in up), None)
        if hit:
            if s["cs"]:              # výsledek se ukazuje, ještě když boj technicky běží
                async def cont():
                    loc = p.locator('#modalContent button:visible').filter(has_text="POKRAČOVAT").first
                    return loc if await loc.count() else None
                if await tap_fresh(c, cont, "POKRAČOVAT"):
                    await p.wait_for_timeout(1500)
            return hit
        if not s["cs"]:
            # výsledek může přijít se zpožděním (animace, kořist)
            for _ in range(16):
                await p.wait_for_timeout(500)
                s = await snap(p)
                up = s["txt"].upper()
                if s["cs"] or s["dice"] or any(k in up for k, _ in ENDS):
                    break
            if s["cs"] or s["dice"] or any(k in up for k, _ in ENDS):
                continue
            if not s["shown"]:
                return "útěk" if "útěk" in used else "okno zavřeno"
            if "KOLO" in up:
                raise AssertionError("Okno boje zůstalo, ale boj už neexistuje · " + s["txt"][:90])
            return "konec · " + s["txt"][:40]
        if s["progress"] != last:
            last, changed = s["progress"], time.monotonic()
        elif time.monotonic() - changed > STUCK and not s["my"] and not s["comp"]:
            raise AssertionError(f"Zaseknutý boj · {STUCK} s beze změny · na tahu {s['cur']}")
        if s["my"]:
            if pending:          # zásah hned v prvním tahu hráče – jinak ho smrt v 1. kole přeskočí
                pending = False
                await chaos(c, row["zasah"], used)
                continue
            if row.get("utek") and rng.random() < 0.3 and await button(c, "Útěk"):
                used.add("útěk")
                await p.wait_for_timeout(900)
                continue
            await turn(c, used, rng)
        elif s["comp"]:
            used.add("společník ručně")
            if not await button(c, "AI tah"):
                await p.evaluate("() => { try { letCompanionAI() } catch (e) {} }")
            await p.wait_for_timeout(700)
        else:
            await p.wait_for_timeout(400)
    return None


def routine(row):
    async def run(c):
        from scenare import prepare
        p = c.page
        rng = random.Random(row["index"] * 7919 + 1)
        await prepare(c, "advanced")
        c.step("Nastavení kombinace · " + json.dumps({k: row[k] for k in ("trida", "zbran", "boj", "spolecnici", "zasah", "vzhled")}, ensure_ascii=False))
        info = await p.evaluate(SETUP, row)
        c.row["kombinace"] = dict(row, **info)
        await p.evaluate("i => { window.__tbIndex = i }", row["index"])
        before = await snap(p)
        c.step("Zahájení boje · " + row["boj"])
        await p.evaluate(START[row["boj"]])
        try:
            await p.wait_for_function("""() => window.combatState || document.querySelector('#modal.show [onclick="confirmPreCombatSetup()"]')
                || document.getElementById('diceOverlay')?.classList.contains('show')
                || /KONTROLA MYSLI|VYKLOUZL/i.test(document.getElementById('modalContent')?.innerText || '')""", timeout=9000)
        except Exception:
            raise AssertionError("Boj nezačal · " + row["boj"])
        used = set()
        outcome = await play(c, row, used, rng)
        if outcome is None:
            outcome = f"nedohráno za {PLAY_LIMIT} s (boj postupoval)"   # dlouhý boj není chyba; zaseknutí hlídá STUCK
        await p.wait_for_timeout(900)
        await guard(c, await snap(p), "konec boje")
        # zavřít obrazovku konce a ověřit, že hra jde dál
        for label in ("POKRAČOVAT", "Pokračovat", "OŽIVIT", "Oživit", "Zavřít", "OK"):
            async def end_btn(label=label):
                loc = p.locator('#modalContent button:visible').filter(has_text=label).first
                return loc if await loc.count() else None
            if await end_btn():
                await tap_fresh(c, end_btn, label)
                await p.wait_for_timeout(1300)
                break
        after = await snap(p)
        await guard(c, after, "po zavření konce boje")
        if outcome == "výhra" and after["xp"] <= before["xp"]:
            c.note("PROVĚŘIT", f"Výhra bez přírůstku XP ({before['xp']} → {after['xp']})")
        await c.audit()
        c.row["vysledek"] = outcome
        c.note("OK", f"{row['trida']} · {info['zbran']} · {row['boj']} · {outcome} · akce: {', '.join(sorted(used)) or '–'}")
    return run


def scenarios():
    out = {}
    for i, row in enumerate(ROWS):
        row["index"] = i
        row["utek"] = i % 9 == 4          # občas zkusit i útěk
        out[f"souboj-{i + 1:02d}"] = (routine(row), SIZES[i % len(SIZES)])
    return out
