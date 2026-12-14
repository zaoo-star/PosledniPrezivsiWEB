"""Export součástí s kloubovými transformacemi z Blenderu do hry.
python3 tools/les/kostry.py [adresář pro mezivýsledky]
Balíčky se načítají jednotlivě podle postav viditelných v dané oblasti.
"""
import base64
import concurrent.futures
import gzip
import math
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

folder=Path(__file__).resolve().parent
assets=folder.parents[1]/'hra'/'rez'
groups={
    'hrdina': ['hlava'+str(i) for i in range(10)]+[a+'-'+b for a in ('kosile','kuze','vesta','oblek','plat','ruce','boty') for b in 'mz'],
    'lide': 'tulak hlidka zena lecitel kupec mechanik rosa postacka technik hostinsky'.split(),
    'lidstvo': 'lapka vojak chodec obr kralovna stin general vedec'.split(),
    'zvirata': 'pes divoky vlk bestie krysa kocka jester zaba medved hydra ryba'.split(),
    'tvory': 'had vran netopyr stroj vez pavouk cerv dron'.split()
}

def sample(scene):
    import bpy
    bpy.context.view_layer.update()
    return {o:o.matrix_world.copy() for o in scene.objects if not o.hide_render and o.type in ('MESH','CURVE','EMPTY')}

def save(name,frames,out,rig=None):
    """První snímek určí místní prostor sítí. Pohyblivé díly dostanou vlastní kloub."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    import numpy as np
    deps=bpy.context.evaluated_depsgraph_get()
    rest=frames[0]
    bones=[]
    def index(b):
        if b not in bones:bones.append(b)
        return bones.index(b)
    def tag(text):
        return next((index(a) for a in rest if a.name==text),255)
    skull=tag('Kapuce') if rig else 255
    trunk=tag('Trup') if rig else 255
    hand=index(rig[1][5]) if rig else 255
    verts=[];norms=[];tris=[];info=[]
    for o,matrix in rest.items():
        if o.type=='EMPTY':continue
        parent=o.parent
        if not parent or parent not in rest:parent=o
        local=rest[parent].inverted_safe()@matrix
        for frame in frames[1:]:
            delta=frame[parent]@local-frame[o]
            if any(abs(x)>.0001 for row in delta for x in row):
                parent=o
                break
        bone=index(parent)
        ob=o.evaluated_get(deps)
        mesh=ob.to_mesh()
        mesh.calc_loop_triangles()
        offs=len(verts)
        tris.extend(tuple(offs+j for j in t.vertices) for t in mesh.loop_triangles)
        mat=o.active_material
        rgb=bytes.fromhex(mat.name[:6])
        sh=mat.node_tree.nodes.get('Principled BSDF').inputs
        emit=min(255,round(sh['Emission Strength'].default_value*120))
        metal=round(sh['Metallic'].default_value*255)
        normal=matrix.to_3x3().inverted_safe().transposed()
        inv=rest[parent].inverted_safe()
        tolocal=rest[parent].to_3x3().transposed()
        for v in mesh.vertices:
            p=matrix@v.co
            n=(normal@v.normal).normalized()
            verts.append(p);norms.append(n)
            info.append((bone,inv@p,(tolocal@n).normalized(),rgb,metal,emit))
        ob.to_mesh_clear()
    assert 0<len(bones)<=56 and len(verts)<65536 and len(tris)<65536
    # Měkké kontaktní stínování v záhybech a na styku dílů.
    tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
    rays=[Vector((math.cos(i*2.4),math.sin(i*2.4),.15+i*.092)).normalized() for i in range(8)]
    raw=bytearray(struct.pack('<HHHBBBBxx',len(verts),len(tris),len(bones),len(frames),hand,skull,trunk))
    for f in frames:
        for b in bones:
            p,q,s=f[b].decompose()
            raw+=struct.pack('<10h',*(round(x*4096) for x in p),*(round(x*32000) for x in (q.x,q.y,q.z,q.w)),*(round(x*4096) for x in s))
    for p,n,(bone,l,v,rgb,metal,emit) in zip(verts,norms,info):
        occ=0.
        for r in rays:
            d=r if n.dot(r)>0 else -r
            dist=tree.ray_cast(p+n*.005,d,.245)[3]
            if dist is not None:occ+=1-dist/.245
        ao=round(255-164*occ/8)
        raw+=struct.pack('<hhhBBbbbB3sB',*(round(x*8192) for x in l),bone,ao,*(round(x*127) for x in v),emit,rgb,metal)
    raw+=np.asarray(tris,dtype='<u2').tobytes()
    data=gzip.compress(raw,compresslevel=7,mtime=0)
    (out/(name+'.gz')).write_bytes(data)
    print(name,len(verts),len(tris),len(bones),len(data),flush=True)

def build(work):
    work.mkdir(parents=True,exist_ok=True)
    def job(name):
        actor=name in groups['hrdina'] or name=='hlavy'
        src='satna.py' if actor else 'fauna.py'
        command=['blender','-b','-t','2','--python-exit-code','1','-P',str(folder/src),'--',str(work)]
        command+=(['--vrstva',name] if actor else [name])+['--kostry']
        proc=subprocess.run(command,capture_output=True,text=True)
        if proc.returncode:
            raise RuntimeError(name+proc.stdout[-1000:]+proc.stderr[-1000:])
        print(proc.stdout.split('Blender')[0].strip(),flush=True)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(job,['hlavy']+[name for names in groups.values() for name in names if not name.startswith('hlava')]))
    for key,names in groups.items():
        file=assets/('modely-'+key+'.js')
        with file.open('w') as f:
            f.write('// Automaticky vytvořeno nástrojem tools/les/kostry.py\n')
            for name in names:
                b64=base64.b64encode((work/(name+'.gz')).read_bytes()).decode()
                f.write("PPTela.add('"+name+"','"+b64+"');\n")
        print(file.name,file.stat().st_size)

if __name__=='__main__':
    if len(sys.argv)>1:build(Path(sys.argv[1]).resolve())
    else:
        with tempfile.TemporaryDirectory() as tmp:build(Path(tmp))
