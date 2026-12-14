"""Pohyblivý hrdina ve vrstvách. Spustit pomocí blender -b -t 5 -P satna.py -- /tmp/pp-satna"""
import bpy
import sys
import subprocess
import runpy
import json
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view

folder=Path(__file__).resolve().parent
assets=folder.parents[1]/'hra'/'rez'
sys.argv.append('--satna')
model=runpy.run_path(str(folder/'postava.py'))
globals().update({k:v for k,v in model.items() if not k.startswith('_')})
scene.render.resolution_x=112
scene.render.resolution_y=136
scene.cycles.samples=28
scene.world.color=(.24,.26,.29)
scene.view_settings.look='AgX - High Contrast'
light((3,1.8,2.2),225,2.5,(.63,.8,1))
head.scale=(.855,)*3
if realtime:
    sys.path.insert(0,str(folder))
    sys.dont_write_bytecode=True
    import kostry
FRAMES=23
DIRECTIONS=[0,32,90,148,180,212,270,328]
def render(name,files):
    path=assets/('les-'+name+'.webp')
    subprocess.run(['montage',*files,'-background','none','-tile',('8x' if name=='hlavy' else str(FRAMES)+'x')+str(len(files)//(8 if name=='hlavy' else FRAMES)),'-geometry','+0+0','-quality','92',str(path)],check=True)
    print('Vytvořeno',path.name,flush=True)
def save(name):
    file=out/(name+'.png')
    scene.render.filepath=str(file)
    bpy.ops.render.render(write_still=True)
    return str(file)
def show(objects):
    for obj in scene.objects:
        if obj.type in ['CURVE','MESH']:obj.hide_render=obj not in objects
def point(o):
    pt=world_to_camera_view(scene,cam,o.matrix_world.translation)
    return [round(pt.x*112,1),round((1-pt.y)*136,1)]
skin=material('df9769')
brown=material('452c20')
sand=material('bc9967')
grey=material('8e897a',.26)
sheet=material('adb2aa',.65)
oil=material('39453b',.33)
canvas=material('808377')
wool=material('626a61')
honey=material('834124')
blue=material('364655')
flame=material('ffc652')
base=set(scene.objects)
def faces():
    files=[]
    pose(0)
    for k in range(10):
        old=set(scene.objects)
        # Obličej tesaře a průzkumnice, čepice, ochranné helmy, masky a kápě.
        female=k in [1,3]
        hair=honey if female else brown
        ell(head,(0,-.031,0),(.154,.151,.199),skin)
        for side in [-1,1]:
            ell(head,(side*.063,-.174,.014),(.021,.013,.018),shadow)
            ell(head,(side*.065,-.17,.052),(.044,.014,.014),hair)
            ell(head,(side*.149,.014,.013),(.023,.037,.04),skin)
        ell(head,(0,-.178,-.014),(.029,.031,.039),skin)
        ell(head,(0,-.164,-.075),(.043,.018,.009),red)
        ell(head,(0,.032,.066),(.169,.173,.172),hair)
        ell(head,(0,-.034,.137),(.16,.174,.098),hair,(.15,0,0))
        if female:
            ell(head,(0,.178,.073),(.101,.099,.098),hair)
            for s in [-1,1]:
                ell(head,(s*.133,-.025,-.017),(.036,.105,.174),hair,(.19,s*.1,0))
            for j in range(6):
                ell(head,(.026*sin(j*3),.207+.032*j,.036-.068*j),(.072-.006*j,.059,.089),hair if j!=1 else gold)
        elif k in [0,2,4,5]:
            ell(head,(0,-.081,-.121),(.133,.114,.105),hair)
            for s in [-1,1]:ell(head,(s*.069,-.168,-.066),(.071,.044,.036),hair)
        if k in [2,3]:
            ell(head,(0,.017,.155),(.18,.19,.111),oil)
            ell(head,(0,-.147,.108),(.179,.157,.025),oil,(.13,0,0))
            box(head,(0,-.18,.165),(.082,.01,.05),sand)
        if k in [4,5,7,9]:
            mat=flame if k==5 else sheet if k==9 else oil
            ell(head,(0,.003,.095),(.21,.226,.194),mat)
            cone(head,(0,.002,.071),.046,.224,.219,mat)
            for s in [-1,1]:
                ell(head,(s*.166,.022,-.006),(.054,.11,.105),iron if k!=5 else mat)
                box(head,(s*.087,-.194,.127),(.072,.048,.045),mat)
            if k!=5:
                cone(head,(0,.002,.098),.025,.22,.216,bark)
                box(head,(0,-.218,.108),(.092,.044,.053),iron)
            else:box(head,(0,0,.259),(.062,.29,.066),mat)
        if k in [6,8]:
            ell(head,(0,.048,.031),(.221,.229,.253),canvas if k==8 else cloth)
            ell(head,(0,-.084,-.014),(.173,.15,.197),black)
        if k in [6,7,8,9]:
            ell(head,(0,-.124,-.086),(.15,.128,.147),iron)
            for sign in [-1,1]:
                ell(head,(sign*.077,-.202,.008),(.076,.056,.066),shadow)
                ell(head,(sign*.077,-.218,.012),(.053,.05,.043),glass)
                ell(head,(sign*.104,-.219,-.101),(.054,.059,.055),iron)
                ell(head,(sign*.104,-.25,-.101),(.039,.039,.037),shadow)
            for j in range(3):box(head,(0,-.259,-.13+.024*j),(.074,.022,.012),black)
            if k==9:
                for s in [-1,1]:box(head,(s*.19,-.026,.041),(.099,.268,.258),sheet,.037)
        show(set(scene.objects)-old)
        if realtime:
            kostry.save('hlava'+str(k),[kostry.sample(scene)],out,rig)
            continue
        for j,deg in enumerate(DIRECTIONS):
            root.rotation_euler.z=radians(deg)
            files.append(save(f'hlava{k}-{j}'))
    if not realtime:render('hlavy',files)

def body(mode,female):
    tag=mode+('-z' if female else '-m')
    trunk.scale.x=.86 if female else 1
    trunk.scale.y=.94 if female else 1
    original=set(scene.objects)
    # Původní kostra zůstává shodná pro všechny vrstvy v pohybu.
    visible=set()
    jackets={'kosile':wool,'kuze':material('865433'),'vesta':oil,'plat':grey,'oblek':canvas}
    jacket=jackets.get(mode,grey)
    for a in original:
        if a.type not in ['MESH','CURVE']:continue
        parent=a.parent
        if parent==head:continue
        if parent==tail:
            if mode not in ('plat','oblek'):visible.add(a)
            continue
        if parent==trunk:
            if a.location.y>.18 and mode in ['kosile','oblek','plat']:continue
            if mode=='kosile' and (a.location.z<-.06 or a.location.z>.14 and a.location.z<.47 and a.type!='CURVE'):continue
            if a.active_material==coat:a.active_material=jacket
            if a.active_material==scarf:a.active_material=red
            if mode in ('vesta','plat') and a.active_material==scarf:a.active_material=cloth
            if mode=='oblek' and a.active_material==scarf:a.active_material=black
            visible.add(a)
        for sign,hip,shin,foot,arm,fore in rig:
            if parent not in (hip,shin,foot,arm,fore):continue
            if mode=='kosile' and parent==arm and a.location.z>-.06:continue
            if parent==fore and a.location.z<-.26:a.active_material=skin
            if parent==fore and -.26<a.location.z<-.1 and mode=='kosile':a.active_material=skin
            if a.active_material==coat or mode=='oblek' and a.active_material==cloth:a.active_material=jacket
            if mode=='kosile' and parent in (shin,hip) and a.active_material==cloth:a.active_material=blue
            visible.add(a)
    if mode=='kosile':
        cone(trunk,(0,0,-.071),.21,.19,.174,wool,.74)
        ell(trunk,(0,.158,.24),(.22,.098,.26),brown)
        box(trunk,(0,.196,.32),(.394,.157,.245),bag,.052)
        box(trunk,(0,.274,.32),(.064,.037,.084),gold)
    if mode in ('vesta','plat','oblek'):
        for s in [-1,1]:
            box(trunk,(s*.125,-.163,.347),(.238,.127,.319),jacket,.052,(.13,s*.08,s*.13))
            box(trunk,(s*.116,.161,.363),(.218,.126,.305),jacket,.05)
            for j in range(3):box(trunk,(s*.118,-.232,.224+j*.067),(.178,.033,.033),sheet if mode=='plat' else cloth)
        box(trunk,(0,-.246,.44),(.081,.042,.053),glass if mode=='plat' else gold)
    if mode=='oblek':
        for s in [-1,1]:
            cone(trunk,(s*.10,.238,.338),.423,.091,.091,iron)
            for z in [.17,.44]:cone(trunk,(s*.10,.238,z),.045,.098,.098,gold)
    if mode=='plat':
        box(trunk,(0,.239,.332),(.46,.228,.484),iron,.06)
        for j in range(3):box(trunk,(0,.361,.29+j*.055),(.25,.041,.023),glass)
        for s,hip,shin,foot,arm,fore in rig:
            ell(arm,(s*.082,0,-.023),(.161,.21,.172),sheet)
            box(hip,(s*.109,-.04,-.211),(.13,.25,.236),grey,.034)
    if mode in ('boty','ruce'):
        visible.clear()
        for s,hip,shin,foot,arm,fore in rig:
            if mode=='boty':
                cone(shin,(0,0,-.245),.317,.123,.14,grey)
                box(shin,(0,-.11,-.141),(.18,.096,.244),iron,.042)
                for j in range(3):cone(shin,(0,0,-.14-j*.093),.039,.141,.144,black)
                box(foot,(0,-.064,-.048),(.217,.356,.173),grey,.046)
                box(foot,(0,-.06,-.121),(.221,.36,.069),black,.015)
            else:
                cone(fore,(0,0,-.201),.236,.106,.112,grey)
                ell(fore,(0,-.026,-.308),(.102,.108,.122),iron)
                for j in range(3):cone(fore,(0,0,-.257+j*.072),.026,.12,.12,bark)
                box(fore,(s*.08,-.021,-.305),(.06,.138,.127),sheet,.026)
    if mode not in ('boty','ruce'):
        # Opotřebené lemy, asymetrický řemen, vysprávky na látce a náklad.
        for s,hip,shin,foot,arm,fore in rig:
            if mode not in ('plat','oblek'):
                for j in range(3):
                    cone(arm,(0,0,-.157-.052*j),.027,.108,.11,brown if j==0 else cloth,1,(s*.11,0,0))
                box(arm,(s*.106,0,-.128),(.031,.153,.127),iron if s==1 else jacket,.013)
                box(arm,(s*.127,0,-.118),(.019,.074,.025),sand,.004)
                for j in range(2):
                    box(hip,(s*.115,-.049,-.27+j*.039),(.04,.137,.018),brown,.005)
            if mode=='kuze':
                ell(arm,(s*.056,0,.014),(.14,.155,.091),brown)
                for j in range(3):
                    ell(arm,(s*.182,-.056+.056*j,.021),(.013,.014,.025),grey)
        if mode not in ('plat','oblek'):
            cord(trunk,[(-.135,-.148,.55),(-.088,-.237,.396),(.13,-.227,.177),(.19,-.121,.059)],.034,brown)
            box(trunk,(-.044,-.261,.344),(.089,.035,.057),gold,.004,(0,.6,0))
            cone(trunk,(0,.24,.498 if mode=='kosile' else .566),.483,.073,.072,cloth,1,(0,pi/2,0))
            for x in (-.143,.143):
                cone(trunk,(x,.24,.498 if mode=='kosile' else .566),.037,.076,.077,trim,1,(0,pi/2,0))
        if mode=='vesta':
            for j in range(3):
                box(trunk,(.21,.2,.24+j*.088),(.091,.141,.062),iron)
    show(visible|(set(scene.objects)-original))
    files=[];coords=[];frames=[]
    for j,deg in enumerate(DIRECTIONS):
        root.rotation_euler.z=radians(deg)
        for f in range(FRAMES):
            pose(f if f<17 else 0 if f in (18,19) else 13)
            if 1<=f<=12:
                t=(f-1)*pi/6
                trunk.rotation_euler.x+=.048
                trunk.rotation_euler.y+=.036*sin(t)
                head.rotation_euler.x-=.056+.044*cos(2*t)
                for side,hip,shin,foot,arm,fore in rig:
                    arm.rotation_euler.x+=.15
                    fore.rotation_euler.x-=.27+.11*side*sin(t)
                    foot.rotation_euler.x-=max(0,side*cos(t))*.113
            if f in (18,19,20):
                # Nádech, pohled přes rameno, váha na přední noze.
                trunk.location.z+=.023 if f!=19 else -.012
                trunk.rotation_euler.z+=.117 if f==19 else -.038
                trunk.rotation_euler.x-=.061
                head.rotation_euler.x+=.087
                tail.rotation_euler.x+=.41
                for side,hip,shin,foot,arm,fore in rig:
                    fore.rotation_euler.x-=.119 if f!=19 else .46
                    arm.rotation_euler.x+=side*.062
            if f==21:
                trunk.rotation_euler.x-=.252
                trunk.rotation_euler.z-=.36
                head.rotation_euler.x-=.163
            if f==22:
                trunk.rotation_euler.x=.27
                for s,_,_,_,arm,fore in rig:
                    arm.rotation_euler=(-.74,-s*.18,.18*s)
                    fore.rotation_euler=(-1.44,.0,-s*.52)
            if f==17:
                pose(13)
                trunk.rotation_euler.z=.23
                for s,_,_,_,arm,fore in rig:
                    arm.rotation_euler=(-1.28,-s*.13,.13 if s>0 else -.42)
                    fore.rotation_euler=(-.32,-.1,-s*.24)
            bpy.context.view_layer.update()
            if realtime:
                frames.append(kostry.sample(scene))
                continue
            hand=rig[1][5]
            v=world_to_camera_view(scene,cam,hand.matrix_world@Vector((0,-.04,-.302)))
            coords.append([*point(head),round(v.x*112,1),round((1-v.y)*136,1),int(v.z>world_to_camera_view(scene,cam,trunk.matrix_world.translation).z)])
            files.append(save(tag+f'-{j}-{f}'))
        if realtime:
            kostry.save(tag,frames,out,rig)
            return
    render(tag,files)
    if mode=='kosile':(out/(tag+'.json')).write_text(json.dumps(coords))

if '--vrstva' in sys.argv:
    mode=sys.argv[sys.argv.index('--vrstva')+1]
    if mode=='hlavy':faces()
    else:body(mode[:-2],mode.endswith('-z'))
else:
    layers=['hlavy']+[m+'-'+g for m in ['kosile','kuze','vesta','plat','oblek','ruce','boty'] for g in ['m','z']]
    for key in layers:
        if (assets/('les-'+key+'.webp')).exists() and '--doplnit' in sys.argv:continue
        subprocess.run([bpy.app.binary_path,'-b','-t','5','--python-exit-code','1','-P',__file__,'--',str(out),'--vrstva',key],check=True)
    data={g:json.loads((out/('kosile-'+g+'.json')).read_text()) for g in ['m','z']}
    (assets/'kroky.js').write_text('// Průmět hlavy a ruky ve snímcích z nástroje satna.py\nwindow.PPKroky='+json.dumps(data,separators=(',',':'))+';\n')
