from ostatni import *
def blana(P,b,f,nu,nv,mat='blana',hole=.67,seed=0,t=.005):
    "tenká kůže: f(u,v)->bod, u,v 0..1, protrhaná šumem"
    V=[];F=[]
    for o in(0,1):
        for i in range(nu+1):
            for j in range(nv+1): p=np.array(f(i/nu,j/nv),float); p[2]+=t*(1 if o else -1); V.append(p)
    L=(nu+1)*(nv+1)
    for i in range(nu):
        for j in range(nv):
            if j>1 and i>0 and float(nz([[i*.42+seed*5,j*.42,seed]],1.)[0])>hole: continue
            a=i*(nv+1)+j; q=(a,a+nv+1,a+nv+2,a+1); F.append(q); F.append(tuple(L+x for x in q[::-1]))
    P(b,V,F,mat)
def tyc(P,b,pts,r0,r1,mat,n=6):
    for k in range(len(pts)-1):
        a,e=np.array(pts[k],float),np.array(pts[k+1],float); q=lambda z:r0+(r1-r0)*z/(len(pts)-1); t=(e-a)/np.linalg.norm(e-a); u=np.cross(t,(.3,.2,1) if abs(t[2])<.9 else (1,0,0)); u/=np.linalg.norm(u); w=np.cross(t,u)
        V=[c+q(k+z)*(cos(2*pi*i/n)*u+sin(2*pi*i/n)*w) for z,c in((0,a),(1,e)) for i in range(n)]; P(b,V,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n,2*n)),tuple(range(n-1,-1,-1))],mat)
def pero(P,b,a,d,w,up=(0,0,1),mat='pero',lom=0.,seed=0):
    "jedno brko: střed vystouplý, okraj roztřepený"
    r=random.Random(seed); a,d=np.array(a,float),np.array(d,float); L=np.linalg.norm(d); t=d/L; s=np.cross(t,up); s/=np.linalg.norm(s); n=np.cross(s,t); V=[];F=[]; m=5; cut=1-lom*r.random()
    for j in range(m+1):
        q=j/m*cut; ww=w*(.55+.45*sin(pi*min(1,q*1.15+.12)))*(1 if j<m else .25); c=a+d*q-n*.05*L*q*q
        V+=[c-s*ww*(1+.25*r.uniform(-1,1)),c+n*.006,c+s*ww*(1+.25*r.uniform(-1,1)),c-n*.004]
    for j in range(m): F+=[(j*4+i,j*4+(i+1)%4,(j+1)*4+(i+1)%4,(j+1)*4+i) for i in range(4)]
    P(b,V,F,mat)
def srst(P,b,R,n,at,l,r=(.006,.011)):
    for i in range(n): p,d=at(); P(b,*horn(p,d*R.uniform(*l),R.uniform(*r),(0,.05,-.2),3,3,.1,i),'hair')
def had():
    c,O=zaklad('tvory','had',[.96,.97,.88]); C=c.cap; P=c.piece; R=random.Random(12); O=[o.copy() for o in O]; c.klid=np.stack([np.eye(4)]*len(O))
    for i_,o in enumerate(O): c.klid[i_][0,3]=o[0]*.5; o[0]*=.5
    ch=[q for i in range(20) for q in((i,20+i) if i<19 else (i,))]; N_=len(ch)
    rad=lambda k:.082+.062*ss(4,14,k)-.128*ss(20,38,k)
    pt=[O[b]+v(0,0,max(0,rad(k)-.1) if k>12 else 0) for k,b in enumerate(ch)]
    for k in range(N_-1): r0,r1=float(rad(k)),float(rad(k+1)); C(ch[k],pt[k],pt[k+1],r0,r1,k=.03)
    for k in range(1,9): w=.215*sin(pi*(k+.6)/10.2)**.7; C(ch[k],pt[k]+v(-w,.03,.0),pt[k]+v(w,.03,.0),.03,k=.055)
    h=O[39]; q=lambda x,y,z:h+v(x,y,z)
    C(39,q(0,.05,-.02),q(0,-.12,.0),.105,.088,k=.05); C(39,q(-.075,.02,-.005),q(.075,.02,-.005),.07,k=.05); C(39,q(0,-.13,-.005),q(0,-.235,-.02),.076,.05,k=.05)
    for s in(-1,1):
        C(39,q(s*.045,-.2,.045),q(s*.105,-.03,.07),.026,.036,k=.025); C(39,q(s*.1,-.12,.024),q(s*.085,-.1,.024),.032,k=.008,cut=True); C(39,q(s*.022,-.29,.0),q(s*.02,-.25,.0),.009,k=.005,cut=True); C(39,q(s*.1,.03,-.035),q(s*.11,-.06,-.04),.04,.03,k=.03)
    C(39,q(0,-.3,-.115),q(0,-.02,-.105),.068,.07,k=.012,cut=True)
    jb=O[40]; J=lambda x,y,z:jb+v(x,y,z)
    for s in(-1,1): C(40,J(s*.07,.06,.0),J(s*.03,-.16,-.045),.032,.02,k=.03)
    C(40,J(0,.05,-.01),J(0,-.15,-.055),.05,.03,k=.04); C(40,J(-.02,-.17,-.05),J(.02,-.17,-.05),.024,k=.02)
    Y=np.array([p for p in pt]); 
    def d(X):
        D=np.linalg.norm(X[:,None]-Y[None],axis=2); k=D.argmin(1); a=np.arctan2(X[:,2]-Y[k,2],X[:,0]-Y[k,0]); top=ss(-.5,.1,np.sin(a)); u=X[:,1]*34; i=np.floor(u); w=(a*5+.5*(i%2))%1-.5; e=u%1
        sc=.009*ss(.0,.45,np.abs(((e-1.6*w*w)%1)-.5)*2)-.004; bel=.008*ss(.1,.6,np.abs((X[:,1]*22)%1-.5)*2)-.003
        return np.where(X[:,1]>-.6,top*sc+(1-top)*bel,0)-.005*(fbm(X,12,3)-.5)-.003*(nz(X,60)-.5)
    V,F=c.mesh(.005,disp=d)
    for s in(-1,1):
        P(39,*ball(q(s*.088,-.108,.026),.027,12,8),'eye',(255,190,30)); P(39,*ball(q(s*.108,-.12,.027),.01,6,5,(.5,.6,2.2)),'claw')
        P(39,*horn(q(s*.042,-.225,-.055),(s*.004,.035,-.145),.016,(0,.25,0),7,6,.05,1),'tooth')
        for i in range(6): P(39,*horn(q(s*(.03+.009*i),-.235+.034*i,-.052),(0,.012,-.034),.007,(0,.2,0),5,2,.1,i),'tooth'); P(40,*horn(J(s*(.02+.009*i),-.165+.034*i,-.03+.008*i),(0,.008,.036),.0075,(0,.2,0),5,2,.1,i),'tooth')
        for i in range(3): P(39,*horn(q(s*(.07+.02*i),-.05+.045*i,.075-.01*i),(s*.03,.07,.055-.01*i),.017,(0,.1,.1),6,3,.1,i),'bone')
    P(40,*ball(J(0,-.03,.03),1,10,6,(.045,.13,.014)),'tongue')
    for s in(-1,1): tyc(P,40,[J(0,-.14,.03),J(s*.004,-.24,.04),J(s*.03,-.31,.02)],.009,.003,'tongue',5)
    for k in range(9,31,2): # páteř prorážející kůži, žebra v ráně
        P(ch[k],*horn(pt[k]+v(0,0,float(rad(k))*.86),(R.uniform(-.02,.02),.05,.085-.0014*k),.017,(0,.2,0),6,3,.1,k),'bone')
    for k in(15,16,17,18,19):
        r=float(rad(k)); P(ch[k],*ring([pt[k]+v(cos(a)*r*1.05,.012*sin(3*a),sin(a)*r*1.05) for a in np.linspace(-.35,1.25,7)],.0095,5,False),'bone')
    for i in range(5): # chřestidlo z nábojnic
        P(19,*ball(pt[-1]+v(0,.035+.035*i,.012+.012*i),.03-.0035*i,9,6,(1,.7,1)),'mosaz')
    for i in range(16): k=R.randrange(8,28); a=R.uniform(.2,2.9); r=float(rad(k)); P(ch[k],*ball(pt[k]+v(cos(a)*r,0,sin(a)*r),R.uniform(.012,.026),8,5),'boil')
    return c,[('telo',V,F,'skin',11500,None)],dict(spol(),mosaz=bmat('mosaz',simple('4a3012','9a6c2c','d0a050',18,'f0d080',.4)),skin=bmat('skin',kuze(('2a2417','57492c','8a7440','4a3a26','a8935a'),('5a1c14','b0503c'),.645,('1c160f',5.2),'e0cf98',zstin=(.09,'b8a274'))))
def kridla(b0):
    return {s:(2 if s<0 else 4,3 if s<0 else 5) for s in(-1,1)}
def netopyr():
    c,O=zaklad('tvory','netopyr',[.98,.92,.9]); C=c.cap; P=c.piece; R=random.Random(21); z0=.849
    C(0,(0,.02,.85),(0,.2,.8),.135,.1); C(0,(0,.22,.79),(0,.33,.76),.075,.045,k=.05); C(0,(-.07,-.05,.87),(.07,-.05,.87),.1,k=.05); C(1,(0,-.12,.9),(0,-.2,.93),.085,.09,k=.04); C(1,(0,-.24,.915),(0,-.315,.885),.055,.035,k=.035)
    for s in(-1,1):
        C(1,(s*.045,-.21,.985),(s*.075,-.18,1.),.03,k=.025); C(1,(s*.05,-.28,.95),(s*.044,-.255,.945),.03,k=.007,cut=True); C(1,(s*.016,-.36,.9),(s*.014,-.32,.9),.011,k=.005,cut=True)
        a=2 if s<0 else 4; C(a,(s*.08,-.05,.87),(s*.34,-.09,.93),.062,.034,k=.05); C(a,(s*.34,-.09,.93),(s*.579,-.165,.955),.034,.024,k=.02)
        C(0,(s*.05,.28,.76),(s*.085,.4,.68),.036,.022,k=.03); C(0,(s*.085,.4,.68),(s*.075,.43,.58),.02,.016,k=.015)
        for t in range(3): P(0,*horn((s*.075+(t-1)*.02,.43,.585),((t-1)*.02,-.025,-.085),.009,(0,-.35,0),5,4,.05,t),'claw')
    C(1,(0,-.34,.845),(0,-.2,.85),.03,.035,k=.008,cut=True); C(1,(0,-.2,.83),(0,-.31,.82),.034,.022,k=.02)
    V,F=c.mesh(.0055,disp=lambda X:-.012*(fbm(X*np.array([1,.4,1]),22,3)-.5)-.004*(nz(X,55)-.5))
    for s in(-1,1):
        P(1,*ball((s*.05,-.268,.947),.021,12,8),'eye',(255,60,20)); P(1,*horn((s*.022,-.325,.872),(0,.0,-.085),.0105,(0,.15,0),6,4,.05,s),'tooth')
        for i in range(5): P(1,*horn((s*(.012+.01*i),-.33+.025*i,.862),(0,0,-.026),.0055,(0,0,0),4,2,.1,i),'tooth'); P(1,*horn((s*(.01+.007*i),-.318+.024*i,.832),(0,0,.028),.0055,(0,0,0),4,2,.1,i),'tooth')
        # ucho: miska s natrženým okrajem
        e0=np.array((s*.07,-.17,1.)); blana(P,1,lambda u,w,s=s:e0+v(s*(.02+.085*w)+(u-.5)*.125*sin(pi*min(1,.25+w*.75))*1.,.03-.06*(1-(2*u-1)**2)*(1-w)+.04*w,.27*w*(1-.12*(u<.3))),6,7,'blana',.74,3+s,.006)
        a,b=(2,3) if s<0 else (4,5); el=np.array((s*.34,-.09,.93)); wr=np.array((s*.579,-.165,.955)); hip=np.array((s*.07,.33,.77)); sh=np.array((s*.1,-.03,.87))
        tips=[wr+v(s*.63,-.1,.06),wr+v(s*.66,.2,.0),wr+v(s*.5,.47,-.05),wr+v(s*.22,.62,-.09)]
        for i,t in enumerate(tips): m_=wr+(t-wr)*.5+v(0,-.03,.05); tyc(P,b,[wr,m_,t],.0145,.005,'kost'); 
        P(b,*horn(wr,(s*.02,-.1,.05),.015,(0,-.2,-.3),6,4,.05,1),'claw')
        for i in range(3):
            A,B=tips[i],tips[i+1]
            def f(u,w,A=A,B=B): m1=wr+(A-wr)*w+v(0,-.03,.05)*4*w*(1-w)*.9; m2=wr+(B-wr)*w+v(0,-.03,.05)*4*w*(1-w)*.9; return m1*(1-u)+m2*u-v(0,0,.05)*4*u*(1-u)*w-(m1*(1-u)+m2*u-wr)*.2*4*u*(1-u)*w
            blana(P,b,f,6,10,'blana',.635,i+7*(s>0))
        def g(u,w): top=sh+(el-sh)*min(1,u*1.85) if u<.54 else el+(wr-el)*(u-.54)/.46; bot=hip+(wr+v(s*.13,.4,-.055)-hip)*u; p=top+(bot-top)*w; return p-v(0,0,.05)*4*u*(1-u)*w-(p-wr)*.12*4*u*(1-u)*w*v(0,1,0)
        blana(P,a,g,9,9,'blana',.65,11+s)
    def at():
        a=R.uniform(-2.6,2.6); y=R.uniform(-.12,.24); d=v(sin(a),.75,cos(a)*.8); return v(sin(a)*.115,y,.845-.12*max(0,y)+cos(a)*.115),d/np.linalg.norm(d)
    srst(P,0,R,150,at,(.06,.13))
    def at1(): a=R.uniform(-1.7,1.7); d=v(sin(a),.9,cos(a)); return v(sin(a)*.075,-.12+R.uniform(-.04,.05),.92+cos(a)*.07),d/np.linalg.norm(d)
    srst(P,1,R,50,at1,(.05,.1))
    for i in range(5): P(0,*horn((0,-.02+.075*i,.975-.028*i),(0,.05,.06),.014,(0,.2,0),5,3,.1,i),'bone')
    for i in range(7): a=R.uniform(-1.2,1.2); P(0,*ball((sin(a)*.12,R.uniform(-.02,.2),.83+cos(a)*.1),R.uniform(.014,.026),8,5),'boil')
    return c,[('telo',V,F,'skin',6500,None)],dict(spol(),skin=bmat('skin',kuze(('1a1412','33261f','4c3a30','2a1f1a','5c483a'),('5a1a16','a8483c'),.65,None,'a08a70')),blana=bmat('blana',simple('3a1613','6e2f27','96493a',9,'c4806a',.25)),kost=bmat('kost',simple('3a2018','6a4434','8e6650',14,'b89478',.2)),hair=bmat('hair',simple('0d0a09','211915','3a2e26',20,'5a4a3c',.2)))
def vran():
    c,O=zaklad('tvory','vran',[.96,.96,.94]); C=c.cap; P=c.piece; R=random.Random(31)
    C(0,(0,-.04,.85),(0,.2,.82),.125,.085); C(0,(0,.2,.82),(0,.34,.81),.075,.04,k=.05); C(1,(0,-.12,.88),(0,-.24,.95),.058,.05,k=.05); C(1,(0,-.27,.965),(0,-.33,.965),.074,.06,k=.04)
    [P(1,*horn((x,-.33,.975),(0,-.26,-.03),r_,(0,0,-.13),9,7,.03,1),'claw') for x,r_ in((0,.052),(-.014,.044),(.014,.044))]; P(1,*horn((0,-.325,.928),(0,-.2,-.035),.033,(0,0,.03),8,5,.03,2),'claw')
    for s in(-1,1):
        C(1,(s*.065,-.325,.985),(s*.055,-.31,.982),.026,k=.007,cut=True); C(1,(s*.03,-.35,1.015),(s*.06,-.27,1.01),.018,.022,k=.02); a=2 if s<0 else 4; C(a,(s*.08,-.05,.87),(s*.34,-.09,.93),.055,.032,k=.05); C(a,(s*.34,-.09,.93),(s*.579,-.165,.955),.032,.02,k=.02)
        C(0,(s*.05,.12,.76),(s*.06,.2,.67),.04,.02,k=.03); C(0,(s*.06,.2,.67),(s*.06,.16,.57),.015,.012,k=.01)
        for t in range(4): dx,dy=((-.05,-.09),(0,-.11),(.05,-.09),(0,.08))[t]; tyc(P,0,[(s*.06,.16,.575),(s*.06+dx*.6,.16+dy*.6,.55)],.011,.009,'nohy'); P(0,*horn((s*.06+dx*.6,.16+dy*.6,.552),(dx*.5,dy*.5,-.045),.0105,(0,0,-.3),5,4,.05,t),'claw')
    V,F=c.mesh(.005,disp=lambda X:-.009*(fbm(X*np.array([1,.5,1]),24,3)-.5)-.003*(nz(X,60)-.5))
    for s in(-1,1):
        P(1,*ball((s*.056,-.32,.983),.022,12,8),'eye',(255,70,20)); P(1,*ball((s*.072,-.33,.985),.009,6,5),'claw'); a,b=(2,3) if s<0 else (4,5); wr=np.array((s*.579,-.165,.955)); sh=np.array((s*.12,-.03,.875))
        for i in range(9): t=i/8; an=-.1+t*1.38; L=.56-.16*t; P0=wr+v(s*.03*(1-t),.02+.0*t,0); 
        for i in range(9):
            t=i/8; an=-.12+t*1.4; L=.6-.17*t
            if (i,s) in((3,1),(6,-1)): continue
            pero(P,b,wr+v(0,.0,.004*i),(s*cos(an)*L,sin(an)*L,.03-.05*t),.037,mat='pero',lom=.32,seed=i+20*s)
            if i<8: pero(P,b,wr+v(0,-.01,.02+.003*i),(s*cos(an+.05)*L*.5,sin(an+.05)*L*.5,.03),.034,mat='pero2',lom=.2,seed=i+50*s)
        for i in range(10):
            t=(i+.3)/10; p=sh+(wr-sh)*t; L=.36-.05*t+.05*(i%2)
            if (i,s) in((4,-1),(7,1)): continue
            pero(P,a,p,(s*(.05+.12*t),L,-.05),.036,mat='pero',lom=.3,seed=i+80*s); pero(P,a,p+v(0,-.02,.028),(s*(.04+.06*t),L*.52,-.02),.034,mat='pero2',lom=.15,seed=i+110*s); pero(P,a,p+v(0,-.05,.05),(s*.03,L*.36,.0),.036,mat='pero2',lom=.1,seed=i+140*s)
    for i in range(7):
        x=(i-3)/3
        if i==4: continue
        pero(P,0,(x*.03,.3,.815),(x*.15,.36-.05*abs(x),-.02),.038,mat='pero',lom=.35,seed=200+i)
    for i in range(150): # peří na trupu, krk a břicho oškubané na kůži
        a=R.uniform(-1.9,1.9); y=-.13+.4*(i/150); r_=.134-.14*max(0,y-.1); pero(P,0,(sin(a)*r_,y,.838+cos(a)*r_),(sin(a)*.045,.15,.045*cos(a)+.01),.034,up=(sin(a),.1,cos(a)),mat='pero2' if i%3 else 'pero',lom=.2,seed=300+i)
    for i in range(16): a=R.uniform(-1.6,1.6); P(1,*horn((sin(a)*.055,-.27+R.uniform(-.05,.04),.985+cos(a)*.045),(sin(a)*.03,.08,.035+.03*cos(a)),.008,(0,.1,0),4,3,.1,i),'hair')
    for i in range(8): t=i/7; P(1,*ball((R.uniform(-.045,.045),-.13-.12*t,.9+.08*t+.03),R.uniform(.009,.018),7,5),'boil')
    for i in range(4): P(0,*ring([(sin(a)*(.127-.008*i),.02+.05*i,.835-cos(a)*(.127-.008*i)) for a in np.linspace(.35,1.25,6)],.008,5,False),'bone')
    return c,[('telo',V,F,'skin',6500,None)],dict(spol(),skin=bmat('skin',kuze(('2e211f','5c423a','7e6052','45302c','241c1c'),('4a1412','8e3830'),.62,('1c1618',7.),'b89c88')),pero=bmat('pero',simple('0b0c10','1b1e26','32363f',18,'5c636e',.3)),pero2=bmat('pero2',simple('0f1014','23262e','3d3a3c',16,'6e6a68',.35)),nohy=bmat('nohy',simple('2a2118','5a4a32','84704c',20,'b09a70',.2)),hair=bmat('hair',simple('0b0b0e','1c1d23','34363c',20,'5a5c62',.2)))
def dron():
    "vojenský dron: čtyři vrtule v rozbitých krytech, kulomet pod břichem, svítící oko"
    from robot import Rob,materialy
    R=Rob('dron'); c=R.c; c.S=c.M.copy(); c.S[1:]=c.M[0]; r=R.r; H=np.array([[-.662,-.526,.267],[-.662,.526,.267],[.662,-.526,.267],[.662,.526,.267]])
    R.bx(0,(0,.02,.0),(.46,.74,.24),'lak',bev=.3); R.bx(0,(0,-.32,.0),(.38,.2,.2),'lak',rx=-.35,bev=.25); R.bx(0,(0,.04,.135),(.36,.5,.09),'plat',bev=.3); R.bx(0,(0,.0,-.14),(.32,.46,.08),'tma',bev=.3)
    for s in(-1,1):
        R.bx(0,(s*.245,.02,.02),(.045,.54,.18),'plat',ry=s*.12,bev=.2); R.nyty(0,(s*.273,-.2,.08),(s*.273,.24,.08),5); R.nyty(0,(s*.262,-.2,-.04),(s*.262,.24,-.04),5); R.bx(0,(s*.13,-.385,.085),(.14,.05,.1),'zlut',rx=-.5,bev=.2)
        R.tu(0,[(s*.12,.28,.17),(s*.2,.36,.18),(s*.19,.41,.06),(s*.1,.4,-.05)],.016,'kabel2'); R.tu(0,[(s*.2,-.1,-.12),(s*.27,-.02,-.17),(s*.22,.14,-.18),(s*.1,.16,-.17)],.018,'kabel')
        for y in(-.17,.2): R.tu(0,[(s*.13,y,-.14),(s*.22,y,-.27),(s*.24,y,-.37)],.016,'kov',8)
        if s<0: R.tu(0,[(-.24,-.3,-.37),(-.24,.33,-.37)],.017,'tma',8)
        else: R.tu(0,[(.24,-.3,-.37),(.24,.05,-.37),(.27,.14,-.35)],.017,'tma',8) # ulomená ližina
    # hlavní oko a pomocné senzory
    R.cy(0,(0,-.38,-.01),(0,-.48,-.03),.115,'tma',.105,18); R.cy(0,(0,-.45,-.02),(0,-.51,-.034),.122,'kov',.127,18); R.ba(0,(0,-.485,-.03),.068,'oko',(255,54,22),14,9,(1,.7,1))
    for s in(-1,1): R.cy(0,(s*.14,-.4,.03),(s*.14,-.45,.02),.034,'tma',.034,10); R.ba(0,(s*.14,-.447,.02),.021,'oko',(255,170,60),8,6)
    # ramena, motory, kryty
    for i,p in enumerate(H):
        a=np.array([p[0]*.3,p[1]*.5,.03]); m=np.array([p[0],p[1],p[2]-.17]); e=(m-a)
        R.cy(0,a,m,.052,'lak',.036,12); R.tu(0,[a+(0,0,.055),a+e*.5+(0,.03,.075),m+(0,0,.03)],.012,'kabel2'); R.cy(0,a+e*.42,a+e*.52,.056,'kov',.054,12)
        R.cy(0,m-(0,0,.07),m+(0,0,.12),.07,'tma',.062,14); R.cy(0,m-(0,0,.03),m+(0,0,.01),.078,'kov',.078,14); R.cy(0,m-(0,0,.1),m-(0,0,.065),.05,'rez',.06,12)
        n=26; span=[(0,n),(3,n-2),(0,n),(8,n)][i]; ring_=[p+v(.345*cos(2*pi*k/n),.345*sin(2*pi*k/n),-.02+(.012*sin(k*2.1) if i%2 else 0)) for k in range(*span)]
        V,F=ring(ring_,.017,6,span==(0,n),1.6); c.piece(0,V,F,'zlut' if i==0 else 'plat')
        for k in range(3):
            q=2*pi*k/3+.6*i; w=p+v(.335*cos(q),.335*sin(q),-.03)
            if i==3 and k==0: continue
            R.tu(0,[m-(0,0,.0),(m+w)/2-(0,0,.03),w],.011,'kov',5)
        R.cy(i+1,p-(0,0,.05),p+(0,0,.03),.03,'kov',.022,10)
        for k in range(3):
            q=2*pi*k/3+.4*i; L=.295 if (i,k)!=(1,2) else .16; d=v(cos(q),sin(q),0); s=v(-sin(q),cos(q),0); V=[]
            for j in range(4): t=.02+(L-.02)*j/3; w=(.022,.036,.032,.018)[j]; V+=[p+d*t+s*w+v(0,0,.012),p+d*t+s*w+v(0,0,.004),p+d*t-s*w-v(0,0,.012),p+d*t-s*w-v(0,0,.004)]
            c.piece(i+1,V,[(j*4+z,j*4+(z+1)%4,(j+1)*4+(z+1)%4,(j+1)*4+z) for j in range(3) for z in range(4)]+[(3,2,1,0),(12,13,14,15)],'tma')
    # kulomet, pás nábojů, zásobník a raketnice
    R.bx(0,(0,-.02,-.23),(.13,.36,.13),'plat',bev=.2); R.cy(0,(0,.02,-.2),(0,.02,-.12),.09,'kov',.09,14)
    for k in range(5): q=k*2*pi/5; R.cy(0,(.032*cos(q),-.18,-.24+.032*sin(q)),(.032*cos(q),-.58,-.24+.032*sin(q)),.013,'tma',.013,7)
    for y in(-.26,-.4,-.555): R.cy(0,(0,y,-.24),(0,y-.022,-.24),.052,'kov',.052,14)
    R.bx(0,(.17,.12,-.23),(.15,.2,.16),'zelena',bev=.12); [R.cy(0,(.085+.006*k,.03-.016*k,-.17-.004*k),(.085+.006*k,-.03-.016*k,-.17-.004*k),.012,'mosaz',.006,7) for k in range(7)]
    R.bx(0,(-.19,-.02,-.22),(.13,.34,.13),'zelena',bev=.12); [(R.cy(0,(-.19+a*.032,-.18,-.22+b*.032),(-.19+a*.032,-.205,-.22+b*.032),.027,'tma',.027,9),R.ba(0,(-.19+a*.032,-.195,-.22+b*.032),.018,'rez',0,7,5,(1,1.5,1))) for a in(-1,1) for b in(-1,1)]
    # antény, výfuk, chladič, krabička
    R.tu(0,[(-.13,.24,.17),(-.135,.26,.34),(-.16,.31,.5)],.0095,'tma',5); R.ba(0,(-.16,.31,.5),.017,'oko',(255,60,30),7,5); R.tu(0,[(.13,.24,.17),(.13,.25,.3)],.009,'tma',5); [R.bx(0,(0,.4,-.05+.035*k),(.3,.04,.018),'tma',rx=.4) for k in range(5)]
    R.bx(0,(.06,.12,.2),(.16,.2,.08),'zelena',rz=.1,bev=.14); R.bx(0,(.06,.12,.243),(.17,.04,.014),'kuze',rz=.1); R.cy(0,(-.08,-.1,.17),(-.08,-.1,.21),.055,'kov',.05,12)
    return c,[],materialy(('59584d','77755f','98957f',.5))
def cerv():
    c,O=zaklad('tvory','cerv',[.98,.92,.88]); C=c.cap; P=c.piece; R=random.Random(41); N_=10; rad=[.36,.345,.33,.315,.3,.285,.268,.25,.225,.2]
    for k in range(N_-1): C(k,O[k],O[k+1],rad[k],rad[k+1],k=.04)
    f=O[9]-O[8]; f/=np.linalg.norm(f); u=np.cross(f,(0,0,1)); u/=np.linalg.norm(u); w=np.cross(u,f); at=lambda a,r,d:O[9]+f*d+(u*cos(a)+w*sin(a))*r
    C(9,O[9],O[9]+f*.1,.205,.215,k=.05); C(9,O[9]+f*.34,O[9]+f*.02,.17,.115,k=.02,cut=True); C(9,O[9]+f*.05,O[8]+f*.05,.12,.075,k=.02,cut=True)
    for i in range(6): a=2*pi*i/6+pi/6; C(9,at(a,.185,.06),at(a,.265,.2),.068,.045,k=.05); C(9,at(a,.265,.2),at(a,.25,.32),.043,.02,k=.02)
    for i in range(12): a=2*pi*i/12; q=v(cos(a)*.33,sin(a)*.33+.3,.02); C(0,q,q+v(cos(a)*.12,sin(a)*.12,-.02),.07,.05,k=.06)
    Y=np.array(O); S_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Y,axis=0),axis=1))]
    def d(X):
        D=np.linalg.norm(X[:,None]-Y[None],axis=2); k=np.clip(D.argmin(1),0,8); a_=Y[k];ab=Y[k+1]-a_; t=((X-a_)*ab).sum(1)/(ab*ab).sum(1); s=S_[k]+t*np.linalg.norm(ab,axis=1); s=s+.018*(fbm(X,3,2)-.5)
        fold=np.abs((s*8.6)%1-.5)*2; fine=np.abs((s*34)%1-.5)*2; m=ss(1.42,1.3,s)
        return m*(.026*ss(.0,.5,fold)**.6*-1+.013+.004*fine)*-1*-1-.012*(fbm(X,7,3)-.5)-.004*(nz(X,46)-.5)
    V,F=c.mesh(.0085,disp=d)
    # zuby: tři prstence a dráp na každém laloku
    for i in range(6): a=2*pi*i/6+pi/6; e=at(a,.25,.31); P(9,*horn(e,f*.13-(u*cos(a)+w*sin(a))*.07,.026,tuple(-(u*cos(a)+w*sin(a))*.25),7,5,.06,i),'bone'); [P(9,*horn(at(a+q,.235-.02*abs(q)*4,.18+.05*z),-(u*cos(a+q)+w*sin(a+q))*.075+f*.03,.0125,(0,0,0),5,3,.1,i*9+z),'tooth') for z in range(3) for q in(-.13,.13)]
    for j,(r_,dp,n,l) in enumerate(((.165,.1,22,.085),(.135,.02,18,.075),(.105,-.07,14,.065))):
        for i in range(n): a=2*pi*(i+.5*j)/n; P(9,*horn(at(a,r_,dp),-(u*cos(a)+w*sin(a))*l*.75+f*l*.55,.0135,(0,0,0),5,3,.1,i),'tooth')
    P(9,*ball(O[9]-f*.09,.085,12,8),'tongue')
    # hřbetní pláty, trny, štětiny, hnisavé vředy a kusy betonu v kůži
    for k in range(1,9):
        t=(O[min(9,k+1)]-O[k-1]); t/=np.linalg.norm(t); sx=np.cross(t,(0,-1,0)) if abs(t[1])<.9 else v(1,0,0); sx=v(1,0,0)-t*t[0]; sx/=np.linalg.norm(sx); bk=np.cross(t,sx); bk*=1 if bk[1]>0 or bk[2]>.6 else -1; m_=(O[k]+O[min(9,k+1)])/2 if k<9 else O[k]
        for i in range(-2,3):
            a=i*.5; n_=bk*cos(a)+sx*sin(a); P(k,*horn(m_+n_*(rad[k]-.03),n_*(.17-.02*abs(i)-.006*k)+t*.05,.046-.006*abs(i),tuple(-t*.18),7,4,.12,k*7+i),'bone')
        for i in range(12): a=R.uniform(1.5,4.8); n_=bk*cos(a)+sx*sin(a); P(k,*horn(O[k]+n_*(rad[k]-.01)+t*R.uniform(0,.13),n_*R.uniform(.05,.12)-t*.04,.0065,(0,0,-.2),3,3,.1,i),'claw')
        for i in range(5): a=R.uniform(.9,5.4); n_=bk*cos(a)+sx*sin(a); P(k,*ball(O[k]+n_*(rad[k]-.006)+t*R.uniform(0,.12),R.uniform(.018,.042),9,6),'boil')
    for i in range(20): a=2*pi*i/20+R.uniform(-.1,.1); r_=R.uniform(.42,.54); s=R.uniform(.05,.12); P(0,*slab(s*1.5,s,s*.8,rt(cos(a)*r_,.3+sin(a)*r_,.03,*[R.uniform(-1,1) for _ in range(3)]),.12),'hlina')
    return c,[('telo',V,F,'skin',9500,None)],dict(spol(),hlina=bmat('hlina',simple('2a2118','54432f','8a7658',10,'b8a27a',.2)),skin=bmat('skin',kuze(('3a1f1a','74443a','a3705c','8a5548','4e322a'),('4e1412','a03a30'),.62,('2a1614',4.6),'e0b8a0',zstin=(.28,'4a3a2a'))))
def hydra():
    c,O=zaklad('zvirata','hydra',[.95,.97,.9]); C=c.cap; P=c.piece; R=random.Random(51)
    C(0,(0,-.3,.66),(0,-.05,.66),.2,.185); C(0,(0,-.05,.65),(0,.24,.67),.165,.15,k=.07); C(0,(0,.22,.68),(0,.36,.66),.165,.13,k=.07); C(0,(0,-.32,.6),(0,-.18,.53),.13,.12,k=.07); C(0,(0,-.38,.7),(0,-.52,.735),.125,.1,k=.07); C(0,(0,-.28,.8),(0,.3,.79),.05,.04,k=.06)
    for s in(-1,1): C(0,(s*.12,-.24,.72),(s*.15,-.2,.78),.12,.1,k=.05)
    for i,b in enumerate(range(5,10)): a=O[b]; e=O[b+1] if b<9 else a+v(.06,.14,-.02); C(b,a,e,.085-.015*i,.07-.0135*i,k=.03)
    for q in range(4):
        b=10+4*q; a0,a1,a2,a3=(O[b+i] for i in range(4)); hind=q%2; s=-1 if q<2 else 1; up=.108 if hind else .092
        C(b,a0+v(0,.02*hind,.02),a0+(a1-a0)*.45,up,up*.8,k=.05); C(b,a0+(a1-a0)*.4,a1,up*.78,.056,k=.04)
        if hind: C(b,a0+v(0,.05,-.02),a0+(a1-a0)*.6+v(0,.05,0),up*.72,up*.45,k=.04)
        C(b+1,a1,a1+(a2-a1)*.5,.058,.045,k=.03); C(b+1,a1+(a2-a1)*.45,a2,.045,.035,k=.025); C(b+2,a2,a3+v(0,.01,.05),.038,.038,k=.02); C(b+3,a3+v(0,.02,.055),a3+v(0,-.05,.036),.044,.042,k=.03)
        for t in range(3): x=(t-1)*.042; e=a3+v(x*1.35,-.12-.02*(t==1),.024); C(b+3,a3+v(x*.8,-.04,.035),e,.025,.02,k=.012); P(b+3,*horn(e+v(0,-.004,.006),(x*.2,-.062,-.016),.0145,(0,0,-.25),6,4,.05,t),'claw')
    def hlava(b,j,o,yaw,pit,k_,kin=0):
        "dravčí lebka: b hlava, j čelist, o počátek za očima, yaw/pit natočení, k_ měřítko"
        Q=rt(0,0,0,pit,0,yaw)[:3,:3]*k_; q=lambda x,y,z:o+Q@v(x,y,z); L=lambda *a:Q@v(*a)
        C(b,q(0,.02,.01),q(0,-.1,.015),.112*k_,.1*k_,k=.05); C(b,q(0,-.12,.0),q(0,-.33,-.02),.076*k_,.05*k_,k=.045); C(b,q(0,-.3,.012),q(0,-.35,.0),.04*k_,.032*k_,k=.03)
        for s in(-1,1):
            C(b,q(s*.045,-.2,.055),q(s*.095,-.03,.085),.024*k_,.034*k_,k=.025); C(b,q(s*.108,-.12,.034),q(s*.085,-.095,.03),.034*k_,k=.008,cut=True); C(b,q(s*.026,-.4,.012),q(s*.022,-.35,.01),.012*k_,k=.006,cut=True); C(b,q(s*.095,.02,-.05),q(s*.1,-.07,-.05),.045*k_,.032*k_,k=.03)
        C(b,q(0,-.4,-.115),q(0,-.05,-.095),.06*k_,.062*k_,k=.014,cut=True)
        for s in(-1,1): C(j,q(s*.078,.0,-.115),q(s*.034,-.29,-.175),.03*k_,.022*k_,k=.03)
        C(j,q(0,-.02,-.125),q(0,-.27,-.182),.05*k_,.03*k_,k=.04)
        for s in(-1,1):
            P(b,*ball(q(s*.09,-.108,.034),.026*k_,12,8),'eye',(255,150,20)); P(b,*ball(q(s*.108,-.121,.036),.0095*k_,6,5,(.6,.6,2.1)),'claw')
            for i in range(7): y=-.35+.042*i; x=.026+.0095*i; P(b,*horn(q(s*x,y,-.052),L(0,.004,-.036-.04*(i==1)),(.0095+.004*(i==1))*k_,(0,0,0),5,3,.1,i),'tooth'); P(j,*horn(q(s*(x-.004),y+.035,-.155+.006*i),L(0,.0,.038+.03*(i==1)),.0095*k_,(0,0,0),5,3,.1,i+9),'tooth')
            for i in range(3): P(b,*horn(q(s*(.055+.028*i),.01+.03*i,.095-.03*i),L(s*.05,.17-.03*i,.09-.03*i),.026*k_,tuple(L(0,.1,.25)),7,5,.08,i),'bone')
        P(j,*ball(q(0,-.16,-.13),1,10,6,(.034*k_,.11*k_,.016*k_)),'tongue')
        for i in range(4): P(b,*horn(q(0,-.27+.075*i,.055+.017*i),L(0,.045,.045+.01*i),.014*k_,(0,0,0),5,3,.1,i),'bone')
        return q
    h=O[3]; C(3,(0,-.5,.735),h+v(0,.02,.01),.105,.1,k=.06); hlava(3,4,h+v(0,.01,.02),0,0,1.)
    for s,b in((-1,1),(1,2)): # postranní hady krky
        pts=[O[b]+v(s*.0,.02,.0),O[b]+v(s*.13,.05,.2),O[b]+v(s*.25,.03,.41),O[b]+v(s*.3,-.07,.6 if s<0 else .52)]; r_=[.108,.088,.076,.074]
        for k in range(3): C(b,pts[k],pts[k+1],r_[k],r_[k+1],k=.04)
        hlava(b,b,pts[3]+v(s*.005,-.03,.01),-s*(-.32),.12,.86)
        for k in range(9): t=k/8*2.6; i=int(t); p=pts[i]+(pts[i+1]-pts[i])*(t-i); r1=r_[i]+(r_[i+1]-r_[i])*(t-i); P(b,*horn(p+v(-s*.01,r1*.82,.01),(0,.075,.05),.018,(0,0,.2),6,3,.1,k),'bone')
        for i in range(3): a=R.uniform(0,6); P(b,*ball(pts[i]+v(cos(a)*r_[i],sin(a)*r_[i],.06),R.uniform(.016,.03),8,5),'boil')
    for i in range(11): y=-.4+.075*i; P(0,*horn((0,y,.86-.02*(i>7)*(i-7)-.0*i),(0,.07,.14-.007*abs(i-3)),.03,(0,.15,0),7,4,.1,i),'bone')
    for i,b in enumerate(range(5,10)): P(b,*horn(O[b]+v(0,.03,.07-.012*i),(0,.07,.08-.012*i),.02-.003*i,(0,.15,0),6,3,.1,i),'bone')
    for s in(-1,1):
        for i in range(4): y=-.02+.07*i; P(0,*ring([(s*(.176-.006*i)*sin(t),y+.03*t,.655+(.176-.006*i)*cos(t)) for t in np.linspace(1.05,2.1,6)],.0125,5,False),'bone')
        for i in range(9): a=R.uniform(.3,1.3); y=R.uniform(-.3,.32); P(0,*ball((s*sin(a)*.17,y,.67+cos(a)*.16),R.uniform(.018,.036),9,6),'boil')
    def d(X):
        g=X*30; i=np.floor(g[:,1]+.5*np.floor(g[:,2]*1.1)); e=np.maximum(np.abs((g[:,1]+.5*np.floor(g[:,2]*1.1))%1-.5),np.abs((g[:,2]*1.1)%1-.5))*2; return .007*ss(.55,1.,e)-.003-.01*(fbm(X,8,3)-.5)-.003*(nz(X,52)-.5)
    V,F=c.mesh(.0068,disp=d)
    return c,[('telo',V,F,'skin',13500,None)],dict(spol(),skin=bmat('skin',kuze(('1c2620','3a4c3c','5c6e52','7a7c58','2e3a30'),('4e1614','98382e'),.64,('141a16',6.),'c0c8a0',zstin=(.42,'8a8462'))))
if __name__=='__main__':
    for n in sys.argv[1:] or('had','netopyr','vran','dron','cerv','hydra'): c,L,M=globals()[n](); save(c,L,M,soft=.03 if n=='cerv' else .022)
