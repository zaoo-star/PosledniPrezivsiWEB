"""Scénáře pro Poslední přeživší. Každý scénář pracuje v novém prohlížečovém profilu."""
import base64
from functools import partial
from pathlib import Path
import re

from beh import SIZE
from hrac import player

SCREENS = [(320,640),(360,800),SIZE,(430,932),(844,390)]
TABS = ['map','inv','char','craft','base','multiplayer']
WINDOWS = [
    "showAuthModal()", "openShop()", "showBuyDialog('water')", "showHealthStatusUI()",
    "showWeatherInfo()", "showCompanionsInfo()", "showCompanionSynergies()", "openAllQuests()",
    "openSkillTree()", "showMapHelp()", "showAllSkills()", "showInventorySortMenu()",
    "showSettlementHelp()", "showGuideModal()", "showGameHelp()", "showLootFilterSettings()",
    "showFactionHelp()", "showUnvisitedLocations()", "showCraftDetail('craft_rope')", "showDungeonUI()"
]

SETUP = """kind => {
  window.__tbXP=level=>Array.from({length:level-1},(_,i)=>
      Math.floor(GAME_CONSTANTS.BASE_XP_REQUIREMENT*GAME_CONSTANTS.XP_MULTIPLIER**i))
      .reduce((a,b)=>a+b,0);
  Object.assign(state.char,{name:'TestBot',gender:'male',classId:'raider'});
  Object.assign(state,{confirmed:true, starterToolChosen:true, money:3000, base:['market']});
  state.inv=['gas_mask','leather_armor','food'].map(id=>{
    const item=ITEMS.find(i=>i.id===id);
    if (!item) throw Error('Neznámý předmět '+id);
    return {...item};
  });
  state.resources.cloth=8; state.resources.rope=0;
  Object.assign(state.status,{hunger:47,thirst:42,energy:65});
  if (kind==='advanced') {
    state.firstTravelDone=true;
    state.inv.push(...ITEMS.filter(i=>['hazmat_suit','water'].includes(i.id)).map(i=>({...i})));
    state.char.totalXP=Math.min(GAME_CONSTANTS.MAX_XP,__tbXP(25));
    recalculateLevelFromTotalXP();
    state.money=500000;
    state.world.visitedLocations=WORLD_LOCATIONS.map(l=>l.id);
    for (const k of Object.keys(state.resources)) if(typeof state.resources[k]==='number') state.resources[k]=400;
    state.settlement.settlers=[{type:'farmer',name:'Pavel',level:1,hp:100}];
    state.base=BUILDINGS.slice(0,6).map(b=>b.id);
    if(!state.base.includes('market')) state.base.push('market');
    state.settlement.buildings=BUILDINGS.slice(6).filter(b=>b.id!=='market').map(b=>b.id);
  }
  renderGame(); closeModal();
}"""


async def prepare(c, kind="normal"):
    c.step("Příprava pokročilé postavy" if kind=="advanced" else "Příprava postavy na začátku hry")
    await c.page.evaluate(SETUP,kind)
    await c.page.wait_for_function("document.querySelector('#nav [data-tab]') && state.confirmed")
    await c.page.wait_for_timeout(450)
    await c.page.evaluate("closeModal()")


async def tab(c, key, touch=True):
    c.step("Otevření záložky "+key)
    p=c.page
    await p.evaluate("closeModal()")
    if touch:
        await p.locator('#nav [data-tab="'+key+'"]').first.tap()
    else:
        await p.evaluate("t=>switchTab(t)",key)
    await p.wait_for_function("""t=>state.activeTab===t &&
        !!document.querySelector('#tab'+t[0].toUpperCase()+t.slice(1)+'.active')""",arg=key)
    await p.wait_for_timeout(290)
    await p.evaluate("closeModal()")


async def reload_save(c):
    c.step("Uložení a nové načtení záložky prohlížeče")
    p=c.page
    await p.evaluate("saveGame(true)")
    await p.wait_for_timeout(900)
    await p.reload(wait_until="domcontentloaded",timeout=20000)
    await p.wait_for_function("typeof state!=='undefined' && state.confirmed",polling=150,timeout=24000)
    await p.wait_for_timeout(1800)


async def start(c):
    p=c.page
    await c.check("Čistý profil nemá potvrzenou postavu","!state.confirmed")
    await p.wait_for_timeout(1600)
    await p.evaluate("state.char.name='TestBot791'")
    for action in ["ccPickGender('male')","ccPickClass('survivor')","ccRollAttrs(false)"]:
        await c.tap('[onclick="'+action+'"]')
    await p.wait_for_timeout(950)
    await p.evaluate("""()=>{for(let n=0;n<40 && state.char.points>0;n++) changeAttr('str',1)}""")
    await c.check("Body rozděleny", "!(state.char.points>0)")
    await c.tap('[onclick="confirmCharacter()"]')
    await p.wait_for_function("state.confirmed",timeout=15000)
    await p.wait_for_timeout(2400)
    await p.evaluate("closeModal()")
    await c.check("Jméno a povolání", "state.char.name==='TestBot791' && state.char.classId==='survivor'")
    await reload_save(c)
    await c.check("Jméno a povolání přežijí obnovení", "state.char.name==='TestBot791' && state.char.classId==='survivor'")


async def travel(c, choice):
    await prepare(c)
    ev=c.page.evaluate
    c.step("První cesta z úkrytu na okraj lesa")
    await ev("confirmTravel('forest_edge')")
    await c.check("Cesta trvá tři minuty, pes je naplánován ve 30 %", """()=>{
      const w=state.world,d=w.scheduledEvents.find(e=>e.eventId==='stray_dog');
      return w.traveling && state.map.traveling && w.travelTo==='forest_edge' &&
        w.travelDuration===180000 && d?.triggerAt===w.travelStart+54000;
    }""")
    await ev("checkTravelComplete()")
    await c.check("Hráč předčasně nedorazil","state.world.currentLocation==='shelter' && state.world.traveling")
    if choice=="cancel":
        await ev("closeModal();cancelTravel();checkTravelComplete()")
        await c.check("Zrušení vyčistí cíl i čekající události",
                      "!state.world.traveling && !state.map.traveling && !state.world.travelTo && !state.world.scheduledEvents.length && state.world.currentLocation==='shelter'")
        return
    c.step("Posun termínu setkání se psem")
    await ev("""()=>{closeModal();state.world.scheduledEvents.find(e=>e.eventId==='stray_dog').triggerAt=Date.now()-1;checkScheduledEvents()}""")
    if choice=="reject":
        await c.tap('[onclick^="confirmLeaveCompanion"]')
        await c.tap('[onclick^="leaveCompanionForever"]')
        await c.check("Pes zůstal mimo tým a odmítnutí se zapsalo",
                      "state.rejectedCompanions?.includes('dog') && !state.companions?.some(x=>x.id==='dog')")
        return
    if choice=="later":
        await c.tap('[onclick^="postponeCompanionEvent"]')
        await c.check("Odložení není trvalé odmítnutí",
                      "!state.rejectedCompanions?.includes('dog') && !state.companions?.some(x=>x.id==='dog') && !state.world.scheduledEvents.some(e=>e.type==='companion')")
        return
    await c.tap('[onclick^="adoptCompanion"]')
    dog = "state.companions.filter(x=>x.id==='dog').length===1"
    await c.check("Přidán právě jeden pes",dog)
    await ev("closeModal(); checkScheduledEvents(); state.world.travelStart=Date.now()-state.world.travelDuration-100; checkTravelComplete(); checkTravelComplete()")
    await c.check("Dvojí kontrola příjezdu nevytvoří duplicitu",
                  dog+" && !state.world.traveling && !state.map.traveling && state.world.currentLocation==='forest_edge' && state.world.visitedLocations.filter(x=>x==='forest_edge').length===1")
    await reload_save(c)
    await c.check("Pes a cílová lokace zůstanou po načtení",dog+" && state.world.currentLocation==='forest_edge'")


async def supplies(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("openShop();showBuyDialog('water')")
    await c.tap('[onclick="changeBuyAmount(1)"]')
    await c.check("Vybrány dva kusy","window.currentBuyAmount===2 && currentBuyPrice>0")
    # Úkol může současně vyplatit odměnu. Sledujeme proto samostatný pohyb peněz.
    await ev("""()=>{const spend=removeMoney;
       window.debits=[];window.want=currentBuyPrice*2;
       removeMoney=function(...args){const old=getMoney(),r=spend.apply(this,args);debits.push([args[0],old-getMoney()]);return r};
       window.waterCount=()=>state.inv.filter(i=>i.id==='water').reduce((n,i)=>n+(i.count??1),0);
    }""")
    await c.tap('button[onclick^="buyItem(window.currentBuyItem"]')
    await c.check("Jediná platba ve správné výši za dva kusy",
                  "debits.length===1 && debits[0].every(v=>v===want) && waterCount()===2")
    await ev("closeModal();useItem('food');closeModal();useItem('water')")
    await c.check("Jídlo a pití doplní potřeby a ubude přesně jeden kus",
                  "state.status.hunger>65 && state.status.thirst>70 && waterCount()===1 && !state.inv.some(i=>i.id==='food')")
    await reload_save(c)
    await c.check("Spotřebované předměty se nevrátí po obnovení",
                  "!state.inv.some(i=>i.id==='food') && state.inv.filter(i=>i.id==='water').reduce((n,i)=>n+(i.count??1),0)===1")


async def poor(c):
    await prepare(c)
    await c.page.evaluate("state.money=0;buyItem('water',2);buyItem('water',2)")
    await c.check("Opakovaný nákup bez peněz neprojde", "getMoney()===0 && !state.inv.some(i=>i.id==='water')")


async def craft(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("state.resources.cloth=0;craftItem('craft_rope')")
    await c.check("Výroba bez materiálu nic nepřidá","state.resources.cloth===0 && state.resources.rope===0")
    await ev("closeModal();state.resources.cloth=8;craftItem('craft_rope',2)")
    await c.check("Dvojitá výroba spotřebuje 8 látek a přidá 6 lan","state.resources.cloth===0 && state.resources.rope===6")
    await ev("closeModal();craftItem('craft_rope')")
    await c.check("Další pokus bez látek nic nezdvojí","state.resources.cloth===0 && state.resources.rope===6")


async def craft_materials(c):
    """Inventář, suroviny a sklad se musí při odečtu shodovat s náhledem receptu."""
    await prepare(c)
    await c.page.evaluate("""()=>{
        state.base.push('workshop');
        state.char.attrs.int=5;
    }""")
    for bag,stock,base in [(0,2,0),(0,0,2),(1,1,0),(1,0,1),(0,1,1),(3,2,4),(0,0,1)]:
        c.step(f"Zlatý amulet · v batohu {bag}, v surovinách {stock}, ve skladu {base}")
        result=await c.page.evaluate("""([bag,stock,base])=>{
            closeModal();
            state.inv=state.inv.filter(i=>i.id!=='gold' && i.id!=='golden_amulet');
            if (bag) state.inv.push({...ITEMS.find(i=>i.id==='gold'),count:bag});
            Object.assign(state.resources,{gold:stock,electronics:2,leather:1});
            Object.assign(state.settlement.resources,{gold:base,electronics:0,leather:0});
            const available=getTotalResource('gold');
            craftItem('golden_amulet');
            const balances=[state.inv.filter(i=>i.id==='gold').reduce((n,i)=>n+(i.count||1),0),
                            state.resources.gold,state.settlement.resources.gold];
            return [available,...balances,state.resources.electronics,state.resources.leather,
                    state.inv.filter(i=>i.id==='golden_amulet').length];
        }""",[bag,stock,base])
        available=bag+stock+base
        if available<2:
            expected=[available,bag,stock,base,2,1,0]
        else:
            expected=[available,max(0,bag-2),max(0,stock-max(0,2-bag)),
                      base-max(0,2-bag-stock),0,0,1]
        if result!=expected:
            c.note('CHYBA',f"{c.last} · výsledek {result}, očekáváno {expected}")
    await c.page.evaluate("closeModal()")


async def equipment(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("""state.char.totalXP=__tbXP(5);recalculateLevelFromTotalXP();switchTab('inv');
         equipItem('leather_armor','armor');closeModal();equipItem('gas_mask','helmet');closeModal()""")
    worn = "state.equipped.armor?.id==='leather_armor' && state.equipped.helmet?.id==='gas_mask'"
    await c.check("Oba kusy sedí ve správném slotu",worn)
    if await c.page.locator('.pp-body').count():
        await c.page.wait_for_function("document.querySelector('.pp-body canvas')?.getAttribute('aria-label')")
        await c.tap(".pp-body")
        await c.tap(".pp-zoom button")
    await reload_save(c)
    await c.check("Oblečení se načetlo",worn)
    await ev("closeModal();unequipItem('helmet');unequipItem('helmet')")
    await c.check("Dvojí sejmutí nezduplikuje přilbu",
                  "!state.equipped.helmet && state.equipped.armor?.id==='leather_armor' && state.inv.filter(i=>i.id==='gas_mask').length===1")


async def progress(c):
    await prepare(c)
    ev=c.page.evaluate
    # Při postupu na úroveň se vyplácejí i úspěchy za naspořené peníze.
    # Pro přesné měření hranice začínáme pod první finanční odměnou.
    await ev("state.money=200;state.char.totalXP=0;recalculateLevelFromTotalXP();addXP(__tbXP(2)-1,{raw:true})")
    await c.check("Těsně před první hranicí", "state.char.level===1 && state.char.totalXP===__tbXP(2)-1")
    await ev("addXP(1,{raw:true})")
    await c.check("Přesně na hranici", "state.char.level===2 && state.char.xp===0")
    await ev("addXP(-4,{raw:true})")
    await c.check("Záporné XP se ignorují", "state.char.totalXP===__tbXP(2)")
    await ev("addXP(__tbXP(3)-__tbXP(2),{raw:true})")
    await c.check("Přesně na hranici třetí úrovně","state.char.level===3 && state.char.totalXP===__tbXP(3) && state.char.xp===0")


async def rest(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("state.status.energy=80;startResting()")
    await c.check("Odpočinek má dvacet minut", "state.isResting && state.restEndTime-state.restStartTime===1200000")
    await ev("craftItem('craft_rope')")
    await c.check("Během odpočinku nelze vyrábět","state.resources.rope===0 && state.resources.cloth===8")
    # Tři odečty v jedné úloze. Mezi dokončením a kontrolou neproběhne další tik přežití.
    c.step("Dokončení se započítá pouze jednou, energie nepřeteče")
    values=await ev("""()=>{
        closeModal();state.restEndTime=Date.now()-1;
        const read=()=>[state.status.energy,state.status.hunger,state.status.thirst,state.isResting];
        const before=read();finishResting();const once=read();finishResting();
        return [before,once,read()];
    }""")
    before,once,twice=values
    expected=[min(100,before[0]+30),max(0,before[1]-10),max(0,before[2]-10),False]
    if once!=twice or once!=expected:
        raise AssertionError(f"Stav před odpočinkem a po obou dokončeních · {values}")



async def bulk_storage(c):
    await prepare(c,"advanced")
    p=c.page
    c.step("Prázdný sklad materiálu s odděleným jídlem a vodou")
    await p.evaluate("""() => {
        for (const r of [state.resources,state.settlement.resources]) {
            for (const k in r) if (typeof r[k]==='number') r[k]=0;
        }
        Object.assign(state.resources,{wood:7,cloth:3});
        Object.assign(state.settlement.resources,{food:17,water:11});
        window._storageTab='base';
        showStorageModal();
    }""")
    take='[onclick="transferAllToPlayer()"]'
    store='[onclick="transferAllToSettlement()"]'
    await c.check("Nulový počet materiálů v osadě a dva druhy u hráče",
                  """document.querySelector('#storageTabBase').textContent.includes('(0 sur.')
                  && document.querySelector('#storageTabPlayer').textContent.includes('(2 sur.')""")
    if not await p.locator(take).is_disabled():
        raise AssertionError("Výběr z prázdného skladu zůstal aktivní")
    await c.tap('#storageTabPlayer')
    await c.tap(store)
    await c.check("Uložení všech materiálů",
                  "state.resources.wood===0 && state.resources.cloth===0 && state.settlement.resources.wood===7 && state.settlement.resources.cloth===3")
    if not await p.locator(store).is_disabled():
        raise AssertionError("Uložení z prázdného batohu zůstalo aktivní")
    await c.tap('#storageTabBase')
    await c.tap(take)
    await c.check("Oba materiály se vrátily a jídlo i voda zůstaly v osadě",
                  """state.resources.wood===7 && state.resources.cloth===3
                  && state.settlement.resources.wood===0 && state.settlement.resources.cloth===0
                  && state.settlement.resources.food===17 && state.settlement.resources.water===11""")
    if not await p.locator(take).is_disabled():
        raise AssertionError("Vyprázdněný sklad stále nabízí výběr")
    # Tlačítko Vše u jedné suroviny musí přesunout celý zůstatek i nad 999.
    # Druhou surovinu, jídlo a vodu nesmí změnit.
    for direction,side in [('toSettlement','player'),('toPlayer','base')]:
        c.step("Přesun velké zásoby jednoho materiálu · "+direction)
        await p.evaluate("""side=>{
            state.resources.cloth=side==='player'?1250:17;
            state.settlement.resources.cloth=side==='base'?1250:17;
            window._storageTab=side;
            showStorageModal();
        }""",side)
        buttons=p.locator(f"""#modal.show button[onclick^="transferResource('cloth', '{direction}',"]""")
        await buttons.first.wait_for(state="visible")
        if not await buttons.evaluate_all('''els=>els.length===3&&els.every(el=>{
            const range=document.createRange();range.selectNodeContents(el);
            return range.getClientRects().length===1 && el.scrollWidth<=el.clientWidth+1
                && el.offsetHeight>=40 && el.offsetWidth>=40;
        })'''):
            raise AssertionError("Množství ve skladu se zalamuje nebo je tlačítko příliš malé")
        for label,total in (("+1",1),("+10",11),("Vše",1250)):
            c.step("Dotyk "+label)
            await buttons.filter(has_text=re.compile(r"^\s*"+re.escape(label)+r"\s*$",re.I)).tap()
            await p.wait_for_timeout(160)
            actual=await p.evaluate("[state.resources.cloth,state.settlement.resources.cloth]")
            expected=[1250-total,17+total]
            if side=='base':
                expected.reverse()
            if actual!=expected:
                c.note('CHYBA',f"{label} · {direction} · zůstatky {actual}, očekáváno {expected}")
        await c.check("Ostatní zásoby se nezměnily",
                      """state.resources.wood===7 && state.settlement.resources.wood===0
                      && state.settlement.resources.food===17 && state.settlement.resources.water===11""")


async def storage(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("state.settlement.resources.cloth=0;transferResource('cloth','toSettlement',5)")
    await c.check("Část materiálu se přesunula do osady","state.resources.cloth===3 && state.settlement.resources.cloth===5")
    await ev("closeModal();transferResource('cloth','toPlayer',500)")
    await c.check("Výběr nad zásobu nic nevytvoří","state.resources.cloth===8 && state.settlement.resources.cloth===0")
    await ev("closeModal();state.world.currentLocation='forest_edge';transferResource('cloth','toSettlement',4)")
    await c.check("Mimo osadu nejde ukládat","state.resources.cloth===8 && state.settlement.resources.cloth===0")


async def windows_race(c):
    await prepare(c)
    ev=c.page.evaluate
    await ev("""state.pendingModal={title:'Staré okno',message:'test',timestamp:Date.now()};
              checkPendingModal();delete state.pendingModal;showModal('Nové okno','Nová zpráva')""")
    await c.page.wait_for_timeout(850)
    await c.check("Staré okno nepřepíše novou zprávu","document.querySelector('#modal.show #modalContent')?.textContent.includes('Nová zpráva')")
    await ev("closeModal();state.pendingModal={title:'Obnovení',message:'Pokus',timestamp:Date.now()};checkPendingModal()")
    await c.page.wait_for_timeout(850)
    await c.check("Oprávněné obnovení se naopak zobrazí","document.querySelector('#modal.show #modalContent')?.textContent.includes('Pokus')")


    await ev("""closeModal();state.pendingModal={title:'Původní',message:'Starší',timestamp:Date.now()};
              checkPendingModal(); showModal('Zpráva','Ponechat otevřené')""")
    await c.page.wait_for_timeout(750)
    await c.check("Nedokončený časovač nepřepíše otevřené okno",
                  "document.querySelector('#modal.show #modalContent')?.textContent.includes('Ponechat otevřené')")
    await ev("""closeModal();state.pendingModal={title:'Původní',message:'Starší',timestamp:Date.now()};
              checkPendingModal();state.activeCombat={active:true}""")
    await c.page.wait_for_timeout(750)
    await c.check("Začínající boj má přednost před obnovou okna",
                  "!document.querySelector('#modal.show') && !state.pendingModal")


async def dungeon_rewards(c):
    """Při odchodu ověř skutečný obsah batohu včetně staršího formátu kořisti."""
    await prepare(c)
    c.step("Odměny při odchodu z podzemí")
    await c.page.evaluate("""() => {
        state.dungeon={active:'chemical_plant',floor:1,cleared:{},newlyCleared:0,
          loot:['antidote','stimpack','stimpak',{type:'item',id:'antidote',count:2}]};
        exitDungeon();
    }""")
    await c.check("V batohu jsou tři antidota",
                  "state.inv.filter(i=>i.id==='antidote').reduce((n,i)=>n+(i.count||1),0)===3")
    await c.check("V batohu jsou dva stimpaky",
                  "state.inv.filter(i=>i.id==='stimpack').reduce((n,i)=>n+(i.count||1),0)===2")
    await c.check("Kořist nelze vyplatit dvakrát","!state.dungeon?.loot?.length")


async def enter_combat(c):
    p=c.page
    c.step("Příprava a otevření bojiště")
    await p.wait_for_function("document.querySelector('#modal.show select,#modal.show #cv2c')",timeout=9500)
    choose=p.locator('#modal select:visible').first
    if await choose.count():
        await choose.select_option(index=1)
        await p.locator('#modal button:visible').filter(has_text='Do boje').first.tap()
    await p.wait_for_function("window.combatState?.units?.length && document.querySelector('#modal.show #cv2c')",timeout=12000)
    await p.wait_for_timeout(2200)
    await c.check("Na bojišti je hráč a protivník",
                  "combatState.units.some(u=>u.isPlayer) && combatState.units.some(u=>u.team==='enemy')")


async def abyss(c):
    await prepare(c)
    await c.page.evaluate("""state.pendingModal={title:'Staré okno',message:'test',timestamp:Date.now()};
              checkPendingModal();state.abyss={inProgress:true,currentFloor:5,activeModifiers:[],loot:[]};startAbyssCombat()""")
    await enter_combat(c)
    await c.check("Páté patro obsahuje bosse","combatState.units.some(u=>u.isBoss || u.enemyId?.startsWith('abyss_boss_'))")
    await reload_save(c)
    await c.page.wait_for_function("window.combatState && document.querySelector('#modal.show #cv2c')",timeout=9500)
    await c.check("Po obnovení probíhá boj na stejném patře",
                  "state.abyss?.currentFloor===5 && combatState.units.some(u=>u.isPlayer) && combatState.units.some(u=>u.team==='enemy')")
    await c.check("Obnovený boj zachová výpravu bez předčasného odpočtu",
                  "state.abyss.inProgress && window.isAbyssCombat && combatState.combatType==='abyss' && !state.abyss.lastRunEnd")


async def first_shot(c,weapon="pistol",amount=1,kill=False,silver=False):
    await prepare(c)
    p=c.page
    c.step("První rána, kontrola stavu před začátkem iniciativy")
    await p.evaluate("""([id,kill])=>{
        state.world.currentLocation='forest_edge';
        state.diceHelpSeen=1;
        state.companions=[{id:'dog',uniqueId:'dog',name:'Pes',hp:50,maxHp:50,level:1,damage:3,defense:1,inCombat:true}];
        const w=state.equipped.weapon={...ITEMS.find(i=>i.id===id)};
        state.inv.push(w);
        window.__openingChecks=[];
        const opening=PPLes.opening;
        PPLes.opening=cs=>{
            const t=cs.units.find(a=>a.team==='enemy'),u=cs.units.find(a=>a.isPlayer);
            const hp=t.hp=kill?1:1000;
            cs.combatModifier=null;
            const ap=u.actionsLeft;
            const ended=opening(cs);
            __openingChecks.push({hit:t.hp<hp,ap:u.actionsLeft,unchanged:ap===u.actionsLeft,ended,
                left:getAmmoCount(w.ammoType)+(u.magazine||0),ally:cs.units.some(a=>a.isCompanion),
                log:cs.log.filter(line=>line.startsWith('První výstřel')).length});
            return ended;
        };
        show3DExploration();
    }""",[weapon,kill])
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        const E=_explore3D;
        E.enemies.slice(1).forEach(e=>e.alive=false);
        Object.assign(E.enemies[0],{enemyId:'rat',name:'Krysa'});
        window.__oldCount=E.lootRemaining;
        ve2Status();ve2Kick();
    }""")
    async def enemy(target=None):
        if target is None:
            await c.tap('.ve2-radar')
        else:
            # Nastavit kontrolní bod a otevřít plán ve stejném snímku, než se pohne hlídka.
            await p.evaluate("cell=>{_explore3D.enemies[0].cell=cell;ve2Map()}",target)
        xy=await p.evaluate("""()=>{
            const E=_explore3D,b=document.querySelector('#ve2big').getBoundingClientRect(),q=E.enemies[0].cell;
            return [b.x+(17+(q.x+.5*(q.y&1))*386/39)*b.width/420,b.y+(17+q.y*306/56)*b.height/340];
        }""")
        await p.touchscreen.tap(*xy)
        await p.wait_for_selector('#lesFire')
    await enemy()
    await c.check("Výbava v inventáři se nepočítá jako munice",
        "document.getElementById('lesFire').disabled && document.querySelector('#ve2choice').innerText.includes('Chybí munice')")
    await p.evaluate("document.getElementById('lesFire').click()")
    await c.tap('#lesCancel')
    await p.evaluate("""([n,silver])=>{
        const w=state.equipped.weapon;
        if(silver){
            state.inv.push({id:'silver_bullet',type:'ammo',ammoType:'9mm',name:'Stříbrné náboje',count:n});
            state.useSilverAmmo=true;
        }else addAmmo(w.ammoType,n);
    }""",[amount,silver])
    await c.check("Přes stěnu domu se nestřílí","PPLes.aim(_explore3D,{cell:{x:5,y:10},alive:true}).reason.includes('překážka')")
    if weapon=='rifle':
        await enemy(dict(x=7,y=4))
        await c.check("Cíl je zatím mimo dosah","document.querySelector('#lesApproach').textContent==='Na dosah'")
        await c.tap('#lesApproach')
        await p.wait_for_selector('#lesFire:enabled',timeout=12000)
        await c.check("Na dosah zastaví před bojem a nemine zásoby",
            "_explore3D.ve2.hero.y<16 && !_explore3D.inCombat && getAmmoCount('556')===40")
    else:
        await enemy(dict(x=9,y=10))
    await c.check("Při míření je dostupná jediná rána a hráč ještě není v boji",
        "!document.getElementById('lesFire').disabled && !window.combatState && !__openingChecks.length && !_explore3D.inCombat")
    await p.evaluate("window.__doubleTap=document.getElementById('lesFire')")
    await c.tap('#lesFire')
    await p.evaluate("__doubleTap.click()")
    await p.wait_for_function("__openingChecks.length===1",timeout=12000)
    await c.check("Zásah před iniciativou má správnou cenu a pes již stojí v boji",
        f"__openingChecks.every(r=>r.hit && r.ap===2 && r.unchanged && r.left==={amount-1} && r.ally && r.log===1)")
    if kill:
        await c.check("Poslední protivník nevyvolá další tah","__openingChecks[0].ended===true")
        for _ in range(14):
            if await p.locator('#ve2c:visible').count():
                break
            nxt=p.locator('#modalContent button:visible').filter(has_text="Pokračovat").first
            if await nxt.count():
                await nxt.tap()
            await p.wait_for_timeout(650)
        await c.check("Okamžitá výhra vrací nevyužitou munici a jedny ostatky",
            f"""!!document.querySelector('#ve2c')&&!window.combatState&&_explore3D.lootRemaining===__oldCount+1&&
            _explore3D.killedEnemies.length===1&&!_explore3D.enemies[0].alive&&_explore3D.lootItems.at(-1).kind==='Ostatky'
            &&getAmmoCount(state.equipped.weapon.ammoType)==={amount-1}&&__openingChecks.length===1""")
    else:
        await c.check("Po odstartování nelze první výstřel opakovat",
            "!PPLes.opening(combatState)&&!__openingChecks[0].ended&&_explore3D.enemies[0].opened")
        await p.evaluate("endCombat();closeModal()")
        await p.wait_for_function("!!document.querySelector('#modal.show #ve2c')&&!window.combatState")
        await c.check("Při návratu bez vítězství nemizí příšera, opakování je zablokované",
            "_explore3D.enemies[0].alive && _explore3D.lootRemaining===__oldCount && PPLes.aim(_explore3D,_explore3D.enemies[0]).reason.includes('už není')")
    if silver:
        await c.check("Zbytek speciálních zásob si zachoval typ",
            "state.inv.find(i=>i.id==='silver_bullet')?.count===4 && !state.inv.some(i=>i.id==='ammo_9mm')")
    await c.audit()


async def clothes(c):
    await prepare(c)
    p=c.page
    await p.evaluate("""()=>{
        state.world.currentLocation='forest_edge';
        window.__rendered=new Set();
        const old=PPSatna.draw;
        PPSatna.draw=function(...args){
            const ok=old(...args);
            if(ok)__rendered.add(PPSatna.outfit().signature);
            return ok;
        };
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les&&__rendered.size")
    await p.evaluate("window.__level=_explore3D")
    for gender,ids,cut,head in [
        ('female',['hazmat_suit','gas_mask','rad_gloves','winter_boots','rifle'],'oblek',6),
        ('male',['leather_armor','cap','hiking_boots','work_gloves','bow'],'kuze',2),
        ('female',['armor_heavy','helmet_basic','pistol'],'plat',4),
        ('male',['vest','motorcycle_helmet','combat_gloves','knife'],'vesta',7),
        ('female',[],'kosile',1),('male',['power_armor'],'plat',9)]:
        await c.tap('[onclick="ve2Inventory()"]')
        await p.evaluate("""([gender,ids])=>{
            state.char.gender=gender;
            const kit=state.equipped={};
            for(const id of ids){
                const item=ITEMS.find(o=>o.id===id);
                kit[item.type==='power_armor'?'powerArmor':item.type]={...item};
            }
        }""",[gender,ids])
        await c.tap('#fxBackBar button')
        await p.wait_for_function("""()=>{
            const k=PPSatna.outfit();
            return __rendered.has(k.signature)&&(!k.item||k.icon?.naturalWidth>0);
        }""")
        await c.check("Vykreslená postava včetně všech vrstev · "+gender+" "+cut,
            f"""PPSatna.outfit().cut==='{cut}' && PPSatna.outfit().head==={head} &&
            {ids!r}.every(id=>PPSatna.outfit().signature.split('|').includes(id)) &&
            __level===_explore3D && _explore3D.running && _explore3D.ve2.hero.x===7""")
    await c.check("Převlékání nespustilo další průzkum","checkDailyActionLimit('explore3d','forest_edge',EXPLORE3D_DAILY).remaining===EXPLORE3D_DAILY-1")
    await c.check("Pěsti ani nářadí na blízko nenabízejí první výstřel","""()=>{
        const E=_explore3D;
        if(PPLes.aim(E,E.enemies[0]))return false;
        state.equipped.weapon={...ITEMS.find(i=>i.id==='chainsaw')};
        return PPLes.aim(E,E.enemies[0])===null;
    }""")



async def crossing(c):
    await prepare(c)
    p=c.page
    c.step("Dlouhá cesta na opačnou stranu, sběr v nejvzdálenějším domě a jižní východ")
    await p.evaluate("""()=>{
        state.world.currentLocation='forest_edge';
        window.__fires=0;window.__smoke=0;window.__draws=new Set();
        const original=PPPopel.draw;
        PPPopel.draw=(g,img,prop,t)=>{
            if(prop.fire&&img){__fires++;__draws.add(t)}
            if(prop.smoke&&img)__smoke++;
            original(g,img,prop,t);
        };
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        const E=_explore3D;
        E.enemies.forEach(e=>e.alive=false);
        E.lootItems.forEach(o=>o.locked=false);
        window.__door=E.lootItems[5].cell;
        window.__south=E.les.gates[1];
        ve2Status();ve2Kick();
    }""")
    await p.wait_for_function("__draws.size>=3")
    async def choose(target):
        await c.tap('.ve2-radar')
        xy=await p.evaluate("""p=>{
            const b=document.querySelector('#ve2big').getBoundingClientRect();
            return [b.x+(17+(p.x+(p.y&1)*.5)*386/39)*b.width/420,b.y+(17+p.y*306/56)*b.height/340];
        }""",await p.evaluate(target))
        await p.touchscreen.tap(*xy)
    await choose('__door')
    await c.check("Trasa je delší než původní mapa a v cíli je pátý dům",
                  "_explore3D.ve2.route.length>23 && _explore3D.lootItems[5].kind==='Skříň'")
    await p.wait_for_function("_explore3D.ve2.hero.y>19")
    await c.tap('[onclick="ve2Journal()"]')
    await p.evaluate("window.__pause=_explore3D.ve2.hero")
    await p.wait_for_timeout(650)
    await c.check("Čtení deníku zastaví chůzi","_explore3D.ve2.hero===__pause")
    await c.tap('[onclick="ve2Journal()"]')
    await p.wait_for_function("_explore3D.lootItems[5].collected",timeout=37000)
    await c.check("Vstup do posledního domu a jediná odměna",
        "PPLes.dist(__door,_explore3D.ve2.hero)<=1 && _explore3D.loot.length===1 && _explore3D.ve2.trail.length<=24")
    await choose('__south')
    await p.wait_for_selector('[onclick*="confirm3DExit(false)"]',timeout=20000)
    await c.tap('[onclick*="confirm3DExit(false)"]')
    await p.wait_for_selector('#ve2c')
    await c.check("Pokračování nechává hráče u jižní brány","!PPLes.dist(_explore3D.ve2.hero,__south)&&!_explore3D.exitReached")
    await c.tap('[onclick="ve2ExitBtn()"]')
    await c.tap('[onclick*="confirm3DExit(true)"]')
    await p.wait_for_function("!window._explore3D && document.querySelector('#modal.show #modalContent')?.textContent.includes('Našel jsi východ')")
    await c.audit()



async def aim_at_scenery(c, opening=False):
    """Přímá volba na mapě, cena akce a společný výpočet řetězce."""
    await prepare(c)
    p=c.page
    c.step("Střelba na sudy z průzkumu" if opening else "Zaměření sudu přímo v souboji")
    await p.evaluate("""()=>{
        state.diceHelpSeen=1;
        state.world.currentLocation='forest_edge';
        state.equipped.weapon={...ITEMS.find(i=>i.id==='rifle')};
        addAmmo('556',40);
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""opening=>{
        const E=_explore3D;
        E.enemies.slice(2).forEach(e=>e.alive=false);
        E.enemies.slice(0,2).forEach((a,i)=>{
            const cell={x:8+i,y:13-i};
            Object.assign(a,{enemyId:'raider',name:'Nájezdník',cell});
        });
        E.ve2.hero={x:7,y:17};ve2Kick(600);
        const original=PPLes.opening;
        PPLes.opening=cs=>{
            cs.units.filter(a=>a.team==='enemy').forEach(t=>{t.hp=t.maxHp=400;t.speed=1});
            cs.combatModifier=null;
            return original(cs);
        };
        if(!opening){
            E.running=false;E.inCombat=true;start3DCombat(E.enemies[0]);
        }
    }""",opening)
    if opening:
        await p.wait_for_timeout(500)
        await p.evaluate("""()=>{
            _explore3D.enemies[0].cell={x:8,y:13};
            _explore3D.enemies[1].cell={x:9,y:12};ve2Kick();
        }""")
        xy=await p.evaluate("""()=>{
            const E=_explore3D,r=document.querySelector('#ve2c').getBoundingClientRect();
            const t=PPLes.point(E,{x:8,y:14});return [r.x+t.x,r.y+t.y-16*t.z];
        }""")
        await p.touchscreen.tap(*xy)
        await c.tap('.ok-fire')
        await p.wait_for_function("window.combatState?.les?.damage?.marks.length && _explore3D.enemies[0].opened")
        await c.check("První rána před tahem zranila oba cíle a zaplatila se jednou","""()=>{
            const cs=combatState,u=cs.units.find(a=>a.isPlayer);
            return cs.units.filter(a=>a.team==='enemy'&&a.hp<400).length===2 &&
                !cs.terrain[14][8].blocked && getAmmoCount('556')+u.magazine===39 &&
                cs.log.filter(l=>l.includes('První výstřel')).length===1;
        }""")
        await c.audit()
        return
    await p.wait_for_function("window.combatState?.selectedUnit?.isPlayer&&!combatState._turnLocked&&document.querySelector('#okOpen')")
    await p.evaluate("""()=>{
        const cs=combatState,u=cs.selectedUnit;
        cs.combatModifier=null;
        cs.units.filter(a=>a.team==='enemy').forEach((t,i)=>Object.assign(t,{x:8+i,y:13-i,hp:400,maxHp:400}));
        u.actionsLeft=2;u.x=7;u.y=17;u.confused=0;
        window.__mag=u.magazine;window.__health=u.hp;
        renderHeroesCombatUI();
    }""")
    await p.wait_for_timeout(620)
    async def touch():
        xy=await p.evaluate("""()=>{
            const r=document.querySelector('#cv2c').getBoundingClientRect();
            const a=combatState._cv2G.center(8,14);
            return [r.x+a.x,r.y+a.y-a.cw*.34];
        }""")
        await p.touchscreen.tap(*xy)
    await c.check("Po doznění hlášky lze klepnout na Okolí", """()=>{
        const b=document.querySelector('#okOpen'),r=b.getBoundingClientRect();
        showNotification('Příběh', 'Nová zpráva');
        const n=document.querySelector('#notificationContainer').lastElementChild;
        try{
            const x=r.left+r.width/2,y=r.top+r.height/2;
            Object.assign(n.style,{position:'fixed',width:'120px',left:(x-86)+'px',top:(y-18)+'px'});
            n.getAnimations().forEach(a=>a.finish());
            return b.contains(document.elementFromPoint(x,y));
        }finally{n.remove()}
    }""")
    await c.tap('#okOpen')
    await touch()
    await c.check("Náhled předpověděl dva cíle","document.querySelector('.ok-data').innerText.includes('nepřátelé 2')")
    await c.tap('.ok-off')
    await c.check("Zrušení nespotřebovalo akci ani náboj","""()=>{
        const cs=combatState,u=cs.selectedUnit;
        return cs.terrain[14][8].blocked && u.actionsLeft===2 && u.magazine===__mag;
    }""")
    await touch()
    await p.evaluate("""()=>{
        const b=document.querySelector('.ok-fire'),miss=manualMissChance;
        try{manualMissChance=()=>0;b.click();b.click()}finally{manualMissChance=miss}
    }""")
    await c.check("Dvojí potvrzení odečetlo jedinou akci, škoda klesá se vzdáleností","""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer);
        const [a,b]=cs.units.filter(t=>t.team==='enemy');
        return !cs.terrain[14][8].blocked&&u.actionsLeft===1&&u.magazine===__mag-1&&
            u.hp===__health && a.hp<b.hp&&b.hp<400&&cs.les.damage.marks.length===1;
    }""")
    await c.check("Řetěz tří sudů započítá nejsilnější zásah, zachová cíl scénáře a ochrání postavu za zdí","""()=>{
        const t=Array.from({length:7},()=>Array.from({length:8},()=>({type:'empty'})));
        for(let x=2;x<=4;x++)t[3][x]={type:'barrel',explode:true};
        t[2][4]={type:'wall',blocked:true,indestructible:true};
        t[3][5]={type:'barrel',explode:true,objective:true};
        const units=[[4,4],[4,1],[1,3],[6,3]].map(([x,y])=>({x,y,hp:100,alive:true}));
        const cs={units,terrain:t,log:[]},f=PPSkody.fieldFor(cs),o=f.targets[0];
        // Při jediném dílu zdi ještě levý sud zasáhne cíl šikmo za rohem.
        if(!PPSkody.plan(cs,f,o).hits.some(h=>h.u===units[1]&&h.amount===18))return false;
        t[2][3]={...t[2][4]};
        const plan=PPSkody.plan(cs,f,o);
        if(plan.total!==3||!t[3][2].explode||plan.hits.length!==3)return false;
        PPSkody.impact(cs,f,o,plan,null);
        const once=units.map(u=>u.hp).join(',');
        PPSkody.blast(cs,o,1);
        return once==='64,100,64,82' && once===units.map(u=>u.hp).join(',')&&t[3][5].objective&&t[2][4].blocked;
    }""")
    await c.audit()



async def collapse(c):
    await prepare(c)
    p=c.page
    c.step("Minutí před prvním tahem, sudy a okolní kryt")
    await p.evaluate("""()=>{
        state.diceHelpSeen=1;
        state.world.currentLocation='forest_edge';
        state.equipped.weapon={...ITEMS.find(i=>i.id==='rifle')};
        addAmmo('556',40);
        window.__counts={actor:0,animated:0};
        const draw=PPTvorove.combat;
        PPTvorove.combat=function(...a){
            const ready=draw(...a);
            if(ready){__counts.actor++;if(a[5].moving)__counts.animated++;}
            return ready;
        };
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        const E=_explore3D;
        E.enemies.slice(1).forEach(e=>e.alive=false);
        const a=E.enemies[0];
        Object.assign(a,{enemyId:'rat',name:'Krysa',cell:{x:7,y:15}});
        const open=PPLes.opening;
        PPLes.opening=cs=>{
            const t=cs.units.find(a=>a.team==='enemy'),u=cs.units.find(a=>a.isPlayer);
            t.hp=t.maxHp=1000;
            cs.combatModifier=null;
            window.__before=cs.terrain[14][8].blocked && PPLes.cover(cs,t,{x:8,y:13});
            const miss=manualMissChance;
            try{
                manualMissChance=()=>1;
                return open(cs);
            }finally{
                manualMissChance=miss;
                window.__after=t.hp<1000&&t.hp>=964&&cs.log.some(l=>l.includes("Výbuch •"))&&!cs.terrain[14][8].blocked&&!PPLes.cover(cs,t,{x:8,y:13});
            }
        };
        ve2Kick();
    }""")
    xy=await p.evaluate("""()=>{
        const E=_explore3D,b=document.querySelector('#ve2c').getBoundingClientRect(),t=PPLes.point(E,E.enemies[0].cell);
        return [b.x+t.x,b.y+t.y-20*t.z];
    }""")
    await p.touchscreen.tap(*xy)
    await c.tap('#lesFire')
    await p.wait_for_function("window.combatState?.les && _explore3D.enemies[0].opened && __counts.actor>0")
    await c.check("Minutá střela spustila výbuch sudů, který poranil krysu a zrušil kryt",
        """__before && __after && combatState.les.damage.marks.some(a=>a.x===8&&a.y===14)
         && _explore3D.les.damage===combatState.les.damage""")
    await p.wait_for_function("combatState.selectedUnit?.isPlayer&&!combatState._turnLocked")
    await c.check("Kouř odkloní i útok protivníka určený typem výbavy bez příznaku střelce", """()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),foe=cs.units.find(a=>a.team==='enemy');
        const t={...foe,isRanged:false,weapon:'Pistole',smokeBlind:1,x:7,y:13};
        const original=PPSkody.miss,hp=u.hp;
        let missed=0;
        try{
            PPSkody.miss=(owner,a,b,ranged)=>{if(owner===cs&&a===t&&b===u&&ranged)missed++;};
            performCombatAttack(t,u);
        }finally{PPSkody.miss=original;}
        return missed===1&&u.hp===hp;
    }""")
    await c.check("Na malém bojišti se kryt rozpadne až po druhé ráně a zvláštní terén zůstane", """()=>{
        const terrain=Array.from({length:5},()=>Array.from({length:5},()=>({type:'empty'})));
        terrain[2][3]={type:'wall',blocked:true};
        terrain[2][4]={type:'wall',blocked:true,indestructible:true};
        const cs={terrain,units:[],log:[]},a={x:0,y:2},t={x:2,y:2};
        PPSkody.miss(cs,a,t,true);
        const first=terrain[2][3].blocked&&terrain[2][3].chipped;
        PPSkody.miss(cs,a,t,true);PPSkody.blast(cs,t);
        return first&&!terrain[2][3].blocked&&terrain[2][3].debris===16&&terrain[2][4].blocked;
    }""")
    c.step("Výbuch vedle vraku, kontrola vícepolíčkových kolizí a stěn domku")
    await c.check("Selhání nic nezničí, úspěšný hod uvolní i okraj vraku a správně odečte položky", """async()=>{
        const cs=combatState,t=cs.units.find(a=>a.team==='enemy'),u=cs.selectedUnit;
        const before=cs.terrain[15][9].blocked&&cs.terrain[16][10].blocked;
        const item={id:'grenade',name:'Granát',count:2};
        const roll=diceRoll,random=Math.random,orig=state.char.classId,ap=u.actionsLeft;
        state.inv=state.inv.filter(i=>i.id!=='grenade');state.inv.push(item);
        try{
            state.char.classId='survivor';
            u.actionsLeft=3;
            const prev=JSON.stringify(cs.les.damage);
            diceRoll=async()=>({fumble:true,success:false,d:1});
            await throwGrenade(item.id);
            if(item.count!==1||prev!==JSON.stringify(cs.les.damage)||u.actionsLeft!==2)return false;
            diceRoll=async()=>({success:true,d:15});
            Math.random=()=>.51;
            await throwGrenade(item.id);
            if(state.inv.includes(item)||u.actionsLeft!==1||t.hp>=1000)return false;
        }finally{
            diceRoll=roll;Math.random=random;state.char.classId=orig;u.actionsLeft=ap;
        }
        const hp=cs.units.map(u=>u.hp).join(','),once=JSON.stringify(cs.les.damage);
        return before&&!PPSkody.blast(cs,t)&&once===JSON.stringify(cs.les.damage)
            &&hp===cs.units.map(u=>u.hp).join(',')&&[[9,15],[9,16],[9,14],[10,16]].every(([x,y])=>!cs.terrain[y][x].blocked);
    }""")
    await c.check("Výbuch v interiéru neotevřel obvodové stěny ani nezničil skříň", """()=>{
        const cs=combatState;
        const wall=()=>cs.terrain.slice(8,13).flatMap(r=>r.slice(3,8).map(t=>!!t.blocked)).join(',');
        const before=wall(),loot=JSON.stringify(cs.les.loot);
        PPSkody.blast(cs,{x:5,y:10},1);
        return before.includes('true')&&wall()===before&&JSON.stringify(cs.les.loot)===loot;
    }""")
    await p.wait_for_timeout(650)
    await reload_save(c)
    await p.wait_for_function("window.combatState?.les && document.querySelector('#cv2c') && window._explore3D?.les")
    await c.check("Obnovený boj ponechal trosky, uvolněnou cestu i jednu odečtenou ránu", """()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer);
        const o=PPLes.scenery(cs).targets;
        return o.some(a=>a.i===7&&a.gone)&&o.some(a=>a.i===6&&a.gone)
            &&!cs.terrain[16][10].blocked&&cs.les.damage.marks.length===3&&getAmmoCount('556')+u.magazine===39;
    }""")
    await p.evaluate("endCombat();closeModal()")
    await p.wait_for_function("!!document.querySelector('#modal.show #ve2c') && !window.combatState")
    await c.check("Výprava používá po návratu stejnou zničenou překážku",
        "_explore3D.les.damage.marks.length===3 && PPLes.scenery(_explore3D).targets.some(a=>a.i===7&&a.gone)")
    await c.audit()


async def actor_atlas(c):
    await prepare(c)
    p=c.page
    c.step("Ověření atlasů pro všechny běžné protivníky a společníky")
    await c.check("Každý druh má vlastní přiřazení", """()=>{
        const names=[...ENEMIES.map(e=>e.id),...CV2_COMP_ART,...raidArtIds,...COMPANIONS.map(e=>e.id)];
        return names.every(n=>PPTvorove.model(n));
    }""")
    # file:// má neprůhledný původ. Lokální snímky čteme jako data URL,
    # jinak Chromium zakáže čtení pixelů na plátně.
    if p.url.startswith('file:'):
        def sprite(name):
            if not re.fullmatch(r'[a-z]+',name):
                raise ValueError(name)
            content=(c.run.asset_root/"rez"/("les-tvor-"+name+".webp")).read_bytes()
            return "data:image/webp;base64,"+base64.b64encode(content).decode('ascii')
        await p.expose_function("__sprite",sprite)
    results=await p.evaluate("""async()=>{
        const names=[...new Set([...ENEMIES.map(e=>e.id),...CV2_COMP_ART,...raidArtIds].map(n=>PPTvorove.model(n).name)
            .concat(PPMestoPlan.create().people.map(PPTvorove.resident)))];
        const c=document.createElement('canvas');
        c.width=c.height=64;
        const g=c.getContext('2d',{willReadFrequently:true});
        const failures=[];
        for(const name of names){
            const img=new Image();
            img.src=window.__sprite?await __sprite(name):'rez/les-tvor-'+name+'.webp?v=1';
            await img.decode();
            if(img.naturalWidth!==2560||img.naturalHeight!==640)failures.push(name);
            const hashes=new Set();
            for(let d=0;d<5;d++)for(let f=0;f<20;f++){
                g.clearRect(0,0,64,64);g.drawImage(img,f*128,d*128,128,128,0,0,64,64);
                const data=g.getImageData(0,0,64,64).data;
                let visible=0,hash=0;
                for(let j=3;j<data.length;j+=4){
                    if(data[j]>28)visible++;
                    hash=Math.imul(hash^data[j],16777619);
                }
                if(visible<45)failures.push([name,d,f]);
                hashes.add(hash);
            }
            if(hashes.size<13)failures.push([name,hashes.size]);
        }
        const img=new Image();img.src='rez/les-ruiny.webp?v=1';await img.decode();
        return [names.length,failures,img.naturalWidth,img.naturalHeight];
    }""")
    if results[1]:raise AssertionError(str(results[1][:10]))
    await c.check("Každý atlas má viditelné snímky a různé fáze, zástavba má plné rozlišení",
                  str(results[0]>=36 and results[2:]==[1920,2160]).lower())
    await c.audit()



async def resume_field(c):
    await prepare(c)
    p=c.page
    c.step("Skupina dvou protivníků, přerušená bitva, zachování spotřeby a kořisti")
    await p.evaluate("""()=>{
        state.diceHelpSeen=1;
        state.world.currentLocation='forest_edge';
        state.equipped.weapon={...ITEMS.find(i=>i.id==='rifle')};
        addAmmo('556',40);
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        const E=_explore3D;
        E.enemies.slice(2).forEach(e=>e.alive=false);
        E.enemies.slice(0,2).forEach((e,i)=>Object.assign(e,{enemyId:'rat',name:'Krysa',cell:{x:9+i,y:10}}));
        E.lootItems[0].locked=false;
        ve2OpenChest(E,E.lootItems[0]);
        const original=PPLes.opening;
        PPLes.opening=cs=>{
            for(const a of cs.units.filter(a=>a.team==='enemy'))a.hp=a.maxHp=1000;
            cs.combatModifier=null;
            return original(cs);
        };
        ve2Kick();
    }""")
    # Na rotujícím pohledu se hlídka mezitím může přesunout za stěnu.
    # Plán pozastaví pohyb, cíl vybíráme stejně jako v testu prvního setkání.
    xy=await p.evaluate("""()=>{
        const E=_explore3D;
        ve2Map();
        const b=document.querySelector('#ve2big').getBoundingClientRect(),q=E.enemies[0].cell;
        return [b.x+(17+(q.x+.5*(q.y&1))*386/39)*b.width/420,b.y+(17+q.y*306/56)*b.height/340];
    }""")
    await p.touchscreen.tap(*xy)
    await c.tap('#lesFire')
    await p.wait_for_function("window.combatState?.les && _explore3D.enemies[0].opened")
    await c.check("Ve skupině dostal zásah vybraný cíl","""()=>{
        const foes=combatState.units.filter(t=>t.team==='enemy');
        return foes.length===2 && foes[0].hp<1000 && foes[1].hp===1000;
    }""")
    await p.wait_for_timeout(1100)
    await reload_save(c)
    await p.wait_for_function("window.combatState?.les && document.querySelector('#cv2c') && window._explore3D?.les")
    await c.check("Načtení obnovilo stejnou hlídku a jeden výstřel","""()=>{
        const E=_explore3D,u=combatState.units.find(a=>a.isPlayer);
        return combatState.log.filter(t=>t.startsWith('První výstřel')).length===1 &&
            u.magazine+getAmmoCount('556')===39 && E.enemies[0].opened && E._pendingEnemy===E.enemies[0] &&
            E._pendingGroup[0]===E.enemies[1] && !combatState._pendingOpening && !!combatState._cv2G;
    }""")
    await p.evaluate("endCombat();closeModal()")
    await p.wait_for_function("!!document.querySelector('#modal.show #ve2c') && !window.combatState")
    await c.check("Po odchodu z načteného boje nezmizela mapa, kořist ani nevystřelená munice",
        """_explore3D.lootItems[0].collected && _explore3D.loot.length===1 && _explore3D.running &&
        _explore3D.enemies[0].alive && _explore3D.enemies[1].alive && getAmmoCount('556')===39 &&
        checkDailyActionLimit('explore3d','forest_edge',EXPLORE3D_DAILY).remaining===EXPLORE3D_DAILY-1""")
    await c.audit()



async def world_maps(c):
    await prepare(c)
    c.step("Kontrola každého místa, které na mapě nabízí průzkum")
    result=await c.page.evaluate("""()=>{
        const locs=WORLD_LOCATIONS.filter(l=>l.enemies?.length);
        const maps=new Set(),zones=new Set();
        for(const loc of locs){
            const E={locationId:loc.id,ve2:{},enemies:Array.from({length:8},()=>({alive:true})),
                lootItems:Array.from({length:10},()=>({}))};
            PPLes.init(E);
            E._pendingEnemy=E.enemies[0];E._pendingGroup=E.enemies.slice(1);
            const cs={units:[...E.enemies.map(()=>({team:'enemy',alive:true})),{isPlayer:true,team:'player',alive:true}]};
            PPLes.fight(cs,E);
            const u=cs.units.at(-1), destinations=[...E.enemies,...E.lootItems].map(o=>o.cell);
            const bad=destinations.some(t=>cs.terrain[t.y][t.x].blocked||PPLes.dist(t,u)<1);
            if(bad||new Set(destinations.map(t=>t.x+','+t.y)).size!==18)throw Error('Kolize v '+loc.name);
            if(E.enemies.some(e=>PPLes.dist(e.cell,u)<=2))throw Error('Začátek v dosahu protivníka v '+loc.name);
            const free=cs.terrain.flatMap((row,y)=>row.flatMap((t,x)=>t.blocked?[]:[{x,y}]));
            const key=p=>p.y*cs.gridCols+p.x;
            const todo=[u],seen=new Set([key(u)]);
            if(free.length<=1450||cs.gridRows!==57||cs.gridCols!==39||E.lootItems.filter(o=>o.kind==='Skříň').length!==5)
                throw Error('Rozloha nebo interiéry v '+loc.name);
            for(const tile of todo)for(let y=tile.y-1;y<=tile.y+1;y++)for(let x=tile.x-1;x<=tile.x+1;x++){
                const p={x,y};
                if(!cs.terrain[y]?.[x]||cs.terrain[y][x].blocked)continue;
                if(seen.has(key(p))||PPLes.dist(tile,p)!==1)continue;
                seen.add(key(p));todo.push(p);
            }
            if(seen.size!==free.length||E.les.gates.length!==2||E.les.gates.some(g=>!seen.has(key(g))))throw Error('Nepřístupná políčka v '+loc.name);
            if(cs.les.locationId!==loc.id)throw Error('Boj změnil lokaci '+loc.name);
            maps.add(free.map(key).join(','));zones.add(PPLes.terrain(loc));
        }
        return [locs.length,maps.size,zones.size];
    }""")
    if result[0]!=result[1] or result[2]<13:
        raise AssertionError('Počet lokací, map a prostředí '+str(result))
    c.step(f"Ověřeno {result[0]} různých map ve {result[2]} prostředích")


async def walk(c):
    await prepare(c)
    p=c.page
    c.step("Šest směrů přímo na mapě, kontrola vykreslených kroků")
    await p.evaluate("""()=>{
        state.world.currentLocation='forest_edge';
        show3DExploration('forest_edge');
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        _explore3D.enemies.forEach(e=>e.alive=false);
        const draw=PPSatna.draw;
        window.__frames=new Set();window.__dirs=new Set();
        PPSatna.draw=function(g,x,y,h,d,f,load){
            const ok=draw(g,x,y,h,d,f,load);
            if(ok&&f>0&&f<=12){__frames.add(f);__dirs.add(d);}
            return ok;
        };
    }""")
    for x,y in [(6,16),(7,16),(7,15),(7,16),(7,17),(7,16)]:
        await p.wait_for_timeout(175)
        point=await p.evaluate("""([x,y])=>{
            const b=document.querySelector('#ve2c').getBoundingClientRect(),a=PPLes.point(_explore3D,{x,y});
            return [b.x+a.x,b.y+a.y];
        }""",[x,y])
        await p.touchscreen.tap(*point)
        await p.wait_for_function("([x,y])=>_explore3D.ve2.hero.x===x&&_explore3D.ve2.hero.y===y",arg=[x,y],timeout=3000)
    await c.check("Krok mění polohu rukou i nohou a používá všech šest směrů pole",
                  "__frames.size>=6 && [1,2,3,5,6,7].every(d=>__dirs.has(d))")


async def meeting(c):
    await prepare(c)
    p=c.page
    c.step("Stará farma, setkání s Martou")
    await p.evaluate("""()=>{
        state.world.currentLocation='old_farm';
        state.time.hours=11;
        state.resources.herbs=18;
        state.lastFreeHerbs=Date.now()-13*3600000;
        state.npcRelations={grandma_marta:{trust:36,quests:0,gifts:0,lastTalk:0}};
        state.npcQuests={grandma_marta:{completed:['find_family_photo','gather_scrap']}};
        showNPCDetail('grandma_marta');
    }""")
    await c.check("Dvě zamčené odměny a všechny tři volby se vejdou", """()=>{
        const box=document.querySelector('.sk-panel');
        return box.scrollHeight<=box.clientHeight+1 && !!box.querySelector('.sk-face') &&
            box.querySelectorAll('.sk-reward:not(.sk-earned)').length===2 &&
            box.querySelectorAll('#npcActionButtons button').length===3;
    }""")
    await c.tap('.sk-talk')
    await c.check("Rozhovor odlišuje zamčená témata","!!document.querySelector('#npcTopicsContainer button:disabled')")
    await c.tap('#npcTopicsContainer button:first-child')
    await c.check("Odpověď na první otázku","!!document.querySelector('.sk-speech p')?.textContent.trim()")
    await c.tap('.sk-back')
    await c.tap('.sk-give')
    await c.tap('[data-gift=herbs]')
    await c.check("Výběr daru nic nestrhne","state.resources.herbs===18")
    await c.tap('.sk-confirm')
    await c.check("Jeden dar otevře první odměnu","state.resources.herbs===15&&state.npcRelations.grandma_marta.trust===50&&state.npcRelations.grandma_marta.gifts===1")
    await c.tap('.sk-back')
    await c.check("Jediná návštěva, odměna je dostupná","state.npcRelations.grandma_marta.visitCount===1&&document.querySelectorAll('.sk-earned').length===1")
    await c.tap('.sk-quest')
    await c.tap('.sk-text button[onclick^=acceptNPCQuest]')
    await c.check("Úkol ihned připravený k odevzdání","state.npcQuests.grandma_marta.id==='gather_herbs'&&!!document.querySelector('.sk-task')")
    await c.tap('.sk-task')
    await c.tap('.sk-text button[onclick^=completeNPCQuest]')
    await c.check("Odevzdání započtené jednou","state.resources.herbs===0&&state.npcQuests.grandma_marta.completed.includes('gather_herbs')&&state.npcRelations.grandma_marta.trust===70")
    await c.tap('.sk-text button')
    await c.tap('.sk-reward[data-goal="50"] .sk-claim')
    await c.check("Marta předala byliny","state.resources.herbs===5")
    await c.tap('.sk-text button')
    await c.check("Odměnu nelze znovu vybrat","!document.querySelector('.sk-reward .sk-claim')&&!!document.querySelector('.sk-reward small')")
    await c.tap('.sk-x')
    await p.evaluate("state.world.currentLocation='bucovice';showNPCDetail('grandma_marta')")
    await c.check("Z jiné lokace jde jen číst","!!document.querySelector('.sk-away')&&!document.querySelector('.sk-body button:enabled')")
    await c.tap('.sk-x')
    await c.check("Zavřeno bez zbylého okna","!document.querySelector('#postApoModalOverlay,#npcModalOverlay,#modal.show')")



async def city(c):
    # Tento scénář nakupuje u Ely. V noci je trh zavřený.
    await c.page.clock.set_fixed_time("2026-12-14T11:00:00+01:00")
    await prepare(c)
    p=c.page
    c.step("Bučovice, kontrola cest, chůze a rozhovorů v ulicích")
    await p.evaluate("""()=>{
        state.world.currentLocation='bucovice';switchTab('map');renderGame();closeModal();
        checkAchievements(); // Připsat odměny za vybavení připravené v SETUP před měřením.
        // Během procházky dál běží regenerace a přepočet maxima podle vybavení.
        window.__cityHp=state.char.hp;
        window.__before=()=>JSON.stringify([getMoney(),state.inv.map(x=>[x.id,x.count,x.quantity]),
            checkDailyActionLimit('explore3d','bucovice',EXPLORE3D_DAILY).remaining]);
        window.__cityStart=__before();
        window.__draw=PPMestoArt.draw;
        PPMestoArt.draw=(m,now)=>{window.__city=m;__draw(m,now);};
    }""")
    await c.tap('.bc-enter')
    await p.wait_for_function('window.__city?.targets.length>0')
    await c.check("Celé město je průchodné a všechny cíle jsou dostupné", """()=>{
        const m=__city,seen=new Set([m.hero.cell]);
        for(const cell of seen)cell.next.forEach(t=>seen.add(t));
        return m.people.length===15&&m.sites.length===16&&m.sites.every(b=>b.entries.some(e=>seen.has(e)))&&
            m.cells.every(t=>t.blocked||seen.has(t))&&m.people.every(p=>p.route.every(t=>seen.has(t)));
    }""")
    await c.check("Městská mapa nepřesahuje okno", """()=>{
        const root=__city.root;
        return root.scrollWidth<=innerWidth+2&&root.scrollHeight<=innerHeight+2;
    }""")
    c.step("Oslovení trhovkyně na ulici skutečným klepnutím")
    await p.wait_for_function("PPLes.art.load('les-obcane')&&PPLes.art.load('les-poutnik')")
    pt=await p.evaluate("""()=>{
        const m=__city,r=m.canvas.getBoundingClientRect();
        const t=m.targets.find(t=>t.p.id==='ela'&&t.label)||m.targets.find(t=>t.p.id==='ela');
        return [r.x+t.x,r.y+t.y];
    }""")
    await p.touchscreen.tap(*pt)
    await p.wait_for_function("__city.person?.id==='ela'",timeout=5000)
    await c.check("Obě postavy se zastavily vedle sebe", """()=>{
        const m=__city;
        window.__position=m.hero.cell;
        return !m.hero.to&&!m.person.to&&m.hero.cell.next.includes(m.person.cell);
    }""")
    await c.tap('[data-cmd=zeptat]')
    await c.check("Odpověď nabízí cestu do Maref","!!__city.$('[data-go=zapad]')")
    await c.tap('[data-cmd=sluzba]')
    await c.check("Otevření skutečného tržiště","!!document.querySelector('#modal.show [onclick*=openBucoviceToolShop]')")
    await p.evaluate("closeModal()")
    await p.wait_for_timeout(300)
    await c.check("Návrat k prodavačce na stejné místo","__city.hero.cell===__position")
    c.step("Ověření peněz, inventáře a dostupného průzkumu po otevření tržiště")
    before,after=await p.evaluate("[__cityStart,__before()]")
    if before!=after:
        raise AssertionError(f"Změna při otevření trhu {before} → {after}")
    await c.check("Oba obchody dodržují uzavření tržiště", """()=>{
        const saved=areShopsClosed;
        areShopsClosed=()=>({closed:true,minutesLeft:90});
        try{
            return ['lek','dilna'].every(key=>{
                PPMestoPlan.services[key]();
                const ok=document.getElementById('modalContent').innerText.toLowerCase().includes('karanténa');
                closeModal();return ok;
            });
        }finally{areShopsClosed=saved;}
    }""")
    await c.tap('[data-cmd=lide]')
    await c.tap('[data-go=rosa]')
    await p.wait_for_function("__city.person?.id==='rosa'",timeout=7500)
    await c.tap('[data-cmd=sluzba]')
    await c.check("V ulicích se otevře profil Rosy","document.querySelector('#npcModalOverlay')?.innerText.toLowerCase().includes('rosa')")
    await p.evaluate("document.getElementById('npcModalOverlay').click()")
    await c.tap('[data-cmd=mapa]')
    await c.tap('[data-go=jih]')
    await p.wait_for_function("__city.person?.id==='jih'",timeout=45000)
    await c.check("Hráč přešel řeku a zůstává v Bučovicích", """()=>{
        const m=__city;
        return PPMestoPlan.district(m.hero.cell)==='Za Litavou'&&state.world.currentLocation==='bucovice'&&!m.hero.to;
    }""")
    await c.tap('[data-cmd=zavrit]')
    await c.tap('#ppCity footer [data-cmd=zpet]')
    await c.check("Při procházce nekleslo zdraví","state.char.hp>=__cityHp")
    await c.check("Zavření města neodečítá peníze ani průzkum","!document.querySelector('#ppCity')&&__before()===__cityStart")
    await p.evaluate("showBucoviceWelcome()")
    await c.tap('#modal .bc-enter')
    await c.check("Vstup z uvítání po příjezdu","!!document.querySelector('#ppCity')&&!document.querySelector('#modal.show')")
    await p.evaluate("state.world.currentLocation='shelter'")
    await p.wait_for_function("!document.querySelector('#ppCity')")



async def forest(c):
    await prepare(c)
    p=c.page
    ev=p.evaluate
    c.step("Otevření Okraje lesa z mapy světa")
    await ev("""()=>{
        state.diceHelpSeen=1;
        state.world.currentLocation='forest_edge';
        state.companions=[{id:'dog',uniqueId:'dog',name:'Pes',hp:50,maxHp:50,level:1,damage:3,defense:1,inCombat:true}];
        switchTab('map');renderGame();
    }""")
    await c.tap('button[onclick*="show3DExploration"]')
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await c.check("Společný limit průzkumu klesl právě o jeden",
                  "checkDailyActionLimit('explore3d','forest_edge',EXPLORE3D_DAILY).remaining===EXPLORE3D_DAILY-1")
    await ev("""()=>{
        const E=_explore3D;
        E.enemies.slice(1).forEach(e=>e.alive=false);
        Object.assign(E.enemies[0],{enemyId:'rat',name:'Krysa'});
        E.lootItems[1].locked=false;
        ve2Status();ve2Kick();
    }""")
    async def touch(x,y,dy=0):
        xy=await ev("""([x,y,dy])=>{
            const b=document.querySelector('#ve2c').getBoundingClientRect(),a=PPLes.point(_explore3D,{x,y});
            return [b.x+a.x,b.y+a.y+dy*a.z];
        }""",[x,y,dy])
        await p.touchscreen.tap(*xy)
    c.step("Vstup dveřmi a odklopení střechy")
    await p.wait_for_timeout(450)
    if p.viewport_size['height']<500:
        await c.tap('.ve2-radar')
        b=await p.locator('#ve2big').bounding_box()
        await p.touchscreen.tap(b['x']+b['width']*71.4/420,b['y']+b['height']*66.2/340)
    else:
        await touch(6,11,-33)
    await p.wait_for_function("PPLes.dist(_explore3D.ve2.hero,_explore3D.lootItems[1].cell)<=1",timeout=6700)
    await p.wait_for_timeout(620)
    if p.viewport_size['height']>=500:
        await touch(5,9,-20)
    await p.wait_for_function("_explore3D.lootItems[1].collected",timeout=4000)
    await c.check("Obsah skříně přibyl jen jednou","_explore3D.loot.length===1")
    c.step("Cesta z budovy kolem překážek a automatické zahájení souboje")
    await c.tap('[onclick="ve2ExitBtn()"]')
    await enter_combat(c)
    await c.check("Souboj zůstal v lese se společníkem a původní pozicí hráče","""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),e=cs.units.find(a=>a.team==='enemy');
        return !!cs.les&&cs.units.some(a=>a.isCompanion)&&PPLes.dist(u,_explore3D.ve2.hero)===0&&
            PPLes.dist(e,_explore3D.enemies[0].cell)===0&&cs.terrain[15][9].blocked&&!cs.terrain[u.y][u.x].blocked;
    }""")
    await c.check("Šest sousedů, cesta obchází vrak a kryt je směrový","""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),old={x:u.x,y:u.y};
        Object.assign(u,{x:7,y:16});calculateValidMoves(u);
        const ok=cs.validMoves.length===6&&cs.validMoves.every(a=>PPLes.dist(u,a)===1);
        Object.assign(u,old);calculateValidMoves(u);
        const r=PPLes.aiPath(cs,7,15,11,15);
        return ok&&r.length>3&&r.every((a,i)=>!cs.terrain[a.y][a.x].blocked&&PPLes.dist(a,r[i-1]||{x:7,y:15})===1)
            &&PPLes.cover(cs,{x:8,y:15},{x:11,y:15})&&!PPLes.cover(cs,{x:8,y:15},{x:6,y:15});
    }""")
    c.step("Jeden krok, útok, výhra a návrat na konkrétní pole")
    await ev("""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),e=cs.units.find(a=>a.team==='enemy');
        cs.combatModifier=null;cs.selectedUnit=u;u.actionsLeft=2;u.acted=false;cs._turnLocked=false;cs._actionInProgress=false;
        e.hp=1;manualMissChance=()=>0;
        renderHeroesCombatUI();selectAction('move');
        window.__step=PPLes.aiPath(cs,u.x,u.y,e.x,e.y)[0];
    }""")
    async def battle_tap(target):
        xy=await ev("""()=>{const cs=combatState,t="""+target+""",b=document.querySelector('#cv2c').getBoundingClientRect();
            const p=cs._cv2G.center(t.x,t.y);return [b.x+p.x,b.y+p.y]}""")
        await p.touchscreen.tap(*xy)
        await p.wait_for_timeout(580)
    await battle_tap('__step')
    await c.check("Za krok ubyl jeden akční bod","combatState.selectedUnit.actionsLeft===1 && !PPLes.dist(combatState.selectedUnit,__step)")
    await c.tap('.cv2-act button[onclick*="attack"]')
    await battle_tap("cs.units.find(a=>a.team==='enemy')")
    for _ in range(10):
        if await p.locator('#ve2c:visible').count():
            break
        nxt=p.locator('#modalContent button:visible').filter(has_text="Pokračovat").first
        if await nxt.count():
            await nxt.tap()
        await p.wait_for_timeout(800)
    await c.check("Vítěz zůstal na místě a může prohledat ostatky","""!window.combatState&&!!document.querySelector('#ve2c')&&
        PPLes.dist(_explore3D.ve2.hero,__step)===0&&_explore3D.lootItems.at(-1).kind==='Ostatky'&&_explore3D.loot.length===1""")
    await c.tap('[onclick="ve2ExitBtn()"]')
    await c.tap('[onclick*="confirm3DExit(true)"]')
    await p.wait_for_function("!window._explore3D && document.querySelector('#modal.show #modalContent')?.textContent.includes('Našel jsi východ')")


async def field(c,only_loot=False,gather=False):
    await prepare(c)
    p=c.page
    ev=p.evaluate
    c.step("Řízené podmínky v lese s jedním protivníkem, dvěma bednami a psem")
    if gather:
        await ev("state.world.currentLocation='forest_edge';startTimedAction('gather');closeModal()")
        await c.check("Běží sběr v lese","state.currentAction?.type==='gather'")
    await ev("""()=>{
        state.world.currentLocation='forest_edge';
        state.companions=[{id:'dog',uniqueId:'dog',name:'Pes',hp:50,maxHp:50,level:1,damage:3,defense:1,inCombat:true}];
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await ev("""()=>{
        const E=window._explore3D;
        if(!E?.enemies.length || E.lootItems.length<2) throw Error('V lese chybí protivník nebo bedny');
        E.enemies.slice(1).forEach(e=>e.alive=false);
        Object.assign(E.enemies[0],{enemyId:'mutant_rat',name:'Mutantní krysa',_diceMet:true});
        E.lootItems=E.lootItems.slice(0,2);E.lootRemaining=2;
        E.lootItems.forEach(v=>v.locked=false);
        ve2Status();ve2Kick();
    }""")
    await p.wait_for_timeout(900)
    async def touch(cell,dy=0):
        xy=await ev("""([cell,dy])=>{const el=document.querySelector('#ve2c'),b=el.getBoundingClientRect();
            const t=PPLes.point(_explore3D,cell);
            return [b.x+t.x,b.y+t.y+dy*t.z];
        }""",[cell,dy])
        await p.touchscreen.tap(*xy)
    c.step("Krok po mapě a dotyk na bednu")
    await touch(dict(x=6,y=16))
    await p.wait_for_function("_explore3D.ve2.hero.x===6")
    await p.wait_for_timeout(200)
    chest=await ev("_explore3D.lootItems[0].cell")
    await touch(chest,-19)
    await p.wait_for_function("_explore3D.lootItems[0].collected && !_explore3D.ve2.busy")
    await c.check("Vybrána právě jedna bedna","_explore3D.lootRemaining===1 && _explore3D.lootItems[0].collected")
    if only_loot:
        await c.check("Druhá bedna zůstala nedotčená","!_explore3D.lootItems[1].collected")
        await touch(chest,-19)
        await p.wait_for_timeout(600)
        await c.check("Opakovaný dotyk nesebere bednu podruhé",
                      "_explore3D.lootRemaining===1 && _explore3D.lootItems[0].collected && !_explore3D.lootItems[1].collected")
        return
    await ev("""()=>{const E=_explore3D; E.enemies[0].cell={x:E.ve2.hero.x+1,y:E.ve2.hero.y};ve2Kick()}""")
    await p.wait_for_timeout(150)
    await touch(await ev("_explore3D.enemies[0].cell"),-18)
    await enter_combat(c)
    await c.check("Společník je v boji","combatState.units.some(u=>u.isCompanion)")
    if gather:
        c.step("Během boje doběhne sběr, hráč skryje hru a vrátí se")
        await ev("""()=>{
            window.__battle=combatState;
            window.__unit=combatState.turnOrder[combatState.currentTurnIndex];
            window.__round=combatState.round;
            Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
            state.currentAction.endTime=Date.now()-1;
            completeTimedAction('gather');
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        await p.wait_for_timeout(1750)
        await c.check("Bojiště je stále ovladatelné a pokus o sběr čeká na vyřízení",
                      """!!document.querySelector('#modal.show #cv2c') && combatState===__battle &&
                      combatState.round===__round && combatState.turnOrder[combatState.currentTurnIndex]===__unit &&
                      state.currentAction?.type==='gather' && checkDailyActionLimit('gather','forest_edge').remaining===3""")
    c.step("Kontrolovaný poslední tah vedle oslabeného protivníka")
    await ev("""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),t=cs.units.find(a=>a.team==='enemy');
        cs.combatModifier=null;cs.terrain=cs.terrain.map(row=>row.map(()=>({type:'empty'})));
        cs.selectedUnit=u;u.actionsLeft=2;u.x=2;u.y=7;cs._turnLocked=false;cs._actionInProgress=false;
        manualMissChance=()=>0;t.x=3;t.y=6;t.hp=1;const dog=cs.units.find(a=>a.isCompanion);dog.x=1;dog.y=7;
        renderHeroesCombatUI()
    }""")
    await c.tap('.cv2-act button[onclick*="attack"]')
    await c.check("Hra nabídla platný cíl","combatState.selectedAction==='attack' && combatState.validTargets.length>0")
    xy=await ev("""()=>{const r=document.querySelector('#cv2c').getBoundingClientRect(),
        c=combatState._cv2G.center(3,6);return [r.x+c.x,r.y+c.y]}""")
    c.step("Dotyk na protivníka a návrat k průzkumu")
    await p.touchscreen.tap(*xy)
    await p.wait_for_timeout(2400)
    for _ in range(5):
        if await p.locator('#ve2c:visible').count():
            break
        nxt=p.locator('#modalContent button:visible').filter(has_text="Pokračovat").first
        if await nxt.count():
            await nxt.tap()
        await p.wait_for_timeout(1150)
    await c.check("Po výhře zmizel protivník, stejná bedna zůstala vybraná",
                  """!!document.querySelector('#modal.show #ve2c') && !window.combatState &&
                  _explore3D.killedEnemies.includes('mutant_rat') && !_explore3D.enemies[0].alive &&
                  _explore3D.lootItems[0].collected && _explore3D.lootRemaining===2 && _explore3D.lootItems[2].kind==='Ostatky'""")

    if gather:
        await c.tap('.cv2-act [onclick="ve2ExitBtn()"]')
        await c.tap('[onclick*="confirm3DExit(true)"]')
        await p.wait_for_function("!window._explore3D && document.querySelector('#modal.show #modalContent')?.textContent.includes('Našel jsi východ')")
        await p.wait_for_timeout(1400)
        await c.check("Výsledek výpravy má přednost před sběrem",
                      "state.currentAction?.type==='gather' && document.querySelector('#modal.show #modalContent').textContent.includes('Našel jsi východ')")
        await ev("window.__wood=state.resources.wood||0;closeModal()")
        await assert_gathered_once(c)


async def assert_gathered_once(c):
    p=c.page
    await p.wait_for_function("!state.currentAction && document.querySelector('#modal.show #modalContent')?.textContent.includes('Nasbíráno')")
    await p.evaluate("completeTimedAction('gather')")
    await p.wait_for_timeout(1200)
    await c.check("Suroviny i denní pokus se zapsaly jednou do uložené hry","""()=>{
        const saved=JSON.parse(localStorage.getItem('survival_hero_save'));
        return !saved.currentAction && saved.world.actionLimits.gather_forest_edge.count===1 &&
            checkDailyActionLimit('gather','forest_edge').remaining===2 &&
            saved.resources.wood===state.resources.wood && state.resources.wood>__wood;
    }""")


async def timed_reload(c):
    await prepare(c)
    p=c.page
    await p.evaluate("""()=>{
        state.world.currentLocation='forest_edge';
        state.resources.wood=0;
        state.currentAction={type:'gather',startTime:Date.now()-181000,duration:180000,endTime:Date.now()-1000};
    }""")
    await reload_save(c)
    await p.evaluate("window.__wood=0")
    await assert_gathered_once(c)
    await p.evaluate("""()=>{
        closeModal();startTimedAction('gather');
        state.currentAction.endTime=Date.now()-1;
        completeTimedAction('gather');
    }""")
    await c.check("Otevřený ukazatel průběhu nezablokuje normální sběr",
                  "!state.currentAction && checkDailyActionLimit('gather','forest_edge').remaining===1")


async def settlement_limit(c):
    await prepare(c)
    # Posluchač dostane jen lokální snímky. Nepřipojuj test k živé databázi.
    await c.check("Příjem uprchlíků dodržuje počet míst a zachová starší osady nad limitem","""()=>{
        const savedDB=firebaseDB, savedOnline=multiplayerEnabled;
        const town=state.settlement;
        const callbacks=[],removed=[];
        try {
            multiplayerEnabled=true;
            firebaseDB={ref:path=>({
                orderByChild(){return this},limitToLast(){return this},
                on(evt,fn){if(path.startsWith('notifications/'))callbacks.push(fn)},
                set:async()=>{},remove:async()=>{}
            })};
            initFriendsSystem();
            const deliver=id=>callbacks[0]({
                ref:{child:k=>({remove:async()=>removed.push(k)})},
                val:()=>({[id]:{type:'crisis_settler',eventKey:'decision_randomSettlers',activatedAt:id,
                              settlerType:'farmer',settlerName:'Test '+id,settlerTypeName:'Farmář',settlerIcon:'',message:'test'}})
            });
            Object.assign(town,{level:1,prosperity:71,morale:100,firstVisit:true,settlers:[]});
            selectFirstSettler('farmer');selectFirstSettler('farmer');closeModal();
            if(town.settlers.length!==1)return false;
            deliver(1);deliver(1);
            if(town.settlers.length!==2)return false;
            deliver(2);deliver(3);
            if(town.settlers.length!==3||!removed.includes('3'))return false;
            town.settlers.push(...Array.from({length:5},(_,i)=>({name:'Starší '+i,type:'farmer',hp:100})));
            const original=JSON.stringify(town.settlers);
            deliver(4);checkSettlementLevelUp();
            if(town.level!==1||town.prosperity!==71||JSON.stringify(town.settlers)!==original)return false;
            town.level=3;deliver(5);deliver(6);
            return town.settlers.length===9 && town.settlers[8].name==='Test 5';
        } finally {
            firebaseDB=savedDB;multiplayerEnabled=savedOnline;
        }
    }""")


async def quests(c):
    await prepare(c,"advanced")
    await c.page.evaluate("openAllQuests()")
    keys=await c.page.locator('.quest-tab[id^="tab-btn-"]:visible').evaluate_all("els=>els.map(e=>e.id.slice(8))")
    if len(keys)<2 or "daily" not in keys or "story" not in keys:
        raise AssertionError("Chybí záložky denních nebo příběhových úkolů")
    for key in keys:
        await c.tap("#tab-btn-"+key)
        if not await c.page.locator("#quest-"+key+".active:visible").count():
            c.note('CHYBA',"Chybí panel úkolů "+key)
        await c.layout(True)


async def town_name(c):
    await prepare(c,"advanced")
    await tab(c,'base')
    p=c.page
    selector='[onclick="renameSettlement()"]'
    confirm='[onclick="confirmRenameSettlement()"]'
    field=p.locator('#settlementNameInput')
    before=await p.evaluate("state.settlement.name||''")
    await c.tap(selector)
    await field.fill('    ')
    await c.tap(confirm)
    await c.check("Prázdný název vyvolá srozumitelné upozornění",
                  """document.querySelector('#settlementNameError:not([hidden])')?.textContent.trim()
                  && document.querySelector('#settlementNameInput')?.getAttribute('aria-invalid')==='true'""")
    if await p.evaluate("state.settlement.name||''")!=before:
        raise AssertionError("Prázdný údaj přepsal název osady")
    name='Údolí "7" & A'
    await field.fill(' '+name+' ')
    await c.tap(confirm)
    await p.evaluate("closeModal()")
    await tab(c,'base')
    await c.tap(selector)
    if await field.input_value()!=name or await p.evaluate("state.settlement.name")!=name:
        raise AssertionError("Název osady se při opětovném otevření změnil")
    c.step("Potvrzen přesný název včetně diakritiky a uvozovek")


# Kontrola přímo vykreslených obrázků a stylů. Samotná existence souborů
# v katalogu nezachytí starou ikonu ani tlačítko bez společného rámečku.
ART_AUDIT = r"""async tab => {
    const bad = [];
    const panel = document.querySelector('#tab'+tab[0].toUpperCase()+tab.slice(1));
    if (!panel) return ['Chybí záložka '+tab];
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const assets = async (container, selector, min, unique=false)=>{
        const imgs = [...container.querySelectorAll(selector)];
        if (imgs.length<min) bad.push(selector+' · obrázků '+imgs.length+', očekáváno alespoň '+min);
        if (unique && new Set(imgs.map(img=>img.src)).size!==imgs.length) bad.push(selector+' · opakující se ilustrace');
        await Promise.all(imgs.map(async img=>{
            const src=img.getAttribute('src')||'';
            if (!src || src.includes('img/ui/i_')) bad.push(selector+' · stará nebo prázdná ikona '+src);
            try { await img.decode(); }
            catch { if(img.isConnected)bad.push(selector+' · nelze zobrazit '+src); }
        }));
    };
    if (tab==='base') {
        await assets(panel,'.st2-res .st2-r>img',4,true);
        await assets(panel,'.rez-open img',1);
        await assets(panel,'.st2-actions button img',8);
        const main=panel.querySelector('.rez-open');
        const buttons=[...panel.querySelectorAll('.st2-actions button')];
        if (!main || buttons.length<8) bad.push('Chybí ovládání osady');
        else {
            const frame=getComputedStyle(main).borderImageSource;
            if (frame==='none'||buttons.some(b=>getComputedStyle(b).borderImageSource!==frame))
                bad.push('Rám tlačítka Přehled osady a akce osady se liší');
            if (main.getBoundingClientRect().height<44) bad.push('Malá dotyková plocha u přehledu osady');
        }
        for(const el of panel.querySelectorAll('.st2-actions button,.st2-r,.rez-open')){
            if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)
                bad.push('Přetečení prvku v osadě · '+el.innerText.slice(0,40));
        }
    }
    if (tab==='char') await assets(panel,'.ch2-stat>img',4,true);
    if (tab==='craft') {
        await assets(panel,'.cr2-sec>img',2,true);
        await assets(panel,'.cr2-res>span>i>img',panel.querySelectorAll('.cr2-res>span').length||1);
    }
    if (tab==='inv') await assets(panel,'.inv2-res .ri img',panel.querySelectorAll('.inv2-res .ri').length||1);
    if (tab==='map') {
        await assets(document,'#statusBars .pp-meter-art',6,true);
        const known=panel.querySelectorAll('.wm-known');
        if(!known.length || [...known].some(e=>!e.querySelector('.pp-place')&&!e.querySelector('.map-plr')))
            bad.push('Chybí obrázek objevené lokace');
        if(panel.querySelector('.wm-unknown .pp-place')) bad.push('Neznámé místo odhaluje svou ilustraci');
        const mark=panel.querySelector('.wm-known .pp-place');
        if (mark) {
            const src=getComputedStyle(mark).backgroundImage.match(/url\(["']?([^"')]+)/)?.[1];
            if (!src) bad.push('Mapě chybí podklad');
            else {
                const img=new Image();
                img.src=src;
                try { await img.decode(); } catch { bad.push('Atlas mapy se nenačetl'); }
            }
        }
    }
    return bad;
}"""


async def turn_timers(c):
    # V jednom izolovaném profilu zachytíme 900ms časovače. Po dobu zkoušky
    # skutečný posun tahu pouze počítáme, aby každý hraniční stav šel zopakovat.
    c.step("Opožděný tah společníka a nepřítele · konec, nový boj, kolo a dvojí dokončení")
    failures=await c.page.evaluate("""() => {
 const saved={cs:window.combatState,render:renderHeroesCombatUI,act:useAction,delay:window.setTimeout,complain:console.error};
 const failures=[];
 try {
  for(const [name,fn] of [['společník',_finishCompanionTurn],['nepřítel',_finishAITurn]]){
   for(const event of ['běžný tah','konec','nový boj','další tah','další kolo','dvojí spuštění']){
    const unit={name:'Zkouška',alive:true,hp:10,maxHp:10,actionsLeft:2};
    const cs={round:1,currentTurnIndex:0,turnOrder:[unit,{}],_turnLocked:true,log:[]};
    const timers=[],actions=[],errors=[];
    window.combatState=cs;
    renderHeroesCombatUI=()=>{};
    window.setTimeout=(f,ms)=>{if(ms!==900)throw Error('Neočekávané čekání');timers.push(f)};
    console.error=e=>errors.push(String(e));
    useAction=(who,n)=>{actions.push(who===unit&&n===0);window.combatState.currentTurnIndex++};
    fn(unit,1,false);
    if(event==='dvojí spuštění')fn(unit,1,false);
    if(event==='konec')window.combatState=null;
    if(event==='nový boj')window.combatState={...cs,turnOrder:[{},{}]};
    if(event==='další tah')cs.currentTurnIndex++;
    if(event==='další kolo')cs.round++;
    const active=event==='běžný tah'||event==='dvojí spuštění';
    if(unit.actionsLeft!==0||!cs._turnLocked||!timers.length)failures.push(name+' · příprava · '+event);
    for(const f of timers)f();
    if(errors.length||actions.length!==Number(active)||actions.some(ok=>!ok)||!!window.combatState&&window.combatState._turnLocked===active)failures.push(name+' · '+event+' · posunů '+actions.length+' · chyb '+errors.length);
   }
  }
 } finally {
  window.combatState=saved.cs;
  renderHeroesCombatUI=saved.render;
  useAction=saved.act;
  window.setTimeout=saved.delay;
  console.error=saved.complain;
 }
 return failures
}""")
    if failures:
        raise AssertionError(" / ".join(failures))


async def town(c):
    await prepare(c,"advanced")
    await tab(c,'base')
    p=c.page
    c.step("Osada · přehled a detail musí zobrazit stejnou morálku i při nule")
    for value in (0,100):
        await p.evaluate("value=>{state.settlement.morale=value; renderFull(); return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))}",value)
        actual=await p.locator('.st2-res [onclick="showSettlementMoraleInfo()"] b').inner_text()
        if actual.strip()!=f'{value}%':
            raise AssertionError(f"Morálka {value} % se zobrazuje jako {actual}")
        await c.tap('.st2-res [onclick="showSettlementMoraleInfo()"]')
        detail=await p.locator('#modal.show #modalContent .st2-large + div').inner_text()
        if detail.strip()!=f'{value}%':
            raise AssertionError(f"Detail morálky {value} % ukazuje {detail}")
        await p.evaluate("closeModal()")
    await c.tap('.rez-open')
    f=c.page.frame_locator('.rez-town iframe')
    c.step("Osada · přijetí stavu a vykreslení přehledu")
    await f.locator('#summary').wait_for(timeout=45000 if c.run.cfg.web else None)
    await c.page.locator('.rez-town-loading').wait_for(state="hidden")
    c.step("Osada · přechod z ulice na plán")
    await f.locator('main.walking').wait_for()
    await f.locator('#walk').tap()
    await f.locator('main:not(.walking) nav').wait_for()
    for i in range(4):
        c.step(f"Osada · přepnutí pohledu {i+1}")
        await f.locator('nav button').nth(i).tap()
        await f.locator('.lot img').first.wait_for()
        await f.locator('.lot img').evaluate_all("imgs=>Promise.all(imgs.map(im=>im.decode()))")
    c.step("Osada · světlo, počasí a správa budovy")
    for sel in ['#light','#weather','.lot','#change']:
        await f.locator(sel).first.tap()
    await c.page.locator('#modal.show').wait_for()


ONLINE_AUDIT = r"""async () => {
    await document.fonts.ready;
    const buttons = [...document.querySelectorAll('#tabMultiplayer .ol2-t')];
    const seen = new Map(), bad = [], review = [];
    if (!buttons.length) bad.push('Chybí nabídka Online');
    const icons = buttons.filter(e=>e.querySelector(':scope > img')).length;
    await Promise.all(buttons.map(async e => {
        const label = e.querySelector('b')?.textContent?.trim() || 'Bez názvu';
        const bg = getComputedStyle(e,'::before').backgroundImage;
        const src = bg.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
        const icon = e.querySelector(':scope > img');
        // V ostré verzi 7.92 má každá dlaždice vlastní PNG nad sdíleným pozadím.
        if (icons && !icon) bad.push('Chybí ikona · '+label);
        if (!src && !icon) bad.push('Chybí obrázek · '+label);
        if (src) {
            const id = src.split(/[?#]/)[0];
            if (seen.has(id)) review.push('Stejné pozadí · '+seen.get(id)+' a '+label);
            else seen.set(id,label);
        }
        if (/\p{Extended_Pictographic}/u.test(e.textContent))
            review.push('Emoji v textu · '+label);
        if (!e.getAttribute('onclick') || label==='Bez názvu') bad.push('Chybí název nebo akce · '+label);
        for (const t of e.querySelectorAll('b,small')) {
            // Oswald může vyčnívat mimo řádek, aniž by se kresba ořízla.
            const range=document.createRange();
            range.selectNodeContents(t);
            const ink=range.getBoundingClientRect();
            for (let box=t;box;box=box.parentElement) {
                const s=getComputedStyle(box), r=box.getBoundingClientRect();
                const clipX=/^(hidden|clip)$/.test(s.overflowX);
                const clipY=/^(hidden|clip)$/.test(s.overflowY);
                if ((clipX && (ink.left<r.left-2 || ink.right>r.right+2)) ||
                    (clipY && (ink.top<r.top-2 || ink.bottom>r.bottom+2))) {
                    bad.push('Oříznutý text · '+label);
                    break;
                }
                if (box===e) break;
            }
        }
        if (icon) {
            try { await icon.decode(); }
            catch { bad.push('Nečitelná ikona · '+label); }
        }
        if (src) {
            try { const im=new Image();im.src=src;await im.decode(); }
            catch { bad.push('Nečitelné pozadí · '+label); }
        }
    }));
    return {tiles:buttons.length, images:seen.size, icons, bad:bad.sort(), review:review.sort()};
}"""


async def mobile(c):
    await prepare(c,"advanced")
    p=c.page
    if await p.locator('#statusBars .guide-row>div:visible').count():
        await c.tap('#statusBars .guide-row>div')
        await c.check("Stavové ukazatele se rozbalí","!!window._hudExpanded")
        await c.tap('#statusBars .guide-row>div')
        await c.check("Stavové ukazatele se sbalí","!window._hudExpanded")
    for key in TABS+WINDOWS:
        try:
            if key in TABS:
                await tab(c,key)
                c.step("Obrázky a rozložení · "+key)
                for issue in await p.evaluate(ART_AUDIT,key):
                    c.note("CHYBA",issue)
            else:
                c.step("Okno "+key)
                await p.evaluate("closeModal()")
                if key=='showDungeonUI()':
                    await p.evaluate("state.dungeon={active:'old_cellar',floor:3,cleared:{},loot:[]}")
                await p.evaluate(key)
                await p.wait_for_timeout(320)
            await c.layout(key not in TABS)
            if key=='multiplayer':
                result=await p.evaluate(ONLINE_AUDIT)
                c.row['online']=result
                for issue in result['review']:
                    c.note('PROVĚŘIT',issue)
                for issue in result['bad']:
                    c.note('CHYBA',issue)
        except Exception as e:
            c.note("CHYBA",key+" · "+str(e)[:160])


def classify_loot(data, resolver):
    """Rozliš suroviny a kategorie od chybějících položek dle kódu použité verze hry."""
    import re
    # Jen čtení textu funkce. Při změně formátu zůstane nerozpoznaný typ k prověření.
    stock=re.search(r"\bresourceTypes\s*=\s*\[([^\]]*)\]",resolver)
    resources=set(re.findall(r"""['"]([a-z0-9_]+)['"]""",stock[1])) if stock else set()
    groups=set(re.findall(r"""\blootType\s*===\s*['"]([a-z0-9_]+)['"]""",resolver))
    grouped={"weapon","armor","armor_heavy","vest","legendary","legendary_armor","legendary_item",
             "legendary_weapon","rare","rare_weapon","rare_armor","rare_item","unique","unique_artifact",
             "rifle","shotgun","pistol","pistole","kladivo","laser","gems","documents","meat"}
    known=resources|(groups & grouped)
    if re.search(r"else\s*\{\s*totalMoney\s*\+=",resolver):
        known.add("money")
    review=[]
    data["loot_categories"]=[]
    for msg in data['review']:
        if not msg.startswith('Kořist mimo běžný katalog · '):
            review.append(msg)
            continue
        token=msg.split(' · ')[-1]
        if token in known:
            data["loot_categories"].append(msg)
        elif token in groups:
            review.append(msg.replace("Kořist mimo běžný katalog","Prověřit předmět odměny v katalogu"))
        else:
            review.append(msg.replace("Kořist mimo běžný katalog","Prověřit zpracování typu odměny"))
    data["review"]=review


async def catalogue(c):
    await prepare(c)
    c.step("Kontrola světa a dekódování obrázků")
    data=await c.page.evaluate(Path(__file__).with_name('obsah.js').read_text(encoding="utf-8"))
    resolver=await c.page.evaluate("typeof exitDungeon==='function' ? Function.prototype.toString.call(exitDungeon) : ''")
    classify_loot(data,resolver)
    c.row['catalogue']=data
    c.note("OK",", ".join(f"{label} {n}" for label,n in data['counts'].items()))
    for kind,issues in [("CHYBA",data['errors']),("PROVĚŘIT",data['review'])]:
        if issues:
            c.note(kind,' · '.join(issues[:6])+f" (celkem {len(issues)})")


async def dungeons(c):
    await prepare(c)
    p=c.page
    floors=await p.evaluate("Object.entries(DUNGEON_FLOORS).flatMap(([k,d])=>d.floors.map(f=>[k,f.floor,!!f.boss]))")
    if not floors:
        raise AssertionError("Seznam pater je prázdný")
    bad=[]
    for i in range(0,len(floors),10):
        c.step(f"Podzemí · patra {i+1} až {min(i+10,len(floors))} z {len(floors)}")
        bad.extend(await p.evaluate("""fs=>{
          const bad=[];
          for (const [id,floor,boss] of fs){
            try {
              state.dungeon={active:id,floor,cleared:{},loot:[]};showDungeonUI();
              const hud=document.querySelector('#modal.show .depthHero'),panel=document.querySelector('#modalContent');
              if (!hud || !hud.style.backgroundImage.includes('dng_'+id+'.webp') ||
                 !!hud.querySelector('img')!==boss || panel.scrollWidth>panel.clientWidth+3 ||
                 !panel.querySelector('[onclick="exploreDungeonFloor()"]')) bad.push([id,floor]);
            } catch (e) { bad.push([id,floor,e.message]); }
          }
          return bad;
        }""",floors[i:i+10]))
        await p.wait_for_timeout(75)
    c.row['floors']=dict(total=len(floors),bosses=sum(b for _,_,b in floors),bad=bad)
    c.note("OK",f"Zkontrolováno {len(floors)} obrazovek pater, z toho {c.row['floors']['bosses']} s bossem.")
    if bad:
        c.note("CHYBA","Chybné zobrazení pater "+str(bad[:6]))
    await p.evaluate("showDungeonRestPhase()")
    await p.locator(".depthCamp").first.wait_for()


async def journal(c):
    """Událost osady mezi dvěma záznamy hráče nesmí posunout podrobnosti."""
    await prepare(c)
    p=c.page
    await p.evaluate("""()=>{
        const now=Date.now();
        window._logFilter='all';
        state.log=[
            {text:'Nález v bunkru',time:'Den 1, 08:04',timestamp:now-3000,category:'loot',details:{xp:17}},
            {text:'Návrat domů',time:'Den 1, 08:06',timestamp:now-1000,category:'explore',details:{xp:29}}
        ];
        state.settlement.eventLog=[{day:1,name:'Osada',desc:'Oprava střechy',timestamp:now-2000}];
        renderFull();
    }""")
    await tab(c,"char")
    await c.check("Deník obsahuje událost osady bez odkazu na detail hráče",
                  """[...document.querySelectorAll('#tabChar .ch2-log')].some(e=>
                     e.textContent.includes('Oprava střechy')&&!e.hasAttribute('onclick'))""")
    for mode in ("all","player"):
        if mode=="player":
            await c.tap("""#tabChar button[onclick^="window._logFilter='player'"]""")
        for text,amount in [("Nález v bunkru",17),("Návrat domů",29)]:
            c.step("Deník · "+mode+" · "+text)
            await p.locator('#tabChar .ch2-log',has_text=text).tap()
            body=await p.locator('#modal.show #modalContent').inner_text(timeout=3000)
            if text not in body or f"+{amount} XP" not in body:
                raise AssertionError("Detail nesouhlasí s vybraným řádkem deníku")
            await c.tap('#modal.show button[onclick="closeModal()"]')
    await c.tap("""#tabChar button[onclick^="window._logFilter='settlement'"]""")
    await c.check("Filtr Osada neodkazuje na deník hráče",
                  """!document.querySelector('#tabChar .ch2-log[onclick]') &&
                     document.querySelector('#tabChar .ch2-log')?.textContent.includes('Oprava střechy')""")


async def dice_ui(c):
    """Stejné hody na všech displejích. Náhodu řídíme jen během vstupu do hodu."""
    p=c.page
    await prepare(c)
    await p.evaluate("""()=>{
        state.diceHelpSeen=1;state.diceLuck=null;state.companions=[{id:'dog',name:'Rex',hp:50}];
        window.__throw=(values,fn)=>{
            const old=Math.random;
            try {Math.random=()=>values.length?(values.shift()-.5)/20:old();fn()} finally {Math.random=old}
        };
        window.__roll=(values,noHelp=false)=>window.__throw(values,()=>{
            window.__result=null;
            diceRoll({attr:'per',label:'Odhadnout sílu',dc:13,noHelp}).then(r=>window.__result=r);
        });
    }""")
    async def landed(numbers, result):
        await p.locator('.dice-ov.show .dice-go:visible').wait_for(timeout=7000)
        data=await p.evaluate("""()=>{
            const root=document.querySelector('#diceOverlay .dice-box');
            const dice=[...root.querySelectorAll('.dice-die')];
            const current=root.querySelector('.picked .dice-num');
            const hit=root.querySelector('.dt-cells .hit');
            const calc=[...root.querySelectorAll('.calc b')].map(e=>Number(e.textContent));
            const paints=dice.every(e=>{
                const v=e.querySelector('canvas');
                return v && v.offsetWidth>50 && v.getContext('2d').getImageData(v.width/2,v.height/2,1,1).data[3]>0;
            });
            return {rolls:dice.map(e=>Number(e.querySelector('.dice-num').textContent)),
                    picked:Number(current?.textContent),mark:Number(hit?.dataset.n),calc,
                    status:root.dataset.result,painted:paints,wide:root.scrollWidth>root.clientWidth+1,
                    buttons:[...root.querySelectorAll('button')].every(e=>e.offsetHeight>=42&&e.scrollWidth<=e.clientWidth+1)};
        }""")
        if (data["rolls"]!=numbers or data["mark"]!=max(numbers) or data["picked"]!=max(numbers)
                or data["status"]!=result or data["calc"][0]!=max(numbers) or not data["painted"]
                or data["wide"] or not data["buttons"]):
            raise AssertionError("Nesouhlasí kostky, lišta, tlačítka nebo výsledek "+str(data))
        return data["calc"]
    c.step("Dvě kostky, kritický úspěch a vyšší hod společníka")
    await p.evaluate("__roll([7,20])")
    calc=await landed([7,20],"crit")
    await p.locator(".dice-go").tap()
    r=await p.evaluate("window.__result")
    if not r["crit"] or not r["adv"] or not r["success"] or calc!=[20,abs(r["mod"]),r["total"],13]:
        raise AssertionError("Výsledek hodu nesouhlasí se zobrazeným součtem")
    c.step("Kritický neúspěch a dvojitý dotyk při přehození")
    await p.evaluate("__roll([1],true)")
    await landed([1],"fumble")
    check=await p.evaluate("""()=>{
        const re=document.querySelector('.dice-re'),luck=diceLuckLeft();
        __throw([19],()=>{re.click(); re.click()});
        document.querySelector('#diceOverlay').click();
        return [luck-diceLuckLeft(),document.querySelector('#diceOverlay').classList.contains('show')];
    }""")
    if check!=[1,True]: raise AssertionError("Přehození bylo zavřeno předčasně nebo zaplaceno dvakrát")
    await landed([19],"ok")
    await p.locator(".dice-go").tap()
    await c.check("Platí pouze druhý hod","window.__result.rerolled && window.__result.d===19 && window.__result.success")
    c.step("Volba se zámkem, zakázanou akcí, nápovědou a odchodem bez hodu")
    locked=await p.evaluate("""()=>{
        window.__chosen=null;
        diceChoice({title:'Zamčená truhla',guard:250,options:[
          {label:'Hledat klíč okolo',attr:'per',dc:12,disabled:true},{label:'Nechat být'}]
        }).then(x=>window.__chosen=x);
        document.querySelector('.dice-opt[data-i="1"]').click();
        return !!document.querySelector('.dice-lock')&&document.querySelector('.dice-opt').disabled;
    }""")
    if not locked: raise AssertionError("První klepnutí prošlo ochrannou prodlevou")
    await p.locator(".dice-q").tap()
    await p.locator("#diceOverlay .dice-help").wait_for()
    await p.locator(".dice-q").tap()
    await p.locator('.dice-opt[data-i="1"]').tap()
    await c.check("Odchod bez hodu","__chosen.index===1 && __chosen.roll===null && !document.querySelector('#diceOverlay.show')")
    await c.audit()



async def expedition(c):
    """Průzkum a volba cíle na dotykovém displeji včetně režimu naležato."""
    await prepare(c)
    p=c.page
    fits="""()=>[...document.querySelectorAll('#cv2 .cv2-act button,#cv2 .cv2-more,#cv2 .cv2-sub button')].every(b=>{
        const r=b.getBoundingClientRect(), z=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.width>=38 && r.height>=32 && r.left>=0 && r.right<=innerWidth+.5 &&
               r.top>=0 && r.bottom<=innerHeight+.5 && z && b.contains(z);
    })"""
    await p.evaluate("""()=>{
        state.diceHelpSeen=1;
        // Prověř obě větve přípravy boje, se společníkem i bez něj.
        if (innerWidth>=390) state.companions=[{id:'dog',uniqueId:'dog',name:'Pes',hp:50,maxHp:50,level:1,damage:3,defense:1,inCombat:true}];
        state.world.currentLocation='forest_edge';
        show3DExploration();
    }""")
    await p.wait_for_function("window._explore3D?.les && PPLes.point(_explore3D,_explore3D.ve2.hero)")
    await p.evaluate("""()=>{
        const E=_explore3D;
        E.enemies=E.enemies.slice(0,2);
        E.enemies.forEach(v=>Object.assign(v,{enemyId:'mutant_rat',name:'Mutantní krysa'}));
        E.lootItems=E.lootItems.slice(0,2);E.lootRemaining=2;
        E.lootItems.forEach(v=>v.locked=false);
        state.equipped.weapon=ITEMS.find(i=>i.id==='pistol');
        ve2Status();ve2Kick();
    }""")
    await p.wait_for_timeout(600)
    await c.check("Celé ovládání průzkumu reaguje na dotyk",fits)
    await c.check("Volný průzkum bez vedlejšího příběhu a jeho ovládání",
                  "!_explore3D.story && !document.querySelector('#trailQuest') && !window.PPZone")
    async def radar(target):
        await c.tap('.ve2-radar')
        point=await p.evaluate("""()=>{
            const E=_explore3D,b=document.getElementById('ve2big').getBoundingClientRect(), p="""+target+""";
            return [b.x+(17+(p.x+(p.y&1)*.5)*386/39)*b.width/420,b.y+(17+p.y*306/56)*b.height/340];
        }""")
        await p.touchscreen.tap(*point)
    await radar('E.lootItems[0].cell')
    await c.check("Naplánovaná cesta ještě nesebrala bednu","_explore3D.lootRemaining===2 && !_explore3D.inCombat")
    await p.wait_for_function("!_explore3D.ve2.busy && _explore3D.lootItems[0].collected")
    await c.check("Bezpečná cesta otevřela jen vybranou bednu","_explore3D.lootRemaining===1")
    await p.evaluate("window.__oldPos=_explore3D.ve2.hero")
    await radar('E.enemies[0].cell')
    await c.check("Mimo dosah je možné se přiblížit nebo zrušit výběr",
        "document.getElementById('lesFire').disabled && !window.combatState && !_explore3D.inCombat")
    await c.check("Minimapa při míření nezakrývá jméno cíle","!document.querySelector('.ve2-radar').getClientRects().length")
    await c.tap('#lesCancel')
    await c.check("Po zrušení je znovu vidět minimapa","document.querySelector('.ve2-radar').getClientRects().length>0")
    await c.check("Zrušení náhledu ponechá pozici","!document.querySelector('#lesFire') && _explore3D.ve2.hero===__oldPos")
    await p.evaluate("""()=>{_explore3D.enemies[1].alive=false;state.char.level=10;
        _explore3D.enemies[0]._diceMet=true}""")
    await radar('E.enemies[0].cell')
    await c.tap('#lesApproach')
    await enter_combat(c)
    await c.check("Osamělého protivníka hra nezdvojila ani nad 3. úrovní",
        "combatState.units.filter(t=>t.team==='enemy').length===1")
    await p.evaluate("""()=>{
        const cs=combatState,u=cs.units.find(t=>t.isPlayer),foe=cs.units.find(t=>t.team==='enemy');
        cs.terrain=cs.terrain.map(row=>row.map(()=>({type:'empty'})));
        cs.terrain[5][2]={type:'wall',blocked:true};
        cs.terrain[5][1]={type:'fire',damage:5,name:'Oheň'};
        Object.assign(u,{actionsLeft:2,x:2,y:6,acted:false});
        Object.assign(foe,{x:4,y:2});
        cs.units.filter(t=>t.isCompanion).forEach(t=>Object.assign(t,{x:0,y:8}));
        Object.assign(cs,{selectedUnit:u,_turnLocked:false,_actionInProgress:false,combatModifier:null});
        renderHeroesCombatUI();selectAction('move');
    }""")
    await c.check("Ovládání boje není oříznuté",fits)
    await c.check("Karta ukazuje skutečné HP a cesta vynechá překážku i oheň","""()=>{
        const cs=combatState, foe=cs.units.find(t=>t.team==='enemy');
        const path=cv2Route(cs,{x:2,y:3});
        return document.querySelector('#cv2focus strong').textContent===Math.ceil(foe.hp)+' / '+Math.ceil(foe.maxHp)+' HP'
            && path.length===4 && path[0].x===3 && path[0].y===6;
    }""")
    async def at(x,y):
        return await p.evaluate("""([x,y])=>{const b=document.getElementById('cv2c').getBoundingClientRect(),
            m=combatState._cv2G.center(x,y); return [b.x+m.x,b.y+m.y]}""",[x,y])
    await p.wait_for_timeout(650)  # Kamera dojede na nové pole testovací postavy.
    xy=await at(2,3)
    await p.mouse.move(*xy)
    # Na jednom displeji musí náhled fungovat i se zpožděným časovačem.
    if p.viewport_size["width"]==430:
        await p.evaluate("""()=>{
            window.__originalTimeout=window.setTimeout;
            window.setTimeout=(fn,ms,...a)=>window.__originalTimeout(fn,ms===380?2000:ms,...a);
        }""")
    try:
        await p.mouse.down()
        await p.wait_for_timeout(500)
        await p.mouse.up()
    finally:
        await p.evaluate("()=>{if(window.__originalTimeout)window.setTimeout=window.__originalTimeout}")
    await c.check("Podržení jen ukáže trasu","combatState.selectedUnit.actionsLeft===2 && cv2Detail(combatState).path?.length===4")
    await p.touchscreen.tap(*await at(1,5))
    await c.check("První dotyk ohně nezpůsobí zranění ani pohyb",
                  "combatState.selectedUnit.actionsLeft===2 && combatState.selectedUnit.x===2 && cv2Detail(combatState).path?.[0]?.x===1")
    await p.touchscreen.tap(*xy)
    await c.check("Dotyk na dálku odečte jednu akci a obejde překážku",
                  "combatState.selectedUnit.actionsLeft===1 && combatState.selectedUnit.x===3 && combatState.selectedUnit.y===6")
    await p.evaluate("endCombat();closeModal()")
    await p.wait_for_function("!!document.querySelector('#modal.show #ve2c') && !window.combatState")
    await c.check("Ukončení bez výhry nesmaže nepřítele ani historii beden",
                  "_explore3D.enemies[0].alive && !_explore3D.killedEnemies.length && _explore3D.lootRemaining===1 && document.getElementById('exploreLog').textContent.includes('Prohledal')")
    await c.audit()


async def tactics(c):
    await prepare(c)
    p=c.page
    await p.evaluate("""()=>{
        startCombatWithGroup(['mutant_rat','bandit','mutant_rat'].map(id=>({...ENEMIES.find(e=>e.id===id),speed:1})),'explore3d',true);
    }""")
    await enter_combat(c)
    await p.evaluate("""()=>{
        const cs=combatState,u=cs.units.find(a=>a.isPlayer),ts=cs.units.filter(a=>a.team==='enemy');
        cs.combatModifier=null;
        cs.terrain=cs.terrain.map(row=>row.map(()=>({type:'empty'})));
        cs.selectedUnit=u;u.actionsLeft=2;u.acted=false;u.x=2;u.y=6;cs._turnLocked=false;cs._actionInProgress=false;
        ts.forEach((t,i)=>{[t.x,t.y]=[[1,2],[4,3],[3,5]][i];t.hp=t.maxHp=100;});
        renderHeroesCombatUI();selectAction('move');
        window.__hero=u;window.__foe=cv2FocusUnit(cs);
    }""")
    await c.tap('#ttOpen')
    await c.tap('[data-tactic=mark]')
    await c.check("Značka stojí jednu akci a má dva zásahy","__foe.trailMark===2 && __hero.actionsLeft===1")
    await c.tap('#ttOpen')
    await c.check("Jedna akce nestačí na úder, značku nelze vrstvit",
                  "['power','weak','mark'].every(k=>document.querySelector('[data-tactic='+k+']').disabled)")
    await c.tap('.tr-close')
    await p.evaluate("__hero.actionsLeft=2;renderHeroesCombatUI()")
    await c.tap('#ttOpen')
    await c.tap('[data-tactic=weak]')
    await c.check("Oslabení zasáhlo cíl a spotřebovalo obě akce a jednu značku",
                  "__hero.actionsLeft===0 && __foe.trailMark===1 && __foe.trailWeak && __foe.hp<100")
    await c.check("Kryt závisí na směru, oslabení platí jednou a značku využije i společník","""()=>{
        const t=PPTactics, s={log:[],units:[],combatType:'normal',terrain:[[],[{blocked:true}],[]]};
        const u={team:'player',x:0,y:2},a={team:'enemy',x:0,y:0,trailWeak:true};
        if(t.reduce(s,a,u,100)!==35 || t.reduce(s,a,u,100)!==70)return false;
        a.x=2;a.trailMark=1;
        return t.reduce(s,a,u,100)===100 && t.damageAI(s,u,a,100)===135 && t.boost(s,u,a,100,'power')===175;
    }""")


async def field_hp(c):
    await prepare(c)
    await c.check("Úroveň a elita se započtou právě jednou","""()=>{
        const rat=ENEMIES.find(a=>a.id==='mutant_rat'), hp=fieldEnemyHP;
        return rat.hp===120 && hp(rat,'explore3d',1)===78 && hp(rat,'normal',1,2)===156 &&
            hp({...rat,tier:2},'normal',1)===90 && hp({...rat,tier:3},'normal',1)===96 &&
            hp(rat,'explore3d',fieldLevelScale(5))===Math.round(Math.floor(120*1.24)*.65);
    }""")
    await c.check("Předlohy, bossové a speciální režimy zůstaly beze změny","""()=>{
        const e={hp:100,tier:1}, hp=fieldEnemyHP;
        return ['abyss','settlement_raid','dungeon','horde','territory_guard','war_zone'].every(t=>hp(e,t,1.3,2)===260)
            && ['isRaidBoss','isWorldBoss','isBoss','isPreScaled','dungeonGuardian'].every(k=>hp({...e,[k]:true},'normal',1)===100)
            && ENEMIES.filter(a=>a.tier>=4||a.id.includes('boss')).every(a=>hp(a,'normal',1)===a.hp);
    }""")
    await tab(c,'map')
    await c.page.evaluate("confirmTravel('forest_edge')")
    await c.page.wait_for_selector('#journey')
    await c.check("Odpočet, procenta a utajený cíl cesty","""()=>{
        const w=state.world,j=document.getElementById('journey');
        w.travelStart=Date.now()-w.travelDuration/2;updateJourney();
        return j.querySelector('[data-progress]').textContent==='50 %' &&
          j.querySelector('[data-left]').textContent.includes('1:30') &&
          j.textContent.includes('Neznámá lokace') && !j.textContent.includes(getLocName(w.travelTo));
    }""")
    await c.tap('#journey [onclick="cancelTravel()"]')
    await c.check("Vrátit se ukončí cestu","!state.world.traveling && !state.world.travelTo")


def scenarios():
    tests={
        "svet-sudy":aim_at_scenery, "svet-sudy-prvni":partial(aim_at_scenery,opening=True),
        "svet-skody":collapse, "svet-postavy":actor_atlas,
        "svet-prechod":crossing, "svet-obnova":resume_field, "svet-mapy":world_maps, "svet-chuze":walk, "svet-vybava":clothes,
        "svet-stribro":partial(first_shot,amount=5,silver=True),
        "svet-vystrel":first_shot, "svet-luk":partial(first_shot,weapon="bow",kill=True),
        "svet-vyhra":partial(first_shot,weapon="rifle",amount=40,kill=True),
        "sber-boj":partial(field,gather=True),"sber-obnova":timed_reload,"osada-limit":settlement_limit,
        "hrac":player,"taktika":tactics,"odolnost":field_hp,"bedny":partial(field,only_loot=True),
        "start":start,"cesta":partial(travel,choice="adopt"),"zruseni":partial(travel,choice="cancel"),
        "odmitnuti":partial(travel,choice="reject"),"odlozeni":partial(travel,choice="later"),
        "obchod":supplies,"bez-penez":poor,"vyroba":craft,"vyroba-zasoby":craft_materials,"vybava":equipment,
        "urovne":progress,"denik":journal,"odpocinek":rest,"sklad":storage,"sklad-vse":bulk_storage,"okna":windows_race,
        "ukoly":quests,"pruzkum-boj":field,"propast":abyss,"osada":town,"nazev-osady":town_name,"katalog":catalogue,
        "prodej":sale,"dlouhy-sklad":long_storage,"ulozena-cesta":travel_reload,
        "boss":dungeon_boss,"sestavy":groups,"dobeh-tahu":turn_timers,"podzemi-korist":dungeon_rewards,
    }
    out={k:(fn,SIZE) for k,fn in tests.items()}
    for w,h in SCREENS:
        out[f"setkani-{w}"]=(meeting,(w,h))
        out[f"mesto-{w}"]=(city,(w,h))
        out[f"les-{w}"]=(forest,(w,h))
        out[f"vyprava-{w}"]=(expedition,(w,h))
        out[f"kostky-{w}"]=(dice_ui,(w,h))
        out[f"mobil-{w}"]=(mobile,(w,h))
        out[f"podzemi-{w}"]=(dungeons,(w,h))
    from souboje import scenarios as fights   # role „souboje“: boje do konce, párové kombinace
    out.update(fights())
    return out



async def long_storage(c):
    """Nezávislý model dvou skladů. Po každé operaci kontrola obou zůstatků."""
    import random
    rnd=random.Random(c.run.cfg.seed)
    await prepare(c)
    p=c.page
    model={"cloth":[32,4],"wood":[8,15],"metal":[11,0]}
    await p.evaluate("""m=>{for(const [k,[a,b]] of Object.entries(m)){
       state.resources[k]=a;state.settlement.resources[k]=b;
    }}""",model)
    read="""keys=>Object.fromEntries(keys.map(k=>[k,[state.resources[k]||0,state.settlement.resources[k]||0]]))"""
    for n in range(1,81):
        k=rnd.choice(list(model))
        src=rnd.randrange(2)
        qty=rnd.choice([0,1,2,7,50,model[k][src]])
        direction='toSettlement' if src==0 else 'toPlayer'
        c.step(f"{n}/80 · {k} · {direction} · {qty}")
        await p.evaluate("args=>{closeModal();transferResource(...args);closeModal()}",[k,direction,qty])
        moved=min(model[k][src],qty)
        model[k][src]-=moved
        model[k][1-src]+=moved
        if n%20==0:
            await reload_save(c)
        actual=await p.evaluate(read,list(model))
        if actual!=model:
            raise AssertionError(f"Krok {n}, očekáváno {model}, zjištěno {actual}")
        await c.audit()
    c.note("OK","80 přesunů, 4 opakovaná načtení, kontrola tří surovin na obou stranách.")


async def travel_reload(c):
    await prepare(c)
    ev=c.page.evaluate
    c.step("Spuštění cesty a uložení před událostí")
    await ev("confirmTravel('forest_edge')")
    read="""()=>[state.world.travelStart,state.world.travelDuration,state.world.travelTo,
                state.world.scheduledEvents.filter(e=>e.eventId==='stray_dog').map(e=>e.triggerAt)]"""
    before=await ev(read)
    if not before[0] or before[2]!='forest_edge' or len(before[3])!=1:
        raise AssertionError("Cesta se nespustila správně")
    await reload_save(c)
    after=await ev(read)
    if before!=after:
        raise AssertionError(f"Časy cesty, cíl nebo setkání se změnily · {before} → {after}")
    await c.check("Během načítání pokračoval odpočet a postava nedorazila předčasně",
                  "state.world.traveling && state.world.currentLocation==='shelter' && Date.now()-state.world.travelStart>=1500")


async def sale(c):
    await prepare(c)
    ev=c.page.evaluate
    c.step("Zamčené zboží a peníze na obou stranách obchodu")
    await ev("""()=>{
      const item=state.inv.find(i=>i.id==='food');item.count=3;
      state.lockedItems=['food'];window.oldCash=getMoney();window.shopCash=getShopMoney();
      window.priceFood=calculateNpcSellPrice(item.price);sellItem('food',2)
    }""")
    await c.check("Zamčené zásoby se neprodají",
                  "getMoney()===oldCash && getShopMoney()===shopCash && state.inv.find(i=>i.id==='food')?.count===3")
    await ev("closeModal();state.lockedItems=[];sellItem('food',2)")
    await c.check("Po odemčení ubyly dva kusy a obchodník zaplatil přesně jejich cenu",
                  """priceFood>0 && getMoney()>=oldCash+2*priceFood && getShopMoney()===shopCash-2*priceFood &&
                     state.inv.find(i=>i.id==='food')?.count===1""")


async def dungeon_boss(c):
    await prepare(c,"advanced")
    p=c.page
    c.step("Vstup do posledního patra Starého sklepa")
    await p.evaluate("""()=>{
       const f=DUNGEON_FLOORS.old_cellar.floors.find(f=>f.boss);
       window.expectedBoss=f.boss;state.world.currentLocation='old_cellar';
       state.dungeon={active:'old_cellar',floor:f.floor,cleared:{},loot:[]};showDungeonUI();
    }""")
    await c.tap('[onclick="exploreDungeonFloor()"]')
    await enter_combat(c)
    await c.check("Bojiště obsahuje správného strážce patra",
                  "combatState.units.some(u=>u.team==='enemy' && u.enemyId===expectedBoss && u.hp>0)")


async def groups(c):
    await prepare(c,"advanced")
    c.step("Sestavení protivníků všech pater bez spuštění soubojů")
    # Pozorovací bod na předání sestavy do boje. Zůstává pouze v tomto dočasném profilu.
    data=await c.page.evaluate("""()=>{
      const orig=startCombatWithGroup, results=[],bad=[];
      let group;
      try {
        startCombatWithGroup=(units,mode)=>{group={units,mode}};
        for (const [id,d] of Object.entries(DUNGEON_FLOORS)) for(const f of d.floors) {
          const key=id+' / '+f.floor;
          try {
            group=null;
            state.dungeon={active:id,floor:f.floor,cleared:{},loot:[]};
            exploreDungeonFloor();
            if(group?.mode!=='dungeon' || !group.units.length)throw Error('prázdná sestava');
            const units=group.units;
            if(units.some(u=>!u.id || !(u.hp>0) || !Number.isFinite(u.hp) || !Number.isFinite(u.damage)))
              bad.push([key,'neplatná jednotka']);
            if(f.boss && !units.some(u=>u.id===f.boss && u.isBoss))bad.push([key,'chybí boss '+f.boss]);
            for(const e of f.enemies) if(!ENEMIES.some(x=>x.id===e))bad.push([key,'neznámý protivník '+e]);
            results.push({id,floor:f.floor,units:units.map(u=>u.id),boss:f.boss||null});
          } catch(e) {bad.push([key,e.message])}
        }
      } finally { startCombatWithGroup=orig;window.isDungeonCombat=false }
      return {results,bad};
    }""")
    c.row["groups"]=data
    c.note("OK",f"Sestav pro souboje v podzemí {len(data['results'])}.")
    if not data["results"] or data["bad"]:
        c.note("CHYBA","Neplatné sestavy "+str(data["bad"][:8]))
