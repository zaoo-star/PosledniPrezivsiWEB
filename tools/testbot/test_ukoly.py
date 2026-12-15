"""Průchody úkoly na skutečném lokálním klientovi, bez účtu a bez sítě."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Ukoly(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    tearDown = base.Osudy.tearDown

    def setUp(self):
        base.Osudy.setUp(self)
        self.js("""()=>{
            state.mainQuest.currentQuest='find_stranger';
            state.firstTravelDone=true;
            state.inv=[];
            state.dailyQuests={quests:[],completed:[],progress:{},lastReset:Date.now()};
            window.whereTo=id=>{
                const loc=WORLD_LOCATIONS.find(l=>l.id===id);
                if(!loc) throw Error('Neznámá lokace '+id);
                state.world.currentLocation=id;
                if(!state.world.visitedLocations.includes(id)) state.world.visitedLocations.push(id);
                return loc;
            };
            window.need=(ok,msg)=>{if(!ok)throw Error(msg);};
            window.saved=()=>JSON.parse(localStorage.getItem('survival_hero_save'));
            closeModal();
        }""")

    def test_rosa_ulice(self):
        p=self.page
        p.set_default_timeout(16000)
        self.js("whereTo('bucovice');PPMesto.open()")
        for selector in ('cmd=lide','go=rosa','cmd=zeptat','go=pivo','cmd=sluzba'):
            p.locator('#ppCity [data-'+selector+']').tap()
        p.locator('[data-card=invited]').tap()
        self.js("PPPribeh.turn()")
        p.locator('[data-card=return]').tap()
        p.locator('[data-card=done]').wait_for()
        self.assertEqual(self.js("saved().npcRelations.fortune_rosa.life.pubCard"),'done')

    def test_proroctvi_v_hospode(self):
        self.js("""()=>{
            whereTo('bucovice');
            acceptNPCQuest('fortune_rosa','get_reading');
        }""")
        self.page.locator('#npcModalOverlay .sk-x').tap()
        self.js('visitBucoviceTavern()')
        for stage in ['new','return','claim']:
            self.page.locator('[data-card='+stage+']').tap()
        self.js('PPPribeh.claim()')
        self.assertEqual(self.js("""[saved().npcQuests.fortune_rosa.completed,
            state.stats.propheciesUnlocked,PPVztahy.trust('fortune_rosa')]"""),[['get_reading'],1,20])

    def test_rosa(self):
        p=self.page
        self.js("""()=>{
            whereTo('bucovice');
            state.npcQuests={fortune_rosa:{id:'get_reading',progress:{visited:true}}};
            const m=PPMestoPlan.create();
            PPSousede.inspect(m,m.byId.rosa,false);
            PPSousede.inspect(m,m.byId.rosa,true);
            need(PPSousede.clue(m).includes('Rosa'),'mapa');
            state.npcRelations=saved().npcRelations;
            PPMestoPlan.services.pivo();
        }""")
        p.locator('[data-card="invited"]').tap()
        self.assertEqual(self.js("saved().npcRelations.fortune_rosa.life.pubCard"),'turned')
        self.js("closeModal();state.npcRelations=saved().npcRelations;visitBucoviceTavern()")
        p.locator('[data-card="turned"]').tap()
        self.js('PPPribeh.finish();PPPribeh.turn();PPPribeh.invitation()')
        self.assertEqual(self.js("""[saved().npcRelations.fortune_rosa.life.pubCard,
            PPVztahy.trust('fortune_rosa'),state.npcQuests.fortune_rosa.progress.visited,
            document.querySelectorAll('[data-card=done]').length]"""),['done',5,True,1])

    def test_stara_hra_a_rozmery(self):
        self.js("whereTo('bucovice');state.storyKarma={koudy:12,kory:8};visitBucoviceTavern()")
        self.page.locator('[data-card=new]').tap()
        self.page.locator('[data-card=return]').tap()
        for w,h in [(320,568),(360,720),(390,844),(844,390),(1024,768)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            self.js("showStoryKarma()")
            self.page.locator('.pr-genesis').wait_for()
            self.assertTrue(self.js("""()=>{
                const node=document.querySelector('.pr-genesis');
                return node.querySelectorAll('.sk-face').length===2 &&
                    !node.textContent.includes('???') && node.scrollWidth<=node.clientWidth+1 &&
                    document.querySelector('#modalContent').scrollWidth<=document.querySelector('#modalContent').clientWidth+1
            }"""),(w,h))
            self.page.locator('.pr-genesis button').tap()

    def test_zadani_a_odevzdani(self):
        self.assertEqual(self.js("""()=>{
            const done=[];
            state.storyProgress={metKory:true,metKoudy:true};
            for(const [id,q] of Object.entries(NPC_QUESTS)){
                const n=FRIENDLY_NPCS.find(n=>n.quests?.includes(id)) || (id.startsWith('repeatable_') && FRIENDLY_NPCS[0]);
                need(n,id+' nemá zadavatele');
                const g=n.id,r=q.requirement;
                state.npcQuests={};state.resources={};state.inv=[];state.money=0;
                whereTo(n.location);acceptNPCQuest(g,id);
                if(r.riddles){
                    const game=state.riddleQuest;
                    for(const a of game.riddles)checkRiddleAnswer(a.correct);
                    finishRiddleQuest();
                } else {
                    const a=state.npcQuests[g];
                    need(a?.id===id,'přijetí '+id);
                    if(!r.talk)need(!checkNPCQuestProgress(a,q),'předčasně '+id);
                    if(r.money)state.money=r.money;
                    if(r.resources)addResource('wood',r.resources,true);
                    if(r.metal)addResource('metal',r.metal,true);
                    if(r.herbs)addResource('herbs',r.herbs,true);
                    if(r.resource){
                        if(['food','raw_meat'].includes(r.resource)){
                            const item=r.resource==='food'?'beans':'raw_meat';
                            state.inv=[{id:item,count:2},{id:item,count:r.amount-2}];
                        }else addResource(r.resource,r.amount,true);
                    }
                    if(r.kills || r.killAlpha){
                        const group=Array.from({length:r.kills || 2},(_,i)=>({id:i,enemyId:i?'alpha_wolf':'wolf'}));
                        PPUkoly.victory(group);
                    }
                    if(r.visit){whereTo(r.visit);updateQuestProgressOnArrival();}
                    for(let i=0;i<(r.travels || r.explore || 0);i++){
                        whereTo(['shelter','hospital','old_farm','factory','ruins_north'][i]);
                        updateQuestProgressOnArrival();
                    }
                    if(r.find_npc || r.rescue || r.artifact){
                        const rand=Math.random;Math.random=()=>0;
                        try{checkSpecialQuestTriggers(whereTo(a.progress.targetLocation || (r.rescue?'raider_camp':'old_bunker')).id);}
                        finally{Math.random=rand;}
                    }
                    need(checkNPCQuestProgress(a,q) && getNPCQuestProgress(a,q).complete,'postup '+id);
                    renderQuestProgress(a,q);
                    if(r.deliver){
                        at(a.deliverTarget);showNPCDetail(a.deliverTarget);
                        need(document.querySelector('[onclick^=completeDeliverQuest]'),'doručení');
                        completeDeliverQuest(g,a.deliverTarget);
                        need(!state.resources.wood,'odpis zásilky');
                    }else{
                        at(g);askNPCQuest(g);
                        need(document.querySelector('[onclick^=completeNPCQuest]'),'tlačítko '+id);
                        completeNPCQuest(g);
                    }
                    if(r.resource)need(PPUkoly.stock(r.resource)===0,'odpis '+id);
                }
                need(state.npcQuests[g]?.completed?.includes(id)===!q.repeatable && !state.npcQuests[g].id,'odevzdání '+id);
                done.push(id);
            }
            return done.length;
        }"""),81)

    def test_zasilka_a_starsi_ulozeni(self):
        self.js("""()=>{
            at('old_merchant');state.resources={};acceptNPCQuest('old_merchant','find_goods');
            const a=state.npcQuests.old_merchant;
            state.resources.glass=10;
            a.progress.resourcesCollected=1;
            const target=a.deliverTarget;
            at(target);need(findDeliverQuestForNPC(target),'rozdíl od přijetí');
            a.progress.resourcesCollected=10;state.resources.glass=9;
            completeDeliverQuest('old_merchant',target);
            need(a.id && state.resources.glass===9 && !findDeliverQuestForNPC(target),'odebráno bez dostatku');
            state.resources.glass=10;completeDeliverQuest('old_merchant',target);
            need(!state.resources.glass && !state.npcQuests.old_merchant.id,'doručení');
            at('fortune_rosa');acceptNPCQuest('fortune_rosa','discredit_rival');
            const q=state.npcQuests.fortune_rosa;q.progress.explored=2;
            whereTo('old_farm');updateQuestProgressOnArrival();updateQuestProgressOnArrival();
            need(q.progress.explored===3,'starší postup nebo stejná lokace');
        }""")

    def test_zachrana_po_boji_v_tabore(self):
        self.js("""()=>{
            whereTo('raider_camp');state.timedQuests=[];state.stats.killsByType={};
            startTimedQuest('rescue_hostage');
            checkTimedQuestObjectives('location','raider_camp');
            PPUkoly.fight('rescue_hostage');
        }""")
        self.page.wait_for_function("window.combatState?.units?.some(u=>u.team==='enemy')")
        self.assertEqual(self.js("""()=>{
            for(const e of window.combatState.units.filter(u=>u.team==='enemy'))Object.assign(e,{alive:false,hp:0});
            handleCombatVictory();
            return [state.stats.killsByType.raider,state.stats.killsByType.raider_boss,
                state.timedQuests[0].objectives.map(o=>o.completed)];
        }"""),[3,1,[True,True,False]])

    def test_casove(self):
        self.js("""()=>{
            state.timedQuests=[];state.clearedLocations=['raider_camp'];
            const go=id=>{const l=whereTo(id);checkTimedQuestObjectives('location',id);return getLocationActionButtons(l)};
            const runs=[];
            startCombatWithGroup=(group,type,skip)=>{runs.push(group);};
            for(const q of TIMED_QUESTS){
                const id=q.id;
                startTimedQuest(id);const t=PPUkoly.running(id);
                need(t,'start '+id);
                if(id==='deliver_medicine'){
                    go('shelter');PPUkoly.pickup();
                    need(!t.objectives[1].completed && !t.parcel,'předčasný návrat');
                    need(go('hospital').includes('PPUkoly.pickup'),'nemocnice');
                    PPUkoly.pickup();PPUkoly.pickup();
                    need(t.parcel && !t.completed && !countInventoryItems('antibiotics'),'balík');
                    go('shelter');
                }else if(id==='rescue_hostage'){
                    need(go('raider_camp').includes('PPUkoly.fight'),'vyčištěný tábor');
                    completeInteractObjective('free_hostage');
                    need(!t.completed,'před bojem');
                    PPUkoly.fight(id);const group=runs.pop();
                    need(group.length===3 && group.every(e=>e.id),'hlídka');
                    PPUkoly.victory(group);
                    need(go('raider_camp').includes('free_hostage'),'osvobození');
                    completeInteractObjective('free_hostage');
                }else if(id==='escape_horde'){
                    go('shelter');state.resources={wood:50,metal:30};
                    state.inv=[{id:'a',type:'weapon',count:2},{id:'b',type:'ammo',count:10}];
                    for(let i=0;i<3;i++)doTimedQuestAction(id,i);
                    const group=runs.pop();
                    PPUkoly.victory([{id:'wolf'}]);need(!t.completed,'cizí boj');
                    PPUkoly.victory(group,group[0].timedMission);
                }else if(id==='defuse_bomb'){
                    go(q.location);state.status.energy=100;state.inv=[{id:'repair_kit'}];
                    doTimedQuestAction(id,0);doTimedQuestAction(id,1);
                }else{
                    const goal=q.objectives[1].id;
                    need(go(q.objectives[0].target).includes(goal),goal);
                    go('shelter');completeInteractObjective(goal);need(!t.completed,'jiná lokace');
                    go(q.objectives[0].target);completeInteractObjective(goal);
                }
                need(t.completed && !t.failed,'nedokončeno '+id+JSON.stringify(t));
                const money=state.money;completeTimedQuest(id);need(money===state.money,'odměna podruhé');
            }
            startTimedQuest('find_mother');go('ruined_village');completeInteractObjective('find_mother');
            need(state.timedQuests.at(-1).completed,'opakovaný pokus');
            startTimedQuest('deliver_medicine');const exp=PPUkoly.running('deliver_medicine');
            exp.endTime=Date.now()-1;state.inv=[{id:'antibiotics'}];go('shelter');updateTimedQuests();
            need(exp.failed && !exp.completed && state.inv.length===1,'vypršení');
            startTimedQuest('deliver_medicine');state.inv=[{id:'antibiotics',count:2}];
            const t=PPUkoly.running('deliver_medicine');
            need(go('shelter').includes('PPUkoly.handOver'),'předání léku');updateTimedQuests();
            need(!t.completed && countInventoryItems('antibiotics')===2,'vlastní zásoby');
            PPUkoly.handOver();PPUkoly.handOver();
            need(t.completed && countInventoryItems('antibiotics')===1,'vlastní antibiotika');
        }""")

    def test_spolecnici(self):
        self.js("""()=>{
            for(const [id,story] of Object.entries(COMPANION_QUESTS)){
                const c={id,uniqueId:'one',name:id,level:5,loyalty:100,hp:80,completedQuests:[]};
                state.companions=[c];state.inv=[];
                for(const chapter of story.chapters){
                    whereTo(chapter.trigger.location || 'shelter');
                    checkCompanionQuests();
                    need(c.activeQuest?.id===chapter.id,chapter.id);
                    for(const goal of chapter.objectives){
                        const id=goal.type==='item'?QUEST_ITEM_LOCATIONS[goal.target]:goal.target;
                        if(goal.type==='combat'){
                            PPUkoly.victory([{enemyId:'wolf'}]);
                            need(!c.activeQuest.objectives[1].completed,'nesprávný protivník '+chapter.id);
                            PPUkoly.victory([{enemyId:goal.target || goal.enemies[0]}]);
                        }else{
                            whereTo(id);checkCompanionQuestObjectives('location',id);
                            if(goal.type==='item')checkCompanionQuestItemPickup();
                        }
                    }
                    autoCheckCompanionQuestObjectives();
                    need(c.completedQuests.includes(chapter.id),'nedokončeno '+chapter.id);
                }
            }
        }""")

    def test_denni_a_osadnici(self):
        self.js("""()=>{
            for(const q of DAILY_QUEST_POOL){
                state.dailyQuests={quests:[{id:q.id}],completed:[],progress:{},lastReset:Date.now()};
                if(q.target>1)addDailyProgress(q.progressKey,q.target-1);
                need(!state.dailyQuests.completed.length,'předčasně '+q.id);
                addDailyProgress(q.progressKey,1);checkDailyQuests();
                need(state.dailyQuests.completed[0]===q.id && state.dailyQuests.completed.length===1,q.id);
            }
            const random=Math.random;
            for(const q of SETTLER_QUESTS){
                state.settlement.settlers=[{type:q.settler,name:'Karel'}];
                state.settlement.activeQuests=[];
                state.resources={wood:50,metal:50};state.money=2000;
                state.inv=[{id:'raw_meat',count:3},{id:'raw_meat',count:2},{id:'medkit',count:1}];
                Math.random=()=>0;
                try{generateSettlerQuests();}finally{Math.random=random;}
                need(state.settlement.activeQuests[0]?.questId===q.id,'zadavatel '+q.id);
                if(q.id==='patrol'){
                    for(const loc of ['old_farm','factory','shelter']){whereTo(loc);updateQuestProgressOnArrival();}
                }
                _completeSettlerQuestInner(0);
                need(!state.settlement.activeQuests.length,'osada '+q.id);
                if(q.request.meat)need(!countInventoryItems('raw_meat'),'maso');
            }
        }""")

    def test_nastenka(self):
        self.assertEqual(self.js("""()=>{
            state.bounties={active:[],completed:[]};
            state.stats.killsByType={};
            PPUkoly.victory([{id:1,enemyId:'wolf'},{id:2,enemyId:'raider'},{id:3,enemyId:'alpha_wolf'}]);
            const types=state.stats.killsByType;
            need(types.wolf===2 && types.raider===1 && types.alpha_wolf===1,'složení skupiny');
            state.world.visitedLocations=WORLD_LOCATIONS.map(l=>l.id);
            for(const q of BOUNTIES){
                whereTo('bucovice');acceptBounty(q.id);
                const a=state.bounties.active[0];
                if(q.type==='kill'){
                    need(ENEMIES.some(e=>e.id===q.target),q.target);
                    PPUkoly.victory(Array.from({length:q.amount},(_,i)=>({id:i,enemyId:q.target})));
                }else if(q.type==='resource'){
                    state.resources[q.target]=q.amount-1;state.settlement.resources[q.target]=1;
                }else if(q.target==='dungeon'){
                    state.dungeon.cleared={old_bunker:{floors:[1],clearedAt:null}};
                    need(getBountyProgress(a)===0,'nedokončené patro');
                    for(const id of ['factory','factory','old_bunker'])PPUkoly.visit(id,'dungeon');
                }else{
                    const locs=WORLD_LOCATIONS.filter(l=>l.zone===q.target).slice(0,q.amount);
                    for(const l of [...locs,locs[0]]){whereTo(l.id);updateQuestProgressOnArrival();}
                }
                need(getBountyProgress(a)===q.amount,'postup '+q.id);
                whereTo('bucovice');completeBounty(q.id);
                need(!state.bounties.active.length && state.bounties.completed.includes(q.id),'nástěnka '+q.id);
            }
            return state.bounties.completed.length;
        }"""),16)

    def test_detektiv(self):
        self.js("""()=>{
            for(const q of DETECTIVE_QUESTS){
                startDetectiveQuest(q.id);
                const d=state.detectiveQuests[q.id];
                for(const place of Object.values(q.clueLocations)){
                    const loc=whereTo(place);
                    updateQuestProgressOnArrival();
                    if(loc.enemies?.length) {
                        ve2Start(loc);
                        window._explore3D.running=false;window._explore3D=null;closeModal();
                    }
                }
                need(d.cluesFound.length===Object.keys(q.clueLocations).length,q.id+' '+d.cluesFound);
                const culprit=q.suspects.find(s=>s.isGuilty);
                showDetectiveQuestStatus(q.id);accuseSuspect(q.id,culprit.id);
                const money=getMoney();
                accuseSuspect(q.id,culprit.id);
                need(d.solved && d.accusation===culprit.id && money===getMoney(),q.id);
            }
        }""")

    def test_obnova_soucastek(self):
        self.js("""()=>{
            state.mainQuest={currentQuest:'final_choice',completedQuests:MAIN_QUESTS.slice(0,-1).map(q=>q.id),questProgress:{},npcMet:[]};
            state.world.questItems={};
            for(const id of PPPribeh.parts){
                const part=PPPribeh.missingPart();
                need(part?.id===id,'díl '+id);
                const loc=whereTo(part.location);
                if(loc.type==='dungeon' && DUNGEON_FLOORS[loc.id])confirmEnterDungeon(loc.id);
                else triggerQuestItemCheck();
                need(state.inv.filter(i=>i.id===id).length===1,id);
                PPPribeh.restorePart(loc.id);need(!state.world.questItems[loc.id],'duplikát '+id);
            }
            whereTo('bucovice');need(PPPribeh.ready(),'opraveno');
            executeFinalChoice('kory');need(!PPPribeh.missingPart(),'po předání');
        }""")

    def test_genesis_plny_batoh(self):
        self.js("""()=>{
            whereTo('hospital');
            state.inv=[{...ITEMS.find(i=>i.id==='water'),count:120}];
            updateCarryWeight();
            need(state.carryWeight > state.maxCarryWeight,'batoh musí být přetížený');
            need(!canAddItem(ITEMS.find(i=>i.id==='food')),'pořád platí limit na běžné předměty');
            state.mainQuest={currentQuest:'find_document',completedQuests:[],questProgress:{},npcMet:[]};
            state.world.questItems={};
            const doc=QUEST_ITEMS.find(i=>i.id==='genesis_document');
            state.world.groundLoot={hospital:[{...doc},{...doc},{id:'water',count:2}]};
            updateQuestProgress('location','hospital');
            need(triggerQuestItemCheck(),'dokumenty nebyly převzaty');
            need(state.mainQuest.currentQuest==='third_component','příběh nepokračuje');
            const money=getMoney();
            need(!triggerQuestItemCheck() && getMoney()===money,'opakovaná odměna');
            saveGame(true);
            const st=saved();
            need(st.inv.filter(i=>i.id===doc.id).length===1,'chybějící nebo duplicitní dokumenty');
            need(st.mainQuest.completedQuests.filter(id=>id==='find_document').length===1,'úkol');
            const rest=st.world.groundLoot.hospital;
            need(rest.length===1 && rest[0].id==='water' && rest[0].count===2,'nesprávný obsah na zemi');
        }""")

    def test_genesis(self):
        self.js("""()=>{
            const endings={kory:'dark',koudy:'hope',destroy:'neutral'};
            for(const [choice,ending] of Object.entries(endings)){
                state.mainQuest={currentQuest:'intro',completedQuests:[],questProgress:{},npcMet:[]};
                state.storyKarma={koudy:0,kory:0};
                state.world.visitedLocations=['shelter','old_farm','hospital'];
                state.inv=[];state.world.questItems={};
                executeFinalChoice(choice);
                need(!state.storyKarma.ending,'předčasné finále');
                for(const q of MAIN_QUESTS){
                    need(getCurrentQuest()?.id===q.id,q.id+' místo '+getCurrentQuest()?.id);
                    for(const obj of q.objectives){
                        if(obj.type==='visit_locations')updateQuestProgress(obj.type,3);
                        if(obj.type==='location'){whereTo(obj.target);updateQuestProgress('location',obj.target);}
                        if(obj.type==='item'){
                            const loc=whereTo(q.spawnItem.location);
                            need(state.world.questItems[loc.id]===obj.target,'chybí '+obj.target);
                            if(loc.type==='dungeon' && DUNGEON_FLOORS[loc.id])confirmEnterDungeon(loc.id);
                            else triggerQuestItemCheck();
                        }
                        if(obj.type==='final_choice'){
                            need(PPPribeh.ready(),'finále');
                            need(getLocationActionButtons(whereTo('bucovice')).includes('showFinalChoice'),'tlačítka finále');
                            executeFinalChoice(choice);
                            const cash=getMoney();executeFinalChoice(choice);need(getMoney()===cash,'opakovaná odměna');
                        }
                    }
                    need(state.mainQuest.completedQuests.includes(q.id),'nedokončeno '+q.id);
                }
                need(state.mainQuest.storyComplete && state.storyKarma.ending===ending && !getCurrentQuest(),choice);
                need(!state.inv.some(i=>PPPribeh.parts.includes(i.id)),'neodebrané součástky');
            }
        }""")

    def test_vetve(self):
        self.assertEqual(self.js("""async()=>{
            const routes={
                leky:[[0,0,0,0,0],[0,0,0,1,0,0],[0,0,0,3,0],[0,0,0,3,1]],
                radio:[[0,0,0,0,0,0,1,0]],
                voda:[[0,0,0,0,0],[0,0,1,0,0,0],[0,0,2,0,0,0]]
            };
            const endings=new Set();
            state.char.totalXP=40000;recalculateLevelFromTotalXP();startCombat=()=>{};
            for(const [key,paths] of Object.entries(routes)){
                const def=STORY_ARCS[key];
                for(const path of paths){
                    state.storyArcs={};state.money=20000;
                    for(const k of ['wood','herbs','cloth','metal','rope','electronics','scrap','glass','chemicals','copper'])state.resources[k]=100;
                    for(const i of path){
                        const step=storyArcCurrentStep(key);
                        need(step,key+' chybí krok');
                        whereTo(step.at);
                        need(storyArcLocationButtons(step.at).includes(key),'chybí tlačítko '+step.id);
                        let chosen;
                        diceChoice=async opts=>{
                            chosen=opts.options.filter(o=>!o._leave)[i];
                            return {option:chosen,roll:{success:true}};
                        };
                        await storyArcOpen(key);
                        need(chosen && !chosen.disabled,'volba '+step.id+' / '+i+' '+chosen?.desc);
                        if(chosen._o.fight){
                            const enemies=[{enemyId:chosen._o.fight}];
                            storyArcCombatWon(enemies);
                            need(storyArcCurrentStep(key)?.id===step.id,'nesouvisející vítězství');
                            storyArcCombatWon(enemies,key+'/'+step.id);
                        }
                        const next=chosen._o.success?.next || chosen._o.next;
                        if(next.startsWith('END:'))endings.add(key+'/'+next);
                        else need(storyArcCurrentStep(key)?.id===next,'krok '+step.id);
                    }
                    need(_saArc(key).status==='done' && _saArc(key).ending,key+' neuzavřen');
                }
            }
            return endings.size;
        }"""),8)


if __name__=='__main__':
    unittest.main()
