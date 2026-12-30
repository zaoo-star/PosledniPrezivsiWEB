"""Smazání účtu: po hráči nic nezbude, ostatním nezmizí nic a automatické ukládání nic nevrátí."""
import unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

DB="""data=>{window._db=data;window._zruseno=[];window._zakaz=[];
 const get=p=>p.split('/').reduce((o,k)=>o==null?null:o[k],_db)??null;
 const put=(p,v)=>{if(_zakaz.some(z=>p.startsWith(z)))throw Error('PERMISSION_DENIED');const k=p.split('/'),l=k.pop();let o=_db;for(const x of k){if(o[x]==null){if(v===null)return;o[x]={}}o=o[x]}if(v===null)delete o[l];else o[l]=v};
 const snap=(v)=>({val:()=>v==null?null:JSON.parse(JSON.stringify(v)),exists:()=>v!=null,forEach:f=>Object.entries(v||{}).forEach(([key,x])=>f({key,val:()=>x}))});
 let n=0;
 const ref=(p,q)=>({once:async()=>{let v=get(p);if(q?.f)v=Object.fromEntries(Object.entries(v||{}).filter(([,x])=>x?.[q.f]===q.e));return snap(v)},
  set:async v=>put(p,v),update:async u=>{for(const k in u)put(p+'/'+k,u[k])},remove:async()=>put(p,null),
  push:async v=>put(p+'/nove'+(++n),v),on(){},off(){},orderByChild:f=>ref(p,{f}),equalTo:e=>ref(p,{...q,e}),
  onDisconnect:()=>({cancel:async()=>_zruseno.push(p),update:async()=>{}})});
 multiplayerEnabled=true;firebaseDB={ref};
 window._odhlasen=0;
 window.firebase={auth:Object.assign(()=>({currentUser:{email:'p@x.cz',reauthenticateWithCredential:async()=>{}},signOut:async()=>{_odhlasen++}}),{EmailAuthProvider:{credential:()=>({})}}),database:{ServerValue:{TIMESTAMP:1}}};
 currentUser={uid:'u1',email:'p@x.cz',displayName:'Pepa',delete:async()=>{window._smazan=1}};
 state.char.name='Pepa';state.confirmed=true;}"""

def data():
    jmena=lambda:{'Pepa':{'x':1},'Eva':{'x':1}}
    uid=lambda:{'u1':{'x':1},'u2':{'x':1}}
    return {'cloudSaves':{**uid(),'u1_history':{'a':1}},'users':uid(),'reviews':uid(),
     'leaderboard':{'user_u1':{'name':'Pepa'},'user_u2':{'name':'Eva'}},
     **{k:jmena() for k in ('online','presence','players','playerAvatars','factionMembers','notifications','gifts','pvpStats','pokerStats','abyssLeaderboard','tradeHistory')},
     'friends':{'Pepa':{'Eva':1},'Eva':{'Pepa':1,'Jan':1}},'ratings':{'Pepa':{'Eva':1},'Eva':{'Pepa':1,'Jan':1}},
     'registeredNicks':{'pepa':{'odid':'u1'},'eva':{'odid':'u2'}},
     'chat':{'messages':{'a':{'author':'Pepa'},'b':{'author':'Eva'}},'private':jmena(),'reactions':{'b':{'ok':{'Pepa':1,'Eva':1}}}},
     'marketplace':{'offers':{'a':{'seller':'Pepa'},'b':{'seller':'Eva'}},'wanted':{'a':{'buyer':'Pepa'},'b':{'buyer':'Eva'}}},
     'bugReports':{'a':{'player':'Pepa'},'b':{'player':'Eva'}},
     'graveyard':{'a':{'name':'Pepa'},'b':{'name':'Eva'}},'landOwnership':{'a':{'owner':'Pepa'},'b':{'owner':'Eva'}},
     'gameIdeas':{'a':{'text':'x','votedBy':{'Pepa':1,'Eva':1}}},'territories':{'a':{'owner':'k','contributors':{'Pepa':1,'Eva':2}}},
     'clans':{'sam':{'leader':'Pepa','members':{'Pepa':{'joinedAt':1}}},
              'vic':{'leader':'Pepa','vault':{'money':5},'members':{'Pepa':{'joinedAt':1},'Jan':{'joinedAt':9},'Eva':{'joinedAt':3}},'officers':{'Pepa':1}},
              'cizi':{'leader':'Eva','members':{'Eva':{'joinedAt':1}}}},
     'clanChat':{'sam':{'messages':{'a':1}},'vic':{'messages':{'a':1}}},
     'forum':{'topics':{'sam':{'authorId':'u1','authorName':'Pepa'},'spolu':{'authorId':'u1','authorName':'Pepa','title':'T'},'cizi':{'authorId':'u2','authorName':'Eva'}},
              'posts':{'1':{'topicId':'sam','authorId':'u1'},'2':{'topicId':'spolu','authorId':'u1'},'3':{'topicId':'spolu','authorId':'u2','authorName':'Eva'}}},
     'hallOfFame':{'a':{'name':'Eva'}}}

class SmazaniUctu(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)

    def test_nic_nezbude_a_ostatnim_nic_nezmizi(self):
        self.start();self.js(DB,data());self.js("()=>_doDeleteAccount('Pepa','heslo')")
        db=self.js("_db");hlaseni=[v for k,v in db['bugReports'].items() if k.startswith('nove')]
        self.assertEqual(len(hlaseni),1);self.assertEqual(hlaseni[0]['status'],'resolved',hlaseni[0]['description'])
        db['bugReports']={k:v for k,v in db['bugReports'].items() if not k.startswith('nove')}
        text=str(db)
        for stopa in ('Pepa','pepa','u1'): self.assertNotIn(stopa,text)
        cekam=data()
        for k in ('online','players','factionMembers','pvpStats','tradeHistory','gifts'): self.assertEqual(db[k],{'Eva':cekam[k]['Eva']})
        self.assertEqual(db['leaderboard'],{'user_u2':{'name':'Eva'}});self.assertEqual(db['friends'],{'Eva':{'Jan':1}});self.assertEqual(db['ratings'],{'Eva':{'Jan':1}})
        self.assertEqual(db['chat']['messages'],{'b':{'author':'Eva'}});self.assertEqual(db['chat']['reactions'],{'b':{'ok':{'Eva':1}}})
        self.assertEqual(set(db['clans']),{'vic','cizi'});self.assertEqual(db['clans']['vic']['leader'],'Eva');self.assertEqual(set(db['clans']['vic']['members']),{'Jan','Eva'});self.assertEqual(db['clans']['vic']['vault'],{'money':5})
        self.assertEqual(db['clans']['cizi'],cekam['clans']['cizi']);self.assertEqual(set(db['clanChat']),{'vic'})
        self.assertEqual(set(db['forum']['topics']),{'spolu','cizi'});self.assertEqual(db['forum']['topics']['spolu']['authorName'],'Smazaný hráč');self.assertEqual(set(db['forum']['posts']),{'3'})
        self.assertIn('online/Pepa',self.js("_zruseno"));self.assertEqual(self.js("[_smazan,_odhlasen]"),[1,1])
        self.assertEqual(self.errors,[])

    def test_automaticke_ukladani_nic_nevrati(self):
        self.start();self.js(DB,data());self.js("()=>_doDeleteAccount('Pepa','heslo')")
        self.js("async()=>{saveGame(true);await saveCloudSave();await submitScore();await updateFactionActivity();await forceCloudSave('test')}")
        self.page.wait_for_timeout(1500);db=self.js("_db")
        self.assertNotIn('u1',db['cloudSaves']);self.assertNotIn('user_u1',db['leaderboard']);self.assertNotIn('Pepa',db['online']);self.assertNotIn('Pepa',db['factionMembers'])
        self.assertIsNone(self.js("localStorage.getItem('survival_hero_save')"))

    def test_co_nejde_smazat_se_nahlasi(self):
        d=data();d['hallOfFame']['z']={'name':'Pepa'}
        self.start();self.js(DB,d);self.js("_zakaz.push('reviews/')");self.js("()=>_doDeleteAccount('Pepa','heslo')")
        h=[v for k,v in self.js("_db.bugReports").items() if k.startswith('nove')][0]
        self.assertEqual(h['status'],'new');self.assertIn('recenze',h['description']);self.assertIn('Síň slávy',h['description']);self.assertEqual(h['uid'],'u1')

if __name__=='__main__': unittest.main()
