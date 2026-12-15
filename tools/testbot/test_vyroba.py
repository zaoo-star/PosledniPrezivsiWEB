"""Výroba v mobilním rozhraní. Izolovaná postava v češtině i angličtině."""
import unittest
try:
    from . import test_litava
except ImportError:
    import test_litava


class Vyroba(unittest.TestCase):
    setUpClass = classmethod(test_litava.Litava.setUpClass.__func__)
    tearDown = test_litava.Litava.tearDown

    def start(self, lang):
        test_litava.Litava.start(self, lang)
        self.p.set_default_timeout(30000)
        self.p.set_viewport_size(dict(width=320, height=670))
        self.js("""()=>{
            window.creatingNewCharacter=false;
            state.inv=[]; state.companions=[];
            Object.assign(state.char.attrs,{int:5,str:5});
            Object.assign(state.resources,{rope:0,cloth:32,raw_meat:10,wood:50});
            state.dailyQuests={progress:{},completed:[],lastReset:Date.now(),
                quests:DAILY_QUEST_POOL.filter(q=>['craft_items','cook_food'].includes(q.id))};
            state.settlement.resources={wood:0,metal:0,cloth:100};
            window.recipe=id=>{closeModal();showCraftDetail(id)};
            window.saved=()=>JSON.parse(localStorage.survival_hero_save);
        }""")

    def tap(self, step):
        self.p.locator(f'.pp-batches button[onclick="changeCraftAmount(this, {step})"]').tap()

    def craft(self):
        self.p.locator('.pp-recipe button[onclick^="craftItem("]').tap()

    def check_amount(self, n, limit, total, costs):
        self.assertEqual(self.js("""()=>{
            const root=document.querySelector('#modal.show .pp-recipe');
            const buttons=[...root.querySelectorAll('.pp-batches button')];
            return [+root.dataset.batches,+root.dataset.max,+root.querySelector('#craftAmountDisplay').textContent,
                +root.querySelector('#craftAmountTotal').textContent,
                [...root.querySelectorAll('[data-cost]')].map(el=>+el.textContent),
                buttons.map(b=>b.disabled),
                buttons.every(b=>b.offsetHeight>=44 && b.offsetWidth>=44 && b.scrollWidth<=b.clientWidth+1),
                root.scrollWidth<=root.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth];
        }"""),[n,limit,n,total,costs,[n==1]*2+[n==limit]*3,True,True])

    def test_lano_a_remeslnik(self):
        self.start('cs')
        self.js("recipe('craft_rope')")
        self.check_amount(1,8,3,[4])
        self.tap(5)
        self.check_amount(6,8,18,[24])
        self.tap(99)
        self.check_amount(8,8,24,[32])
        self.tap(-5)
        self.check_amount(3,8,9,[12])
        self.tap(-5)
        self.check_amount(1,8,3,[4])
        self.tap(5)
        self.craft()
        self.assertEqual(self.js("""()=>{
            const st=saved();
            return [st.resources.cloth,st.resources.rope,st.dailyQuests.progress.crafted,
                st.dailyQuests.completed,st.settlement.resources.wood,st.settlement.resources.metal];
        }"""),[8,18,6,['craft_items'],10,5])
        self.assertNotIn('undefined',self.p.locator('#modalContent').inner_text())
        self.js("recipe('craft_rope')")
        self.check_amount(1,2,3,[4])
        self.tap(5)
        self.check_amount(2,2,6,[8])
        self.tap(-1)
        self.craft()
        self.assertEqual(self.js("[state.resources.cloth,state.resources.rope,state.settlement.resources.wood]"),[4,21,10])
        self.js("recipe('craft_rope')")
        self.check_amount(1,1,3,[4])
        self.js("state.resources.cloth=0;recipe('craft_rope')")
        self.assertTrue(self.p.locator('.pp-recipe>.btn').first.is_disabled())

    def test_navnada_a_jidlo(self):
        self.start('en')
        self.js("recipe('bait')")
        self.tap(1)
        self.check_amount(2,10,8,[2])
        self.assertIn('Output 8 pcs',self.p.locator('.pp-recipe').inner_text())
        self.craft()
        self.assertEqual(self.js("""[state.inv.find(i=>i.id==='bait').count,state.resources.raw_meat,
            state.dailyQuests.progress.cooked||0]"""),[8,8,0])
        self.js("recipe('cooked_meat')")
        self.check_amount(1,8,1,[1,1])
        self.tap(1)
        self.tap(1)
        self.check_amount(3,8,3,[3,3])
        self.craft()
        self.assertEqual(self.js("""[state.dailyQuests.progress.cooked,state.resources.wood,state.resources.raw_meat,
            state.dailyQuests.completed.includes('cook_food')]"""),[3,47,5,True])

    def test_sklad_limit_a_zmena_zasob(self):
        self.start('cs')
        self.js("""()=>{
            state.base=['workshop'];state.resources.stone=3;
            state.settlement.resources.stone=12;state.resources.glass=0;
            recipe('craft_glass');
        }""")
        self.tap(99)
        self.check_amount(3,3,6,[15])
        self.craft()
        self.assertEqual(self.js('[state.resources.stone,state.settlement.resources.stone,state.resources.glass]'),[0,0,6])
        self.js("state.resources.cloth=999;recipe('craft_rope')")
        self.tap(99)
        self.check_amount(99,99,297,[396])
        self.js("state.resources.cloth=1")
        self.craft()
        self.assertEqual(self.js("[state.resources.cloth,state.resources.rope,!!document.querySelector('#modal.show')]"),[1,0,True])
        self.js("""()=>{
            state.inv=[{...ITEMS.find(i=>i.id==='water'),count:99}];
            state.resources.raw_meat=50;recipe('bait');
        }""")
        self.tap(99)
        self.check_amount(2,2,8,[2])
        self.craft()
        self.assertAlmostEqual(self.js("calculateCurrentWeight()"),49.9)
        self.js("recipe('bait')")
        self.assertTrue(self.p.locator('.pp-recipe>.btn').first.is_disabled())


if __name__ == '__main__':
    unittest.main()
