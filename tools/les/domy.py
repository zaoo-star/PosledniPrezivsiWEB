"""Blender 4.3 | blender -b -t 7 -P domy.py -- /tmp/domky 0 1 2 3
Geometrie v metrech. Jednotlivé verze dílů mají stejný počátek a kameru.
Do GLB jdou nepobořené moduly, ve scéně zůstanou i všechny stupně poškození.
"""
import bpy, math, sys, random, os
from pathlib import Path
from math import sin,cos,pi,radians as rad
from mathutils import Vector, Matrix, Euler
args=sys.argv[sys.argv.index('--')+1:]
# Rozšířené domy mají větší podlahu, výška patra a dveří je stále v metrech.
wide=1.44 if os.getenv('DVORCE') else 1
out=Path(args[0]).resolve()
out.mkdir(parents=True,exist_ok=True)
styles=['Dilna','Roubenka','Rozvodna','Cinzak','Srub']
layers=['Podlaha']+['Stena_'+str(i) for i in range(4)]+['Trhlina_'+str(i) for i in range(4)]+['Prulom_'+str(i) for i in range(4)]+['Strecha','Krov','Sutiny']
palette={
'coal':'231c1b','void':'0c1012','shadow':'392e27','grout':'574639','ash':'968e7a',
'brick':'974835 a65d43 804235 69392c 884832 96503a ab634b 844032','light':'e6c690',
'iron':'433b37 514538 403832 362e2b','zinc':'756f64 8b8276 706b65 655f5a',
'tile':'884730 71392b 965337 66362c 723728','teal':'385651 3e5955 53706a 445d58',
'rust':'6a3824 8f4a30 583125 773b24','warn':'dda33c','red':'a73d24','glass':'1d272a 243337 2a3a3b 17252b',
'concrete':'77756b 918576 817b69 8e8371','cream':'c7b999','yellow':'ba7d32',
'wood':'794c30 67452f 855d3e 906140 5c3c28 755036','plank':'9b734d 815938 a77d50 755335 926844',
'dust':'b5a589','ember':'ffab48','snow':'dde2dc c3cdd0 b8c0bc', 'blue':'476973'}
R=random.Random()
def rgb(h):return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]
def material(k):
    if k in mats:return mats[k]
    col=rgb(k)
    m=bpy.data.materials.new(k)
    m.diffuse_color=(*col,1)
    m.use_nodes=True
    n=m.node_tree.nodes
    bs=n.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*col,1)
    bs.inputs['Roughness'].default_value=.86
    if k=='ffab48':
        bs.inputs['Emission Color'].default_value=(1,.38,.07,1)
        bs.inputs['Emission Strength'].default_value=2.1
    mats[k]=m
    return m
def geo(v,f,c):
    offset=len(verts)
    verts.extend(origin+rot@Vector(p) for p in v)
    key=R.choice(palette.get(c,c).split())
    if key not in slots:slots[key]=len(slots)
    faces.extend(tuple(offset+i for i in face) for face in f)
    colors.extend([slots[key]]*len(f))
def box(x,y,z,w,d,h,c,rx=0,ry=0,rz=0):
    v=[(a*w/2,b*d/2,f*h/2) for f in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    q=Euler((rx,ry,rz)).to_matrix()
    p=Vector((x,y,z))
    geo([p+q@Vector(u) for u in v],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def pipe(x,y,z,r,h,c,n=12,rx=0,ry=0):
    a=Euler((rx,ry,0)).to_matrix()
    p=Vector((x,y,z))
    v=[p+a@Vector((r*cos(i*2*pi/n),r*sin(i*2*pi/n),b*h*.5)) for b in (-1,1) for i in range(n)]
    geo(v,[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c)
def scatter(x,y,size,n,material):
    for i in range(n):
        xx=x+R.uniform(-size,size)
        yy=y+R.uniform(-.45,.45)
        c=R.choice([material,'grout','coal',material])
        box(xx,yy,.13+R.random()*.15,R.uniform(.09,.43),R.uniform(.09,.32),R.uniform(.06,.21),c,R.uniform(-.6,.6),R.uniform(-.4,.4),R.random()*5)
def begin(idx):
    global verts,faces,colors,slots,origin,rot
    R.seed(kind*7100+(idx-4 if 5<=idx<=8 else idx))
    verts,faces,colors,slots=[],[],[],{}
    origin=Vector((0,0,0))
    rot=Matrix.Identity(3)
def finish(idx):
    mesh=bpy.data.meshes.new(layers[idx])
    mesh.from_pydata([(x*wide,y*wide,z) for x,y,z in verts],[],faces)
    for k in slots: mesh.materials.append(material(k))
    mesh.polygons.foreach_set('material_index',colors)
    mesh.update()
    ob=bpy.data.objects.new(layers[idx],mesh)
    sc.collection.objects.link(ob)
    parts.append(ob)
    mod=ob.modifiers.new('Hrany','BEVEL')
    mod.width=.012
    mod.use_clamp_overlap=False
    mod.segments=1
    mod.harden_normals=True
    mod=ob.modifiers.new('Normaly','WEIGHTED_NORMAL')
    mod.keep_sharp=True
def floor():
    box(0,0,-.08,5.92,5.92,.26,'grout')
    if cabin:
        for i in range(22):
            for x in (-1.43,1.43):box(x,(i-10.5)*.255,.055,2.85,.245,.09,'wood')
    else:
        for i in range(7):
            for j in range(7):box((i-3)*.82,(j-3)*.82,.065,.809,.809,.085,'concrete')
    for s in (-1,1):
        for j in range(10):
            box(j*.59-2.66,s*2.88,.04,.57,.22,.215,'ash')
            box(s*2.88,j*.59-2.66,.04,.22,.57,.215,'concrete')
    box(3.12,.84,.025,.66,1.51,.12,'zinc')
    box(3.47,.84,-.02,.16,1.58,.08,'grout')
    for j in range(9):box(3.32,.19+j*.16,.10,.27,.078,.026,'warn' if j%2 else 'coal')
def pane(x,z,w,h,bright,board=False):
    box(x,-.155,z,w+.14,.12,h+.18,'coal')
    box(x,-.236,z,w+.21,.16,.09,'iron')
    for a in (-1,1):
        box(x+a*w*.5,-.227,z,.088,.10,h+.04,'iron')
        box(x,-.228,z+a*h*.5,w+.25,.13,.09,'wood')
        for b in (-1,1):
            box(x+w*a*.244,-.221,z+h*b*.243,w*.41,.042,h*.405,'ember' if bright and (a==1 or b==1) else 'glass')
    box(x,-.265,z,.048,.095,h,'iron')
    box(x,-.256,z-h*.5-.066,w+.33,.26,.092,'concrete')
    if board:
        box(x-.06,-.345,z-.06,w*1.17,.055,.185,'plank',0,.28)
        box(x+.16,-.385,z-.27,w*.96,.058,.15,'wood',0,-.19)
def entrance():
    x=.82
    # Otvor do interiéru mezi zárubněmi
    for a in (-1,1):box(x+a*.639,-.12,1.15,.146,.33,2.3,'iron')
    box(x,-.105,2.25,1.6,.36,.19,'wood' if cabin else 'zinc')
    box(x,-.27,2.52,.62,.31,.16,'coal')
    box(x,-.37,2.46,.43,.14,.12,'ember')
    box(x+.73,-.6,1.13,.105,1.02,2,'teal' if not cabin else 'wood',0,0,.24)
    for z in (.37,1.87):box(x+.8,-.6,z,.067,1.03,.095,'iron',0,0,.24)
    for a in (-1,1):
        box(x+a*.72,-.285,.48,.124,.11,.73,'coal')
        for j in range(3):box(x+a*.72,-.349,.27+j*.215,.128,.018,.105,'warn',0,-.22)
def face(side,stage):
    global origin,rot
    rot=Matrix.Rotation(side*pi/2,3,'Z')
    origin=rot@Vector((0,-2.81,0))
    entry=side==1
    base='wood' if cabin else 'brick' if kind in (0,3) else 'concrete'
    # Zachovat siluetu otvoru dveří i při poškození.
    def keep(x,z):
        if entry and .235<x<1.396 and z<2.22:return False
        if stage==2:return z<.15+max(0,abs(x)-1.44)**2*.39+R.random()*.17
        if stage==1:
            edge=abs(x-(-1.28 if entry else -.42+side*.18))
            if z>ht-.22 and edge<1.22:return False
            if edge<.53+.25*sin(5*z)+R.uniform(-.14,.14) and z>.55:return False
        return True
    if kind==3 or stage==2:
        for j in range(int(ht/.205)+1 if stage!=2 else 6):
            for i in range(14):
                x=-2.785+i*.432+(j%2)*.216
                if x>2.91:continue
                z=.145+j*.205
                if keep(x,z):box(x,0,z,.42,.252,.189,base)
    elif cabin:
        for i in range(17):
            for j in range(5):
                x=(i-8)*.342;z=.4+j*.575
                if keep(x,z):box(x,0,z,.334,.219,.58,'wood')
            if keep(x,.54):box(x,-.12,.43,.32,.053,.68,'plank')
        for z in (.19,1,ht-.12):
            for x in (-2.05,-.65,.72,2.15):
                if keep(x,z):box(x,-.162,z,1.47,.135,.133,'shadow')
    elif kind==0:
        for i in range(34):
            x=(i-16.5)*.17
            for j in range(5):
                z=.38+j*.60
                if keep(x,z):
                    box(x,0,z,.169,.207,.603,'zinc' if j>0 else 'rust')
                    box(x,-.112,z,.045,.095,.604,'iron' if i%7 else 'rust')
        if side==0:
            box(1.47,-.152,1.25,2.26,.14,2.35,'iron')
            for i in range(17):box(1.47,-.24,.23+i*.126,2.1,.092,.116,'teal' if i>3 else 'rust')
            box(1.47,-.23,2.4,2.42,.32,.24,'coal')
            for i in range(11):box(.46+i*.2,-.398,2.4,.106,.017,.19,'warn',0,.42)
    else:
        for i in range(10):
            x=(i-4.5)*.58
            for j in range(7):
                z=.3+j*.408
                if keep(x,z):box(x,0,z,.575,.292,.399,'concrete' if j>1 else 'grout')
        for i in range(10):
            x=(i-4.5)*.58
            if keep(x,1.08):box(x,-.15,1.08,.575,.017,.23,'yellow')
    if stage==2:
        scatter(0,0,2.96,32,base)
        if cabin or kind==0:
            for i in range(4):box(R.uniform(-2,2),R.uniform(-.35,.35),.24,1.55,.19,.12,'plank' if cabin else 'rust',.2,.12,R.uniform(-.5,.5))
        return
    for x in (-2.8,2.8):
        box(x,0,ht*.5,.252,.28,ht,'wood' if cabin else 'iron' if kind==0 else 'grout')
        for z in (.44,ht-.31):box(x,-.036,z,.28,.31,.135,'rust' if kind==0 else 'iron')
    if not stage:box(0,0,ht-.015,5.9,.32,.18,'shadow')
    else:
        for i in range(6):
            x=(-1.28 if entry else -.42+side*.18)+R.choice([-1,1])*R.uniform(.42,.91)
            box(x,-.13,R.uniform(.74,2.42),.095,.12,.43,'coal',.17,R.uniform(-.6,.6))
        scatter(-1.18 if entry else 0,0,.92,25,base)
    if entry:entrance()
    if not entry and (side!=0 or kind!=0):
        for i,x in enumerate((-1.55,1.38)):
            pane(x,1.76 if kind!=2 else 2.03,1.35,1.25 if kind!=2 else .57,i==1 and side==0,(i+side)%3==0)
    else:
        if not (stage and entry):pane(-1.51,1.71,1.44,1.04,side==0,side==1)
    if not cabin:
        for x in [-2.51,-2.29]:
            pipe(x,-.28,1.53,.08,2.85,'rust' if kind==0 else 'iron')
            for z in [.4,1.18,2.54]:pipe(x,-.28,z,.105,.094,'zinc')
        if side==1 or kind==2:
            box(2.22,-.27,1.52,.69,.32,1.05,'iron')
            box(2.22,-.444,1.52,.58,.04,.92,'teal')
            box(2.22,-.483,1.66,.28,.025,.27,'warn')
            for i in range(4):box(2.22,-.483,1.16+i*.051,.378,.02,.025,'coal')
    if kind==3:
        for x in (-2.14,-.38,1.85):
            if keep(x,3.96):pane(x,3.92,1.14,1.345,x<0 and side==1,x>1.3)
        for x in (-2.12,-.67,.76,2.16):
            if keep(x,2.72):box(x,-.145,2.72,1.45,.22,.118,'concrete')
    # Poškozený svod, nástěnné vedení s prověšením, rozbité izolátory.
    if not stage:
        for i in range(2):
            x0=-2.62; z0=ht-.26-i*.11
            for j in range(22):
                x=x0+(j+.5)*.24
                drop=(.45 if not entry else .16)+.07*i
                z=z0-drop*sin((j+.5)*pi/22)
                box(x,-.34-i*.034,z,.252,.035,.038,'coal',0,drop*pi/5.28*cos((j+.5)*pi/22))
            for x in (-2.62,2.62):
                box(x,-.27,z0,.072,.27,.078,'iron')
                pipe(x,-.375,z0,.054,.084,'cream',8)
        pipe(2.694,-.316,ht*.55,.079,ht*.86,'zinc' if not cabin else 'rust')
        for z in (.52,ht-.34,ht*.55):
            pipe(2.694,-.316,z,.098,.086,'iron')
        for i in range(10):
            x=R.uniform(-2.39,2.42)
            if entry and -.12<x<1.6:continue
            for j in range(R.randint(2,5)):
                l=R.uniform(.14,.57)
                box(x+R.uniform(-.135,.135),-.27,l/2+.102,.018,.021,l,'yellow' if j%2 else 'wood',.2,R.uniform(-.52,.52))
        if not cabin and side==0:
            box(-.56,-.39,ht-.48,.84,.05,.39,'cream',0,-.055)
            box(-.56,-.43,ht-.48,.79,.05,.33,'red',0,-.055)
            for x in (-.81,-.65,-.49,-.33):box(x,-.46,ht-.48,.062,.015,.25,'cream',0,.47)
    if wide>1 and stage<2:
        # Svod s objímkami, zbytky omítky, obvodový kabel s prověšením.
        x=2.61 if side%2 else -2.57
        pipe(x,-.256,ht*.49,.047,ht*.94,'zinc' if not cabin else 'rust')
        for z in (.37,ht*.51,ht-.23):
            pipe(x,-.256,z,.067,.061,'iron')
        if not stage:
            for j in range(19):
                a=j/18
                box(-2.51+5.02*a,-.318,ht-.184-.175*sin(a*pi),.313,.026,.031,'coal',0,.103*cos(a*pi))
                if j%6==0:box(-2.51+5.02*a,-.267,ht-.142,.042,.216,.164,'rust')
        for k in range(20):
            x=R.uniform(-2.65,2.61)
            if entry and -.22<x<1.83:continue
            w=R.uniform(.064,.207)
            box(x,-.201,.15,.02+w,.063,.071+R.random()*.32,'shadow' if k%4 else 'grout',0,R.uniform(-.3,.3))
    # Čelo má závětří, nástěnnou lampu, vypínač a štítek, ve stejné ose jako průchod.
    if entry and not stage:
        box(.82,-.212,1.15,1.125,.029,2.127,'void')
        for x in (.184,1.456):
            box(x,-.328,1.135,.071,.074,2.18,'wood' if cabin else 'zinc')
            box(x,-.411,2.429,.071,.529,.081,'coal',.64)
        box(.82,-.326,2.241,1.437,.067,.067,'cream')
        for i in range(13):
            x=.82+(i-6)*.127
            box(x,-.47,2.565,.128,.86,.046,'teal' if cabin else 'zinc',.116)
            box(x,-.473,2.598,.023,.86,.05,'rust' if i%4==0 else 'iron',.116)
        box(.82,-.912,2.528,1.78,.082,.107,'rust')
        box(.8,-.824,2.417,.512,.138,.093,'ember')
        box(-.07,-.24,1.189,.143,.174,.259,'iron')
        box(-.07,-.348,1.209,.09,.062,.07,'red')
        # Smaltované číslo na zdi.
        x0=-.374
        box(x0,-.339,1.868,.565,.025,.278,'cream')
        box(x0,-.368,1.868,.536,.029,.244,'blue' if not cabin else 'red')
        for j in range(2):
            x=x0-.104+j*.198
            digit=(3+kind*3+j*5)%10
            for b,(dx,dz,w,h) in enumerate([(0,.087,.109,.019),(.055,.042,.019,.083),(.055,-.042,.019,.083),(0,-.087,.109,.019),(-.055,-.042,.019,.083),(-.055,.042,.019,.083),(0,0,.109,.019)]):
                if str(b) in ['012345','12','01643','01623','5612','05623','054326','012','0123456','012356'][digit]:
                    box(x+dx,-.39,1.868+dz,w,.018,h,'cream')
        for x in (.82-.41,.82+.41):box(x,-.517,.122,.067,.782,.116,'iron')
        for i in range(3):box(.82,-.409-.235*i,.204-i*.052,1.08,.219,.088,'wood' if cabin else 'concrete')
    if not stage and side in (0,1):
        for i in range(25):
            x=R.uniform(-2.78,2.76)
            if entry and -.14<x<1.949 or kind==0 and side==0 and x>.16:continue
            y=-R.uniform(.192,.535)
            if i%4==0:
                box(x,y,.115,.318,.183,.16,'brick' if not cabin else 'wood',.062,.16,x)
                continue
            for j in range(6):
                h=R.uniform(.132,.465)
                box(x+R.uniform(-.084,.084),y,.055+h/2,.016,.027,h,'7b7036' if j%2 else '4b4a2d',.2,R.uniform(-.81,.81))
        if cabin and side==0:
            for j in range(4):
                for i in range(6-j):
                    x=-1.457+i*.207+j*.108
                    pipe(x,-.535,.184+.169*j,.103,.771,'wood',11,pi/2)
                    pipe(x,-.932,.184+.169*j,.079,.014,'plank',11,pi/2)
        elif side==0 and kind==3:
            box(-1.41,-.534,2.89,2.31,.874,.115,'ash')
            for j in range(17):box(-2.459+j*.132,-.912,3.304,.031,.042,.787,'iron')
            for z in (3.701,3.112):box(-1.41,-.919,z,2.243,.056,.06,'rust')
            for x in (-2.462,-.341):
                box(x,-.556,3.703,.046,.74,.052,'iron')
                box(x,-.511,2.629,.103,.851,.121,'iron',-.585)
            for x in (-1.88,-1.56):
                pipe(x,-.749,3.085,.134,.267,'tile')
                for i in range(12):
                    box(x+R.uniform(-.14,.14),-.794,3.244,.045,.04,.274,'42492d' if i%2 else '82692b',.37,R.uniform(-1,1))
        elif side==0 and kind==0:
            box(-1.024,-.358,2.478,2.28,.101,.48,'teal')
            for j in range(7):box(-1.91+j*.292,-.424,2.472,.157,.031,.274,'cream' if j%2 else 'yellow',0,.318)
    if not stage:scatter(-.43,0,2.41,13,base)
def roof(broken):
    pitch=[.17,.357,.028,.225,.357][kind]
    z=ht+.11;ridge=z+3*pitch
    # Vazníky, střešní krytina s mezerami, hřeben.
    for y in (-2.91,-1.7,-.36,1.08,2.88):
        if broken and abs(y)<1:continue
        box(0,y,z,6,.17,.138,'shadow')
        for s in (-1,1):
            box(s*1.52,y,ridge-1.52*pitch,3.33,.16,.159,'wood',0,s*math.atan(pitch))
        if abs(y)>2.8 and kind!=2:
            for i in range(-9,10):
                height=pitch*(3-abs(i*.293))
                if not broken or abs(i)>4:box(i*.293,y,z+height/2,.288,.105,height,'plank' if cabin else 'rust')
    for s in (-1,1):
        for j in range(5):
            x=(j+.5)*.636
            a=s*math.atan(pitch)
            box(s*x,0,ridge-x*pitch+.064,.076,6.3,.09,'iron',0,a)
            for i in range(10):
                y=(i-4.5)*.635
                if broken and ((abs(y-.38)+abs(x-1.32)*1.25<2.35) or R.random()<.24):continue
                if not broken and kind not in (2,4) and ((s==1 and j==2 and i in (3,4)) or (s==-1 and i==1 and j==4)):continue
                high=ridge-x*pitch+.147
                c='tile' if kind==3 else 'rust' if kind==0 or (cabin and i in (2,7)) else 'zinc'
                box(s*x,y,high,.66/math.cos(a),.634,.079,c,0,a)
                for k in (-.22,0,.22):
                    if kind==3:
                        box(s*(x+k),y,high+.042-k*pitch,.061,.639,.061,'rust',0,a)
                    elif kind!=2:
                        box(s*x,y+k,high+.047,.657/math.cos(a),.039,.042,c,0,a)
                if kind==4 and not broken and (i not in (2,7) or j<3):box(s*x,y,high+.124,.68,.641,.134,'snow',0,a)
    if not broken:
        box(0,0,ridge+.226,.234,6.51,.162,'iron')
        if kind in (0,1,3,4):
            px=-1.52;py=.98;bh=ridge-.33
            for j in range(7):
                box(px,py,bh+.21*j,.55,.57,.212,'brick' if cabin or kind==3 else 'iron')
            box(px,py,bh+1.48,.69,.74,.132,'ash')
            box(px,py,bh+1.56,.378,.42,.043,'void')
            if kind==0:
                for x in (.97,1.91):
                    pipe(x,1.66,ht+.99,.32,1.64,'rust')
                    for dz in (.53,1.32,1.75):pipe(x,1.66,ht+dz,.36,.091,'iron')
                    pipe(x,1.66,ht+1.81,.272,.021,'void')
            if cabin:
                for x in (1,1.65):
                    box(x,-1.12,ridge-x*pitch+.31,.217,3.05,.133,'wood',0,pitch,-.075)
        if kind==2:
            a=ht+.42
            box(0,.27,a,5.25,4.87,.132,'concrete')
            pipe(-.86,.68,a+.79,1.28,1.48,'teal',24)
            for q in (.19,.48,1.27,1.51):pipe(-.86,.68,a+q,1.31,.064,'iron',24)
            pipe(-.86,.68,a+1.54,1.21,.06,'zinc',24)
            pipe(-.86,.68,a+1.62,.45,.16,'iron',16)
            for i in range(3):
                x=1.19+i*.395
                pipe(x,-.86,a+.39,.125,2.69,'rust',12,pi*.5)
                pipe(x,.55,a+.22,.125,.57,'rust')
                for y in (-2,.18,-.52):pipe(x,y,a+.39,.153,.083,'iron',12,pi*.5)
            for x in (-2.68,2.68):
                box(x,0,a,.17,5.91,.39,'concrete')
            for y in (-2.47,2.47):
                for x in (-2.43,-1.62,-.81,0,.81,1.62,2.43):
                    pipe(x,y,a+.265,.036,.69,'iron',8)
                for z in (.22,.61):box(0,y,a+z,4.94,.054,.06,'rust')
    if kind==3 and not broken:
        # Střešní výlez, světlík a poškozené oplechování.
        for u,v in [(1.37,1.58),(1.54,-1.438)]:
            hi=ridge-u*pitch+.254
            box(u,v,hi,1.266,1.056,.145,'iron',0,math.atan(pitch))
            for j in (-1,1):
                box(u,v+j*.232,hi+.09,1.111,.393,.038,'glass',0,math.atan(pitch))
            for x in (-.367,.364):box(u+x,v,hi+.134-x*pitch,.062,1.05,.049,'zinc',0,math.atan(pitch))
    if kind in (0,1,3,4) and not broken:
        # Chybějící tabule kryjí pláty přichycené ke krovu.
        for sign in (-1,1):
            for j in range(3):
                x=1.97+.16*j
                y=1.16*sign
                box(x*sign,y,ridge-x*pitch+.227,.17,1.14,.043,'teal' if kind!=4 else 'snow',0,sign*math.atan(pitch))
                for k in (-1,1):
                    pipe(x*sign,y+.46*k,ridge-x*pitch+.26,.028,.064,'iron',8)
            box(sign*3.15,0,z+.045,.123,6.45,.146,'zinc')
        if kind in (0,1):
            pipe(1.63,-1.34,ridge+.39,.039,1.21,'iron',8)
            for j in range(3):
                box(1.63,-1.34,ridge+.68+.13*j,1.28-.18*j,.037,.036,'rust',0,.103,-.24)
def rubble():
    for s in (-1,1):
        scatter(0,s*2.7,3,38,'brick' if not cabin else 'plank')
        for i in range(28):
            box(s*R.uniform(1.91,3.05),R.uniform(-2.87,2.87),R.uniform(.145,.485),.44,.27,.189,'brick' if not cabin else 'wood',.39,R.random(),R.uniform(-1,1))
        for j in range(5):
            box(s*R.uniform(.97,2.12),R.uniform(-1.85,1.7),.38,.26,2.52,.153,'wood' if cabin else 'iron',R.uniform(-.17,.26),.145,R.uniform(-1,1))
        for i in range(3):
            box(s*1.82,.48+i*.48,.603,1.24,.44,.074,'rust' if kind!=2 else 'zinc',-.16,.22,.21)
def setup():
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=int(os.getenv('SAMPLES','10'))
    sc.cycles.max_bounces=2
    sc.cycles.use_denoising=False
    sc.render.film_transparent=True
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA'
    sc.render.resolution_x=sc.render.resolution_y=int(os.getenv('SIZE','880'))
    sc.render.resolution_percentage=100
    sc.render.use_persistent_data=True
    sc.world=bpy.data.worlds.new('Obloha')
    sc.world.use_nodes=True
    sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.51,.56,.63,1)
    sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.84
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    bpy.ops.object.light_add(type='SUN',location=(0,-6,9))
    light=bpy.context.object
    light.rotation_euler=Vector((.45,.81,-.89)).to_track_quat('-Z','Y').to_euler()
    light.data.energy=4.05
    light.data.color=(1,.837,.632)
    light.data.angle=.13
    bpy.ops.object.light_add(type='AREA',location=(4,3,7))
    side=bpy.context.object
    side.rotation_euler=(-side.location).to_track_quat('-Z','Y').to_euler()
    side.data.energy=320
    side.data.size=6
    side.data.color=(.56,.78,1)
    bpy.ops.object.camera_add()
    cam=sc.camera=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.ortho_scale=10.6*wide
    vec=Vector((1,-1,.839)).normalized()
    cam.location=vec*25+Vector((0,0,2.66*wide))
    cam.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler()
def render(name):
    sc.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
def grain(m):
    # Špína omítek a proměnlivost povrchu při vykreslování dlaždic.
    if m.name.startswith('ffab48'):return
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    pos=nodes.new('ShaderNodeTexCoord').outputs['Object']
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=6.7
    noise.inputs['Detail'].default_value=4.2
    link(pos,noise.inputs['Vector'])
    r=nodes.new('ShaderNodeValToRGB')
    link(noise.outputs['Fac'],r.inputs[0])
    for elem,fac,threshold in zip(r.color_ramp.elements,[.24,1.54],[.28,.701]):
        elem.position=threshold
        elem.color=tuple(a*fac for a in m.diffuse_color[:3])+(1,)
    bs=nodes['Principled BSDF']
    # Větší mapy vlhkosti a menší zrna na stejném povrchu.
    blot=nodes.new('ShaderNodeTexNoise')
    blot.inputs['Scale'].default_value=1.31
    blot.inputs['Detail'].default_value=5.2
    link(pos,blot.inputs['Vector'])
    tint=nodes.new('ShaderNodeValToRGB')
    link(blot.outputs['Fac'],tint.inputs[0])
    tint.color_ramp.elements[0].position=.272
    tint.color_ramp.elements[0].color=(.28,.242,.221,1)
    tint.color_ramp.elements[1].position=.65
    tint.color_ramp.elements[1].color=(1.68,1.55,1.41,1)
    blend=nodes.new('ShaderNodeMixRGB');blend.blend_type='MULTIPLY'
    blend.inputs[0].default_value=.86
    link(r.outputs['Color'],blend.inputs[1]);link(tint.outputs['Color'],blend.inputs[2])
    link(blend.outputs[0],bs.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.41
    bump.inputs['Distance'].default_value=.022
    link(noise.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs['Normal'],bs.inputs['Normal'])
for kind in (map(int,args[1:]) if __name__=="__main__" else []):
    cabin=kind in (1,4)
    ht=[3.04,2.85,3.16,5.16,2.85][kind]
    name=styles[kind]
    mats={}
    parts=[]
    setup()
    for i in range(16):
        begin(i)
        if i==0:floor()
        elif i<13:face((i-1)%4,(i-1)//4)
        elif i<15:roof(i==14)
        else:rubble()
        finish(i)
    active=[0,1,2,3,4,13]
    bpy.ops.object.select_all(action='DESELECT')
    for i,obj in enumerate(parts):
        obj.select_set(i in active)
        obj.hide_render=i not in active
        obj.hide_set(i not in active)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_format='GLB',export_apply=True)
    for m in mats.values():grain(m)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')))
    render(name)
    if os.getenv('PREVIEW'):continue
    for i,obj in enumerate(parts):
        for o in parts:
            o.hide_render=o!=obj
            o.hide_set(o!=obj)
        render(str(kind)+'-'+str(i).zfill(2))
