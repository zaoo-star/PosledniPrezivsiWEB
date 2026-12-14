/* Stejná pravidla pro vykreslení voleb i poslední kontrolu před jejich provedením. */
window.PPDohody = (() => {
    'use strict';
    const V=PPVztahy;
    const {day,life,find,react,write,quantity,describe,count,stamp,HOUR,DAY}=V;
    const yields={metal:3,cloth:3,leather:2,herbs:3,wood:5,glass:2,electronics:1,scrap:5,chemicals:2};
    const today=(l,key)=>l[key]===day();
    function tipText(id) {
        const s=PPOsudy[id], recipient=life(s.to);
        if(!recipient.done) return s.tip;
        if(!recipient.letter) return 'Zásoby už jsou vyřízené. Zeptej se, jestli by se nehodilo doručit vzkaz.';
        if(recipient.letter==='reply') return 'Prý už máš odpověď. Zastav se tam, určitě na ni čekají.';
        if(recipient.letter==='pending') return 'Máš přece ještě doručit vzkaz. Pamatuješ si, komu patří?';
        return 'O tvé pomoci už se tu vypráví. Jestli půjdeš kolem, zkus se zeptat na obchod.';
    }
    function build(id) {
        const n=find(id), s=PPOsudy[id];
        if(!n||!s||!V.here(n)||V.asleep(n)||state.isDead||state.isSleeping||state.char.hp<=0||isInCombat()) return [];
        const l=life(id), a=V.stats(id), position=V.schedule(n), guest=position.type==='guest';
        const actions=[];
        const needTrust=t=>a.trust<t?'Důvěra alespoň '+t+' %':'';
        const needed=(k,q=quantity(k))=>count(k)<q?'Chybí ti '+(q-count(k))+(k==='money'?' peněz':''):'';
        const cooled=key=>today(l,key)?'Další pokus zítra':'';
        const offended=l.offense?'Nejdřív se omluv':'';
        const refusal=l.loan?.late?'Nejdřív splať dluh':offended || (a.fear>=20?'Nejdřív uklidni situaci':'');
        const noTrade=refusal || (!canTradeWith('traders') && id==='old_merchant'?'Obchodní gilda tě odmítá':'');
        const earned=(key,num)=>{addResource(key,num,true);return describe(key,num);};
        const pay=num=>{state.money+=num;_acIn(num);};
        const cap=num=>state.money+num>GAME_CONSTANTS.MAX_MONEY?'V peněžence není místo':'';
        const result=(reply,reason,effects={},news=0,extra='')=>({
            reply,reason,delta:[extra,...react(id,reason,effects,news)].filter(Boolean)
        });
        function add(group,key,label,detail,lock,run,risk=false) {
            actions.push({group,key,label,detail,lock:lock||'',run,risk});
        }
        const check=(key)=>V.odds(id,key);
        const chance=key=>check(key)+' %';
        const roll=key=>Math.floor(Math.random()*100)<check(key);
        const need=V.supplies(s.need);
        const supply=quantity(s.need);
        const gain=Math.min(100-a.trust,l.promise?.late?5:l.promise?14:12);
        const ready=!!l.promise;
        const late=l.promise?.late;
        const complete=method=>{
            const w=write(id);
            w.done=method;
            delete w.promise;
            w.favor=true;
            const reason=late?'Napravený slib':ready?'Dodržený slib':s.title+' · pomoc';
            return result(s.thanks,reason,{trust:late?5:ready?14:12,like:8,respect:method==='skill'?12:7,karma:late?1:3},3,'Laskavost k dobru');
        };
        if(!l.done) {
            add('story','supply',(ready?'Splnit slib a předat ':'Předat ')+need,
                'Máš '+count(s.need)+'. '+(count(s.need)>=supply?'Po předání budeš mít '+(count(s.need)-supply)+'. ':'')+(gain?'Důvěra +'+gain:'Důvěra už je na maximu'),
                needed(s.need),()=>{
                    V.take(s.need,supply);
                    return complete('supplies');
                });
            if(!ready) {
                add('story','skill',s.action,'Šance na úspěch '+chance('skill')+' ('+V.attributes[s.skill]+'). Pokus stojí 5 energie.',
                    cooled('attempt') || (state.status.energy<5?'Potřebuješ 5 energie':''),()=>{
                        write(id).attempt=day();
                        state.status.energy-=5;
                        if(roll('skill')) return complete('skill');
                        return result('Tohle nevyšlo. Zkusíme to zítra? Zásoby by pořád pomohly.','Neúspěšný pokus',{like:1},0,'Energie −5');
                    });
                add('story','promise','Slíbit pomoc do 24 hodin','Dones '+need+'. Při zpoždění ztratíš 10 bodů důvěry a 3 body pověsti.',offended,()=>{
                    const due=Date.now()+DAY;
                    write(id).promise={due};
                    return result('Dobře. Počkám tady. Hlavně se mi vrať v pořádku.','Slib · '+need,{},0,'Do '+stamp(due));
                });
            }
            if(!l.trick && id!=='kid_peta') {
                add('story','lie','Lhát, že zásilku veze posel','Šance '+chance('lie')+'. Při úspěchu získáš '+(ready?'12 hodin navíc':'36 hodin na dodání zásob')+'. Odhalená lež sníží důvěru i pověst.',
                    offended|| (late?'Termín už vypršel':''),()=>{
                        const w=write(id);
                        w.trick=true;
                        if(roll('lie')) {
                            w.promise={due:(l.promise?.due||Date.now()+DAY)+12*HOUR};
                            return result('Dobře, tak na něj počkám. O půl dne déle, ani minutu navíc.','Lež o zásilce',{karma:-1},0,'Do '+stamp(w.promise.due));
                        }
                        w.offense='Odhalená lež';
                        return result('Posel tu před chvílí byl. Říkal, že o ničem neví.','Odhalená lež',{trust:-12,like:-8,respect:-6,karma:-4},-4);
                    },true);
            }
        } else if(!l.letter) {
            add('story','letter','Převzít vzkaz','Příjemce je '+V.name(s.to)+'. Na doručení máš času, kolik chceš.','',()=>{
                write(id).letter='pending';
                return result('Vyřiď prosím tohle. „'+s.message+'“','Převzatý vzkaz · '+V.name(s.to));
            });
        } else if(l.letter==='reply') {
            add('story','return','Předat odpověď zdarma','Uzavřeš příběh. Získáš 30 XP a důvěru +'+Math.min(8,100-a.trust),'',()=>{
                write(id).letter='closed';
                addXP(30);
                return result(s.end,'Uzavřený příběh · '+s.title,{trust:8,respect:5,like:4,karma:2},2,'+30 XP');
            });
            if(id!=='kid_peta') add('story','fee','Za doručení si říct o 20 peněz',
                'Uzavřeš příběh bez odměny v XP. Sympatie −2.',cap(20),()=>{
                    write(id).letter='closed';
                    write(id).charged=true;
                    pay(20);
                    return result('Aha. Tak dobře, tady je dvacet. Příště si cenu řekneme předem.','Placené doručení · '+s.title,
                        {like:-2,respect:1},0,'+20 peněz');
                });
        }
        for(const from of V.incoming(id)) {
            const source=PPOsudy[from.id];
            add('messages','deliver-'+from.id,'Předat vzkaz od postavy „'+from.name+'“',source.message,'',()=>{
                write(from.id).letter='reply';
                V.remember(from.id,'Vzkaz doručen · '+n.name);
                return result(source.reply,'Vzkaz · '+from.name,{trust:4,like:3});
            });
        }
        if(l.offense||a.fear>=10) {
            add('story','sorry','Mrzí mě to. Můžeme začít znovu?','Náprava · Jídlo × 1 · strach −20 · jednou denně',cooled('sorry')||needed('food',1),()=>{
                V.take('food',1);
                const w=write(id);
                w.sorry=day();
                delete w.offense;
                return result('Budu si to pamatovat. Ale můžeme si zase promluvit.','Omluva',{fear:-20,like:4,respect:2});
            });
        }
        if(position.type==='sick') {
            add('story','cure','Nechám ti tu byliny na čaj.','Byliny × 2 · obnoví dnešní služby',needed('herbs',2),()=>{
                V.take('herbs',2);
                write(id).eventDay=day();
                return result('Díky, konečně se můžu na chvíli zvednout.','Pomoc při nemoci',{trust:5,like:5,karma:1},2);
            });
        }
        if(position.type==='fight') {
            add('story','mediate','Podíváme se na podíly obou stran.','Spor o zásoby · '+V.name(position.other)+' · dohoda '+chance('mediate'),cooled('mediation'),()=>{
                write(id).mediation=day();
                if(!roll('mediate')) return result('Tak tohle mi vážně nepřipadá fér.','Neúspěšné vyjednávání',{like:-2});
                write(id).eventDay=day();
                react(position.other,'Urovnaný spor · '+n.name,{like:5,trust:3});
                return result('Dobře. Polovinu dneska a zbytek po sklizni. S tím se dá žít.','Urovnaný spor',{respect:7,like:5,karma:2},1);
            });
        }
        const out=s.offer, amount=yields[out], stock=describe(out,amount);
        const unavailable=position.type==='sick'?'Dnes odpočívá kvůli horečce':'';
        const limit=today(l,'sold')?'Dnešní balíček je pryč':'';
        const price=Math.max(9,Math.round((out==='electronics'?38:27)*(1-(a.trust+a.like)/600+(50-getNpcMood(id))/200)*(today(l,'discount')?0.75:1)));
        add('shop','buy','Koupit · '+stock,price+' peněz · máš '+count('money'),noTrade||unavailable||limit||needed('money',price),()=>{
            V.take('money',price);
            write(id).sold=day();
            return result('Tady máš celý balíček. Zítra budu mít zase něco na prodej.','Nákup za '+price,{},0,earned(out,amount));
        });
        add('shop','barter','Směnit zásoby za '+stock,'Dáš '+need+'. Máš '+count(s.need)+'.',noTrade||unavailable||limit||needed(s.need),()=>{
            V.take(s.need,supply);
            write(id).sold=day();
            return result('Platí. Přesně tohle mi dneska chybělo.','Směna · '+need,{like:2},0,earned(out,amount));
        });
        add('shop','haggle','Dohodneme se na lepší ceně?',
            'Sleva 25 % · šance '+chance('haggle')+' · neúspěch −2 sympatie',noTrade||unavailable||limit||cooled('haggled'),()=>{
                write(id).haggled=day();
                if(!roll('haggle')) return result('Chceš mě přivést na mizinu? Cena zůstává.','Odmítnutá sleva',{like:-2});
                write(id).discount=day();
                return result('Čtvrtinu slevím. Ale jenom dnes.','Dohodnutá sleva',{respect:2},0,'Sleva 25 %');
            });
        if(guest && l.hosted!==day()) {
            add('shop','guest','Převzít zásilku pro osadu','Do skladu · '+describe(out,amount*2)+' · morálka +2',state.settlement?.resources?'':'Chybí sklad',()=>{
                write(id).hosted=day();
                const store=state.settlement.resources;
                store[out]=(store[out]||0)+amount*2;
                state.settlement.morale=V.clamp((state.settlement.morale??50)+2);
                return result('Tohle dej do skladu, je to pro vás všechny.','Dar osadě',{like:3},0,describe(out,amount*2));
            });
        }
        if(l.favor) add('help','favor','Požádat o oplátku','Za dřívější pomoc získáš '+stock+'. Laskavost tím vyčerpáš.',refusal,()=>{
            delete write(id).favor;
            return result('Teď jsme si kvit. Až budeš zase něco potřebovat, stav se.','Oplacená laskavost',{},0,earned(out,amount));
        });
        const lesson=V.attributes[s.skill];
        add('help','learn',s.lesson,'Zaplatíš 35 peněz. Získáš 25 XP a bonus pro rozhovory ('+lesson+' +1).',refusal||unavailable||(l.trained?'Naučeno':V.lessonBonus(s.skill)>=3?'Maximum výcviku +3':'')||needTrust(20)||needed('money',35),()=>{
            V.take('money',35);
            write(id).trained=true;
            addXP(25);
            return result('Dobrá práce. Až se do toho příště pustíš, vzpomeň si na dnešek.','Výcvik · '+s.lesson,{respect:4},0,'+25 XP · '+lesson+' +1 při rozhovorech');
        });
        if(id!=='kid_peta') {
            add('help','escort','Požádat o doprovod','Příští cesta bude o 15 % kratší · vyraz do 2 hodin',refusal||unavailable||needTrust(30)||cooled('walked')||(V.escort()?'Doprovod už máš':'')||(V.visit(id)?'Už máte domluvenou návštěvu':''),()=>{
                write(id).walked=day();
                state.npcEscort={id,from:state.world.currentLocation,until:Date.now()+2*HOUR};
                return result('Ukážu ti zkratku. Za další zastávkou se zase rozdělíme.','Domluvený doprovod',{},0,'Vyraz do '+stamp(state.npcEscort.until));
            });
        }
        add('help','invite','Pozvat do osady','Příchod za 10 minut · návštěva na 24 hodin · nabídka pro sklad',
            refusal||unavailable||needTrust(35)||(V.activeQuest(id)?'Nejdřív dokonči společný úkol':'')||(V.escort()?.id===id?'Nejdřív dokonči doprovod':'')||
            (guest||V.visit(id)?'Návštěva už probíhá':'')||(l.invitedUntil>Date.now()?'Znovu od '+stamp(l.invitedUntil):''),()=>{
                const w=write(id), arrive=Date.now()+600000;
                w.visit={arrive,until:arrive+DAY,from:position.location};
                w.invitedUntil=arrive+3*DAY;
                return result('Domluveno. Za chvíli se u vás zastavím. Něco přinesu i ostatním.','Pozvání do osady',{like:3},0,'Příchod '+stamp(arrive));
            });
        if(guest) add('help','leave','Rozloučit se a ukončit návštěvu','Návrat domů · nevyzvednutá nabídka propadne','',()=>{
            const w=write(id);
            delete w.visit;
            w.dismissed=day();
            delete w.pausedRoute;
            delete w.pauseRouteUntil;
            return result('Díky za pohostinnost. Uvidíme se doma.','Rozloučení');
        });
        const other=find(s.to);
        add('help','info','Co víš o ostatních?','Zjisti, kdo potřebuje pomoc. Šance '+chance('info')+', jeden pokus denně.',cooled('asked'),()=>{
            write(id).asked=day();
            if(!roll('info')) return result('Víc ti neřeknu. I zdi mají uši.','Odmítnutá otázka');
            // Starší uložené tipy jsou text. Cíl má vždy rozhodovat podle příběhu,
            // zásoby a místo zjišťujeme znovu při každém otevření.
            write(id).tip={to:other.id,time:Date.now()};
            return {...result(tipText(id),'Tip · '+other.name,{like:1}),target:other.id};
        });
        if(id!=='kid_peta') {
            add('shop','pressure','Zastrašit a vynutit si balíček','Šance '+chance('pressure')+' · strach +20 · důvěra −12 · pověst −5',
                limit||cooled('forced')||offended,()=>{
                    const w=write(id);
                    w.forced=day();
                    w.offense='Zastrašování';
                    const won=roll('pressure');
                    if(won) w.sold=day();
                    return result(won?'Ber si to a běž. O tomhle se ostatní dozví.':'Nic nedostaneš. Zmiz odsud!','Zastrašování',
                        {trust:-12,like:-12,fear:20,respect:won?1:-5,karma:-5},-4,won?earned(out,amount):'Bez kořisti');
                },true);
            const due=l.loan;
            if(due) add('finance','repay','Splatit dluh · '+due.amount,'Termín '+stamp(due.due)+(due.late?' · po splatnosti':''),needed('money',due.amount),()=>{
                V.take('money',due.amount);
                delete write(id).loan;
                changeReputation('traders',1,'Splacená půjčka');
                return result('Máme vyrovnáno.','Splacená půjčka',{respect:4,trust:due.late?2:5,karma:1},1);
            });
            else add('finance','borrow','Půjčíš mi 50?','Vrátíš 55 do 48 hodin · zpoždění −10 důvěry a −3 pověsti',
                noTrade||needTrust(40)||cap(50)||cooled('borrowed')||(V.contacts().some(p=>life(p.id).loan)?'Už máš nesplacenou půjčku':''),()=>{
                    const w=write(id);
                    w.loan={amount:55,due:Date.now()+2*DAY};
                    w.borrowed=day();
                    pay(50);
                    return result('Pět navíc za to čekání. Dodrž slovo.','Půjčka · 50',{},0,'Vrať 55 do '+stamp(w.loan.due));
                });
            if(l.deal) {
                const due=l.deal.due, total=l.deal.total;
                add('finance','collect','Vyzvednout podíl','Vyúčtování od '+stamp(due),due>Date.now()?'Obchod ještě běží':cap(total),()=>{
                    delete write(id).deal;
                    pay(total);
                    return result(total>80?'Prodáno do posledního kusu. Příště vezmeme větší vůz.':'Karavana měla zpoždění. Tohle je všechno, co se podařilo zachránit.',
                        'Vyúčtování · '+V.sign(total-80),{respect:3},0,'Vyplaceno '+total);
                });
            } else {
                const win=V.clamp(65+Math.round((a.respect+a.like)/6),50,90);
                add('finance','invest','Rozjedeme společný obchod?','Vklad 80 na 24 hodin · '+win+' % na výplatu 115, jinak jen 55',
                    noTrade||needTrust(55)||(a.respect<10?'Respekt alespoň 10':'')||needed('money',80)||
                    (V.contacts().some(p=>life(p.id).deal)?'Jiný podnik ještě běží':''),()=>{
                        V.take('money',80);
                        write(id).deal={due:Date.now()+DAY,total:Math.random()*100<win?115:55};
                        return result('Karavana vyrazí ještě dnes. Zítra si přijď pro svůj podíl.','Investice · 80',{},0,'Od '+stamp(life(id).deal.due));
                    },true);
            }
        }
        return actions;
    }
    function options(id) {
        return build(id).map(({run,...view})=>view);
    }
    function execute(id,choice) {
        V.settle();
        const current=build(id).find(o=>o.key===choice.key);
        if(!current||current.lock||current.detail!==choice.detail||current.label!==choice.label) return null;
        V.touch(id);
        const at=V.schedule(find(id));
        if(['promise','lie','borrow','invest'].includes(choice.key) && ['pub','move','trip','guest'].includes(at.type)) {
            write(id).pausedRoute=at;
            write(id).pauseRouteUntil=at.until;
        }
        const outcome=current.run();
        const w=write(id);
        w.last={time:Date.now(),reason:outcome.reason,reply:outcome.reply};
        addLog(V.name(id)+' · '+outcome.reason,'');
        saveGame(true);
        renderFull();
        return outcome;
    }
    return {options,execute,tipText};
})();
