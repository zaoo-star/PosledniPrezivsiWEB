"""Nájezdy na osadu na lokálním klientovi, bez sítě a účtu."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Obrana(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    tearDown = base.Osudy.tearDown

    def setUp(self):
        base.Osudy.setUp(self)
        self.js("""()=>{
            state.mainQuest.currentQuest='find_stranger';
            state.activeTab='base';state.world.currentLocation='shelter';state.map.inBase=true;
            state.firstTravelDone=true;state.money=2000;state.base=['wall','tower'];
            // Pevné hodiny mají jiný čas než start stránky. Den je už zpracovaný a
            // mezi přípravou a nájezdem nesmí v čase 0 přibýt produkce ani odměny.
            Object.assign(state.time,{days:45,gameStart:Date.now()-45*86400000,last:Date.now(),totalElapsed:5});
            Object.assign(state.settlement,{lastUpdateDay:45,_lastDailyProcessedDay:45});
            state.char.totalXP=91000;recalculateLevelFromTotalXP();
            Object.assign(state.settlement,{level:3,prosperity:60,defense:0,buildings:[],morale:70,
                resources:{food:100,water:100},raidStreak:0,raidsDefended:0,
                settlers:[{type:'guard',skillLevel:1,name:'Jan',personality:'loner'}]});
            window.checkRaid=(ok,msg)=>{if(!ok)throw Error(msg)};
            window.rollRaid=(result,fn)=>{
                const real=Math.random;let used=false;
                Math.random=()=>{if (used) return real();used=true;return result};
                try{fn()}finally{Math.random=real}
            };
            renderGame();closeModal();
        }""")

    def test_prehled(self):
        self.page.locator('#tabBase [onclick="showDefenseModal()"]').tap()
        self.assertEqual(self.js("""()=>{
            const info=PPObrana.plan();
            return [calculateSettlementDefense(),info.count,info.hpOff,info.dmgOff,info.chance,
                document.querySelector('.ob-sources').textContent.includes('Jan'),
                getComputedStyle(document.querySelector('.ob-cover')).backgroundImage.includes('osada.webp')];
        }"""),[50,3,25,12,74,True,True])
        self.assertEqual(self.js("""()=>{
            const s=state.settlement;
            s.defense=7;s.dog={name:'Rex',defense:5};s.settlers[0].skillLevel=5;
            s.settlers[0].personality='hero';s.specialization='military';
            s.buildings=['wall','barracks'];state.base.push('war_room');
            const d=PPObrana.defense();
            return [d.points,d.rows.reduce((n,r)=>n+r.value,0),d.structures,d.guards];
        }"""),[265,265,3,1])

    def test_obtiznost(self):
        self.assertEqual(self.js("""()=>{
            const orig=JSON.stringify(ENEMIES),s=state.settlement;
            let cases=0;
            for(let level=1;level<=6;level++)for(const player of [1,4,5,6,9,10,14,15,19,20,40,100]){
                s.level=level;state.char.level=player;state.base=[];s.settlers=[];
                let last=0;
                for(const points of [0,10,25,50,100,150,400]){
                    s.defense=points;state.time.days=5;s.prosperity=0;
                    const p=PPObrana.plan(),g=PPObrana.group(p);
                    state.time.days=999;s.prosperity=99;
                    checkRaid(JSON.stringify(PPObrana.group(PPObrana.plan()))===JSON.stringify(g),'stáří hry');
                    checkRaid(g.length===p.count && p.count===Math.min(level,player<6?1:player<10?2:player<15?3:player<20?4:5),'velikost');
                    checkRaid(g.filter(e=>e.id==='raider_boss').length===(g.length===5?1:0),'vůdce');
                    checkRaid(p.chance>=last && p.chance<=99 && p.chance>=15,'šance');
                    checkRaid(p.hpOff<=50 && p.dmgOff<=25 && g.every(e=>e.hp>0 && e.hp===e.maxHp && e.damage>0),'statistiky');
                    checkRaid(!p.loss.death && p.loss.food<=12 && p.loss.water<=10 && p.loss.money<=100,'ztráty');
                    last=p.chance;cases++;
                }
            }
            checkRaid(orig===JSON.stringify(ENEMIES),'změněná předloha');
            return cases;
        }"""),504)

    def test_osobni_obrana(self):
        self.js('startSettlementRaid()')
        self.page.locator('button[onclick^=defendSettlement]').tap()
        self.page.wait_for_function("window.combatState?.units?.some(u=>u.team==='enemy')")
        self.assertEqual(self.js("""()=>{
            const enemies=window.combatState.units.filter(u=>u.team==='enemy');
            return enemies.map(e=>[e.enemyId,e.maxHp,e.damage,e.defense,e.isElite]);
        }"""),[['raider',150,12,11,False],['raider',150,12,11,False],['bandit',222,23,17,False]])
        self.assertEqual(self.js("""()=>{
            const cs=window.combatState;
            window.raidWaveIndex=null;
            for(const e of cs.units.filter(u=>u.team==='enemy')) Object.assign(e,{hp:0,alive:false});
            handleCombatVictory();
            return [state.settlement.raidsDefended,state.settlement.raidStreak,
                document.querySelector('#modalContent').innerText.includes('+165 peněz')];
        }"""),[1,1,True])

    def test_zved_a_navrat(self):
        self.js("""()=>{
            state.settlement.level=1;state.world.currentLocation='old_farm';state.map.inBase=false;
            Object.assign(state.status,{energy:80,hunger:80,thirst:80});
            startSettlementRaid();
            const p=PPObrana.offer();defendSettlement(p.index,p.id);defendSettlement(p.index,p.id);
        }""")
        self.page.wait_for_function("window.combatState?.units?.some(u=>u.team==='enemy')")
        self.assertEqual(self.js("""[window.combatState.units.filter(u=>u.team==='enemy').length,
            state.world.currentLocation,state.status.energy,state.status.hunger,state.status.thirst]"""),
            [1,'shelter',60,72,72])

    def test_prohra(self):
        self.assertEqual(self.js("""()=>{
            const s=state.settlement;startSettlementRaid();
            const p=PPObrana.offer();
            checkRaid(p.chance===74 && p.loss.death===0,'náhled');
            state._raidOffer=JSON.parse(JSON.stringify(state._raidOffer));
            s.resources.food+=100;state.money+=1000;
            PPObrana.ask();const saved=PPObrana.offer();
            checkRaid(saved.loss.food===9 && saved.loss.money===75,'návrat do hry');
            rollRaid(.74,()=>autoDefendSettlement(p.index,p.id));
            autoDefendSettlement(p.index,p.id);
            return [s.resources.food,s.resources.water,state.money,s.morale,s.settlers.length,
                !!state._pendingRaidId,!!state._raidOffer,s.raidsDefended];
        }"""),[191,93,2925,62,1,False,False,0])

    def test_vyhra(self):
        self.assertEqual(self.js("""()=>{
            const s=state.settlement;s.raidStreak=2;
            startSettlementRaid();const p=PPObrana.offer();
            autoDefendSettlement(p.index,p.id-1);
            checkRaid(!!state._pendingRaidId,'staré tlačítko');
            rollRaid(.7399,()=>autoDefendSettlement(p.index,p.id));
            autoDefendSettlement(p.index,p.id);
            const saved=JSON.parse(localStorage.getItem('survival_hero_save'));
            return [s.raidStreak,s.raidsDefended,s.resources.food,s.resources.water,
                saved.settlement.raidStreak,!!saved._pendingRaidId,!!saved.pendingModal];
        }"""),[3,1,100,100,3,False,False])

    def test_mobil_a_ochrana(self):
        self.js("""()=>{
            state.settlement.banditProtection=Date.now()+1000;startSettlementRaid();
            checkRaid(!state._pendingRaidId,'výpalné');state.settlement.banditProtection=0;
            state.secrets=['cerny_truce'];startSettlementRaid();checkRaid(!state._pendingRaidId,'příměří');
            state.secrets=[];state.settlement.lastRaid=Date.now()-3*3600000;
            rollRaid(0,()=>checkRaid(!checkForRaid(),'odstup'));
            state.settlement.lastRaid=0;state.time.days=4;
            rollRaid(0,()=>checkRaid(!checkForRaid(),'ochrana nováčků'));
            state.time.days=30;state.settlement.level=6;state.char.level=25;
            startSettlementRaid();checkRaid(PPObrana.offer().count===5,'poslední vlna');
        }""")
        for w,h in [(320,568),(390,844),(844,390)]:
            self.page.set_viewport_size(dict(width=w,height=h))
            for fn in ['PPObrana.ask()', 'showDefenseModal()']:
                self.js(fn)
                self.assertTrue(self.js("""()=>{
                    const m=document.getElementById('modalContent'),el=m.querySelector('.ob-panel');
                    return m.scrollWidth<=m.clientWidth+1 && el.scrollWidth<=el.clientWidth+1 &&
                        [...el.querySelectorAll('button')].every(b=>b.offsetHeight>=44 && b.scrollWidth<=b.clientWidth+1);
                }"""),(w,h,fn))


if __name__=='__main__':
    unittest.main()
