/* Vztahy a skutečný čas. Vše patří postavě v uložené hře, žádné sdílené časovače. */
window.PPVztahy = (() => {
    'use strict';
    const HOUR = 3600000, DAY = 24 * HOUR;
    const clamp = (x, lo=0, hi=100) => Math.min(hi, Math.max(lo,x));
    const find = id => FRIENDLY_NPCS.find(n=>n.id===id);
    const name = id => find(id)?.name || '';
    const place = id => WORLD_LOCATIONS.find(l=>l.id===id)?.name || id;
    const stamp = time => new Date(time).toLocaleString(window.PP_LANG==='en'?'en-GB':'cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
    function day(time=Date.now()) {
        const d=new Date(time);
        return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())/DAY;
    }
    const sign = x => (x>0?'+':'')+x;
    const rel = id => state.npcRelations?.[id] || {};
    const life = id => rel(id).life || {};
    const trust = id => clamp(Number(rel(id).trust)||0);
    const karma = () => Number(state.karma?.general ?? state.karma)||0;
    function write(id) {
        state.npcRelations ||= {};
        const r = state.npcRelations[id] ||= {trust:0,gifts:0,quests:0};
        return r.life ||= {};
    }
    function stats(id) {
        const l=life(id);
        return {trust:trust(id),respect:l.respect??0,like:l.like??0,fear:l.fear??0,karma:karma()};
    }
    function remember(id,text) {
        const l=write(id);
        l.notes=[{time:Date.now(),text},...(l.notes||[])].slice(0,12);
    }
    function touch(id) {
        const l=write(id);
        const r=rel(id);
        if(!r.lastVisit || Date.now()-r.lastVisit>=30*60000) trackNpcVisit(id);
        l.metAt ||= Date.now();
        if(l.lastDay!==day()) {
            l.lastDay=day();
            remember(id,'Setkání · '+place(state.world.currentLocation));
        }
    }
    const badLink = label => /rival|nepřítel|nenávist|napětí/.test(label);
    // Jediný krok po síti. Zpráva může předběhnout první osobní setkání.
    function spread(id,reason,points) {
        for(const [to,label] of Object.entries(find(id).relationships||{})) {
            if (!find(to)) continue;
            const delta = points>0 && badLink(label) ? -1 : points;
            const l=write(to);
            l.like=clamp((l.like||0)+delta,-100,100);
            l.news={from:id, reason, delta, time:Date.now()};
            remember(to,'Zpráva od známých · '+name(id)+' · '+reason+' · sympatie '+sign(delta));
        }
    }
    const labels={trust:'Důvěra',respect:'Respekt',like:'Sympatie',fear:'Strach',karma:'Pověst'};
    function react(id,reason,changes={},news=0) {
        const l=write(id), before=stats(id), r=rel(id);
        for(const [key,amount] of Object.entries(changes)) {
            if(key==='karma') addGeneralKarma(amount);
            else if(key==='trust') {
                const old=Number(r.trust)||0;
                // Některé starší úkoly dovolovaly důvěru nad 100.
                r.trust=amount<0?Math.max(0,old+amount):Math.max(old,clamp(old+amount));
            } else l[key]=clamp(before[key]+amount,key==='like'?-100:0,100);
        }
        const after=stats(id);
        const delta=Object.keys(labels).filter(k=>after[k]!==before[k]).map(k=>labels[k]+' '+sign(after[k]-before[k]));
        remember(id,[reason,...delta].join(' · '));
        if(news) spread(id,reason,news);
        return delta;
    }
    const items={food:'Jídlo',water:'Voda',herbs:'Byliny',metal:'Kov',money:'Peníze',scrap:'Šrot',cloth:'Látka',
        leather:'Kůže',wood:'Dřevo',electronics:'Elektronika',chemicals:'Chemikálie',glass:'Sklo',unique_artifact:'Prastarý artefakt'};
    const giftName = key => ({water:'vodu',cloth:'látku'}[key]||items[key].toLowerCase());
    const quantity = key => ({money:25, food:2,water:2,herbs:3,metal:5,scrap:4,cloth:3})[key]||1;
    const describe = (key,n=quantity(key)) => items[key]+' × '+n;
    // Přirozený tvar pro předání zásob. Čísla mají jediný zdroj i pro tipy.
    const supplies = key => quantity(key)+' '+({
        food:'porce jídla',water:'lahve vody',herbs:'svazky bylin',metal:'kusů kovu',cloth:'kusy látky',
        scrap:'kusy šrotu',money:'peněz'
    }[key]||items[key]);
    const isPack = key => key==='food'||key==='water';
    function count(key) {
        if(key==='money') return state.money||0;
        const stock=state.resources?.[key]||0;
        return isPack(key)?stock+(state.inv||[]).reduce((n,i)=>n+(i.id===key?(i.count??1):0),0):stock;
    }
    function take(key,n) {
        if(!(n>0) || count(key)<n) return false;
        if(key==='money') return removeMoney(n);
        if(isPack(key)) {
            for(let i=state.inv.length-1;i>=0 && n;i--) {
                const it=state.inv[i];
                if(it.id!==key) continue;
                const used=Math.min(n,it.count??1);
                it.count=(it.count??1)-used;
                if(!it.count) state.inv.splice(i,1);
                n-=used;
            }
            updateCarryWeight();
        }
        if(n) state.resources[key]-=n;
        return true;
    }
    function gift(id,key,base) {
        const s=PPOsudy[id], kind=key.startsWith('money_')?'money':key;
        if(kind==='unique_artifact') return {bonus:base,mood:6};
        if(kind===s.avoid) return {bonus:Math.floor(base/4),mood:-3};
        if(kind===s.need||find(id).gifts?.includes(kind)) return {bonus:Math.ceil(base*1.25),mood:4};
        return {bonus:base,mood:1};
    }
    function gave(id,key,amount) {
        const l=write(id), kind=key.startsWith('money_')?'money':key;
        touch(id);
        const {mood}=gift(id,key,0);
        const reason='Dar · '+describe(kind,amount);
        // Po prvním dárku téhož dne už sympatie v okolí nerostou.
        react(id,reason,{like:mood},l.giftDay===day()?0:Math.sign(mood));
        l.giftDay=day();
        l.lastGift={kind,mood};
    }
    function caught(id) {
        touch(id);
        write(id).offense='Krádež';
        react(id,'Přistižení při krádeži',{like:-12,respect:-6,fear:6,karma:-3},-3);
    }
    function visit(id) {
        const v=life(id).visit;
        return v?.until>Date.now()?v:null;
    }
    function activeQuest(id) {
        if(id==='fortune_rosa' && ['invited','turned'].includes(life(id).pubCard)) return true;
        if(state.npcQuests?.[id]?.id || Object.values(state.npcQuests||{}).some(q=>q?.id && q.deliverTarget===id)) return true;
        if(typeof STORY_ARCS!=='undefined' && typeof storyArcCurrentStep==='function')
            return Object.keys(STORY_ARCS).some(key=>state.storyArcs?.[key]?.status==='active' && storyArcCurrentStep(key)?.npc===id);
        return false;
    }
    function schedule(n) {
        const id=n.id, l=life(id), now=Date.now(), h=new Date(now).getHours(), today=day(now);
        const home={location:n.location,type:'home'}, guest=visit(id);
        if(!l.metAt) return home;
        if(guest) return now<guest.arrive ? {location:guest.from||n.location,type:'leaving',until:guest.arrive} :
            {location:'shelter',type:'guest',until:guest.until};
        if(day(l.metAt)===today || activeQuest(id)) return home;
        if(l.pauseRouteUntil>now) return l.pausedRoute;
        if(l.promise || l.loan || l.deal || l.dismissed===today || l.eventDay===today) return home;
        const i=Object.keys(PPOsudy).indexOf(id), slot=(today+i*7)%17;
        const other=find(PPOsudy[id].to);
        if(slot===0) return {...home,type:'sick'};
        if(slot===1) return {...home,type:'fight',other:other.id};
        if(slot===2 && state.world?.visitedLocations?.includes(other.location) && !n.rival && id!=='fortune_rosa')
            return {location:other.location,type:'move',until:new Date().setHours(24,0,0,0)};
        if(n.rival||id==='fortune_rosa'||id==='sajko') return home;
        if((today+i)%5===0 && h>=19 && h<22 && id!=='kid_peta' && state.world?.visitedLocations?.includes('bucovice'))
            return {location:'bucovice',type:'pub',until:new Date().setHours(22,0,0,0)};
        if((today+i)%4===0 && h>=14 && h<16 && state.world?.visitedLocations?.includes(other.location))
            return {location:other.location,type:'trip',until:new Date().setHours(16,0,0,0)};
        if((today+i)%13===0 && trust(id)>=50 && l.like>=5 && h>=9 && h<15)
            return {location:'shelter',type:'guest',until:new Date().setHours(15,0,0,0)};
        return home;
    }
    const spot=n=>schedule(n).location;
    const here=n=>!!n && !state.world?.traveling && state.world?.currentLocation===spot(n);
    const atHome=n=>here(n) && state.world.currentLocation===n.location;
    function asleep(n) {
        const h=new Date().getHours();
        const [bed,wake]=({old_merchant:[22,6],blacksmith_ivan:[19,7],tailor_lidka:[20,7],
            collector_ota:[22,8],tech_mila:[21,7],smuggler_radek:[5,12],
            fortune_rosa:[2,8],kory:[2,7],commander_cerny:[2,6]})[n.id]||[23,6];
        const sleeping=bed>wake ? h>=bed||h<wake : h>=bed&&h<wake;
        if(!sleeping || life(n.id).awakeUntil>Date.now() || schedule(n).type==='pub') return 0;
        return typeof isAdmin==='function' && isAdmin()?0:wake;
    }
    function hasBusiness() {
        return Object.values(state.npcRelations||{}).some(r=>{
            const l=r?.life;
            return l && (l.tip || l.loan || l.deal || l.promise || l.visit || l.letter==='reply' || l.letter==='pending');
        });
    }
    function activity(n) {
        const s=schedule(n);
        const until=s.until?' do '+stamp(s.until):'';
        const wake=asleep(n);
        if(wake) return 'Spí do '+wake+':00'+(s.type==='guest'?' · v osadě':'');
        switch(s.type) {
            case 'sick': return 'Horečka · potřebuje byliny';
            case 'fight': return 'Spor o zásoby · '+name(s.other);
            case 'move': return 'Nocuje u známých'+until;
            case 'pub': return 'V hospodě U Starého Bunkru'+until;
            case 'trip': return 'Na cestě za známými'+until;
            case 'guest': return 'Na návštěvě ve tvé osadě'+until;
            case 'leaving': return 'Chystá se do osady · příchod '+stamp(s.until);
            default: return getNpcScheduleInfo(n.id);
        }
    }
    function contacts() {
        return FRIENDLY_NPCS.filter(n=>!!life(n.id).metAt || rel(n.id).visitCount>0 || rel(n.id).trust>0);
    }
    function incoming(id) {
        return FRIENDLY_NPCS.filter(n=>PPOsudy[n.id].to===id && life(n.id).letter==='pending');
    }
    function tasks(id) {
        const l=life(id), s=PPOsudy[id], v=visit(id), a=[];
        if(l.pubCard&&l.pubCard!=='done') a.push(l.pubCard==='turned'?'Vrátit kartu · Hospoda':'Otočit kartu · Hospoda');
        if(l.promise) a.push(l.promise.late?'Nesplněný slib':('Slib do '+stamp(l.promise.due)));
        if(l.loan) a.push('Dluh '+l.loan.amount+(l.loan.late?' po splatnosti':' do '+stamp(l.loan.due)));
        if(l.deal) a.push(l.deal.due<=Date.now()?'Vyzvedni podíl':'Podíl od '+stamp(l.deal.due));
        if(l.letter==='pending') a.push('Vzkaz · '+name(s.to)+' · '+place(spot(find(s.to))));
        if(l.letter==='reply') a.push('Vyřiď odpověď');
        if(incoming(id).length) a.push('Předat vzkaz');
        if(v) a.push(v.arrive>Date.now()?'Příchod do osady '+stamp(v.arrive):'V osadě do '+stamp(v.until));
        if(escort()?.id===id) a.push('Doprovod na další cestu');
        return a;
    }
    function newsLine(news) {
        return 'Už se ke mně něco doneslo. '+name(news.from)+' — '+news.reason+'. '+(news.delta>0?'Tohle se počítá.':'Na tebe si dám pozor.');
    }
    function greeting(id,normal) {
        const l=life(id), s=PPOsudy[id], news=l.news;
        if(l.loan?.late) return 'Čekám na peníze. Dokud ten dluh nesrovnáme, žádný další obchod nebude.';
        if(l.promise?.late) return 'Termín je pryč. Ještě to můžeme napravit. Co neseš?';
        if(l.offense) return 'Pamatuju si, co se stalo. Nejdřív si to musíme vyříkat.';
        if(l.promise) return 'Platí ještě naše dohoda? Pořád potřebuju '+supplies(s.need)+'.';
        if(l.letter==='reply') return 'Tak co? Neseš mi odpověď?';
        if(news && news.time>(l.readAt||0)) return newsLine(news);
        if(l.lastGift && l.giftDay===day()) return l.lastGift.mood<0?'Příště radši nic než zase takový dárek.':'Za ten dárek ještě jednou díky.';
        if(l.letter==='pending') return 'Nezapomeň prosím na ten vzkaz. Čekám na odpověď.';
        if(l.letter==='closed' && l.last?.reason?.startsWith('Uzavřený příběh')) return 'Ještě jednou díky za odpověď. Dneska už mám o jednu starost míň.';
        if(l.done && !l.letter) return s.thanks;
        if(l.fear>=15) return 'Zůstanu tady u dveří. Řekni, co chceš, a běž.';
        if(l.respect>=25 && l.like>10) return 'Je dobře, že se na tebe dá spolehnout. Co potřebuješ dneska?';
        return normal;
    }
    function visitTalk(id,normal) {
        touch(id);
        const line=greeting(id,normal);
        if(life(id).news && line===newsLine(life(id).news)) write(id).readAt=Date.now();
        saveGame(true);
        return line;
    }
    function lessonBonus(skill) {
        return Math.min(3, FRIENDLY_NPCS.filter(n=>life(n.id).trained && PPOsudy[n.id].skill===skill).length);
    }
    const attributes={per:'Vnímání',int:'Inteligence',str:'Síla',agi:'Obratnost',end:'Výdrž'};
    function odds(id,key) {
        const a=stats(id);
        const attr=key==='skill'?PPOsudy[id].skill:key==='pressure'?'str':'per';
        const value=getEffectiveAttr(attr)+lessonBonus(attr);
        const base={skill:44,haggle:36,lie:25,pressure:26,mediate:38,info:46}[key];
        const affinity=(a.trust+a.respect+a.like-a.fear)/5;
        const social=key==='pressure'?(a.fear+a.respect-a.trust)/5:affinity;
        const exp=Math.min(14,(state.char?.level||1)+Math.floor((rel(id).visitCount||0)/3));
        return clamp(Math.round(base+(value-3)*4+exp+social+clamp(a.karma/3,-12,12)+(getNpcMood(id)-50)/6),10,95);
    }
    function escort() {
        const e=state.npcEscort;
        return e?.until>Date.now() && find(e.id) && e.from===state.world?.currentLocation?e:null;
    }
    function depart() {
        const e=escort();
        if(e) {
            state.world.npcGuide=e.id;
            remember(e.id,'Doprovod na cestě · čas kratší o 15 %');
        } else delete state.world.npcGuide;
        delete state.npcEscort;
    }
    function arrive() {
        const id=state.world.npcGuide;
        delete state.world.npcGuide;
        if(id && find(id)) {
            react(id,'Společná cesta · '+place(state.world.currentLocation),{like:2,respect:1});
            addLog(name(id)+' se loučí a vrací se domů.','');
        }
        for(const n of FRIENDLY_NPCS.filter(here)) {
            const l=life(n.id);
            if(l.called===day() || asleep(n) || (l.done && !tasks(n.id).length && schedule(n).type==='home')) continue;
            write(n.id).called=day();
            const text=tasks(n.id)[0] || (schedule(n).type==='home'?PPOsudy[n.id].start:activity(n));
            notifyInfo(n.name,text);
            addLog(n.name+' tě oslovuje. '+text,'');
            break;
        }
    }
    function settle() {
        let changed=false;
        for(const id of Object.keys(state.npcRelations||{})) {
            const l=life(id);
            if(!PPOsudy[id] || !find(id)) continue;
            for(const key of ['promise','loan']) {
                const due=l[key];
                if(!due || due.late || due.due>Date.now()) continue;
                due.late=true;
                const reason=key==='promise'?'Nesplněný slib':'Nesplacená půjčka';
                react(id,reason,{trust:-10,like:-6,respect:-5,karma:-3},-3);
                addLog(name(id)+' · '+reason+'. Domluv se na nápravě.','');
                changed=true;
            }
            if(l.visit && l.visit.until<=Date.now()) {
                remember(id,'Návrat z osady');
                delete l.visit;
                changed=true;
            } else if(l.visit && !l.visit.notified && l.visit.arrive<=Date.now()) {
                l.visit.notified=true;
                notifyInfo(name(id),'Čeká v osadě s nabídkou.');
                remember(id,'Příchod do osady');
                changed=true;
            }
            if(l.deal && !l.deal.ready && l.deal.due<=Date.now()) {
                l.deal.ready=true;
                notifyInfo(name(id),'Společný podnik skončil. Vyzvedni si podíl.');
                changed=true;
            }
        }
        if(changed) saveGame(true);
        return changed;
    }
    return {HOUR,DAY,clamp,find,name,place,stamp,day,sign,rel,life,trust,karma,write,stats,remember,touch,react,labels,
        items,giftName,quantity,supplies,describe,count,take,gift,gave,caught,visit,activeQuest,schedule,spot,here,atHome,asleep,hasBusiness,activity,contacts,incoming,
        tasks,greeting,visitTalk,lessonBonus,attributes,odds,escort,depart,arrive,settle};
})();
