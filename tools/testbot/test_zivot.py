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

    def psi(self,location='junkyard',n=0):
        self.js("""([location,n])=>{
            checkAchievements();closeModal();
            state.world.currentLocation=location;state.firstTravelDone=true;
            ve2Start(WORLD_LOCATIONS.find(x=>x.id===location));
            window.E=_explore3D;window.X=PPKraj.view(E);window.M=X.map;
            window.W=M.world();window.S=M.session(E.les);
            window.H=M.houses[n];E.ve2.hero=H.cell;X.r.shelters=[n];X.event=null;
            const ring=M.all.filter(a=>M.dist(a,H.door)===2&&!M.solid(a)&&!M.inner(a)&&M.dist(a,H.cell)>2&&
                E.lootItems.every(o=>!M.eq(a,o.cell))&&M.passages.every(p=>M.dist(p.gate,a)>1));
            window.pack=E.enemies.slice(0,2);
            E.enemies.forEach((e,i)=>{
                e.alive=i<2;
                if(e.alive)Object.assign(e,{cell:ring[i],enemyId:i?'mutant_dog':'wild_dog'});
            });
            state.resources.raw_meat=2;state.char.hp=15;state.status.energy=30;
            window.btn=label=>Array.from(document.querySelectorAll('.kr-actions button')).find(b=>b.textContent.startsWith(label));
            window.advance=(start,ms)=>{
                for(let t=start;t<start+ms;t+=80){
                    if(S.next>t)continue;
                    W.tick(E,S,t);
                    const used=new Set();
                    for(const e of pack){
                        if(e.move&&M.dist(e.cell,e.move.from)!==1)throw Error('Přeskok');
                        for(const q of e.move?[e.move.from,e.cell]:[e.cell]){
                            if(used.has(M.id(q))||M.inner(q)||M.solid(q))throw Error('Neprůchodné pole');
                            used.add(M.id(q));
                        }
                    }
                }
                W.tick(E,S,start+ms);
            };
            ve2Status();PPTabor.open(E);
        }""",[location,n])

    def test_psi_v_uzkem_pruchodu(self):
        self.psi('forest_edge',3)
        self.assertTrue(self.js("""()=>{
            const plan=W.baitPlan(E,H.door);
            W.divert(E,plan,1000);advance(1000,10000);
            return X.bait.arrived&&plan.pack.size===2&&pack.every(e=>M.dist(e.cell,plan.cell)===1);
        }"""))

    def test_maso_u_ukrytu(self):
        self.psi()
        for label in ('Tvůj úkryt','Hodit maso','Syrové maso'):
            self.page.locator('.kr-actions button').filter(has_text=label).first.tap()
        self.assertEqual(self.js('state.resources.raw_meat'),2)
        data=self.js("""()=>{
            const b=btn('Potvrdit');b.click();b.click();
            const {start,until,pack:dogs,cell}=X.bait;
            const lured=dogs.size;
            advance(start,10000);
            const arrived=X.bait.arrived&&pack.every(e=>M.dist(e.cell,cell)===1&&!e.move);
            E.ve2.hero=M.near(pack[0].cell)[0];
            const close=PPKraj.notice(E,pack[0]);
            E.ve2.hero=H.cell;advance(start+10000,5000);
            PPTabor.house(X,0);
            return [state.resources.raw_meat,lured,until-start,arrived,close,!X.bait,btn('Přespat').disabled];
        }""")
        self.assertEqual(data,[1,2,15000,True,True,True,True])

    def test_maso_bez_ztrat(self):
        self.psi()
        data=self.js("""()=>{
            state.resources.raw_meat=0;
            state.inv.push({id:'steak',count:1,_partial:true});
            btn('Tvůj úkryt').click();
            const missing=btn('Hodit maso').disabled;
            const item={...ITEMS.find(i=>i.id==='meat'),count:2};
            state.inv.push(item);
            PPTabor.house(X,0);btn('Hodit maso').click();btn('Sušené').click();
            btn('Zpět').click();
            const afterBack=item.count;
            btn('Hodit maso').click();btn('Sušené').click();
            pack.forEach(e=>e.alive=false);btn('Potvrdit').click();
            const gone=item.count;
            pack[0].alive=true;pack[0].enemyId='raider';
            PPTabor.house(X,0);
            const absent=!btn('Hodit maso');
            E.ve2.hero=M.all.find(a=>!M.inner(a)&&!M.solid(a)&&M.dist(a,pack[0].cell)===3&&M.dist(a,H.door)>2);
            pack[0].enemyId='wild_dog';
            PPTabor.open(E);btn('Hodit maso').click();btn('Sušené').click();btn('Potvrdit').click();
            return [missing,afterBack,gone,absent,item.count,!!X.bait];
        }""")
        self.assertEqual(data,[True,2,2,True,1,True])

    def test_ticho_bez_leceni(self):
        self.psi()
        data=self.js("""()=>{
            state.char.hp=15;state.resources.raw_meat=0;
            const supplies=()=>JSON.stringify([state.char.hp,state.status.energy,state.inv,PPKraj.get().rest]);
            const before=supplies();
            btn('Tvůj úkryt').click();btn('Tiše počkat').click();
            W.tick(E,S,performance.now());PPLes.cancel(E);
            const stopped=!X.quiet;
            X.r.shelters=[];PPTabor.house(X,0);btn('Tiše počkat').click();
            const end=X.quiet.until;
            advance(end-6000,6000);
            const cleared=pack.every(e=>e.alive&&M.dist(e.cell,H.door)>3);
            PPTabor.house(X,0);
            return [stopped,!X.quiet,cleared,supplies()===before,state.char.hp,btn('Přespat').disabled,
                btn('Zabydlet').disabled,M.eq(E.ve2.hero,H.cell)];
        }""")
        self.assertEqual(data,[True,True,True,True,15,True,True,True])

    def test_stopovani_jen_cerstve_stopy_hrace(self):
        src=(base.HRA/'rez/hlidky.js').read_text().replace('const minds=new WeakMap();',
            'const minds=window.minds=new WeakMap();')
        self.js("(()=>{"+src+"})()")
        self.psi()
        result=self.js("""()=>{
            const [dog,other]=pack;other.alive=false;
            const start=dog.cell,t=30000;
            const mark=M.all.find(q=>M.dist(q,start)===4&&M.dist(q,H.cell)>4&&M.dist(q,H.door)>3&&
                !M.solid(q)&&!M.inner(q)&&M.passages.every(p=>M.dist(q,p.gate)>1));
            E.ve2.trail=[mark];
            X.tracks=[{from:mark,at:t-20000},{from:mark,at:t-10,other:true,animal:true}];
            W.tick(E,S,t);
            const mind=minds.get(dog);
            const check=now=>{
                delete dog.move;dog.cell=start;mind.due=0;mind.track=[];mind.watch=now+2000;
                W.tick(E,S,now);
                return [mind.checkedAt??0,mind.followUntil>now];
            };
            const old=check(t);
            X.tracks.unshift({from:mark,at:t-500});
            const once=check(t+10),again=check(t+20);
            return [old,once,again];
        }""")
        self.assertEqual(result,[[0,False],[29500,True],[29500,False]])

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

    def test_odstupy_u_vchodu(self):
        self.mesto()
        data=self.js("""() => {
            const {unit}=PPMestoPlan;
            const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/unit;
            const {trh,pivo,kasna,zamek}=m.byId;
            if(distance(trh,kasna)<280||distance(pivo,kasna)<280||distance(zamek,kasna)<240)
                throw Error('Úzké náměstí');
            const result=[];
            let t=0;
            for(const [hour,weather] of [[12,'sunny'],[13,'rain'],[22,'clear']]){
                state.time.hours=hour;state.weather.current=weather;
                let crowded=0,total=0;
                for(let i=0;i<2400;i++,t+=60){
                    runCity(t);
                    if(i<300||i%5)continue;
                    const resting=m.people.filter(p=>!p.to&&!p.path.length);
                    for(const p of resting){
                        total++;
                        if(resting.some(q=>q!==p&&distance(p,q)<80))crowded++;
                    }
                }
                result.push([weather,crowded,total]);
            }
            return result;
        }""")
        for weather,near,total in data:
            self.assertGreater(total,1000,weather)
            self.assertLess(near/total,.09,weather)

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
