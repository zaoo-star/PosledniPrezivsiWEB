"PNG z Blenderu -> webp pro hru; vyhladí okraj stínů, doplní souřadnice"
import json,glob,os,re,sys
import numpy as np
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); src=H+'/vystup/'; R=H+'/../../hra/rez/'; os.makedirs(R+'mesto',exist_ok=True); sys.path.insert(0,H)
from dily import VSE
lines=[]; tot=0
for k,f in VSE.items():
    if not os.path.exists(src+k+'.json') or not os.path.exists(src+k+'-noc.png'): print('chybí',k); continue
    m=json.load(open(src+k+'.json')); a=np.array(Image.open(src+k+'.png')).astype(np.float32); h,w=a.shape[:2]
    x=np.minimum(np.arange(w),w-1-np.arange(w)); y=h-1-np.arange(h); e=np.clip(x/(w*.11),0,1)[None]*np.clip(y/(h*.05),0,1)[:,None]
    al=a[...,3]/255; sh=(al<.97)&(a[...,:3].max(-1)<40); al=np.where(sh,al*e*.8,al*np.clip(np.minimum(x[None],y[:,None])/3.,0,1)); 
    c=a[...,:3]/255; lum=c.mean(-1,keepdims=True); c=np.clip(lum+(c-lum)*.9,0,1)**1.06*np.array([.98,.95,.9]); o=np.dstack([c*255,al*255]).astype(np.uint8)
    Image.fromarray(o).save(R+f'mesto/{k}.webp',quality=82,method=6,alpha_quality=80)
    n=Image.open(src+k+'-noc.png').convert('RGB'); lit=np.array(n).max()>30
    if lit: n.resize((w//2,h//2),Image.LANCZOS).save(R+f'mesto/{k}-noc.webp',quality=74,method=6)
    D=f()[0]; lines.append(f"        '{k}':[{w},{h},{m['fx']},{m['fy']},{m['m']},{D.w:g},{D.d:g},{int(lit)}],"); tot+=sum(os.path.getsize(q) for q in glob.glob(R+f'mesto/{k}*.webp') if re.fullmatch(k+r'(-noc)?\.webp',os.path.basename(q)))
p=R+'trosky-mesta.js'; s=open(p).read(); s=re.sub(r"(// Začátek souřadnic\n)[\s\S]*?(        // Konec souřadnic)",lambda q:q[1]+'\n'.join(lines)+'\n'+q[2],s); open(p,'w').write(s); print(len(lines),'domů',tot//1024,'KB')
