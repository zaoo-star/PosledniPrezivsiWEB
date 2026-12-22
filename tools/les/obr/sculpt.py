"Společný základ: tělo z kapslí v souřadnicích kloubů -> jemná síť, váhy dvou kostí, textura z Blenderu, export pro tela.js"
import sys,struct,gzip,base64,re,math,random,time; 
import numpy as np
from math import sin,cos,pi
from scipy.ndimage import map_coordinates
from rd import *
rs=np.random.RandomState(4); G=[rs.rand(48,48,48).astype(np.float32) for _ in range(4)]
def nz(p,f,k=0): return map_coordinates(G[k],(np.asarray(p)*f).T+17.3*k,order=3,mode='grid-wrap',prefilter=False)
def fbm(p,f,o=4,k=0): return sum(nz(p,f*2**i,(k+i)%4)*.5**i for i in range(o))/sum(.5**i for i in range(o))
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
class Char:
    def __init__(s,group,name):
        s.group,s.name=group,name; s.raw=load(group,name); s.src=parse(s.raw); s.M=mats(s.src['pose'][0]); s.prims=[]; s.cuts=[]; s.pieces=[]
    def w(s,b,p): return (getattr(s,'S',s.M)[b]@np.array([*p,1.]))[:3]
    def sc(s,b): return float(np.cbrt(abs(np.linalg.det(s.M[b][:3,:3]))))
    def cap(s,b,a,c,r1,r2=None,k=.035,g='skin',cut=False):
        r2=r1 if r2 is None else r2; q=s.sc(b); (s.cuts if cut else s.prims).append((b,s.w(b,a),s.w(b,c),r1*q,r2*q,k,g))
    @staticmethod
    def dist(X,p):
        a,c=p[1],p[2]; ab=c-a; t=np.clip(((X-a)@ab)/max(1e-9,ab@ab),0,1); return np.linalg.norm(X-a-t[...,None]*ab,axis=-1)-(p[3]+(p[4]-p[3])*t)
    def field(s,X,sel=None,grow=0):
        d=np.full(X.shape[:-1],9.,np.float32)
        for p in s.prims:
            if sel and not sel(p): continue
            lo=np.minimum(p[1],p[2])-max(p[3],p[4])-.1; hi=np.maximum(p[1],p[2])+max(p[3],p[4])+.1
            m=np.all((X>lo)&(X<hi),axis=-1)
            if not m.any(): continue
            e=s.dist(X[m],p)-grow; k=p[5]; o=d[m]; h=np.clip(.5+.5*(o-e)/k,0,1); d[m]=o*(1-h)+e*h-k*h*(1-h)
        for p in s.cuts:
            if sel: continue
            e=-s.dist(X,p); k=p[5]; h=np.clip(.5-.5*(d-e)/k,0,1); d=d*(1-h)+e*h+k*h*(1-h)
        return d
    def mesh(s,res,sel=None,grow=0,disp=None,clip=None):
        from skimage.measure import marching_cubes
        ps=[p for p in s.prims if not sel or sel(p)]; pad=.05+grow
        lo=np.min([np.minimum(p[1],p[2])-max(p[3],p[4]) for p in ps],0)-pad; hi=np.max([np.maximum(p[1],p[2])+max(p[3],p[4]) for p in ps],0)+pad; lo[2]=max(lo[2],-.02)
        ax=[np.arange(l,h,res,dtype=np.float32) for l,h in zip(lo,hi)]; X=np.stack(np.meshgrid(*ax,indexing='ij'),-1); d=s.field(X,sel,grow)
        d=np.maximum(d,.002-X[...,2])
        if clip is not None: 
            m=np.abs(d)<.12; d[m]=np.maximum(d[m],clip(X[m]))
        if disp is not None:
            m=np.abs(d)<.03; d[m]+=disp(X[m])
        v,f,_,_=marching_cubes(d,0,spacing=(res,)*3); return v+lo,f[:,::-1]
    def weights(s,V,soft=.022,sel=None):
        nb=s.src['nb']; D=np.full((len(V),nb),9.)
        for p in s.prims:
            if sel and not sel(p): continue
            D[:,p[0]]=np.minimum(D[:,p[0]],s.dist(V,p))
        W=np.exp(-(D-D.min(1,keepdims=True))/soft); o=np.argsort(-W,1)[:,:2]; w=np.take_along_axis(W,o,1); w/=w.sum(1,keepdims=True); return o,w[:,1]
    def piece(s,b,V,F,mat,emit=0,local=True):
        V=np.asarray(V,float); 
        if local: m=getattr(s,'S',s.M)[b]; V=(m[:3,:3]@V.T).T+m[:3,3]
        s.pieces.append((b,V,F,mat,emit))
def horn(a,d,w,bend=(0,0,0),n=8,m=6,tw=.08,seed=0):
    r=random.Random(seed); a,d,bend=map(lambda q:np.array(q,float),(a,d,bend)); L=np.linalg.norm(d); t=d/L; u=np.cross(t,(0.3,.2,1) if abs(t[2])<.9 else (1,0,0)); u/=np.linalg.norm(u); v=np.cross(t,u); V=[];F=[]
    for j in range(m+1):
        q=j/m; c=a+d*q+bend*q*q*L; rr=w*(1-q)**.75*(1+.1*(j%2))+.0006
        V+=[c+rr*(1+tw*r.uniform(-1,1))*(cos(2*pi*i/n)*u+sin(2*pi*i/n)*v) for i in range(n)]
    for j in range(m): F+=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n)]
    F.append(tuple(range(m*n,m*n+n))); return V,F
def ball(c,r,n=10,m=7,sq=(1,1,1)):
    V=[(c[0]+r*sq[0]*sin(pi*j/m)*cos(2*pi*i/n),c[1]+r*sq[1]*sin(pi*j/m)*sin(2*pi*i/n),c[2]+r*sq[2]*cos(pi*j/m)) for j in range(m+1) for i in range(n)]
    return V,[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(m) for i in range(n)]
def ring(path,r,n=6,close=True,flat=1):
    P=[np.array(p,float) for p in path]; m=len(P); V=[];F=[]; up=np.array((0,0,1.))
    for i in range(m):
        t=P[(i+1)%m if close else min(m-1,i+1)]-P[i-1 if close or i else 0]; t/=np.linalg.norm(t); u=np.cross(t,up); u/=max(1e-6,np.linalg.norm(u)); v=np.cross(u,t)
        V+=[P[i]+r*(cos(2*pi*j/n)*u+flat*sin(2*pi*j/n)*v) for j in range(n)]
    for i in range(m if close else m-1): F+=[(i*n+j,i*n+(j+1)%n,(i+1)%m*n+(j+1)%n,(i+1)%m*n+j) for j in range(n)]
    return V,F
def slab(w,d,h,m4,bev=.2):
    b=min(w,d,h)*bev; V=[];
    for z,q in ((-h/2,b),(-h/2+b,0),(h/2-b,0),(h/2,b)):
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): V.append((sx*(w/2-q),sy*(d/2-q),z))
    F=[(3,2,1,0),(12,13,14,15)]+[(j*4+i,j*4+(i+1)%4,(j+1)*4+(i+1)%4,(j+1)*4+i) for j in range(3) for i in range(4)]
    V=np.array(V); return (m4[:3,:3]@V.T).T+m4[:3,3],F
def rt(x,y,z,rx=0,ry=0,rz=0):
    from scipy.spatial.transform import Rotation as Q; m=np.eye(4); m[:3,:3]=Q.from_euler('xyz',(rx,ry,rz)).as_matrix(); m[:3,3]=(x,y,z); return m
# ---------------- Blender: zjednodušení, UV, pečení, export
def bake(ch,layers,out,mats_,tex=1024,soft=.022):
    """layers: [(jméno, V, F, materiál, cílový počet trojúhelníků, sel)]"""
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'
    import kit; kit.mats.clear(); M={k:f() for k,f in mats_.items()}
    def mk(n,V,F,m,smooth=True):
        me=bpy.data.meshes.new(n); me.from_pydata(np.asarray(V).tolist(),[],[list(map(int,f)) for f in F]); me.materials.append(m); me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); return o
    his=[];los=[];tag=[]
    for i,(n,V,F,mat,target,sel) in enumerate(layers):
        h=mk('hi'+n,V,F,M[mat]); his.append(h); l=h.copy(); l.data=h.data.copy(); l.name='lo'+n; sc.collection.objects.link(l)
        bpy.context.view_layer.objects.active=l; m=l.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/len(F)); bpy.ops.object.modifier_apply(modifier='d'); los.append(l); tag.append(('L',i))
    for j,(b,V,F,mat,emit) in enumerate(ch.pieces):
        h=mk(f'hp{j}',V,F,M[mat]); l=mk(f'lp{j}',V,F,M[mat]); his.append(h); los.append(l); tag.append(('P',j))
        for o in (h,l): o.data.set_sharp_from_angle(angle=.9)
    for t,l in zip(tag,los):
        a=l.data.attributes.new('tag','INT','FACE'); a.data.foreach_set('value',[(0 if t[0]=='L' else 1000)+t[1]]*len(l.data.polygons))
    def join(obs,name):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=name; return o
    lo=join(los,'LO'); hi=join(his,'HI'); bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active=lo
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.004,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    im=bpy.data.images.new('b',tex,tex,alpha=False,float_buffer=False); im.generated_color=(.2,.17,.14,1); bm=bpy.data.materials.new('bk'); bm.use_nodes=True; nd=bm.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; bm.node_tree.nodes.active=nd
    lo.data.materials.clear(); lo.data.materials.append(bm); hi.select_set(True); bpy.context.view_layer.objects.active=lo
    sc.cycles.samples=24; sc.render.bake.use_selected_to_active=True; sc.render.bake.cage_extrusion=.012; sc.render.bake.max_ray_distance=.03; sc.render.bake.margin=6
    t=time.time(); bpy.ops.object.bake(type='EMIT'); a=np.array(im.pixels[:],np.float32).reshape(tex,tex,4)[::-1].copy()
    # výška pro reliéf ve shaderu
    for m in M.values(): 
        n=m.node_tree; e=n.nodes['EM']; n.links.new(n.nodes['HGT'].outputs[0],e.inputs[0])
    im2=bpy.data.images.new('h',tex,tex,alpha=False,is_data=True); nd.image=im2; bpy.ops.object.bake(type='EMIT'); hgt=np.array(im2.pixels[:],np.float32).reshape(tex,tex,4)[::-1][...,0]
    print('bake',round(time.time()-t),'s')
    from PIL import Image
    import cv2; cc=np.clip(a[...,:3],0,1).astype(np.float32); cc=cc+.75*(cc-cv2.GaussianBlur(cc,(0,0),2.2))+.6*(cc-cv2.GaussianBlur(cc,(0,0),9)); cc=np.clip(cc,0,1)**1.5*np.array([.92,.83,.82]); lum=cc.mean(-1,keepdims=True); cc=np.clip(lum+(cc-lum)*.86,0,1); cc=np.clip(cc+(np.random.RandomState(1).normal(0,.022,cc.shape[:2]))[...,None],0,1)
    rgba=np.dstack([cc*255,110+145*np.clip(hgt,0,1)]).astype(np.uint8); Image.fromarray(rgba,'RGBA').save(out+'.webp',quality=76,method=6,alpha_quality=35)
    Image.fromarray(rgba[...,:3]).save(out+'_c.png')
    # --- export
    me=lo.data; me.calc_loop_triangles(); uv=me.uv_layers.active.data; tg=me.attributes['tag'].data; hv=hi.data; bvh=BVHTree.FromObject(hi,bpy.context.evaluated_depsgraph_get())
    hn=hv.vertices; key={};P=[];Nn=[];U=[];T=[];Bt=[]; cn=me.corner_normals
    for tr in me.loop_triangles:
        g=tg[tr.polygon_index].value; q=[]
        for li in tr.loops:
            vi=me.loops[li].vertex_index; u=uv[li].uv; nn=cn[li].vector; nk=(round(nn.x,1),round(nn.y,1),round(nn.z,1)) if g>=1000 else 0
            kk=(vi,round(u.x*8192),round(u.y*8192),nk)
            if kk not in key:
                key[kk]=len(P); co=me.vertices[vi].co; P.append(tuple(co)); U.append((u.x,1-u.y)); T.append(g)
                Nn.append(tuple(nn))
            q.append(key[kk])
        if len(set(q))==3: Bt.append(q)
    P=np.array(P);Nn=np.array(Nn);U=np.array(U);T=np.array(T); nv=len(P); b1=np.zeros(nv,int);b2=np.zeros(nv,int);w2=np.zeros(nv);em=np.zeros(nv,int);col=np.full((nv,3),150)
    for i,L in enumerate(layers):
        m=T==i
        if m.any(): o,w=ch.weights(P[m],soft,L[5]); b1[m],b2[m],w2[m]=o[:,0],o[:,1],w
    for j,(b,V,F,mat,emit) in enumerate(ch.pieces):
        m=T==1000+j; 
        if isinstance(b,tuple): o,w=ch.weights(P[m],soft); b1[m],b2[m],w2[m]=o[:,0],o[:,1],w
        else: b1[m]=b2[m]=b
        if emit: em[m]=255; col[m]=emit; U[m]=0
    # do prostoru první kosti; u druhé počítá shader s posunutím z klidové pózy
    inv=np.linalg.inv(ch.M); loc=P; ln=Nn
    S=ch.src; hd=S['hdr']; head=struct.pack('<HHHBBBBBx',nv,len(Bt),S['nb'],S['nf'],*hd[:3],9)
    dt=np.dtype([('p','<i2',3),('b','u1'),('ao','u1'),('n','i1',3),('e','u1'),('c','u1',3),('m','u1')]); v=np.zeros(nv,dt); v['p']=np.round(loc*8192).clip(-32767,32767); v['b']=b1; v['ao']=235; v['n']=np.round(ln*127); v['e']=em; v['c']=col
    assert nv<65536 and np.abs(loc).max()<4
    ex=np.zeros(nv,[('u','<u2',2),('b','u1'),('w','u1'),('x','u1',2)]); ex['u']=np.round(U*65535); ex['b']=b2; ex['w']=np.round(w2*255)
    raw=head+ch.raw[12:12+S['nf']*S['nb']*20]+v.tobytes()+np.array(Bt,'<u2').tobytes()+ex.tobytes(); gz=gzip.compress(raw,7,mtime=0); open(out+'.gz','wb').write(gz); print(ch.name,'vrcholy',nv,'troj',len(Bt),'gz',len(gz),'max kost',b1.max())
def bmat(name,build):
    "materiál jen pro pečení: build(N)->(barva,výška)"
    def f():
        from kit import N
        n=N(name); c,h=build(n); e=n.n('Emission'); e.name='EM'; n.l(c,e.inputs[0]); hh=n.math('ADD',h,0); hh.node.name='HGT'
        o=[x for x in n.t.nodes if x.type=='OUTPUT_MATERIAL'][0]; n.t.links.new(e.outputs[0],o.inputs[0]); return n.m
    return f
def cav(n): return n.n('NewGeometry').outputs['Pointiness']
