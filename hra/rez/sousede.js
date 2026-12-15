// Paměť obyvatel je v uložené hře konkrétního hráče. Čísla směn a událostí
// se odvozují od času, není potřeba držet otevřenou kartu na pozadí.
window.PPSousede=(()=>{
    'use strict';
    const K=PPKraj;
    const day=()=>Math.floor((Date.now()-5*K.hour)/K.day);
    const dist=(a,b)=>PPMestoPlan.distance(a,b);
    const memory=id=>K.get().people[id]??={visits:0};
    const labels={theft:'Pamatuju si tě. Příště za to zboží zaplať.',damage:'Pamatuju si, co se stalo v ulici.',aid:'O té pomoci na cestě už vím. Díky.'};
    const closed=p=>K.night()&&(p.id==='trh'||p.service==='trh');
    function arrive(m){
        const a=state.world.kraj?.arrival;
        if(a?.id!=='bucovice'||!a.via)return;
        const site=m.byId[({N:'sever',S:'jih',W:'zapad',E:'vychod'})[a.via]];
        if(!site||site.gone)return;
        const t=site.entries.find(t=>!t.blocked&&!m.people.some(p=>p.cell===t)&&m.path(t,[m.hero.cell])?.length);
        if(t){Object.assign(m.hero,{cell:t,x:t.x,y:t.y});m.camera={x:t.x,y:t.y-58};}
    }
    function record(m,t,what){
        const witnesses=m.people.filter(p=>!p.gone&&dist(p.cell,t)<=4);
        for(const p of witnesses){
            const r=memory(p.id);r.offence=what;r.when=Date.now();
        }
        if(witnesses.length){
            const k=K.get();k.debt=Math.min(60,(k.debt||0)+10);
            k.report=what;
        }
        return witnesses.map(p=>p.name);
    }
    function inspect(m,p,answer){
        if(!p.route)return p.desc;
        const r=memory(p.id);
        const first=!answer&&m.lastTalk!==p;
        if(first){r.visits++;m.lastTalk=p;}
        if(answer)return p.id==='rosa'?PPPribeh.invitation():p.reply;
        if(r.offence)return labels[r.offence];
        if(p.id==='milena'&&K.get().taken===day())return 'Bez těch léků dneska několika lidem nepomůžu.';
        if(p.id==='jan'&&K.get().debt)return 'Někdo tě poznal. Můžeme se dohodnout na náhradě škody.';
        if(K.get().solved===day()&&K.get().taken!==day()&&p.id==='ela')return 'Balík léků se vrátil k Mileně. Mám pro tebe lepší cenu.';
        const line=window.PPSousedstvi?.reaction(p.id);
        if(line)return line;
        if(K.get().helped&&!r.thanked){r.thanked=true;return labels.aid;}
        if(p.id==='ela'&&K.night())return 'Mám sbaleno. Na trhu otevírám zase v šest ráno.';
        if(r.visits>1&&r.visits%2===0)return (window.PP_LANG==='en'&&window.ppT?'Good to see you again! '+ppT(p.greeting):'Zase ty! '+p.greeting);
        return p.greeting;
    }
    function quest(){
        const k=K.get();if(k.solved===day())return null;
        if(!k.case)k.case={step:0};
        return k.case;
    }
    const parts=[
        ['deska','Chybějící léky','Z noční dodávky zmizela bedna léků. Ela prý u tržiště viděla červený šátek.','Přijmout pátrání','ela'],
        ['ela','Červený šátek','„Měl ho někdo s poštovní brašnou. Sára nosí stejný. Zkus se jí zeptat.“','Zapsat výpověď','sara'],
        ['sara','Omyl v třídírně','„To jsem byla já! Na bedně je špatná adresa. Leží v úschovně na nádraží.“','Vzít lístek do úschovny','vlak'],
        ['vlak','Úschovna číslo 7','Za dveřmi je bedna se znakem ordinace. Odevzdáš ji Mileně, nebo ji necháš zmizet?','Vyzvednout pro Milenu','milena'],
        ['milena','Balík pro ordinaci','„Tak proto nepřišla zásilka. Mám tu ještě zásobu bylin. Nějaké ti dám.“','Vrátit léky za 3 byliny',null]
    ];
    function actions(m,p){
        const k=K.get(),q=quest(),part=q&&parts[q.step];
        const list=[];
        if(part&&part[0]===p.id)list.push(['stopa',part[1]]);
        if((p.id==='jan'||p.id==='deska')&&k.debt)list.push(['nahrada','Nahradit škodu · '+k.debt+' mincí']);
        if(['ela','trh'].includes(p.id)&&!closed(p))list.push(['smlouvat','Smlouvat o benzínu']);
        if(['trh','dilna'].includes(p.id)&&k.stolen!==day())list.push(['vzit','Vzít součástku bez placení']);
        if(K.caravan().id==='bucovice'&&['zapad','ela'].includes(p.id))list.push(['karavana',PPSvet.T('Karavana · ','Caravan · ')+PPSvet.offer()]);
        if(p.id==='trh'&&K.night())list.push(['rano','Trh otevře v 6.00']);
        return list.map(([id,text])=>'<button data-cmd="kr-'+id+'" '+(id==='rano'?'disabled':'')+'>'+text+'</button>').join('');
    }
    function clue(m){
        const card=PPVztahy.life('fortune_rosa').pubCard;
        const table=card&&card!=='done'&&!m.byId.pivo?.gone?'<button class="bc-repair" data-go="pivo">Rosa · Hospoda ›</button>':'';
        const q=quest();if(!q)return table;
        const [id,name]=parts[q.step],p=m.byId[id];
        return table+(p&&!p.gone?'<button class="bc-repair" data-go="'+id+'">'+name+' · '+p.name+' ›</button>':'');
    }
    function offer(k){
        if(k.debt)return 8;
        const trust=window.PPSousedstvi?.bond('ela')||0;
        const trusted=k.solved===day()&&k.taken!==day()||trust>=3||trust>=0&&(!!k.helped||memory('ela').visits>=3);
        return trusted?3:5;
    }
    function command(m,cmd,{hide,sheet,note}){
        const p=m.person;
        if(!p||p.gone||m.mode!=='dialog'||m.walk)return;
        const k=K.get(),q=quest(),part=q&&parts[q.step];
        const say=(title,text,buttons=[])=>sheet(m,title,'<p class="kr-city">'+text+'</p><div class="bc-options">'+
            buttons.map(([id,c])=>'<button data-cmd="kr-'+id+'">'+c+'</button>').join('')+
            '<button data-cmd="zavrit">Zpět do ulic</button></div>',p.name);
        const finish=text=>{hide(m);note(m,text,4700);saveGame(true);};
        switch(cmd){
        case 'karavana':return finish(K.exchange('bucovice'));
        case 'stopa':
            if(!part||part[0]!==p.id)return;
            return say(part[1],part[2],[['pokracovat',part[3]],...(q.step===3?[['ukrast','Nechat si obsah']]:[])]);
        case 'pokracovat':{
            if(!part||part[0]!==p.id)return;
            const next=m.byId[part[4]];
            if(!next){
                k.solved=day();delete k.case;addResource('herbs',3,true);
                return finish('Léky doručeny. Máš 3 byliny a slevu u Ely.');
            }
            if(next.gone)return finish('Cíl teď není dostupný. Obnov město v plánu ulic.');
            q.step++;saveGame(true);
            return sheet(m,part[1],'<p class="kr-city">Další stopa vede sem • '+next.name+'</p><div class="bc-options"><button data-go="'+next.id+'">Dojít na místo</button><button data-cmd="zavrit">Později</button></div>','PÁTRÁNÍ');
        }
        case 'ukrast':
            if(p.id!=='vlak'||q?.step!==3)return;
            k.solved=day();k.taken=k.solved;delete k.case;
            addResource('herbs',2,true);record(m,m.hero.cell,'theft');return finish('Získáváš dvě byliny. Ordinace na dodávku čeká marně.');
        case 'vzit':
            if(!['trh','dilna'].includes(p.id)||k.stolen===day())return;
            return say('Cizí zboží','Na stole je součástka. Pokud tě někdo uvidí, zdraží ti nákupy u Ely a Jan bude chtít náhradu škody.',[['kradez','Vzít součástku']]);
        case 'kradez':{
            if(!['trh','dilna'].includes(p.id)||k.stolen===day())return;
            const witnesses=record(m,m.hero.cell,'theft');
            k.stolen=day();addResource('electronics',1,true);
            return finish('Elektronika +1 • '+(witnesses.length?'Všimli si tě • '+witnesses.join(', '):'Nikdo si tě nevšiml.'));
        }
        case 'nahrada':
            if(!k.debt||!['jan','deska'].includes(p.id))return;
            return say('Náhrada škody','Po zaplacení se můžeš s místními znovu domluvit na běžných cenách.',[['zaplatit','Zaplatit '+k.debt+' mincí']]);
        case 'zaplatit':
            if(!k.debt||!['jan','deska'].includes(p.id))return;
            if(!removeMoney(k.debt))return finish('Chybí ti mince.');
            k.debt=0;for(const r of Object.values(k.people))delete r.offence;
            return finish('Škoda je zaplacená.');
        case 'smlouvat':case 'koupit':case 'nabidka':{
            if(closed(p)||!['ela','trh'].includes(p.id))return;
            if(k.deal===day())return finish('Další benzín bude zítra.');
            const price=offer(k);
            if(cmd==='smlouvat')return say('Kanystr benzínu','„Chci za něj '+(price+1)+' kusů šrotu. Kolik nabídneš?“',[['nabidka','Nabídnout 3 šroty'],['koupit','Domluvit cenu']]);
            if(cmd==='nabidka'&&price>3)return say('Ela kroutí hlavou',k.debt?'„Nejdřív se vyrovnej s Janem. Jinak chci osm.“':'„Za tři jen pro známé. Dneska chci pět.“',[['koupit','Domluvit cenu']]);
            return say('Dohodnutá cena','Za jeden benzín dáš '+price+'× šrot.',[['obchod','Vyměnit za '+price+'× šrot']]);
        }
        case 'obchod':{
            if(closed(p)||!['ela','trh'].includes(p.id)||k.deal===day())return;
            const price=offer(k);
            if(!K.pay({scrap:price}))return finish('Chybí šrot.');
            k.deal=day();addResource('fuel',1,true);return finish('Domluveno. Máš 1 benzín.');
        }
        }
    }
    function alarm(m,t){
        const scene=m.fireTiles.size?'Hoří! Pryč odtud!':m.props.some(p=>p.gone&&p.tiles?.includes(t))?'Pozor, padá to!':'Všichni pryč!';
        const names=record(m,t,'damage');
        const p=m.people.find(p=>p.name===names[0]);
        if(p&&!state.settings?.disableExploreSpeech)m.call={p,text:scene,until:performance.now()+2400};
    }
    return {day,inspect,actions,closed,command,clue,alarm,arrive};
})();
