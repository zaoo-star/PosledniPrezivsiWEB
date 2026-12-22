"""Odlišné profily mutací. Po kostry.py spusťte python3 tools/les/mutace.py.

Výrůstky vycházejí ze skutečného povrchu při první póze. Převedou se do
lokálního prostoru příslušného kloubu a za běhu sdílejí pohyb základní sítě.
"""
import base64
import gzip
import random
import re
import struct
import numpy as np
from scipy.spatial.transform import Rotation
from clovek import Mesh, assets, unit, xyz
from kostry import groups

# Tmavá báze, střed, špička, jas ve švech
palettes={
    'mraz':('2c444b','578c95','cde7de',22),
    'zar':('2b2223','833422','ed8838',56),
    'kost':('412826','7e6345','dfcfaa',0),
    'trn':('39282a','57433d','b19a70',0),
    'mor':('462124','726338','d3b860',8),
    'krev':('402028','6f3030','c58560',0),
    'krunyr':('1c1a21','473c43','99806b',0),
    'sul':('3a3936','746d5d','d0cbae',0),
}
species={
    'obr':'mraz zar kost trn mor krunyr',
    'chodec':'mor kost krev',
    'kralovna':'trn mor krunyr',
    'vlk':'trn',
    'bestie':'mor kost krev trn',
    'zaba':'mor trn',
    'medved':'kost trn',
    'krysa':'mor',
    'hydra':'trn mor',
    'pavouk':'krunyr',
    'jester':'trn',
    'cerv':'sul',
}
def source(k):
    group=next(g for g,names in groups.items() if k in names)
    own=assets/f'modely-tvor-{k}.js'
    s=(own if own.exists() else assets/f'modely-{group}.js').read_text()
    encoded=re.search(r"PPTela.add\('"+k+r"','([^']+)'",s)[1]
    buf=gzip.decompress(base64.b64decode(encoded))
    nv,_,nj,nf=struct.unpack_from('<HHHB',buf)
    rec=np.frombuffer(buf,dtype='u1',count=nv*16,offset=12+nj*nf*20).reshape(-1,16)
    bone=rec[:,6]
    pose=np.frombuffer(buf,dtype='<i2',count=nj*10,offset=12).reshape(nj,10)
    r=Rotation.from_quat(pose[:,3:7]).as_matrix()*pose[:,None,7:]/4096
    pos=pose[:,:3]/4096
    local=rec[:,:6].copy().view('<i2')/8192
    # Kód 9: tělo je uložené rovnou v klidové póze.
    pts=local.astype(float) if buf[10]==9 else np.einsum('ijk,ik->ij',r[bone],local)+pos[bone]
    return pts, bone, r, pos

def form(k,style):
    points,joint,rot,pos=source(k)
    m=Mesh('mut-'+k+'-'+style,0)
    rng=random.Random(m.name)
    base,middle,tip,shine=palettes[style]
    ivory=style in ('kost','trn','sul')
    skin=style in ('mor','krev')
    used=[]
    def grow(b,aim,length,radius,direction,aspect=1.):
        # Výběr uzlu pod trnem omezený na zvolený kloub zabraňuje plovoucím částem.
        direction=unit(np.array(direction,float))
        delta=points-np.array(aim)
        score=np.sum(delta*delta,axis=1)-.034*(delta@direction)
        score[joint!=b]=999
        point=points[score.argmin()]
        if any(np.linalg.norm(p-point)<radius*(.21 if k=='vlk' else .63) for p in used):return
        used.append(point)
        x=unit(np.cross(direction,xyz(.03,-1,.123)))
        y=unit(np.cross(direction,x))
        matrix=np.array([x,y,direction]).T
        r=radius*rng.uniform(.72,1.07)
        length*=rng.uniform(.58,1.19)
        if skin:
            length=min(length,r*1.52)
        if style=='krunyr':
            length=min(length,r*2.15)
            aspect*=1.22
        if style=='trn':
            r*=.58
        if k=='vlk':
            r*=.44
            length*=.89
            middle,tip='463a35','806b56'
        else:
            middle,tip=palettes[style][1:3]
        if skin:
            rings=[(-.78, .35),(-.04,1.08),(.30,.93),(.44,.82),(.52,.76),(.69,.75),(.77,.58),(.84,.24)]
            n=9
        elif style=='krunyr':
            rings=[(-.47,.66),(-.04,1),(.12,1.03),(.4,.96),(.48,.84),(.53,.87),(.58,.42)]
            n=8
        elif ivory:
            rings=[(-.53,.81),(0,1.16),(.12,1.05),(.19,.81),(.27,.93),(.5,.63),(.79,.33),(1,.032)]
            n=8
        else:
            rings=[(-.54,.8),(0,1),(.09,1.12),(.23,.72),(.61,.67),(.8,.56),(1,.055)]
            n=6
        # Kořen zasahuje pod kůži, následuje lem a světlý hrot s nestejnými hranami.
        rows=[(t*(length if t>0 else r),rx*r,rx*r*aspect,
               max(0,t)**2*r*.27,max(0,t)**2*length*(.23 if ivory else .09)) for t,rx in rings]
        start=len(m.v)
        m.loft(b,rows,base,n=n,rot=matrix,offset=point-direction*r*.24,fold=.185)
        for i in range(start,len(m.v)):
            tier=(i-start)//n
            col=base if tier<3 else tip if tier>=len(rows)-2 else middle
            variation=rng.uniform(.76,1.09)
            rgb=np.multiply(list(bytes.fromhex(col)),variation).clip(0,255)
            m.colors[i]=[*rgb,shine if tier>3 else 0]
    if k in ('obr','chodec','kralovna'):
        big=k=='obr'
        r=.064 if big else .045
        for sign,b in [(-1,3),(1,13 if k=='kralovna' else 9)]:
            if style=='krev' and sign==1:continue
            for i in range(7):
                t=i/6
                ratio=1-.49*t
                x=(.409 if big else .301)+.06*t
                z=1.23-.278*t
                d=(sign*(.7+t),-.41 if i%2 else .06,1.29-.91*t)
                grow(b,[sign*x,-.128+(i%2)*.066,z],(.092 if skin else .243)*ratio,r*ratio*.83,d,1.28)
            for i in range(5):
                if style in ('kost','trn') or rng.random()<.38:continue
                x=(.19 if big else .13)-.018*i
                grow(0,[sign*x,-.27,1.21-.071*i],.044 if skin else .068,r*.53,
                     [sign*.53,-1,.55-.18*i],1.3)
            for i in range(4):
                grow(0,[sign*.157,.106,1.36-.106*i],(.13 if skin else .23)-.016*i,
                     r*.92,[sign*.62,.6,1.1-.12*i],1.42)
            if style in ('kost','mraz','zar'):
                grow(1,[sign*.156,-.26,1.324 if big else 1.49],.191,r*.62,[sign*.61,.18,1],1.22)
    elif k=='cerv':
        for b in range(2,9):
            for sign in (-1,1):
                grow(b,pos[b]+xyz(sign*.34,-.14,.02),.23,.074,[sign,.33,.13],1.6)
    else:
        z={'zaba':.61,'medved':1.074,'krysa':.62,'pavouk':.88}.get(k,1.01)
        r={'medved':.081,'pavouk':.079,'krysa':.039,'zaba':.05}.get(k,.058)
        for i in range(9):
            t=i/8
            y=(-.345+.778*t) if k not in ('zaba','pavouk') else (-.124+.59*t)
            for side in (-1,1):
                x=side*r*(1.63 if i%2 else 2.67)
                amp=(1-.43*t)*(1.26 if k=='medved' else .89)
                size=r*amp
                length=size*(1.9 if skin else 4.33)
                if k=='vlk':
                    for c in (-1,0,1):
                        grow(0,[x+.032*c,y+.046*c,z-.09*t],length,size,
                             [side*.38,1.46,1-.34*t],1.65)
                else:
                    grow(0,[x,y,z-.16*t],length,size,[side*(.35 if i%2 else .73),.93,1-.34*t],1.32)
        if k not in ('hydra','pavouk','vlk'):
            for sign in (-1,1):
                for i in range(3):
                    grow(1,[sign*.204,-.62+i*.064,z*.9],r*(1.2 if skin else 1.89),r*.57,[sign,.56,.67],1.2)
    # Plošné normály ve světových souřadnicích, pak převod do prostoru kostry.
    pts=np.asarray(m.v);tri=np.asarray(m.f)
    normals=np.zeros_like(pts)
    face=np.cross(pts[tri[:,1]]-pts[tri[:,0]],pts[tri[:,2]]-pts[tri[:,0]])
    face/=np.linalg.norm(face,axis=1)[:,None]+1.e-10
    for i in range(3):np.add.at(normals,tri[:,i],face)
    buf=bytearray(struct.pack('<HHHBBBBxx',len(pts),len(tri),len(rot),1,255,255,255))
    # Kloubové matice se před vykreslením vždy přebírají od těla.
    buf+=struct.pack('<10h',0,0,0,0,0,0,32000,4096,4096,4096)*len(rot)
    for p,n,b,color in zip(pts,normals,m.joint,m.colors):
        v=np.linalg.solve(rot[b],p-pos[b])
        normal=unit(rot[b].T@n)
        buf+=struct.pack('<hhhBBbbbBBBBB',*np.rint(v*8192).astype(int),b,217,
                         *np.rint(normal*127).astype(int),int(color[3]),*map(int,color[:3]),36)
    buf+=tri.astype('<u2').tobytes()
    compressed=gzip.compress(buf,7,mtime=0)
    print(m.name,len(pts),len(tri),len(compressed))
    return "PPTela.add('"+m.name+"','"+base64.b64encode(compressed).decode()+"');\n"

if __name__=='__main__':
    # Bez parametru všechny druhy, jinak jen vyjmenované: mutace.py obr
    import sys
    pack=assets/'modely-mutace.js';text=pack.read_text()
    for k in sys.argv[1:] or species:
        for style in species[k].split():
            line=form(k,style)
            text,n=re.subn(r"PPTela\.add\('mut-"+k+'-'+style+r"','[^']+'\);\n",lambda _:line,text)
            if not n:text+=line
    pack.write_text(text)
