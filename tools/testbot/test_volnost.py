"""Dotykové ovládání bojového módu bez připojení k síti."""
import unittest
try:
    from . import test_vrakoviste as maps
except ImportError:
    import test_vrakoviste as maps


class Volnost(unittest.TestCase):
    setUpClass = classmethod(maps.Vrakoviste.setUpClass.__func__)
    setUp = maps.Vrakoviste.setUp
    tearDown = maps.Vrakoviste.tearDown

    def tap(self,x,y):
        b=self.page.locator('#ve2c').bounding_box()
        p=self.js('([x,y])=>PPLes.point(E,{x,y})',[x,y])
        self.page.touchscreen.tap(b['x']+p['x'], b['y']+p['y'])

    def test_zbran_chuze_a_zem(self):
        p=self.page
        self.js('E.enemies=[]')
        b=p.locator('#lesAim')
        b.locator('img').tap()
        self.assertEqual(p.locator('#cv2 h1').inner_text(),'BOJOVÝ MÓD')
        self.tap(7,15)
        if p.locator('.ok-ground').count():
            p.locator('.ok-ground').tap()
        self.assertEqual(p.locator('.ok-data b').text_content(),'Zem')
        self.assertEqual(self.js('getAmmoCount("arrow")'),45)
        p.locator('.ok-off').tap()
        self.assertEqual(self.js('getAmmoCount("arrow")'),45)
        self.tap(7,15)
        if p.locator('.ok-ground').count():
            p.locator('.ok-ground').tap()
        self.js('''()=>{const btn=document.querySelector('.ok-fire');btn.click();btn.click()}''')
        p.wait_for_function('!E.ve2.busy')
        self.assertEqual(self.js('[getAmmoCount("arrow"),E.les.damage.dents.length,E.ve2.hero.y]'),[44,1,16])
        self.assertEqual(b.get_attribute('aria-pressed'),'true')
        b.tap()
        self.assertEqual(p.locator('#cv2 h1').inner_text(),'PRŮZKUM')
        self.tap(7,15)
        p.wait_for_function('E.ve2.hero.y===15')

    def test_bedna_bez_odmeny(self):
        p=self.page
        self.js("E.enemies=[];E.lootItems=[{cell:{x:7,y:15},kind:'Bedna',collected:false}];E.lootRemaining=1;ve2Kick()")
        p.locator('#lesAim').tap()
        self.tap(7,15)
        self.assertIn('obsah',p.locator('.ok-data').inner_text())
        p.locator('.ok-fire').tap()
        self.assertEqual(self.js('[E.lootItems[0].destroyed,E.lootRemaining,E.loot.length,getAmmoCount("arrow")]'),[True,0,0,44])
        self.assertIn('0 / 0',p.locator('#ve2loot').text_content())

    def test_zasah_v_boji_a_ulozena_korist(self):
        self.assertEqual(self.js("""()=>{
            E._pendingEnemy=E.enemies[0];
            E.lootItems[0].collected=true;
            const cs={units:[{isPlayer:true,alive:true,hp:500},{team:'enemy',alive:true,hp:500}],log:[]};
            PPLes.fight(cs,E);
            const f=PPLes.scenery(cs),box=f.boxes[0];
            const shot=PPOkoli.resolve(cs,box.key);
            f.breakAt(shot,false);
            const loaded=JSON.parse(JSON.stringify(cs));
            return [!!E.lootItems[1].destroyed,!!E.lootItems[0].destroyed,
                !!PPOkoli.resolve(loaded,box.key),!!loaded.les.trip.boxes[1].destroyed];
        }"""),[True,False,False,True])

    def test_prvni_vystrel_do_zeme(self):
        p=self.page
        self.js("""()=>{
            E.enemies.length=1;
            Object.assign(E.enemies[0],{enemyId:'raider',cell:{x:8,y:16}});
            E.running=false;E.inCombat=true;
            start3DCombat(E.enemies[0]);
            window.actorReady=()=>!!window.combatState?._cv2G;
        }""")
        p.wait_for_function('actorReady()')
        self.js('window.cs=combatState')
        p.wait_for_function('cs._cv2G&&cv2CanAct(cs)&&cs.selectedUnit.isPlayer')
        p.locator('.cv2-w[role=button]').tap()
        p.wait_for_selector('#cv2.ok-active')
        self.js("""()=>{
            const a=cs._cv2G.center(7,17),rect=document.getElementById('cv2c').getBoundingClientRect();
            window.ap=cs.selectedUnit.actionsLeft;window.before=getAmmoCount('arrow');
            cv2Tap({clientX:a.x+rect.x,clientY:a.y+rect.y});
            manualMissChance=()=>0;
        }""")
        if p.locator('.ok-ground').count():
            p.locator('.ok-ground').tap()
        self.assertEqual(p.locator('.ok-data b').text_content(),'Zem')
        p.locator('.ok-fire').tap()
        self.assertEqual(self.js("""[before-getAmmoCount('arrow'),ap-cs.units.find(u=>u.isPlayer).actionsLeft,
            cs.les.damage.dents?.length]"""),[1,1,1])

    def test_nedostatek_munice_a_zmena_vybavy(self):
        p=self.page
        self.js("E.enemies=[];state.inv=[]")
        p.locator('#lesAim').tap()
        self.tap(7,15)
        self.assertTrue(p.locator('.ok-fire').is_disabled())
        self.js("state.inv=[{id:'ammo_arrow',type:'ammo',ammoType:'arrow',count:3}]")
        self.tap(7,15)
        self.js("state.equipped.weapon=null")
        p.locator('.ok-fire').tap()
        self.assertEqual(self.js('[getAmmoCount("arrow"),E.les.damage.dents?.length||0]'),[3,0])


class Ulice(unittest.TestCase):
    setUpClass = classmethod(maps.base.Osudy.setUpClass.__func__)
    tearDown = maps.Vrakoviste.tearDown

    def setUp(self):
        maps.base.Osudy.setUp(self)
        self.js("""()=>{
            checkAchievements();closeModal();
            state.world.currentLocation='bucovice';
            state.equipped.weapon={...ITEMS.find(i=>i.id==='bow')};
            state.inv=[{id:'ammo_arrow',type:'ammo',ammoType:'arrow',count:45}];
            const init=PPMestoArt.init;
            PPMestoArt.init=m=>{window.M=m;init(m)};
            PPMesto.open();
        }""")
        self.page.wait_for_function('M.targets.length>1')

    def button(self,name):
        return self.page.locator('#ppCity [data-cmd="'+name+'"]').first

    def target(self,ident):
        self.page.wait_for_function('id=>M.targets.some(o=>o.p.id===id&&!o.label)',arg=ident)
        a=self.js('id=>{const h=M.targets.filter(o=>o.p.id===id&&!o.label).at(-1);return [h.x,h.y]}',ident)
        b=self.page.locator('.bc-view canvas').bounding_box()
        self.page.touchscreen.tap(b['x']+a[0],b['y']+a[1])

    def test_osvetleni_namesti(self):
        values=self.js("""()=>{
            const g=M.g,radial=g.createRadialGradient,rows=[];
            const pole=M.props.find(p=>p.art==='lampa');
            // Měříme skutečné parametry světla u jedné lampy, nikoli odlesky vody a ohně.
            if(pole.art!=='lampa')throw Error('Chybí lampa');
            M.camera={x:pole.x,y:pole.y};
            const start=performance.now();
            try{
                for(const hour of [13,19,22]){
                    state.time.hours=hour;state.time.mins=0;
                    const frames=[];
                    for(let i=0;i<12;i++){
                        const sources=[];
                        g.createRadialGradient=function(...v){
                            if(v[0]===21&&v[1]===13-pole.size)sources.push([this.globalAlpha,v[5]]);
                            return radial.apply(this,v);
                        };
                        PPMestoArt.draw(M,start+137*i);
                        frames.push(JSON.stringify(sources));
                    }
                    if(new Set(frames).size!==1)throw Error('Kolísání světla '+hour);
                    rows.push(JSON.parse(frames[0]));
                }
            }finally{g.createRadialGradient=radial;}
            return rows;
        }""")
        day,dusk,night=values
        self.assertEqual(day,[])
        self.assertTrue(dusk and night)
        self.assertGreater(dusk[0][0],0)
        self.assertLess(dusk[0][0],night[0][0])

    def test_zriceni_cesta_a_obnova(self):
        self.button('mirit').locator('img').tap()
        for i in range(3):
            self.target('trh')
            self.assertEqual(self.page.locator('.bc-shot b').text_content(),'Tržiště')
            self.button('vystrel').tap()
            self.assertEqual(self.js('M.byId.trh.tiles.every(t=>t.blocked)'),i<2)
        self.assertEqual(self.js("""[getAmmoCount('arrow'),M.byId.trh.tiles.length,
                M.byId.trh.tiles.every(t=>!t.blocked&&!t.building&&!!M.path(M.hero.cell,[t]))]"""),[42,4,True])
        self.js('PPMesto.close();state.cityDamage=JSON.parse(localStorage.survival_hero_save).cityDamage;PPMesto.open()')
        self.assertTrue(self.js('M.byId.trh.gone&&!M.sites.includes(M.byId.trh)'))
        self.button('mapa').tap()
        self.button('obnova').tap()
        self.button('potvrdit').tap()
        self.assertEqual(self.js("[getAmmoCount('arrow'),M.byId.trh.tiles.every(t=>t.blocked),!!state.cityDamage]"),[42,True,False])

    def test_postava_a_zruseni(self):
        self.button('mirit').tap()
        self.target('ela')
        self.assertIn('uteče',self.page.locator('.bc-shot small').text_content())
        self.button('odlozit').tap()
        self.assertEqual(self.js('[M.people.length,getAmmoCount("arrow"),M.mode]'),[15,45,'aim'])
        self.target('ela')
        self.button('vystrel').tap()
        self.assertEqual(self.js('[M.people.length,getAmmoCount("arrow"),M.mode]'),[14,44,'aim'])
        self.button('lide').tap()
        self.assertEqual(self.page.locator('[data-go=ela]').count(),0)

    def test_vybuch_na_zemi(self):
        self.js("state.equipped.weapon.special='splash'")
        self.button('mirit').tap()
        self.js("""()=>{
            const a=M.hero.cell;
            PPUlice.pick(M,[],a,a.x,a.y);
        }""")
        self.assertTrue(self.button('vystrel').is_disabled())
        self.js("""()=>{
            const a=M.cell(18,13);
            PPUlice.pick(M,[],a,a.x,a.y);
            PPUlice.retarget(M,'zem');
        }""")
        self.button('vystrel').tap()
        self.page.wait_for_timeout(270)
        self.assertEqual(self.js('[Object.keys(M.damage.pits).length>0,getAmmoCount("arrow")]'),[True,44])

    def test_most_pres_litavu(self):
        self.js("""()=>{
            const a=M.cell(27,31);
            Object.assign(M.hero,{cell:a,x:a.x,y:a.y});
            window.span=M.cell(27,34).span;
            window.aimBridge=()=>PPUlice.pick(M,[],M.cell(27,34),-294,1281);
        }""")
        self.button('mirit').tap()
        for i in range(3):
            self.js("aimBridge()")
            self.assertEqual(self.page.locator('.bc-shot b').text_content(),'Most přes Litavu')
            self.button('vystrel').tap()
        self.assertEqual(self.js("""[span.gone,span.tiles.every(t=>t.blocked&&!t.bridge),
            M.people.every(p=>!p.cell.blocked&&p.cell!==M.hero.cell&&p.route.length>0),!!M.path(M.hero.cell,[M.byId.jih.entries[0]])]"""),
            [True,True,True,True])
        self.js('PPMesto.close();state.cityDamage=JSON.parse(localStorage.survival_hero_save).cityDamage;PPMesto.open()')
        self.assertTrue(self.js('M.cell(27,34).blocked&&M.cell(27,34).span.gone'))

    def test_vsechny_mestske_objekty(self):
        self.button('mirit').tap()
        self.assertEqual(self.js("""()=>{
            const fail=[];
            for(const p of M.objects){
                const q=p.tiles.flatMap(t=>[M.cell(t.i-1,t.j),M.cell(t.i+1,t.j),
                    M.cell(t.i,t.j-1),M.cell(t.i,t.j+1)]).find(t=>t&&!t.blocked&&!t.span);
                if(!q){fail.push([p.art,'přístup']);continue;}
                Object.assign(M.hero,{cell:q,x:q.x,y:q.y});
                const a=p.tiles[0];
                PPUlice.pick(M,[{p}],a,a.x,a.y);
                if(!M.shot||M.shot.p!==p||M.shot.reason&&!M.shot.wave?.unsafe)
                    fail.push([p.art,M.shot?.reason]);
            }
            return [M.objects.length,fail,getAmmoCount('arrow')];
        }"""),[330,[],45])
