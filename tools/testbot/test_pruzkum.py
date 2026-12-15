"""Stejná cesta z mapy i ze starého odkazu, včetně jednorázového převodu výpravy."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Pruzkum(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    tearDown = base.Osudy.tearDown
    mista = ['old_shed', 'campsite', 'dried_riverbed', 'roadside_camp', 'bucovice',
             'river_crossing', 'gambling_den', 'cl_lakeshore', 'cl_eastern_paradise']

    def setUp(self):
        base.Osudy.setUp(self)
        self.js("""()=>{
            // Přidělování odměn za testovací inventář by zkreslilo změnu peněz a XP.
            state.achievements=ACHIEVEMENTS.map(a=>a.id);
            closeModal();
            state.world.actionLimits={};
            window.brod='river_crossing';
            window.go=id=>{
                state.world.currentLocation=id;
                if(!state.world.visitedLocations.includes(id))state.world.visitedLocations.push(id);
                switchTab('map');renderGame();closeModal();
            };
            go(brod);
            window.oldTrip=()=>{state.activeDungeonExplore={locId:brod,steps:6,roomsExplored:2,
                enemiesKilled:1,grid:[[{type:'floor'}]],w:1,h:1,active:true,loot:[{type:'money',count:10}]};};
        }""")
        self.page.set_default_timeout(12000)

    def opened(self, loc='river_crossing'):
        self.page.wait_for_function("""id=>{
            const E=window._explore3D,c=document.getElementById('ve2c');
            return E?.les?.revision===6 && E.locationId===id && c?.width>300 && E.ve2?.hero &&
                PPLes.point(E,E.ve2.hero) && document.querySelector('#cv2.ve2.les');
        }""",arg=loc)
        self.assertEqual(self.js("""()=>document.querySelectorAll('[onclick*=dungeonExploreMove]').length"""),0)

    def test_vsechny_akce(self):
        errors=self.js("""peace=>{
            const wrong=[];
            for(const l of WORLD_LOCATIONS){
                state.world.currentLocation=l.id;
                const d=document.createElement('div');d.innerHTML=getLocationActionButtons(l);
                const c=[...d.querySelectorAll('button')].map(e=>e.getAttribute('onclick')||'');
                const count=c.filter(a=>a.includes('show3DExploration(')).length;
                if(count!==Number(!!l.enemies?.length||peace.includes(l.id))||
                    c.some(a=>a.includes("showActionModal('explore')")||a.includes('startDungeonExploration'))||
                    (l.id==='bucovice'&&!d.querySelector('.bc-enter'))||
                    (l.type==='dungeon'&&DUNGEON_FLOORS[l.id]&&!c.some(a=>a.includes('enterDungeon('))))wrong.push(l.id);
            }
            return wrong;
        }""", self.mista)
        self.assertEqual(errors,[])

    def test_vstup_z_mapy_mobilem(self):
        for loc in ['river_crossing']+[l for l in self.mista if l!='river_crossing']:
            with self.subTest(lokace=loc):
                self.js('id=>go(id)',loc)
                button=self.page.locator('#main button[onclick*="show3DExploration"]')
                self.assertEqual(button.count(),1)
                button.tap()
                self.opened(loc)
                self.assertEqual(self.js("""()=>[
                    _explore3D.enemies.length,
                    state.world.actionLimits['explore3d_'+_explore3D.locationId].count,
                    !!state.activeDungeonExplore,!!PPKraj.view(_explore3D)
                ]"""),[0,1,False,True])
                self.js('exit3DExploration(false)')

    def test_obnova_posledniho_vstupu(self):
        self.js("""()=>{
            oldTrip();
            state.world.actionLimits.explore_river_crossing={count:3,resetTime:Date.now()+3600000};
            // První vykreslení přepočítá maximum podle zvolené třídy.
            state.char.maxHp=calculateMaxHp();state.char.hp=67;
            window.before=getMoney();
            window.scrapBefore=state.resources.scrap;
            restoreDungeonExploreState();
        }""")
        self.opened()
        self.assertEqual(self.js("""()=>{
            const E=_explore3D;
            startDungeonExploration();
            return [getMoney()===before,state.resources.scrap===scrapBefore,state.char.hp,!state.activeDungeonExplore,E===_explore3D,
                E.lootItems.filter(o=>o.old).length,E.gridXP,
                state.world.actionLimits.explore3d_river_crossing.count];
        }"""),[True,True,67,True,True,2,47,3])
        self.assertEqual(self.js("""()=>{
            exit3DExploration(false);closeModal();
            startDungeonExploration();
            const div=document.createElement('div');div.innerHTML=getLocationActionButtons(getCurrentLocation());
            return [!!window._explore3D,[...div.querySelectorAll('button:disabled')].some(b=>b.textContent.includes('Průzkum'))];
        }"""),[False,True])

    def test_odchod_s_koristi(self):
        self.js("""()=>{
            window.scrapBefore=state.resources.scrap;
            window.exploredBefore=state.dailyQuests?.progress?.explored||0;
            show3DExploration(brod);
        }""")
        self.opened()
        self.assertEqual(self.js("""()=>{
            const E=window._explore3D;
            E.loot.push({items:[{...ITEMS.find(i=>i.id==='scrap'),count:3}]});
            E.exitReached=true;
            exit3DExploration(true);exit3DExploration(true);
            return [state.resources.scrap-scrapBefore,state.dailyQuests.progress.explored-exploredBefore,
                !window._explore3D,state.world.actionLimits.explore3d_river_crossing.count];
        }"""),[3,1,True,1])

    def test_navrat_z_boje(self):
        self.js("""()=>{
            oldTrip();state.activeDungeonExplore.active=false;
            state.activeCombat={combatType:'dungeon_explore'};
            restoreDungeonExploreState();
            delete state.activeCombat;
            handleDungeonExploreVictory();
        }""")
        self.opened()
        self.assertEqual(self.js('[!!state.activeDungeonExplore,_explore3D.gridXP]'),[False,47])

    def test_stare_odkazy_a_limit(self):
        self.js("""()=>{
            state.world.actionLimits.explore_river_crossing={count:1,resetTime:Date.now()+3600000};
            showActionModal('explore');startDungeonExploration();
        }""")
        self.opened()
        self.assertEqual(self.js("state.world.actionLimits.explore3d_river_crossing.count"),2)
        self.js("()=>{exit3DExploration(false);closeModal();startTimedAction('explore')}")
        self.opened()
        self.assertEqual(self.js('state.world.actionLimits.explore3d_river_crossing.count'),3)

    def test_cizi_lokace_a_zrusene_nacitani(self):
        self.assertEqual(self.js("""()=>{
            oldTrip();state.activeDungeonExplore.locId='old_shed';
            restoreDungeonExploreState();
            show3DExploration('old_shed');
            state.world.traveling=true;startDungeonExploration();
            state.world.traveling=false;state.isDead=true;showActionModal('explore');
            state.isDead=false;
            return [!!window._explore3D,!!state.activeDungeonExplore,!!document.querySelector('#les-loading')];
        }"""),[False,False,False])
        self.js("()=>{show3DExploration(brod);closeModal()}")
        self.page.wait_for_timeout(600)
        self.assertEqual(self.js('[!!window._explore3D,state.world.actionLimits.explore3d_river_crossing.count]'),[False,0])
