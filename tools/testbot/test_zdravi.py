"""Léčba, okamžité načtení a odhlášení. Bez sítě a účtů hráčů."""
import unittest

try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Zdravi(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    tearDown = base.Osudy.tearDown

    def setUp(self):
        base.Osudy.setUp(self)
        self.js("""() => {
            window.guestsDisabled = false;
            window.creatingNewCharacter = false;
            // Vyhodnoť úspěchy za počáteční peníze před měřením léčby.
            // Jinak může první časovač přidat 400 peněz a zvýšit úroveň během testu.
            checkAchievements();
            closeModal();
            state.money = 2000;
            state.char.hp = 22;
            state.inv.push({...ITEMS.find(i=>i.id==='medkit'),count:2});
            window.infection = id => ({id, startTime:Date.now(), duration:86400000});
            state.diseases = {active:[infection('flu')], immune:[], totalCured:0};
            // Chřipka snižuje maximum o 15 %. Dopočítej ho hned, jinak ho uprostřed testu změní překreslení.
            state.char.maxHp = calculateMaxHp();
            window.healthView = s => [
                (s.diseases.active || []).map(d=>d.id),
                (s.diseases.immune || []).map(i=>[i.diseaseId,(i.until-Date.now())/3600000]),
                s.diseases.totalCured, s.char.hp,
                s.inv.filter(i=>i.id.startsWith('medkit')).reduce((n,i)=>n+(i.count||1),0)
            ];
            window.localHealth = () => healthView(JSON.parse(localStorage.survival_hero_save));
            saveGame(true);
        }""")

    def cloud(self):
        # Skutečné saveCloudSave a loadCloudSave, náhradní je jen přenos a databáze.
        self.js("""() => {
            window.profile = {uid:'test-lecba', isAnonymous:false};
            currentUser = profile;
            isGuest = false;
            window.firebase = {database:{ServerValue:{TIMESTAMP:Date.now()}}};
            window._lastHistorySaveAt = lastAutoCloudSave = Date.now();
            window.cloud = {state:structuredClone(state),savedAt:Date.now()};
            window.writes = [];
            window.events = [];
            window.releases = [];
            firebaseAuth = {signOut:async()=>events.push('odhlášení')};
            firebaseDB = {ref:path=>({
                off(){},
                async once(){
                    const data = structuredClone(cloud);
                    if (window.holdRead) {
                        window.holdRead = false;
                        await new Promise(r=>window.finishRead=r);
                    }
                    return {val:()=>data};
                },
                async set(data){
                    if (path !== 'cloudSaves/test-lecba') throw Error(path);
                    if (window.failWrite) throw Error('Simulace výpadku');
                    const next = structuredClone(data);
                    // Realtime Database vynechává prázdná pole.
                    if (!next.state.diseases.active?.length) delete next.state.diseases.active;
                    writes.push(next);
                    if (window.holdWrite) await new Promise(r=>releases.push(r));
                    window.cloud=next;
                    events.push('uloženo');
                }
            })};
        }""")

    def test_tlacitko_nemoci_ihned_nacist(self):
        self.js("showDiseasesUI()")
        self.page.locator('[onclick*=useDiseaseItem][onclick*=medkit]').click()
        expected = [[], [['flu', 48]], 1, 76, 1]
        for expr in ['healthView(state)', 'localHealth()',
                     'healthView(decryptData(localStorage.survival_hero_save_v2))',
                     'loadGame();healthView(state)']:
            self.assertEqual(self.js(expr), expected)
        self.assertFalse(self.js("tryInfectDisease('flu',100)"))
        self.js("useDiseaseItem('medkit','flu')")
        self.assertEqual(self.js("healthView(state)"), expected)

    def test_posledni_vyrobena_lekarnicka_a_druha_nemoc(self):
        self.js("""() => {
            state.inv.pop();
            state.inv.push({id:'medkit_craft',count:1});
            state.diseases.active.push(infection('cold'));
            useDiseaseItem('medkit_craft','flu');
            loadGame();
        }""")
        self.assertEqual(self.js("healthView(state)"), [['cold'], [['flu', 48]], 1, 76, 0])

    def test_neucinny_lek_bez_zmeny(self):
        self.cloud()
        self.js("useDiseaseItem('water','flu');useDiseaseItem('medkit','cold')")
        self.assertEqual(self.js("healthView(state)"), [['flu'], [], 0, 22, 2])
        self.assertEqual(self.js("writes.length"), 0)

    def test_zraneni_dvojklik(self):
        self.js("""() => {
            state.injuries.active=[infection('cut')];
            saveGame(true);
            useInjuryItem('medkit','cut');
            useInjuryItem('medkit','cut');
            loadGame();
        }""")
        self.assertEqual(self.js("[hasInjury('cut'),state.injuries.totalHealed]"), [False, 1])
        self.assertEqual(self.js("healthView(state)"), [['flu'], [], 0, 72, 1])

    def test_zastarala_volitelna_kopie_pri_plnem_ulozisti(self):
        self.js("""() => {
            const write=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
                if(key==='survival_hero_save_v2') throw new DOMException('Plno','QuotaExceededError');
                write.call(this,key,value);
            };
            try { useDiseaseItem('medkit','flu'); } finally { Storage.prototype.setItem=write; }
            loadGame();
        }""")
        self.assertEqual(self.js("healthView(state)"), [[], [['flu', 48]], 1, 76, 1])

    def test_odhlaseni_behem_zapisu_a_obnova_z_uctu(self):
        self.cloud()
        self.js("""() => {
            window.holdWrite=true;
            useDiseaseItem('medkit','flu');
            window.leaving=doLogout();
        }""")
        self.assertEqual(self.js("[writes.length,events,currentUser.uid]"), [1, [], 'test-lecba'])
        self.js("releases.shift()();leaving")
        self.assertEqual(self.js("events"), ['uloženo', 'odhlášení'])
        self.js("""async () => {
            currentUser=profile;
            isGuest=false;
            state.diseases.active=[infection('flu')];
            state.diseases.immune=[];
            state.char.hp=22;
            state.inv=[];
            await loadCloudSave();
            initDiseases();
        }""")
        expected = [[], [['flu', 48]], 1, 76, 1]
        self.assertEqual(self.js("healthView(state)"), expected)
        self.assertEqual(self.js("localHealth()"), expected)
        self.assertTrue(self.js("isImmuneTo('flu')"))

    def test_inventar_bez_cekani_na_autosave(self):
        self.cloud()
        self.js("state.diseases.active.push(infection('cold'));useItem('medkit')")
        self.assertEqual(self.js("writes.length"), 1)
        self.assertEqual(self.js("healthView(cloud.state)"), self.js("localHealth()"))
        self.assertEqual(self.js("healthView(cloud.state)"), [[], [['cold',48],['flu',48]], 2, 85, 1])

    def test_dve_lecby_pred_potvrzenim_prvni(self):
        self.cloud()
        self.js("""()=>{
            window.holdWrite=true;
            state.diseases.active.push(infection('cold'));
            useDiseaseItem('medkit','flu');
        }""")
        self.js("useDiseaseItem('medkit','cold')")
        self.assertEqual(self.js("writes.length"), 2)
        self.js("releases.shift()()")
        self.assertTrue(self.js("!!pendingTreatmentSave"))
        self.js("window.leaving=doLogout();void 0")
        self.assertEqual(self.js("events"), ['uloženo'])
        self.js("releases.shift()();leaving")
        self.assertEqual(self.js("events"), ['uloženo', 'uloženo', 'odhlášení'])
        self.assertEqual(self.js("healthView(cloud.state)"), self.js("localHealth()"))
        self.assertEqual(self.js("healthView(cloud.state).slice(0,3)"), [[], [['flu',48],['cold',48]],2])
        self.assertEqual(self.js("healthView(cloud.state)[4]"), 0)

    def test_zpozdene_cteni_pred_lecbou(self):
        self.cloud()
        self.js("window.holdRead=true;window.reading=loadCloudSave();void 0")
        self.js("useDiseaseItem('medkit','flu')")
        self.js("finishRead();reading")
        self.assertEqual(self.js("healthView(state)"), [[], [['flu', 48]], 1, 76, 1])

    def test_odmitnuty_zapis_lze_zrusit_odhlaseni_a_opakovat(self):
        self.cloud()
        self.js("""async () => {
            window.confirm = text => {events.push('varování'); return false;};
            window.failWrite = true;
            useDiseaseItem('medkit','flu');
            await doLogout();
        }""")
        self.assertEqual(self.js("events"), ['varování'])
        self.assertTrue(self.js("currentUser===profile"))
        self.assertEqual(self.js("localHealth()"), [[], [['flu',48]], 1, 76, 1])
        self.js("window.failWrite=false;saveCloudSave()")
        self.js("doLogout()")
        self.assertEqual(self.js("events"), ['varování', 'uloženo', 'odhlášení'])
        self.assertEqual(self.js("healthView(cloud.state)"), self.js("localHealth()"))

    def test_zmena_uctu_pred_zapisem(self):
        self.cloud()
        self.js("window.holdRead=true;useDiseaseItem('medkit','flu')")
        self.js("currentUser={uid:'jiny'};finishRead();pendingTreatmentSave.promise")
        self.assertEqual(self.js("writes.length"), 0)

    def test_skutecne_obnoveni_stranky(self):
        self.js("showDiseasesUI()")
        self.page.locator('[onclick*=useDiseaseItem][onclick*=medkit]').tap()
        self.page.reload(timeout=30000)
        self.js("window.guestsDisabled=false;loadGame()")
        self.assertEqual(self.js("""[hasDisease('flu'),isImmuneTo('flu'),state.char.hp,
                                  state.inv.find(i=>i.id==='medkit').count]"""),
                         [False, True, 76, 1])

    def test_lecitel_uklada_i_cenu_a_cas(self):
        self.js("cureDiseasesAtBucovice();loadGame()")
        self.assertEqual(self.js("""[hasAnyDisease(),isImmuneTo('flu'),state.money,
                                  state.lastDiseaseCureTime===Date.now()]"""), [False, True, 1950, True])

    def test_kaple_uklada_i_cas(self):
        self.js("doChapelHeal();loadGame()")
        self.assertEqual(self.js("""[hasAnyDisease(),isImmuneTo('flu'),
                                  state._lastChapelHeal===Date.now()]"""), [False, True, True])

    def test_medik_v_osade(self):
        self.js("""() => {
            state.settlement.settlers=[{type:'medic_s',name:'Medik',skillLevel:1,xp:0}];
            medicHealDiseases(0);
            loadGame();
        }""")
        self.assertEqual(self.js("healthView(state)"), [[], [['flu', 48]], 1, 41, 2])
        self.js("state.injuries.active=[infection('cut')];medicHealInjuries(0);loadGame()")
        self.assertEqual(self.js("""[hasInjury('cut'),isImmuneToInjury('cut'),
                                  state.char.hp,state.settlement.settlers[0].xp]"""), [False, True, 49, 25])

    def test_vybava_s_vydrzi_neleci(self):
        # Doplněk s Výdrží dřív při každém nasazení přidal zdraví zdarma.
        result = self.js("""async () => {
            const wait = () => new Promise(r => setTimeout(r, 300));
            state.diseases.active = [];
            state.char.maxHp = calculateMaxHp();
            state.char.hp = 60;
            state.inv.push({...ITEMS.find(i=>i.id==='titan_core'), count:1});
            const seen = [], max = state.char.maxHp;
            for (let i=0;i<4;i++) {
                await equipAccessory('titan_core'); closeModal(); renderFull(); await wait();
                const up = state.char.maxHp > max;
                unequipAccessory(1); closeModal(); renderFull(); await wait();
                seen.push([up, state.char.hp, state.char.maxHp === max]);
            }
            state.char.hp = state.char.maxHp;
            await equipAccessory('titan_core'); closeModal(); renderFull(); await wait();
            return [seen, state.char.hp === state.char.maxHp];
        }""")
        self.assertEqual(result, [[[True, 60, True]]*4, True])

    def test_pivo_na_hodinu(self):
        result = self.js("""async () => {
            const wait = () => new Promise(r => setTimeout(r, 300));
            state.diseases.active = [];
            state.char.maxHp = calculateMaxHp();
            state.char.hp = 60;
            const max = state.char.maxHp, seen = [];
            for (let i=0;i<2;i++) {
                npcBuyDrink(); closeModal(); renderFull(); await wait();
                seen.push([state.char.hp, state.char.maxHp - max]);
            }
            state.buffs.beer.until = Date.now() - 1;
            renderFull(); await wait();
            return [seen, state.char.maxHp - max, state.money];
        }""")
        self.assertEqual(result, [[[70, 10], [80, 10]], 0, 1980])

    def test_okno_uspechu_pocka_na_klid(self):
        self.js("""() => {
            state._pendingAchievements=[{name:'Staré'}];
            state.achievements=[];
            showModal('Obchod','Rozečtené okno');
            checkAchievements();
        }""")
        self.page.wait_for_timeout(2600)
        self.assertEqual(self.js("[document.getElementById('modalContent').innerText.includes('Rozečtené'),state._pendingAchievements===undefined]"), [True, True])
        self.js("closeModal()")
        self.page.wait_for_function("document.querySelector('#modal.show')?.textContent.includes('Boháč')")
        text = self.page.locator('#modal.show').text_content()
        for value in ('Spořivec', '+300', '+30 XP'):
            self.assertIn(value, text)
        self.assertNotIn('Staré', text)
        self.page.locator('#modal.show button', has_text='Skvělé').click()
        self.page.wait_for_timeout(2600)
        self.assertEqual(self.js("document.querySelectorAll('.modal.show').length"), 0)

