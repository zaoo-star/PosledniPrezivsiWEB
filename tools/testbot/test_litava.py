"""Mobilní testy proti místním souborům, bez účtu a bez spojení s databází."""
from pathlib import Path
import os
import unittest
from playwright.sync_api import sync_playwright


class Litava(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw=sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,
            args=['--disable-gpu','--disable-software-rasterizer','--mute-audio'])
        cls.addClassCleanup(cls.browser.close)

    def start(self,lang='cs'):
        p=self.browser.new_page(offline=True,service_workers='block',has_touch=True,is_mobile=True,
            viewport={'width':360,'height':740},locale='cs-CZ')
        self.addCleanup(p.close)
        self.errors=[]
        p.on('pageerror',lambda e:self.errors.append(e.stack))
        p.route('https://**',lambda r:r.abort())
        p.route('http://**',lambda r:r.abort())
        p.route_web_socket('**/*',lambda ws:ws.close())
        p.set_default_timeout(12000)
        p.goto((Path(__file__).resolve().parents[2]/'hra/index.html').as_uri()+'?lang='+lang,timeout=90000)
        self.p=p
        self.js=p.evaluate
        self.js("""()=>{
            Object.assign(state.char,{gender:'male',classId:'survivor',name:'Test',hp:100});
            Object.assign(state,{activeTab:'map',confirmed:true,starterToolChosen:true,firstTravelDone:true});
            Object.assign(state.world,{currentLocation:'shelter',traveling:false,kraj:{}});
            // Úspěchy má postava hotové, okno s nimi by překrylo klepnutí.
            state.achievements=ACHIEVEMENTS.map(a=>a.id);
            state.guide={enabled:false,done:{}};state.time.hours=13;
            state.inv=[{...ITEMS.find(i=>i.id==='radio'),count:1}];
            Object.assign(state.resources,{scrap:10,cloth:5,herbs:0});
            state.companions=['scout','dog','trader_npc'].map(id=>({...COMPANIONS.find(c=>c.id===id),loyalty:20,hp:30,maxHp:40,inCombat:true}));
            checkAchievements();closeModal();
            window.launch=id=>{
                closeModal();state.world.currentLocation=id;
                ve2Start(WORLD_LOCATIONS.find(q=>q.id===id));
                window.E=_explore3D;window.X=PPKraj.view(E);window.M=X.map;
                E.enemies.forEach(e=>e.alive=false);ve2Status();ve2Kick(600);
            };
            window.quit=()=>{PPKraj.remember(E);E.running=false;closeModal();window._explore3D=null;};
        }""")
        self.assertEqual(self.js('window.PP_LANG||"cs"'),lang)

    def tearDown(self):
        self.assertFalse(self.errors)

    def test_radio(self):
        self.start('en')
        self.js('showBroadcast()')
        self.assertIn('Answer call',self.p.locator('.sv-box').inner_text())
        self.assertLessEqual(self.js("document.querySelector('.sv-box').scrollWidth"),360)
        self.p.locator('[data-station=music]').tap()
        self.p.locator('[data-station=off]').tap()
        self.p.locator('[data-station=accept]').tap()
        self.assertTrue(self.js('PPSvet.report().active'))
        self.assertFalse(self.js('PPSvet.accept(PPSvet.report().day)'))
        self.p.locator('[data-station=map]').tap()
        self.assertTrue(self.js("!!document.querySelector('#modal.show')"))
        self.js("""()=>{
            window.dd=PPSousede.day;window.d=20400;PPSousede.day=()=>d;
            delete state.world.kraj.signal;
        }""")
        for i in range(4):
            self.assertEqual(self.js("""i=>{
                d=20400+i;state.world.kraj={};
                if(!PPSvet.accept(d))throw Error('accept');
                launch(PPSvet.report().loc);
                if(!X.event||X.event.signal!==d)throw Error('no courier');
                return [PPSvet.price(),M.dist(E.ve2.hero,X.event.cell)];
            }""",i),[[4,5,5,4][i],3])
            self.js("E.ve2.hero=X.event.cell;PPTabor.event(X)")
            self.p.locator('.kr-actions button').last.tap()
            self.assertEqual(self.js("""()=>{
                PPTabor.event(X);quit();state.world=JSON.parse(JSON.stringify(state.world));
                return [PPSvet.price(),PPSvet.report().done,state.resources.cloth,state.resources.herbs,PPKraj.get().helped];
            }"""),[3,True,4-i,2*(1+i),1])
        self.assertEqual(self.js("""()=>{
            d++;PPSvet.accept(d);d++;const old=PPSvet.report().day;d++;
            return [old,PPSvet.report().active,PPSvet.price()];
        }"""),[20404,False,4])

        self.assertEqual(self.js("""()=>{
            const k=PPKraj.get();
            k.signal={day:d,done:true,accepted:true,story:1};
            return [PPSvet.report().index,PPSvet.report().done];
        }"""),[1,True])

    def test_party(self):
        self.start()
        self.js('showCompanionsInfo()')
        self.p.locator('[onclick="PPParta.open()"]').tap()
        tap=lambda k:self.p.locator('[data-camp="'+k+'"]').tap()
        tap('0');tap('start');tap('alone')
        self.assertTrue(self.js('state.companions[2].camp.hurt'))
        tap('list');tap('2');tap('mend')
        self.assertEqual(self.js("""()=>{
            PPParta.remember('key');
            state.companions=JSON.parse(JSON.stringify(state.companions));PPParta.open(0);
            return [state.companions[0].camp.ready,!!state.companions[2].camp.hurt];
        }"""),[True,False])
        tap('keep')
        self.assertEqual(self.js("""()=>{
            const c=state.companions[0],ally={alive:true,hp:20,team:'player',isCompanion:true,companionId:c.uniqueId||c.id};
            const cs={units:[ally],combatType:'normal',log:[],pairShield:true};
            const hit=()=>PPTactics.reduce(cs,{team:'enemy'},ally,20);
            return [c.loyalty,!!PPParta.partner(cs),hit(),hit(),!!c.camp.ready];
        }"""),[26,True,10,20,False])
        self.js("launch('junkyard')")
        self.assertEqual(self.js("""()=>{
            state.time.hours=23;PPKraj.get().battery.charge=1;PPKraj.foot(E,E.ve2.hero,E.ve2.hero);PPTabor.open(E);
            return [X.lamp,PPKraj.get().battery.charge];
        }"""),[False,0])
        self.p.locator('.kr-actions button').filter(has_text='Dobít').tap()
        self.assertEqual(self.js('[X.lamp,PPKraj.get().battery.charge]'),[True,60])

    def test_parley(self):
        self.start()
        self.js("""()=>{
            state.companions=[];launch('junkyard');setupExplore3DCombatHook();
            Object.assign(E.enemies[0],{alive:true,cell:{x:8,y:16},name:'Nájezdník',enemyId:'raider'});
            E.running=false;E.inCombat=true;start3DCombat(E.enemies[0]);
        }""")
        self.p.wait_for_function("window._explore3D_combatStarted && document.querySelector('#cv2c')")
        self.js("""()=>{
            const c=window.combatState,u=c.units.find(q=>q.isPlayer),foe=c.units.find(q=>q.team==='enemy');
            c._turnLocked=false;c._actionInProgress=false;c.selectedUnit=u;u.actionsLeft=2;u.acted=false;
            foe.hp=foe.maxHp;PPTactics.open();
        }""")
        self.p.locator('[data-tactic=parley]').tap()
        self.p.wait_for_function("E.running&&!E.inCombat&&document.querySelector('#ve2c')")
        self.assertEqual(self.js("[E.killedEnemies.length,E.lootItems.some(o=>o.kind==='Ostatky'),E.enemies[0].alive,state.resources.scrap]"),[0,False,False,6])

    def test_town(self):
        self.start('en')
        self.js("""()=>{
            state.base=['bed','firepit'];
            Object.assign(state.settlement,{name:'Hrádek',buildings:['garden','water','workshop'],
                settlers:[{name:'Josef',type:'builder'},{name:'Eva',type:'medic_s'}]});
            window.tour=()=>{
                const a=document.createElement('button');document.body.appendChild(a);a.textContent='Tour';PPOsada.open(a);
            };
            tour();
        }""")
        for i in range(2):
            f=self.p.locator('.rez-town iframe').element_handle().content_frame()
            f.wait_for_function("document.querySelector('#street')?.dataset.position!=null",timeout=17000)
            do=lambda key:f.locator('[data-do="'+key+'"]').first.tap()
            f.locator('#residents').tap()
            do('person')
            f.locator('#extras button').filter(has_text='Work').first.tap()
            do('enter')
            self.assertTrue(f.locator('.dv-room').is_visible())
            do('outside');do('plan')
            if not i:
                f.locator('.dv-grid button').nth(3).tap()
                do('path');do('flowers');do('save')
                self.p.wait_for_function('state.settlement.lots?.workshop===3')
                self.assertEqual(self.js('state.settlement.streetStyle[3]'),'both')
                f.evaluate("""()=>parent.postMessage({type:'town-plan',layout:{water:3,bed:3},styles:{}},'*')""")
                self.p.locator('.rez-town>button').tap()
                self.assertEqual(self.js('state.settlement.lots.workshop'),3)
                self.js('state.settlement=JSON.parse(JSON.stringify(state.settlement));tour()')
            else:
                self.assertTrue(f.locator('.dv-grid button').nth(3).evaluate("b=>b.classList.contains('on')"))
                do('cancel');do('enter');do('person');do('talk')
                self.p.wait_for_function("!document.querySelector('.rez-town')&&!!document.querySelector('#modal.show')")
                self.assertTrue(self.js('state.settlement.settlers[0]._talkCount>0'))

    def test_bridge_and_caravan(self):
        self.start()
        self.assertEqual(self.js("""()=>{
            window.dd=PPSousede.day;PPSousede.day=()=>20400;
            state.world.currentLocation='bucovice';
            const init=PPUlice.init;PPUlice.init=(m,n)=>{window.city=m;init(m,n);};
            const cross=()=>{
                closeModal();PPMesto.open();
                const c=city.bridges.filter(b=>!b.gone&&b.tiles.every(t=>t.bridge)).length;
                PPMesto.close();return c;
            };
            const before=JSON.stringify(state.cityDamage||{}),free=cross();
            PPSvet.accept(20400);
            const flood=cross();
            window._invasionEventCache={active:true,progress:75};
            return [free,flood,cross(),PPSvet.price(),before===JSON.stringify(state.cityDamage||{})];
        }"""),[2,1,2,3,True])
        self.assertEqual(self.js("""()=>{
            const k=PPKraj,s=k.get(),id=k.caravan().id;
            state.world.currentLocation=id;state.resources.scrap=2;state.resources.fuel=0;
            k.exchange(id);
            if(s.traded)throw Error('sold without paying');
            state.resources.scrap=4;k.exchange(id);k.exchange(id);
            const armor=state.equipped.armor={id:'leather_armor',durability:100,maxDurability:100};
            const full=PPSatna.outfit();armor.durability=12;
            const worn=PPSatna.outfit();
            return [state.resources.scrap,state.resources.fuel,full.wear,worn.wear,full.signature!==worn.signature];
        }"""),[1,1,0,1,True])

    def test_safe(self):
        self.start()
        self.p.emulate_media(reduced_motion='reduce')
        self.js("""()=>{
            launch('junkyard');E.ve2.hero=M.houses[0].cell;
            PPPatro.enter(X,0,-1);
        }""")
        def target(x,y):
            b=self.p.locator('.kr-room canvas').bounding_box()
            self.p.touchscreen.tap(b['x']+x*b['width']/400,b['y']+y*b['height']/273)
        def tap(text):
            self.p.locator('.kr-actions button').filter(has_text=text).first.tap()
        target(200,158);tap('Odkrýt');target(278,199)
        self.p.locator('.kr-actions button').filter(has_text='Chybí klíč').wait_for()
        self.assertEqual(self.js('E.loot.length'),0)
        tap('Zpět do přízemí');tap('Vyjít');target(317,179);tap('Prohledat')
        self.assertTrue(self.js('X.r.keys.vault0'))
        tap('Zpět do přízemí');tap('Sejít');target(278,199);tap('Prohledat')
        self.assertEqual(self.js('E.loot.length'),2)
        target(278,199);tap('Prohledat')
        self.assertEqual(self.js('E.loot.length'),2)
