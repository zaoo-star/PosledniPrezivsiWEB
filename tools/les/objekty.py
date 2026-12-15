"""Blender 4.3 | blender -b -t 7 -P objekty.py -- props
montage props/??-?.png -tile 6x6 -background none -geometry 480x480+0+0 -quality 91 les-vraky.webp
Ve scéně jsou tři výměnné objekty se společnou osou pro všechny fáze.
"""
import bpy,sys,math,gzip,struct
from math import pi,cos,sin
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import domy as d
from domy import box,pipe,geo,R,scatter,out
d.layers=['Puvodni','Poskozeny','Sutiny']
d.palette.update(auto='88422a 9c4a2d 723624 993d21',osa='63817d 547572 697d75',pneu='242020 171918 212122',rub='453e38 34312b 292626',danger='b42112 b33624 972319',toxic='818b30 687b3a 809247')
def span(a,b,r,c):
    x,y,z=a
    u,v,w=b
    h=math.dist(a,b)
    box((x+u)/2,(y+v)/2,(z+w)/2,r,r,h,c,0,math.acos((w-z)/h),math.atan2(v-y,u-x))
def wheel(x,y,z,r,axis=pi/2):
    pipe(x,y,z,r,.23,'pneu',20,axis)
    for k in (-1,1):
        for i,col in enumerate(['rub','iron','zinc','rust','coal']):
            s=(.12+.004*i)*k
            pipe(x,y+s*sin(axis),z+s*cos(axis),r*[.87,.69,.60,.48,.21][i],.01,col,16,axis)
def wreck(s,van):
    body='osa' if van else 'auto'
    X=2.24 if van else 1.99
    h=[.38,.29,.12][s]
    for k in [-1,1]:
        for j in [-1,1]:
            if s and j==1 and k==-1:continue
            if s<2:wheel((X-.64)*j,k*.81,h,.37)
        box(k*X,0,h+.075,.16,1.87,.16,'zinc',0,0,.17*k*s)
        box(0,.89*k,h+.06,3.8,.075,.14,'iron')
    box(0,0,h,2*X,.151e1,.18,'coal')
    box(0,0,h+.33-s*.076,2*X,1.71,.42-.09*s,body if s<2 else 'rust')
    for j in [-1,1]:
        box(j*(X+.01),0,h+.28,.08,1.65,.3,'iron')
        for k in range(5):box(j*(X+.053),0,h+.15+.051*k,.018,1.08,.015,'zinc')
        for k in [-1,1]:box(j*(X+.05),k*.679,h+.31,.04,.274,.18,'cream' if j>0 else 'red')
    if s==2:
        wheel(1,-.82,.14,.37,0)
        box(-.34,.1,.47,1.76,1.29,.1,'rust',.18,-.045,.24)
        scatter(0,-.58,1.65,33,body)
        return
    H=(1.34 if van else .73)-s*.18
    base=h+.51-s*.076
    a=-X+.08 if van else -1.26
    b=X-.88 if van else .88
    for side in (-1,1):
        y=.87*side
        box((a+b)/2,y,h+.35,(b-a),.044,.45,body)
        for t in (a,.08,b):
            box(t,y*1.04,h+.34,.03,.021,.4,'coal')
        for t in (a+.28,.31):box(t,y*1.04,h+.43,.19,.04,.047,'zinc')
        if van:
            box(-1,y*.96,base+H*.5,2.14,.085,H,body if not s else 'iron')
            for k in range(4):box(-1,y*1.02,base+.24*k+.18,2,.03,.043,'teal')
            box(-.99,y*1.032,base+.49,2.08,.015,.11,'cream')
            box(-.99,y*1.032,base+.32,2.08,.015,.06,'yellow')
            box(a,0,base+H*.5,.11,1.66,H,body)
        if not s or side>0:
            box(.38,y*.945,base+H*.5,.56,.035,H,'glass')
            if not van:box(-.44,y*.945,base+H*.5,.87,.035,H,'glass')
        for j,t in enumerate((a,.04,b)):
            u=t+([0 if van else .34,0,-.35][j])
            span((t,y,base),(u,side*.73,base+H),.08,body)
        box((a+b)*.5,y,base,(b-a),.06,.051,'zinc')
        if not s:box(b-.13,y*1.14,base+.21,.16,.19,.096,'iron')
    if not s:box(b-.18,0,base+H*.5,.033,1.48,math.hypot(H,.35),'glass',0,-math.atan(.35/H))
    if not van:box(a+.17,0,base+H*.5,.04,1.44,.78,'glass',0,.42)
    box((a+b)/2-(.17 if van else 0),0,base+H,(b-a)-(.21 if van else .54),1.59,.102,body,.15*s,-.14*s)
    box(X-.53,0,base+.047+.21*s,.96,1.65,.092,body,0,-.49*s)
    if s:
        for i in range(4):box(1.48,-.77+i*.3,.8,.41,.13,.09,'coal')
        scatter(0,-.91,1.2,12,'zinc')
    for j in range(46):
        box(R.uniform(-X,X),-.909,R.uniform(h+.22,h+.5),R.uniform(.02,.23),.012,.037,'rust',0,R.uniform(-.6,.6))
def container(s):
    if s==2:
        for j in range(9):box(0,-.82+j*.22,.12+j*.027,3.75,.215,.1,'teal',.2,.03,R.uniform(-.1,.1))
        scatter(.1,-.71,1.67,25,'rust')
        return
    for z in (0.12,2.23):
        box(0,0,z,4.52,2.04,.16,'iron',0,s*(.33 if z>1 else 0))
        box(0,-1,z,4.58,.12,.17,'rust',0,s*(.32 if z>1 else 0))
    for k in (-1,1):
        for j in range(28):
            x=-2.18+j*.16
            h=2.13-s*(.58+x*.19+R.random()*.91 if k<0 and x>-.86 else .28*x)
            box(x,k*(.95+.042*(j%2)),.13+h/2,.165,.075,h,'teal',s*R.uniform(-.22,.19) if x>0 else 0)
            for _ in range(3):box(x,-1.036,.19+R.random()*h*.9,.062,.015,R.random()*.19,'rust')
        for j in (-1,1):
            box(2.23*k,j*.5,1.15,.12,.966,2.12,'teal' if not s else 'rust',0,-s*.2)
            for x in (.22,.73):
                pipe(2.33*k,x*j,1.13,.034,1.96,'zinc',8,0,-.2*s)
                for z in (.24,1,1.97):box(2.34*k,j*x,z,.13,.14,.08,'iron')
    if not s:
        for j in range(4):box(-1.68+j*.21,-1.057,1.31,.113,.025,.5,'cream',0,.24)
        box(2.36,.5,1.56,.022,.38,.27,'warn')
def tyres(s):
    for x,y,n in [(-.59,0,5),(.31,.36,4),(.28,-.48,2)]:
        for i in range(max(1,n-s*2)):
            X=x+R.uniform(-.045,.045)+s*i*.092
            z=.14+i*.251
            pipe(X,y,z,.431,.252,'pneu',20)
            for k in [-1,0,1]:pipe(X,y,z+k*.071,.442,.05,'rub',20)
            pipe(X,y,z+.13,.288,.016,'iron',16)
            pipe(X,y,z+.14,.251,.012,'void',16)
    if s:scatter(.1,0,.88,14,'pneu')
def cans(s,kind):
    tall=kind!=4
    r=.49 if tall else .34
    mat=['danger','auto','toxic'][kind-4]
    for j,(x,y) in enumerate([(-r*1.34,0),(r,.87*r),(.62*r,-1.16*r)]):
        h=([2.94,2.43,1.72][j] if tall else 1.05)
        if s==2 or s and j==2:
            pipe(x,y,.19,r,.34,'rust')
            pipe(x,y,.37,r*.85,.016,'void')
            continue
        if s and j==0:h*=.57
        pipe(x,y,h/2,r,h,mat,20)
        for level in (.04,.28,.74,.98):
            pipe(x,y,h*level,r*1.044,h*.043,'iron' if tall else 'zinc',20)
        pipe(x,y,h+.012,r*.86,.033,'zinc' if tall else 'rust',20)
        pipe(x+r*.51,y,h+.066,r*.186,.11,'iron')
        if tall:
            pipe(x,y,h+.19,.091,.38,'iron')
            pipe(x+.15,y,h+.355,.094,.36,'rust',10,0,pi/2)
        for a in [-1.4,-.23]:
            px,py=x+cos(a)*r,y+sin(a)*r
            box(px,py,h*.51,.014,.61*r,.61*r,'warn',.78,0,a)
            box(px+cos(a)*.016,py+sin(a)*.016,h*.51,.018,.104*r,.43*r,'void',0,0,a)
        for i in range(22):
            a=R.uniform(-2.2,.41)
            box(x+r*cos(a),y+r*sin(a),h*R.random(),.017,.041,.087,'rust',0,0,a)
    if s:scatter(0,-.24,.76,9*s,mat)
def cart(s):
    for y in (-.58,.58):
        for x in [-.81,.81]:wheel(x,y,.3,.28)
    box(0,0,.51,2.26,1.39,.15,'iron')
    if s<2:
        for i in range(4):
            for k in (-1,1):
                box(0,.69*k,.69+i*.21,2.3,.07,.19,'wood',.0,s*i*.12 if k<0 else 0)
                box(k*1.11,0,.69+i*.21,.086,1.35,.19,'plank',0,s*.27)
            box((1 if i%2 else -1)*.92,(-1 if i<2 else 1)*.73,1,.084,.085,1.08,'iron')
        for i in range(23):box(R.uniform(-.81,.81),R.uniform(-.4,.4),1.37,.36,.33,.31,'coal',.43,R.random(),R.random()*6)
    if s:scatter(0,-.45,1.17,25,'wood')
def wall(s):
    for j in range(11):
        for k in range(8):
            x=(k-3.5)*.477+.21*(j%2)
            if j>10-s*5+abs(x)*s*1.51+R.uniform(-1.2,0):continue
            box(x,0,j*.212+.119,.461,.351,.198,'brick')
            box(x,0,j*.212+.216,.473,.327,.023,'ash')
            if j==10:box(x,0,2.39,.474,.41,.12,'concrete')
    scatter(0,-.17,1.61,8+s*14,'brick')
def pole(s):
    h=[5.7,3.32,.56][s]
    pipe(0,0,h/2,.145,h,'wood')
    for j in range(4):pipe(0,0,.12+j*.32,.174,.121,'iron')
    for i in range(2):
        x,z=(0,h-.27-i*.62) if not s else (-.56+i,.24+i*.16)
        box(x,0,z,2.41,.138,.17,'wood',0,s*.14)
        for k in (-1,1):
            for u in (.68,1.04):
                pipe(x+k*u,0,z+.19,.064,.369,'iron')
                for t in range(3):pipe(x+k*u,0,z+.24+t*.05,.094,.029,'cream')
        if not s:
            for k in (-1,1):span((0,0,z-.74),(.79*k,0,z),.06,'zinc')
            for j in range(8):
                pt=lambda t:(1.04-.044*t,.21*sin(t*.71),z+.29-.32*t)
                span(pt(j),pt(j+1),.027,'void')
    if s:scatter(0,0,.84,19,'wood')
def tower(s):
    for k in (-1,1):
        for j in (-1,1):
            def pos(h):return (k*(1.45-.088*h),j*(1.45-.088*h),h)
            h=4 if not s or k==j==1 else R.uniform(.31,3.1)/s
            span(pos(0),pos(h),.21,'wood')
            pipe(*pos(.23),.23,.46,'concrete')
            for i in range(2):
                if i*2+1.6>h:continue
                a,b,z=pos(i*2+1.97)
                span(pos(.21+i*2),(-a,b,z),.122,'plank')
                span(pos(.21+i*2),(a,-b,z),.122,'wood')
    if s<2:
        for t in range(12):box(-1.59+t*.289,0,4-s*(2.37+.18*t),.275,3.4,.14,'plank',0,s*.68)
        for y in (-1,1):
            for x in (-1,1):
                box(x*1.51,y*1.51,5.12-s*2.9,.15,.15,2.16,'wood',0,s*.22)
            for i in range(4):
                box(0,y*1.53,4.27+i*.21-s*3.1,3.18,.08,.19,'wood',0,s*.41)
                box(y*1.53,0,4.27+i*.21-s*3.1,.08,3.01,.19,'wood',s*.34)
            for i in range(10):box(-1.69+i*.372,y*.91,6.37-s*3.09,.366,1.98,.12,'teal',-y*.3,s*.39)
    if not s:
        for x in [-.33,.33]:box(x,-1.64,2.1,.09,.11,4.27,'plank',-.06)
        for i in range(10):box(0,-1.74+.024*i,.31+i*.39,.79,.076,.064,'plank')
    else:scatter(.2,0,1.47,50,'wood')
def generator(s):
    box(0,0,.17,2.81,1.55,.29,'iron')
    if s<2:
        for j in (-1,1):
            for k in (-1,1):box(1.27*j,.68*k,1,.085,.085,1.52,'iron')
        box(.62,0,.91,1.16,1.29,1.14,'yellow',0,s*.2)
        box(0,0,1.76-s*.4,2.86,1.51,.13,'yellow',0,-s*.28)
        pipe(-.56,0,.88,.53,1.13,'teal',16,0,pi/2)
        for i in range(8):
            pipe(-.21-i*.112,0,.88,.554,.044,'iron',16,0,pi/2)
            box(1.23,0,.59+i*.083,.028,.97,.04,'coal')
        box(.62,-.651,1,.81,.032,.48,'coal')
        for i in range(3):pipe(.41+i*.219,-.68,1.04,.07,.05,'cream',12,pi/2)
        if not s:pipe(-.68,.17,1.96,.14,1.02,'rust')
    if s:scatter(0,-.45,1.2,19*s,'yellow')
models=['Sedan','Dodavka','Kontejner','Pneumatiky','Sudy','Nadrze','Chemie','Vozik','Zed','Vedeni','Hlaska','Agregat']
sizes=[6.5,7.44,7.84,3.87,3.54,5.18,5.18,4.38,4.89,7.62,10.36,4.83]
for i in (map(int,d.args[1:]) if len(d.args)>1 else range(len(models))):
    d.kind=i+18
    name=models[i]
    d.parts=[]
    d.mats={}
    d.setup()
    cam=d.sc.camera
    cam.data.ortho_scale=sizes[i]
    cam.location.z+=sizes[i]*.25/.86-2.66
    d.sc.render.resolution_y=d.sc.render.resolution_x=480
    for s in range(3):
        d.begin(s)
        if i<2:wreck(s,i==1)
        elif i in [4,5,6]:cans(s,i)
        else:{2:container,3:tyres,7:cart,8:wall,9:pole,10:tower,11:generator}[i](s)
        d.finish(s)
        d.parts[-1].modifiers[0].width=.005
    data=bytearray()
    for j,obj in enumerate(d.parts):
        obj.select_set(j==0)
        obj.hide_render=j!=0
        obj.hide_set(j!=0)
        m=obj.data
        data.extend(struct.pack('<HH',len(m.vertices),len(m.polygons)))
        for v in m.vertices:data.extend(struct.pack('<hhh',*(round(x*1000) for x in v.co)))
        for p in m.polygons:
            rgb=[round(min(1,c**(1/2.2))*255) for c in m.materials[p.material_index].diffuse_color[:3]]
            data.extend(bytes([*rgb,len(p.vertices)]))
            data.extend(struct.pack('<'+'H'*len(p.vertices),*p.vertices))
    (out/(str(i+5)+'.mesh')).write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
    bpy.context.view_layer.objects.active=d.parts[0]
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_format='GLB',export_apply=True)
    for m in d.mats.values():d.grain(m)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')))
    for j,obj in enumerate(d.parts):
        for o in d.parts:
            o.hide_render=o!=obj
            o.hide_set(o!=obj)
        d.render(f'{i:02}-{j}')
