"""Chování hlídek a měšťanů v čase. Běží ve skutečném klientovi bez účtu a sítě."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Zivot(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def pruzkum(self):
        src=(base.HRA/'rez/les.js').read_text().replace('window.PPLes =','window.testles =').replace(
            'return {point,init,scenery','window.plan={world,session,update,dist,id,solid,inner,damage,objects,valid,near,home,gates,houses};return {point,init,scenery')
        self.js("(()=>{"+src+"})()")
        self.js("""() => {
            window.expedice=(loc,ids)=>{
                const E=ve2Create(loc);
                E.enemies=ids.map(enemyId=>({enemyId,alive:true}));
                E.lootItems=Array.from({length:8},()=>({collected:false}));
                testles.init(E);
                return {E,s:plan.session(E.les),life:plan.world()};
            };
        }""")

    def test_pohyb_na_mapach(self):
        self.pruzkum()
        data=self.js("""() => {
            let walked=0;
            const actions=new Set(),times=new Set();
            const ids=['raider','wild_dog','rat','turret','zombie','robot','wolf','bat'];
            for(const [i,loc] of WORLD_LOCATIONS.entries()){
                if(i%9!==0&&loc.id!=='junkyard')continue;
                const {E,s,life}=expedice(loc,ids);
                const {id,home,dist,valid,solid,inner,gates,houses}=plan;
                const no=new Set(E.lootItems.map(o=>id(o.cell)));
                const start=E.enemies.map(e=>e.cell);
                const places=ids.map(()=>new Set());
                s.walk={to:home};
                E.ve2.route=[...plan.near(home)];
                for(let t=0;t<62000;t+=83){
                    if(s.next>t)continue;
                    if(t>12000&&t<12200)life.signal(home,true);
                    life.tick(E,s,t);
                    const reserved=new Set();
                    for(const [j,e] of E.enemies.entries()){
                        const p=e.cell;
                        if(!valid(p)||solid(p)||!Number.isFinite(s.next))throw Error(loc.id+' / '+e.enemyId);
                        if(j===3&&p!==start[j])throw Error('Pohyb věže');
                        actions.add(life.activity(e));places[j].add(id(p));
                        for(const q of e.move?[p,e.move.from]:[p]){
                            if(reserved.has(id(q)))throw Error(loc.id+' / překrytí');
                            reserved.add(id(q));
                        }
                        if(!e.move)continue;
                        times.add(e.move.duration);
                        if(dist(e.move.from,p)!==1||dist(p,home)<=2||inner(p)||no.has(id(p))||
                            !Number.isFinite(e.move.duration)||gates.some(g=>dist(g,p)<=1)||houses.some(h=>dist(h.door,p)<=1))
                            throw Error(loc.id+' / krok '+e.enemyId);
                    }
                }
                walked+=places.filter(o=>o.size>=5).length;
                life.reset(E);
                if(E.enemies.some(e=>e.move||life.activity(e))||E.lootItems.some(o=>o.collected))throw Error('Stav');
            }
            return [walked,times.size,[...actions]];
        }""")
        self.assertGreater(data[0],155)
        self.assertGreater(data[1],50)
        self.assertTrue({'walk','search','scan','sniff','rest'}.issubset(data[2]),data)

    def test_reakce_a_pauzy(self):
        self.pruzkum()
        result=self.js("""() => {
            const {E,s,life}=expedice(WORLD_LOCATIONS.find(x=>x.id==='junkyard'),['raider','turret','rat']);
            const [a,turret,rat]=E.enemies;
            const p=a.cell;
            testles.sound(E,p,true);
            s.aim=a;plan.update(E,s,1000);
            if(a.move||life.activity(a))throw Error('Míření');
            s.aim=null;s.foe=a;plan.update(E,s,1100);
            if(a.move||p!==a.cell)throw Error('Útěk cíle');
            s.foe=null;E.ve2.busy=true;plan.update(E,s,2050);
            if(a.move)throw Error('Pauza');
            E.ve2.busy=false;testles.sound(E,p,true);
            plan.update(E,s,2200);
            if(!a.move)throw Error('Chybí reakce');
            const here=a.cell;
            E.inCombat=true;plan.update(E,s,8000);
            if(a.cell!==here)throw Error('Boj');
            const origin=rat.cell;
            life.signal(origin);
            for(let t=10000;t<12400;t+=80)life.tick(E,s,t);
            return [plan.dist(origin,rat.cell),plan.dist(p,a.cell),!!turret.move];
        }""")
        self.assertGreater(result[0],1)
        self.assertLessEqual(result[1],3)
        self.assertFalse(result[2])

    def mesto(self):
        src=(base.HRA/'rez/mesto.js').read_text().replace('window.PPMesto=','window.testCity=').replace(
            'return {open,close};','return {step};')
        self.js("(()=>{"+src+"})()")
        self.js("""() => {
            window.m=PPMestoPlan.create();
            Object.assign(m,{w:390,h:700,z:.72,camera:{x:m.hero.x,y:m.hero.y-58}});
            PPRutina.init(m);m.chatAfter=0;
            window.runCity=(t)=>{
                PPRutina.update(m,60,testCity.step,t);
                const busy=new Set([m.hero.cell]);
                for(const p of m.people){
                    for(const c of p.to?[p.cell,p.to]:[p.cell]){
                        if(c.blocked||busy.has(c))throw Error('Kolize '+p.name+' / '+c.id+' / '+t);
                        busy.add(c);
                    }
                    if(p.to&&!p.cell.next.includes(p.to))throw Error('Přeskok '+p.name);
                    if(!Number.isFinite(p.x+p.y+p.dir)||!p.doing)throw Error(p.name);
                }
            };
        }""")

    def test_obyvatele(self):
        self.mesto()
        data=self.js("""() => {
            const calls=new Set(),working=new Set(),goals=m.people.map(()=>new Set());
            state.weather.current='sunny';
            for(let t=0;t<240000;t+=60){
                runCity(t);
                if(m.call?.until>t)calls.add(m.call.text);
                for(const [i,p] of m.people.entries()){
                    if(p.job?.[0])goals[i].add(p.job[0]);
                    if(['search','work','chat'].includes(p.activity))working.add(p.id);
                }
            }
            return [calls.size,working.size,goals.map(o=>o.size)];
        }""")
        self.assertGreaterEqual(data[0],4)
        self.assertGreaterEqual(data[1],12)
        self.assertGreaterEqual(sum(n>=2 for n in data[2]),13)

    def test_noc_hluk_a_osloveni(self):
        self.mesto()
        info=self.js("""() => {
            state.settings={...state.settings,disableExploreSpeech:true};state.time.hours=23;
            const jan=m.byId.jan,ela=m.byId.ela;
            const checks=new Set();
            for(let t=0;t<65000;t+=60){
                runCity(t);
                if(jan.job)checks.add(jan.job[0]);
                if(m.call)throw Error('Vypnuté bubliny');
            }
            m.target=ela;
            const last=ela.to||ela.cell,near=jan.cell;
            PPRutina.alarm(m,near);
            let escape=false;
            for(let t=65000;t<72000;t+=60){
                runCity(t);
                if(jan.doing==='Běží do bezpečí')escape=true;
            }
            return [checks.size,ela.cell===last,escape];
        }""")
        self.assertGreaterEqual(info[0],3)
        self.assertEqual(info[1:],[True,True])

    def test_atlas_na_sirku(self):
        p=self.page
        p.set_viewport_size({"width":780,"height":350})
        p.goto((base.HRA / 'rez/postavy.html').as_uri()+'?zivot=1#vitek')
        p.wait_for_function("document.querySelector('#info').hidden")
        self.assertEqual(p.locator('#title').inner_text().lower(),'vítek')
        self.assertEqual(p.locator('footer [aria-pressed=true]').get_attribute('data-step'),'life')
        self.assertTrue(self.js("""() => {
            const c=document.querySelector('canvas').getBoundingClientRect();
            const btn=document.querySelector('[data-step=hit]').getBoundingClientRect();
            return c.height>180&&c.bottom<=innerHeight+1&&btn.bottom<=innerHeight&&btn.right<=innerWidth;
        }"""))
