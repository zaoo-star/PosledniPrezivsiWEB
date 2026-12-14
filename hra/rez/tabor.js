// Akce na dosah ruky. Všechny obrazovky využívají stávající pauzu průzkumu.
window.PPTabor=(()=>{
    'use strict';
    const K=PPKraj;
    const eq=(a,b)=>a.x===b.x&&a.y===b.y;
    const fresh=t=>t&&Date.now()-t<K.day;
    const usable=E=>E&&E===window._explore3D&&E.running&&!E.inCombat&&!E.ve2.busy&&!E._diceBusy&&!window.combatState;
    const buttons={walk:'Chůze',run:'Běh',sneak:'Plížení',crouch:'Přikrčit se'};
    function panel(x,title,note,actions,opts={}){
        const E=x.E,o=document.getElementById('ve2over');
        if(!o||!usable(E))return;
        PPLes.cancel(E);
        o.dataset.k='field';PPHlasy.clear(E);
        const box=document.createElement('section');
        box.className='kr-sheet';
        box.innerHTML='<header><div><small></small><strong></strong></div><button aria-label="Zavřít">×</button></header>'+
            '<p></p><div class="kr-actions"></div>';
        box.querySelector('small').textContent=opts.sub||'PRŮZKUM';
        box.querySelector('strong').textContent=title;
        box.querySelector('p').textContent=note;
        box.querySelector('button').onclick=()=>{ve2ClosePanel();ve2Hint('Klepni, kam chceš jít');};
        o.replaceChildren(box);
        for(const [text,fn,details,disabled,style] of actions){
            const b=document.createElement('button');b.type='button';b.textContent=text;
            if(details){const s=document.createElement('small');s.textContent=details;b.appendChild(s);}
            b.disabled=!!disabled;b.className=style||'';
            b.onclick=()=>{
                if(!usable(E)||!b.isConnected||b.disabled||o.dataset.k!=='field')return;
                b.disabled=true;fn();
                if(b.isConnected)b.disabled=!!disabled;
            };
            box.lastChild.appendChild(b);
        }
        return box;
    }
    function finish(x,line,save=true){
        ve2ClosePanel();ve2Hint(line);add3DLog(line);
        ve2Status();ve2Kick(600);
        if(save){K.remember(x.E);saveGame(true);}
    }
    function confirm(x,title,text,fn,back){
        panel(x,title,text,[['Potvrdit',fn,null,false,'yes'],['Zpět',back]]);
    }
    function paid(x,name,cost,fn,back){
        return [name,()=>confirm(x,name,'Spotřebuješ '+K.cost(cost)+'.',()=>{
            if(!K.pay(cost))return finish(x,'Chybí materiál.',false);
            fn();
        },back),K.cost(cost),!K.can(cost)];
    }
    function here(x){
        const p=x.E.ve2.hero;
        return x.houses.findIndex(h=>h.inside(p)||eq(h.door,p));
    }
    function tag(x){
        const b=document.querySelector('#krMode');
        if(b){b.textContent=buttons[x.mode];b.classList.toggle('quiet',x.mode==='sneak'||x.mode==='crouch');}
    }
    function bind(E,cv){
        const x=K.view(E);if(!x)return;
        const b=document.createElement('button');
        b.id='krMode';b.type='button';b.title='Pohyb, světlo a táboření';
        b.setAttribute('aria-label','Způsob pohybu, světlo a táboření');
        b.onclick=()=>open(E);
        cv.parentNode.appendChild(b);tag(x);
    }
    function open(E){
        const x=K.view(E);if(!x||!usable(E))return;
        const s=x.map.session(E.les);
        if(s.walk){
            if(s.walk.outside)return;
            E.ve2.route=[];s.goal=s.foe=s.loot=s.work=s.passage=null;
            s.menuAfterStep=true;ve2Hint('Zastavuješ…');return;
        }
        const {r,map}=x,p=E.ve2.hero,n=here(x),at=n>=0?x.houses[n]:null;
        if(x.searchUntil>performance.now())x.searchUntil=0;
        const rows=Object.entries(buttons).map(([m,title],i)=>[title,()=>{
            x.mode=m;tag(x);finish(x,buttons[m]+' • '+['běžné tempo','hluk přitáhne pozornost','za zády hlídky projdeš tiše','pomalu a nízko u země'][i],false);
        },['Běžné tempo','Rychleji za energii','Potichu za zády','Pomalu a v krytu'][i],m==='run'&&state.status.energy<3,x.mode===m?'yes':'']);
        const key=map.id(p),has=!!r.boxes[key],wreck=K.car();
        rows.push([x.lamp?'Zhasnout světlo':'Rozsvítit světlo',()=>{x.lamp=!x.lamp;x.last=null;finish(x,x.lamp?'Za tmy svítíš před sebe.':'Světlo zhasnuto.',false);},'Po setmění a v podzemí']);
        if(at&&!at.model?.fallen)rows.push(['Prohlédnout dům',()=>house(x,n),'Sklep, patro a odpočinek',false,'yes']);
        rows.push([has?'Otevřít skrýš':'Schovat zásoby',()=>stash(x,key),'Na tomto políčku']);
        rows.push(['Postavit zátaras',()=>walls(x),'Vyber sousední pole']);
        if(wreck&&wreck.at===E.locationId)rows.push(['Automobil',()=>car(x),wreck.enabled?'Jízda zapnuta':'Zaparkovaný']);
        const around=map.near(p);
        for(const o of map.objects.filter(o=>!o.gone&&!o.wall&&around.some(t=>eq(o,t))&&type(o)).slice(0,3)){
            rows.push([type(o),()=>object(x,o),'Na dosah']);
        }
        if(x.event&&!x.event.done&&map.dist(p,x.event.cell)<=1)rows.push(['Událost v okolí',()=>event(x)]);
        panel(x,'Co chceš udělat?','Klepnutím na svou postavu se sem můžeš kdykoliv vrátit. Podržením předmětu zjistíš, co s ním jde dělat.',rows,
            {sub:'ENERGIE '+Math.round(state.status.energy)+' / 100'});
    }
    function stash(x,key){
        if(key!==x.map.id(x.E.ve2.hero))return;
        const r=x.r,box=r.boxes[key]||{};
        const rows=[];
        for(const k of ['scrap','wood','cloth','metal','herbs','fuel','electronics']){
            const n=Math.floor(state.resources[k]||0),stored=box[k]||0;
            if(!n&&!stored)continue;
            const move=amount=>{
                if(key!==x.map.id(x.E.ve2.hero)||r.boxes[key]&&r.boxes[key]!==box)return;
                if(amount>0&&!K.pay({[k]:amount}))return;
                if(amount<0){
                    if(stored<-amount||box[k]<-amount)return;
                    state.resources[k]-=amount;
                }
                box[k]=(box[k]||0)+amount;
                if(!box[k])delete box[k];
                if(Object.keys(box).length)r.boxes[key]=box;else delete r.boxes[key];
                saveGame(true);stash(x,key);
            };
            const name=K.cost({[k]:1}).slice(3);
            rows.push(['Uložit · '+name,()=>move(1),'U sebe '+n,!n],['Vzít · '+name,()=>move(-1),'Ve skrýši '+stored,!stored]);
        }
        panel(x,'Skrýš v terénu',rows.length?'Přesouváš vždy jeden kus. K zásobám se dostaneš, až budeš stát na stejném políčku. Na mapě ho označuje modrý křížek.':'Nemáš žádné volné suroviny.',rows);
    }
    function walls(x){
        const {map,E}=x,p=E.ve2.hero,rows=[];
        const labels=['západ','východ','severozápad','severovýchod','jihozápad','jihovýchod'];
        for(const q of map.near(p)){
            const a=map.pos(p),b=map.pos(q),dir=labels[(b.y===a.y?0:b.y<a.y?2:4)+(b.x>a.x?1:0)];
            if(!map.barrier(E,q,false))continue;
            rows.push(['Na '+dir,()=>confirm(x,'Postavit zátaras?','Spotřebuješ 2× dřevo. Zátaras zůstane stát i po odchodu.',()=>{
                if(!K.can({wood:2})||!map.barrier(E,q,true))return finish(x,'Na tomto místě už nejde stavět.',false);
                K.pay({wood:2});finish(x,'Zátaras stojí. Podržením ho můžeš rozebrat.');
            },()=>walls(x)),'2× dřevo',!K.can({wood:2})]);
        }
        panel(x,'Zátaras',rows.length?'Vyber volné místo. Průchody a přístupy do domů musí zůstat volné.':'Zde není vhodné místo. Popojdi do otevřeného prostoru.',rows);
    }
    function house(x,n){
        const h=x.houses[n],r=x.r,claimed=r.shelters.includes(n);
        if(!h||h.model?.fallen||here(x)!==n)return finish(x,'Sem už se nedá vstoupit.',false);
        const rows=[['Sejít do sklepa',()=>PPPatro.enter(x,n,-1),'Schody dolů'],['Vyjít do patra',()=>PPPatro.enter(x,n,1),'Schody nahoru']];
        if(!claimed)rows.push(paid(x,'Zabydlet dům',{wood:4,cloth:2},()=>{r.shelters.push(n);finish(x,'Máš nový úkryt. Odpočinek je tu účinnější.');},()=>house(x,n)));
        const safe=!x.E.enemies.some(e=>e.alive&&x.map.dist(e.cell,h.cell)<=4);
        const until=(K.get().rest||0)+20*60000,wait=Math.ceil((until-Date.now())/60000);
        const text='Spotřebuješ 1 jídlo a 1 vodu. Obnovíš si až '+(claimed?'60 energie a 20 zdraví':'30 energie a 5 zdraví')+'. Znovu můžeš spát za 20 minut.';
        const food=id=>state.inv.find(i=>i.id===id&&(i.count??1)>0);
        const ready=!!food('food')&&!!food('water');
        rows.push(['Přespat',()=>confirm(x,'Přespat v domě?',text,()=>{
            if(!food('food')||!food('water')||K.get().rest+1200000>Date.now()||here(x)!==n)return;
            removeItemFromInventory(food('food'));removeItemFromInventory(food('water'));
            state.status.energy=Math.min(100,state.status.energy+(claimed?60:30));
            state.char.hp=Math.min(state.char.maxHp,state.char.hp+(claimed?20:5));K.get().rest=Date.now();
            finish(x,'Vyspal ses. Energii máš na '+Math.round(state.status.energy)+' %.');
        },()=>house(x,n)),!safe?'Poblíž je hlídka':wait>0?'Za '+wait+' min':ready?'1 jídlo a 1 voda':'Chybí jídlo nebo voda',!safe||wait>0||!ready]);
        rows.push(['Skrýš',()=>stash(x,x.map.id(x.E.ve2.hero)),'U nohou postavy']);
        panel(x,claimed?'Tvůj úkryt':'Opuštěný dům',claimed?'Tady si můžeš bezpečněji odpočinout.':'Zabydlený dům poznáš na mapě podle modré střechy. Ve sklepě zkus najít dutou zeď.',rows);
    }
    function car(x){
        const c=K.car();if(!c||c.at!==x.E.locationId)return;
        panel(x,'Opravené auto','Cesta bude o 35 % kratší. Na každou jízdu potřebuješ 1 benzín. Bez benzínu půjdeš pěšky a auto tu počká.',[
            [c.enabled?'Zaparkovat':'Jezdit autem',()=>{c.enabled=!c.enabled;finish(x,c.enabled?'Na další cestu pojedeš autem, pokud máš palivo.':'Auto počká tady.');},'Benzín u sebe · '+(state.resources.fuel||0)]]);
    }
    const vehicle=o=>o.i===7&&o.p?.sprite!==2;
    function type(o){
        if(o.gone||o.wall)return '';
        if(vehicle(o))return 'Kufr auta';
        if(o.p?.sprite===8||o.i===7||o.i===35||o.i===31||o.i==='storage'||o.i==='workshop')return 'Zásoby';
        return '';
    }
    function search(x,key,title){
        if(fresh(x.r.opened[key]))return 'Tady už jsi hledal.';
        x.r.opened[key]=Date.now();
        const loot=_fxTake(x.E,{kind:title},1);
        x.searchUntil=performance.now()+930;
        PPHlasy.found(x.E,{kind:title},loot);
        PPLes.sound(x.E,x.E.ve2.hero);
        return title+' • '+(loot[0]?.items?.[0]?.name||'nic k odnesení');
    }
    function object(x,o){
        if(!type(o)||x.map.dist(o,x.E.ve2.hero)>1)return;
        const hot=o.p.fire&&!x.map.damage.out[o.key];
        if(hot)return finish(x,'Nejprve uhas oheň.',false);
        const rows=[['Prohledat',()=>finish(x,search(x,o.key,type(o))),fresh(x.r.opened[o.key])?'Prohledáno':'Nález odneseš východem',fresh(x.r.opened[o.key])]];
        if(vehicle(o)&&!K.car())rows.push(paid(x,'Opravit auto',{scrap:8,metal:4,electronics:2},()=>{
            K.get().car={at:x.E.locationId,enabled:true};
            x.r.opened[o.key]=Date.now();x.map.takeCar(o);x.map.session(x.E.les).radar=null;x.last=null;saveGame(true);car(x);
        },()=>object(x,o)));
        if(vehicle(o)&&K.car()?.at===x.E.locationId)rows.push(['Moje auto',()=>car(x)]);
        panel(x,type(o),vehicle(o)?'Prohledej zavazadlový prostor. S opraveným autem můžeš cestovat mezi lokacemi.':'Prohledání dělá hluk.',rows);
    }
    function event(x){
        const a=x.event;
        if(!a||a.done||x.map.dist(x.E.ve2.hero,a.cell)>1)return;
        const wrap=msg=>{a.done=true;x.r.done=a.n;finish(x,msg);};
        const k=K.get();
        if(a.kind==='fall'&&!a.fallen)return finish(x,'Něco se sype ze střechy. Raději poodstup.',false);
        if(a.kind==='trade')return panel(x,'Putovní obchodník','„Do kopců pojedu až za světla. Chceš trochu benzínu?“',[
            ['Vyměnit',()=>wrap(K.exchange(x.E.locationId)),'4 šroty za 1 benzín']]);
        if(a.kind==='help')return panel(x,'Volání o pomoc','„Prosím, potřebuju něco na ránu. Mám jen špinavý hadr.“',[
            ['Dát bylinu',()=>{if(K.pay({herbs:1})){k.helped=(k.helped||0)+1;wrap('Poutník přežil. V Bučovicích se o tom doslechnou.');}},'1× byliny',!K.can({herbs:1})],['Odejít',()=>wrap('Nechal jsi poutníka u cesty.')]]);
        if(a.kind==='flee')return panel(x,'Uprchlík','„Běž pryč, za mnou jde hlídka! Nakreslím ti do mapy, kde jsem je viděl.“',[
            ['Zeptat se na cestu',()=>{x.tip=x.E.enemies.filter(e=>e.alive).map(e=>({...e.cell}));wrap('Červené křížky v plánu označují poslední známou polohu hlídek.');}]]);
        if(a.kind==='fall')return panel(x,'Praskající stěna','Poblíž se drolí opuštěný dům. Pozůstatky pod trámy by mohly jít prohledat.',[
            ['Prohlédnout suť',()=>wrap(search(x,'event'+a.n,'Suť'))]]);
        panel(x,'Zapadlá brašna','Z bláta vyčnívá popruh.',[['Otevřít',()=>wrap(search(x,'event'+a.n,'Brašna'))]]);
    }
    return {bind,open,here,house,stash,type,object,search,panel,finish,event,confirm};
})();
