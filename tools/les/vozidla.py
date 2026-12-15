"""Modely ve skutečných metrech, rozměrově shodné s domy.
SAMPLES=12 blender -b -t 7 --python-exit-code 1 -P tools/les/vozidla.py -- vozidla 0 1 2 3
Geometrie, poškození i barvy jsou procedurální. Jeden model pro každý sloupec.
"""
import bpy,sys,os,math
from math import sin,cos,pi,sqrt
from mathutils import Vector,Matrix,Euler
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
import domy as d
from domy import geo,box,pipe,R,scatter,out
d.layers=['Opuštěné','Poškozené','Ohořelé']
d.palette.update(pneu='161717 171819 1b1b19',gum='272725',seam='151313',seat='3d3027 504032 393432',saddle='625444',trim='9f9e8d',chrome='c6bda8',rubber='141616',hole='090d0d',ochre='cc902f',tail='991c14',lamp='f8e6bf',green='2a4842',paper='ddd1ae',oily='212221',ash0='2c2823 38332d 403934')
paints=['963c25','3c7373','cfc5ac','af7c36']
models=['Sedan','Dodavka','Kombi','Pick_up']
def weather(mat):
    """Lak, odlupující se koroze, nánosy u prahů a lom kovu."""
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    def connect(a,b):
        if hasattr(a,'node'):link(a,b)
        else:b.default_value=a
    def val(op,a,b):
        node=nodes.new('ShaderNodeMath');node.operation=op
        connect(a,node.inputs[0]);connect(b,node.inputs[1]);return node.outputs[0]
    def noise(s,n=4):
        tex=nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=s
        tex.inputs['Detail'].default_value=n
        tex.inputs['Roughness'].default_value=.71
        link(pos,tex.inputs['Vector']);return tex.outputs['Fac']
    def ramp(v,stops):
        t=nodes.new('ShaderNodeValToRGB')
        link(v,t.inputs[0]);r=t.color_ramp;r.elements.remove(r.elements[1])
        for i,(p,c) in enumerate(stops):
            e=r.elements.new(p) if i else r.elements[0];e.position=p;e.color=(*c,1)
        return t.outputs[0]
    key=mat.name.split('.')[0]
    bs=nodes['Principled BSDF']
    pos=nodes.new('ShaderNodeTexCoord').outputs['Object']
    z=nodes.new('ShaderNodeSeparateXYZ');link(pos,z.inputs[0])
    col=mat.diffuse_color[:3];metal=.08;rough=.72
    if key in ['202e34','314752','365057','1a292e','465858']:
        metal=.41;rough=.22
        ink=ramp(noise(2.1,3),[(.15,[.006,.013,.019]),(.54,col),(.9,[.24,.32,.32])])
        link(ink,bs.inputs['Base Color'])
        bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
        return
    if key in paints or key in ('345448','d8c895','c5b794','cba049','e0d5b9','a1442d','33565a','7c8a83','704a39'):
        metal=.29;rough=.51
        dirt=val('MULTIPLY',val('MAXIMUM',val('SUBTRACT',1.18,z.outputs['Z']),0),.09)
        f=val('ADD',val('MULTIPLY',noise(2.01),.65),val('MULTIPLY',noise(19,5),.35))
        f=val('ADD',f,dirt)
        f=val('ADD',f,val('MULTIPLY',val('SUBTRACT',.445,noise(.85,2)),.42))
        ink=ramp(f,[(.19,[v*1.25 for v in col]),(.46,col),(.57,[v*.66 for v in col]),
          (.586,d.rgb('aa9876')),(.596,d.rgb('523427')),(.639,d.rgb('8a4424')),(.698,d.rgb('49261a')),(.784,d.rgb('1e1713'))])
        bumpheight=val('ADD',val('MULTIPLY',noise(58),.335),f)
    else:
        if key in ('c6bda8','9f9e8d','756f64','706b65','8b8276'):
            metal=.79;rough=.39
        f=noise(16)
        ink=ramp(f,[(.18,[v*.25 for v in col]),(.72,[v*1.4 for v in col])])
        bumpheight=f
    link(ink,bs.inputs['Base Color'])
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.39;bump.inputs['Distance'].default_value=.008
    link(bumpheight,bump.inputs['Height']);link(bump.outputs['Normal'],bs.inputs['Normal'])
def bar(a,b,r,mat):
    v=Vector(b)-Vector(a);c=(Vector(b)+Vector(a))*.5
    box(*c,r,r,v.length+.002,mat,0,math.acos(v.z/v.length),math.atan2(v.y,v.x))
def line(seq,r,mat):
    for a,b in zip(seq,seq[1:]):bar(a,b,r,mat)
def skin(seq,mat):
    n=len(seq)
    geo(seq,[(0,i,i+1) for i in range(1,n-1)],mat)
def patch(a,b,c,d_,material):
    # Čtyřúhelníkový plát se samostatnou hranou.
    geo([a,b,c,d_],[(0,1,2,3)],material)
def wheel(x,y,z,r,flat,side):
    n=36
    points=[];faces=[]
    profile=[(.58,-.34),(.89,-.304),(.98,-.244),(1,-.16),(1,.19),(.965,.264),(.824,.313),(.71,.31),(.59,.268)]
    for i,(a,b) in enumerate(profile):
        for j in range(n):
            t=2*pi*j/n
            points.append((x+r*a*cos(t),y+side*r*b,max(.011,z+r*a*sin(t))))
            if i:
                h=(i-1)*n
                k=h+(j+1)%n;u=h+j
                faces.append((u,k,k+n,u+n))
    geo(points,faces,'pneu')
    for j in range(24):
        t=j*pi/12
        if z+r*sin(t)>.018:
            box(x+r*.992*cos(t),y,z+r*.992*sin(t),.012,.16,.031,'gum',0,-t,.07)
    for a,b,h,c in [(.647,.16,.076,'rubber'),(.602,.234,.023,'trim'),(.554,.249,.018,'iron'),(.486,.253,.023,'zinc'),(.256,.293,.059,'rust'),(.159,.321,.035,'iron')]:
        pipe(x,y+side*r*b,z,r*a,h,c,n,pi/2)
    for i in range(9):
        t=i*2*pi/9
        pipe(x+r*.389*cos(t),y+side*r*.299,z+r*.389*sin(t),r*.081,.013,'hole',9,pi/2)
    for i in range(5):
        t=i*2*pi/5
        pipe(x+r*.193*cos(t),y+side*r*.355,z+r*.193*sin(t),.014,.018,'trim',6,pi/2)
def interior():
    for side in (-1,1):
        for xx in ([.61] if van else [.055,-.88]):
            pos=xx+.61 if van else xx
            if van:pos=.56
            box(pos,.416*side,.55,.49,.59,.17,'seat')
            box(pos-.23,.416*side,.8,.143,.59,.56,'seat',0,-.157)
            box(pos-.28,.416*side,1.116,.143,.353,.197,'seat',0,-.157)
            for k in range(5):box(pos-.285,.416*side,.59+.082*k,.066,.548,.02,'saddle',0,-.157)
    dash=1.27 if van else .695
    box(dash,0,.81,.294,W*1.79,.188,'coal')
    box(dash-.125,0,.865,.105,W*1.71,.047,'zinc')
    x=dash-.39;y=-.4
    bar((x,y,.905),(dash,y,.723),.045,'iron')
    line([(x+.046*cos(i*pi/9),y+.173*sin(i*pi/9),.908+.154*cos(i*pi/9)) for i in range(19)],.019,'rubber')
    for j in range(3):bar((x,y,.908),(x+.046*cos(2*pi*j/3),y+.173*sin(2*pi*j/3),.908+.154*cos(2*pi*j/3)),.016,'rubber')
def hood(x0,x1,z0,z1,mat,damage=False):
    for sign in (-1,1):
        l=[x0,x0+.076,x1-.155,x1-.035,x1]
        rails=[]
        for i,x in enumerate(l):
            z=z0+(x-x0)/(x1-x0)*(z1-z0)+[0,.01,0,-.018,-.077][i]
            rails.append([(x-.04*a*a,sign*a*W,z-.049*a*a+(.15*sin(a*4+sign)*i/4 if damage else 0)) for a in (0,.725,.771,.855,.94,.974)])
        for p,q in zip(rails,rails[1:]):
            for j in range(5):patch(p[j],p[j+1],q[j+1],q[j],mat)
        line([row[2] for row in rails],.012,'seam')
        line([row[1] for row in rails],.009,'trim')
        line(rails[0],.014,'seam')
def body():
    # Blatníky kopírují oblouk kola. Spodní a horní lem mají vlastní profil.
    for sign in (-1,1):
        strips=[]
        for xc in (-ax,ax):
            guts=[]
            for j in range(19):
                a=pi*(1-j/18)
                x=xc+(r+.061)*cos(a);z=.31+(r+.061)*sin(a)
                guts.append((x,z))
            strips.extend(guts)
            line([(x,sign*(W+.008),z) for x,z in guts],.036,paint)
            line([(x,sign*(W+.003),z-.018) for x,z in guts],.018,'rubber')
        strips=[(-L,.33),(-L+.12,.29)]+strips+[(L-.12,.296),(L,.337)]
        prev=None
        for x,z in strips:
            factor=max(0.,abs(x)-L+.245)*.263
            w=W-factor
            top=.965 if van else .932
            top-=max(0.,abs(x)-L+.44)*.158
            if k==3:top+=.07
            row=[(x,sign*ww,zz) for ww,zz in ((w-.032,z),(w,z+.043),(w-.008,max(z+.07,top-.12)),(w-.026,top-.043),(w-.059,top))]
            if prev:
                for j in range(4):patch(prev[j],row[j],row[j+1],prev[j+1],paint)
            prev=row
        line([(x,sign*(W-.018-max(0.,abs(x)-L+.245)*.263),.794) for x in [-L,-L+.26,L-.26,L]],.027,'chrome' if k!=3 else 'rubber')
        box(0,sign*(W-.025),.308,2*ax-2*r-.08,.066,.079,'iron')
        box(0,sign*(W+.005),.356,2*ax-2*r-.08,.029,.03,'trim')
        if estate or van:
            box(-.04,sign*(W+.011),.699,2*L-.36,.012,.143,'345448' if estate else 'd8c895')
            box(-.04,sign*(W+.023),.62,2*L-.36,.015,.029,'cba049')
        for j in range(25):
            x=R.uniform(-L+.18,L-.18)
            if abs(abs(x)-ax)<r+.06:continue
            z=R.uniform(.355,.786)
            box(x,sign*(W+.003),z,R.uniform(.014,.138),.009,R.uniform(.005,.027),'rust',0,R.uniform(-.31,.31))
    box(0,0,.329,L*2-.08,W*1.4,.175,'hole')
    for x in (-ax,ax):
        box(x,0,.522,.82,1.53,.39,'hole')
        for sign in (-1,1):
            flat=(x>0 and sign<0 and (s or k==0))
            z=r*(.793 if flat else .96)
            if s and x<0 and sign<0:
                pipe(x,sign*(W-.107),.237,.153,.098,'rust',20,pi/2)
                box(x,sign*(W-.091),.096,.28,.24,.14,'iron')
            else:wheel(x,sign*(W-.077),z,r,flat,sign)
    for sign in (1,-1):
        box(sign*(L-.119),0,.606,.201,1.83*W,.521,paint)
        # Ocelový nárazník, ohnutý roh a tenká černá vložka.
        for off,color,z,h in [(0,'trim',.401,.144),(.062,'rubber',.433,.047)]:
            box(sign*(L+.036+off),0,z,.12 if not off else .043,1.91*W,h,color,.028*s,0,.076*s)
        for side in (-1,1):
            box(sign*(L-.083),side*(W-.039),.411,.326,.121,.133,'rubber',0,.17*s*side)
            box(sign*(L+.06),side*.523,.401,.114,.066,.217,'gum')
    box(L-.011,0,.669,.067,W*1.755,.345,'seam')
    for i in range(8):
        box(L+.03,0,.548+.031*i,.028,1.01,.012,'iron' if i%2 else 'zinc',0,0,.014*s)
    for t in [-.45,-.34,-.16,.16,.34,.45]:box(L+.05,t,.649,.019,.015,.212,'coal')
    box(L+.061,0,.677,.022,.111,.075,'trim')
    box(L+.079,0,.679,.02,.075,.05,'red')
    for sign in (-1,1):
        for j in range(2 if k in [0,2] else 1):
            y=sign*((.557+j*.174) if not van else .714)
            radius=.091 if k in [0,2] else .124
            for off,mat,u in [(0,'chrome',1),(.021,'hole',.89),(.033,'lamp',.741)]:
                if mat=='lamp' and sign<0 and (j==1 or s):continue
                pipe(L+.035+off,y,.684,radius*u,.029,mat,24,0,pi/2)
        box(L+.028,sign*(W-.157),.493,.062,.157,.058,'ochre')
        box(-L-.025,sign*(W-.25),.677,.063,.366,.154,'tail')
    for sign in (-1,1):
        xx=sign*(L+.128)
        box(xx,0,.407,.031,.416,.106,'paper',.093,0,.015)
        for j in range(7):
            box(xx+.022*sign,-.15+.05*j,.416,.012,.026,.057,'coal',.034*j)
    # Boční směrovky, servisní kryt a odchlípnuté lemování prahů.
    for sign in (-1,1):
        box(ax+.317,(W-.001)*sign,.725,.123,.039,.061,'ochre')
        pipe(-ax-.412,sign*W,.733,.081,.017,'iron',24,pi/2)
        pipe(-ax-.412,sign*W,.733,.069,.023,paint,24,pi/2)
        for j in range(7):
            x=-ax+.648+j*.211
            z=R.uniform(.293,.349)
            box(x,sign*(W+.008),z,R.uniform(.084,.202),.028,.024,'rust',.16,R.uniform(-.041,.079))
    interior()
    nose=1.546 if van else 1.004
    hood(nose,L,.985 if van else .951,.917,paint,s>0)
    for j in range(15):box(nose+.112,-.54+.074*j,.98 if van else .961,.083,.027,.014,'seam')
def cabin():
    y0=W-.063;y1=W-(.094 if van else .18)
    z0=.94 if not van else .964
    z1=[1.429,2.185,1.49,1.665][k]-.224*s
    a=[-1.42,-L+.055,-L+.061,-.49][k]
    b=1.546 if van else 1.004
    c=a+(.451 if k==0 else .094)
    e=b-(.34 if k==3 else .398 if van else .535)
    def roofz(x,y):return z1-.047*(y/y1)**2-.037*((x-(e+c)*.5)*2/(e-c))**4+s*(.135*sin(x*3+y*3)-.14*math.cos(1.7+x))
    # Čelo okna tvoří samostatná skla, černé těsnění a rámečky.
    def glass(pts,smashed):
        if not smashed:skin(pts,R.choice(['202e34','314752','365057','1a292e']))
        mid=sum(map(Vector,pts),Vector((0,0,0)))*.25
        close=[Vector(p)*.919+.081*mid for p in pts]
        line(pts+pts[:1],.074,paint)
        line(close+close[:1],.024,'rubber')
        if smashed:
            for i in [0,2,3]:
                p=Vector(pts[i]);q=Vector(pts[(i+1)%4]);v=Vector(pts[(i-1)%4])
                skin([p,p.lerp(q,R.uniform(.23,.64)),p.lerp(mid,.185),p.lerp(v,R.uniform(.15,.55))],'465858')
        else:
            p,q,u,v=map(Vector,pts)
            for t in (.15,.58):
                bar(p.lerp(q,t).lerp(v.lerp(u,t),.79),p.lerp(q,t+.129).lerp(v.lerp(u,t+.129),.28),.012,'465858')
    for sign in (-1,1):
        a0,u=(b,e) if sign>0 else (a,c)
        if van and sign<0 or k==3 and sign<0:
            box(a+.043,0,(z1+z0)/2,.094,1.99*y0,z1-z0,paint)
            if van:box(a-.016,0,1.409,.018,1.58,.581,'hole')
            continue
        def front(t,f):
            x=a0+(u-a0)*f+sign*.046*(1-t*t)
            return Vector((x,(y0*(1-f)+y1*f)*t,z0+(roofz(u,y1*t)-z0)*f))
        for j in range(6):
            t=-1+j/3;l=t+1/3
            pts=[front(t,0),front(l,0),front(l,1),front(t,1)]
            if not s:skin(pts,'202e34')
            else:
                skin([front(t,1),front(l,1),front(t+.22,R.uniform(.73,.969))],'314752')
                skin([front(t,0),front(l,0),front(t+.08,R.uniform(.08,.31))],'1a292e')
            for f in (0,1):bar(front(t,f),front(l,f),.047,'rubber')
        if sign>0 and not s:
            # Praskliny a stěrače.
            for j in range(8):
                t=j*pi/4+.13
                seq=[front(-.395+cos(t)*f,.479+sin(t)*f*1.521)+Vector((.008,0,.009)) for f in (0,.081,.162,.213+R.random()*.054)]
                line(seq,.0056,'trim')
            for t in (-.396,.442):
                bar(front(t,.009)+Vector((.02,0,.004)),front(t+.17,.171)+Vector((.02,0,.008)),.016,'rubber')
                bar(front(t-.19,.18)+Vector((.02,0,.014)),front(t+.484,.142)+Vector((.02,0,.013)),.023,'rubber')
    for sign in (-1,1):
        def low(x):return (x,sign*y0,z0)
        def high(x):return (x,sign*y1,roofz(x,y1))
        if van:
            mid=.219
            box((a+mid)/2,sign*(y1+.017),.5*(z0+z1),mid-a,.089,z1-z0-.058,paint)
            for i in range(2):
                xc=a+(i+.5)*(mid-a)*.49
                box(xc,sign*(y0+.018),(z0+z1)/2,(mid-a)*.481,.018,z1-z0-.209,'33565a')
                box(xc,sign*(y0+.032),(z0+z1)/2,(mid-a)*.458,.018,z1-z0-.254,paint)
            for j in range(6):box(a+.301,sign*(y0+.053),1.094+.04*j,.312,.019,.018,'iron')
            box(-.71,sign*(y0+.049),1.536,.612,.018,.438,'d8c895')
            for j in range(3):box(-.913+j*.195,sign*(y0+.065),1.531,.074,.021,.362,'a1442d',0,.28)
        else:mid=-.297
        if k not in [1,3]:
            if estate:
                glass([low(a),low(-1.306),high(-1.31),high(c)],False)
                glass([low(-1.306),low(mid),high(mid-.085),high(-1.31)],True)
            else:glass([low(a),low(mid),high(mid-.085),high(c)],bool(s))
        pts=[low(mid),low(b),high(e),high(mid-.085)]
        if k==3:pts[0]=low(a);pts[-1]=high(c)
        glass(pts,sign<0 or s)
        line([low(a),low(b)],.032,'trim')
        for x in ([a+.071,b-.121] if k==3 else [a+.035,mid,b-.071]):
            line([(x,sign*(W-.027),.918),(x,sign*(W+.007),.77),(x,sign*(W+.005),.469),(x+.096,sign*(W-.017),.321)],.012,'seam')
            if x<b-.6 and x>-1.9:
                box(x+.193,sign*(W+.026),.84,.182,.047,.044,'chrome')
                box(x+.206,sign*(W+.046),.821,.129,.027,.02,'rubber')
        if not s or sign>0:
            bar((b-.203,sign*y0,1.01),(b-.18,sign*(W+.147),1.064),.031,'rubber')
            box(b-.173,sign*(W+.185),1.083,.076,.156,.121 if not van else .216,'gum',.11,.12,.19*sign)
    for i in range(14):
        x1=c+(e-c)*i/14;x2=c+(e-c)*(i+1)/14
        for j in range(10):
            if s and 5<=i<10 and j<4:continue
            t=y1*(j/5-1);u=t+y1*.2
            skin([(x,y,roofz(x,y)+.026) for x,y in [(x1,t),(x2,t),(x2,u),(x1,u)]],paint)
    for sign in [-1,1]:
        line([(x,y1*sign,roofz(x,y1)+.022) for x in (c,c+.156,e-.145,e)],.046,'trim' if not van else 'iron')
    if k==0:hood(-L,a,.841,.936,paint)
    if k==3:
        for i in range(9):box((a-L)/2,(i-4)*.174,.732,L+a,.17,.052,'wood')
        for sign in (-1,1):box((a-L)/2,sign*y0,.926,L+a,.066,.26,paint)
        box(-L+.063,0,.939,.1,2*y0,.228,paint)
        pipe(-1.43,.234,.856,.355,.183,'rubber',30)
        pipe(-1.43,.234,.954,.205,.048,'iron',24)
        for i in range(4):box(-1.26,-.374,.816+.038*i,1.395,.119,.052,'wood',.14,.093,.233*i)
        for sign in (-1,1):
            bar((a-.08,sign*.77,1.006),(a-.08,sign*.66,z1-.035),.063,'iron')
            bar((a-.08,sign*.66,z1-.035),(a-.688,sign*.826,1.033),.068,'iron')
        bar((a-.08,-.66,z1-.035),(a-.08,.66,z1-.035),.081,'iron')
    if k==2 and not s:
        for t in (-1,1):
            for y in (-.59,.59):box(-.723+t*.81,y,z1+.088,.092,.056,.182,'iron')
            box(-.723,t*.589,z1+.16,2.01,.037,.063,'chrome')
        for i in range(6):
            box(-1.73+i*.4,0,z1+.14,.042,1.329,.046,'iron')
        for i in range(5):box(-1.013,-.373+i*.086,z1+.272,1.47,.077,.089,'wood',.066,.109,.067*i)
    if van:
        for i in range(6):
            x=-1.978+i*.481
            box(x,0,roofz(x,0)+.028,.051,1.43,.047,paint)
        box(-1.187,.046,roofz(-1.187,0)+.094,.678,.62,.148,'iron')
        for i in range(6):box(-1.437+i*.104,.046,roofz(-1.187,0)+.178,.061,.543,.025,'zinc')
def burnt():
    box(0,0,.109,L*1.875,1.79*W,.207,'ash0')
    for i in range(47):
        x=R.uniform(-L+.26,L-.26);y=R.uniform(-W+.23,W-.26)
        box(x,y,.17+R.random()*.2,R.uniform(.156,.643),.188,.052,R.choice(['iron','ash0','rust','zinc']),R.uniform(-.45,.45),R.uniform(-.45,.45),R.random()*3)
    for side in (-1,1):
        box(0,side*(W-.071),.231,2*L-.313,.139,.186,'rust',.07,.043,.039)
        box(side*(L-.037),0,.211,.12,1.811*W,.143,'iron',.051,.095,.102)
    pipe(-.739,-.41,.481,.296,.166,'hole',24)
    pipe(-.739,-.41,.573,.163,.043,'rust',16)
    scatter(.116,-.806,L,21,'ash0')
for k in (map(int,d.args[1:]) if len(d.args)>1 else range(4)):
    L,W,ax,r,theta,span=[(2.147,.863,1.271,.314,.636,6.52),(2.369,.967,1.473,.357,.733,7.36),(2.263,.872,1.398,.328,.405,6.94),(2.373,.935,1.426,.368,.812,7.18)][k]
    van=k==1;estate=k==2
    d.kind=41+k;d.parts=[];d.mats={};d.setup()
    cam=d.sc.camera;cam.data.ortho_scale=span
    back=d.sc.world.node_tree.nodes.get('Background')
    back.inputs[1].default_value=.594
    bpy.ops.object.light_add(type='AREA',location=(-2,-3,4))
    strip=bpy.context.object
    strip.rotation_euler=(-strip.location).to_track_quat('-Z','Y').to_euler()
    strip.data.energy=128;strip.data.color=(.83,.869,1.);strip.data.shape='RECTANGLE'
    strip.data.size=5;strip.data.size_y=1.32
    vec=Vector((sin(theta),-cos(theta),.594)).normalized()
    cam.location=vec*25+Vector((0,0,span*.166/.86))
    cam.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler()
    d.sc.render.resolution_y=d.sc.render.resolution_x=int(os.getenv('SIZE','576'))
    d.sc.cycles.samples=int(os.getenv('SAMPLES','12'))
    for s in range(3):
        d.begin(s);paint=paints[k] if s<1 else '704a39'
        if s==2:burnt()
        else:body();cabin()
        d.finish(s)
        obj=d.parts[-1];obj.modifiers[0].width=.004
        obj.modifiers[0].limit_method='ANGLE';obj.modifiers[0].angle_limit=.49
    for m in d.mats.values():weather(m)
    for j,obj in enumerate(d.parts):
        for other in d.parts:other.hide_render=other!=obj;other.hide_set(other!=obj)
        if not j:
            bpy.context.view_layer.objects.active=obj;obj.select_set(True)
            bpy.ops.wm.save_as_mainfile(filepath=str(out/(models[k]+'.blend')))
        d.render(f'v{k}-{j}')
        if os.getenv('PREVIEW'):break
