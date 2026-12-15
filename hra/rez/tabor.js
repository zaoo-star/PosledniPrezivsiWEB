// Akce na dosah ruky. Všechny obrazovky využívají stávající pauzu průzkumu.
window.PPTabor=(()=>{
    'use strict';
    const K=PPKraj;
    const eq=(a,b)=>a.x===b.x&&a.y===b.y;
    const fresh=t=>t&&Date.now()-t<K.day;
    const usable=E=>E&&E===window._explore3D&&E.running&&!E.inCombat&&!E.ve2.busy&&!E._diceBusy&&!window.combatState;
    const buttons={walk:'Chůze',run:'Běh',sneak:'Plížení',crouch:'Přikrčit se'};
    // Stejné ilustrace jako ve výbavě a na dolním panelu průzkumu.
    const art={
        wait:'tlacitka/hourglass',alert:'tlacitka/hazard-sign',walk:'items/hiking_boots',run:'tlacitka/run',sneak:'items/camouflage',crouch:'items/knee_pads',
        lamp:'items/flashlight',bag:'tlacitka/cardboard-box',wall:'items/stone_wall',house:'tlacitka/village',
        bed:'tlacitka/bed',build:'tlacitka/anvil-impact',down:'tlacitka/dungeon-gate',up:'tlacitka/tower',
        search:'tlacitka/magnifying-glass',repair:'tlacitka/wrench',car:'tlacitka/fuel',event:'tlacitka/compass',
        back:'tlacitka/exit-door',yes:'tlacitka/checked-shield',help:'items/herbs',trade:'tlacitka/handshake',
        talk:'tlacitka/chat-bubble',pack:'tlacitka/backpack',loot:'vypravy/nalez0'
    };
    const icon=key=>{
        const i=document.createElement('img');i.alt='';i.draggable=false;
        i.src='img/'+(art[key]||'items/'+key)+'.webp';
        return i;
    };
    function divider(label,energy){
        const d=document.createElement('div');d.className='kr-sep';d.textContent=label;
        if(energy){
            const v=Math.max(0,Math.min(100,Math.round(state.status.energy)));
            const m=document.createElement('span');m.className='kr-energy';
            m.innerHTML='Energie <i></i><b>'+v+' / 100</b>';
            m.style.setProperty('--charge',v+'%');
            if(v<3)m.classList.add('low');
            d.append(m);
        }
        return d;
    }
    function panel(x,title,note,actions,opts={}){
        const E=x.E,o=document.getElementById('ve2over');
        if(!o||!usable(E))return;
        PPLes.cancel(E);
        o.dataset.k='field';PPHlasy.clear(E);
        const box=document.createElement('section');
        box.className='kr-sheet';box.dataset.view=opts.view||'detail';
        box.setAttribute('role','dialog');box.setAttribute('aria-label',title);
        box.innerHTML='<div class="kr-head"><div><small></small><strong></strong></div><button type="button" aria-label="Zavřít"></button></div>'+
            '<p></p><div class="kr-actions"></div>';
        box.querySelector('small').textContent=opts.sub||'PRŮZKUM';
        box.querySelector('strong').textContent=title;
        const line=box.querySelector('p'),grid=box.lastChild;
        line.textContent=note;
        box.querySelector('button').onclick=()=>{ve2ClosePanel();ve2Hint('Klepni, kam chceš jít');};
        if(opts.info)line.before(opts.info);
        let index=0;
        for(const [text,fn,details,disabled,style,picture] of actions){
            if(opts.view==='field'){
                if(index===0)grid.append(divider('Pohyb',true));
                if(index===4)grid.append(divider('V dosahu'));
            }
            const b=document.createElement('button');b.type='button';
            const name=document.createElement('span');name.textContent=text;
            if(details){const s=document.createElement('small');s.textContent=details;name.appendChild(s);}
            if(picture)b.append(icon(picture));
            b.append(name);
            b.disabled=!!disabled;b.className=style||'';
            if(opts.view==='field'&&index<4)b.setAttribute('aria-pressed',String(style==='yes'));
            b.onclick=()=>{
                if(!usable(E)||!b.isConnected||b.disabled||o.dataset.k!=='field')return;
                b.disabled=true;fn();
                if(b.isConnected)b.disabled=!!disabled;
            };
            grid.appendChild(b);index++;
        }
        // V posledním řádku nemusí být dvojice. Tlačítko domu má vlastní řádek.
        const paired=grid.querySelectorAll('button:not(.place)');
        if(opts.view!=='room'&&paired.length%2)paired[paired.length-1].classList.add('wide');
        if(opts.view==='field')box.append(line);
        o.replaceChildren(box);
        return box;
    }
    function finish(x,line,save=true){
        ve2ClosePanel();ve2Hint(line);add3DLog(line);
        ve2Status();ve2Kick(600);
        if(save){K.remember(x.E);saveGame(true);}
    }
    function confirm(x,title,text,fn,back){
        panel(x,title,text,[['Potvrdit',fn,null,false,'yes','yes'],['Zpět',back,null,false,'','back']],{sub:'Potvrzení',view:'confirm'});
    }
    function paid(x,name,cost,fn,back){
        return [name,()=>confirm(x,name,'Spotřebuješ '+K.cost(cost)+'.',()=>{
            if(!K.pay(cost))return finish(x,'Chybí materiál.',false);
            fn();
        },back),K.cost(cost),!K.can(cost),'','repair'];
    }
    function here(x){
        const p=x.E.ve2.hero;
        return x.houses.findIndex(h=>h.inside(p)||eq(h.door,p));
    }
    function tag(x){
        const b=document.querySelector('#krMode');
        if(!b)return;
        b.replaceChildren(icon(x.mode),buttons[x.mode]);
        b.classList.toggle('quiet',x.mode==='sneak'||x.mode==='crouch');
        b.setAttribute('aria-label',buttons[x.mode]+' • Otevřít akce postavy');
    }
    function bind(E,cv){
        const x=K.view(E);if(!x)return;
        const b=document.createElement('button');
        b.id='krMode';b.type='button';b.title='Pohyb, světlo a táboření';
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
        const tired=state.status.energy<3;
        const rows=Object.entries(buttons).map(([m,title],i)=>[title,()=>{
            x.mode=m;tag(x);finish(x,buttons[m]+' • '+['běžné tempo','hluk přitáhne pozornost','za zády hlídky projdeš tiše','pomalu a nízko u země'][i],false);
        },['Běžné tempo',tired?'Chybí energie':'Ubírá energii','Tiše za zády','Pomalu v krytu'][i],m==='run'&&tired,x.mode===m?'yes':'',m]);
        const key=map.id(p),has=!!r.boxes[key],wreck=K.car();
        if(at&&!at.model?.fallen){
            const own=r.shelters.includes(n),blocked=K.hostiles(E)>0;
            const dogs=map.world().dogsNear(E,at.door).length;
            rows.push([own?'Tvůj úkryt':'Prohlédnout dům',()=>house(x,n),
                dogs?'Počkat nebo odlákat psy':blocked?'Počkat, sklep a patro':own?'Sklep, patro a přespání':'Sklep, patro a zabydlení',false,'place','house']);
        }
        else{
            const bait=baitButton(x,p,()=>open(E));
            if(bait)rows.push(bait);
        }
        rows.push(...PPSvet.controls(x));
        rows.push([has?'Otevřít skrýš':'Schovat zásoby',()=>stash(x,key),'Na tomto poli',false,'','bag']);
        rows.push(['Postavit zátaras',()=>walls(x),K.can({wood:2})?'2× dřevo':'Chybí dřevo',!K.can({wood:2}),'','wall']);
        if(wreck&&wreck.at===E.locationId)rows.push(['Automobil',()=>car(x),wreck.enabled?'Jízda zapnuta':'Zaparkovaný',false,'','car']);
        const around=map.near(p);
        for(const o of map.objects.filter(o=>!o.gone&&!o.wall&&around.some(t=>eq(o,t)||o.p?.extra?.some(q=>eq(t,q)))&&type(o)).slice(0,3)){
            rows.push([type(o),()=>object(x,o),'Na dosah',false,'',vehicle(o)?'repair':'loot']);
        }
        if(x.event&&!x.event.done&&map.dist(p,x.event.cell)<=1)rows.push([x.event.signal!=null?PPSvet.T('Spojka Bunkru 7','Bunker 7 courier'):'Událost v okolí',()=>event(x),null,false,'','event']);
        panel(x,'Akce postavy','Podrž prst na objektu a uvidíš, co s ním můžeš dělat.',rows,
            {view:'field',sub:WORLD_LOCATIONS.find(a=>a.id===E.locationId)?.name||'Průzkum'});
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
            rows.push(['Uložit',()=>move(1),name+' · '+n,!n,'',k],['Vzít',()=>move(-1),name+' · '+stored,!stored,'',k]);
        }
        const scroll=document.querySelector('.kr-sheet[data-view=stash]')?.scrollTop||0;
        const sheet=panel(x,'Skrýš v terénu',rows.length?'Přesouvej po jednom kuse. Místo označí modrý křížek.':'Nemáš žádné volné suroviny.',rows,{view:'stash'});
        if(sheet&&rows.length){
            const cols=document.createElement('div');cols.className='kr-sides';
            cols.innerHTML='<span>U sebe</span><span>Ve skrýši</span>';
            sheet.lastChild.before(cols);sheet.scrollTop=scroll;
        }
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
            },()=>walls(x)),'2× dřevo',!K.can({wood:2}),'','wall']);
        }
        panel(x,'Zátaras',rows.length?'Vyber volné místo. Průchody a přístupy do domů musí zůstat volné.':'Zde není vhodné místo. Popojdi do otevřeného prostoru.',rows);
    }
    // Přespání má společnou prodlevu i při přechodu mezi domy a mapami.
    const sleepDelay=20*60000,claimCost={wood:4,cloth:2};
    const lodging=[{energy:30,hp:5},{energy:60,hp:20}];
    const food=id=>state.inv.find(i=>i.id===id&&(i.count??1)>0);
    function lodgingState(x,n){
        const claimed=x.r.shelters.includes(n),enemies=K.hostiles(x.E);
        const wait=Math.ceil(((K.get().rest||0)+sleepDelay-Date.now())/60000);
        const present=!!x.houses[n]&&!x.houses[n].model?.fallen&&here(x)===n;
        const material=K.can(claimCost),supplies=!!food('food')&&!!food('water');
        return {claimed,enemies,wait,present,material,supplies,
            canClaim:present&&!claimed&&!enemies&&material,
            canSleep:present&&!enemies&&wait<=0&&supplies,
            gain:lodging[Number(claimed)]};
    }
    function houseInfo({claimed,enemies}){
        const info=document.createElement('div');
        info.className='kr-lodging';
        const status=document.createElement('div');status.className='kr-safety'+(enemies?' danger':'');
        const count=enemies===1?'1 nepřítel':enemies<5?enemies+' nepřátelé':enemies+' nepřátel';
        status.append(icon(enemies?'alert':'yes'),enemies?count+' na mapě • '+(claimed?'nelze přespat':'nelze se zabydlet ani spát'):'Oblast je volná');
        info.append(status);
        const benefits=document.createElement('div');
        benefits.className='kr-benefits';
        benefits.innerHTML='<span>Přespání</span><span>Energie</span><span>Zdraví</span>';
        for(const [i,v] of lodging.entries()){
            const row=document.createElement('div');
            row.className=i===Number(claimed)?'current':'';
            row.innerHTML='<b>'+(i?(claimed?'Tvůj úkryt':'Po zabydlení'):'Prázdný dům')+'</b><b>+'+v.energy+'</b><b>+'+v.hp+' HP</b>';
            benefits.append(row);
        }
        info.append(benefits);
        return info;
    }
    // Odvést pozornost lze pouze skutečnou porcí, ne zásobou z neodevzdané kořisti.
    const meats={raw_meat:'Syrové maso',meat:'Sušené maso',cooked_meat:'Pečené maso',steak:'Steak',mutant_steak:'Mutantí steak'};
    function portions(id){
        const stacks=state.inv.filter(i=>i.id===id&&!i._partial&&(i.count??1)>=1);
        const reserve=id==='raw_meat'?Math.max(0,Math.floor(state.resources.raw_meat||0)):0;
        return {total:reserve+stacks.reduce((n,i)=>n+(i.count??1),0),first:stacks[0],reserve};
    }
    const nearBait=x=>x.bait&&x.bait.until>performance.now();
    function throwMeat(x,from,id,back){
        const {map,E}=x,n=here(x);
        const start=n<0?E.ve2.hero:x.houses[n].door;
        if(!eq(start,from)||n>=0&&x.houses[n].model?.fallen||nearBait(x)||map.session(E.les).walk)return back();
        const life=map.world(),plan=life.baitPlan(E,from);
        if(!plan)return finish(x,'Psi už jsou daleko nebo nemají kudy doběhnout. Maso ti zůstalo.',false);
        const {first,reserve}=portions(id);
        if(first){if(!removeItemFromInventory(first,1))return back();}
        else if(reserve>0)state.resources.raw_meat--;
        else return finish(x,'Už nemáš vybranou porci masa.',false);
        const hint=life.divert(E,plan,performance.now());
        finish(x,hint);
        ve2Kick(650);
    }
    function baitButton(x,from,back){
        const life=x.map.world();
        if(!life.dogsNear(x.E,from).length)return null;
        const ids=Object.keys(meats).filter(id=>portions(id).total);
        const busy=nearBait(x),possible=!busy&&ids.length&&life.baitPlan(x.E,from);
        const note=busy?'Maso už leží venku':!ids.length?'Chybí kus masa':!possible?'Není kam hodit':'Odlákat psy';
        return ['Hodit maso',()=>{
            const rows=ids.map(id=>[meats[id],()=>confirm(x,'Hodit maso?',
                'Spotřebuješ 1× '+meats[id].toLowerCase()+'. Psi se na chvíli zabaví. Nechoď těsně kolem nich.',()=>throwMeat(x,from,id,back),back),
                'U sebe '+portions(id).total,false,'',id]);
            rows.push(['Zpět',back,null,false,'','back']);
            panel(x,'Odlákat psy','Vyber jeden kus. Hodíš ho stranou na volné místo. Maso bude psy lákat 15 sekund.',rows);
        },note,!possible,'','raw_meat'];
    }
    function waitButton(x,n){
        return ['Tiše počkat',()=>{
            if(!lodgingState(x,n).present||x.map.session(x.E.les).walk)return;
            x.map.world().waitInside(x.E,x.houses[n].door,performance.now());
            ve2ClosePanel();ve2Hint('Tiše čekáš • pohybem přerušíš');ve2Kick(400);
        },'6 s • bez léčení',false,'','wait'];
    }
    function house(x,n){
        const s=lodgingState(x,n);
        if(!s.present)return finish(x,'Sem už se nedá vstoupit.',false);
        const {claimed,enemies,wait,material,supplies,gain}=s;
        const back=()=>house(x,n);
        const rows=[];
        if(enemies){
            rows.push(waitButton(x,n));
            const bait=baitButton(x,x.houses[n].door,back);
            if(bait)rows.push(bait);
        }
        if(!claimed)rows.push(['Zabydlet dům',()=>confirm(x,'Zabydlet dům?',
            'Použiješ 4× dřevo a 2× látku. Úkryt ti zůstane i na další výpravy. Za každé přespání tu získáš až 60 energie a 20 HP.',()=>{
                // Mezi otevřením nabídky a potvrzením se situace mohla změnit.
                if(!lodgingState(x,n).canClaim||!K.pay(claimCost))return back();
                x.r.shelters.push(n);x.map.session(x.E.les).radar=null;
                finish(x,'Úkryt je tvůj. Přespáním získáš až 60 energie a 20 HP.');
            },back),!material&&!enemies?'Chybí materiál':'4× dřevo, 2× látka',!s.canClaim,enemies?'locked':'','build']);
        const sleepNote=enemies?'Vyčisti mapu':wait>0?'Za '+wait+' min':!supplies?
            (!food('food')&&!food('water')?'Chybí zásoby':!food('food')?'Chybí jídlo':'Chybí voda'):'1 jídlo a 1 voda';
        rows.push(['Přespat',()=>confirm(x,'Přespat '+(claimed?'v úkrytu?':'v domě?'),
            'Spotřebuješ 1 jídlo a 1 vodu. Obnovíš si až '+gain.energy+' energie a '+gain.hp+' HP. Další přespání bude možné za 20 minut.',()=>{
                const now=lodgingState(x,n);
                if(!now.canSleep||now.claimed!==claimed)return back();
                removeItemFromInventory(food('food'));removeItemFromInventory(food('water'));
                const before=state.char.hp,energy=state.status.energy;
                state.status.energy=Math.min(100,energy+gain.energy);
                state.char.hp=Math.min(state.char.maxHp,before+gain.hp);K.get().rest=Date.now();
                finish(x,'Po spánku • +'+Math.round(state.status.energy-energy)+' energie a +'+(state.char.hp-before)+' HP');
            },back),sleepNote,!s.canSleep,enemies?'locked':'yes','bed']);
        rows.push(['Sejít do sklepa',()=>PPPatro.enter(x,n,-1),null,false,'','down'],
            ['Vyjít do patra',()=>PPPatro.enter(x,n,1),null,false,'','up'],
            ['Skrýš',()=>stash(x,x.map.id(x.E.ve2.hero)),'Zásoby na tomto poli',false,'','bag']);
        panel(x,claimed?'Tvůj úkryt':'Opuštěný dům','Přespání stojí 1 jídlo a 1 vodu. Další spánek za 20 minut.',rows,
            {info:houseInfo(s),view:'house',sub:claimed?'Zabydleno • dům '+(n+1):'Dům '+(n+1)});
    }
    function car(x){
        const c=K.car();if(!c||c.at!==x.E.locationId)return;
        panel(x,'Opravené auto','Cesta bude o 35 % kratší. Na každou jízdu potřebuješ 1 benzín. Bez benzínu půjdeš pěšky a auto tu počká.',[
            [c.enabled?'Zaparkovat':'Jezdit autem',()=>{c.enabled=!c.enabled;finish(x,c.enabled?'Na další cestu pojedeš autem, pokud máš palivo.':'Auto počká tady.');},'Benzín u sebe · '+(state.resources.fuel||0),false,'','car']]);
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
        if(!type(o)||x.map.dist(o,x.E.ve2.hero)>1&&!o.p?.extra?.some(q=>x.map.dist(q,x.E.ve2.hero)<=1))return;
        const hot=o.p.fire&&!x.map.damage.out[o.key];
        if(hot)return finish(x,'Nejprve uhas oheň.',false);
        const rows=[['Prohledat',()=>finish(x,search(x,o.key,type(o))),fresh(x.r.opened[o.key])?'Prohledáno':'Nález odneseš východem',fresh(x.r.opened[o.key]),'','search']];
        if(vehicle(o)&&!K.car())rows.push(paid(x,'Opravit auto',{scrap:8,metal:4,electronics:2},()=>{
            K.get().car={at:x.E.locationId,enabled:true};
            x.r.opened[o.key]=Date.now();x.map.takeCar(o);x.map.session(x.E.les).radar=null;x.last=null;saveGame(true);car(x);
        },()=>object(x,o)));
        if(vehicle(o)&&K.car()?.at===x.E.locationId)rows.push(['Moje auto',()=>car(x),null,false,'','car']);
        panel(x,type(o),vehicle(o)?'Prohledej zavazadlový prostor. S opraveným autem můžeš cestovat mezi lokacemi.':'Prohledání dělá hluk.',rows);
    }
    function event(x){
        const a=x.event;
        if(!a||a.done||x.map.dist(x.E.ve2.hero,a.cell)>1)return;
        if(a.signal!=null)return PPSvet.rescue(x);
        const wrap=msg=>{a.done=true;x.r.done=a.n;finish(x,msg);};
        const k=K.get();
        if(a.kind==='fall'&&!a.fallen)return finish(x,'Něco se sype ze střechy. Raději poodstup.',false);
        if(a.kind==='trade')return panel(x,'Putovní obchodník','„Do kopců pojedu až za světla. Chceš trochu benzínu?“',[
            ['Vyměnit',()=>{
                const prev=k.traded,msg=K.exchange(x.E.locationId);
                if(prev===k.traded)return finish(x,msg,false);
                wrap(msg);
            },PPSvet.offer(),false,'','trade']]);
        if(a.kind==='help')return panel(x,'Volání o pomoc','„Prosím, potřebuju něco na ránu. Mám jen špinavý hadr.“',[
            ['Dát bylinu',()=>{if(K.pay({herbs:1})){k.helped=(k.helped||0)+1;window.PPParta?.remember('aid');wrap('Poutník přežil. V Bučovicích se o tom doslechnou.');}},'1× byliny',!K.can({herbs:1}),'','help'],['Odejít',()=>wrap('Nechal jsi poutníka u cesty.'),null,false,'','back']]);
        if(a.kind==='flee')return panel(x,'Uprchlík','„Běž pryč, za mnou jde hlídka! Nakreslím ti do mapy, kde jsem je viděl.“',[
            ['Zeptat se na cestu',()=>{x.tip=x.E.enemies.filter(e=>e.alive).map(e=>({...e.cell}));wrap('Červené křížky v plánu označují poslední známou polohu hlídek.');},null,false,'','talk']]);
        if(a.kind==='fall')return panel(x,'Praskající stěna','Poblíž se drolí opuštěný dům. Pozůstatky pod trámy by mohly jít prohledat.',[
            ['Prohlédnout suť',()=>wrap(search(x,'event'+a.n,'Suť')),null,false,'','search']]);
        panel(x,'Zapadlá brašna','Z bláta vyčnívá popruh.',[['Otevřít',()=>wrap(search(x,'event'+a.n,'Brašna')),null,false,'','pack']]);
    }
    return {bind,tag,open,here,house,stash,type,object,search,panel,finish,event,confirm};
})();
