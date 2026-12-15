"""Deník a příběhy v mobilním prohlížeči. Bez účtu, dat hráčů a sítě."""
import unittest
try:
    from . import test_ukoly as base
except ImportError:
    import test_ukoly as base


class Pribehy(unittest.TestCase):
    setUpClass = classmethod(base.Ukoly.setUpClass.__func__)
    tearDown = base.Ukoly.tearDown

    def setUp(self):
        base.Ukoly.setUp(self)
        self.page.set_default_timeout(16000)
        self.js("""()=>{
            window.guestsDisabled=false;window.creatingNewCharacter=false;
            state.baseItems=[];state.timedQuests=[];state.companions=[];
            state.storyKarma={koudy:0,kory:0};
            checkAchievements();closeModal();
        }""")

    def reload(self):
        self.page.reload(timeout=60000)
        self.js("""()=>{
            window.guestsDisabled=false;window.creatingNewCharacter=false;loadGame();closeModal();
        }""")

    def test_stary_modul_a_volba_z_deniku(self):
        self.js("""()=>{
            whereTo('bucovice');
            state.mainQuest={currentQuest:'final_choice',chapter:4,questProgress:{},completedQuests:[],npcMet:[]};
            state.inv=PPPribeh.parts.slice(0,3).map(id=>({...QUEST_ITEMS.find(i=>i.id===id),count:1}));
            const loot=ITEMS.find(i=>i.id==='ai_module');
            state.inv.push({...loot,count:2},{...loot,count:3,cantDrop:true});
            state.world.questItems={old_bunker:'ai_module'};
            saveGame(true);
        }""")
        self.reload()
        self.assertEqual(self.js("""()=>[PPPribeh.ready(),countInventoryItems('ai_module'),
             countInventoryItems('genesis_ai_module')]"""),[True,4,1])
        self.js("openAllQuests();switchQuestTab('story')")
        self.page.locator('#quest-story [onclick="showStoryKarma()"]').tap()
        self.page.locator('.pr-choices button').first.tap()
        # Staré pozici chybí historie kapitol. První zapsaná kapitola proto
        # spustí i úspěch Dobrodinec, který se vyhodnocuje v herním cyklu.
        before,earned=self.js("""()=>[getMoney(),state.stats.totalMoneyEarned||0]""")
        self.page.locator('#modalContent [onclick*="executeFinalChoice"]').tap()
        self.assertEqual(self.js("""()=>{
            checkAchievements();
            const cash=getMoney();
            executeFinalChoice('kory');checkAchievements();
            return [state.storyKarma.ending,state.stats.totalMoneyEarned,cash,getMoney(),
                state.achievements.filter(id=>id==='quest_complete').length,countInventoryItems('ai_module'),
                state.inv.some(i=>PPPribeh.parts.includes(i.id)) || !!state.world.questItems?.old_bunker];
        }"""),['hope',earned+500,before+800,before+800,1,4,False])

    def test_chybejici_dil(self):
        self.js("""()=>{
            whereTo('bucovice');
            state.mainQuest={currentQuest:'final_choice',chapter:4,questProgress:{},completedQuests:[],npcMet:[]};
            state.inv=PPPribeh.parts.slice(0,3).map(id=>({...QUEST_ITEMS.find(i=>i.id===id),count:1}));
            state.inv.push({...ITEMS.find(i=>i.id==='ai_module'),count:3});
            need(!PPPribeh.ready(),'běžný modul nesmí odemknout konec');
            const pick=()=>PPPribeh.collectAtEntrance('old_bunker');
            pick();const loc=whereTo('old_bunker');state.world.traveling=true;pick();
            need(!countInventoryItems('genesis_ai_module'),'vyzvednutí na cestě');
            state.world.traveling=false;
            state.dungeon.cleared={old_bunker:{clearedAt:Date.now()}};state.dungeonCooldowns={old_bunker:Date.now()};
            need(getLocationActionButtons(loc).includes('collectAtEntrance'),'vstup do bunkru');
            pick();pick();whereTo('bucovice');
            need(PPPribeh.ready() && countInventoryItems('genesis_ai_module')===1,'obnova bez duplikace');
            need(!state.dungeon.active && state.dungeonCooldowns.old_bunker===Date.now() && state.dungeon.cleared.old_bunker.clearedAt===Date.now(),'změna dungeonu');
        }""")

    def test_neuspesne_hody(self):
        count=self.js("""async()=>{
            let n=0;
            state.char.totalXP=40000;recalculateLevelFromTotalXP();
            for(const [key,def] of Object.entries(STORY_ARCS)){
                for(const [id,st] of Object.entries(def.steps)){
                    for(const o of st.options.filter(o=>o.attr)){
                        state.storyArcs={[key]:{status:'active',step:id,log:[]},_flags:o.showIf?[o.showIf]:[]};
                        whereTo(st.at);
                        need(storyArcLocationButtons(st.at).includes(key),key+'/'+id);
                        let chosen;
                        diceChoice=async opts=>{
                            chosen=opts.options.find(ch=>ch._o===o);
                            return {option:chosen,roll:{success:false}};
                        };
                        await storyArcOpen(key);
                        need(chosen && !chosen.disabled,key+'/'+id+' volba');
                        const next=o.fail.next;
                        need(next.startsWith('END:')?_saArc(key).status==='done':
                            storyArcCurrentStep(key)?.id===next,key+'/'+id+' po neúspěchu '+next);
                        need(saved().storyArcs[key].step===_saArc(key).step,'neuložený krok '+id);
                        n++;
                    }
                }
            }
            return n;
        }""")
        self.assertEqual(count,10)

    def test_psi_u_mostu(self):
        self.js("""()=>{
            whereTo('broken_bridge');state.char.totalXP=40000;recalculateLevelFromTotalXP();
            state.storyArcs={leky:{status:'active',step:'s3f',log:[]}};
            void storyArcOpen('leky');
        }""")
        self.page.locator('.dice-opt[data-i="0"]').tap()
        self.page.wait_for_function("window.combatState?.units?.some(u=>u.team==='enemy')")
        self.assertEqual(self.js("""()=>{
            const cs=window.combatState,enemies=cs.units.filter(u=>u.team==='enemy');
            for(const unit of enemies)Object.assign(unit,{hp:0,alive:false});
            handleCombatVictory();
            return [cs.storyMission,enemies.map(u=>u.enemyId),_saArc('leky').step,saved().storyArcs.leky.step];
        }"""),['leky/s3f',['wild_dog','wild_dog'],'s4','s4'])

    def test_plny_batoh_a_denni_vyhody(self):
        self.js("""()=>{
            whereTo('hospital');state.inv=[{...ITEMS.find(i=>i.id==='water'),count:180}];
            state.world.groundLoot={};state.factions={raiders:-20};
            _saApplyFx({factionRep:{raiders:-10}});
            need(getReputation('raiders')===-30,'reputace');
            _saAdvance('leky','END:harris');
            const items=id=>[...state.inv,...state.baseItems].filter(i=>i.id===id).reduce((n,i)=>n+(i.count||1),0);
            need(items('medkit')===2 && !countInventoryItems('medkit'),'odměna od Harrise');
            for(const [id,p] of Object.entries(STORY_PERKS)){
                whereTo(p.at);if(!_sa()._perks.includes(id))_sa()._perks.push(id);
                const before=Object.keys(p.gift.items||{}).map(k=>[k,items(k)]);
                const resources={...state.resources};
                if(p.gift.heal)state.char.hp=2;
                storyPerkClaim(id);storyPerkClaim(id);
                for(const [k,n] of before)need(items(k)===n+p.gift.items[k],id+' '+k);
                for(const [k,n] of Object.entries(p.gift.res||{}))need(state.resources[k]===(resources[k]||0)+n,id+' '+k);
                if(p.gift.heal)need(state.char.hp===state.char.maxHp,'léčení');
            }
            need(!Object.values(state.world.groundLoot).flat().length,'odměna na zemi');
            whereTo('hospital');saveGame(true);
        }""")
        self.reload()
        self.assertEqual(self.js("""()=>{
            storyPerkClaim('harris_meds');
            return state.baseItems.filter(i=>i.id==='medkit').reduce((n,i)=>n+i.count,0);
        }"""),3)

    def test_zasilka_z_deniku(self):
        self.js("""()=>{
            whereTo('hospital');startTimedQuest('deliver_medicine');openAllQuests();
        }""")
        for selector in ('#tab-btn-missions','[data-mission=deliver_medicine] button','#modalContent [onclick*="PPUkoly.pickup"]'):
            self.page.locator(selector).tap()
        self.assertTrue(self.js("saved().timedQuests[0].parcel"))
        self.reload()
        self.assertTrue(self.js("""()=>{
            state.world.currentLocation='shelter';checkTimedQuestObjectives('location','shelter');
            return state.timedQuests[0].completed && hasMedicOffer();
        }"""))


    def test_hadanky_po_obnoveni(self):
        questions=self.js("""()=>{
            whereTo('ruins_north');acceptNPCQuest('mysterious_woman','solve_riddle');
            const r=state.riddleQuest;
            const answer=r.riddles[0].correct;
            checkRiddleAnswer(answer,0);checkRiddleAnswer(answer,0);
            need(saved().riddleQuest.current===1 && r.correct===1,'dvojí odpověď');
            return r.riddles.map(q=>q.question);
        }""")
        self.reload()
        self.assertEqual(self.js("""()=>{
            const n=PPVztahy.find('mysterious_woman');
            state.world.currentLocation=PPVztahy.spot(n);
            startRiddleQuest(n.id);closeModal();openAllQuests();switchQuestTab('npc');
            return state.riddleQuest.riddles.map(q=>q.question);
        }"""),questions)
        self.page.locator('#quest-npc [data-riddle] button').tap()
        self.assertEqual(self.js("""()=>{
            const r=state.riddleQuest;
            checkRiddleAnswer(r.riddles[1].options.find(a=>a!==r.riddles[1].correct),1);
            checkRiddleAnswer(r.riddles[2].correct,2);
            finishRiddleQuest();const xp=state.char.totalXP;
            finishRiddleQuest();
            return [state.secrets.includes('mysterious_prophecy'),!!state.riddleQuest,state.char.totalXP===xp];
        }"""),[True,False,True])

    def test_jin_novy_pokus_a_sheriff(self):
        self.js("""()=>{
            at('messenger_jin');
            startTimedQuest('deliver_medicine');
            state.settlement.settlers=[{name:'Adam'},{name:'Jana'}];
            state.timedQuests[0].endTime=Date.now()-1;
            showNPCSpecialQuests('messenger_jin');
            need(state.timedQuests[0].failed && state.settlement.settlers.length===1,'vypršení času');
        }""")
        new=self.page.locator('button[onclick*="startTimedQuest(\'deliver_medicine\')"]')
        self.assertIn("Zkusit znovu",new.inner_text().capitalize())
        new.tap()
        self.js("""()=>{
            need(state.settlement.settlers.length===1,'stejný postih dvakrát');
            need(state.timedQuests.length===2 && PPUkoly.running('deliver_medicine')===state.timedQuests[1],'nový pokus');
            closeModal();at('sheriff_kowalski');showNPCSpecialQuests('sheriff_kowalski');
        }""")
        case=self.page.locator('button[onclick*="startDetectiveQuest(\'missing_child\')"]')
        self.assertNotIn('12 h',case.inner_text().lower())
        case.tap()
        self.js("""()=>{
            const id='missing_child',dq=state.detectiveQuests[id];closeModal();
            need(saved().detectiveQuests[id] && dq,'uložení případu');
            need(!findClue(id,'slaver_note',true),'špatná lokace');
            whereTo('raider_camp');findClue(id,'slaver_note',true);
            whereTo('abandoned_mine');findClue(id,'cage_marks',true);
            accuseSuspect(id,'wild_animals');
            need(!saved().detectiveQuests[id].solved && dq.cluesFound.length===2,'špatné obvinění');
            accuseSuspect(id,'slaver_gang');
            need(saved().detectiveQuests[id].solved,'vyřešení');
        }""")

    def test_predani_bylin(self):
        self.js("""()=>{
            at('grandma_marta');
            state.inv=[{...ITEMS.find(i=>i.id==='water'),count:180}];
            state.npcQuests={grandma_marta:{id:'gather_herbs',progress:{},completed:[]}};
            openAllQuests();switchQuestTab('npc');
        }""")
        self.page.locator('#quest-npc [onclick*="completeNPCQuest"]').tap()
        self.js("""()=>{
            need(!state.npcQuests.grandma_marta.id,'předání');
            need(saved().baseItems.some(i=>i.id==='medkit'),'lékárnička v úkrytu');
            const left=state.resources.herbs,paid=getMoney();
            completeNPCQuest('grandma_marta');
            need(left===85 && left===state.resources.herbs && paid===getMoney(),'druhé předání');
        }""")

    def test_anglicky_denik(self):
        p=self.page
        p.set_viewport_size(dict(width=320,height=700))
        p.goto(base.base.HRA.as_uri()+'/index.html?lang=en&qa=1',timeout=65000)
        self.js("""()=>{
            Object.assign(state.char,{name:'Test',classId:'survivor',gender:'male'});
            Object.assign(state,{activeTab:'map',confirmed:true, starterToolChosen:true, guide:{enabled:false,done:{}}});
            state.world.currentLocation='hospital';state.world.traveling=false;
            state.inv=[];state.timedQuests=[];state.stats.killsByType={};state.detectiveQuests={};
            state.bounties={active:[{id:'hunt_wolves'}],completed:[]};
            for(const q of [...TIMED_QUESTS].reverse())startTimedQuest(q.id);
            PPUkoly.running('rescue_hostage').endTime=Date.now()+60000;
            for(const q of DETECTIVE_QUESTS)startDetectiveQuest(q.id);
            closeModal();openAllQuests();switchQuestTab('missions');
        }""")
        self.assertEqual(p.locator('#quest-missions article').count(),10)
        self.assertEqual(p.locator('#quest-missions article').first.get_attribute('data-mission'),'rescue_hostage')
        self.assertIn('Kill 3 wolves',p.locator('#quest-missions').inner_text())
        self.assertTrue(self.js("""()=>['#modalContent','.quest-tabs','#quest-missions'].every(s=>{
            const el=document.querySelector(s);return el.scrollWidth<=el.clientWidth+1;
        })"""))
        for key in self.js("TIMED_QUESTS.map(q=>q.id)"):
            self.js("id=>showTimedQuestDetail(id)",key)
            p.wait_for_function("document.querySelector('#modalContent').innerText.includes('If time runs out')")
            body=p.locator('#modalContent').inner_text()
            self.assertNotRegex(body,'[ěščřžýáíéúůťďňĚŠČŘŽÝÁÍÉÚŮŤĎŇ]')
        self.assertEqual(self.js("""()=>BOUNTIES.filter(b=>window.ppT(b.desc)===b.desc).map(b=>b.id)"""),[])


if __name__=='__main__':
    unittest.main()
