"""Dokončení cest po obnovení hry a cíle úkolů na mobilu, bez sítě a účtu."""
import unittest
try:
    from . import test_pribehy as base
except ImportError:
    import test_pribehy as base


class Navraty(unittest.TestCase):
    setUpClass = classmethod(base.Pribehy.setUpClass.__func__)
    setUp = base.Pribehy.setUp
    tearDown = base.Pribehy.tearDown

    def obnov(self):
        # Běžný start sám načte pozici včetně již doběhlé cesty.
        self.page.reload(timeout=60000)
        self.page.wait_for_function("state.confirmed && !state.world.traveling")
        self.js("window.guestsDisabled=false;window.creatingNewCharacter=false")

    def zasilka(self, pred, vlastni=False):
        self.js("""([pred,vlastni])=>{
            // Mezi uložením a obnovením nesmí běžný interval dokončit cestu.
            // Zámek je pouze v okně, při obnovení stránky zanikne.
            window._travelCompleting=true;
            state.settlement.settlers=[{name:'Adam',type:'farmer'},{name:'Eva',type:'farmer'}];
            whereTo('hospital');startTimedQuest('deliver_medicine');
            if (vlastni) state.inv=[{...ITEMS.find(i=>i.id==='antibiotics'),count:1}];
            else PPUkoly.pickup();
            const t=PPUkoly.running('deliver_medicine');
            t.endTime=Date.now()-pred;
            t.startTime=t.endTime-12*3600e3;
            Object.assign(state.world,{travelTo:'shelter',traveling:true,travelPaused:false,
                travelStart:Date.now()-120000,travelDuration:60000});
            state.map.traveling=true;
            saveGame(true);
            need(saved().world.traveling && !!saved().timedQuests[0].parcel!==vlastni,'zápis cesty');
        }""", [pred, vlastni])

    def stav(self):
        return self.js("""()=>{
            updateTimedQuests();updateTimedQuests();
            const t=state.timedQuests[0];
            return [state.world.currentLocation,!!t.completed,!!t.failed,state.settlement.settlers.length,
                    !!hasMedicOffer(),countInventoryItems('antibiotics')];
        }""")

    def test_leky_vcas_offline(self):
        self.zasilka(30000)
        self.obnov()
        self.assertEqual(self.stav(),['shelter',True,False,2,True,0])
        self.obnov()
        self.assertEqual(self.stav(),['shelter',True,False,2,True,0])

    def test_leky_pozde_offline(self):
        self.zasilka(90000)
        self.obnov()
        self.assertEqual(self.stav(),['shelter',False,True,1,False,0])

    def test_leky_z_batohu_bez_souhlasu(self):
        self.zasilka(30000,True)
        self.obnov()
        self.assertEqual(self.stav(),['shelter',False,True,1,False,1])

    def test_leky_po_uspanem_panelu(self):
        self.zasilka(30000)
        self.js("""()=>{
            delete window._travelCompleting;
            updateTimedQuests();
            need(!state.timedQuests[0].failed && !state.timedQuests[0].completed,'před příchodem');
            checkTravelComplete();checkTravelComplete();
        }""")
        self.assertEqual(self.stav(),['shelter',True,False,2,True,0])

    def test_prerusena_cesta_neplati(self):
        self.zasilka(30000)
        self.js("delete window._travelCompleting;state.world.travelPaused=true;checkTravelComplete();")
        self.assertEqual(self.stav(),['hospital',False,True,1,False,0])

    def test_maya_a_denni_ukoly_po_navratu(self):
        target=self.js("""()=>{
            at('scout_maya');acceptNPCQuest('scout_maya','find_survivor');
            const t=state.npcQuests.scout_maya.progress.targetLocation;
            need(t && t!==state.world.currentLocation,'cíl u zadavatele');
            state.npcQuests.old_merchant={id:'protect_caravan',progress:{escortLocations:1}};
            state.stats.travelled=9;
            state.dailyQuests.progress={travelled:1,explored:1};
            const w=state.world;
            w.visitedLocations=w.visitedLocations.filter(id=>id!==t);
            window._travelCompleting=true;
            Object.assign(w,{travelTo:t,traveling:true,travelPaused:false,
                travelStart:Date.now()-120000,travelDuration:60000});
            state.map.traveling=true;
            checkSpecialQuestTriggers(t);updateQuestProgressOnArrival();
            need(!state.npcQuests.scout_maya.progress.npcFound && state.stats.travelled===9,'za cesty');
            saveGame(true);
            return t;
        }""")
        for _ in range(2):
            self.obnov()
            self.assertEqual(self.js("""()=>{
                const m=state.npcQuests.scout_maya.progress,c=state.npcQuests.old_merchant.progress;
                const d=state.dailyQuests.progress;
                return [m.targetLocation,!!m.npcFound,c.escortLocations,c.exploredLocs,
                    state.world.currentLocation,state.stats.travelled,d.travelled,d.explored];
            }"""),[target,True,2,[target],target,10,2,2])

    def test_zastavky(self):
        self.assertEqual(self.js("""()=>{
            state.npcQuests={};
            const choices=Object.entries(NPC_QUESTS).filter(([,q])=>q.requirement.travels || q.requirement.explore);
            for(const [id,q] of choices) state.npcQuests[id]={id,progress:{}};
            for(const place of ['old_farm','shelter','old_farm','shelter']) {
                whereTo(place);updateQuestProgressOnArrival();
            }
            const n=PPVztahy.find('old_merchant');
            for(const [id,q] of choices) {
                const a=state.npcQuests[id],r=getNPCQuestProgress(a,q);
                need(r.current===2 && r.complete===(r.required===2),id+' započtení');
                need(renderQuestProgress(a,q).includes('2/'+r.required),id+' rozhovor');
                need(PPUkoly.destination(n,a,q,r.complete)===(r.complete?PPVztahy.spot(n):null),id+' mapa');
            }
            return choices.length;
        }"""),32)

    def test_zasilka_bez_prijemce(self):
        self.js("""()=>{
            at('old_merchant');
            state.resources={wood:4,metal:6,raw_meat:3,mutant_blood:4,fish:5};
            acceptNPCQuest('old_merchant','find_goods');
            const a=state.npcQuests.old_merchant;
            a.deliverTarget='removed';
            delete a.startState;
            state.npcQuests.scout_maya={id:'find_survivor',progress:{targetLocation:'removed'}};
            saveGame(true);
        }""")
        self.obnov()
        self.js("""()=>{
            const a=state.npcQuests.old_merchant,d=NPC_QUESTS.find_goods;
            const expect=(ok,msg)=>{if(!ok)throw Error(msg)};
            const maya=state.npcQuests.scout_maya.progress;
            expect(WORLD_LOCATIONS.some(l=>l.id===maya.targetLocation && l.name===maya.targetLocationName),'Maya');
            expect(d.deliverTargets.includes(a.deliverTarget),'příjemce');
            expect(getNPCQuestProgress(a,d).current===0,'staré zásoby');
            a.progress.resourcesCollected=10;
            state.world.currentLocation=PPVztahy.spot(PPVztahy.find(a.deliverTarget));
            showNPCDetail(a.deliverTarget);
            const html=document.querySelector('#postApoModalOverlay').innerText;
            expect(html.includes('Dřevo × 4') && html.includes('Kov × 6'),'rozpis '+html);
        }""")
        self.page.locator('#postApoModalOverlay [onclick^="completeDeliverQuest"]').tap()
        self.assertEqual(self.js("""()=>{
            const r=state.resources;
            completeNPCQuest('old_merchant');
            return [r.wood,r.metal,r.raw_meat,r.fish,!!state.npcQuests.old_merchant.id];
        }"""),[0,0,3,5,False])

    def test_odmena_pri_vysoke_duvere(self):
        self.js("""()=>{
            at('old_merchant');state.resources={};
            acceptNPCQuest('old_merchant','find_goods');
            const a=state.npcQuests.old_merchant, receiver=a.deliverTarget;
            at(receiver);addResource('wood',10,true);
            state.npcRelations.old_merchant={trust:138,quests:3};
            state.npcRelations[receiver]={trust:98,quests:5};
            // Vysoká úroveň a stav účtu mají vlastní jednorázové odměny.
            state.char.totalXP=40000;recalculateLevelFromTotalXP();
            state.money=GAME_CONSTANTS.MAX_MONEY;checkAchievements();
            state.money=GAME_CONSTANTS.MAX_MONEY-4;
            const before=state.char.totalXP;
            completeNPCQuest('old_merchant');
            const html=document.querySelector('#postApoModalOverlay').innerText;
            need(state.npcRelations.old_merchant.trust===138 && state.npcRelations.old_merchant.quests===4,'zadavatel');
            need(state.npcRelations[receiver].trust===100 && state.npcRelations[receiver].quests===5,'příjemce');
            need(html.includes('+2 důvěry') && !html.includes('+20 důvěry') &&
                html.includes('4 peněz') && html.includes((state.char.totalXP-before)+' XP'),html);
        }""")

    def test_chybejici_cil_leku(self):
        self.zasilka(30000)
        self.js("""()=>{
            state.timedQuests[0].objectives.pop();
            saveGame(true);
        }""")
        self.obnov()
        self.assertEqual(self.stav(),['shelter',True,False,2,True,0])

    def poklad(self,pred):
        return self.js("""pred=>{
            whereTo('shelter');state.stats.treasuresFound=0;
            state.resources={};
            state.npcQuests={old_merchant:{id:'find_goods',progress:{resourcesCollected:0}}};
            RANDOM_EVENTS.find(e=>e.id==='treasure_map').trigger();
            const t=state.treasureLocation;
            need(t.locationId!=='shelter' && PPUkoly.journal().some(card=>card.includes(t.locationName)),
                'cíl z mapy v deníku');
            t.expiresAt=Date.now()-pred;
            window._travelCompleting=true;
            Object.assign(state.world,{travelTo:t.locationId,traveling:true,travelPaused:false,
                travelStart:Date.now()-120000,travelDuration:60000});
            state.map.traveling=true;
            saveGame(true);
            return [getMoney(),t.locationId];
        }""",pred)

    def test_poklad_vcas_offline(self):
        money,loc=self.poklad(30000)
        self.obnov()
        self.assertEqual(self.js('state.world.currentLocation'),loc)
        self.assertIsNone(self.js('state.treasureLocation'))
        self.assertEqual(self.js('state.stats.treasuresFound'),1)
        n=self.js('state.npcQuests.old_merchant.progress.resourcesCollected')
        self.assertTrue(3<=n<=7)
        paid=self.js('getMoney()')
        self.assertTrue(200<=paid-money<=499)
        self.obnov()
        self.assertEqual(self.js('[getMoney(),state.stats.treasuresFound]'),[paid,1])

    def test_poklad_pozde(self):
        money,loc=self.poklad(90000)
        self.js("delete window._travelCompleting;checkTravelComplete();checkTravelComplete()")
        self.assertEqual(self.js('[state.world.currentLocation,state.treasureLocation,state.stats.treasuresFound,getMoney()]'),
                         [loc,None,0,money])

    def test_anglicky_seznam(self):
        p=self.page
        p.set_viewport_size(dict(width=320,height=700))
        p.goto(base.base.base.HRA.as_uri()+'/index.html?lang=en&qa=1',timeout=65000)
        self.js("""()=>{
            state.npcQuests={fortune_rosa:{id:'discredit_rival',progress:{exploredLocs:['old_farm']}},
                old_merchant:{id:'find_goods',progress:{resourcesCollected:10},deliverTarget:'elder_tomas'}};
            state.resources={wood:4,metal:6};state.world.currentLocation='shelter';
            state.treasureLocation={locationId:'old_farm',expiresAt:Date.now()+60000};
            closeModal();openAllQuests();switchQuestTab('npc');
        }""")
        p.wait_for_function("document.querySelector('#quest-npc').innerText.includes('Distinct places')")
        body=p.locator('#quest-npc').inner_text()
        for term in ('1/3','Visited','Old Farm','Familiar places count','Wood × 4','Metal × 6'):
            self.assertIn(term.lower(),body.lower())
        self.js("switchQuestTab('missions')")
        cache=p.locator('#quest-missions [data-mission=treasure]').inner_text()
        self.assertIn('Hidden cache',cache)
        self.assertIn('1 min',cache.lower())
        self.assertIn('old farm',cache.lower())
        self.js("switchQuestTab('npc')")
        self.assertTrue(self.js("""()=>{const el=document.querySelector('#quest-npc');
            return el.scrollWidth<=el.clientWidth+1;}"""))


if __name__=='__main__':
    unittest.main()
