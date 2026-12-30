"""Počasí, čitelnost vrstev, návrat z boje a verze starých map. Bez přístupu k účtu."""
from pathlib import Path
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Vrakoviste(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)

    def setUp(self):
        base.Osudy.setUp(self)
        self.page.on('console', lambda m: self.errors.append(m.text) if
                     'TypeError:' in m.text or 'Efekty počasí' in m.text else None)
        self.js("""() => {
            window.junk=WORLD_LOCATIONS.find(x=>x.id==='junkyard');
            state.world.currentLocation=junk.id;
            state.time.hours=14;
            state.weather={current:'storm',lastChange:Date.now(),duration:86400000};
            state.equipped.weapon=ITEMS.find(i=>i.id==='bow');
            state.inv=[{id:'ammo_arrow',type:'ammo',ammoType:'arrow',count:45}];
            window.painted=()=>document.getElementById('ve2mini')?.getContext('2d').getImageData(57,85,1,1).data[3]===255;
            setupExplore3DCombatHook();
            ve2Start(junk);
            window.E=_explore3D;
        }""")
        self.page.wait_for_function('painted()')

    def tearDown(self):
        self.assertFalse(self.errors[:2])

    def test_pocasi_postavy_a_navrat(self):
        p=self.page
        self.js("""() => {
            E.ve2.hero={x:6,y:4};
            Object.assign(E.enemies[0],{enemyId:'raider',cell:{x:7,y:2}});
            Object.assign(E.enemies[1],{enemyId:'wild_dog',cell:{x:4,y:3}});
            E.running=false;E.inCombat=true;
            const orig=_cv2Actor;
            window.drawn=[];
            _cv2Actor=(g,G,cs,it,...args)=>{
                orig(g,G,cs,it,...args);
                drawn.push(it.u.isPlayer?'ja':it.u.enemyId);
            };
            start3DCombat(E.enemies[0]);
        }""")
        p.wait_for_function('window._explore3D_combatStarted && drawn.includes("ja")')
        for weather in ('sunny','rain','storm','radstorm','fog'):
            result=self.js("""w=>{
                state.weather.current=w;
                drawn=[];
                _cv2Draw(document.getElementById('cv2c'),combatState,performance.now());
                return [drawn.length,combatState.units.filter(u=>u.alive).length,drawn.includes('ja')];
            }""",weather)
            self.assertGreaterEqual(result[0],3)
            self.assertEqual(result[0],result[1])
            self.assertTrue(result[2])
        self.js("state.weather.current='storm'; window.combatState=null")
        p.wait_for_function("E.running&&!E.inCombat&&painted()")
        p.locator('.ve2-radar').tap()
        self.assertGreater(self.js("document.querySelector('#ve2over canvas').width"),160)

    def test_rozmisteni_a_stary_boj(self):
        # Staré bojiště bylo odvozeno z ID místa. Po načtení zůstane stejné i bez revize.
        data=self.js("""()=>{
            const objects=q=>PPLes.scenery(q).targets;
            const lights=q=>objects(q).filter(o=>o.i===21);
            const old={locationId:'junkyard',les:{locationId:'junkyard'}};
            const reopened=JSON.parse(JSON.stringify({les:E.les,locationId:'junkyard'}));
            const now=lights(E);
            return [now.length,lights(old).length,objects(E).map(o=>o.key).join()===objects(reopened).map(o=>o.key).join(),
                new Set(objects(E).map(o=>o.p.sprite).filter(Number.isInteger)).size,
                now.every(a=>now.every(b=>a===b||PPLes.dist(a,b)>6))];
        }""")
        self.assertEqual(data,[4,40,True,9,True])

    def test_sloupy_ve_starem_a_novem_pruzkumu(self):
        self.assertEqual(self.js("""[2,3].map(revision=>{
            const locationId='hunters_cabin';
            return PPLes.scenery({locationId,les:{locationId,revision}}).targets.filter(o=>o.i===33).length;
        })"""),[18,1])

    def test_pruchodnost_map(self):
        # Jen pro test zpřístupníme výsledky generátoru bez dalších dat v uložené hře.
        src=(base.HRA/'rez/les.js').read_text()
        src=src.replace('window.PPLes =','window.testles =').replace(
            'return {point,init,scenery','window.plan={houses,props,gates,home,reachable,lootCells,patrols,valid,dist,solid};return {point,init,scenery')
        self.js("(()=>{"+src+"})()")
        bad=self.js("""()=>{
            const failures=[];
            for(const loc of WORLD_LOCATIONS){
                const ex=ve2Create(loc);testles.init(ex);
                const q=window.plan;
                const goals=[q.home,...q.gates,...q.houses.flatMap(h=>[h.door,h.cab,h.cell]),...q.lootCells,...q.patrols.flat()];
                const lights=q.props.filter(o=>o.i===21);
                const inside=q.props.filter(o=>[32,33,34,35].includes(o.i)&&q.valid(o.cell));
                const tooClose=(items,gap)=>items.some(a=>items.some(b=>a!==b&&a.i===b.i&&q.dist(a.cell,b.cell)<gap));
                if(ex.les.revision!==6||goals.some(p=>!q.reachable.has(p.y*39+p.x))||
                    lights.length>6||lights.some(o=>!q.valid(o.cell))||tooClose(lights,6)||
                    inside.filter(o=>o.i===33).length>3||inside.filter(o=>o.i===34).length>4||
                    tooClose(inside,2))failures.push(loc.id);
                const field=testles.scenery(ex);
                for(const h of q.houses){
                    const m=h.model;
                    if(m.parts.length!==17||m.walls.some(w=>!m.parts.some(o=>o.wall===w))){
                        failures.push(loc.id);continue;
                    }
                    for(const wall of m.walls.slice(0,2))field.breakAt(m.parts.find(o=>o.wall===wall),true);
                    if(!m.fallen||m.parts.some(o=>!o.gone||q.solid(o)))failures.push(loc.id);
                }
            }
            return failures;
        }""")
        self.assertEqual(bad,[])

    def test_dotyk_na_stenu_a_pruchod(self):
        # Skutečné dotyky na fasádu, včetně zrušení bez útraty a zásahu druhé stěny.
        self.js("E.enemies.forEach(e=>e.alive=false)")
        self.page.wait_for_function("!!PPLes.point(E,E.ve2.hero)")
        def tap_wall(x):
            xy=self.js("""x=>{
                const a=PPLes.point(E,{x:5,y:8}),b=document.getElementById('ve2c').getBoundingClientRect();
                return [b.x+a.x+a.z*x,b.y+a.y+a.z*(40-Math.abs(x)*.51)];
            }""",x)
            self.page.touchscreen.tap(*xy)
            self.assertIn('Plechová dílna',self.page.locator('#ve2choice').inner_text())
        tap_wall(-63)
        self.page.locator('#ve2choice .ok-off').tap()
        self.assertEqual(self.js("getAmmoCount('arrow')"),45)
        for i,x in enumerate([-63,-63,36,36]):
            tap_wall(x)
            if i==3:
                self.assertIn('zřítí',self.page.locator('#ve2choice').inner_text())
            self.page.locator('#ve2choice .ok-fire').tap()
            self.page.wait_for_function('!E.ve2.busy')
            self.assertEqual(self.js("getAmmoCount('arrow')"),44-i)
        self.assertTrue(self.js('PPLes.scenery(E).targets.filter(o=>o.wall?.house===0).every(o=>o.gone)'))
        self.assertTrue(self.js("E.lootItems.some(o=>o.kind==='Skříň'&&!o.collected&&o.cell.x===5&&o.cell.y===7)"))
        xy=self.js("""()=>{
            const a=PPLes.point(E,{x:5,y:11}),b=document.getElementById('ve2c').getBoundingClientRect();
            return [a.x+b.x,a.y+b.y];
        }""")
        self.page.touchscreen.tap(*xy)
        self.page.wait_for_function("E.ve2.hero.x===5&&E.ve2.hero.y===11")

    def test_poskozena_stena_po_obnoveni_boje(self):
        result=self.js("""()=>{
            E._pendingEnemy=E.enemies[0];
            const cs={units:[{isPlayer:true,alive:true},{team:'enemy',alive:true}],log:[]};
            PPLes.fight(cs,E);
            const f=PPLes.scenery(cs),a=f.targets.find(o=>o.wall?.key==='d0s0');
            const initial=cs.terrain[a.y][a.x].blocked;
            const from={x:4,y:12},into={x:5,y:8};
            const before=f.clear(from,into);
            const chip=f.breakAt(a,false), part=JSON.parse(JSON.stringify(cs));
            const test=PPLes.scenery(part);
            const cracked=test.targets.find(o=>o.key===a.key);
            const left=PPSkody.remaining(cracked);
            const breach=test.breakAt(cracked,false);
            const next=JSON.parse(JSON.stringify(part));
            const opened=PPLes.scenery(next);
            const gone=opened.targets.filter(o=>o.wall?.key===a.wall.key);
            const free=gone.every(o=>o.gone&&!next.terrain[o.y][o.x].blocked);
            const impact=opened.targets.find(o=>o.wall?.key==='d0s1');
            const plan=PPSkody.plan(next,opened,impact,1);
            const sections=[...plan.broken.keys()].map(o=>o.wall).filter(Boolean);
            opened.breakAt(impact,true);
            const rubble=JSON.parse(JSON.stringify(next));
            const parts=PPLes.scenery(rubble).targets.filter(o=>o.wall?.house===0);
            return [initial,before,chip,left,breach,free,test.clear(from,into),sections.length===new Set(sections).size,
                parts.length,parts.every(o=>o.gone&&!rubble.terrain[o.y][o.x].blocked),
                PPLes.scenery({locationId:'junkyard',les:{revision:3}}).targets.some(o=>o.wall)];
        }""")
        self.assertEqual(result,[True,False,False,1,True,True,True,True,17,True,False])

    def test_krater_po_vybuchu_a_obnove(self):
        data=self.js("""()=>{
            E._pendingEnemy=E.enemies[0];
            const cs={units:[{isPlayer:true,alive:true,hp:500},{team:'enemy',alive:true,hp:500}],log:[]};
            PPLes.fight(cs,E);
            const f=PPLes.scenery(cs),a=f.targets.find(o=>o.i===6);
            const wet=PPTeren.ignite(a.p);
            state.weather.current='sunny';
            const dry=PPTeren.ignite(a.p);
            PPSkody.impact(cs,f,a,PPSkody.plan(cs,f,a,1));
            const t=cs.terrain[a.y][a.x];
            const initial=E.les.damage.marks.find(m=>m.x===a.x&&m.y===a.y)?.level;
            for(let i=0;i<5;i++)f.scorch(a);
            const restored=JSON.parse(JSON.stringify(cs)),field=PPLes.scenery(restored);
            const m=restored.les.damage.marks.filter(m=>m.x===a.x&&m.y===a.y);
            const fire=restored.les.damage.fires[a.key];
            const next={units:[],log:[]};PPLes.fight(next,E);
            const before=E.les.damage.marks.length;
            f.scorch(E.les.gates[0]);f.scorch({x:-1,y:0});
            return [a.gone,initial,!t.blocked,t.type,t.defenseBonus,m.length,m[0].level,
                field.targets.find(o=>o.key===a.key).gone,restored.terrain[a.y][a.x].type,next.terrain[a.y][a.x].type,
                wet.duration<dry.duration,PPTeren.heat(fire),PPTeren.heat(fire,fire.start+fire.duration),E.les.damage.marks.length===before];
        }""")
        self.assertEqual(data,[True,1,True,'crater',.2,1,3,True,'crater','crater',True,1,0,True])

    def hold_cell(self,x,y):
        # Po přesunu testovací postavy musí být kamera opravdu na místě i při nízkém FPS.
        self.page.wait_for_function("""()=>{
            const a=PPLes.point(E,E.ve2.hero),b=document.getElementById('ve2c').getBoundingClientRect();
            return a&&Math.abs(a.x-b.width/2)<2&&
                Math.abs(a.y-b.height/2-a.z*Math.min(60,Math.max(25,b.height*.085)))<2;
        }""")
        xy=self.js("""([x,y])=>{
            const a=PPLes.point(E,{x,y}),b=document.getElementById('ve2c').getBoundingClientRect();
            return [b.x+a.x,b.y+a.y];
        }""",[x,y])
        mouse=self.page.mouse
        mouse.move(*xy)
        mouse.down()
        self.page.wait_for_timeout(450)
        mouse.up()
        self.page.wait_for_selector('#ve2choice.les-work',timeout=2500)

    def test_presun_krytu_obnova_a_rozebrani(self):
        self.js("""()=>{
            E.enemies=[];E.ve2.hero={x:3,y:21};ve2Kick(620);
            window.ty=PPLes.scenery(E).targets.find(o=>o.x===4&&o.y===21);
        }""")
        self.hold_cell(4,21)
        self.page.locator('#ve2choice button',has_text='Odsunout').tap()
        result=self.js("""()=>{
            const save=JSON.parse(JSON.stringify({les:E.les,locationId:'junkyard'}));
            const o=PPLes.scenery(save).targets.find(o=>o.key===ty.key);
            const cs={units:[],log:[]};PPLes.fight(cs,E);
            return [ty.x,o.x,o.p.cell.x,cs.terrain[21][5].blocked,!cs.terrain[21][4].blocked];
        }""")
        self.assertEqual(result,[5,5,5,True,True])
        self.js('E.ve2.hero={x:4,y:21};ve2Kick(660)')
        self.hold_cell(5,21)
        self.page.locator('#ve2choice button',has_text='Rozebrat').tap()
        self.assertTrue(self.js('ty.p.chipped&&!ty.gone'))
        self.page.locator('#ve2choice button',has_text='Dokončit').tap()
        self.assertTrue(self.js('ty.gone&&getAmmoCount("arrow")===45'))

    def test_vozidlo_reaguje_z_kazde_strany(self):
        """Auto zabírá víc polí. Tlačítka musí fungovat i u konce, který není jeho hlavní pole."""
        ok=self.js("""()=>{
            E.enemies=[];const M=PPKraj.view(E).map,d=M.dist;
            for(const o of M.objects.filter(o=>!o.gone&&!o.wall&&o.p?.extra?.length&&/auta/i.test(PPTabor.type(o)||''))){
                for(const q of o.p.extra){
                    for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1],[0,2],[0,-2]]){
                        const h={x:q.x+x,y:q.y+y};
                        if(h.x<0||h.y<0||E.les&&PPLes.scenery(E).targets.some(a=>a.x===h.x&&a.y===h.y))continue;
                        if(d(h,q)===1&&d(h,o)>1){window.auto=o;E.ve2.hero=h;ve2Kick(650);return [o.x,o.y];}
                    }
                }
            }
            return null;
        }""")
        self.assertTrue(ok,'na vrakovišti není auto s více poli')
        self.hold_cell(*ok)
        b=self.page.locator('#ve2choice button',has_text='Rozebrat')
        self.page.locator('#ve2choice button',has_text='Kufr / auto').tap()
        self.page.wait_for_function("document.body.innerText.toUpperCase().includes('PROHLEDEJ ZAVAZADLOVÝ PROSTOR')",timeout=4000)

    def test_uhaseni_a_zasypani(self):
        self.js("""()=>{
            E.enemies=[];E.ve2.hero={x:3,y:21};ve2Kick(620);
            const f=PPLes.scenery(E),a=f.targets.find(o=>o.x===4&&o.y===21);
            f.breakAt(a,true);f.scorch(a);window.burn=a.key;
        }""")
        self.hold_cell(4,21)
        self.assertTrue(self.page.locator('#ve2choice button',has_text='Chybí voda').is_disabled())
        self.page.locator('#ve2choice button',has_text='Zavřít').tap()
        self.js("state.inv.push({id:'water',count:2})")
        self.hold_cell(4,21)
        self.page.locator('#ve2choice button',has_text='Uhasit').tap()
        self.assertTrue(self.js("!E.les.damage.fires[burn]&&state.inv.find(a=>a.id==='water').count===1"))
        self.hold_cell(4,21)
        self.page.locator('#ve2choice button',has_text='Zasypat').tap()
        self.assertTrue(self.js("""()=>{
            const cs={units:[],log:[]};PPLes.fight(cs,E);
            return !E.les.damage.marks.length&&cs.terrain[21][4].type==='empty';
        }"""))

    def test_dotyk_na_trosky(self):
        self.js("""()=>{
            E.enemies=[];E.ve2.hero={x:3,y:21};ve2Kick(650);
            const f=PPLes.scenery(E),a=f.targets.find(o=>o.x===4&&o.y===21);
            f.breakAt(a,false);f.breakAt(a,false);
            const [x,y]=PPFyzika.worldPos(64*4+32,30*21);
            window.frags=()=>E.les.damage.trosky.filter(r=>Math.hypot(r[4]-x,r[5]-y)<1.04);
        }""")
        self.page.wait_for_function('frags().some(r=>r.length===11)',timeout=12000)
        self.hold_cell(4,21)
        self.page.locator('#ve2choice button',has_text='Rozhrnout').tap()
        self.assertTrue(self.js('E.les.damage.trosky.some(r=>r.length===17)'))
        self.hold_cell(4,21)
        self.page.locator('#ve2choice button',has_text='Odklidit').tap()
        self.assertEqual(self.js('frags().length'),0)

    def test_padajici_telesa_ulozeni_a_opakovany_impuls(self):
        data=self.js("""()=>{
            // V úsporném režimu počítá fyzika méně kroků, měříme plnou.
            fieldArt.eco=()=>false;
            const store=[],sim=PPFyzika.create(store);
            const a=sim.add('brick',[.52,.23,.26],[0,0,3]);
            sim.tick(0);
            for(let i=1;i<=20;i++)sim.tick(i*1000/60);
            const falling=a.body.velocity.z<0&&a.body.position.z<2.6;
            const stored=JSON.parse(JSON.stringify(store));
            const clone=PPFyzika.create(stored);
            const ok=clone.parts[0].body.velocity.z<0&&stored[0].length===17;
            let bounce=false;
            for(let i=0;i<300;i++){
                clone.tick(i*1000/60);
                if(clone.parts[0].body.velocity.z>.1)bounce=true;
            }
            const p=clone.parts[0].body.position;
            const rest=!clone.active&&stored[0].length===11&&Math.abs(p.z-.13)<.015;
            const hit=clone.grab([0,0,10],[0,0,-1]);
            clone.drag([.75,0,2]);
            for(let i=300;i<600;i++)clone.tick(i*1000/60);
            const lifted=p.z>1.3;
            clone.release();
            for(let i=600;i<880;i++)clone.tick(i*1000/60);
            const down=p.z<.3;
            const number=clone.impulse(0,0,3,4);
            return [falling,ok,bounce,rest,!!hit,lifted,down,number,clone.active,stored[0].length];
        }""")
        self.assertEqual(data,[True,True,True,True,True,True,True,1,True,17])

    def test_fyzika_teren_spojeni_a_limity(self):
        data=self.js("""()=>{
            const save=[],sim=PPFyzika.create(save,{limit:8,pits:[{x:0,y:0,level:3}]});
            const a=sim.add('stone',[.24,.23,.22],[0,0,2]);
            sim.fixed('stena',[2,0,1.5],[.4,6,3]);
            const b=sim.add('timber',[.5,.5,.5],[1,0,1.2],[0,0,0],[4,0,0]);
            for(let i=0;i<330;i++)sim.tick(i*1000/60);
            const low=a.body.position.z<-.25;
            const blocked=b.body.position.x<1.78;
            sim.ground();sim.forget('stena');
            for(let i=330;i<660;i++)sim.tick(i*1000/60);
            const flat=a.body.position.z>0;
            for(let i=0;i<20;i++)sim.add('timber',[.5,.5,.5],[1,1,i+1]);
            const capped=save.length===8&&sim.parts.length===8;
            sim.clear(1,1,2);
            return [low,blocked,flat,capped,save.length,sim.parts.length];
        }""")
        self.assertEqual(data,[True,True,True,True,0,0])

    def test_fyzika_trosek_po_navratu_do_boje(self):
        data=self.js("""()=>{
            E._pendingEnemy=E.enemies[0];
            const cs={units:[{isPlayer:true,alive:true},{team:'enemy',alive:true}],log:[]};
            PPLes.fight(cs,E);
            const field=PPLes.scenery(cs);
            const a=field.targets.find(o=>o.wall?.key==='d0s0');
            field.breakAt(a,true);
            const count=cs.les.damage.trosky.length;
            const stored=JSON.parse(JSON.stringify(cs));
            const f=PPLes.scenery(stored);
            const restored=stored.les.damage.trosky;
            const kept=restored.every((row,i)=>row.every((v,k)=>
                k===0?v===cs.les.damage.trosky[i][k]:Math.abs(v-cs.les.damage.trosky[i][k])<.001));
            const before=restored.length;
            f.breakAt(f.targets.find(o=>o.wall?.key==='d0s1'),true);
            return [count>0,count===before,kept,restored.length>before,
                f.targets.filter(o=>o.wall?.house===0).every(o=>o.gone&&!stored.terrain[o.y][o.x].blocked)];
        }""")
        self.assertEqual(data,[True]*5)

    def test_omezene_animace_pruchod_zustane(self):
        self.page.emulate_media(reduced_motion='reduce')
        self.assertEqual(self.js("""()=>{
            const f=PPLes.scenery(E),a=f.targets.find(o=>o.wall?.key==='d0s0');
            return [PPFyzika.available(),f.breakAt(a,true),a.gone,E.les.damage.trosky.length];
        }"""),[False,True,True,0])
