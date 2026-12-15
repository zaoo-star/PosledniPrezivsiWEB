// Sázky a výplaty jsou změny stavu hry. Animace jen odhaluje už spočítaný výsledek.
window.PPKasino=(()=>{
    'use strict';
    const common=[10,25,50,100],small=[10,25,50];
    const games={
        blackjack:['Blackjack','Přibliž se k 21',[20,50,100]],
        highlow:['Vyšší / nižší','Odhadni součet',common],
        slots:['Automaty','Tři stejné symboly',small],
        wheel:['Kolo štěstí','Roztoč kolo',common],
        war:['Válka','Vyšší karta bere',common],
        craps:['Craps','Hraj na bod',common],
        keno:['Keno','Vyber 1 až 10 čísel ze 40',small]
    };
    const wedges=[0,1.3,0,0,1.5,0,1.8,0,0,2,0,2.5];
    const symbols=[['scrap','Šrot',8],['water','Voda',12],['lucky_coin','Mince',25],
        ['gold','Zlato',40],['','Sedmička',60],['gas_mask','Maska',18]];
    const fmt=n=>n.toLocaleString(window.PP_LANG==='en'?'en-GB':'cs-CZ');
    const net=n=>n>0?'+'+fmt(n):fmt(n);
    const byId=id=>document.getElementById(id);
    const esc=t=>escapeHtml(String(t));
    const rnd=n=>Math.floor(Math.random()*n);
    const coins='<img class="ka-coin" src="img/tlacitka/two-coins.webp" alt="herních peněz">';
    const cash=n=>'<span class="ka-cash">'+fmt(n)+' '+coins+'</span>';
    const card=(c,width=52)=>c?_casCard(c.value||c.rank,c.suit,'',width):_casBack('',width);
    const dice=(pair,size=61)=>pair.map(x=>_casDie(x,'',size)).join('');
    const back='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
    const close='<svg width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l16 16M19 3 3 19"/></svg>';
    const plate=(a,t,kind='ok',off=false)=>'<button type="button" class="ka-action pa-no-icons" data-act="'+a+'" data-plate="'+kind+'"'+(off?' disabled':'')+'>'+t+'</button>';
    const art=i=>symbols[i][0]?'<img alt="'+symbols[i][1]+'" src="img/items/'+symbols[i][0]+'.webp">':'<b class="ka-seven">7</b>';
    const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
    const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('pa-eco');
    let view;
    function stats(){
        const a=state.casinoStats??={};
        for(const k of ['totalWon','totalLost','highLowWins','pokerWins'])if(!Number.isFinite(a[k]))a[k]=0;
        return a;
    }
    function pending(){return state.casinoRound?.v===1&&Object.hasOwn(games,state.casinoRound.game)?state.casinoRound:null;}
    // Zůstatek kontrolujeme i při stisku akce. Rozpracovaný vstup nesmí
    // automaticky vsadit původní částku ani se zaokrouhlit na jinou sázku.
    function amountField(label,value,off=false){
        const disabled=off?' disabled':'';
        return '<div class="ka-stake"><div><label for="ka-stake">'+label+'</label>'+
            '<input type="text" inputmode="numeric" pattern="[0-9]+" id="ka-stake" autocomplete="off" enterkeyhint="done" aria-describedby="ka-limit" value="'+esc(value)+'"'+disabled+'></div>'+
            '<button type="button" class="pa-no-icons" data-act="maximum"'+disabled+'>Maximum</button>'+
            '<small id="ka-limit" role="status" hidden></small></div>';
    }
    function readAmount(){
        const raw=byId('ka-stake')?.value.trim()||'';
        const n=/^\d+$/.test(raw)?Number(raw):0;
        return Number.isSafeInteger(n)&&n>0?n:0;
    }
    function bindAmount(min,available,change){
        const input=byId('ka-stake');
        if(!input||input.disabled)return;
        const el=input.closest('#ka-page'),note=el.querySelector('#ka-limit'),max=el.querySelector('[data-act=maximum]');
        function update(){
            const n=readAmount(),balance=available();
            const error=balance<min?'Potřebuješ alespoň '+fmt(min)+'.':
                !n?'Zadej celé číslo od '+fmt(min)+'.':n<min?'Minimum je '+fmt(min)+'.':
                n>balance?'Můžeš použít nejvýš '+fmt(balance)+'.':'';
            input.setAttribute('aria-invalid',String(!!error));
            max.disabled=balance<min;
            const hint=change(n,!error,input.value,balance);
            note.textContent=error||hint||'';
            note.hidden=!note.textContent;
            note.classList.toggle('ka-loss',!!error);
        }
        input.addEventListener('focus',()=>input.select());
        input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}});
        input.addEventListener('input',update);
        max.addEventListener('click',e=>{
            e.stopPropagation();
            input.value=String(available());
            update();
        });
        update();
    }
    function multiplier(id,count=10){
        switch(id){
            case 'keno':return Math.max(...Object.values(KENO_PAYOUTS[count]||{}),0);
            case 'slots':return Math.max(...symbols.map(s=>s[2]));
            case 'wheel':return Math.max(...wedges);
            case 'blackjack':return 2.5;
            case 'highlow':return 5;
            default:return 2;
        }
    }
    const verbs={wheel:'Roztočit',slots:'Zatočit',blackjack:'Rozdat',war:'Rozdat',craps:'Hodit',keno:'Losovat'};
    function setBet(v,n,valid,raw,balance){
        v.draft=raw;
        v.bet=n;
        const el=byId('ka-page');
        for(const b of el.querySelectorAll('[data-act^="bet-"]'))b.setAttribute('aria-pressed',String(b.dataset.act==='bet-'+n));
        for(const b of el.querySelectorAll('[data-act^="play-"]')){
            b.disabled=!valid||(v.game==='keno'&&!v.picks.length);
            if(b.dataset.act==='play-start')b.textContent=verbs[v.game]+(valid?' za '+fmt(n):'');
        }
        const limit=GAME_CONSTANTS.MAX_MONEY;
        if(valid&&balance-n+Math.floor(n*multiplier(v.game,v.picks.length))>limit)
            return 'Pozor, po výhře můžeš mít nejvýš '+fmt(limit)+'. Přebytek se nepřipíše.';
    }
    function paid(stake) {
        if(!Number.isSafeInteger(stake)||stake<=0||getCasinoTokens()<stake||!removeMoney(stake)){
            notifyWarning('Málo peněz','Zvol nižší sázku.');return false;
        }
        return true;
    }
    function settle(r,payout,text){
        if(state.casinoRound!==r||!Number.isSafeInteger(payout)||payout<0)return;
        const before=getCasinoTokens();
        delete state.casinoRound;
        if(payout)_casinoCredit(payout,true);
        const returned=getCasinoTokens()-before,change=returned-r.stake,a=stats();
        if(change>0){
            a.totalWon+=change;
            if(r.game==='highlow')a.highLowWins++;
        }else a.totalLost-=change;
        r.result={text,change,returned,limit:payout>returned};
        if(change>0)_casinoAnnounce(games[r.game][0],r.stake,returned);
    }
    function blackjack(r,act){
        if(act==='start'){
            const d=r.deck=createDeck();
            r.player=[d.pop(),d.pop()];r.dealer=[d.pop(),d.pop()];
            const natural=getScore(r.player)===21,other=getScore(r.dealer)===21;
            if(natural&&other)settle(r,r.stake,'Dva blackjacky · remíza');
            else if(natural)settle(r,Math.floor(r.stake*2.5),'Blackjack');
            else if(other)settle(r,0,'Dealer má blackjack');
            return;
        }
        if(act==='double'){
            if(r.player.length!==2||!paid(r.stake))return;
            r.stake*=2;
        }
        if(act!=='stand')r.player.push(r.deck.pop());
        const a=getScore(r.player);
        if(a>21)return settle(r,0,'Přes 21 bodů');
        if(a<21&&act==='hit')return;
        while(getScore(r.dealer)<17)r.dealer.push(r.deck.pop());
        const b=getScore(r.dealer);
        if(a===b)settle(r,r.stake,'Remíza');
        else if(b>21||a>b)settle(r,r.stake*2,b>21?'Dealer přetáhl':'Vyhráváš');
        else settle(r,0,'Vyhrává dealer');
    }
    function roll(r){
        const d=r.dice=[1+rnd(6),1+rnd(6)],n=d[0]+d[1],s=r.stake;
        if(r.game==='highlow'){
            const ok=(n===7?'seven':n<7?'low':'high')===r.choice;
            settle(r,ok?s*(n===7?5:2):0,'Součet '+n+(ok?' · správný tip':' · vedle'));
            return;
        }
        const pass=r.choice==='pass';
        if(r.point){
            if(n!==r.point&&n!==7)return;
            settle(r,(n===r.point)===pass?s*2:0,'Padlo '+n+' · bod '+r.point);
        }else if(n===12&&!pass)settle(r,s,'Dvanáct · vráceno');
        else if([2,3,7,11,12].includes(n))settle(r,([7,11].includes(n)===pass)?2*s:0,'První hod · '+n);
        else r.point=n;
    }
    function war(r,act){
        if(act==='surrender')return settle(r,Math.floor(r.stake/2),'Vzdáváš se');
        const extra=act==='match',base=r.stake;
        if(extra){
            if(!paid(base))return;
            r.stake+=base;
        }
        const a=rnd(13),b=rnd(13);
        r.cards=[{rank:ranks[a],suit:rnd(4)},{rank:ranks[b],suit:rnd(4)}];
        if(a===b&&!extra)return;
        settle(r,a>=b?base*(extra?3:2):0,a>=b?(a===b?'Druhá shoda · vyhráváš':'Vyhráváš'):'Vyhrává dealer');
    }
    function resolve(r,act){
        switch(r.game){
            case 'blackjack':blackjack(r,act);break;
            case 'war':war(r,act);break;
            case 'highlow':case 'craps':roll(r);break;
            case 'slots':{
                const [a,b,c]=r.reels=[rnd(6),rnd(6),rnd(6)];
                const m=a===b&&b===c?symbols[a][2]:0;
                settle(r,r.stake*m,m?symbols[a][1]+' · '+m+'×':'Bez trojice');break;
            }
            case 'wheel':{
                const m=wedges[r.slice=rnd(wedges.length)];
                settle(r,Math.floor(r.stake*m),'Kolo · '+fmt(m)+'×');break;
            }
            case 'keno':{
                const all=Array.from({length:40},(_,i)=>i+1);
                r.draw=Array.from({length:10},()=>all.splice(rnd(all.length),1)[0]);
                const count=r.picks.length,hits=r.picks.filter(n=>r.draw.includes(n)).length;
                const m=KENO_PAYOUTS[count][hits]||0;
                settle(r,Math.floor(r.stake*m),'Trefy '+hits+' z '+count+' · '+fmt(m)+'×');
            }
        }
    }
    function play(act){
        const v=view,game=v.game;
        if(!games[game]||v.busy||!byId('ka-page')?.isConnected)return;
        let r=pending();
        if(r){
            const valid={blackjack:['stand','hit','double'],war:['surrender','match'],craps:['roll']};
            if(game!==r.game||!valid[game]?.includes(act))return;
            if((act==='double'||act==='match')&&(getCasinoTokens()<r.stake||act==='double'&&r.player.length!==2))return;
        }else{
            if(game==='highlow'?!['low','seven','high'].includes(act):act!=='start')return;
            if(game==='keno'&&(v.picks.length<1||v.picks.length>10))return;
            const stake=readAmount();
            if(stake!==v.bet||!stake||!paid(stake))return;
            r=state.casinoRound={v:1,game,stake:v.bet,choice:game==='highlow'?act:v.side,picks:v.picks.slice()};
        }
        v.busy=true;
        const first=act==='start'||game==='highlow';
        v.shownCash=getCasinoTokens()-(['match','double'].includes(act)?r.stake:0);
        resolve(r,act);
        v.last=r;
        if(first)addCasinoGambledProgress();
        saveGame(true);
        const delay=reduced()?220:({wheel:2300,slots:1200,keno:1050,highlow:730,craps:730})[game]||430;
        render();
        const page=byId('ka-page');
        setTimeout(()=>{
            v.busy=false;
            if(v!==view||!page?.isConnected||!page.closest('#modal.show'))return;
            render();
            if(r.result)SoundSystem.play(r.result.change>0?'victory':r.result.change<0?'damage':'click');
        },delay);
    }

    function shell(title,html,footer,home=false){
        const markup='<section id="ka-page" class="pa-no-icons '+(home?'ka-home':'ka-table')+'" data-no-back="1">'+
            '<div class="ka-head">'+(home||view.game==='live'?'':'<button type="button" class="pa-no-icons" data-act="home" data-plate="back" aria-label="Zpět do kasina">'+back+'</button>')+
            '<div>'+(home?'<small>Pustina</small>':'')+'<h3>'+title+'</h3></div>'+
            (!home?cash(view.busy?view.shownCash:getCasinoTokens()):'')+'<button type="button" class="pa-no-icons" data-act="close" data-plate="x" aria-label="Zavřít">'+close+'</button></div>'+
            '<div class="ka-scroll">'+html+'</div>'+(footer?'<footer>'+footer+'</footer>':'')+'</section>';
        const old=byId('ka-page');
        const y=old?.querySelector('.ka-scroll')?.scrollTop||0;
        if(old?.closest('#modal.show')&&old.dataset.screen===view.game)old.outerHTML=markup;
        else showModal('Kasino',markup);
        const el=byId('ka-page');if(!el)return;
        el.dataset.screen=view.game;
        if(old&&old.dataset.screen===view.game)el.querySelector('.ka-scroll').scrollTop=y;
        el.addEventListener('click',e=>{
            const b=e.target.closest('button[data-act]');
            if(!b||b.disabled||!el.isConnected||!el.closest('#modal.show'))return;
            action(b.dataset.act);
        });
    }
    function open(game){
        if(!Object.hasOwn(games,game))return home();
        const r=pending();
        if(r&&r.game!==game)game=r.game;
        view={game,bet:r?.stake||games[game][2][0],picks:[],side:r?.choice||'pass',last:r};
        render();
    }
    function action(act){
        if(view.handlers)return view.handlers[act]?.();
        if(act==='close')return closeModal();
        if(act==='home')return home();
        if(view.busy)return;
        if(act==='pawn')return showCasinoPawnShop();
        if(act==='solo')return startSoloPoker();
        if(act==='online'){
            if(_currentPokerTable)return openPokerTable(_currentPokerTable);
            return showPokerLobby();
        }
        if(act==='leave')return soloPokerLeave();
        if(act==='next')return soloPokerNewHand();
        const [type,str]=act.split('-'),n=Number(str);
        if(type==='soloact')return soloPokerAction(str,str==='raise'?readAmount():undefined);
        if(type==='buy')return soloPokerBuyIn(str==='custom'?readAmount():n);
        if(type==='open')return open(str);
        if(type==='play')return play(str);
        if(pending())return;
        if(type==='rules'){view.rules=!view.rules;render();byId('ka-page').querySelector('.ka-scroll').scrollTop=0;return;}
        if(type==='bet'&&games[view.game][2].includes(n)){view.bet=n;view.draft=String(n);}
        if(type==='side'&&['pass','dont'].includes(str))view.side=str;
        if(type==='pick'){
            if(n===0)view.picks=[];
            else if(view.picks.includes(n))view.picks=view.picks.filter(a=>a!==n);
            else if(n>0&&n<=40&&view.picks.length<10)view.picks.push(n);
            else return;
        }
        view.last=null;render();
    }
    function home(){
        consolidateInventory();
        const pd=state.pokerDice;
        if(pd){
            state.pokerDice=null;
            if(pd.phase==='rolling'&&Number.isSafeInteger(pd.bet)&&pd.bet>0)_casinoCredit(pd.bet);
            saveGame(true);
        }
        view={game:'home'};
        const s=stats(),r=pending(),balance=s.totalWon-s.totalLost;
        const icons={
            blackjack:card({rank:'A',suit:0},29)+card({rank:'K',suit:1},29),
            war:card({rank:'Q',suit:3},29)+card({rank:'J',suit:2},29),
            highlow:dice([3,4],26),craps:dice([6,1],26),
            slots:'<i class="ka-triple">777</i>',wheel:'<i class="ka-mini"></i>',
            keno:'<i class="ka-ball">17</i>'
        };
        let html='<div class="ka-wallet"><div>Máš '+cash(getCasinoTokens())+'</div><details><summary>Bilance '+net(balance)+'</summary>'+
            '<div>Rychlé hry · výhry '+fmt(s.totalWon)+' · ztráty '+fmt(s.totalLost)+'</div></details></div>';
        if(r)html+='<div class="ka-resume">'+plate('open-'+r.game,'Dohrát · '+games[r.game][0]+' · '+fmt(r.stake))+'</div>';
        html+='<div class="ka-poker"><strong>Texas Hold’em</strong><span>Poker</span><div>'+
            plate('solo',state.soloTable?'Zpět ke stolu':'Proti dealerovi')+
            plate('online',_currentPokerTable?'Můj stůl':'Online'+(window._pokerActivePlayers?' · '+Number(window._pokerActivePlayers):''),'back')+'</div></div>';
        html+='<div class="ka-caption">Rychlé hry</div><div class="ka-games">'+
            Object.entries(games).map(([id,[label,desc]])=>
                '<button type="button" data-act="open-'+id+'" '+(r&&id!==r.game?'disabled':'')+'><span class="ka-icon">'+icons[id]+'</span><span><strong>'+label+'</strong><small>'+desc+'</small></span>'+
                '<em>Až '+fmt(multiplier(id))+'×</em></button>').join('')+'</div>'+
            '<p class="ka-muted">'+(r?'Dokonči rozehranou hru. Sázka už je zaplacená.':'Sázku si zvolíš od 1 až po svůj zůstatek. Násobek zahrnuje i vrácenou sázku.')+'</p>';
        shell('Kasino',html,plate('pawn','Výkup věcí · 10 %','plain')+plate('close','Zavřít','back'),true);
    }
    function wheel(index){
        const stops=wedges.map((m,i)=>(m===0?(i%2?'#46271f':'#642e21'):i===11?'#93601d':'#164b42')+' '+30*i+'deg '+30*(i+1)+'deg');
        const parts=wedges.map((m,i)=>'<i style="--a:'+(30*i+15)+'deg">'+(m?fmt(m)+'×':'0')+'</i>').join('');
        return '<div class="ka-wheel"><div style="--end:'+(-(index??0)*30-15)+'deg;--slices:conic-gradient('+stops.join(',')+')">'+parts+'<b></b></div></div>';
    }
    function hands(r,bj){
        const wrap=(caption,cards,score,hidden=false)=>{
            const w=Math.min(bj?58:74,Math.floor(230/cards.length));
            return '<div class="ka-hand"><div><strong>'+caption+'</strong><span>'+score+'</span></div><div>'+
                cards.map((c,i)=>card(hidden&&i===1?null:c,w)).join('')+'</div></div>';
        };
        if(!bj)return '<div class="ka-war">'+wrap('Ty',[r?.cards?.[0]],'')+wrap('Dealer',[r?.cards?.[1]],'')+'</div>';
        return wrap('Dealer',r?.dealer||[null,null],r?r.result?getScore(r.dealer):r.dealer[0].score+' + ?':'',!r?.result)+
            wrap('Ty',r?.player||[null,null],r?getScore(r.player):'');
    }
    function tips(v,r){
        if(v.busy)return ({slots:'Válce se točí…',wheel:'Kolo se točí…',highlow:'Kostky letí…',craps:'Kostky letí…',keno:'Losuje se…'})[v.game]||'Rozdávám…';
        if(r?.result){
            const a=r.result;
            return '<b class="'+(a.change>0?'ka-win':a.change<0?'ka-loss':'')+'">'+a.text+' · '+net(a.change)+'</b><small>Sázka '+fmt(r.stake)+' · vyplaceno '+fmt(a.returned)+(a.limit?' · limit peněz':'')+'</small>';
        }
        if(r?.point)return 'Padlo '+(r.dice[0]+r.dice[1])+'. '+(r.choice==='pass'?'Hoď '+r.point+' dřív než 7.':'Hoď 7 dřív než '+r.point+'.');
        if(r?.cards)return r.stake>getCasinoTokens()?'Shoda karet. Na přisazení nemáš dost peněz. Můžeš si vzít zpět '+fmt(Math.floor(r.stake/2))+'.':
            'Shoda karet. Přisaď stejnou částku, nebo si vezmi zpět '+fmt(Math.floor(r.stake/2))+'.';
        if(r?.player)return 'Máš '+getScore(r.player)+' bodů. Další karta, nebo stačí?';
        return {blackjack:'Poraž dealera a nepřekroč 21 bodů.',war:'Vyšší karta bere. Eso je nejvyšší.',slots:'Vyhrávají tři stejné symboly.',wheel:'Šipka ukáže násobek sázky.',
            highlow:'Tipni si součet dvou kostek.',keno:'Vyber 1 až 10 čísel. Losuje se 10 ze 40.',
            craps:v.side==='pass'?'Na první hod vyhrává 7 nebo 11.':'Na první hod vyhrává 2 nebo 3. Při 12 se sázka vrací.'}[v.game];
    }
    function keno(v,r){
        return '<div class="ka-keno">'+Array.from({length:40},(_,i)=>{
            const n=i+1,sel=v.picks.includes(n),j=r?.draw?.indexOf(n)??-1;
            return '<button type="button" data-act="pick-'+n+'" aria-pressed="'+sel+'" class="'+(j>=0?sel?'ka-hit':'ka-drawn':'')+'"'+
                (v.busy||!sel&&v.picks.length>=10?' disabled':'')+' style="--idx:'+j+'">'+n+'</button>';
        }).join('')+'</div><div class="ka-picks"><span>'+(r?.draw?'Zlatá · los | zelená · zásah':'Vybráno '+v.picks.length+' z 10')+'</span>'+
            '<button type="button" data-act="pick-0">Vymazat</button></div>';
    }
    function payoutTable(id,v){
        const info={blackjack:'Výhra vrací 2× sázku. Eso a karta za deset hned při rozdání vrací 2,5×. Při remíze se sázka vrací. Dealer dobírá do 17 bodů. Zdvojnásobení přidá jedinou kartu.',
            war:'Výhra vrací dvojnásobek. Při shodě můžeš vrátit polovinu sázky nebo vsadit stejnou částku navíc. V druhém kole vyhráváš i při shodě a dostaneš trojnásobek původní sázky.',
            highlow:'Dvě šestistěnné kostky. Součet 2 až 6 nebo 8 až 12 vrací při správném tipu 2× sázku. Přesná sedmička vrací 5×.',
            craps:'Na bod vyhráváš prvním hodem 7 nebo 11, prohráváš při 2, 3 nebo 12. Proti bodu je to obráceně, při 12 se sázka vrací. Jiné číslo určí bod. Pak rozhodne, jestli padne dřív bod, nebo 7. Výhra vrací 2×.',
            wheel:'Všech 12 polí má stejnou šanci. Sedm polí je bez výplaty. Zbývající vrací 1,3×, 1,5×, 1,8×, 2× nebo 2,5× sázku.',
            slots:'Vyhrává jen trojice. Každý symbol má stejnou šanci.',
            keno:'Vyber čísla a spusť losování. Každé číslo může padnout jen jednou. Tabulka se mění podle počtu tipů.'};
        let table='';
        if(id==='slots')table=symbols.map(([img,n,m],i)=>'<div>'+art(i)+' '+n+'<b>'+m+'×</b></div>').join('');
        if(id==='keno'){
            const count=v.picks.length||1;
            table='<strong>Počet tipů · '+count+'</strong>'+Object.entries(KENO_PAYOUTS[count]).map(([a,m])=>'<div>Trefy · '+a+'<b>'+fmt(m)+'×</b></div>').join('');
        }
        return '<section class="ka-rules"><h4>Jak hrát</h4><p>'+info[id]+'</p>'+table+
            '<p>Výplata zahrnuje sázku a zaokrouhluje se dolů na celé peníze. Bilance ukazuje čistý zisk nebo ztrátu.</p></section>';
    }
    function render(){
        const v=view,id=v.game,[label,,bets]=games[id],r=v.last,locked=!!pending();
        const cashLeft=getCasinoTokens(),stake=locked?r.stake:v.bet,short=cashLeft<stake;
        if(v.rules)return shell(label,payoutTable(id,v),plate('rules','Zpět ke hře','back'));
        const board=()=>{
            switch(id){
                case 'slots':return '<div class="ka-machine">'+(r?.reels||[1,4,5]).map(i=>'<div>'+art(i)+'</div>').join('')+'</div>';
                case 'wheel':return wheel(r?.slice);
                case 'blackjack':case 'war':return hands(r,id==='blackjack');
                case 'craps':case 'highlow':return '<div class="ka-dice">'+dice(r?.dice||[3,4])+'</div>';
                case 'keno':return keno(v,r);
            }
        };
        const toggle=(a,b,t)=>'<button type="button" data-act="'+a+'" aria-pressed="'+b+'"'+(v.busy?' disabled':'')+'>'+t+'</button>';
        const prompt=locked?'Vsazeno '+fmt(stake)+' · kolo je uložené':'Sázka';
        let html='<div class="ka-caption"><span>'+prompt+'</span>'+
            (locked?'':'<button type="button" data-act="rules">Pravidla a výplaty</button>')+'</div>';
        if(!locked)html+=amountField('Vlastní sázka',v.draft??stake,v.busy)+'<div class="ka-bets">'+bets.map((a,i)=>toggle('bet-'+a,a===stake,_casChip(i)+a)).join('')+'</div>';
        if(id==='craps'&&!locked)html+='<div class="ka-bets">'+toggle('side-pass',v.side==='pass','Na bod')+toggle('side-dont',v.side!=='pass','Proti bodu')+'</div>';
        html+='<div class="ka-felt'+(v.busy?' ka-busy':'')+'">'+board()+'</div><div role="status" class="ka-result">'+tips(v,r)+'</div>';
        let buttons='';
        const playBtn=(a,t,k='ok',disabled=false)=>plate('play-'+a,t,k,v.busy||disabled||!locked&&short);
        if(locked){
            if(id==='blackjack'){
                buttons=playBtn('hit','Kartu')+playBtn('stand','Stačí','back');
                if(r.player.length===2)buttons+=playBtn('double','2× · +'+fmt(stake),'sell',short);
            }else if(id==='war')buttons=playBtn('match','Přisadit '+fmt(stake),'ok',short)+playBtn('surrender','Vzít '+fmt(Math.floor(stake/2)),'back');
            else buttons=playBtn('roll','Hodit znovu · bez sázky');
        }else if(id==='highlow')buttons=playBtn('low','2–6 · 2×','back')+playBtn('seven','7 · 5×','sell')+playBtn('high','8–12 · 2×');
        else buttons=playBtn('start',verbs[id]+' za '+fmt(v.bet),'ok',id==='keno'&&!v.picks.length);
        shell(label,html,buttons);
        if(!locked&&!v.busy)bindAmount(1,getCasinoTokens,(...args)=>setBet(v,...args));
    }
    function buyin(money){
        view={game:'buyin'};
        const options=[50,100,200,500,1000,2000].filter(n=>n<=money);
        shell('Poker','<div class="ka-poker"><strong>Texas Hold’em</strong><span>Proti dealerovi</span></div>'+
            '<div class="ka-caption">Kolik vezmeš ke stolu?</div>'+amountField('Vlastní vklad',Math.min(500,money))+
            '<p class="ka-muted">Vlož alespoň 50. Za každou minci dostaneš jeden žeton. Při odchodu se ti zbylé žetony vrátí v penězích.</p>'+
            '<div class="ka-caption">Rychlý vstup</div><div class="ka-in">'+options.map(n=>plate('buy-'+n,fmt(n),'back')).join('')+'</div>'+
            '<p class="ka-muted">Povinné sázky jsou 10 a 20. Při výhře po odkrytí karet nebo s bankem nad 60 si kasino vezme 5 % z banku, nejvýš 20.</p>',
            plate('home','Zpět','back')+plate('buy-custom','Ke stolu'));
        bindAmount(50,getMoney,(n,valid)=>{
            const b=byId('ka-page').querySelector('[data-act=buy-custom]');
            b.disabled=!valid;
            b.textContent='Ke stolu'+(valid?' za '+fmt(n):'');
        });
    }
    function poker(s){
        view={game:'poker'};
        const my=s.toAct==='player',over=s.handOver;
        const toCall=Math.max(0,s.dealerStreet-s.playerStreet),room=s.playerStack-toCall;
        const canRaise=my&&!over&&room>0&&s.dealerStack>0&&s.raises<s.raiseCap;
        const min=Math.min(room,_soloStreetBet());
        const actions=over?(s.playerStack?plate('next','Další hra'):'')+plate('leave','Odejít · '+fmt(s.playerStack),'back'):
            !my?'<span>Dealer je na tahu…</span>':
            (toCall?plate('soloact-fold','Složit','danger'):'')+
            plate('soloact-call',toCall?'Dorovnat '+Math.min(toCall,s.playerStack):'Počkat','back')+
            (canRaise?plate('soloact-raise','Vsadit'):'');
        const phase={preflop:'Rozdáno',flop:'Flop',turn:'Turn',river:'River'}[s.phase];
        const player=(who,name,cards,show)=>'<div class="ka-seat"><div><strong>'+name+(s.button===who?' · D':'')+'</strong><br>'+fmt(s[who+'Stack'])+
            ' žetonů</div><div>'+cards.map(c=>card(show?c:null,47)).join('')+'</div><small>'+(over?'':'Vsazeno<br>'+s[who+'Street'])+'</small></div>';
        const plain=t=>esc(t.replace(/[💰🎉🤝]/gu,'').replace(/\s+\)/g,')'));
        const board='<div class="ka-felt ka-hold">'+player('dealer','Dealer',s.dealerCards,s.showDealer)+
            '<div class="ka-river"><strong>'+(over?'Rozhodnuto':phase+' · bank '+s.pot)+'</strong><div>'+
            Array.from({length:5},(_,i)=>s.community[i]?card(s.community[i],43):'<i></i>').join('')+'</div></div>'+
            player('player','Ty',s.playerCards,true)+'</div>';
        shell('Poker',board+'<div role="status" class="ka-result">'+(over?plain(s.message):my?'Jsi na tahu'+(toCall?' · doplať '+Math.min(s.playerStack,toCall):' · můžeš počkat'):'Hraje dealer')+
            '</div>'+(canRaise?amountField(toCall?'Zvýšit o':'Vlastní sázka',min):'')+
            '<details class="ka-log"><summary>Průběh hry · '+s.handNo+'</summary>'+s.log.map(t=>'<div>'+plain(t)+'</div>').join('')+'</details>',actions);
        if(canRaise)bindAmount(min,()=>room,(n,valid)=>{
            const b=byId('ka-page').querySelector('[data-act=soloact-raise]');
            b.disabled=!valid;
            b.textContent=(toCall?'Zvýšit':'Vsadit')+(valid?(toCall?' o ':' ')+fmt(n):'');
            if(valid&&toCall)return 'Včetně dorovnání zaplatíš '+fmt(n+toCall)+' žetonů.';
        });
    }
    // Firebase a časovač tahu běží dál ve hře. Tady se jen zobrazuje stav stolu.
    function liveTable(t,players,me,hole,admin,timer){
        const myName=getPlayerName(),turn=t.currentTurn===myName&&me?.status==='active';
        const rivals=players.filter(p=>p.name!==myName);
        const sb=t.smallBlind||10,bb=t.bigBlind||20,bet=t.currentBet||0,pot=t.pot||0;
        const dealer=players[t.dealerPos]?.name;
        const handlers={
            close:pokerMinimize,mini:pokerMinimize,
            leave:()=>{if(confirm('Opustit stůl? Zbývající žetony se ti vrátí. V rozehrané hře složíš karty.'))leavePokerTable();}
        };
        function seat(p,mine=false){
            const folded=p.status==='folded',up=p.name===t.currentTurn;
            let hand=mine&&!p.isBot?hole:null;
            if(!hand&&t.state==='showdown'&&!folded)hand=t.showdownCards?.[p.name];
            const cards=hand||(!folded&&p.hasCards?[null,null]:[]);
            const name=mine?'Ty':p.isBot?'Dealer':esc(p.name);
            const status=folded?'Složil':p.status==='allin'?'All-in':p.currentBet?'Sázka '+fmt(p.currentBet):up?'Na tahu':'';
            let kick='';
            if(admin&&!mine){
                const a='kick-'+rivals.indexOf(p);
                handlers[a]=()=>adminKickPokerPlayer(p.name);
                kick='<button type="button" class="ka-kick" data-act="'+a+'">Odebrat</button>';
            }
            return '<div class="ka-player'+(mine?' ka-mine':'')+(up?' ka-turn':'')+(folded?' ka-folded':'')+'">'+
                '<div><strong>'+(p.name===dealer?'D · ':'')+name+'</strong><span>'+fmt(p.chips||0)+' ž.</span></div>'+
                '<div>'+cards.map(c=>card(c,mine?47:rivals.length>2?31:39)).join('')+'</div><small>'+status+'</small>'+kick+'</div>';
        }
        const cards=Array.from({length:5},(_,i)=>t.communityCards?.[i]?card(t.communityCards[i]):'<i></i>').join('');
        const phase={preflop:'Rozdáno',flop:'Flop',turn:'Turn',river:'River',showdown:'Výsledek'}[t.phase]||'Stůl';
        const outcome=t.state==='showdown'&&t.lastWinner?
            '<div class="ka-win">'+esc(t.lastWinner)+' · výhra '+fmt(t.lastWinAmount||0)+' '+esc(t.lastWinHand||'')+'</div>':'';
        const board='<div class="ka-felt ka-live" style="--cloth:url('+POKER_TABLE_BG+')">'+
            '<div class="ka-rivals">'+rivals.map(p=>seat(p)).join('')+'</div>'+
            '<div class="ka-river"><strong>'+phase+' · bank '+fmt(pot)+'</strong><div>'+cards+'</div></div>'+
            (me?seat(me,true):'')+'</div>';
        let actions='',status='',main='';
        const chips=me?.chips||0,amount=Math.max(0,bet-(me?.currentBet||0)),limit=chips+(me?.currentBet||0);
        if(me&&!chips&&['waiting','showdown'].includes(t.state)){
            const add=t.minBuyIn||0;
            status='Došly ti žetony. Máš '+fmt(getMoney())+' herních peněz.';
            handlers.rebuy=()=>pokerRebuy(add);
            if(add)actions=plate('rebuy','Dokoupit za '+fmt(add),'ok',getMoney()<add);
        }else if(t.state==='waiting'){
            const active=players.filter(p=>p.chips>0);
            status='Čekáš na dalšího hráče.';
            if(active.length>=2){
                status='Za chvíli se rozdají karty.';
                const leader=t.players?.[t.createdBy]?.chips>0?t.createdBy:active[0].name;
                handlers.deal=()=>startPokerHand(t.id);
                if(leader===myName)actions+=plate('deal','Rozdat hned');
            }
            const top=Math.max(0,Math.min((t.maxBuyIn||0)-chips,getMoney()));
            if(me&&top){
                handlers.top=()=>pokerRebuy(top);
                actions+=plate('top','Dokoupit za '+fmt(top),'back');
            }
        }else if(turn&&t.state==='playing'){
            const pay=Math.min(chips,amount),min=bet+(t.lastRaiseSize||bb);
            handlers.fold=()=>pokerAction('fold');
            handlers.call=()=>pokerAction(amount?'call':'check');
            handlers.all=()=>pokerAction('allin');
            main=plate('fold','Složit','danger')+
                plate('call',amount?(pay===chips?'All-in ':'Dorovnat ')+fmt(pay):'Počkat','ok',!!amount&&!pay)+
                (chips>amount?plate('all','All-in','sell'):'');
            status='Tvůj tah · '+(amount?'doplať '+fmt(pay):'můžeš počkat')+timer;
            if(chips>amount&&limit>=min){
                const sizes=[2*bb,3*bb,bet+Math.floor(pot/2),bet+pot];
                actions='<div class="ka-raises">'+['2× BB','3× BB','½ banku','Bank'].map((label,i)=>{
                    handlers['amt-'+i]=()=>{byId('pokerRaiseInput').value=Math.min(limit,Math.max(min,sizes[i]));};
                    return '<button type="button" data-act="amt-'+i+'">'+label+'</button>';
                }).join('')+'</div><div class="ka-more"><input aria-label="Celková sázka" type="number" inputmode="numeric" id="pokerRaiseInput" min="'+min+'" max="'+limit+'" value="'+min+'">'+plate('raise','Zvýšit sázku','sell')+'</div>';
                handlers.raise=()=>{
                    const n=byId('pokerRaiseInput').valueAsNumber;
                    if(!Number.isSafeInteger(n)||n<min||n>limit)return notifyWarning('Celková sázka','Zadej '+fmt(min)+' až '+fmt(limit)+'.');
                    pokerAction('raise',n);
                };
            }
        }else if(me?.status==='folded')status='Složil jsi. Čekáš na konec kola.';
        else if(me?.status==='allin')status='All-in · čekáš na výsledek';
        else if(t.currentTurn)status='Na tahu · '+esc(t.currentTurn);
        const detail=t.lastAction&&!outcome?'<p class="ka-muted">'+esc(String(t.lastAction).replace(/[🂠✓💰💥]/gu,''))+'</p>':'';
        const nav=plate('mini','Minimalizovat','back')+plate('leave','Odejít','danger');
        view={game:'live',handlers};
        shell('Poker · '+fmt(sb)+'/'+fmt(bb),board+'<div role="status" class="ka-status">'+outcome+status+'</div>'+
            '<div class="ka-options">'+actions+'</div>'+detail+(main?'<div class="ka-more">'+nav+'</div>':''),main||nav);
    }
    function lobby(info){
        const handlers={home,close:closeModal,solo:startSoloPoker,refresh:showPokerLobby,bot:showBotPokerPicker,
            ranking:showPokerLeaderboard,admin:toggleAdminPokerLock};
        let html='<div class="ka-poker"><strong>Texas Hold’em</strong><span>Online</span></div>';
        if(info.message){
            html+='<p class="ka-status">'+esc(info.message)+'</p>';
            if(info.solo)html+='<div class="ka-more">'+plate('solo','Hrát proti dealerovi')+'</div>';
        }else{
            const {tables,pokerLocked,lockedBy,lockReason,isAdm,remainingLimit}=info;
            const locked=pokerLocked&&!isAdm;
            if(pokerLocked)html+='<p class="ka-loss">Nové hry uzamkl '+esc(lockedBy)+' '+esc(lockReason)+'</p>';
            if(remainingLimit<getMoney()&&!isAdm)html+='<p>Dnes můžeš vložit ještě '+fmt(Math.max(0,remainingLimit))+'.</p>';
            html+='<div class="ka-caption">Stoly</div>';
            if(!tables.length)html+='<p class="ka-muted">Zatím tu nikdo nehraje. Můžeš založit stůl.</p>';
            html+=tables.map((t,i)=>{
                const count=Object.keys(t.players||{}).length,full=count>=t.maxPlayers;
                const label=POKER_CONFIG.blindLevels.find(l=>l.id===t.blindLevel)?.name||'Poker';
                const here=t.id===_currentPokerTable;
                handlers['join-'+i]=()=>here?openPokerTable(t.id):showPokerJoinDialog(t.id);
                const state=here?'Zpět ke stolu':full?'Plno':t.state==='playing'?'Hraje se':t.state==='showdown'?'Výsledky':'Čeká se';
                return '<button class="ka-row" data-act="join-'+i+'" '+(!here&&(locked||full)?'disabled':'')+'><span>'+label+' · '+count+'/'+fmt(t.maxPlayers||6)+'<small>Povinné sázky '+fmt(t.smallBlind||0)+' / '+fmt(t.bigBlind||0)+'</small></span><b>'+state+'</b></button>';
            }).join('');
            html+='<div class="ka-caption">Založit stůl</div>'+POKER_CONFIG.blindLevels.map(l=>{
                const max=isAdm?getMoney():Math.min(getMoney(),Math.max(0,remainingLimit));
                handlers['create-'+l.id]=()=>entry(l.sb,l.bb,l.minBuyIn,max,showPokerLobby,n=>createPokerTable(l.id,n));
                return '<button class="ka-row" data-act="create-'+l.id+'" '+(locked||max<l.minBuyIn?'disabled':'')+'><span>'+l.name+'<small>Povinné sázky '+l.sb+' / '+l.bb+'</small></span><b>Od '+fmt(l.minBuyIn)+'</b></button>';
            }).join('')+'<div class="ka-more">'+plate('bot','Stůl s dealerem','ok',locked)+plate('ranking','Žebříček','back')+'</div>'+
                '<p class="ka-muted">Ke stolu s dealerem se můžou přidat i další hráči.</p>';
            if(isAdm)html+='<div class="ka-more">'+plate('admin',pokerLocked?'Odemknout':'Zamknout','danger')+'</div>';
        }
        view={game:'lobby',handlers};
        shell('Poker',html,plate('home','Zpět do kasina','back')+(!info.message?plate('refresh','Obnovit'):''));
    }
    function botPicker(){
        const handlers={home:showPokerLobby,close:closeModal};
        const levels=POKER_CONFIG.blindLevels.map(l=>{
            handlers[l.id]=()=>showBotTableBuyInChooser(l.id);
            return '<button type="button" class="ka-row" data-act="'+l.id+'" '+(getMoney()<l.minBuyIn?'disabled':'')+'><span>'+l.name+'<small>Povinné sázky '+l.sb+' / '+l.bb+'</small></span><b>Od '+fmt(l.minBuyIn)+'</b></button>';
        }).join('');
        view={game:'botPicker',handlers};
        shell('Online poker','<div class="ka-poker"><strong>Stůl s dealerem</strong><span>Další hráči se můžou přidat.</span></div><div class="ka-caption">Vyber sázky</div>'+levels,plate('home','Zpět ke stolům','back'));
    }
    function entry(sb,bb,min,max,back,join){
        const mid=Math.min(max,Math.max(min,bb*50));
        const values=[...new Set([min,mid,max])];
        const handlers={home:back,close:closeModal,enter:async()=>{
            const n=byId('ka-amount').valueAsNumber,button=byId('ka-page').querySelector('[data-act=enter]');
            if(!Number.isSafeInteger(n)||n<min||n>max)return notifyWarning('Výše vkladu','Zadej '+fmt(min)+' až '+fmt(max)+'.');
            button.disabled=true;
            try { await join(n); } finally { button.disabled=false; }
        }};
        const picks=values.map((n,i)=>{
            handlers['value-'+i]=()=>{byId('ka-amount').value=n;};
            return '<button data-act="value-'+i+'">'+fmt(n)+'</button>';
        }).join('');
        const form='<label class="ka-caption" for="ka-amount">Vklad ke stolu</label>'+
            '<input id="ka-amount" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" value="'+mid+'">'+
            '<div class="ka-raises">'+picks+'</div><p class="ka-muted">Za každou minci dostaneš jeden žeton. Při odchodu se ti zbylé žetony vrátí v herních penězích.</p>';
        view={game:'entry',handlers};
        shell('Online poker','<div class="ka-poker"><strong>Texas Hold’em</strong><span>Povinné sázky '+fmt(sb)+' / '+fmt(bb)+'</span></div>'+
            (max>=min?form:'<p class="ka-status">Potřebuješ nejméně '+fmt(min)+'. Teď můžeš vložit '+fmt(max)+'.</p>'),
            plate('home','Zpět','back')+plate('enter','Ke stolu','ok',max<min));
    }
    return {home,open,poker,buyin,liveTable,lobby,botPicker,entry};
})();
