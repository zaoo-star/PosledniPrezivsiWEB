from sculpt import *
import sculpt,sys
def valec(a,e,r0,r1=None,n=14,cap=True):
    a,e=np.array(a,float),np.array(e,float); r1=r0 if r1 is None else r1; z=(e-a)/np.linalg.norm(e-a); u=np.cross(z,(0,0,1) if abs(z[2])<.95 else (1,0,0)); u/=np.linalg.norm(u); v=np.cross(z,u); t=np.linspace(0,2*pi,n,endpoint=False); c=np.outer(np.cos(t),u)+np.outer(np.sin(t),v)
    b=min(r0,r1,np.linalg.norm(e-a)/2)*.14; V=np.vstack([a+c*(r0-b),a+z*b+c*r0,e-z*b+c*r1,e+c*(r1-b)]); F=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(3) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(3*n,4*n))]; return V,F
class Rob:
    def __init__(s,name):
        sculpt.GRADE=[.98,.95,.9]; s.c=Char('tvory',name); s.O=[m[:3,3].copy() for m in s.c.M]; s.c.S=np.stack([np.eye(4)]*len(s.O)); s.r=random.Random(5)
    def bx(s,b,p,z,m,rx=0,ry=0,rz=0,bev=.16): s.c.piece(b,*slab(*z,rt(*p,rx,ry,rz),bev),m)
    def cy(s,b,a,e,r0,m,r1=None,n=14): s.c.piece(b,*valec(a,e,r0,r1,n),m)
    def tu(s,b,pts,r,m,n=6):
        p=np.array(pts,float); t=np.linspace(0,len(p)-1,max(6,len(p)*4)); from scipy.interpolate import PchipInterpolator as I; q=np.stack([I(range(len(p)),p[:,i])(t) for i in range(3)],1); V,F=ring(q,r,n,False); s.c.piece(b,V,F,m)
    def ba(s,b,p,r,m,emit=0,n=12,k=8,sq=(1,1,1)): s.c.piece(b,*ball(p,r,n,k,sq),m,emit)
    def nyty(s,b,p0,p1,n,r=.011):
        p0,p1=np.array(p0),np.array(p1); [s.ba(b,p0+(p1-p0)*(i+.5)/n,r,'kov',0,6,4) for i in range(n)]
def vrsek(R,b,z,barva,kulomet=True):
    "otočná hlava se senzory; z je spodek, předek míří na -y"
    r=R.r
    R.cy(b,(0,0,z-.02),(0,0,z+.07),.3,'tma',.27,18); R.cy(b,(0,0,z+.05),(0,0,z+.1),.33,'kov',.31,20)
    R.bx(b,(0,.0,z+.29),(.74,.72,.36),barva,bev=.3); R.bx(b,(0,-.33,z+.25),(.6,.2,.26),barva,rx=-.42,bev=.2); R.bx(b,(0,.05,z+.5),(.58,.56,.1),barva,bev=.3)
    # pancéřové pláty s nýty
    for s in(-1,1):
        R.bx(b,(s*.385,.03,z+.29),(.05,.6,.3),'plat',ry=s*.1,bev=.2); R.nyty(b,(s*.418,-.24,z+.4),(s*.418,.3,z+.4),5); R.nyty(b,(s*.405,-.24,z+.18),(s*.405,.3,z+.18),5)
        R.bx(b,(s*.2,-.415,z+.36),(.2,.035,.17),'plat',rx=-.42,bev=.2)
    # senzor: velké oko v ohradě a dvě malá
    R.cy(b,(0,-.36,z+.29),(0,-.5,z+.31),.135,'tma',.125,18); R.cy(b,(0,-.44,z+.3),(0,-.525,z+.315),.142,'kov',.15,18); R.cy(b,(0,-.49,z+.31),(0,-.515,z+.314),.1,'tma',.1,16); R.ba(b,(0,-.495,z+.31),.066,'oko',(255,54,22),12,8,(1,.7,1))
    for i in range(3): a=2.1*i+.5; R.bx(b,(.125*cos(a),-.53,z+.312+.125*sin(a)),(.03,.03,.03),'kov',rz=0)
    for s in(-1,1): R.cy(b,(s*.2,-.4,z+.2),(s*.2,-.465,z+.21),.04,'tma',.04,10); R.ba(b,(s*.2,-.462,z+.21),.024,'oko',(255,170,60),8,6)
    [R.bx(b,((i-2)*.07,-.43,z+.115),(.045,.03,.075),'tma',rx=-.3) for i in range(5)]
    # chladič, výfuky, bedna, antény
    [R.bx(b,(0,.37,z+.17+.05*i),(.5,.05,.026),'tma',rx=.4) for i in range(5)]; R.bx(b,(0,.355,z+.28),(.56,.05,.3),'kov',bev=.2)
    for s in(-1,1): R.tu(b,[(s*.2,.36,z+.36),(s*.24,.46,z+.42),(s*.24,.47,z+.62)],.04,'rez',8); R.cy(b,(s*.24,.47,z+.6),(s*.24,.47,z+.68),.05,'rez',.055,10)
    R.bx(b,(.13,.14,z+.61),(.26,.32,.14),'zelena',rz=.06,bev=.12); R.bx(b,(.13,.14,z+.685),(.28,.05,.02),'kuze',rz=.06); R.bx(b,(.13,-.02,z+.6),(.06,.02,.06),'kov',rz=.06)
    R.tu(b,[(-.2,.22,z+.55),(-.2,.225,z+.75),(-.215,.25,z+.99)],.0095,'tma',5); R.tu(b,[(-.27,.2,z+.55),(-.28,.2,z+.8)],.0075,'tma',5); R.ba(b,(-.215,.25,z+.99),.016,'kov',0,6,4)
    R.cy(b,(-.17,-.05,z+.55),(-.17,-.05,z+.62),.085,'plat',.08,14); R.bx(b,(-.17,-.11,z+.635),(.08,.03,.016),'kov')
    if kulomet:
        x=.55; R.bx(b,(.45,.02,z+.3),(.12,.16,.14),'kov'); R.bx(b,(x,.06,z+.29),(.15,.36,.19),'plat',bev=.16); R.cy(b,(x,-.1,z+.29),(x,-.2,z+.29),.075,'tma',.07,12)
        for i in range(6): a=i*pi/3; R.cy(b,(x+.042*cos(a),-.18,z+.29+.042*sin(a)),(x+.042*cos(a),-.6,z+.29+.042*sin(a)),.0155,'tma',.0155,7)
        for y in(-.3,-.44,-.575): R.cy(b,(x,y,z+.29),(x,y-.025,z+.29),.066,'kov',.066,14)
        R.tu(b,[(x-.02,.12,z+.38),(x-.02,.14,z+.47),(.4,.17,z+.5),(.33,.16,z+.46)],.028,'mosaz',6)
        x=-.55; R.bx(b,(-.45,.04,z+.3),(.12,.16,.12),'kov'); R.bx(b,(x,.04,z+.32),(.2,.44,.26),'zelena',bev=.1)
        for i in(-1,1):
            for k in(-1,1): R.cy(b,(x+i*.048,-.17,z+.32+k*.06),(x+i*.048,-.2,z+.32+k*.06),.045,'tma',.045,10); R.ba(b,(x+i*.048,-.185,z+.32+k*.06),.03,'rez',0,8,5,(1,1.4,1))
        R.nyty(b,(-.655,-.14,z+.42),(-.655,.22,z+.42),4)
    for s in(-1,1): R.tu(b,[(s*.3,.3,z+.12),(s*.44,.34,z+.06),(s*.4,.2,z-.02),(s*.24,.16,z-.03)],.019,'kabel',6); R.tu(b,[(s*.26,-.3,z+.1),(s*.35,-.36,z+.02),(s*.28,-.24,z-.05)],.015,'kabel2',6)
def materialy(col):
    def lak(a,b_,d,rust=.5):
        def f(n):
            x=n.noise(7,8,.68); y=n.noise(60,4); cv=cav(n); c=n.ramp(x,(.3,a),(.5,b_),(.72,d)); c=n.mix(.4,c,n.ramp(y,(.3,.5),(.7,1)),'MULTIPLY')
            ch=n.noise(5.2,9,.74); m=n.ramp(ch,(rust,0),(rust+.03,1)); c=n.mix(m,c,n.ramp(n.noise(26,6,.7),(.3,'41271a'),(.52,'6d4126'),(.74,'96623a')))
            ed=n.ramp(ch,(rust-.03,0),(rust-.008,1),(rust,0)); c=n.mix(n.math('MULTIPLY',ed,.6),c,'9d9687'); m2=n.n('Mapping'); n.l(n.pos,m2.inputs['Vector']); m2.inputs['Scale'].default_value=(1,1,.12); st=n.noise(17,4,.6,m2.outputs[0]); c=n.mix(n.ramp(st,(.55,0),(.75,.6)),c,'3a2113')
            c=n.mix(n.ramp(cv,(.4,.8),(.49,0)),c,'100b08'); c=n.mix(1,c,n.ramp(n.ao(.1),(.1,.3),(.8,1)),'MULTIPLY'); return c,n.math('ADD',n.math('MULTIPLY',y,.4),n.math('MULTIPLY',ch,.6))
        return f
    s=lambda a,b,c2,sc=14,e='c9b68e',_=0,scr=None:simple(a,b,c2,sc,e,0,scr)
    return dict(lak=bmat('lak',lak(*col)),plat=bmat('plat',lak('4a4842','6b675c','8b8677',.62)),zelena=bmat('zelena',lak('3c4530','59633f','7b8559',.62)),kov=bmat('kov',s('3d3a35','6d685d','989080',18,'c9c2b0',.35,'5a3018')),tma=bmat('tma',s('12100f','25221f','3a3632',22,'7d776c',.25)),rez=bmat('rez',s('3a1c0e','6e3819','97562a',14,'c08548',.2)),
      kabel=bmat('kabel',s('151313','262220','3a3430',22,'5c554c',.1)),kabel2=bmat('kabel2',s('3d120c','6d2115','8f3a24',22,'a86048',.1)),mosaz=bmat('mosaz',s('4a3512','8a6a28','b8964a',26,'e8cc84',.3)),kuze=bmat('kuze',s('2f1d12','4e321f','6d4a2e',18,'8d6a48',.1)),oko=bmat('oko',s('ff5522','ff5522','ff5522')),pytel=bmat('pytel',s('5a4a32','877250','ab9670',12,'c8b58c',.15)),zlut=bmat('zlut',lak('7a5718','ac8026','cda03a',.6)))
def stroj():
    R=Rob('stroj'); O=R.O; b=0
    R.bx(0,(0,0,.67),(.66,.74,.2),'lak',bev=.3); R.bx(0,(0,0,.56),(.46,.54,.1),'tma',bev=.3); R.cy(0,(0,0,.74),(0,0,.82),.28,'kov',.26,18)
    for s in(-1,1): R.bx(0,(s*.33,0,.69),(.05,.4,.17),'plat',bev=.2); R.nyty(0,(s*.36,-.17,.75),(s*.36,.17,.75),4); R.bx(0,(0,s*.385,.67),(.42,.045,.15),'zlut' if s<0 else 'plat',bev=.2)
    [R.tu(0,[(x,.1,.53),(x*1.5,.22,.46),(x*.6,.34,.55)],.017,'kabel') for x in(-.14,.05,.17)]
    vrsek(R,1,.78,'lak')
    for q in range(4):
        k=2+7*q; j=[O[k+i] for i in range(7)]; s=np.sign(j[6][0]); a,kn,an,ft=j[0],j[2],j[4],j[6]
        d1=(kn-a); d1/=np.linalg.norm(d1); d2=(an-kn)/np.linalg.norm(an-kn); d3=(ft-an)/np.linalg.norm(ft-an); hz=np.array([d1[1],-d1[0],0]); hz/=np.linalg.norm(hz)
        ang=math.atan2(d1[1],d1[0]); pit=math.atan2(d1[2],math.hypot(d1[0],d1[1]))
        R.cy(k,a-hz*.13,a+hz*.13,.115,'kov',.115,16); R.cy(k,a-hz*.15,a+hz*.15,.06,'tma',.06,12)
        # stehno: dvojitý nosník, píst, pancíř
        for g in(-1,1): R.tu(k+1,[a+hz*.07*g+d1*.02,a+hz*.075*g+d1*.2,kn+hz*.07*g-d1*.02],.034,'kov',7)
        m=(a+kn)/2; R.bx(k+1,m+np.array([0,0,.07]),(np.linalg.norm(kn-a)*.86,.2,.075),'lak',0,-pit,ang,.25); R.nyty(k+1,m+np.array([0,0,.115])-d1*.15,m+np.array([0,0,.115])+d1*.15,4)
        R.cy(k+1,a+d1*.05-np.array([0,0,.07]),m-np.array([0,0,.06]),.032,'tma',.032,9); R.cy(k+1,m-np.array([0,0,.06]),kn-np.array([0,0,.06]),.018,'mosaz',.018,8)
        # koleno
        R.cy(k+2,kn-hz*.12,kn+hz*.12,.1,'plat',.1,16); R.cy(k+2,kn-hz*.145,kn+hz*.145,.052,'zlut',.052,10)
        p2=math.atan2(d2[2],math.hypot(d2[0],d2[1])); m=(kn+an)/2; up=np.cross(hz,d2); up*=np.sign(up[2]+1e-6 if abs(up[2])>.05 else 1)
        R.bx(k+3,m,(np.linalg.norm(an-kn)*.98,.09,.085),'kov',0,-p2,ang,.25); R.bx(k+3,m+up*.075,(np.linalg.norm(an-kn)*.8,.17,.05),'lak',0,-p2,ang,.25); R.nyty(k+3,m+up*.106-d2*.12,m+up*.106+d2*.12,3)
        R.tu(k+3,[kn+hz*.08+d2*.04,m+hz*.11-up*.03,an+hz*.06-d2*.03],.0145,'kabel2',6)
        R.cy(k+4,an-hz*.095,an+hz*.095,.074,'kov',.074,14); R.cy(k+4,an-hz*.11,an+hz*.11,.035,'tma',.035,9)
        # bérec s tlumičem
        m=(an+ft)/2; R.cy(k+5,an+d3*.02,m,.056,'lak',.05,12); R.cy(k+5,m-d3*.02,ft-d3*.02,.034,'mosaz',.034,10); [R.cy(k+5,m+d3*(.03+.045*i),m+d3*(.05+.045*i),.05,'tma',.05,10) for i in range(4)]
        R.cy(k+6,ft+np.array([0,0,.09]),ft+np.array([0,0,.02]),.07,'kov',.1,12); R.cy(k+6,ft+np.array([0,0,.03]),ft+np.array([0,0,-.035]),.13,'plat',.14,14)
        for i in range(3): t=ang+(i-1)*.95; e=ft+np.array([.12*cos(t),.12*sin(t),.01]); R.bx(k+6,e+np.array([.05*cos(t),.05*sin(t),-.01]),(.16,.07,.05),'rez',0,.12,t,.3)
    return R,materialy(('4a5244','69725c','8b927a',.61))
def vez():
    R=Rob('vez'); b=0
    for i in range(4):
        t=i*pi/2+pi/4; c,s=cos(t),sin(t); R.tu(0,[(c*.1,s*.1,.52),(c*.34,s*.34,.4),(c*.6,s*.6,.1)],.052,'kov',8); R.bx(0,(c*.63,s*.63,.07),(.24,.2,.05),'plat',rz=t,bev=.3); R.cy(0,(c*.63,s*.63,.06),(c*.63,s*.63,.16),.028,'rez',.024,8); R.cy(0,(c*.18,s*.18,.2),(c*.44,s*.44,.27),.024,'mosaz',.024,8)
    R.cy(0,(0,0,.06),(0,0,.5),.17,'lak',.145,16); [R.cy(0,(0,0,z),(0,0,z+.035),.185,'kov',.185,16) for z in(.12,.4)]; R.cy(0,(0,0,.48),(0,0,.76),.2,'plat',.27,18); [R.ba(0,(.262*cos(a),.262*sin(a),.7),.017,'kov',0,6,4) for a in np.linspace(0,2*pi,10,endpoint=False)]
    for i in range(3): R.tu(0,[(.1*(i-1),.17,.44),(.16*(i-1),.34,.2),(.25*(i-1),.5,.05),(.3*(i-1),.66,.05)],.021,['kabel','kabel2','kabel'][i])
    for i in range(9):
        t=-pi/2+(i-4)*.33; V,F=ball((.0,0,0),1,10,7); V=np.array(V); V=np.sign(V)*np.abs(V)**.75*np.array([.105,.07,.05]); M=rt(.52*cos(t),.52*sin(t),.055,0,0,t+pi/2); R.c.piece(0,(M[:3,:3]@V.T).T+M[:3,3],F,'pytel')
        if i%2: M=rt(.52*cos(t+.16),.52*sin(t+.16),.135,0,0,t+pi/2+.16); R.c.piece(0,(M[:3,:3]@V.T).T+M[:3,3],F,'pytel')
    vrsek(R,1,.78,'lak'); R.bx(1,(0,-.27,1.36),(.62,.05,.24),'plat',rx=-.18,bev=.2); R.nyty(1,(-.26,-.3,1.43),(.26,-.3,1.43),6)
    return R,materialy(('6b4a36','91694c','b48e6c',.6))
def udelej(n):
    R,M=dict(stroj=stroj,vez=vez)[n](); save(R.c,[],M)
if __name__=='__main__':
    for n in sys.argv[1:] or('stroj','vez'): udelej(n)
