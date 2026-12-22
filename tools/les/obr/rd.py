import re,base64,gzip,struct,numpy as np
from pathlib import Path
A=str(Path(__file__).resolve().parents[3]/'hra'/'rez')+'/'
def load(group,name,root=A):
    import os; own=root+f'modely-tvor-{name}.js'; s=open(own if os.path.exists(own) else root+f'modely-{group}.js').read(); b=re.search(r"PPTela\.add\('"+name+r"','([^']+)'",s).group(1); return gzip.decompress(base64.b64decode(b))
def parse(raw):
    nv,nt,nb,nf,hand,skull,trunk,tex=struct.unpack('<HHHBBBBB',raw[:11]); po=np.frombuffer(raw,'<i2',nf*nb*10,12).reshape(nf,nb,10).astype(float); off=12+nf*nb*20
    dt=np.dtype([('p','<i2',3),('b','u1'),('ao','u1'),('n','i1',3),('e','u1'),('c','u1',3),('m','u1')]); v=np.frombuffer(raw,dt,nv,off); t=np.frombuffer(raw,'<u2',nt*3,off+nv*16).reshape(nt,3)
    return dict(nv=nv,nt=nt,nb=nb,nf=nf,hdr=(hand,skull,trunk,tex),pose=po,v=v,t=t)
def mats(p):
    out=np.zeros((len(p),4,4)); q=p[:,3:7]/32000; q=q/np.linalg.norm(q,axis=1,keepdims=True); x,y,z,w=q.T; s=p[:,7:10]/4096
    R=np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],1).reshape(-1,3,3)
    out[:,:3,:3]=R*s[:,None,:]; out[:,:3,3]=p[:,:3]/4096; out[:,3,3]=1; return out
