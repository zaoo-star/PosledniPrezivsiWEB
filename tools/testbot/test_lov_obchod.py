"""Mobilní průchody lovem a nabídkami obchodníků bez účtu a bez sítě."""
import unittest
try:
    from . import test_ukoly as base
except ImportError:
    import test_ukoly as base


class LovObchod(unittest.TestCase):
    setUpClass = classmethod(base.Ukoly.setUpClass.__func__)
    tearDown = base.Ukoly.tearDown

    def setUp(self):
        base.Ukoly.setUp(self)
        self.page.set_default_timeout(16000)
        self.page.set_viewport_size(dict(width=360, height=780))
        self.js("""()=>{
            whereTo('forest_edge');
            window.art=(id,extra={})=>({...ITEMS.find(i=>i.id===id),...extra});
            state.equipped.weapon=art('stalker_set_weapon',{icon:'custom.webp'});
            state.inv=[art('ammo_arrow',{count:3})];
            // Odměny za počáteční peníze vyplať před měřením.
            checkAchievements();
            closeModal();
            renderGame();
        }""")

    def test_lov(self):
        p = self.page
        remaining = "checkDailyActionLimit('hunt','forest_edge').remaining"
        self.assertEqual(self.js(remaining), 3)
        p.locator('[onclick*="showActionModal"][onclick*="hunt"]:visible').first.tap()
        self.assertIn('Tichý luk', p.locator('#modalContent').inner_text())
        p.locator('#modalContent [onclick*="startTimedAction"]').tap()
        p.wait_for_function("state.currentAction?.type==='hunt'")
        self.js("state.currentAction.endTime=Date.now()-1;completeTimedAction('hunt')")
        self.assertEqual(self.js(remaining), 2)
        self.assertIn('Tichý luk · Šípy × 3', p.locator('#modalContent').inner_text())
        self.js('window.savedRandom=Math.random;Math.random=()=>0.1')
        try:
            p.locator('#modalContent [onclick^="huntAnimal"]').tap()
        finally:
            self.js('Math.random=window.savedRandom')
        self.assertEqual(self.js("getAmmoCount('arrow')"), 2)
        self.assertEqual(self.js(remaining), 2)
        self.assertEqual(self.js('state.equipped.weapon.id'), 'stalker_set_weapon')

    def test_vybava(self):
        self.js("""()=>{
            const loc=whereTo('forest_edge');
            state.inv=state.inv.filter(i=>i.type==='ammo');
            delete state.equipped.weapon.ammoType;
            state.inv.push(art('crossbow_craft'), art('ammo_bolt',{count:2}));
            need(huntingLoadout().ammoType==='arrow','Přednost má nasazený kus');
            state.inv.shift();
            need(huntingLoadout().ammoType==='bolt','Záloha v batohu');
            state.inv=[];
            need(getLocationActionButtons(loc).includes('Chybí šípy'),'Nápověda pro šípy');
            startTimedAction('hunt');
            need(!state.currentAction,'Chybí šípy');
            closeModal();
            state.equipped.weapon=null;
            state.inv=[art('ammo_arrow',{count:2})];
            need(getLocationActionButtons(loc).includes('Chybí luk nebo kuše'),'Chybí výbava');
            state.inv.push(art('hunting_bow',{icon:'custom.webp'}));
            startTimedAction('hunt');
            state.inv.shift();
            state.currentAction.endTime=Date.now()-1;
            completeTimedAction('hunt');
            need(!state.currentAction,'Časovač po ztrátě vybavení');
            need(checkDailyActionLimit('hunt',loc.id).remaining===3,'Neodebírat pokus');
        }""")

    def test_kovar(self):
        p = self.page
        self.js("""()=>{
            whereTo('bucovice');
            state.money=0;
            state.equipped.armor=art('leather_armor');
            _ensureEquippedInInventory('weapon');
            _ensureEquippedInInventory('armor');
            openBucoviceArmorShop();
        }""")
        card = p.locator('.pp-offer-host:has(button[onclick*="combat_armor"])')
        self.assertIn('44 DEF', card.inner_text())
        card.locator('summary').tap()
        detail = card.locator('details[open]').inner_text()
        for value in ('16 → 44 DEF', '+28 DEF', '12 kg', '1 / 12', 'Kožená zbroj'):
            self.assertIn(value, detail)
        self.assertEqual(self.js("[getMoney(),state.inv.map(i=>i.id)]"), [0, ['ammo_arrow', 'stalker_set_weapon', 'leather_armor']])
        card.locator("button").tap()
        self.assertTrue(p.locator('#modalContent [onclick^="buyItem("]').is_disabled())
        self.assertIn('16 → 44 DEF', p.locator('#modalContent').inner_text())

    def test_nabidky(self):
        p = self.page
        self.js("""()=>{
            whereTo('bucovice');
            _ensureEquippedInInventory('weapon');
            state.caravan={active:true,until:Date.now()+60000};
            state.settlement.settlers=[{type:'trader_s'}];
            state.settlementShop={day:state.time.days,items:[art('combat_armor',{stock:2})]};
            // Časovače doplní výdrž výbavy a odměny za osadníka, ať nespadnou doprostřed měření.
            _ensureAllGearDurability();
            checkAchievements();
        }""")
        for action in ('openShop()', "openFactionShop('traders')", 'openCaravanShop()',
                       'openBlackMarket()', 'tradeAtSettlement();showSettlementShopBuy()',
                       "handleTraderEvent({icon:'',name:'Test'})"):
            with self.subTest(obchod=action):
                self.js('closeModal();'+action)
                before = self.js('[getMoney(),JSON.stringify(state.inv)]')
                p.locator('#modalContent details.pp-offer summary:visible').first.tap()
                self.assertEqual(p.locator('#modalContent details.pp-offer[open]').count(), 1)
                self.assertEqual(self.js('[getMoney(),JSON.stringify(state.inv)]'), before)
                self.assertTrue(self.js("()=>{const el=document.querySelector('#modalContent');return el.scrollWidth<=el.clientWidth+1}"))

    def test_trznice(self):
        self.js("""()=>{
            marketplaceOffers=[{id:'one',item:art('stalker_set_weapon',{damage:47,durability:49,maxDurability:200}),
                price:300,count:1,status:'active',timestamp:Date.now(),seller:'test'}];
            multiplayerEnabled=true;
            checkMayorTaxBan=async()=>({banned:false});
            autoCollectMarketEarnings=async()=>{};
            return showMarketplace();
        }""")
        row = self.page.locator('.pp-offer-listing')
        self.js("multiplayerEnabled=false")
        before = self.js('getMoney()')
        row.locator('summary').tap()
        self.assertIn('49 / 200', row.locator('details[open]').inner_text())
        self.assertEqual(self.js('getMoney()'), before)
        for action in ("showMarketItemDetail('one')", "confirmBuyMarketOffer('one',1)"):
            self.js('closeModal();'+action)
            info = self.page.locator('#modalContent').inner_text()
            for value in ('47', '49 / 200', 'Obratnost', 'Stopař', '+100%'):
                self.assertIn(value, info)
        self.assertEqual(self.js("art('stalker_set_weapon').damage"), 35)

    def test_english(self):
        self.page.goto(base.base.HRA.as_uri()+'/index.html?lang=en&qa=1', timeout=65000)
        self.js("""()=>{
            Object.assign(state.char,{name:'Test',classId:'survivor'});
            state.equipped.weapon={...ITEMS.find(i=>i.id==='stalker_set_weapon')};
            state.inv=[];
            if(huntingLoadout().missing!=='No arrows') throw Error('missing arrows');
            for(const item of ITEMS.filter(i=>i.price>0)){
                const html=PPNabidka.preview(item)+PPNabidka.detail(item);
                if(/NaN|undefined/.test(html)||html.includes('[object Object]')) throw Error(item.id);
            }
            showModal('Test',PPNabidka.preview(state.equipped.weapon));
        }""")
        self.page.locator('#modalContent summary').tap()
        info = self.page.locator('#modalContent').inner_text()
        for value in ('Item details', 'Agility', 'Tracker', 'Arrows', 'Critical damage', 'Condition'):
            self.assertIn(value, info)


if __name__ == '__main__':
    unittest.main()
