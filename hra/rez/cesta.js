/* Plán cesty, náhled místa a odpočet na mapě. */
window.PPCesta = (() => {
    'use strict';
    const esc = value => escapeHtml(value);
    const find = id => WORLD_LOCATIONS.find(loc => loc.id === id);
    const known = id => id === state.world.currentLocation || state.world.visitedLocations?.includes(id) ||
        state.world.revealedLocations?.includes(id);
    const link = (a,b) => WORLD_PATHS.find(p => p.from===a && p.to===b || p.from===b && p.to===a);
    const decimal = n => Number(n).toLocaleString(window.PP_LANG==='en'?'en-GB':'cs-CZ',{maximumFractionDigits:2});
    const signed = n => (n>0?'+':n<0?'−':'')+decimal(Math.abs(n));
    const duration = n => n<60 ? n+' min' : Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');
    const pad = n => String(n).padStart(2,'0');
    function countdown(sec) {
        return (sec>=3600?Math.floor(sec/3600)+':'+pad(Math.floor(sec/60)%60):Math.floor(sec/60))+':'+pad(sec%60);
    }
    function arrival(end,now=Date.now()) {
        const d=new Date(end),today=new Date(now),tomorrow=new Date(now);
        tomorrow.setDate(today.getDate()+1);
        const day=d.toDateString()===today.toDateString()?'':d.toDateString()===tomorrow.toDateString()?(window.PP_LANG==='en'?'tomorrow ':'zítra '):
            d.getDate()+'. '+(d.getMonth()+1)+'. ';
        return day+pad(d.getHours())+':'+pad(d.getMinutes());
    }
    function refreshArrival() {
        const el=document.querySelector('#modalContent [data-ct-minutes]');
        if(!el) return;
        const text=arrival(Date.now()+Number(el.dataset.ctMinutes)*60000);
        if(el.textContent!==text) el.textContent=text;
    }

    // Stejné pořadí a zaokrouhlení při plánování i při odchodu.
    // Samostatné vlivy mění počet minut. Procenta tempa se nejdřív sčítají.
    function plan(path,id) {
        const base=Math.ceil(path.time*1.3);
        let minutes=base;
        const steps=[], pace=[];
        function apply(name,next,key) {
            const delta=next-minutes;
            if(delta) steps.push({name,delta,key});
            minutes=next;
        }
        const weather=getCurrentWeather();
        const speed=weather?.effect?.speedMod || 1;
        if(speed!==1) apply(weather.name,Math.ceil(minutes/speed),'weather');
        const disease=getDiseaseModifiers(), injury=getInjuryModifiers();
        const health=(disease.speedMod<1?disease.speedMod:1)*(injury.speedMod<1?injury.speedMod:1);
        if(health<1) apply('Zdravotní stav',Math.ceil(minutes/health),'health');
        if(state.equipped?.powerArmor) {
            const armor=getPowerArmorBonuses();
            if(armor.speed<1) apply('Těžká zbroj bez paliva',Math.ceil(minutes/armor.speed),'armor');
        }
        const skipTerrain=state.skillTree?.agility?.parkour>0 || state.skillTree?.exploration?.nomad>0 ||
            state.perks?.includes('parkour') || state.perks?.includes('nomad') ||
            state.companions?.some(c=>!c.isDead && c.skills?.some(s=>s==='parkour'||s?.id==='parkour')) ||
            getAllCompanionBonuses().ignoreTerrain;
        const zone=find(id)?.zone;
        const terrain=zone==='danger'?1.08:zone==='deadly'?1.12:1;
        if(!skipTerrain && terrain>1) apply('Těžký terén',Math.ceil(minutes*terrain),'terrain');

        let factor=1;
        function change(name,delta) {
            if(!delta) return;
            factor+=delta;
            pace.push({name,delta});
        }
        if(hasClassPassive('travelSpeedBonus')) change('Nomád',-getClassPassiveValue('travelSpeedBonus'));
        if(state.char?.classId==='tank') change('Tank · těžká výstroj',0.15);
        const agi=state.char?.attrs?.agi || 5;
        change('Obratnost ('+agi+')',-Math.max(0,agi-5)*0.02);
        // Průzkumník ze stromu schopností už je zahrnutý v getSkillTreeBonus.
        const tree=state.skillTree?.exploration;
        if(!tree?.pathfinder && state.skills?.pathfinder>0) change('Průzkumník',-state.skills.pathfinder*0.03);
        const fast=tree?.fast_travel || state.skillTree?.survival?.fast_travel || state.skills?.fast_travel;
        if(fast>0) change('Rychlý pochod',-fast*0.05);
        const training=getSkillTreeBonus('travelSpeed');
        if(training>0) change('Strom schopností',-training);
        if(state.inv?.some(i=>i.id==='compass'||i.bonus==='navigation')) change('Kompas',-0.015);
        const companion=getCompanionTravelSpeedBonus();
        if(companion>0) change('Společník',-companion);
        const boots=getArmorSpecialEffects().speedBonus;
        if(boots>0) change(state.equipped?.boots?.name||'Výstroj',-boots);
        if(state.secrets?.includes('jin_fast_routes')) change('Jinovy rychlé cesty',-0.05);
        if(state.secrets?.includes('jin_secret_shortcuts')) change('Jinovy tajné zkratky',-0.10);
        if(state.secretPathExpires>Date.now()) change('Péťovy zkratky',-0.15);
        const npc=getNPCBonuses();
        if(npc.travelSpeedBonus>0) change('Kartograf',-npc.travelSpeedBonus);
        const mutation=getMutationBonuses();
        if(mutation.travelSpeed>0) change('Rychlý metabolismus',-mutation.travelSpeed);
        if(mutation.speed<0) change('Železné kosti',-mutation.speed);
        const investment=getInvestmentBonuses(), priority=getPriorityBonuses();
        change('Opravené cesty',-investment.travelSpeedBonus);
        change('Priorita průzkumu',-priority.travelSpeedAll);
        const limited=factor<0.1;
        factor=Math.max(0.1,factor);
        if(factor!==1) apply('Tempo chůze',Math.max(1,Math.ceil(minutes*factor)),'pace');
        const enc=getEncumbrancePenalty();
        if(enc.active) apply('Přetížení',Math.ceil(minutes*enc.travelPenalty),'weight');
        const check=cachedPoliticalEffects?.decision_travelSlowdown;
        if(check?.until>Date.now()) apply('Kontroly na cestách',Math.ceil(minutes*(1+(check.value||0.30))),'check');
        const guide=PPVztahy.escort();
        if(guide) apply('Doprovod · '+PPVztahy.name(guide.id),Math.ceil(minutes*0.85),'guide');
        if(PPKraj.drives(state.world.currentLocation,id)) apply('Auto · 1 benzín',Math.ceil(minutes*.65),'car');
        const first=!state.firstTravelDone && (state.world?.visitedLocations?.length||0)<2;
        if(first) apply('Zkrácení první cesty',Math.min(minutes,3),'first');
        apply('Nejkratší možná cesta',Math.max(2,minutes),'min');
        return {base,minutes,steps,pace,limited,weather,enc,guide,first,disease,injury,
            freeTerrain:skipTerrain && terrain>1,ambushDown:investment.ambushReductionBonus,ambushUp:priority.ambushIncrease};
    }

    const art = id => '<img class="ct-art" alt="" src="img/tlacitka/'+id+'.webp?v=1">';
    const svg = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
    const pin = svg('M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0');
    const arrow = svg('M4 12h16M13 5l7 7-7 7');
    const back = svg('M20 12H4M11 5l-7 7 7 7');
    const close = svg('M5 5l14 14M19 5 5 19');
    const nameOf = loc => window.landOwnershipCache?.[loc.id]?.customName || loc.name;
    const scene = loc => new URL(!loc?'img/ilu/ilu_pustina.webp':loc.id==='shelter'?'img/ilu/ilu_bunker.webp':
        'img/vypravy/'+cv2SceneFor(loc)+'.webp',document.baseURI).href;
    const coords = loc => '['+loc.x+', '+loc.y+']';
    const distance = path => decimal(path.distance)+' km';
    const level = path => Math.max(0,Math.min(5,Number(path.danger)||0));
    const riskName = path => ['Minimální','Nízké','Střední','Vysoké','Velmi vysoké','Krajní'][level(path)];
    const badge = (n,unit=' min') => n?'<b class="'+(n>0?'ct-slow':'ct-fast')+'">'+signed(n)+unit+'</b>':'';
    const detail = (title,html,open=false) => '<details class="ct-more"'+(open?' open':'')+'><summary>'+esc(title)+'</summary><div>'+html+'</div></details>';
    const line = (key,value) => '<div class="ct-line"><span>'+esc(key)+'</span>'+value+'</div>';
    const row = (pic,label,note='',delta=0) => '<div class="ct-row">'+art(pic)+'<div><strong>'+esc(label)+'</strong>'+
        (note?'<small>'+esc(note)+'</small>':'')+'</div>'+badge(delta)+'</div>';
    const button = (label,style,icon,action) => '<button type="button" class="ct-button pa-no-icons" data-plate="'+style+'" onclick="'+action+'">'+icon+'<span>'+esc(label)+'</span></button>';

    function show(hero,body,primary='',secondary='Zpět na mapu') {
        showModal('Plán cesty',`
            <section class="ct-window pa-no-icons" role="dialog" aria-modal="true" aria-labelledby="ct-title">
                <div class="ct-scroll" tabindex="0">
                    <div class="ct-hero" style="--ct-scene:url('${hero.url}')">
                        <button type="button" class="ct-x pa-no-icons" data-plate="x" aria-label="Zavřít" onclick="closeModal()">${close}</button>
                        <div class="ct-kicker">${pin}${esc(hero.label)}</div>
                        <h3 id="ct-title">${esc(hero.title)}</h3>
                        <div class="ct-caption">${hero.caption}</div>
                    </div>
                    <div class="ct-body">${body}</div>
                </div>
                <footer>${primary}${button(secondary,'back',back,'closeModal()')}</footer>
            </section>`);
        const panel=document.querySelector('#modal.show .ct-scroll');
        if(panel) {
            document.getElementById('modalContent').scrollTop=0;
            panel.focus({preventScroll:true});
        }
    }

    function breakdown(p) {
        const part=line('Základní čas','<b>'+p.base+' min</b>')+
            p.steps.map(s=>line(s.name,badge(s.delta))).join('')+
            '<div class="ct-total">'+line('Celkem','<b>'+p.minutes+' min</b>')+'</div>';
        const pace=p.pace.length?'<h4>Co ovlivňuje tempo</h4>'+
            p.pace.map(s=>line(s.name,badge(s.delta*100,' %'))).join('')+
            '<p>Procenta se sčítají. Výsledek se zaokrouhlí na celé minuty nahoru.'+
            (p.limited?' Čas se tímto způsobem dá zkrátit nejvýš o 90 %.':'')+'</p>':'';
        const extra=(p.freeTerrain?'<p>Terén tě díky schopnostem nezdrží.</p>':'')+
            (p.ambushDown?line('Strážní věž · riziko přepadení',badge(-100*p.ambushDown,' %')):'')+
            (p.ambushUp?line('Průzkum · riziko přepadení',badge(100*p.ambushUp,' %')):'');
        return detail('Jak se počítá čas',part+pace+extra);
    }
    function summary(path,p) {
        const risk=level(path);
        return `<div class="ct-stats">
            <div><small>Doba cesty</small><strong data-ct-total>${duration(p.minutes)}</strong></div>
            <div><small>Příchod kolem</small><strong data-ct-minutes="${p.minutes}">${arrival(Date.now()+p.minutes*60000)}</strong></div>
            <div class="ct-risk" data-risk="${risk}"><small>Riziko cesty</small><strong>${riskName(path)}</strong><span aria-label="${risk} z 5">${Array.from({length:5},(_,i)=>'<i'+(i<risk?' class="ct-lit"':'')+'></i>').join('')}</span></div>
        </div>`;
    }
    function conditions(path,p) {
        const delta=key=>p.first?0:p.steps.find(s=>s.key===key)?.delta;
        const w=p.weather;
        const note=({storm:'Hrozí nachlazení.',rain:'Hrozí nachlazení.',radstorm:'Hrozí nemoc z ozáření.'})[w.id];
        const illnesses=getActiveDiseases(), wounds=getActiveInjuries();
        const names=[...illnesses,...wounds].map((a,i)=>window.ppT?ppT(a.name):i?a.name.toLocaleLowerCase('cs'):a.name);
        const health=names.length>1 ? names.slice(0,-1).join(', ')+(window.ppT?' and ':' a ')+names.at(-1) : names[0];
        let html='';
        if(level(path)>=2) {
            const hour=new Date().getHours(), night=hour<6||hour>=20;
            const risks=['modřina','výron','řezná rána'];
            if(level(path)>=3||path.distance>=5) risks.push('vyčerpání');
            if(level(path)>=4) risks.push('zlomenina');
            html+=row('hazard-sign',level(path)>=3?'Nebezpečná cesta':'Riziko zranění',
                (night?'V noci potkáš víc nepřátel. ':'')+'Hrozí '+risks.slice(0,-1).join(', ')+' nebo '+risks.at(-1)+'.');
        }
        if(p.first) html+=row('compass','První cesta','První úsek trvá nejvýš 3 minuty.');
        if(p.guide) html+=row('three-friends','Doprovod · '+PPVztahy.name(p.guide.id),'Zkrátí ti cestu o 15 %.',delta('guide'));
        if(note||delta('weather')) html+=row(w.id==='radstorm'?'radioactive':'lightning-arc',w.name,note,delta('weather'));
        if(health) html+=row('heart-beats','Zdravotní stav',health+(p.disease.hpDrain?(window.ppT?' · You’re losing health.':' · Ubývá ti zdraví.'):''),delta('health'));
        if(delta('pace') && p.pace.length) {
            const percent=p.limited?-90:p.pace.reduce((total,e)=>total+e.delta*100,0);
            const why=p.pace.length===1?p.pace[0].name:'Výbava a vlastnosti';
            html+=row('run','Tempo chůze',why+' · '+signed(percent)+' %',delta('pace'));
        }
        if(delta('armor')) html+=row('gears','Těžká zbroj','Došlo palivo.',delta('armor'));
        if(p.enc.active && !isInSafeStorageZone()) {
            const enc=p.enc, pct=k=>signed((enc[k]-1)*100)+' %';
            html+=row('backpack','Přetížení','Útok '+pct('damagePenalty')+', obrana '+pct('defensePenalty')+
                ', úhyb '+pct('dodgePenalty')+', spotřeba jídla '+pct('hungerMult')+'.',delta('weight'));
        }
        return html?'<h4>Na co se připravit</h4><div class="ct-conditions">'+html+'</div>':'';
    }

    function activityNames(loc) {
        const {id,type}=loc, list=[];
        if(id==='shelter') list.push('Odpočinek','Správa osady');
        if(['explore','dangerous'].includes(type)) list.push('Průzkum');
        if(type==='water'||/lake|river|pond/.test(id)||loc.actions?.includes('fish')) list.push('Rybaření');
        if(loc.resource==='water') list.push('Sběr vody');
        if(type==='forest'||/forest|grove/.test(id)) list.push('Těžba dřeva','Lov','Sběr bylin');
        if(type==='mine'||/mine|quarry/.test(id)) list.push('Těžba');
        if(type==='dungeon') list.push('Průzkum podzemí');
        if(['npc','trader','faction'].includes(type)) list.push('Rozhovory','Obchod');
        if(type==='medical'||id.includes('hospital')) list.push('Lékárna');
        if(type==='gas_station'||id.includes('gas')) list.push('Palivo');
        if(type==='hostile') list.push('Boj','Kořist');
        if(type==='brothel') list.push('Služby','Riziko nákazy');
        if(['danger','deadly'].includes(loc.zone)) list.push('Vzácné suroviny');
        return list;
    }
    function players(loc) {
        const list=window.onlinePlayersByLocation?.[loc.id];
        if(!list?.length||state.hideOnlinePlayers===true) return '';
        const sorted=[...list].sort((a,b)=>Number(!!b.isMe)-Number(!!a.isMe) ||
            Number(!!b.isReallyOnline)-Number(!!a.isReallyOnline) || (b.level||0)-(a.level||0));
        const count=list.filter(p=>p.isReallyOnline).length;
        const cards=sorted.slice(0,6).map(p=>{
            const avatar=typeof renderAvatarHTML==='function'?renderAvatarHTML(p.name,'32px'):'';
            return `<button type="button" class="ct-player pa-no-icons" onclick="closeModal();showPlayerProfileByName('${jsArg(p.name)}',${!!p.isReallyOnline})">
                ${avatar}<span>${esc(p.name)}<small>Úroveň ${esc(p.level||'?')} · ${p.isMe?'Ty':p.isReallyOnline?'Online':'Offline'}</small></span></button>`;
        });
        return detail('Hráči na místě ('+list.length+')', '<p>Online · '+count+'</p>'+cards.join('')+
            (list.length>6?'<p>Další hráči · '+(list.length-6)+'</p>':''));
    }
    function clan(loc,here) {
        const target=window.clanOwnershipCache?.[loc.id];
        if(loc.type!=='clan_land'||!target?.name || (typeof getClanRole==='function'&&getClanRole(loc.id,getPlayerName()))) return '';
        let html='';
        if(typeof isAdmin==='function' && isAdmin() &&
            Object.entries(window.clanOwnershipCache).some(([id,c])=>c?.leader===getPlayerName() && id!==loc.id)) {
            html+=button('Vyhlásit nájezd · admin beta','danger',art('clan'),"closeModal();declareScheduledRaid('"+jsArg(loc.id)+"')");
        }
        html+=here?button('Vyloupit kasu ('+(target.vault||0)+')','danger',art('two-coins'),"closeModal();showClanRaidModal('"+jsArg(loc.id)+"')"):
            '<p>Ke klanové kase se dostaneš až na místě.</p>';
        return html;
    }
    function localInfo(loc,here,expanded) {
        const {id}=loc, land=window.landOwnershipCache?.[id], owner=window.territoryCache?.[id]?.owner;
        const npcs=FRIENDLY_NPCS.filter(n=>PPVztahy.spot(n)===id).map(n=>n.name);
        const enemies=(loc.enemies||[]).slice(0,4).map(id=>ENEMIES.find(e=>e.id===id)?.name||'Neznámý protivník');
        const zones={safe:'Bezpečná zóna',medium:'Oblast se středním rizikem',danger:'Nebezpečná zóna',deadly:'Smrtelná zóna'};
        let info='<p>'+esc([land?.customName?loc.name:'',zones[loc.zone]].filter(Boolean).join(' · '))+'</p>';
        if(loc.desc) info+='<p>'+esc(loc.desc)+'</p>';
        const activities=activityNames(loc);
        if(activities.length) info+=row('treasure-map','Co tu můžeš dělat',activities.join(' · '));
        if(loc.type==='dungeon' && !here) info+='<p>Do podzemí můžeš vstoupit až na místě.</p>';
        if(npcs.length) info+=row('three-friends','Koho tu potkáš',npcs.join(', '));
        if(enemies.length) info+=row('hazard-sign','Nepřátelé',enemies.join(', '));
        if(['hunter','stalker'].includes(state.char.classId) && (loc.type==='forest'||/forest|grove|plains|meadow|swamp/.test(id))) {
            info+=row('hunt','Zvěř v okolí',HUNTABLE_ANIMALS.slice(0,4).map(a=>a.name).join(', ')+'. Kořist +100 %, šance na kritický zásah +20 %.');
        }
        if(land?.owner) {
            const mine=land.owner===state.char.name;
            const services=Object.keys(land.buildings||{}).map(key=>{
                const b=LAND_CONFIG.buildings?.[key];
                if(!b) return '';
                const fee=land.fees?.[key]??b.defaultFee??0;
                return b.name+(fee>0&&!mine?' ('+fee+' peněz)':'');
            }).filter(Boolean);
            info+=row('village',mine?'Tvůj pozemek':'Majitel · '+land.owner,services.join(', '));
        }
        if(owner) {
            const group=typeof getClanWarInfo==='function'?getClanWarInfo(owner):null;
            const ours=typeof getPlayerFaction==='function' && getPlayerFaction()===owner;
            const prod=TERRITORY_RESOURCES[id];
            info+=row('clan',(ours?'Naše území · ':'Území · ')+(group?.name||owner),
                prod?(PPVztahy.items[prod.res]||({stone:'Kámen',fuel:'Palivo'}[prod.res]||prod.res))+' · '+prod.amount+' denně':'');
        }
        return detail('Co tě čeká na místě',info,expanded)+players(loc)+clan(loc,here);
    }
    function events(loc) {
        const now=Date.now(), war=window.activeWarZone, treasure=window.activeTreasure;
        let msg='';
        if(war?.locationId===loc.id && war.endTime>now)
            msg+=row('hazard-sign','Válečná zóna','Končí v '+arrival(war.endTime,now)+'.');
        if(treasure?.locationId===loc.id && treasure.endTime>now) {
            const key=(state.char?.name||'').replace(/[.\[\]#$/]/g,'_');
            msg+=row('treasure-map','Ztracený poklad',treasure.claimedBy?.[key]?'Už ho máš.':'Zmizí v '+arrival(treasure.endTime,now)+'.');
        }
        if(loc.radiation) msg+=row('radioactive','Radiace v oblasti',loc.radiation+' za minutu.');
        return msg;
    }

    // Nejbližší navazující úsek. Neodhaluje vzdálené lokace ani nespouští cestu.
    function nextLeg(from,target) {
        const edges=new Map();
        for(const p of WORLD_PATHS) {
            if(!edges.has(p.from)) edges.set(p.from,[]);
            if(!edges.has(p.to)) edges.set(p.to,[]);
            edges.get(p.from).push(p.to);
            edges.get(p.to).push(p.from);
        }
        const near=[{id:from.id,first:null}];
        const seen=new Set([from.id]);
        for(const step of near) {
            if(step.id===target.id) return find(step.first);
            for(const next of edges.get(step.id)||[]) {
                if(seen.has(next)) continue;
                seen.add(next);
                near.push({id:next,first:step.first||next});
            }
        }
        return null;
    }
    function hint(from,to,hero,more) {
        const next=nextLeg(from,to);
        const dx=to.x-from.x,dy=to.y-from.y;
        const axis=dy<0?'sever':dy>0?'jih':'';
        const dir=axis+(dx>0?(axis==='jih'?'o':'')+'východ':dx<0?(axis==='jih'?'o':'')+'západ':'');
        let html=row('compass','Není přímá cesta',dir?'Směr na '+dir+'. Cíl je vzdálený přibližně '+decimal(getDistanceKm(from,to))+' km vzdušnou čarou.':'');
        let primary='';
        if(next) {
            html+=row('treasure-map','První úsek',(known(next.id)?nameOf(next):'Neznámá lokace')+' '+coords(next)+'. Nejdřív si prohlédni cestu k tomuto bodu.');
            if(!state.world.traveling) primary=button('Ukázat první úsek','plain',art('compass'),"quickTravel('"+jsArg(next.id)+"')");
        } else html+='<p>Na mapě vyber jinou dostupnou cestu.</p>';
        show(hero,html+more,primary);
    }
    function coordinates(x,y) {
        const loc=WORLD_LOCATIONS.find(l=>l.x===x && l.y===y);
        if(loc) {preview(loc.id);return;}
        const from=find(state.world.currentLocation);
        if(from) hint(from,{x,y},{url:scene(),title:'Neznámá oblast',label:'Bod na mapě',caption:coords({x,y})},'');
    }
    const requiredDrop = () => Math.ceil((state.carryWeight-(state.maxCarryWeight||50))*100-1e-8)/100;
    function overloaded() {
        const weight=state.carryWeight, limit=state.maxCarryWeight||50;
        const discard=requiredDrop();
        show({url:scene(find(state.world.currentLocation)),title:'Příliš těžký batoh',label:'Před odchodem',
            caption:esc(decimal(weight)+' kg / '+decimal(limit)+' kg')},
            row('backpack','Odlož alespoň '+decimal(discard)+' kg','Přesuň část věcí do skladu nebo je dej společníkovi.'),
            button('Otevřít výbavu','plain',art('backpack'),"closeModal();switchTab('inv')"));
    }
    function preview(id,message='') {
        const from=find(state.world.currentLocation),to=find(id);
        if(!from||!to) return;
        const here=from.id===id, visible=known(id), path=link(from.id,id);
        const hero={title:visible?nameOf(to):'Neznámá lokace',url:scene(visible?to:null),
            label:here?'Aktuální poloha':'Cíl cesty',
            caption:here?'<span data-location-here>Tady právě jsi</span>':esc(nameOf(from))+
                (path?arrow+'<strong>'+distance(path)+'</strong>':'')};
        hero.caption+='<span class="ct-coords">'+esc(coords(to))+'</span>';
        const more=visible?localInfo(to,here,here||!path):'';
        const notices=visible?events(to):'';
        if(state.world.traveling) {
            hero.label=here?'Výchozí místo':'Bod na mapě';
            hero.caption=esc(coords(to));
            show(hero,row('compass','Už jsi na cestě','Další cestu můžeš naplánovat po příchodu nebo návratu.')+notices+more);
            return;
        }
        if(here) {show(hero,PPKraj.tradeRow(id)+notices+more);return;}
        if(!path) {hint(from,to,hero,notices+more);return;}
        const p=plan(path,id);
        const blocked=p.enc.active && isInSafeStorageZone();
        const danger=level(path)>=3;
        let body=message?'<p class="ct-changed" role="status">'+esc(message)+'</p>':'';
        body+=summary(path,p);
        const car=PPKraj.car();
        if(car?.at===from.id){
            const drive=PPKraj.drives(from.id,id);
            body+='<div class="kr-trade">'+(drive?'Autem · spotřeba 1 benzín.':!state.resources.fuel?'Bez benzínu půjdeš pěšky.':'Auto zůstane zaparkované.')+
                (state.resources.fuel?'<button onclick="PPKraj.car().enabled=!PPKraj.car().enabled;PPCesta.preview(\''+jsArg(id)+'\')">'+(drive?'Jít pěšky':'Jet autem')+'</button>':'')+'</div>';
        }
        if(blocked) body+=row('backpack','Příliš těžký batoh','Před odchodem musíš odložit aspoň '+decimal(requiredDrop())+' kg.');
        body+=notices+conditions(path,p)+breakdown(p)+more;
        const click="startTravel('"+jsArg(id)+"',{from:'"+jsArg(from.id)+"',minutes:"+p.minutes+",danger:"+Number(path.danger||0)+"})";
        const primary=blocked?button('Otevřít výbavu','plain',art('backpack'),"closeModal();switchTab('inv')"):
            button(danger?'Přesto vyrazit':'Vyrazit',danger?'danger':'ok',art(danger?'hazard-sign':'run'),click);
        show(hero,body,primary);
    }

    function journey(from,to,t) {
        const w=state.world, road=w.travelPath, visible=to && known(to.id);
        const label=visible?nameOf(to):'Neznámá lokace';
        const risk=road?riskName(road):'Neznámé';
        return `<section class="journey pa-no-icons" id="journey" style="--pos:${t.pos};--scene:url('${scene(visible?to:null)}')">
            <div class="journey-head"><b>Na cestě</b><span>${road?.distance?distance(road)+' · ':''}${risk} riziko</span><strong data-progress>${t.pct} %</strong></div>
            <div class="journey-names"><span>${esc(nameOf(from))}</span>${arrow}<span>${esc(label)}</span></div>
            ${w.npcGuide?'<div class="li-guide">Doprovod · '+esc(PPVztahy.name(w.npcGuide))+'</div>':''}
            <div class="journey-track" role="progressbar" aria-label="Průběh cesty" aria-valuenow="${t.pct}" aria-valuemin="0" aria-valuemax="100">
                <i></i><span></span>
            </div>
            <div class="journey-foot"><div><strong data-left>${t.left}</strong><small data-arrival>${t.arrival}</small></div>
                ${button('Vrátit se','back',back,'cancelTravel()')}
            </div></section>`;
    }
    return {preview,coordinates,overloaded,plan,journey,arrival,countdown,duration,refreshArrival};
})();
