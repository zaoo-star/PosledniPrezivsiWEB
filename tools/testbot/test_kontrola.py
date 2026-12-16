"""Mobilní regrese mapy, skladu a společníků v izolované hře bez sítě."""
from datetime import datetime
import unittest

try:
    from . import test_litava as base
except ImportError:
    import test_litava as base


class Kontrola(unittest.TestCase):
    setUpClass = classmethod(base.Litava.setUpClass.__func__)
    tearDown = base.Litava.tearDown

    def start(self, lang='en'):
        base.Litava.start(self, lang)
        self.p.set_viewport_size(dict(width=320, height=710))
        self.js("""()=>{
            window.guestsDisabled=false;window.creatingNewCharacter=false;
            state.companions=['dog','scout'].map(id=>normalizeCompanion({
                ...COMPANIONS.find(c=>c.id===id), uniqueId:'test'+id,
                loyalty:54,hp:30,maxHp:40,inCombat:true,inventory:[],skillPoints:0
            }));
            state.world.visitedLocations=['shelter','old_orchard'];
            state.world.revealedLocations=[];
            state.settlement.settlers=[];
            Object.assign(state.settlement.resources,{food:6,water:10,wood:50});
            window.saved=()=>JSON.parse(localStorage.survival_hero_save);
            closeModal();
        }""")
        return self.js

    def modal(self):
        self.p.wait_for_timeout(240)
        self.assertTrue(self.js("""()=>{
            const el=document.querySelector('#modal.show .modal-content');
            return !!el && el.scrollWidth<=el.clientWidth+1;
        }"""))
        return self.p.locator('#modalContent').inner_text()

    def check_map(self, lang):
        j = self.start(lang)
        self.p.set_viewport_size(dict(width=360, height=740))
        j("""()=>{
            state.world.currentLocation='old_orchard';
            state.hideOnlinePlayers=false;state.money=450;
            window.ensureAvatarsLoaded=async()=>{};
            const traveller={name:'Pes',travelFrom:'shelter',travelTo:'old_orchard',level:4,
                travelStart:Date.now()-4000,travelDuration:240000,progress:.25,isReallyOnline:false};
            window.travelingPlayers=[traveller,
                {...traveller,name:'Skrytý',travelFrom:'old_farm',travelTo:'hospital'},
                {...traveller,name:'Hotovo',travelStart:Date.now()-400000}];
            renderGame();closeModal();
        }""")
        self.p.wait_for_timeout(400)
        self.assertEqual(j('visibleTravellers().map(t=>t.name)'), ['Pes'])
        self.p.locator('.wm-tile[data-loc="shelter"]').tap(timeout=4000)
        self.p.wait_for_timeout(260)
        self.assertIn('SET OUT' if lang == 'en' else 'VYRAZIT', self.p.locator('body').inner_text().upper())
        if self.p.locator('dialog[open]').count():
            self.p.locator('dialog[open] button').first.tap()
        j('closeModal()')
        self.p.locator('.pp-road-list').tap()
        menu = self.modal()
        self.assertIn('Pes', menu)
        self.assertIn('Your Shelter' if lang == 'en' else 'Tvůj úkryt', menu)
        self.assertNotIn('Skrytý', menu)
        self.p.locator('.pp-road-row').first.tap()
        detail = self.modal().lower()
        self.assertIn('travelled' if lang == 'en' else 'ujeto', detail)
        self.assertNotIn('25%', detail)
        self.assertEqual(j("()=>{state.hideOnlinePlayers=true;return visibleTravellers().length}"), 0)

    def test_map_en(self):
        self.check_map('en')

    def test_map_cs(self):
        self.check_map('cs')

    def test_storage_and_reload(self):
        j = self.start()
        j("""()=>{
            state.inv=[{id:'settlement_water',count:1,value:20,_partial:true,effect:'thirst',
                type:'consumable',name:'Zásoby vody (zbytek)',weight:0.5}];
            state.resources.wood=1;
            saveGame(true);transferResource('wood','toPlayer',1);showStorageModal();
        }""")
        self.assertEqual(j('[saved().resources.wood,saved().settlement.resources.wood]'), [2,49])
        self.assertIn('Water', self.modal())
        self.p.locator('button[aria-label="Water · Take 1"]').tap()
        self.assertEqual(j('saved().settlement.resources.water'), 9)
        self.assertTrue(j("""Array.from(document.querySelectorAll('.pp-rations button'))
            .every(b=>b.getBoundingClientRect().height>=44)"""))
        self.p.reload(timeout=90000)
        j('window.guestsDisabled=false;window.creatingNewCharacter=false;loadGame();closeModal()')
        self.assertEqual(j('[state.resources.wood,state.settlement.resources.water]'), [2,9])
        self.assertEqual(j("state.inv.filter(i=>i.id==='settlement_water').map(i=>[i.value,i.count])"),
                         [[20,1],[40,1]])
        j("transferSettlementResource('water',1);transferSettlementResource('water',1)")
        self.assertEqual(j('[state.settlement.resources.water,getTotalWaterCount()]'), [10,0])
        self.assertEqual(j("state.inv.find(i=>i.id==='settlement_water').value"), 20)
        j("""()=>{
            state.world.traveling=true;transferResource('wood','toPlayer',1);transferAllToPlayer();
            state.world.traveling=false;state.world.currentLocation='old_orchard';
            transferSettlementResource('water',-1);transferAllToSettlement();
        }""")
        self.assertEqual(j('[state.resources.wood,state.settlement.resources.water]'), [2,10])

    def test_balance(self):
        j = self.start('cs')
        j("""()=>{
            state.settlement.settlers=['farmer','water_carrier','trader_s'].map((type,i)=>({
                type,skillLevel:3,name:'Obyvatel '+i
            }));
            state.settlement.buildings=['garden','water','farmland'];
            state.inv=[{bonus:'food'},{bonus:'water',type:'tool'}];
            state.settlement.specialization=SETTLEMENT_SPECIALIZATIONS.find(s=>s.bonus.foodBonus).id;
        }""")
        for resource, call, label in [('food','showSettlementFoodInfo','Základní sběr'),
                                      ('water','showSettlementWaterInfo','Přírodní zdroj vody')]:
            before = j('JSON.stringify(state.settlement.resources)')
            j("closeModal();"+call+"()")
            self.assertIn(label, self.modal())
            amounts = j("Array.from(document.querySelectorAll('[data-daily]'),e=>+e.dataset.daily)")
            self.assertEqual(sum(amounts), j("calculateSettlementBalance()."+resource))
            self.assertEqual(before, j('JSON.stringify(state.settlement.resources)'))

    def test_formation(self):
        j = self.start()
        j('showFormationSetup()')
        self.assertIn('Left flank', self.modal())
        dog = self.p.locator('select[data-member="testdog"]')
        scout = self.p.locator('select[data-member="testscout"]')
        self.assertEqual([dog.input_value(),scout.input_value()], ['left_side','right_side'])
        dog.select_option('right_side')
        self.assertEqual(scout.input_value(), 'left_side')
        scout.select_option('excluded')
        dog.select_option('front_mid')
        self.assertEqual(self.p.locator('[onclick="confirmPreCombatSetup()"]').count(), 0)
        self.p.locator('[onclick="savePartyFormation()"]').tap()
        self.assertEqual(j('saved().savedCompanionPositions.testdog.id'), 'front_mid')
        self.assertTrue(j('saved().savedCompanionPositions.testscout.excluded'))
        j("""showPreCombatSetup([{name:'Test',isBoss:true,hp:100}], 'normal')""")
        self.assertEqual([dog.input_value(),scout.input_value()], ['front_mid','excluded'])
        self.assertEqual(self.p.locator('[onclick="confirmPreCombatSetup()"]').count(), 1)
        j('resetCompanionPositions()')
        self.assertEqual([dog.input_value(),scout.input_value()], ['left_side','right_side'])

    def test_companion_quest(self):
        j = self.start()
        j("""()=>{
            window.dog=state.companions[0];
            triggerCompanionQuest('dog',COMPANION_QUESTS.dog.chapters[0]);
            completeCompanionQuest('dog');closeModal();showCompanionsInfo();
        }""")
        self.assertTrue(j('!!dog.activeQuest'))
        self.assertIn('Find the old collar', self.modal())
        j("""()=>{
            closeModal();state.world.currentLocation='old_farm';
            checkCompanionQuestObjectives('location','old_farm');checkCompanionQuestItemPickup();
            autoCheckCompanionQuestObjectives();
        }""")
        self.assertEqual(j('[dog.level,dog.xp,dog.loyalty,dog.skillPoints]'), [2,50,79,2])
        self.assertEqual(j('saved().companions[0].level'), 2)
        self.assertIn('Tracking', self.modal())
        j("""completeCompanionQuest('dog');addCompanionLoyalty(dog,-10);addCompanionLoyalty(dog,10)""")
        self.assertEqual(j('[dog.skillPoints,dog.unlockedSkills]'), [2,['tracking']])
        j('closeModal();showCompanionSkillTree("testdog")')
        text = self.modal()
        self.assertIn('Loyalty rewards',text)
        self.assertIn('level 4',text)
        j('closeModal();showCompanionSynergies()')
        self.assertIn('Ambush risk −10%',self.modal())

    def test_companion_levels(self):
        j = self.start('cs')
        j("""()=>{
            window.dog=state.companions[0];
            dog.level=14;dog.loyalty=98;dog.xp=COMPANION_XP_TABLE[14]+COMPANION_XP_TABLE[15];
            checkCompanionLevelUp(dog);
            addCompanionLoyalty(dog,-55);addCompanionLoyalty(dog,55);
        }""")
        self.assertEqual(j('[dog.level,dog.xp,dog.loyalty,dog.skillPoints,dog.maxHp]'), [16,0,100,6,60])
        j('closeModal();showCompanionSkillTree("testdog")')
        self.assertIn('Odměny za loajalitu', self.modal())



    def test_item_previews(self):
        j = self.start()
        j("""()=>{
            state.companions=[];
            state.inv=['bandage','water','food','medkit'].map(id=>({...ITEMS.find(i=>i.id===id),count:3}));
            checkAchievements();renderFull();closeModal();state.status.thirst=96;state.status.hunger=50;state.char.maxHp=calculateMaxHp();state.char.hp=state.char.maxHp-7;
            state.trainingBonuses={survival:.2};
            window.healed=0;
            const progress=window.addDailyProgress;
            window.addDailyProgress=(key,amt)=>{if(key==='healed') healed+=amt;return progress(key,amt)};
            confirmUseItemByIndex(0);
        }""")
        text = self.modal()
        for part in ['Injury care +15 HP','HP (+7 HP)','0.2 kg','0.6 kg','Treats']:
            self.assertIn(part,text)
        self.p.locator('#modalContent button[onclick*="useItem("]').first.tap()
        self.assertEqual(j('[healed,state.inv[0].count]'),[7,2])
        self.assertIn('+7 HP',self.modal())
        j('closeModal();confirmUseItemByIndex(1)')
        text = self.modal()
        self.assertIn('96 → 130% (+34%)',text)
        self.assertIn('1.5 kg',text)
        self.assertIn('Energy −15%',text)
        self.p.locator('#modalContent button[onclick*="showPartialUseDialog"]').tap()
        self.assertIn('quarter',self.modal())
        self.p.locator('#modalContent button[onclick*="partialUseItem(1, 100)"]').tap()
        # Spusť i další aktualizaci HUD, která dříve rušila přebytek okamžitě.
        self.p.wait_for_timeout(1200)
        self.assertGreater(j('state.status.thirst'), 128)
        self.assertEqual(j('[state.overfed.thirstInitial,state.inv[1].count]'),[30,2])
        j('state.overfed.thirstStart=Date.now()-300000;state.overfed.thirstEnd=Date.now()+300000;processOverfedDebuffs(1)')
        self.assertAlmostEqual(j('state.status.thirst'),115,delta=.3)
        j("""()=>{
            closeModal();state.exoticBonuses={foodBoost:1};state.status.hunger=20;
            confirmUseItemByIndex(2);
        }""")
        self.assertIn('20 → 104%',self.modal())
        self.assertEqual(j('state.exoticBonuses.foodBoost'),1)
        j("closeModal();useItem('food',2)")
        self.assertEqual(j('[Math.round(state.status.hunger),state.exoticBonuses.foodBoost]'),[104,0])
        self.assertEqual(j('excessEnergyCost("hunger",104)'),10)

    def test_partial_meal(self):
        j = self.start()
        result = j("""()=>{
            state.inv=[{...ITEMS.find(i=>i.id==='food'),count:2,secondary:{hp:10,energy:6}}];
            state.status.hunger=20;state.status.energy=30;state.char.hp=20;
            partialUseItem(0,50);
            const rest=state.inv.find(i=>i._partial);
            const first=[rest.value,rest.secondary.hp,rest.secondary.energy,state.inv[0].count];
            closeModal();useItem(rest.id,state.inv.indexOf(rest));
            return [first,state.char.hp,state.status.energy,state.status.hunger,state.inv.length,state.inv[0].count];
        }""")
        self.assertEqual(result,[[17,5,3,1],30,36,55,1,1])
        j("""()=>{
            closeModal();const id=Object.keys(PERISHABLE_FOOD)[0];state.time.days=1000;
            state.inv=[{id,type:'consumable',effect:'hunger',value:25,count:1,obtainedDay:1}];
            partialUseItem(0,50);
        }""")
        self.assertEqual(j('[Math.round(state.status.hunger),state.inv[0].value]'),[55,25])

    def test_buy_and_craft(self):
        j = self.start('cs')
        j("""()=>{
            state.resources.cloth=32;state.money=5000;
            state.world.currentLocation='shelter';state.inv=[];
            updateCarryWeight();showBuyDialog('water');
        }""")
        self.assertIn('0,5 kg', self.modal())
        self.p.locator('#modalContent button[onclick="changeBuyAmount(1)"]').tap()
        self.assertIn('2× · 1 kg', self.modal())
        j('closeModal();showCraftDetail("bandage")')
        text = self.modal()
        self.assertIn('Ošetření zranění +15 HP',text)
        self.assertNotIn('+15%',text)
        self.p.locator('.pp-batches button').nth(2).tap()
        self.assertIn('2× · 0,4 kg', self.modal())
        j("closeModal();state.inv=[{...ITEMS.find(i=>i.id==='radio')}];showToolOptionsByIndex(0)")
        self.assertIn('Naladit rádio'.upper(),self.modal().upper())

    def supplies(self, lang='en'):
        j = self.start(lang)
        j("""()=>{
            window.it=(id,count=1,extra={})=>({...ITEMS.find(i=>i.id===id),count,...extra});
            state.companions=[];state.equipped={};state.char.classId='survivor';state.char.attrs.str=5;
            state.base=['market','workshop'];state.money=3000;
            state.inv=[it('bandage',4),it('water',3),it('water',1,{_partial:true,value:25}),
                it('worn_jacket',1,{durability:38,maxDurability:100})];
            state.stashes={shelter:[it('water',2),it('food',10),it('worn_jacket',1,{durability:51,maxDurability:100})],
                old_orchard:[it('water',1)]};
            state.resources.cloth=45;state.resources.wood=48;
            window.atHome=()=>{state.world.currentLocation='shelter';state.world.traveling=false};
            atHome();renderFull();closeModal();updateCarryWeight();saveGame(true);
        }""")
        return j

    def reload_saved(self):
        self.p.reload(timeout=90000)
        self.js('window.guestsDisabled=false;window.creatingNewCharacter=false;loadGame();closeModal()')

    def test_stash_reload(self):
        j = self.supplies()
        j('openStashMenu("put")')
        self.assertIn('Opened',self.modal())
        self.p.locator('.pp-cache-row').nth(2).locator('button').last.tap()
        self.assertEqual(j("saved().stashes.shelter.map(i=>i.value)"), [50,35,None,25])
        j('showAllStashes()')
        self.assertIn('You are here', self.modal())
        self.p.locator('.pp-cache-group').first.locator('.pp-cache-row').nth(2).locator('button').last.tap()
        self.assertEqual(j("saved().inv.filter(i=>i.id==='worn_jacket').map(i=>i.durability)"), [38,51])
        self.assertTrue(j("takeFromStashByKey('shelter',2)"))
        self.reload_saved()
        self.assertEqual(j("state.inv.filter(i=>i.id==='water').map(i=>[i.count,i.value]).sort()"),[[1,25],[3,50]])
        self.assertEqual(j("state.inv.filter(i=>i.id==='worn_jacket').map(i=>i.durability).sort()"),[38,51])
        self.assertEqual(j("state.stashes.shelter[0].count"),2)

    def test_stash_limits(self):
        j = self.supplies('cs')
        j('state.inv=[it("water",97)];openStashMenu()')
        self.assertIn('MÍSTNÍ SKRÝŠ',self.modal().upper())
        self.assertTrue(j("""[...document.querySelectorAll('.pp-cache button')].every(b=>
            b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth+1)"""))
        self.p.locator('.pp-cache-row').first.locator('button').first.tap()
        qty = self.p.locator('#stashQtyInput')
        submit = self.p.locator('#stashConfirm')
        for bad in ['0','-1','1.5','3','']:
            qty.fill(bad)
            self.assertTrue(submit.is_disabled())
        self.p.locator('[onclick="adjustStashQty(Infinity)"]').tap()
        self.assertIn('49,5 kg / 50 kg',self.modal())
        submit.tap()
        self.assertEqual(j('[saved().inv[0].count,saved().stashes.shelter[0].id]'),[99,'food'])
        self.assertFalse(j("takeFromStashByKey('old_orchard',0)"))
        self.assertFalse(j('takeFromStash(0,1)'))
        self.assertFalse(j('putInStash(0,-1)'))
        self.assertFalse(j('putInStash(0,0)'))
        self.assertFalse(j('putInStash(0,1.3)'))
        j('openStashMenu("put");showStashQuantity("put",0,99);state.world.currentLocation="old_orchard"')
        self.p.locator('#stashConfirm').tap()
        self.assertEqual(j("state.inv[0].count"),99)
        self.assertEqual(j("state.stashes.old_orchard[0].count"),1)
        j('atHome();state.world.traveling=true')
        self.assertFalse(j("putInStash(0,1)"))
        self.assertFalse(j("takeFromStashByKey('shelter',0)"))

    def test_stack_properties(self):
        j = self.supplies()
        j("""()=>{
            state.inv=[it('water',4,{secondary:{energy:4},fromCaravan:true,obtainedDay:2}),it('water',2),it('water',1,{obtainedDay:1})];
            splitStack(0,2);
        }""")
        self.assertEqual(j('[state.inv[3].secondary.energy,state.inv[3].fromCaravan,state.inv[3].obtainedDay]'),[4,True,2])
        self.reload_saved()
        self.assertEqual(j("state.inv.filter(i=>i.id==='water').length"),4)
        j('mergeInventoryStacks()')
        self.assertEqual(j("state.inv.filter(i=>i.id==='water').length"),3)
        self.assertEqual(j("state.inv.find(i=>i.fromCaravan).count"),4)
        self.assertEqual(j("state.inv.find(i=>i.obtainedDay===1).count"),1)

    def test_purchase_confirm(self):
        j = self.supplies()
        price = j("""()=>{
            const w=it("water");state.money=calculateItemPrice(w.price,w.rarity);
            showBuyDialog("water");return state.money;
        }""")
        self.assertIn("Unit price",self.modal())
        self.assertGreater(price,0)
        self.assertEqual(j('[currentBuyMax,state.inv[1].count]'),[1,3])
        self.assertIn("0.5 kg",self.modal())
        self.p.locator('#modalContent button[onclick^="buyItem(window.currentBuyItem"]').tap()
        self.assertEqual(j("""[saved().money,saved().inv.filter(i=>i.id==='water'&&!i._partial)
              .reduce((n,i)=>n+i.count,0),saved().inv.find(i=>i._partial).value]"""),[0,4,25])
        j('showBuyDialog("water")')
        self.assertIn('Missing coins',self.modal())
        self.assertTrue(self.p.locator('#modalContent button[onclick^="buyItem(window.currentBuyItem"]').is_disabled())

    def test_buy_limits(self):
        j = self.supplies('cs')
        j("""()=>{
            showBuyDialog('water');buyItem('water',1,currentBuyPrice+1);
            buyItem('water',-1);buyItem('water',1.5);
            buyItem('compass',2);showBuyDialog('compass')
        }""")
        self.assertEqual(j('[currentBuyMax,state.money,state.inv.length]'),[1,3000,4])
        j('buyItem("compass",1);showBuyDialog("compass")')
        self.assertIn('Jeden kus už máš',self.modal())
        self.assertEqual(j('saved().inv.filter(i=>i.id==="compass").length'),1)
        self.assertEqual(j('currentBuyMax'),0)

    def test_sale_confirm(self):
        j = self.supplies()
        price = j("""()=>{
            state.money=30;getShopMoney();const unit=saleUnit(state.inv[0]);
            state.shopMoney.shelter.money=unit*2;showSellDialogByIndex(0);return unit;
        }""")
        self.assertIn('Trader can afford 2×',self.modal())
        self.p.locator('#modalContent button[onclick="changeSellAmountByIndex(1)"]').tap()
        self.assertIn('2× · 0.4 kg',self.modal())
        self.p.locator('#modalContent button[onclick="confirmShopSale()"]').tap()
        j('confirmShopSale()')
        self.assertEqual(j("""[saved().inv[0].count,saved().money,saved().shopMoney.shelter.money,
                          state.inv[0].count,state.money]"""),[2,30+2*price,0,2,30+2*price])
        j('showSellDialogByIndex(0)')
        self.assertIn("Trader can afford 0×",self.modal())
        self.assertTrue(self.p.locator('#modalContent button[onclick="confirmShopSale()"]').is_disabled())

    def test_sale_changes(self):
        j = self.supplies('cs')
        j("""()=>{
            state.money=30;showSellDialogByIndex(0);state.inv.shift();confirmShopSale();
            showSellDialogByIndex(0);state.lockedItems=['water'];confirmShopSale();
            state.lockedItems=[];showSellDialogByIndex(0);state.shopMoney.shelter.money=0;confirmShopSale();
        }""")
        self.assertEqual(j('[state.money,state.inv[0].id,state.inv[0].count]'),[30,'water',3])
        price=j("""()=>{
            state.inv=[it('worn_jacket'),it('worn_jacket')];
            const unit=saleUnit(state.inv[0]);
            state.shopMoney.shelter.money=unit;bulkSellByIndices('0,1');return unit;
        }""")
        self.assertIn('Obchodník zaplatí nejvýše za 1×',self.modal())
        self.p.locator('#modalContent button[onclick="confirmShopSale()"]').tap()
        self.assertEqual(j('[saved().money,saved().inv.length,getShopMoney()]'),[30+price,1,0])

    def test_split_dialog(self):
        j = self.supplies('cs')
        j('showSplitStackDialog(0)')
        self.assertIn('2× · 0,4 kg',self.modal())
        field = self.p.locator('#splitAmount')
        for bad in ['0','4','1.5','']:
            field.fill(bad)
            self.assertTrue(self.p.locator('#confirmSplit').is_disabled())
        field.fill('1')
        self.assertIn('3× · 0,6 kg',self.modal())
        self.p.locator('#confirmSplit').tap()
        self.assertEqual(j('[saved().inv[0].count,saved().inv[4].count]'),[3,1])
        j('showSplitStackDialog(0);state.inv.shift();confirmSplitStack()')
        self.assertEqual(j('[state.inv[0].id,state.inv[0].count,state.inv.length]'),['water',3,4])

    def test_tool_capacity(self):
        j = self.supplies()
        j("""()=>{
            state.inv=[it('water',98)];Object.assign(state.resources,{metal:30,glass:10,rope:5,leather:20});
            showCraftDetail('pickaxe');
        }""")
        text = self.modal()
        self.assertIn('3 kg',text)
        self.assertIn('Over capacity by 2 kg',text)
        self.assertTrue(self.p.locator('.pp-recipe>.btn').first.is_disabled())
        j("craftItem('pickaxe')")
        self.assertEqual(j('[state.inv.length,state.resources.metal]'),[1,30])
        j("closeModal();showCraftDetail('compass')")
        text = self.modal()
        self.assertIn('49.3 kg / 50 kg',text)
        self.assertIn('+12 XP',text)
        self.p.locator('.pp-recipe button[onclick^="craftItem("]').tap()
        self.assertAlmostEqual(j('calculateCurrentWeight()'),49.3)
        j("closeModal();showCraftDetail('compass')")
        self.assertIn('YOU ALREADY HAVE ONE',self.modal().upper())
        j("closeModal();showCraftDetail('backpack')")
        self.assertIn('50.3 kg / 70 kg',self.modal())
        self.p.locator('.pp-recipe button[onclick^="craftItem("]').tap()
        self.assertEqual(j('[calculateCurrentWeight(),state.maxCarryWeight]'),[50.3,70])
        self.reload_saved()
        self.assertEqual(j("state.inv.find(i=>i.id==='compass').weight"),0.3)

    def test_trade_achievement(self):
        j = self.supplies()
        j("state.stats.itemsSold=9;state.money=30;showSellDialogByIndex(0);confirmShopSale()")
        self.assertEqual(j("[saved().stats.itemsSold,saved().achievements.includes('trader_novice')]"),[10,True])

    def test_resource_sale(self):
        j = self.supplies()
        price = j("""()=>{
            state.money=30;state.resources.wood=8;
            state.dailyQuests={progress:{},completed:[],lastReset:Date.now(),quests:[]};
            getShopMoney();const unit=saleUnit(shopResource('wood'));
            state.shopMoney.shelter.money=unit*3;
            showSellResourceDialog('wood');return unit;
        }""")
        text=self.modal()
        self.assertIn('Trader can afford 3×',text)
        self.assertIn('Weight per item 0 kg',text)
        self.p.locator('#modalContent button[onclick="changeSellAmountByIndex(Infinity)"]').tap()
        j('state.resources.wood=2;confirmShopSale();sellResource("wood",-1);sellResource("wood",3)')
        self.assertEqual(j('[state.resources.wood,state.money,getShopMoney()]'),[2,30,3*price])
        j('showSellResourceDialog("wood")')
        self.p.locator('#modalContent button[onclick="changeSellAmountByIndex(1)"]').tap()
        self.p.locator('#modalContent button[onclick="confirmShopSale()"]').tap()
        self.assertEqual(j("""[saved().resources.wood,saved().money,getShopMoney(),
            saved().dailyQuests.progress.sold,saved().stats.itemsSold]"""),[0,30+2*price,price,2,2])

    def test_shop_filters(self):
        j = self.supplies()
        self.p.set_default_timeout(22000)
        j('openShop()')
        self.assertIn('BUY',self.modal().upper())
        buy = self.p.locator('#shopBuySection')
        buy.locator('[data-shop-filter="tool"]').tap()
        self.p.locator('#shopSearchInput').fill('water bottle')
        self.assertEqual(buy.locator('.pp-market:visible').count(),0)
        buy.locator('[data-shop-filter="all"]').tap()
        self.assertIn('Water Bottle',buy.locator('.pp-market:visible').first.inner_text())
        self.p.locator('#shopTabSell').tap()
        sell = self.p.locator('#shopSellSection')
        sell.locator('[data-shop-filter="consumable"]').tap()
        self.p.locator('#sellSearchInput').fill('bandage')
        sell.locator('.pp-sort button').nth(1).tap()
        self.assertEqual(sell.locator('.pp-market:visible').count(),1)
        self.assertIn('Bandage',sell.locator('.pp-market:visible').inner_text())
        self.p.locator('#sellSearchInput').fill('')
        sell.locator('[data-shop-filter="resource"]').tap()
        self.assertIn('Wood',sell.inner_text())
        sell.locator('button[onclick^="showSellResourceDialog("]').first.tap()
        self.assertIn('SELL RESOURCES',self.modal().upper())
        self.assertEqual(j("document.getElementById('modalContent').scrollTop"),0)
        self.assertEqual(self.p.locator('#modalContent .scroll-arrow-btn:visible').count(),0)
        j("closeModal();state.inv=[];openShop();switchShopTab('sell')")
        self.assertIn('Wood',sell.inner_text())

    def check_growth(self,lang):
        j=self.start(lang)
        j("""()=>{
            state.activeTab='base';
            state.base=['wall','storage','workshop','market'];
            Object.assign(state.settlement,{level:1,prosperity:71,morale:84,firstVisit:false,
                buildings:['garden','water','farmland'],settlers:Array.from({length:8},(_,i)=>
                    ({name:'Test'+i,type:'farmer',level:2,skillLevel:2,hp:100}))});
            renderFull();closeModal();saveGame(true);
        }""")
        self.p.locator('.st2-hero .pp-growth').tap()
        detail=self.modal()
        for word in ('29','8 / 3','+25','+5','at level 3' if lang=='en' else 'od úrovně 3'):
            self.assertIn(word,detail)
        self.p.locator('.pp-town [onclick="showBuildingsModal()"]').tap()
        self.assertIn('Prosperity +25' if lang=='en' else 'Prosperita +25',self.modal())
        j("closeModal();state.settlement.prosperity=100;renderFull()")
        self.p.locator('#tabBase .st2-up[onclick="forceSettlementLevelUp()"]').tap()
        self.assertEqual(j('[saved().settlement.level,saved().settlement.prosperity,getSettlerCap()]'),[2,0,6])
        self.assertIn('6', self.modal())
        self.reload_saved()
        self.assertEqual(j('[state.settlement.level,state.settlement.prosperity,state.settlement.settlers.length]'),
                         [2,0,8])
        j("""()=>{
            const b=BUILDINGS.find(b=>b.category==='settlement'&&!state.settlement.buildings.includes(b.id));
            state.buildQueue=[{...b,startTime:Date.now()-4000,duration:2000}];
            processBuildQueue();processBuildQueue();
        }""")
        self.assertEqual(j('state.settlement.prosperity'),25)
        self.assertIn('+25', self.modal())
        j("""()=>{
            closeModal();state.settlement.prosperity=95;
            state.buildQueue=[{...BUILDINGS.find(b=>b.id==='bed'),startTime:Date.now()-4000,duration:2000}];
            processBuildQueue();processBuildQueue();
        }""")
        self.assertEqual(j('[state.settlement.level,state.settlement.prosperity,getSettlerCap()]'),[3,0,9])

    def test_growth_en(self):
        self.check_growth('en')

    def test_growth_cs(self):
        self.check_growth('cs')

    def test_denni_podminky(self):
        j = self.start('cs')
        gains = j("""()=>{
            const s=state.settlement;
            state.base=[];
            Object.assign(s,{level:1,prosperity:71,buildings:[],settlers:[{type:'farmer',personality:'loner'}]});
            function points(morale,food,water,defense){
                Object.assign(s,{morale,defense});
                Object.assign(s.resources,{food,water});
                return settlementGrowth().gain;
            }
            const result=[points(80,0,0,49),points(81,0,0,49),points(80,1,1,49),
                points(80,1,0,50),points(80,0,1,50),points(81,1,1,50)];
            s.settlers=[];
            return [...result,points(100,50,50,90),s.prosperity];
        }""")
        self.assertEqual(gains, [0,1,1,1,1,3,0,71])

    def test_denni_prosperita(self):
        j = self.start('cs')
        # Uložená osada nad limitem, bez dalších staveb a bez náhodných událostí.
        result = j("""()=>{
            const s=state.settlement;
            state.activeTab='base';state.base=['bed','firepit','garden','water','workshop','storage'];
            state.money=1000;
            Object.assign(s,{level:1,prosperity:71,morale:100,defense:60,firstVisit:false,
                buildings:['farmland'],lastEventTime:Date.now(),_lastDailyProcessedDay:0,
                settlers:Array.from({length:8},(_,i)=>({name:'Test'+i,type:'farmer',personality:'loner',hp:100,skillLevel:1}))});
            Object.assign(s.resources,{food:65,water:25});
            Object.assign(state.time,{days:1,gameStart:Date.now()-86500000});
            s.lastUpdateDay=1;
            renderGame();showProsperityInfo();
            const before=s.prosperity;
            updateSettlementDaily();updateSettlementDaily();
            const persisted=saved().settlement;
            const fresh=document.querySelector('.pp-daily .pp-earned')?.innerText;closeModal();
            return [before,s.prosperity,s.lastDailyProsperity,persisted.prosperity,persisted._lastDailyProcessedDay,fresh];
        }""")
        self.assertEqual(result,[71,74,3,74,1,'Poslední denní přírůstek · +3'])
        self.p.wait_for_function("document.querySelector('.pp-growth strong')?.innerText==='74/100'")
        self.assertIn('+3/den',self.p.locator('.pp-growth').inner_text())
        self.p.locator('.pp-growth').tap()
        detail = self.modal()
        self.assertIn('Poslední denní přírůstek · +3', detail)
        self.assertIn('Nyní 60', detail)
        self.reload_saved()
        self.assertEqual(j("""()=>{
            state.time.days=1;updateSettlementDaily();
            const s=state.settlement;
            const prev=s.prosperity;
            s.prosperity=99;s.lastEventTime=Date.now();
            state.time.days=2;updateSettlementDaily();updateSettlementDaily();
            return [prev,s.level,s.prosperity,s.lastDailyProsperity,s.settlers.length,getSettlerCap()];
        }"""),[74,2,0,1,8,6])

    def test_spotreba_a_strop(self):
        j = self.start('en')
        self.assertEqual(j("""()=>{
            state.base=[];state.baseItems=[];state.inv=[];
            const s=state.settlement;
            Object.assign(s,{level:6,prosperity:97,morale:100,defense:50,firstVisit:false,
                buildings:[],lastEventTime:Date.now(),_lastDailyProcessedDay:0,
                settlers:Array.from({length:3},(_,i)=>({name:'Test'+i,type:'farmer',personality:'loner',hp:100,skillLevel:1}))});
            Object.assign(s.resources,{food:20,water:1});
            state.time.days=1;updateSettlementDaily();
            const day1=[s.resources.water,s.morale,s.prosperity,s.lastDailyProsperity];
            s.resources.water=50;
            state.time.days=2;updateSettlementDaily();
            const day2=[s.level,s.prosperity,s.lastDailyProsperity];
            state.time.days=3;updateSettlementDaily();
            showProsperityInfo();
            return [...day1,...day2,s.level,s.prosperity,s.lastDailyProsperity];
        }"""),[0,90,99,2,6,100,1,6,100,0])
        self.assertIn('Last daily gain · +0', self.modal())
        self.assertIn('Defense of at least 50', self.modal())
        self.assertNotIn('Morálka', self.modal())


    def test_travel_resume(self):
        j=self.start()
        self.assertEqual(j("""()=>{
            const w=state.world, original=PPKraj.arrive;
            let calls=0;
            PPKraj.arrive=(...args)=>{calls++;return original(...args)};
            Object.assign(w,{traveling:true,travelPaused:false,travelFrom:'shelter',travelTo:'forest_edge',
                travelDuration:'120000',travelStart:String(Date.now()-60000),scheduledEvents:[]});
            state.map.traveling=true;
            const label=journeyTime(w).left;
            // Původní časovač doběhl, aktuální cesta je ale teprve v polovině.
            reconcileJourney();
            const waiting=w.traveling && w.currentLocation==='shelter' && !calls;
            w.travelStart=String(Date.now()-122000);
            window.combatState={};
            window.dispatchEvent(new Event('focus'));
            const paused=w.traveling && !calls;
            window.combatState=null;
            document.dispatchEvent(new Event('visibilitychange'));
            const immediate=w.currentLocation;
            window.dispatchEvent(new Event('pageshow'));
            checkTravelComplete();
            return [label.startsWith('Time left '),waiting,paused,immediate,w.traveling,state.map.traveling,
                w.travelTo,calls,saved().world.currentLocation];
        }"""),[True,True,True,'forest_edge',False,False,None,1,'forest_edge'])

    def test_travel_resume_error(self):
        j=self.start('cs')
        self.assertEqual(j("""()=>{
            const trip=(to)=>{
                Object.assign(state.world,{traveling:true,travelTo:to,travelStart:Date.now()-240000,
                    travelDuration:120000,scheduledEvents:[]});
                state.map.traveling=true;
                window.dispatchEvent(new Event('pageshow'));
                return [state.world.currentLocation,!!window._travelCompleting,state.map.traveling];
            };
            const old=PPKraj.arrive;
            PPKraj.arrive=()=>{throw Error('Test nedostupné trasy')};
            const first=trip('forest_edge');
            PPKraj.arrive=old;
            return [first,trip('shelter')];
        }"""),[['forest_edge',False,False],['shelter',False,False]])

    def test_quick_audio(self):
        j=self.start()
        j('window._hudExpanded=true;renderFull();closeModal()')
        self.p.locator('.pp-quick').wait_for()
        self.assertTrue(j("""()=>Array.from(document.querySelectorAll('.pp-quick button')).every(b=>
            b.getBoundingClientRect().height>=44&&b.clientWidth>=b.scrollWidth-1)"""))
        j("""()=>{
            window.sources=0;
            for(const proto of [OscillatorNode.prototype, AudioBufferSourceNode.prototype]){
                const start=proto.start;
                proto.start=function(...args){sources++;return start.apply(this,args)};
            }
            playSoundGunshot();SoundSystem.play('pickup');window.previousContext=audioCtx;
        }""")
        self.assertGreaterEqual(j('sources'),2)
        self.p.locator('[data-option="sound"]').tap()
        self.assertIn('Off',self.p.locator('[data-option="sound"]').inner_text())
        self.assertEqual(j("""()=>{
            sources=0;playSoundGunshot();SoundSystem.play('pickup');playSoundVictory();
            return [SoundSystem.enabled,previousContext.state,audioCtx,sources,localStorage.pp_soundEnabled];
        }"""),[False,'closed',None,0,'0'])
        self.p.locator('[data-option="eco"]').tap()
        self.assertEqual(j("[_ecoOn(),document.body.classList.contains('pp-eco')]"),[False,False])
        self.p.reload(timeout=90000)
        self.assertEqual(j("""()=>{
            playSoundGunshot();SoundSystem.play('pickup');
            return [SoundSystem.enabled,audioCtx,_ecoOn()];
        }"""),[False,None,False])
        self.assertEqual(j("""()=>{
            toggleSound();const first=audioCtx;
            Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
            playSoundGunshot();SoundSystem.play('pickup');
            const old=[first.state,audioCtx];
            delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
            SoundSystem.play('pickup');
            return [...old,!!audioCtx&&audioCtx!==first,SoundSystem.enabled];
        }"""),['closed',None,True,True])

    def test_battle_resume(self):
        j=self.start('cs')
        j("""()=>{
            state.world.currentLocation='forest_edge';
            const unit={name:'Test',alive:true,hp:30,maxHp:40,actionsLeft:2,x:1,y:1};
            state.activeCombat={units:[{...unit,team:'player',isPlayer:true,speed:30},
                {...unit,team:'enemy',x:3,speed:10}],round:1,log:[],currentTurnIndex:0};
            const watch=window.setInterval;
            window.intervals=new Map();window.turns=0;
            window.setInterval=(cb,ms,...a)=>{
                const id=watch(cb,ms,...a);intervals.set(id,cb);return id;
            };
            renderHeroesCombatUI=()=>{document.getElementById('modalContent').innerHTML='<canvas id="cv2c"></canvas>'};
            startNextTurn=()=>{turns++};
            document.dispatchEvent(new Event('visibilitychange'));
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        self.p.wait_for_timeout(1150)
        self.assertEqual(j("""()=>{
            const battle=window.combatState,watch=intervals.get(window._combatWatchdogInterval);
            const now=Date.now;
            try {
                for(let seconds=0;seconds<=90;seconds+=5){
                    Date.now=()=>now()+seconds*1000;
                    watch();
                }
            }finally{Date.now=now}
            return [turns,!!battle&&battle===window.combatState,window._combatWatchdogStuckAttempts];
        }"""),[1,True,0])

    def check_decisions(self,lang):
        j=self.start(lang)
        j("""()=>{
            state.activeTab='base';
            state.settlement.settlers=['Ada','Pavel'].map(name=>({name,type:'farmer',level:2,hp:100,skillLevel:2}));
            state.settlement.eventLog=[];
            state.settlement.resources.food=40;
            // Příjem měříme odděleně od jednorázových odměn za osadu.
            state.achievements=ACHIEVEMENTS.map(a=>a.id);
            state._v63ItemRewardsApplied=state.achievements.slice();
            state.money=500;state.char.attrs.int=7;
            state.inv=[1,3].map(count=>({...ITEMS.find(i=>i.id==='medkit'),count}));
            window.options=()=>Array.from(document.querySelectorAll('#modalContent [onclick^="settlementChoice"]'),
                b=>b.getAttribute('onclick').split("'")[1]);
            window.decide=id=>{
                closeModal();state.settlement.activeEvent=SETTLEMENT_EVENTS.find(e=>e.id===id);
                showSettlementDecision(state.settlement.activeEvent);
            };
            renderFull();
        }""")
        expected={'refugee':2,'stray_dog':3,'mysterious_trader':2,'wounded_stranger':3,
                  'bandit_offer':3,'lost_child':2,'trader_dispute':3,'scavenger_find':3}
        for key,count in expected.items():
            with self.subTest(event=key):
                j("decide",key)
                text=self.modal()
                self.assertIn('DECIDE LATER' if lang=='en' else 'ROZHODNOUT POZDĚJI',text.upper())
                before=j('options()')
                self.assertEqual(len(before),count)
                j("""()=>{
                    const e=state.settlement.activeEvent;
                    state.settlement.eventLog=[{...e,day:1}];
                    closeModal();showEventDetailByIndex(0);
                }""")
                self.assertEqual(j('options()'),before)
        self.p.locator('[onclick*="scavenger_sell"]').tap()
        j("settlementChoice('scavenger_sell')")
        self.assertEqual(j('[state.money,saved().money,state.settlement.activeEvent]'),[550,550,None])
        self.assertEqual(j('state.settlement.eventLog[0].id'),'scavenger_find_result')
        j("decide('wounded_stranger');settlementChoice('wounded_help')")
        self.assertEqual(j("state.inv.filter(i=>i.id==='medkit').map(i=>i.count)"),[3])
        j("decide('trader_dispute');state.settlement.morale=70;settlementChoice('dispute_split')")
        self.assertEqual(j('state.settlement.morale'),75)
        j("""()=>{
            closeModal();state.settlement.eventLog=[];
            triggerSettlementEvent(SETTLEMENT_EVENTS.find(e=>e.id==='mysterious_trader'));
        }""")
        self.p.locator('[onclick*="mystery_accept"]').wait_for()
        original=j("state.settlement.mysteryOffer")
        self.p.locator('.pp-town button').last.tap()
        self.p.locator('#tabBase [onclick^="showSettlementDecision"]').tap()
        self.assertIn('100',self.modal())
        j("closeModal();state.pendingModal=null;document.dispatchEvent(new Event('visibilitychange'))")
        self.p.locator('[onclick*="mystery_accept"]').wait_for()
        self.assertEqual(j('[state.settlement.mysteryOffer,state.settlement.eventLog.length]'),[original,1])
        j("state.settlement.mysteryOffer='bad';state.money=300;settlementChoice('mystery_accept');settlementChoice('mystery_accept')")
        self.assertEqual(j('[state.money,saved().money]'),[200,200])

    def test_decisions_cs(self):
        self.check_decisions('cs')

    def test_decisions_en(self):
        self.check_decisions('en')

    def party(self,lang='en'):
        j=self.start(lang)
        j("""()=>{
            // Záloha musí odpovídat testovací družině, jinak hra obnoví předchozí tři členy.
            window._lastSaveCompanions=JSON.parse(JSON.stringify(state.companions));
            window.it=(id,x={})=>({...ITEMS.find(i=>i.id===id),count:1,...x});
            window.dog=state.companions[0];window.scout=state.companions[1];
            state.resources.raw_meat=0;
        }""")
        return j

    def check_care(self,lang):
        j=self.party(lang)
        j("""()=>{
            Object.assign(dog,{hp:10,maxHp:50,loyalty:99,highestLoyalty:99});
            state.inv=[it('water',{count:2}),it('water',{_partial:true,value:6,_originalValue:50}),
                it('holy_water'),it('purified_water'),{id:'water_filter',type:'tool',name:'Filtr'},
                {id:'spoiled_food',effect:'hunger',type:'food'}];
            dog.inventory=[it('food',{count:2})];
            showFeedCompanionDialog('testdog');
        }""")
        menu=self.modal()
        self.assertIn('Their pack' if lang=='en' else 'Batoh parťáka',menu)
        self.assertIn('Opened' if lang=='en' else 'Načato',menu)
        self.assertEqual(self.p.locator('.pp-feed article').count(),3)
        row=self.p.locator('.pp-feed [data-care="water"]').nth(1)
        for word in ['+3 HP','12 %','+1 lo','60/60 HP']:
            self.assertIn(word,row.inner_text())
        row.locator('button').tap()
        self.assertEqual(j("""[dog.hp,dog.maxHp,dog.loyalty,dog.skillPoints,
            state.inv.filter(i=>i.id==='water').map(i=>i.count),saved().companions[0].hp]"""),
            [60,60,100,2,[2],60])
        self.assertIn('+0 HP',self.modal())
        j("""document.querySelector('.pp-feed [data-care="food"] button').click()""")
        self.assertEqual(j("[dog.inventory[0].count,dog.skillPoints,!!dog.lastFed,!!dog.lastWatered]"),[1,2,True,True])
        self.assertEqual(j("""()=>{
            const button=document.querySelector('.pp-feed [data-care="water"] button');
            state.inv.reverse();button.click();return state.inv.find(i=>i.id==='water').count;
        }"""),2)

    def test_care_en(self):
        self.check_care('en')

    def test_care_cs(self):
        self.check_care('cs')

    def test_care_auto(self):
        j=self.party()
        self.assertEqual(j("""()=>{
            state.inv=[it('medkit'),it('holy_water'),it('purified_water')];state.time.days=80;
            dog.inventory=[{id:'spoiled_food',type:'food',effect:'hunger'},
                {id:Object.keys(PERISHABLE_FOOD)[0],type:'food',effect:'hunger',obtainedDay:1}];
            const due=Date.now()-25*3600000;
            Object.assign(dog,{hp:80,maxHp:80,lastFedTime:due,lastWateredTime:due});
            feedCompanions();const once=dog.hp;feedCompanions();
            return [once,dog.hp,state.inv.length,dog.inventory.length,saved().companions[0].hp];
        }"""),[55,55,3,2,55])
        self.reload_saved()
        self.assertEqual(j("""()=>{
            window.dog=state.companions.find(c=>c.id==='dog');
            const before=dog.hp;feedCompanions();const after=dog.hp;
            dog.inventory.push({...ITEMS.find(i=>i.id==='food'),count:2});
            state.inv=['water','food'].map(id=>({...ITEMS.find(i=>i.id===id),count:2}));
            feedCompanions();feedCompanions();
            return [before,after,dog.hp,dog.inventory.find(i=>i.id==='food').count,state.inv.map(i=>i.count),
                dog.lastFed,dog.lastWatered,!!dog.lastHungerLoss,!!dog.lastThirstLoss];
        }"""),[55,55,55,1,[1,2],True,True,False,False])
        self.assertEqual(j("""()=>{
            state.inv=[];dog.inventory=[];
            dog.lastFedTime-=90000000;feedCompanions();feedCompanions();const one=dog.hp;
            dog.lastWateredTime-=90000000;feedCompanions();feedCompanions();const both=dog.hp;
            dog.lastHungerLoss-=90000000;feedCompanions();return [one,both,dog.hp];
        }"""),[45,30,20])

    def check_outfit(self,lang):
        j=self.party(lang)
        j("""()=>{
            state.inv=[38,51,77].map(durability=>it('leather_armor',{durability,maxDurability:100}));
            Object.assign(state.inv[1],{defense:17,upgraded:true});
            state.equipped.armor=state.inv[2];state.inv.push(it('compass'));
            showCompanionEquipment('testscout');
        }""")
        menu=self.modal()
        for word in ['38/100','51/100','77/100','3 kg','+17','Upgraded' if lang=='en' else 'Vylepšeno']:
            self.assertIn(word,menu)
        search=self.p.locator('#compEquipSearch')
        search.focus()
        search.press_sequentially('leather' if lang=='en' else 'kozena')
        self.assertTrue(j("document.activeElement.id==='compEquipSearch'"))
        self.assertEqual(self.p.locator('.pp-gear article:visible').count(),3)
        row=lambda text:self.p.locator('.pp-gear article').filter(has_text=text).locator('button')
        self.assertTrue(row('77/100').is_disabled())
        row('51/100').tap()
        self.assertEqual(j("""[scout.equipped.armor.durability,saved().companions[1].equipped.armor.upgraded,
            state.equipped.armor.durability,state.inv.filter(i=>i.id==='leather_armor').map(i=>i.durability)]"""),
            [51,True,77,[38,77]])
        self.assertIn('Currently equipped' if lang=='en' else 'Na společníkovi',self.modal())
        j("""()=>{
            const button=document.querySelector('.pp-gear button[onclick^="equipCompanionItem"]');
            state.inv.reverse();button.click();
        }""")
        self.assertEqual(j('scout.equipped.armor.durability'),51)
        j("showCompanionEquipment('testscout')")
        row('38/100').evaluate('el=>el.click()')
        self.assertEqual(j("""[scout.equipped.armor.durability,
            state.inv.filter(i=>i.upgraded).map(i=>[i.durability,!!i._ownedByCompanion])]"""),[38,[[51,False]]])
        self.reload_saved()
        self.assertEqual(j("""()=>{
            const c=state.companions.find(c=>c.uniqueId==='testscout');
            const before=c.equipped.armor.durability;
            showCompanionEquipment(c.uniqueId);document.querySelector('.pp-gear-worn button').click();
            return [before,c.equipped.armor,state.inv.filter(i=>i.id==='leather_armor').map(i=>i.durability).sort()];
        }"""),[38,None,[38,51,77]])

    def test_outfit_cs(self):
        self.check_outfit('cs')

    def test_outfit_en(self):
        self.check_outfit('en')

    def test_outfit_weight(self):
        j=self.party()
        self.assertEqual(j("""()=>{
            state.world.currentLocation='old_orchard';
            state.inv=[];updateCarryWeight();
            state.inv=[it('leather_armor',{weight:1}),it('food',{weight:state.maxCarryWeight-1})];
            scout.equipped={armor:it('leather_armor',{weight:3})};
            showCompanionEquipment('testscout');
            const disabled=Array.from(document.querySelectorAll('.pp-gear article button'),b=>b.disabled);
            equipCompanionItem('testscout','armor','leather_armor');unequipCompanionItem('testscout','armor');
            const before=scout.equipped.armor.weight;state.inv[1].weight-=2;
            equipCompanionItem('testscout','armor','leather_armor');
            return [disabled,before,scout.equipped.armor.weight,state.carryWeight===state.maxCarryWeight,
                state.inv.filter(i=>i.type==='armor').map(i=>i.weight)];
        }"""),[[True,True],3,1,True,[3]])


    def check_pack(self,lang):
        j=self.party(lang)
        j("""()=>{
            const water=it('water',{count:12});delete water.weight;
            state.inv=[water,it('medkit'),{type:'quest',id:'genesis_document',name:'Genesis',weight:0}];
            dog.inventory=[it('food',{count:2})];
            showCompanionInventory('testdog');
        }""")
        menu=self.modal()
        self.assertIn('Quest items' if lang=='en' else 'Předměty k úkolům',menu)
        self.assertNotIn('Genesis',menu)
        self.assertIn('6 kg',menu)
        self.assertEqual(self.p.locator('.pp-bag article').count(),3)
        field=self.p.locator('#compInvSearchInput')
        field.fill('water' if lang=='en' else 'lahev')
        self.p.locator('.pp-bag select').select_option('water')
        self.assertEqual(self.p.locator('.pp-bag article:visible').count(),1)
        self.p.locator('.pp-bag article:visible button').tap()
        self.assertIn('6 × 0.5 kg' if lang=='en' else '6 × 0,5 kg',self.modal())
        qty=self.p.locator('#transferCountInput')
        ok=self.p.locator('#pp-transfer-ok')
        for n in ('','0','-1','1.5','7'):
            qty.fill(n)
            self.assertTrue(ok.is_disabled())
        self.p.locator('.pp-transfer button[onclick="adjustTransferCount(Infinity)"]').tap()
        self.assertIn('5 kg / 5 kg',self.modal())
        ok.tap()
        self.assertEqual(j("""[dog.inventory[1].count,state.inv[0].count,getCompanionCurrentWeight(dog),
            saved().companions[0].inventory[1].count,state.carryWeight]"""),[6,6,5,6,4])
        self.assertEqual(self.p.locator('.pp-bag article:visible').count(),2)
        self.p.locator('.pp-bag article:visible button').first.tap()
        self.p.locator('#transferCountInput').fill('3')
        self.assertIn('1.5 kg' if lang=='en' else '1,5 kg',self.modal())
        ok.tap()
        self.assertEqual(j("[dog.inventory[1].count,state.inv[0].count,state.carryWeight]"),[3,9,5.5])
        self.assertEqual(j("""()=>{
            transferToCompanion('testdog',2);
            const stayed=state.inv.some(i=>i.id==='genesis_document');
            if (stayed) dog.inventory.push(state.inv.pop());
            transferFromCompanion('testdog',dog.inventory.length-1);
            return [stayed,state.inv.at(-1).id,dog.inventory.length];
        }"""),[True,'genesis_document',2])

    def test_pack_cs(self):
        self.check_pack('cs')

    def test_pack_en(self):
        self.check_pack('en')

    def test_pack_stale(self):
        j=self.party()
        self.assertEqual(j("""()=>{
            const cap=getCompanionMaxCarry(dog);
            dog.inventory=[it('food',{weight:cap-0.3})];
            state.inv=[it('water',{count:3,weight:0.1}),it('medkit',{count:3,weight:0.1})];
            showCompanionInventory('testdog');
            const stale=document.querySelector('[data-pack-section]:last-of-type article button');
            state.inv.reverse();stale.click();
            const oldPrompt=!!document.querySelector('.pp-transfer');
            for (const n of [NaN,-1,0,1.5,4]) transferToCompanion('testdog',1,n);
            const before=state.inv[1].count;
            transferToCompanion('testdog',1,3);
            return [oldPrompt,before,dog.inventory[1].id,dog.inventory[1].count,getCompanionCurrentWeight(dog)];
        }"""),[False,3,'water',3,5])


    def test_walk_clean(self):
        j=self.start('en')
        self.p.set_viewport_size(dict(width=860,height=550))
        j("""()=>{
            launch('swamp_cabin');
            window.S=M.session(E.les);S.next=performance.now()+1e6;
            window.cv=document.querySelector('#ve2c');
        }""")
        self.p.wait_for_function('!!PPLes.point(E,E.ve2.hero)')
        result=j("""()=>{
            const V=E.ve2,g=cv.getContext('2d'),lines=[],labels=new Set();
            const dash=g.setLineDash,write=g.fillText,ring=PPDetail.ring;
            let position=null;
            g.setLineDash=function(v){if(v.join(',')==='6,6')lines.push(this.strokeStyle);return dash.call(this,v)};
            g.fillText=function(t,...a){labels.add(t);return write.call(this,t,...a)};
            PPDetail.ring=function(ctx,x,y,enemy,...a){
                if(!enemy)position=[x,y];return ring(ctx,x,y,enemy,...a);
            };
            const click=(x,y)=>{
                const p=PPLes.point(E,{x,y}),b=cv.getBoundingClientRect();
                const o={button:0,pointerId:66,clientX:b.left+p.x,clientY:b.top+p.y};
                const cap=cv.setPointerCapture;cv.setPointerCapture=()=>{};
                try{for(const t of ['pointerdown','pointerup'])cv.dispatchEvent(new PointerEvent(t,o))}
                finally{cv.setPointerCapture=cap}
            };
            const frame=t=>{PPLes.draw(E,cv,t);return position};
            const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
            click(6,11);
            const first=S.walk;
            const t=first.t+first.duration*.42,before=frame(t);
            click(9,16);
            const gap=distance(before,frame(t)),goal=V.route.at(-1),start=S.walk.to;
            let turns=0,steps=0,maxJump=0;
            while(S.walk && steps++<12){
                const w=S.walk,end=w.t+w.duration,pre=frame(end-1),post=frame(end+1);
                maxJump=Math.max(maxJump,distance(pre,post));
                if(S.walk && (w.delta.x!==S.walk.delta.x||w.delta.y!==S.walk.delta.y))turns++;
            }
            return {lines,goal,end:V.hero,start,gap,maxJump,turns,steps,labels:[...labels],done:!S.walk&&!S.ping};
        }""")
        self.assertEqual(result['lines'],[])
        self.assertEqual(result['goal'],dict(x=9,y=16))
        self.assertEqual(result['end'],result['goal'])
        self.assertTrue(result['done'])
        self.assertGreater(result['turns'],0)
        self.assertLess(result['gap'],0.01)
        self.assertLess(result['maxJump'],1)
        self.assertNotIn('Vstoupit',result['labels'])


    def check_dismiss(self,lang):
        j=self.party(lang)
        j("""()=>{
            state.world.currentLocation='old_orchard';
            state.inv=[];updateCarryWeight();
            state.inv=[it('medkit',{weight:state.maxCarryWeight-.5})];
            state.world.groundLoot={};
            scout.inventory=[it('water'),it('water',{value:6,_originalValue:50,_partial:true}),
                {id:'genesis_document',type:'quest',weight:0,name:'Genesis'}];
            scout.equipped={armor:it('leather_armor',{durability:38,maxDurability:100})};
            confirmDismissCompanion('testscout');
        }""")
        menu=self.modal()
        self.assertIn('On the ground' if lang=='en' else 'Na zemi',menu)
        self.assertIn('To your bag' if lang=='en' else 'Do tvého batohu',menu)
        self.assertIn('38/100',menu)
        self.assertEqual(j("""()=>{
            const go=()=>document.querySelector('.pp-dismiss button[onclick^="dismissCompanion"]').click();
            state.inv[0].weight+=2;
            go();
            const check=state.companions.includes(scout)&&!getGroundLoot().length;
            go();
            return [check,state.companions.length,saved().companions.length,state.inv.at(-1).id,
                getGroundLoot().filter(i=>i.id==='water').map(i=>i.value).sort((a,b)=>a-b),
                getGroundLoot().find(i=>i.type==='armor').durability];
        }"""),[True,1,1,'genesis_document',[6,50],38])

    def test_dismiss_en(self):
        self.check_dismiss('en')

    def test_dismiss_cs(self):
        self.check_dismiss('cs')


    def check_ambush(self,lang):
        j = self.start(lang)
        j('state.companions=[];handleCombatEvent(1)')
        menu = self.modal()
        en = lang=='en'
        self.assertIn('FIGHT!' if en else 'BOJOVAT!',menu.upper())
        if en:
            self.assertNotRegex(j("[...HUMOR.combatStart,...HUMOR.fleeSuccess,...HUMOR.fleeFail].join(' ')"),r'[ěščřžůťňď]')
        self.p.locator('#modalContent button[onclick*="tryToFleeTravel"]').tap()
        self.p.locator('.dice-box[data-result]').wait_for(state='visible',timeout=6000)
        self.p.wait_for_timeout(200)
        dice=self.p.locator('.dice-box').inner_text().lower()
        self.assertIn('strategic retreat' if en else 'strategický ústup',dice)
        self.assertGreaterEqual(dice.count('target' if en else 'cíl'),2)
        self.assertNotIn('destination',dice)

    def test_ambush_en(self):
        self.check_ambush('en')

    def test_ambush_cs(self):
        self.check_ambush('cs')

    def check_artifact(self, lang):
        j = self.start(lang)
        self.p.clock.set_fixed_time(datetime.fromisoformat('2026-12-14T11:00:00+01:00'))
        j("""()=>{
            state.world.currentLocation='ancient_vault';
            state.dungeon={active:'ancient_vault',floor:5,loot:['unique_artifact','legendary'],newlyCleared:1,cleared:{}};
            exitDungeon();
        }""")
        rewards = 'Dungeon rewards' if lang=='en' else 'Kořist z podzemí'
        self.p.locator('#modal.show #modalContent h2').filter(has_text=rewards).wait_for()
        self.assertEqual(j("state.inv.map(i=>i.id)"), ['radio','unique_artifact'])
        self.p.locator('#modalContent button[onclick="closeModal()"]').filter(has_text='OK').tap()
        j("""()=>{
            state.char.gender='female';state.companions=[];
            const npc='mysterious_woman';
            state.npcRelations={[npc]:{trust:100,gifts:0}};
            state.world.currentLocation=PPVztahy.spot(PPVztahy.find(npc));
            state.world.revealedLocations=['secret_lab'];
            state.char.maxHp=calculateMaxHp();
            showItemDetails(1);
        }""")
        card = self.modal()
        for phrase in (['Give gift','Secret Bunker','2 kg'] if lang=='en' else ['Dát dar','Tajný bunkr','2 kg']):
            self.assertIn(phrase,card)
        before = j('calculateMaxHp()')
        j("closeModal();giveGiftToNPC('mysterious_woman')")
        self.p.locator('[data-gift=unique_artifact]').tap()
        self.p.wait_for_timeout(300)
        gifts = self.p.locator('.sk-screen').inner_text().lower()
        self.assertNotIn('undefined',gifts)
        if lang=='en':
            self.assertIn('give · ancient artifact',gifts)
            self.assertIn('light beneath the plaster',gifts)
            self.assertIn('favourite gift',gifts)
            self.assertNotRegex(gifts,r'[ěščřžůťňď]')
        else:
            self.assertIn('darovat · prastarý artefakt',gifts)
        self.p.locator('.sk-confirm').tap()
        self.p.wait_for_timeout(380)
        self.assertIn('Artifact accepted' if lang=='en' else 'Artefakt přijat',self.p.locator('body').inner_text())
        self.assertEqual(j('calculateMaxHp()'),before+10)
        self.assertFalse(j("state.inv.some(i=>i.id==='unique_artifact')"))
        self.p.reload(timeout=90000)
        j('window.guestsDisabled=false;window.creatingNewCharacter=false;loadGame();closeModal()')
        self.assertEqual(j('calculateMaxHp()'),before+10)
        self.assertTrue(j('state.npcRelations.mysterious_woman.artifactGiven'))
        self.assertEqual(j("state.world.revealedLocations.slice().sort()"),['ancient_vault','secret_lab','underground_bunker'])
        self.assertFalse(j("""()=>{
            state.inv.push({...ITEMS.find(i=>i.id==='unique_artifact'),count:1});
            return PPSetkani.available('mysterious_woman','unique_artifact');
        }"""))

    def test_artifact_cs(self):
        self.check_artifact('cs')

    def test_artifact_en(self):
        self.check_artifact('en')

    def test_catalog(self):
        j = self.start('en')
        problems = j("""()=>{
            const products=CRAFTING.map(recipe=>{
                const {weight,count}=craftOutput(recipe,1,true);
                const ref=ITEMS.find(i=>i.id===recipe.id);
                if (recipe.result.type==='tool' && ref?.weight!=null && weight!==(recipe.result.weight??ref.weight)) throw Error(recipe.id);
                return {...recipe.result,id:recipe.result.itemId||recipe.id,weight,count};
            });
            const all=[...ITEMS,...products];
            const before=JSON.stringify([state.inv,state.status,state.char.hp,state.settlement.resources]);
            const bad=all.filter(item=>{
                const html=itemGuide(item);
                return !html.includes('Weight per item') || !html.includes('<p>') ||
                    /undefined|NaN|\\[object Object\\]|[ěščřžůťňď]/i.test(html);
            }).map(i=>i.id);
            if (before!==JSON.stringify([state.inv,state.status,state.char.hp,state.settlement.resources])) bad.push('změna stavu');
            return bad;
        }""")
        self.assertEqual(problems,[])



if __name__ == '__main__':
    unittest.main()
