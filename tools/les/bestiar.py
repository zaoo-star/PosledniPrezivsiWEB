"""Modelování zvířat a hmyzu pro Blender 4.3. Volá fauna.py v lokálním prostoru kostí.
Osa -Y míří vpřed. Barvu srsti ukládáme do atributu vrcholu, bez dalšího volání GPU.
"""
from math import sqrt, exp, atan2
import random

rng=random.Random(243)
def mix(a,b,t):
    t=min(1,max(0,t))
    return tuple(x+t*(y-x) for x,y in zip(a,b))
def rgb(m):
    return tuple(i/255 for i in bytes.fromhex(m.name[:6]))

def shell(parent,points,faces,m,colors=None,name='Profil'):
    me=bpy.data.meshes.new(name)
    me.from_pydata(points,[],faces)
    me.update()
    if colors:
        a=me.color_attributes.new(name='srst',type='FLOAT_COLOR',domain='POINT')
        for d,c in zip(a.data,colors):d.color=(*c,1)
    o=bpy.data.objects.new(name,me)
    scene.collection.objects.link(o);o.parent=parent
    o.data.materials.append(m)
    for f in me.polygons:f.use_smooth=True
    return o

def tube(parent,rows,m,n=12,dye=None,rough=0,axis=None):
    """Průřezy ve formátu x,y,z,pološířka,polovýška. Otočení plynule sleduje tečnu."""
    points=[];faces=[];colors=[]
    centers=[Vector(r[:3]) for r in rows]
    last=None
    for i,(p,row) in enumerate(zip(centers,rows)):
        tangent=Vector(axis) if axis else (centers[min(len(rows)-1,i+1)]-centers[max(0,i-1)]).normalized()
        a=last if last is not None else Vector((1,0,0) if abs(tangent.x)<.8 else (0,1,0))
        a=(a-tangent*tangent.dot(a)).normalized();b=tangent.cross(a);last=a
        for j in range(n):
            t=2*pi*j/n
            k=1+rough*rng.uniform(-1,1)
            v=p+k*(row[3]*cos(t)*a+row[-1]*sin(t)*b)
            points.append(tuple(v))
            if dye:
                c=dye(v,i,j)
                colors.append([max(0,min(1,u)) for u in c])
            if i:
                u=(i-1)*n+j;w=(i-1)*n+(j+1)%n
                faces.append((u,w,w+n,u+n))
    end=len(points)-n
    faces.extend((tuple(reversed(range(n))),tuple(range(end,end+n))))
    return shell(parent,points,faces,m,colors)
def oval3(parent,pos,scale,m,n=9,r=5,rot=(0,0,0),dye=None):
    rows=[]
    for j in range(r+1):
        a=(j/r-.5)*3.11
        rows.append((0,0,sin(a)*scale[2],cos(a)*scale[0],cos(a)*scale[1]))
    o=tube(parent,rows,m,n,dye)
    o.location=pos;o.rotation_euler=rot
    return o
def tuft(parent,a,b,w,m):
    v=Vector(a);d=Vector(b)-v
    x=d.cross(Vector((.17,.23,1))).normalized()*w
    y=x.cross(d.normalized())*.47
    return shell(parent,[v+x,v-x,v+y,v-y,v+d],[(0,2,4),(2,1,4),(1,3,4),(3,0,4)],m,name='Chlup')
def spot(p,a,b,r,m):
    return tube(p,[(*a,r),(*b,.0015)],m,6)
def pivot(chain,points):
    for o,x,y in zip(chain,points,points[1:]):
        o.location=x
        o.rotation_euler=aim(x,y)
        o.scale.z=(Vector(y)-Vector(x)).length
def muscle(width,length,factor=1):
    return [(0,shift*factor,-t,rx*width,ry*length) for t,rx,ry,shift in [
        (-.22,.14,.12,0),(-.11,.76,.71,0),(.05,1,1,0),(.27,.97,.94,.012),(.5,.83,.76,.018),
        (.75,.61,.58,.012),(.96,.54,.51,0),(1.05,.42,.41,0),(1.13,.08,.08,0)]]
coal=material('151412');amber=material('d7932c',.22)
flash=material('f1edcf',.12);horn=material('b9a081');gum=material('762f35')
def iris(p,x,y,z,r,side,goldtone,slit=False):
    oval3(p,(x,y,z),(r,.79*r,.9*r),coal,11,6)
    d=.31*side*r
    oval3(p,(x+d,y-r*.61,z),(.75*r,.29*r,.68*r),goldtone,12,5,(0,0,side*.4))
    oval3(p,(x+1.23*d,y-r*.82,z),((.6 if slit else .41)*r,.16*r,(.21 if slit else .51)*r),coal,10,5,(0,0,side*.4))
    oval3(p,(x+d-.13*r,y-r*.95,z+.29*r),(.14*r,.09*r,.135*r),flash,6,3)

def quadruped():
    dog=druh=='pes';wolf=druh=='vlk';stray=druh=='divoky';cat=druh=='kocka';rat=druh=='krysa'
    bear=druh=='medved';beast=druh=='bestie';hydra=druh=='hydra';lizard=druh=='jester'
    mutant=beast or hydra or lizard
    coat1,coat2,coat3={
        'pes':('87512c','272427','bf9159'),'divoky':('8a5741','4b2a1e','ab8361'),
        'vlk':('827c6c','373431','d5cdb5'),'bestie':('694a38','302421','ad815d'),
        'krysa':('726052','403832','ad9680'),'kocka':('866f54','302c29','ead9bc'),
        'medved':('573e2e','30251e','ab805d'),'jester':('736240','374134','cca25c'),
        'hydra':('40523c','282e28','836039')
    }[druh]
    fur,dark,pale=map(material,(coat1,coat2,coat3))
    F,D,P=map(rgb,(fur,dark,pale))
    W=.32 if bear else .235 if mutant else .185 if rat else .14 if cat else .168
    H=.83 if bear else .69 if mutant else .38 if rat else .56 if cat else .679
    V=1.36 if bear else .82 if rat or cat else 1.12 if mutant else 1
    def pigment(v,i,j):
        x,y,z=v
        t=.03*sin(y*17+x*24)+rng.uniform(-.035,.035)
        stripe=sin(y*35+sin(x*15)*2+sin(z*16)) if cat or stray else 0
        saddle=(z-.045+(.098 if dog else -.042 if wolf else 0)*exp(-((y+.03)*3.2)**2)+t+.071*stripe)*13+.4
        c=mix(F,D,saddle)
        c=mix(c,P,(-z-.09+t)*5.5)
        return tuple(v*rng.uniform(.94,1.05) for v in c)
    # Hrudník přechází do užšího břicha a zádi. Směr objemu určuje linie páteře.
    profile=[(-.54,.07,.17,.047),(-.505,.025,.59,.15),(-.441,.012,.91,.221),
       (-.365,.016,1.09,.255),(-.28,.018,1.08,.258),(-.18,.023,1.01,.231),
       (-.053,.035,.94,.192),(.04,.053,.83,.16),(.13,.066,.77,.145),
       (.23,.052,.92,.16),(.315,.041,1.03,.187),(.388,.031,.96,.177),(.454,.026,.64,.127),(.492,.037,.19,.04)]
    tube(body,[(0,y,z*V,r*W,h*V) for y,z,r,h in profile],fur,22,pigment,.027,(0,1,0))
    headZ=.155 if rat else .251 if cat else .225 if bear else .30
    headY=-.543 if bear else -.555
    # Šíje a hříva se rozšiřují směrem ke kohoutku.
    tube(body,[(0,-.309,.025,.16,.17),(0,-.36,.083,W*1.13,.206),(0,-.413,.155,W*1.03,.19),
               (0,-.475,headZ*.79,W*.87,.152),(0,-.538,headZ,W*.76,.135)],fur,18,pigment,.023)
    for s in (-1,1):
        if not rat and not lizard:
            for j in range(21 if wolf or bear else 12):
                u=rng.random()
                z=.26-u*.23
                a=(s*(.113+.059*u),-.49+.18*u,z)
                tuft(body,a,(s*(abs(a[0])+.045),a[1]+rng.uniform(.09,.17),z-.058),.029,dark if j%3 else fur)
        if stray:
            for j in range(3):cord(body,[(s*.174,-.37+j*.054,.128),(s*.197,-.32+j*.055,-.014),(s*.175,-.3+j*.055,-.09)],.009,blood)
    if dog or cat:
        strap=material('743d27');web=material('594c32');edge=material('b49761')
        tube(body,[(0,-.431,.178,.189,.194),(0,-.469,.213,.178,.187),(0,-.483,.228,.176,.18)],red,22)
        box(body,(0,-.606,.104),(.054,.022,.069),gold,.007)
        if dog:
            for y in (-.13,.125):
                path=[(cos(a*pi/12)*(.174 if y<0 else .151),y,.042+sin(a*pi/12)*(.217 if y<0 else .173)) for a in range(25)]
                cord(body,path,.018,strap)
            for s in (-1,1):
                box(body,(s*.186,-.014,.055),(.091,.292,.192),web,.027,(0,s*.14,0))
                box(body,(s*.20,-.014,.102),(.092,.285,.097),bag,.018,(0,s*.15,0))
                for y in (-.097,.059):
                    box(body,(s*.24,y,.056),(.024,.032,.17),strap,.005,(0,s*.14,0))
                    box(body,(s*.251,y,.06),(.02,.047,.045),gold,.006)
                    box(body,(s*.263,y,.06),(.009,.028,.021),bark,.002)
                cord(body,[(s*.239,-.143,.069),(s*.252,-.117,.057),(s*.252,.096,.057),(s*.237,.12,.068)],.004,edge)
            box(body,(0,-.014,.263),(.151,.234,.045),cloth,.012,(.14,0,0))
            for y in [-.081,-.037,.007,.051]:box(body,(0,y,.287+.132*y),(.147,.017,.007),web,.002)
    if bear:oval3(body,(0,-.211,.148),(.314,.39,.272),fur,16,8,dye=pigment)
    if mutant:
        for i in range(8):
            y=-.35+.098*i
            for s in (-1,1):
                r=.076-.004*i
                tube(body,[(s*.086,y,.15,r),(s*.102,y+.033,.254,r*.68),(s*.122,y+.092,.35-.012*i,r*.31),(s*.138,y+.131,.415-.014*i,.003)],horn if i%2 else rust,8)
                oval3(body,(s*(.226-.05*sin(i*.53)),y,.073),(.041,.045,.045),blood if i%3 else algae,7,4)
    necks=[]
    if hydra:
        for s in (-1,1):
            n=node('Krk',body);n.location=(s*.168,-.16,.135)
            necks.append((s,n))
            tube(n,[(0,0,0,.155),(s*.19,-.058,.214,.12),(s*.246,-.136,.446,.113),(s*.303,-.22,.61,.156)],fur,12)
            oval3(n,(s*.303,-.22,.61),(.198,.212,.211),fur)
            oval3(n,(s*.303,-.393,.554),(.152,.204,.123),pale)
            for q in (-1,1):
                iris(n,s*.303+q*.079,-.406,.665,.044,q,eye)
                segment(n,(s*.303+q*.056,-.18,.732),(s*.303+q*.15,-.037,.994),.074,bone,.057)
                segment(n,(s*.303+q*.079,-.533,.516),(s*.303+q*.098,-.563,.339),.047,bone,.02)
    # Týl, čelo, stop a čenich v jednom profilu. Oči sedí po stranách kořene nosu.
    skull.scale=(1.16,1.09,1.14) if cat else (1.34,1.26,1.31) if bear else (1.14,1.08,1.13) if mutant else (1,1,1)
    short=.46 if cat else .85 if rat else .79 if bear else 1
    face=[(-.354,-.04,.049,.041),(-.324,-.037,.069,.056),(-.272,-.033,.079,.062),
          (-.216,-.022,.08,.063),(-.166,-.006,.099,.085),(-.133,.008,.119,.11),
          (-.085,.019,.136,.128),(-.018,.021,.154,.143),(.047,.021,.147,.147),
          (.105,.015,.119,.123),(.153,.015,.079,.088),(.176,.011,.01,.025)]
    def mask(v,i,j):
        x,y,z=v
        stripe=sin(y*42+x*12) if cat else 0
        c=mix(F,D,(-.17-y)*14+(.08-abs(x))*7+z*2+stripe*.4)
        if dog or wolf:
            c=mix(c,D,((z-.037)*8+(.07-abs(x))*4)*.68)
            c=mix(c,P,exp(-((y+.095)**2+(z-.067)**2)*504)*.68)
        return mix(c,P,(-z-.075)*10 if not dog else (abs(x)-z-.19)*7)
    tube(skull,[(0,y*short,z,w,h) for y,z,w,h in face],fur,22,mask,.015,(0,1,0))
    nose=material('201d1c',.19);rose=material('a56d62')
    oval3(skull,(0,-.353*short,-.023),(.056,.039,.037),rose if rat or cat else nose,13,6)
    jaw.location=(0,-.089*short,-.072)
    tube(jaw,[(0,-.253*short,.004,.023,.013),(0,-.216*short,.006,.051,.035),
              (0,-.11*short,.011,.069,.045),(0,-.024,.012,.097,.049),(0,.072,.013,.067,.041)],dark,13)
    oval3(jaw,(0,-.154*short,.039),(.051,.105*short,.014),gum)
    if dog or stray:oval3(jaw,(0,-.207,.046),(.037,.081,.013),rose)
    for s in (-1,1):
        oval3(skull,(s*.025,-.386*short,-.022),(.012,.008,.009),coal,8,4)
        oval3(skull,(s*.049,-.276*short,-.066),(.036,.073*short,.033),fur if not dog else dark,12,6)
        cord(skull,[(s*.066,-.321*short,-.087),(s*.08,-.256*short,-.094),(s*.078,-.196*short,-.082),(s*.106,-.128*short,-.069)],.008,coal)
        if not cat:
            for j in range(3 if mutant else 1):
                spot(skull,(s*.06,(-.27+.045*j)*short,-.076),(s*.058,(-.26+.045*j)*short,-(.171 if mutant else .123)),.018,horn)
        iris(skull,s*.094,-.126*short,.038,.036 if cat else .024,s,eye if mutant else amber)
        oval3(skull,(s*.095,-.114*short,.074),(.047,.022,.011),fur if not cat else dark,10,5,(.13,-.25*s,.41*s))
        for j in range(4):
            tuft(skull,(s*.115,-.072+.035*j,-.006),(s*(.179-.006*j),.051+.027*j,-.044-.024*j),.037,fur if j%2 else pale)
        for j in range(3 if rat or cat else 0):
            cord(skull,[(s*.075,-.27*short,-.05+j*.008),(s*.145,-.31*short+.02*j,-.057+j*.014),
                (s*(.23 if not cat and not rat else .34),-.315*short+.04*j,-.081+.032*j)],.0024,horn if cat or rat else dark)
        if bear or rat:
            oval3(skull,(s*.124,.044,.126),(.079,.039,.079),fur,10,5)
            oval3(skull,(s*.126,.014,.134),(.056,.021,.061),rose if rat else dark,10,5)
        elif lizard:
            tube(skull,[(s*.117,.04,.08,.048),(s*.178,.109,.179,.034),(s*.195,.24,.242,.002)],horn)
        else:
            k=.75 if cat else .82 if wolf else 1
            r=.245 if stray and s<0 else .058
            h=.219 if stray and s<0 else .115+.208*k
            tube(skull,[(s*.082,.033,.097,.082,.052),(s*.101,.029,.153,.079,.041),
                         (s*.137,.044,.112+.13*k,.044,.024),(s*.149,r,h,.006,.007)],dark,12,axis=(0,0,1))
            tube(skull,[(s*.094,-.014,.13,.048,.009),(s*.11,-.013,.167,.05,.009),
                         (s*.137,.018,.1+.128*k,.026,.008),(s*.151,r-.007,h-.021,.002,.001)],rose if cat else dark,10,axis=(0,0,1))
    # Žádné oddělené koule na ocase. Každý úsek se částečně překrývá se sousedním.
    tail=[];span=.143 if not rat else .167
    for j in range(1 if bear else 5):
        a=node('Ocas',tail[-1] if tail else body)
        a.location=(0,.407,.085) if not j else (0,span,0)
        w=.042 if bear else .029-j*.004 if rat else .039 if cat else .155*(1-j*.19) if lizard else (.066+.022*sin(j*.89))*(1-.175*max(0,j-2))
        tube(a,[(0,-.03,0,w*.85),(0,0,0,w),(0,span*.7,0,w*.89),(0,span+.036,0,w*(.074 if j==4 or bear else .86))],rose if rat else pale if cat and j==4 else dark,11,rough=.068)
        if wolf or dog:
            for q in range(8):
                t=q*pi/4
                tuft(a,(w*.86*sin(t),.008,w*.86*cos(t)),(w*.82*sin(t),.158,w*.82*cos(t)),.019,dark)
        tail.append(a)
    for s in (-1,1):
        for front in (-1,1):
            chain=[node(name,root) for name in ['Stehno','Bérec','Nárt']]
            for j,m in enumerate(chain):
                r=([.139,.084,.057] if front>0 else [.115,.064,.052])[j]*V
                def sock(v,i,k):
                    color=mix(F,D,max(0,1.1-i*.17) if not j else .28 if bear else 0)
                    return mix(color,P,.35 if j==2 and not bear else .045)
                tube(m,muscle(.83*r,r,front),fur,12,sock,.023)
            paw=node('Tlapa',root)
            paw.scale=(V,)*3
            pad=dark if mutant or wolf or bear else pale if cat else fur
            oval3(paw,(0,-.019,.031),(.064,.074,.047),pad,10,6)
            for k in (-1.5,-.5,.5,1.5):
                y=-.099+.018*abs(k)
                oval3(paw,(k*.029,y,.018),(.021,.036,.03),pad,8,4)
                spot(paw,(k*.03,y-.021,.022),(k*.032,y-.055,.001),.012,coal if not mutant else horn)
            legs.append((s,front,chain,paw))
    def poseAnimal(i):
        run,t,atk,lift=rhythm(i)
        bounce=.023*cos(2*t-.46) if run else 0
        body.location=(.017*sin(t) if run else 0,-atk*.11,H+bounce+lift*.69)
        body.rotation_euler=(.036*cos(t) if run else .116*atk,.029*sin(t),.043*sin(t))
        skull.location=(0,headY-.044*atk,headZ-.069*atk)
        skull.rotation_euler=(.064+.062*sin(2*t)-.19*atk,0,.42 if i==19 else -.128 if i==18 else -.04*sin(t))
        jaw.rotation_euler.x=.62 if i in (14,15) else .18+.06*sin(t) if run or i==13 else .19 if dog else .07
        for s,n in necks:n.rotation_euler=(.26*sin(t+s)+atk*.83,0,s*.27*cos(t+s))
        for j,o in enumerate(tail):
            a=1.04 if cat else -.24 if rat else -.44
            o.rotation_euler=(a if not j else -.27 if j==4 and cat else .078,0,.18*sin(t-.76*j+(0 if run else i*.36)))
        for s,front,chain,paw in legs:
            hind=front>0
            phase=(t/(2*pi)+(0 if s==front else .5)+((.23 if bear or cat else .082) if hind else 0))%1
            swing=max(0,(phase-.58)/.42)
            raiseFoot=sin(pi*swing) if run else 0
            along=phase/.58*2-1 if phase<.58 else cos(swing*pi)
            step=.26*along if run else -.042*s
            x=s*(W*.79);y=front*.303
            z=body.location.z
            shoulder=(x+body.location.x,y-3*atk*.024,z+.018)
            foot=(x+s*.021,y+step+(.055 if hind else -.044)-atk*(.06 if hind else .18),.013*V+.122*V*raiseFoot)
            elbow=(x+s*.022,y+(.45*step)+(-.089 if hind else .069)-.077*atk,z*.56+.037*raiseFoot)
            heel=(x+s*.023,foot[1]+(.072 if hind else .022)+.06*raiseFoot,foot[2]+(.178 if hind else .139)*V)
            pivot(chain,[shoulder,elbow,heel,(foot[0],foot[1],foot[2]+.025)])
            paw.location=foot;paw.rotation_euler=(.351*raiseFoot,0,s*.074)
    return poseAnimal

def amphibian():
    # Lebka, dolní čelist a hřbet jsou nezávislé. Zadní chodidla zůstávají na zemi
    # i poté, co se ramena zvednou, a při doskoku se pořadí obrátí.
    moss=material('69713b');brown=material('534632');cream=material('c4ac67')
    green=material('86863d');deep=material('262e1f');vent=material('c79438')
    M,D,P=map(rgb,(moss,deep,cream))
    def skin(v,i,j):
        x,y,z=v
        k=sin(x*38+sin(y*14))*cos(y*29-z*13)+sin(x*26-y*16)*.35
        c=mix(M,D,k*.9+.24)
        c=mix(c,P,(-z-.09)*8+max(0,.1-abs(x))*(4 if z>.08 else 0))
        return [v*rng.uniform(.85,1.08) for v in c]
    tube(body,[(0,y,z,w,h) for y,z,w,h in [(-.39,.025,.21,.115),(-.32,.014,.32,.172),
         (-.243,.021,.363,.217),(-.137,.022,.384,.26),(.012,.017,.399,.28),(.141,.003,.383,.248),
         (.275,-.018,.34,.211),(.404,-.051,.272,.167),(.511,-.069,.15,.101),(.537,-.06,.029,.03)]],moss,28,skin,.03,(0,1,0))
    tube(skull,[(0,y,z,w,h) for y,z,w,h in [(-.439,-.048,.08,.019),(-.412,-.035,.199,.052),
        (-.368,-.017,.291,.084),(-.291,.015,.368,.116),(-.165,.046,.405,.148),(-.052,.062,.402,.163),
        (.057,.068,.361,.147),(.14,.069,.286,.117),(.227,.05,.1,.047)]],moss,28,skin,.013,(0,1,0))
    tube(jaw,[(0,y,z,w,h) for y,z,w,h in [(-.43,-.002,.132,.022),(-.386,-.011,.252,.049),(-.328,-.021,.312,.062),
          (-.226,-.025,.364,.088),(-.122,-.031,.382,.102),(0,-.013,.35,.083),(.093,.008,.21,.057)]],cream,20)
    oval3(jaw,(0,-.206,.028),(.351,.221,.028),gum,19,6)
    # Pysky a dvě řady drobných výrůstků kolem koutků.
    for s in (-1,1):
        arch=[(s*x,y,z) for x,y,z in [(0,-.439,-.072),(.105,-.431,-.076),(.204,-.404,-.084),
                (.29,-.359,-.093),(.361,-.26,-.097),(.388,-.152,-.102),(.39,-.074,-.093)]]
        cord(skull,arch,.018,deep)
        cord(skull,[(x,y-.003,z+.017) for x,y,z in arch],.009,cream)
        for j in range(6):
            a=.21+j*.2;x=.364*sin(a);y=-.12-.303*cos(a)
            if j in (1,4):spot(skull,(s*x,y,-.069),(s*x,y-.003,-.129),.016,horn)
        oval3(skull,(s*.117,-.39,.014),(.033,.023,.02),deep)
        oval3(skull,(s*.246,-.115,.141),(.157,.165,.161),moss,15,8,dye=skin)
        iris(skull,s*.261,-.229,.177,.103,s,amber,True)
        tube(skull,[(s*.139,-.161,.161,.025),(s*.155,-.189,.225,.042),(s*.208,-.201,.269,.044),
                     (s*.27,-.192,.287,.047),(s*.333,-.165,.255,.041),(s*.374,-.115,.176,.027),
                     (s*.375,-.065,.13,.017)],green,10)
        oval3(skull,(s*.396,-.038,.052),(.024,.068,.063),brown,10,6)
        oval3(skull,(s*.41,-.04,.054),(.016,.054,.047),deep,10,6)
        for k in range(11):
            a=k/10
            oval3(skull,(s*(.12+.241*a),-.357+.187*a,-.009+.046*a),(.014,.014,.012),green,6,3)
        for j in range(9):
            y=-.257+j*.076
            z=.045+.209*sqrt(max(0,1-((y+.05)/.55)**2))-.103*max(0,y)
            x=.172+.034*sin(j*.49)
            r=.021+.015*abs(sin(j*.99))
            oval3(body,(s*x,y,z),(.037,.045,r*.91),brown if j%3 else green,9,4)
            oval3(body,(s*x,y,z+r*.61),(.019,.024,.016),vent if j%3 else green,7,4)
        for j in range(27):
            r=rng.uniform(.009,.032)
            a=rng.uniform(.24,1.29);y=rng.uniform(-.201,.315)
            factor=1-1.6*y*y
            oval3(body,(s*.39*cos(a)*factor,y,.016+.269*sin(a)*factor),(r,r*1.12,r*.88),
                  (green,deep,moss,brown,vent)[j%5],7,4)
        cord(body,[(s*.055,-.258,.235),(s*.071,-.145,.283),(s*.089,-.018,.298),
                  (s*.086,.142,.239),(s*.057,.266,.19),(s*.025,.392,.11)],.014,green)
    for s in (-1,1):
        for front in (-1,1):
            hind=front>0
            chain=[node(name,root) for name in ['Stehno','Bérec','Nárt']]
            for j,o in enumerate(chain):
                r=([.186,.104,.074] if hind else [.111,.086,.055])[j]
                def marbled(v,i,k):
                    return mix(M,D,.18+.48*sin(v.z*19+v.x*17+v.y*8))
                tube(o,muscle(.91*r,r),moss,14,marbled,.02)
            pad=node('Prsty',root)
            oval3(pad,(0,-.048,.017),(.105,.081,.035),moss)
            tips=[]
            for j in range(5 if hind else 4):
                a=j-(2 if hind else 1.5)
                x=a*.079;y=-.254+abs(a)*.045
                tube(pad,[(a*.026,-.074,.016,.025),(x*.67,y*.69,.019,.016),(x*.92,y*.88,.013,.012),(x,y,.006,.014)],green,7)
                tips.append((x,y,.007))
                oval3(pad,(x,y,.009),(.029,.031,.013),cream if j%2 else vent,7,4)
            for a,b in zip(tips,tips[1:]):
                shell(pad,[(0,-.02,.007),(.72*b[0],.72*b[1],.012),(.72*a[0],.72*a[1],.012)],[(0,1,2)],brown)
            legs.append((s,front,chain,pad))
    def hop(i):
        run,t,atk,lift=rhythm(i)
        phase=(i-1)/12 if run else 0
        def k(a,b):return max(0,min(1,(phase-a)/(b-a)))
        air=k(.13,.783)
        flight=4*air*(1-air)
        dip=.354*flight-.074*max(0,cos(t+.21)) if run else lift*.61
        body.location=(0,-.131*atk,.331+dip)
        body.rotation_euler=(-.314*sin(air*2*pi) if run else .135*atk,0,0)
        skull.location=(0,-.309-.036*atk,.058-.038*atk)
        skull.rotation_euler=(.046+.041*cos(2*t)-.27*atk,0,.19 if i==19 else -.038 if i==18 else 0)
        jaw.location=(0,-.001,-.112)
        jaw.rotation_euler.x=.49 if i in (14,15) else .027+.042*flight if run else .069 if i==18 else .004
        for s,front,chain,pad in legs:
            hind=front>0
            a=k(.17,.824) if hind else k(.069,.71)
            raised=4*a*(1-a)
            stretch=.263*sin(pi*air)
            footZ=.011+.364*raised
            z=body.location.z
            if hind:
                foot=(s*.467,.453+stretch*.87,footZ+.02)
                p=[(s*.237,.302,z-.036),(s*.509,.05+stretch,z-.103+.093*flight),
                   (s*.438,.489+.56*stretch,.137+.44*raised),foot]
            else:
                foot=(s*.486,-.407-stretch*.73-.167*atk,footZ+.018)
                p=[(s*.287,-.166,z+.007),(s*.501,-.079-stretch*.41,z-.137),
                   (s*.48,-.308-stretch*.79-.118*atk,.076+.381*raised),foot]
            pivot(chain,p)
            pad.location=(foot[0],foot[1],footZ)
            pad.rotation_euler=(raised*(.24 if hind else -.11),0,s*(.63 if hind else .32))
    return hop

def plumage(wings,bat):
    """Dvě patra krycích per, samostatné ruční letky. Netopýr má místo per napnuté blány."""
    ink=material('211e23' if bat else '191e26')
    blue=material('603731' if bat else '354455')
    sheen=material('9b6758' if bat else '56616c')
    def feather(p,start,end,w,m):
        a,b=Vector(start),Vector(end);v=b-a
        tube(p,[(*(a+v*t+Vector((0,0,.014*sin(t*pi)))),k*w,k*.012) for t,k in
            ((0,.45),(.34,1),(.72,.86),(.93,.51),(1,.065))],m,6,axis=v.normalized())
    tube(body,[(0,y,z,w,h) for y,z,w,h in [(-.26,.084,.085,.075),(-.18,.023,.163,.16),
        (-.078,.005,.18,.186),(.08,0,.151,.152),(.25,.01,.095,.086),(.36,.028,.021,.022)]],ink,14,rough=.045)
    oval3(skull,(0,-.249,.106),(.129,.167,.144),ink,14,9)
    if not bat:
        tube(skull,[(0,-.32,.109,.089,.059),(0,-.414,.101,.063,.048),(0,-.527,.087,.033,.036),
                    (0,-.59,.061,.014,.021),(0,-.61,.031,.003,.006)],blue,12)
        tube(skull,[(0,-.347,.057,.063,.034),(0,-.499,.04,.031,.019),(0,-.582,.039,.006,.003)],ink,9)
    else:
        oval3(skull,(0,-.377,.075),(.082,.074,.059),blue)
        for s in (-1,1):
            oval3(skull,(s*.036,-.437,.088),(.023,.018,.02),coal)
            spot(skull,(s*.046,-.42,.05),(s*.039,-.447,-.018),.016,flash)
    for s,a,b in wings:
        iris(skull,s*.102,-.338,.141,.029,s,eye if bat else amber)
        if bat:
            tube(skull,[(s*.066,-.26,.158,.073,.043),(s*.117,-.226,.229,.077,.022),
                     (s*.14,-.199,.388,.006,.005)],blue,9)
        else:
            oval3(skull,(s*.048,-.449,.115),(.009,.025,.01),coal)
            for i in range(10):
                tuft(skull,(s*(.026+.009*i),-.328+.009*i,.031),(s*(.03+.011*i),-.27+.012*i,-.102+.005*i),.029,blue if i%4==0 else ink)
        for i in range(3):
            feather(body,(s*.041,.117,.009),(s*(.025+i*.052),.66-.039*i,.046-i*.009),.057,ink if i%2 else blue)
            cord(body,[(s*.06,.047,-.076),(s*.07,.156,-.163),(s*.075,.21,-.143),(s*(.065+.017*i),.28,-.189)],.01,black)
        tube(a,[(s*.008,.003,.012,.13,.055),(s*.225,-.021,.028,.179,.063),
                (s*.36,-.091,.02,.128,.045),(s*.501,-.105,0,.05,.024)],ink,10)
        if bat:
            for part,start,points in [(a,(s*.488,-.111,0),[(0,-.105,0),(s*.018,.256,-.024),(s*.222,.406,-.069),(s*.524,.505,-.041)]),
                (b,(0,0,0),[(s*.037,.617,-.041),(s*.363,.597,-.032),(s*.58,.42,-.036),(s*.666,.179,.017),(s*.68,-.08,.007)])]:
                for j,u in enumerate(points):
                    spot(part,start,u,.026,sheen)
                    if j:
                        v=points[j-1];mid=(Vector(u)+Vector(v))*.5+Vector((0,-.049,-.045))
                        shell(part,[start,v,mid,u],[(0,1,2),(0,2,3)],blue)
        else:
            for i in range(10):
                feather(b,(s*.008,.008+i*.014,0),(s*(.673-.044*i-.002*i*i),-.095+.077*i,.025-.005*i),.061,blue if i%3==0 else ink)
                feather(b,(0,0,.021),(s*(.407-.035*i),-.065+.045*i,.033),.044,blue if i%2 else ink)
            for i in range(9):
                feather(a,(s*(.01+.054*i),-.015,.002),(s*(.088+.054*i),.294+.03*sin(i*.36),-.033),.045,blue if i%3==0 else ink)
                feather(a,(s*(.013+.049*i),-.058,.04),(s*(.1+.05*i),.185-.009*i,.043),.047,blue if i%2 else ink)

def mechanics():
    drone=druh=='dron'
    p=body if drone else skull
    y,z=(-.508,.01) if drone else (-.458,.394)
    petrol=material('305b60',.57);brass=material('be8849',.64)
    for j,(r,m) in enumerate(((.14,iron),(.122,brass),(.104,coal),(.079,glass if druh=='stroj' else eye),(.056,black))):
        cone(p,(0,y-.012*j,z),.021,r,r,m,1,(pi/2,0,0))
    oval3(p,(-.027,y-.067,z+.031),(.013,.01,.013),flash)
    for s in (-1,1):
        if drone:
            cord(body,[(s*.111,-.38,.096),(s*.243,-.233,.322),(s*.239,.086,.319),(s*.194,.355,.195)],.034,petrol)
            for j in range(5):box(body,(s*.107,j*.052-.18,.397-.24*abs(j*.052-.12)),(.146,.031,.027),iron,.008)
        else:
            box(p,(s*.301,0,.681),(.176,.613,.052),petrol,.014)
            for j in (-1,1):cone(p,(s*.299,j*.25,.714),.02,.024,.021,brass)
            box(p,(s*.335,-.366,.318),(.073,.112,.265),steel,.015)
            for j in range(3):box(p,(s*.239,-.437,.347+j*.049),(.074,.027,.022),glass if j==2 else brass,.005)
            cord(p,[(s*.48,-.192,.361),(s*.552,.029,.552),(s*.468,.275,.502),(s*.356,.362,.224)],.041,black)
            cord(p,[(s*.48,-.192,.36),(s*.533,.017,.577),(s*.454,.275,.529),(s*.337,.366,.21)],.018,brass)
            for j in range(5):box(p,(s*.173,.394,.249+.042*j),(.19,.039,.019),coal,0)
    if not drone:
        box(p,(0,-.013,.692),(.383,.51,.032),iron,.016)
        for j in range(7):box(p,(0,-.205+j*.061,.709),(.315,.036,.025),black,.007)
        for s,j,leg in legs:
            oval3(leg[1],(0,0,0),(.163,.162,.148),petrol)
            oval3(leg[1],(s*.144,0,0),(.036,.104,.104),black)
            oval3(leg[1],(s*.166,0,0),(.028,.063,.063),brass)
            oval3(leg[2],(0,0,0),(.098,.099,.098),coal)

def arachnid():
    shellmat=material('37282a');stripe=material('b77b38')
    for s in (-1,1):
        for i in range(8):
            y=.04+.081*i;r=(1-((y-.29)/.53)**2)**.5
            cord(body,[(s*.12,y,.087+.372*r),(s*.285*r,y+.062,.105+.297*r),(s*.409*r,y,.112+.105*r)],.017,stripe if i%3==1 else shellmat)
        tube(skull,[(s*.158,-.491,-.024,.061),(s*.219,-.649,-.08,.074),(s*.188,-.753,-.163,.041),(s*.127,-.798,-.221,.002)],shellmat,9)
        iris(skull,s*.088,-.618,.17,.073,s,amber)
    for s,i,leg in legs:
        oval3(leg[1],(0,0,0),(.09,.091,.088),shellmat)
        for j in range(6):
            a=pi*j/3
            tuft(leg[1],(.059*cos(a),.059*sin(a),-.013),(.124*cos(a),.124*sin(a),.114),.017,stripe if j==0 else hide)

def revenant(tissue,dead,brute):
    """Propadlé spánky, nadočnicový oblouk a vystouplá lícní kost. Oči jsou usazené v jamkách."""
    skin=rgb(tissue);deep=material('453328');scab=material('613024')
    def pale(v,i,j):
        return mix(skin,rgb(horn),.15+.09*sin(i+j)+rng.uniform(-.116,.104))
    tube(head,[(0,y,z,w,d) for z,y,w,d in [
        (-.213,-.087,.041,.045),(-.19,-.072,.094,.102),(-.152,-.071,.124,.119),
        (-.107,-.052,.129,.153),(-.066,-.02,.134,.145),(-.025,-.014,.166,.16),
        (.024,-.004,.153,.143),(.076,-.013,.167,.168),(.141,-.004,.161,.156),
        (.191,.009,.127,.121),(.223,.018,.069,.086),(.232,.02,.024,.027)]],tissue,16,pale,.057,(0,0,1))
    oval3(head,(0,-.183,-.108),(.098,.034,.059),deep,15,7)
    for i in range(-4,5):
        h=.019+rng.random()*.025
        spot(head,(i*.02,-.213+i*i*.00081,-.078),(i*.019,-.223+i*i*.0007,-.078-h),.013,bone)
        if i not in (0,-3):spot(head,(i*.02,-.211+i*i*.00082,-.145),(i*.021,-.222+i*i*.00083,-.122),.011,horn)
    tube(head,[(0,-.156,.067,.017,.031),(0,-.179,.004,.021,.029),(0,-.213,-.045,.033,.024),(0,-.19,-.056,.023,.013)],tissue,8)
    for s in (-1,1):
        oval3(head,(s*.016,-.224,-.048),(.011,.009,.008),coal)
        oval3(head,(s*.154,-.014,-.017),(.036,.028,.061),tissue,9,5,(.05,s*.24,0))
        oval3(head,(s*.078,-.14,.017),(.066,.043,.049),deep,11,6,(0,-s*.2,s*.4))
        iris(head,s*.073,-.176,.014,.024,s,eye if dead else algae)
        tube(head,[(s*.006,-.177,.047,.021),(s*.058,-.178,.067,.033),(s*.117,-.134,.091,.028),
                   (s*.146,-.075,.067,.021)],tissue,9,pale,.04)
        tube(head,[(s*.132,-.099,.003,.026),(s*.122,-.146,-.016,.031),(s*.069,-.186,-.042,.016)],tissue,8)
        cord(head,[(s*.112,-.139,-.047),(s*.102,-.163,-.071),(s*.119,-.155,-.117)],.006,scab)
        for j in range(3):
            cord(head,[(s*.138,-.074,.136+.009*j),(s*.089,-.146,.111+.016*j),(s*.019,-.171,.089+.021*j)],.004,deep)
        if dead:
            for j in range(28):
                a=rng.uniform(-.84,1.3);u=rng.uniform(.36,1.28)
                x=.154*cos(u)*s;y=.163*sin(u)*sin(a);z=.23*sin(u)*cos(a)
                tuft(head,(x,y,z),(x*1.07,y+.066,z+.024),.014,deep)
        for j in range(7):
            x=s*(.142-.013*j)
            tuft(trunk,(x,-.154,.154),(x-.035,-.229,.045-.053*rng.random()),.038,hide if j%3 else deep)
        if brute:
            for i in range(5):
                x=s*(.214+.032*i)
                cord(trunk,[(x,-.228+.01*i,.553),(x+.014*s,-.257+.016*i,.48),(x-.02*s,-.214+.009*i,.392)],.01,deep)
            for i in range(9):
                oval3(trunk,(s*(.204+.027*(i%3)),-.194+.018*(i//3),.576+.019*(i%3)),(.022,.031,.023),scab,7,4)

def spine(p,a,b,width,m):
    points=[]
    for f,k in ((0,.91),(.25,1),(.34,.8),(.42,.88),(.58,.6),(.78,.32),(1,.008)):
        v=Vector(a).lerp(Vector(b),f)
        v.y-=width*.67*sin(f*pi)
        points.append((*v,width*k))
    tube(p,points,m,9,lambda v,i,j:mix(rgb(deep_shell),rgb(m),.11+i*.18),.073)

deep_shell=material('534335')
