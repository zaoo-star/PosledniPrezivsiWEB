"""Směrové atlasy pro mobily bez WebGL 2. Běží po kostry.py, vyžaduje Chromium a Playwright."""
import base64
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode=True
from kostry import assets, groups
from obrazky import server

# Lidé mají tělo hrdiny, po clovek.py stačí: python3 tools/les/zaloha.py --lide
people='lapka stin vojak general hlidka kupec mechanik tulak zena postacka lecitel vedec hostinsky rosa technik'.split()


def bake(names):
    renderer=(assets/'tela.js').read_text().replace('const size=detail?768:512','const size=detail?256:512')
    renderer=renderer.replace('return {pair,lift};','return {pair:[step.key,0,0],lift:0};')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page=browser.new_page()
        page.route('**/tela.js*',lambda route:route.fulfill(content_type='application/javascript',body=renderer))
        page.route('**/postavy.js*',lambda route:route.fulfill(content_type='application/javascript',body=''))
        run,url=server()
        page.goto(url+'/rez/postavy.html')
        for i,name in enumerate(names):
            # Paměť modelů je omezená, nová stránka zaručí celý oděv najednou.
            if i and i%6==0:page.reload()
            data=page.evaluate("""async name=>{
                const kit=PPTvorove.outfit(name);
                const keys=kit?['role-'+kit.role,kit.mesh,'hlava'+kit.head,kit.head>1?kit.g==='z'?'hlava1':'hlava10':'hlava'+kit.head,'boty-'+kit.g,'ruce-'+kit.g]:[name];
                if(!(await Promise.all(keys.map(PPTela.request))).every(Boolean))throw Error(name);
                const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
                c.width=2560;c.height=640;
                const subject={};
                g.imageSmoothingQuality='high';
                // Všechny směry a pózy mají společnou kotvu a měřítko.
                for(let h=kit?75:78;h>52;h-=4){
                g.clearRect(0,0,c.width,c.height);
                for(let d=0;d<5;d++)for(let f=0;f<20;f++){
                    const key=kit&&f===17?21:kit&&f===18?20:f;
                    g.save();g.translate(f*128+64,d*128+94.72);

                    if(!PPTela.draw(g,subject,{name},d,{key},h,1000+100*(d*20+f),kit))throw Error(name);
                    g.restore();
                }
                const data=g.getImageData(0,0,c.width,c.height).data;
                let edge=false;
                for(let i=3;i<data.length;i+=4)if(data[i]>48){
                    const x=(i>>2)%128,y=Math.floor(i/10240)%128;
                    if(x===0||x===127||y===0||y===127){edge=true;break;}
                }
                if(!edge)return h+'|'+c.toDataURL('image/webp',.885);
                }
                throw Error('Přesah '+name);
            }""",name)
            size,data=data.split('|',1)
            buf=base64.b64decode(data.split(',')[1])
            assert buf[8:12]==b'WEBP' and len(buf)>40000
            (assets/f'les-tvor-{name}.webp').write_bytes(buf)
            print(name,len(buf),'výška',size,flush=True)
        browser.close()
        run.shutdown()


if __name__=='__main__':
    bake(people if '--lide' in sys.argv else sys.argv[1:] or [n for names in groups.values() for n in names])
