"""Uložená postava se nesmí ztratit: starý reset serveru, nové zařízení, prázdná postava a cloud. Bez spojení, s náhradní databází."""
import json,time,unittest
from pathlib import Path
import test_litava
SHIM=r"""
(()=>{ if(window.top!==window)return;
const DBK='__db';const rd=()=>JSON.parse(localStorage.getItem(DBK)||'{}');const wr=d=>localStorage.setItem(DBK,JSON.stringify(d));
const P=p=>String(p||'').split('/').filter(Boolean);
const get=p=>P(p).reduce((o,k)=>o==null?null:o[k]??null,rd());
const fix=v=>v===undefined?null:JSON.parse(JSON.stringify(v,(k,x)=>x&&x['.sv']?Date.now():x));
const put=(p,v)=>{const d=rd(),k=P(p);let o=d;for(const x of k.slice(0,-1))o=o[x]=(o[x]&&typeof o[x]==='object')?o[x]:{};if(v===null)delete o[k.at(-1)];else o[k.at(-1)]=fix(v);wr(d);fire(p)};
const L=[];const snap=(v,k)=>({val:()=>v,exists:()=>v!=null,key:k,forEach(f){Object.entries(v||{}).forEach(([kk,x])=>f(snap(x,kk)))},numChildren:()=>Object.keys(v||{}).length,child:c=>snap(v?.[c]??null,c),hasChild:c=>v?.[c]!=null});
const fire=p=>L.forEach(l=>{if(l.p===p||p.startsWith(l.p+'/')||l.p.startsWith(p+'/'))setTimeout(()=>l.f(snap(get(l.p),P(l.p).at(-1))),20)});
const ref=p=>({key:P(p).at(-1),once:(e,f)=>new Promise(r=>setTimeout(()=>{const s=snap(p==='.info/connected'?true:get(p),P(p).at(-1));f&&f(s);r(s)},60)),on(e,f){if(e==='value'){L.push({p,f});setTimeout(()=>f(snap(p==='.info/connected'?true:p==='.info/serverTimeOffset'?0:get(p),P(p).at(-1))),60)}return f},off(){},
 set:async v=>{put(p,v)},update:async v=>{for(const[k,x]of Object.entries(v))put(p+'/'+k,x)},remove:async()=>put(p,null),push(v){const k='k'+Date.now()+Math.random().toString(36).slice(2,6);if(v!==undefined)put(p+'/'+k,v);const r=ref(p+'/'+k);return Object.assign(Promise.resolve(r),r)},
 transaction:async f=>{const v=f(get(p));if(v===undefined)return{committed:false,snapshot:snap(get(p))};put(p,v);return{committed:true,snapshot:snap(v)}},child:c=>ref(p+'/'+c),onDisconnect:()=>({set:async()=>{},remove:async()=>{},update:async()=>{},cancel:async()=>{}}),
 orderByChild(){return this},orderByKey(){return this},equalTo(){return this},limitToLast(){return this},limitToFirst(){return this},startAt(){return this},endAt(){return this}});
const cbs=[];const U=()=>localStorage.getItem('__prihlasen')==='1'?{uid:'u1',isAnonymous:false,email:'x@y.cz',displayName:'Shale',providerData:[{providerId:'password'}],updateProfile:async()=>{},getIdToken:async()=>'t',reload:async()=>{}}:null;
const auth={currentUser:U(),onAuthStateChanged(f){cbs.push(f);setTimeout(()=>f(auth.currentUser),150);return()=>{}},setPersistence:async()=>{},signInWithEmailAndPassword:async()=>{localStorage.setItem('__prihlasen','1');auth.currentUser=U();cbs.forEach(f=>setTimeout(()=>f(auth.currentUser),10));return{user:auth.currentUser}},signInAnonymously:async()=>({}),getRedirectResult:async()=>({}),signOut:async()=>{}};
const db={ref:p=>ref(p||''),goOnline(){},goOffline(){}};
const fb={apps:[],initializeApp(){fb.apps.push({});return{}},database:Object.assign(()=>db,{ServerValue:{TIMESTAMP:{'.sv':'timestamp'},increment:n=>n}}),auth:Object.assign(()=>auth,{Auth:{Persistence:{LOCAL:'l'}},GoogleAuthProvider:function(){this.setCustomParameters=()=>{}},EmailAuthProvider:{credential(){}}})};
const zp=Number(localStorage.getItem('__zpozdeni')||0);
if(zp){setTimeout(()=>{window.firebase=fb},zp)}else window.firebase=fb;
window.__db=rd;window.__put=put;
})()
"""

KLIK="t=>{const b=[...document.querySelectorAll('#modalContent button')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b}"
STAV="()=>{const c=__db().cloudSaves||{};return {conf:!!state.confirmed,l:state.char?.level,m:state.money,cloud:c.u1&&[c.u1.playerLevel,!!c.u1.state?.confirmed],hist:Object.values(c.u1_history||{}).map(x=>x.playerLevel).sort((a,b)=>b-a)}}"
HRDINA="()=>{Object.assign(state.char,{name:'Shale',gender:'male',classId:'raider',level:7});Object.assign(state,{confirmed:true,starterToolChosen:true,firstTravelDone:true,money:777,achievements:ACHIEVEMENTS.map(a=>a.id)})}"

class Zachrana(unittest.TestCase):
    setUpClass=test_litava.Litava.__dict__['setUpClass']
    vzor=None
    def tearDown(self): self.assertEqual(self.err,[])
    def nova(self,db=None,prihlasen=False,ls=None):
        c=self.browser.new_context(service_workers='block',viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='cs-CZ');self.addCleanup(c.close)
        p=self.p=c.new_page();self.err=[];p.on('pageerror',lambda e:self.err.append(str(e)));p.route('https://**',lambda r:r.abort());p.route('http://**',lambda r:r.abort())
        N=int(time.time()*1000);db={'serverReset':{'timestamp':N-240*86400000},'users':{'u1':{'nick':'Shale'}},'registeredNicks':{'shale':{'odid':'u1','nick':'Shale'}},**(db or {})}
        ulozit={'__db':json.dumps(db),**({'__prihlasen':'1'} if prihlasen else {}),**(ls or {})}
        p.add_init_script("if(!localStorage.getItem('__db'))for(const[k,v]of Object.entries(JSON.parse(sessionStorage.getItem('__kopie')||'null')||%s))localStorage.setItem(k,v);"%json.dumps(ulozit));p.add_init_script(SHIM);self.otevri()
    def otevri(self,ms=4500):
        # Zkušební prohlížeč při obnovení file:// občas zapomene CELÉ místní úložiště (i cizí klíče) – tehdy se vrátí kopie.
        # Co smaže hra sama, se nevrací: její mazání nechává náhradní databázi __db na místě.
        if self.p.url.startswith('file:'): self.js("()=>sessionStorage.setItem('__kopie',JSON.stringify({...localStorage}))");self.p.reload(timeout=90000)
        else: self.p.goto((Path(__file__).resolve().parents[2]/'hra/index.html').as_uri(),timeout=90000)
        self.p.wait_for_timeout(ms)
    def js(self,k,*a): return self.p.evaluate(k,*a)
    def save(self,level,kdy=15*3600000,conf=True,**k):
        if Zachrana.vzor is None:
            self.nova();self.js(HRDINA);Zachrana.vzor=json.loads(self.js("JSON.stringify(state)"))
        z=json.loads(json.dumps(self.vzor));z['char']['level']=level;z['_cloudSaveSeq']=400;z['confirmed']=conf;N=int(time.time()*1000)-kdy
        return {'savedAt':N,'_historyAt':N,'playerName':'Shale','playerLevel':level,'playerDay':27,'deviceId':'PC_1','state':z,**k}

    def test_stary_reset_nesmaze_postavu_na_novem_zarizeni(self):
        self.nova();self.js(HRDINA);self.js("saveGame(true)");self.otevri();s=self.js(STAV);self.assertEqual([s['conf'],s['l'],s['m']],[True,7,777])
    def test_opravdovy_reset_postavu_smaze(self):
        self.nova();self.js(HRDINA);self.js("saveGame(true)")
        self.js("()=>{localStorage.removeItem('lastResetAcknowledged');sessionStorage.setItem('cachedServerResetTs',Date.now()+5e6)}")
        self.otevri();self.assertFalse(self.js(STAV)['conf'])
    def test_prihlaseny_na_novem_zarizeni_dostane_postavu(self):
        self.nova({'cloudSaves':{'u1':self.save(12)}},True);self.assertEqual(self.js(STAV)['l'],12);self.otevri();s=self.js(STAV);self.assertEqual([s['l'],s['cloud'][0]],[12,12])
    def test_prazdna_postava_neprepise_cloud(self):
        self.nova({'cloudSaves':{'u1':self.save(12)}},True)
        self.js("async()=>{resetStateToDefault();state.confirmed=false;state.char.name='Shale';window._cloudConflictAcknowledged=true;await saveCloudSave()}");self.assertEqual(self.js(STAV)['cloud'],[12,True])
    def test_nacist_z_cloudu_funguje_i_pri_vytvareni_nove(self):
        self.nova({'cloudSaves':{'u1':self.save(12)}},True)
        self.js("async()=>{resetStateToDefault();window.creatingNewCharacter=true;sessionStorage.setItem('creatingNewCharacter','true');window._cloudConflictAcknowledged=true;await loadCloudSave(true)}");self.assertEqual(self.js(STAV)['l'],12)
    def test_prepsana_silnejsi_postava_zustane_v_zaloze(self):
        self.nova({'cloudSaves':{'u1':self.save(12)}},True)
        self.js("async()=>{state.char.level=1;window._cloudConflictAcknowledged=true;await saveCloudSave()}");self.p.wait_for_timeout(300);s=self.js(STAV);self.assertEqual(s['cloud'][0],1);self.assertEqual(s['hist'],[12,1])
        # Ani mnoho dalších uložení ji z historie nevytlačí
        self.js("async()=>{for(let i=0;i<9;i++){window._lastHistorySaveAt=0;await saveCloudSave();await new Promise(r=>setTimeout(r,20))}}");h=self.js(STAV)['hist'];self.assertEqual(h[0],12);self.assertLessEqual(len(h),6)
    def test_nabidne_a_vrati_ztracenou_postavu(self):
        prazdna=self.save(1,60000);prazdna['state'].pop('_characterFinalized',None)
        self.nova({'cloudSaves':{'u1':prazdna,'u1_history':{'slot_1':self.save(12),'slot_2':self.save(1,50000)}}},True);self.assertEqual(self.js(STAV)['l'],1)
        self.p.wait_for_function("document.querySelector('#modal.show')&&document.getElementById('modalContent').textContent.includes('Vrátit postavu')",timeout=40000)
        self.p.screenshot(path='/tmp/zachrana.png');self.assertIn('Level 12',self.js("document.getElementById('modalContent').textContent"));self.assertTrue(self.js(KLIK,'Vrátit postavu'));self.p.wait_for_timeout(1500)
        s=self.js(STAV);self.assertEqual([s['l'],s['cloud'][0]],[12,12]);self.otevri();self.assertEqual(self.js(STAV)['l'],12)
    def test_vlastni_novou_postavu_nerusi(self):
        nova=self.save(1,60000);nova['state']['_characterFinalized']=True
        self.nova({'cloudSaves':{'u1':nova,'u1_history':{'slot_1':self.save(12)}}},True);self.js("async()=>{closeModal();await ppNabidniZachranu()}");self.assertFalse(self.js("document.querySelector('#modal.show')?document.getElementById('modalContent').textContent.includes('Vrátit postavu'):false"))
        self.js("async()=>{state._characterFinalized=false;localStorage.setItem('pp_nova_hra',Date.now());await ppNabidniZachranu()}");self.assertFalse(self.js("document.querySelector('#modal.show')?document.getElementById('modalContent').textContent.includes('Vrátit postavu'):false"))
