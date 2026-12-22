from ruina import *
def dist(c,r,sq=(1,1,1),k=1.25): 
    c,sq=np.array(c),np.array(sq); return lambda p:min(1,max(0,k-np.linalg.norm((p-c)/sq)/r))
def podlazi(D,z,ks,rows,L=(1.4,4.2),P=(1.4,4.2),w=1.,h=1.45,zo=.85,arch=False):
    for k in rows:
        for f,us in(('L',L),('P',P)):
            for u in us: D.hole(f,u,z[k]+zo,w,h,D.r.choice(ks),arch=arch)
def okraj(D,n=30):
    D.grass([(D.w+D.r.uniform(.15,.7),D.r.uniform(.3,D.d-.3)) for _ in range(4)]+[(D.r.uniform(.3,D.w-.3),D.d+D.r.uniform(.15,.7)) for _ in range(4)],n)
def stul(D,x,y,z=0): D.box((x,y,z+.75),(1.1,.7,.06),'drevo',D.wood()); [D.box((x+a,y+b,z+.37),(.07,.07,.74),'drevo',D.wood()) for a in(-.45,.45) for b in(-.25,.25)]
def pytle(D): pass
def cinzak():
    D=Dum(5.6,5.6,9.6,3); z=[0,3.,5.9]; D.walls(0,8.8)
    for q in(3.,5.9,8.7): D.slab(q-.2,.2)
    D.fill(2.7,2.9,0,5.6,0,8.7,1); D.fill(-.1,5.72,-.1,5.72,8.6,8.85,2); D.fill(5.5,5.72,0,5.7,2.85,3,2); D.fill(0,5.7,5.5,5.72,2.85,3,2)
    D.blast((5.6,5.6,8.6),2.9); D.blast((5.4,2.6,9.4),1.4); D.blast((2.2,5.6,5.9),.8); D.drop(); D.rebar(40)
    podlazi(D,z,'oopks',(1,2)); D.hole('L',1.4,.6,1.4,1.7,'p'); D.hole('L',4.1,.6,1.4,1.7,'o'); D.hole('P',1.4,.6,1.4,1.7,'s'); D.hole('P',3.9,0,1.15,2.3,'d')
    D.roof(8.85,2.,'y',miss=dist((4.6,4.6,10),3.6))
    D.rubble((6,5.9),330,1.9,.9); D.rubble((4.3,4.6,5.9),60,1,.3); D.rubble((4,4,3),60,1.2,.25); D.rubble((5.9,2),70,1.1,.3); D.rubble((6,5.8),10,1.9,.9,('drevo',))
    D.ivy('L',.7,0,7.8,1.6,800); D.ivy('P',.9,0,5.4,1.3,420); okraj(D); return D,materials('b7a27a',.42,.16)
def panelak():
    D=Dum(5.8,5.8,12.4,5); z=[0,2.8,5.6,8.4]; D.walls(0,11.2,.25,2)
    for q in(2.8,5.6,8.4,11.2): D.slab(q-.2,.2)
    D.fill(2.8,2.95,0,5.8,0,11,2); D.fill(0,5.8,2.8,2.95,0,11,2)
    D.fill(0,5.8,5.6,5.8,11.2,11.5,2); D.fill(5.6,5.8,0,5.8,11.2,11.5,2)
    for k in(2.75,5.55,8.35): D.fill(5.75,5.9,0,5.8,k,k+.1,0); D.fill(0,5.8,5.75,5.9,k,k+.1,0)
    D.top(lambda x,y:np.where((x>2.9)&(y>2.9),4.2,np.where((x>2.9)|(y>2.9),12.6-np.maximum(0,np.minimum(x,y)-1.4)*3.,13)),1.1); D.blast((5.8,1.2,6.6),.9); D.drop(); D.rebar(110)
    podlazi(D,z,'ookps',(0,1,2,3),(1.3,4.3),(1.3,4.3),1.25,1.25,.9)
    for f,k in(('L',1),('L',3),('P',2)):
        zz=z[k]; a,b=(6.3,1.4) if f=='L' else (1.4,6.3); D.box((a,b,zz),(1.,2.,.14) if f=='L' else (2.,1.,.14),'beton'); D.box((6.78,1.4,zz+.5) if f=='L' else (1.4,6.78,zz+.5),(.05,2,.8) if f=='L' else (2,.05,.8),'plech',D.rust(),r=(D.r.uniform(-.1,.1),D.r.uniform(-.1,.1),0))
    D.rubble((5.6,5.6),420,2.1,1.7,('beton',),.6); D.rubble((4.4,4.4,2.8),70,1.2,.4,('beton',)); D.rubble((1.5,4.3,8.4),30,.9,.2,('beton',)); D.rubble((6,6),12,2,1.2,('drevo',))
    for i in range(4): D.box((5.1+.5*i,6.3-.3*i,.7+.1*i),(1.9,.16,1.5),'beton',r=(D.r.uniform(.3,1),D.r.uniform(-.6,.6),D.r.uniform(0,3)))
    D.tarp((2.8,.2,11.3),(5.7,.2,11.3),(5.7,2.6,11.2),(2.8,2.6,11.4),(.25,.33,.3),.2); D.ivy('P',.6,0,8,1.2,500); okraj(D); return D,materials('a39c8c',.2,.22)
def spaleny():
    D=Dum(5.6,5.4,6,7); z=[0,2.9]; D.walls(0,5.6); D.fill(2.6,2.8,0,5.4,0,5.6,1); D.slab(2.7,.2,3)
    D.top(lambda x,y:6.2-1.7*np.clip((x-2)/3.6,0,1)*(y>2.4)-1.1*np.clip((y-3)/2.4,0,1),1.5); D.blast((3.6,3.6,3),1.7); D.blast((5.6,4.2,4.6),1.3); D.drop(); D.fill(1.,1.7,1.4,2.1,0,8.2,1)
    podlazi(D,z,['','','p'],(0,1),(1.4,4.),(1.4,4.2),1.05,1.5); D.hole('P',2.9,0,1.1,2.2,'')
    for i in range(6): D.beam((D.r.uniform(.4,2),.4+.9*i,6.2+D.r.uniform(0,1.4)),(5.4 if i<3 else D.r.uniform(3,5),.4+.9*i,5.5-D.r.uniform(0,2.8)*(i>1)),.15,'drevo',(.05,.045,.04))
    D.beam((1,.3,7.4),(1.2,5,6.7),.17,'drevo',(.05,.045,.04)); 
    for i in range(12): a=D.r.uniform(1,5); b=D.r.uniform(1,5); D.beam((a,b,D.r.uniform(.2,1.2)),(a+D.r.uniform(-1.6,1.6),b+D.r.uniform(-1.6,1.6),D.r.uniform(.3,2.6)),.13,'drevo',(.05,.045,.04))
    D.rubble((3.8,3.6),190,2.2,.8); D.rubble((5.9,4.6),150,1.4,.6); D.rubble((2.2,5.8),90,1.3,.35); okraj(D,20); return D,materials('6f6455',.5,.95,brick='56291f')
def polovina():
    D=Dum(5.8,5.6,7,9); D.walls(0,6.2); D.slab(2.9,.2,3); D.slab(6.,.2,3); D.fill(2.7,2.9,0,5.6,0,6.2,4); D.fill(0,5.8,2.6,2.8,0,6.2,4)
    D.top(lambda x,y:np.where(x+y>6.6,.7,np.where(x+y>5,7.8-(x+y-5)*2.6,8)),1.3); D.drop(); D.rebar(15); D.fill(.7,1.4,.8,1.5,6,9,1)
    D.hole('L',1.2,.9,1,1.45,'p'); D.hole('L',1.2,3.8,1,1.45,'o'); D.hole('P',1.2,.9,1,1.45,'s'); D.hole('P',1.2,3.8,1,1.45,'o')
    D.box((3.5,.9,3.35),(1.8,.9,.45),'latka',(.45,.3,.25)); D.box((3.5,.45,3.7),(1.8,.1,.9),'drevo',(.4,.28,.18)); stul(D,1.6,3.6,3.1); D.box((.6,3.6,4),(.4,1.1,1.8),'drevo',(.36,.25,.17)); D.cyl((2.2,3.4,0),(2.2,3.4,2.2),.06,.06,'plech',(.5,.4,.3))
    D.roof(6.2,2.,'y',miss=dist((4.6,4.6,7),4.6,k=1.5)); D.rubble((4.5,4.4),430,2.3,1.5); D.rubble((4.6,4.4),26,2.3,1.6,('drevo',)); D.ivy('L',.6,0,5.6,1.1,420); okraj(D); return D,materials('9f9f86',.4,.2,'8c6a52')
def obchod():
    D=Dum(6.,5.4,4.4,11); D.walls(0,3.6,.25,1); D.slab(3.4,.25,2); D.fill(0,6,5.2,5.4,3.6,4.2,1); D.fill(5.8,6,0,5.4,3.6,4.2,1); D.fill(0,.2,0,5.4,3.6,4,1); D.fill(0,6,0,.2,3.6,4,1)
    D.blast((3.4,2.4,3.6),1.6); D.blast((6,5.2,4.2),.9); D.drop(); D.rebar(60); D.hole('L',2.6,.35,3.9,2.3,'o'); D.hole('P',1.7,.35,2.4,2.3,'p'); D.hole('P',4.2,0,1.5,2.6,'')
    for i in range(3): D.box((4.2-1.3*i,2.6,.9),(.35,3.2,1.8),'plech',D.rust(),r=(0,D.r.uniform(-.25,.35),D.r.uniform(-.1,.1))); 
    D.box((6.2,2.6,3.15),(.12,4.4,.75),'plech',(.5,.16,.11),r=(.07,0,0)); D.box((6.55,2.6,2.72),(1.1,4.2,.05),'latka',(.36,.38,.28),r=(0,.35,0))
    D.rubble((3.4,2.4,0),130,1.7,.8,('beton',)); D.rubble((6.4,5),120,1.4,.5); D.rubble((3.6,1.6,3.65),24,1.6,.1,('beton',)); D.barrel(6.9,.7); D.barrel(7.2,1.4,lie=True); D.tyre(2,6); D.tyre(2.1,6.05,.21); 
    D.box((1.4,1.4,4.3),(1.1,.9,.8),'plech',(.5,.5,.47)); D.cyl((4.7,.8,3.6),(4.9,.8,6.4),.03,.03,'plech',(.4,.4,.4)); D.ivy('L',.4,0,4,.8,240); okraj(D); return D,materials('8f9a92',.35,.3)
def rodinny():
    D=Dum(5.4,5.6,5,13); D.walls(0,3.2); D.slab(3,.2,3); D.blast((5.4,5.6,3.4),1.1); D.drop()
    D.hole('L',1.5,.9,1.1,1.4,'s'); D.hole('L',3.9,.9,1.1,1.4,'k'); D.hole('P',1.2,.9,1.1,1.4,'o'); D.hole('P',3.3,0,1.1,2.2,'d')
    D.roof(3.2,2.7,'x',miss=dist((4.4,4.3,4.6),2.6)); D.hole('L',2.8,3.9,.9,1.1,'p'); D.fill(1,1.6,1.7,2.3,3,7.2,1); D.tarp((3.1,2.9,6.05),(5.6,2.9,6.05),(5.6,4.7,4.3),(3.4,4.7,4.3),(.2,.3,.36),-.05)
    D.fence((6.6,.2),(6.6,4.2),1.2); D.bags_((4.2,6.6),(6.4,6.5),2); D.barrel(4.6,6.1); D.barrel(.6,6.3,fire=True); D.rubble((5.8,5.4),110,1.2,.45); D.rubble((5.8,5),7,1.3,.5,('drevo',)); stul(D,2,6.4); D.ivy('L',.5,0,3,.9,260); okraj(D); return D,materials('a8926c',.36,.2)
def hala():
    D=Dum(5.8,5.8,4.6,15); r=D.r
    for x in(.1,2.9,5.7):
        for y in(.1,2.9,5.7): D.beam((x,y,0),(x,y,3.6),.14,'plech',(.42,.25,.16))
    for y in(.1,2.9,5.7):
        for sd in(-1,1): D.beam((2.9+sd*2.8,y,3.6),(2.9,y,4.9),.12,'plech',(.42,.25,.16))
    for f in 'LP':
        for i in range(6):
            for k in range(2):
                if r.random()<.2 or f=='P' and 2<=i<=3: continue
                u=.5+.96*i; zz=.95+1.8*k; c=(5.85,u,zz) if f=='L' else (u,5.85,zz); lo=r.random()<.25; a=r.uniform(-.3,.3) if lo else r.uniform(-.02,.02)
                V=[];n=8
                for q in range(n+1):
                    w=(q/n-.5)*.98; h=.035*(1 if q%2 else -1)
                    for t in(-.95,.95): V.append((h,w*cos(a)-t*sin(a),t*cos(a)+w*sin(a)) if f=='L' else (w*cos(a)-t*sin(a),h,t*cos(a)+w*sin(a)))
                D.bag('plech').add(np.array(V)+np.array(c),[(q*2,q*2+1,q*2+3,q*2+2) for q in range(n)],D.rust())
    for sd in(0,1): D.fill(0,5.8,0,.15,0,3.5,1); D.fill(0,.15,0,5.8,0,3.5,1)
    D.roof(3.55,1.3,'y',.25,'plech',miss=dist((4,3.4,4.4),2.2),cols=[(.45,.27,.17),(.4,.39,.36),(.5,.33,.2),(.33,.36,.35)],gable=False)
    D.bag('okno'); D.lights.append(((3,6.4,1.6),16)); D.box((3,5.2,1.),(1.6,1,1.1),'drevo',D.wood()); D.barrel(4.7,6.4); D.barrel(5.3,6.5); D.barrel(5,6.9,lie=True); D.tyre(6.6,1); D.tyre(6.6,1,.21); D.tyre(6.7,1.05,.42,); D.tyre(6.5,1.9)
    D.rubble((6.4,4.4),60,1.2,.3); D.rubble((3.6,3.2),70,1.6,.5); D.rubble((4,3),10,1.5,.8,('drevo',)); okraj(D); return D,materials('8a7d68',.5,.3)
def bunka(D,x,y,z,w,d,co,h=2.4,face='P'):
    D.box((x+w/2,y+d/2,z+h/2),(w-.1,d-.1,h-.1),'plech',co)
    for a in np.arange(x+.15,x+w-.1,.28): D.box((a,y+d,z+h/2),(.12,.07,h-.25),'plech',tuple(.88*q for q in co))
    for a in np.arange(y+.15,y+d-.1,.28): D.box((x+w,a,z+h/2),(.07,.12,h-.25),'plech',tuple(.95*q for q in co))
    for a in(z+.06,z+h-.06): D.box((x+w/2,y+d/2,a),(w+.06,d+.06,.14),'plech',tuple(.6*q for q in co))
def svetlo(D,face,W,u,z,w,h):
    T=(lambda a,b,c:(W+c,a,b)) if face=='L' else (lambda a,b,c:(a,W+c,b)); S=(lambda a,b,c:(c,a,b)) if face=='L' else (lambda a,b,c:(a,c,b))
    D.box(T(u,z,.05),S(w+.16,h+.16,.08),'drevo',(.3,.22,.15)); D.box(T(u,z,.09),S(w,h,.04),'okno'); D.box(T(u,z,.13),S(.05,h,.04),'drevo',(.3,.22,.15)); D.box(T(u,z,.13),S(w,.05,.04),'drevo',(.3,.22,.15)); D.lights.append((T(u,z,.7),9*w*h))
def kontejnery():
    D=Dum(5.8,5.6,6,17); D.o[:]=0; bunka(D,0,.2,0,5.6,2.4,(.45,.22,.13)); bunka(D,.1,3,0,2.4,2.5,(.24,.33,.32)); bunka(D,.8,.1,2.4,2.5,5,(.42,.38,.27)); svetlo(D,'L',5.6,1.5,1.35,.9,.7); svetlo(D,'P',5.5,1.3,1.3,.9,.7); svetlo(D,'L',3.3,3.6,3.7,1.,.7)
    D.tarp((3.4,.2,4.9),(6.6,.2,3.7),(6.6,3,3.6),(3.4,3,4.9),(.4,.3,.2),.25); [D.beam((6.5,y,0),(6.55,y,3.6),.08,'drevo',D.wood()) for y in(.3,2.9)]
    D.tarp((2.6,3,2.5),(5.2,3.,2.4),(5.2,5.6,1.9),(2.6,5.6,2.4),(.26,.31,.22),.3); D.beam((5.1,5.5,0),(5.15,5.5,1.95),.07,'drevo',D.wood())
    for i in range(9): D.box((3.55+.02*i,5.2-.22*i,.27*i+.2),(.8,.2,.05),'drevo',D.wood())
    D.barrel(4.1,4.1,fire=True); D.barrel(6.4,4.2); D.barrel(6.7,4.9,lie=True); D.bags_((6.6,5.6),(4,6.7),3); D.bags_((6.9,3.2),(6.9,5),2); stul(D,3.2,4.6); D.cyl((1.2,.6,4.8),(1.2,.6,8),.035,.03,'plech',(.45,.45,.45)); [D.box((1.2,.6,7.9-.35*i),(.9-.15*i,.03,.03),'plech',(.45,.45,.45)) for i in range(3)]
    D.rubble((6,6.2),70,1.6,.2); okraj(D,24); return D,materials()
def zbytek():
    D=Dum(5.6,5.6,6.4,19); D.walls(0,5.8); D.fill(2.6,2.8,0,5.6,0,5.8,4); D.top(lambda x,y:np.where((x<.4)|(y<.4),5.8-.55*np.maximum(x,y)*(x>y)-.8*np.maximum(x,y)*(y>=x),np.where(x>5.2,1.9-.3*y,np.where(y>5.2,2.4-.36*x,1.1))),1.5); D.drop(); D.fill(.9,1.7,.3,1.,0,8.3,1)
    D.hole('L',1.3,.9,1,1.2,''); D.hole('P',1.2,.9,1,1.3,'p'); D.rubble((2.9,2.9),620,3,1.7); D.rubble((3,3),44,2.8,1.8,('drevo',)); D.rubble((5.6,4),130,1.6,.4)
    for i in range(7): a,b=D.r.uniform(1,4.6),D.r.uniform(1,4.6); D.beam((a,b,.6),(a+D.r.uniform(-1.5,1.5),b+D.r.uniform(-1.5,1.5),D.r.uniform(1.6,3)),.14,'drevo',tuple(.6*q for q in D.wood()))
    D.box((3.6,4.4,1.4),(.8,.75,.9),'plech',(.55,.55,.52),r=(.3,.5,.3)); D.grass([(D.r.uniform(1,5),D.r.uniform(1,5),1) for _ in range(9)],26,.6); okraj(D); D.ivy('P',.6,0,2,1,120); return D,materials('a58f72',.55,.35)
def hospoda():
    D=Dum(5.8,5.8,7,21); z=[0,3.]; D.walls(0,5.6); D.slab(2.8,.2,3); D.slab(5.4,.2,3); D.blast((5.8,.6,5.9),1.4); D.drop()
    D.hole('L',1.6,.8,1.7,1.5,'s'); D.hole('L',4.2,.8,1.5,1.5,'s'); D.hole('P',1.5,.8,1.6,1.5,'s'); D.hole('P',4.1,0,1.3,2.3,'d'); podlazi(D,z,'spkos',(1,),(3.,4.6),(1.4,4.2),.95,1.25,.7)
    D.roof(5.6,2.3,'y',miss=dist((4.6,1.2,6.6),2.4)); D.fill(1,1.7,1,1.7,5.4,9,1); D.lights.append(((3.3,6.8,1.9),14))
    D.tarp((.2,5.9,2.85),(5.6,5.9,2.85),(5.6,7.7,2.2),(.2,7.7,2.2),(.48,.17,.11),.18); [D.beam((x,7.6,0),(x,7.6,2.25),.09,'drevo',D.wood()) for x in(.3,5.5)]
    stul(D,1.6,6.9); D.box((1.6,7.45,.42),(1.2,.25,.06),'drevo',D.wood()); D.barrel(3.,6.5,col=(.36,.23,.13)); D.barrel(3.6,6.4,col=(.33,.21,.12)); D.barrel(6.5,.6,col=(.36,.23,.13))
    # vývěsní štít: půllitr
    D.beam((5.8,5.2,4.6),(7.3,5.2,4.6),.07,'plech',(.2,.2,.2)); D.box((6.7,5.2,3.95),(1.05,.08,1.15),'drevo',(.3,.18,.1)); D.box((6.62,5.27,3.9),(.42,.06,.6),'okno'); D.box((6.62,5.27,4.24),(.5,.08,.16),'latka',(.9,.88,.8)); D.box((6.95,5.27,3.9),(.16,.06,.34),'okno')
    D.bags_((6.7,3.4),(6.7,5.6),2); D.rubble((6.1,.6),110,1.2,.4); D.ivy('L',5.4,0,5,.7,260); okraj(D,20); return D,materials('9c7f5a',.4,.18)
PIS={'H':'101101111101101','O':'111101101101111','T':'111010010010010','E':'111100110100111','L':'100100100100111'}
def hotel():
    D=Dum(8.,8.,10.,23); z=[0,3.4,6.4]; D.walls(0,9.4)
    for q in z[1:]+[9.4]: D.slab(q-.2,.2)
    D.fill(3.9,4.1,0,8,0,9.2,4); D.fill(0,8,3.9,4.1,0,9.2,4); D.fill(-.1,8.15,-.1,8.15,9.3,9.6,2); D.fill(7.9,8.15,0,8.1,3.2,3.4,2); D.fill(0,8.1,7.9,8.15,3.2,3.4,2); D.fill(7.8,8,0,8,9.6,10.,1); D.fill(0,8,7.8,8,9.6,10.,1)
    D.top(lambda x,y:np.where((y>3.6)|(x<3.4),6.75+.25*(x>7)+.5*(y>7),10.4),1.1); D.blast((8,3.6,9.4),1.5); D.blast((3,8,6.2),1.); D.blast((8,6,4.6),.7); D.drop(); D.rebar(110)
    podlazi(D,z,'osspok',(1,2),(1.3,3.2,5.,6.8),(1.3,3.2,5.,6.8),1.,1.6,.75); D.hole('L',1.8,.6,2.2,2.1,'p'); D.hole('L',5.8,.6,2.6,2.1,'s'); D.hole('P',2,.6,2.4,2.1,'s'); D.hole('P',5.6,0,1.9,2.6,'d')
    D.box((5.6,8.8,3.),(3.2,1.7,.16),'beton',r=(-.06,.04,0)); D.beam((4.2,9.5,0),(4.2,9.5,2.9),.12,'plech',D.rust()); D.beam((7,9.5,0),(7,9.5,2.95),.12,'plech',D.rust())
    # svislý nápis HOTEL na rohu
    D.beam((8.05,7.6,3.),(8.05,7.6,8.9),.1,'plech',(.25,.2,.17))
    for i,ch in enumerate('HOTEL'):
        for q,b in enumerate(PIS[ch]):
            if b=='1' and not(i==3 and q in(6,7)): D.box((8.35,7.4+.3*(q%3),8.6-1.08*i-.17*(q//3)),(.12,.27,.155),'okno' if i in(0,1,2,4) else 'plech',(.6,.2,.12))
        D.box((8.24,7.7,8.26-1.08*i),(.08,1.1,1.),'plech',(.17,.15,.14))
    D.rubble((8.4,3.4),260,1.9,.8); D.rubble((4.5,5.6,6.5),170,2.4,.45); D.rubble((3,2,6.5),50,1.6,.3); D.rubble((4.6,5.4,6.5),12,2.2,.7,('drevo',)); D.bags_((8.9,4.4),(8.9,7.4),3); D.bags_((3.4,9.9),(1,9.9),2); D.barrel(3.3,9,fire=True); D.box((5.6,1.6,9.9),(1.4,1.1,.9),'plech',(.45,.45,.42)); D.cyl((7,.8,9.6),(7,.8,11.6),.04,.03,'plech',(.4,.4,.4))
    D.ivy('P',.8,0,6.6,1.6,1000); D.ivy('L',7.5,0,3,.8,150); okraj(D); return D,materials('a88f70',.36,.18)
def kriz(D,face,W,u,z,s,m,co=(1,1,1)):
    for a,b in((s,.34*s),(.34*s,s)): D.box((W+.1,u,z) if face=='L' else (u,W+.1,z),(.07,a,b) if face=='L' else (a,.07,b),m,co)
def osetrovna():
    D=Dum(5.8,5.8,5.4,25); D.walls(0,4.4,.3,1); D.slab(4.1,.25,2); D.fill(0,5.8,5.6,5.8,4.4,4.9,1); D.fill(5.6,5.8,0,5.8,4.4,4.9,1); D.blast((5.7,5.7,5),1.2); D.blast((2.4,2.2,4.4),1.2); D.drop(); D.rebar(40)
    D.hole('L',1.5,.9,1.6,1.4,'s'); D.hole('L',4.1,.9,1.6,1.4,'k'); D.hole('P',1.5,.9,1.6,1.4,'s'); D.hole('P',4.2,0,1.6,2.4,'d')
    D.box((5.85,2.8,3.5),(.08,1.5,1.3),'latka',(.8,.78,.7)); kriz(D,'L',5.82,2.8,3.5,1.,'plech',(.07,.34,.2)); D.box((1.5,5.85,3.4),(1.4,.08,1.2),'latka',(.8,.78,.7)); kriz(D,'P',5.82,1.5,3.4,.9,'plech',(.07,.34,.2))
    D.tarp((3,5.9,3.),(5.6,5.9,3.),(5.8,8,2.5),(2.8,8,2.5),(.62,.6,.5),.2); [D.beam((x,7.9,0),(x,7.9,2.55),.08,'drevo',D.wood()) for x in(2.9,5.7)]; D.box((1.4,6.7,.5),(1.8,.75,.14),'latka',(.66,.62,.52)); [D.box((1.4+a,6.7,.22),(.06,.7,.44),'plech',(.4,.4,.4)) for a in(-.8,.8)]
    D.bags_((6.8,.4),(6.8,3.4),3); D.bags_((6.8,5.8),(6.3,7.4),2); D.box((2.6,1.6,4.65),(1.2,1,.7),'plech',(.5,.5,.47)); D.rubble((6.1,5.8),110,1.2,.4); D.ivy('L',.4,0,4.2,.8,260); D.lights.append(((4.2,7,1.8),12)); okraj(D,20); return D,materials('bdb7a3',.28,.18)
def lekarna():
    D=Dum(5.8,5.6,8.4,27); z=[0,3.2]; D.walls(0,6.2); D.slab(3,.2,2); D.slab(6,.2,2); D.top(lambda x,y:np.where(y<2.2,4.6+.7*y,9),1.2); D.blast((5.8,1.,5.8),1.7); D.drop(); D.rebar(30)
    D.hole('L',3.4,.5,2.8,2,'s'); D.hole('L',.9,.5,1,2,'p'); D.hole('P',1.7,.5,2.2,2,'k'); D.hole('P',4.4,0,1.2,2.4,'d'); podlazi(D,z,'ospok',(1,),(3.,4.6),(1.4,4.2),1.,1.5,.8)
    D.roof(6.2,2.1,'x',miss=dist((3.6,1.1,7),2.9)); D.box((6.05,3.4,3.),(.35,3.4,.5),'plech',(.14,.3,.2)); D.beam((5.8,5.3,4.4),(7,5.3,4.4),.06,'plech',(.2,.2,.2)); D.box((6.6,5.3,3.75),(.95,.07,.95),'plech',(.15,.2,.16))
    for a,b in((.8,.28),(.28,.8)): D.box((6.6,5.36,3.75),(a,.05,b),'okno')
    D.box((6.5,2.3,.35),(.6,.7,.7),'drevo',D.wood()); D.box((6.55,3.2,.3),(.6,.6,.6),'drevo',D.wood()); D.box((6.5,2.4,.9),(.5,.5,.4),'drevo',D.wood()); D.rubble((6.1,.8),200,1.5,.7); D.rubble((3.6,1.2,3.2),50,1.3,.3); D.ivy('P',.6,0,6,1.1,500); okraj(D); return D,materials('8f9c86',.4,.2)
def dilna():
    D=Dum(5.8,5.8,4.6,29); D.walls(0,3.6,.3,1); D.blast((5.8,.4,3.8),1.2); D.drop(); D.hole('P',2.9,0,3.6,2.8,''); D.hole('L',1.8,1.1,1.5,1.2,'o'); D.hole('L',4.2,1.1,1.5,1.2,'s')
    D.roof(3.6,1.4,'y',.35,'plech',miss=dist((4.4,1.6,4.4),2.1),cols=[(.45,.27,.17),(.4,.39,.36),(.5,.33,.2),(.33,.36,.35)]); [D.box((2.9,5.65,2.75-.16*i),(3.6,.06,.15),'plech',(.44,.42,.38)) for i in range(5)]
    D.lights.append(((2.9,4.4,2.4),22)); D.lights.append(((2.9,6.7,1.6),12)); D.box((2.9,4.2,2.9),(.7,.12,.06),'okno'); D.box((2.9,.8,.9),(3,.6,.1),'drevo',D.wood())
    vrak(D,(2.9,4.3),0,(.33,.22,.15)); D.tyre(5.,6.4); D.tyre(5.,6.4,.21); D.tyre(5.05,6.4,.42); D.tyre(5.7,6.9); D.barrel(.6,6.3); D.barrel(1.1,6.9); D.barrel(6.4,1.5,lie=True); D.beam((5.8,5.4,3.5),(7,5.4,3.5),.06,'plech',(.2,.2,.2))
    a=.7; D.box((6.6,5.4,2.9),(1.05,.07,.95),'plech',(.2,.17,.14)); D.box((6.6,5.46,2.9),(.16,.05,.8),'plech',(.62,.58,.5),r=(0,a,0)); D.box((6.6+.3*sin(a),5.46,2.9+.3*cos(a)),(.34,.05,.26),'plech',(.62,.58,.5),r=(0,a,0)); D.rubble((6.2,.6),110,1.2,.4); okraj(D,20); return D,materials('90806a',.55,.3)
def vrak(D,c,a,co,l=3.9,burnt=False):
    M=rot(0,0,a); T=lambda x,y,z:tuple(M@np.array([x,y,z])+np.array([c[0],c[1],0])); 
    def b(x,y,z,s,m='plech',k=1,r=(0,0,0)): D.box(T(x,y,z),s,m,tuple(k*q for q in co),r=(r[0],r[1],a+r[2]),j=.03)
    w=1.6; b(0,0,.52,(w,l,.5)); b(0,l*.36,.82,(w*.94,l*.25,.14)); b(0,-l*.4,.82,(w*.94,l*.17,.16)); b(0,-.12,1.36,(w*.78,l*.38,.07))
    for sx in(-1,1):
        for y,t in((l*.2,.35),(-.1,0),(-l*.3,-.3)): D.beam(T(sx*w*.46,y,.76),T(sx*w*.38,y-t,1.36),.07,'plech',tuple(.8*q for q in co))
        for y in(-l*.31,l*.31): D.cyl(T(sx*w*.36,y,.3),T(sx*w*.53,y,.3),.3,.3,'guma',(.08,.075,.07),12)
        D.box(T(sx*w*.33,l*.5,.56),(.26,.06,.15),'sklo',(1,1,1),r=(0,0,a))
    b(0,-.1,.85,(w*.8,l*.36,.1),'guma',.3); b(0,l*.505,.38,(w,.08,.16),'plech',.6)
def trziste():
    D=Dum(5.8,5.8,3.6,31); D.o[:]=0; r=D.r; cs=[(.5,.2,.12),(.33,.36,.25),(.52,.42,.26),(.24,.31,.33)]
    for i,(x,y) in enumerate(((.2,.2),(3.1,.3),(.3,3.1),(3.2,3.2))):
        h=2.5-.2*(i%2); [D.beam((x+a,y+b,0),(x+a+r.uniform(-.05,.05),y+b,h),.09,'drevo',D.wood()) for a in(.05,2.5) for b in(.05,2.4)]
        D.tarp((x-.15,y-.1,h+.45),(x+2.7,y-.1,h+.35),(x+2.75,y+2.65,h-.15),(x-.15,y+2.65,h-.05),cs[i],.28)
        D.box((x+1.3,y+2.,.8),(2.3,.8,.08),'drevo',D.wood()); [D.box((x+1.3+a,y+2.,.4),(.08,.7,.8),'drevo',D.wood()) for a in(-1.05,1.05)]; D.box((x+1.3,y+2.4,.45),(2.3,.04,.6),'latka',tuple(.8*q for q in cs[(i+1)%4]))
        for k in range(8): g=r.choice([(.5,.2,.1),(.36,.4,.14),(.55,.42,.16),(.4,.4,.38),(.3,.22,.15)]); D.box((x+.35+.27*k,y+1.8+r.uniform(0,.35),.93),(.18,.2,r.uniform(.12,.34)),r.choice(['drevo','latka','plech']),g,r=(0,0,r.uniform(0,2)))
        D.box((x+.6,y+.7,.35),(.8,.7,.7),'drevo',D.wood()); D.box((x+1.7,y+.6,.3),(.7,.7,.6),'drevo',D.wood())
        D.box((x+1.3,y+1.5,h-.35),(.14,.14,.2),'okno'); D.lights.append(((x+1.3,y+1.9,h-.6),9))
    bunka(D,-.9,-1.,0,2.4,.9,(.4,.24,.15)); D.barrel(6.4,2.8,fire=True); D.barrel(6.4,5.6); D.bags_((6.2,.3),(6.2,2),2); [D.pillow((2.6+.35*i,6.2,.17),(.3,.2,.18),.2*i,(.5,.42,.3)) for i in range(5)]; D.rubble((3,3),70,3.2,.08); okraj(D,16); return D,materials()
def kostel():
    D=Dum(5.6,8.,14,33); N0=3.; W=5.6
    D.walls(0,5.2,.35,1,0,W,0,5.2); vx0,vx1,vy0=1.3,4.3,5.; D.walls(0,10.4,.35,1,vx0,vx1,vy0,8.)
    D.top(lambda x,y:np.where((x>3.4)&(y<2.8),2.6+.5*y,np.where((y>5.)&(x>2.8),10.8-(x-2.8)*2.2,14)),1.3); D.blast((5.6,2.,4.),1.6); D.blast((4.4,8,9.),1.2); D.drop()
    for u in(1.,2.6,4.2): D.hole('L',u,1.4,.75,1.8,D.r.choice('op'),arch=True)
    D.hole('P',2.8,0,1.3,2.1,'d',arch=True); D.hole('P',2.8,4.4,.7,1.1,'s',arch=True); D.hole('P',2.8,7.7,1.,1.4,'',arch=True); D.hole('L',6.5,7.7,1.,1.4,'',arch=True,at=4.3); D.hole('L',6.5,4.4,.7,1.1,'p',arch=True,at=4.3)
    D.roof(5.2,3.,'y',.25,miss=dist((4.6,1.9,6.2),2.7),y1=5.1,cols=[(.27,.25,.24),(.33,.3,.27),(.22,.2,.2),(.37,.25,.18)])
    c=(2.8,6.5); 
    for i in range(8):
        a=2*pi*(i+.5)/8; b=2*pi*(i+1.5)/8; p,q=[(c[0]+1.75*cos(t),c[1]+1.75*sin(t),10.3) for t in(a,b)]; t=(c[0]+.2,c[1]-.1,13.8)
        D.beam(p,t,.1,'drevo',(.14,.1,.07))
        if i in(1,3,4,5,6): D.bag('plech').add([p,q,t],[(0,1,2,2)],D.r.choice([(.2,.27,.24),(.25,.23,.2)]))
    D.beam((3.,6.4,13.6),(3.35,6.4,15.1),.07,'plech',(.5,.36,.16)); D.beam((2.95,6.4,14.55),(3.55,6.4,14.4),.07,'plech',(.5,.36,.16)); D.cyl((2.8,6.6,8.1),(2.8,6.6,8.8),.42,.2,'plech',(.3,.24,.12),14)
    D.rubble((6,2.),260,1.8,.8); D.rubble((4.8,8.2),190,1.7,.6); D.rubble((3,2.4),120,1.7,.5); D.rubble((5,2.4),12,1.8,.9,('drevo',))
    for i in range(6): x,y=6.9+.6*(i%2),.8+1.25*(i//2)*1.6; D.box((x,y,.35),(.14,.55,.75),'beton',(.8,.8,.76),r=(D.r.uniform(-.1,.1),D.r.uniform(-.3,.3),0))
    D.ivy('L',4.6,0,5,1.,420); D.ivy('P',1.7,0,6,.6,300,at=8.); okraj(D); return D,materials('b9b1a0',.34,.3,'8d857a')
def nadrazi():
    D=Dum(8.2,6.,8,35); z=[0,3.4]; D.walls(0,6.4); D.slab(3.2,.2,2); D.slab(6.2,.2,2); D.fill(2.8,3,0,6,0,6.4,4); D.fill(5.4,5.6,0,6,0,6.4,4); D.fill(2.8,5.6,5.7,6,6.4,8.,1)
    D.top(lambda x,y:np.where((x>5.6)&(y<4),5.-(x-5.6)*.6,9),1.4); D.blast((8.2,1.,5.4),1.9); D.blast((1,6,6.3),1.); D.drop(); D.rebar(40)
    for u in(1.4,6.9): D.hole('P',u,.7,1.5,1.7,D.r.choice('sp'),arch=True); D.hole('P',u,4.2,1.2,1.4,D.r.choice('ok'))
    D.hole('P',4.2,0,1.8,2.3,'d',arch=True); D.hole('P',4.2,4.1,1.3,1.4,'s'); D.hole('L',1.6,.7,1.2,1.7,'p'); D.hole('L',4.2,.7,1.4,1.7,'s'); D.hole('L',4.4,4.2,1.2,1.4,'o')
    D.roof(6.4,1.9,'x',miss=dist((6.6,2.4,7),3.4)); D.cyl((4.2,6.0,6.95),(4.2,6.12,6.95),.62,.62,'plech',(.2,.18,.16),24); D.cyl((4.2,6.1,6.95),(4.2,6.15,6.95),.54,.54,'latka',(.75,.72,.6),24); D.box((4.2,6.18,7.12),(.05,.03,.36),'guma',(.05,.05,.05)); D.box((4.06,6.18,7.06),(.05,.03,.3),'guma',(.05,.05,.05),r=(0,-.9,0))
    for x in(.4,2.8,5.4,7.9): D.beam((x,8.1,0),(x,8.1,2.9),.12,'plech',(.3,.33,.3))
    for i in range(8):
        if i in(4,6): continue
        D.sheet((.6+1.*i,7.1,3.),(1.,2.3,.05),'x',(-.09+D.r.uniform(-.04,.04),D.r.uniform(-.03,.03),0),D.rust())
    D.box((1.5,7.6,.5),(1.6,.4,.07),'drevo',D.wood()); D.box((6.2,7.5,.4),(.7,.5,.8),'drevo',(.4,.25,.15)); D.box((6.9,7.6,.3),(.6,.4,.6),'latka',(.3,.25,.2)); D.lights.append(((4.2,7.3,2.3),14)); D.rubble((8.5,1.2),250,1.8,.8); D.rubble((6.6,2,3.4),50,1.2,.3); D.ivy('L',5.6,0,6,.8,400); okraj(D); return D,materials('a9945f',.38,.2)
def tovarna():
    D=Dum(8.2,8.2,10,37); D.walls(0,6.6,.3,1,0,8.2,0,5.); D.walls(0,4.,.3,1,0,4.6,5.,8.2); D.fill(.3,4.3,5,7.9,3.8,4.,2); D.slab(3.2,.2,2,y1=5.)
    D.top(lambda x,y:np.where((x>5.4)&(y<5.2),3.6+(8.2-x)*.6,12),1.7); D.blast((4.6,8.2,3.8),1.4); D.drop(); D.rebar(90)
    for k in(0,1): 
        for u in(1.2,2.9,4.1): D.hole('L',u,.9+3.2*k,1.1,1.8,'ok'[u>2])
    for u in(5.6,7.2): D.hole('P',u,.9,1.1,1.8,'o',at=5.); D.hole('P',u,4.1,1.1,1.5,'o',at=5.)
    for u in(1.2,2.9,4.6): D.hole('P',u,4.5,1.1,1.5,'os'[u<2],at=5.)
    D.hole('P',2.3,0,2.4,2.8,''); D.hole('L',6.6,1.2,1.4,1.4,'s',at=4.6); D.roof(6.6,1.4,'x',.2,'plech',miss=dist((6.6,2.6,7),3.4),y1=5.,cols=[(.45,.27,.17),(.4,.39,.36),(.33,.36,.35)],gable=False)
    for c,h,b in(((1.4,1.4),13.4,0),((3.2,1.3),10.2,1)):
        for i in range(int(h/.45)): r=.78-.022*i; g=D.r.uniform(.75,1.1); D.cyl((*c,.45*i),(*c,.45*i+.45),r,r-.02,'suť' if b==0 else 'plech',(.42*g,.2*g,.14*g) if b==0 else D.rust(),16)
        for i in range(9): a=.7*i; D.box((c[0]+.42*cos(a),c[1]+.42*sin(a),h+.1+.2*D.r.random()),(.3,.16,.4),'suť',(.4,.2,.14),r=(0,0,a))
    D.cyl((6.8,6.8,.5),(6.8,6.8,3.6),1.15,1.15,'plech',(.42,.36,.29),24); D.cyl((6.8,6.8,3.6),(6.8,6.8,4.),1.15,.3,'plech',(.42,.3,.2),24); [D.beam((6.8+.9*cos(a),6.8+.9*sin(a),0),(6.8+.9*cos(a),6.8+.9*sin(a),.6),.14,'plech',(.3,.2,.14)) for a in(0,1.57,3.14,4.7)]
    D.beam((6.8,6.8,4),(5.2,4.9,5.3),.3,'plech',(.4,.26,.17)); D.beam((8.2,4.6,3.2),(8.6,7.6,.8),.24,'plech',(.42,.3,.2)); D.rubble((7.4,3.),330,2.4,1.3); D.rubble((4.8,8.4),170,1.6,.6,('beton','cihla')); [D.barrel(8.8+.3*(i%2),5.6+.65*i) for i in range(4)]; D.barrel(8.9,8.5,lie=True); D.lights.append(((2.3,8.8,1.6),16)); okraj(D); return D,materials('7d6a58',.85,.4,brick='74372a')
def karavana():
    D=Dum(8,8,4.4,39); D.o[:]=0; bunka(D,.2,.3,0,5.8,2.4,(.25,.33,.35)); bunka(D,.9,.2,2.4,5.,2.4,(.46,.24,.14)); bunka(D,.2,3.2,0,2.4,4.6,(.45,.4,.25)); svetlo(D,'L',6.,1.5,1.35,1,.7); svetlo(D,'P',7.8,1.3,1.35,1,.7)
    # autobus
    B=lambda x,y,z,s,m='plech',co=(.5,.4,.2):D.box((x,y,z),s,m,co,j=.015)
    x=5.2; B(x,5.4,.95,(1.9,5.6,1.)); B(x,5.4,2.35,(1.85,5.5,.16),co=(.42,.34,.2)); [B(x+sx*.9,2.8+1.05*i,1.85,(.08,.12,.95)) for sx in(-1,1) for i in range(6)]; B(x,8.1,1.8,(1.7,.06,.8),'sklo'); [B(x+.95,3.3+1.05*i,1.8,(.05,.95,.75),'plech' if i%2 else 'drevo',D.rust() if i%2 else D.wood()) for i in range(4)]; [D.cyl((x+sx*.75,y,.42),(x+sx*1.,y,.42),.42,.42,'guma',(.08,.075,.07),14) for sx in(-1,1) for y in(3.8,7.1)]; B(x+.96,5.4,1.2,(.03,5.2,.18),co=(.4,.12,.08))
    [D.box((x+D.r.uniform(-.6,.6),3.4+.6*i,2.65),(.7,.5,.45),D.r.choice(['drevo','latka']),D.wood(),r=(0,0,D.r.uniform(-.3,.3))) for i in range(6)]
    D.tarp((2.6,3.2,2.6),(4.1,3.2,2.5),(4.1,7.6,2.3),(2.6,7.6,2.5),(.4,.3,.19),.3); D.barrel(3.4,7.2,fire=True); stul(D,3.3,5.2); D.barrel(7.2,1.); D.barrel(7.5,1.7); D.barrel(7.1,2.2,lie=True); D.bags_((7.6,3),(7.6,6.4),3); D.bags_((3.8,8.8),(1,8.8),2); D.fence((7.2,8.8),(5.6,8.9),1.4); D.rubble((6,7),60,3,.1); okraj(D,20); return D,materials()
def hlidka():
    D=Dum(3.4,3.4,9,41); D.o[:]=0; q=[(.3,.3),(3.1,.3),(3.1,3.1),(.3,3.1)]
    for i,(x,y) in enumerate(q):
        cx,cy=1.7+(x-1.7)*.86,1.7+(y-1.7)*.86; D.beam((x,y,0),(cx,cy,5.4),.17,'drevo',D.wood()); x2,y2=q[(i+1)%4]; dx,dy=1.7+(x2-1.7)*.92,1.7+(y2-1.7)*.92
        D.beam((x,y,.5),(dx,dy,2.7),.1,'drevo',D.wood()); D.beam((1.7+(x-1.7)*.92,1.7+(y-1.7)*.92,2.8),(1.7+(x2-1.7)*.87,1.7+(y2-1.7)*.87,5.1),.1,'plech',D.rust()); D.beam((1.7+(x-1.7)*.92,1.7+(y-1.7)*.92,2.7),(dx,dy,2.7),.12,'drevo',D.wood())
        D.beam((cx,cy,5.4),(cx,cy,7.6),.12,'drevo',D.wood())
    [D.box((.25+.24*i,1.7,5.4),(.22,3.2,.09),'drevo',D.wood()) for i in range(13)]
    for i in range(5):
        D.box((3.2,.45+.62*i,5.95),(.05,.6,1.),D.r.choice(['plech','drevo']),D.rust(),r=(D.r.uniform(-.09,.09),0,0)); D.box((.45+.62*i,3.2,5.95),(.6,.05,1.),D.r.choice(['plech','plech','drevo']),D.rust(),r=(0,D.r.uniform(-.09,.09),0)); D.box((.2,.45+.62*i,5.95),(.05,.6,1.),'plech',D.rust()); D.box((.45+.62*i,.2,5.95),(.6,.05,1.),'plech',D.rust())
    for i in range(4): D.sheet((.35+.92*i,1.7,7.75+.03*(i%2)),(.95,3.9,.05),'x',(-.16,D.r.uniform(-.04,.04),0),D.rust())
    D.bags_((3.35,.5),(3.35,2.9),1); [D.pillow((3.2,.6+.5*i,6.55),(.17,.27,.11),0,(.5,.43,.3)) for i in range(5)]
    D.beam((2.2,3.7,0),(2.1,3.25,5.5),.07,'drevo',D.wood()); D.beam((2.8,3.7,0),(2.7,3.25,5.5),.07,'drevo',D.wood()); [D.box((2.48-.005*i,3.68-.038*i,.35+.42*i),(.6,.07,.06),'drevo',D.wood()) for i in range(12)]
    D.box((3.1,3.1,7.1),(.3,.3,.3),'okno'); D.lights.append(((3.5,3.5,6.9),20)); D.barrel(3.9,1.2); D.tyre(1,4.1); D.rubble((2,2),40,2,.12); okraj(D,18); return D,materials()
def zamek():
    D=Dum(11.4,11.4,12.6,43); t=2.5; W=11.4; H=8.2; f=[0,2.9,5.6]
    # čtyři křídla kolem arkádového dvora
    D.walls(0,H,.35,1); D.walls(0,H,.3,4,t,W-t,t,W-t)
    for z in(2.7,5.4,H-.2): 
        D.fill(.2,W-.2,.2,t,z,z+.2,2); D.fill(.2,W-.2,W-t,W-.2,z,z+.2,2); D.fill(.2,t,.2,W-.2,z,z+.2,2); D.fill(W-t,W-.2,.2,W-.2,z,z+.2,2)
    for z in(2.8,5.5): D.fill(W-.1,W+.12,0,W,z,z+.2,2); D.fill(0,W,W-.1,W+.12,z,z+.2,2)
    # arkády zadních křídel do dvora (stěny x=t+.3 a y=t+.3)
    for k in range(3):
        for u in np.arange(t+.8,W-t,1.25):
            for face in 'LP': D.hole(face,u,f[k]+(.1 if k==0 else .75),.85,1.45 if k==0 else 1.05,'',t=.4,arch=True,at=t+.3)
    # věže
    def vez(x,y,s,h):
        D.fill(x-s/2,x+s/2,y-s/2,y+s/2,0,h,1); D.fill(x-s/2+.35,x+s/2-.35,y-s/2+.35,y+s/2-.35,.2,h-.2,0)
        D.fill(x-s/2-.1,x+s/2+.1,y-s/2-.1,y+s/2+.1,h-.2,h,2)
    vez(.9,W-.9,2.3,10.4); vez(W-.9,.9,2.3,10.4)
    # zborcené přední nároží otevře pohled do dvora
    D.top(lambda x,y:np.where((x>6.2)&(y>6.2),9.6-1.45*(np.minimum(x,W)+np.minimum(y,W)-14.),14),1.7); D.blast((W,W,5),2.6); D.blast((W,4.6,8.4),1.5); D.blast((W-.9,.9,10.6),1.5); D.blast((5,W,3.6),.8); D.drop(); D.rebar(60)
    for k in range(3):
        for u in(3.,4.5,6.,7.5,9.):
            for face in 'LP': D.hole(face,u,f[k]+.9,.85,1.25,D.r.choice('oopsk '.replace(' ','o')) if k else D.r.choice('pko'),arch=False)
        for u in(.9,): D.hole('L',u,f[k]+.9,.8,1.25,D.r.choice('os')); D.hole('P',u,f[k]+.9,.8,1.25,D.r.choice('os'))
    D.hole('P',6.2,0,1.7,2.1,'d',arch=True); D.hole('L',.9,8.7,.8,1.,'',at=W+.25,arch=True); D.hole('P',.9,8.7,.8,1.,'s',at=W+.25,arch=True)
    m=lambda p:max(dist((W-.6,W-.6,9),4.2)(p),dist((W-1,4.6,9),2.)(p),dist((2,5,10),1.7)(p))
    D.roof(H,1.5,'y',.25,miss=m,x0=0,x1=t,y0=2,y1=W-2,gable=False); D.roof(H,1.5,'y',.25,miss=m,x0=W-t,x1=W,y0=2,y1=W-.3,gable=False); D.roof(H,1.5,'x',.25,miss=m,y0=0,y1=t,x0=2,x1=W-2,gable=False); D.roof(H,1.5,'x',.25,miss=m,y0=W-t,y1=W,x0=2,x1=W-.3,gable=False)
    def spice(x,y,z,s,h,skip):
        q=[(x-s,y-s,z),(x+s,y-s,z),(x+s,y+s,z),(x-s,y+s,z)]; a=(x,y,z+h)
        for i in range(4):
            D.beam(q[i],a,.12,'drevo',(.16,.11,.08)); p0,p1=np.array(q[i]),np.array(q[(i+1)%4]); A=np.array(a); nn=9
            for r_ in range(nn):
                for c_ in range(nn-r_):
                    l=p0+(A-p0)*(r_/nn); rr=p1+(A-p1)*(r_/nn); k=nn-r_; p=l+(rr-l)*((c_+.5)/k); 
                    if i in skip and D.r.random()<.75 or D.r.random()<.08: continue
                    L=(rr-l)/k*.96; U=(A-(p0+p1)/2)/nn*1.15; co=D.r.choice([(.40,.17,.11),(.34,.14,.095),(.45,.22,.14),(.24,.13,.10)]); D.bag('taska').add([p-L/2,p+L/2,p+L/2+U*.98,p-L/2+U*.98],[(0,1,2,3)],co)
        D.cyl(a,(x,y,z+h+1.),.05,.02,'plech',(.5,.4,.2))
    spice(.9,W-.9,10.4,1.45,3.1,(1,)); spice(W-.9,.9,10.4,1.45,3.1,(1,2))
    D.cyl((.9,W+.27,9.75),(.9,W+.33,9.75),.0001,.0001,'plech'); 
    D.rubble((W-.6,W-.6),900,3.6,2.2); D.rubble((W-.6,W-.6),30,3.4,2.3,('drevo',)); D.rubble((W+.3,4.6),160,1.5,.5); D.rubble((6,6),200,2.4,.4); D.rubble((W+.4,1),120,1.4,.5)
    D.bags_((4.6,W+1.),(7.8,W+1.),3); D.barrel(4.2,W+.7,fire=True); D.barrel(8.4,W+.8)
    D.ivy('L',2.3,0,8,1.6,1100); D.ivy('P',2.4,0,7,1.4,800); D.ivy('L',6.9,0,5,1.2,500); okraj(D); D.grass([(D.r.uniform(3,8),D.r.uniform(3,8)) for _ in range(12)],30,.7); return D,materials('b79c74',.36,.2,'a89476')
def vraky(k):
    D=Dum(3,3,2,50+k); D.o[:]=0
    if k==0: vrak(D,(1.5,1.5),.2,(.42,.24,.15)); D.rubble((2.6,2.6),40,1.2,.2)
    if k==1: vrak(D,(1.5,1.6),1.35,(.28,.33,.34)); D.tyre(3,.6); D.tyre(3,.6,.21); D.barrel(.4,3.1,lie=True)
    if k==2: # barikáda
        D.bags_((.2,2.4),(3,2.2),4); D.box((1.,1.7,.9),(1.9,.2,1.5),'drevo',D.wood(),r=(.35,0,.1)); D.box((2.3,1.6,.8),(1.2,.06,1.4),'plech',D.rust(),r=(.3,.1,-.1)); D.tyre(.4,3.1); D.tyre(.4,3.1,.21); D.barrel(2.9,2.9)
        [D.beam((.4+.5*i,2.9,.1),(.7+.5*i,1.9,1.5),.09,'plech',(.4,.25,.16)) for i in range(5)]
    if k==3: # ježek a zátarasy
        for x,y in((.8,.9),(2.2,2.2)): [D.beam((x-a[0],y-a[1],.65-a[2]),(x+a[0],y+a[1],.65+a[2]),.15,'plech',(.36,.22,.15)) for a in((.6,.3,.6),(-.6,.35,.6),(0,-.7,.6))]
        D.box((2.6,.6,.4),(.45,1.8,.8),'beton',r=(0,.12,.2)); D.rubble((1.5,1.5),30,1.6,.1,('beton',))
    okraj(D,16); return D,materials()
def pole(k):
    "ploché nepořádky na zem: rozházená suť, prkna, papíry, gumy"
    D=Dum(5,5,1,70+k); D.o[:]=0; r=D.r
    D.rubble((2.5,2.5),(150,90,60)[k],2.6,.12,(('cihla','beton'),('cihla','drevo','beton'),('beton',))[k],.3)
    if k==0: D.rubble((3.4,1.8),110,1.,.35); D.rubble((3,2),5,1.6,.3,('drevo',))
    if k==1: [D.box((r.uniform(.6,4.4),r.uniform(.6,4.4),.06),(r.uniform(.8,2),.16,.05),'drevo',D.wood(),r=(0,0,r.uniform(0,6))) for _ in range(9)]; D.box((3.4,3.,.12),(1.1,.7,.05),'plech',D.rust(),r=(.1,.1,.6)); D.tyre(1.2,3.4)
    if k==2: D.box((2.,2.4,.2),(1.7,1.2,.18),'beton',r=(.12,-.1,.5)); D.box((3.5,3.2,.25),(1.1,.9,.2),'beton',r=(-.2,.1,1.2)); D.barrel(1.2,3.6,lie=True); D.tyre(3.9,1.6)
    for _ in range(26): a=r.uniform(.12,.22); D.box((r.gauss(2.5,1.1),r.gauss(2.5,1.1),.03),(a,a*1.4,.008),'latka',(.66,.62,.52),r=(r.uniform(-.2,.2),r.uniform(-.2,.2),r.uniform(0,6)))
    D.grass([(r.uniform(.6,4.4),r.uniform(.6,4.4)) for _ in range(5)],14,.35); return D,materials()
def krater():
    D=Dum(5.6,5.6,1,81); D.o[:]=0; D.jama=True; n=90; c=2.8; V=[];F=[];C=[]
    for i in range(n+1):
        for j in range(n+1):
            x,y=5.6*i/n,5.6*j/n; d=math.hypot(x-c,y-c)/(2.5+.45*float(nz([[x,y,1]],.5)[0]-.5)); w=.22*float(nz([[x,y,3]],1.3)[0]+.6*nz([[x,y,5]],3.4)[0]-.8)
            V.append((x,y,(-.95*(1-(d/.62)**2) if d<.62 else .34*math.exp(-((d-.74)/.13)**2))+w*(d<1)*(1.1-d)+.0))
    for i in range(n):
        for j in range(n):
            x,y=5.6*(i+.5)/n-c,5.6*(j+.5)/n-c; d=math.hypot(x,y)/2.5+.22*(float(nz([[x,y,2]],1.1)[0])-.5)
            if d>.98: continue
            k=i*(n+1)+j; F.append((k,k+n+1,k+n+2,k+1)); g=.55+.5*float(nz([[x,y,9]],2.6)[0]); q=(.13,.1,.075) if d<.5 else (.25,.2,.145); C.append(tuple(g*z for z in q))
    D.bag('list').add(V,F,C); 
    for i in range(170): a=D.r.uniform(0,6.28); q=D.r.gauss(1.95,.4); D.rubble((c+q*cos(a),c+q*sin(a),.12),1,.1,.1,('beton','cihla','beton'),.34)
    D.rubble((c,c,-.85),30,1.,.2); [D.beam((c+1.8*cos(a),c+1.8*sin(a),.2),(c+1.*cos(a),c+1.*sin(a),.3),.05,'plech',(.4,.24,.15)) for a in(.4,2.1,2.4,4.6)]; return D,materials()
# --- řadové domy historického jádra: celé dvě parcely dlouhé (6.6 m), jednu hluboké (3.1 m), bez mezer mezi sousedy
def rada(v,o):
    "v = podoba, o = 'i' řada podél osy i (dlouhá stěna vlevo), 'j' podél osy j (dlouhá stěna vpravo)"
    A,B=6.6,3.1; I=o=='i'; F,G=('L','P') if I else ('P','L'); ax='y' if I else 'x'
    H={'patro':9.4,'nizky':6.4,'vyhorely':6.6,'kramek':7.,'sesuty':4.6,'obydleny':6.6}[v]
    D=Dum(B if I else A,A if I else B,H,90+7*'patro nizky vyhorely kramek sesuty obydleny'.split().index(v)+I)
    P=lambda u,w,*z:((w,u) if I else (u,w))+z; r=D.r
    fill=lambda u0,u1,w0,w1,z0,z1,m:D.fill(*((w0,w1,u0,u1) if I else (u0,u1,w0,w1)),z0,z1,m)
    T=lambda fn:(lambda x,y:fn(y,x)) if I else fn
    hole=lambda u,*a,**k:D.hole(F,u,*a,**k)
    if v=='patro':
        D.walls(0,5.8); D.slab(2.8,.2); D.slab(5.6,.2); fill(3.2,3.4,0,B,0,5.8,4); fill(-.05,A+.05,B-.08,B+.1,2.75,2.92,2); fill(-.05,A+.05,B-.08,B+.12,5.6,5.85,2)
        D.blast(P(5.7,B,5.4),1.35); D.drop(); D.rebar(20)
        for u,k in((.9,'p'),(2.3,'o'),(5.5,'o')): hole(u,3.6,.85,1.35,k)
        hole(1.,.7,1.,1.4,'p'); hole(2.4,0,1.05,2.1,'d'); hole(4.5,.6,1.5,1.7,'o'); hole(6.,.8,.7,1.3,'k'); D.hole(G,1.5,3.6,.85,1.3,'p')
        D.roof(5.8,1.9,ax,.2,miss=dist(P(5.1,2.2,6.8),2.3)); fill(1.,1.6,1.,1.6,5.8,8.9,1); D.ivy(F,.5,0,5,.9,360); D.rubble(P(5.8,B+.5),150,1.1,.6); D.rubble(P(3.2,B+.4),30,1.6,.1); m=materials('b39a6e',.38,.2,'8b9a86')
    if v=='nizky':
        D.walls(0,3.1); D.slab(2.9,.2,3); fill(4.2,4.4,0,B,0,3.1,4); D.blast(P(6.4,B,2.6),1.3); D.drop()
        hole(.9,.8,.9,1.35,'o'); hole(2.2,.8,.9,1.35,'p'); hole(3.4,0,1.,2.1,'d'); hole(5.,.8,.9,1.35,'k'); D.hole(G,1.5,.8,.8,1.2,'p')
        D.roof(3.1,2.1,ax,.22,miss=dist(P(5.4,1.8,4.2),2.5)); fill(2.4,3.,1.1,1.7,3,6.,1); D.ivy(F,1.6,0,3,.8,260); D.rubble(P(6.,B+.3),190,1.2,.7); D.rubble(P(6,B+.3),9,1.2,.7,('drevo',)); m=materials('9aa08c',.42,.25,'a57d5c')
    if v=='vyhorely':
        D.walls(0,5.7); D.slab(2.7,.2,3); fill(3.2,3.4,0,B,0,5.7,4)
        D.top(T(lambda u,w:np.where(w>.5,5.9-1.9*np.clip((u-2.4)/3,0,1)-1.1*np.clip((u-5)/1.6,0,1),6.3-.35*u)),1.3); D.blast(P(3.4,1.7,3),1.); D.drop()
        for u in(.9,2.4,4.2): hole(u,3.5,.9,1.4,'')
        for u in(1.,4.6,6.): hole(u,.7,1.,1.5,r.choice(['','p']))
        hole(2.7,0,1.1,2.2,'')
        for i in range(8): u=r.uniform(.3,5.4); D.beam(P(u,.3,5.6+r.uniform(-.4,.7)),P(u+r.uniform(-.4,.9),B-.3,r.uniform(3.,5.2)),.14,'drevo',(.05,.045,.04))
        for i in range(7): u=r.uniform(.6,5.8); D.beam(P(u,r.uniform(.4,2.6),.2),P(u+r.uniform(-1.2,1.2),r.uniform(.4,2.7),r.uniform(1,2.8)),.12,'drevo',(.05,.045,.04))
        D.rubble(P(3.6,1.6),150,1.9,.8); D.rubble(P(5.,B+.4),130,1.3,.45); m=materials('857661',.5,.55,'75685a',brick='6a3426')
    if v=='kramek':
        D.walls(0,5.6); D.slab(2.8,.25,2); fill(3.2,3.4,0,B,0,5.6,4); fill(-.05,A+.05,B-.08,B+.12,2.8,3.05,2)
        D.top(T(lambda u,w:np.where(u<3.6,6.2-.5*np.clip(u-2,0,2),np.where(w<.45,4.9-.4*(u-3.6),3.1))),1.); D.drop(); D.rebar(40)
        hole(1.5,.35,2.2,2.,'o'); hole(3.3,0,1.,2.2,''); hole(5.2,.35,2.2,2.,'k'); hole(1.,3.6,.85,1.35,'o'); hole(2.5,3.6,.85,1.35,'p')
        D.box(P(1.5,B+.08,2.62),(.1,2.5,.42) if I else (2.5,.1,.42),'plech',(.5,.16,.11),r=(.12,0,0) if I else (0,.1,0)); D.tarp(P(4.1,B,2.7),P(6.3,B,2.7),P(6.4,B+1.,2.25),P(4.1,B+1.,2.1),(.33,.36,.25),.2)
        fill(.7,1.3,.8,1.4,5.6,6.9,1); D.rubble(P(4.8,1.4,3.05),110,1.3,.5); D.rubble(P(4.9,1.4,3.),7,1.2,.6,('drevo',)); D.rubble(P(3.4,B+.5),110,1.7,.3); D.barrel(*P(6.2,B+.5)); m=materials('a8806a',.36,.22,'9c9478')
    if v=='sesuty':
        D.walls(0,3.4); fill(3.2,3.4,0,B,0,3.4,4); D.top(T(lambda u,w:np.where(w<.5,3.2-1.4*np.abs(np.sin(u*1.1)),np.where((u<.5)|(u>6.1),2.4-.5*w,1.5+.7*np.sin(u*1.7)))),1.4); D.drop(); hole(1.6,.8,.9,1.,''); hole(4.6,.8,.9,1.,'')
        D.rubble(P(1.9,1.6),240,1.6,1.3); D.rubble(P(4.6,1.6),300,1.8,1.6); D.rubble(P(3.4,1.6),34,2.6,1.7,('drevo',)); D.rubble(P(3.4,B+.4),130,2.2,.35)
        for i in range(5): u=r.uniform(.8,5.6); D.beam(P(u,r.uniform(.5,2.5),.5),P(u+r.uniform(-1.4,1.4),r.uniform(.3,2.8),r.uniform(1.6,3.2)),.14,'drevo',tuple(.6*q for q in D.wood()))
        D.grass([P(r.uniform(.6,6),r.uniform(.5,2.6),1.1) for _ in range(7)],22,.55); m=materials('a2906f',.55,.4,'84806f')
    if v=='obydleny':
        D.walls(0,3.3); D.slab(3.1,.2,3); fill(3.6,3.8,0,B,0,3.3,4); D.blast(P(.3,B,3.),.8); D.drop()
        hole(1.,.8,1.,1.35,'p'); hole(2.4,.8,.9,1.35,'s'); hole(4.,0,1.,2.1,'d'); hole(5.5,.8,1.1,1.35,'s'); D.hole(G,1.5,.8,.9,1.2,'s')
        D.roof(3.3,2.,ax,.22,miss=dist(P(1.7,2.,4.6),1.9),cols=[(.36,.19,.13),(.3,.16,.12),(.33,.3,.26),(.25,.2,.17)]); D.tarp(P(.5,1.5,5.4),P(3.,1.5,5.4),P(3.,B+.2,3.5),P(.5,B+.2,3.4),(.22,.3,.34),.06)
        fill(4.6,5.2,1.1,1.7,3,6.3,1); D.bags_(P(4.8,B+.6),P(6.4,B+.6),2); D.barrel(*P(3.1,B+.5),fire=True); [D.sheet(P(5.4+.5*i,2.4,4.2),(1.,.9,.05) if I else (.9,1.,.05),ax,(0,.8,0) if I else (-.8,0,0),D.rust()) for i in range(2)]; D.fence(P(.1,B+.55),P(2.,B+.55),1.); m=materials('a58d66',.38,.2,'7f8a7c')
    D.grass([P(r.uniform(.3,A-.3),B+r.uniform(.15,.5)) for _ in range(6)],20,.42); return D,m
def domek():
    D=Dum(3.1,3.1,7,131); D.walls(0,4.6); D.slab(2.5,.2,3); D.blast((3.1,.4,4.),1.1); D.drop(); D.hole('L',1.8,.7,.9,1.3,'p'); D.hole('L',1.9,3.,.8,1.1,'o'); D.hole('P',.9,0,.9,2.,'d'); D.hole('P',2.2,.8,.8,1.2,'o'); D.hole('P',1.5,3.,.8,1.1,'p')
    D.roof(4.6,1.7,'x',.2,miss=dist((2.4,.9,5.6),1.7)); D.rubble((3.5,.5),120,.9,.45); D.ivy('P',2.7,0,4.2,.7,220); D.grass([(3.4,2.),(1.5,3.5),(2.6,3.4)],22,.45); return D,materials('9d9276',.42,.25)
def hromada():
    D=Dum(3.1,3.1,3.4,133); D.walls(0,2.6); D.top(lambda x,y:np.where((x<.4)|(y<.4),2.7-.45*np.maximum(x,y),.7),1.3); D.drop(); D.rubble((1.7,1.7),330,1.9,1.2); D.rubble((1.7,1.7),14,1.8,1.2,('drevo',)); D.rubble((2.9,2.9),60,1.2,.2)
    D.box((2.1,1.4,1.1),(.7,.65,.8),'plech',(.55,.55,.52),r=(.4,.5,.3)); D.tyre(2.7,2.8); D.grass([(D.r.uniform(.5,2.8),D.r.uniform(.5,2.8),.7) for _ in range(5)],20,.5); return D,materials('9a8a6c',.6,.4)
def obchodak():
    "supermarket u Nádražní: propadlá plochá střecha, vytlučené výlohy, převrácené regály"
    D=Dum(6.4,13.,5.,137); r=D.r; D.walls(0,3.7,.3,1); D.slab(3.5,.25,2); D.fill(6.1,6.45,0,13,3.5,4.4,2); D.fill(0,6.4,12.7,13.05,3.5,4.4,2)
    for y in(3.2,6.5,9.8): D.fill(5.9,6.4,y-.2,y+.2,0,3.6,2); D.fill(2.9,3.3,y-.2,y+.2,0,3.6,2)
    D.blast((3.2,4.2,3.6),2.6); D.blast((6.4,8.4,4.),1.5); D.blast((2.,10.8,3.6),1.3); D.drop(); D.rebar(120)
    for y,k in((1.6,'p'),(4.85,'o'),(8.15,''),(11.3,'k')): D.hole('L',y,.25,2.7,2.5,k)
    D.hole('P',1.7,.9,1.2,1.4,'p'); D.hole('P',4.4,0,1.8,2.4,'')
    for i in range(7): D.box((r.uniform(1.4,5),1.5+1.6*i,.9),(3.2,.4,1.7),'plech',D.rust(),r=(r.uniform(-.7,.7),0,r.uniform(-.2,.2)))
    ab={'P':'111101111100100','O':'111101101101111','T':'111010010010010','R':'111101110101101','A':'111101111101101','V':'101101101101010','I':'111010010010111','N':'101111111111101'}
    ab['Y']='101101010010010'
    for i,ch in enumerate('POTRAVINY'):
        if i in(5,): continue
        a=.4 if i==3 else 0
        for q,b in enumerate(ab[ch]):
            if b=='1': D.box((6.55,1.7+1.12*i+.26*(q%3)+a*.3*(q//3),4.35-.17*(q//3)-(.3 if a else 0)),(.1,.24,.16),'plech',(.62,.2,.13))
    D.rubble((3.2,4.2),320,2.8,.9,('beton',),.5); D.rubble((7.,8.4),260,1.8,.7,('beton','cihla'),.5); D.rubble((2.,10.6),110,1.4,.5,('beton',)); D.rubble((7.2,3.),60,2.2,.12)
    for x,y,a in((7.3,1.2,.5),(7.6,5.8,1.9),(7.1,11.8,2.6)): # nákupní vozíky
        for z in(.45,.7,.95): [D.beam((x-.4*cos(a)+s*.28*sin(a),y-.4*sin(a)-s*.28*cos(a),z),(x+.4*cos(a)+s*.28*sin(a),y+.4*sin(a)-s*.28*cos(a),z),.035,'plech',(.5,.45,.4)) for s in(-1,1)]
    D.bags_((7.6,9.2),(7.6,11.4),3); D.barrel(7.4,7.3,fire=True); D.ivy('L',.5,0,3.8,.9,260); okraj(D); return D,materials('8d9088',.25,.3)
def socha():
    "sloup světce na náměstí, uražená hlava a rozlámaný podstavec"
    D=Dum(3,3,6,139); D.o[:]=0; k=(.82,.8,.72)
    for i,(a,h) in enumerate(((2.4,.25),(1.9,.25),(1.3,.9),(1.5,.18))): z=(0,.25,.5,1.4)[i]; D.box((1.5,1.5,z+h/2),(a,a,h),'beton',k)
    D.cyl((1.5,1.5,1.58),(1.5,1.5,3.5),.27,.22,'beton',k,14); D.box((1.5,1.5,3.6),(.75,.75,.22),'beton',k); D.cyl((1.5,1.5,3.7),(1.52,1.5,4.5),.32,.2,'beton',k,12); D.cyl((1.52,1.5,4.45),(1.54,1.5,4.95),.2,.33,'beton',k,12); D.cyl((1.54,1.5,4.95),(1.56,1.5,5.08),.33,.13,'beton',k,12)
    D.beam((1.6,1.6,4.9),(2.05,1.9,4.55),.13,'beton',k); D.beam((2.05,1.9,4.55),(2.,2.1,4.9),.11,'beton',k); D.beam((2.05,2.12,3.9),(2.05,2.12,5.5),.045,'plech',(.4,.3,.18)); D.cyl((2.5,2.4,.16),(2.7,2.55,.2),.16,.14,'beton',k,10)
    D.rubble((2.3,1.4),60,1.1,.25,('beton',)); D.tarp((.7,2.6,1.35),(1.6,2.55,1.4),(1.8,2.9,.05),(.6,2.9,.05),(.45,.16,.1),.1); D.grass([(.4,2.6),(2.7,.6),(2.6,2.7)],24,.4); return D,materials()
def autobus():
    "převrácený linkový autobus"
    D=Dum(3,6.6,3,141); D.o[:]=0; r=D.r; co=(.45,.17,.12); w=(.55,.52,.44)
    D.box((1.5,3.3,1.05),(2.3,5.9,1.9),'guma',(.1,.09,.08)); D.box((1.5,3.3,2.03),(2.34,5.95,.1),'plech',w); D.box((2.68,3.3,.45),(.08,5.95,.75),'plech',co); D.box((2.68,3.3,1.85),(.08,5.95,.35),'plech',w)
    for i in range(7): D.box((2.69,.45+.95*i,1.2),(.1,.12,1.),'plech',w)
    for x,y in((.8,1.3),(.8,5.),(2.1,1.3),(2.1,5.)): D.cyl((x,y,2.08),(x,y,2.36),.44,.44,'guma',(.08,.075,.07),16); D.cyl((x,y,2.36),(x,y,2.4),.2,.2,'plech',(.4,.3,.2),10)
    D.box((1.5,6.28,1.1),(2.3,.08,1.9),'plech',co); D.box((1.5,6.34,1.25),(1.9,.05,.9),'sklo'); D.beam((1.4,.4,2.12),(1.6,6,2.12),.12,'plech',D.rust()); D.rubble((3.1,3),60,1.6,.15); D.bags_((3.3,.5),(3.3,2.2),2); D.tyre(3.2,4.6); D.grass([(3.2,3.6),(1,6.8),(3.1,6)],22,.4); return D,materials()
def ruzek():
    D=Dum(3.1,6.6,3.2,143); D.o[:]=0; r=D.r # zátaras přes ulici
    D.bags_((2.2,.4),(2.3,3.),5); D.bags_((2.6,3.6),(2.4,6.2),4); vrak(D,(1.2,1.9),.15,(.28,.27,.25),burnt=True); vrak(D,(1.3,5.),-2.9,(.4,.24,.14)); D.box((2.5,3.3,1.),(.08,1.7,1.6),'plech',D.rust(),r=(0,.25,.1)); D.barrel(2.8,.4); D.barrel(2.9,6.3,fire=True); D.tyre(2.9,3.5); D.tyre(2.9,3.5,.21)
    [D.beam((2.7,1.+.7*i,.1),(3.2,1.3+.7*i,1.5),.08,'plech',(.4,.25,.16)) for i in range(6)]; okraj(D,16); return D,materials()
import functools
RADY='patro nizky vyhorely kramek sesuty obydleny'.split()
VSE=dict(cinzak=cinzak,panelak=panelak,spaleny=spaleny,polovina=polovina,obchod=obchod,rodinny=rodinny,hala=hala,kontejnery=kontejnery,zbytek=zbytek,hospoda=hospoda,hotel=hotel,osetrovna=osetrovna,lekarna=lekarna,dilna=dilna,trziste=trziste,kostel=kostel,nadrazi=nadrazi,tovarna=tovarna,karavana=karavana,hlidka=hlidka,zamek=zamek,**{f'vrak{k}':functools.partial(vraky,k) for k in range(4)},**{f'sut{k}':functools.partial(pole,k) for k in range(3)},krater=krater,
    **{f'{v}-{o}':functools.partial(rada,v,o) for v in RADY for o in 'ij'},domek=domek,hromada=hromada,obchodak=obchodak,socha=socha,autobus=autobus,zataras=ruzek)
PXM=44
if __name__=='__main__':
    import json
    out=os.environ.get('OUT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'vystup','')); spp=int(os.environ.get('SPP','20'))
    os.makedirs(out,exist_ok=True)
    for k in sys.argv[1:] or VSE:
        reset(); t=time.time(); D,M=VSE[k](); w=(D.w+D.d)/math.sqrt(2)*(1.36 if D.w>4 else 1.5); up={'kostel':15.3,'hotel':11.9,'tovarna':14.6,'zamek':14.8,'zbytek':8.6,'polovina':9.4,'spaleny':8.6,'hospoda':9.4,'cinzak':11.4,'panelak':12.2,'rodinny':7.6,'nadrazi':9.4,'lekarna':9.,'kontejnery':8.2,'hlidka':8.7,'obchod':6.6}.get(k,D.h+1.4)
        m=shoot(D,out+k,M,int(w*PXM),spp,w,up); json.dump(m,open(out+k+'.json','w')); print('HOTOVO',k,m,round(time.time()-t),'s',flush=True)
