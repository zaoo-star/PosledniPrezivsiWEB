"""Tržiště, poptávky a dárky: předmět se nesmí ztratit, zdvojit ani přijít o vylepšení."""
import unittest
try: from . import test_krajina as zaklad
except ImportError: import test_krajina as zaklad

DB="""data=>{window._db=data;window._zruseno=[];window._zakaz=[];
 const get=p=>p.split('/').reduce((o,k)=>o==null?null:o[k],_db)??null;
 const put=(p,v)=>{if(_zakaz.some(z=>p.startsWith(z)))throw Error('PERMISSION_DENIED');const k=p.split('/'),l=k.pop();let o=_db;for(const x of k){if(o[x]==null){if(v===null)return;o[x]={}}o=o[x]}if(v===null)delete o[l];else o[l]=v};
 const snap=(v)=>({val:()=>v==null?null:JSON.parse(JSON.stringify(v)),exists:()=>v!=null,forEach:f=>Object.entries(v||{}).forEach(([key,x])=>f({key,val:()=>x}))});
 let n=0;
 const ref=(p,q)=>({transaction:async f=>{if(!/^marketplace\\/(offers|wanted)/.test(p)&&f(null)===undefined)return{committed:false};await 0;const v=f(JSON.parse(JSON.stringify(get(p))));if(v===undefined)return{committed:false,snapshot:snap(get(p))};put(p,v);return{committed:true,snapshot:snap(v)}},once:async()=>{let v=get(p);if(q?.f){v=Object.fromEntries(Object.entries(v||{}).filter(([,x])=>x?.[q.f]===q.e));if(!Object.keys(v).length)v=null}return snap(v)},
  set:async v=>{if(window._spadni)throw Error('sit');put(p,v)},update:async u=>{if(window._spadni)throw Error('sit');for(const k in u)put(p+'/'+k,u[k]?.__inc?(get(p+'/'+k)||0)+u[k].__inc:u[k])},remove:async()=>put(p,null),
  push:async v=>{if(window._spadni)throw Error('sit');put(p+'/nove'+(++n),v)},on(){},off(){},orderByChild:f=>ref(p,{f}),orderByKey:()=>ref(p),limitToLast:()=>ref(p,q),child:c=>ref(p+'/'+c),equalTo:e=>ref(p,{...q,e}),
  onDisconnect:()=>({cancel:async()=>_zruseno.push(p),update:async()=>{}})});
 multiplayerEnabled=true;firebaseDB={ref};
 window._odhlasen=0;
 window.firebase={auth:Object.assign(()=>({currentUser:{email:'p@x.cz',reauthenticateWithCredential:async()=>{}},signOut:async()=>{_odhlasen++}}),{EmailAuthProvider:{credential:()=>({})}}),database:{ServerValue:{TIMESTAMP:Date.now(),increment:n=>({__inc:n})}}};
 currentUser={uid:'u1',email:'p@x.cz',displayName:'Pepa',delete:async()=>{window._smazan=1}};
 state.char.name='Pepa';state.confirmed=true;state.world.currentLocation='shelter';confirm=()=>true;window._nabidky=()=>{marketplaceOffers=Object.entries(_db.marketplace?.offers||{}).map(([id,v])=>({...v,id}));wantedAds=Object.entries(_db.marketplace?.wanted||{}).map(([id,v])=>({...v,id}))};window._veci=id=>state.inv.filter(i=>i.id===id).reduce((a,i)=>a+(i.count||1),0);showMarketplace=async()=>{};showWantedAds=async()=>{};}"""


MEC="()=>{const m={...ITEMS.find(i=>i.type==='weapon'&&i.damage>5&&!i.cantSell),damage:99,_smithyUpgrades:3,enchantment:'fire',durability:40,maxDurability:120};state.inv=[m];return m.id}"
STARE="4*24*3600e3"

class Trziste(unittest.TestCase):
    setUpClass=classmethod(zaklad.Krajina.setUpClass.__func__)
    setUp=zaklad.Krajina.setUp
    tearDown=zaklad.Krajina.tearDown
    start=zaklad.Krajina.start
    def js(self,x,a=None): return self.page.evaluate(x,a)
    def go(self,d=None):
        self.start();self.js(DB,d or {'marketplace':{}});self.js("()=>{state.inv=[];state.money=1000;state.resources={wood:50}}")
    def okno(self,pocet,cena):
        self.js("([n,c])=>{document.querySelectorAll('.tt').forEach(e=>e.remove());document.querySelectorAll('#sellPriceInput,#sellCountInput').forEach(e=>e.remove());document.body.insertAdjacentHTML('beforeend',`<div class=tt><input id=sellPriceInput value=${c}><input id=sellCountInput value=${n}></div>`)}",[pocet,cena])
    def jiny(self): self.js("()=>{currentUser={uid:'u2',displayName:'Eva'};_nabidky()}")
    def ja(self): self.js("()=>{currentUser={uid:'u1',displayName:'Pepa'};_nabidky()}")

    def test_zaporny_pocet_nic_nepricte(self):
        self.go();self.okno(-20,5);self.js("()=>confirmSellResourceToMarket('wood')")
        self.assertEqual(self.js("state.resources.wood"),50);self.assertFalse(self.js("_db.marketplace.offers"))

    def test_vylepseni_prezije_prodej_i_nakup(self):
        self.go();i=self.js(MEC);self.okno(1,50);self.js("()=>confirmSellToMarket(0)");self.jiny()
        self.js("()=>buyMarketOffer(marketplaceOffers[0].id,1)")
        z=self.js("state.inv[0]");self.assertEqual((z['id'],z['damage'],z.get('_smithyUpgrades'),z.get('enchantment'),z.get('durability')),(i,99,3,'fire',40))

    def test_vylepseni_prezije_stazeni_a_nezdvoji_se(self):
        self.go();i=self.js(MEC);self.okno(1,50);self.js("()=>confirmSellToMarket(0)")
        self.js("()=>{Object.values(_db.marketplace.offers)[0].timestamp=Date.now()-"+STARE+";_nabidky()}")
        self.js("()=>Promise.all([checkExpiredOffers(),checkExpiredOffers(),checkExpiredOffers()])")
        self.assertEqual(self.js("state.inv.length"),1);z=self.js("state.inv[0]");self.assertEqual((z['damage'],z.get('_smithyUpgrades'),z.get('enchantment'),z.get('durability')),(99,3,'fire',40))

    def test_prodanou_nabidku_nejde_vratit(self):
        self.go();self.js(MEC);self.okno(1,50);self.js("()=>confirmSellToMarket(0)");self.js("()=>{_nabidky();Object.values(_db.marketplace.offers)[0].status='sold'}")
        self.js("()=>cancelMarketOffer(marketplaceOffers[0].id)");self.assertEqual(self.js("state.inv.length"),0)

    def test_zruseni_vrati_jen_zbytek(self):
        self.go();self.okno(10,5);self.js("()=>confirmSellResourceToMarket('wood')")
        self.js("()=>{_nabidky();const o=Object.values(_db.marketplace.offers)[0];o.count=4}")
        self.js("()=>cancelMarketOffer(marketplaceOffers[0].id)");self.assertEqual(self.js("state.resources.wood"),44)

    def test_hromadny_prodej(self):
        self.go();self.js("()=>{const g=id=>({...ITEMS.find(i=>i.id===id)});state.inv=[{...g('medkit'),count:5},{...g('knife')},{...g('bandage'),count:7}];state.runeBook={A:3};showBulkListMarketplace()}")
        self.js("()=>confirmBulkList()")
        o={v['item']['id']:v['count'] if 'count' in v else 1 for v in self.js("Object.values(_db.marketplace.offers)")}
        self.assertEqual(o,{'medkit':5,'knife':1,'bandage':7,'wood':50,'rune_A':3});self.assertEqual(self.js("[state.inv.length,state.resources.wood||0,state.runeBook.A||0]"),[0,0,0])

    def test_jidlo_trzistem_neomladne(self):
        self.go();self.js("()=>{state.time.days=20;const j=ITEMS.find(i=>PERISHABLE_FOOD[i.id]&&i.type==='consumable');window._j=j.id;state.inv=[{...j,count:1,obtainedDay:20-PERISHABLE_FOOD[j.id].days+1}]}")
        self.okno(1,5);self.js("()=>confirmSellToMarket(0)");self.jiny();self.js("()=>buyMarketOffer(marketplaceOffers[0].id,1)")
        self.assertEqual(self.js("PERISHABLE_FOOD[_j].days-(state.time.days-state.inv[0].obtainedDay)"),1)

    def poptavka(self,d=None):
        self.go({'marketplace':{'wanted':{'w':{'buyer':'Eva','itemName':'Věc (×9)','wantedCount':9,'status':'active',**(d or {})}}}});self.ja()
    def nabidni(self,pocet,cena,vec=0):
        self.js("([n,c,v])=>{document.querySelectorAll('.tt').forEach(e=>e.remove());makeOfferToWanted('w','Věc');closeModal();document.querySelectorAll('#offerPrice,#offerMessage,#offerItemSelect,#offerCount').forEach(e=>e.remove());document.body.insertAdjacentHTML('beforeend',`<div class=tt><input id=offerPrice value=${c}><input id=offerMessage><input id=offerItemSelect value=${v}><input id=offerCount value=${n}></div>`)}",[pocet,cena,vec])
        self.js("()=>submitOfferToWanted('w')");self.js("_nabidky()")

    def test_vracena_nabidka_jen_jednou_a_cela(self):
        self.poptavka();self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='medkit'),count:4}]}");self.nabidni(4,30)
        self.assertEqual(self.js("_veci('medkit')"),0);self.jiny();self.js("()=>deleteWantedAd('w')")
        self.ja();self.js("async()=>{await autoCollectMarketEarnings();await autoCollectReturns();await autoCollectMarketEarnings()}");self.assertEqual(self.js("_veci('medkit')"),4)

    def test_dvoji_prijeti_zaplati_jednou(self):
        self.poptavka();self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='medkit'),count:2}]}");self.nabidni(2,30);self.jiny();self.js("()=>{state.money=1000;state.inv=[]}")
        self.js("()=>Promise.all([acceptWantedOffer('w','Pepa',30),acceptWantedOffer('w','Pepa',30)])")
        self.assertEqual(self.js("[state.money,_veci('medkit')]"),[970,2]);self.assertEqual(len(self.js("_db.marketplace.notifications.Pepa")),1)

    def test_druha_nabidka_neprepise_prvni(self):
        self.poptavka();self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='medkit'),count:4}]}");self.nabidni(1,30);self.nabidni(2,30)
        self.assertEqual(self.js("_veci('medkit')+Object.values(_db.marketplace.wanted.w.offers).reduce((a,o)=>a+o.item.count,0)"),4)

    def test_nabidne_se_vybrany_kus_a_nasazeny_ne(self):
        self.poptavka();self.js("()=>{const k=ITEMS.find(i=>i.id==='knife');state.inv=[{...k,damage:77},{...k,damage:5}];state.equipped.weapon=state.inv[0]}");self.nabidni(1,30)
        self.assertEqual(self.js("Object.values(_db.marketplace.wanted.w.offers)[0].item.damage"),5);self.assertEqual(self.js("state.inv.map(i=>i.damage)"),[77])

    def test_runa_z_poptavky_se_vrati_do_knihy(self):
        self.poptavka();self.js("()=>{state.resources={};state.runeBook={A:2}}");self.nabidni(2,30);self.js("()=>cancelMyOffer('w','Pepa')")
        self.assertEqual(self.js("[state.runeBook.A,state.inv.length]"),[2,0])

    def test_darek_se_neztrati_ani_nezdvoji(self):
        self.go();self.js("()=>{state.inv=[{...ITEMS.find(i=>i.id==='medkit'),count:1}];_spadni=1}");self.js("()=>confirmSendGift('Eva',0)");self.assertEqual(self.js("_veci('medkit')"),1)
        self.js("()=>{_spadni=0;_db.gifts={Pepa:{a:{from:'Eva',item:{...ITEMS.find(i=>i.id==='medkit'),count:1}}}}}");self.js("async()=>{checkGifts();checkGifts();await new Promise(r=>setTimeout(r,600))}")
        self.assertEqual(self.js("_veci('medkit')"),2)

    def sklad(self,obsah):
        self.go({'clans':{'shelter':{'leader':'Pepa','members':{'Pepa':{'name':'Pepa'}},'buildings':{'clan_storage':{'level':1}},'clanStorage':obsah}}})
        self.js("()=>{loadClanData=async()=>{};getClanData=l=>_db.clans[l];canManageClan=()=>true;showClanStorage=()=>{}}")

    def test_klanovy_sklad_dvoji_vyber(self):
        self.sklad({'medkit':{'id':'medkit','name':'L','type':'consumable','icon':'x','count':1},'wood':{'id':'wood','name':'D','type':'resource','icon':'x','count':9}})
        self.js("()=>Promise.all([_withdrawFromClanStorage('shelter','medkit',1),_withdrawFromClanStorage('shelter','medkit',1)])");self.assertEqual(self.js("_veci('medkit')"),1)
        self.js("()=>_withdrawFromClanStorage('shelter','wood',9)");self.assertEqual(self.js("[state.resources.wood,_veci('wood')]"),[59,0])

    def test_klanovy_sklad_nemicha_vylepsene(self):
        self.sklad({});self.js(MEC);self.js("()=>{const k=ITEMS.find(i=>i.id===state.inv[0].id);state.inv.push({...k,damage:7,durability:50,maxDurability:50})}")
        self.js("async()=>{const id=state.inv[0].id;await _depositToClanStorage('shelter',id,1);await _depositToClanStorage('shelter',id,1);for(const k of Object.keys(_db.clans.shelter.clanStorage))await _withdrawFromClanStorage('shelter',k,9)}")
        self.assertEqual(sorted(self.js("state.inv.map(i=>[i.damage,i._smithyUpgrades||0,i.durability])")),[[7,0,50],[99,3,40]])

    def test_zmena_prezdivky_prevede_vsechno(self):
        d={k:{'Pepa':{'x':1},'Eva':{'x':2}} for k in ('notifications','gifts','factionMembers','pvpStats','tradeHistory')}
        d.update({'players':{'Pepa':{'superAbility':{'active':True}}},'playerAvatars':{'Pepa':'data:x'},'friends':{'Pepa':{'Eva':1},'Eva':{'Pepa':{'since':5}}},'online':{'Pepa':{'name':'Pepa'}},
          'registeredNicks':{'pepa':{'odid':'u1'},'eva':{'odid':'u2'}},'leaderboard':{'user_u1':{'name':'Pepa','score':9}},'users':{'u1':{'nick':'Pepa'}},'reviews':{'u1':{'authorName':'Pepa','text':'t'}},
          'landOwnership':{'a':{'owner':'Pepa','offer':{'seller':'Pepa','price':5}},'b':{'owner':'Eva'}},'chat':{'private':{'Pepa':{'z':1}}},
          'marketplace':{'offers':{'a':{'seller':'Pepa'},'b':{'seller':'Eva'}},'wanted':{'a':{'buyer':'Pepa'},'b':{'buyer':'Eva','offers':{'Pepa':{'seller':'Pepa','item':{'id':'knife'}}}}},'notifications':{'Pepa':{'n':{'moneyToAdd':50}}}}})
        self.go(d);self.js("()=>{window._znovu=0;_ppReload=()=>_znovu++;currentUser.updateProfile=async p=>{currentUser.displayName=p.displayName}}")
        zmen="async n=>{closeModal();state.char.lastNickChange=0;showChangeNickModal();document.getElementById('newNickInput').value=n;await confirmChangeNick();return document.getElementById('nickValidationMsg')?.textContent}"
        self.assertIn('zabraný',self.js(zmen,'Eva'));self.assertIn('Pepa',self.js("_db.players"))
        self.js("()=>{_db.mutedPlayers={Pepa:{until:Date.now()+1e6}}}");self.assertIn('zákaz',self.js(zmen,'Karel'));self.js("()=>{delete _db.mutedPlayers}")
        self.js(zmen,'Karel');self.page.wait_for_timeout(1500);db=self.js("_db");self.assertEqual(self.js("_znovu"),1)
        chat=db['chat'].pop('messages');self.assertTrue(any('Karel' in m['text'] and m['system'] for m in chat.values()));self.assertEqual(db['registeredNicks']['karel'].pop('previousNick'),'Pepa')
        db.pop('cloudSaves',None);self.assertNotIn('Pepa',str(db));self.assertNotIn('pepa',str(db))
        self.assertEqual(db['players']['Karel'],{'superAbility':{'active':True}});self.assertEqual(db['landOwnership'],{'a':{'owner':'Karel','offer':{'seller':'Karel','price':5}},'b':{'owner':'Eva'}})
        self.assertEqual(db['friends'],{'Karel':{'Eva':1},'Eva':{'Karel':{'since':5}}});self.assertEqual(db['marketplace']['wanted']['b']['offers'],{'Karel':{'seller':'Karel','item':{'id':'knife'}}})
        self.assertEqual(db['marketplace']['notifications'],{'Karel':{'n':{'moneyToAdd':50}}});self.assertEqual(db['leaderboard']['user_u1'],{'name':'Karel','score':9});self.assertEqual(db['notifications']['Eva'],{'x':2})

if __name__=='__main__': unittest.main()
