from sculpt import *
import sculpt,sys
B=dict(tail=5,legs=8,g='zvirata')
DRUHY=dict(
 vlk=dict(col=('2d2a28','6a645c','a49c8e','cfc6b4'),raw='6e2a22',bald=.12,mane=1.,chest=.2,belly=.135,hip=.165,neck=.15,leg=1.,muzzle=.3,skull=.118,ear=.15,tail=.075,eye=(236,176,60),ribs=0,strands=150,grade=[1,.97,.93]),
 divoky=dict(col=('2f1f15','6d4a30','9c7349','c8a274'),raw='8a3a2c',bald=.42,mane=.35,chest=.18,belly=.108,hip=.148,neck=.115,leg=.88,muzzle=.29,skull=.112,ear=.14,tail=.04,eye=(226,196,90),ribs=1.,strands=70,grade=[1,.93,.86]),
 pes=dict(col=('33261a','7d5a38','ae8655','dcc093'),raw='7d3c2e',bald=.06,mane=.4,chest=.19,belly=.135,hip=.16,neck=.13,leg=.96,muzzle=.27,skull=.118,ear=.15,tail=.055,eye=(120,72,30),ribs=0,strands=80,grade=[1,.95,.88],pas=1),
 kocka=dict(col=('2a2624','6b5f52','9a8c79','cfc2ab'),raw='7d3c2e',bald=.16,mane=.25,chest=.155,belly=.125,hip=.15,neck=.105,leg=.8,muzzle=.17,skull=.12,ear=.15,tail=.045,eye=(180,226,70),ribs=0,strands=60,grade=[1,.96,.9]),
 krysa=dict(col=('241d19','544840','857566','b3a38f'),raw='a8604f',bald=.3,mane=.3,chest=.16,belly=.185,hip=.19,neck=.13,leg=.72,muzzle=.27,skull=.105,ear=.15,tail=.026,eye=(230,40,20),ribs=0,strands=110,grade=[1,.93,.88],rat=1),
 bestie=dict(col=('2f1a16','6a4238','94695a','c0a08a'),raw='86493c',bald=.6,mane=.15,chest=.225,belly=.125,hip=.18,neck=.155,leg=1.12,muzzle=.31,skull=.125,ear=.1,tail=.05,eye=(255,120,20),ribs=1.,strands=26,grade=[1,.9,.84],spikes=1,big=1),
 jester=dict(col=('23261b','4d5236','7c7a4c','b0a26c'),raw='3a2a1c',bald=.0,mane=0,chest=.235,belly=.17,hip=.2,neck=.165,leg=1.18,muzzle=.32,skull=.13,ear=0,tail=.095,eye=(255,160,30),ribs=0,strands=0,grade=[1,.95,.82],spikes=2,scales=1,big=1),
 medved=dict(col=('20140d','553621','85593a','b48a60'),raw='7a2a20',bald=.2,mane=1.,chest=.34,belly=.31,hip=.32,neck=.235,leg=1.6,muzzle=.24,skull=.17,ear=.11,tail=.04,eye=(220,150,50),ribs=.0,strands=170,grade=[1,.94,.87],bear=1,big=1))
def udelej(name):
    P=DRUHY[name]; sculpt.GRADE=P['grade']; R=random.Random(sum(map(ord,name))); c=Char('zvirata',name); O=[m[:3,3].copy() for m in c.M]
    I=np.eye(4); c.S=np.stack([I]*len(O)); c.sc=lambda b:1.
    leg0=4 if P.get('bear') else 8; tails=[3] if P.get('bear') else [3,4,5,6,7]; H,J=1,2; h=O[1]; k_=P['skull']/.118
    V3=lambda *a:np.array(a,float); C=lambda b,a,e,r1,r2=None,**k:c.cap(b,tuple(a),tuple(e),r1,r2,**k)
    sh=(O[leg0]+O[leg0+8])/2; hp=(O[leg0+4]+O[leg0+12])/2; zt=sh[2]; w=P['chest']; rat=P.get('rat'); bear=P.get('bear')
    top=.05 if not rat else .02
    # trup
    C(0,(0,sh[1]+.02,zt+.0),(0,sh[1]+.14,zt+.02),w,w*.92); C(0,(0,sh[1]-.05,zt-.02),(0,sh[1]+.06,zt-.1),w*.74,w*.7,k=.06)
    C(0,(0,sh[1]+.16,zt+.02),(0,hp[1]-.06,hp[2]+.03+(.03 if rat else 0)),P['belly']*1.08,P['belly'],k=.07); C(0,(0,hp[1]-.08,hp[2]+.02),(0,hp[1]+.08,hp[2]+.01),P['hip'],P['hip']*.86,k=.07)
    nk=V3(0,h[1]+.06,h[2]-.02); C(0,(0,sh[1]-.02,zt+.07),nk,P['neck']*1.2,P['neck'],k=.08); C(1,nk,(0,h[1]-.02,h[2]+.02),P['neck']*.96,P['skull']*.95,k=.05)
    for s in(-1,1):
        C(0,(s*w*.52,sh[1]+.06,zt+.1),(s*w*.72,sh[1]-.02,zt-.06),w*.42,w*.36,k=.03)     # lopatka
        for i in range(6 if P['ribs'] else 0):
            y=sh[1]+.13+.052*i; r=w*.93-(w-P['belly'])*(i/6)**1.2; a0=P['ribs']*.011
            pts=[(s*(r+a0)*sin(t),y+.05*(1-cos(t)),zt+.015+(r+a0)*cos(t)) for t in(.75,1.3,1.85,2.3)]
            for p,q in zip(pts,pts[1:]): C(0,p,q,.0135*(.6+.4*P['ribs']),k=.014)
    for i in range(9): y=sh[1]-.02+(hp[1]-sh[1]+.1)*i/8; C(0,(0,y-.012,zt+(w if i<3 else w-(w-P['belly'])*min(1,(i-2)/3))+.012-(.02 if i>6 else 0)),(0,y+.012,zt+(w if i<3 else w-(w-P['belly'])*min(1,(i-2)/3))+.012-(.02 if i>6 else 0)),.021*(1.2 if P['ribs']>.5 else .7),k=.03)
    # nohy ve světových bodech kloubů
    L=P['leg']
    for q in range(4):
        b=leg0+4*q; a0,a1,a2,a3=(O[b+i] for i in range(4)); s=-1 if q<2 else 1; hind=q%2==1; S=min(1,(a0[2]/.7)) if rat else 1.
        up=(.105 if hind else .085)*L*(.92 if rat else 1); C(b,a0+V3(0,.02 if hind else 0,.02),a0+(a1-a0)*.45,up,up*.78,k=.05); C(b,a0+(a1-a0)*.4,a1,up*.74,.05*L,k=.04)
        if hind: C(b,a0+V3(s*.01,.05,-.02),a0+(a1-a0)*.6+V3(0,.045,0),up*.72,up*.45,k=.04)
        C(b+1,a1+V3(0,0,.012),a1+(a2-a1)*.5,.053*L,.042*L,k=.03); C(b+1,a1+(a2-a1)*.45,a2,.042*L,.031*L,k=.025); C(b+1,a1+(a2-a1)*.12+V3(0,.022*(1 if hind else -.4),0),a1+(a2-a1)*.5+V3(0,.02*(1 if hind else -.4),0),.036*L,.026*L,k=.02)
        C(b+2,a2,a3+V3(0,.012,.045),.034*L,.032*L,k=.02); f=1.24 if bear else .8 if rat else 1.; C(b+3,a3+V3(0,.012,.05*f),a3+V3(0,-.055*f,.034*f),.04*f*L**.5,.04*f*L**.5,k=.03)
        for t in range(4):
            x=(t-1.5)*.027*f*L**.5; e=a3+V3(x*1.15,-.105*f-.014*(t in(1,2)),.022*f); C(b+3,a3+V3(x*.9,-.055*f,.032*f),e,.0215*f*L**.4,.018*f,k=.01)
            big=1.9 if P.get('big') else 1.; V,F=horn(e+V3(0,-.008,.004),(x*.1,-.032*f*big,-.014*f),.0085*f*big**.5,(0,0,-.35),6,3,0); c.piece(b+3,V,F,'claw')
    # ocas
    if len(tails)>1:
        T=[O[i] for i in tails]; T.append(T[-1]+(T[-1]-T[-2])*1.1); tr=P['tail']; prof=[1,1.12,1.05,.85,.6,.25] if not rat else [1.25,1.,.85,.7,.5,.2]
        if P.get('scales'): prof=[1.3,1.05,.8,.58,.36,.12]
        C(tails[0],hp+V3(0,.1,.03),T[0],tr*1.3+.02,tr*prof[0],k=.05)
        for i,b in enumerate(tails): C(b,T[i],T[i+1],tr*prof[i],tr*prof[i+1],k=.02)
    else: C(3,O[3]-V3(0,.05,0),O[3]+V3(0,.09,-.05),.055,.04,k=.04)
    # hlava
    K=k_; mz=P['muzzle']; hh=lambda x,y,z:h+V3(x*K,y,z*K); X=dict(k=.03)
    C(H,hh(0,.02,.055),hh(0,-.08,.06),.108*K,.1*K,k=.04); C(H,hh(0,-.1,.045),hh(0,-mz-.02,.012),.074*K,.045*K,k=.04); C(H,hh(0,-mz,.028),hh(0,-mz-.035,.02),.033*K,.028*K,k=.02)
    for s in(-1,1):
        C(H,hh(s*.05,-.09,.005),hh(s*.03,-mz,-.004),.043*K,.03*K,k=.02); C(H,hh(s*.075,-.02,-.0),hh(s*.07,-.1,.012),.044*K,.034*K,k=.03)
        C(H,hh(s*.028,-.15,.095),hh(s*.08,-.1,.102),.02*K,.021*K,k=.018); C(H,hh(s*.062,-.155,.066),hh(s*.055,-.12,.066),.0215*K,k=.008,cut=True); C(H,hh(s*.017,-mz-.075,.026),hh(s*.014,-mz-.04,.026),.0085*K,k=.004,cut=True)
        if P['ear'] and not bear and not rat:
            e0=hh(s*.066,.012,.118); e1=e0+V3(s*.045,.03,P['ear']*(1. if not(name=='divoky' and s>0) else .55)); C(H,e0,e0+(e1-e0)*.5,.042*K,.031*K,k=.02); C(H,e0+(e1-e0)*.5,e1,.031*K,.009,k=.008); C(H,e0+V3(s*.012,-.05,.02),e1+V3(-s*.004,-.028,-.03),.024*K,.008,k=.008,cut=True)
        elif P['ear']: e0=hh(s*.082,.02,.12); C(H,e0,e0+V3(s*.028,.0,.035),.046*K*(1.05 if rat else 1),k=.014); C(H,e0+V3(s*.018,-.05,.028),e0+V3(s*.03,-.03,.04),.034*K,k=.008,cut=True)
    C(H,hh(0,-.115,-.052),hh(0,-mz-.09,-.056),.035*K,.034*K,k=.012,cut=True)
    j=O[2]; dy=V3(0,*(c.M[2][1:3,1]/np.linalg.norm(c.M[2][1:3,1]))); jl=mz-.09+.02; tip=j-dy*(jl+.05*K); base=j+dy*.02
    for s in(-1,1): C(J,base+V3(s*.07*K,.04,.02),tip+V3(s*.026*K,.02,.0),.03*K,.021*K,k=.014)
    C(J,tip+V3(-.018*K,.012,-.002),tip+V3(.018*K,.012,-.002),.023*K,k=.012); C(J,base+V3(0,0,-.02),tip+V3(0,.05,-.014),.044*K,.022*K,k=.02)
    # povrch
    fur=1-P['bald']*.75; sc_=P.get('scales')
    def disp(q):
        f=nz(q*np.array([1,.28,.8]),34,1)-.5; g=nz(q*np.array([1,.35,.9]),15,2)-.5; a=fbm(q,8,3)-.5; ve=np.abs(nz(q,11,3)-.5)
        d=-.0125*f*fur-.012*g*fur-.008*a-(1-fur)*.005*np.exp(-(ve/.03)**2)
        if sc_:
            u=q*np.array([1,1,1])*26; i=np.floor(u[:,1]+u[:,2]*.0); y=(u[:,1]%1)-.5; x=((u[:,0]*.9+u[:,2]*.9+.5*(i%2))%1)-.5; d=d*.4+.010*ss(.3,.5,np.maximum(np.abs(x),np.abs(y)))-.005
        head=ss(.0,-.1,q[:,1]-h[1]); return d*(1-.6*head)
    V,F=c.mesh(.0062 if bear else .0052,disp=disp); print(name,'povrch',len(V))
    Pc=c.piece; eyeY=-.128*1.
    for s in(-1,1):
        Vb,Fb=ball(hh(s*.06,-.132-(.012 if bear else 0),.068),.0155*K*(1.15 if bear else 1),9,7); Pc(H,Vb,Fb,'eye',P['eye']); Vb,Fb=ball(hh(s*.0645,-.1445-(.0145 if bear else 0),.0685),.0062*K,7,5,(.6,1,1.25)); Pc(H,Vb,Fb,'claw')
    Vb,Fb=ball(hh(0,-mz-.062,.034),.0235*K,9,6,(1.15,.8,.8)); Pc(H,Vb,Fb,'nose')
    # zuby
    if rat:
        for s in(-1,1):
            Pc(H,*horn(hh(s*.012,-mz-.045,-.012),(0,-.012,-.075),.0125,(0,.15,0),6,4,.05),'tooth'); Pc(J,*horn(tip+V3(s*.01,.0,.01),(0,-.004,.055),.0105,(0,.1,0),6,4,.05),'tooth')
        for s in(-1,1):
            for i in range(5): Pc(H,*horn(hh(s*.03,-mz-.02+.012*i,.002),(s*(.12+.02*i),-.03+.02*i,.035-.018*i),.0016,(0,0,-.2),3,3,0,i),'claw')
    else:
        bg=1.35 if P.get('big') else 1.
        for s in(-1,1):
            for i in range(7):
                t=i/6; y=-mz-.03+t*(mz-.1); x=.026+.022*t; l=(.05 if i==1 else .022+.006*(i%2))*bg; Pc(H,*horn(hh(s*x,y,-.02),(s*.002,0,-l),.0095*bg**.5*(1.25 if i==1 else 1),(0,.12,0),5,3,.1,i),'tooth')
                p=tip+(base-tip)*(t*.8+.04)+V3(s*(.02+.03*t)*K,0,.014); Pc(J,*horn(p,(0,0,(.044 if i==1 else .02)*bg),.0085*bg**.5,(0,.1,0),5,3,.1,i+9),'tooth')
        for i in range(4): Pc(H,*horn(hh((i-1.5)*.0145,-mz-.052,-.012),(0,-.002,-.02),.0065,(0,0,0),5,2,.1,i),'tooth'); Pc(J,*horn(tip+V3((i-1.5)*.0125,-.006,.012),(0,0,.018),.006,(0,0,0),5,2,.1,i),'tooth')
        Pc(J,*slab(.046*K,jl*.72,.012,rt(*(tip+(base-tip)*.42+V3(0,0,.006)),math.asin(np.clip(dy[2],-1,1)),0,0),.3),'tongue')
    # srst
    def body(q,b=None):
        x=np.array(q,np.float32)[None]; return float(c.field(x,None if b is None else (lambda p:p[0]==b))[0])
    for i in range(P['strands']):
        u=R.random(); 
        if u<.5*P['mane']+.1: y=R.uniform(h[1]+.03,sh[1]+.12); th=R.gauss(0,1.); ce=V3(0,y,zt+.05+(h[2]-zt)*np.clip((sh[1]-y)/(sh[1]-h[1]),0,1)*.8); l=R.uniform(.07,.14)*(1.25 if bear else 1)
        elif u<.82: y=R.uniform(sh[1],hp[1]+.1); th=R.gauss(0,.6); ce=V3(0,y,zt+.01); l=R.uniform(.05,.1)
        else: y=R.uniform(sh[1]-.05,hp[1]); th=pi+R.gauss(0,.45); ce=V3(0,y,zt); l=R.uniform(.05,.1)
        d=V3(sin(th),0,cos(th)); t=.05
        while body(ce+d*t)<0 and t<.6: t+=.012
        if t>=.6: continue
        tip_=V3(0,l,-l*.25 if abs(th)<2 else -l*.7)+d*l*.35; b=0 if y>h[1]+.09 else 1; Pc(b,*horn(ce+d*(t-.012),tip_,R.uniform(.009,.016)*(1.3 if bear else 1),tuple(d*.2),3,3,.1,i),'fur')
    if len(tails)>1 and not rat and P['tail']>.045 and not sc_:
        for i in range(44):
            b=R.randrange(5); p=T[b]+(T[b+1]-T[b])*R.random(); th=R.uniform(0,6.28); d=V3(cos(th),0,sin(th)); Pc(tails[b],*horn(p+d*P['tail']*.75,(T[b+1]-T[b])*R.uniform(.5,.9)+d*.03+V3(0,0,-.015),R.uniform(.009,.015),(0,0,-.2),3,3,.1,i),'fur')
    if P.get('spikes'):
        n=11
        for i in range(n):
            y=sh[1]-.1+(hp[1]-sh[1]+.2)*i/(n-1); z=zt+.4
            while body((0,y,z))>0 and z>zt: z-=.01
            l=(.1+.07*sin(pi*i/(n-1)))*(1.15 if P['spikes']==2 else 1.); Pc(0,*horn((R.uniform(-.01,.01),y,z-.02),(R.uniform(-.02,.02),l*.55,l),.03,(0,.25,0),7,4,.12,i),'bone')
        if P['spikes']==2:
            for s in(-1,1):
                Pc(H,*horn(hh(s*.07,.0,.13),(s*.12,.14,.13),.036,(-s*.25,.1,.25),8,6,.1,3),'bone'); Pc(H,*horn(hh(s*.03,-.12,.112),(s*.02,-.01,.06),.015,(0,.2,0),6,3,.1,4),'bone')
                for i in range(4): Pc(0,*horn((s*w*.78,sh[1]-.02+.08*i,zt+.1),(s*.09,.06,.05),.023,(0,.2,0),6,3,.1,i),'bone')
        else:
            for i in range(9): y=R.uniform(sh[1],hp[1]); s=R.choice([-1,1]); r=R.uniform(.018,.036); th=R.uniform(.5,1.3); d=V3(s*sin(th),0,cos(th)); t=.05
            for i in range(9):
                y=R.uniform(sh[1],hp[1]); s=R.choice([-1,1]); r=R.uniform(.018,.036); th=R.uniform(.5,1.3); d=V3(s*sin(th),0,cos(th)); t=.05
                while body((0,y,zt)+d*t)<0 and t<.5: t+=.01
                Pc(0,*ball((0,y,zt)+d*(t-r*.3),r,8,6),'boil')
    if P.get('pas'):
        for z in(0,): Pc(0,*ring([(P['neck']*1.05*cos(a),h[1]+.1+.03*sin(a),h[2]-.05+P['neck']*1.05*sin(a)) for a in np.linspace(0,2*pi,22,endpoint=False)],.026,6,True,1.),'leather')
    def skin(n):
        p=n.z()
        m=n.n('Mapping'); n.l(n.pos,m.inputs['Vector']); m.inputs['Scale'].default_value=(1,.22,.34)
        big=n.noise(4.2,8,.66); f=n.noise(74,4,.55,m.outputs[0]); fine=n.noise(110,3,.6,m.outputs[0]); cv=cav(n); a,b_,d,e=P['col']
        t=n.math('ADD',n.math('MULTIPLY',f,.62),n.math('MULTIPLY',big,.38)); col=n.ramp(t,(.24,a),(.44,b_),(.62,d),(.85,e))
        z=n.math('SUBTRACT',p[2],zt); up=n.ramp(n.math('ADD',n.math('MULTIPLY',z,1.7),.42),(.42,0),(.72,.72)); col=n.mix(up,col,n.ramp(f,(.35,a),(.7,b_))); dn=n.ramp(n.math('ADD',n.math('MULTIPLY',z,-1.8),.3),(.42,0),(.8,.45)); col=n.mix(dn,col,n.ramp(f,(.3,b_),(.6,e)))
        if P['bald']: 
            mask=n.ramp(n.noise(3.4,8,.68,None,.7),(.74-.4*P['bald'],0),(.78-.4*P['bald'],1)); r=n.mix(.6,P['raw'],n.ramp(n.noise(9,8,.7),(.3,'3a120d'),(.55,P['raw']),(.75,'c98a72'))); col=n.mix(n.math('MULTIPLY',mask,.9),col,r)
        col=n.mix(.45,col,n.ramp(fine,(.3,.45),(.68,1.1 if False else 1.)),'MULTIPLY'); foot=n.math('SUBTRACT',1,n.math('DIVIDE',p[2],.16),True); col=n.mix(n.math('MULTIPLY',foot,.6),col,'1f1610')
        col=n.mix(n.ramp(cv,(.41,.85),(.494,0)),col,'120b08'); col=n.mix(n.ramp(cv,(.51,0),(.6,.28)),col,e); col=n.mix(1,col,n.ramp(n.ao(.12),(.12,.35),(.75,1)),'MULTIPLY'); return col,n.math('ADD',n.math('MULTIPLY',f,.6),n.math('MULTIPLY',fine,.4))
    a,b_,d,e=P['col']; glow='d8e85a'
    MT=dict(skin=bmat('skin',skin),fur=bmat('fur',simple(a,b_ if name!='vlk' else '4a4642',d,30,e,.1)),claw=bmat('claw',simple('15100d','2c221b','55453a',22,'8d765a',.15)),tooth=bmat('tooth',simple('7a5c30','c0a468','e2d2a0',26,'f0e4b8',.2)),bone=bmat('bone',simple('6e5130','b79a68','e4d2a2',10,'fff2cc',.25)),nose=bmat('nose',simple('120d0c','241b19','3c302c',20,'6b5850',.1) if not rat else simple('6e3a32','a8665a','cf9486',20,'e0b0a0',.1)),
        tongue=bmat('tongue',simple('5a1a1a','8e3434','b85a50',20,'d07a70',.1)),leather=bmat('leather',simple('3a1512','6b231c','92392c',14,'b86a50',.1)),boil=bmat('boil',simple('8a2a14','c8641e','e8c04a',12,'fff0a0',.4)),eye=bmat('eye',simple(glow,glow,glow)))
    out=[('telo',V,F,'skin',9800 if not bear else 10500,None)]
    save(c,out,MT,soft=.026)
if __name__=='__main__':
    for n in sys.argv[1:] or DRUHY: udelej(n)
