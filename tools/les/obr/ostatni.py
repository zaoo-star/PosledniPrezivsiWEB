from sculpt import *
import sculpt,sys
def zaklad(g,n,grade): 
    sculpt.GRADE=grade; c=Char(g,n); c.S=np.stack([np.eye(4)]*len(c.M)); c.sc=lambda b:1.; return c,[m[:3,3].copy() for m in c.M]
def kuze(cols,raw=None,rawk=.62,spots=None,edge='e8dcb0',ao=.12,zstin=None):
    def f(n):
        big=n.noise(4.6,8,.66); f_=n.noise(48,5,.6); cv=cav(n); col=n.ramp(big,*[(.26+.145*i,q) for i,q in enumerate(cols)])
        if raw: col=n.mix(n.math('MULTIPLY',n.ramp(n.noise(3.4,6,.62,None,.6),(rawk,0),(rawk+.08,1)),.9),col,n.ramp(f_,(.3,raw[0]),(.7,raw[1])))
        if spots: v=n.n('TexVoronoi'); n.l(n.pos,v.inputs['Vector']); v.inputs['Scale'].default_value=spots[1]; col=n.mix(n.ramp(v.outputs[0],(.2,.85),(.3,0)),col,spots[0])
        if zstin: z=n.z()[2]; col=n.mix(n.ramp(n.math('ADD',n.math('MULTIPLY',n.math('SUBTRACT',z,zstin[0]),-2.),.5),(.4,0),(.75,.85)),col,zstin[1])
        col=n.mix(.5,col,n.ramp(f_,(.28,.6),(.7,1.)),'MULTIPLY'); col=n.mix(n.ramp(cv,(.40,.9),(.493,0)),col,'1a120d'); col=n.mix(n.ramp(cv,(.51,0),(.58,.4)),col,edge); col=n.mix(1,col,n.ramp(n.ao(ao),(.12,.38),(.75,1)),'MULTIPLY'); return col,n.math('ADD',n.math('MULTIPLY',n.ramp(cv,(.4,0),(.6,1)),.6),n.math('MULTIPLY',f_,.4))
    return f
def spol(): return dict(claw=bmat('claw',simple('15100d','2c221b','55453a',22,'8d765a',.15)),tooth=bmat('tooth',simple('7a5c30','c0a468','e2d2a0',26,'f0e4b8',.2)),bone=bmat('bone',simple('6e5130','b79a68','e4d2a2',10,'fff2cc',.25)),tongue=bmat('tongue',simple('5a1a1a','8e3434','b85a50',20,'d07a70',.1)),eye=bmat('eye',simple('e8c840','e8c840','e8c840')),boil=bmat('boil',simple('8a4a14','c88a2e','e8d06a',12,'fff0a0',.4)))
v=lambda *a:np.array(a,float)
def zaba():
    c,O=zaklad('zvirata','zaba',[.95,.98,.86]); C=c.cap; P=c.piece; R=random.Random(4)
    C(0,(0,-.1,.37),(0,.24,.32),.25,.2); C(0,(-.1,.0,.33),(.1,.0,.33),.24,k=.06); C(0,(0,.26,.33),(0,.42,.27),.17,.1,k=.06); C(0,(0,-.05,.5),(0,.2,.45),.1,.07,k=.06)
    C(1,(-.13,-.26,.43),(.13,-.26,.43),.19,k=.07); C(1,(-.16,-.42,.38),(.16,-.42,.38),.125,k=.06); C(1,(-.1,-.58,.36),(.1,-.58,.36),.085,k=.05); C(1,(0,-.62,.37),(0,-.66,.365),.06,k=.04)
    for s in(-1,1):
        C(1,(s*.21,-.3,.52),(s*.215,-.34,.565),.1,.09,k=.03); C(1,(s*.25,-.42,.585),(s*.22,-.36,.585),.075,k=.008,cut=True); C(1,(s*.045,-.71,.41),(s*.04,-.66,.4),.013,k=.006,cut=True); C(1,(s*.2,-.16,.45),(s*.24,-.02,.42),.07,.05,k=.03)
    [C(1,(-.22,y,.287),(.22,y,.287),.05,k=.01,cut=True) for y in(-.76,-.69,-.62,-.55)]
    C(2,(-.17,-.26,.235),(.17,-.26,.235),.115,k=.02); C(2,(-.15,-.42,.22),(.15,-.42,.22),.095,k=.04); C(2,(-.09,-.57,.225),(.09,-.57,.225),.07,k=.04); C(2,(0,-.36,.17),(0,-.3,.17),.12,k=.05)
    for s,(a,b) in((-1,(3,7)),(1,(11,15))):
        o=[O[a+i] for i in range(4)]; C(a,o[0]-v(s*.05,0,0),o[1],.095,.066,k=.05); C(a+1,o[1],o[2],.068,.045,k=.03); C(a+2,o[2],o[3]+v(0,0,.02),.044,.042,k=.02); w=o[3]
        for t in range(4): q=(t-1.5)*.42+s*.45; e=w+v(sin(q)*.2,-cos(q)*.2,.012); C(a+3,w+v(0,0,.022),e,.032,.019,k=.012); C(a+3,e,e+v(0,0,.004),.027,k=.01)
        o=[O[b+i] for i in range(4)]; C(b,o[0]+v(0,.05,0),o[1],.145,.085,k=.06); C(b+1,o[1],o[2],.09,.052,k=.03); C(b+2,o[2],o[3]+v(0,-.02,.03),.05,.045,k=.02); w=o[3]
        for t in range(5): q=(t-2)*.33+s*.62; e=w+v(sin(q)*.27,-cos(q)*.27,.01); C(b+3,w+v(0,0,.024),e,.034,.017,k=.014); C(b+3,e,e+v(0,0,.004),.025,k=.01)
    r=[(R.uniform(-.24,.24),R.uniform(-.12,.4),R.uniform(.012,.034)) for _ in range(70)]
    for x,y,q in r: z=.33+math.sqrt(max(0,1-(x/.33)**2-((y-.08)/.46)**2))*.235; C(0,(x,y,z-.004),(x,y,z),q,k=.012)
    d=lambda X:-.007*(fbm(X,11,3)-.5)-.004*(nz(X,52)-.5)+.004*ss(.62,.8,nz(X,17,2))
    V,F=c.mesh(.0055,disp=d)
    for s in(-1,1): P(1,*ball((s*.222,-.365,.578),.068,12,8),'eye',(226,170,30)); P(1,*ball((s*.235,-.423,.584),.028,9,6,(1.5,.5,.7)),'claw')
    for i in range(18): x=(i-8.5)/8.5; P(1,*horn((x*.215,-.655+.2*x*x,.315),(0,-.004,-.036-.02*(i%3==0)),.011,(0,0,0),5,2,.1,i),'tooth'); P(2,*horn((x*.2,-.615+.19*x*x,.275),(0,0,.034),.0105,(0,0,0),5,2,.1,i+30),'tooth')
    P(2,*ball((0,-.42,.285),1,10,6,(.12,.2,.022)),'tongue')
    for i in range(12): x,y,q=r[i]; z=.33+math.sqrt(max(0,1-(x/.33)**2-((y-.08)/.46)**2))*.235; P(0,*ball((x,y,z+.008),q*.95+.006,8,5),'boil')
    for i in range(8): P(0,*horn((R.uniform(-.015,.015),-.1+.065*i,.565-.02*abs(i-3)-.012*i),(0,.04,.075-.006*i),.02,(0,.2,0),6,3,.1,i),'bone')
    return c,[('telo',V,F,'skin',11000,None)],dict(spol(),skin=bmat('skin',kuze(('2b3320','4d5a30','6e7a40','8d8a50','59602f'),('5a2a1c','a85a40'),.64,('23281a',7.5),'c8c488',zstin=(.26,'a89a68'))))
def ryba():
    c,O=zaklad('zvirata','ryba',[.92,.98,.95]); C=c.cap; P=c.piece; R=random.Random(6); T=[O[i]+0 for i in range(2,10)]
    C(0,(0,-.42,.45),(0,-.62,.45),.235,.19); C(0,(0,-.68,.46),(0,-.84,.43),.13,.075,k=.06); C(0,(0,-.4,.52),(0,-.66,.56),.16,.09,k=.05)
    pr=[.27,.285,.27,.24,.2,.155,.105,.07]
    for i,b in enumerate(range(2,9)): C(b,T[i],T[i+1],pr[i],pr[i+1],k=.05); C(b,T[i]+v(0,0,.09),T[i+1]+v(0,0,.08*(1-i/8)),pr[i]*.8,pr[i+1]*.8,k=.05)
    C(9,T[7],T[7]+v(.0,.08,0),.07,.045,k=.03)
    for s in(-1,1):
        C(0,(s*.15,-.66,.53),(s*.15,-.62,.55),.075,k=.03); C(0,(s*.215,-.7,.55),(s*.17,-.65,.55),.056,k=.008,cut=True)
        for k in range(3): C(0,(s*(.235-.012*k),-.43+.05*k,.56),(s*(.25-.01*k),-.41+.05*k,.34),.012,k=.008)
        C(0,(s*.1,-.8,.4),(s*.17,-.6,.38),.03,.03,k=.02)
    C(0,(0,-.95,.33),(0,-.6,.34),.07,.06,k=.012,cut=True)
    for s in(-1,1): C(1,(s*.15,-.5,.3),(s*.06,-.84,.23),.055,.036,k=.02)
    C(1,(-.045,-.84,.225),(.045,-.84,.225),.04,k=.02); C(1,(0,-.5,.25),(0,-.72,.2),.1,.06,k=.03)
    def d(X):
        u=X*np.array([1,1,1])*np.array([20,20,20]); i=np.floor(u[:,1]); y=u[:,1]%1; a=np.arctan2(X[:,2]-.5,X[:,0])*6; x=(a+.5*(i%2))%1-.5; sc=ss(-.62,-.45,X[:,1]); e=y-.9*(4*x*x)
        return sc*(.012*ss(.0,.5,np.abs(e%1-.5)*2)-.006)-.006*(fbm(X,9,3)-.5)-.003*(nz(X,50)-.5)
    V,F=c.mesh(.0055,disp=d)
    def ploutev(b,pts,base,m='fin',t=.006):
        "paprsčitá ploutev: base a pts jsou stejně dlouhé řady bodů"
        n=len(pts); A=np.array(base,float); B_=np.array(pts,float); V=[];nm=np.cross(B_[n//2]-A[n//2],A[-1]-A[0]); nm/=np.linalg.norm(nm)
        for o in(-t,t):
            for i in range(n):
                for j in range(4): q=j/3; V.append(A[i]+(B_[i]-A[i])*q*(1 if i%2 else .86)+nm*o*(1-.7*q)*(1.6 if i%2 else .6))
        L=n*4; F=[]
        for i in range(n-1):
            for j in range(3): a=i*4+j; F.append((a,a+4,a+5,a+1)); F.append((L+a,L+a+1,L+a+5,L+a+4))
        for i in range(n-1): a=i*4+3; F.append((a,a+4,L+a+4,L+a))
        P(b,V,F,m)
    t=T[7]+v(0,.05,0); an=np.linspace(-1.05,1.05,11); ploutev(9,[t+v(.02*(i%2),.17+.13*abs(sin(a)),.34*sin(a)*1.05) for i,a in enumerate(an)],[t+v(0,0,.05*a) for a in an])
    for b,i0 in((2,0),(3,1),(4,2),(5,3)):
        q0,q1=T[i0],T[i0+1]; n=5; ploutev(b,[q0+(q1-q0)*(k/(n-1))+v(0,.09,pr[i0]+.27-.045*i0+.03*(k%2)) for k in range(n)],[q0+(q1-q0)*(k/(n-1))+v(0,0,pr[i0]+.05-.02*i0) for k in range(n)])
        P(b,*horn(q0+v(0,.02,pr[i0]+.04-.02*i0),(0,.12,.3-.05*i0),.022,(0,.15,0),6,4,.08,b),'bone')
    for s in(-1,1): 
        ploutev(3,[T[1]+v(s*(.36+.05*sin(k)),.02+.09*k,-.06-.05*k) for k in range(5)],[T[1]+v(s*.235,-.06+.026*k,-.06-.012*k) for k in range(5)]); ploutev(6,[T[4]+v(s*(.17),.05+.05*k,-.22+.012*k) for k in range(4)],[T[4]+v(s*.08,-.03+.03*k,-.14) for k in range(4)])
        P(0,*ball((s*.176,-.668,.553),.053,12,8),'eye',(255,150,40)); P(0,*ball((s*.212,-.697,.555),.022,9,6),'claw')
        for i in range(8): t_=i/7; P(0,*horn((s*(.035+.095*t_),-.875+.22*t_,.39),(s*.004,-.004,-.05-.045*(i in(1,4))),.0125,(0,.1,0),5,3,.1,i),'tooth'); P(1,*horn((s*(.03+.1*t_),-.85+.23*t_,.255+.02*t_),(0,-.004,.05+.05*(i==2)),.0125,(0,.1,0),5,3,.1,i+9),'tooth')
        for k in range(2): P(1,*horn((s*.05,-.8+.1*k,.18),(s*.05,-.02,-.12),.009,(0,.5,0),4,4,0,k),'fin')
    for i in range(10): b=R.randrange(2,6); q=T[b-2]; a=R.uniform(-.9,.9); P(b,*ball(q+v(sin(a)*pr[b-2]*1.02,R.uniform(0,.12),.08+cos(a)*pr[b-2]*.95),R.uniform(.018,.036),8,5),'boil')
    return c,[('telo',V,F,'skin',9500,None)],dict(spol(),skin=bmat('skin',kuze(('1c2b2e','35545a','56797a','8a9a86','4a4a3a'),('5a1f18','b0584a'),.66,None,'c4d0b8',zstin=(.36,'a8a084'))),fin=bmat('fin',simple('5a2a1c','8a4630','b8734f',16,'d89a74',.2)))
def pavouk():
    c,O=zaklad('tvory','pavouk',[.98,.94,.9]); C=c.cap; P=c.piece; R=random.Random(8)
    C(0,(0,-.12,.48),(0,.12,.5),.225,.2); C(0,(0,.2,.5),(0,.3,.53),.11,k=.05); C(0,(0,.5,.6),(0,.72,.56),.29,.25,k=.05); C(0,(0,.85,.5),(0,.97,.46),.13,.05,k=.06); C(1,(0,-.36,.47),(0,-.54,.46),.19,.155,k=.05)
    for s in(-1,1):
        C(1,(s*.075,-.62,.42),(s*.085,-.7,.31),.065,.055,k=.02); C(1,(s*.17,-.5,.36),(s*.2,-.72,.34),.033,.028,k=.02); C(1,(s*.2,-.72,.34),(s*.15,-.82,.2),.028,.018,k=.01)
    ks=range(2,50,6)
    for k in ks:
        h,kn,an=O[k],O[k+2],O[k+4]; tip=an+(O[k+5]-an)*2; C(k,h,h+(kn-h)*.12,.072,.066,k=.04); C(k+1,h+(kn-h)*.08,kn-(kn-h)*.06,.058,.047,k=.02); C(k+1,h+(kn-h)*.3,h+(kn-h)*.7,.064,.058,k=.03); C(k+2,kn-(kn-h)*.05,kn+(an-kn)*.05,.06,k=.015)
        C(k+3,kn+(an-kn)*.04,an-(an-kn)*.05,.048,.034,k=.02); C(k+4,an,an+v(0,0,.004),.043,k=.012); C(k+5,an,an+(tip-an)*.55,.032,.021,k=.012); C(k+5,an+(tip-an)*.5,tip,.021,.008,k=.008)
    d=lambda X:-.009*(fbm(X,10,3)-.5)-.005*(nz(X,55)-.5)-.006*np.exp(-((np.abs(nz(X,8,2)-.5))/.03)**2)
    V,F=c.mesh(.0058,disp=d); print('pavouk',len(V))
    for i,(x,z,q) in enumerate(((.045,.545,.036),(.115,.55,.029),(.15,.49,.021),(.07,.485,.022))):
        for s in(-1,1): y=-.54-math.sqrt(max(0,.155**2-x*x-(z-.46)**2))*.98; P(1,*ball((s*x,y,z),q,10,7),'eye',(255,60,30) if i else (255,120,40))
    for s in(-1,1): P(1,*horn((s*.085,-.715,.3),(-s*.045,-.02,-.19),.036,(-s*.1,.35,0),8,6,.08,2),'claw'); [P(1,*horn((s*(.05+.02*i),-.735,.35-.012*i),(0,-.02,-.035),.0085,(0,0,0),5,2,.1,i),'tooth') for i in range(3)]
    def ch(b,p,dr,l,r=.0065): P(b,*horn(p,np.array(dr)/np.linalg.norm(dr)*l,r,(0,0,-.1),3,2,.1),'fur')
    for k in ks:
        h,kn,an=O[k],O[k+2],O[k+4]; tip=an+(O[k+5]-an)*2
        for b,a,e,r,n in((k+1,h,kn,.055,6),(k+3,kn,an,.04,6),(k+5,an,tip,.024,3)):
            for i in range(n): t=(i+.6)/n*.9; dr=v(R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.2,1.)); dr-=(e-a)*(dr@(e-a))/((e-a)@(e-a)); dr/=np.linalg.norm(dr); ch(b,a+(e-a)*t+dr*r*.85,dr+(e-a)*.6,R.uniform(.05,.1))
    for i in range(110):
        a,b=R.uniform(0,6.28),R.uniform(-.2,1.4); dr=v(cos(a)*cos(b),sin(a)*cos(b),sin(b)); p=v(0,.62,.58)+dr*v(.27,.36,.28); ch(0,p,dr+v(0,.6,0),R.uniform(.07,.14),.008)
    for i in range(5): P(0,*horn((0,.42+.1*i,.88-.012*i*i),(0,.05,.1),.026,(0,.2,0),6,3,.1,i),'bone')
    for i in range(9): a=R.uniform(.3,2.8); y=R.uniform(.45,.8); P(0,*ball((.27*cos(a),y,.58+.27*sin(a)),R.uniform(.02,.04),8,5),'boil')
    return c,[('telo',V,F,'skin',11500,None)],dict(spol(),skin=bmat('skin',kuze(('1a1512','33281f','544232','6e5a44','2a2019'),('4a1812','8a3a28'),.63,('0e0b09',6.),'a89070')),fur=bmat('fur',simple('15110e','2e251d','55463a',22,'8a7a66',.2)))
def kralovna():
    c,O=zaklad('lidstvo','kralovna',[.97,.92,.9]); C=c.cap; P=c.piece; R=random.Random(3); h=O[1]
    C(0,(-.05,.01,.7),(.06,.01,.7),.125); C(0,(0,0,.78),(0,-.02,.92),.11,.12,k=.05); C(0,(0,-.02,1.03),(0,-.02,1.1),.14,.135,k=.05); C(0,(0,.02,1.15),(-.02,-.12,1.25),.085,.06,k=.05); C(0,(-.01,-.09,.86),(-.01,-.11,.92),.12,k=.05)
    for s,a in((-1,O[3]),(1,O[13])): C(0,(s*.04,0,1.14),a+v(0,0,.02),.075,.07,k=.04); C(0,(s*.065,-.12,1.07),(s*.075,-.12,1.05),.062,k=.025); [C(0,(s*.03,-.135+.01*i,1.01-.04*i),(s*.12,-.05,1.03-.045*i),.012,k=.01) for i in range(3)]
    q=lambda x,y,z:h+v(x,y,z)*1.05
    C(1,(-.02,-.12,1.25),q(0,.0,.02),.058,.06,k=.03); C(1,q(0,.02,.11),q(0,-.04,.12),.1,.095,k=.02); C(1,q(-.045,-.095,.085),q(.045,-.095,.085),.025,k=.016); C(1,q(0,-.09,.08),q(0,-.135,.045),.014,.014,k=.012); C(1,q(-.028,-.09,.012),q(.028,-.09,.012),.034,k=.025)
    for s in(-1,1): C(1,q(s*.075,-.04,.045),q(s*.045,-.095,.035),.02,.018,k=.018); C(1,q(s*.038,-.135,.065),q(s*.038,-.1,.065),.022,k=.008,cut=True)
    C(1,q(0,-.17,-.045),q(0,-.05,-.04),.034,.03,k=.01,cut=True); j=O[2]
    for s in(-1,1): C(2,q(s*.06,.0,.0),q(s*.03,-.1,-.06),.024,.021,k=.012)
    C(2,q(-.022,-.115,-.066),q(.022,-.115,-.066),.022,k=.012)
    for s,b in((-1,3),(1,13)):
        U,L,T,K,D,Fo=(O[b+i] for i in range(6)); C(b,U,L,.056,.044,k=.03); e=D; C(b+1,L,e,.046,.031,k=.02); dr=(e-L)/np.linalg.norm(e-L); C(b+4,e-dr*.01,e+dr*.07,.034,.04,k=.02)
        for t in range(4): x=(t-1.5)*.026; a=e+dr*.075+v(x*.6,x*.9,0); m=a+dr*.065+v(x*.5,x*.6,0); C(b+4,a,m,.0165,.014,k=.008); g=m+dr*.05+v(0,-.03,-.01); C(b+4,m,g,.014,.01,k=.006); P(b+4,*horn(g,dr*.075+v(0,-.03,0),.0095,(0,-.2,0),5,3,0),'claw')
        a=e+dr*.02; C(b+4,a,a+v(-s*.05,-.045,-.05),.018,.012,k=.012)
        C(b+2,T+v(0,0,0),K,.092,.056,g='leg'); C(b+3,K,Fo+v(0,.015,.07),.056,.036,k=.03,g='leg'); C(b+3,K+(Fo-K)*.12+v(0,.03,0),K+(Fo-K)*.5+v(0,.02,0),.046,.03,k=.02,g='leg'); C(b+5,Fo+v(0,.02,.07),Fo+v(0,-.03,.035),.036,.036,k=.02,g='leg')
        for t in range(3): x=(t-1)*.032; C(b+5,Fo+v(x*.5,-.03,.03),Fo+v(x*1.3,-.15,.018),.024,.016,k=.01,g='leg'); P(b+5,*horn(Fo+v(x*1.35,-.16,.02),(x*.3,-.055,-.01),.011,(0,0,-.2),5,3,0),'claw')
    # pavoučí ramena ze zad: článek a kostěná kosa
    for s,b in((-1,9),(-1,11),(1,19),(1,21)):
        a,k=O[b],O[b+1]; C(0,a+v(-s*.02,.05,0),a,.05,.045,k=.03); C(b,a,k,.042,.032,k=.03); C(b,a+(k-a)*.35,a+(k-a)*.65,.048,k=.03); C(b+1,k,k+v(0,0,.01),.045,k=.015); x=s*.06; e=k+v(x,-.12,-.44); C(b+1,k,k+(e-k)*.22,.036,.026,k=.012); P(b+1,*horn(k+(e-k)*.15,(e-k)*.92,.036,(0,.18,0),7,7,.06,b),'bone')
        [P(b,*horn(a+(k-a)*(.25+.2*i)+v(0,0,.035),(s*.02,.03,.075),.013,(0,.2,0),5,3,.1,i),'bone') for i in range(3)]
    d=lambda X:-.007*(fbm(X,12,3)-.5)-.0035*np.exp(-((np.abs(nz(X,11,2)-.5))/.03)**2)+.007*ss(.66,.8,nz(X,14,3))-.003*(nz(X,58)-.5)
    up=lambda p:p[6]!='leg'; lg=lambda p:p[6]=='leg'; V,F=c.mesh(.0046,sel=up,disp=d); LV,LF=c.mesh(.0046,sel=lg,disp=d)
    # potrhané šaty: živůtek a sukně
    rag=lambda X,f=17,k=2:nz(X*np.array([1,1,.3]),f,k)-.5; wr=lambda X:-.012*(nz(X*np.array([1.4,1.4,.35]),17,1)-.5)-.003*(nz(X,60)-.5)
    ziv=lambda X:.85*np.max([X[:,2]-1.09+.04*rag(X)+.5*np.maximum(0,.09-np.abs(X[:,0]))*(X[:,1]<0),.7+.02*rag(X)-X[:,2]],0)
    DV,DF,DS=layer(c,(0,),.014,ziv,wr)
    n,m=44,16; SV=[];SF=[]
    for o in(0,.008):
        for j_ in range(m+1):
            t=j_/m; z=.8-.56*t
            for i in range(n):
                a=2*pi*i/n; w=.5+.5*sin(a*7+1.3*sin(3*a)); r=(.15+.2*t**.8)*(1+.13*(w-.5)*(.3+t)); lo=.8-(.8-z)*(.72+.42*float(nz([[cos(a)*2,sin(a)*2,1]],1.6)[0])+.18*(i%3==0)); SV.append(((r-o)*cos(a)*.95,(r-o)*sin(a)*.86+.01+.05*t,lo))
    Lq=(m+1)*n
    for q_ in(0,1):
        for j_ in range(m):
            for i in range(n):
                if a_:=(j_>5 and float(nz([[i*.3,j_*.12,2]],1.)[0])>.66): continue
                f=(j_*n+i,(j_+1)*n+i,(j_+1)*n+(i+1)%n,j_*n+(i+1)%n); SF.append(tuple(Lq*q_+x for x in(f if q_==0 else f[::-1])))
    c.S0=None; P((0,5,15),SV,SF,'satna')
    for s in(-1,1): P(1,*ball(q(s*.038,-.092,.065),.0165,9,6),'eye',(255,70,30))
    for i in range(8): x=(i-3.5)*.012; P(1,*horn(q(x,-.12+abs(i-3.5)*.004,-.012),(0,-.002,-.022-.026*(i in(1,6))),.0065,(0,0,0),5,3,.1,i),'tooth'); P(2,*horn(q(x,-.115+abs(i-3.5)*.004,-.05),(0,0,.02+.014*(i in(2,5))),.006,(0,0,0),5,2,.1,i),'tooth')
    for i in range(9): a=(i-4)*.34; P(1,*horn(q(sin(a)*.085,.01-.01*cos(a),.185-.02*abs(sin(a))),(sin(a)*.1,.05,.17-.022*abs(i-4)),.019,(0,.2,0),6,4,.08,i),'bone')
    for i in range(80):
        a=R.uniform(-2.2,2.2); e=R.uniform(.05,1.1); dr=v(sin(a)*cos(e),cos(a)*cos(e),sin(e)); p=q(0,.0,.115)+dr*v(.1,.11,.1); P(1,*horn(p,dr*.06+v(R.uniform(-.03,.03),.05,-R.uniform(.16,.36)),R.uniform(.007,.012),tuple(dr*.35),3,4,.1,i),'hair')
    for i in range(6): P(0,*horn((0,.1+.015*sin(i),1.18-.075*i),(0,.075,.045),.021,(0,.1,.2),6,3,.1,i),'bone')
    return c,[('kuze',V,F,'skin',8600,up),('nohy',LV,LF,'skin',1700,lg),('ziv',DV,DF,'satna',1500,DS)],dict(spol(),skin=bmat('skin',kuze(('5b4a50','8d7478','b89c98','a08890','6a5a62'),('5a1a1c','b04a44'),.62,None,'ead8cc')),satna=bmat('satna',simple('2a1218','55222c','7d3a40',11,'a86a66',.1)),hair=bmat('hair',simple('0f0c0d','241c1e','43363a',20,'6b5a60',.2)))
def udelej(n):
    c,L,M=globals()[n](); save(c,L,M,soft=.022)
if __name__=='__main__':
    for n in sys.argv[1:] or('zaba','ryba','pavouk','kralovna'): udelej(n)
