"""blender -b -t 2 -noaudio --python-exit-code 1 -P tools/litava/svet.py -- hra/rez/litava
Export originálních dílů budov pro paralelní projekci ve hře. Délkové jednotky v metrech.
"""
import base64, gzip, json, struct
from pathlib import Path
src=Path(__file__).resolve().parents[1]/'les'/'vozidla.py'
__file__=str(src)
exec(src.read_text().split('for k in (map(')[0])
data={}
def pack(name):
    # Stejné pořadí barev a normál na celé ploše. Oddělené desky střech i částečná zboření.
    vertices=bytearray()
    indices=bytearray()
    cols=list(d.slots)
    table={}
    for face,ic in zip(d.faces,d.colors):
        ids=[]
        for i in face:
            key=i,ic
            if key not in table:
                table[key]=len(table)
                vertices+=struct.pack('<hhh',*(round(v*2048) for v in d.verts[i]))+bytes.fromhex(cols[ic])+b'\xff'
            ids.append(table[key])
        for i in range(2,len(ids)):indices+=struct.pack('<HHH',ids[0],ids[i-1],ids[i])
    assert len(table)<65535
    raw=struct.pack('<I',len(vertices))+vertices+indices
    data[name]=base64.b64encode(gzip.compress(raw,compresslevel=7,mtime=0)).decode()

def shop(name):
    """Tržnice má otevřené stánky, hostinec vývěsní štít, ošetřovna červený kříž."""
    market=name=='market'
    clinic=name in ('infirmary','medbay')
    hotel=name=='hotel'
    metal=name in ('workshop','storage','forge')
    d.kind=3 if hotel else 0 if metal else 1
    d.cabin=d.kind==1;d.ht=h=5.0 if hotel else 3.18
    d.begin(0)
    box(0,0,.06,6.35,6.31,.16,'concrete')
    for corner in (-1,1):
        for j in (-1,1):box(2.84*corner,2.84*j,h*.5,.21,.21,h,'iron')
    for side in range(4):
        d.rot=Matrix.Rotation(side*pi/2,3,'Z')
        d.origin=d.rot@Vector((0,-2.81,0))
        if market and side<2:
            for a in range(9):
                box(-2.51+.63*a,-.52,2.97,.625,1.44,.095,'cream' if a%2 else 'teal',.223)
                box(-2.51+.63*a,-1.21,2.72,.628,.061,.215,'dust' if a%2 else 'teal')
            for x in (-2.53,2.56):box(x,-1.13,1.42,.107,.116,2.84,'iron')
            for x in (-1.78,-.56,.66,1.88):
                for i in range(6):box(x,0,.22+i*.147,1.19,.71,.138,'wood')
                box(x,0,1.07,1.23,.86,.084,'plank')
                for i in range(6):
                    a=x-.49+i*.20
                    pipe(a,0,1.26,.092,R.uniform(.2,.41),R.choice(['teal','zinc','warn','rust']),7)
                for i in range(2):box(x+.5*(-1)**i,0,.61,.077,.79,.96,'iron')
        else:
            c='teal' if metal else 'cream' if clinic else 'brick' if hotel else 'plank'
            box(0,0,h*.5,5.63,.19,h,c)
            for i in range(int(h/.192)):
                box(0,-.116,.114+i*.192,5.64,.061,.18,'brick' if i<4 else c)
            for i in range(13):
                if i%3==0 or metal:box(-2.72+i*.456,-.185,h*.5,.058,.065,h,'iron' if metal else 'wood')
            for j in range(2 if hotel else 1):
                for i in (-1,0,1):
                    x=i*1.77
                    if side==1 and not i and not j:
                        box(0,-.26,1.19,1.40,.11,2.38,'coal')
                        for a in range(6):box(-.51+.2*a,-.34,1.19,.193,.094,2.21,'teal' if clinic else 'wood')
                        for step in range(2):box(0,-.58-step*.34,.19-step*.09,1.63,.48,.21,'concrete')
                        box(.42,-.45,1.19,.19,.09,.08,'trim')
                        continue
                    v=1.58+j*2.35
                    box(x,-.238,v,1.46,.159,1.37,'shadow')
                    for a in (-1,1):
                        for b in (-1,1):
                            light=not metal and (i+side+j)%3 and b==1
                            box(x+a*.313,-.333,v+b*.29,.58,.05,.535,'ember' if light else 'glass')
                    box(x,-.34,v-.66,1.6,.38,.1,'zinc')
                    if (side+j+i)%3==0:box(x,-.391,v-.21,1.52,.083,.176,'plank',0,.23)
                    if metal:
                        for a in range(-3,4):box(x+.198*a,-.4,v,.025,.028,1.25,'iron')
            if side==0:
                box(0,-.33,2.54,4.76,.18,.61,'coal')
                box(0,-.45,2.54,4.68,.09,.54,'teal' if clinic else 'iron')
                for dz in (-.242,.242):box(0,-.51,2.54+dz,4.71,.034,.027,'dust')
                if clinic:
                    for w,l in [(.24,.91),(.91,.24)]:box(0,-.44,1.0,w,.21,l,'red')
                if hotel:box(0,-.66,2.77,5.54,1.22,.13,'teal',.134)
        for x in (-2.72,2.72):
            box(x,-.326,2.67,.17,.4,.32,'iron')
            box(x,-.545,2.66,.125,.095,.21,'ember')
        box(0,-.18,h-.04,6,.25,.19,'shadow')
        pipe(2.81,-.29,h/2,.067,h,'zinc')
    d.origin=Vector((0,0,0));d.rot=Matrix.Identity(3)
    d.roof(False)
    pack('s'+name)

for label in ['market','tavern','infirmary','hotel','workshop']:
    shop(label)
for k in range(5):
    d.kind=k;d.cabin=k in (1,4);d.ht=[3.04,2.85,3.16,5.16,2.85][k]
    for i in range(1,15):
        d.begin(i)
        if i<13:d.face((i-1)%4,(i-1)//4)
        else:d.roof(i==14)
        pack(f'h{k}.{i}')
for k,(L,W,ax,r,theta,span) in enumerate([(2.147,.863,1.271,.314,.636,6.52),(2.369,.967,1.473,.357,.733,7.36),(2.263,.872,1.398,.328,.405,6.94),(2.373,.935,1.426,.368,.812,7.18)]):
    van=k==1;estate=k==2
    for s in range(2):
        d.kind=41+k;d.begin(s)
        paint=paints[k] if s<1 else '704a39'
        body();cabin()
        pack(f'c{k}.{s}')
(out/'bloky.js').write_text('window.PPBloky='+json.dumps(data,separators=(',',':'))+';\n')
