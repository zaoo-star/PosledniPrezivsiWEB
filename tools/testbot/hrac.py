"""První kapitola s jedinou postavou. Bot používá jen ovládání hry a čtení stavu."""

SNAPSHOT = """()=>({
    name:state.char.name,level:state.char.level,xp:state.char.totalXP||0,money:state.money,
    place:state.world.currentLocation,energy:state.status.energy,hunger:state.status.hunger,
    thirst:state.status.thirst,wood:state.resources.wood||0,
    food:state.inv.filter(i=>i.id==='food').reduce((n,i)=>n+(i.count??1),0),
    water:state.inv.filter(i=>i.id==='water').reduce((n,i)=>n+(i.count??1),0),
    tools:state.inv.filter(i=>i.id==='pickaxe').length,
    dog:(state.companions||[]).filter(i=>i.id==='dog').length,
    tasks:Object.keys(state.guide?.done||{}),chapters:Object.keys(state.guide?.chaptersDone||{})
})"""


async def player(c):
    p=c.page
    log=c.row["journey"]=[]
    live=c.run.cfg.real_time
    c.row["clock"]="reálný" if live else "zrychlený"
    p.set_default_timeout(14500)

    async def record(title):
        c.step(title)
        values=await p.evaluate(SNAPSHOT)
        log.append(dict(step=title,**values))
        await c.audit()
        return values

    async def touch(selector):
        c.step("Dotyk "+selector)
        el=p.locator(selector).first
        await el.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
        await el.tap()
        await p.wait_for_timeout(300)

    async def wait_for_time(target):
        remaining=await p.evaluate("()=>Math.max(0,("+target+")-Date.now()+1500)")
        if not (0<=remaining<=9*60000):
            raise AssertionError("Neočekávaná délka čekání "+str(remaining))
        c.step(("Čekání" if live else "Posun hodin prohlížeče")+" o "+str(round(remaining/1000))+" s")
        if live:
            await p.wait_for_timeout(remaining)
        else:
            await p.clock.fast_forward(int(remaining))
        await p.wait_for_timeout(1500)

    async def dismiss():
        # Zavři pouze informační okno přes jeho běžné tlačítko.
        close=p.locator('#modal.show button[onclick="closeModal()"]:visible, #modal.show button[onclick="closeModal();"]:visible')
        if await close.count():
            await close.last.tap()
            await p.wait_for_timeout(350)

    await c.check("Čistý profil bez uložené postavy","!state.confirmed")
    await p.wait_for_timeout(1750)
    await touch('button[onclick="editName()"]')
    name="Hrac"+str(c.run.cfg.seed)
    await p.locator('#nameEditInput').fill(name)
    await touch('[onclick="saveName()"]')
    for action in ["ccPickGender('male')","ccPickClass('survivor')","ccRollAttrs(false)"]:
        await touch('[onclick="'+action+'"]')
    await p.wait_for_timeout(1150)
    for _ in range(40):
        if not await p.evaluate("state.char.points>0"):
            break
        await touch('button[onclick^="changeAttr"][onclick$=",1)"]:enabled')
    await c.check("Přiděleny dostupné body","!(state.char.points>0)")
    await touch('[onclick="confirmCharacter()"]')
    await p.wait_for_function("state.confirmed")
    first=await record("Výchozí stav po vytvoření")
    if first["name"]!=name or first["level"]!=1:
        raise AssertionError("Jméno nebo počáteční úroveň se neshoduje")
    await touch('button[onclick*="offerTutorial"]')
    await touch('#modal button[onclick*="guideTick"]')
    await touch('#nav [data-tab="inv"]')
    await touch('[onclick*="chooseStarterTool"][onclick*="pickaxe"]')
    await p.wait_for_function("state.inv.some(i=>i.id==='pickaxe') && state.guide?.done?.open_inv")
    await record("Průvodce a počáteční nástroj")
    await touch('#nav [data-tab="map"]')
    await p.wait_for_timeout(620)
    await touch('#tabMap [onclick*="forest_edge"]:visible')
    await touch('#modal.show [onclick*="Travel"][onclick*="forest_edge"]')
    await c.check("Cesta do lesa začala","state.world.traveling && state.world.travelTo==='forest_edge'")
    await record("Odchod z úkrytu")
    if not live:
        await p.clock.install()
    await wait_for_time("state.world.scheduledEvents.find(e=>e.eventId==='stray_dog').triggerAt")
    await touch('[onclick^="adoptCompanion"]')
    await c.check("Pes se přidal","state.companions.filter(x=>x.id==='dog').length===1")
    await wait_for_time("state.world.travelStart+state.world.travelDuration")
    await p.wait_for_function("!state.world.traveling && state.world.currentLocation==='forest_edge'")
    arrived=await record("Příchod na okraj lesa se psem")
    await dismiss()
    await touch('#tabMap [onclick*="showActionModal"][onclick*="gather"]:visible')
    await touch('#modal.show button[onclick*="startTimedAction"][onclick*="gather"]')
    await p.wait_for_function("state.currentAction?.type==='gather'")
    await wait_for_time("state.currentAction.endTime")
    await p.wait_for_function("!state.currentAction && (state.resources.wood||0)>0")
    gathered=await record("Dřevo získané sběrem")
    if gathered["wood"]<=arrived["wood"]:
        raise AssertionError("Sběr dřeva nepřinesl suroviny")
    await dismiss()
    await touch('#nav [data-tab="inv"]')
    await p.wait_for_timeout(600)
    # Hráč si vybere jídlo či vodu podle většího poklesu potřeb.
    kind="food" if gathered['hunger']<=gathered['thirst'] else "water"
    idx=await p.evaluate("id=>state.inv.findIndex(i=>i.id===id)",kind)
    if idx<0:
        raise AssertionError("Chybí očekávaná zásoba "+kind)
    c.step("Spotřeba jídla" if kind=="food" else "Spotřeba vody")
    await touch(f'.inv2-item[onclick="confirmUseItemByIndex({idx})"]')
    await touch('#modal.show button[onclick*="useItem("][onclick*="'+kind+'"]')
    await p.wait_for_function("state.guide?.done?.eat_drink && state.guide.done.travel")
    await p.wait_for_timeout(950)
    final=await record("Spotřeba zásob a úkoly")
    # Průvodce za první jídlo či pití vrátí jednu vodu.
    verify_consumption(gathered,final,kind)
    if final["xp"]<=first["xp"] or final["money"]<=first["money"]:
        raise AssertionError("Za splněné kroky nepřibyly zkušenosti a peníze")
    missing=set(["open_inv","equip_weapon","travel","explore","eat_drink"])-set(final["tasks"])
    if missing or "1" not in final["chapters"]:
        raise AssertionError("Nedokončená první kapitola · "+str(sorted(missing)))
    if final['energy']<=0 or min(final['hunger'],final['thirst'])<=0:
        raise AssertionError("Hráč vyčerpal zásoby")
    await dismiss()
    c.step("Obnovení hry po první kapitole")
    await p.wait_for_timeout(1200)
    await p.reload(wait_until="domcontentloaded",timeout=30000)
    await p.wait_for_function("typeof state!=='undefined' && state.confirmed")
    await p.wait_for_timeout(1400)
    restored=await record("Postup po načtení")
    for key in ("name","place","dog","tools","wood","money","food","water","level"):
        if restored[key]!=final[key]:
            raise AssertionError(f"Změna po načtení · {key} {final[key]} → {restored[key]}")
    if (not set(final['tasks']).issubset(restored['tasks']) or restored["xp"]<final["xp"]
            or not set(final['chapters']).issubset(restored['chapters'])):
        raise AssertionError("Po načtení zmizel postup nebo zkušenosti")
    c.note("OK",f"První kapitola · {len(final['tasks'])} splněných kroků · XP {first['xp']} → {final['xp']} · peníze {first['money']} → {final['money']}.")


def verify_consumption(before,after,kind):
    # Za první jídlo či pití dává průvodce právě jednu vodu.
    for item in ("food","water"):
        expected=before[item]-int(item==kind)+int(item=="water")
        if after[item]!=expected:
            raise AssertionError(f"Zásoba {item} po spotřebě a odměně · očekáváno {expected}, zůstalo {after[item]}")
