"""Hlášky průzkumu a boje na místním klientovi, bez sítě a účtu."""
import unittest
try:
    from . import test_vrakoviste as maps
except ImportError:
    import test_vrakoviste as maps


class Hlasy(unittest.TestCase):
    setUpClass = classmethod(maps.Vrakoviste.setUpClass.__func__)
    setUp = maps.Vrakoviste.setUp
    tearDown = maps.Vrakoviste.tearDown

    def test_nalez_a_denik(self):
        p=self.page
        p.wait_for_selector('#cv2 .pp-voice[data-voice=ja]')
        before=self.js('E.lootRemaining')
        self.js("""async()=>{
            window.box=E.lootItems[1];
            box.locked=false;
            _fxRollLootEntry=()=>({items:[{id:'scrap',name:'Šrot',count:3}]});
            await ve2OpenChest(E,box);
            await ve2OpenChest(E,box);
        }""")
        p.wait_for_function("document.querySelector('.pp-voice')?.textContent.includes('Tři kusy šrotu')")
        self.assertEqual(self.js("""[E.loot.length,E.lootRemaining,E.loot[0].items[0].count,
            getComputedStyle(document.querySelector('.pp-voice')).pointerEvents,
            document.querySelectorAll('.pp-voice').length]"""),[1,before-1,3,'none',1])
        self.assertIn('Šrot',p.locator('#exploreLog').inner_text())
        self.js("ve2Journal()")
        b=p.locator('.pp-voice-switch')
        b.tap()
        self.assertTrue(self.js('state.settings.disableExploreSpeech'))
        self.assertIn('Zapnout',b.text_content())
        self.assertEqual(p.locator('.pp-voice').count(),0)
        self.js("""async()=>{
            ve2ClosePanel();
            E.lootItems[2].locked=false;
            await ve2OpenChest(E,E.lootItems[2]);
        }""")
        self.assertEqual(self.js('[E.loot.length,document.querySelectorAll(".pp-voice").length]'),[2,0])
        self.js('ve2Journal()')
        b.tap()
        self.assertFalse(self.js('state.settings.disableExploreSpeech'))

    def test_zamky_a_prazdna_bedna(self):
        self.js("""()=>{
            window.openBox=async(index,success)=>{
                const li={cell:{...E.ve2.hero},kind:'Bedna',locked:true};
                diceChoice=async()=>({index,roll:{success}});
                _fxRollLootEntry=()=>({items:[{id:'cloth',name:'Látka',count:1}]});
                return await ve2OpenChest(E,li);
            };
        }""")
        p=self.page
        for n,event in enumerate(('trap','broken','leave','key','jam','blast')):
            self.assertEqual(self.js('n=>openBox(n,false)',n),event)
            p.wait_for_selector('.pp-voice')
            self.assertEqual(self.js('E.loot.length'),1)
            if n==0:
                self.assertIn('Kus látky',p.locator('.pp-voice').inner_text())
            else:
                self.assertNotIn('látky',p.locator('.pp-voice').inner_text())
                self.assertFalse(self.js('E.ve2.pops.length'))
        self.assertEqual(self.js('openBox(4,true)'),'open')
        p.wait_for_function("document.querySelector('.pp-voice')?.textContent.includes('Tři kusy látky')")
        self.assertEqual(self.js('E.loot.length'),4)
        self.js("""async()=>{
            _fxRollLootEntry=()=>({items:[]});
            await ve2OpenChest(E,{cell:E.ve2.hero,kind:'Ostatky',locked:false});
        }""")
        p.wait_for_selector('.pp-voice')
        self.assertIn('nic užitečného',p.locator('#exploreLog').inner_text())
        self.assertFalse(self.js('E.ve2.busy||E._diceBusy'))
        self.assertNotIn('látky',p.locator('.pp-voice').inner_text())

    def test_boj_poloha_a_opakovane_vykresleni(self):
        p=self.page
        self.js("""()=>{
            E.ve2.hero={x:6,y:4};
            Object.assign(E.enemies[0],{enemyId:'raider',cell:{x:7,y:2}});
            Object.assign(E.enemies[1],{enemyId:'wild_dog',cell:{x:4,y:3}});
            E.running=false;E.inCombat=true;
            start3DCombat(E.enemies[0]);
        }""")
        p.wait_for_function("window._explore3D_combatStarted && document.querySelector('#cv2c')")
        self.js("""()=>{
            window.C=combatState;
            window.H=C.units.find(u=>u.isPlayer);
            window.D=C.units.find(u=>u.enemyId==='wild_dog');
            window.speak=(u,type,text)=>combatBubble(u.x,u.y,type,text,u);
            window._combatBubbleUntil=0;
            speak(D,'enemyHurt');
        }""")
        p.wait_for_selector('.pp-voice[data-voice=souper]')
        self.assertTrue(self.js("COMBAT_BUBBLES.animalHurt.includes(document.querySelector('.pp-voice').textContent)"))
        self.js("""()=>{
            speak(H,'playerCrit','Moje rána!');
            speak(H,'playerKill','Teď mám klid.');
            renderHeroesCombatUI();
        }""")
        p.wait_for_selector('.pp-voice[data-voice=ja]')
        self.assertEqual(p.locator('.pp-voice').inner_text(),'Teď mám klid.')
        self.assertEqual(self.js('window._combatBubbleUntil'),0)
        self.assertFalse(self.js("JSON.stringify(C).includes('Teď mám klid.')"))
        for w,h in [(320,568),(720,390)]:
            p.set_viewport_size(dict(width=w,height=h))
            self.js("""()=>{
                PPHlasy.clear(C);speak(H,'playerHurt','Ještě stojím!');
                _cv2Draw(document.getElementById('cv2c'),C,performance.now());
            }""")
            p.wait_for_function("""()=>{
                const el=document.querySelector('.pp-voice');
                if(!el||getComputedStyle(el).visibility!=='visible')return false;
                const r=el.getBoundingClientRect(),b=document.getElementById('cv2c').getBoundingClientRect();
                return r.left>=b.left&&r.right<=b.right&&r.top>=b.top&&r.bottom<=b.bottom&&r.width>0;
            }""")
        self.js("toggleCombatNotifs();speak(H,'playerHurt','Ticho')")
        self.assertEqual(p.locator('.pp-voice').count(),0)
        self.assertTrue(self.js('combatState===C&&state.settings.disableCombatNotifs'))

    def test_bublina_sleduje_postavu_a_zmizi(self):
        p=self.page
        self.js("""()=>{
            E.enemies=[];
            window.say=()=>PPHlasy.found(E,{kind:'Ostatky'},[{items:[{name:'Šípy',ammoType:'arrow',count:8}]}]);
            say();
        }""")
        p.wait_for_function("document.querySelector('.pp-voice')?.textContent.startsWith('Osm šípů')")
        before=p.locator('.pp-voice').bounding_box()
        xy=self.js("""()=>{
            const b=document.getElementById('ve2c').getBoundingClientRect();
            return [b.x+b.width/2,b.y+b.height/2];
        }""")
        p.mouse.move(*xy)
        p.mouse.down()
        p.mouse.move(xy[0]+50,xy[1],steps=3)
        p.mouse.up()
        p.wait_for_function("x=>document.querySelector('.pp-voice')?.getBoundingClientRect().x>x+25",arg=before['x'])
        p.wait_for_selector('.pp-voice',state='detached',timeout=6500)
