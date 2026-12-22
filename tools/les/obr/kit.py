import bpy, math, random, numpy as np
from math import sin,cos,pi,radians as rad
from mathutils import Vector, Matrix, Euler, noise as mn
R=random.Random(7); XF=[Matrix.Identity(4)]; mats={}
def P(sx,dep): return ((sx-dep)*.7071,(sx+dep)*.7071)
def rgb(h): return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else 0 for i in (0,2,4))+(1,)
class push:
    def __init__(s,x=0,y=0,z=0,rz=0,m=None,sc=1): s.m=m or Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')@Matrix.Scale(sc,4)
    def __enter__(s): XF.append(XF[-1]@s.m)
    def __exit__(s,*a): XF.pop()
# ---------- materiály
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']
        s.pos=s.n('NewGeometry').outputs['Position']; s.rnd=None
    def n(s,k,**p):
        o=s.t.nodes.new('ShaderNode'+k)
        for a,v in p.items(): setattr(o,a,v)
        return o
    def l(s,a,b):
        if hasattr(a,'links') : s.t.links.new(a,b)
        else: b.default_value=a
    def noise(s,sc,det=5,rough=.6,vec=None,dist=0):
        o=s.n('TexNoise'); s.l(vec or s.pos,o.inputs['Vector']); o.inputs['Scale'].default_value=sc;o.inputs['Detail'].default_value=det;o.inputs['Roughness'].default_value=rough;o.inputs['Distortion'].default_value=dist
        return o.outputs[0]
    def ramp(s,f,*st):
        o=s.n('ValToRGB'); s.l(f,o.inputs[0]); e=o.color_ramp.elements
        while len(e)<len(st): e.new(.5)
        for q,(p,c) in zip(e,st): q.position=p; q.color=rgb(c) if isinstance(c,str) else (c,c,c,1)
        return o.outputs[0]
    def math(s,op,a,b=0,clamp=False):
        o=s.n('Math',operation=op,use_clamp=clamp); s.l(a,o.inputs[0]); s.l(b,o.inputs[1]); return o.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        o=s.n('Mix',data_type='RGBA',blend_type=mode)
        q=lambda c: rgb(c) if isinstance(c,str) else (c,c,c,1) if isinstance(c,(int,float)) else c
        s.l(f,o.inputs[0]); s.l(q(a),o.inputs[6]); s.l(q(b),o.inputs[7]); return o.outputs[2]
    def z(s): 
        o=s.n('SeparateXYZ'); s.l(s.pos,o.inputs[0]); return o.outputs
    def rand(s): return s.n('ObjectInfo').outputs['Random']
    def ao(s,d=.35):
        o=s.n('AmbientOcclusion',samples=4); o.inputs['Distance'].default_value=d; return o.outputs['AO']
    def bump(s,h,st=.5,d=.02,prev=None):
        o=s.n('Bump'); o.inputs['Strength'].default_value=st;o.inputs['Distance'].default_value=d; s.l(h,o.inputs['Height'])
        if prev: s.l(prev,o.inputs['Normal'])
        return o.outputs[0]
    def out(s,col,rough=.8,nor=None,metal=0):
        s.l(col,s.b.inputs['Base Color']); s.l(rough,s.b.inputs['Roughness']); s.l(metal,s.b.inputs['Metallic'])
        if nor: s.l(nor,s.b.inputs['Normal'])
        return s.m
    def dirt(s,col,zone=.7,c='241e16',amt=.8):
        "vlhko a hlína dole + usazenina v koutech"
        z=s.z()[2]; g=s.math('SUBTRACT',1,s.math('DIVIDE',z,zone),True)
        g=s.math('MULTIPLY',g,s.ramp(s.noise(3.1),(.3,.2),(.62,1)))
        col=s.mix(s.math('MULTIPLY',g,amt),col,c)
        return s.mix(s.math('MULTIPLY',s.math('SUBTRACT',1,s.ramp(s.ao(),(.25,0),(.85,1))),.75),col,'17130e')
def memo(f):
    def g(*a,**k):
        key=(f.__name__,)+a+tuple(k.items())
        if key not in mats: mats[key]=f(*a,**k)
        return mats[key]
    return g
@memo
def stone(c1='8b8578',c2='5d584e',sc=4,var=.35,b=.6):
    n=N('stone'); a=n.noise(sc,8,.65); f=n.noise(sc*9,4)
    c=n.ramp(a,(.3,c2),(.68,c1)); c=n.mix(.45,c,n.ramp(f,(.3,.25),(.7,1)),'MULTIPLY')
    c=n.mix(var,c,n.ramp(n.rand(),(0,.25),(1,1)),'MULTIPLY'); c=n.dirt(c)
    return n.out(c,.9,n.bump(f,b,.012,n.bump(a,b,.04)))
@memo
def wood(c1='8a6a48',c2='3f2d1e',axis=2,wear=.5):
    n=N('wood'); mp=n.n('Mapping'); tc=n.n('TexCoord'); n.l(tc.outputs['Object'],mp.inputs[0]); s=[16,16,16]; s[axis]=1.1; mp.inputs['Scale'].default_value=s
    off=n.n('CombineXYZ'); n.l(n.math('MULTIPLY',n.rand(),40),off.inputs[0]); n.l(off.outputs[0],mp.inputs['Location'])
    g=n.noise(1,7,.7,mp.outputs[0],.4); c=n.ramp(g,(.28,c2),(.55,c1),(.8,c2))
    c=n.mix(n.math('MULTIPLY',n.ramp(n.noise(2.2),(.45,0),(.7,1)),wear),c,'827a6c')
    c=n.mix(.5,c,n.ramp(n.rand(),(0,.35),(1,1)),'MULTIPLY'); c=n.dirt(c)
    return n.out(c,.82,n.bump(g,.7,.012))
@memo
def paint(col='4f6b66',rust=.5,metal=.25,rough=.5,dark='2a1710'):
    n=N('paint'); a=n.noise(3.4,9,.68); f=n.noise(26,5)
    k=n.ramp(a,(.62-rust*.22,0),(.66-rust*.22,1)); r=n.ramp(f,(.25,dark),(.5,'6b3418'),(.78,'a05a2a'))
    base=n.mix(.4,col,n.ramp(n.noise(1.3),(.3,.35),(.7,1)),'MULTIPLY')
    st=n.n('Mapping'); n.l(n.pos,st.inputs[0]); st.inputs['Scale'].default_value=(9,9,.7)
    base=n.mix(n.ramp(n.noise(1,4,.6,st.outputs[0]),(.56,0),(.72,.7)),base,'4a2a18')
    c=n.dirt(n.mix(k,base,r),.5)
    return n.out(c,n.mix(k,rough,.92),n.bump(f,.35,.008,n.bump(k,.5,.008)),metal)
@memo
def metal(c='3a3a3b',rough=.45,scr=.5):
    n=N('metal'); a=n.noise(7,8,.7); f=n.noise(40,3)
    b=n.mix(n.ramp(a,(.5,0),(.75,scr)),c,'8d8a84'); b=n.dirt(b,.3)
    return n.out(b,n.ramp(a,(.3,rough+.2),(.7,rough-.12)),n.bump(f,.2,.004),.75)
def wallcoord(n):
    "x+y,z – funguje na obou viditelných stěnách"
    p=n.z(); c=n.n('CombineXYZ'); g=n.n('NewGeometry'); s=n.n('SeparateXYZ'); n.l(g.outputs['True Normal'],s.inputs[0])
    k=n.math('GREATER_THAN',n.math('ABSOLUTE',s.outputs[0]),.6)
    m=n.n('Mix',data_type='FLOAT'); n.l(k,m.inputs[0]); n.l(p[0],m.inputs[2]); n.l(p[1],m.inputs[3])
    n.l(m.outputs[0],c.inputs[0]); n.l(p[2],c.inputs[1]); return c.outputs[0]
@memo
def masonry(plaster='b7a888',cover=.62,b1='8d4a33',b2='5f2f22',stain='4b463b'):
    n=N('masonry'); v=wallcoord(n)
    w=n.n('VectorMath',operation='ADD'); nn=n.n('TexNoise'); nn.inputs['Scale'].default_value=9; n.l(n.pos,nn.inputs['Vector'])
    sc=n.n('VectorMath',operation='SCALE'); n.l(nn.outputs[1],sc.inputs[0]); sc.inputs['Scale'].default_value=.022; n.l(v,w.inputs[0]); n.l(sc.outputs[0],w.inputs[1])
    br=n.n('TexBrick'); n.l(w.outputs[0],br.inputs['Vector']); br.inputs['Scale'].default_value=1
    for k,x in {'Brick Width':.27,'Row Height':.092,'Mortar Size':.009,'Mortar Smooth':.25,'Bias':-.1}.items(): br.inputs[k].default_value=x
    br.inputs['Color1'].default_value=rgb(b1);br.inputs['Color2'].default_value=rgb(b2);br.inputs['Mortar'].default_value=rgb('8a8171')
    f=n.noise(22,6,.7); c=n.mix(.7,br.outputs[0],n.ramp(f,(.28,.35),(.7,1)),'MULTIPLY')
    c=n.mix(n.ramp(n.noise(.9,4),(.5,0),(.75,.55)),c,'2c211b')
    h=n.math('MULTIPLY',br.outputs[1],-1); nor=n.bump(f,.35,.01,n.bump(h,.9,.02))
    if cover:
        z=n.z()[2]; big=n.noise(.75,9,.62,None,.3)
        big=n.math('ADD',big,n.math('MULTIPLY',n.math('SUBTRACT',.9,z,True),.16)) # dole opadává víc
        k=n.ramp(big,(cover-.012,0),(cover+.004,1)); rim=n.ramp(big,(cover-.05,0),(cover-.012,1))
        pc=n.mix(.5,plaster,n.ramp(n.noise(2.2,8,.7),(.3,.35),(.72,1)),'MULTIPLY')
        st=n.n('Mapping'); n.l(n.pos,st.inputs[0]); st.inputs['Scale'].default_value=(5,5,.35)
        pc=n.mix(n.ramp(n.noise(1,6,.65,st.outputs[0]),(.47,0),(.75,.8)),pc,stain)
        cr=n.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); n.l(w.outputs[0],cr.inputs['Vector']); cr.inputs['Scale'].default_value=1.1
        ck=n.math('MULTIPLY',n.ramp(cr.outputs[0],(0,1),(.012,0)),n.ramp(n.noise(.6),(.48,0),(.56,1)))
        pc=n.mix(ck,pc,'2b261f'); pc=n.mix(n.math('MULTIPLY',rim,.55),pc,'d3c7ac')
        c=n.mix(k,pc,c)
        nor=n.bump(n.math('SUBTRACT',1,k),1,.05,n.bump(n.mix(k,n.noise(14,6),n.math('ADD',h,n.math('MULTIPLY',f,.3))),.6,.018))
    return n.out(n.dirt(c,1.0,'2b2c1c'),.92,nor)
@memo
def tile(c1='9a4b30',c2='4d251b',moss=.5):
    n=N('tile'); a=n.noise(6,7,.7); c=n.ramp(n.rand(),(0,c2),(.45,c1),(.8,'7d3f2b'),(1,'6f5a4a'))
    c=n.mix(.65,c,n.ramp(a,(.3,.3),(.7,1)),'MULTIPLY'); c=n.mix(n.math('MULTIPLY',n.ramp(n.noise(1.4,8,.7),(.52,0),(.62,1)),moss),c,n.ramp(n.noise(40),(.3,'2f3517'),(.7,'636a2c')))
    c=n.mix(n.math('SUBTRACT',1,n.ramp(n.ao(.12),(.2,0),(.9,1))),c,'120d0a')
    return n.out(c,.88,n.bump(a,.6,.012))
@memo
def plain(c,rough=.8,metalv=0,var=.3,sc=12,b=.4,sss=0):
    n=N('plain'); a=n.noise(sc,6,.65); k=n.mix(var*1.4,c,n.ramp(a,(.3,.2),(.7,1)),'MULTIPLY')
    k=n.mix(n.math('MULTIPLY',n.math('SUBTRACT',1,n.ramp(n.ao(.15),(.2,0),(.9,1))),.6),k,'0d0b09')
    if sss: n.b.inputs['Subsurface Weight'].default_value=sss; n.b.inputs['Subsurface Radius'].default_value=(.05,.02,.01)
    return n.out(k,rough,n.bump(a,b,.01),metalv)
@memo
def leaf(c1='4a5a24',c2='23300f',c3='7b6a2c'):
    n=N('leaf'); c=n.ramp(n.rand(),(0,c2),(.6,c1),(1,c3)); n.b.inputs['Subsurface Weight'].default_value=0
    return n.out(n.mix(.4,c,n.ramp(n.noise(9),(.3,.4),(.7,1)),'MULTIPLY'),.7)
@memo
def glow(c,s):
    n=N('glow'); n.b.inputs['Emission Color'].default_value=rgb(c); n.b.inputs['Emission Strength'].default_value=s; return n.out(rgb('000000'),.6)
@memo
def glass(c='10181a'):
    n=N('glass'); a=n.noise(5,6); return n.out(n.mix(n.ramp(a,(.45,0),(.75,.5)),c,'5c5a4d'),n.ramp(a,(.4,.08),(.7,.6)))
@memo
def litglass(c='ffb562',s=2.2):
    n=N('lit'); a=n.noise(2.3,5); n.l(n.ramp(a,(.3,'5a2a0c'),(.7,c)),n.b.inputs['Emission Color']); n.b.inputs['Emission Strength'].default_value=s; return n.out(rgb('100c08'),.25)
@memo
def stripes(a='c9982c',b='1c1a18',k=3.2):
    n=N('stripes'); p=n.z(); v=n.math('ADD',n.math('ADD',p[0],p[1]),p[2]); f=n.math('GREATER_THAN',n.math('FRACT',n.math('MULTIPLY',v,k)),.5)
    c=n.mix(f,a,b); d=n.noise(5,8,.7); c=n.mix(n.ramp(d,(.5,0),(.6,.85)),c,'5b4a3b'); return n.out(n.dirt(c,.4),.75,n.bump(d,.4,.01))
# ---------- geometrie
def add(me,mat,m=None,smooth=False,name='o'):
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    o.matrix_world=XF[-1]@(m or Matrix.Identity(4))
    if mat and not me.materials: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def T(x,y,z,rx=0,ry=0,rz=0): return Matrix.Translation((x,y,z))@Euler((rx,ry,rz)).to_matrix().to_4x4()
def bev(o,w,seg=2):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'; b.harden_normals=False
    return o
def box(x,y,z,w,d,h,mat,rx=0,ry=0,rz=0,b=.012,seg=2):
    v=[(i*w/2,j*d/2,k*h/2) for k in(-1,1) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
    me=bpy.data.meshes.new('b'); me.from_pydata(v,[],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    o=add(me,mat,T(x,y,z,rx,ry,rz))
    return bev(o,min(b,min(w,d,h)*.3),seg) if b else o
def lathe(prof,mat,m,n=24,smooth=True,ang=35):
    v=[];f=[]
    for r,z in prof: v+=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z) for i in range(n)]
    for k in range(len(prof)-1): f+=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for i in range(n)]
    f+=[tuple(reversed(range(n))),tuple(range((len(prof)-1)*n,len(prof)*n))]
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); o=add(me,mat,m,smooth)
    if smooth: me.set_sharp_from_angle(angle=rad(ang))
    return o
def cyl(x,y,z,r,h,mat,rx=0,ry=0,rz=0,n=20,r2=None,b=.01):
    r2=r if r2 is None else r2; b=min(b,h*.3)
    return lathe([(max(r-b,.001),-h/2),(r,-h/2+b),(r2,h/2-b),(max(r2-b,.001),h/2)],mat,T(x,y,z,rx,ry,rz),n)
def tube(pts,r,mat,n=8,taper=1):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=max(1,n//4); s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for i,(q,p) in enumerate(zip(s.points,pts)): q.co=(*p,1); q.radius=1+(taper-1)*i/max(1,len(pts)-1)
    c.use_fill_caps=True; s.use_smooth=True; c.materials.append(mat); o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); o.matrix_world=XF[-1].copy(); return o
def beam(a,b,w,h,mat):
    a,b=Vector(a),Vector(b); d=b-a; q=d.to_track_quat('X','Z'); m=Matrix.Translation((a+b)/2)@q.to_matrix().to_4x4(); o=box(0,0,0,d.length,w,h,mat); o.matrix_world=XF[-1]@m; return o
def rock(rs=1,sub=2,seed=0,jag=.35):
    import bmesh
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    for v in bm.verts: v.co*=1+jag*mn.noise(v.co*1.3+Vector((seed*7.1,0,0)))+jag*.5*mn.noise(v.co*3.1+Vector((0,seed*3.3,0)))
    me=bpy.data.meshes.new('r'); bm.to_mesh(me); return me
def cutter(o,cs):
    for c in cs:
        c.hide_render=True; m=o.modifiers.new('c','BOOLEAN'); m.object=c; m.operation='DIFFERENCE'; m.solver='EXACT'
def lump(x,y,z,sx,sy,sz,seed):
    return add(rock(1,3,seed,.55),stone(),T(x,y,z)@Matrix.Diagonal((sx,sy,sz,1)))
def prism(poly,axis,a,b,mat):
    "poly (u,z) vytažený podél osy axis od a do b"
    n=len(poly); pt=(lambda u,z,t:(u,t,z)) if axis=='y' else (lambda u,z,t:(t,u,z))
    v=[pt(u,z,a) for u,z in poly]+[pt(u,z,b) for u,z in poly]; f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i+n,(i+1)%n+n,(i+1)%n,i) for i in range(n)]
    me=bpy.data.meshes.new('p'); me.from_pydata(v,[],f); import bmesh
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); return add(me,mat)
protos={}
def scatter(key,make,pts):
    "make(i)->mesh, pts=[(matrix)]"
    if key not in protos: protos[key]=[make(i) for i in range(5)]
    for m in pts: 
        o=bpy.data.objects.new('s',R.choice(protos[key])); bpy.context.scene.collection.objects.link(o); o.matrix_world=XF[-1]@m
def brickmesh(mat):
    def f(i):
        me=rock(1,1,i,.12); 
        for v in me.vertices:
            v.co=Vector([max(-.72,min(.72,c)) for c in v.co]); v.co=Vector((v.co.x*.17,v.co.y*.085,v.co.z*.055))
        me.materials.append(mat); return me
    return f
def rockmesh(mat):
    def f(i): me=rock(1,2,i+3,.6); me.materials.append(mat); return me
    return f
def tuft(mat,h=.32,n=16,w=.012):
    def f(i):
        r=random.Random(i); v=[];fc=[]
        for _ in range(n):
            a=r.random()*2*pi; l=h*r.uniform(.4,1.15); lean=r.uniform(.1,.7)*l; x,y=r.gauss(0,.05),r.gauss(0,.05); dx,dy=cos(a),sin(a); k=len(v)
            v+=[(x-dy*w,y+dx*w,0),(x+dy*w,y-dx*w,0),(x+dx*lean*.35+dy*w*.7,y+dy*lean*.35-dx*w*.7,l*.6),(x+dx*lean*.35-dy*w*.7,y+dy*lean*.35+dx*w*.7,l*.6),(x+dx*lean,y+dy*lean,l)]
            fc+=[(k,k+1,k+2,k+3),(k+3,k+2,k+4)]
        me=bpy.data.meshes.new('g'); me.from_pydata(v,[],fc); me.materials.append(mat); return me
    return f
def leafmesh(mat):
    def f(i):
        s=.055+.012*i; me=bpy.data.meshes.new('lf'); me.from_pydata([(0,-s,0),(s*.8,-.1*s,.012),(0,s*1.1,0),(-s*.8,-.1*s,.012),(0,0,-.008)],[],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)]); me.materials.append(mat); return me
    return f
def rubble(x,y,rx,ry,n,mat,big=None,h=.35):
    pts=[]
    for _ in range(n):
        a,b=R.gauss(0,.45),R.gauss(0,.45); z=max(0,h*(1-(a*a+b*b)*1.6))*R.random()+.04
        pts.append(T(x+a*rx,y+b*ry,z,R.random()*6,R.random()*6,R.random()*6)@Matrix.Scale(R.uniform(.7,1.15),4))
    scatter(('br',mat.name),brickmesh(mat),pts)
    if big:
        scatter(('rk',big.name),rockmesh(big),[T(x+R.gauss(0,.4)*rx,y+R.gauss(0,.4)*ry,.05,R.random()*6,R.random()*6,0)@Matrix.Scale(R.uniform(.04,.2),4) for _ in range(n//2)])
def ivy(face,u0,z0,steps,W,D,mat,spread=.25,up=.8,o=.0):
    pts=[]
    for br in range(steps):
        u,z=u0+R.gauss(0,spread),z0; a=pi/2+R.gauss(0,.5)
        for i in range(R.randint(18,46)):
            a+=R.gauss(0,.28); a=a*.93+pi/2*.07; u+=cos(a)*.075; z+=sin(a)*.075*up
            for _ in range(3):
                uu,zz,oo=u+R.gauss(0,.09),max(.05,z+R.gauss(0,.09)),o+R.uniform(.02,.1)
                m=(T(uu,-D/2-oo,zz,pi/2+R.gauss(.35,.35),R.gauss(0,.4),0) if face=='y' else T(W/2+oo,uu,zz,pi/2+R.gauss(.35,.35),0,pi/2+R.gauss(0,.4)))
                pts.append(m@Matrix.Rotation(R.random()*6,4,'Z')@Matrix.Scale(R.uniform(.7,1.35),4))
    scatter(('ivy',mat.name),leafmesh(mat),pts)
# ---------- postavy: spojité těleso z kapslí -> síť
def sdf(prims,mat,k=.05,res=.014,disp=None,cut=()):
    from skimage.measure import marching_cubes
    lo=np.min([np.minimum(p[0],p[1])-max(p[2],p[3]) for p in prims],0)-.08; hi=np.max([np.maximum(p[0],p[1])+max(p[2],p[3]) for p in prims],0)+.08
    ax=[np.arange(l,h,res,dtype=np.float32) for l,h in zip(lo,hi)]; X=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    def cap(p):
        a,b=np.array(p[0],np.float32),np.array(p[1],np.float32); ab=b-a; t=np.clip(((X-a)@ab)/max(1e-9,ab@ab),0,1)
        return np.linalg.norm(X-a-t[...,None]*ab,axis=-1)-(p[2]+(p[3]-p[2])*t)
    d=None
    for p in prims:
        e=cap(p)
        if d is None: d=e
        else:
            kk=p[4] if len(p)>4 else k; h=np.clip(.5+.5*(d-e)/kk,0,1); d=d*(1-h)+e*h-kk*h*(1-h)
    for p in cut: d=np.maximum(d,-cap(p))
    if disp is not None: d=d+disp(X)
    v,f,_,_=marching_cubes(d,0,spacing=(res,)*3); v+=lo
    me=bpy.data.meshes.new('sdf'); me.from_pydata(v.tolist(),[],f[:,::-1].tolist()); return add(me,mat,None,True)
def folds(a=.012,s=22,seed=0):
    def f(X):
        x,y,z=X[...,0],X[...,1],X[...,2]; w=1.7*np.sin(7*x+seed)+1.3*np.sin(8*y+2*seed)
        return a*(np.sin(s*z+w*2)*np.sin(9*x+5*y+seed)+.5*np.sin(s*1.9*z+3*w+12*x))
    return f
# ---------- terén, světlo, kamera
def ground(size,height,mat,n=330):
    me=bpy.data.meshes.new('g'); v=[];s=size
    for j in range(n):
        for i in range(n):
            x,y=(i/(n-1)-.5)*2*s,(j/(n-1)-.5)*2*s; v.append((x,y,height(x,y)))
    me.from_pydata(v,[],[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]); return add(me,mat,None,True)
def light(kind,loc,energy,col,size=.2,to=None,**k):
    d=bpy.data.lights.new('l',kind); d.energy=energy; d.color=rgb(col)[:3]
    if kind=='SUN': d.angle=size
    elif kind=='AREA': d.size=size
    else: d.shadow_soft_size=size
    for a,b in k.items(): setattr(d,a,b)
    o=bpy.data.objects.new('l',d); bpy.context.scene.collection.objects.link(o); o.location=XF[-1]@Vector(loc)
    if to is not None: o.rotation_euler=((XF[-1]@Vector(to))-o.location).to_track_quat('-Z','Y').to_euler()
    return o
def start(sky,strength,ortho=17,look=(0,0,2),res=(1080,1440)):
    bpy.ops.wm.read_factory_settings(use_empty=True); mats.clear(); protos.clear(); sc=bpy.context.scene
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=rgb(sky); bg.inputs[1].default_value=strength
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=ortho; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
    vec=Vector((1,-1,.839)).normalized(); o.location=Vector(look)+vec*40; o.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler(); c.clip_end=200
    sc.render.resolution_x,sc.render.resolution_y=res; return sc
def shot(path,scale=100,samples=64,crop=None):
    import time; t=time.time(); sc=bpy.context.scene; sc.render.resolution_percentage=scale; sc.cycles.samples=samples; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03
    sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=2; sc.cycles.sample_clamp_indirect=4
    sc.render.use_border=bool(crop); sc.render.use_crop_to_border=bool(crop)
    if crop: sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=crop
    sc.render.image_settings.file_format='PNG'; sc.render.filepath=path; bpy.ops.render.render(write_still=True); print('RENDER',path,round(time.time()-t,1),'s',flush=True)
def project(p):
    from bpy_extras.object_utils import world_to_camera_view as w
    bpy.context.view_layer.update(); q=w(bpy.context.scene,bpy.context.scene.camera,Vector(p)); return q.x,1-q.y
