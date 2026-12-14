// Jediný rozpis pro přehled osady, nabídku nájezdu a obě volby obrany.
window.PPObrana = (() => {
    'use strict';
    function defense() {
        const s = state.settlement || {}, rows = [];
        let points = 0, guards = 0, training = 0, structures = 0, bonus = 0;
        function add(label,value) {
            if (!Number.isFinite(value) || !value) return;
            rows.push({label,value});
            points += value;
        }
        add('Vylepšení a splněné úkoly',s.defense);
        add(s.dog?.name || 'Hlídací pes',s.dog?.defense);
        for (const person of s.settlers || []) {
            const type = SETTLER_TYPES.find(t=>t.id===person.type);
            const name = person.name || type?.name || 'Osadník';
            if (person.type === 'guard') {
                const levels = SETTLER_SKILLS.combat.levels;
                const lvl = Math.min(levels.length,Math.max(1,person.skillLevel || 1));
                const rating = levels[lvl-1]?.effect?.defense || 10;
                guards++;
                training += rating;
                add(name+' · strážce, úroveň '+lvl, rating);
            } else add(name,type?.defense);
            const trait = SETTLER_PERSONALITIES.find(t=>t.id===person.personality);
            if (trait?.traits?.defenseBonus) add(name+' · '+trait.name,trait.traits.defenseBonus);
        }
        // Obranné stavby se ukládají do základny, osadní do seznamu osady.
        for (const id of new Set([...(s.buildings || []),...(state.base || [])])) {
            const b = BUILDINGS.find(b=>b.id===id);
            if (!b?.effect) continue;
            if (b.effect.defense) {
                add(b.name,b.effect.defense);
                structures++;
            }
            if (b.effect.guardBonus) add(b.name+' · strážci',Math.floor(training*b.effect.guardBonus));
            bonus += b.effect.settlementDamageBonus || 0;
        }
        if (s.specialization === 'military') {
            const spec = SETTLEMENT_SPECIALIZATIONS.find(v=>v.id==='military');
            add(spec.name,spec.bonus.defense);
            add('Vojenský výcvik strážců',Math.floor(training*spec.bonus.guardBonus/100));
        }
        if (points<0) add('Minimální obrana',-points);
        if (bonus) add('Souhra obránců · '+Math.round(bonus*100)+' %',Math.floor(points*bonus));
        return {points,rows,guards,structures};
    }

    function plan() {
        const s = state.settlement, player = Math.max(1,state.char?.level || 1);
        const level = Math.max(1,s.level || 1);
        // Každá vlna potřebuje rozvinutou osadu i připravenou postavu.
        const index = Math.min(level-1,RAID_WAVES.filter(w=>player>=w.minLevel).length-1);
        const wave = RAID_WAVES[index];
        const d = defense();
        const count = wave.enemies.reduce((n,e)=>n+e.count,0);
        const hpOff = Math.min(50,Math.floor(d.points/2));
        const dmgOff = Math.min(25,Math.floor(d.points/4));
        // Stráž na místě má při samostatné obraně navíc deset bodů za osobu.
        const autoBonus = 10*d.guards;
        const chance = Math.min(99,15+Math.round(84*(d.points+autoBonus)/wave.resistance));
        const stock = s.resources || {};
        const keep = 100-hpOff;
        const lost = (n,pct)=>Math.floor(Math.max(0,n || 0)*pct*keep/10000);
        const loss = {
            food:lost(stock.food,12),water:lost(stock.water,10),money:lost(state.money,5),
            morale:Math.min(Math.max(0,s.morale ?? 50),Math.ceil(keep/10)),
            death:level>=3 && s.settlers?.length>2 ? Math.ceil(keep/20) : 0
        };
        return {...d,wave,index,count,player,level,hpOff,dmgOff,autoBonus,chance,loss};
    }

    function group(p) {
        // Pevné parametry jen pro domácí nájezd. Boj už neuplatní další bonus za dny a úroveň.
        const growth = Math.max(0,p.player-4);
        const hpFactor = (.65+Math.min(.9,growth*.045))*(100-p.hpOff)/100;
        const damageFactor = (.7+Math.min(.4,growth*.02))*(100-p.dmgOff)/100;
        return p.wave.enemies.flatMap(unit=>{
            const e = ENEMIES.find(e=>e.id===unit.type);
            const hp = Math.max(1,Math.round(e.hp*hpFactor));
            return Array.from({length:unit.count},()=>({
                ...e, hp, maxHp:hp, damage:Math.max(1,Math.round(e.damage*damageFactor)),
                defense:Math.round(e.defense*Math.min(1,.6+growth*.02)),
                minCount:1,maxCount:1,homeRaidWave:p.wave.wave,alive:true,stunned:false,poisoned:0,bleeding:0
            }));
        });
    }

    const atHome = () => ['shelter','settlement'].includes(state.world?.currentLocation) || !!state.map?.inBase;
    const cost = () => atHome() ? {energy:0,hunger:0,thirst:0} : {
        energy:Math.floor(state.status.energy*.25),hunger:Math.floor(state.status.hunger*.1),thirst:Math.floor(state.status.thirst*.1)
    };
    const number = (label,value)=>`<div class="ob-row"><span>${escapeHtml(label)}</span><b>${value}</b></div>`;
    function cover(p,raid) {
        const name = raid ? (p.gang || getRaidGang(state._pendingRaidId)).name : state.settlement.name || 'Tvoje osada';
        return `<div class="ob-cover"><span>${escapeHtml(name)} · ${p.wave.name}</span>
            <strong><img alt="" src="img/tlacitka/checked-shield.webp">${p.points} bodů obrany</strong></div>`;
    }
    function losses(p) {
        const l = p.loss;
        const parts = [[l.food,'jídla'],[l.water,'vody'],[l.money,'peněz'],[l.morale,'morálky']]
            .filter(([n])=>n).map(([n,k])=>n+' '+k);
        const risk = l.death ? 'Riziko ztráty jednoho osadníka je '+l.death+' %.' : 'O osadníka nepřijdeš.';
        return `<p class="ob-loss">Při prohře ${parts.length?'ztratíš '+parts.join(', '):'o zásoby nepřijdeš'}. ${risk}</p>`;
    }
    function options(p,raid) {
        const travel = p.travel || cost();
        const info = p.home ? 'Jsi doma. Návrat tě nic nestojí.' :
            'Návrat do osady tě stojí '+travel.energy+' energie, '+travel.hunger+' jídla a '+travel.thirst+' vody.';
        const action = (fn,name)=>raid?`<button class="btn" type="button" onclick="${fn}(${p.index},${Number(state._pendingRaidId)})">${name}</button>`:'';
        return `<section class="ob-choice">
            ${number('Osobní obrana',p.count+(p.count===1?' protivník':p.count<=4?' protivníci':' protivníků'))}
            <p>${p.hpOff ? `Protivníci mají o <b>${p.hpOff} %</b> méně životů a způsobí o <b>${p.dmgOff} %</b> menší poškození.` :
                'Protivníci zatím nastoupí v plné síle. Najmi strážce nebo vylepši osadu.'}</p>
            ${raid?'':'<p>Každé 2 body sníží jejich životy o 1 %, každé 4 body sníží poškození o 1 %. Oba bonusy rostou do 100 bodů obrany.</p>'}
            ${raid?'<p>'+info+'</p>':''}
            ${action('defendSettlement','Bránit osobně')}
        </section>
        <section class="ob-choice">
            ${number('Automatická obrana',p.chance+' %')}
            <div class="ob-meter"><i style="width:${p.chance}%"></i></div>
            <p>Šance na výhru bez tebe. ${p.guards?'Strážci přidávají k obraně dalších <b>'+p.autoBonus+' bodů</b> jen pro tuto volbu.':'Každý strážce by tu přidal ještě 10 bodů navíc.'}</p>
            ${losses(p)}
            ${action('autoDefendSettlement','Nechat obranu na osadě')}
        </section>`;
    }
    function detail() {
        const p = plan();
        const protectedNow = state.secrets?.includes('cerny_truce') || isRaidProtectionActive();
        const status = protectedNow ? 'Před běžnými nájezdy tě teď chrání dohoda.' :
            (state.time.days<5 || p.player<4) ? 'Běžné nájezdy začínají nejdřív 5. den na úrovni postavy 4.' :
            'Počet útočníků určuje úroveň osady i postavy.';
        showModal('Obrana osady',`<div class="ob-panel pa-no-icons">
            ${cover(p,false)}
            <section class="ob-sources"><h4>Odkud máš body</h4>
            ${p.rows.map(r=>number(r.label,(r.value>0?'+':'')+r.value)).join('') || '<p>Zatím nemáš žádné body obrany.</p>'}
            <p>Strážce přidá podle výcviku 10 až 40 bodů, hradby 25 a strážní věž 15. Kasárny zvýší příspěvek strážců o polovinu.</p></section>
            <p>${status}</p>
            ${options(p,false)}
            <button type="button" class="btn" onclick="closeModal()">Zavřít</button>
        </div>`);
    }
    // Po dobu volby se nemění složení vlny, pravděpodobnost ani cena návratu,
    // a to ani při denní produkci osady nebo obnovení hry na mobilu.
    function offer() {
        const old = state._raidOffer;
        if (old && old.id === state._pendingRaidId && RAID_WAVES[old.index]) {
            return {...old,wave:RAID_WAVES[old.index]};
        }
        const {rows,wave,...values} = plan();
        state._raidOffer = {...values,id:state._pendingRaidId,travel:cost(),home:atHome()};
        return {...state._raidOffer,wave};
    }
    function ask() {
        const p = offer(), streak = state.settlement.raidStreak || 0;
        const enemies = p.wave.enemies.map(t=>ENEMIES.find(e=>e.id===t.type).name+' × '+t.count).join(' · ');
        const scout = state.settlement.settlers.some(s=>s.type==='scout');
        showModal('Nájezd na osadu',`<div class="ob-panel pa-no-icons">
            ${cover(p,true)}
            <div class="ob-forces">${scout?'Zvěd tě včas varoval. ':''}${enemies}</div>
            ${streak?'<p>Série vítězství · '+streak+'<br>Bonus při výhře +'+Math.round(streakBonus(streak+1)*100)+' %</p>':''}
            ${options(p,true)}
        </div>`,true);
    }
    const streakBonus = n=>n>=10 ? 1 : n>=5 ? .5 : n>=3 ? .2 : 0;
    function reward(wave) {
        const s = state.settlement;
        s.raidsDefended = (s.raidsDefended || 0)+1;
        s.raidStreak = (s.raidStreak || 0)+1;
        const mult = (1+((s.level || 1)-1)*.2+Math.floor((state.char.level || 1)/10)*.25)*(1+streakBonus(s.raidStreak));
        const money = Math.floor(wave.reward.money*mult), xp = Math.floor(wave.reward.xp*mult);
        addMoney(money);
        if (xp>0) addXP(xp);
        return {money,xp};
    }
    return {defense,plan,group,detail,offer,ask,cover,number,reward,streakBonus};
})();
