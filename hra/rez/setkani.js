/* Setkání s přeživšími. Poloha portrétu patří postavě i při změně pořadí v seznamu. */
window.PPSetkani = (() => {
    'use strict';
    const faces = [
        'old_merchant','scout_maya','doc_harris','blacksmith_ivan',
        'mysterious_woman','kory','koudy','grandma_marta',
        'captain_novak','hunter_viktor','mechanic_pepa','sister_anna',
        'smuggler_radek','teacher_vera','crazy_jirka','elder_tomas',
        'engineer_klara','commander_cerny','kid_peta','fortune_rosa',
        'sheriff_kowalski','messenger_jin','vet_dasa','librarian_emil',
        'brewer_honza','cartographer_ludvik','tailor_lidka','collector_ota',
        'healer_zora','tech_mila','sajko'
    ];
    const paths = {
        x:'M5 5l14 14M19 5L5 19', back:'M11 5l-7 7 7 7M4 12h16', right:'M9 5l7 7-7 7',
        send:'M3 3l19 9-19 9 2-9-2-9M5 12h16',
        pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1114 0zM14 10a2 2 0 11-4 0 2 2 0 014 0z',
        eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
        chat:'M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6',
        trade:'M3 8h17l-5-5m6 13H4l5 5',
        gift:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13m0-13C1 9 4-2 10 4l2 4c11 1 8-10 2-4z',
        quest:'M8 5H4v17h16V5h-4M8 3h8v4H8zM8 12h8M8 16h6',
        lock:'M5 10h14v11H5zM8 10V7a4 4 0 118 0v3M12 14v3',
        done:'M3 12l6 6L21 5', story:'M12 2l10 10-10 10L2 12zM12 7v6m0 3v.2',
        visits:'M5 5h14v16H5V5l10-3v20L5 21m7-8v1M2 21h20',
        trust:'M12 22S2 14 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 6-10 14-10 14z',
        relation:'M15 8a4 4 0 11-8 0 4 4 0 018 0zM3 21v-2q0-4 8-4t8 4v2M19 6a4 4 0 010 7',
        mood:'M22 12a10 10 0 11-20 0 10 10 0 0120 0zM9 9v1m6-1v1',
        dice:'M3 3h18v18H3zM7 7v.5m10-.5v.5M12 12v.5M7 17v.5m10-.5v.5'
    };
    const icon = (id,extra='') => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}${extra}"/></svg>`;
    const clean = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim();
    const txt = s => escapeHtml(clean(s));
    const where = npc => PPVztahy.place(PPVztahy.spot(npc));
    const rank = t => t>=100 ? 'Spojenec' : t>=75 ? 'Přítel' : t>=50 ? 'Známý' : t>=25 ? 'Neutrální' : 'Cizinec';
    const trustOf = id => Math.min(100,Number(state.npcRelations?.[id]?.trust) || 0);
    function portrait(id) {
        const i = faces.indexOf(id);
        if (i < 0) return npcIconLarge(id, null, '3rem');
        return `<span class="sk-face sk-sheet${1+(i>>4)}" aria-hidden="true" style="--fx:${(i%4)*100/3}%;--fy:${((i>>2)%4)*100/3}%"></span>`;
    }
    // Stejné obrázky, písmo a devítidílné rámy jako v osadě a v obchodě.
    const art={chat:'chat-bubble',trade:'scales',gift:'basket',quest:'board',story:'open-book',
        visits:'three-friends',relation:'handshake',send:'envelope',dice:'dice',map:'treasure-map',
        help:'help',time:'hourglass',learn:'brain',travel:'run',money:'two-coins',home:'village',
        danger:'hazard-sign',use:'backpack',info:'magnifying-glass',buy:'shopping-cart'};
    function actionArt(glyph) {
        if(art[glyph]) return '<img class="sk-art" src="img/tlacitka/'+art[glyph]+'.webp?v=1" alt="">';
        return glyph ? icon(glyph) : '';
    }
    function scenery(npc) {
        const loc=WORLD_LOCATIONS.find(place=>place.id===PPVztahy.spot(npc));
        return loc?.id==='shelter'?'img/ilu/ilu_bunker.webp':'img/vypravy/'+cv2SceneFor(loc)+'.webp';
    }
    function plate(b,glyph) {
        if(b.classList.contains('li-summary')) return;
        const text=clean(b.textContent);
        b.dataset.plate= glyph==='x'?'x':b.classList.contains('li-risk')?'danger':
            b.classList.contains('sk-back')||/^Zpět/i.test(text)?'back':
            /^Zavřít/i.test(text)?'close':/^(Zrušit|Odmítnout)/i.test(text)?'cancel':
            b.classList.contains('sk-main')||b.classList.contains('sk-claim')||/^(Přijmout|Potvrdit|Odevzdat|Předat zásoby)/i.test(text)?'ok':
            /^Koupit/i.test(text)?'buy':'plain';
    }
    function button(container, label, glyph, click, cls='') {
        const b = document.createElement('button');
        b.type='button';
        b.className='pa-no-icons sk-btn '+cls;
        b.innerHTML=actionArt(glyph)+`<span>${txt(label)}</span>`;
        plate(b,glyph);
        b.addEventListener('click',click);
        container.appendChild(b);
        return b;
    }
    function open(npc, pageTitle='', allowBack=true) {
        const profile = !pageTitle;
        const old = document.querySelector('.sk-screen');
        const origin = old?.returnTo || document.activeElement;
        document.getElementById('npcModalOverlay')?.remove();
        document.getElementById('postApoModalOverlay')?.remove();
        closeModal();

        const overlay = document.createElement('div');
        overlay.id = profile ? 'npcModalOverlay' : 'postApoModalOverlay';
        overlay.className='sk-screen pa-no-icons';
        overlay.returnTo=origin;
        const box = document.createElement('section');
        box.setAttribute('role','dialog');
        box.setAttribute('aria-modal','true');
        box.setAttribute('aria-labelledby','sk-name');
        box.className='sk-panel '+(profile?'sk-profile':'sk-sub');
        box.tabIndex=-1;
        overlay.append(box);
        box.innerHTML=`
            <div class="sk-hero">
                ${portrait(npc.id)}
                <div class="sk-bio">
                    <div class="sk-where">${icon('pin')}<span>${txt(where(npc))}</span></div>
                    <h2 id="sk-name" class="${npc.name.split(' ').some(x=>x.length>=9)?'sk-long':''}">${txt(npc.name)}</h2>
                    ${profile?`<p>${txt(npc.personality)}</p>`:`<div class="sk-tag">${icon('trust')}Důvěra ${trustOf(npc.id)} %</div>`}
                </div>
            </div>
            <div class="sk-body">${profile?'':`<div class="sk-title">${txt(pageTitle)}</div>`}</div>`;
        box.style.setProperty('--scene','url("'+new URL(scenery(npc),document.baseURI).href+'")');
        const body = box.querySelector('.sk-body');
        function close() {
            overlay.remove();
            if (origin?.isConnected) origin.focus({preventScroll:true});
        }
        const leave = fn => () => { if(overlay.isConnected) {overlay.remove(); fn();} };
        const x = button(overlay,'Zavřít','x',close,'sk-x');
        x.setAttribute('aria-label','Zavřít');
        if (!profile && allowBack) {
            button(body,'Zpět na profil','back',leave(()=>showNPCDetail(npc.id)),'sk-back');
        }
        overlay.addEventListener('click',e=>{ if (e.target===overlay) close(); });
        overlay.addEventListener('keydown',e=>{
            if (e.key==='Escape') { e.stopPropagation(); close(); }
            if (e.key!=='Tab') return;
            const focusable=[...overlay.querySelectorAll('button:enabled,input:enabled,[tabindex="0"]')];
            const first=focusable[0], last=focusable.at(-1);
            if (e.shiftKey && (e.target===first || e.target===box)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && e.target===last) { e.preventDefault(); first.focus(); }
        });
        document.body.append(overlay);
        box.focus({preventScroll:true});
        return {overlay,box,body,leave,close};
    }

    // Převzít herní akce i jejich podmínky, nebarvit a nepřepisovat příkazy v atributech.
    function content(ui, html, cls, remote=false) {
        const node = document.createElement('div');
        node.className=cls;
        node.innerHTML=html;
        for(const b of node.querySelectorAll('button')) {
            const flex=b.style.flex;
            b.removeAttribute('style');
            b.className='sk-btn pa-no-icons';
            if (flex) b.style.flex=flex;
            if (/^(acceptNPCQuest|completeNPCQuest|completeDeliverQuest)/.test(b.getAttribute('onclick')||'')) b.classList.add('sk-main');
            plate(b);
        }
        const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
        while(walker.nextNode()) {
            const t=walker.currentNode;
            t.data=t.data.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'');
        }
        node.querySelectorAll('[onclick]').forEach(el=>{
            if (remote) {
                el.removeAttribute('onclick');
                el.disabled=true;
            } else {
                if (el.tagName!=='BUTTON') {
                    el.tabIndex=0;
                    el.setAttribute('role','button');
                    el.onkeydown=e=>{ if (e.key==='Enter'||e.key===' ') { e.preventDefault(); el.click(); } };
                }
                el.addEventListener('click',()=>ui.overlay.remove(),true);
            }
        });
        ui.body.append(node);
        return node;
    }
    function activity(node,npc) {
        node.textContent=clean(PPVztahy.activity(npc));
    }
    const item = name => `<img class="sk-item" src="img/items/${name}.webp" alt="">`;
    function rewardArt(name) {
        const types=[
            [/bylin/i,'herbs'],[/recept|výroba|vylepšení/i,'blueprint'],[/cest|zkrat|map|loka/i,'ancient_map'],
            [/léč|med\./i,'medkit'],[/oprav/i,'repair_kit'],[/slev|cen|trh/i,'lucky_coin'],
            [/radiace/i,'radaway'],[/požehnání|relikvie/i,'golden_amulet'],[/výcvik|zbroj|boj/i,'combat_gloves'],
            [/společ|sirotek/i,'backpack'],[/věštba|proroctví/i,'crystal'],[/taj|pravda|důkaz/i,'family_photo']
        ];
        return item(types.find(([re])=>re.test(name))?.[1] || 'lore_book');
    }
    const rewardsCS={
        'Companion':'Společnice','Legendary craft':'Legendární výroba','Upgrade zbraně':'Vylepšení zbraně',
        'Sirotek companion (+20% XP)':'Společník Sirotek (+20 % XP)','Med. trénink':'Zdravotnický výcvik',
        'Tech vylepšení':'Technické vylepšení','PRAVDA O KORYM':'Pravda o Korym'
    };
    function reward(npc,trust,goal) {
        const value=npc.rewards?.['trust'+goal];
        if (!value) return '';
        const name=(rewardsCS[value]||value).replace(/(\d)%/g,'$1 %');
        const ready=trust>=goal;
        return `<div data-goal="${goal}" class="sk-reward ${ready?'sk-earned':''}">
            ${rewardArt(name)}<span>${txt(name)}</span>
            <strong aria-label="${ready?'Odemčeno':'Zamčeno'} při ${goal} % důvěry">${icon(ready?'done':'lock')}${goal} %</strong>
        </div>`;
    }
    // U Marty je možné odměnu rovnou převzít. Hodiny běží i při otevřeném profilu.
    function martaRewards(ui) {
        const {body,leave}=ui;
        const row=n=>body.querySelector('.sk-earned[data-goal="'+n+'"]');
        const herbs=row(50), recipe=row(100);
        function status(el,message) {
            const info=document.createElement('small');
            info.textContent=message;
            el.querySelector('span').append(info);
            return info;
        }
        function offer(el,label,fn) {
            el.querySelector('strong').remove();
            button(el,label,'right',leave(fn),'sk-claim');
        }
        if (herbs) {
            const ends=(state.lastFreeHerbs||0)+12*60*60*1000;
            const next=status(herbs,'');
            function refresh() {
                if(!herbs.isConnected) return;
                const left=ends-Date.now();
                if (left<=0) {
                    next.remove();
                    offer(herbs,'Vzít 5×',getFreeHerbs);
                    return;
                }
                const m=Math.ceil(left/60000);
                next.textContent='Za '+(m>=60?Math.floor(m/60)+' h ':'')+(m%60?m%60+' min':'');
                setTimeout(refresh,Math.min(left,60000));
            }
            refresh();
        }
        if (recipe) {
            status(recipe,'Super Stimpak');
            if (!state.secrets?.includes('marta_secret_recipe')) offer(recipe,'Naučit se',learnSecretRecipe);
            else recipe.querySelector('small').textContent='Super Stimpak · naučeno';
        }
    }

    function meter(t) {
        return `<div class="sk-meter" role="progressbar" aria-label="Důvěra" aria-valuenow="${Math.max(0,Math.min(100,t))}" aria-valuemin="0" aria-valuemax="100">
            <div style="width:${Math.max(0,Math.min(100,t))}%"></div></div>`;
    }
    function profile(npc,here) {
        const id=npc.id;
        const ui=open(npc);
        const {box,body,leave}=ui;
        state.npcRelations ||= {};
        const t=trustOf(id), visits=state.npcRelations[id]?.visitCount||0;
        const mood=getNpcMood(id);
        const moodLabel=getNpcMoodText(mood).text.replace(' nálada','');
        const mouth=mood>=60?'M8 14q4 5 8 0':mood>=40?'M9 15h6':'M8 17q4-5 8 0';
        const awards=reward(npc,t,50)+reward(npc,t,100);
        box.querySelector('.sk-hero').insertAdjacentHTML('beforeend',`
            <div class="sk-now">${icon('eye')}<span id="npcAIStatus"></span></div>`);
        activity(box.querySelector('#npcAIStatus'),npc);
        body.innerHTML=`
            <div class="sk-stats">
                <div><small>Vztah</small><span>${icon('relation')}${rank(t)}</span></div>
                <div><small>Nálada</small><span class="${mood>=60?'sk-good':mood<40?'sk-low':''}">${icon('mood',mouth)}${moodLabel}</span></div>
                <div><small>Návštěvy</small><span>${icon('visits')}${visits}×</span></div>
            </div>
            <div class="sk-level"><strong>${icon('trust')}Důvěra</strong><b>${t} %</b></div>
            ${meter(t)}
            ${awards?`<div class="sk-prizes"><div class="sk-stripe">Odměny za důvěru</div>${awards}</div>`:''}
            <div id="npcActionButtons"></div>`;
        const home=PPVztahy.atHome(npc);
        PPLide.summary(ui,npc);
        if(home && id==='grandma_marta') martaRewards(ui);
        const actions=body.querySelector('#npcActionButtons');
        const active=state.npcQuests?.[id], quest=NPC_QUESTS[active?.id];
        const ready=quest && checkNPCQuestProgress(active,quest);
        if (quest) {
            const status=ready ? (quest.requirement?.deliver?'K doručení':'Splněno') : 'Aktivní úkol';
            const task=button(actions,status+' · '+quest.name,ready?'done':'quest',leave(()=>askNPCQuest(id)),'sk-wide sk-task');
            task.disabled=!here;
        }
        if (here) {
            const asleep=PPVztahy.asleep(npc);
            if(!asleep) PPLide.featured(ui,npc,actions);
            if (typeof STORY_ARCS!=='undefined') {
                for (const [arcId,arc] of Object.entries(STORY_ARCS)) {
                    const step=storyArcCurrentStep(arcId);
                    if (step?.npc===id && step.at===state.world?.currentLocation)
                        button(actions,arc.title,'story',leave(()=>storyArcOpen(arcId)),'sk-wide sk-story');
                }
            }
            button(actions,asleep?'Spí · možnosti':'Mluvit','chat',leave(()=>talkToFriendlyNPC(id)),'sk-wide sk-main sk-talk');
            if(!asleep) PPLide.actions(ui,npc,actions);
            if(!asleep) button(actions,'Dát dar','gift',leave(()=>giveGiftToNPC(id)),'sk-give');
            if(home || quest) button(actions,ready && !quest.requirement?.deliver?'Odevzdat':'Úkol','quest',leave(()=>askNPCQuest(id)),'sk-quest');
            else button(actions,'Vzpomínky','visits',()=>PPLide.show(id,'journal'));
            if (!home) actions.insertAdjacentHTML('beforeend',`<div class="li-hint sk-wide">Běžné úkoly a služby najdeš doma · ${txt(PPVztahy.place(npc.location))}</div>`);
            if (home && npc.specialQuests?.length) button(actions,'Speciální úkoly','story',leave(()=>showNPCSpecialQuests(id)),'sk-wide');
        } else {
            actions.insertAdjacentHTML('beforeend',`<div class="sk-away sk-wide">${icon('pin')}<span>Setkání je možné jen na místě <b>${txt(where(npc))}</b>.</span></div>`);
        }
        const prizes=body.querySelector('.sk-prizes');
        if(prizes) body.append(prizes);
        const extra=getNPCSpecialActions(id,state.npcRelations[id]?.trust||0);
        if (extra && (home || !here && extra.includes('btn'))) {
            const node=content(ui,extra,'sk-services',!home||!!PPVztahy.asleep(npc));
            node.insertAdjacentHTML('afterbegin',`<div class="sk-stripe">${here?'Další možnosti':'Na místě'}</div>`);
        }
    }
    function questRewards(r) {
        const labels=[];
        if (r.money) labels.push(r.money+' peněz');
        if (r.trust) labels.push('+'+r.trust+' důvěry');
        if (r.xp) labels.push('+'+r.xp+' XP');
        if (r.item) {
            const rewardItem=ITEMS.find(i=>i.id===r.item) ||
                (typeof QUEST_ITEMS!=='undefined' && QUEST_ITEMS.find(i=>i.id===r.item));
            const name=rewardItem?.name || {rare:'Vzácný předmět',rare_weapon:'Vzácná zbraň'}[r.item];
            if (name) labels.push(name);
        }
        if (r.companion) labels.push('Nový společník');
        if (r.medical_training) labels.push('Lékařský výcvik');
        for (const [key,label] of Object.entries({prophecy:'Proroctví',secret:'Tajemství',respect:'Respekt',lore:'Historie pustiny'})) {
            if (r[key]) labels.push(label+' (+40 XP)');
        }
        for(const [key,label] of Object.entries({karma:'Karma',karma_kory:'Kory',karma_koudy:'Koudy'})) {
            if(r[key]) labels.push(label+' '+(r[key]>0?'+':'')+r[key]);
        }
        return labels.map(txt).join(' · ');
    }
    function page(id,title,html,options=[],back=true) {
        const npc=FRIENDLY_NPCS.find(n=>n.id===id);
        const ui=open(npc,clean(title),back);
        const node=content(ui,html,'sk-text');
        node.querySelectorAll('h4').forEach(el=>{
            el.textContent=el.textContent.trim().replace(/:$/,'');
            if (el.textContent==='Odměna') el.parentNode.classList.add('sk-bonus');
            if (!el.nextElementSibling?.textContent.trim()) el.parentNode.hidden=true;
        });
        for(const opt of options) {
            button(ui.body,opt.text,opt.icon,ui.leave(opt.callback),opt.primary?'sk-main':'');
        }
        return ui.overlay;
    }

    const topics={
        about_self:'O sobě',about_radek:'Radek',about_kory:'Kory',about_koudy:'Koudy',about_harris:'Doktor',
        about_marta:'Marta',about_vera:'Věra',about_daughter:'Dcera',about_ivan:'Ivan',about_cerny:'Černý',
        about_novak:'Novák',about_viktor:'Viktor',about_jirka:'Jirka',about_rosa:'Rosa',about_tomas:'Tomáš',
        what_he_saw:'Co viděl',why_raider:'Nájezdníci',secret:'Tajemství',work:'Práce',tips:'Rady',past:'Minulost',
        about_animals:'Zvířata',about_knowledge:'Vědění',about_brews:'Pivo',about_maps:'Mapy',
        about_craft:'Řemeslo',about_antiques:'Starožitnosti',about_healing:'Léčení',about_signals:'Signály'
    };
    function talk(npc,greeting,bonus) {
        const id=npc.id, t=trustOf(id);
        const ui=open(npc,'Rozhovor');
        const {body,leave}=ui;
        body.insertAdjacentHTML('beforeend',`
            ${bonus>0?`<div class="sk-gain">+${bonus} k důvěře</div>`:''}
            <div class="sk-speech" id="npcChatHistory"><p id="npcGreetText">${txt(greeting).replace(/^"|"$/g,'')}</p></div>
            <div class="sk-stripe">Na co se zeptáš?</div>
            <div id="npcTopicsContainer"></div>`);
        const grid=body.querySelector('#npcTopicsContainer');
        const choices=document.createElement('div');
        PPLide.featured(ui,npc,choices);
        body.querySelector('.sk-stripe').before(choices);
        for (const [tid,topic] of Object.entries(NPC_DIALOGUES[id]?.topics||{})) {
            const need=topic.trustRequired||0;
            const b=button(grid,topics[tid]||tid.replaceAll('_',' '),null,leave(()=>askNPCTopic(id,tid)));
            if (t<need) {
                b.disabled=true;
                b.insertAdjacentHTML('beforeend',`<small aria-label="Vyžaduje ${need} % důvěry">${icon('lock')}${need} %</small>`);
            } else b.insertAdjacentHTML('beforeend',icon('right'));
        }
        const gossip=button(grid,'Drby',null,()=>{
            const history=body.querySelector('#npcChatHistory');
            const line=document.createElement('p');
            const news=PPVztahy.life(id).news;
            line.textContent=news&&!history.dataset.news?PPVztahy.name(news.from)+' · '+news.reason:clean(offlineGossip(id));
            history.dataset.news='read';
            history.append(line);
            history.scrollTop=history.scrollHeight;
            history.scrollIntoView({block:'nearest'});
        });
        gossip.insertAdjacentHTML('beforeend',icon('right'));
        button(body,'Vyzvídat','dice',leave(()=>npcInquire(id)),'sk-main');
    }


    const gifts={
        food:{name:'Jídlo',amount:2,trust:8},
        water:{name:'Voda',amount:2,trust:8},
        herbs:{name:'Byliny',amount:3,trust:12},
        metal:{name:'Kov',amount:5,trust:15},
        cloth:{name:'Látka',amount:3,trust:10},
        scrap:{name:'Šrot',amount:4,trust:8},
        money_small:{name:'Peníze',amount:25,trust:10,money:true},
        money_medium:{name:'Peníze',amount:50,trust:22,money:true},
        money_big:{name:'Peníze',amount:100,trust:50,money:true},
        unique_artifact:{name:'Prastarý artefakt',amount:1,trust:100,special:true}
    };
    const giftNamesEn={food:'Food',water:'Water',herbs:'Herbs',metal:'Metal',money:'Cash',scrap:'Scrap',cloth:'Cloth',
        leather:'Leather',wood:'Wood',electronics:'Electronics',chemicals:'Chemicals',glass:'Glass',unique_artifact:'Ancient Artifact'};
    function count(key) {
        const g=gifts[key];
        if (g.special) return state.inv.reduce((n,i)=>n+(i.id===key?(i.count??1):0),0);
        return PPVztahy.count(g.money?'money':key);
    }
    function available(id,key) {
        const g=gifts[key];
        return g && (!g.special||(id==='mysterious_woman'&&!state.npcRelations?.[id]?.artifactGiven)) && count(key)>=g.amount &&
            PPVztahy.here(PPVztahy.find(id)) && !PPVztahy.asleep(PPVztahy.find(id)) && !state.isDead && !isInCombat() && !state.isSleeping;
    }
    function give(npc) {
        const id=npc.id, t=trustOf(id);
        const en=window.PP_LANG==='en';
        const {body,leave}=open(npc,en?'Give gift':'Dát dar');
        const {need,avoid,title}=PPOsudy[id];
        const preference=en
            ? `Favourite gift · ${giftNamesEn[need]}. Giving ${giftNamesEn[avoid].toLowerCase()} reduces affection by 3.`
            : `Ocení hlavně ${PPVztahy.giftName(need)}. Nevhodný dar (${PPVztahy.items[avoid].toLowerCase()}) sníží sympatie o 3.`;
        const story=en
            ? `Gifts do not count toward the story. Hand over supplies under “<span>${txt(title)}</span>”.`
            : `Dar se do příběhu nepočítá. Zásoby pro příběh předej v části „${txt(title)}“.`;
        body.insertAdjacentHTML('beforeend',`
            <div class="li-hint" data-noi18n>${txt(preference)}</div>
            ${PPVztahy.life(id).done?'':'<div class="li-due">'+story+'</div>'}
            <div class="sk-columns"><span>Dar</span><span>Máš</span><span>Důvěra</span></div>
            <div id="giftOptionsContainer"></div>`);
        const container=body.querySelector('#giftOptionsContainer');
        let chosen=null;
        const submit=button(body,'Vyber dar','gift',leave(()=>confirmGift(id,chosen)),'sk-confirm sk-main');
        submit.disabled=true;
        for(const [key,g] of Object.entries(gifts)) {
            const canGive=available(id,key);
            if (g.special && !canGive) continue;
            const name=en?giftNamesEn[g.money?'money':key]:g.name;
            const label=g.special?name:name+(g.money?' · ':' × ')+g.amount;
            const gift=PPVztahy.gift(id,key,g.trust);
            const gain=Math.max(0,Math.min(100-t,gift.bonus));
            const el=button(container,label,null,()=>{
                container.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
                chosen=key;
                el.setAttribute('aria-pressed','true');
                submit.disabled=false;
                submit.querySelector('span').textContent=(en?'Give · ':'Darovat · ')+label+(gift.mood<0?(en?' · affection −3':' · sympatie −3'):'');
                submit.classList.toggle('li-risk',gift.mood<0);
                plate(submit);
            });
            el.dataset.gift=key;
            if(gift.mood<0) el.classList.add('li-unwanted');
            if(gift.mood>1) el.classList.add('li-favorite');
            el.setAttribute('aria-pressed','false');
            el.disabled=!canGive;
            el.innerHTML=`<span>${item(g.money?'lucky_coin':key)}${txt(label)}</span><span>${count(key)}</span><b>+${gain} %</b>`;
        }
        if(!container.querySelector('button:enabled')) submit.querySelector('span').textContent='Nemáš dost zásob';
    }
    function received(id,gain) {
        const npc=FRIENDLY_NPCS.find(n=>n.id===id);
        const ui=open(npc,'Dar přijat');
        const t=trustOf(id);
        ui.body.insertAdjacentHTML('beforeend',`
            <p>${PPVztahy.life(id).lastGift?.mood<0?'Tohle se mi moc nehodí. Příště se raději zeptej.':'Díky, to se bude hodit.'}</p>
            <div class="li-note">${window.PP_LANG==='en'?'Affection':'Sympatie'} ${PPVztahy.sign(PPVztahy.life(id).lastGift?.mood||0)}</div>
            <div class="sk-level"><strong>${icon('trust')}Důvěra</strong><b>${t} % ${gain?'(+'+gain+')':''}</b></div>
            ${meter(t)}
            ${[50,100].filter(n=>t>=n && t-gain<n).map(n=>reward(npc,t,n)).join('')}`);
        ui.body.querySelector('.sk-back span').textContent='Zpět na profil';
    }

    const detail = (id,title,html) => page(id,title,html,[],false);
    return {open,button,icon,scenery,questRewards,detail,profile,portrait,rank,meter,where,trustOf,page,talk,give,gifts,available,received};
})();
