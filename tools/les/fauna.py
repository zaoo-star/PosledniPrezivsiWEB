"""Směrové animace obyvatel pustiny. Blender 4.3 v režimu CPU.
Příklad: blender -b -t 4 --python-exit-code 1 -P fauna.py -- /tmp/pp-atlas pes
Skupiny: pes divoky vlk bestie krysa kocka jester zaba pavouk had vran netopyr
stroj vez lapka vojak chodec obr kralovna tulak hlidka lecitel zena kupec mechanik stin rosa postacka technik hostinsky general vedec medved hydra cerv dron.
"""
import runpy
import json
from bpy_extras.object_utils import world_to_camera_view
import sys
from pathlib import Path
folder=Path(__file__).resolve().parent
assets=folder.parents[1]/'hra'/'rez'
druh=sys.argv[sys.argv.index('--')+2]
sys.argv.append('--satna')
model=runpy.run_path(str(folder/'postava.py'))
globals().update({k:v for k,v in model.items() if not k.startswith('_')})
out=out/druh
out.mkdir(exist_ok=True)
scene.render.resolution_x=scene.render.resolution_y=128
scene.cycles.samples=20
scene.world.color=(.24,.25,.30)
cam.location=(0,-9,5.25)
cam.rotation_euler=aim(cam.location,(0,0,.79))
cam.data.ortho_scale=2.85
root.scale=(.812,)*3 if druh in ('kralovna','obr') else (.91,)*3 if druh in ('hydra','medved','cerv','krysa') else (1,)*3
scene.view_settings.look='AgX - High Contrast'
for a in scene.objects:
    if a.type=='LIGHT' and a.location.y>0:
        a.data.energy=590
        a.data.color=(1,.76,.53)
light((3,1.8,2.2),245,2.4,(.64,.81,1))
bone=material('d7bd85')
blood=material('87201a')
hide=material('352b23')
steel=material('8f948b',.63,.37)
rust=material('894229',.38)
eye=material('ff6011')
def emit(mat,col):
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Emission Color'].default_value=(*col,1)
    bs.inputs['Emission Strength'].default_value=3.1
emit(eye,(1,.11,.008))
algae=material('afde53')
emit(algae,(.26,.66,.03))
human=druh in 'lapka vojak chodec obr kralovna tulak hlidka lecitel zena kupec mechanik stin rosa postacka technik hostinsky general vedec'.split()
if not human:
    for obj0 in list(scene.objects):
        if obj0.type in ['MESH','CURVE']:obj0.hide_render=True
body=node('Páteř',root)
skull=node('Hlava',body)
jaw=node('Čelist',skull)
legs=[]
def segment(parent,a,b,w,m,r=.44):
    v=Vector(b)-Vector(a)
    return cone(parent,(Vector(a)+Vector(b))*.5,v.length,w*r,w,m,1,aim(a,b))
def limb(joints,thick,colors):
    chain=[]
    for i in range(len(joints)-1):
        m=colors[i]
        a=node('Článek',root)
        ell(a,(0,0,0),(thick[i],thick[i],thick[i]),m)
        cone(a,(0,0,-.5),1,thick[i+1],thick[i],m)
        chain.append(a)
    return chain
def bend(chain,joints):
    for a,x,y in zip(chain,joints,joints[1:]):
        a.location=x
        a.rotation_euler=aim(x,y)
        for obj0 in a.children:
            if len(obj0.data.vertices)<(32 if realtime else 70):
                obj0.location.z=-.5*(Vector(x)-Vector(y)).length
                obj0.scale.z=-2*obj0.location.z
def rhythm(i):
    # 0 klid, 1..12 pohyb, 13 střeh, 14..16 výpad, 17 zásah, 18..19 reakce na okolí
    run=0<i<=12
    t=(i-1)*pi/6 if run else 0
    attack={14:-.32,15:1,16:.49,17:-.6}.get(i,0)
    lift={13:-.08,14:-.14,15:.08,16:-.06,17:.05,18:.036,19:.01}.get(i,0)
    return run,t,attack,lift
def beast():
    coat1,coat2,coat3={
        'medved':('48342a','2c211c','ae8759'),'hydra':('40523c','282e28','836039'),
        'pes':('89512e','372c25','d7af6a'),'divoky':('8a5741','4b2a1e','ab8361'),
        'vlk':('6b6b63','2f3230','c9b594'),'bestie':('584738','36352f','937555'),
        'krysa':('685041','43352d','a4705b'),'kocka':('434140','242427','d1b695'),
        'jester':('736240','374134','cca25c'),'zaba':('4e5e3b','2b3c2b','ae9d5a')
    }[druh]
    fur,dark,pale=map(material,(coat1,coat2,coat3))
    bear=druh=='medved'
    hydra=druh=='hydra'
    rat=druh=='krysa'
    frog=druh=='zaba'
    rept=druh=='jester'
    cat=druh=='kocka'
    mutate=druh in ('bestie','jester','zaba','hydra')
    pet=druh in ('kocka','pes')
    height=.43 if rat or frog else .84 if bear else .73
    width=.388 if bear else .34 if rat or frog else .28 if mutate else .21
    ell(body,(0,.02,0),(width,.62,width*1.05),fur)
    ell(body,(0,.32,.045),(width*1.14,.36,width*1.04),fur)
    ell(body,(0,-.285,.04),(width*1.13,.345,.31),fur)
    ell(body,(0,-.416,-.045),(width*.9,.21,.24),pale)
    ell(body,(0,-.02,width*.55),(width*.88,.56,.165),dark)
    ell(body,(0,-.417,.176),(.222,.21,.302),fur,(.54,0,0))
    if not rat and not frog:
        for i in range(7):
            y=-.51+i*.139
            for s in (-1,1):
                segment(body,(s*.075,y,.22),(s*(.14+.04*cos(i)),y+.16,.39+.083*cos(i*.54)),.093,dark,.024)
    if mutate:
        for i in range(7):
            y=-.42+i*.133
            segment(body,(0,y,.19),(0,y+.15,.59-.034*i),.111,bone if i%2 else rust,.032)
            for s in [-1,1]:
                ell(body,(s*width*.85,y,.115),(.066,.06,.056),algae if i%2 else blood)
    if pet:
        cone(body,(0,-.451,.266),.091,.251,.235,red,1,(.54,0,0))
        box(body,(0,-.669,.168),(.111,.04,.14),gold)
        if not cat:
            for s in [-1,1]:
                box(body,(s*.226,.06,.029),(.127,.313,.248),bag,.052)
                box(body,(s*.239,.06,.088),(.14,.326,.124),trim,.032)
                for y in [-.034,.146]:box(body,(s*.25,y,.032),(.141,.032,.254),bark)
            for y in [-.038,.146]:ell(body,(0,y,.015),(.243,.042,.299),bark)
    if druh=='divoky':
        for s in [-1,1]:
            for i in range(3):ell(body,(s*.211,-.4+.081*i,.02),(.023,.026,.153),blood,(.32,0,s*.14))
    if bear:
        ell(body,(0,-.24,.197),(.394,.44,.376),fur)
        ell(body,(0,-.442,.285),(.363,.252,.281),dark)
        skull.scale=(1.34,1.05,1.31)
    necks=[]
    if hydra:
        for s in (-1,1):
            n=node('Krk',body);n.location=(s*.168,-.16,.135)
            necks.append((s,n))
            segment(n,(0,0,0),(s*.312,-.234,.59),.174,dark,.72)
            ell(n,(s*.303,-.22,.61),(.198,.212,.211),fur)
            ell(n,(s*.303,-.393,.554),(.152,.204,.123),pale)
            for q in (-1,1):
                ell(n,(s*.303+q*.079,-.406,.665),(.044,.045,.042),eye)
                segment(n,(s*.303+q*.056,-.18,.732),(s*.303+q*.15,-.037,.994),.074,bone,.057)
                segment(n,(s*.303+q*.079,-.533,.516),(s*.303+q*.098,-.563,.339),.047,bone,.02)
    wide=.331 if frog else .215 if mutate or cat else .18
    muzzle=.238 if cat or frog else .395
    ell(skull,(0,0,0),(wide,.203,.182),fur)
    ell(skull,(0,-.14,-.024),(wide*.79,muzzle-.097,.097),pale if rat else fur)
    ell(skull,(0,-muzzle+.048,-.02),(wide*.59,.079,.062),dark if frog else black)
    ell(jaw,(0,-muzzle*.46,-.004),(wide*.64,muzzle*.46,.055),pale)
    ell(jaw,(0,-muzzle*.47,.029),(wide*.63,muzzle*.455,.034),blood)
    for s in [-1,1]:
        ell(skull,(s*wide*.64,-.145,.048),(.067,.064,.057),black)
        ell(skull,(s*wide*.69,-.189,.048),(.034,.031,.028),eye if not pet else gold)
        ell(skull,(s*wide*.6,-.135,.098),(.084,.082,.043),dark,(0,-.3*s,0))
        if bear:
            ell(skull,(s*.15,.021,.154),(.062,.04,.074),dark)
        elif rat:
            ell(skull,(s*.178,.045,.129),(.135,.057,.135),pale,(-.29,.21,s*.34))
            ell(skull,(s*.191,.003,.138),(.082,.036,.105),blood)
        elif not frog:
            segment(skull,(s*.117,.04,.066),(s*.195,.093,.37 if not rept else .286),.113,dark if not rept else bone,.032)
            segment(skull,(s*.119,-.011,.088),(s*.18,.023,.278),.072,pale,.011)
        for i in range(3 if mutate else 1):
            segment(skull,(s*wide*.53,-muzzle+.094+.066*i,-.063),(s*wide*.5,-muzzle+.069+.066*i,-.18),.031,bone,.095)
        for i in range(3):
            segment(skull,(s*wide*.71,.01,-.02*i),(s*wide*1.27,.17,-.084-i*.067),.078,dark if i==0 else pale,.065)
    ends=[]
    for j in range(0 if frog and realtime else 1 if bear else 5):
        a=node('Ocas',ends[-1] if ends else body)
        a.location=(0,.166,0) if j else (0,.501,.068)
        size=.073 if bear else .038 if rat else .062 if cat else .181*(1-j*.19) if rept else .082+.034*sin(j*.91)
        ell(a,(0,.083,0),(size,.131,size),pale if rat or j==4 else dark)
        ends.append(a)
    for s in [-1,1]:
        for front in [-1,1]:
            leg=limb(range(4),[.168,.136,.096,.081] if bear else [.116,.076,.044,.035],[fur,dark,pale])
            ell(leg[0],(0,0,-.087),(.115,.151,.201),fur)
            paw=node('Tlapa',root)
            ell(paw,(0,-.03,.024),(.078,.106,.064),pale if pet else dark)
            for j in (-1,0,1):segment(paw,(j*.044,-.072,.043),(j*.05,-.164,.004),.026,bone,.12)
            legs.append((s,front,leg,paw))
    def update(i):
        run,t,atk,lift=rhythm(i)
        dip=.052*cos(2*t) if run else 0
        leap=frog and run and realtime
        if leap:
            # Krátký dřep, odraz oběma zadními a dopad nejprve na přední.
            phase=(i-1)/12
            air=max(0,min(1,(phase-.14)/.65))
            flight=4*air*(1-air)
            dip=.385*flight-.078*max(0,cos(t+.21))
        elif run and realtime:
            dip*=.46 if bear else .63 if cat or rat else .84
        body.location=(0,-atk*.132,height+dip+lift)
        body.rotation_euler=(.057*cos(t) if run else .19*atk,0,.06*sin(t))
        if leap:body.rotation_euler=(-.32*sin(air*2*pi),0,0)
        skull.location=(0,-.588-.097*atk,.148 if rat or frog else .317-.09*atk)
        skull.rotation_euler=(.13+.14*sin(2*t)-.25*atk,0,.48 if i==19 else -.2 if i==18 else 0)
        jaw.location=(0,-.014,-.102)
        jaw.rotation_euler.x=.65 if i in (14,15) else .18+.07*sin(t) if run or i==13 else 0
        for s,n in necks:n.rotation_euler=(.26*sin(t+s)+atk*.83,0,s*.27*cos(t+s if realtime and run else i))
        for j,o in enumerate(ends):
            if realtime and run:
                o.rotation_euler=(1.03 if j==0 and cat else -.39 if not j and not rat else -.09 if cat else .05,0,.24*sin(t-.71*j))
                continue
            o.rotation_euler=(1.03 if j==0 and cat else -.39 if not j and not rat else -.09 if cat else .05,.0,.2*sin(t-.71*j+i*.13) if j else .29*sin(i*.36))
        for s,front,leg,paw in legs:
            q=t+(0 if s==front else pi)+(.43 if front>0 else 0)
            if run and realtime:
                # Kočka našlapuje téměř současně na stejnou stranu,
                # medvěd přenáší váhu pomaleji, psi střídají diagonální páry.
                offset=2.24 if cat else 1.49 if bear else .91 if rept else .25
                q=t+(0 if s==front else pi)+(offset if front>0 else 0)
            step=max(0,-sin(q)) if run else 0
            x=s*(width-.022)
            y=front*.371-atk*.136
            tip=(x+s*.061,y-(.293*cos(q) if run else .048*s)-(.16*atk if front<0 else 0),.043+.213*step)
            knee=(x+s*.047,y-front*.145-.134*cos(q)*run,height*.55+.099*step+lift*.32)
            if leap:
                contact=max(0,min(1,(phase-(.08 if front<0 else .17))/.65))
                jump=4*contact*(1-contact)
                stretch=.18*sin(air*pi)*(1 if front>0 else -1)
                tip=(x+s*.11,y-.048*s+stretch,.043+.344*jump)
                knee=(x+s*.131,y-front*.172+stretch*.44,.214+.428*jump)
            elif run and realtime:
                phase=(q/pi)%2
                slide=(phase*2-1) if phase<=1 else cos((phase-1)*pi)
                tip=(tip[0],y+.293*slide,.043+(.117 if cat else .156)*step)
            heel=(tip[0],tip[1]+.067+.093*(front==1),tip[2]+.11)
            bend(leg,[(x,y,body.location.z),knee,heel,tip])
            paw.location=tip
            paw.rotation_euler.x=.36*step
    return update
def portrait_details():
    # Při rozhovoru jsou hlavy zhruba čtyřikrát větší než na mapě.
    # Jemné rysy, barva pleti a světlo proto mají vlastní průchod.
    import math
    female=druh in ('zena','postacka','technik','lecitel','rosa')
    old=druh in ('kupec','tulak')
    scene.world.color=(.121,.129,.15)
    for source in scene.objects:
        if source.type=='LIGHT':
            source.data.energy*=.44 if source.location.y<0 else .38
    light((-1.4,-1.7,2.4),65,1.3,(1,.72,.47))
    if druh=='hlidka':return
    for a in list(head.children):
        if a.type!='MESH' or a.hide_render:continue
        if a.location.z<.09 and a.location.y<=-.168 and a.location.z>=-.05 and a.location.y>-.196:
            a.hide_render=True
        if -.07<a.location.y<0 and abs(a.location.x)<.001 and -.03<a.location.z<.04:
            a.hide_render=True
    def pigment(code):
        m=material(code)
        for n in m.node_tree.nodes:
            if n.type=='VALTORGB':
                a,b=n.color_ramp.elements
                for j in range(3):
                    v=b.color[j]/1.52
                    a.color[j]=v*.77;b.color[j]=v*1.11
        return m
    complexion={'zena':'c58357','lecitel':'cc946f','tulak':'a46849','kupec':'a46849',
        'rosa':'bf835c','postacka':'d9966a','hostinsky':'b47652','technik':'ae744e','mechanik':'ab6c48'}
    skin=pigment(complexion[druh]);umber=pigment('78452f')
    lip=pigment('84392d' if female else '6b3b2b')
    hair=pigment('51271a' if druh=='postacka' else '563122' if old else '281a12')
    lid=pigment('985c45' if female else '814934')
    eyes=pigment('c8b49a');iris=pigment('444132')
    # Průřezy od brady k čelu. Nerovnosti v povrchu vymezí očnice, lícní kosti a nos.
    levels=[(-.213,.027,.077,.022),(-.193,.067,.145,.041),(-.16,.101,.153,.087),
        (-.126,.123,.164,.107),(-.09,.135,.17,.121),(-.055,.142,.173,.127),
        (-.018,.152,.172,.137),(.012,.153,.169,.146),(.044,.153,.175,.151),
        (.074,.155,.181,.155),(.11,.149,.174,.159),(.161,.123,.14,.133),(.199,.06,.089,.092),(.211,.023,.02,.02)]
    coords=[];faces=[]
    def bump(x,h,cx,ch,w,d):
        return math.exp(-((x-cx)/w)**2-((h-ch)/d)**2)
    for j in range((len(levels)-1)*5):
        a,b=levels[j//5:j//5+2]
        z,w,front,back=[u+(v-u)*(j%5)/5 for u,v in zip(a,b)]
        for k in range(80):
            t=2*pi*k/80
            x=w*sin(t)
            y=(back-front)/2-(back+front)/2*cos(t)
            if cos(t)>0:
                u=abs(x)
                y-=.039*bump(x,z,0,.001,.019,.082)+.039*bump(x,z,0,-.045,.027,.028)
                y-=.024*bump(u,z,.025,-.054,.015,.013)
                y+=.021*bump(u,z,.063,.018,.036,.027)
                y-=.021*bump(u,z,.079,-.027,.049,.034)+.015*bump(u,z,.059,.055,.048,.022)
                y-=.012*bump(x,z,0,-.155,.054,.03)
                if old:y+=.008*bump(u,z,.078,-.083,.022,.041)
            coords.append((x,y,z))
            if j:
                a=(j-1)*80+k;b=(j-1)*80+(k+1)%80
                faces.append((a,b,b+80,a+80))
    mesh=bpy.data.meshes.new('Rysy')
    mesh.from_pydata(coords,[],faces);mesh.update()
    face=bpy.data.objects.new('Tvář',mesh)
    scene.collection.objects.link(face);face.parent=head
    mesh.materials.append(skin)
    for f in mesh.polygons:f.use_smooth=True
    for s in (-1,1):
        ell(head,(s*.06,-.154,.013),(.037,.022,.012),eyes)
        ell(head,(s*.057,-.174,.013),(.013,.005,.014),iris)
        ell(head,(s*.057,-.178,.014),(.006,.002,.009),shadow)
        ell(head,(s*.057-.004,-.18,.019),(.002,.003,.003),bone)
        cord(head,[(s*.025,-.169,.012),(s*.047,-.176,.025),(s*.073,-.173,.026),(s*.098,-.152,.017)],.0046,hair)
        cord(head,[(s*.028,-.167,.009),(s*.052,-.175,.002),(s*.076,-.173,.003),(s*.098,-.152,.017)],.0037,umber)
        cord(head,[(s*.021,-.191,.046),(s*.053,-.186,.054),(s*.08,-.174,.058),(s*.114,-.142,.044)],.009,hair)
        ell(head,(s*.021,-.201,-.057),(.011,.005,.005),umber)
        cord(head,[(0,-.17,-.099),(s*.015,-.172,-.095),(s*.049,-.158,-.103)],.006,lip)
        cord(head,[(0,-.173,-.103),(s*.024,-.168,-.105),(s*.051,-.158,-.104)],.0024,shadow)
        cord(head,[(0,-.171,-.111),(s*.02,-.17,-.111),(s*.042,-.16,-.106)],.0065,lid)
        if old:
            cord(head,[(s*.091,-.154,.008),(s*.119,-.128,.004),(s*.126,-.118,-.008)],.002,umber)
            cord(head,[(s*.047,-.175,-.051),(s*.067,-.163,-.079),(s*.079,-.15,-.106)],.0039,umber)
        if female and druh!='technik':
            for j in range(7):
                x=s*(.088+j*.006)
                cord(head,[(x*.49,-.131,.194),(x,-.144,.132),(x*1.09,-.154,.086),(x*1.28,-.109,-.006-.014*j)],.0046,hair)
    if old:
        for j in range(3):
            z=.081+.014*j
            cord(head,[(-.085,-.156,z),(-.017,-.181,z-.005),(.063,-.16,z)],.002,umber)
    if druh=='zena':
        cord(head,[(.087,-.167,.074),(.073,-.177,.036),(.079,-.173,-.013),(.1,-.148,-.049)],.0035,lip)
    if druh=='hostinsky':
        for s in (-1,1):ell(head,(s*.057,-.17,-.09),(.065,.049,.024),hair,(0,.27*s,.14*s))
    if druh=='kupec':
        for s in (-1,1):
            points=[(s*.066+.051*cos(j*pi/16),-.193,.014+.044*sin(j*pi/16)) for j in range(33)]
            cord(head,points,.0046,iron)
        cord(head,[(-.018,-.193,.018),(0,-.201,.031),(.018,-.193,.018)],.004,iron)


def leisure(i):
    """Činnost mimo boj. Jednotlivé postoje spojuje časová osa v tela.js."""
    if human:
        # Práce v předklonu a prohledávání země. Chodidla zůstávají na místě.
        if i in (20,21,22,23,25):
            dip,lean,reach,elbow={
                20:(.19,.51,-.89,-.59),21:(.35,.76,-.77,-.31),
                22:(.06,.22,-.92,-1.34),23:(.11,.42,-1.19,-.25),
                25:(.08,.31,-.42,-.75)
            }[i]
            trunk.location.z-=dip
            trunk.location.y+=dip*.36
            trunk.rotation_euler=(lean,0,.12 if i in (21,23) else -.08)
            head.rotation_euler=(.26 if i==25 else .13,0,.13 if i==20 else -.12)
            for side,hip,shin,foot,arm,fore in rig:
                a=hip.location.copy()+Vector((0,dip*.36,-dip))
                v=foot.location-a
                normal=Vector((side*.29,-1,0))
                mid=a+v*.5+(normal-normal.project(v)).normalized()*math.sqrt(max(.0002,.42**2-v.length_squared*.25))
                hip.location=a;hip.rotation_euler=aim(a,mid)
                shin.location=mid;shin.rotation_euler=aim(mid,foot.location)
                arm.rotation_euler=(reach if side>0 else -.72,-side*.22,-side*.19)
                fore.rotation_euler=(elbow if side>0 else -.58,0,-side*.16)
        if i==24:
            trunk.rotation_euler.z=-.2
            head.rotation_euler=(.12,0,.24)
            rig[0][4].rotation_euler=(-.74,.53,.27)
            rig[0][5].rotation_euler=(-1.51,-.26,-.32)
        if i>=26:
            side=1 if i==26 else -1
            head.rotation_euler=(-.18,0,.76*side)
            trunk.rotation_euler.z=.24*side
    elif druh in ('vez','stroj','pavouk'):
        skull.rotation_euler=(.23 if i in (20,21,25) else -.04,0,(1 if i%2 else -1)*(.89 if i>=26 else .22))
    elif druh in ('pes','divoky','vlk','bestie','krysa','kocka','jester','zaba','medved','hydra'):
        if i in (20,21,25):
            # Čenich k zemi, pak mírně do strany. Otočení trupu kolem ramen.
            low=druh in ('krysa','zaba')
            body.rotation_euler.x=.12 if low else .34
            skull.location.z=.017 if low else -.06 if i==21 else .027
            skull.rotation_euler=(.14 if low else .49,0,.23 if i==21 else -.22)
            jaw.rotation_euler.x=.24 if i==20 else .03
        elif i>=26:
            skull.rotation_euler=(-.18,0,.68 if i==26 else -.68)
    elif druh in ('had','ryba'):
        skull.rotation_euler.z=.37 if i%2 else -.37


def render(update):
    if realtime:
        sys.path.insert(0,str(folder))
        sys.dont_write_bytecode=True
        import kostry
        if human and druh in ('tulak','zena','kupec','lecitel','mechanik','rosa','postacka','technik','hostinsky','vojak','vedec'):
            for o in list(head.children):
                x,y,z=o.location
                if (y<-.165 and -.066<z<.093) or (-.075<y<0 and abs(x)<.001 and -.03<z<.04):
                    o.hide_render=True
            rysy(head,druh,druh in ('zena','lecitel','rosa','postacka','technik'),druh in ('kupec','tulak'))
        if human:
            head.scale=(.758,)*3
            # Prošívaný lem límce a zapínání řemenu
            for sign in (-1,1):
                for i in range(6):
                    box(trunk,(sign*(.134+.003*i),-.166,.39-i*.026),(.018,.014,.006),trim,0)
                box(trunk,(sign*.105,-.206,.296),(.029,.01,.03),iron,.002)
        frames=[]
        for i in range(20):
            update(i)
            frames.append(kostry.sample(scene))
        for i in range(20,28):
            update(0)
            leisure(i)
            frames.append(kostry.sample(scene))
        update(0)
        bpy.context.view_layer.update()
        kostry.save(druh,frames,out.parent,rig if human else None)
        return
    if '--portrait' in sys.argv:
        update(0)
        scene.render.resolution_x=scene.render.resolution_y=192
        portrait_details()
        scene.cycles.samples=92
        cam.location=(0,-5,2.1)
        cam.rotation_euler=aim(cam.location,(0,0,1.622))
        cam.data.ortho_scale=.817
        root.rotation_euler.z=.33
        scene.render.filepath=str(out/'portret.png')
        bpy.ops.render.render(write_still=True)
        return
    files=[]
    hands=[]
    project=druh=='lapka'
    for direction in (0,32,90,148,180):
        root.rotation_euler.z=radians(direction)
        for i in range(20):
            update(i)
            if project:
                bpy.context.view_layer.update()
                palm=rig[1][5].matrix_world@Vector((0,-.04,-.302))
                wrist=world_to_camera_view(scene,cam,palm)
                centre=world_to_camera_view(scene,cam,trunk.matrix_world.translation)
                hands.append([round(128*wrist.x,1),round(128*(1-wrist.y),1),int(wrist.z>centre.z)])
            file=out/('%03d-%02d.png'%(direction,i))
            if not file.exists() or '--resume' not in sys.argv:
                scene.render.filepath=str(file)
                bpy.ops.render.render(write_still=True)
            files.append(str(file))
    if project:
        data=json.dumps(hands,separators=(',',':'))
        (assets/'dlane.js').write_text('// Průmět dlaně v jednotlivých pózách z nástroje fauna.py.\nwindow.PPDlane='+data+';\n')
    subprocess.run(['montage',*files,'-background','none','-tile','20x5','-geometry','+0+0','-quality','92',str(assets/('les-tvor-'+druh+'.webp'))],check=True)
if druh in 'pes divoky vlk bestie krysa kocka jester zaba medved hydra'.split():render(beast())
def biped():
    dead=druh=='chodec'
    brute=druh in ('obr','kralovna')
    ally=druh in 'tulak hlidka lecitel zena kupec mechanik rosa postacka technik hostinsky'.split()
    masked=druh in ('lapka','hlidka','stin','general')
    if not masked:
        suit=citizen({'zena':0,'tulak':1,'vedec':3,'lecitel':2,'kupec':1,'mechanik':3,'hostinsky':1,'rosa':4,'postacka':5,'technik':0}.get(druh,3))
    else:suit=coat
    wool=material({'lapka':'772a1a','vojak':'41483d','chodec':'695344','obr':'7a6a47',
                   'kralovna':'372e2c','tulak':'62462e','hlidka':'293f38','lecitel':'aaa493',
                   'general':'403832','vedec':'998b66','zena':'32504b','postacka':'675037','rosa':'563745','technik':'455353','hostinsky':'563727','kupec':'664326','mechanik':'394b55','stin':'232529'}[druh])
    for a in list(scene.objects):
        if a.type not in ('MESH','CURVE'):continue
        if a.active_material==suit:a.active_material=wool
        if a.active_material==scarf:a.active_material=red if not ally else cloth
        if not ally and a.active_material==glass:a.active_material=eye
        if a.parent==head and (brute or dead):a.hide_render=True
        if a.parent==trunk and (brute or dead or druh=='lapka') and a.location.y>.18:a.hide_render=True
        if a.parent in (rig[0][1],rig[1][1]) and a.type=='MESH' and a.active_material==cloth:
            a.active_material=hide
    head.scale=(.862,)*3
    if dead or brute:
        tissue=material('928362' if dead else '877046' if druh=='obr' else '685340')
        ell(head,(0,-.013,0),(.183,.183,.212),tissue)
        ell(head,(0,-.122,-.096),(.142,.116,.107),tissue)
        ell(head,(0,-.219,-.111),(.113,.041,.067),shadow)
        for j in range(-2,3):segment(head,(j*.035,-.258,-.079),(j*.039,-.262,-.14),.015,bone,.31)
        for s in (-1,1):
            ell(head,(s*.081,-.166,.021),(.063,.043,.071),shadow)
            ell(head,(s*.077,-.203,.024),(.032,.026,.032),eye if dead else algae)
            ell(head,(s*.082,-.141,.088),(.112,.067,.041),tissue,(0,-s*.32,.02))
            for j in range(3):ell(trunk,(s*(.164-.019*j),-.156,.48-.098*j),(.063,.059,.042),blood)
            if brute:
                ell(trunk,(s*.24,-.062,.492),(.162,.21,.182),tissue)
                for j in range(4):
                    segment(trunk,(s*.27,.04+j*.067,.532-j*.068),(s*(.57+.042*sin(j)),.16+.121*j,.99-.083*j),.125,bone,.02)
                if druh=='kralovna':
                    for j in range(3):
                        segment(head,(s*.105,.036,.097),(s*(.22+.114*j),.16+j*.05,.62-.06*j),.132,iron,.015)
        for s,hip,shin,foot,arm,fore in rig:
            if brute:
                ell(arm,(s*.061,0,-.16),(.155,.168,.251),tissue)
                ell(fore,(0,-.01,-.169),(.135,.142,.25),tissue)
                for j in (-1,0,1):segment(fore,(j*.074,-.068,-.32),(j*.091,-.186,-.59),.045,bone,.036)
            else:
                ell(fore,(0,-.012,-.309),(.092,.096,.142),tissue)
                for j in range(2):cone(fore,(0,0,-.08-.063*j),.053,.118,.116,blood if j==0 else tissue)
        trunk.scale=(1.34,1.27,1) if brute else (.9,1,1)
        if brute:head.scale=(1,1,1)
    if druh in ('vojak','lapka','stin','hlidka','mechanik'):
        plate=rust if druh=='lapka' else iron
        for s,hip,shin,foot,arm,fore in rig:
            ell(arm,(s*.048,.0,-.018),(.153,.186,.121),plate)
            if druh=='lapka':
                for j in (-1,0,1):
                    segment(arm,(s*.097,.074*j,0),(s*.261,.159*j,.191),.066,bone,.03)
            for z in (.206,.31,.414):
                box(trunk,(s*.113,-.193,z),(.205,.073,.098),plate,.022,(.13,.14*s,.08*s))
            cone(hip,(0,0,-.26),.072,.128,.129,plate)
        if druh=='vojak':
            box(head,(0,-.21,.025),(.325,.084,.106),black,.036)
            box(head,(0,-.25,.025),(.286,.029,.026),eye)
        if druh=='mechanik':
            for j in range(3):
                cone(trunk,((j-1)*.142,.232,.358),.488,.074,.074,rust)
                cone(trunk,((j-1)*.142,.232,.574),.058,.078,.078,steel)
    if druh=='general':
        cone(head,(0,0,.214),.247,.24,.192,iron)
        box(head,(0,-.191,.12),(.362,.205,.048),gold,.02)
        cone(trunk,(0,.021,-.233),.469,.348,.209,rust,.73)
        box(trunk,(0,.193,.011),(.544,.228,.864),red,.062,(.18,0,0))
        for s,hip,shin,foot,arm,fore in rig:
            ell(arm,(s*.08,0,-.036),(.202,.204,.163),gold)
            for j in range(3):
                box(trunk,(s*.116,-.206,.31+.094*j),(.222,.12,.099),iron)
                box(trunk,(s*.116,-.265,.291+.094*j),(.211,.023,.025),gold)
            cone(fore,(0,0,-.184),.267,.087,.134,steel)
    if druh=='vedec':
        for s in (-1,1):
            box(head,(s*.102,-.184,.038),(.186,.107,.099),black,.017)
            box(head,(s*.102,-.236,.042),(.14,.038,.057),algae,.011)
            cone(trunk,(s*.126,.189,.34),.66,.102,.102,iron)
            for j in range(4):cone(trunk,(s*.126,.189,.21+.085*j),.045,.109,.109,algae)
        cone(trunk,(0,0,-.214),.55,.314,.204,wool,.85)
        cord(trunk,[(.13,.221,.61),(.33,.096,.71),(.19,-.231,.746),(.0,-.26,.747)],.037,black)
    if druh=='hostinsky':
        # Záplaty na obnošené zástěře, rukávy s pruhy a kožený pásek.
        box(trunk,(0,-.213,.094),(.398,.058,.673),bone,.026)
        for s,hip,shin,foot,arm,fore in rig:
            cord(trunk,[(s*.15,-.103,.54),(s*.126,-.25,.36),(s*.126,-.233,.102)],.023,bark)
            for j in range(3):cone(arm,(0,0,-.12-.073*j),.051,.105,.106,bone)
        box(trunk,(0,-.25,-.056),(.221,.031,.119),trim)
        box(trunk,(0,-.262,.043),(.432,.02,.068),bark)
    if druh=='technik':
        for s in (-1,1):
            ell(head,(s*.201,-.047,.062),(.065,.124,.127),iron)
            ell(head,(s*.078,-.19,.052),(.087,.043,.081),rust)
            ell(head,(s*.078,-.223,.052),(.066,.035,.063),black)
            ell(head,(s*.071,-.247,.059),(.053,.023,.041),glass)
        box(trunk,(0,.226,.283),(.44,.239,.446),iron,.042)
        for j in range(5):box(trunk,(0,.345,.248+j*.052),(.311,.02,.021),black)
        for s,hip,shin,foot,arm,fore in rig:
            for j in range(2):cone(arm,(0,0,-.12-.059*j),.035,.112,.112,gold)
    if druh=='postacka':
        cone(head,(0,0,.199),.163,.226,.197,cloth)
        ell(head,(0,-.176,.118),(.195,.16,.022),bark,(.167,0,0))
        box(head,(0,-.224,.181),(.081,.022,.066),gold)
        box(trunk,(.261,-.121,.036),(.242,.185,.308),trim,.041)
        cord(trunk,[(-.144,-.117,.56),(-.082,-.236,.42),(.21,-.217,.124)],.045,bag)
    if druh=='rosa':
        for j in range(9):ell(trunk,(.163*sin(j*.39-1.6),-.21,.47-.12*sin(j*pi/8)),(.027,.027,.039),red if j%2 else gold)
    if druh in ('tulak','zena','kupec','lecitel'):
        pack=material('473327')
        h=.61 if druh=='kupec' else .411
        box(trunk,(0,.24,.31),(.409,.216,h),pack,.041)
        box(trunk,(0,.31,.265),(.321,.161,.212),trim if druh!='lecitel' else wool,.037)
        for x in (-.123,.123):box(trunk,(x,.347,.31),(.047,.031,h),hide)
        if druh=='lecitel':
            for w,h in [(.15,.049),(.049,.15)]:box(trunk,(0,.405,.261),(w,.022,h),red)
        else:
            cone(trunk,(0,.254,.32+h*.5),.509,.091,.092,cloth,1,(0,pi/2,0))
            for x in (-.15,.15):cone(trunk,(x,.254,.32+h*.5),.051,.095,.095,trim,1,(0,pi/2,0))
    def update(i):
        run,t,atk,lift=rhythm(i)
        pose(13 if i==17 else 0 if i>17 else i)
        if dead or brute:
            trunk.rotation_euler.x+=.39 if dead else .31
            trunk.rotation_euler.y+=.141*cos(t)+.07
            head.rotation_euler.x-=.22
            for s,hip,shin,foot,arm,fore in rig:
                arm.rotation_euler=(-.89+.31*sin(t)*s-.54*atk if dead else -.36+.55*sin(t)*s-.92*atk,-s*(.26 if dead else .48),s*.13)
                fore.rotation_euler=(-.56-.34*s*cos(t)+.31*atk,0,0)
        elif run:
            trunk.rotation_euler.y+=.05*sin(t)
            trunk.rotation_euler.x+=.09
            for s,hip,shin,foot,arm,fore in rig:
                fore.rotation_euler.x-=.29
        if i==17:
            trunk.rotation_euler.x-=.26
            trunk.rotation_euler.z=-.42
            head.rotation_euler.x-=.27
        if i>=18:
            trunk.location.z+=lift*.52
            head.rotation_euler.z=.72 if i==19 else -.19
            trunk.rotation_euler.z=.19 if i==19 else -.043
            rig[1][4].rotation_euler.x-=.36 if i==19 else .04
            rig[1][5].rotation_euler.x-=.81 if i==19 else .139
    return update
if human:render(biped())
def crawler():
    spider=druh=='pavouk'
    turret=druh=='vez'
    if spider:
        ell(body,(0,.29,.097),(.448,.519,.374),cloth)
        ell(body,(0,-.243,.056),(.356,.417,.289),hide)
        for j in range(3):ell(body,(0,.317+j*.107,.45-.024*j),(.203-.051*j,.063,.043),red)
        for s in (-1,1):
            segment(skull,(s*.133,-.48,.02),(s*.117,-.78,-.19),.084,bone,.043)
            for j in range(3):ell(skull,(s*(.057+.09*j),-.637+.046*j,.121),(.051,.048,.049),eye)
    else:
        cone(body,(0,0,.03),.278,.405,.451,iron)
        cone(body,(0,0,.117),.055,.467,.467,gold)
        box(skull,(0,0,.377),(.78,.742,.51),iron,.091)
        box(skull,(0,.051,.568),(.819,.751,.223),rust if turret else steel,.073)
        box(skull,(0,-.382,.387),(.591,.091,.171),black,.041)
        box(skull,(0,-.436,.401),(.292,.055,.077),eye)
        for s in (-1,1):
            box(skull,(s*.445,.01,.309),(.19,.618,.309),rust,.065)
            for j in range(3):
                box(skull,(s*.544,-.118+.127*j,.311),(.042,.057,.206),black)
            cone(skull,(s*.241,.229,.827),.484,.043,.023,iron)
            ell(skull,(s*.241,.229,1.065),(.042,.042,.049),eye)
        if turret:
            cone(body,(0,0,-.28),.44,.409,.279,black)
            cone(body,(0,0,-.501),.19,.659,.471,rust)
    if not turret:
        for s in (-1,1):
            for j in range(4 if spider else 2):
                leg=limb(range(4),[.076,.069,.055,.004] if spider else [.139,.145,.093,.069],[hide,iron,bark] if spider else [steel,rust,iron])
                if not spider:
                    box(leg[-1],(0,-.035,-.04),(.218,.279,.152),black,.042)
                    box(leg[1],(s*.134,0,-.016),(.052,.13,.081),glass)
                legs.append((s,j,leg))
    def update(i):
        run,t,atk,lift=rhythm(i)
        z=.45 if spider else .64
        body.location=(0,-.12*atk,z+lift+.043*sin(2*t))
        skull.rotation_euler=(.19*atk,0,.31*sin(t) if run else -.41 if i==18 else .52 if i==19 else 0)
        skull.location.y=-.19*atk
        for s,j,leg in legs:
            y=(j-1.5)*.49 if spider else (j-.5)*.85
            q=t+pi*((j+(s<0))%2)
            step=max(0,-sin(q)) if run else 0
            k=1-.29*y*y
            bend(leg,[(s*.234,y*.43,body.location.z),(s*.57*k,y*.72,z+.38+.096*step),(s*.89*k,y-.121*cos(q)*run,z*.94+.12*step),(s*1.04*k,y*1.22-.26*cos(q)*run,.037+.221*step)])
    return update
def winged():
    bat=druh=='netopyr'
    wings=[]
    plum=material('31242b' if bat else '1c2226',.18)
    edge=material('613333' if bat else '495563',.22)
    ell(body,(0,.01,0),(.163,.308,.162),plum)
    ell(skull,(0,-.26,.108),(.124,.161,.14),plum)
    segment(skull,(0,-.33,.092),(0,-.68 if not bat else -.48,.051),.082,hide,.044)
    for s in [-1,1]:
        ell(skull,(s*.095,-.342,.146),(.033,.039,.036),eye if bat else gold)
        if bat:segment(skull,(s*.069,-.229,.136),(s*.126,-.192,.389),.084,edge,.035)
        wing=node('Křídlo',body)
        wing.location=(s*.104,-.053,0)
        wing2=node('Letky',wing)
        wing2.location=(s*.487,-.112,0)
        wings.append((s,wing,wing2))
        ell(wing,(s*.215,-.029,.025),(.314,.226,.069),plum,(0,0,-.163*s))
        for j in range(9):
            segment(wing2,(s*.003,.014+j*.029,0),(s*(.671-.052*j),-.132+.081*j,.007),.091,edge if j%2 else plum,.079 if bat else .31)
        for j in range(3):
            segment(body,(s*.032,.17,.04),(s*(.113-.044*j),.65,.083),.079,plum,.64)
    def update(i):
        run,t,atk,lift=rhythm(i)
        body.location=(0,-.233*atk,.95-.101*cos(t*2)+lift-.23*atk)
        body.rotation_euler.x=.29*atk
        skull.rotation_euler.z=.52 if i==19 else 0
        for s,w,w2 in wings:
            w.rotation_euler.y=s*(.675*cos(t*2) if run else -.22-.59*atk)
            w2.rotation_euler.y=s*(.51*cos(t*2-1.47) if run else .33)
    return update
def serpent():
    joints=[]
    for j in range(20):
        size=.137-.004*j
        joints.append(ell(root,(0,0,0),(size,size,size),bag if j%3 else cloth))
    links=[cone(root,(0,0,0),1,.133-.004*j,.137-.004*j,bag if j%3 else cloth) for j in range(19)]
    ell(skull,(0,0,0),(.174,.232,.111),coat)
    ell(jaw,(0,-.114,0),(.122,.129,.054),blood)
    for s in [-1,1]:
        ell(skull,(s*.119,-.121,.05),(.039,.039,.043),eye)
        segment(skull,(s*.053,-.149,-.021),(s*.071,-.214,-.178),.027,bone,.036)
    def update(i):
        run,t,atk,lift=rhythm(i)
        skull.location=(.109*sin(t),-.612-.29*atk,.569+.045*cos(t)+lift)
        skull.rotation_euler=(.31*atk,0,.311*sin(t))
        jaw.location=(0,-.028,-.132)
        jaw.rotation_euler.x=.67*atk
        for j,a in enumerate(joints):
            k=min(1,j/6)
            a.location=(.31*sin(t-.456*j)*k+skull.location.x*(1-k),-.56+.082*j-.29*atk*(1-k),.103+(skull.location.z-.153)*(1-k)**1.39)
        for o,a,b in zip(links,joints,joints[1:]):
            o.location=(a.location+b.location)*.5
            o.rotation_euler=aim(a.location,b.location)
            o.scale.z=(a.location-b.location).length
    return update
if druh in ('vez','stroj','pavouk'):render(crawler())
if druh in ('vran','netopyr'):render(winged())
if druh=='had':render(serpent())
def drone():
    ell(body,(0,0,.056),(.421,.462,.302),iron)
    ell(body,(0,0,.178),(.398,.41,.224),steel)
    box(body,(0,-.389,.006),(.38,.132,.209),black,.038)
    ell(body,(0,-.448,.006),(.108,.077,.102),eye)
    propellers=[]
    for s in (-1,1):
        for d in (-1,1):
            segment(body,(s*.227,d*.207,.11),(s*.672,d*.531,.115),.093,iron,.71)
            cone(body,(s*.662,d*.526,.103),.239,.118,.141,rust)
            cone(body,(s*.662,d*.526,-.025),.067,.095,.102,glass)
            rotor=node('Lopatky',body)
            rotor.location=(s*.662,d*.526,.267)
            propellers.append((rotor,s*d))
            box(rotor,(0,0,0),(.101,.845,.026),black)
            for k in (-1,1):box(rotor,(0,k*.363,.002),(.115,.065,.028),gold)
        segment(body,(s*.21,.19,.172),(s*.31,.22,.71),.029,iron,.4)
        ell(body,(s*.31,.22,.71),(.043,.043,.045),eye)
        box(body,(s*.213,-.021,-.207),(.143,.338,.191),rust)
    def update(i):
        run,t,atk,lift=rhythm(i)
        body.location=(0,-atk*.187,.845+.072*cos(t*2)+lift)
        body.rotation_euler=(.1*sin(t)+.23*atk,.164*cos(t),.11*sin(t*2))
        for rotor,side in propellers:rotor.rotation_euler.z=(t*2 if realtime and run else i*1.204)*side
    return update
def fish():
    # Ohebná páteř s vlnou postupující od hlavy k ocasní ploutvi.
    fins=material('99583c');scales=material('496760')
    ell(skull,(0,0,0),(.277,.337,.266),scales)
    ell(jaw,(0,-.055,0),(.227,.266,.096),bone)
    for s in (-1,1):
        ell(skull,(.186*s,-.202,.103),(.075,.067,.077),eye)
        ell(skull,(.205*s,-.238,.11),(.044,.045,.045),black)
        ell(skull,(.231*s,.114,.008),(.066,.123,.193),steel)
        for k in range(3):
            segment(skull,(.13*s,-.252+.04*k,-.05),(.143*s,-.276+.04*k,-.2),.034,bone,.04)
    spine=[]
    for j in range(8):
        joint=node('Šupiny',spine[-1] if spine else body)
        joint.location=(0,.157,0) if j else (0,-.29,0)
        k=1-.111*j
        ell(joint,(0,0,0),(.293*k,.28*k+.05,.361*k),scales if j%2 else iron)
        if j<5:
            segment(joint,(0,0,.21*k),(0,.14,.56*k),.088,fins,.031)
        if j==1:
            for s in (-1,1):ell(joint,(.273*s,.137,-.111),(.078,.262,.111),fins,(.17,s*.27,-s*.83))
        spine.append(joint)
    for s in (-1,1):ell(joint,(0,.158,s*.137),(.054,.281,.119),fins,(s*.765,0,0))
    def update(i):
        run,t,atk,lift=rhythm(i)
        body.location=(0,-.21*atk,.49+.09*sin(2*t)+lift)
        body.rotation_euler.x=.14*cos(t)+.21*atk
        skull.location=(0,-.584,.04)
        skull.rotation_euler.z=.146*sin(t)
        jaw.location=(0,-.026,-.148)
        jaw.rotation_euler.x=.24+.39*atk+.09*cos(t*2)
        for j,a in enumerate(spine):a.rotation_euler.z=(.115+.014*j)*sin(t-j*.79)
    return update
if druh=='ryba':render(fish())
def worm():
    rings=[]
    for j in range(10):
        ring=node('Krunýř',root)
        w=.431-.016*j
        cone(ring,(0,0,0),.246,w,w*.94,hide if j%2 else coat)
        cone(ring,(0,0,.09),.062,w*1.02,w*.99,rust)
        for k in range(8):
            x,y=w*sin(k*pi/4),w*cos(k*pi/4)
            segment(ring,(x,y,0),(x*1.43,y*1.43,-.071),.078,bone,.023)
        rings.append(ring)
    cone(rings[-1],(0,0,.14),.09,.292,.289,blood)
    cone(rings[-1],(0,0,.181),.033,.209,.213,black)
    for k in range(21):
        x,y=sin(k*pi*2/21),cos(k*pi*2/21)
        segment(rings[-1],(x*.266,y*.266,.141),(x*.192,y*.192,.298+.097*cos(k*8)),.048,bone,.01)
    def update(i):
        run,t,atk,lift=rhythm(i)
        for j,o in enumerate(rings):
            k=j/9
            a=k**3*(1.71+atk*.37)
            o.location=(.19*sin(t*2-k*3)*k,.34-.916*k**3-.33*k*atk,k*1.56-.256*k**3+k*lift+.11)
            o.rotation_euler=(a,.21*sin(t*2-k*3),0)
    return update
if druh=='dron':render(drone())
if druh=='cerv':render(worm())
