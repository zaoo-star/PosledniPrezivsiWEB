from sculpt import *
import sculpt; sculpt.GRADE=[.95,.92,.90]
c=Char('lidstvo','chodec'); C=c.cap; P=c.piece; H,J=1,2
inv=[np.linalg.inv(m) for m in c.M]; loc=lambda b,X:(np.c_[X,np.ones(len(X))]@inv[b].T)[:,:3]
sho=[loc(0,c.M[b][:3,3][None])[0] for b in (3,9)]; hip=[loc(0,c.M[b][:3,3][None])[0] for b in (5,11)]
print('ramena',np.round(sho,3),'kyčle',np.round(hip,3))
# lidská hlava: jednotné měřítko a zvednutý pohled
_a=-.72; Q=np.array([[1,0,0],[0,cos(_a),-sin(_a)],[0,sin(_a),cos(_a)]]); o=c.M[1][:3,3].copy(); c.S=c.M.copy(); u0=c.M[1][:3,:3]; u0=u0/np.linalg.norm(u0,axis=0)
for b in (1,2):
    r=c.M[b][:3,:3]; r=r/np.linalg.norm(r,axis=0); c.S[b][:3,:3]=.98*Q@r; c.S[b][:3,3]=Q@(c.M[b][:3,3]-o)*(1 if b==1 else .55)+o+np.array([0,.115,.115])
# trup: vychrtlý, propadlé břicho, klíční kosti
C(0,(-.05,.01,.0),(.05,.01,.0),.125); C(0,(0,.01,.06),(0,.0,.24),.118,.122,k=.04); C(0,(-.05,.01,.36),(.05,.01,.36),.145,k=.05); C(0,(-.09,.02,.5),(.09,.02,.5),.13,k=.05); C(0,(0,.07,.53),(0,.05,.61),.12,.085,k=.05)
_h=loc(0,(c.S[1]@np.array([0,.03,-.01,1.]))[None,:3])[0]; C(0,(0,.04,.6),tuple(_h),.078,.062,k=.035)
for k,s in enumerate((-1,1)):
    sx,sy,sz=sho[k]; C(0,(s*.05,.02,.62),(sx*.8,sy+.01,sz+.02),.075,.075,k=.04); C(0,(s*.02,-.1,.58),(sx*.85,sy-.05,sz+.035),.02,.02,k=.018)
    C(0,(s*.07,-.09,.5),(s*.13,-.07,.53),.058,.05,k=.025); C(0,(s*.1,.12,.52),(s*.08,.11,.36),.07,.045,k=.02)
    for i in range(5):
        z=.44-.046*i; r_=[(s*.028,-.139,z),(s*.1,-.122,z+.004),(s*.158,-.062,z+.016),(s*.178,.02,z+.034)]
        for a_,b_ in zip(r_,r_[1:]): C(0,a_,b_,.0155,k=.007)
    C(0,(s*.03,-.07,.6),(_h[0]+s*.035,_h[1]-.03,_h[2]-.03),.018,.016,k=.012)
    C(0,(hip[k][0],hip[k][1]+.03,.02),(hip[k][0],hip[k][1]+.04,-.05),.095,k=.03)
# hlava
C(H,(0,.03,.07),(0,-.02,.08),.108,.102,k=.02); C(H,(0,.05,.0),(0,.0,-.02),.092,.08,k=.03); C(H,(-.055,-.092,.05),(.055,-.092,.05),.025,k=.014)
C(H,(0,-.1,.04),(0,-.124,.012),.012,.012,k=.012); C(H,(-.009,-.142,-.004),(-.008,-.11,.004),.0075,k=.005,cut=True); C(H,(.009,-.142,-.004),(.008,-.11,.004),.0075,k=.005,cut=True); C(H,(-.05,-.1,.05),(-.012,-.112,.044),.0125,k=.024); C(H,(.05,-.1,.05),(.012,-.112,.044),.0125,k=.024); C(H,(-.026,-.092,-.032),(.026,-.092,-.032),.036,k=.03)
for s in(-1,1):
    C(H,(s*.083,-.04,.0),(s*.045,-.098,-.012),.02,.018,k=.032); C(H,(s*.098,.01,-.002),(s*.108,.026,.022),.012,.015,k=.008)
    C(H,(s*.04,-.135,.02),(s*.04,-.095,.02),.0245,k=.008,cut=True); C(H,(s*.085,-.075,-.05),(s*.085,-.05,-.03),.024,k=.02,cut=True)
C(H,(0,-.15,-.078),(0,-.05,-.075),.04,.032,k=.01,cut=True)
for s in(-1,1): C(J,(s*.068,.025,.0),(s*.045,-.085,-.04),.026,.024,k=.012)
C(J,(-.03,-.105,-.05),(.03,-.105,-.05),.025,k=.012); C(J,(0,-.09,-.06),(0,.02,-.05),.035,k=.02)
# paže, dlaně, nohy
for s,(U,L,T,K,Pa,F) in((-1,(3,4,5,6,7,8)),(1,(9,10,11,12,13,14))):
    C(U,(-s*.02,0,.01),(s*.01,0,-.06),.078,.07,k=.03); C(U,(0,0,0),(0,0,-.375),.056,.046); C(U,(0,-.03,-.13),(0,-.022,-.27),.046,.036,k=.012); C(U,(0,.03,-.1),(0,.026,-.28),.045,.036,k=.012)
    C(L,(0,.02,.01),(0,.02,-.015),.044,k=.02); C(L,(0,0,0),(0,0,-.395),.05,.035); C(L,(s*.018,-.008,-.03),(s*.006,-.004,-.2),.045,.032,k=.012); C(L,(-s*.018,.008,-.05),(0,.008,-.22),.04,.028,k=.012)
    C(Pa,(0,0,.03),(0,-.004,-.08),.044,.05,k=.02); C(Pa,(-.036,-.004,-.09),(.036,-.004,-.09),.032,k=.015)
    for q in range(4):
        x=(q-1.5)*.031; l=(.9,1.05,1,.8)[q if s>0 else 3-q]; sp=1.35; k0=(x,-.004,-.1); k1=(x*sp,-.02,-.1-.075*l); k2=(x*sp*1.05,-.06,-.1-.135*l); k3=(x*sp,-.1,-.1-.17*l)
        C(Pa,k0,k1,.019,.0175,k=.008); C(Pa,k1,k2,.0185,.0155,k=.005); C(Pa,k2,k3,.016,.011,k=.005); V_,F_=horn((k3[0],k3[1]+.003,k3[2]+.003),(0,-.026,-.018),.0095,(0,-.1,-.3),6,3,0); P(Pa,V_,F_,'claw')
    t0=(-s*.04,-.015,-.02); t1=(-s*.075,-.05,-.07); t2=(-s*.08,-.085,-.115); C(Pa,t0,t1,.026,.02,k=.012); C(Pa,t1,t2,.02,.014,k=.006)
    C(T,(0,0,0),(0,0,-.42),.098,.06,g='leg'); C(T,(s*.015,-.035,-.08),(0,-.03,-.34),.066,.045,k=.02,g='leg'); C(T,(0,.04,-.08),(0,.035,-.36),.068,.04,k=.02,g='leg')
    C(K,(0,-.03,.01),(0,-.034,-.02),.045,k=.02,g='leg'); C(K,(0,0,0),(0,0,-.37),.055,.04,g='leg'); C(K,(0,.036,-.07),(0,.024,-.22),.054,.034,k=.015,g='leg')
    C(F,(0,.035,.1),(0,.045,.03),.046,.042,k=.025,g='leg')
    if s<0: # bosá noha
        C(F,(0,.03,.045),(0,-.1,.032),.046,.04,k=.025,g='leg')
        for q in range(5): x=(q-2)*.021; C(F,(x*.8,-.1,.026),(x*1.1,-.165+.008*abs(q-1),.018),.02,.0145,k=.007,g='leg')
    else:   # rozšlapaná bota
        C(F,(0,.045,.05),(0,-.14,.042),.058,.052,k=.03,g='leg'); C(F,(0,-.14,.04),(0,-.185,.038),.05,.042,k=.02,g='leg')
def skin_d(X):
    a=fbm(X,11,3); rg=np.abs(nz(X,18,1)-.5); ve=np.abs(nz(X,10,2)-.5); pit=ss(.64,.78,nz(X,13,3))
    return -.008*(a-.5)-.003*np.exp(-(ve/.03)**2)+.0045*np.exp(-(rg/.035)**2)+.009*pit-.0035*(nz(X,58,0)-.5)
up=lambda p:p[6]!='leg'; lg=lambda p:p[6]=='leg'
V,F=c.mesh(.0048,sel=up,disp=skin_d); LV,LF=c.mesh(.0048,sel=lg,disp=skin_d); print('kůže',len(V),len(LV))
def wrinkle(a=1.):
    def f(X):
        w=np.c_[nz(X,6),nz(X,6,1),nz(X,6,2)]; q=nz(X*np.array([1.,1,1.7])+.05*w,17,1); return a*(-.013*(q-.5)-.011*(np.abs(nz(X*np.array([.7,.7,1.8]),14,3)-.5)-.12))-.003*(nz(X,62)-.5)
    return f
rag=lambda X,f=19,k=2:nz(X*np.array([1,1,.3]),f,k)-.5
# košile: rozepnutá, levý rukáv, pravý utržený, díra na žebrech
def shirt(X):
    b=loc(0,X); l,r_=loc(9,X)[:,2],loc(3,X)[:,2]; side=b[:,0]
    top=b[:,2]-.655-.3*np.abs(side)*0-.03*rag(X); hem=.055+.05*rag(X)-b[:,2]; armL=np.where(side>.13,-.25+.12*rag(X)-l,-9.); 
    onarmR=ss(.0,.02,-(side-sho[0][0])-.01); armR=np.where(side<sho[0][0]-.0,-.05+.1*rag(X)-r_,-9.)
    front=np.where(b[:,1]<0,(.022+.13*np.clip(.55-b[:,2],0,1)+.05*rag(X,13)-np.abs(side+.015)),-9.)
    hemB=np.where(np.abs(side)<max(sho[1][0],.16)+.02,hem,-9.)
    hole=.07-np.linalg.norm((b-np.array([-.12,-.09,.33]))*np.array([1,1,.8]),axis=1)+.05*rag(X,16,1)
    return .85*np.max([top,hemB,armL,armR,front,hole],0)
SH=(0,3,9); shV,shF,shS=layer(c,SH,.021,shirt,wrinkle(1.25)); print('košile',len(shV))
PG,SG=.021,.021
def pants(X):
    b=loc(0,X); zl=np.where(b[:,0]<0,loc(6,X)[:,2],loc(12,X)[:,2]); top=b[:,2]-.075-.02*rag(X)
    hem=np.where(b[:,0]<0,-.05,-.27)+.17*rag(X)-zl; knee=np.linalg.norm(loc(12,X)-np.array([0,-.075,.02]),axis=1); return .85*np.max([top,hem,.045-knee+.03*rag(X,16,1)],0)
PA=(0,5,6,11,12); paV,paF,paS=layer(c,PA,.021,lambda X:np.maximum(pants(X),(loc(0,X)[:,2]-.12)),wrinkle(1.1)); print('kalhoty',len(paV))
V,F=hide(c,V,F,shS,.021,shirt,.012); LV,LF=hide(c,LV,LF,paS,.021,pants,.012); V,F=hide(c,V,F,lambda p:p[0] in(0,),.021,pants,.012)
BO=(12,14)
def boot(X):
    zl=loc(12,X)[:,2]; return .85*np.maximum(zl+.24+.05*rag(X,12),.0*zl-9)
boV,boF,boS=layer(c,BO,.012,boot,wrinkle(.7)); print('bota',len(boV)); LV,LF=hide(c,LV,LF,boS,.012,boot,.006)
sole=[(.0+.056*cos(a)*(1+.12*(sin(a)<0)),-.075+.135*sin(a),.012) for a in np.linspace(0,2*pi,26,endpoint=False)]; P(14,*ring(sole,.014,5,True,1.2),'claw')
for i in range(4): P(14,*ring([(-.03,-.05-.025*i,.105-.012*i),(0,-.055-.025*i,.115-.012*i),(.03,-.06-.025*i,.1-.012*i)],.0045,5),'hair')
# oči, zuby, vlasy, žebra
for s in(-1,1): P(H,*ball((s*.04,-.088,.02),.0128,8,6),'eye',(120,128,58) if s<0 else (132,130,92))
for i in range(8):
    x=(i-3.5)*.0125
    if i!=5: P(H,*horn((x,-.121+abs(i-3.5)*.004,-.05),(0,-.002,-.02),.0066,(0,0,0),5,2,.1,i),'tooth')
    if i not in(1,4): P(J,*horn((x,-.117+abs(i-3.5)*.004,-.034),(0,-.002,.019),.0064,(0,0,0),5,2,.1,i+9),'tooth')
r=random.Random(3)
for i in range(84):
    a=r.uniform(-2.5,2.5); e=r.uniform(.15,1.15); 
    if abs(a)>1.9 and e<.7: a*=.7
    d=np.array([sin(a)*cos(e),cos(a)*cos(e),sin(e)]); base=np.array([0,.012,.07])+d*np.array([.102,.118,.108]); l=r.uniform(.07,.16)
    P(H,*horn(base-d*.006,d*l*.32+np.array([r.uniform(-.02,.02),.02,-l*.72]),r.uniform(.006,.011),d*.35,3,3,.1,i),'hair')
for i in range(0): P(0,*horn((-.045,-.139+.004*i,.41-.045*i),(-.1,.075,.02),.0135,(-.2,.1,0),6,5,.06,i),'bone')

def loop(rx,ry,z,n=28): return [(rx*cos(a),.008+ry*sin(a),z+.006*cos(a)) for a in np.linspace(0,2*pi,n,endpoint=False)]
P(0,*ring(loop(.182,.152,.07),.0095,6,True,2.2),'leather'); P(0,*slab(.05,.014,.045,rt(.0,-.152,.07),.25),'metal')
# ---- materiály
def skinm(n):
    p=n.z(); big=n.noise(5,8,.66); f=n.noise(52,5,.6); cv=cav(n)
    col=n.ramp(big,(.26,'626a4e'),(.42,'8f9470'),(.56,'b4b18c'),(.7,'959672'),(.84,'6f7a58'))
    raw=n.ramp(n.noise(3.6,6,.62,None,.6),(.57,0),(.66,1)); col=n.mix(n.math('MULTIPLY',raw,.92),col,n.ramp(f,(.3,'6d211c'),(.7,'b8483a')))
    ve=n.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); n.l(n.pos,ve.inputs['Vector']); ve.inputs['Scale'].default_value=17; col=n.mix(n.math('MULTIPLY',n.ramp(ve.outputs[0],(0,.28),(.05,0)),n.ramp(n.noise(5),(.45,0),(.6,1))),col,'4d4a5c')
    col=n.mix(n.ramp(n.noise(70,3),(.6,0),(.7,.6)),col,'4b4030'); low=n.math('SUBTRACT',1,n.math('DIVIDE',p[2],.2),True); col=n.mix(n.math('MULTIPLY',low,.7),col,'4a3f2f')
    col=n.mix(.5,col,n.ramp(f,(.28,.6),(.7,1.0)),'MULTIPLY'); col=n.mix(n.ramp(cv,(.40,.92),(.493,0)),col,'2a1a14'); col=n.mix(n.ramp(cv,(.507,0),(.56,.55)),col,'eee6c4')
    col=n.mix(1,col,n.ramp(n.ao(.11),(.12,.4),(.75,1)),'MULTIPLY'); return col,n.math('ADD',n.math('MULTIPLY',n.ramp(cv,(.4,0),(.6,1)),.65),n.math('MULTIPLY',f,.35))
def cloth(a,b,c2,edge,stain='4a1c14'):
    def f(n):
        c1,h=simple(a,b,c2,9,edge,.12)(n); wv=n.math('MULTIPLY',n.math('ADD',n.math('SINE',n.math('MULTIPLY',n.z()[2],700)),1),.5); c1=n.mix(.22,c1,n.ramp(wv,(0,.5),(1,1)),'MULTIPLY')
        return n.mix(n.ramp(n.noise(3.3,7,.65,None,.5),(.57,0),(.68,.85)),c1,stain),h
    return f
MT=dict(skin=bmat('skin',skinm),shirt=bmat('shirt',cloth('5a5f5e','8f9795','b9bdb4','d2dade')),pants=bmat('pants',cloth('5a4a34','93795a','b99d76','cdb48a','2e2418')),bone=bmat('bone',simple('8a6a42','cdb487','f0dfb4',9,'fff2cc',.3)),tooth=bmat('tooth',simple('6b4d25','b09255','d6c389',30,'e8d8a0',.2)),
  claw=bmat('claw',simple('1d1510','3f2f22','6b5238',22,'8d765a',.2)),hair=bmat('hair',simple('17130f','2f271e','4a3d2e',20,'6b5a44',.2)),leather=bmat('leather',simple('3f2414','673d22','84532f',13,'a87a50',.1)),metal=bmat('metal',simple('4a463d','7d786b','a09a88',16,'cfcabb',.2)),eye=bmat('eye',simple('dfe6b0','dfe6b0','dfe6b0')))
if __name__=='__main__':
    c.shift=dict(nohy=3.,kalhoty=3.,bota=3.)
    save(c,[('kuze',V,F,'skin',7400,up),('nohy',LV,LF,'skin',2100,lg),('kosile',shV,shF,'shirt',3200,shS),('kalhoty',paV,paF,'pants',2800,paS),('bota',boV,boF,'leather',900,boS)],MT,soft=.018)
