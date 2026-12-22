"""Obr: vysochané tělo na původní kostře. Blender jako modul bpy, scikit-image, scipy, OpenCV.
python3 tools/les/obr/obr.py, pak mutace.py obr a zaloha.py obr
"""
from sculpt import *
c=Char('lidstvo','obr'); 
BIG={5:1.13,11:1.13,6:1.14,12:1.14,8:1.12,14:1.12}
def C(b,a,e,r1,r2=None,**k):
    f=BIG.get(b,1); c.cap(b,a,e,r1*f,None if r2 is None else r2*f,**k)
# hlava zvednutá, aby byl při pohledu shora vidět obličej
_a=-.66; _R=1.17*np.array([[1,0,0],[0,cos(_a),-sin(_a)],[0,sin(_a),cos(_a)]]); _o=c.M[1][:3,3].copy(); c.S=c.M.copy()
for _b in (1,2): c.S[_b][:3,:3]=_R@c.M[_b][:3,:3]; c.S[_b][:3,3]=_R@(c.M[_b][:3,3]-_o)+_o+np.array([0,-.045,.05])
# trup
C(0,(0,.01,.02),(0,-.01,.12),.17,.18); C(0,(0,-.02,.12),(0,-.025,.32),.195,.222); C(0,(-.14,.01,.45),(.14,.01,.45),.215); C(0,(-.2,.07,.59),(.2,.07,.59),.185,k=.05); C(0,(0,.12,.6),(0,.02,.7),.15,.13,k=.06)
C(0,(0,.0,.68),(0,-.2,.73),.135,.12,k=.05)
for s in(-1,1):
    C(0,(s*.085,-.165,.485),(s*.23,-.12,.535),.108,.1,k=.012); C(0,(s*.07,-.02,.72),(s*.31,.02,.64),.105,.115,k=.025); C(0,(s*.22,.08,.46),(s*.12,.05,.2),.115,.07,k=.02)
    C(0,(s*.13,.15,.55),(s*.1,.14,.4),.1,.07,k=.016); C(0,(s*.095,.09,.0),(s*.09,.08,-.05),.115,k=.03)
    for i in range(3): C(0,(s*.052,-.185+.008*i,.36-.083*i),(s*.06,-.183+.008*i,.35-.083*i),.052,k=.007)
    for i in range(4): C(0,(s*(.13+.012*i),-.125+.012*i,.385-.05*i),(s*(.19+.0*i),-.05,.4-.055*i),.036,.03,k=.008)
    C(0,(s*.03,-.16,.62),(s*.17,-.1,.63),.028,.03,k=.02)
    C(0,(s*.07,-.13,.62),(s*.06,-.24,.72),.035,.03,k=.02)
# hlava
H=1
C(H,(0,.03,.07),(0,-.02,.085),.118,.112,k=.02); C(H,(0,.05,.0),(0,.0,-.03),.11,.1,k=.03); C(H,(-.068,-.108,.058),(-.02,-.13,.045),.034,.03,k=.012); C(H,(.068,-.108,.058),(.02,-.13,.045),.034,.03,k=.012)
C(H,(0,-.1,.02),(0,-.145,.005),.04,.03,k=.015); C(H,(-.014,-.155,.0),(.014,-.155,.0),.02,k=.01); C(H,(-.05,-.115,-.035),(.05,-.115,-.035),.042,k=.018)
for s in(-1,1):
    C(H,(s*.095,-.055,.0),(s*.06,-.115,-.012),.034,.03,k=.015); C(H,(s*.118,.02,.03),(s*.142,.045,.05),.022,.01,k=.012)
    C(H,(s*.03,-.13,.09),(s*.085,-.08,.12),.018,.02,k=.02); C(H,(s*.045,-.15,.022),(s*.047,-.12,.022),.02,k=.012,cut=True); C(H,(s*.011,-.18,-.006),(s*.012,-.16,.0),.0065,k=.004,cut=True)
C(H,(-.04,-.18,-.083),(.04,-.18,-.083),.026,k=.012,cut=True); C(H,(0,-.17,-.09),(0,-.06,-.085),.05,.04,k=.012,cut=True)
J=2
for s in(-1,1): C(J,(s*.088,.03,.0),(s*.062,-.1,-.045),.042,.038,k=.012); C(J,(s*.08,.03,.02),(s*.095,.0,-.02),.042,.036,k=.014)
C(J,(-.045,-.13,-.055),(.045,-.13,-.055),.036,k=.012); C(J,(0,-.15,-.075),(0,-.1,-.085),.03,.04,k=.02); C(J,(0,-.1,-.075),(0,.02,-.06),.05,k=.02)
# končetiny
for s,(U,L,T,K,Pa,F) in((-1,(3,4,5,6,7,8)),(1,(9,10,11,12,13,14))):
    g=1.42 if s<0 else 1.3
    C(U,(-s*.03,.0,.03),(s*.035,0,-.1),.125*g,.105*g,k=.035); C(U,(s*.04,-.05,.0),(s*.045,-.035,-.14),.085*g,.062*g,k=.01); C(U,(s*.04,.05,.0),(s*.045,.04,-.14),.085*g,.062*g,k=.01)
    C(U,(0,0,0),(0,0,-.373),.08*g,.066*g); C(U,(0,-.06,-.17),(0,-.05,-.28),.078*g,.058*g,k=.01); C(U,(s*.025,.048,-.13),(0,.045,-.3),.078*g,.054*g,k=.01)
    C(L,(0,0,0),(0,0,-.397),.075*g,.056*g); C(L,(s*.035,-.015,-.04),(s*.012,-.01,-.2),.076*g,.052*g,k=.01); C(L,(-s*.03,.015,-.06),(-s*.01,.01,-.22),.07*g,.047*g,k=.01); C(L,(0,.045,.015),(0,.04,-.02),.04*g,k=.02)
    C(Pa,(0,0,.03),(0,-.005,-.07),.056*g,.062*g,k=.025); C(Pa,(-.045,-.005,-.085),(.045,-.005,-.085),.045*g,k=.02)
    for q in range(4):
        x=(q-1.5)*.036*g; l=(.9,1,.97,.82)[q if s>0 else 3-q]; k0=(x,-.005,-.1); k1=(x*1.25,-.02,-.1-.075*l); k2=(x*1.3,-.055,-.1-.14*l); k3=(x*1.25,-.09,-.1-.185*l)
        C(Pa,k0,k1,.026*g,.024*g,k=.01); C(Pa,k1,k2,.025*g,.021*g,k=.006); C(Pa,k2,k3,.022*g,.016*g,k=.006); V,Fc=horn((k3[0],k3[1]+.004,k3[2]+.004),(0,-.034,-.032),.014*g,(0,-.1,-.4),7,4,0); c.piece(Pa,V,Fc,'claw')
    t0=(-s*.05,-.02,-.02); t1=(-s*.095,-.06,-.075); t2=(-s*.1,-.1,-.125); C(Pa,t0,t1,.034*g,.027*g,k=.015); C(Pa,t1,t2,.027*g,.019*g,k=.008); V,Fc=horn(t2,(0,-.03,-.035),.016*g,(0,-.1,-.3),7,4,0); c.piece(Pa,V,Fc,'claw')
    C(T,(0,0,0),(0,0,-.423),.135,.082,g='leg'); C(T,(s*.03,-.065,-.08),(s*.01,-.05,-.34),.09,.066,k=.02,g='leg'); C(T,(-s*.04,-.045,-.1),(-s*.025,-.045,-.36),.078,.052,k=.02,g='leg'); C(T,(0,.06,-.08),(0,.05,-.36),.09,.052,k=.02,g='leg')
    C(K,(0,-.045,.01),(0,-.05,-.02),.056,k=.02); C(K,(0,0,0),(0,0,-.37),.084,.06); C(K,(s*.025,.05,-.07),(s*.012,.035,-.22),.084,.05,k=.01); C(K,(-s*.025,.05,-.08),(-s*.012,.035,-.24),.078,.046,k=.01); C(K,(0,-.035,-.05),(0,-.02,-.33),.036,.03,k=.02)
    C(F,(0,.035,.1),(0,.045,.03),.056,.052,k=.03); C(F,(0,.02,.055),(0,-.12,.035),.068,.058,k=.03)
    for q in range(3):
        x=(q-1)*.052; C(F,(x*.8,-.11,.035),(x*1.15,-.19-.012*(q==1),.024),.034,.028,k=.01); V,Fc=horn((x*1.17,-.21-.012*(q==1),.028),(x*.1,-.055,-.016),.018,(0,0,-.1),7,4,0); c.piece(F,V,Fc,'claw')
# hrbolky a nádory na pravém rameni a zádech
r=random.Random(5)
for i in range(16): a=r.uniform(-1.2,2.4); C(3,(-.06-.09*cos(a)*r.random(),.1*sin(a),.09-.15*r.random()),(-.06-.09*cos(a),.1*sin(a),.08-.15*r.random()),r.uniform(.02,.042),k=.012)
for i in range(16): C(0,(r.uniform(-.24,.12),.17+r.uniform(0,.06),r.uniform(.42,.7)),(r.uniform(-.24,.12),.17,r.uniform(.42,.7)),.022,k=.02)
isleg=lambda p:p[6]=='leg'
def skin_d(X):
    a=fbm(X,9,3); rg=np.abs(nz(X,16,1)-.5); ve=np.abs(nz(X,8,2)-.5); w=np.abs(nz(X*np.array([1,1,2.6]),24,3)-.5)
    arm=ss(.26,.34,np.abs(X[:,0]))
    return -.011*(a-.5)-.005*np.exp(-(ve/.03)**2)*(.35+.65*arm)+.005*np.exp(-(rg/.035)**2)+.0022*np.exp(-(w/.05)**2)-.004*(nz(X,55,0)-.5)
V,F=c.mesh(.0052,disp=skin_d); print('kůže',len(V))
# kalhoty: rozšířené nohy + pás, roztrhaný lem
b0,b1_=np.linalg.inv(c.M[5]),np.linalg.inv(c.M[11]); inv0=np.linalg.inv(c.M[0])
def psel(p): return p[6]=='leg' or (p[0]==0 and max(p[1][2],p[2][2])<.79)
def pclip(X):
    h=np.c_[X,np.ones(len(X))]; zb=(h@inv0.T)[:,2]; top=(zb-.105-.012*np.sin(9*X[:,0]))*.8
    zl=np.where(X[:,0]<0,(h@b0.T)[:,2],(h@b1_.T)[:,2]); an=np.arctan2(X[:,1]+.07,np.abs(X[:,0]+.0)-.16)
    hem=-.33+.07*np.sin(5*an+X[:,0]*3)+.16*(nz(X*np.array([1,1,.25]),17,2)-.5)+np.where(X[:,0]<0,.1,0.); return np.maximum(top,(hem-zl)*.8)
def pd(X):
    f=nz(X*np.array([1.,1,1.7])+.05*np.c_[nz(X,6),nz(X,6,1),nz(X,6,2)],15,1); return -.016*(f-.5)-.012*(np.abs(nz(X*np.array([.6,.6,1.8]),13,3)-.5)-.12)-.003*(nz(X,60)-.5)
V2,F2=c.mesh(.0055,sel=psel,grow=.019,disp=pd,clip=pclip); print('kalhoty',len(V2))
# kůži schovanou pod látkou vyhodit
dp=c.field(V.astype(np.float32),psel,.019); dp=np.maximum(dp,pclip(V)); keep=~(dp[F]<-.028).all(1)
F=F[keep]; u=np.unique(F); m_=np.full(len(V),-1); m_[u]=np.arange(len(u)); V=V[u]; F=m_[F]
P=c.piece
def snap(pts,off=.012,n=26):
    p=np.array(pts,float); t=np.linspace(0,len(p)-1,n); q=np.stack([np.interp(t,range(len(p)),p[:,i]) for i in range(3)],1); W=(c.M[0][:3,:3]@q.T).T+c.M[0][:3,3]
    body=lambda X:c.field(X.astype(np.float32)[:,None],lambda p:p[0] in(0,)).ravel()
    for _ in range(14):
        d=body(W)-off; g=np.stack([(body(W+np.eye(3)[i]*.004)-body(W-np.eye(3)[i]*.004))/.008 for i in range(3)],1); g/=np.maximum(np.linalg.norm(g,axis=1,keepdims=True),.3); W=W-g*np.clip(d,-.04,.04)[:,None]
    b=np.linalg.inv(c.M[0]); return (b[:3,:3]@W.T).T+b[:3,3]
# oči, zuby, rohy
for s in(-1,1): P(H,*ball((s*.045,-.122,.022),.0125,8,6),'eye',(255,120,24))
for i in range(7):
    x=(i-3)*.0165; big=i in(1,5); P(H,*horn((x,-.142+abs(i-3)*.006,-.052),(0,-.004,-.05 if big else -.026),.0095 if big else .008,(0,.05,0),6,3,.1,i),'tooth')
for i in range(8):
    x=(i-3.5)*.0165; P(J,*horn((x,-.142+abs(i-3.5)*.007,-.034),(0,-.004,.026+.008*(i%2)),.0082,(0,0,0),6,3,.1,i),'tooth')
for s in(-1,1): P(J,*horn((s*.062,-.128,-.03),(s*.012,-.03,.082),.0155,(s*.02,.35,.05),8,5,.08,3),'tooth')
for s in(-1,1): P(H,*horn((s*.078,-.02,.15),(s*.085,.05,.11),.034,(0,.5,.1),8,5,.12,7),'bone')
r=random.Random(11)
for i in range(6):
    t=i/5; P(0,*horn((r.uniform(-.015,.015),.225+.04*sin(pi*t),.76-.46*t),(r.uniform(-.02,.02),.16+.03*sin(pi*t),.17-.10*t),.05-.014*t,(0,.05,.35),8,5,.12,i),'bone')
for s_ in(-1,1):
    for i in range(3):
        P(0,*horn((s_*(.15+.075*i),.17-.03*i,.765-.05*i),(s_*(.05+.05*i),.13-.02*i,.25-.05*i),.054-.007*i,(s_*.1,.05,.12),8,5,.12,40+i+9*(s_>0)),'bone')
for i in range(5): P(3,*horn((-.075-.03*i,.05-.03*i,.13-.045*i),(-.09-.03*i,.03,.2-.035*i),.043-.004*i,(-.12,.05,.1),8,5,.12,i+20),'bone')
for i in range(4): P(4,*horn((-.07,.05,-.06-.05*i),(-.10,.09,.06),.028-.003*i,(0,.1,.4),7,4,.14,i+30),'bone')
# pneumatika jako nárameník + popruhy, opasek, spona, řetěz
def tyre(m,R=.15,r_=.05):
    V=[];F=[];n,k=44,8
    for i in range(n):
        for j in range(k):
            a,b=2*pi*i/n,2*pi*j/k; q=r_*(1+(.2 if i%4<2 else 0)*(cos(b)>.3)); V.append(((R+q*cos(b))*cos(a),(R+q*cos(b))*sin(a),1.05*q*sin(b))); F.append((i*k+j,(i+1)%n*k+j,(i+1)%n*k+(j+1)%k,i*k+(j+1)%k))
    V=np.array(V); return (m[:3,:3]@V.T).T+m[:3,3],F
def plate(m,rx,ry,rz,a1,t=.011,n=20,k=6):
    V=[];F=[]
    for o in (0,t):
        for j in range(k+1):
            a=.02+(a1-.02)*j/k
            for i in range(n):
                b=2*pi*i/n; w=1+(.05 if j==k else 0)-.03*(i%5==0)*(j==k); V.append(((rx+o)*sin(a)*cos(b)*w,(ry+o)*sin(a)*sin(b)*w,(rz+o)*cos(a)))
    L=(k+1)*n
    for q,o in ((0,0),(1,L)):
        for j in range(k):
            for i in range(n): f=(o+j*n+i,o+(j+1)*n+i,o+(j+1)*n+(i+1)%n,o+j*n+(i+1)%n); F.append(f if q else f[::-1])
    F+=[(k*n+i,k*n+(i+1)%n,L+k*n+(i+1)%n,L+k*n+i) for i in range(n)]; V=np.array(V); return (m[:3,:3]@V.T).T+m[:3,3],F
P(9,*plate(rt(.055,0,-.075,0,.75,0),.165,.168,.13,1.35),'plate'); P(9,*plate(rt(.04,0,-.0,0,.5,0),.162,.166,.135,1.3),'plate')
for i in range(9):
    a=-1.7+i*.42; m=rt(.04,0,0,0,.5,0); q=np.array([.166*sin(1.12)*cos(a),.17*sin(1.12)*sin(a),.142*cos(1.12)]); P(9,*ball((m[:3,:3]@q)+m[:3,3],.0095,7,5),'metal')
for i in range(3): m=rt(.04,0,0,0,.5,0); q=np.array([.03+.05*i,(i-1)*.07,.13]); V_,F_=horn(m[:3,:3]@q+m[:3,3],(.085+.03*i,(i-1)*.04,.15),.032,(0,0,0),7,3,.02,i); P(9,V_,F_,'metal')
def loop(rx,ry,z,cy=0,til=0,n=28): return [(rx*cos(a),cy+ry*sin(a),z+til*cos(a)) for a in np.linspace(0,2*pi,n,endpoint=False)]
P(0,*ring(np.vstack([snap(loop(.24,.24,.112,0,.004,32),.03,32)]),.013,6,True,2.4),'leather'); P(0,*slab(.09,.02,.075,rt(.02,-.228,.115,0,.08,0),.25),'metal'); P(0,*slab(.05,.012,.04,rt(.02,-.24,.115,0,.08,0),.25),'rust')
for x,z in((-.12,.1),(.14,.1)): P(0,*slab(.058,.035,.078,rt(x*1.05,-.2,z-.02,0,0,-.6 if x<0 else .65),.2),'leather')
strap=[(.27,-.03,.735),(.2,-.17,.66),(.1,-.255,.55),(-.02,-.25,.42),(-.12,-.215,.3),(-.2,-.13,.18),(-.22,.0,.13)]; P(0,*ring(snap(strap),.0105,6,False,2.3),'leather')
back=[(.27,-.03,.735),(.25,.12,.68),(.14,.25,.55),(.0,.25,.4),(-.12,.2,.25),(-.2,.1,.15)]; P(0,*ring(snap(back),.0105,6,False,2.3),'leather')
sb=snap(strap); m_buckle=rt(*(sb[9]+np.array([0,-.012,0])),.2,.7,.1); P(0,*slab(.05,.014,.05,m_buckle,.25),'metal')
def chain(b,cx,cy,z,rx,ry,n):
    for i in range(n):
        a=2*pi*i/n; q=[(.017*cos(t),.0095*sin(t),0) for t in np.linspace(0,2*pi,8,endpoint=False)]; V_,F_=ring(q,.0045,5); m=rt(cx+rx*cos(a),cy+ry*sin(a),z,(i%2)*1.57,0,a+pi/2); P(b,(m[:3,:3]@np.array(V_).T).T+m[:3,3],F_,'metal')
chain(10,0,0,-.33,.073,.073,14); chain(10,0,0,-.355,.07,.07,14)
for i in range(6):
    q=[(.017*cos(t),.0095*sin(t),0) for t in np.linspace(0,2*pi,8,endpoint=False)]; V_,F_=ring(q,.0045,5); m=rt(.072,.02,-.37-.027*i,(i%2)*1.57,1.57,0); P(10,(m[:3,:3]@np.array(V_).T).T+m[:3,3],F_,'metal')
def bandage(b,z0,n,rx): 
    for i in range(n): P(b,*ring(loop(rx-.0015*i,rx-.0015*i,z0-.021*i,0,.007*(-1)**i,20),.0085,5,True,1.7),'cloth')
bandage(12,-.24,5,.066)
# ---- materiály
def skinm(n):
    p=n.z(); big=n.noise(4.5,8,.66); f=n.noise(48,5,.6); cv=cav(n)
    col=n.ramp(big,(.26,'8a6a52'),(.42,'bd9676'),(.56,'d8b594'),(.7,'c2a888'),(.84,'9c9870'))
    raw=n.ramp(n.noise(3.1,6,.62,None,.6),(.55,0),(.66,1)); col=n.mix(n.math('MULTIPLY',raw,.9),col,n.ramp(f,(.3,'8a2c22'),(.7,'d0644a')))
    ve=n.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); n.l(n.pos,ve.inputs['Vector']); ve.inputs['Scale'].default_value=15; col=n.mix(n.math('MULTIPLY',n.ramp(ve.outputs[0],(0,.6),(.07,0)),n.ramp(n.noise(5),(.45,0),(.6,1))),col,'4a3546')
    sp=n.ramp(n.noise(70,3),(.6,0),(.7,.7)); col=n.mix(sp,col,'4b3626')
    # špinavé ruce a chodidla, tmavší záda
    low=n.math('SUBTRACT',1,n.math('DIVIDE',p[2],.2),True); col=n.mix(n.math('MULTIPLY',low,.75),col,'4e3c2a')
    bk=n.ramp(n.math('ADD',n.math('MULTIPLY',p[1],2.2),.5),(.55,0),(1,.15)); col=n.mix(bk,col,'6d6646')
    col=n.mix(.55,col,n.ramp(f,(.28,.6),(.7,1.0)),'MULTIPLY')
    col=n.mix(n.ramp(cv,(.40,.9),(.493,0)),col,'2a1712'); col=n.mix(n.ramp(cv,(.507,0),(.56,.6)),col,'f0dcb0')
    col=n.mix(1,col,n.ramp(n.ao(.13),(.12,.42),(.75,1)),'MULTIPLY'); return col,n.math('ADD',n.math('MULTIPLY',n.ramp(cv,(.4,0),(.6,1)),.65),n.math('MULTIPLY',f,.35))
def simple(a,b,c2,sc=14,edge='c9b68e',e=.6,scr=None):
    def f(n):
        x=n.noise(sc,8,.68); y=n.noise(sc*6,4); cv=cav(n); col=n.ramp(x,(.28,a),(.5,b),(.74,c2)); col=n.mix(.5,col,n.ramp(y,(.3,.4),(.7,1)),'MULTIPLY')
        if scr: col=n.mix(n.ramp(n.noise(sc*.6,7,.7),(.5,0),(.56,1)),col,scr)
        col=n.mix(n.ramp(cv,(.51,0),(.6,e)),col,edge); col=n.mix(n.ramp(cv,(.4,.8),(.49,0)),col,'140e0a'); col=n.mix(1,col,n.ramp(n.ao(.08),(.1,.32),(.85,1)),'MULTIPLY')
        return col,n.math('ADD',n.math('MULTIPLY',y,.5),n.math('MULTIPLY',x,.5))
    return f
def clothm(n):
    c1,h=simple('4a3524','80603f','a5835a',9,'cba878',.6)(n); g=n.z(); wv=n.math('MULTIPLY',n.math('ADD',n.math('SINE',n.math('MULTIPLY',g[2],700)),1),.5); return n.mix(.25,c1,n.ramp(wv,(0,.5),(1,1)),'MULTIPLY'),h
MT=dict(skin=bmat('skin',skinm),cloth=bmat('cloth',clothm),bone=bmat('bone',simple('8a6a42','cdb487','f0dfb4',9,'fff2cc',.3)),tooth=bmat('tooth',simple('6b4d25','a98a4c','cdb878',30,'e8d8a0',.2)),claw=bmat('claw',simple('1d1510','3f2f22','6b5238',22,'8d765a',.2)),
  leather=bmat('leather',simple('3f2414','673d22','84532f',13,'a87a50',.1)),plate=bmat('plate',simple('2a211b','564a3f','766c5e',9,'b0a48c',.2,'4f2816')),metal=bmat('metal',simple('4a463d','7d786b','a09a88',16,'cfcabb',.2,'6b351b')),rust=bmat('rust',simple('4a2412','7f4020','a05c30',16,'d08a50',.15)),rubber=bmat('rubber',simple('1c1c1d','35332f','55514a',18,'7d766a',.5)),eye=bmat('eye',simple('ffb03a','ffb03a','ffb03a')))
if __name__=='__main__':
    import tempfile
    tmp=tempfile.mkdtemp()+'/obr'
    bake(c,[('kuze',V,F,'skin',11000,None),('kalhoty',V2,F2,'cloth',3000,psel)],tmp,MT)
    import shutil
    pack=A+'modely-lidstvo.js';text=open(pack).read()
    code=base64.b64encode(open(tmp+'.gz','rb').read()).decode()
    text,n=re.subn(r"(PPTela\.add\('obr',')[^']+(')",lambda m:m[1]+code+m[2],text);assert n==1
    open(pack,'w').write(text);shutil.copy(tmp+'.webp',A+'tvor-obr.webp')
