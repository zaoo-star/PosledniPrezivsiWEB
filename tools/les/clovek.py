"""Model hráče z původních textur výbavy. Python 3, numpy, Pillow, scipy a bpy (stínování záhybů).
Souřadnice jsou v metrech, osa Z směřuje nahoru, postava stojí čelem k -Y.
Spuštění ze složky projektu: python3 tools/les/clovek.py
"""
from pathlib import Path
import math, io, json, base64, struct, gzip
from math import sin,cos,pi,sqrt,exp
import numpy as np
from scipy.spatial.transform import Rotation
from PIL import Image

root=Path(__file__).resolve().parents[2]/'hra'
assets=root/'rez'
art=json.JSONDecoder().raw_decode((root/'pp-postava.js').read_text().split('const assets=')[1])[0]
sheets=['body0','body1','body2','body3','heads']
for key in sheets:
    if key in art and art[key].startswith('data:image/'):
        (assets/('poutnik-'+key+'.webp')).write_bytes(base64.b64decode(art[key].split(',')[1]))
atlas=[np.asarray(Image.open(assets/('poutnik-'+k+'.webp')).convert('RGBA')) for k in sheets]
I=np.eye(3)
def xyz(*a):return np.array(a,float)
def R(x=0,y=0,z=0):return Rotation.from_euler('xyz',[x,y,z]).as_matrix()
def unit(d):return d/(np.linalg.norm(d)+1e-10)
def look(a,b):
    v=unit(a-b)
    y=unit(np.cross(v,xyz(1,0,0)))
    x=np.cross(y,v)
    return np.column_stack([x,y,v])

# Změna postoje prochází přes kyčle a ramena. Stopy v klidovém postoji
# jsou asymetrické. Při chůzi mají obě dolní končetiny stejnou délku kroku.
def ease(a,b,x):
    t=min(1.,max(0.,(x-a)/(b-a)));return t*t*(3-2*t)
def foot_path(p):
    """Jeden krok chodidla: došlap na patu, opora, odraz ze špičky, švih. Vrací y, výšku kotníku a sklon."""
    S=.56
    if p<S:
        u=p/S
        y=-.285+.66*u
        pitch=-.27*(1-ease(0,.2,u))+.62*ease(.62,1,u)
    else:
        u=(p-S)/(1-S)
        y=.375-.66*(u-.13*sin(2*pi*u))
        pitch=.62*(1-ease(0,.45,u))-.27*ease(.55,1,u)
    # Otáčení kolem špičky a kolem paty zvedá kotník.
    z=.09+.155*sin(max(0,pitch))+.055*sin(max(0,-pitch))
    if p>=S:z+=.052*sin(pi*u)
    return y,z,pitch
def leg(a,ankle,out):
    d=a-ankle
    k=sqrt(max(.00037,.428**2-np.sum(d**2)*.25))
    v=unit(d);front=xyz(out,-1,0)
    knee=(a+ankle)/2+unit(front-v*np.dot(v,front))*k
    upper,lower=look(a,knee),look(knee,ankle)
    upper[:,2]*=np.linalg.norm(a-knee)/.428
    lower[:,2]*=np.linalg.norm(knee-ankle)/.428
    return knee,upper,lower
def arm(sh,hand,pole):
    """Loket leží na kružnici mezi ramenem a dlaní, směr určuje pole."""
    L1,L2=.321,.257
    v=hand-sh;d=np.linalg.norm(v)
    if d>.566:hand=sh+v*.566/d;v=hand-sh;d=.566
    ax=v/d;al=(d*d+L1*L1-L2*L2)/(2*d)
    side=unit(pole-ax*np.dot(ax,pole))
    elbow=sh+ax*al+side*sqrt(max(0,L1*L1-al*al))
    return elbow,hand,look(sh,elbow),look(elbow,hand)
# trup: natočení, předklon, úklon | pánev: natočení, x, y, z | chodidla | dlaně vůči páteři | lokty
POSES={
 13:dict(yaw=.30,lean=.17,side=-.03,hip=(.24,.0,-.02,.872),head=(.0,.0),feet=((.17,.19,.30),(-.15,-.19,-.10)),hands=((.17,-.33,.33),(-.10,-.37,.41))),
 20:dict(yaw=.27,lean=.20,side=-.03,hip=(.24,.0,-.025,.864),head=(.0,.02),feet=((.17,.19,.30),(-.15,-.19,-.10)),hands=((.17,-.335,.345),(-.10,-.375,.43))),
 14:dict(yaw=.74,lean=.00,side=-.10,hip=(.42,.035,.05,.868),head=(-.10,.02),feet=((.17,.19,.42),(-.15,-.21,-.08)),hands=((.335,.075,.80),(-.10,-.37,.44)),pole=((.8,.1,.1),(-.3,.1,-.9))),
 15:dict(yaw=-.34,lean=.36,side=.08,hip=(-.10,-.03,-.13,.842),head=(.10,-.06),feet=((.16,.21,.10),(-.15,-.25,-.12)),hands=((.05,-.49,.24),(-.27,-.02,.17)),pole=((.7,.1,-.7),(-.7,.5,-.4))),
 16:dict(yaw=-.62,lean=.46,side=.12,hip=(-.24,-.04,-.14,.822),head=(.22,-.12),feet=((.16,.21,.02),(-.15,-.25,-.12)),hands=((-.02,-.36,.05),(-.31,.06,.20)),pole=((.8,.1,-.5),(-.7,.6,-.3))),
 17:dict(yaw=.12,lean=.13,side=.0,hip=(-.05,.0,-.03,.880),head=(.0,.03),feet=((.16,.17,.32),(-.13,-.18,-.06)),hands=((.10,-.36,.42),(-.02,-.50,.44))),
 21:dict(yaw=.28,lean=-.17,side=.12,hip=(.10,.02,.075,.876),head=(.16,-.20),feet=((.18,.20,.28),(-.15,-.12,-.12)),hands=((.36,-.20,.16),(-.34,-.27,.22)),pole=((.9,.4,-.2),(-.9,.4,-.2))),
 22:dict(yaw=.10,lean=.58,side=.0,hip=(.05,.0,.05,.735),head=(.05,-.10),feet=((.17,.13,.25),(-.17,-.15,-.20)),hands=((.10,-.43,.16),(-.13,-.42,.20))),
}
def skeleton(f,female):
    ax=.094 if female else .103
    walking=1<=f<=12
    feet=[];P=POSES.get(f)
    if walking:
        t=2*pi*(f-1)/12;c,s=cos(t),sin(t);c2=cos(2*t)
        sway=1.35 if female else 1.
        pelvis=xyz(-.021*s*sway,.012*sin(2*t),.897-.021*c2)
        hip=R(.03,.046*s*sway,.12*c)
        back=R(.105+.022*c2,-.032*s*sway,-.135*c)
        headrot=R(.03-.012*c2,.012*s,-.02*c)
        for sign in (-1,1):
            q=t+(pi if sign<0 else 0)
            y,z,pitch=foot_path(((q-pi)/(2*pi))%1)
            feet.append((xyz(sign*(.074 if female else .086),y,z),R(pitch,0,.085*sign)))
    elif P:
        yaw,x,y,h=P['hip'];pelvis=xyz(x,y,h);hip=R(.05,P['side']*.4,yaw)
        back=R(P['lean'],P['side'],P['yaw']);headrot=R(.04+P['head'][1],0,P['head'][0])
        for sign in (-1,1):
            fx,fy,fr=P['feet'][0 if sign>0 else 1];feet.append((xyz(fx,fy,.09),R(0,0,fr)))
    else:
        # Klid: váha na jedné noze, druhá povolená. 18 nádech, 19 rozhlížení.
        breath=f==18;lookout=f==19
        pelvis=xyz(-.026,.0,.938+.002*breath);hip=R(.02,.05,-.07)
        back=R(.028-.022*breath,-.045,.05+.17*lookout);headrot=R(.02-.03*breath,.02,-.05+.62*lookout)
        for sign in (-1,1):feet.append((xyz(.150 if sign>0 else -.098,-.075 if sign>0 else .035,.09),R(0,0,.30 if sign>0 else -.12)))
    spine=pelvis+hip@xyz(0,0,.048)
    head=spine+back@xyz(0,-.056,.689)
    bones=[(pelvis,hip),(spine,back),(head,headrot)]
    lift=.012 if f==18 else .006 if f==20 else 0
    for k,sign in enumerate((-1,1)):
        a=pelvis+hip@xyz(sign*ax,0,0)
        ankle,foot=feet[k]
        knee,upper,lower=leg(a,ankle,sign*(.07 if walking else .19))
        sh=spine+back@xyz(sign*(.163 if female else .188),.004,.468+lift)
        if P:
            n=0 if sign>0 else 1
            target=xyz(*P['hands'][n])*(np.array([.9,.97,1]) if female else 1)
            pole=P['pole'][n] if 'pole' in P else (sign*.55,.25,-.8)
            elbow,wrist,elbowRot,wristRot=arm(sh,spine+back@target,back@xyz(*pole))
            fingerRot=wristRot@R(.06,0,sign*.07)
        else:
            if walking:
                q=t+(pi if sign<0 else 0)
                # Paže proti noze, předloktí se o chvilku zpozdí.
                swing=.06-.40*cos(q);bend=.36+.22*cos(q-.5)
                spread=.13
            else:
                swing=.03 if sign>0 else -.05;bend=.20 if sign>0 else .30;spread=.15+.02*(f==18)
            elbowRot=R(0,0,.6*(-.135*cos(t)) if walking else .04)@R(swing,-sign*spread,sign*.05)
            wristRot=elbowRot@R(-bend,sign*.07,sign*.10)
            elbow=sh+elbowRot@xyz(0,0,-.321)
            wrist=elbow+wristRot@xyz(0,0,-.257)
            fingerRot=wristRot@R(-.05,0,-sign*.09)
        bones.extend([(a,upper),(knee,lower),(ankle,foot),(sh,elbowRot),(elbow,wristRot),(wrist,fingerRot)])
    return bones
def wrap(b,tex,x,theta):
    """Malba je jen zepředu. Boky berou vnitřní část látky, záda se skládají zrcadlově."""
    if tex.__name__ not in ('trunk','uvLeg','uvCalf','upper','lower','pelvisUV'):return x
    if tex.__name__ in ('trunk','pelvisUV'):
        # Šev leží pod levou paží, záda jsou souměrná.
        s=1 if theta>=0 else -1;q=abs(theta) if theta<=pi else 2*pi-theta
    else:
        q=(theta+pi)%(2*pi)-pi;s=math.copysign(1,q);q=abs(q)
    if tex.__name__ in ('trunk','pelvisUV'):
        # Vepředu přesný průmět, na boku se látka vrací zpět, na zádech vynechá zapínání.
        lim=.80;q0=math.asin(lim)
        return s*(sin(q) if q<=q0 else lim-(q-q0)*.50/(pi-q0))
    lim=.80;q0=math.asin(lim)
    if q<=q0:return s*sin(q)
    u=(q-q0)/(pi-q0)*3*lim
    return s*(lim-u if u<2*lim else u-3*lim)
def blend(b,z):
    """Druhá kost a její váha podle polohy ve článku."""
    e=ease
    if b==1:return 0,.62*(1-e(-.04,.16,z))
    if b==0:return 1,.55*e(.03,.14,z)
    k=(b-3)%6;
    if b<3:return b,0
    if k==0:
        w=e(-.36,-.496,z)
        return (b+1,w) if w>0 else (0,.62*e(-.13,.06,z))
    if k==1:
        w=e(-.068,.068,z)
        return (b-1,w) if w>0 else (b+1,e(-.375,-.48,z))
    if k==3:
        w=e(-.257,-.385,z)
        return (b+1,w) if w>0 else (1,.66*e(-.085,.055,z))
    if k==4:
        w=e(-.064,.064,z)
        return (b-1,w) if w>0 else (b+1,e(-.215,-.30,z))
    if k==5:return b-1,.5*e(-.045,.03,z)
    return b,0
class Mesh:
    def __init__(self,name,sheet,female=False,head=False):
        self.name=name;self.sheet=sheet;self.female=female;self.head=head
        self.v=[];self.f=[];self.colors=[];self.uv=[];self.joint=[]
    def point(self,b,p,mat,uv=None):
        self.v.append(p);self.uv.append(uv if uv is not None else (0,0))
        self.joint.append(b);self.colors.append(mat)
    def loft(self,b,rows,mat,tex=None,n=18,offset=(0,0,0),rot=I,shape=None,power=1.,fold=0):
        # Řezy od spodního okraje k hornímu. Úhel 0 směřuje dopředu.
        start=len(self.v)
        seam=int(tex is not None and tex.__name__ in ('trunk','pelvisUV'))
        for k,r in enumerate(rows):
            z,rx,ry=r[:3];x0,y0=(r[3:5] if len(r)>3 else (0,0))
            for j in range(n+seam):
                theta=2*pi*j/n-(1.75 if seam else 0)
                x,y=sin(theta),-cos(theta)
                a=math.copysign(abs(x)**power,x);c=math.copysign(abs(y)**power,y)
                d=1+fold*(.4*sin(5*theta+z*46)+.33*cos(9*theta-3*k)+.21*cos(14*theta+2*k))
                p=xyz(x0+rx*a*d,y0+ry*c*d,z)
                if shape is not None:p=shape(p,a,c,k,theta)
                uv=tex(p,wrap(b,tex,a,theta),c,k,theta) if tex is not None else None
                self.point(b,rot@p+offset,mat,uv)
                w=n+seam
                if k and j<n:
                    a0=start+(k-1)*w+j;a1=start+(k-1)*w+((j+1) if seam else (j+1)%n)
                    self.f.extend([(a0,a1,a1+w),(a0,a1+w,a0+w)])
        tip=start+(len(rows)-1)*(n+seam)
        for j in range(1,n-1):self.f.extend([(start,start+j+1,start+j),(tip,tip+j,tip+j+1)])
    def ell(self,b,offset,r,mat,n=12,rot=I,tex=None):
        rows=[(r[2]*sin(t),r[0]*cos(t),r[1]*cos(t)) for t in np.linspace(-1.546,1.546,8)]
        self.loft(b,rows,mat,n=n,rot=rot,offset=offset,tex=tex)
    def box(self,b,offset,r,mat,rot=I,tex=None):
        w,d,h=r
        self.loft(b,[(z*h*.5,k*w*.5,k*d*.5) for z,k in [(-1,.78),(-.83,1),(.83,1),(1,.78)]],mat,n=12,offset=offset,rot=rot,power=.31,tex=tex)
    def band(self,b,start,end,r,mat):
        a=np.array(start);z=np.array(end);l=np.linalg.norm(a-z)*.5
        self.loft(b,[(-l,r,r),(l,r,r)],mat,n=8,offset=(a+z)*.5,rot=look(z,a))
    def save(self):
        points=np.array(self.v);tris=np.array(self.f);uv=np.array(self.uv)
        assert len(tris)<65536 and len(points)<65536
        n=np.zeros_like(points)
        faces=np.cross(points[tris[:,1]]-points[tris[:,0]],points[tris[:,2]]-points[tris[:,0]])
        faces/=np.linalg.norm(faces,axis=1)[:,None]+1.e-10
        for index in range(3):np.add.at(n,tris[:,index],faces)
        key={}
        for i,(p,b) in enumerate(zip(points,self.joint)):key.setdefault((b,*np.round(p,5)),[]).append(i)
        for ix in key.values():
            if len(ix)>1 and np.min(n[ix]@n[ix[0]])>0:n[ix]=n[ix].sum(0)
        n/=np.linalg.norm(n,axis=1)[:,None]+1.e-10
        frames=1 if self.head else 23
        soft=not self.head
        nj=1 if self.head else 15
        buf=bytearray(struct.pack('<HHHBBBBBB',len(points),len(tris),nj,frames,255 if self.head else 13,0 if self.head else 2,1,self.sheet+1+(16 if soft else 0),1))
        for f in range(frames):
            for p,m in ([(xyz(0,0,0),I)] if self.head else skeleton(f,self.female)):
                s=np.linalg.norm(m,axis=0);q=Rotation.from_matrix(m/s).as_quat()
                buf+=struct.pack('<10h',*np.rint(np.r_[p*4096,q*32000,s*4096]).astype(int))
        b2=np.array(self.joint);w2=np.zeros(len(points))
        if soft:
            M=skeleton(0,self.female)
            for i,(b,p) in enumerate(zip(self.joint,points)):b2[i],w2[i]=blend(b,p[2])
            points=np.array([M[b][1]@p+M[b][0] for b,p in zip(self.joint,points)])
            inv=[np.linalg.inv(m).T for _,m in M]
            n=np.array([unit(inv[b]@v) for b,v in zip(self.joint,n)])
        ao=shade(points,n,tris) if self.name not in ('boty-m','boty-z','ruce-m','ruce-z') else np.full(len(points),1.)
        # První část zachovává barevná data pro softwarovou projekci.
        channels=np.array([list(bytes.fromhex(c)) for c in self.colors],float)
        co=np.clip(uv.round().astype(int),0,1253)
        texels=atlas[self.sheet][co[:,1],co[:,0]]
        use=(co[:,0]>0)&(texels[:,3]>127)
        channels[use]=texels[use,:3]
        rec=np.zeros((len(points),16),dtype=np.uint8)
        rec[:,:6]=np.rint(points*8192).astype('<i2').view(np.uint8).reshape((-1,6))
        rec[:,6]=self.joint;rec[:,7]=np.rint(251*ao)
        rec[:,8:11]=np.rint(n*127).astype(np.int8).view(np.uint8)
        rec[:,12:15]=np.rint(channels);rec[:,15]=9
        buf+=rec.tobytes()+tris.astype('<u2').tobytes()+(extra(uv,b2,w2) if soft else np.rint(uv*65535/1254).astype('<u2').tobytes())
        blob=gzip.compress(buf,6,mtime=0)
        print(self.name,len(points),len(tris),len(blob),flush=True)
        return "PPTela.add('"+self.name+"','"+base64.b64encode(blob).decode()+"');\n"

def extra(uv,b,w):
    e=np.zeros(len(uv),[('u','<u2',2),('b','u1'),('w','u1'),('x','u1',2)])
    e['u']=np.rint(uv*65535/1254);e['b']=b;e['w']=np.rint(w*255)
    return e.tobytes()
def shade(points,normals,tris):
    """Podíl zakryté oblohy do 16 cm: podpaží, rozkrok, pod bradou, za batohem."""
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    tree=BVHTree.FromPolygons(points.tolist(),tris.tolist(),all_triangles=True)
    rays=[]
    for i in range(20):
        z=1-(i+.5)/20;a=i*2.39996;q=sqrt(1-z*z);rays.append((q*cos(a),q*sin(a),z))
    out=np.ones(len(points))
    for i,(p,n) in enumerate(zip(points,normals)):
        if np.linalg.norm(n)<.5:continue
        x=unit(np.cross(n,(0.3,.2,.9)));y=np.cross(n,x);hit=0.
        o=Vector(p+n*.022)
        for a,b,c in rays:
            d=tree.ray_cast(o,Vector(x*a+y*b+n*c),.16)[3]
            if d is not None:hit+=(1-d/.16)*(.4+.6*c)
        out[i]=max(.36,1-1.25*hit/20)
    return out
def face(female,covered=False):
    # Varianta 10 má přilehlé vlasy bez pramenů, nosí se pod čepicí a přilbou.
    m=Mesh('hlava10' if covered else 'hlava'+str(int(female)),4,head=True)
    fx=.92 if female else 1
    skin='bd8768' if female else 'ae7859'
    hair='4b291c' if female else '392a20'
    # Týl a krk, lícní kosti, spánky, nadočnicové oblouky, nos a brada.
    rows=[(-.114,.012,.018,0,-.071),(-.109,.033,.044,0,-.052),(-.099,.048,.060,0,-.038),
          (-.087,.058,.068,0,-.029),(-.073,.063,.078,0,-.018),(-.060,.064,.089,0,-.008),
          (-.048,.066,.094,0,.001),(-.04,.069,.096,0,.003),(-.034,.070,.098,0,.005),(-.026,.073,.1,0,.006),
          (-.018,.074,.101,0,.007),(-.01,.074,.101,0,.008),(0,.073,.101,0,.009),(.009,.074,.103,0,.008),
          (.016,.074,.105,0,.007),(.029,.075,.107,0,.008),(.052,.073,.105,0,.01),
          (.071,.071,.098,0,.011),(.088,.064,.085,0,.011),(.103,.051,.068,0,.012),(.114,.032,.043,0,.014),(.12,.004,.005,0,.014)]
    def shape(p,x,y,k,t):
        u=abs(p[0]);z=p[2]
        p[0]*=fx
        # Pod vlasy necháme odstup i při otočení hlavy do profilu.
        cap=min(1.,max(0.,(z-.047+.045*(1+y))*26))
        p[:2]*=1-cap*.16
        if y>=0:return p
        def gauss(a,b,c,d):return exp(-((u-a)/c)**2-((z-b)/d)**2)
        d=.012*gauss(0,-.019,.011,.029)+.018*gauss(0,-.033,.013,.011)+.008*gauss(.013,-.039,.009,.006)
        d+=.005*gauss(0,-.063,.028,.009)+.006*gauss(0,-.092,.029,.015)-.006*gauss(.03,.001,.019,.011)
        d+=.006*gauss(.041,-.021,.022,.021)+.005*gauss(.024,.014,.028,.009)
        p[1]-=d*(.88 if female else 1.)
        return p
    def uv(p,x,y,k,t):
        z=p[2];u=p[0]
        if y<-.08 or z<-.036:
            shade=min(1.,max(0.,1.0-y))
            if female:return (475+u*1220*shade,min(261,157-z*1100))
            return (166+u*1220*shade,min(273,151-z*1175))
        if female:return (385+14*x,141-751*z)
        return (165+54*x-16*y,51-155*z+2.*x)
    m.loft(0,rows,skin,uv,n=48,shape=shape)
    for sign in (-1,1):
        m.ell(0,(sign*.074*fx,-.008,-.022),(.012,.017,.028),skin,tex=lambda p,x,y,k,t:(168+sign*(87+9*x),177-990*p[2]))
        m.ell(0,(sign*.082*fx,-.012,-.022),(.006,.01,.018),'81533c',n=8)
    # Vlasy mají tvar lebky, čelo zůstane volné. Kadeře a účes jsou součástí sítě.
    def hairshape(p,x,y,k,t):
        height=.063-.071*(1+y)+.004*sin(5*t)+.002*cos(9*t)
        if female:height+=.007*x
        phi=math.asin(height/.129)
        phi+=(pi*.5-phi)*max(0,k-1)/11
        radius=(.82 if k==0 else .981 if k==1 else 1.)*(1+.013*cos(17*t+phi*2)+.009*sin(8*t))
        return xyz(.083*fx*x*cos(phi)*radius,.005+.121*y*cos(phi)*radius,.128*sin(phi))
    def scalp(p,x,y,k,t):
        u=462 if female else 164
        return (u+53*x+4*y,57-1.6*k+6*y+4*x)
    if female:m.loft(0,[(i*.01,.001,.001) for i in range(13)],hair,scalp,n=40,shape=hairshape)
    else:
        rng=np.random.RandomState(6)
        def short(p,x,y,k,t):
            # Hrana: čelo vysoko, nad ušima výstřih, vzadu nízko na zátylku.
            back=max(0.,y);front=max(0.,-y)
            edge=.066*front**1.5+.022*(1-back)*(1-front)-.066*back**1.3-.004*cos(6*t)
            z0=edge/.125;phi=math.asin(max(-.9,min(.9,z0)));phi+=(pi*.5-phi)*k/12
            u=k/12
            puff=.0035+.017*ease(.08,.62,u)*(.75+.35*front)+.0035*sin(9*t+7*u)*ease(.1,.5,u)+.002*cos(17*t-5*u)
            if covered:puff=min(puff,.0025)
            if k==0:puff=-.004
            return xyz((.0735+puff)*x*cos(phi),.006+(.103+puff)*y*cos(phi),(.121+puff)*sin(phi))
        def tone(p,x,y,k,t):return (163+34*x*min(1,k/5)+6*sin(5*t),26+9*(1-k/12)+5*cos(7*t+k))
        m.loft(0,[(i*.01,.001,.001) for i in range(13)],hair,tone,n=44,shape=short)
        # Prameny lámou hladký obrys, vedou od pěšinky dozadu.
        for i in range(0 if covered else 120):
            a=rng.uniform(-pi,pi);e=rng.uniform(.30,1.35)
            front=max(0,cos(a))
            if front>.6 and e<.62:e=rng.uniform(.62,.9)
            d=xyz(sin(a)*cos(e),-cos(a)*cos(e),sin(e))
            root_=xyz(0,.006,0)+d*xyz(.083,.114,.131)
            dirr=unit(d*.62+xyz(.25*rng.normal(),.55-.9*front*(e<1.0),.32)+rng.normal(0,.22,3))
            l=rng.uniform(.018,.036);w=rng.uniform(.0055,.0095)
            side=unit(np.cross(dirr,d+1e-3))
            c0=len(m.v)
            for q,wd in ((-.25,1.),(.35,.9),(1.,.05)):
                c_=root_+dirr*l*q-d*.004+d*.006*sin(max(0,q)*pi)
                uvp=(163+rng.uniform(-26,26),22+rng.uniform(0,14))
                for v in (side*w*wd,d*w*.7*wd,-side*w*wd):m.point(0,c_+v,hair,uvp)
            for r0 in (0,3):
                for g in (0,1):
                    p0,p1,p2,p3=c0+r0+g,c0+r0+g+1,c0+r0+g+4,c0+r0+g+3
                    m.f.extend([(p0,p2,p1),(p0,p3,p2)])
    if female:
        for side in (-1,1):
            # Souvislé lokny vedou podél spánků za uši.
            def lock(p,x,y,k,t):
                p[0]+=side*(.003*cos(k*.73)-.003*y-.039*max(0.,(k-5)/4))
                p[1]+= .012*cos(k*.39)-.008
                p[2]+= .009*y
                return p
            def shade(p,x,y,k,t):
                return (475+side*(94+9*x-7*y),148-823*p[2]+10*y)
            m.loft(0,[(-.095,.003,.006),(-.08,.011,.033),(-.065,.016,.047),(-.036,.022,.059),(-.005,.023,.067),(.025,.022,.066),(.054,.021,.063),(.075,.018,.046),(.079,.012,.029),(.082,.002,.003)],hair,n=24,offset=(.063*side,.003,0),shape=lock,tex=shade,fold=.043)
        m.ell(0,(0,.073,.005),(.063,.046,.082),hair,tex=lambda p,x,y,k,t:(380+15*x,140-p[2]*827))
        m.ell(0,(0,.108,-.038),(.051,.042,.049),hair,tex=lambda p,x,y,k,t:(387+14*x,146-p[2]*909))
    return m.save()

def hat(k):
    m=Mesh('hlava'+str(k),4,head=True)
    strap='493a2b';dark='211e1a';trim='696152'
    cap=k in [2,3]
    if k not in [6,8]:
        def edge(p,x,y,i,t):
            p[2]-=(.014 if cap else .033)*(1+y)*(1-i/9)
            return p
        def tex(p,x,y,i,t):
            if k==5:return (475+103*x,464-i*12)
            if cap:return (157+105*x,456-i*11)
            return (781+x*(113 if i<4 else 88 if i<7 else 42),434-i*11-6*sin(4*t))
        if cap:rows=[(.052,.083,.114),(.057,.085,.116),(.068,.086,.117),(.094,.082,.112),(.117,.067,.095),(.127,.045,.072),(.130,.003,.008)]
        else:rows=[(.035,.096,.124),(.039,.099,.129),(.052,.099,.126),(.074,.097,.123),(.094,.091,.117),(.112,.081,.105),(.131,.064,.083),(.143,.041,.054),(.148,.003,.004)]
        m.loft(0,rows,'474b37',tex,n=30,shape=edge)
        if cap:
            m.ell(0,(0,-.114,.048),(.079,.067,.008),'6f4737',n=20,rot=R(.15,0,0))
            m.box(0,(0,-.116,.081),(.047,.006,.026),'352b23')
        else:
            m.loft(0,[(.034,.095,.123),(.036,.100,.13),(.042,.100,.13),(.046,.098,.127)],dark,n=30,shape=lambda p,a,c,i,t:p-xyz(0,0,.031*(1+c)))
            for sign in [-1,1]:
                if k!=5:
                    m.ell(0,(sign*.087,.006,.002),(.016,.04,.039),'44412f')
                    m.band(0,(sign*.079,-.04,.034),(sign*.065,-.047,-.075),.005,strap)
                    m.band(0,(sign*.065,-.047,-.075),(sign*.028,-.064,-.107),.005,strap)
                    m.box(0,(sign*.069,-.047,-.054),(.013,.014,.023),trim)
                    m.box(0,(sign*.094,0,.045),(.015,.125,.02),'302c24',rot=R(-.26,0,0))
                    for j in range(4):m.box(0,(sign*.102,-.043+.024*j,.055-.006*j),(.004,.012,.012),trim)
                else:m.ell(0,(0,-.105,.043),(.088,.059,.009),'b58a28')
            if k in [7,9]:
                m.box(0,(0,-.121,.064),(.05,.022,.051),'312f28',rot=R(-.21,0,0))
                m.box(0,(0,-.134,.064),(.027,.008,.024),'696459')
                m.box(0,(0,-.14,.065),(.019,.004,.014),'222321')
    if k in (6,8,9):
        # Kapuce, gumové těsnění a zakřivená skla pouze u uzavřených masek.
        mat='aa7826' if k==8 else '3b3b33'
        if k!=9:
            m.loft(0,[(-.142,.104,.115,0,.011),(-.11,.087,.108,0,.012),(-.035,.093,.122,0,.009),(.04,.096,.122,0,.008),(.097,.082,.096,0,.009),(.13,.045,.057,0,.009),(.135,.002,.006)],mat,n=24,fold=.037)
        m.ell(0,(0,-.087,-.024),(.084,.057,.103),dark,n=20)
        for side in (-1,1):
            m.ell(0,(side*.039,-.126,.002),(.039,.023,.035),'5e5946',n=16)
            m.ell(0,(side*.039,-.13,.002),(.034,.024,.029),'172328',n=16)
            m.ell(0,(side*.036,-.151,.011),(.014,.002,.003),'9baca5',n=10)
        m.ell(0,(0,-.135,-.061),(.047,.041,.052),'35332d',n=16)
        m.ell(0,(0,-.168,-.064),(.038,.021,.039),'171715',n=16)
        for j in range(-2,3):m.box(0,(0,-.189,-.064+j*.011),(.048,.004,.003),trim)
    return m.save()

def hand(m,j,s,gloved=False,female=False):
    leather='362e27' if gloved else '976848'
    side='242421' if gloved else '885940'
    mult=(1.143 if gloved else 1.)*(.92 if female else 1)
    # Dlaň v mírném pronaci. Prsty mají rozdílné délky a vlastní klouby.
    rows=[(-.103,.016,.034),(-.084,.022,.042),(-.054,.024,.044),(-.026,.022,.035),(-.007,.027,.033),(.024,.03,.035)]
    m.loft(j,[(z*mult,rx*mult,ry*mult) for z,rx,ry in rows],leather,n=14)
    for k in range(4):
        y=(-.031+k*.0205)*mult
        length=[.073,.08,.075,.061][k]*mult
        start=.086*mult
        radius=(.0116-.00065*k)*mult
        m.loft(j,[(-start-length*u,r*radius,r*radius*.91,s*mult*(.001-.032*u*u),y+u*.002) for u,r in [(1,.34),(.94,.82),(.78,.93),(.64,.86),(.52,1),(.29,.92),(0,1.08),(-.1,.71)]],side if k==3 else leather,n=8)
        if gloved:m.ell(j,(s*.016*mult,y,-.089*mult),(.009,.010,.018),'5a5042',n=8)
    m.ell(j,(-s*.014*mult,-.04*mult,-.066*mult),(.015*mult,.017*mult,.047*mult),leather,n=10,rot=R(-.26,s*.355,0))
    if gloved:
        m.loft(j,[(-.037,.031,.048),(-.023,.035,.048),(.036,.039,.045),(.044,.037,.042)],'272622',n=14)
        m.box(j,(s*.034,0,.005),(.014,.066,.029),'655842')
def boot(m,j,s,extra,female):
    mul=(.91 if female else 1.)*(1.094 if extra else 1)
    h='4e3b2b' if not extra else '3b3024';sole='1d1b19';seam='7f6246'
    def rows(data):
        return [(z,rx*mul,ry*mul,0,y*mul) for z,rx,ry,y in data]
    m.loft(j,rows([(-.089,.052,.137,-.063),(-.084,.059,.146,-.063),(-.062,.062,.147,-.063),(-.057,.059,.144,-.062)]),sole,n=18,power=.67)
    m.loft(j,rows([(-.061,.06,.144,-.063),(-.037,.061,.142,-.063),(-.013,.058,.129,-.054),(.004,.052,.095,-.026),(.024,.05,.077,-.012),(.053,.049,.067,.002),(.084,.048,.061,.001)]),h,n=20,power=.74,fold=.036)
    m.loft(j,rows([(-.062,.06,.146,-.063),(-.056,.061,.146,-.063)]),seam,n=16,power=.64)
    for i in range(7):
        m.box(j,(0,(-.177+.037*i)*mul,-.085),(.111*mul,.022,.012),sole)
    m.loft(j-1,[(-.395,.05*mul,.061*mul),(-.34,.055*mul,.065*mul),(-.274,.062*mul,.068*mul),(-.24,.063*mul,.069*mul)],h,n=14,fold=.06)
    for i in range(7 if extra else 5):
        z=-.391+.023*i
        slant=.006*(-1)**i
        m.band(j-1,(-.031*mul,-.059*mul,z+slant),(.031*mul,-.059*mul,z-slant),.0041,seam)
        for side in (-1,1):
            m.ell(j-1,(side*.031*mul,-.058*mul,z-slant*side),(.005,.006,.005),'76634a',n=6)
    if extra:
        m.loft(j-1,[(-.299,.065,.077),(-.284,.066,.078)],sole,n=14)
        m.box(j-1,(s*.066,0,-.292),(.009,.04,.021),'928062')
        m.ell(j,(0,-.152,-.036),(.062*mul,.061*mul,.03),'403831',n=12)
def build(name,female):
    idx=['kosile','kuze','vesta','plat','oblek'].index(name) if name not in ('boty','ruce') else 0
    f=int(female)
    m=Mesh(name+('-z' if female else '-m'),2*f+int(idx==4),female)
    if name in ('boty','ruce'):
        for index,s in [(3,-1),(9,1)]:
            if name=='boty':boot(m,index+2,s,True,female)
            else:hand(m,index+5,s,True,female)
        return m.save()
    cx,top,bottom=[[(243,13,580),(626,13,580),(1010,13,580),(245,627,1203),(234,9,576)],
                   [(234,14,589),(627,14,589),(1019,14,589),(235,642,1209),(225,8,580)]][f][idx]
    def pixel(x,t):return (cx+x,top+t*(bottom-top))
    scale=.874 if female else 1
    extra=[.94,1,1.055,1.105,1.086][idx]
    skin='bd8768' if female else 'aa7757';fabric=['645c4b','583a29','55503c','514535','98762a'][idx]
    belt='3f3023';seam='827056';metal='69604a'
    # Eliptické řezy trupu a pánve s místními souřadnicemi pro původní oděv.
    m.loft(1,[(.457,.093,.083),(.52,.086,.084,0,-.006),(.553,.069,.073,0,-.008),(.594,.06,.062,0,-.014),(.635,.053,.054,0,-.027),(.654,.049,.048,0,-.041)],'7d5037' if not female else '935c41',n=24,tex=lambda p,x,y,k,t:pixel(7*x,(.151 if female else .141)-.003*k))
    def trunk(p,x,y,i,t):
        z=p[2]
        v=.447-z*.565
        half=[51,54,60,55,59][idx]*scale
        if y>.02:return pixel(x*half*min(1.0,1.13-2.85*max(0,z-.46)),min(.434,max(.205,v)))
        return pixel(x*half*min(1.0,1.13-2.85*max(0,z-.46)),min(.434,max(.126,v)))
    r=[(-.024,.166,.122),(.016,.175,.131),(.065,.164,.125),(.096,.168,.13),(.143,.158,.123),(.171,.164,.13),(.218,.16,.13),(.282,.172,.143),(.358,.186,.149),(.401,.187,.142),(.448,.189,.127),(.485,.19,.107),(.505,.176,.09),(.531,.117,.077),(.548,.074,.068)]
    m.loft(1,[(z,x*scale*extra,y*(.91 if female else 1)*extra) for z,x,y in r],fabric,trunk,n=26,power=.83,fold=.033)
    def pelvisUV(p,x,y,k,t):return pixel(x*57,.471-p[2]*.49)
    m.loft(0,[(-.11,.139,.092),(-.075,.18,.115),(-.021,.191,.13),(.017,.19,.137),(.07,.174,.133),(.104,.164,.122)],'534838',
           pelvisUV,n=22,fold=.026)
    m.loft(0,[(.06,.182,.137),(.065,.183,.143),(.10,.178,.139),(.109,.174,.132)],belt,n=26,power=.76)
    m.box(0,(0,-.145,.084),(.079,.014,.049),'827562')
    m.box(0,(0,-.155,.084),(.06,.009,.032),'3a332a')
    # Záda a boční kapsy jsou samostatná geometrie.
    if idx:
        m.box(1,(0,.156,.284),(.305*scale,.151,.407),belt)
        m.box(1,(0,.221,.295),(.281*scale,.076,.39),fabric)
        m.box(1,(0,.26,.181),(.245*scale,.06,.126),fabric)
        m.box(1,(0,.268,.226),(.253*scale,.06,.047),belt)
        m.box(1,(0,.262,.421),(.283*scale,.046,.09),fabric)
        for j in range(4):m.box(1,(0,.264,.272+j*.031),(.221*scale,.017,.012),belt)
        for s in (-1,1):
            m.box(1,(s*.091*scale,.284,.307),(.019,.017,.326),belt)
            m.box(1,(s*.091*scale,.294,.388),(.033,.014,.038),metal)
            m.band(1,(s*.134*scale,.164,.443),(s*.127*scale,.046,.514),.022,belt)
            m.box(1,(s*.154*scale,.18,.181),(.069,.09,.181),fabric)
    if idx in [0,1,2,3,4]:
        m.loft(1,[(.49,.094,.084),(.507,.093,.092),(.54,.075,.082),(.549,.071,.077)],fabric,
            lambda p,x,y,i,t:pixel(39*x,.172-i*.009),n=20,fold=.054)
    if idx in [0,1,2,3]:
        # Šátek se vpředu skládá do cípu, u lopatek přiléhá k límci.
        def drape(p,x,y,k,t):
            f=max(0.,-y)
            p[1]-=.03*f*(1-k/14)
            p[2]+= .006*sin(2*t+.38*k)+.011*x-.061*f**3*(1-k/14)-.006
            return p
        r=[(.478,.094,.1),(.49,.111,.117),(.496,.118,.12),(.502,.117,.118),(.516,.112,.116),(.523,.105,.114),(.528,.114,.119),(.541,.107,.113),(.552,.1,.112),(.562,.102,.107),(.57,.094,.101),(.574,.072,.088)]
        m.loft(1,[(z,x*.967,y,0,-.01) for z,x,y in r],'534130',n=36,shape=drape,fold=.043,
               tex=lambda p,x,y,k,t:(627+x*(21-3*y),(764-2.09*k if female else 740-1.62*k)-x*x*10.8))
    if idx==2:
        for i in (-1,1):
            for j in (-1,1):
                x0=(.105+.071*j*.5)*i*scale
                def bagUV(p,x,y,k,t):
                    return pixel(278*(p[0]+x0)/scale,.307-p[2]*.58)
                if not female:m.box(1,(x0,-.149,.229),(.066,.06,.148),belt,rot=R(0,0,i*.16),tex=bagUV)
    if idx==3:
        for i in (-1,1):
            m.box(1,(i*.089*scale,-.127,.37),(.171*scale,.098,.214),metal,rot=R(.071,i*.056,i*.16),tex=lambda p,x,y,k,t:pixel(i*27+x*23,.235-p[2]*.5))
    for j,s in [(3,-1),(9,1)]:
        def uvLeg(p,x,y,k,t):
            z=-p[2]/.428
            return pixel(s*(31+13*z)+x*(24 if idx<2 else 27),.476+z*.222)
        def uvCalf(p,x,y,k,t):
            z=-p[2]/.428
            return pixel(s*(46+9*z)+x*(16+4*(idx>=2)),.695+z*.23)
        leg=.966 if female else 1.
        m.loft(j,[(z,rx*leg*extra,ry*leg*extra) for z,rx,ry in [(-.475,.053,.064),(-.432,.072,.077),(-.395,.075,.084),(-.371,.077,.081),(-.352,.068,.08),(-.32,.08,.081),(-.29,.078,.084),(-.212,.09,.099),(-.094,.103,.119),(-.02,.089,.121),(.04,.077,.101)]],fabric,uvLeg,n=18,fold=.055)
        m.loft(j+1,[(z,rx*leg*extra,ry*leg*extra) for z,rx,ry in [(-.311,.049,.062),(-.294,.062,.072),(-.278,.071,.077),(-.261,.059,.065),(-.244,.065,.07),(-.222,.063,.071),(-.197,.072,.082),(-.15,.074,.087),(-.125,.069,.081),(-.071,.071,.077),(-.047,.063,.064),(-.025,.074,.076),(.023,.07,.07),(.045,.047,.05)]],fabric,uvCalf,n=16,fold=.083)
        if idx>=2:
            m.ell(j+1,(0,-.065,-.025),(.064,.037,.087),belt,n=14,tex=lambda p,x,y,k,t:pixel(s*46+15*x,.699-p[2]*.43))
            m.box(j,(s*.087,-.013,-.162),(.054,.135,.164),fabric,rot=R(0,0,-s*.2),tex=lambda p,x,y,k,t:pixel(s*(58+6*x),.566-p[2]*.5))
            m.box(j,(s*.112,-.017,-.114),(.028,.137,.04),belt)
        boot(m,j+2,s,False,female)
        # Rukávy a předloktí. Rozměry respektují odlišné střihy.
        def upper(p,x,y,k,t):
            z=max(.09,(-p[2]+.051)/.372)
            center=(53+z*24)*(.827 if female else 1)
            return pixel(s*center+x*(11+7*min(z*5,1))*(.81 if female else 1),.164+z*.199)
        def lower(p,x,y,k,t):
            z=(-p[2]+.033)/.29
            center=(78+z*11)*(.846 if female else 1)
            return pixel(s*center+x*max(7,15-z*9)*(.84 if female else 1),.344+z*.125)
        r=[(-.358,.045,.046),(-.331,.057,.055),(-.301,.059,.061),(-.281,.061,.066),(-.22,.058,.069),(-.193,.064,.071),(-.127,.072,.077),(-.083,.076,.082),(-.039,.078,.082),(.007,.072,.08),(.035,.056,.067),(.052,.031,.044)]
        m.loft(j+3,[(z,rx*scale*extra,ry*scale*extra) for z,rx,ry in r],fabric,upper,n=20,fold=.043,shape=lambda p,a,c,k,t:p-xyz(0,0,.026*s*a*max(0.,(p[2]+.057)/.11)))
        short=idx in [0,2]
        m.loft(j+4,[(z,rx*scale,ry*scale) for z,rx,ry in [(-.269,.032,.031),(-.24,.032,.038),(-.199,.035,.039),(-.128,.043,.046),(-.083,.05,.053),(-.043,.051,.056),(.013,.052,.051),(.031,.035,.036)]],skin if short else fabric,lower,n=16,fold=.021 if short else .048)
        end=-.062 if short else -.224
        r=[(end-.016,.05,.052),(end,.06,.066),(end+.023,.058,.065),(end+.035,.056,.062),(-.014,.06,.064),(.023,.055,.058)]
        m.loft(j+4,[(z,rx*scale*extra,ry*scale*extra) for z,rx,ry in r],fabric,lower,n=16,fold=.046)
        if short:
            m.loft(j+4,[(-.255,.033,.036),(-.249,.035,.038),(-.228,.038,.041),(-.225,.036,.039)],'463727',n=15)
            if s==1:
                m.box(j+4,(.034,0,-.239),(.012,.035,.037),'77694e')
                m.box(j+4,(.04,0,-.239),(.005,.028,.029),'232824')
        if idx==3:
            m.ell(j+3,(s*.024,0,-.044),(.091,.109,.115),metal,n=16,tex=lambda p,x,y,k,t:pixel(s*70+8*x,.215-p[2]*.39))
        hand(m,j+5,s,False,female)
    return m.save()
if __name__=='__main__':
    text='// Vygenerováno v tools/les/clovek.py z původních podkladů hry.\n'
    text+=face(False)+face(True)+face(False,True)+''.join(hat(i) for i in range(2,10))
    for prefix in ('kosile','kuze','vesta','plat','oblek','boty','ruce'):
        for female in (False,True):text+=build(prefix,female)
    (assets/'modely-hrdina2.js').write_text(text)
