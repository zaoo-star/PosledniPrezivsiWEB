"""Původní hudba pro Poslední Přeživší, celá spočítaná: žádné vzorky ani cizí melodie."""
import numpy as np, subprocess
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
S=44100; R=np.random.default_rng(7); f=lambda m:440*2**((m-69)/12)
T=lambda d:np.arange(int(d*S))/S
def filt(x,a,k,n=2): return sosfilt(butter(n,a,k,fs=S,output='sos'),x,axis=0)
class Mix:
    "kruhová stopa: co přeteče za konec, zazní znovu od začátku, takže smyčka nemá šev"
    def __init__(s,d): s.n=int(d*S); s.b=np.zeros((s.n,2)); s.w=np.zeros_like(s.b)
    def add(s,x,t,g=1,pan=0,wet=.2):
        i=int(t*S)%s.n; st=x[:,None]*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*g
        while len(st):
            k=min(len(st),s.n-i); s.b[i:i+k]+=st[:k]; s.w[i:i+k]+=st[:k]*wet; st=st[k:]; i=0
    def out(s,rt,lp=4200,g=1):
        n=int(rt*S); ir=R.normal(size=(n,2))*np.exp(-6.5*np.arange(n)/n)[:,None]; ir=filt(filt(ir,lp,'low'),140,'high'); ir/=np.sqrt((ir**2).sum(0)); z=np.zeros((s.n,2)); z[:n]=ir
        return s.b+g*np.fft.irfft(np.fft.rfft(s.w,axis=0)*np.fft.rfft(z,axis=0),s.n,axis=0)
EDGE=1.5 # přesah na obou koncích, hra opakuje jen vnitřek
def save(x,name,lufs=-17):
    import re
    x=x-x.mean(0); x=np.tanh(x/np.quantile(np.abs(x),.9995)*1.25)*.8; e=int(EDGE*S); y=np.r_[x[-e:],x,x[:e]]; wavfile.write('t.wav',S,(y*32767).astype(np.int16))
    q=subprocess.run(['ffmpeg','-nostats','-i','t.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr; L=float(re.findall(r'I:\s+(-[\d.]+) LUFS',q)[-1])
    lim=f'volume={lufs-L}dB,alimiter=limit=0.89:level=0'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','t.wav','-af',lim,'-ar','32000','-b:a','96k',name+'.mp3'],check=True)
    n=len(x)/S; subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',str(EDGE),'-i','t.wav','-t',str(n),'-af',lim+f',afade=t=in:d=1.5,afade=t=out:st={n-4}:d=4','-b:a','160k','ukazka-'+name+'.mp3'],check=True)
    j=np.abs(np.diff(np.r_[x[-200:],x[:200]],axis=0)).max(); print(name,round(n,2),'s, hlasitost',L,'šev',round(float(j),4),'běžný skok',round(float(np.quantile(np.abs(np.diff(x,axis=0)),.999)),4),flush=True)
def pluck(m,d,br=.5,dec=.996): # drnknutá struna
    p=int(S/f(m)); n=int(d*S); b=R.uniform(-1,1,p); b=np.convolve(np.r_[b,b],np.ones(3)/3,'same')[:p]*br+b*(1-br); o=np.empty(n+p)
    k=0
    while k<n: o[k:k+p]=b; b=dec*.5*(b+np.roll(b,1)); k+=p
    return o[:n]*np.minimum(1,np.arange(n)[::-1]/(.03*S))
def piano(m,d,old=1.): # rozladěný klavír
    t=T(d); x=0
    for det in(-.13*old,.0,.1*old):
        for h in range(1,9): x=x+np.sin(2*np.pi*f(m+det)*h*np.sqrt(1+.0004*h*h)*t+h)*np.exp(-t*(.7+.45*h))/h**1.35
    return x/3*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.2)
def metal(fr,d,seed): # úder do plechu
    r=np.random.default_rng(seed); t=T(d); return sum(np.sin(2*np.pi*fr*q*t+r.uniform(0,6))*np.exp(-t*(1.1+k*.55))/(1+k*.4) for k,q in enumerate((1,1.48,2.07,2.76,3.51,4.63,5.9)))*np.minimum(1,t/.004)
def drone(m,d,cut,seed):
    r=np.random.default_rng(seed); t=T(d); x=0
    for q in range(5): fr=f(m)*(1+r.uniform(-.0045,.0045)); ph=2*np.pi*fr*t+.5*np.sin(2*np.pi*r.uniform(.05,.13)*t); x=x+sum(np.sin(h*ph+r.uniform(0,6))/h for h in range(1,14))
    return filt(x/5,cut,'low')*(.72+.28*np.sin(2*np.pi*t/r.uniform(11,19)+r.uniform(0,6)))
def env(d,a,b): t=T(d); return np.minimum(1,t/a)*np.minimum(1,(d-t)/b)


def vitr(M,D,g=1):
    t=T(D); w=2*np.pi/D; n=lambda a,b:filt(R.normal(size=len(t)),(a,b),'band')
    M.add(n(260,760)*(.35+.3*np.sin(w*12*t)+.3*np.sin(w*21*t+1))*np.minimum(1,np.minimum(t,D-t)/.4+.35),0,.42*g,-.3,.3); M.add(n(900,1700)*np.clip(np.sin(w*9*t+2),0,1)**2,0,.2*g,.5,.3)
def geiger(M,a,b,k,g=.13):
    for t in np.sort(R.uniform(a,b,k)): M.add(filt(R.normal(size=220),1800,'high')*np.exp(-np.arange(220)/28),t,g,.65,.12)
def lead(m,d,kind,vib=.006):
    t=T(d); ph=2*np.pi*np.cumsum(f(m)*(1+vib*np.sin(2*np.pi*4.9*t)*np.clip((t-.25)/.5,0,1)))/S
    if kind=='harm': x=sum(a*np.sin(h*ph)+.6*a*np.sin(h*ph*1.004) for h,a in enumerate((1,.55,.6,.3,.28,.14,.1,.05),1)); return x*env(d,.09,.18)*(.88+.12*np.sin(2*np.pi*5.2*t))/1.6 # harmonika
    x=sum(np.sin(h*ph+h)/h for h in range(1,15)); return filt(x,2300,'low')*env(d,min(.5,d/3),min(.7,d/3)) # smyčec
def sbor(m,d,cut=(600,1100)):
    x=0; t=T(d)
    for q in range(6): fr=f(m)*(1+R.uniform(-.006,.006)); ph=2*np.pi*fr*t+.9*np.sin(2*np.pi*R.uniform(3.6,5)*t+R.uniform(0,6))*.35; x=x+sum(np.sin(h*ph+R.uniform(0,6))/h**.8 for h in range(1,12))
    return (filt(x,(cut[0]*.55,cut[0]*1.25),'band',1)+.5*filt(x,(cut[1]*.9,cut[1]*1.2),'band',1))*env(d,d*.35,d*.35)/6
def sten(d,a,b,seed): # vzdálené zasténání kovu
    r=np.random.default_rng(seed); t=T(d); g=a*(b/a)**(t/d)*(1+.02*np.sin(2*np.pi*.7*t)); ph=2*np.pi*np.cumsum(g)/S; return sum(np.sin(q*ph+r.uniform(0,6))/(1+k) for k,q in enumerate((1,1.51,2.27,3.1,4.4)))*env(d,d*.4,d*.5)

def pustina():
    root=(38,34,31,36,38,33,34,31,29,36); D=16*len(root); M=Mix(D); vitr(M,D)
    for i,m in enumerate(root):
        maj=m in(34,29,36,31+99); 
        for k,(o,g) in enumerate(((0,.34),(7,.15),(12,.1),(16 if maj else 15,.05))): M.add(drone(m+o,20,420+260*k,m*7+k+i)*env(20,4,4),i*16-2,g*(40/(m+4))**.2,(-.5,.5,-.8,.8)[k],.35)
    # klavír: motiv se vrací, pokaždé jinak dopovězený
    P={0:((6,74,.9),(7.6,69,.7),(9.2,65,.8),(14,64,.5)),1:((4,70,.9),(5.6,65,.7),(7.2,62,.8),(11.5,60,.5)),2:((3,67,.9),(4.6,62,.7),(6.2,58,.8),(11,57,.6)),3:((2,64,.9),(3.6,67,.7),(5.2,60,.8),(9,62,.8)),
       4:((5,69,.6),(5.8,74,.8),(8,77,.9),(11,76,.6),(12.6,74,.7)),5:((4,72,.8),(5.6,69,.6),(7.2,64,.8),(12,61,.45)),6:((6,65,.6),(6.8,70,.8),(9,74,.8)),7:((3,70,.8),(4.6,67,.7),(6.2,62,.8),(12,50,.6)),8:((5,72,.7),(6.6,69,.7),(8.2,65,.7),(9.8,60,.5)),9:((4,67,.8),(5.6,64,.7),(7.2,60,.8),(12.4,62,.55))}
    for i,n in P.items():
        for t,m,g in n: M.add(piano(m,5.5),i*16+t,.42*g,R.uniform(-.4,.4),.75)
    for i,n in {4:((1,50,7),(9,53,6)),5:((1,52,8),(10,48,5)),6:((1,50,7),(9,46,6)),7:((2,43,10),)}.items(): # osamělý smyčec uprostřed
        for t,m,d in n: M.add(lead(m+12,d,'bow'),i*16+t,.085,.35,.95)
    for i,n in {2:(57,62,58),7:(50,55,58),9:(48,55,60)}.items(): # pár tónů kytary
        for k,m in enumerate(n): M.add(pluck(m,5,.7,.9985),i*16+13+k*.42,.55,-.45,.6)
    for t,fr,p in((3,92,-.7),(18.5,131,.8),(30,74,-.4),(46.5,118,.6),(61,87,-.8),(83,104,.3),(97,69,-.6),(111,125,.7),(128,81,-.2),(143,98,.5),(155,76,-.7)): M.add(metal(fr,6,int(t*9)),t,.13,p,1.)
    for a,b,k in((11,14.5,26),(58,61,20),(107,111.5,34),(149,151.5,18)): geiger(M,a,b,k)
    return M.out(4.2,3300,1.15)

def mesto():
    B=60/70; bar=4*B; prog=[(45,(57,60,64)),(41,(57,60,65)),(48,(55,60,64)),(43,(55,59,62)),(45,(57,60,64)),(41,(57,60,65)),(50,(57,62,65)),(40,(56,59,64))]; n=48; M=Mix(n*bar); D=n*bar; vitr(M,D,.38)
    picks=((0,1,2,3,2,1,2,1),(0,2,1,3,1,2,3,2),(0,1,3,2,1,3,2,1))
    for i in range(n):
        b,c=prog[i%8]; t0=i*bar; sec=i//8; notes=(b,)+c; hum=lambda:R.normal()*.008
        soft=.75 if sec in(0,4) else 1
        for q,k in enumerate(picks[(i//2)%3]):
            if sec==4 and q%2: continue
            M.add(filt(pluck(notes[k]+(12 if k==3 and i%4==2 else 0),3.4,.62,.998),3000,'low')*np.minimum(1,T(3.4)/.004)[:int(3.4*S)],t0+q*B/2+hum(),(.95 if q==0 else .55)*soft*R.uniform(.85,1.1),-.25+.12*k,.32)
        if sec%6: # harmonium
            for k,m in enumerate(c): M.add(filt(lead(m,bar+.7,'harm',.002),1500,'low')*env(bar+.7,.6,.7),t0-.1,.05,(-.5,0,.5)[k],.5)
        if sec in(1,2,3,5):
            t=T(.5); th=np.sin(2*np.pi*np.cumsum(54*(1+1.2*np.exp(-t*40)))/S)*np.exp(-t*9); [M.add(th,t0+q*B,g,0,.2) for q,g in((0,.5),(2.5,.28))]
            br=filt(R.normal(size=int(.25*S)),(1800,5200),'band')*np.exp(-T(.25)*20); [M.add(br,t0+q*B,.085,.3,.4) for q in(1,3)]
        M.add(drone(b-12 if b>42 else b,bar+1,240,i)*env(bar+1,.7,.8),t0-.4,.16,0,.2)
    H={8:((0,64,1.5),(1.5,69,.5),(2,72,2)),9:((0,71,.5),(.5,69,1),(1.5,65,2.2)),10:((0,67,1.5),(1.5,64,.5),(2,72,1.8)),11:((0,71,3),),12:((0,69,1.5),(1.5,72,.5),(2,76,2)),13:((0,74,.5),(.5,72,1),(1.5,69,2.2)),14:((0,65,1),(1,69,1),(2,74,1.7)),15:((0,71,1.5),(1.5,68,2.3)),
       24:((0,76,2.5),(2.5,74,.5),(3,72,.9)),25:((0,72,1.5),(1.5,69,2.2)),26:((0,67,1),(1,72,1),(2,76,1.8)),27:((0,74,2),(2,71,1.8)),28:((0,72,1.5),(1.5,71,.5),(2,69,1.8)),29:((0,65,2),(2,69,1.8)),30:((0,74,1.5),(1.5,72,.5),(2,69,1.8)),31:((0,68,3.4),),
       40:((0,64,1.5),(1.5,69,.5),(2,72,2)),41:((0,71,.5),(.5,69,1),(1.5,65,2.2)),42:((0,67,3.5),),43:((0,62,1.5),(1.5,67,2.2)),44:((0,69,3.5),),45:((1,65,2.6),),46:((0,62,1.5),(1.5,65,2)),47:((0,64,3),)}
    for i,x in H.items():
        for q,m,l in x: M.add(lead(m,l*B+.15,'harm'),i*bar+q*B,.15,.25,.65)
    for i,m,l in((16,57,7),(18,55,7),(20,60,7),(22,57,3.5),(23,56,3.5),(24,57,7),(26,60,7),(28,57,7),(30,53,3.5),(31,52,3.5)): M.add(lead(m,l*B+.6,'bow',.004),i*bar,.075,-.4,.8) # smyčce
    for t in(17.3,18.5,19.7,63,64.2,65.4,101,102.2,103.4,150.5,151.7): M.add(metal(410,1.4,3),t,.035,.8,1.4) # kladivo v dálce
    return M.out(2.4,3600,.9)

def podzemi():
    D=152; M=Mix(D); root=(31,31,32,29,31,34,32,30); L=D/8
    for i,m in enumerate(root):
        for k,(o,g) in enumerate(((0,.42),(12,.2),(13 if i%3==2 else 19,.07),(24,.05))): M.add(drone(m+o,L+5,230+190*k,i*11+k)*env(L+5,4.5,4.5),i*L-2.5,g,(0,-.5,.7,-.8)[k],.35)
        for k,o in enumerate((24,31,34 if i%2 else 36)): M.add(sbor(m+o,L*.72),i*L+4+k*1.7,.32,(-.6,.1,.6)[k],1.)
    t=T(D); hum=(np.sin(2*np.pi*50*t)+.5*np.sin(2*np.pi*100*t)+.35*np.sin(2*np.pi*150*t))*np.clip(.55+.7*np.sin(2*np.pi*5*t/D),0,1); M.add(hum,0,.05,.5,.1)
    x=T(.45); tep=np.sin(2*np.pi*np.cumsum(43*(1+.9*np.exp(-x*26)))/S)*np.exp(-x*8)
    for a,b in((24,56),(88,132)): # tep, který zase zmizí
        n=int((b-a)/1.9)
        for k in range(n): g=np.sin(np.pi*(k+.5)/n); M.add(tep,a+k*1.9,.95*g,0,.3); M.add(tep,a+k*1.9+.34,.6*g,0,.3)
    u=0
    while u<D-1: # kapky
        d=T(.16); fr=R.uniform(700,1700); M.add(np.sin(2*np.pi*np.cumsum(fr*(1+.55*d/.16))/S)*np.exp(-d*36),u,R.uniform(.05,.15),R.uniform(-.9,.9),1.5); u+=R.choice((.7,1.6,2.9,4.4))*R.uniform(.8,1.2)
    for q,(a,b,p) in enumerate(((180,96,-.6),(74,118,.7),(230,130,.2),(98,61,-.8),(160,205,.5),(121,70,-.3))): M.add(sten(9,a,b,q),9+q*25,.09,p,1.5)
    for a,ns in((14,(79,78,74)),(39,(74,75,67)),(66,(79,82,78)),(92,(67,68,74)),(118,(79,78,74,67)),(140,(62,63))): # rozladěná hrací skříňka
        for k,m in enumerate(ns): d=T(4); M.add((np.sin(2*np.pi*f(m+.12)*d)+.35*np.sin(2*np.pi*f(m)*4.02*d)*np.exp(-d*5)+.3*np.sin(2*np.pi*f(m-.1)*d))*np.exp(-d*1.7)*np.minimum(1,d/.003),a+k*1.25,.13,(-.3,.4)[k%2],1.1)
    for t0,fr,p in((5,58,.6),(33,64,-.7),(60,52,.3),(84,71,-.4),(112,55,.8),(136,62,-.5)): M.add(metal(fr,8,int(t0)),t0,.17,p,1.3); M.add(tep,t0,.9,0,.8)
    for t0 in(47,103): p=piano(38,5)[::-1]; M.add(p,t0,.4,0,.7); M.add(piano(38,6),t0+5,.55,0,.8)
    return M.out(6.,2900,1.35)

def boj():
    B=60/104; bar=4*B; n=56; M=Mix(n*bar)
    def buben(fr,d,z): t=T(d); return np.sin(2*np.pi*np.cumsum(fr*(1+1.6*np.exp(-t*32)))/S)*np.exp(-t*6.5)+z*filt(R.normal(size=len(t)),700,'low')*np.exp(-t*22)
    # úvod, A, B s melodií, oddech, C hustší, B, návrat na začátek
    part=lambda i:'uvod' if i<4 else 'A' if i<16 else 'B' if i<26 else 'klid' if i<32 else 'C' if i<44 else 'B' if i<52 else 'uvod'
    for i in range(n):
        t0=i*bar; s=part(i); full=s in'ABC'; root=(38,38,34,36)[i//2%4] if s!='C' else (38,41,34,33)[i//2%4]
        for q,g in((0,1),(.75,.5),(1.5,.8),(2.5,.6),(3,.9),(3.5,.55),(3.75,.45)):
            if full or q in(0,1.5,3) and s=='uvod' or q in(0,2.5) and s=='klid': M.add(buben(62 if q in(0,1.5) else 88,.6,.6),t0+q*B,.95*g,(-.25,.25)[int(q*4)%2],.35)
        if s=='C' and i%2: [M.add(buben(118-9*k,.35,.4),t0+(2+k*.25)*B,.42+.04*k,-.6+.17*k,.35) for k in range(8)] # přechod přes bubny
        if s!='klid':
            for q in range(8):
                d=.42*B; t=T(d); m=root+((0,0,12,0,0,1,0,10) if s!='C' else (0,12,0,0,1,0,12,7))[q]; x=sum(np.sin(2*np.pi*f(m)*h*t)/h for h in range(1,16)); x=np.tanh(2.6*filt(x,500+90*q+(500 if full else 0),'low')); M.add(x*np.exp(-t*4)*env(d,.004,.02),t0+q*B/2,.2 if full else .12,0,.12)
        if full:
            for q in(1,3): t=T(.35); M.add(filt(R.normal(size=len(t)),(900,5200),'band')*np.exp(-t*17)+.3*metal(330,.35,i),t0+q*B,.3,.1,.5)
            for q in range(16): t=T(.05); M.add(filt(R.normal(size=len(t)),6000,'high')*np.exp(-t*90),t0+q*B/4,(.09,.04,.06,.04)[q%4],.5,.1)
        if i%4==3: M.add(metal((146,110,131)[i//4%3],4,i+40),t0+3*B,.2,-.6,.9)
        for k,o in enumerate((0,7,12,13 if i%2 else 15)): M.add(drone(root+12+o,bar+.6,700+(30*(i%14) if full else 0),i*9+k)*env(bar+.6,.3,.5),t0,.075 if full else .055,(-.7,.7,-.4,.4)[k],.5)
        if s=='B': m=((62,65,58,60),(69,65,62,64))[i//8%2][i//2%4]+(12 if i%2 else 0); M.add(lead(m,bar,'bow'),t0,.13,.25,.7)
        if s=='C': [M.add(filt(lead(root+24+o,B*.7,'bow',0),2600,'low')*np.exp(-T(B*.7)*3),t0+q*B,.15,-.3,.4) for q,o in((0,0),(.75,3),(1.5,7),(2.5,6),(3,3))] # sekané smyčce
        if s=='klid': M.add(lead((57,58,57,53,55,49)[i-26]+12,bar+.5,'bow'),t0,.1,-.3,.9)
    for i in(15,31,43): # nádech před další částí
        d=bar; t=T(d); M.add(filt(R.normal(size=len(t)),(600,5000),'band')*(t/d)**3,i*bar,.3,0,.4)
    return M.out(1.9,4500,.8)
if __name__=='__main__':
    import sys
    for n in sys.argv[1:] or('pustina','mesto','podzemi','boj'): R=np.random.default_rng(7); save(globals()[n](),n)
