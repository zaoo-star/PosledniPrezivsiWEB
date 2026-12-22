"""Obrázkové vrstvy hrdiny pro mobily, které nestíhají 3D. Běží po clovek.py.
Kreslí je stejný program jako ve hře, takže oděv, kroky i úchop odpovídají modelu.
python3 tools/les/obrazky.py  (vyžaduje Chromium a Playwright)
"""
import base64
import functools
import http.server
import json
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode=True

folder=Path(__file__).resolve().parent
hra=folder.parents[1]/'hra'
assets=hra/'rez'
BAKE='''
    // Jediný díl v zadané póze. Tělo může jen zakrývat, samo se pak nekreslí.
    function bake(g,{body,over,show},d,key,h){
        const px=512,yaw=angle(d),c=Math.cos(yaw),s=Math.sin(yaw);
        const base=get(body),parts=over.map(get);
        if(!init()||!base||!parts.every(Boolean))throw Error('Chybí '+[body,...over]);
        if(canvas.width!==px)canvas.width=canvas.height=px;
        gl.viewport(0,0,px,px);gl.disable(gl.SCISSOR_TEST);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(uniform.studio,0);gl.uniform2f(uniform.lens,span*.5,cy);
        gl.uniform4f(uniform.view,c,s,0,0);gl.uniform3f(uniform.lids,0,0,0);
        matrices(base,[key,0,0],{},{});
        gl.colorMask(show,show,show,show);part(base,null,0);gl.colorMask(true,true,true,true);
        for(const m of parts){
            if(m.count===1)m.mat.set(base.mat.subarray(base.head*16,base.head*16+16));
            else matrices(m,[key,0,0],{},{});
            part(m,null,0);
        }
        const w=h*2.06;
        g.drawImage(canvas,0,canvas.height-px,px,px,-w/2,-w*(.5+cy/span),w,w);
        const at=(b,y,z)=>{
            const m=base.mat,o=b*16,p=i=>m[o+12+i]-m[o+4+i]*y-m[o+8+i]*z;
            const u=p(0)*c-p(1)*s,v=p(0)*s+p(1)*c;
            return [w/span*u,-w/span*(v*tilt+p(2)*up),v*up-p(2)*tilt];
        };
        return {head:at(base.head,0,0),hand:at(base.hand,.04,.302),trunk:at(base.trunk,0,0)};
    }
'''

def server():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
    run=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(hra)))
    threading.Thread(target=run.serve_forever,daemon=True).start()
    return run,f'http://127.0.0.1:{run.server_address[1]}'

def main():
    source=(assets/'tela.js').read_text()
    end='    return {add,draw,request,'
    assert source.count(end)==1
    source=source.replace(end,BAKE+'    return {bake,add,draw,request,')
    run,url=server()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page=browser.new_page()
        page.route('**/tela.js*',lambda r:r.fulfill(content_type='application/javascript',body=source))
        page.route('**/pec.html',lambda r:r.fulfill(content_type='text/html',body='<script src="rez/tela.js"></script>'))
        page.goto(url+'/pec.html')
        page.evaluate('''()=>{
            window.sheet=async(parts,cols,rows,cell,q)=>{
                for(const id of new Set(parts.flatMap(p=>[p.body,...p.over])))if(!await PPTela.request(id))throw Error(id);
                const c=document.createElement('canvas');c.width=cols*112;c.height=rows*136;
                const g=c.getContext('2d'),points=[];g.imageSmoothingQuality='high';
                for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
                    const [d,key,part]=cell==='pose'?[y,x,parts[0]]:[x,0,parts[y]];
                    g.save();g.beginPath();g.rect(x*112,y*136,112,136);g.clip();g.translate(x*112+56,y*136+120);
                    points.push(PPTela.bake(g,part,d,key,106));g.restore();
                }
                return [c.toDataURL('image/webp',q),points];
            };
        }''')
        def write(name,parts,cols,rows,cell,q=.86):
            data,points=page.evaluate('a=>sheet(...a)',[parts,cols,rows,cell,q])
            buf=base64.b64decode(data.split(',')[1])
            assert buf[8:12]==b'WEBP'
            (assets/f'les-{name}.webp').write_bytes(buf)
            print(name,len(buf),flush=True)
            return points
        steps={}
        for g in 'mz':
            for cut in 'kosile kuze vesta plat oblek'.split():
                body=f'{cut}-{g}'
                points=write(body,[dict(body=body,over=[],show=True)],23,8,'pose')
                if cut=='kosile':
                    steps[g]=[[round(56+p['head'][0],1),round(120+p['head'][1],1),
                        round(56+p['hand'][0],1),round(120+p['hand'][1],1),int(p['hand'][2]>p['trunk'][2])] for p in points]
            for extra in ('boty','ruce'):
                write(f'{extra}-{g}',[dict(body=f'kosile-{g}',over=[f'{extra}-{g}'],show=False)],23,8,'pose')
        heads=[]
        for k in range(10):
            g='z' if k in (1,3) else 'm'
            face=['hlava1' if g=='z' else 'hlava10'] if k>1 else []
            heads.append(dict(body=f'kosile-{g}',over=face+[f'hlava{k}'],show=False))
        write('hlavy',heads,8,10,'head',.9)
        # Dlaň obyvatel v buňkách 128 × 128, kotva a měřítko jako v zaloha.py.
        palms=page.evaluate('''()=>{
            const g=document.createElement('canvas').getContext('2d'),out=[];
            for(let d=0;d<5;d++)for(let f=0;f<20;f++){
                const p=PPTela.bake(g,{body:'kosile-m',over:[],show:true},d,f===17?21:f===18?20:f,75);
                out.push([+(64+p.hand[0]).toFixed(1),+(94.72+p.hand[1]).toFixed(1),+(p.hand[2]>p.trunk[2])]);
            }
            return out;
        }''')
        browser.close()
    run.shutdown()
    (assets/'dlane.js').write_text('// Průmět dlaně v jednotlivých pózách z nástroje obrazky.py.\nwindow.PPDlane='+json.dumps(palms,separators=(',',':'))+';\n')
    (assets/'kroky.js').write_text('// Průmět hlavy a ruky ve snímcích z nástroje obrazky.py\nwindow.PPKroky='+json.dumps(steps,separators=(',',':'))+';\n')

if __name__=='__main__':main()
