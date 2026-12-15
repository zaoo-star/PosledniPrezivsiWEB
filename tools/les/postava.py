"""Vykreslení vrstev postavy. blender -b -t 5 -P postava.py -- /tmp/kroky"""
import bpy
import sys
import math
from math import sin, cos, pi, radians
from mathutils import Vector
from pathlib import Path
import subprocess

out=Path(sys.argv[sys.argv.index('--')+1])
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=False
scene.cycles.max_bounces=2
scene.cycles.use_adaptive_sampling=False
scene.render.use_persistent_data=True
scene.render.resolution_x=160
scene.render.resolution_y=192
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new("Obloha")
scene.world.color=(.42,.43,.48)
def material(code,metal=0,rough=.7):
    m=bpy.data.materials.new(name=code)
    m.use_nodes=True
    n=m.node_tree.nodes
    p=n.get("Principled BSDF")
    rgb=[(int(code[i:i+2],16)/255)**2.2 for i in [0,2,4]]
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    t=n.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value=19
    t.inputs['Detail'].default_value=3
    r=n.new('ShaderNodeValToRGB')
    for i,k in enumerate([.34,1.52]):
        e=r.color_ramp.elements[i]
        e.position=.34+.32*i
        e.color=(*[x*k for x in rgb],1)
    m.node_tree.links.new(t.outputs['Fac'],r.inputs[0])
    m.node_tree.links.new(r.outputs[0],p.inputs['Base Color'])
    return m

coat=material('58472e')
trim=material('97734b')
cloth=material('39352c')
bark=material('452b20')
bag=material('81603b')
shadow=material('170f0b')
iron=material('5e5b54',.65,.4)
gold=material('c79348',.65,.37)
scarf=material('ed6712')
red=material('a3340d')
glass=material('59cbd3',.25,.18)
black=material('211e1a')
glass.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.03,.22,.26,1)
glass.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.3

def node(name,parent=None):
    a=bpy.data.objects.new(name,None)
    scene.collection.objects.link(a)
    a.parent=parent
    return a
def obj(parent,loc,mat,rot=(0,0,0)):
    a=bpy.context.object
    a.parent=parent
    a.location=loc
    a.rotation_euler=rot
    a.data.materials.append(mat)
    return a
realtime='--kostry' in sys.argv
def ell(p,xyz,scale,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12 if realtime else 16,ring_count=7 if realtime else 10)
    a=obj(p,xyz,m,rot)
    a.scale=scale
    for f in a.data.polygons:f.use_smooth=True
    return a
def box(p,xyz,scale,m,rad=.012,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    a=obj(p,xyz,m,rot)
    for v in a.data.vertices:
        for i in range(3):v.co[i]*=scale[i]
    if rad:
        b=a.modifiers.new('Hrany','BEVEL');b.width=rad;b.segments=1 if realtime else 2
    return a
def cone(p,xyz,h,r1,r2,m,k=1,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=10 if realtime else 18,radius1=r1,radius2=r2,depth=h)
    a=obj(p,xyz,m,rot)
    a.scale.y=k
    return a
def cord(p,points,r,m):
    cu=bpy.data.curves.new('Šev','CURVE')
    cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=0 if realtime else 1
    sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
    for pt,xyz in zip(sp.points,points):pt.co=(*xyz,1)
    a=bpy.data.objects.new('Šev',cu)
    scene.collection.objects.link(a);a.parent=p;a.data.materials.append(m)
    return a

# Stejná síť pro herní pohled i detail výbavy. Menší počet průřezů šetří paměť telefonu.
def rysy(head,druh,female,old=False):
    bone=material('efd3ba')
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
    skin=pigment(complexion.get(druh,'c18c69'));umber=pigment('78452f')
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
    for j in range((len(levels)-1)*3):
        a,b=levels[j//3:j//3+2]
        z,w,front,back=[u+(v-u)*(j%3)/3 for u,v in zip(a,b)]
        for k in range(44):
            t=2*pi*k/44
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
                a=(j-1)*44+k;b=(j-1)*44+(k+1)%44
                faces.append((a,b,b+44,a+44))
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

root=node('Poutník')
trunk=node('Trup',root)
head=node('Kapuce',trunk)
head.location=(0,-.055,.775)
# Vrstvy kabátu, popruhy a brašny
cone(trunk,(0,0,.26),.56,.172,.25,coat,.67)
ell(trunk,(0,0,.47),(.255,.156,.168),coat)
cone(trunk,(0,0,-.092),.306,.27,.189,coat,.80)
cone(trunk,(0,0,-.23),.022,.27,.267,bark,.80)
cone(trunk,(0,0,.067),.084,.206,.203,bark,.83)
box(trunk,(0,-.175,.07),(.09,.023,.052),gold)
box(trunk,(0,-.186,.071),(.062,.014,.028),iron)
cord(trunk,[(0,-.222,-.237),(0,-.169,.08),(0,-.161,.49)],.009,shadow)
for z in [.18,.29,.4]:box(trunk,(0,-.156,z),(.031,.024,.021),gold)
for sign in [-1,1]:
    def X(x):return x*sign
    box(trunk,(X(.193),-.065,.031),(.093,.115,.126),bag,.018)
    box(trunk,(X(.197),-.128,.05),(.086,.024,.049),bark)
    box(trunk,(X(.197),-.144,.047),(.02,.01,.02),gold)
    cord(trunk,[(X(.20),.153,.11),(X(.166),.104,.53),(X(.169),0,.578),(X(.149),-.138,.49),(X(.127),-.13,.208),(X(.17),-.094,.10)],.029,bark)
    box(trunk,(X(.146),-.169,.426),(.058,.024,.056),gold)
    box(trunk,(X(.146),-.183,.426),(.046,.016,.027),cloth)
    box(trunk,(X(.105),-.165,.28),(.124,.06,.107),bag,.016)
    box(trunk,(X(.105),-.193,.31),(.133,.026,.046),trim)
box(trunk,(0,.218,.323),(.383,.233,.493),bark,.053)
box(trunk,(0,.297,.337),(.351,.16,.427),bag,.03)
box(trunk,(0,.343,.464),(.365,.112,.155),trim,.026)
box(trunk,(0,.382,.246),(.30,.071,.165),coat,.029)
for sign in [-1,1]:
    box(trunk,(sign*.101,.413,.357),(.036,.024,.32),bark)
    box(trunk,(sign*.101,.423,.389),(.05,.022,.04),gold)
    box(trunk,(sign*.192,.24,.286),(.079,.154,.219),cloth,.025)
    box(trunk,(sign*.192,.24,.375),(.086,.156,.069),bag)
cone(trunk,(0,.245,.557),.38,.078,.078,cloth,1,(0,pi/2,0))
for s in [-.12,.12]:cone(trunk,(s,.245,.557),.026,.082,.082,bark,1,(0,pi/2,0))
# Límec a šála
for i in range(3):
    ell(trunk,(0,-.015,.572+i*.034),(.248-i*.018,.219-i*.014,.068),scarf if i!=1 else red,(.14,(-1)**i*.14,0))
tail=node('Šála',trunk)
tail.location=(-.142,.1,.602)
for i in range(4):
    box(tail,(-.04*i,.091*i,-.063*i),(.11,.145,.045),scarf if i!=3 else red,.017,(-.64,.15,.4))
# Tmavá rouška a mosazné brýle
ell(head,(0,.041,.013),(.18,.193,.206),coat)
cone(head,(0,.03,.107),.20,.174,.059,coat,1,(.36,0,0))
ell(head,(0,-.075,.012),(.16,.131,.177),trim)
ell(head,(0,-.096,-.007),(.146,.13,.159),black)
for sign in [-1,1]:
    for j,m in enumerate([shadow,gold,glass]):
        ell(head,(sign*.067,-.201-j*.012,.025),(.067-.012*j,.031,.062-.011*j),m)
    ell(head,(sign*.086,-.191,-.081),(.047,.054,.047),iron)
    ell(head,(sign*.09,-.218,-.081),(.034,.033,.036),shadow)
ell(head,(0,-.221,-.067),(.067,.038,.06),cloth)
for i in range(3):box(head,(0,-.256,-.087+i*.017),(.052,.009,.007),iron)
rig=[]
for side in [-1,1]:
    hip=node('Kyčel',root);shin=node('Koleno',root);boot=node('Kotník',root)
    arm=node('Rameno',trunk);wrist=node('Loket',arm)
    rig.append((side,hip,shin,boot,arm,wrist))
    ell(hip,(0,0,-.21),(.123,.127,.27),cloth)
    box(hip,(side*.098,.01,-.202),(.068,.162,.178),coat,.016)
    box(hip,(side*.113,.01,-.16),(.055,.175,.064),trim)
    cone(hip,(0,0,-.343),.044,.112,.118,bark)
    ell(shin,(0,0,-.138),(.11,.102,.22),cloth)
    ell(shin,(0,-.073,-.015),(.105,.078,.117),bark)
    ell(shin,(0,-.121,-.015),(.078,.05,.083),iron)
    cone(shin,(0,0,-.284),.276,.082,.101,bark)
    for j in range(3):
        cone(shin,(0,0,-.161-j*.092),.03,.109-j*.006,.109-j*.006,trim if j==0 else black)
    box(boot,(0,-.058,-.043),(.183,.301,.141),bark,.045)
    box(boot,(0,-.053,-.103),(.192,.32,.052),shadow,.018)
    box(boot,(0,-.157,-.044),(.184,.123,.114),cloth,.035)
    arm.location=(side*.247,0,.486)
    ell(arm,(0,0,-.116),(.109,.13,.217),coat)
    ell(arm,(side*.022,0,-.003),(.112,.147,.105),bark)
    ell(arm,(side*.051,0,.002),(.092,.149,.079),iron)
    for j in range(3):ell(arm,(side*.131,-.065+j*.062,.031),(.014,.017,.017),gold)
    cone(arm,(0,0,-.21),.056,.103,.119,bag)
    wrist.location=(0,0,-.337)
    ell(wrist,(0,0,-.084),(.094,.112,.19),coat)
    cone(wrist,(0,0,-.17),.16,.077,.101,bark)
    for j in [-.226,-.107]:cone(wrist,(0,0,j),.029,.095,.095,trim)
    ell(wrist,(0,-.012,-.303),(.08,.084,.109),black)
    ell(wrist,(-side*.053,-.065,-.284),(.039,.048,.066),bark)
def aim(a,b):return (Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler()
def pose(i):
    # Dvanáct fází dvojkroku, po nich následuje bojový postoj a tři fáze výpadu.
    moving=0<i<=12
    t=(i-1)*pi/6 if moving else 0
    attack=[0,.29,1,.65][i-13] if i>=13 else 0
    guard=i>=13
    z=.954-.062*cos(t)**2 if moving else .91 if guard else .959
    if moving and realtime:z=.954-.042*cos(t)**2
    trunk.location=(.033*sin(t-.21) if moving else 0,-.024-attack*.051,z)
    trunk.rotation_euler=(.135 if moving else .086+attack*.137,.034*sin(t),.145*cos(t-.15) if moving else .36*attack)
    head.rotation_euler=(-.09,0,-trunk.rotation_euler.z*.66)
    tail.rotation_euler=(.13+.25*sin(2*t-.56) if moving else -.19,.22,.19+.26*cos(t))
    for side,hip,shin,boot,arm,wrist in rig:
        q=t+(0 if side>0 else pi)
        swing=max(0,-sin(q)) if moving else 0
        y=-.38*cos(q) if moving else (.135 if guard else .044)*side
        if realtime and moving:
            # Zatížené chodidlo se proti pohybu pánve vrací rovnoměrně.
            # Volná noha přechází do dalšího došlapu plynulým obloukem.
            phase=(q/pi)%2
            y=.35*(2*phase-1) if phase<=1 else .35*cos((phase-1)*pi)
            swing*=.68
        a=Vector((.12*side,0,z))
        b=Vector(((.134 if moving else .175)*side,y,.132+.169*swing))
        v=b-a
        normal=Vector((0,-1,0))
        normal=(normal-normal.project(v)).normalized()
        knee=(a+b)*.5+normal*math.sqrt(max(.0002,.42**2-v.length_squared*.25))
        hip.location=a;hip.rotation_euler=aim(a,knee)
        shin.location=knee;shin.rotation_euler=aim(knee,b)
        boot.location=b;boot.rotation_euler=(swing*.35,0,side*.11)
        if realtime and moving:
            boot.rotation_euler.x=.34*swing-.12*cos(q)
        arm.rotation_euler=(.54*cos(q-.19) if moving else (-.34 if guard else .065),-side*.14,0)
        wrist.rotation_euler=(-.41+.16*cos(q) if moving else (-1.48 if guard else -.24),0,side*.075)
        if side==1 and guard:
            arm.rotation_euler.x-=1.09*attack
            wrist.rotation_euler.x+=attack*1.36
def light(pos,power,size,col):
    bpy.ops.object.light_add(type='AREA',location=pos)
    a=bpy.context.object;a.data.energy=power;a.data.shape='DISK';a.data.size=size;a.data.color=col
    a.rotation_euler=aim(pos,(0,0,1))
light((-3,-3.5,5),510,3.8,(1,.82,.59))
light((2,-2.5,2.7),150,3.2,(.66,.8,1))
light((-.75,2.4,3.1),410,2.2,(1,.67,.34))
bpy.ops.object.camera_add(location=(0,-9,4.35))
cam=bpy.context.object;cam.rotation_euler=aim(cam.location,(0,0,1.01))
cam.data.type='ORTHO';cam.data.ortho_scale=2.49;scene.camera=cam
def citizen(style):
    # Vlastní podoby obyvatel na kostře poutníka. Zrcadlíme jen tři boční směry.
    jacket,hair,collar,skin=[
        ('1b787b','49251b','e9b547','eaab73'),
        ('884121','d5b894','394d47','cc8757'),
        ('d7d2b7','49352b','b72322','ecaa80'),
        ('535f2e','322019','252f39','bb7858'),
        ('692b52','1d1b1a','bd5741','edb692'),
        ('325079','bd632b','efd9a4','edb17b')
    ][style]
    face=material(skin)
    locks=material(hair)
    suit=material(jacket)
    neck=material(collar)
    for a in list(scene.objects):
        if a.parent==head or a.parent==tail or (a.parent==trunk and a.location.y>.18):
            a.hide_render=True
        if a.type=='MESH' and a.active_material in [coat,scarf,red]:
            a.active_material=suit if a.active_material==coat else neck
    ell(head,(0,-.035,.007),(.154,.151,.199),face)
    ell(head,(0,-.186,-.014),(.029,.033,.039),face)
    ell(head,(0,.032,.066),(.168,.164,.171),locks)
    ell(head,(0,-.026,.144),(.164,.169,.103),locks,(.15,0,0))
    for sign in [-1,1]:
        ell(head,(sign*.065,-.17,.019),(.024,.017,.018),shadow)
        ell(head,(sign*.065,-.17,.056),(.048,.011,.012),locks)
        ell(head,(sign*.146,-.015,0),(.026,.039,.045),face)
    if style in [0,2,4,5]:
        trunk.scale.x=.9
        for sign in [-1,1]:
            ell(head,(sign*.138,0,-.014),(.048,.125,.186),locks)
        if style in [0,5]:
            ell(head,(0,.18,.121),(.111,.118,.115),locks)
        if style==4:
            ell(head,(0,.039,.093),(.221,.205,.211),suit)
            cone(head,(0,0,.109),.041,.217,.22,neck)
            for s in [-1,1]:ell(head,(s*.164,-.062,-.074),(.04,.04,.05),gold)
            cone(trunk,(0,0,-.258),.335,.33,.204,suit,.8)
        if style==2:
            cone(head,(0,.002,.215),.124,.176,.198,suit)
            for w,h in [(.09,.022),(.022,.09)]:box(head,(0,-.191,.22),(w,.014,h),neck)
    else:
        ell(head,(0,-.091,-.117),(.143,.119,.122),locks)
        for s in [-1,1]:ell(head,(s*.061,-.175,-.06),(.081,.042,.032),locks,(0,s*.27,0))
        if style==1:
            cone(head,(0,.002,.139),.027,.294,.29,bark)
            cone(head,(0,.014,.219),.167,.183,.143,bark)
            cone(head,(0,.014,.169),.046,.186,.181,trim)
        else:
            ell(head,(0,.012,.123),(.195,.206,.173),suit)
            cone(head,(0,0,.086),.038,.216,.204,iron)
    return suit

def render_rows(out,style=None):
    if style is not None:
        citizen(style)
        scene.render.resolution_x=100
        scene.render.resolution_y=120
        scene.cycles.samples=16
    angles=[0,30,90,150,180,210,270,330]
    frames=[]
    for row,degrees in enumerate(angles if style is None else angles[:5]):
        root.rotation_euler.z=radians(degrees)
        for f in range(17 if style is None else 13):
            if '--test' in sys.argv and (row not in [0,2,3,4] or f not in [0,1,4,15]):continue
            name=str(out/f'{row}-{f:02d}.png')
            frames.append(name)
            pose(f)
            scene.render.filepath=name
            bpy.ops.render.render(write_still=True)
    return frames

# blender -b -t 5 -P postava.py -- /tmp/obcane --mesto
town='--mesto' in sys.argv
path=Path(__file__).resolve().parents[2]/'hra'/'rez'
if town:
    frames=[]
    for style in range(6):
        folder=out/str(style)
        if not (folder/'4-12.png').exists():
            subprocess.run([bpy.app.binary_path,'-b','-t','5','-P',__file__,'--',str(folder),'--obcan',str(style)],check=True)
        frames.extend(str(folder/f'{row}-{f:02d}.png') for row in range(5) for f in range(13))
    subprocess.run(['montage',*frames,'-background','none','-tile','13x30','-geometry','+0+0','-quality','91',str(path/'les-obcane.webp')],check=True)
elif '--obcan' in sys.argv:
    render_rows(out,int(sys.argv[-1]))
elif "--satna" not in sys.argv:
    frames=render_rows(out)
    if '--test' not in sys.argv:
        subprocess.run(['montage',*frames,'-background','none','-tile','17x8','-geometry','+0+0','-quality','92',str(path/'les-poutnik.webp')],check=True)
