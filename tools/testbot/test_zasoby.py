"""Regrese inventáře, osady, obchodu a výroby na izolované kopii hry."""
from datetime import datetime
import os
from pathlib import Path
import unittest

from playwright.sync_api import sync_playwright

HRA = Path(__file__).resolve().parents[2] / "hra"

SETUP = """() => {
  Object.assign(state.char,{name:'Kontrola',gender:'male',classId:'survivor'});
  Object.assign(state,{money:2000,confirmed:true,starterToolChosen:true,activeTab:'map',firstTravelDone:true,
    sleepingBagMigrated:true,inv:[],baseItems:[],equipped:{},buildQueue:[],baseCapacity:40,
    achievements:ACHIEVEMENTS.map(a=>a.id),_v63ItemRewardsApplied:ACHIEVEMENTS.map(a=>a.id)});
  state.guide={enabled:false,done:{}};
  state.world.currentLocation='shelter';
  state.time.hours=23;
  window.guestsDisabled=false;
  window.creatingNewCharacter=false;
  const sample=JSON.stringify(state);
  window.resetQA=()=>{
    closeModal();
    const st=JSON.parse(sample);
    for(const k in state) if(!(k in st))delete state[k];
    Object.assign(state,st);
    pendingPickupItem=null;
    updateCarryWeight();
  };
  window.qaItem=(id,count=1,extra={})=>({...ITEMS.find(i=>i.id===id),count,...extra});
  window.qaClick=(selector)=>{
    const el=document.querySelector(selector);
    if(!el||el.disabled)throw Error('Chybí aktivní tlačítko '+selector);
    el.click();
  };
  window.qaBuild=id=>{
    buildUnifiedBuilding(id);
    const q=state.buildQueue.find(x=>x.id===id);
    if(!q)throw Error('Stavba nezačala '+id);
    q.startTime=Date.now()-q.duration-1;
    processBuildQueue();
    if(![...state.base,...state.settlement.buildings].includes(id))throw Error('Stavba nedokončena '+id);
    return state.baseCapacity;
  };
  window.qaTown=()=>{
    state.base=['bed','firepit','generator','workshop'];
    Object.assign(state.settlement,{buildings:['garden','water'],level:7,prosperity:80});
    for(const b of BUILDINGS)for(const k in b.cost)state.settlement.resources[k]=1000;
  };
  window.qaTrade=n=>{
    state.world.currentLocation='mutant_village';
    state.inv=[qaItem('water',n)];
    updateCarryWeight();
    openMutantTrade();
    const offer=document.getElementById('modalContent').innerText;
    qaClick('button[onclick*="buyMutantItem"][onclick*="radaway"]');
    return offer;
  };
}"""

CASES = {
  1: ('Nákup s plným batohem', [2000,0,0], """
    qaTrade(100);
    closeModal();
    saveGame(true);
    loadGame();
    return [state.money,state.inv.filter(i=>i.id==='radaway').length,getGroundLoot().length];
  """),
  2: ('Odolnost zbroje při předání', [12,95], """
    state.companions=[{id:'survivor',uniqueId:'k0',name:'Josef',type:'human',
       level:2,inventory:[],equipped:{},skills:[],hp:55,maxHp:55}];
    state.inv=[12,95].map(durability=>qaItem('leather_armor',1,{durability,maxDurability:100}));
    updateCarryWeight();
    showCompanionInventory('k0');
    for(let i=0;i<2;i++)qaClick('button[onclick^="transferToCompanion"]');
    saveGame(true);
    loadGame();
    return state.companions[0].inventory.flatMap(i=>Array(i.count||1).fill(i.durability)).sort((a,b)=>a-b);
  """),
  4: ('Potraviny s napájeným kryogenním skladem', [10,1], """
    qaTown();
    qaBuild('storage');
    qaBuild('cryo');
    if(calculatePowerBalance()<0)throw Error('Chybí elektřina');
    state.time.days=7;
    state.foodTimestamps={raw_meat:5};
    state.resources.raw_meat=10;
    state.inv=[qaItem('cooked_meat',1,{obtainedDay:3})];
    checkFoodSpoilage();
    return [state.resources.raw_meat,state.inv.find(i=>i.id==='cooked_meat')?.count??0];
  """),
  5: ('Odpad z jedné porce', [1,1,1], """
    state.inv=[qaItem('cooking_pot')];
    state.resources.raw_meat=1;
    state.time.days=1;
    openCookingMenu();
    qaClick('button[onclick*="cook("][onclick*="cooked_meat"]');
    return [5,6,7].map(day=>{
      state.time.days=day;
      checkFoodSpoilage();
      return state.inv.filter(i=>i.id==='spoiled_food').reduce((n,i)=>n+(i.count??1),0);
    });
  """),
  6: ('Kapacita mezi stavbou, demolicí a novou stavbou', [40,70,40,70], """
    qaTown();
    const a=state.baseCapacity,b=qaBuild('storage');
    demolishBuilding('storage');
    qaClick('button[onclick^="confirmDemolish"]');
    return [a,b,state.baseCapacity,qaBuild('storage')];
  """),
  7: ('Obsazená místa a zbroj ponechaná v batohu', [70,1], """
    qaTown();
    qaBuild('storage');
    state.baseItems=Array.from({length:70},(_,i)=>qaItem('leather_armor',1,{durability:i+10,maxDurability:100}));
    state.inv=[qaItem('leather_armor')];
    updateCarryWeight();
    showStorageModal();
    qaClick('#storageTabPlayer');
    qaClick('button[onclick^="storeInBase"]');
    return [state.baseItems.length,state.inv.filter(i=>i.id==='leather_armor').length];
  """),
  8: ('Zbytková radiace po obou pořadích výroby', [10,10], """
    return [true,false].map(first=>{
      resetQA();
      state.inv=[qaItem('alchemy_set')];
      Object.assign(state.resources,{herbs:50,chemicals:40});
      state.status.radiation=80;
      const b=()=>{openAlchemyMenu();qaClick('button[onclick*="brew("][onclick*="antidote"]')};
      const c=()=>{showCraftDetail('antidote');qaClick('button[onclick*="craftItem("]')};
      (first?b:c)();
      (first?c:b)();
      for(let i=0;i<2;i++){
        const dose=state.inv.find(x=>x.effect==='radiation'&&x.value<0);
        if(!dose)throw Error('Chybí dávka');
        useItem(dose.id);
      }
      return state.status.radiation;
    });
  """),
  9: ('Výroba pochodně s volným půlkilem', [49.5,50], """
    state.inv=[qaItem('water',99)];
    state.world.currentLocation='mutant_village';
    Object.assign(state.resources,{wood:40,cloth:40,fuel:40});
    updateCarryWeight();
    showCraftDetail('torch');
    const btn=document.querySelector('button[onclick*="craftItem("]');
    if(!btn)throw Error('Chybí tlačítko výroby');
    if(!btn.disabled)btn.click();
    return [calculateCurrentWeight(),state.maxCarryWeight];
  """),
  10: ('Energie po jídle a pití při vyčerpání', [0,0], """
    state.overfed={};
    state.inv=[qaItem('food'),qaItem('water')];
    Object.assign(state.status,{hunger:95,thirst:95,energy:20});
    useItem('food');
    const before=state.status.energy;
    useItem('water');
    if(state.inv.length||!state.overfed.hungerEnd||!state.overfed.thirstEnd)throw Error('Chybí jeden z postihů');
    return [before,state.status.energy];
  """),
  11: ('Příděl látky při morálce 0, 1, 29 a 50 procent', [3,3,3,4], """
    const prev=Math.random;
    try{
      return [0,1,29,50].map(morale=>{
        resetQA();
        Math.random=()=>.68;
        state.settlement.morale=morale;
        state.settlement.settlers=[{type:'scavenger_s',name:'Karel',level:1,skillLevel:1,hp:100}];
        state.settlement.resources.cloth=0;
        processSettlerProduction();
        return state.settlement.resources.cloth;
      });
    }finally{Math.random=prev}
  """),
  12: ('Denní stav vody po spotřebování jedné lahve',[2,1,0,0], """
    state.base=['storage'];
    state.settlement.buildings=[];
    state.settlement.level=3;
    state.settlement.settlers=Array.from({length:3},(_,i)=>({name:'Jan '+i,type:'guard',skillLevel:1,hp:100,level:1}));
    Object.assign(state.settlement.resources,{water:0,food:100});
    state.baseItems=[qaItem('water')];
    // Měříme pouze spotřebu. Náhodný zlatý den by přidal 30 jednotek vody.
    state.settlement.lastEventTime=Date.now();
    if(calculateSettlementConsumption().water!==3)throw Error('Změněná spotřeba vody');
    return [2,3,4,5].map(day=>{
      state.time.days=day;
      updateSettlementDaily();
      return state.settlement.resources.water;
    });
  """),
  13: ('Nabídka Radaway odpovídá účinku', True, """
    state.status.radiation=75;
    const offer=qaTrade(90);
    const label=offer.match(/Radaway[^0-9]{0,20}([0-9]+)/i);
    if(!label)throw Error('Změnil se popis nabídky');
    closeModal();
    useItem('radaway');
    return Number(label[1])===75-state.status.radiation;
  """),
  14: ('Obrázek počáteční výbavy postavy Přeživší',True, """
    state.confirmed=false;
    state.char.points=0;
    state.starterToolChosen=false;
    state.char.name='PokusQA';
    await confirmCharacter();
    if(!state.confirmed)throw Error('Postava nevznikla');
    if(!state.equipped?.weapon){
      state.equipped.weapon=state.inv.find(x=>x.type==='weapon');
    }
    const kit=PPSatna.outfit();
    if(!kit?.item)throw Error('Chybí počáteční vybavení');
    if(!kit.icon)return false;
    try{await kit.icon.decode()}catch{}
    return kit.icon.naturalWidth>0;
  """),
}

# Doprovodné případy hlídají platné akce i návrat k uložené hře.
CASES.update({
  15: ('Platný nákup včetně načtení', [1920,1,0], """
    qaTrade(90);
    closeModal();
    loadGame();
    return [state.money,state.inv.find(i=>i.id==='radaway')?.count,getGroundLoot().length];
  """),
  16: ('Vracení zbroje jednotlivě i při odchodu', [[12,95],[12,95]], """
    return [false,true].map(all=>{
      resetQA();
      const c={id:'survivor',uniqueId:'c1',name:'Josef',type:'human',level:2,
        inventory:[],equipped:{},skills:[],hp:55,maxHp:55};
      state.companions=[c];
      state.inv=[95,12].map(durability=>qaItem('leather_armor',1,{durability,maxDurability:100}));
      transferToCompanion('c1',0);
      transferToCompanion('c1',0);
      if(all)returnCompanionInventory(c);
      else {
        transferFromCompanion('c1',0);
        transferFromCompanion('c1',0);
      }
      return state.inv.filter(i=>!i._ownedByCompanion).map(i=>i.durability).sort((a,b)=>a-b);
    });
  """),
  17: ('Slučitelný předmět v plném skladu', [70,3,1], """
    state.base=['storage'];
    state.baseCapacity=70;
    state.baseItems=[...Array.from({length:69},()=>qaItem('leather_armor')),qaItem('water',2)];
    state.inv=[qaItem('water',2)];
    storeInBase(0,1);
    return [state.baseItems.length,state.baseItems.at(-1).count,state.inv[0]?.count];
  """),
  18: ('Výroba přesně na hranici a bez ztráty surovin při odmítnutí', [50,1,True], """
    state.world.currentLocation='mutant_village';
    state.inv=[qaItem('water',98)];
    Object.assign(state.resources,{wood:40,cloth:40,fuel:40});
    craftItem('torch');
    const before=JSON.stringify(state.resources);
    craftItem('torch');
    return [calculateCurrentWeight(),state.inv.filter(i=>i.id==='torch').length,before===JSON.stringify(state.resources)];
  """),
  19: ('Po zbourání se při načtení sklad nevrátí', [40,False,1], """
    qaTown();qaBuild('storage');
    state.baseItems=[qaItem('water')];
    confirmDemolish('storage');
    saveGame(true);
    loadGame();
    return [state.baseCapacity,!!hasBuilding('storage'),state.baseItems.length];
  """),
  20: ('Sklady ve starém uložení a prázdné položky', [120,1,1,False,True], """
    state.base=['warehouse','storage','generator'];
    state.settlement.buildings=['storage','cryo_storage'];
    state.baseItems=[qaItem('water',0),qaItem('food',1)];
    state.inv=[qaItem('cooked_meat',0),{id:'antidote',type:'consumable',effect:'radiation',value:-40,count:2}];
    saveGame(true);
    loadGame();
    return [state.baseCapacity,state.baseItems.length,
      [...state.base,...state.settlement.buildings].filter(i=>i==='storage').length,
      state.inv.some(i=>i.id==='cooked_meat'),
      state.inv.some(i=>i.id!=='antidote'&&i.value===-40&&i.count===2)];
  """),
  21: ('Kryogenní sklad bez proudu', [True,6], """
    state.base=['cryo'];state.settlement.buildings=[];
    state.time.days=7;
    state.foodTimestamps={raw_meat:5};state.resources.raw_meat=10;
    checkFoodSpoilage();
    return [calculatePowerBalance()<0,state.resources.raw_meat];
  """),
  22: ('Série výrobků a dvojitá výroba', [[2,49.6,8],[0,49.5,0],[4,49.7,8]], """
    const skill=window.getSkillTreeBonus;
    try{
      return [[98,false],[99,true],[97,true]].map(([water,bonus])=>{
        resetQA();
        state.world.currentLocation='mutant_village';
        state.inv=[qaItem('water',water)];
        Object.assign(state.resources,{herbs:50,chemicals:40});
        window.getSkillTreeBonus=key=>key==='doubleCraft'?Number(bonus):skill(key);
        craftItem('antidote',2);
        return [state.inv.find(i=>i.id==='antidote')?.count??0,Number(calculateCurrentWeight().toFixed(2)),50-state.resources.herbs];
      });
    }finally{window.getSkillTreeBonus=skill}
  """),
})


class Zasoby(unittest.TestCase):
    def test_inventar_a_osada(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
            context = browser.new_context(offline=True, service_workers='block', locale='cs-CZ',
                timezone_id='Europe/Prague', viewport={'width':390, 'height':844}, has_touch=True, is_mobile=True)
            prefix = HRA.as_uri() + '/'
            context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(prefix) else r.abort())
            context.route_web_socket('**/*', lambda ws: ws.close())
            p = context.new_page()
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.set_default_timeout(90000)
            p.goto((HRA/'index.html').as_uri(),wait_until='domcontentloaded')
            p.clock.set_fixed_time(datetime.fromisoformat('2026-12-15T23:00:00+01:00'))
            p.evaluate(SETUP)
            for key, (title, expected, body) in CASES.items():
                with self.subTest(id=key, nazev=title):
                    actual = p.evaluate('async()=>{resetQA();'+body+'}')
                    self.assertEqual(expected, actual)
            with self.subTest(id=3, nazev='Kapacita a obsah po obnovení stránky'):
                p.evaluate("""()=>{
                  resetQA();qaTown();qaBuild('storage');qaBuild('cryo');
                  state.inv=[qaItem('water',3)];
                  state.baseItems=Array.from({length:75},(_,n)=>qaItem('leather_armor',1,{durability:5+n,maxDurability:100}));
                  if(state.baseCapacity!==120)throw Error('Chyba již před obnovením stránky');
                  saveGame(true);
                }""")
                p.reload(wait_until='domcontentloaded')
                p.wait_for_function("state.char?.name==='Kontrola'")
                self.assertEqual([75,120],p.evaluate("[state.baseItems.filter(i=>i.id==='leather_armor').length,state.baseCapacity]"))
            browser.close()
            self.assertEqual([], errors)


if __name__ == '__main__':
    unittest.main()
