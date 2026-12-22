"""Portréty nepřátel do horní lišty z herních 3D modelů: python3 tools/les/portrety.py [druh ...]
Barva i mutace se berou z PPTvorove, takže portrét odpovídá postavě na bojišti."""
import base64
import io
import os
from pathlib import Path
import sys
from PIL import Image
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode=True
from obrazky import server
sys.stdout.reconfigure(line_buffering=True)

out=Path(__file__).resolve().parents[2]/'hra/img/vypravy'
# druh: (směr, póza)
views=dict(mutant=(1,'{guard:true}'),experiment=(7,'{guard:true}'),mutant_brute=(1,'{attack:.2}'),zombie_hulk=(7,'{guard:true}'),
    mutant_behemoth=(1,'{guard:true}'),mutant_giant=(7,'{attack:.2}'),giant_mutant=(0,'{guard:true}'),ice_mutant=(1,'{guard:true}'),
    fire_mutant=(7,'{guard:true}'),electric_mutant=(1,'{attack:.2}'),
    zombie=(1,'{guard:true}'),feral=(7,'{walk:.3}'),ghoul=(1,'{walk:.6}'),toxic_zombie=(7,'{guard:true}'),glowing_ghoul=(1,'{guard:true}'),
    robot=(1,'{guard:true}'),glowing_one=(0,'{guard:true}'),ghost=(1,'{guard:true}'))


def render(names):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page()
        page.route('**/postavy.js*',lambda route:route.fulfill(content_type='application/javascript',body=''))
        run,url=server()
        page.goto(url+'/rez/postavy.html')
        for name in names:
            turn,pose=views[name]
            data=page.evaluate("""async([id,dir,pose])=>{
                const m=PPTvorove.unit({enemyId:id,id});
                for(const k of [m.name,m.growth])if(k&&!await PPTela.request(k))throw Error(k);
                await new Promise(r=>setTimeout(r,1200));
                const c=document.createElement('canvas');c.width=c.height=1000;
                const g=c.getContext('2d'),who={},step={studio:true,large:true,...eval('('+pose+')')};
                g.translate(500,880);
                for(let i=0;i<4;i++){
                    g.clearRect(-500,-880,1000,1000);
                    if(!PPTela.draw(g,who,{...m,scale:1},dir,step,800,9000+i*500))throw Error('kresba '+id);
                }
                return [c.toDataURL('image/png'),m.effect,m.growth||''];
            }""",[name,turn,pose])
            im=Image.open(io.BytesIO(base64.b64decode(data[0].split(',')[1])))
            box=im.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox()
            im=im.crop(box);side=round(max(im.size)*1.03)
            if data[1]=='duch':im.putalpha(im.getchannel('A').point(lambda a:round(a*.74)))
            card=Image.new('RGBA',(side,side));card.paste(im,((side-im.width)//2,side-im.height-round(side*.01)))
            path=out/f'enemy_{name}.webp'
            card.resize((248,248),Image.LANCZOS).save(path,quality=84,method=6)
            print(name,box,data[1:],path.stat().st_size)
        browser.close()


if __name__=='__main__':
    render(sys.argv[1:] or list(views))
