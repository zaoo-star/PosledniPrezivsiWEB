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
            state.settlement.buildings=['farmland'];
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
        self.p.wait_for_timeout(400)
        self.assertEqual(j("state.inv.map(i=>i.id)"), ['radio','unique_artifact'])
        j("""()=>{
            closeModal(); state.char.gender='female';state.companions=[];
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
