// Jediný výpočet pro deník, rozhovor a předání. U sčítaných úkolů se
// sleduje sběr od přijetí, u zásilky navíc skutečný obsah batohu.
window.PPUkoly = (() => {
    'use strict';
    const supplies = ['wood','metal','cloth','leather','electronics','chemicals','herbs','gunpowder','glass','stone',
        'fuel','rope','scrap','copper','silver','gold','crystal','acid','fur','mutant_blood','raw_meat','fish'];
    const food = ['food','beans','meat','cooked_meat','raw_meat','mre','berries','chocolate','canned_food'];
    const water = ['water','clean_water','purified_water'];
    const items = key => key === 'food' ? food : water.includes(key) ? water : [key];
    const total = bag => supplies.reduce((sum,key)=>sum+(bag?.[key] || 0),0);
    function collected(q,req) {
        const have = total(state.resources);
        const delta = q.startState ? have-total(q.startState) : 0;
        const got = Math.max(q.progress?.resourcesCollected || 0,delta);
        return req.deliver ? Math.min(have,got) : got;
    }
    function stock(key) {
        return (state.resources?.[key] || 0)+items(key).reduce((n,id)=>n+countInventoryItems(id),0);
    }
    function take(key,amount) {
        if (stock(key)<amount) return false;
        const fromBag = Math.min(amount,state.resources?.[key] || 0);
        if (fromBag) state.resources[key] -= fromBag;
        let left = amount-fromBag;
        for (const id of items(key)) {
            for (const item of state.inv.filter(i=>i.id===id)) {
                if (!left) break;
                const num = Math.min(left,item.count || 1);
                removeItemFromInventory(item,num);
                left -= num;
            }
            if (!left) break;
        }
        return !left;
    }
    function snapshot() {
        return Object.fromEntries(supplies.map(key=>[key,state.resources?.[key] || 0]));
    }
    function cargo(amount) {
        const parts = [];
        for (const key of supplies) {
            const count = Math.min(amount,state.resources?.[key] || 0);
            if (count>0) {
                parts.push({key,count});
                amount -= count;
            }
            if (!amount) break;
        }
        return amount===0 ? parts : [];
    }
    function cargoNote(amount) {
        const lines = cargo(amount).map(p=>tr(getResourceName(p.key))+' × '+p.count);
        return lines.length ? (en()?'You hand over':'Odevzdáš')+' · '+lines.join(', ') : '';
    }
    function deliver(amount) {
        const parts = cargo(amount);
        if (!parts.length) return false;
        for (const {key,count} of parts) state.resources[key] -= count;
        return true;
    }

    // Každý člen skupiny má vlastní typ. ID jednotky na mapě může být číslo.
    function victory(enemies,mission) {
        const stats = state.stats.killsByType ||= {};
        let alpha;
        for (const e of enemies) {
            const id = String(e.enemyId || e.baseId || e.id || '');
            const tags = new Set([id]);
            const name = (e.name || '').toLowerCase();
            for (const [kind,re] of [['wolf',/wolf|vlk/],['mutant',/mutant/],['raider',/raider|nájezd/],
                ['ghoul',/ghoul|ghúl/],['robot',/robot/]]) {
                if (re.test(id+' '+name)) tags.add(kind);
            }
            for (const tag of tags) if (tag && !/^\d+$/.test(tag)) stats[tag]=(stats[tag] || 0)+1;
            if (id.includes('alpha') || name.includes('alfa') || e.isBoss || e.tier>=4) alpha=e;
        }
        for (const q of Object.values(state.npcQuests || {})) {
            const req = NPC_QUESTS[q?.id]?.requirement;
            if (!req) continue;
            const p = q.progress ||= {};
            if (req.kills) p.kills=(p.kills || 0)+enemies.length;
            if (req.killAlpha && alpha && !p.alphaKilled) {
                p.alphaKilled=true;
                notifySuccess('Alfa poražen', 'Vrať se pro odměnu.');
            }
        }
        const kinds = enemies.map(e=>e.enemyId || e.baseId || e.id);
        checkTimedQuestObjectives('combat_victory',state.world.currentLocation,mission,kinds);
        checkCompanionQuestObjectives('combat_victory',state.world.currentLocation,kinds);
    }
    function visit(id,kind) {
        const active=state.bounties?.active?.[0];
        const def=active && BOUNTIES.find(b=>b.id===active.id);
        if (!def || def.type!=='explore' || def.target!==kind) return;
        const seen=active.visits ||= [];
        if (!seen.includes(id)) seen.push(id);
    }
    function explored(active,bounty) {
        const seen = new Set(active.visits || []);
        if (bounty.target==='dungeon') {
            for (const [id,d] of Object.entries(state.dungeon?.cleared || {})) {
                if (d?.clearedAt && d.clearedAt >= active.acceptedAt) seen.add(id);
            }
        } else {
            // U starších rozehraných zakázek zachovat i už navštívená místa.
            for (const id of state.world.visitedLocations || []) {
                if (!active.startExplored?.includes(id) && WORLD_LOCATIONS.find(l=>l.id===id)?.zone===bounty.target) seen.add(id);
            }
        }
        return seen.size;
    }
    // Staré pozice mohou mít jen počet zastávek bez jejich názvů.
    function route(active,req) {
        const key = req.escort ? 'escortLocations' : req.explore ? 'explored' : 'travels';
        const required = req.explore || req.travels;
        const progress = active.progress || {};
        const ids = Array.isArray(progress.exploredLocs) ? [...new Set(progress.exploredLocs)] : [];
        const current = Math.min(required,Math.max(ids.length, Number(progress[key]) || 0));
        return {key,ids,current,required,label:en()?'Distinct places':'Různá místa'};
    }
    function recordStop(active,quest,id) {
        const {key,ids,current,required,label} = route(active,quest.requirement);
        if (current>=required || ids.includes(id)) return;
        active.progress.exploredLocs = [...ids,id];
        active.progress[key] = current+1;
        notifyInfo('📍 '+tr(quest.name),label+' · '+(current+1)+'/'+required);
    }
    function stopList(active,req) {
        if (!req.explore && !req.travels) return '';
        const names = route(active,req).ids.filter(id=>WORLD_LOCATIONS.some(l=>l.id===id))
            .map(id=>tr(PPVztahy.place(id)));
        return names.length ? '<div style="font-size:.82rem;color:#c5d5ad">'+
            (en()?'Visited':'Navštíveno')+' · '+names.join(', ')+'</div>' : '';
    }
    function ensureTarget(giver,active,fresh=false) {
        const quest = NPC_QUESTS[active?.id];
        if (!quest) return;
        const pick = list=>fresh ? list[Math.floor(Math.random()*list.length)] : list[0];
        if (quest.requirement.deliver) {
            const targets=quest.deliverTargets.filter(id=>id!==giver && PPVztahy.find(id));
            if (!targets.includes(active.deliverTarget)) active.deliverTarget=pick(targets);
        }
        if (!quest.requirement.find_npc || active.progress?.npcFound) return;
        const p = active.progress ||= {};
        const ids = ['ruined_village','abandoned_house','old_farm','motel','safehouse','old_church',
            'ruins_north','ruins_south','cemetery','old_bunker','hospital','warehouse'];
        const loc = WORLD_LOCATIONS.find(l=>l.id===p.targetLocation) ||
            pick(WORLD_LOCATIONS.filter(l=>(ids.includes(l.id) || l.type==='explore') && l.id!==state.world.currentLocation));
        if (loc) {
            p.targetLocation=loc.id;
            p.targetLocationName=loc.name;
        }
    }
    // Starší kapitoly ukládaly jen text a stav cíle. Novější mají i jeho ID.
    function restoreObjectives(saved,def) {
        if (!def || saved.completed || saved.failed) return;
        const old = Array.isArray(saved.objectives) ? saved.objectives : [];
        saved.objectives = def.objectives.map((goal,i)=>{
            const prev = (goal.id && old.find(o=>o?.id===goal.id)) ||
                (!old[i]?.id || !goal.id ? old[i] : null);
            return {...prev,...goal,completed:!!prev?.completed};
        });
    }
    function restoreGoals() {
        for (const t of state.timedQuests || []) {
            if (t) restoreObjectives(t,TIMED_QUESTS.find(q=>q.id===t.id));
        }
        for (const c of state.companions || []) {
            if (c?.activeQuest) restoreObjectives(c.activeQuest,
                COMPANION_QUESTS[c.id]?.chapters.find(q=>q.id===c.activeQuest.id));
        }
    }
    function gainTrust(id,amount,credit=true) {
        PPVztahy.write(id);
        const r = PPVztahy.rel(id), before = Number(r.trust) || 0;
        // Dřívější verze dovolovaly důvěru nad 100. Odměna ji nesmí snížit.
        const gain = Math.max(0,Math.min(amount,100-before));
        r.trust = before+gain;
        if (credit) r.quests=(r.quests || 0)+1;
        return gain;
    }
    function destination(npc,active,quest,ready) {
        if (ready && active.deliverTarget) return findNPCLocation(active.deliverTarget);
        if (!ready && (quest.requirement.travels || quest.requirement.explore || quest.requirement.deliver)) return null;
        if (!ready && active.id==='get_reading') return 'bucovice';
        if (!ready && quest.requirement.visit) return quest.requirement.visit;
        if (!ready && active.progress?.targetLocation) return active.progress.targetLocation;
        if (!ready && quest.requirement.rescue) return 'raider_camp';
        if (!ready && quest.requirement.artifact) return 'ruins_north';
        return PPVztahy.spot(npc);
    }
    function timedLocation(t,quest) {
        if (t.id==='deliver_medicine') return medicine(t)?'shelter':'hospital';
        if (t.id==='escape_horde') return 'shelter';
        return quest.location || quest.objectives.find(o=>o.type==='location')?.target || null;
    }
    function timedByDeadline() {
        const now = Date.now();
        return (state.timedQuests || []).filter(t=>t && !t.failed && !t.completed && now<t.endTime)
            .sort((a,b)=>a.endTime-b.endTime);
    }
    function treasure() {
        const t=state.treasureLocation;
        if (!t || !WORLD_LOCATIONS.some(l=>l.id===t.locationId)) return null;
        const minutes=Math.ceil((t.expiresAt-Date.now())/60000);
        if (!(minutes>0)) return null;
        return {type:'treasure',icon:'💎',name:en()?'Hidden cache':'Skrytý poklad',
            location:t.locationId,timer:minutes+' min',urgent:minutes<=5,color:'#efc268'};
    }
    function claimTreasure(arrivedAt) {
        const t=state.treasureLocation;
        if (!t || !here(t.locationId)) return;
        state.treasureLocation=null;
        if (!(arrivedAt<t.expiresAt)) {
            notifyWarning(en()?'Too late':'Příliš pozdě',en()?'The cache is empty.':'Skrýš je prázdná.');
            return;
        }
        // Stejná odměna za mapu i souřadnice z vysílače. Zásoby se započtou do sběru.
        const money=200+Math.floor(Math.random()*300);
        const pool=['metal','electronics','chemicals','gunpowder'];
        const key=pool[Math.floor(Math.random()*pool.length)];
        const count=3+Math.floor(Math.random()*5);
        addResource(key,count,true);
        state.stats.treasuresFound=(state.stats.treasuresFound || 0)+1;
        const payment=grantQuestReward({money});
        const reward=payment+' · '+tr(getResourceName(key))+' × '+count;
        const title=en()?'Treasure found':'Poklad nalezen';
        const loc=tr(PPVztahy.place(t.locationId));
        addLog(title+' · '+loc+' · '+reward,'💎');
        showModal('💎 '+title,`<div class="pr-diary"><strong>${loc}</strong><p>${reward}</p>
            <button type="button" class="btn" onclick="closeModal()">OK</button></div>`);
    }
    // Pouze balíček z nemocnice se předává automaticky. Vlastní antibiotika
    // se vždy předávají ručně a vyžadují běžící úkol.
    function onTimeReturn(t) {
        const w = state.world;
        return t?.id==='deliver_medicine' && t.parcel===true && !t.completed && !t.failed &&
            w.travelTo==='shelter' && !w.travelPaused && w.travelDuration>0 && w.travelStart>=t.startTime &&
            journeyEnd(w)<=Date.now() && journeyEnd(w)<t.endTime;
    }
    function arrivedHome() {
        const w = state.world;
        if (w.currentLocation!=='shelter' || w.traveling) return;
        const t = state.timedQuests?.find(onTimeReturn);
        if (t) t.deliveredAt = journeyEnd(w);
    }
    function active(t,now=Date.now()) {
        if (!t || t.failed || t.completed) return false;
        if (now<t.endTime) return true;
        return t.id==='deliver_medicine' && t.parcel===true && here('shelter') &&
            t.deliveredAt>=t.startTime && t.deliveredAt<t.endTime && t.deliveredAt<=now;
    }
    function running(id) {
        return state.timedQuests?.find(t=>t?.id===id && active(t));
    }
    const here = id => state.world.currentLocation===id && !state.world.traveling;
    const medicine = t => t.parcel || state.inv.some(i=>i.id==='antibiotics' || _questItemNameMatch(i,'antibiotics'));
    function pickup() {
        const t=running('deliver_medicine');
        if (!t || !here('hospital') || t.parcel) return;
        // Balíček je vázaný na konkrétní pokus. Nejde prodávat ani opakovaně vybírat.
        t.parcel=true;
        checkTimedQuestObjectives('item');
        addLog('V nemocnici jsi vyzvedl balíček antibiotik pro osadníka.');
        saveGame(true);
        notifySuccess('Léky vyzvednuty','Dones balíček do úkrytu.');
        renderFull();
    }
    function handOver() {
        const t=running('deliver_medicine');
        if (!t || !here('shelter') || !medicine(t)) return;
        checkTimedQuestObjectives('hand_over','deliver_medicine');
        if (t.completed) renderFull();
    }
    function combatGoal(id) {
        const rescue = id === 'rescue_hostage';
        const comp = !rescue && state.companions?.find(c=>!c.isDead && c.activeQuest?.id===id);
        const active = rescue ? running(id) : comp?.activeQuest;
        if (!active || !active.objectives?.[0]?.completed || active.objectives[1]?.completed) return;
        const def = rescue ? TIMED_QUESTS.find(t=>t.id===id) : COMPANION_QUESTS[comp.id]?.chapters.find(c=>c.id===id);
        const objective = def?.objectives[1];
        if (objective?.type !== 'combat' || !here(def.objectives[0].target)) return;
        return objective.enemies || [objective.target];
    }
    function fight(id) {
        const ids = combatGoal(id);
        if (!ids || isInCombat() || state.dungeon?.active || window._explore3D) return;
        const group = ids.map(e=>({...ENEMIES.find(a=>a.id===e)}));
        if (group.some(e=>!e.id)) return;
        closeModal();
        startCombatWithGroup(group,'normal',true);
    }
    function combatMatches(goal,kinds) {
        if (goal.target) return kinds.includes(goal.target);
        return goal.enemies?.some(id=>kinds.includes(id));
    }
    function companionTarget(comp,chapter) {
        const i=chapter.objectives.findIndex((o,i)=>!comp.activeQuest.objectives?.[i]?.completed);
        const goal=chapter.objectives[i];
        if (!goal) return null;
        if (goal.type==='item') return QUEST_ITEM_LOCATIONS[goal.target] || state.world.questItemSpawns?.[goal.target]?.location;
        if (goal.type==='combat') return chapter.objectives.slice(0,i).reverse().find(o=>o.type==='location')?.target;
        return goal.target;
    }
    function actions(id) {
        if (!here(id)) return '';
        if (id==='shelter') {
            const t=running('deliver_medicine');
            if (t && !t.parcel && medicine(t)) return renderActionButton('💊','Předat vlastní antibiotika (1 ks)','PPUkoly.handOver()','#687840');
        }
        if (id==='hospital') {
            const t=running('deliver_medicine');
            if (t && !t.parcel) return renderActionButton('💊','Vyzvednout léky','PPUkoly.pickup()','#687840');
        }
        if (id==='raider_camp') {
            const step=['rescue_hostage','dog_revenge'].find(combatGoal);
            if (step) return renderActionButton('⚔️','Porazit hlídku',`PPUkoly.fight('${step}')`,'#944628');
        }
        if (id==='underground_bunker' && combatGoal('warrior_redemption')) {
            return renderActionButton('⚔️',window.PP_LANG==='en'?'Face the mutant commander':'Vyzvat velitele mutantů',
                "PPUkoly.fight('warrior_redemption')",'#944628');
        }
        return '';
    }
    const en = () => window.PP_LANG==='en';
    const tr = value => escapeHtml(window.ppT?.(value) || value || '');
    function riddleCard() {
        const r = state.riddleQuest;
        if (!r || state.npcQuests?.[r.npcId]?.completed?.includes('solve_riddle')) return '';
        const npc = PPVztahy.find(r.npcId);
        if (!npc?.quests?.includes('solve_riddle') || !r.riddles?.length) return '';
        const done = r.current>=r.riddles.length;
        const button = done ? (en()?'See result':'Zobrazit výsledek') : (en()?'Continue riddles':'Pokračovat v hádankách');
        return `<article class="quest-card pr-diary" data-riddle>
            <small>${tr(npc.name)} · ${tr(PPVztahy.place(PPVztahy.spot(npc)))}</small>
            <strong>${tr(NPC_QUESTS.solve_riddle.name)} · ${r.current}/${r.riddles.length}</strong>
            <p>${en()?'Correct answers':'Správné odpovědi'} · ${r.correct} · ${en()?'Need at least 2':'Potřebuješ aspoň 2'}</p>
            <p>${PPSetkani.questRewards(NPC_QUESTS.solve_riddle.reward)}</p>
            ${PPVztahy.here(npc) ? `<button class="btn" type="button" onclick="showRiddle()">${button}</button>` : ''}
        </article>`;
    }
    function bonus(r) {
        const parts = [];
        if (r.money) parts.push(r.money+(en()?' coins':' peněz'));
        if (r.xp) parts.push(r.xp+' XP');
        if (r.karma) parts.push('Karma +'+r.karma);
        for (const [f,n] of Object.entries(r.reputation || {})) parts.push(tr(getFactionName(f))+' +'+n);
        if (r.items?.includes('rare_item')) parts.push(en()?'Rare or epic item':'Vzácný nebo epický předmět');
        if (r.companion) parts.push(en()?'New companion':'Nový společník');
        if (r.unlockNPC==='grateful_healer' && !state.settlement?.gratefulMedicHired)
            parts.push(en()?'One free medic · Settlers':'Jeden medik zdarma · Osadníci');
        if (r.achievement) parts.push(tr(getAchievementName(r.achievement)));
        if (r.title) parts.push(tr(r.title));
        return parts.join(' · ');
    }
    // Přehled otvírá přímo existující detaily, odměny a předání řeší původní akce.
    function journal() {
        const cards = [];
        function row(key, label, name, info, action, button) {
            cards.push(`<article class="quest-card pr-diary" data-mission="${key}">
                <small>${label}</small><strong>${tr(name)}</strong><p>${info}</p>
                ${action ? `<button class="btn" type="button" onclick="${action}">${button || (en()?'Details':'Podrobnosti')}</button>` : ''}
            </article>`);
        }
        const place = id => id ? tr(PPVztahy.place(id)) : '';
        for (const a of timedByDeadline()) {
            const q = TIMED_QUESTS.find(q=>q.id===a.id);
            if (!q) continue;
            const i = a.objectives.findIndex(o=>!o.completed);
            const left = Math.max(1,Math.ceil((a.endTime-Date.now())/60000));
            row(q.id,(en()?'Time left':'Zbývá')+' · '+Math.floor(left/60)+' h '+left%60+' min',q.name,
                place(timedLocation(a,q))+'<br>'+tr(q.objectives[i]?.text),`showTimedQuestDetail('${q.id}')`);
        }
        const cache=treasure();
        if (cache) row(cache.type,(en()?'Time left':'Zbývá')+' · '+cache.timer,cache.name,
            place(cache.location)+'<br>'+(en()?'Arrive in time to collect coins and supplies automatically.':
                'Doraz včas a automaticky získáš peníze a suroviny.'));
        for (const q of DETECTIVE_QUESTS) {
            const dq=state.detectiveQuests?.[q.id];
            if (!dq || dq.solved) continue;
            const count=dq.cluesFound?.length || 0;
            row(q.id,(en()?'Clues':'Stopy')+' · '+count+'/'+q.requiredClues,q.name,
                count>=q.requiredClues ? (en()?'You can accuse a suspect.':'Můžeš obvinit podezřelého.') :
                    place(_detClueLocs(q,dq)[0]?.loc.id),`showDetectiveQuestStatus('${q.id}')`);
        }
        for (const c of state.companions || []) {
            if (c.isDead || !c.activeQuest) continue;
            const q=COMPANION_QUESTS[c.id]?.chapters.find(q=>q.id===c.activeQuest.id);
            if (!q) continue;
            const next=q.objectives.find((o,i)=>!c.activeQuest.objectives?.[i]?.completed);
            row(q.id,escapeHtml(c.name),q.title,place(companionTarget(c,q))+'<br>'+tr(next?.text),"showQuestTrackerDetail('companion')");
        }
        const job=state.bounties?.active?.[0];
        const b=job && BOUNTIES.find(b=>b.id===job.id);
        if (b) {
            const progress=Math.min(b.amount,Math.max(0,getBountyProgress(job)));
            const where=progress>=b.amount ? (en()?'Turn in at the Bučovice board.':'Odevzdej na nástěnce v Bučovicích.') : tr(b.desc);
            row(b.id,(en()?'Bounty board':'Nástěnka')+' · '+progress+'/'+b.amount,b.name,
                where+'<br>'+bonus(b.reward),here('bucovice')?'showBucoviceBounties()':'',en()?'Open board':'Otevřít nástěnku');
        }
        return cards;
    }
    function timedButton(t,q,i) {
        if (!running(t.id) || state.world.traveling || isInCombat()) return '';
        const o=q.objectives[i];
        if (!o) return '';
        const btn = (label,call) => `<button class="btn" type="button" style="width:100%;margin-top:.5rem" onclick="${call}">${label}</button>`;
        if (t.id==='deliver_medicine' && !t.parcel) {
            if (here('shelter') && medicine(t)) return btn(en()?'Hand over my antibiotics (1)':'Předat vlastní antibiotika (1 ks)','PPUkoly.handOver()');
            if (here('hospital')) return btn(en()?'Pick up medicine':'Vyzvednout léky',"PPUkoly.pickup();showTimedQuestDetail('deliver_medicine')");
        }
        if (o.type==='combat' && combatGoal(t.id)) return btn(en()?'Defeat the patrol':'Porazit hlídku',`PPUkoly.fight('${t.id}')`);
        if (o.type==='interact' && here(timedLocation(t,q))) return btn(tr(o.text),`completeInteractObjective('${o.id}')`);
        return '';
    }
    return {snapshot,cargoNote,route,recordStop,stopList,ensureTarget,restoreGoals,gainTrust,treasure,claimTreasure,
        onTimeReturn,arrivedHome,active,
        journal,riddleCard,bonus,timedButton,timedByDeadline,combatMatches,companionTarget,destination,
        timedLocation,collected,stock,take,deliver,victory,visit,explored,running,medicine,pickup,handOver,fight,actions};
})();
