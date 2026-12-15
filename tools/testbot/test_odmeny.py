"""Úkoly, nábor a obnova uložené postavy v izolovaném mobilním klientovi."""
import unittest
try:
    from . import test_ukoly as base
except ImportError:
    import test_ukoly as base


class Odmeny(unittest.TestCase):
    setUpClass = classmethod(base.Ukoly.setUpClass.__func__)
    tearDown = base.Ukoly.tearDown

    def setUp(self):
        base.Ukoly.setUp(self)
        self.page.set_default_timeout(16000)
        self.js("""()=>{
            window.guestsDisabled=false;
            window.creatingNewCharacter=false;
            checkAchievements();
            closeModal();
            state.timedQuests=[];
            state.char.level=1;
            state.char.totalXP=state.char.xp=0;
            state.money=0;
            state.companions=[];
            state.settlement.settlers=[];
            state.settlement.resources={food:100,water:100};
            state.settlement.prosperity=0;
            state.karma={general:0};
            state.factions={traders:0,raiders:0};
            state.baseItems=[];
            window.mission=(id,loc,goal)=>{
                whereTo(loc);startTimedQuest(id);checkTimedQuestObjectives('location',loc);
                if(id==='rescue_hostage')checkTimedQuestObjectives('combat_victory',loc);
                completeInteractObjective(goal);
                need(state.timedQuests.at(-1).completed,id);
            };
            window.dog=()=>normalizeCompanion({...COMPANIONS.find(c=>c.id==='dog'),uniqueId:'one',
                inventory:[{...ITEMS.find(i=>i.id==='water'),count:3}]});
        }""")

    def reload(self):
        self.page.reload(timeout=60000)
        self.js("window.guestsDisabled=false;window.creatingNewCharacter=false;loadGame();closeModal()")

    def test_signal_a_karma(self):
        self.js("""()=>{
            mission('find_mother','ruined_village','find_mother');
            completeInteractObjective('find_mother');completeTimedQuest('find_mother');
            need(saved().karma.general===15,'karma');
            const total=()=>state.inv.length+state.baseItems.length;
            mission('trace_signal','factory','find_survivor');
            need(total()===1 && ['rare','epic'].includes(state.inv[0].rarity),'předmět');
            completeTimedQuest('trace_signal');
            need(total()===1,'druhá odměna');
            state.inv=[{...ITEMS.find(i=>i.id==='water'),count:150}];
            updateCarryWeight();
            mission('trace_signal','factory','find_survivor');
            need(saved().baseItems.length===1 && !isExclusiveItem(state.baseItems[0]),'sklad');
        }""")
        self.reload()
        self.assertEqual(self.js('[state.karma.general,state.baseItems.length]'),[15,1])

    def test_medik(self):
        self.js("""()=>{
            whereTo('shelter');state.inv=[{...ITEMS.find(i=>i.id==='antibiotics'),count:2}];
            forceHireSettler('medic_s',true);
            need(!state.settlement.settlers.length,'předčasné přijetí');
            startTimedQuest('deliver_medicine');PPUkoly.handOver();PPUkoly.handOver();
            need(hasMedicOffer() && countInventoryItems('antibiotics')===1,'léky');
            const s=state.settlement;
            s.settlers=Array.from({length:getSettlerCap()},()=>({type:'farmer',name:'Test'}));
            forceHireSettler('medic_s',true);
            need(s.settlers.length===getSettlerCap() && hasMedicOffer(),'plná osada');
            s.settlers=[{type:'medic_s',name:'Původní medik'}];
            forceHireSettler('medic_s',true);
            need(s.settlers.length===1 && hasMedicOffer(),'druhý medik');
            s.settlers=[];state.money=0;
            saveGame(true);
        }""")
        self.reload()
        self.js("showSettlersModal()")
        b=self.page.locator('button[onclick*="hireSettler(\'medic_s\', true)"]')
        self.assertIn('zdarma',b.inner_text().lower())
        b.tap()
        self.assertEqual(self.js("""()=>{
            forceHireSettler('medic_s',true);
            const s=JSON.parse(localStorage.survival_hero_save);
            // Odměna Zakladatel za prvního osadníka je oddělená od ceny náboru.
            const founder = ACHIEVEMENTS.find(a=>a.id==='settler').reward.money;
            return [s.settlement.settlers.map(x=>x.type),s.money-founder,hasMedicOffer(),s.settlement.gratefulMedicHired];
        }"""),[['medic_s'],0,False,True])
        self.reload()
        self.assertEqual(self.js("""()=>{
            state.settlement.settlers=[];
            startTimedQuest('deliver_medicine');PPUkoly.handOver();
            forceHireSettler('medic_s',true);
            return [state.timedQuests.filter(q=>q.completed).length,hasMedicOffer(),state.settlement.settlers.length];
        }"""),[2,False,0])

    def test_zachraneny_ceka(self):
        self.js("""()=>{
            state.companions=[dog()];
            mission('rescue_hostage','raider_camp','free_hostage');
            need(saved().waitingCompanions.length===1 && getReputation('traders')===20,'nabídka');
            need(state.companions[0].id==='dog','pes odešel');
        }""")
        self.page.locator('#modal.show [data-recruit]').tap()
        self.page.locator('[onclick="deferCompanionSwap()"]').tap()
        self.reload()
        self.js('showCompanionsInfo()')
        self.page.locator('#modal.show [data-recruit]').tap()
        self.page.locator('#modal.show [data-id="one"]').tap()
        self.js("swapCompanion('one')")
        self.reload()
        self.assertEqual(self.js("""[state.companions.map(c=>c.id),state.waitingCompanions?.length||0,
                          countInventoryItems('water'),getReputation('traders')]"""),[['survivor'],0,3,20])

    def test_vymena(self):
        self.js("""()=>{
            state.companions=[dog(),{...dog(),uniqueId:'dead',isDead:true}];
            const cost=COMPANIONS.find(c=>c.id==='scout').cost;
            state.money=cost;
            hireCompanion('scout');
            need(!document.querySelector('[data-id=dead]'),'mrtvý v nabídce');
            swapCompanion('dead');swapCompanion('chybí');
            need(getMoney()===cost,'platba bez výměny');
            cancelCompanionSwap();
            need(state.money===cost && state.companions[0].id==='dog','odmítnutí');
            hireCompanion('scout');state.money=0;swapCompanion('one');
            need(state.companions[0].id==='dog' && !state.inv.length,'málo peněz');
            state.money=cost;swapCompanion('one');swapCompanion('one');
            const s=saved();
            need(s.money===0 && s.companions[0].id==='scout','výměna');
            need(s.inv.length===1 && s.inv[0].count===3,'vrácení věcí');
        }""")

    def test_denni(self):
        self.js("""()=>{
            state.dailyQuests={lastReset:Date.now(),completed:[],progress:{kills:2,crafted:1},
                quests:['kill_enemies','craft_items','collect_money'].map(id=>({id}))};
            addMoney(10100);
            generateDailyQuests();
            const daily=state.dailyQuests;
            need(daily.progress.kills===2 && daily.progress.crafted===1,'ztráta postupu');
            need(daily.completed.join()==='collect_money','odměna');
            addDailyProgress('kills',1);checkDailyQuests();
            need(daily.completed.length===2,'lovec');
            daily.lastReset=Date.now()-86400000;
            addDailyProgress('crafted',1);
            const next=saved().dailyQuests;
            need(!next.completed.length && next.progress.crafted===1 && next.progress.kills===0,'nový den');
            need(new Set(next.quests.map(q=>q.id)).size===3,'losování');
        }""")

    def test_povest(self):
        self.js("""()=>{
            whereTo('bucovice');
            state.factions.traders=17;
            openAllQuests();
            need(document.querySelector('#quest-faction').textContent.includes('17'),'deník');
            closeModal();
            startTimedQuest('rescue_hostage');
            state.timedQuests[0].endTime=Date.now()-1;
            updateTimedQuests();updateTimedQuests();
            need(getReputation('traders')===2 && saved().timedQuests[0].failed,'selhání');
            startTimedQuest('escape_horde');
            PPUkoly.running('escape_horde').objectives.forEach(o=>o.completed=true);
            completeTimedQuest('escape_horde');completeTimedQuest('escape_horde');
            need(saved().achievements.filter(id=>id==='horde_survivor').length===1,'úspěch');
        }""")

    def test_udalost_a_sklad(self):
        self.js("""()=>{
            whereTo('factory');
            state.inv=[{...ITEMS.find(i=>i.id==='water'),count:200}];
            state.dynamicEvents={currentEvent:'test'};
            const items=['rare_item','rare_armor','rare_weapon','legendary_weapon','ammo','weapon','food','medkit'];
            applyEventOutcome({text:'Test',reward:{items,reputation:{traders:12}}});
            const s=saved();
            need(s.baseItems.length===items.length && s.baseItems.every(i=>!isExclusiveItem(i)),'sklad');
            need(s.factions.traders===12 && s.dynamicEvents.currentEvent===null,'událost');
            need(s.baseItems[1].type==='armor' && s.baseItems[3].rarity==='legendary','kategorie');
        }""")

    def test_prehlad_odmen(self):
        self.js("""()=>{
            const expected={
                kill_enemies:'80 peněz · 30 XP',kill_many:'150 peněz · 60 XP',
                explore_hexes:'50 XP',collect_money:'40 XP',collect_loot:'70 peněz',
                craft_items:'10 dřeva · 5 kovu',cook_food:'25 XP',trade_items:'100 peněz',
                buy_items:'30 XP',feed_companion:'20 XP · 30 peněz',heal_self:'50 peněz'
            };
            state.dailyQuests={lastReset:Date.now(),progress:{},completed:[],
                quests:DAILY_QUEST_POOL.map(({id,name,desc,icon})=>({id,name,desc,icon}))};
            for (const open of [()=>showQuestTrackerDetail('daily'),openAllQuests]) {
                closeModal();open();
                const rows=[...document.querySelectorAll('#modalContent [data-daily-reward]')];
                need(new Set(rows.map(el=>el.dataset.dailyReward)).size===11 &&
                    rows.every(el=>el.textContent===expected[el.dataset.dailyReward]),'náhledy '+rows.length);
            }
            closeModal();
            addDailyProgress('fedCompanion',1);
            const first=state.char.totalXP;
            need(getMoney()===30 && first>=20,'odměna za krmení');
            addDailyProgress('fedCompanion',1);
            need(getMoney()===30 && state.char.totalXP===first,'druhá odměna za krmení');
            const stock=state.settlement.resources;
            const wood=stock.wood||0,metal=stock.metal||0;
            addDailyProgress('crafted',2);
            need(stock.wood===wood+10 && stock.metal===metal+5,'odměna za výrobu');
        }""")

    def test_krmeni_v_okne_pece(self):
        self.js("""()=>{
            whereTo('shelter');state.companions=[dog()];
            // Přítel zvířat se připíše už při náboru, vyhodnotíme ho před krmením.
            checkAchievements();closeModal();state.money=0;
            state.resources.raw_meat=2;
            state.dailyQuests={lastReset:Date.now(),progress:{},completed:[],
                quests:[{id:'feed_companion',name:'Krmitel',desc:'Nakrm společníka'}]};
            showFeedCompanionDialog('one');
        }""")
        food=self.page.locator('#modalContent button[onclick*="raw_meat"]')
        food.tap()
        reward=self.page.locator('#notificationContainer .notification').filter(has_text='Krmitel')
        self.assertIn('XP · 30 peněz',reward.inner_text())
        self.assertTrue(food.is_visible())
        self.assertEqual(self.js("[getMoney(),saved().resources.raw_meat,saved().dailyQuests.completed]"),
                         [30,1,['feed_companion']])
