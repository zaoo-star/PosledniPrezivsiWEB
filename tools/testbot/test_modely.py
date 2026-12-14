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
