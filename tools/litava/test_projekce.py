"""Všechny pevné pohledy musí fungovat i na telefonu bez dalšího WebGL."""
import os
import unittest
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

REZ = Path(__file__).resolve().parents[2] / 'hra' / 'rez'


class Projekce(unittest.TestCase):
    def setUp(self):
        pw = sync_playwright().start()
        self.addCleanup(pw.stop)
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
        self.addCleanup(browser.close)
        self.page = p = browser.new_page(offline=True, viewport={'width': 390, 'height': 844})
        self.requests = []
        self.blocked = set()

        def serve(route):
            key = urlparse(route.request.url).path[1:]
            if not key:
                return route.fulfill(content_type='text/html', body="""
                    <canvas width="640" height="640"></canvas>
                    <script src="teren.js"></script><script src="litava-modely.js"></script>""")
            self.requests.append(key)
            if key in self.blocked:
                return route.abort()
            route.fulfill(path=REZ / key)

        p.route('https://hra.test/**', serve)
        p.goto('https://hra.test/')
        p.evaluate("""()=>{
            window.state={time:{hours:12},weather:{current:'clear'}};
            window.g=document.querySelector('canvas').getContext('2d',{willReadFrequently:true});
            g.translate(320,400);
            window.model=PPLitavaModely;
            window.draw=async fn=>{
                g.clearRect(-320,-400,640,640);
                if(!fn()){
                    for(let i=0;i<200&&model.stats().pending;i++)await new Promise(r=>setTimeout(r,5));
                    if(!fn())throw Error('Chybí pohled '+fn);
                }
                const data=g.getImageData(0,0,640,640).data;
                let coverage=0;
                for(let i=3;i<data.length;i+=4)if(data[i]>64)coverage++;
                if(coverage<600)throw Error('Prázdný pohled');
                if(model.stats().bytes>16*1024*1024)throw Error('Překročen limit paměti');
            };
        }""")

    def test_svetlo_a_poskozeni(self):
        self.page.evaluate("""async()=>{
            for(const phase of [0,-.9,1]){
                state.time.hours=phase===1?21:10;
                state.weather.current=phase?'rain':'clear';
                for(const name of ['market','hotel','infirmary','tavern','workshop']){
                    await draw(()=>model.shop(g,name,0,0,220,phase,true,!!phase,13));
                }
                for(let i=0;i<5;i++)for(const size of [1,1.44]){
                    const house={size,model:{model:i,walls:Array.from({length:4},()=>({level:0}))}};
                    await draw(()=>model.front(g,house));
                    house.model.walls[0].level=1;
                    if(model.front(g,house))throw Error('Poškozené stěny vyžadují samostatné vrstvy');
                }
                for(let i=0;i<4;i++)for(const chipped of [true,false]){
                    const car={x:0,y:0,i:7,bodyType:i,chipped};
                    await draw(()=>model.car(g,car,PPTeren.vehicle(car)));
                }
            }
        }""")
        self.assertNotIn('litava/bloky.js', self.requests)
        self.assertEqual(len([s for s in self.requests if s.endswith('.webp')]), 69)
        self.assertFalse(self.page.evaluate('model.stats().failed'))

    def test_jeden_obchod_a_vypadek_site(self):
        self.blocked.add('litava/shotel-den.webp')
        self.page.evaluate("""async()=>{
            for(let i=0;i<20;i++)model.shop(g,'hotel',0,0,220);
            await draw(()=>model.shop(g,'market',0,0,220));
            for(let i=0;i<20;i++)if(model.shop(g,'hotel',0,0,220))throw Error('Chybí náhrada');
        }""")
        self.assertEqual(self.requests.count('litava/shotel-den.webp'), 1)
        self.assertEqual(self.requests.count('litava/smarket-den.webp'), 1)
        self.assertEqual(self.page.evaluate('model.stats().cached'), 1)


if __name__ == '__main__':
    unittest.main()
