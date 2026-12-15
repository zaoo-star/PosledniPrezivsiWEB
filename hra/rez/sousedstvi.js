// Pouze místní obyvatelé procházky. V uložené hře zůstávají ID a čísla,
// nikdy texty, směny, odkazy na mapu ani identita jiného hráče na náměstí.
window.PPSousedstvi=(()=>{
    'use strict';
    const T=(cs,en)=>window.PP_LANG==='en'?en:cs;
    const stories=window.PPKronika;
    if(!stories)return;
    const slots=['ela','rosa','jan','otakar','milena','karla','vitek','lea','urban','sara','tibor','rada','zora','boris','kuba'];
    const ids=s=>Object.keys(s.cast);
    const byId=new Map(stories.flatMap(s=>[s.site,...ids(s)].map(id=>[id,s])));
    const text=s=>window.ppT?ppT(s):s;
    const data=s=>state.world.kraj?.chronicle?.[s.site]||{};
    const knows=(s,id)=>!!data(s).heard?.[id];
    const count=s=>ids(s).filter(id=>knows(s,id)).length;
    const ready=s=>count(s)>=2&&!data(s).choice;
    const memory=id=>state.world.kraj?.people?.[id]||{};
    const cap=x=>Math.max(-2,Math.min(4,x));
    const bond=id=>cap(Number(memory(id).bond)||0);
    const adjust=(id,n)=>{
        const person=PPKraj.get().people[id]??={visits:0};
        person.bond=cap(bond(id)+n);
    };
    const rank=id=>[T('Zklamání','Betrayed'),T('Nedůvěra','Wary'),T('Cizí','Stranger'),T('Známost','Acquaintance'),
        T('Přízeň','Friendly'),T('Důvěra','Trusted'),T('Přátelství','Friend')][bond(id)+2];
    const label=id=>memory(id).offence?T('Čeká na náhradu','Expects compensation'):rank(id);
    const wage=id=>bond(id)>=3?2:1;
    const supply=id=>({herbs:T('byliny','herbs'),metal:T('kov','metal'),cloth:T('látka','cloth'),wood:T('dřevo','wood'),scrap:T('šrot','scrap'),leather:T('kůže','leather')})[id];
    const doneToday=id=>memory(id).helpDay>=PPSousede.day();
    const paidToday=()=>state.world.kraj?.errand?.day>=PPSousede.day();
    function portrait(id){
        const n=slots.indexOf(id),i=n<0?15:n;
        return '<span class="bc-face" aria-hidden="true" style="--column:'+(i%4*100/3)+'%;--row:'+((i>>2)*100/3)+'%"></span>';
    }
    function reaction(id){
        const s=byId.get(id),c=s?.cast[id];
        if(!c)return;
        const {pledge,choice,recipient,delivered}=data(s);
        if(delivered&&recipient===id)return c.reply;
        if(choice){
            if(pledge===id&&id!==choice&&bond(id)<1)return T('Měli jsme přece dohodu. ','You gave me your word. ')+c.other;
            return choice===id?c.win:c.other;
        }
        if(pledge===id)return T('Spoléhám na tebe. ','I’m counting on you. ')+c.detail;
        if(knows(s,id))return c.detail;
        if(doneToday(id))return c.thanks;
    }
    function call(id){
        const s=byId.get(id);
        if(!s)return;
        const d=data(s);
        if(d.recipient===id&&!d.delivered)return T('Máš něco pro mě?','Something for me?');
        if(d.choice===id)return s.cast[id].call;
        if(d.pledge===id&&!d.choice)return T('Platí náš slib?','Still on my side?');
        if(d.pledge===id&&bond(id)<1)return T('A co ten slib?','You promised…');
        if(d.heard&&!d.choice&&!knows(s,id))return T('Vyslechni i mě!','Hear me out!');
        if(bond(id)>=3)return T('Konečně jsi tu!','Good to see you!');
    }
    const echoes={
        ela:T('Na jaře pomůžu.','I’ll help in spring.'),
        otakar:T('Jdu pro misku!','I’ll get my bowl!'),
        sara:T('Dluh je splacený?','Debt paid off?'),
        jan:T('Tak už nezaspím!','No more sleeping in!'),
        urban:T('Jedenáct tónů.','Eleven notes.'),
        vitek:T('Konečně bezpečno.','Safe at last.'),
        karla:T('Zaliju ho ráno.','I’ll water it tomorrow.'),
        boris:T('Letos bude med!','Honey this year!'),
        milena:T('Vidím je u záhonu.','I see them by the flowers.'),
        zora:T('Snad najde klid.','Hope he finds peace.'),
        lea:T('Tak to zůstane.','Let’s keep it that way.'),
        rosa:T('Srdcové?','Hearts?'),
        rada:T('Díky za čerpadlo!','Thanks for the pump!'),
        kuba:T('Ty lampy jsou vidět.','I see the lights.'),
        tibor:T('Co dcera?','How’s your daughter?')
    };
    function exchange(id){
        const s=byId.get(id);
        if(s&&data(s).choice===id)return [s.cast[id].call,echoes[id]];
    }
    function shift(p){
        const s=byId.get(p.id);
        if(s&&data(s).choice===p.id)return [s.site,'work',s.cast[p.id].job];
    }
    function hint(p){
        const s=byId.get(p.id);
        if(!s)return '';
        if(!p.route)return ready(s)?T('Čeká na rozhodnutí','Decision ready'):'';
        if(memory(p.id).offence)return label(p.id);
        if(data(s).recipient===p.id&&!data(s).delivered)return T('Předat pozornost','Deliver a gift');
        if(data(s).choice===p.id&&!data(s).recipient)return T('Doslov','Epilogue');
        if(!data(s).choice){
            if(data(s).pledge===p.id)return T('Máš tu slib','Promised support');
            if(!knows(s,p.id))return count(s)?T('Další pohled','New lead'):s.title;
        }
        return label(p.id);
    }
    function entry(p){
        const s=byId.get(p.id);
        if(!s)return '';
        const d=data(s),who=s.cast[p.id],n=count(s);
        if(!who&&!n)return '';
        const title=d.recipient===p.id&&!d.delivered?T('Něco pro tebe mám.','I have something for you.'):
            d.choice===p.id&&!d.recipient?T('A co ti ostatní?','What about the others?'):
            d.choice?T('Jak to dopadlo?','What happened?'):
            who&&!knows(s,p.id)?who.ask:(!who&&ready(s)?T('Rozhodnout','Decide'):T('Moje poznámky','My notes'));
        const badge=d.choice&&!d.delivered?T('Doslov','Epilogue'):d.choice?T('Uzavřeno','Settled'):n+' / 3';
        return '<button data-noi18n class="bc-story" data-cmd="pr-dej"><span><small>'+s.title+' · '+badge+'</small>'+title+'</span><b>›</b></button>';
    }
    function workButton(p){
        if(!p.route||!byId.has(p.id)||doneToday(p.id))return '';
        return '<button data-noi18n data-cmd="pr-prace">'+T('Nabídnout pomoc','Offer help')+'</button>';
    }
    function bookButton(){
        const n=stories.filter(s=>data(s).choice).length;
        return '<button data-noi18n class="bc-story bc-book" data-cmd="pr-kniha">'+portrait('')+
            '<span>'+T('Příběhy ulic','Street stories')+'<small>'+T('Uzavřeno ','Settled ')+n+' / '+stories.length+'</small></span><b>›</b></button>';
    }
    function command(m,key,{sheet,meet,browse}){
        const p=m.person,at=p&&byId.get(p.id);
        const live=()=>m.root.isConnected&&!m.panel.hidden&&m.person===p&&m.mode==='dialog'&&!m.walk&&
            p&&!p.gone&&m.byId[p.id]===p&&state.world?.currentLocation==='bucovice'&&!state.world.traveling&&
            !state.isDead&&state.char?.hp>0&&!state.isSleeping&&!window._serverResetInProgress&&
            state.activeTab===m.tab&&!document.querySelector('#modal.show,#npcModalOverlay,#postApoModalOverlay');
        const face=(id,line)=>'<div class="bc-exchange">'+portrait(id)+'<div><small>'+m.byId[id].name+' · '+label(id)+'</small><p>'+line+'</p></div></div>';
        const para=str=>'<p class="bc-prose">'+str+'</p>';
        const info=str=>'<div class="bc-margin">'+str+'</div>';
        const prev=()=>meet(m,p);
        const back=[T('Zpět','Back'),prev,'back'];
        const leave=[T('Zpět do ulic','Back to the streets'),null,'zavrit'];
        // Posluchač náleží pouze aktuálnímu listu. Po otočení stránky je předchozí volba neplatná.
        function view(title,sub,body,options){
            sheet(m,title,'<div class="bc-page" data-noi18n>'+body+'<div class="bc-picks"></div></div>',sub);
            const panel=m.$('.bc-page'),box=panel.querySelector('.bc-picks');
            const mode=m.mode;
            for(const [html,fn,id,style=''] of options){
                const b=document.createElement('button');
                b.type='button';b.innerHTML=html;b.className=style;
                if(id==='zavrit')b.dataset.cmd=id;
                else if(id==='go')b.dataset.go=fn;
                else{
                    b.dataset.tale=id;
                    b.disabled=!fn;
                    if(fn)b.addEventListener('click',e=>{
                        e.stopPropagation();
                        if(m.mode===mode&&panel.isConnected&&m.panel.contains(panel)&&!m.panel.hidden&&
                            (mode==='dialog'?live():m.mode==='lide'&&!m.person))fn();
                    });
                }
                box.append(b);
            }
            const article=panel.closest('article');
            article.tabIndex=-1;article.setAttribute('role','dialog');article.setAttribute('aria-label',title);
            article.focus({preventScroll:true});
        }
        const travel=(id,desc)=>{
            const q=m.byId[id],name=text(q.name);
            if(q.gone)return [name+' · '+T('Obnov město v plánu','Restore town from the map'),null,'missing'];
            return [(q.route?portrait(id):'')+'<span>'+name+'<small>'+desc+'</small></span><b>›</b>',id,'go','bc-road'];
        };
        function book(){
            const options=[];
            for(const s of [...stories].sort((a,b)=>Number(!!data(a).choice)-Number(!!data(b).choice)||count(b)-count(a))){
                const d=data(s);
                const status=d.choice&&!d.delivered?T('Doslov','Epilogue'):d.choice?T('Uzavřeno','Settled'):ready(s)?T('Čeká na rozhodnutí','Decision ready'):count(s)?T('Rozjednáno','In progress'):T('Nové','New');
                options.push(['<span>'+s.title+'<small>'+text(m.byId[s.site].name)+' · '+status+'</small></span><b>'+(d.choice?'✓':count(s)+'/3')+'</b>',
                    ()=>notes(s,true),s.site,'bc-road']);
            }
            view(T('Příběhy ulic','Street stories'),T('Bučovice','Bučovice'),info(T('Vyslechni aspoň dva lidi. U každého se dozvíš o jiném řešení.','Hear at least two people out. Each person offers a different solution.')),
                [...options,[T('Lidé v ulicích','People in town'),()=>browse(m,'lide'),'list']]);
        }
        function notes(s,remote=false){
            const d=data(s),n=count(s),opts=[];
            let body=para(s.dilemma);
            if(d.choice){
                const c=s.cast[d.choice];
                body+=info(m.byId[d.choice].name+' · '+c.plan)+para(c.result);
                if(d.pledge)body+=info((d.pledge===d.choice?T('Dodržený slib','Promise kept'):T('Porušený slib','Broken promise'))+' · '+m.byId[d.pledge].name);
                if(p?.route)body+=face(p.id,reaction(p.id));
                if(d.delivered)body+=info(T('Předáno','Delivered')+' · '+m.byId[d.recipient].name+' · '+s.cast[d.recipient].token);
                else{
                    const to=d.recipient||d.choice;
                    const next=d.recipient?T('Předat pozornost','Deliver a gift'):T('Doslov · A co ti ostatní?','Epilogue · What about the others?');
                    if(to===p?.id)opts.push([next,epilogue,'follow','bc-primary']);
                    else opts.push(travel(to,next));
                }
            }else{
                if(d.pledge)body+=info(T('Slíbená podpora','Pledged support')+' · '+m.byId[d.pledge].name);
                if(n<2)body+=info(T('Před rozhodnutím vyslechni aspoň dva lidi.','Hear at least two accounts before deciding.'));
                else if(p?.id!==s.site)opts.push(travel(s.site,T('Dojít rozhodnout','Walk there to decide')));
                else body+=info(T('Vyber návrh. Před potvrzením uvidíš dopad na vztahy.','Pick a proposal. See how it affects relationships before confirming.'));
            }
            for(const id of ids(s)){
                if(d.choice&&!d.delivered&&id===(d.recipient||d.choice))continue;
                const c=s.cast[id],q=m.byId[id],heard=knows(s,id);
                const title=heard||d.choice?c.plan:T('Vyslechnout','Hear them out');
                if(q.gone){opts.push(travel(id,''));continue;}
                if(!d.choice&&p?.id===s.site&&heard&&ready(s)){
                    opts.push([portrait(id)+'<span><small>'+q.name+'</small>'+c.plan+'</span><b>›</b>',()=>confirm(s,id),id,'bc-plan']);
                }else if(p?.id===id){
                    if(!d.choice)opts.push([title+'<small>'+T('Znovu probrat','Discuss again')+'</small>',()=>question(false),'again','bc-line']);
                }else opts.push(travel(id,title));
            }
            opts.push(remote?[T('Všechny příběhy','All stories'),book,'book']:back);
            view(s.title,text(m.byId[s.site].name)+' · '+(d.choice?T('Uzavřeno','Settled'):n+' / 3'),body,opts);
        }
        function question(detail){
            const id=p.id,c=at.cast[id],d=data(at);
            if(d.choice)return notes(at);
            const seen=knows(at,id);
            let body=face(id,detail?c.detail:c.voice);
            const opts=[];
            if(detail){
                body+=info(T('Návrh','Proposal')+' · '+c.plan);
                if(!d.pledge&&!memory(id).offence)opts.push([T('Slibuju, že tě podpořím.','You have my word.')+'<small>'+
                    T('Jeden slib na příběh. Porušení poškodí vztah.','One promise per story. Breaking it will hurt your relationship.')+'</small>',()=>record(true),'promise','bc-line']);
                if(d.pledge)body+=info(T('Slíbená podpora','Pledged support')+' · '+m.byId[d.pledge].name);
                opts.push([seen?T('Otevřít poznámky','Open notes'):T('Zapíšu si to.','I’ll make a note of it.'),()=>record(false),'record','bc-primary']);
            }else opts.push([c.probe,()=>question(true),'ask','bc-primary']);
            opts.push(back);
            view(at.title,T('Rozhovor','Conversation'),body,opts);
        }
        function record(promise){
            const id=p.id,k=PPKraj.get(),book=k.chronicle??={},d=book[at.site]??={};
            if(d.choice||promise&&(d.pledge||memory(id).offence))return notes(at);
            d.heard??={};
            const fresh=!d.heard[id];
            if(fresh){d.heard[id]=true;adjust(id,1);}
            if(promise)d.pledge=id;
            if(fresh||promise)saveGame(true);
            notes(at);
        }
        function confirm(s,id){
            const d=data(s),keep=d.pledge===id,broken=d.pledge&&!keep;
            const can=()=>p.id===s.site&&ready(s)&&knows(s,id)&&!m.byId[id].gone&&data(s)===d;
            if(!can())return notes(s);
            const gain=keep?3:2,c=s.cast[id];
            const delta=(key,n)=>{
                const amount=cap(bond(key)+n)-bond(key);
                return m.byId[key].name+' '+(amount>0?'+':'')+amount;
            };
            const effect=delta(id,gain)+(broken?' · '+delta(d.pledge,-3):'');
            let body=face(id,c.detail)+para(c.plan)+info(T('Vztahy','Relationships')+' · '+effect);
            if(d.pledge)body+=info((broken?T('Porušíš slib','You will break your promise to'):T('Dodržíš slib','You will keep your promise to'))+' · '+m.byId[d.pledge].name);
            body+=para(T('Tímhle příběh uzavřeš. Rozhodnutí je trvalé.','This ends the story. Your decision is permanent.'));
            view(s.title,T('Rozhodnutí','Decision'),body,[
                [T('Potvrdit rozhodnutí','Confirm decision'),()=>{
                    if(!can())return notes(s);
                    d.choice=id;adjust(id,gain);
                    if(broken)adjust(d.pledge,-3);
                    saveGame(true);
                    view(s.title,T('Uzavřeno','Settled'),para(c.result)+face(id,c.win)+info(effect),[travel(id,T('Doslov · A co ti ostatní?','Epilogue · What about the others?')),back,leave]);
                },'decide',broken?'bc-risk':'bc-primary'],
                [T('Zvážit jiné řešení','Reconsider'),()=>notes(s),'reconsider']
            ]);
        }
        function epilogue(){
            const d=data(at),id=p.id,c=at.cast[id];
            if(!d.choice||d.delivered||(d.recipient||d.choice)!==id)return notes(at);
            const title=T('Doslov','Epilogue')+' · '+at.title;
            if(d.recipient){
                const amends=d.pledge===id;
                const reply=amends?T('Promiň mi ten porušený slib.','I’m sorry I broke my promise.'):T('Tohle ti posílá ','This is from ')+m.byId[d.choice].name+'.';
                const gain=amends?3:2;
                return view(title,p.name,face(id,reaction(id))+info(c.token+' · '+T('Vztah +','Relationship +')+(cap(bond(id)+gain)-bond(id))),[
                    [reply,()=>{
                        if(data(at)!==d||d.delivered||d.recipient!==id)return notes(at);
                        d.delivered=true;adjust(id,gain);saveGame(true);
                        view(title,p.name,face(id,c.reply)+info(T('Předáno','Delivered')+' · '+c.token),[back,leave]);
                    },'deliver','bc-primary'],back
                ]);
            }
            const options=ids(at).filter(k=>k!==id).map(k=>{
                if(m.byId[k].gone)return travel(k,'');
                const token=at.cast[k].token,who=m.byId[k].name;
                return [portrait(k)+'<span><small>'+who+'</small>'+token+'</span><b>›</b>',()=>{
                    view(title,p.name,para(token+' · '+who)+info(T('Vybrat můžeš jen jednoho člověka. Pozornost nezabere místo v batohu.','You can only choose one person. The gift takes no pack space.')),[
                        [T('Vezmu to s sebou.','I’ll take it.'),()=>{
                            if(data(at)!==d||d.recipient||m.byId[k].gone)return notes(at);
                            d.recipient=k;saveGame(true);notes(at);
                        },'bring','bc-primary'],[T('Změnit výběr','Choose again'),epilogue,'rethink']
                    ]);
                },k,'bc-plan'];
            });
            view(title,p.name,face(id,T('Ještě mě něco trápí. Ti dva odešli s prázdnou. Můžu vyměnit poslední poukázku za jednu věc. Komu ji odneseš?','Something still bothers me. Those two went home empty-handed. I can trade my last voucher for one thing. Who will you take it to?')), [...options,[T('Moje poznámky','My notes'),()=>notes(at),'notes'],back]);
        }
        function work(){
            const id=p.id,c=at.cast[id];
            if(doneToday(id))return prev();
            if(memory(id).offence)return view(p.name,T('Náhrada','Compensation'),para(T('Nejdřív se vyrovnej s městem.','Settle your debt to the town first.')),[travel('deska',T('Nahradit škodu','Pay damages')),back]);
            const amount=wage(id),reward=amount+'× '+supply(c.pay),free=cap(bond(id)+2)-bond(id);
            const pay=paid=>{
                if(doneToday(id)||(paid&&paidToday())||memory(id).offence||wage(id)!==amount)return prev();
                const k=PPKraj.get(),before=bond(id);
                adjust(id,paid?1:2);
                k.people[id].helpDay=PPSousede.day();
                if(paid){
                    k.errand={id,day:k.people[id].helpDay};
                    addResource(c.pay,amount,true);
                }
                saveGame(true);
                const delta=bond(id)-before;
                const change=[paid&&reward,delta&&(T('Vztah +','Relationship +')+delta)].filter(Boolean).join(' · ');
                view(p.name,T('Výpomoc dokončena','Favour complete'),face(id,c.thanks)+
                    (change?info(change):''),[back,leave]);
            };
            const opts=[];
            if(!paidToday())opts.push([T('Pomůžu za odměnu','Help for a reward')+' · '+reward,()=>pay(true),'paid','bc-primary']);
            const gift=T('Pomůžu zdarma','Help for free')+(free?' · '+T('Vztah +','Relationship +')+free:'');
            opts.push([gift,()=>pay(false),'gift']);
            const rule=paidToday()?T('Dnešní odměnu už máš. Další pomoc ti může zlepšit vztah.','You’ve been paid today. Helping others can still improve your relationships.'):
                T('Každému můžeš pomoct jednou denně. Odměnu můžeš vzít jen jednou za den v celém městě. Od úrovně Důvěra dostaneš dvojnásobek.','Help each person once a day. You can take one paid job a day across town. Trusted neighbours pay double.');
            view(p.name,T('Výpomoc','A favour'),face(id,c.work)+info(rule),[...opts,back]);
        }
        if(key==='kniha'&&m.mode==='lide'&&!p)return book();
        if(!at||!live())return;
        if(key==='prace'&&p.route)return work();
        if(key==='dej'&&data(at).choice&&!data(at).delivered&&(data(at).recipient||data(at).choice)===p.id)return epilogue();
        if(key==='dej')return p.route&&!knows(at,p.id)&&!data(at).choice?question(false):notes(at);
    }
    return {entry,workButton,portrait,label,hint,bookButton,command,reaction,call,shift,bond,exchange};
})();
