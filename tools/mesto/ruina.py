"Stavebnice ruin: zdi z drobných kostek s rozbitými hranami, krovy, tašky, suť, porost. Kamera 2:1 jako mapa města."
import bpy,sys,os,random,time,math
import numpy as np
from math import sin,cos,pi,radians
from mathutils import Vector
R=.1
rs=np.random.RandomState(7); G=rs.rand(4,32,32,32).astype(np.float32)
def nz(p,f=1.,k=0):
    from scipy.ndimage import map_coordinates
    return map_coordinates(G[k%4],(np.asarray(p,np.float32)*f+13.7*k).T,order=1,mode='grid-wrap')
def hx(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))
class Bag:
    "dávka mnohoúhelníků jednoho materiálu s barvou na plošku"
    def __init__(s): s.v=[];s.f=[];s.c=[];s.n=0
    def add(s,V,F,col):
        s.v.append(np.asarray(V,np.float32)); s.f.append(np.asarray(F,np.int32)+s.n); s.n+=len(V)
        s.c.append(np.broadcast_to(np.asarray(col,np.float32),(len(F),3)) if np.ndim(col)==1 else np.asarray(col,np.float32))
BF=np.array([(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
BV=np.array([(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)],float)*.5
def rot(rx=0,ry=0,rz=0):
    cx,sx,cy,sy,cz,sz=cos(rx),sin(rx),cos(ry),sin(ry),cos(rz),sin(rz)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
class Dum:
    def __init__(s,w,d,h,seed=1):
        "w podél x (levá viditelná stěna je x=w), d podél y (pravá viditelná je y=d)"
        s.w,s.d,s.h=w,d,h; s.pad=1.2; s.r=random.Random(seed); s.seed=seed
        s.n=tuple(int(round((q+2*s.pad)/R)) for q in(w,d))+(int(h/R)+14,); s.o=np.zeros(s.n,np.uint8); s.bags={}; s.lights=[]
        i=np.indices(s.n).reshape(3,-1).T.astype(np.float32); s.P=((i+.5)*R-np.array([s.pad,s.pad,0],np.float32))
    def ix(s,a,ax): return int(round((a+(s.pad if ax<2 else 0))/R))
    def fill(s,x0,x1,y0,y1,z0,z1,m):
        s.o[max(0,s.ix(x0,0)):s.ix(x1,0),max(0,s.ix(y0,1)):s.ix(y1,1),max(0,s.ix(z0,2)):s.ix(z1,2)]=m
    def bag(s,m): return s.bags.setdefault(m,Bag())
    def box(s,c,size,m,col=(1,1,1),r=(0,0,0),j=0):
        V=BV*np.array(size); 
        if j: V=V*(1+np.array([[s.r.uniform(-j,j) for _ in range(3)] for _ in range(8)]))
        s.bag(m).add(V@rot(*r).T+np.array(c),BF,col)
    def beam(s,a,b,t,m,col=(1,1,1),t2=None):
        a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); z=(b-a)/L; u=np.cross(z,(0,0,1) if abs(z[2])<.95 else (1,0,0)); u/=np.linalg.norm(u); v=np.cross(z,u)
        s.bag(m).add((BV*np.array([t,t2 or t,L]))@np.stack([u,v,z])+(a+b)/2,BF[:, ::1],col)
    def cyl(s,a,b,r0,r1,m,col=(1,1,1),n=10):
        a,b=np.array(a,float),np.array(b,float); z=(b-a)/np.linalg.norm(b-a); u=np.cross(z,(0,0,1) if abs(z[2])<.95 else (1,0,0)); u/=np.linalg.norm(u); v=np.cross(z,u)
        t=np.linspace(0,2*pi,n,endpoint=False); c=np.outer(np.cos(t),u)+np.outer(np.sin(t),v); V=np.vstack([a+c*r0,b+c*r1])
        F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]; s.bag(m).add(V,F,col); 
        for q in(0,1): V2=np.vstack([(a,b)[q][None],(a,b)[q]+c*(r0,r1)[q]]); s.bag(m).add(V2,[(0,1+i,1+(i+1)%n,1+(i+1)%n) for i in range(0,n)],col)
    # --- hrubá stavba
    def walls(s,z0,z1,t=.3,m=1,x0=0,x1=None,y0=0,y1=None):
        x1=s.w if x1 is None else x1; y1=s.d if y1 is None else y1
        s.fill(x0,x0+t,y0,y1,z0,z1,m); s.fill(x1-t,x1,y0,y1,z0,z1,m); s.fill(x0,x1,y0,y0+t,z0,z1,m); s.fill(x0,x1,y1-t,y1,z0,z1,m)
    def slab(s,z,t=.2,m=2,x0=.1,x1=None,y0=.1,y1=None): s.fill(x0,(s.w if x1 is None else x1)-.1,y0,(s.d if y1 is None else y1)-.1,z,z+t,m)
    def hole(s,face,u,z,w,h,kind='',t=.45,arch=False,at=None):
        "okno nebo dveře; face L je levá viditelná stěna (x=w), P pravá (y=d), at posune rovinu zdi"
        W=(s.w if face=='L' else s.d) if at is None else at
        if face=='L': s.fill(W-t,W+.2,u-w/2,u+w/2,z,z+h,0)
        else: s.fill(u-w/2,u+w/2,W-t,W+.2,z,z+h,0)
        if arch:
            p=s.P; uu=p[:,1] if face=='L' else p[:,0]; dd=p[:,0] if face=='L' else p[:,1]
            q=(dd>W-t)&(dd<W+.2)&((uu-u)**2+(p[:,2]-z-h)**2<(w/2)**2)&(p[:,2]>z+h-.01); s.o.reshape(-1)[q]=0
        T=lambda a,b,c:(W+c,a,b) if face=='L' else (a,W+c,b)
        S=lambda a,b,c:(c,a,b) if face=='L' else (a,c,b)
        def solid(uu,zz):
            c=(W-.15,uu,zz) if face=='L' else (uu,W-.15,zz); i=[s.ix(c[k],k) for k in range(3)]
            try: return s.o[tuple(i)]>0
            except IndexError: return False
        if sum(solid(u+q*(w/2+.12),z+h*k) for q in(-1,1) for k in(.15,.85))<3 or not solid(u,max(.05,z-.12)) and z>.3: kind=''
        fr=s.r.choice([(.62,.56,.46),(.42,.36,.28),(.75,.72,.66)])
        if kind and kind!='d':
            s.box(T(u,z-.05,.06),S(w+.24,.1,.24),'beton',(.8,.77,.7)) # parapet
        if kind in('o','s','p'): # rám, jen někdy celý
            for q in(-1,1): s.box(T(u+q*(w/2-.04),z+h/2,-.16),S(.08,h,.08),'drevo',fr)
            s.box(T(u,z+h-.04,-.16),S(w,.08,.08),'drevo',fr); s.box(T(u,z+.04,-.16),S(w,.08,.08),'drevo',fr)
            if s.r.random()<.75: s.box(T(u,z+h/2,-.16),S(.06,h,.06),'drevo',fr)
            if s.r.random()<.6: s.box(T(u,z+h*.62,-.16),S(w,.06,.06),'drevo',fr)
        if kind=='o': # rozbité sklo
            for _ in range(3):
                a=s.r.uniform(-.4,.4)*w; b=s.r.choice([.1,.9]); k=.3 if b<.5 else -.3
                V=[T(u+a-.16,z+b*h,-.17),T(u+a+.18,z+b*h,-.17),T(u+a+.05,z+b*h+k*s.r.uniform(.5,1.2),-.17)]; s.bag('sklo').add(V,[(0,1,2,2)],(1,1,1))
        if kind=='s': # svítí
            V=[T(u-w/2,z,-.24),T(u+w/2,z,-.24),T(u+w/2,z+h,-.24),T(u-w/2,z+h,-.24)]; s.bag('okno').add(V,[(0,1,2,3)],(1,1,1)); s.lights.append((T(u,z+h*.45,.5),9*w*h))
            if s.r.random()<.6: s.box(T(u+w*.22*s.r.choice([-1,1]),z+h*.5,-.2),S(w*.42,h*.96,.03),'latka',s.r.choice([(.5,.2,.12),(.35,.36,.25),(.55,.47,.33)]))
        if kind=='p': # prkna
            for i in range(s.r.randint(2,4)): s.box(T(u+s.r.uniform(-.05,.05),z+h*(.15+.24*i),.04),S(w*s.r.uniform(1.05,1.35),.2,.05),'drevo',s.wood(),r=((s.r.uniform(-.22,.22),0,0) if face=='L' else (0,s.r.uniform(-.22,.22),0)))
        if kind=='k': s.box(T(u,z+h/2,.03),S(w*1.15,h*1.1,.05),'plech',s.rust())
        if kind=='d': # dveře
            s.box(T(u+w*.1,z+h/2,-.2),S(w*.95,h,.07),'drevo',s.r.choice([(.35,.24,.16),(.25,.3,.26),(.4,.33,.24)]))
        return T
    def wood(s): k=s.r.uniform(.55,1.15); return (.52*k,.42*k,.31*k)
    def rust(s): return s.r.choice([(.55,.3,.17),(.45,.42,.38),(.38,.43,.42),(.6,.38,.22),(.33,.3,.28)])
    # --- zkáza
    def blast(s,c,rad,rough=.5,sq=(1,1,1)):
        "koule zničení s cihlově hrubým okrajem"
        p=s.P; d=np.linalg.norm((p-np.array(c,np.float32))/np.array(sq,np.float32),axis=1)
        m=d<rad*1.7; q=np.floor(p[m]*np.array([3.3,3.3,5]))/np.array([3.3,3.3,5]); k=d[m]+rough*rad*(1.1*(nz(q,.75,1)-.5)+.7*(nz(q,2.1,2)-.5)); f=s.o.reshape(-1); i=np.flatnonzero(m); f[i[k<rad]]=0
    def top(s,fn,rough=1.):
        "ukousne vršek: fn(x,y) vrací výšku, co zůstala"
        p=s.P; q=np.floor(p*np.array([3.3,3.3,5]))/np.array([3.3,3.3,5]); H=fn(p[:,0],p[:,1])+rough*(1.6*(nz(q,.6,0)-.5)+.8*(nz(q,1.9,3)-.5)); s.o.reshape(-1)[p[:,2]>H]=0
    def drop(s,keep=.35):
        "odstraní kousky, které po zkáze visí ve vzduchu"
        from scipy.ndimage import label
        L,n=label(s.o>0); 
        if n<2: return
        ok=np.unique(L[:,:,:2]); s.o[~np.isin(L,ok)]=0
    def rebar(s,n=40):
        "dráty trčící z rozlomených stropů"
        c=(s.o==2); e=c[:-1,:,:]&~c[1:,:,:]&(s.o[1:,:,:]==0); i=np.argwhere(e); 
        e2=c[:,:-1,:]&~c[:,1:,:]&(s.o[:,1:,:]==0); k=np.argwhere(e2)
        for arr,d in((i,(1,0)),(k,(0,1))):
            for a in arr[[s.r.randrange(len(arr)) for _ in range(n)]] if len(arr) else []:
                p=(a+.5)*R-np.array([s.pad,s.pad,0]); 
                if p[2]<1 or p[0]>s.w-.15 and d[0] or p[1]>s.d-.15 and d[1]: continue
                l=s.r.uniform(.3,1.); q=p+np.array([d[0]*l,d[1]*l,-s.r.uniform(0,.5)*l]); s.beam(p,q,.03,'plech',(.5,.27,.15))
    # --- střecha
    def roof(s,z,hgt,axis='y',over=.35,kind='taska',miss=None,cols=None,x0=0,x1=None,y0=0,y1=None,rafters=True,gable=True):
        x1=s.w if x1 is None else x1; y1=s.d if y1 is None else y1
        A,B_=(x0,x1),(y0,y1)
        if axis=='x': A,B_=B_,A       # A je napříč hřebenem, B podél
        mid=(A[0]+A[1])/2; half=(A[1]-A[0])/2; sl=math.atan2(hgt,half); L=(half+over)/cos(sl)
        P=lambda a,b,zz:np.array((a,b,zz) if axis=='y' else (b,a,zz))
        miss=miss or (lambda p:0.); cols=cols or [(.40,.17,.11),(.34,.14,.095),(.45,.22,.14),(.24,.13,.10),(.30,.21,.15)]
        if gable: # štíty
            for b in(B_[0],B_[1]-.3):
                for k in range(int(hgt/R)):
                    a=half*(1-k*R/hgt); 
                    if axis=='y': s.fill(mid-a,mid+a,b,b+.3,z+k*R,z+(k+1)*R,1)
                    else: s.fill(b,b+.3,mid-a,mid+a,z+k*R,z+(k+1)*R,1)
        for sd in(-1,1):
            top=P(mid,0,z+hgt+.12); 
            if rafters:
                n=int((B_[1]-B_[0])/.8)
                for i in range(n+1):
                    b=B_[0]+.1+(B_[1]-B_[0]-.2)*i/n; a0=P(mid,b,z+hgt+.05); a1=P(mid+sd*(half+over*.8),b,z-over*.8*hgt/half+.05)
                    m0=miss((a0+a1)/2); 
                    if m0>.93 and s.r.random()<.75: continue
                    if m0>.5 and s.r.random()<.45: a1=a0+(a1-a0)*s.r.uniform(.3,.8)
                    s.beam(a1,a0,.13,'drevo',tuple(.5*q for q in s.wood()))
                for t in(.35,.7):
                    for i in range(n):
                        b=B_[0]+(B_[1]-B_[0])*i/n; c=P(mid+sd*half*t,b,z+hgt*(1-t)+.13)
                        if miss(c)<.97 and s.r.random()<.8: s.beam(c,P(mid+sd*half*t,b+(B_[1]-B_[0])/n,z+hgt*(1-t)+.13),.07,'drevo',tuple(.6*q for q in s.wood()))
            tw,tl=(.32,.42) if kind=='taska' else (.95,2.1)
            nu=int(L/(tl*.82))+1; nb=int((B_[1]-B_[0]+2*over)/tw)
            for i in range(nu):
                for k in range(nb):
                    b=B_[0]-over+(k+.5)*tw+(tw*.5*(i%2) if kind=='taska' else 0); u=min(L-tl/2,(i+.5)*tl*.82)
                    a=mid+sd*u*cos(sl); zz=z+hgt-u*sin(sl)+.2+(nu-i)*0; c=P(a,b,zz); q=miss(c)
                    if s.r.random()<q or s.r.random()<.03: continue
                    lo=s.r.random()<.05+.25*q; jr=.35 if lo else .035
                    tilt=sl+(-.05 if kind=='taska' else -.02); ry=sd*tilt
                    ang=(s.r.uniform(-jr,jr)*.6,ry+s.r.uniform(-jr,jr)*.5,s.r.uniform(-jr,jr)) if axis=='y' else (-ry+s.r.uniform(-jr,jr)*.5,s.r.uniform(-jr,jr)*.6,s.r.uniform(-jr,jr))
                    k_=s.r.uniform(.65,1.12); co=s.r.choice(cols); co=tuple(x*k_ for x in co)
                    sz=(tl,tw*.94,.05) if axis=='y' else (tw*.94,tl,.05)
                    if kind=='taska': s.box(c,sz,'taska',co,r=ang)
                    else: s.sheet(c,sz,axis,ang,co)
            for k in range(nb):
                b=B_[0]-over+(k+.5)*tw; c=P(mid,b,z+hgt+.27)
                if kind=='taska' and sd==1 and s.r.random()>miss(c)*1.2: s.box(c,(.3,.36,.12) if axis=='y' else (.36,.3,.12),'taska',tuple(.8*x for x in cols[0]),r=(0,0,s.r.uniform(-.05,.05)))
    def sheet(s,c,sz,axis,ang,co):
        "vlnitý plech"
        n=10; W=sz[1] if axis=='y' else sz[0]; L=sz[0] if axis=='y' else sz[1]; V=[]
        bend=s.r.uniform(-.06,.06)
        for i in range(n+1):
            w=(i/n-.5)*W; h=.035*(1 if i%2 else -1)
            for t in(-.5,0,.5): V.append((t*L,w,h+bend*(1-4*t*t)) if axis=='y' else (w,t*L,h+bend*(1-4*t*t)))
        V=np.array(V)@rot(*ang).T+np.array(c); F=[(i*3+j,i*3+j+1,i*3+j+4,i*3+j+3) for i in range(n) for j in(0,1)]; s.bag('plech').add(V,F,co)
    # --- okolí
    def rubble(s,c,n,spread,hgt=.7,mix=('cihla','beton'),big=.34,sq=(1,1)):
        for i in range(n):
            a=s.r.uniform(0,2*pi); q=abs(s.r.gauss(0,.5)); x=c[0]+cos(a)*q*spread*sq[0]; y=c[1]+sin(a)*q*spread*sq[1]; z=max(0,hgt*(1-q*1.15))*s.r.random()**.35
            zz=(c[2] if len(c)>2 else 0)+z; m=s.r.choice(mix); k=s.r.random()**2.2
            if m=='cihla': co=s.r.choice([(.36,.165,.115),(.29,.14,.10),(.42,.23,.165),(.46,.42,.36)]); sz=(.28,.14,.1) if k<.6 else (.2+big*k,.15+big*k*.8,.12+big*k*.6)
            elif m=='drevo': co=s.wood(); sz=(s.r.uniform(.6,2.2),.14,.05)
            else: g=s.r.uniform(.36,.62); co=(g,g*.97,g*.9); sz=(.1+big*k*1.6,.1+big*k*1.3,.08+big*k*.8)
            s.box((x,y,zz+.05),sz,m if m!='cihla' else 'suť',co,r=(s.r.uniform(-.7,.7),s.r.uniform(-.7,.7),s.r.uniform(0,6)),j=.18)
    def ivy(s,face,u,z0,z1,width,n=420,dead=.5,at=None):
        W=(s.w if face=='L' else s.d) if at is None else at; V=[];F=[];C=[]
        for st in range(max(3,n//60)):
            x,z=u+s.r.uniform(-.2,.2)*width,z0; dx=s.r.uniform(-.5,.5)
            for k in range(60):
                z+=(z1-z0)/60*s.r.uniform(.4,1.7); dx=.9*dx+s.r.uniform(-.25,.25); x+=dx*.09; 
                if z>z1 or abs(x-u)>width/2: break
                iu,iz=s.ix(x,1 if face=='L' else 0),s.ix(z,2); w=s.ix(W,0)-1
                try: solid=(s.o[w,iu,iz] if face=='L' else s.o[iu,w,iz])>0
                except IndexError: break
                if not solid and s.r.random()<.8: continue
                for _ in range(2):
                    a=s.r.uniform(.07,.15); p=np.array([x+s.r.uniform(-.16,.16),z+s.r.uniform(-.14,.14)]); th=s.r.uniform(0,6); o=s.r.uniform(.03,.12); b=len(V)
                    for q in range(4): du,dz=a*cos(th+q*pi/2),a*sin(th+q*pi/2)*1.2; V.append((W+o+.05*(q%2),p[0]+du,p[1]+dz) if face=='L' else (p[0]+du,W+o+.05*(q%2),p[1]+dz))
                    F.append((b,b+1,b+2,b+3)); g=s.r.uniform(.6,1.2); C.append(tuple(g*q for q in((.2,.25,.09) if s.r.random()>dead else (.33,.23,.11))))
        if V: s.bag('list').add(V,F,C)
    def grass(s,pts,n=40,h=.5):
        V=[];F=[];C=[]
        for c in pts:
            for _ in range(n):
                x,y=c[0]+s.r.gauss(0,.28),c[1]+s.r.gauss(0,.28); z=c[2] if len(c)>2 else 0; a=s.r.uniform(0,6); l=h*s.r.uniform(.4,1.2); b=len(V); w=.028; lean=s.r.uniform(.05,.35)*l
                V+=[(x-w*sin(a),y+w*cos(a),z),(x+w*sin(a),y-w*cos(a),z),(x+cos(a)*lean,y+sin(a)*lean,z+l),(x+cos(a)*lean,y+sin(a)*lean,z+l)]; F.append((b,b+1,b+2,b+3)); g=s.r.uniform(.6,1.2); C.append(tuple(g*q for q in s.r.choice([(.42,.35,.17),(.3,.3,.13),(.5,.42,.24)])))
        s.bag('list').add(V,F,C)
    def barrel(s,x,y,z=0,col=None,lie=False,fire=False):
        co=col or s.r.choice([(.55,.27,.13),(.4,.36,.3),(.3,.38,.36),(.6,.45,.14)])
        if lie: a=s.r.uniform(0,6); s.cyl((x,y,z+.3),(x+.85*cos(a),y+.85*sin(a),z+.3),.3,.3,'plech',co,14)
        else:
            s.cyl((x,y,z),(x,y,z+.88),.3,.3,'plech',co,14)
            for q in(.28,.58,.86): s.cyl((x,y,z+q),(x,y,z+q+.05),.325,.325,'plech',co,14)
        if fire: s.bag('okno').add([(x-.2,y-.2,z+.9),(x+.2,y-.2,z+.9),(x+.2,y+.2,z+.9),(x-.2,y+.2,z+.9)],[(0,1,2,3)],(1,1,1)); s.lights.append(((x+.3,y+.3,z+1.5),14))
    def tyre(s,x,y,z=0,a=0,n=18):
        for i in range(n):
            t=2*pi*i/n; s.box((x+.27*cos(t),y+.27*sin(t),z+.1),(.17,.12,.2),'guma',(.09,.085,.08),r=(0,0,t))
    def bags_(s,a,b,rows=3):
        a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); n=max(2,int(L/.5)); an=math.atan2(*(b-a)[1::-1])
        for k in range(rows):
            for i in range(n-(k%2)):
                p=a+(b-a)*((i+.5+.5*(k%2))/n); s.pillow((p[0]+s.r.uniform(-.03,.03),p[1]+s.r.uniform(-.03,.03),.1+.17*k),(.27,.16,.11),an+s.r.uniform(-.12,.12),(.5*(q:=s.r.uniform(.8,1.1)),.43*q,.3*q))
    def pillow(s,c,r,an,co):
        V=[];n,m=8,5
        for j in range(m+1):
            for i in range(n):
                th=pi*j/m; f=2*pi*i/n; sg=lambda q:math.copysign(abs(q)**.65,q); V.append((r[0]*sg(sin(th))*sg(cos(f)),r[1]*sg(sin(th))*sg(sin(f)),r[2]*cos(th)))
        s.bag('latka').add(np.array(V)@rot(0,0,an).T+np.array(c),[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(m) for i in range(n)],co)
    def tarp(s,a,b,c,d,co,sag=.3,n=9):
        a,b,c,d=(np.array(q,float) for q in(a,b,c,d)); V=[]
        for i in range(n+1):
            for j in range(n+1):
                u,v=i/n,j/n; p=(a*(1-u)+b*u)*(1-v)+(d*(1-u)+c*u)*v; p[2]-=sag*4*u*(1-u)*4*v*(1-v)*.7+.05*s.r.random(); V.append(p)
        F=[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n) if s.r.random()>.03]; s.bag('latka').add(V,F,co)
    def fence(s,a,b,h=1.6):
        a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); n=int(L/.32); an=math.atan2((b-a)[1],(b-a)[0])
        for i in range(n):
            if s.r.random()<.12: continue
            p=a+(b-a)*(i+.5)/n; q=h*s.r.uniform(.7,1.1); s.box((p[0],p[1],q/2),(.28,.05,q),s.r.choice(['drevo','drevo','plech']),s.wood() if s.r.random()<.7 else s.rust(),r=(s.r.uniform(-.09,.09),s.r.uniform(-.12,.12),an))
    # --- výstup
    def voxels(s):
        o=np.pad(s.o,1); out=[]
        N=np.array(o.shape)+1; dirs=[((1,0,0),[(1,0,0),(1,1,0),(1,1,1),(1,0,1)]),((-1,0,0),[(0,0,0),(0,0,1),(0,1,1),(0,1,0)]),((0,1,0),[(0,1,0),(0,1,1),(1,1,1),(1,1,0)]),((0,-1,0),[(0,0,0),(1,0,0),(1,0,1),(0,0,1)]),((0,0,1),[(0,0,1),(1,0,1),(1,1,1),(0,1,1)]),((0,0,-1),[(0,0,0),(0,1,0),(1,1,0),(1,0,0)])]
        ids=[];mt=[]
        for d,c in dirs:
            nb=np.roll(o,[-q for q in d],(0,1,2)); a=np.argwhere((o>0)&(nb==0))
            if not len(a): continue
            mt.append(o[a[:,0],a[:,1],a[:,2]]); ids.append(np.stack([((a+np.array(q))@np.array([N[1]*N[2],N[2],1])) for q in c],1))
        ids=np.vstack(ids); mt=np.concatenate(mt); u,inv=np.unique(ids,return_inverse=True); V=np.stack([u//(N[1]*N[2]),u//N[2]%N[1],u%N[2]],1).astype(np.float32); F=inv.reshape(-1,4)
        V=(V-1)*R-np.array([s.pad,s.pad,0]); j=np.random.RandomState(s.seed).uniform(-1,1,V.shape); V+=j*.012+.05*np.stack([nz(V,.8,k)-.5 for k in range(3)],1)*(V[:,2:]>.05)
        return V.astype(np.float32),F,mt
    def build(s,mats):
        def mk(n,V,F,mat,col=None):
            me=bpy.data.meshes.new(n); V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel())
            tri=F[:,3]==F[:,2]; ln=np.where(tri,3,4); st=np.r_[0,np.cumsum(ln)[:-1]]; lp=F[np.arange(4)[None]<ln[:,None]]
            me.loops.add(len(lp)); me.loops.foreach_set('vertex_index',lp); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',st.astype(np.int32)); me.update(calc_edges=True)
            if col is not None: a=me.attributes.new('col','FLOAT_COLOR','FACE'); a.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype(np.float32).ravel())
            for m in mat if isinstance(mat,list) else [mat]: me.materials.append(m)
            o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); return o
        if s.o.any():
            V,F,mt=s.voxels(); o=mk('zdi',V,F,[mats['zed'],mats['beton'],mats['drevo'],mats['zed2']],np.array([(1,1,1),(1,1,1),(.33,.25,.18),(1,1,1)])[mt-1]); o.data.polygons.foreach_set('material_index',(mt-1).astype(np.int32)); o.data.update()
        for m,b in s.bags.items():
            if b.n: mk(m,np.vstack(b.v),np.vstack(b.f),mats[m],np.vstack(b.c))
# ---------------- materiály a snímek
class N:
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.pos=s.n('ShaderNodeNewGeometry').outputs['Position']; x=s.n('ShaderNodeSeparateXYZ'); s.l(s.pos,x.inputs[0]); s.x=x.outputs
    def n(s,k): return s.t.nodes.new(k)
    def l(s,a,b): s.t.links.new(a,b)
    def put(s,v,i):
        if isinstance(v,str): v=(*hx(v),1)
        if hasattr(v,'links') or hasattr(v,'node'): s.l(v,i)
        else: i.default_value=v
    def math(s,op,a,b=0.,clamp=False): q=s.n('ShaderNodeMath'); q.operation=op; q.use_clamp=clamp; s.put(a,q.inputs[0]); s.put(b,q.inputs[1]); return q.outputs[0]
    def vec(s,x,y,z): q=s.n('ShaderNodeCombineXYZ'); [s.put(v,q.inputs[i]) for i,v in enumerate((x,y,z))]; return q.outputs[0]
    def noise(s,sc,det=6,ro=.62,v=None): q=s.n('ShaderNodeTexNoise'); s.l(v or s.pos,q.inputs['Vector']); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; return q.outputs['Fac' if 'Fac' in q.outputs else 0]
    def ramp(s,f,*st):
        q=s.n('ShaderNodeValToRGB'); s.l(f,q.inputs[0]); e=q.color_ramp.elements
        while len(e)<len(st): e.new(.5)
        for a,(p,c) in zip(e,st): a.position=p; a.color=(*hx(c),1) if isinstance(c,str) else (c,c,c,1)
        return q.outputs[0]
    def mix(s,f,a,b,mode='MIX'): q=s.n('ShaderNodeMixRGB'); q.blend_type=mode; s.put(f,q.inputs[0]); s.put(a,q.inputs[1]); s.put(b,q.inputs[2]); return q.outputs[0]
    def attr(s): q=s.n('ShaderNodeAttribute'); q.attribute_name='col'; return q.outputs['Color']
    def out(s,col,rough=.9,bump=None,metal=0,dist=.03):
        b=s.n('ShaderNodeBsdfPrincipled'); s.put(col,b.inputs['Base Color']); s.put(rough,b.inputs['Roughness']); b.inputs['Metallic'].default_value=metal
        if bump is not None: q=s.n('ShaderNodeBump'); q.inputs['Distance'].default_value=dist; q.inputs['Strength'].default_value=.8; s.l(bump,q.inputs['Height']); s.l(q.outputs[0],b.inputs['Normal'])
        o=s.n('ShaderNodeOutputMaterial'); s.l(b.outputs[0],o.inputs[0]); return s.m
def grime(n,col,h=1.6):
    z=n.math('DIVIDE',n.x[2],h,True); low=n.math('SUBTRACT',1,z,True); q=n.math('MULTIPLY',low,n.ramp(n.noise(1.6),(.3,0),(.62,1)))
    col=n.mix(n.math('MULTIPLY',q,.8),col,'2b241a'); u=n.math('ADD',n.x[0],n.x[1]); st=n.noise(1,5,.6,n.vec(n.math('MULTIPLY',u,2.6),0,n.math('MULTIPLY',n.x[2],.22)))
    return n.mix(n.ramp(st,(.5,0),(.72,.75)),col,'231d17')
def wall(name,plaster,bare=.5,soot=.2,brick='7a3a28'):
    n=N(name); u=n.math('ADD',n.x[0],n.x[1]); bv=n.vec(u,n.x[2],0); b=n.n('ShaderNodeTexBrick'); n.l(bv,b.inputs['Vector'])
    for k,v in(('Scale',1.),('Brick Width',.3),('Row Height',.11),('Mortar Size',.012)): b.inputs[k].default_value=v
    b.inputs['Color1'].default_value=(*hx(brick),1); b.inputs['Color2'].default_value=(*[q*.6 for q in hx(brick)],1); b.inputs['Mortar'].default_value=(*hx('8a7f6e'),1)
    br=n.mix(.6,b.outputs['Color'],n.ramp(n.noise(4),(.3,.45),(.7,1.)),'MULTIPLY'); big=n.noise(.42,9,.68)
    pl=n.mix(.7,plaster,n.ramp(n.noise(2.2,8,.7),(.28,.42),(.68,1.)),'MULTIPLY'); mask=n.ramp(big,(1-bare-.02,0),(1-bare+.015,1)); col=n.mix(mask,pl,br)
    edge=n.ramp(big,(1-bare-.05,0),(1-bare-.02,1),(1-bare-.012,0)); col=n.mix(n.math('MULTIPLY',edge,.6),col,'b8ad98')
    cr=n.n('ShaderNodeTexVoronoi'); cr.feature='DISTANCE_TO_EDGE'; q=n.n('ShaderNodeVectorMath'); q.operation='ADD'; n.l(n.pos,q.inputs[0]); w=n.noise(1.2); n.l(w,q.inputs[1]); n.l(q.outputs[0],cr.inputs['Vector']); cr.inputs['Scale'].default_value=.55
    col=n.mix(n.math('MULTIPLY',n.ramp(cr.outputs[0],(0,1),(.02,0)),.75),col,'17120e'); col=grime(n,col)
    if soot: col=n.mix(n.ramp(n.noise(.33,7,.6,n.vec(n.math('ADD',u,31),0,n.math('MULTIPLY',n.x[2],.6))),(.62-soot*.5,0),(.75-soot*.35,.93)),col,'12100e')
    return n.out(col,.93,n.math('ADD',n.math('MULTIPLY',mask,-1.),n.math('MULTIPLY',b.outputs['Fac'],n.math('MULTIPLY',mask,-.5))),dist=.05)
def materials(plaster='b9a988',bare=.45,soot=.2,plaster2=None,brick='7a3a28'):
    M={'zed':wall('zed',plaster,bare,soot,brick),'zed2':wall('zed2',plaster2 or plaster,bare*.8,soot,brick)}
    n=N('beton'); c=n.ramp(n.noise(1.7,9,.7),(.28,'4d4840'),(.5,'837c70'),(.72,'a59c8c')); c=n.mix(1,c,n.attr(),'MULTIPLY') ; c=n.mix(.0,c,c); M['beton']=n.out(grime(n,n.mix(.35,c,'a89f90','SCREEN')),.95,n.noise(9))
    def tinted(name,sc,ro,lo=.35,metal=0,stretch=None,rust=None,gain=1.):
        n=N(name); v=n.vec(*[n.math('MULTIPLY',n.x[i],stretch[i]) for i in range(3)]) if stretch else None; f=n.noise(sc,7,.68,v); c=n.mix(1,n.attr(),n.ramp(f,(.27,lo),(.7,gain)),'MULTIPLY')
        if rust: c=n.mix(n.ramp(n.noise(2.3,8,.7),(.47,0),(.6,.9)),c,n.ramp(n.noise(11),(.3,'2f170b'),(.7,'7c4220')))
        return n.out(c,ro,f,metal,.02)
    M['drevo']=tinted('drevo',5,.9); M['plech']=tinted('plech',4,.72,.45,0,None,1); M['taska']=tinted('taska',3.4,.9,.4); M['suť']=tinted('sut',8,.95,.5); M['list']=tinted('list',3,.9,.55); M['latka']=tinted('latka',4,.95,.45); M['guma']=tinted('guma',5,.8,.6)
    n=N('sklo'); M['sklo']=n.out('3a4648',.15)
    n=N('okno'); e=n.n('ShaderNodeEmission'); n.put(n.mix(n.ramp(n.noise(1.3),(.35,0),(.65,1)),'e8842a','ffc46a'),e.inputs[0]); e.inputs[1].default_value=1; e.name='E'; o=n.n('ShaderNodeOutputMaterial'); n.l(e.outputs[0],o.inputs[0]); M['okno']=n.m
    return M
def shoot(dum,out,mats,px=560,spp=48,span=None,up=None,night=True):
    "vyrobí out.webp (den, průhledné pozadí) a out-noc.webp (jen světla na černé). Vrací polohu předního rohu a střední osy."
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
    dum.build(mats); w,d=dum.w,dum.d
    span=span or (w+d)/math.sqrt(2)*1.32; H=up or max(dum.h+2,1); e=radians(30)
    # svislá vzdálenost na snímku: hloubka*sin(e)+výška*cos(e)
    depth=(w+d)/math.sqrt(2); tall=depth*sin(e)+H*cos(e)+span*.12; hpx=int(px*tall/span)
    front=np.array([w,d,0.]); right=np.array([-1,1,0])/math.sqrt(2); upv=np.array([-sin(e)/math.sqrt(2)]*2+[cos(e)]); fwd=np.array([-cos(e)/math.sqrt(2)]*2+[-sin(e)])
    cx=((w/2*right[0]+d/2*right[1])); bottom=front@upv-span*.07; ctr=right*cx+upv*(bottom+tall/2)-fwd*60
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=max(span,tall); cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); cam.location=ctr; cam.rotation_euler=Vector(fwd).to_track_quat('-Z','Y').to_euler(); cd.clip_end=200; sc.camera=cam
    sc.render.resolution_x=px; sc.render.resolution_y=hpx; sc.render.resolution_percentage=100
    sun=bpy.data.lights.new('s','SUN'); sun.energy=3.4; sun.angle=.14; sun.color=(1,.88,.72); so=bpy.data.objects.new('s',sun); sc.collection.objects.link(so); so.rotation_euler=Vector((-.62,.50,-.86)).to_track_quat('-Z','Y').to_euler()
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs[0].default_value=(.60,.70,.85,1); bg.inputs[1].default_value=.75
    pl=bpy.data.meshes.new('p'); pl.from_pydata([(-30,-30,-.01),(40,-30,-.01),(40,40,-.01),(-30,40,-.01)],[],[(0,1,2,3)]); po=bpy.data.objects.new('p',pl); sc.collection.objects.link(po); po.is_shadow_catcher=True; po.hide_render=getattr(dum,'jama',False)
    E=mats['okno'].node_tree.nodes['E'].inputs[1]; E.default_value=.75
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=out+'.png'; bpy.ops.render.render(write_still=True)
    if night:
        sun.energy=0; bg.inputs[1].default_value=0; E.default_value=2.2; sc.cycles.samples=spp
        for p,q in dum.lights: l=bpy.data.lights.new('l','POINT'); l.energy=q*3.2; l.color=(1,.52,.2); l.shadow_soft_size=.2; lo=bpy.data.objects.new('l',l); lo.location=p; sc.collection.objects.link(lo)
        po.is_shadow_catcher=False; po.hide_render=True; sc.render.film_transparent=False; sc.render.filepath=out+'-noc.png'; bpy.ops.render.render(write_still=True)
    fx=((front@right)-cx+span/2)/span; fy=1-(span*.07)/tall
    return dict(px=px,h=hpx,fx=round(float(fx),4),fy=round(float(fy),4),m=round(px/span,2))
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
