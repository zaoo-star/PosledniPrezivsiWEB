"""Kontrola skutečně vykreslených pixelů, přiřazení druhů a náhradních animací."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Modely(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def plocha(self):
        if not self.js("!!document.createElement('canvas').getContext('webgl2')"):
            self.skipTest("Tento prohlížeč nemá WebGL 2")
        self.js("""() => {
            const c=document.createElement('canvas');
            c.width=c.height=160;
            const g=c.getContext('2d',{willReadFrequently:true});
            g.translate(80,116);
            window.snimky=async(name,kit)=>{
                for(const key of [name,...(kit?['hlava'+kit.head,'boty-'+kit.g,'ruce-'+kit.g]:[])]){
                    if(!await PPTela.request(key))throw Error(key);
                }
                const subject={};
                function paint(time,step){
                    g.clearRect(-80,-116,160,160);
                    if(!PPTela.draw(g,subject,{name},1.42,step,91,time,kit))throw Error('Chybí '+name);
                    const a=g.getImageData(0,0,160,160).data;
                    let count=0,hash=1;
                    for(let i=3;i<a.length;i+=4)if(a[i]>48){
                        count++;hash=(Math.imul(hash,31)+i+a[i-2])|0;
                    }
                    if(count<230)throw Error('Neviditelný model '+name+' '+count);
                    return hash;
                }
                const a=paint(2100,{walk:.19}),b=paint(2150,{walk:.232});
                const start=paint(2220,{guard:true}),stop=paint(2370,{guard:true});
                const attack=paint(2900,{attack:.48,guard:true}),hit=paint(3300,{hit:.4});
                if(a===b||start===stop||attack===hit)throw Error('Pohyb '+name);
            };
        }""")

    def test_druhy(self):
        ids = self.js("""() => {
            const ids=[...ENEMIES.map(e=>e.id),...Object.keys(DUNGEON_BOSSES),...WORLD_BOSSES.map(e=>e.id),
                ...CV2_COMP_ART,...Array.from({length:10},(_,i)=>'abyss'+(i+1)),'guard','trader','mysterious_trader'];
            return [...new Set([...ids.map(i=>PPTvorove.model(i)?.name),
                ...PPMestoPlan.create().people.map(p=>PPTvorove.resident(p))])];
        }""")
        self.assertNotIn(None, ids)
        self.assertGreaterEqual(len(ids), 37)
        self.plocha()
        self.js("async ids=>{for(const id of ids) await snimky(id);await snimky(ids[0])}", ids)
        self.assertLessEqual(self.js("PPTela.count"), 24)

    def test_mutace_v_pohybu(self):
        self.plocha()
        result = self.js("""async()=>{
            const ids=[...ENEMIES.map(e=>e.id),...Object.keys(DUNGEON_BOSSES),...WORLD_BOSSES.map(e=>e.id),
                ...Array.from({length:10},(_,i)=>'abyss'+(i+1)),...Array.from({length:5},(_,i)=>'clan_boss_t'+(i+1))];
            const byPart=new Map();
            for(const id of ids){
                const m=PPTvorove.model(id);
                if(m?.growth)byPart.set(m.growth,m);
            }
            const c=document.createElement('canvas');c.width=c.height=190;
            const g=c.getContext('2d',{willReadFrequently:true});g.translate(95,146);
            const failures=[];
            for(const m of byPart.values()){
                for(const key of [m.name,m.growth])if(!await PPTela.request(key))throw Error(key);
                for(const step of [{walk:.27},{guard:true,attack:.55}]){
                    const paint=growth=>{
                        g.clearRect(-95,-146,190,190);
                        if(!PPTela.draw(g,{}, {name:m.name,growth},.93,step,119,700,null))throw Error(m.name);
                        return g.getImageData(0,0,190,190).data;
                    };
                    const a=paint(null),b=paint(m.growth);
                    let changes=0;
                    for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])>36)changes++;
                    if(changes<5)failures.push([m.growth,changes]);
                }
            }
            return [byPart.size,failures,PPTela.count];
        }""")
        self.assertEqual(result[1],[])
        self.assertEqual(result[0],27)
        self.assertLessEqual(result[2],24)

    def test_vystroj(self):
        self.plocha()
        self.js("""async()=>{
            const helmets=['','','cap','cap','helmet','hard_hat','gas_mask','ballistic','rad_helmet','tank'];
            for(let i=0;i<10;i++){
                state.char.gender=i%2?'female':'male';
                state.equipped={armor:{id:['','leather','combat','winter','heavy'][Math.floor(i/2)]},
                    helmet:{id:helmets[i]},boots:{id:'hiking'},gloves:{id:'leather'}};
                const kit=PPSatna.outfit();
                if(kit.head!==i)throw Error('Hlava '+i);
                await snimky(kit.cut+'-'+kit.g,kit);
            }
        }""")

    def test_spolecnik_a_prevlek(self):
        self.plocha()
        self.js("""async()=>{
            const hero=PPSatna.outfit(),before=JSON.stringify(hero);
            const c={id:'maya_companion',uniqueId:'test-123',equipped:{}};
            state.companions=[c];
            const unit={isCompanion:true,companionId:c.uniqueId};
            const defaults=PPTvorove.outfit('zena');
            if(PPTvorove.outfit('zena',unit)!==defaults)throw Error('Základní vzhled');
            Object.assign(c.equipped,{armor:{id:'heavy'},helmet:{id:'cap'},gloves:{id:'leather'}});
            const dressed=PPTvorove.outfit('zena',unit);
            if(dressed.mesh!=='plat-z'||dressed.head!==3||!dressed.glove)throw Error('Výstroj společníka');
            await PPTela.request('hlava1');
            await snimky(dressed.mesh,dressed);
            c.equipped.armor.id='combat';delete c.equipped.helmet;
            const changed=PPTvorove.outfit('zena',{...unit,equipped:c.equipped});
            if(changed.mesh!=='vesta-z'||changed.head!==1)throw Error('Změna v boji');
            if(PPSatna.outfit()!==hero||JSON.stringify(hero)!==before||PPTvorove.outfit('zena')!==defaults)
                throw Error('Změnila se výstroj jiného člověka');
            if(PPTvorove.outfit('pes',unit))throw Error('Lidský oděv na zvířeti');
        }""")

    def test_bez_webgl(self):
        self.js("""()=>{
            const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(k,...args){
                return k==='webgl2'?null:get.call(this,k,...args)
            };
            const c=document.createElement('canvas');c.width=c.height=180;
            const g=c.getContext('2d');g.translate(90,125);
            const draw=g.drawImage;window.kresleno=0;
            g.drawImage=(...args)=>{draw.apply(g,args);window.kresleno++};
            window.proba=()=>PPLes.art.player(g,0,0,80,2,3,{}, {walk:.2},300);
            proba();
        }""")
        self.page.wait_for_function('proba()')
        self.assertFalse(self.js('PPTela.supported'))
        self.assertGreater(self.js('window.kresleno'), 0)

    def test_boj_a_pruzkum(self):
        self.plocha()
        self.js("""async()=>{
            const loc=WORLD_LOCATIONS.find(x=>x.id==='junkyard');
            state.world.currentLocation=loc.id;
            const draw=PPTela.draw;
            window.vidim=new Set();
            PPTela.draw=(...args)=>{
                const ok=draw(...args);
                if(ok)vidim.add(args[2].name+(args[4].guard?' boj':' mapa'));
                return ok;
            };
            state.equipped={};
            await Promise.all(['lapka','kosile-m','hlava0'].map(PPTela.request));
            setupExplore3DCombatHook();
            ve2Start(loc);
            window.E=_explore3D;
            Object.assign(E.enemies[0],{enemyId:'raider',name:'Nájezdník',cell:{x:8,y:13}});
            E.enemies.splice(1);
            ve2Kick();
        }""")
        self.page.wait_for_function("vidim.has('kosile-m mapa') && vidim.has('lapka mapa')")
        self.js("""()=>{E.running=false;E.inCombat=true;start3DCombat(E.enemies[0]);}""")
        self.page.wait_for_function("vidim.has('kosile-m boj') && vidim.has('lapka boj')")

    def test_meritko(self):
        self.plocha()
        self.js("""async()=>{
            const hero={isPlayer:true},dog={isCompanion:true,companionId:'dog'};
            const ratios=u=>[{}, {les:{}}].flatMap(cs=>[45,90,150].map(w=>_cv2Height(u,w,cs)/_cv2Height(hero,w,cs)));
            const size=u=>{
                const all=ratios(u);
                if(!all.every(v=>Number.isFinite(v)&&v>0&&Math.abs(v-all[0])<1e-6))throw Error('Měřítko při přiblížení');
                return all[0];
            };
            for(const companionId of CV2_COMP_ART)size({isCompanion:true,companionId});
            for(const enemy of ENEMIES)size({enemyId:enemy.id});
            const cat=size({isCompanion:true,companionId:'cat'}),wolf=size({isCompanion:true,companionId:'wolf'});
            if(!(cat<size(dog)&&size(dog)<wolf&&wolf<1&&size({enemyId:'mutant_giant'})>1.3))
                throw Error('Porovnání výšek');
            if(size({enemyId:'rat'})>=size({enemyId:'giant_rat'}))throw Error('Krysy');
            await Promise.all(['pes','kosile-m','hlava0'].map(PPTela.request));
            const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
            canvas.width=canvas.height=256;
            const kit={g:'m',mesh:'kosile-m',head:0};
            function pixels(who,m,step){
                g.setTransform(1,0,0,1,128,203);g.clearRect(-128,-203,256,256);
                if(!PPTela.draw(g,{},m,2,step,_cv2Base(who,160,{les:{}}),1000,who===hero?kit:null))throw Error(m.name);
                const image=g.getImageData(0,0,256,256).data;
                let lo=256,hi=0;
                for(let i=3;i<image.length;i+=4)if(image[i]>161){lo=Math.min(lo,i>>10);hi=Math.max(hi,i>>10);}
                return hi-lo;
            }
            for(const action of [{},{walk:.4},{guard:true}]){
                const ratio=pixels(dog,PPTvorove.unit(dog),action)/pixels(hero,{name:'kosile-m'},action);
                if(!(ratio>.35&&ratio<.58))throw Error('Pes vůči hráči '+ratio);
            }
        }""")

    def test_porovnani_v_atlasu(self):
        p=self.page
        p.goto((base.HRA / 'rez/postavy.html').as_uri()+'?meritko#dog')
        p.wait_for_function("document.querySelector('#info').hidden")
        self.assertEqual(p.locator('#compare').get_attribute('aria-pressed'),'true')
        self.assertEqual(p.locator('#actor').input_value(),'dog')
        p.locator('#compare').tap()
        self.assertEqual(p.locator('#compare').get_attribute('aria-pressed'),'false')
        p.locator('#actor').select_option(value='cat')
        p.locator('#compare').tap()
        p.wait_for_function("document.querySelector('#info').hidden")
        self.assertEqual(p.locator('#actor').input_value(),'cat')
        self.assertEqual(p.locator('#compare').get_attribute('aria-pressed'),'true')

    def test_atlas(self):
        self.plocha()
        p=self.page
        p.goto((base.HRA / 'rez/postavy.html').as_uri()+'#rad_hydra')
        p.wait_for_function("document.querySelector('#info').hidden")
        self.assertEqual(p.locator('#actor').input_value(), 'rad_hydra')
        p.locator('#play').tap()
        p.locator('canvas').press('ArrowRight')
        p.locator('#group').select_option(value='Hráč')
        p.locator('#actor').select_option(value='plat-z')
        p.locator('[data-step=attack]').tap()
        p.wait_for_function("document.querySelector('#info').hidden")
        self.assertEqual(p.locator('footer [aria-pressed=true]').get_attribute('data-step'), 'attack')
        self.assertFalse(self.js('document.documentElement.scrollWidth>innerWidth'))

    def test_prohlidka_ve_hre(self):
        self.plocha()
        p=self.page
        self.js("""()=>{
            state.char.gender='female';
            state.equipped={armor:{id:'heavy'},helmet:{id:'gas_mask'},boots:{id:'hiking'}};
            state.stats.killsByType={raider:1,commander:2};
            switchTab('char');closeModal();
        }""")
        p.locator('#tabChar [onclick="prohlednoutModel()"]').tap()
        view=p.frame_locator('.pp-atlas iframe')
        view.locator('#title:not(:empty)').wait_for()
        self.assertEqual(view.locator('#title').inner_text().lower(),'těžká zbroj')
        view.locator('#info').wait_for(state='hidden')
        p.locator('.pp-atlas > button').tap()
        self.js('showBestiary()')
        items=p.locator('#modal [onclick^="prohlednoutModel"]')
        self.assertEqual(items.count(),2)
        self.assertIn("1 / 52",p.locator('#modal').inner_text())
        items.first.tap()
        view.locator('#title:not(:empty)').wait_for()
        self.assertEqual(view.locator('#title').inner_text().lower(),'nájezdník')
        view.locator('#info').wait_for(state='hidden')
        self.assertFalse(view.locator('#next').is_visible())
        p.locator('.pp-atlas > button').tap()
        self.assertEqual(self.js('state.stats.killsByType'),{'raider':1,'commander':2})

    def test_atlas_bez_webgl(self):
        p=self.page
        p.add_init_script("""{
            const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(k,...args){
                return k==='webgl2'?null:get.call(this,k,...args)
            };
        }""")
        p.goto((base.HRA / 'rez/postavy.html').as_uri()+'#rad_hydra')
        p.wait_for_function("document.querySelector('#info').hidden")
        self.js("""()=>{
            window.obraz=()=>{
                const c=document.querySelector('canvas'),x=Math.floor(c.width/2);
                const pix=c.getContext('2d').getImageData(x-42, Math.floor(c.height*.47)-50,84,100).data;
                let hash=0,n=0;
                for(let i=3;i<pix.length;i+=4)if(pix[i]===255){hash=(hash*31+pix[i-2])|0;n++}
                return n>90?hash:0;
            };
        }""")
        p.wait_for_function("obraz()!==0")
        before=self.js('obraz()')
        p.wait_for_function('prev=>obraz()!==0&&obraz()!==prev',arg=before)
        p.locator('#group').select_option(value='Hráč')
        p.locator('#actor').select_option(value='oblek-z')
        p.wait_for_function("document.querySelector('#info').hidden&&obraz()!==0")

    def test_vystroj_bez_webgl(self):
        self.js("""async()=>{
            const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(k,...args){
                return k==='webgl2'?null:get.call(this,k,...args)
            };
            state.equipped={weapon:{id:'pipe_rifle'}};
            const im=PPSatna.outfit().icon;
            await im.decode();
            const ctx=CanvasRenderingContext2D.prototype,draw=ctx.drawImage;
            window.snimky=[];
            ctx.drawImage=function(image,...args){
                if(image===im){
                    const m=this.getTransform();
                    snimky.push([m.e,m.f,args.at(-1)]);
                }
                return draw.call(this,image,...args);
            };
            const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
            canvas.width=canvas.height=240;
            window.paintFrame=f=>PPLes.art.player(g,120,190,154,3,f,{},{},1000);
            paintFrame(0);
        }""")
        self.page.wait_for_function('paintFrame(0)&&snimky.length>0')
        frames=self.js('()=>{for(const i of [1,17,0])paintFrame(i);return snimky}')
        self.assertFalse(self.js('PPTela.supported'))
        self.assertEqual(len(frames),3)
        self.assertLess(frames[0][2],44)
        self.assertNotEqual(frames[1][:2],frames[2][:2])
