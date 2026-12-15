// Městské příběhy. Pozvání je součástí vztahu s Rosou, nezabírá místo pro běžný úkol.
window.PPPribeh = (() => {
    'use strict';
    const V = PPVztahy, rosa = 'fortune_rosa';
    const inTown = () => state.world.currentLocation === 'bucovice' && !state.world.traveling;
    const card = () => V.life(rosa).pubCard;
    const task = () => ({invited:'Rosa · Otočit kartu',turned:'Rosa · Vrátit kartu'})[card()] || '';
    const reading = q => q?.id === 'get_reading' && (q.progress?.visited || card() === 'done');
    function claim() {
        if (!inTown() || !V.here(V.find(rosa)) || !reading(state.npcQuests?.[rosa])) return;
        closeModal();
        completeNPCQuest(rosa);
    }
    function invitation() {
        if (card() === 'done') return 'Dveře jsou pořád otevřené. Tentokrát si v hospodě vyložíme karty jen tak.';
        if (card() === 'turned') return 'Tu kartu se dveřmi mi ještě vrať. Potkáme se u našeho stolu v hospodě.';
        if (!card() && inTown()) {
            V.touch(rosa);
            V.write(rosa).pubCard = 'invited';
            V.remember(rosa, 'Pozvání do hospody U Starého Bunkru');
            addLog('Rosa tě čeká u stolu v hospodě U Starého Bunkru.');
            saveGame(true);
        }
        return 'Cesta a za ní otevřené dveře. Další kartu otočíš ty. Mám ji v hospodě, pojď dál.';
    }
    function table() {
        if (!inTown()) return '';
        const step = card(), done = step === 'done';
        // Před zavedením pozvánek zůstával ve starších hrách jen počet návštěv.
        // I při přímém vstupu nabídne Rosa místo u stolu.
        if (!V.here(V.find(rosa))) return '<p class="pr-note">Rosa je teď jinde. '+escapeHtml(V.activity(V.find(rosa)))+'.</p>';
        const label = done ? 'Promluvit s Rosou' : step === 'turned' ? 'Vrátit kartu Rose' : 'Otočit kartu';
        const text = done ? 'Výklad dokončen' : step === 'turned' ? 'Rosa čeká na svou kartu' :
            step ? 'Máš tu slíbenou kartu.' : 'Přisedni si. Jedna karta čeká na tebe.';
        return `<section class="pr-table pa-no-icons">
            ${PPSetkani.portrait(rosa)}<div><strong>Kartářka Rosa</strong><p>${text}</p></div>
            <button type="button" class="btn" data-card="${step || 'new'}"
                onclick="${done ? "closeModal(); showNPCDetail('fortune_rosa')" : step === 'turned' ? "PPPribeh.finish()" : "PPPribeh.turn()"}">${label}</button>
            ${reading(state.npcQuests?.[rosa]) ? '<button type="button" class="btn" data-card="claim" onclick="PPPribeh.claim()">Odevzdat úkol · Získej čtení</button>' : ''}
            ${step === 'turned' ? '<button type="button" class="btn" onclick="PPPribeh.read()">Prohlédnout kartu</button>' : ''}
        </section>`;
    }
    function turn() {
        if (!inTown() || !V.here(V.find(rosa)) || card() === 'done') return;
        if (card() === 'turned') return read();
        V.touch(rosa);
        V.write(rosa).pubCard = 'turned';
        addLog('Otočil jsi kartu Otevřené dveře. Vrať ji Rose v hospodě.');
        saveGame(true);
        read();
    }
    function read() {
        if (!inTown() || card() !== 'turned') return;
        showModal('Kartářka Rosa', `<section class="pr-reading pa-no-icons">
            <div class="pr-card"><span>VII</span><strong>Otevřené dveře</strong></div>
            <p>„Vidíš tu tenkou čáru na prahu? To je cesta zpátky. Lidi se mě vždycky ptají, kam je dveře zavedou. Málokoho napadne zeptat se, kdo na ně doma čeká.“</p>
            <button type="button" class="btn" data-card="return" onclick="PPPribeh.finish()">Vrátit kartu Rose</button>
            <button type="button" class="btn" onclick="visitBucoviceTavern()">Zpět do hospody</button>
        </section>`);
    }
    function finish() {
        if (!inTown() || !V.here(V.find(rosa)) || card() !== 'turned') return;
        V.write(rosa).pubCard = 'done';
        const before = V.trust(rosa);
        V.react(rosa,'Výklad v hospodě · Otevřené dveře',{trust:5});
        const gain = V.trust(rosa) - before;
        addLog('Rosa si vzala kartu zpět. Výklad dokončen.');
        saveGame(true);
        visitBucoviceTavern();
        notifySuccess('Karta vrácena', gain ? 'Rosa · důvěra +'+gain : 'Rosa ti už plně důvěřuje.');
    }

    const parts = ['plutonium_core','quantum_stabilizer','fusion_cell','genesis_ai_module'];
    const has = id => state.inv?.some(i => i.id === id);
    const ready = () => state.mainQuest?.currentQuest === 'final_choice' && inTown() && !state.storyKarma?.ending && !state.mainQuest?.storyComplete && parts.every(has);
    const endingId = () => {
        const id = state.storyKarma?.ending;
        return id === 'kory' ? 'dark' : id === 'koudy' ? 'hope' : id;
    };
    // Kořist a úkol dosud používaly stejné ID. Stará oprava inventáře měnila
    // typ i název, ale nechávala příznak cantDrop. Přebytek ve směsném stohu je kořist.
    function migrateModule() {
        const key = 'genesis_ai_module';
        const pending = state.world?.questItems;
        if (pending?.old_bunker === 'ai_module') pending.old_bunker = key;
        if (!Array.isArray(state.inv)) return;
        for (const [index,item] of state.inv.entries()) {
            if (item?.id !== 'ai_module' || (item.type !== 'quest' && !item.cantDrop)) continue;
            const extra = (item.count || 1) - 1;
            state.inv[index] = {...QUEST_ITEMS.find(i=>i.id===key), count:1};
            if (extra > 0) state.inv.push({...ITEMS.find(i=>i.id==='ai_module'), count:extra});
        }
    }
    // Pokud ve staré hře po dokončení kapitoly chybí díl, vrať ho na původní místo.
    function missingPart(location) {
        const mq = state.mainQuest;
        if (mq?.currentQuest !== 'final_choice' || mq.storyComplete || state.storyKarma?.ending) return;
        return MAIN_QUESTS.find(q => q.spawnItem && parts.includes(q.spawnItem.id) &&
            (!location || q.spawnItem.location === location) && !has(q.spawnItem.id))?.spawnItem;
    }
    function restorePart(location) {
        if (!location || state.world.currentLocation !== location || state.world.traveling) return;
        const part = missingPart(location);
        if (part) (state.world.questItems ||= {})[location] ||= part.id;
    }
    function targetAt(location) {
        if (!location || state.world.currentLocation !== location || state.world.traveling || state.mainQuest?.storyComplete) return;
        const target = missingPart(location) || getCurrentQuest()?.spawnItem;
        if (target?.location === location && !has(target.id)) return target;
    }
    function collectAtEntrance(location) {
        const target = targetAt(location);
        if (!target || !DUNGEON_FLOORS[location] || isInCombat() || state.dungeon?.active || window._explore3D) return;
        (state.world.questItems ||= {})[location] = target.id;
        updateQuestProgress('location', location);
        pickupQuestItem(target.id);
    }
    function finalAction() {
        const en = window.PP_LANG === 'en', missing = missingPart();
        const hint = missing ? (en ? 'Pick up at entrance' : 'Vzít u vstupu')+' · '+V.place(missing.location)
            : !ready() ? (en ? 'Return to Bučovice' : 'Vrať se do Bučovic') : '';
        return `<div class="pr-diary">${hint ? '<p>'+escapeHtml(hint)+'</p>' : ''}
            <button type="button" class="btn" onclick="showStoryKarma()">${ready()
            ? (en ? 'Choose the fate of Genesis' : 'Rozhodnout o osudu Genesis')
            : (en ? 'Check Genesis parts' : 'Zkontrolovat součástky Genesis')}</button></div>`;
    }
    const endings = {
        dark: ['Temný konec','Kory spustil očistu. Starý svět se už nevrátí.'],
        hope: ['Konec naděje','Koudy zahájil obnovu. V pustině se znovu objevuje život.'],
        neutral: ['Neutrální konec','Zničil jsi všechny součástky. O osudu pustiny teď rozhodnou její obyvatelé.']
    };
    function genesis() {
        const k = state.storyKarma || {}, q = getCurrentQuest();
        const ending = endings[endingId()];
        const diff = (k.kory || 0) - (k.koudy || 0);
        const title = ending ? ending[0] : diff === 0 ? 'Nerozhodnuto' : 'Převaha · '+(diff > 0 ? 'Kory' : 'Koudy');
        const brother = (id,name) => `<div class="pr-brother ${id}">${PPSetkani.portrait(id)}
            <div><strong>${name}</strong><span>Karma ${V.sign(Number(k[id]) || 0)}</span></div></div>`;
        const chosen = k.ending === 'dark' || k.ending === 'kory' ? 'Korymu' : 'Koudymu';
        const progress = parts.filter(has).length;
        const goal = q?.objectives.find(o => o.type === 'item' ? !has(o.target) : !state.mainQuest?.questProgress?.[o.id]);
        const nextPart = missingPart() || q?.spawnItem;
        const hint = ending ? ending[1] : progress === 4 ? (ready() ? 'Vyber, co se stane s projektem. Volbu ještě potvrdíš.' : 'Vrať se se součástkami do Bučovic.') :
            nextPart && !has(nextPart.id) ? 'Další cíl · '+V.place(nextPart.location)+' — '+QUEST_ITEMS.find(i=>i.id===nextPart.id).name :
            goal?.text || q?.description || 'Pokračuj podle deníku úkolů.';
        showModal('Projekt Genesis', `<section class="pr-genesis pa-no-icons">
            <div class="pr-cover"><small>${ending ? 'Příběh dokončen' : 'Hlavní příběh · Karma'}</small><strong>${title}</strong></div>
            <div class="pr-pair">${brother('koudy','Koudy')}${brother('kory','Kory')}</div>
            <div class="pr-gauge" aria-hidden="true"><i style="left:${V.clamp(50+diff/2)}%"></i></div>
            ${ending ? `<div class="pr-count">Součástky ${k.ending === 'neutral' ? 'zničeny' : 'předány '+chosen}<b>4 / 4</b></div>` :
            `<div class="pr-count">Součástky v batohu<b>${progress} / 4</b></div>
            <ul>${parts.map(id=>`<li class="${has(id)?'pr-got':''}"><span>${QUEST_ITEMS.find(i=>i.id===id).name}</span><small>${has(id)?'Získáno':'Chybí'}</small></li>`).join('')}</ul>`}
            <p class="pr-note">${escapeHtml(hint)}</p>
            ${ready() ? `<div class="pr-choices"><button class="btn" onclick="showFinalChoice('koudy')">Koudy</button>
                <button class="btn" onclick="showFinalChoice('kory')">Kory</button><button class="btn" onclick="showFinalChoice('destroy')">Zničit</button></div>` : ''}
            <button type="button" class="btn" onclick="closeModal()">Zavřít</button>
        </section>`);
    }
    return {task,invitation,table,turn,read,finish,ready,genesis,parts,reading,claim,missingPart,restorePart,endingId,migrateModule,targetAt,collectAtEntrance,finalAction};
})();
