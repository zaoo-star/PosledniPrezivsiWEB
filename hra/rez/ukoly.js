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
    function deliver(amount) {
        if (total(state.resources)<amount) return false;
        for (const key of supplies) {
            const take = Math.min(amount,state.resources[key] || 0);
            if (take) state.resources[key] -= take;
            amount -= take;
            if (!amount) break;
        }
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
        checkTimedQuestObjectives('combat_victory',state.world.currentLocation,mission);
        checkCompanionQuestObjectives('combat_victory',state.world.currentLocation);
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
    function destination(npc,active,quest,ready) {
        if (ready && active.deliverTarget) return findNPCLocation(active.deliverTarget);
        if (!ready && active.id==='get_reading') return 'bucovice';
        if (!ready && quest.requirement.visit) return quest.requirement.visit;
        if (!ready && active.progress?.targetLocation) return active.progress.targetLocation;
        return PPVztahy.spot(npc);
    }
    function timedLocation(t,quest) {
        if (t.id==='deliver_medicine') return medicine(t)?'shelter':'hospital';
        if (t.id==='escape_horde') return 'shelter';
        return quest.location || quest.objectives.find(o=>o.type==='location')?.target || null;
    }
    function running(id) {
        return state.timedQuests?.find(t=>t.id===id && !t.failed && !t.completed && Date.now()<t.endTime);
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
    function fight(id) {
        if (!here('raider_camp') || isInCombat()) return;
        const hostage = id==='rescue_hostage', def=hostage ? running(id) :
            state.companions?.find(c=>!c.isDead && c.activeQuest?.id===id)?.activeQuest;
        if (!def || !['rescue_hostage','dog_revenge'].includes(id) || !def.objectives[0].completed || def.objectives[1].completed) return;
        const ids = def.objectives[1].enemies;
        const group = ids.map(e=>({...ENEMIES.find(a=>a.id===e)}));
        closeModal();
        startCombatWithGroup(group,'normal',true);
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
            const q=running('rescue_hostage');
            const dog=state.companions?.find(c=>!c.isDead && c.activeQuest?.id==='dog_revenge')?.activeQuest;
            const step=[q,dog].find(t=>t?.objectives[0].completed && !t.objectives[1].completed);
            if (step) return renderActionButton('⚔️','Porazit hlídku',`PPUkoly.fight('${step.id}')`,'#944628');
        }
        return '';
    }
    return {destination,timedLocation,collected,stock,take,deliver,victory,visit,explored,running,medicine,pickup,handOver,fight,actions};
})();
