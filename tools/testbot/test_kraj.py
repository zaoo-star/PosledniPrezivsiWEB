"""Kraj po návratu, pohyb, cestování a svědci. Lokální hra bez připojení k účtu."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Kraj(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def start(self):
        self.js("""()=>{
            checkAchievements();closeModal();
            state.world.currentLocation='junkyard';
            state.firstTravelDone=true;
            Object.assign(state.resources,{scrap:30,wood:12,metal:6,electronics:3,fuel:8,cloth:3});
            window.launch=()=>{
                const location=WORLD_LOCATIONS.find(x=>x.id==='junkyard');
                ve2Start(location);window.E=_explore3D;
                window.X=PPKraj.view(E);window.M=X.map;
                E.enemies.forEach(e=>e.alive=false);ve2Status();ve2Kick(600);
            };
            window.again=()=>{
                PPKraj.remember(E);E.running=false;closeModal();window._explore3D=null;
                state.world=JSON.parse(JSON.stringify(state.world));launch();
            };
            launch();
        }""")
        self.page.wait_for_function('!!PPLes.point(E,E.ve2.hero)')

    def test_pamet(self):
        self.start()
        self.assertEqual(self.js("""()=>{
            const hero=E.ve2.hero;
            const q=M.near(hero).find(q=>M.barrier(E,q,false));
            if(!q||!M.barrier(E,q,true))throw Error('Chybí místo pro stavbu');
            const pit={x:12,y:18};
            PPLes.scenery(E).scorch(pit,2);
            const h=M.collapse(E),i=M.houses.indexOf(h);
            X.r.boxes[M.id(hero)]={wood:1};
            const item=E.lootItems[1];item.collected=true;
            PPKraj.collect(E,item);const p=item.cell;
            again();
            return [M.solid(q),M.houses[i].model.fallen,E.les.damage.marks.some(a=>M.eq(a,pit)),
                    X.r.boxes[M.id(hero)].wood,X.seen.has(M.id(hero)),
                    E.lootItems.some(o=>M.eq(o.cell,p)&&o.old),M.passages.every(a=>!M.solid(a.gate))];
        }"""),[True,True,True,1,True,True,True])

    def test_dalsi_vyprava(self):
        self.start()
        self.assertEqual(self.js("""()=>{
            E.lootItems.forEach(o=>o.collected=true);again();
            const count=E.lootRemaining;
            if(E.lootItems.some(o=>!o.collected&&M.solid(o.cell)))throw Error('Bedna v překážce');
            const ids=E.lootItems.map(o=>M.id(o.cell));
            for(const k in X.r.opened)X.r.opened[k]-=PPKraj.day+50;
            again();
            return [count,new Set(ids).size===ids.length,E.lootItems.every(o=>!o.old)];
        }"""),[4,True,True])

    def test_skrys_a_zmena_chuze(self):
        self.start()
        p=self.page
        p.locator('#krMode').tap()
        p.locator('.kr-actions button').filter(has_text='Plížení').tap()
        self.assertEqual(self.js('X.mode'),'sneak')
        p.locator('#krMode').tap()
        p.locator('.kr-actions button').filter(has_text='Schovat').tap()
        n=self.js('state.resources.scrap')
        self.js("""()=>{const a=document.querySelector('.kr-actions button');a.click();a.click()}""")
        self.assertEqual(self.js('state.resources.scrap'),n-1)
        self.js("again();PPTabor.stash(X,M.id(E.ve2.hero))")
        p.locator('.kr-actions button').nth(1).tap()
        self.assertEqual(self.js('[state.resources.scrap,Object.keys(X.r.boxes).length]'),[n,0])

    def test_dum_sklep_a_spanek(self):
        self.start()
        p=self.page
        self.js("E.ve2.hero=M.houses[0].cell;state.status.energy=12;PPTabor.house(X,0)")
        def tap(text):
            p.locator('.kr-actions button').filter(has_text=text).first.tap()
        tap('Zabydlet');tap('Potvrdit')
        self.js('PPTabor.house(X,0)')
        tap('Přespat');tap('Potvrdit')
        self.assertEqual(self.js('[state.status.energy,state.resources.wood,X.r.shelters]'),[72,8,[0]])
        p.emulate_media(reduced_motion='reduce')
        self.js('PPTabor.house(X,0)')
        tap('Sejít')
        def target(x,y):
            b=p.locator('.kr-room canvas').bounding_box()
            p.touchscreen.tap(b['x']+x*b['width']/400,b['y']+y*b['height']/273)
        target(200,158)
        tap('Odkrýt')
        target(356,159)
        tap('Prohledat')
        self.assertEqual(self.js('E.loot.length'),1)
        tap('Zpět do přízemí')
        tap('Vyjít')
        self.assertEqual(p.locator('.kr-room .kr-head strong').text_content(),'Horní patro')
        self.js('again();E.ve2.hero=M.houses[0].cell;PPTabor.house(X,0)')
        self.assertTrue(p.locator('.kr-actions button').filter(has_text='Přespat').is_disabled())
        tap('Sejít');target(356,159);tap('Prohledat')
        self.assertEqual(self.js('E.loot.length'),0)

    def test_nepritel_na_opacnem_konci_mapy(self):
        self.start()
        self.js("""()=>{
            E.ve2.hero=M.houses[0].cell;
            const far=M.all.find(p=>!M.solid(p)&&M.dist(p,E.ve2.hero)>12);
            Object.assign(E.enemies[0],{alive:true,ignored:true,cell:far});
            ve2Status();PPTabor.open(E);
        }""")
        p=self.page
        p.locator('.kr-actions button').filter(has_text='Prohlédnout dům').tap()
        self.assertIn('1 nepřítel',p.locator('.kr-safety').inner_text())
        self.assertIn('1',p.locator('#ve2foes').inner_text())
        for label in ('Zabydlet','Přespat'):
            self.assertTrue(p.locator('.kr-actions button').filter(has_text=label).is_disabled())
        for label in ('Sejít','Vyjít','Skrýš'):
            self.assertTrue(p.locator('.kr-actions button').filter(has_text=label).is_enabled())
        self.assertEqual(self.js('[state.resources.wood,state.resources.cloth,X.r.shelters]'), [12,3,[]])

    def test_nebezpeci_pri_potvrzeni_a_pri_navratu(self):
        self.start()
        self.js("""()=>{
            window.dom=()=>{
                E.ve2.hero=M.houses[0].cell;PPTabor.house(X,0);
            };
            window.zasoby=()=>[state.resources.wood,state.resources.cloth,X.r.shelters,
                ...['food','water'].map(k=>state.inv.find(i=>i.id===k).count),!!PPKraj.get().rest];
            dom();
        }""")
        p=self.page
        def button(label):
            return p.locator('.kr-actions button').filter(has_text=label)
        button('Zabydlet').tap()
        self.js("E.enemies[0].alive=true")
        button('Potvrdit').tap()
        self.assertTrue(button('Zabydlet').is_disabled())
        self.assertEqual(self.js('zasoby()'),[12,3,[],100,100,False])
        self.js('E.enemies[0].alive=false;dom()')
        button('Zabydlet').tap()
        self.js("()=>{const b=document.querySelector('.kr-actions button.yes');b.click();b.click()}")
        self.assertEqual(self.js('zasoby()'),[8,1,[0],100,100,False])
        self.js("again();E.enemies[1].alive=true;dom()")
        self.assertEqual(p.locator('.kr-head strong').text_content(),'Tvůj úkryt')
        self.assertTrue(button('Přespat').is_disabled())
        self.js("E.enemies[1].alive=false;dom()")
        button('Přespat').tap()
        self.js("E.enemies[2].alive=true")
        button('Potvrdit').tap()
        self.assertTrue(button('Přespat').is_disabled())
        self.assertEqual(self.js('zasoby()'),[8,1,[0],100,100,False])
        self.js("E.enemies[2].alive=false;state.char.hp=18;state.status.energy=7;dom()")
        button('Přespat').tap()
        button('Potvrdit').tap()
        self.assertEqual(self.js('zasoby()'),[8,1,[0],99,99,True])
        self.assertEqual(self.js('[state.char.hp,state.status.energy]'),[38,67])

    def test_prespani_bez_ukrytu_a_zasob(self):
        self.start()
        self.js("""()=>{
            E.ve2.hero=M.houses[0].cell;
            state.status.energy=10;state.char.hp=12;PPTabor.house(X,0);
        }""")
        def tap(label):
            self.page.locator('.kr-actions button').filter(has_text=label).tap()
        tap('Přespat')
        self.js("window.jidlo=state.inv.shift()")
        tap('Potvrdit')
        self.assertTrue(self.page.locator('.kr-actions button').filter(has_text='Přespat').is_disabled())
        self.assertEqual(self.js("[!!PPKraj.get().rest,state.inv[0].count]"),[False,100])
        self.js("state.inv.unshift(jidlo);PPTabor.house(X,0)")
        tap('Přespat')
        tap('Potvrdit')
        self.assertEqual(self.js("[state.char.hp,state.status.energy,X.r.shelters]"), [17,40,[]])

    def test_nabidka_na_mobilu(self):
        self.start()
        p=self.page
        for w,h in ((390,844),(320,600),(360,720),(812,375),(640,320)):
            p.set_viewport_size(dict(width=w,height=h))
            self.js("E.ve2.hero=M.houses[0].cell;PPTabor.open(E)")
            for panel in ('field','house'):
                if panel=='house':
                    p.locator('.kr-actions .place').tap()
                p.wait_for_function("[...document.querySelectorAll('.kr-actions img,.kr-safety img')].every(i=>i.naturalWidth>0)")
                self.assertEqual(self.js("""()=>{
                    const el=document.querySelector('.kr-sheet');
                    return [el.dataset.view,el.scrollWidth<=el.clientWidth,
                        [...el.querySelectorAll('button')].every(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth),
                        el.querySelectorAll('.kr-actions img').length===el.querySelectorAll('.kr-actions button').length];
                }"""),[panel,True,True,True],(w,h))
            p.locator('.kr-head button').tap()
        self.js("X.mode='run';state.status.energy=2;PPKraj.speed(E)")
        self.assertEqual(self.js("document.querySelector('#krMode').textContent"),'Chůze')

    def test_auto_a_prijezd(self):
        self.start()
        self.js("""()=>{
            const o=M.objects.find(o=>o.i===7&&!o.p.fire&&M.near(o).some(q=>!M.solid(q)));
            E.ve2.hero=M.near(o).find(q=>!M.solid(q));PPTabor.object(X,o);
        }""")
        p=self.page
        p.locator('.kr-actions button').filter(has_text='Opravit auto').tap()
        p.locator('.kr-actions button').filter(has_text='Potvrdit').tap()
        result=self.js("""()=>{
            const k=PPKraj,car=k.car();
            const path=WORLD_PATHS.find(p=>p.from==='old_farm'&&p.to==='junkyard');
            const id='old_farm';
            car.enabled=false;const walk=calculateFinalTravelTime(path,id);
            car.enabled=true;const drive=calculateFinalTravelTime(path,id);
            k.depart('junkyard',id);k.arrive('junkyard',id);
            const spent=state.resources.fuel;
            k.arrive(id,'junkyard');again();
            return [walk>drive,spent,car.at,
                M.passages.some(p=>PPKraj.side(p)===k.get().arrival.via&&M.eq(p.gate,E.ve2.hero)),
                state.resources.scrap,state.resources.electronics];
        }""")
        self.assertEqual(result,[True,7,'old_farm',True,22,1])

    def test_stin_a_zvuk(self):
        self.start()
        result=self.js("""()=>{
            state.time.hours=23;X.lamp=false;PPKraj.sight(E);
            const small=X.visible.size;
            X.lamp=true;
            const sizes=Array.from({length:8},(_,i)=>{E.ve2.facing=i;PPKraj.sight(E);return X.visible.size});
            const e=E.enemies[0];
            Object.assign(e,{alive:true,cell:{x:7,y:14},enemyId:'raider',facing:4});delete e.move;
            X.mode='sneak';
            const quiet=PPKraj.notice(E,e);
            e.alertUntil=performance.now()+8000;
            const loud=PPKraj.notice(E,e);
            const a={alive:true,hp:3,maxHp:100,team:'enemy'},b={...a};
            const cs={les:{trip:{enemies:[{enemyId:'raider'},{enemyId:'soldier'}],group:[0,1]}},combatType:'explore3d',units:[a,b],log:[]};
            PPKraj.morale(cs,a);PPKraj.morale(cs,b);
            return [Math.max(...sizes)>small,quiet,loud,a.left,b.left];
        }""")
        self.assertEqual(result,[True,False,True,'flee','yield'])

    def test_skutecne_vzdani_a_navrat_bez_druhe_odmeny(self):
        self.start()
        self.js("""()=>{
            setupExplore3DCombatHook();
            Object.assign(E.enemies[0],{alive:true,cell:{x:8,y:16},name:'Nájezdník',enemyId:'raider'});
            E.running=false;E.inCombat=true;start3DCombat(E.enemies[0]);
        }""")
        self.page.wait_for_function("window._explore3D_combatStarted && document.querySelector('#cv2c')")
        self.assertEqual(self.js("""()=>{
            const c=window.combatState,u=c.units.find(u=>u.team==='enemy');
            u.hp=1;u.actionsLeft=1;c._turnLocked=true;performAITurn(u);return u.left;
        }"""),'yield')
        self.page.wait_for_timeout(740)
        self.js('if(window.combatState&&E._wonEncounter)handleCombatVictory()')
        self.page.wait_for_function("E.running&&!E.inCombat&&document.querySelector('#ve2c')")
        self.assertEqual(self.js("[E.killedEnemies.length,E.lootItems.some(o=>o.kind==='Ostatky'),E.enemies[0].alive]"),[0,False,False])

    def test_karavana_a_cesta_bez_paliva(self):
        self.start()
        self.assertEqual(self.js("""()=>{
            const k=PPKraj,s=k.get(),c=k.caravan(),pairs=new Set();
            for(let i=0;i<48;i++){
                const v=k.caravan(Date.now()+i*7200000);
                if(!WORLD_PATHS.some(p=>p.from===v.id&&p.to===v.next||p.to===v.id&&p.from===v.next))
                    throw Error('Úsek '+v.id+' / '+v.next);
                pairs.add(v.id);
            }
            state.resources.fuel=0;s.car={enabled:true,at:'junkyard'};
            k.depart('junkyard','old_farm');k.arrive('junkyard','old_farm');
            state.world.currentLocation=c.id;k.exchange(c.id);k.exchange(c.id);
            return [pairs.size>=5,state.resources.fuel,state.resources.scrap,s.car.at];
        }"""),[True,1,26,'junkyard'])

    def city(self):
        src=(base.HRA/'rez/mesto.js').read_text().replace('window.PPMesto=','window.testCity=').replace(
            'return {open,close};','return {open,close,meet,active:()=>active};')
        self.js('(()=>{'+src+'})()')
        self.js("""()=>{
            checkAchievements();closeModal();state.world.currentLocation='bucovice';testCity.open();
            window.m=testCity.active();
            window.visit=id=>{
                const p=m.byId[id];m.walk=false;testCity.meet(m,p);
            };
            window.press=id=>{
                const b=m.panel.querySelector('[data-cmd="kr-'+id+'"]');
                if(!b)throw Error(id+' / '+m.panel.innerText);b.click();
            };
        }""")

    def test_svedci_a_nahrada(self):
        self.city()
        self.assertEqual(self.js("""()=>{
            const k=PPKraj.get(),e=state.resources.electronics,money=state.money;
            m.people[0].cell=m.hero.cell;
            visit('trh');press('vzit');press('kradez');
            const result=[k.debt,state.resources.electronics-e,k.people[m.people[0].id].offence];
            visit('jan');press('nahrada');press('zaplatit');
            visit('trh');return [...result,k.debt,money-state.money,!m.panel.querySelector('[data-cmd="kr-vzit"]')];
        }"""),[10,1,'theft',0,10,True])

    def test_patrani(self):
        self.city()
        self.assertEqual(self.js("""()=>{
            const n=state.resources.herbs;
            for(const p of ['deska','ela','sara','vlak','milena']){
                visit(p);press('stopa');press('pokracovat');
            }
            visit('milena');
            return [state.resources.herbs-n,!m.panel.querySelector('[data-cmd="kr-stopa"]')];
        }"""),[3,True])


if __name__=='__main__':
    unittest.main()
