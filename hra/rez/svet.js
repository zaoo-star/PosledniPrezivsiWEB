// Jediný kalendář pro vysílání, výpravy a karavanu. Společný postup se čte
// z existující invaze. Závazek a jeho odměna patří do uložené hry postavy.
window.PPSvet=(()=>{
    'use strict';
    const T=(cs,en)=>window.PP_LANG==='en'?en:cs, K=PPKraj;
    const day=()=>PPSousede.day(), data=()=>state.world.kraj?.signal;
    const radio=()=>state.world.currentLocation==='radio_tower'||state.inv?.some(i=>i.id==='radio'||i.bonus==='radio');
    const operations=()=>[
        ['old_farm',T('Litava stoupá','Rising waters'),T('Proud podemlel most v Bučovicích. Tesařka čeká se dřevem u farmy.','The river has undercut a bridge in Bučovice. A carpenter is waiting with timber by the farm.'),
         T('„Trámy tu jsou. Chybí mi ruce.“','“I have the beams. I need a hand.”'),T('Pomoci naložit trámy','Load the beams'),T('Most přes Litavu je opět průchozí.','The bridge over the Litava is open again.')],
        ['forest_edge',T('Červené stuhy','Red ribbons'),T('Na okraji lesa se ztratila spojka s léky pro Bučovice. V karavaně dochází zásoby.','A courier carrying medicine for Bučovice lost the trail at the forest edge. Caravan supplies are running low.'),
         T('„Stuhy mě měly dovést k silnici. Všechny ale visí na jednom stromě.“','“These ribbons should lead to the road. They’re all on the same tree.”'),T('Ukázat cestu k silnici','Point out the road'),T('Léky dorazily do Bučovic.','The medicine reached Bučovice.')],
        ['old_shed',T('Tichý konvoj','Silent convoy'),T('Karavana ztratila signál. U kůlny čeká řidič s poslední funkční vysílačkou.','The caravan lost contact. A driver waits by the shed with the last working transmitter.'),
         T('„Čísla na mapě jsou rozmazaná. Přečteš mi polohu?“','“The numbers on my map are smudged. Can you read out our position?”'),T('Předat souřadnice','Relay the coordinates'),T('Karavana dohnala zpoždění.','The caravan is back on schedule.')],
        ['forest_edge',T('Hnízdo v lese','Nest in the woods'),T('Mutanti zabrali stezku. Hlídka hledá bezpečnou cestu k vodě. V lese teď zaslechnou i chůzi.','Mutants occupy the trail. A patrol needs a safe path to water. Even walking can be heard in the woods.'),
         T('„Slyšíš to? Za potokem je jich víc. Musíme varovat ostatní.“','“Hear that? There are more across the creek. We have to warn the others.”'),T('Vyznačit obchvat','Mark a detour'),T('Hlídka vyznačila bezpečnou cestu.','The patrol marked a safe route.')]
    ];
    function report(){
        const d=day(),s=data(),active=s?.accepted&&!s.done&&s.day>=d-1&&s.day<=d;
        const id=active?s.day:d;
        // Dokončení včerejší výzvy má ve zprávách vlastní závěr i po střídání dne.
        const index=s?.day===d&&s.done&&[0,1,2,3].includes(s.story)?s.story:id%4;
        const [loc,title,lead,quote,action,end]=operations()[index];
        return {day:id,index,loc,title,lead,quote,action,end,active:!!active,done:s?.day===d&&!!s.done};
    }
    const hot=()=>{
        const s=data(),d=day();
        return s?.accepted&&!s.done&&s.day>=d-1&&s.day<=d?s.day%4:-1;
    };
    function price(){
        const ev=window._invasionEventCache;
        if((data()?.done&&data().day===day())||(ev?.active&&ev.progress>=75))return 3;
        return [1,2].includes(hot())?5:4;
    }
    const offer=()=>price()+T('× šrot za 1 benzín','× scrap for 1 fuel');
    function accept(id){
        const r=report();
        if(id!==r.day||!radio()||r.active||r.done||window._explore3D||window.combatState||state.world.traveling)return false;
        K.get().signal={day:id,accepted:true};
        const places=state.world.revealedLocations??=[];
        if(Array.isArray(places)&&!places.includes(r.loc))places.push(r.loc);
        saveGame(true);return true;
    }
    // Přístupná buňka na cestě od vstupu, bez kolize s předměty a východy.
    function meet(x){
        if(hot()<0)return;
        const r=report(),{map:m,E}=x;
        if(E.locationId!==r.loc)return;
        const h=E.ve2.hero,queue=[h],seen=new Set([m.id(h)]);
        let p;
        for(const a of queue){
            const d=m.dist(h,a);
            if(d>=1&&!m.inner(a)&&m.clear(h,a)&&!m.passages.some(e=>m.dist(a,e.gate)<2)&&
                !E.enemies.some(e=>e.alive&&m.dist(a,e.cell)<3)&&!E.lootItems.some(o=>m.id(o.cell)===m.id(a))){
                p=a;if(d>=3)break;
            }
            if(d<5)for(const b of m.near(a))if(m.valid(b)&&!seen.has(m.id(b))&&!m.solid(b)){
                queue.push(b);seen.add(m.id(b));
            }
        }
        // I při zataraseném vchodu se lze spojit přes nabídku akcí.
        x.story.push(T('Bunkr 7 • Ozvi se spojce u vstupu.','Bunker 7 • Contact the courier at the entrance.'));
        return {kind:'help',cell:{x:(p||h).x,y:(p||h).y},signal:r.day};
    }
    function rescue(x){
        const {event:a,E}=x,r=report(),B=PPTabor;
        const valid=()=>E===window._explore3D&&E.running&&!E.inCombat&&!a.done&&x.map.dist(a.cell,E.ve2.hero)<=1&&
            report().day===a.signal&&report().active&&E.locationId===r.loc;
        if(!valid()){a.done=true;return B.finish(x,T('Spojení skončilo.','The transmission ended.'),false);}
        function complete(gift){
            if(!valid()||gift&&!K.pay({cloth:1}))return;
            a.done=true;
            const s=data();s.done=true;s.day=day();s.gift=gift;s.story=r.index;
            const k=K.get();k.helped=(k.helped||0)+1;
            window.PPParta?.remember('aid');
            if(gift)addResource('herbs',2,true);
            B.finish(x,r.end+' • '+offer());
        }
        B.panel(x,r.title,r.quote,[[r.action,()=>complete(false),T('Pomoc bez boje','Help without fighting'),false,'','talk'],
            [T('Přidat provizorní obvaz','Offer a bandage too'),()=>complete(true),T('1× látka za 2× byliny','1 cloth for 2 herbs'),!K.can({cloth:1}),'','help']]);
    }
    function flood(m){
        if(hot()!==0)return false;
        const ev=window._invasionEventCache;
        if(ev?.active&&ev.progress>=75)return false;
        const spans=m.bridges.filter(b=>!b.gone&&b.tiles.length);
        if(spans.length<2)return false;
        const b=spans.find(b=>b!==m.hero.cell?.span&&b!==m.hero.to?.span);
        if(!b)return false;
        b.gone=true;b.flood=true;return true;
    }
    function lamp(x){
        const battery=K.get().battery??={charge:60};
        x.lamp=battery.charge>0&&!battery.lampOff;
    }
    function step(x,p){
        const r=K.get().battery;
        if(x.lamp&&(K.night()||['dul','laborator'].includes(x.map.zone))){
            r.charge=Math.max(0,r.charge-1);
            if(!r.charge){x.lamp=false;x.last=null;ve2Hint(T('Zhaslo světlo • dobij ho v akcích','Light out • recharge in actions'));}
            else if(r.charge===8)ve2Hint(T('Svítilna • zbývá 8 kroků','Flashlight • 8 steps left'));
        }
        if(x.E.locationId==='forest_edge'&&x.mode==='walk'&&hot()===3)PPLes.sound(x.E,p);
    }
    function controls(x){
        const r=K.get().battery,B=PPTabor;
        const rows=[[x.lamp?T('Zhasnout','Light off'):T('Rozsvítit','Light on'),()=>{
            if(!x.lamp&&!r.charge)return;
            x.lamp=!x.lamp;r.lampOff=!x.lamp;x.last=null;
            B.finish(x,x.lamp?T('Svítilna svítí.','Flashlight on.'):T('Světlo zhasnuto.','Light off.'));
        },r.charge+T(' kroků ve tmě',' steps in darkness'),!r.charge,x.lamp?'lit':'','lamp']];
        if(r.charge<60)rows.push([T('Dobít kličkou','Wind the crank'),()=>{
            if(r.charge>=60)return;
            r.charge=60;r.lampOff=false;x.lamp=true;x.last=null;PPLes.sound(x.E,x.E.ve2.hero);
            B.finish(x,T('Dobito • hluk se rozléhá','Charged • noise carries'));
        },T('60 kroků • dělá hluk','60 steps • makes noise'),false,'','repair']);
        return rows;
    }
    return {report,radio,price,offer,accept,meet,rescue,flood,lamp,step,controls,T};
})();
