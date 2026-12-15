"""blender -b -t 6 -P tools/les/stavba.py -- /tmp/osada
Čtyři stavební fáze a dvě přední vrstvy lešení nad hotovou fasádou.
Kamera, materiály a světlo jsou sdílené s původními domy."""
import sys, os, subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
import domy as d
from domy import box,pipe,scatter,pi,R,Matrix,Vector
os.environ['SIZE']='600'
def edge(i):
    d.rot=Matrix.Rotation(i*pi/2,3,'Z')
    d.origin=d.rot@Vector((0,-2.62,0))
def frames(step):
    for i in range(4):
        edge(i)
        for k in range(10):
            x=k*.55-2.49
            for j in range(2 if step else 1):
                box(x+.051*j,0,.088+.171*j,.54,.369,.167,'concrete')
            if k%3==0:pipe(x,.048,.282,.023,.55,'rust')
        scatter(-1.26,-.46,1.35,12,'concrete')
        if not step:continue
        box(0,0,.377,5.51,.224,.16,'wood')
        for k in range(5):
            x=k*1.306-2.61
            if (i<2 and k==3) or (step==1 and k in (0,1)):continue
            h=2.78 if step>1 or i>=2 else .818
            box(x,0,.41+h*.5,.151,.166,h,'plank')
            for j in (.41,h-.21):box(x,-.088,j+.23,.18,.027,.31,'iron')
        if step==1 and i<2:continue
        box(0,0,3.15,5.54,.244,.191,'wood')
        for x in (-1.949,.653):
            box(x,.017,1.74,.083,.087,2.964,'wood',0,.443)
        if step==1:continue
        for j in range(14 if step==3 else 6):
            if i>=2 or j<3:box(-1.322,-.125,.48+.187*j,2.651,.097,.171,'wood')
            if i!=1 or j>10:box(1.959,-.125,.48+.187*j,1.267,.097,.171,'wood')
        if step==3 and i%2==0:
            for j in range(7):
                x=j*.86-2.58
                box(x,1.29,3.882,.132,3.316,.15,'plank',.47)
                box(x,.461,3.291,.113,1.668,.117,'wood',.983)
            box(0,2.62,4.582,5.91,.197,.279,'plank')
            for j in range(4):
                box(.513,.211+.358*j,3.455+.181*j,4.52,.411,.077,'zinc',.47)
    d.rot=Matrix.Identity(3);d.origin=Vector()
    for i in range(14):box(i*.365-2.431,0,.363,.346,5.096,.128,'wood' if i%3 else 'plank')
def scaffold(step):
    edge(0)
    for i in range(4):
        x=i*1.544-2.24
        pipe(x,-.603,1.691,.043,3.55,'iron')
        for z in (.27,1.885,2.678,3.33):pipe(x,-.603,z,.072,.097,'zinc')
        if i<3:
            box(x+.763,-.603,1.066,.062,.059,2.297,'wood',0,.739 if i%2 else -.739)
    for z in (.27,1.885,2.678):box(0,-.603,z,4.851,.064,.08,'iron')
    for j in range(3):box(.125,-.152-j*.155,1.967,5.38,.141,.113,'plank')
    if step==5:
        for i in range(6):
            box(-1.542,-.325,2.034+.092*i,1.295,.322,.088,'brick')
        for j in range(2):box(1.647+j*.41,-1.01,1.515,.061,.071,3.242,'wood',-.246)
        for k in range(10):box(1.852,-1.375+k*.072,.171+k*.293,.49,.077,.064,'plank',-.246)
    for i in range(12):
        box(-.79,-.935+i%3*.135,.069+i//3*.126,2.129+R.random()*.425,.123,.114,'plank',0,.005,.014*i)
    edge(1)
    for i in range(4):
        pipe(-.53+i*.276,-.51,.357,.14,.67,'zinc' if i!=2 else 'rust')
        for z in (.12,.579):pipe(-.53+i*.276,-.51,z,.151,.035,'iron')
for step in range(6):
    d.kind=step;d.parts=[];d.mats={};d.setup();d.begin(step)
    if step<4:frames(step)
    else:scaffold(step)
    d.finish(step)
    for m in d.mats.values():d.grain(m)
    d.render('stavba'+str(step))
subprocess.check_call(['montage',*[str(d.out/('stavba%d.png'%i)) for i in range(6)],'-background','none','-tile','3x2','-geometry','+0+0','-quality','92',str(Path(__file__).parents[2]/'hra/rez/lesen.webp')])
