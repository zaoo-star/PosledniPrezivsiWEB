/* Dobrovolná součást Průvodce přeživšího. Nemění jeho úkoly, odměny ani inventář. */
window.PPFieldGuide = (() => {
    'use strict';
    const en = () => window.PP_LANG === 'en';
    const t = (cs, english) => en() ? english : cs;
    const living = () => (state.companions || []).filter(c => c && !c.isDead);
    const safe = value => String(value ?? '').replace(/[&<>"']/g, ch =>
        ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
    const art = c => c && typeof CV2_COMP_ART !== 'undefined' && CV2_COMP_ART.has(c.id)
        ? 'img/vypravy/boj_' + c.id + '.webp' : 'rez/ui/diary.webp';
    const n = v => Math.max(0, Math.round(Number(v) || 0));
    const total = 6;
    const first = new WeakSet();
    let selected = null, page = 0, origin = 'team';
    const progress = () => state.guide?.buddyLesson;
    function remember(phase, step, save = true) {
        const g = state.guide;
        if (!g || typeof g !== 'object' || (g.buddyLesson?.phase === phase && g.buddyLesson?.step === step)) return;
        g.buddyLesson = { phase, step };
        if (save && typeof saveGame === 'function') saveGame(true);
    }

    // Nedohánět výzvu v rozehrané hře. Zachytit první přijetí bez ohledu na zdroj.
    function observe(joined = false) {
        const g = state.guide;
        if (!g?.enabled || g.buddyLesson || g.done?.companion) return;
        if (!state.companions?.length) { first.add(g); return; }
        if ((joined || first.has(g)) && living().length) remember('offer', 0, false);
    }
    function pending() {
        const g = state.guide;
        return g?.enabled && !g.minimized && ['offer','locate'].includes(progress()?.phase)
            && living().length > 0;
    }
    const button = (label, action, style = '') =>
        `<button type="button" class="pa-no-icons pg-btn ${style}" onclick="PPFieldGuide.${action}">${label}</button>`;

    function prompt(bar, css) {
        if (!pending()) return false;
        const locating = progress().phase === 'locate';
        const direct = state.guide.coachOff;
        const lead = living()[0];
        const heading = locating ? (window._hudExpanded ? t('Společníci','Companions') : t('Více statistik','More stats'))
            : t('První společník','First companion');
        const text = locating ? t('Klepni na zlatý rámeček.','Tap the gold frame.') :
            t('Jak se o něj starat?','How do I care for them?');
        delete bar.dataset.task;
        bar.classList.add('pg-prompt');
        bar.style.cssText = css + 'display:flex';
        bar.onclick = null;
        bar.title = '';
        const key = [heading,lead.id,locating,direct,en()].join('|');
        if (bar.dataset.pgKey !== key) {
            bar.dataset.pgKey = key;
            bar.innerHTML = `<img alt="" src="${art(lead)}"><div><strong>${heading}</strong><small>${text}</small></div>` +
                button(locating ? t('Otevřít','Open') : t('Ukázat','Show'), locating ? 'team()' : 'locate()', 'pg-main') +
                button(t('Později','Later'), 'later()', 'pg-later');
        }
        return true;
    }
    function locate() {
        if (!pending()) return;
        if (state.guide.coachOff) return open('team');
        remember('locate', 0);
        _guideRenderBar();
        _guideCoachTick();
    }
    function later() {
        remember('paused', 0);
        _guideRenderBar();
        _guideCoachTick();
    }
    function target() {
        if (!pending() || progress().phase !== 'locate' || _cModalOpen()) return null;
        const expanded = window._hudExpanded;
        const el = _cq(expanded ? '#hudGrid [onclick*="showCompanionsInfo"]' : '#statusBars [onclick*="_hudExpanded"]');
        if (!el) return null;
        return {el, title: expanded ? t('Společníci','Companions') : t('Více statistik','More stats'),
            text: expanded ? t('Tady uvidíš zdraví celé družiny.','View the health of your party here.') :
                t('Rozbal přehled nahoře.','Expand the panel at the top.')};
    }

    function entry(place) {
        const phase = progress()?.phase;
        if (place === 'team' && pending() && phase === 'locate') {
            selected = living()[0];
            origin = 'team';
            page = 0;
            return `<div id="pg-lesson">${lesson()}</div>`;
        }
        const resume = phase === 'reading' && progress().step > 0 && progress().step < total;
        const fallen = !living().length && state.companions?.some(c => c.isDead);
        return `<button class="pa-no-icons pg-entry" type="button" onclick="PPFieldGuide.open('${place}')">
          <img alt="" src="${art(living()[0])}"><span><strong>${t('Péče o společníky','Companion care')}</strong>
          <small>${resume ? t('Pokračovat od kroku ','Resume at step ') + (n(progress().step) + 1) + '/' + total :
            fallen ? t('Jak oživit padlého parťáka','How to revive a fallen companion') : t('Krmení, batoh, dovednosti a oživení','Feeding, packs, skills and revival')}</small></span><i aria-hidden="true">›</i></button>`;
    }
    function team() {
        showCompanionsInfo();
        const modal = document.querySelector('#modal.show #modalContent');
        if (modal) modal.scrollTop = 0;
    }
    function entered() {
        if (!document.querySelector('#modal.show #pg-lesson')) return;
        if (progress()?.phase === 'locate') remember('reading', 0);
        _guideRenderBar();
        _guideCoachTick();
        document.getElementById('modalContent').scrollTop = 0;
    }
    function open(from) {
        origin = from;
        selected = living()[0] || state.companions?.[0] || null;
        page = progress()?.phase === 'reading' ? Math.min(total-1, n(progress().step)) : selected?.isDead ? total-1 : 0;
        display();
        if (progress()?.phase !== 'done') remember('reading', page);
    }
    function display() {
        showModal(t('Péče o společníky','Companion care'), `<div id="pg-lesson">${lesson()}</div>`);
        entered();
    }
    function choose(index) {
        selected = (state.companions || [])[Number(index)] || null;
        draw();
    }
    function draw() {
        const root = document.querySelector('#modal.show #pg-lesson');
        if (!root) return;
        root.innerHTML = lesson();
        document.getElementById('modalContent').scrollTop = 0;
    }
    function move(delta) {
        if (page + delta >= total) {
            remember('done', 0);
            back();
            return;
        }
        page = Math.max(0,page + delta);
        if (progress()?.phase !== 'done') remember('reading',page);
        draw();
    }
    function back() {
        const fn = origin === 'book' ? showGuideModal : origin === 'help' ? showGameHelp : showCompanionsInfo;
        fn();
        const modal = document.getElementById('modalContent');
        if (modal) modal.scrollTop = 0;
    }
    function active() {
        const list = state.companions || [];
        return list.find(c => c === selected || (selected?.uniqueId && c.uniqueId === selected.uniqueId)) ||
            living()[0] || list[0] || null;
    }
    // Otevírá jen běžné nabídky. Krmení, přesuny i utracení bodů vždy potvrzuje hráč ve hře.
    function tool() {
        const c = active();
        const go = {1: showFeedCompanionDialog, 3: showCompanionInventory, 4: showCompanionSkillTree}[page];
        if (!c || c.isDead || !go) return draw();
        go(c.uniqueId || c.id);
        const modal = document.querySelector('#modal.show #modalContent');
        if (modal && !modal.querySelector('#pg-lesson')) {
            modal.insertAdjacentHTML('afterbegin', button(t('← Zpět k návodu','← Back to guide'), 'display()', 'pg-return'));
            modal.scrollTop = 0;
        }
    }
    function lesson() {
        const c = active(), list = state.companions || [];
        const alive = c && !c.isDead;
        const trust = Math.min(100,n(c?.loyalty));
        const name = safe(c?.name || t('Tvoje družina','Your party'));
        const headline = c ? (alive ? `${n(c.hp)} / ${n(c.maxHp)} HP  ·  ${t('Loajalita','Loyalty')} ${trust}/100` :
           t('Padlý společník','Fallen companion')) : t('První setkání','First meeting');
        const space = alive && page === 3 ? Math.max(0,getCompanionMaxCarry(c)-getCompanionCurrentWeight(c)).toFixed(1) : '';
        const next = [25,50,75,100].find(x => x > trust);
        const slots = getMaxCompanions();
        const level = [3,5,7,10][slots-1];
        const missing = alive ? Math.max(0, n(c.maxHp)-n(c.hp)) : 0;
        const info = [
            [t('Kde najdu družinu?','Where is my party?'),
             t('Nahoře rozbal <b>Více statistik</b> a klepni na <b>Společníci</b>. U každého uvidíš životy, loajalitu i jeho vlastní batoh.',
               'Expand <b>More stats</b> at the top and tap <b>Companions</b> for health, loyalty and packs.'),
             c ? t('Obsazená místa v družině · ' + living().length + '/' + slots + '. ', 'Party slots filled · ' + living().length + '/' + slots + '. ') +
                 (level ? t('Další místo získáš na úrovni ' + level + '.', 'Next slot at level ' + level + '.') : t('Ve skupině může být až pět parťáků.', 'Your party can have up to five companions.')) :
             t('Na první cestě potkáš psa. Volbou „Vzít k sobě“ se přidá zdarma. „Odložit“ nechá možnost dalšího setkání.', 'On your first trip you meet a dog. Adopt for free or postpone for a chance to meet again.')],
            [t('Krmení a léčení','Food and healing'),
             (alive ? (missing ? t('Do plného zdraví chybí ' + missing + ' HP. ', 'Missing ' + missing + ' HP. ') :
                 t('Parťák má plné zdraví. ', 'Your companion is at full health. ')) : '') +
               t('V nabídce <b>Krmit</b> zkontroluj zásoby. Při plném zdraví si je můžeš schovat na později.',
                 'Check supplies under <b>Feed</b>. At full health you can save them for later.'),
             t('I po krmení nech na každých 24 hodin jedno jídlo a jednu vodu. Hra je bere nejdřív z batohu parťáka, pak z tvé výbavy.',
               'Leave one food and one water per day. The game checks their pack first, then your inventory.'), t('Otevřít krmení','Open feeding')],
            [t('Jak roste loajalita?','How does loyalty grow?'),
             t('Za podané jídlo získá parťák obvykle <b>3 body</b>, za vodu <b>2 body</b>. Při dosažení 25, 50 a 75 bodů získá i bod dovednosti.',
               'Feeding usually adds <b>3 points</b> and water adds <b>2</b>. At 25, 50 and 75 your companion gains a skill point.'),
             t('Při 100 bodech přežije parťák jednou za boj smrtelný zásah s 1 životem.', 'At 100 your companion survives one fatal hit per fight with 1 HP.') +
                 (alive && next ? t(` K další hranici chybí ${next-trust} b.`,` Next milestone in ${next-trust} pts.`) : '')],
            [t('Co dát do batohu?','What goes in the pack?'),
             t('Otevři <b>Batoh</b>. Tlačítkem <b>Dát</b> předáš vlastní předmět. Tlačítkem <b>Vzít</b> ho získáš zpět.',
               'Open <b>Pack</b>. Use <b>Give</b> to transfer an item and <b>Take</b> to move it back.'),
             (alive ? t(`Volné místo je ${space.replace('.',',')} kg. `,`Free space is ${space} kg. `) : '') +
               t('Nech tu parťákovi denní zásoby. Pokud se nevejdou, vezmi od něj něco těžšího zpátky.', 'Leave daily supplies here. Stay within the weight limit.'),t('Otevřít batoh','Open pack')],
            [t('Dovednosti v boji','Combat skills'),
             t('Parťák získává zkušenosti v boji. Klepni na <b>Skill</b>. Zlatý rámeček označuje dovednost, kterou se může naučit.',
               'Your companion gains experience in combat. Open <b>Skill</b>. Available skills have a gold border.'),
             (alive ? t(`Volné body dovedností (SP) · ${n(c.skillPoints)}. `,`Available skill points (SP) · ${n(c.skillPoints)}. `) : '') +
               t('U zamčené dovednosti zkontroluj úroveň a předchozí stupně.', 'For a locked skill check its level and prerequisites.'),t('Otevřít dovednosti','Open skills')],
            [t('Když parťák padne','If a companion falls'),
             t('Vrať se podle mapy do <b>Úkrytu</b>. V nabídce akcí na mapě klepni na <b>Oživit</b>. Před platbou uvidíš cenu i jméno.',
               'Go back to the <b>Shelter</b> on the map. Choose <b>Revive</b> in the map actions. Check the name and price before paying.'),
             t('Na oživení potřebuješ volné místo v družině. Parťák se vrátí s plným zdravím. Rozloučení je trvalé.',
               'Revival requires an empty party slot and restores full health. Saying goodbye is permanent.')]
        ][page];
        const pick = list.length>1 ? `<select class="pg-pick" aria-label="${t('Společník','Companion')}" onchange="PPFieldGuide.choose(this.value)">${
            list.map((v,i)=>`<option value="${i}" ${c===v?'selected':''}>${safe(v.name || v.id)}</option>`).join('')
        }</select>` : `<strong>${name}</strong>`;
        return `<section class="pg-card">
            <div class="pg-hero"><img src="${art(c)}" alt=""><div><small>${t('Družina','Party')} · ${page+1} / ${total}</small>${pick}<span>${headline}</span></div></div>
            <div class="pg-meter" aria-hidden="true">${Array.from({length:total},(_,i)=>`<i class="${i<=page?'lit':''}"></i>`).join('')}</div>
            <div class="pg-reading" aria-live="polite"><h3>${info[0]}</h3><p>${info[1]}</p><p class="pg-aside">${info[2]}</p></div>
            ${info[3] && alive ? button(info[3],'tool()','pg-open') : ''}
            <div class="pg-nav">${button(page ? t('Zpět','Back') : t('Později','Later'),page ? 'move(-1)' : 'back()')}
            ${button(page===total-1 ? t('Hotovo','Done') : t('Další','Next'),'move(1)','pg-main')}</div>
            ${page ? button(t('Zavřít návod','Close guide'),'back()','pg-exit') : ''}
        </section>`;
    }
    // První výprava používá stejné kroky i odměny jako kniha, včetně starších uložených her.
    function welcome() {
        const ready = state.equipped?.weapon;
        return `<section class="pg-start" data-noi18n>
            <div class="pg-cover"><span>${t('První kroky','First steps')}</span><strong>${t('Než vyrazíš','Before you head out')}</strong></div>
            <p>${ready ? t('Základní výbavu už máš na sobě. V batohu na tebe čeká první volba.',
                'Your starting gear is equipped. Your first choice awaits in your pack.') :
                t('Začni ve Výbavě. V batohu najdeš věci na první cestu.','Open Gear to find supplies for your first trip.')}</p>
            <ol>
             <li><img src="rez/ui/pouch.webp" alt=""><span>${t('Otevři Výbavu a vyber si nástroj zdarma.','Open Gear and choose a free tool.')}</span></li>
             <li><img src="rez/ui/diary.webp" alt=""><span>${t('V Deníku vědce najdeš první stopu. Můžeš si ho přečíst i později.','The scientist’s diary holds your first clue. You can read it later.')}</span></li>
             <li><img src="rez/ui/atlas.webp" alt=""><span>${t('Na mapě vyber sousední místo. Cesta začne až po potvrzení.','Pick a nearby location on the map. Travel starts when you confirm.')}</span></li>
            </ol>
            <small>${t('Klepnutím na úkol nad spodní lištou otevřeš průvodce.','Tap the task above the bottom bar to open the guide.')}</small>
            <footer>
              <button type="button" class="pg-btn pa-no-icons" onclick="closeModal();showTutorial(0)">${t('Celá příručka','Handbook')}</button>
              ${button(t('Jdeme na to','Let’s go'),'begin()','pg-main')}
            </footer></section>`;
    }
    function begin() {
        closeModal();
        guideTick();
        _guideCoachTick();
    }
    function tools() {
        const bow = state.inv.some(i => i.id === 'bow');
        const def = ITEMS.find(i => i.id === 'bow');
        const choice = (id, name, text, caption) =>
            `<button type="button" class="pg-choice pa-no-icons" onclick="chooseStarterTool('${id}')">
                ${itemIcon(id, '', '3.2rem')}<span><strong>${name}</strong><span>${text}</span><small>${caption}</small></span></button>`;
        return `<section class="pg-tools" data-noi18n>
            <p>${bow ? t('Luk už máš. S krumpáčem můžeš těžit rudu. Můžeš si také vzít druhý luk se šípy.',
              'You already have a bow. Choose the pickaxe to mine ore, or take a spare bow with arrows.') :
              t('Vyber si jeden nástroj zdarma. Druhý můžeš později najít nebo vyrobit.',
              'Choose one free tool. You can find or craft the other later.')}</p>
            ${choice('bow',bow ? t('Druhý luk','Spare bow') : t('Luk','Bow'),t('Lov zvěře v lesích a na pláních.','Hunt game in forests and on the plains.'),
                 t('Poškození ','Damage ')+def.damage+t('  ·  20 šípů','  ·  20 arrows'))}
            ${choice('pickaxe',t('Krumpáč','Pickaxe'),t('Těžba v horách a dolech.','Mine in mountains and mines.'),t('Kámen, kov a vzácné rudy','Stone, metal and rare ores'))}
            <small>${t('Klepnutím výběr potvrdíš.','Tap a tool to confirm your choice.')}</small>
        </section>`;
    }
    // Stejné zaokrouhlení jako při skutečné spotřebě, včetně načatých lahví.
    function portion() {
        let choice=null, supplies=false;
        for (const [idx,item] of state.inv.entries()) {
            if (!item || !['hunger','thirst'].includes(item.effect)) continue;
            supplies=true;
            const level=state.status[item.effect];
            const amount=Math.max(1,Math.round((item.value || 30)/4));
            if (level+amount>100 || choice && level>=choice.level) continue;
            choice={idx,level,drink:item.effect==='thirst'};
        }
        if (!choice) return {text:supplies ?
            t('Počkej, až se vejde čtvrt porce. Nepřekroč 100 %.','Wait until a quarter portion fits. Stay at or below 100%.') :
            t('Na mapě najdi jídlo nebo naber vodu.','Find food or draw water on the map.')};
        choice.text=choice.drink ?
            t('Výbava → Vypít → ¼ porce','Gear → Drink → ¼ portion') :
            t('Výbava → Sníst → ¼ porce','Gear → Eat → ¼ portion');
        return choice;
    }
    function route(step) {
        const w = state.world;
        switch (step.id) {
            case 'open_inv': return t('Dole klepni na Výbavu.','Tap Gear on the bottom bar.');
            case 'equip_weapon': if (state.guide?.toolLesson) return t('Vyber si bezplatný nástroj ve Výbavě.','Choose a free tool in Gear.'); break;
            case 'travel':
                if (w?.traveling) return t('Cesta běží i po zavření hry.','Travel continues while the game is closed.');
                return state.activeTab==='map' ? t('Klepni na sousední místo a ověř čas cesty.','Tap a nearby location to check travel time.') :
                    t('Dole otevři Mapu a vyber sousední místo.','Open Map and choose a nearby location.');
            case 'explore':
                if (w?.traveling) return t('Po příjezdu si na mapě vyber dostupnou akci.','Choose an available action on the map when you arrive.');
                if (w?.currentLocation==='shelter') return t('Vyber místo vedle úkrytu.','Travel away from your shelter first.');
                if (state.currentAction) return t('Počkej na dokončení. Čas najdeš nad mapou.','Wait for the action to finish. Check the timer above the map.');
                if (state.activeTab!=='map') return t('Otevři Mapu a prohlédni si dostupné akce.','Open Map to see available actions.');
                return activity()?.text || t('Vyber další místo na mapě.','Choose another location on the map.');
            case 'eat_drink':
                return portion().text;
            case 'heal': if (state.char.hp>=state.char.maxHp) return t('Jsi v pořádku. Léčení počká na zranění.','You’re healthy. Save medicine for an injury.'); break;
        }
        return step.where || '';
    }
    function task(bar, css, cur, ch, done, count) {
        const diary = !cur.locked && cur.step.id==='travel' && state.activeTab==='inv' &&
            state.inv.some(i=>i.id==='lore_1') && !state.world.traveling;
        const title = cur.locked ? ch.name :
            cur.step.id==='travel' && state.world?.traveling ? t('Na cestě','On the road') :
            cur.step.id==='explore' && state.currentAction ? t('Akce probíhá','Action in progress') :
            cur.step.id==='explore' && activity()?.el.getAttribute('onclick').startsWith("showActionModal('gather'") ? t('Nasbírej suroviny','Gather resources') :
            cur.step.id==='eat_drink' && portion().idx==null ? t('Zásoby na později','Supplies for later') :
            cur.step.id==='heal' && state.char.hp>=state.char.maxHp ? t('Plné zdraví','Full health') : cur.step.title;
        const label = cur.locked ? t('Další kapitola','Next chapter') : ch.name+' · '+done+'/'+count;
        const hint = cur.locked ? t('Od úrovně ','From level ')+cur.needLevel : route(cur.step);
        // Neměň cíle pod prstem ani nezahazuj fokus při pravidelné kontrole.
        const key = JSON.stringify([cur.step.id,label,title,hint,diary,en(),cur.locked]);
        bar.onclick=null;
        bar.title='';
        bar.style.cssText=css+'display:flex';
        if (key===bar.dataset.task) return;
        bar.dataset.task=key;
        bar.innerHTML=`<button class="pg-task pa-no-icons" type="button" onclick="showGuideModal()">
            <img src="rez/ui/${cur.locked?'key':cur.step.id==='travel'?'atlas':'diary'}.webp" alt="">
            <span><small>${label}</small><strong>${title}</strong><span>${hint}</span></span></button>
            ${diary ? `<button type="button" class="pg-btn pa-no-icons" onclick="readLoreBook('lore_1')">${t('Deník','Diary')}</button>` : ''}
            <button type="button" class="pg-fold pa-no-icons" data-guide-min="1" onclick="guideMinimize(true)" aria-label="${t('Sbalit průvodce','Minimize guide')}">⌄</button>`;
    }
    // Zvol stejnou viditelnou akci pro text i zvýraznění. Nepoužívej skrytá nebo vyčerpaná tlačítka.
    function activity() {
        if (state.activeTab !== 'map' || state.currentAction || state.world?.traveling || state.world?.currentLocation==='shelter') return null;
        const buttons = [...document.querySelectorAll('#tabMap button[onclick]:not(:disabled)')];
        for (const [pattern, text] of [
            [/^show3DExploration\(/,t('Klepni na Průzkum. Na místě se pohneš klepnutím.','Tap Explore. Tap the ground to move.')],
            [/^showActionModal\('gather'/,t('Klepni na Sbírat a dokonči sběr.','Tap Gather and finish gathering.')],
            [/^collectWater\(/,t('Klepni na Nabrat vodu.','Tap Draw water.')],
            [/^showActionModal\('hunt'/,t('Dokonči lov na tomto místě.','Finish a hunt here.')],
            [/^showActionModal\('mine'/,t('Dokonči těžbu na tomto místě.','Finish mining here.')],
            [/^startFishing\(|^showFishingSpotsSelection\(/,t('Otevři rybolov a nahoď prut.','Open Fishing and cast your line.')]
        ]) {
            const el = buttons.find(b => pattern.test(b.getAttribute('onclick').trim()) && b.getClientRects().length);
            if (el) return {el,text};
        }
        return null;
    }
    return { welcome, begin, tools, task, route, activity, portion, observe, pending, prompt, target, locate, later, entry, team, entered, open, choose, display, move, back, tool };
})();
