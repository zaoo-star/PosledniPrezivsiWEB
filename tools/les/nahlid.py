"""blender -b -P nahlid.py -- <adresář s modely> ../../hra/modely
Úsporný přenos původních polygonů a plochých barev, bez modifikátorů.
"""
import bpy,sys,gzip,struct
from pathlib import Path
src=Path(sys.argv[-2]).absolute()
dest=Path(sys.argv[-1]).absolute()
dest.mkdir(parents=True,exist_ok=True)
for idx,name in enumerate(['Dilna','Roubenka','Rozvodna','Cinzak','Srub']):
    bpy.ops.wm.open_mainfile(filepath=str(src/(name+'.blend')))
    items=['Podlaha']+['Stena_'+str(i) for i in range(4)]+['Trhlina_'+str(i) for i in range(4)]+['Prulom_'+str(i) for i in range(4)]+['Strecha','Krov','Sutiny']
    data=bytearray()
    for part in items:
        m=bpy.data.objects[part].data
        data.extend(struct.pack('<HH',len(m.vertices),len(m.polygons)))
        for v in m.vertices:data.extend(struct.pack('<hhh',*(round(x*1000) for x in v.co)))
        for p in m.polygons:
            rgb=[round(min(1,c**(1/2.2))*255) for c in m.materials[p.material_index].diffuse_color[:3]]
            data.extend(bytes([*rgb,len(p.vertices)]))
            data.extend(struct.pack('<'+'H'*len(p.vertices),*p.vertices))
    (dest/(str(idx)+'.mesh')).write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
