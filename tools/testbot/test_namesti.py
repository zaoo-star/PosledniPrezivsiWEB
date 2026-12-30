"""Dva izolované klienty a události kompatibilní s rozhraním Firebase. Bez sítě a účtu."""
import os
from pathlib import Path
import unittest
from playwright.sync_api import sync_playwright

HRA = Path(__file__).resolve().parents[2] / "hra"
MOCK = """name => {
    Object.assign(state.char,{gender:'male',classId:'survivor',name,hp:100});
    Object.assign(state,{activeTab:'map',confirmed:true,starterToolChosen:true});
    Object.assign(state.world,{currentLocation:'bucovice',traveling:false});
    state.guide={enabled:false,done:{}};state.time.hours=13;
    closeModal();
    const draw=PPMestoArt.draw;
    PPMestoArt.draw=(m,t)=>{if(m?.root)window.town=m;return draw(m,t)};
    window.tags=[];
    const write=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(this.canvas===window.town?.canvas&&this.fillStyle==='#8fd4ff')tags.push(text);
        return write.call(this,text,...args);
    };
    window.listen=new Map();window.writes=[];window.exit=[];window.connected=true;
    let count=0;
    window.fire=(evt,data,key='other')=>{
        const cb=listen.get(evt);if(cb)cb({key,val:()=>data});
    };
    // Opožděný start skutečné databáze by na napodobenině spadl a vypnul online režim.
    firebaseConfig.apiKey='TVUJ_API_KEY';
    window.firebase={database:{ServerValue:{get TIMESTAMP(){return Date.now()}}}};
    function ref(path){
        return {
            key:path.split('/').pop(),
            push(){return ref(path+'/'+name+'-'+(++count))},
            orderByKey(){return this},limitToLast(n){return this},
            on(event,fn,err){
                if(!path.startsWith('.info/')&&!path.startsWith('presence/bucovice-walk-v2/'))return;
                listen.set(path.startsWith('.info')?path:event,fn);
                if(path.startsWith('.info'))fire(path,path.endsWith('connected')?connected:0);
            },
            off(event,fn){for(const [k,v] of listen)if(v===fn)listen.delete(k)},
            onDisconnect(){return {remove:async()=>{exit.push(path)},cancel:async()=>{}}},
            once:async()=>({val:()=>null,exists:()=>false,forEach(){}}),
            async set(data){if(window.deny)throw Error('offline');writes.push({key:this.key,data})},
            async remove(){writes.push({key:this.key,data:null})}
        };
    }
    PPMesto.open();
    window.sign=()=>{multiplayerEnabled=true;currentUser={displayName:name,isAnonymous:false};firebaseDB={ref}};
    window.cmd=key=>{const b=document.querySelector('#ppCity [data-cmd="'+key+'"]');if(!b)throw Error(key);b.click()};
    window.join=()=>{sign();cmd('hraci');cmd('pripojit')};
}"""


class Namesti(unittest.TestCase):
    def test_navsteva(self):
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
                args=['--disable-gpu','--disable-software-rasterizer'])
            errors=[]
            def new(name,width,lang):
                p=b.new_page(offline=True,service_workers='block',has_touch=True,is_mobile=True,
                    viewport={'width':width,'height':750},locale='cs-CZ')
                p.route('https://**',lambda r:r.abort())
                p.route('http://**',lambda r:r.abort())
                p.route_web_socket('**/*',lambda ws:ws.close())
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.goto((HRA/'index.html').as_uri()+'?lang='+lang,timeout=60000,wait_until='domcontentloaded')
                p.evaluate(MOCK,name)
                p.wait_for_function("!!window.town",timeout=30000)
                self.assertEqual(p.evaluate("writes.length"),0)
                p.evaluate("cmd('hraci')")
                self.assertFalse(p.evaluate("!!document.querySelector('[data-cmd=pripojit]')"))
                p.evaluate("cmd('zavrit');join()")
                p.wait_for_function("writes.length===1 && listen.has('child_added')")
                self.assertEqual(p.evaluate("exit.length"),1)
                self.assertTrue(p.evaluate("town.root.scrollWidth===town.root.clientWidth"))
                return p
            a=new('Anna',320,'cs')
            d=new('David',390,'en')
            self.assertTrue(d.evaluate("town.panel.textContent.includes('Players in town')"))
            def relay(source,target,event='child_added'):
                snap=source.evaluate("writes.at(-1)")
                target.evaluate("([s,e])=>fire(e,s.data,s.key)",[snap,event])
                return snap
            relay(a,d); relay(d,a)
            for p,name in ((a,'David'),(d,'Anna')):
                # Při pádu ukaž, zda hráč ztratil spojení, nebo odmítl starou zprávu.
                stav=[q.evaluate("""()=>({tlacitko:document.querySelector('#ppCity [data-cmd=hraci]')?.textContent,
                    hoste:town.guests.length,poslouchá:[...listen.keys()],odchody:exit.length,skryto:document.hidden,
                    jmeno:[multiplayerEnabled,currentUser?.displayName,getPlayerName()],
                    zapisy:writes.map(w=>[w.key,w.data&&Date.now()-w.data.at,w.data?.i,w.data?.j])})""") for q in (a,d)]
                self.assertEqual(p.evaluate("town.guests.map(p=>p.name)"),[name],stav)
                self.assertEqual(p.evaluate("town.people.length"),15)
                self.assertFalse(p.evaluate("town.targets.some(t=>t.p.guest)"))
            d.wait_for_function("tags.includes('Anna')")
            d.evaluate("cmd('ukaz')")
            self.assertFalse(d.evaluate('town.follow'))
            d.evaluate("cmd('stred')")
            a.evaluate("cmd('pozdrav')")
            relay(a,d,'child_changed')
            d.wait_for_function('town.guests[0].waving')
            d.wait_for_function("tags.includes('Anna · Hi!')")
            a.evaluate("""()=>{cmd('mapa');document.querySelector('#ppCity [data-go=pivo]').click()}""")
            a.wait_for_function('town.hero.to!==null')
            self.assertGreater(a.evaluate('town.hero.duration'),680)
            a.wait_for_function("writes.some(w=>w.data.i!==20||w.data.j!==16)")
            move=relay(a,d,'child_changed')
            d.wait_for_function('town.guests[0].frame>0')
            self.assertEqual(d.evaluate('town.guests[0].cell.i'),move['data']['i'])
            d.evaluate("""()=>{for(const x of [{i:99},{at:Date.now()-19000},{dir:-1},{name:2}]){
                fire('child_added',{name:'X',at:Date.now(),i:20,j:16,dir:0,...x},'bad')}
                fire('child_added',{name:'<img onerror=123>',at:Date.now(),i:20,j:16,dir:0},'strange');
                cmd('hraci')}""")
            self.assertEqual(d.evaluate('town.guests.length'),2)
            self.assertEqual(d.locator('.bc-guests img').count(),0)
            d.evaluate("fire('child_removed',null,'strange');fire('.info/connected',false)")
            self.assertEqual(d.evaluate('town.guests.length'),0)
            d.evaluate("fire('.info/connected',true)")
            d.wait_for_function('exit.length===2 && listen.has("child_added")')
            relay(a,d)
            a.evaluate("PPMesto.close()")
            self.assertIsNone(relay(a,d,'child_removed')['data'])
            self.assertEqual(d.evaluate('town.guests.length'),0)
            self.assertEqual(a.evaluate('[...listen.keys()]'),[])
            d.evaluate("cmd('odpojit');window.deny=true;cmd('pripojit')")
            d.wait_for_function("town.panel.textContent.includes('Could not connect')")
            self.assertEqual(d.evaluate('[...listen.keys()]'),[])
            d.evaluate("PPMesto.close()")
            self.assertEqual(errors,[])
            b.close()

if __name__=='__main__': unittest.main()
