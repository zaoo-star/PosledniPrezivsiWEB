"""Plán náměstí v Bučovicích a okolí podle OpenStreetMap (ODbL). Políčko = 15 m, osa i míří na jihovýchod (Legionářská),
osa j na jihozápad (Nádražní). Zástavba je podíl zastavěné plochy políčka (0-9). Zapíše tabulky přímo do hra/rez/mesto-plan.js."""
import random,json,math,os
H=os.path.dirname(os.path.abspath(__file__))
N=39; cov=[[int(c) if c.isdigit() else 0 for c in l.strip()] for l in open(H+'/zastavba.txt')]
cov=[(r+[0]*N)[:N] for r in cov]+[[0]*N]*6; cov=cov[:N]
r=random.Random(11)
g=[['.']*N for _ in range(N)]
def road(pts,half=1.0):
    for (a,b),(c,d) in zip(pts,pts[1:]):
        n=int(max(abs(c-a),abs(d-b))*8)+1
        for k in range(n+1):
            x,y=a+(c-a)*k/n,b+(d-b)*k/n
            for i in range(N):
                for j in range(N):
                    if max(abs(i+.5-x),abs(j+.5-y))<=half+.001: g[j][i]='#'
S={ # skutečné ulice, souřadnice v políčkách
 'Slavkovská':[(0,15.8),(6.9,11.4),(17.3,9)],'Legionářská':[(17.3,9),(22.2,9),(27.5,9),(35.1,9.6),(39,11.6)],
 'Komenského':[(27,9),(27,19)],'Nádražní':[(27,19),(27,39)],'Vyškovská':[(15.3,0),(16,6),(16.5,9)],'Revoluční':[(28,0),(27.6,8)],
 'Zahradní':[(15.3,1),(7,4),(0,7.6)],'Smetanova':[(21,13.6),(27,13.6)],'Jiráskova':[(20,17.2),(27,17.2)],'Mírová':[(27,20),(39,21)],
 'Zámecká':[(18.5,17),(15.7,19.7),(12.4,22.4),(0,31)],'Československé armády':[(15.7,19),(13.6,18),(6,19.6),(0,20.8)],
 'Trávnická':[(0,24.9),(9.4,22.6),(9.4,19)],'U Litavy':[(0,31.6),(39,31.6)],'Za Litavou':[(0,37),(39,37)],'Sokolovská':[(4,31),(4,37)],'Dvorská':[(37.6,11),(37.6,31)]}
MAIN=('Slavkovská','Legionářská','Komenského','Nádražní','Revoluční','Sokolovská','Dvorská','Mírová','Vyškovská')
for k,p in S.items():
    if k not in MAIN: road(p)
for k in MAIN:
    b=[l[:] for l in g]; road(S[k])
    for j in range(N):
        for i in range(N):
            if g[j][i]=='#' and b[j][i]!='#': g[j][i]='%'
    for (a,b_),(c,d) in zip(S[k],S[k][1:]):
        n=int(max(abs(c-a),abs(d-b_))*8)+1
        for q in range(n+1):
            x,y=a+(c-a)*q/n,b_+(d-b_)*q/n
            for i in range(N):
                for j in range(N):
                    if max(abs(i+.5-x),abs(j+.5-y))<=1.001 and g[j][i]=='#': g[j][i]='%'
for j in range(10,18):
    for i in range(17,22): g[j][i]='='
for i in range(N):
    for j in (33,34,35): g[j][i]='~'
for i in (3,4,5,26,27,28): 
    for j in (33,34,35): g[j][i]='M'
site={'zamek':(16,23,4,4),'kasna':(20,12,1,1),'trh':(17,15,2,2),'pivo':(15,11,2,2),'deska':(17,10,1,1),'hotel':(14,14,3,3),'doktor':(24,6,2,2),
 'dilna':(29,25,2,2),'lek':(12,19,2,2),'chram':(18,4,2,2),'park':(11,27,2,2),'sever':(4,0,3,3),'zapad':(1,17,3,3),'vychod':(34,27,3,3),'vlak':(22,28,3,3),'jih':(36,36,3,3)}
taken={}
for k,(i,j,w,h) in site.items():
    for a in range(i,i+w):
        for b in range(j,j+h):
            assert (a,b) not in taken,(k,taken.get((a,b))); assert g[b][a] not in '~M',k; taken[a,b]=k
extra=[('obchodak',29,29,4,2),('hala',34,24,2,2),('panelak',35,13,2,2),('obchod',23,11,2,2),('polovina',24,15,2,2),('spaleny',29,6,2,2),('cinzak',7,7,2,2),('zbytek',10,14,2,2),
 ('rodinny',7,1,2,2),('panelak',4,14,2,2),('kontejnery',6,28,2,2),('spaleny',30,14,2,2),('zbytek',32,2,2,2),('polovina',6,16,2,2),('hala',10,37,2,2)]
houses=[]
extra+=[('socha',21,10,1,1),('socha',21,15,1,1),('autobus',20,30,2,1),('hromada',32,28,1,1)]
ROADOK=('zataras','socha','autobus')
extra+=[('zataras',26,23,2,1),('zataras',7,12,2,1),('zataras',30,9,2,1),('autobus',33,20,2,1)]
for t,i,j,w,h in extra:
    c=[(a,b) for a in range(i,i+w) for b in range(j,j+h)]
    if any(q in taken for q in c) or any(g[b][a] in '~M=' for a,b in c) and t!='socha': print('kolize',t,i,j,[taken.get(q) for q in c]); continue
    for q in c:
        taken[q]=t
        if t not in ROADOK: g[q[1]][q[0]]='.'
    houses.append([t,i,j,w,h])
free=lambda a,b:0<=a<N and 0<=b<N and (a,b) not in taken and g[b][a]=='.'
near=lambda a,b:any(0<=a+x<N and 0<=b+y<N and g[b+y][a+x] in '#%=' for x,y in((1,0),(-1,0),(0,1),(0,-1)))
ok=lambda a,b:free(a,b) and b<32 and cov[b][a]>=(2 if near(a,b) else 4)
def side(a,b): # 'i' = řada podél osy i
    ai=sum(0<=b+y<N and g[b+y][a] in '#%=' for y in(-1,1)); aj=sum(0<=a+x<N and g[b][a+x] in '#%=' for x in(-1,1))
    return 'i' if ai>aj else 'j' if aj>ai else r.choice('ij')
order=sorted(((a,b) for a in range(N) for b in range(N) if ok(a,b)),key=lambda q:(not near(*q),q[1],q[0]))
for a,b in order:
    if not ok(a,b): continue
    s=side(a,b); d=((1,0),(0,1)) if s=='i' else ((0,1),(1,0)); done=False
    for x,y in d:
        if ok(a+x,b+y) and (near(a+x,b+y) or not near(a,b)):
            houses.append(['ri' if x else 'rj',a,b,1+x,1+y]); taken[a,b]=taken[a+x,b+y]='r'; done=True; break
    if not done: houses.append(['m',a,b,1,1]); taken[a,b]='m'
block=lambda:{(h[1]+x,h[2]+y) for h in houses for x in range(h[3]) for y in range(h[4])}|{(i+x,j+y) for i,j,w,h in site.values() for x in range(w) for y in range(h)}|{(a,b) for a in range(N) for b in range(N) if g[b][a]=='~'}
def reach(B,st=(20,16)):
    seen={st};q=[st]
    for a,b in q:
        for x,y in((1,0),(-1,0),(0,1),(0,-1)):
            c=(a+x,b+y)
            if 0<=c[0]<N and 0<=c[1]<N and c not in B and c not in seen: seen.add(c);q.append(c)
    return seen
# uzavřený dvůr dostane průchod proraženým domem
while True:
    B=block(); s=reach(B); shut=[(a,b) for a in range(N) for b in range(N) if (a,b) not in B and (a,b) not in s]
    if not shut: break
    best=None
    for h in houses:
        if h[0] not in('ri','rj','m'): continue
        t={(h[1]+x,h[2]+y) for x in range(h[3]) for y in range(h[4])}; nb={(a+x,b+y) for a,b in t for x,y in((1,0),(-1,0),(0,1),(0,-1))}
        gain=len(nb&set(shut)); 
        if gain and nb&s and (best is None or (len(t),-gain)<best[0]): best=((len(t),-gain),h)
    if not best: # hluboký dvůr: zasypaná políčka
        for a,b in shut: houses.append(['m',a,b,1,1])
        break
    houses.remove(best[1])
# dům obklopený ze všech stran by nešel zasáhnout ani obejít
B=block()
for h in houses[:]:
    t={(h[1]+x,h[2]+y) for x in range(h[3]) for y in range(h[4])}
    if not any(0<=a+x<N and 0<=b+y<N and (a+x,b+y) not in B for a,b in t for x,y in((1,0),(-1,0),(0,1),(0,-1))): print('uzavřený',h); houses.remove(h); B-=t
B=block()
# dvory mimo ulice: tráva, stromy; ulice: vraky a zátarasy
sc=[['.']*N for _ in range(N)]
keep={(i,j) for i in range(29,N) for j in(36,37)}|{(20,16),(20,17),(19,17),(21,16)} # trasy obyvatel a vchody
for i,j,w,h in site.values():
    for a in range(i-1,i+w+1):
        for b in range(j-1,j+h+1): keep.add((a,b))
done=[]
def put(ch,n,cond,gap):
    t=0; pts=[]
    cand=[(a,b) for a in range(N) for b in range(N) if (a,b) not in B and (a,b) not in keep and g[b][a] not in '~M' and cond(a,b)]; r.shuffle(cand)
    for a,b in cand:
        if t>=n: break
        if any(max(abs(a-x),abs(b-y))<gap for x,y in pts): continue
        q=B|{(a,b)}
        def hol(h): return not any(0<=x+u<N and 0<=y+w<N and (x+u,y+w) not in q for x in range(h[1],h[1]+h[3]) for y in range(h[2],h[2]+h[4]) for u,w in((1,0),(-1,0),(0,1),(0,-1)))
        # po zřícení jednoho mostu musí druhý břeh zůstat celý průchozí
        if b>35 and (4,36) not in reach(q|{(x,y) for x in range(N) for y in (33,34,35)},(27,36)): continue
        if hol(('',a,b,1,1)) or any(hol(h) for h in houses+done if h[1]-1<=a<=h[1]+h[3] and h[2]-1<=b<=h[2]+h[4]): continue
        ring=[(a+x,b+y) for x in(-1,0,1) for y in(-1,0,1) if (x or y)]; op=[c for c in ring if 0<=c[0]<N and 0<=c[1]<N and c not in B]
        if len(op)<3 or len(reach(q))<len(reach(B))-1: continue
        B.add((a,b)); sc[b][a]=ch; done.append(('',a,b,1,1)); pts.append((a,b)); t+=1
    return t
grass=lambda a,b:g[b][a]=='.'
street=lambda a,b:g[b][a] in '#%'
wide=lambda a,b:street(a,b) and sum(0<=a+x<N and 0<=b+y<N and g[b+y][a+x] in '#%=' and (a+x,b+y) not in B for x in(-1,0,1) for y in(-1,0,1))>=5
garden=lambda a,b:grass(a,b) and (8<=a<=15 and 24<=b<=30 or 31<=b<=32 or b>=36 or b<3)
cnt=dict(L=put('L',22,street,5),stromy=put('0',34,garden,2),suche=put('2',34,grass,2),vraky=put('6',20,wide,4),vraky1=put('1',10,wide,5),
 bedny=put('4',12,grass,3),kere=put('3',14,grass,3),sutky=put('5',10,grass,3))
print(cnt,'domů',len(houses),'zůstalo průchozích',N*N-len(B),'dosažitelných',len(reach(B)))
ALL=[(h[0],h[1],h[2]) for h in houses]
LOW=['nizky','obydleny','sesuty','nizky','kramek','sesuty','vyhorely']; HIGH=['patro','kramek','vyhorely','patro','nizky','obydleny']
last={}
for h in sorted(houses,key=lambda h:(h[2],h[1])):
    t,i,j,w,hh=h
    if t in('ri','rj'):
        back=[(i+x-k,j+y-k) for x in range(w) for y in range(hh) for k in(1,2,3)]; walk=sum(0<=a<N and 0<=b<N and g[b][a] in '#%=' for a,b in back)
        pool=LOW if walk>=2 else HIGH; bad={last.get((i+x,j+y)) for x in range(-3,4) for y in range(-3,4)}
        c=[v for v in pool if v not in bad] or pool; v=r.choice(c)
        if 15<=i<=24 and 17<=j<=20 or i==22 and 12<=j<=17: v='sesuty' # výhled na náměstí
        h[0]=v+'-'+t[1]; last[i,j]=v
    elif t=='m': h[0]='hromada' if 15<=i<=24 and 10<=j<=20 else r.choice(['domek','hromada','hromada'])
import re
from collections import defaultdict
by=defaultdict(list)
for t,i,j,w,h in houses: by[t,w,h].append(f'{i},{j}')
T=dict(land=''.join(f"        '{''.join(l)}',\n" for l in g),scenery=''.join(f"        '{''.join(l)}',\n" for l in sc),
 houses=''.join(f"        ['{t}',{w},{h},{','.join(v)}],\n" for (t,w,h),v in by.items()),streets=''.join(f"        ['{k}',{','.join(str(q) for p in v for q in p)}],\n" for k,v in S.items()))
out=H+'/../../hra/rez/mesto-plan.js'; js=open(out).read()
for k,v in T.items():
    js,n=re.subn(r'(    const '+k+r'=\[\n)[\s\S]*?(    \];)',lambda q:q[1]+v+q[2],js); assert n==1,k
for k,q in site.items(): # služby drží polohu z tabulky site
    js,n=re.subn(r"place\([\d,]+(,'\w+',\d+,'"+k+"')",lambda z:'place('+','.join(map(str,q))+z[1],js); assert n==1,k
open(out,'w').write(js)
m=[l[:] for l in g]
for t,i,j,w,h in houses:
    for a in range(i,i+w):
        for b in range(j,j+h): m[b][a]={'i':'=','j':'I'}.get(t[-1],'o' if t in('domek','hromada') else 'H') if '-' in t or t in('domek','hromada') else 'H'
for k,(i,j,w,h) in site.items():
    for a in range(i,i+w):
        for b in range(j,j+h): m[b][a]=k[0].upper()
for j in range(N):
    print('%2d '%j+''.join(sc[j][i] if sc[j][i]!='.' else {'.':' ','#':'.','%':':','=':'='}.get(m[j][i],m[j][i]) if g[j][i]!='=' or (m[j][i]!='=') else '_' for i in range(N)))
