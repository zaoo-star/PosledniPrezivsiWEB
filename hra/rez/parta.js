// Krátké osobní sliby navazují na původní příběhy. Paměť je na konkrétním
// členovi, ani dva stejné typy si nepřevezmou slib nebo odměnu toho druhého.
window.PPParta=(()=>{
    'use strict';
    const T=PPSvet.T,day=()=>PPSousede.day(),esc=s=>escapeHtml(String(s));
    const crew=()=>state.companions||[],alive=c=>c&&!c.isDead&&c.alive!==false&&(c.hp??1)>0;
    const active=c=>alive(c)&&c.inCombat!==false;
    const dog=()=>crew().find(c=>active(c)&&c.id==='dog');
    const name=c=>{
        const title=c.name||getCompanionName(c.id);
        return esc(window.ppT?ppT(title):title);
    };
    const chapters=()=>({
        key:[T('Mosazný klíč','Brass key'),T('Najdi klíč v zásuvce v patře domu.','Find a key in an upstairs drawer.'),T('Vzpomínka na tajnou schránku','The memory of a hidden safe')],
        aid:[T('Volání ze tmy','Call in the dark'),T('Pomoz spojce Bunkru 7 nebo zraněnému poutníkovi.','Help a Bunker 7 courier or an injured traveller.'),T('Vzpomínka na zachráněného člověka','The memory of a rescue')],
        peace:[T('Bílá vlajka','White flag'),T('Přijmi kapitulaci v průzkumu nebo vyjednej odchod hlídky.','Accept a surrender or negotiate a patrol’s withdrawal in exploration.'),T('Vzpomínka na složenou bílou vlajku','The memory of a folded white flag')]
    });
    function task(c){
        const first=({scout:'key',dog:'key',cat:'key',crow:'key',engineer_npc:'key',warrior:'peace',trader_npc:'peace'})[c.id]||'aid';
        return [first,...['aid','key','peace'].filter(id=>id!==first)].find(k=>!c.camp?.finished?.[k]);
    }
    function remember(k){
        for(const c of crew().filter(active)){
            const s=c.camp??={};
            s.last=k;
            if(s.promise===k)s.ready=true;
        }
    }
    function companion(u){
        return crew().find(c=>active(c)&&(c.uniqueId||c.id)===u.companionId);
    }
    function partner(cs){
        return cs.units.find(a=>a.isCompanion&&a.alive&&a.team==='player'&&a.hp>0&&(()=>{
            const c=companion(a);
            return c&&c.camp?.bond&&!c.camp?.hurt&&(c.hunger??100)>0&&(c.thirst??100)>0;
        })());
    }
    function warn(x,e){
        if(x.warned||!dog()||x.map.dist(e.cell,x.E.ve2.hero)>5||PPKraj.visible(x.E,e.cell))return;
        x.warned=true;
        const side=x.map.pos(e.cell).x<x.map.pos(x.E.ve2.hero).x?T('vlevo','on the left'):T('vpravo','on the right');
        const msg=T('Pes vrčí • kroky ','Dog growling • footsteps ')+side;
        add3DLog(msg);ve2Hint(msg);
    }
    const label=()=>T('U ohně','By the fire');
    const entry=()=>'<button class="btn sv-link" data-noi18n onclick="PPParta.open()"><img src="img/tlacitka/campfire.webp" alt="">'+label()+' · '+T('Sliby a vztahy','Promises & bonds')+'</button>';
    function open(index=-1,msg=''){
        const c=crew()[index],a=alive(c),animal=a&&_isAnimalCompanion(c),chap=chapters();
        const button=(k,l,off=false)=>'<button data-camp="'+k+'" '+(off?'disabled':'')+'>'+l+'</button>';
        let html='<div class="sv-dial"><img src="img/tlacitka/campfire.webp" alt=""><div><h3>'+
            (a?name(c):T('Družina','Company'))+'</h3></div></div>';
        if(msg)html+='<p class="sv-msg">'+esc(msg)+'</p>';
        const s=c?.camp||{},key=a&&task(c),plan=chap[key];
        if(!a){
            html+='<p>'+T('Dej slib, splň ho na výpravě a vrať se k ohni. Spřízněná dvojice si může v boji krýt záda.','Make a promise, keep it in the field and return to the fire. Bonded partners can protect one another in combat.')+'</p>';
            crew().forEach((q,i)=>{
                if(!alive(q))return;
                const m=q.camp||{};
                html+=button(i,name(q)+' · '+(m.hurt?T('Napětí','Tension'):m.ready?T('Splněno','Kept'):m.promise?chap[m.promise][0]:m.bond?T('Důvěra','Trust'):_isAnimalCompanion(q)?T('Přisednout','Sit together'):T('Promluvit','Talk')));
            });
        }else{
            const needy=(c.hunger??100)<=0||(c.thirst??100)<=0;
            const mood=s.hurt?T('Mrzí mě, že mě vždycky necháš stranou.','It hurts to be left out every time.'):needy?T('Chybí jídlo nebo voda.','Needs food or water.'):
                s.romance?T('„Dneska si sedni ke mně.“','“Sit with me tonight.”'):
                animal?T('Uvelebí se ti u nohou.','Settles at your feet.'):
                s.bond?T('„Vím, že se na tebe můžu spolehnout.“','“I know I can count on you.”'):
                T('„Řeči jsou levné. Uvidíme, co bude zítra.“','“Talk is cheap. Let’s see what tomorrow brings.”');
            html+='<p>'+mood+'</p><small>'+T('Loajalita','Loyalty')+' · '+(c.loyalty||0)+' / 100</small><progress max="100" value="'+Number(c.loyalty||0)+'"></progress>';
            if(s.last&&chap[s.last])html+='<p>'+chap[s.last][2]+'</p>';
            if(s.hurt)html+=button('mend',T('Vyslechnout a usmířit se','Hear them out and make peace'));
            else if(key){
                html+='<article><small>'+T('Slib','Promise')+' '+(1+Object.keys(s.finished||{}).length)+' / 3</small><h3>'+plan[0]+'</h3><p>'+plan[1]+'</p>';
                if(!s.promise)html+=button('start',T('Dát slovo','Give your word'));
                else if(s.ready)html+=button('keep',T('Splněno • upevnit pouto (+4)','Promise kept • deepen bond (+4)'));
                else html+='<small>'+T('Na výpravě musí být s tebou.','Bring this companion on your trip.')+'</small>';
                html+='</article>';
            }else html+='<p>'+T('Tři dodržené sliby. U ohně máš vždycky místo.','Three promises kept. There’s always room at the fire for you.')+'</p>';
            if(!animal&&!s.hurt&&crew().filter(q=>alive(q)&&!_isAnimalCompanion(q)).length>1&&s.talk!==day())
                html+=button('circle',T('Přizvat ostatní k ohni (+1 všem lidem)','Invite the others (+1 to all humans)'))+
                      button('alone',T('Mluvit v soukromí (+2, někdo se může urazit)','Talk privately (+2, someone may feel left out)'));
            if(!animal&&s.bond&&!s.hurt&&(c.loyalty||0)>=75&&['scout','warrior','trader_npc','medic_npc','engineer_npc'].includes(c.id)){
                if(s.romance)html+=button('friends',T('Zůstat přáteli','Remain friends'));
                else if(!crew().some(q=>alive(q)&&q.camp?.romance))
                    html+='<p>'+T('„Záleží mi na tobě. Chceš být víc než přátelé?“','“I care about you. Would you like us to be more than friends?”')+'</p>'+button('close',T('Ano, cítím to stejně','Yes, I feel the same'));
            }
            if(s.bond)html+='<p>'+T('V boji • jednou za střet můžeš v Taktice vybrat Souhru. Je třeba jídlo, voda a smír.','In combat • use Teamwork once per encounter in Tactics. Requires food, water and no unresolved conflict.')+'</p>';
            html+=button('list',T('Zpět k ohni','Back to the fire'));
        }
        showModal(label(),'<section data-noi18n class="sv-box">'+html+button('back',T('Společníci','Companions'))+'</section>');
        for(const b of document.querySelectorAll('[data-camp]'))b.onclick=()=>{
            if(!b.isConnected||window.combatState||window._explore3D?.running)return;
            const op=b.dataset.camp;
            if(op==='back')return showCompanionsInfo();
            if(op==='list')return open();
            if(/^\d+$/.test(op))return open(+op);
            if(!alive(c)||crew()[index]!==c||(c.camp&&c.camp!==s))return open();
            c.camp=s;
            let info='';
            if(op==='start'&&key&&!s.promise)s.promise=key;
            else if(op==='keep'&&s.ready&&s.promise===key&&key){
                s.ready=false;delete s.promise;(s.finished??={})[key]=true;s.bond=true;
                addCompanionLoyalty(c,4);info=T('Slib dodržen. V boji držíte spolu.','Promise kept. You now stand together in combat.');
            }else if(op==='mend'&&s.hurt){
                s.hurt=false;info=T('„Díky, že ses vrátil k ohni.“','“Thanks for coming back to the fire.”');
            }else if(op==='close'||op==='friends')s.romance=op==='close';
            else if(['alone','circle'].includes(op)&&s.talk!==day()){
                const humans=crew().filter(q=>alive(q)&&!_isAnimalCompanion(q));
                for(const q of humans){
                    const m=q.camp??={};
                    if(op==='circle'){if(m.talk!==day())addCompanionLoyalty(q,1);m.talk=day();m.hurt=false;}
                    else if(q===c){m.talk=day();addCompanionLoyalty(q,2);}
                    else if(m.talk!==day()&&(q.loyalty||0)<50)m.hurt=true;
                }
                info=humans.some(q=>q.camp.hurt)?T('Někdo zůstal stranou. Vrať se k ostatním.','Someone feels left out. Check in with your friends.'):T('Večer u ohně vám prospěl.','The evening together did you good.');
            }else return;
            saveGame(true);open(index,info);
        };
    }
    return {entry,open,remember,dog,warn,partner};
})();
