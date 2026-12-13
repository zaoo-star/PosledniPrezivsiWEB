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
             c ? t('Počet míst v družině je teď ' + slots + ' z 5. ', 'Your current party limit is ' + slots + '/5. ') +
                 (level ? t('Další místo získáš na úrovni ' + level + '.', 'Next slot at level ' + level + '.') : t('Ve skupině může být až pět parťáků.', 'Your party can have up to five companions.')) :
             t('Na první cestě potkáš psa. Volbou „Vzít k sobě“ se přidá zdarma. „Odložit“ nechá možnost dalšího setkání.', 'On your first trip you meet a dog. Adopt for free or postpone for a chance to meet again.')],
            [t('Krmení a léčení','Food and healing'),
             (alive ? (missing ? t('Do plného zdraví chybí ' + missing + ' HP. ', 'Missing ' + missing + ' HP. ') :
                 t('Parťák má plné zdraví. ', 'Your companion is at full health. ')) : '') +
               t('Vyber <b>Krmit</b>. U zásob z tvé výbavy uvidíš, kolik životů mohou vrátit.',
                 'Choose <b>Feed</b>. Check how much health each of your supplies restores.'),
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
    return { observe, pending, prompt, target, locate, later, entry, team, entered, open, choose, display, move, back, tool };
})();
