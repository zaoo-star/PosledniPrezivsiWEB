"""blender -b -t 5 -P tools/les/interiery.py -- /tmp/osada
Vnitřní stěny širších domů mají u zadního obvodu nepochozí pás pro nábytek.
Střed podlahy, pole s nálezem a průchod ke dveřím zůstávají volné."""
import sys, os, subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
import domy as d
from domy import box,pipe,scatter,pi,R,Matrix,Vector
os.environ['SIZE']='800'
def bench(cold):
    m='iron' if cold else 'wood'
    for x in (-1.303,1.303):
        for y in (-.23,.23):box(x,y,.535,.113,.113,.948,m)
    for k in range(3):box(0,(k-1)*.233,1.02,2.973,.218,.088,'plank' if not cold else 'zinc')
    for k in range(5):box(-.884,0,.19+.163*k,1.012,.612,.151,'teal' if cold else 'wood')
    for k in range(4):box(-.898,-.321,.193+.163*k,.208,.056,.029,'zinc')
    box(0,.271,1.601,2.956,.056,1.14,'grout' if cold else 'wood')
    for k in range(10):
        x=-1.263+k*.267
        box(x,.211,1.619,.062,.047,.39+R.random()*.281,'iron' if k%3 else 'plank')
        box(x,.197,1.797,.135,.062,.091,'rust')
    for k in range(13):
        x=R.uniform(-1.36,1.36);h=R.uniform(.137,.343)
        pipe(x,R.uniform(-.21,.044),1.059+h*.5,.073,h,R.choice(['teal','zinc','iron','rust','cream']),9)
    box(0,.011,2.192,2.781,.187,.079,'iron')
    box(0,-.041,2.14,1.317,.119,.052,'ember')
    scatter(.671,-.29,.917,16,'wood')
def rack(cold):
    for x in (-1.24,1.24):
        for y in (-.229,.229):box(x,y,1.189,.081,.09,2.08,'iron')
    for j in range(5):
        h=.151+j*.493
        box(0,0,h,2.553,.515,.084,'zinc' if cold else 'plank')
        if j==4:continue
        for k in range(5):
            if R.random()>.81:continue
            x=-.951+k*.465
            r=R.uniform(.212,.427)
            box(x,0,h+r*.5+.042,.407,.447,r,R.choice(['teal','wood','zinc','dust'] if cold else ['wood','plank','ash','dust']))
            box(x,-.23,h+.214,.169,.028,.096,'cream')
            box(x,-.248,h+.218,.089,.014,.028,'coal')
    scatter(-.507,-.21,.945,14,'concrete')
for step in range(4):
    d.kind=step;d.parts=[];d.mats={};d.setup();d.begin(step)
    d.sc.camera.data.ortho_scale=15.264
    for side in (-1,1):
        d.origin=Vector((-3.571,-.465,0)) if side<0 else Vector((.462,3.575,0))
        d.rot=Matrix.Rotation(-pi/2 if side<0 else 0,3,'Z')
        (bench if (side<0)==(step%2==1) else rack)(step>1)
    d.rot=Matrix.Identity(3);d.origin=Vector()
    for j in range(84):
        x=R.uniform(-3.28,3.22);y=R.uniform(-3.27,3.21)
        if j%7==0:
            box(x,y,.126,.258,.351,.006,'cream' if j%2 else 'dust',0,0,R.random()*pi)
        else:box(x,y,.115,.032+R.random()*.104,.027+R.random()*.076,.027,'grout' if j%3 else 'wood',.179,.116,R.random()*pi)
    d.finish(step)
    for m in d.mats.values():d.grain(m)
    d.render('interier'+str(step))
subprocess.check_call(['montage',*[str(d.out/('interier%d.png'%i)) for i in range(4)],'-background','none','-tile','2x2','-geometry','+0+0','-quality','94',str(Path(__file__).parents[2]/'hra/rez/les-interier.webp')])
