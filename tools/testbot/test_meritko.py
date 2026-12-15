"""Kontrola projekce, stop vozidel, kolizí a následků odstranění překážky v náhledu."""
import unittest
try:
    from . import test_osudy as base
except ImportError:
    import test_osudy as base


class Meritko(unittest.TestCase):
    setUpClass = classmethod(base.Osudy.setUpClass.__func__)
    setUp = base.Osudy.setUp
    tearDown = base.Osudy.tearDown

    def test_metr_a_otvor_dveri(self):
        data = self.js("""()=>{
            const m=PPTeren;
            const avatar=m.person*2.06/3.54;
            return [avatar,m.other*2.03/3.54,m.metre*2.15*m.lift,avatar*1.80*m.lift];
        }""")
        self.assertAlmostEqual(data[0],33)
        self.assertAlmostEqual(data[1],33)
        self.assertAlmostEqual(data[2]-data[3],9.93,places=1)

    def test_strecha_a_boky_vozidel(self):
        rows = self.js("""()=>{
            const m=PPTeren;
            return [0,1,2,3].map(bodyType=>{
                for(const flip of [true,false]){
                    const p={i:7,x:420,y:510,bodyType,flip,s:.4};
                    m.prepare(p);
                    const car=m.vehicle(p);
                    if(p.s!==1)throw Error('Změna délky podle mapy');
                    const point=(a,b)=>({x:p.x+(flip?-1:1)*m.metre*(a*car.c-b*car.s),y:p.y+m.metre*m.depth*(a*car.s+b*car.c)});
                    if(!m.occupies(p,point(car.length*.49,0))||m.occupies(p,point(0,car.width*.5+.35)))throw Error('Půdorys');
                    const roof=point(.15,.23);
                    if(!m.contains(p,roof.x,roof.y-car.height*m.lift*m.metre)||m.contains(p,p.x+120,p.y))throw Error('Střecha');
                    p.gone=true;
                    if(m.contains(p,p.x,p.y))throw Error('Neviditelná překážka');
                }
                const car=m.vehicle({i:7,bodyType});
                return [car.name,car.length,car.height];
            });
        }""")
        self.assertEqual(rows,[['Sedan',4.61,1.46],['Dodávka',5.05,2.37],['Kombi',4.84,1.89],['Pick-up',5.06,1.69]])

    def test_vrakoviste_a_uvolneni_poli(self):
        data = self.js("""()=>{
            state.world.currentLocation='junkyard';
            setupExplore3DCombatHook();
            ve2Start(WORLD_LOCATIONS.find(x=>x.id==='junkyard'));
            const E=window._explore3D,M=PPKraj.view(E).map,F=PPLes.scenery(E);
            const cars=F.targets.filter(o=>PPTeren.vehicle(o.p));
            const kinds=new Set(cars.map(o=>PPTeren.vehicle(o.p).name));
            const c=cars.find(o=>o.p.extra?.length);
            const cells=[c,...c.p.extra];
            const before=cells.every(q=>M.solid(q));
            F.breakAt(c,false);
            const dent=c.p.chipped&&cells.every(q=>M.solid(q));
            F.breakAt(c,true);
            return [kinds.size,before,!!dent,c.gone,cells.every(q=>!M.solid(q)),M.houses.every(h=>!M.solid(h.door))];
        }""")
        self.assertEqual(data,[4,True,True,True,True,True])
