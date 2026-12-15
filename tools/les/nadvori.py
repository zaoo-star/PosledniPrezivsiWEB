"""blender -b -t 5 -P tools/les/nadvori.py -- /tmp/osada
Drobné rekvizity, ortografická kamera jako v domy.py. Noha je v bodě (256,366)."""
import sys, os, subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
import domy as d
from domy import box,pipe,scatter,pi,R,Matrix,Vector,sin,cos
os.environ['SIZE']='512'
def lamp():
    pipe(0,0,2.52,.118,5.04,'wood',14)
    for z in (.3,1.71,2.07,3.98,4.27,4.82):pipe(0,0,z,.139,.086,'iron')
    box(0,.14,4.78,1.87,.119,.171,'wood')
    for s in (-1,1):
        for x in (.46,.776):
            pipe(x*s,.139,4.919,.035,.157,'iron')
            for j in range(3):pipe(x*s,.14,4.946+j*.041,.076,.026,'cream')
        box(.23*s,.14,4.544,.073,.082,.66,'iron',0,s*.724)
    box(0,-.619,4.106,.084,1.307,.087,'zinc')
    box(0,-.441,3.879,.074,1.026,.061,'iron',-.48)
    pipe(0,-1.16,4.039,.044,.276,'iron')
    pipe(0,-1.16,3.876,.273,.115,'zinc',16)
    pipe(0,-1.16,3.789,.21,.093,'ember')
    box(0,-.169,1.54,.391,.188,.607,'zinc')
    box(0,-.274,1.54,.346,.042,.552,'teal')
    box(0,-.312,1.66,.196,.035,.137,'yellow')
    for j in range(4):box(.021,-.305,1.316+j*.042,.181,.031,.023,'coal')
    scatter(0,0,.62,21,'ash')
def crate(x,y,z,w):
    box(x,y,z+w*.475,w,w,w*.95,'wood')
    for i in range(6):
        for side in (-1,1):
            box(x+w*(i-2.5)*.167,y+w*.5*side,z+w*.5,w*.156,.046,w*.916,'plank')
            box(x+w*.5*side,y+w*(i-2.5)*.167,z+w*.5,.046,w*.156,w*.916,'wood')
        box(x+w*(i-2.5)*.166,y,z+w*.96,w*.157,w,.056,'plank')
    for s in (-1,1):
        box(x+w*.343*s,y,z+w*.973,.056,w*1.1,.045,'iron')
        box(x+w*.343*s,y-w*.542,z+w*.5,.056,.049,w,'iron')
        box(x+w*.526,y,z+w*(.5+s*.395),.067,w*1.08,.084,'plank')
    box(x-w*.073,y-w*.551,z+w*.59,.246,.024,.153,'cream')
    for i in range(3):box(x-w*.094,y-w*.573,z+w*.59+i*.024,.125,.014,.011,'coal')
def board():
    for s in (-1,1):box(s*.96,0,1.04,.141,.161,2.09,'wood')
    for j in range(5):box(0,-.123,.832+j*.238,2.41,.108,.223,'wood')
    for j in range(12):
        x=R.uniform(-.88,.89);z=R.uniform(.987,1.687);angle=R.uniform(-.33,.33)
        box(x,-.193-.006*j,z,.319,.018,.411,'cream' if j%2 else 'dust',0,angle)
        for k in range(5):box(x,-.208-.006*j,z-.047*k,.177,.012,.014,'grout',0,angle)
    box(0,-.044,2.119,2.644,.741,.053,'zinc',.143)
    for j in range(14):box((j-6.5)*.195,-.044,2.153,.044,.742,.037,'rust',.143)
    scatter(0,-.19,1,13,'wood')
def junk():
    for j in range(3):
        x,y,h=[(-.384,.116,.8),(.24,.182,1.04),(.13,-.41,.67)][j]
        pipe(x,y,h*.5,.285,h,'rust' if j!=1 else 'teal',20)
        for z in (.03,.23,.47,h):pipe(x,y,z,.307,.041,'iron',18)
        pipe(x,y,h,.276,.027,'zinc',16);pipe(x-.108,y,h+.01,.064,.037,'iron')
    for j in range(8):
        box(.7,-.02,.051+j*.067,.41,1.44,.061,'plank',0,.024,j*.026)
    scatter(-.37,-.514,.857,21,'brick')
for step in range(4):
    d.kind=step;d.parts=[];d.mats={};d.setup();d.begin(step)
    d.sc.camera.data.ortho_scale=7.15
    d.sc.camera.location.z-=.885
    if step==0:lamp()
    if step==1:
        crate(-.499,.031,0,.898);crate(.427,.081,0,.855);crate(-.321,.015,.895,.647)
        scatter(-.32,-.581,.845,17,'wood')
    if step==2:board()
    if step==3:junk()
    d.finish(step)
    for m in d.mats.values():d.grain(m)
    d.render('nadvori'+str(step))
subprocess.check_call(['montage',*[str(d.out/('nadvori%d.png'%i)) for i in range(4)],'-background','none','-tile','2x2','-geometry','+0+0','-quality','94',str(Path(__file__).parents[2]/'hra/rez/nadvori.webp')])
