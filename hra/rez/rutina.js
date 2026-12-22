// Městské pochůzky. Všechny cíle jsou skutečná místa na průchozí části mapy.
// Poslední položka je noční směna nebo místo k odpočinku.
window.PPRutina=(()=>{
    'use strict';
    const {distance,unit}=PPMestoPlan;
    const jobs={
        ela:[['trh','search','Třídí jablka'],['kasna','work','Nabírá vodu'],['trh','work','Rovná zboží'],['trh','rest','Hlídá zavřený stánek']],
        rosa:[['pivo','chat','Vykládá karty'],['deska','scan','Čte nové nabídky'],['kasna','rest','Odpočívá u vody'],['pivo','chat','Věští nočním hostům']],
        jan:[['zamek','work','Seřizuje hodiny'],['kasna','rest','Má přestávku'],['deska','scan','Čte hlášení'],['zamek','scan','Drží noční hlídku']],
        otakar:[['pivo','work','Chystá výčep'],['trh','search','Vybírá zeleninu'],['pivo','chat','Zve hosty na polévku'],['pivo','work','Uklízí po hostech']],
        milena:[['doktor','work','Chystá obvazy'],['lek','search','Vyzvedává léky'],['doktor','search','Kontroluje zásoby'],['doktor','scan','Má noční službu']],
        karla:[['park','search','Pleje záhony'],['kasna','work','Plní konev'],['park','work','Zalévá zeleninu'],['park','rest','Odpočívá u zahrady']],
        vitek:[['dilna','work','Spravuje zámky'],['zamek','search','Kontroluje vrata'],['deska','scan','Hledá zakázky'],['dilna','rest','Odpočívá po směně']],
        lea:[['hotel','chat','Vítá hosty'],['pivo','chat','Domlouvá večeře'],['hotel','work','Třídí klíče'],['hotel','scan','Čeká na opozdilce']],
        urban:[['chram','work','Opravuje vrata'],['zamek','scan','Kontroluje hodiny'],['chram','search','Zametá schody'],['chram','rest','Odpočívá u kostela']],
        sara:[['zapad','search','Třídí poštu'],['trh','chat','Předává balíček'],['jih','chat','Doručuje dopis'],['zapad','rest','Čeká na karavanu']],
        tibor:[['sever','work','Maže převody'],['dilna','search','Shání součástky'],['sever','scan','Sleduje lopatky'],['sever','scan','Hlídá chod mlýna']],
        rada:[['vychod','search','Hledá náhradní díly'],['dilna','work','Opravuje čerpadlo'],['kasna','scan','Zkouší průtok vody'],['vychod','rest','Odpočívá po směně']],
        zora:[['vlak','scan','Prohlíží nástupiště'],['deska','work','Vyvěšuje jízdní řád'],['vlak','work','Seřizuje hodiny'],['vlak','scan','Hlídá nástupiště']],
        boris:[['jih','work','Kontroluje úly'],['park','scan','Prohlíží květy'],['trh','chat','Nabízí med'],['jih','rest','Odpočívá u úlů']],
        kuba:[[null,'work','Opravuje prkna'],['vlak','search','Shání prkna'],[null,'scan','Kontroluje mosty'],[null,'scan','Hlídá přechod']]
    };
    const towards={trh:'na trh',kasna:'ke kašně',zamek:'k zámku',deska:'k nástěnce',pivo:'do hospody',
        doktor:'do ordinace',lek:'do lékárny',park:'na zahradu',dilna:'do dílny',hotel:'do hotelu',
        chram:'ke kostelu',sever:'na Kalvárii',zapad:'na Slavkovskou',vychod:'do fabriky',vlak:'na nádraží',jih:'na pole za Litavu'};
    const night=()=>state.time.hours<6||state.time.hours>=20;
    function init(m){
        m.chatAfter=performance.now()+1700;
        for(const p of m.people){
            // Rozfázování při příchodu, aniž bychom měnili náhodné hody samotné hry.
            p.wait=550+m.rand()*5200;
            p.pace=p.speed*(.87+m.rand()*.23);
            const phase=Math.floor((state.time.mins||0)/10);
            p.turn=(phase+Math.floor(m.rand()*3))%3;
            p.activity='scan';p.doing=night()?'Rozhlíží se ve tmě':'Rozhlíží se';
        }
    }
    // Rezervujeme místo k zastavení, nikoli celou cestu. Kolemjdoucí mohou projít.
    const destination=p=>p.path.at(-1)||p.to||p.cell;
    function spots(m,p,free,site){
        const others=[destination(m.hero)];
        for(const q of m.people)if(q!==p)others.push(m.target===q?q.to||q.cell:destination(q));
        // V izometrii potřebují lidé stojící za sebou více místa pro hlavu a jmenovku.
        const ranked=[];
        for(const t of free){
            if(others.includes(t))continue;
            let gap=2;
            for(const q of others)gap=Math.min(gap,((q.x-t.x)/84)**2+((q.y-t.y)/72)**2);
            const front=!site||t.y>=site.y;
            const score=Math.min(gap,1.35)+(front?.72:0)+(t!==p.cell?.24:0)+m.rand()*.29;
            ranked.push({t,score});
        }
        return ranked.sort((a,b)=>b.score-a.score).map(o=>o.t);
    }
    function choose(m,p,busy){
        const list=jobs[p.id],late=night(),rain=PPTeren.wet();
        let task;
        if(p.alarm){
            const source=p.alarm;p.alarm=null;
            const options=m.cells.filter(t=>!t.blocked&&!busy.has(t)&&distance(t,p.cell)<=5&&distance(t,source)>distance(p.cell,source)+1);
            const path=options.length&&m.path(p.cell,options,busy);
            if(path?.length){
                p.job=[null,'alert','Zjišťuje, co se stalo'];
                p.path=path;p.doing='Běží do bezpečí';p.speed=p.pace*.57;return;
            }
        }
        p.speed=p.pace;
        if(rain&&!late&&p.turn%3!==1){
            const roofs=['pivo','dilna','hotel','chram','doktor','zamek','lek','vlak','zapad','vychod','sever','jih']
                .map(k=>m.byId[k]).filter(q=>q&&!q.gone);
            const cost=b=>distance(b,p.cell)+7*m.people.filter(q=>q!==p&&b.entries.includes(destination(q))).length;
            const roof=roofs.sort((a,b)=>cost(a)-cost(b))[0];
            task=[roof?.id,'rest','Schovává se před deštěm'];
        }else if(late&&p.id==='jan'){
            task=[['zamek','kasna','deska','trh'][p.turn%4],'scan','Drží noční hlídku'];
        }else if(late){
            task=list[3];
        }else{
            // Ráno se chystá provoz, přes den převažují pochůzky, večer návrat.
            const offset=state.time.hours<9?0:state.time.hours<17?1:2;
            task=list[(p.turn+offset)%3];
            if(p.turn>2&&m.rand()<.23)task=[null,'scan','Rozhlíží se po okolí'];
            // Výsledek příběhu je vidět i při dalších návštěvách ve dne.
            if(p.turn%3===0)task=window.PPSousedstvi?.shift(p)||task;
        }
        p.turn++;
        const site=m.byId[task[0]],valid=site&&!site.gone;
        let path;
        if(valid){
            const free=site.entries.filter(t=>!busy.has(t)&&!t.bridge);
            const choices=spots(m,p,free,site);
            if(choices.length){
                path=m.path(p.cell,[choices[0]],busy);
                if(!path||path.length>distance(p.cell,choices[0])+5)path=m.path(p.cell,choices,busy);
            }
        }
        if(!path){
            const local=spots(m,p,p.route.filter(t=>!busy.has(t)&&!t.blocked));
            if(local.length)path=m.path(p.cell,[local[0]],busy);
            if(!path)path=m.path(p.cell,spots(m,p,p.cell.next.filter(t=>!busy.has(t))),busy);
            if(task[0])task=[null,'scan','Rozhlíží se po okolí'];
        }
        p.job=task;p.path=path||[];
        p.doing=task[0]?(window.PP_LANG==='en'&&window.ppT?'Heading to '+ppT(site.name):'Jde '+towards[task[0]]):p.id==='kuba'?'Obchází mosty':'Prochází se';
    }
    function arrive(m,p){
        const [place,activity,text]=p.job||[null,'scan','Rozhlíží se'];
        const site=m.byId[place];
        p.activity=activity;p.doing=text;p.frame=0;p.job=null;
        if(site&&!site.gone)p.dir=PPLes.art.facing(p,site,p.dir);
        const quiet=night()&&!['jan','kuba','milena','zora'].includes(p.id);
        p.wait=quiet?7500+m.rand()*9700:3500+m.rand()*6500;
    }
    const replies={
        ela:['Dáš si jablko?',window.PP_LANG==='en'?'Save one for me!':'Jedno mi schovej!'],otakar:['Dáš si polívku?','Až se vrátím!'],
        milena:[window.PP_LANG==='en'?'How are you feeling today?':'Jak je ti dneska?','Už o dost líp.'],sara:['Čekáš psaní?','Už třetí den.'],
        jan:['Všechno v klidu?','Zatím jo.'],karla:['Nevidíš moji konev?','Zkus to u kašny.'],
        rosa:['Chceš znát svůj osud?','Radši až zítra.'],vitek:['Drží ten zámek?','Jako nový!']
    };
    function visible(m,p){
        return Math.abs(p.x-m.camera.x)*m.z<m.w/2-65&&Math.abs(p.y-m.camera.y-44*unit)*m.z<m.h/2-65;
    }
    function talk(m,now){
        if(m.mode||m.target||m.call?.until>now||now<m.chatAfter||now<m.nextCall)return;
        if(m.reply){
            const r=m.reply;m.reply=null;
            if(now<=r.until&&!r.p.gone&&!r.p.to&&!state.settings?.disableExploreSpeech)m.call=r;
            m.chatAfter=now+9500+m.rand()*7000;
            return;
        }
        m.chatAfter=now+410;
        const nearby=m.people.filter(p=>!p.to&&!p.alarm&&!p.cell.bridge&&p.activity!=='alert'&&
            !(p.chatUntil>now)&&visible(m,p));
        for(const a of nearby){
            const b=nearby.find(p=>p!==a&&p.x!==a.x&&Math.abs(p.x-a.x)<=126&&
                (a.cell.next.includes(p.cell)||a.cell.next.some(t=>t.next.includes(p.cell))));
            if(!b)continue;
            const [first,second]=replies[b.id]&&!replies[a.id]?[b,a]:[a,b];
            const news=window.PPSousedstvi?.exchange(first.id);
            const [q,r]=m.props.some(o=>o.gone&&o.tiles?.some(t=>distance(t,a.cell)<6))?['Vidíš ty trosky?','Tudy už nechoď.']:
                news&&m.rand()<.68?news:a.job?.[0]==='pivo'||b.job?.[0]==='pivo'?['Tohle jsi měl zaplatit ty!','Včera jsem platil já.']:PPTeren.wet()?['Taky ti teče do bot?','Už od rána.']:night()?['Ještě nespíš?','Nemůžu zabrat.']:
                replies[first.id]||['Co je nového?','Stav se u mě.'];
            for(const p of [first,second]){
                const other=p===first?second:first;
                p.dir=PPLes.art.facing(p,other,p.dir);p.chatUntil=now+32000;
                p.frame=0;p.chat=3900;p.partner=other.name;
            }
            if(!state.settings?.disableExploreSpeech){
                m.call={p:first,text:q,until:now+1900};
                m.reply={p:second,text:r,until:now+3850};
            }
            m.chatAfter=now+(m.reply?1900:11500);break;
        }
    }
    function alarm(m,t){
        m.reply=m.call=null;
        for(const p of m.people)if(distance(p.cell,t)<=6){
            p.chat=p.wait=0;p.alarm=t;p.path=[];p.job=null;p.activity='alert';p.doing='Reaguje na hluk';
        }
    }
    function update(m,dt,step,now){
        const h=m.hero,busy=new Set([h.cell,h.to,...h.path]);
        // Kromě obou konců kroku rezervujeme u diagonál i střed křížení.
        const diagonals=new Set();
        const crossing=(a,b)=>a.i!==b.i&&a.j!==b.j?(a.i+b.i)*100+a.j+b.j:null;
        const reserve=(a,b)=>{if(b&&crossing(a,b)!=null)diagonals.add(crossing(a,b));};
        reserve(h.cell,h.to);
        if(h.path.length)reserve(h.to||h.cell,h.path[0]);
        for(const p of m.people){busy.add(p.cell);if(p.to){busy.add(p.to);reserve(p.cell,p.to);}}
        const clock=Date.now();
        for(const [obj,until] of m.fireTiles||[])if(until>clock)for(const t of obj.tiles)busy.add(t);
        for(const p of m.people){
            if(p.job?.[0]&&m.byId[p.job[0]]?.gone){p.path=[];p.job=null;p.wait=0;}
            if(p.to){
                step(p,dt);
                if(!p.to){
                    if(!p.path.length&&p.job)arrive(m,p);
                    if(m.target===p)p.frame=0;
                }
                continue;
            }
            if(m.target===p){p.frame=0;p.chat=0;continue;}
            // Na úzkém mostě je někdy jediná cesta přímo přes stanoviště.
            if((h.path[0]===p.cell||h.path[1]===p.cell)&&!p.alarm){
                const free=p.cell.next.filter(t=>!busy.has(t)&&!diagonals.has(crossing(p.cell,t)));
                if(free.length){
                    p.path=[free[0]];p.wait=p.chat=0;p.job=[null,'scan','Rozhlíží se'];
                    p.doing='Ustupuje z cesty';
                }
            }
            if(p.chat>0){p.chat-=dt;continue;}
            if(p.wait>0){p.wait-=dt;p.frame=0;continue;}
            if(!p.path.length)choose(m,p,busy);
            if(!p.path.length){arrive(m,p);continue;}
            const next=p.path[0];
            if(busy.has(next)||!p.cell.next.includes(next)){
                // Nejdřív se vyhni protijdoucímu, teprve poté změň cíl.
                p.path=m.path(p.cell,[p.path.at(-1)],busy)||[];
                if(!p.path.length){
                    p.wait=320+m.rand()*430;p.frame=0;p.activity='scan';p.doing='Čeká na volnou cestu';continue;
                }
            }
            if(diagonals.has(crossing(p.cell,p.path[0]))){p.frame=0;continue;}
            reserve(p.cell,p.path[0]);busy.add(p.path[0]);p.activity=null;step(p,dt);
        }
        talk(m,now);
    }
    return {init,update,alarm};
})();
