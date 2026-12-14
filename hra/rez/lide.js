/* Rozhovory používají stejný portrét, navigaci a ovládání jako původní úkoly. */
window.PPLide = (() => {
    'use strict';
    const V=PPVztahy;
    const {open,button,icon,portrait,scenery}=PPSetkani;
    const groupTitle={messages:'Předání vzkazu',shop:'Obchod a směna',finance:'Půjčky a společný podnik',help:'Spolupráce',journal:'Vztah a vzpomínky'};
    const esc=s=>escapeHtml(String(s??''));
    function line(parent,cls,text,tag='div') {
        const node=document.createElement(tag);
        node.className=cls;
        node.textContent=text;
        parent.append(node);
        return node;
    }
    function say(body,text) {
        const el=line(body,'sk-speech li-speech','');
        line(el,'',text,'p');
    }
    function row(ui,title,subtitle,glyph,go,cls='',lock='') {
        const b=button(ui.body,title,glyph,()=>{if(ui.overlay.isConnected) go();},'li-row '+cls);
        if(subtitle) line(b.querySelector('span'),'li-note',subtitle,'small');
        if(lock) {
            b.disabled=true;
            line(b.querySelector('span'),'li-locked',lock,'small');
        }
        b.insertAdjacentHTML('beforeend',icon(lock?'lock':'right'));
        return b;
    }
    // Značka jen pro tuto relaci. Neodemyká cesty, neodkrývá terén ani neposouvá hráče.
    let pinned=null;
    function clearPin() {
        pinned=null;
        document.querySelector('.li-map-pin')?.remove();
    }
    function mapPin(minX,minY,step,width) {
        const n=pinned && V.find(pinned);
        if(!n) return '';
        const loc=WORLD_LOCATIONS.find(l=>l.id===V.spot(n));
        if(!loc || V.here(n)) {pinned=null;return '';}
        const x=(loc.x-minX+.5)*step, y=(loc.y-minY+.5)*step;
        const shift=Math.min(width-106,Math.max(106,x))-x;
        return '<div class="li-map-pin'+(y<74?' li-below':'')+'" style="left:'+x+'px;top:'+y+'px;--shift:'+shift+'px">'+
            '<div class="li-pin-text pa-no-icons">'+portrait(n.id)+'<span>'+esc(n.name)+'<small>'+esc(loc.name)+'</small></span>'+
            '<button type="button" class="pa-no-icons" aria-label="Skrýt značku" onclick="PPLide.clearPin()">×</button></div></div>';
    }
    function locate(ui,n) {
        if(!ui.overlay.isConnected) return;
        if(V.here(n)) {ui.close();showNPCDetail(n.id);return;}
        if(state.world.traveling || !document.getElementById('worldMapGrid')) {
            line(ui.body,'li-due','Mapa bude dostupná po návratu z cesty.');return;
        }
        pinned=n.id;
        ui.close();
        switchTab('map');
        renderGame();
        requestAnimationFrame(()=>{
            const mark=document.querySelector('.li-map-pin');
            if(!mark) return;
            const fold=mark.closest('details');
            if(fold) fold.open=true;
            mark.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
        });
    }
    function actionTo(ui,n) {
        const here=V.here(n);
        if(!here && (state.world.traveling||!document.getElementById('worldMapGrid'))) return;
        const b=button(ui.body,here?'Otevřít profil':'Ukázat na mapě',here?'chat':'map',()=>locate(ui,n),'sk-main');
        b.dataset.locate=n.id;
    }
    function person(ui,n) {
        const el=line(ui.body,'li-destination','');
        el.style.setProperty('--place','url('+scenery(n)+')');
        const activity=V.schedule(n).type==='home' && !V.asleep(n)?'Má čas na rozhovor':V.activity(n);
        el.innerHTML=portrait(n.id)+'<div><strong>'+esc(n.name)+'</strong><span>'+icon('pin')+esc(V.place(V.spot(n)))+
            '</span>'+(activity?'<small>'+esc(activity)+'</small>':'')+'</div>';
    }
    function stock(body,k) {
        const total=V.quantity(k), have=V.count(k), missing=total-have;
        const el=line(body,'li-stock','');
        el.innerHTML='<img class="sk-item" src="img/items/'+(k==='money'?'lucky_coin':k)+'.webp" alt="">'+
            '<div><small>Co přinést</small><strong>'+esc(V.supplies(k))+'</strong></div>'+
            '<span class="'+(missing>0?'li-missing':'li-ready')+'">Máš '+have+'<small>'+
            (missing>0?'Chybí '+missing:'Máš dost')+'</small></span>';
    }
    function effects(ui,n,delta) {
        if(!delta.length) return;
        const el=line(ui.body,'li-outcome','');
        if(delta.some(text=>/^(Důvěra|Respekt|Sympatie|Strach) /.test(text))) line(el,'li-owner',n.name,'strong');
        for(const text of delta) line(el,/−|-[0-9]/.test(text)?'li-negative':'',text,'span');
    }
    function hint(ui,n,delta=[]) {
        const id=n.id, target=V.find(PPOsudy[id].to), l=V.life(target.id), s=PPOsudy[target.id];
        const destination=l.letter==='pending'?V.find(s.to):target;
        ui.body.classList.add('li-tip');
        say(ui.body,PPDohody.tipText(id));
        person(ui,destination);
        if(!l.done) stock(ui.body,s.need);
        const step=l.letter==='closed'?'Příběh je hotový. Na profilu můžeš vybrat Obchod.':
          l.letter==='pending'?'Vyber „Neseš vzkaz“ a předej zprávu.':
          l.letter==='reply'?'V příběhu „'+s.title+'“ předej odpověď.':
          l.promise?'V příběhu „'+s.title+'“ splň svůj slib'+(l.promise.late?'. Termín už vypršel.':' do '+V.stamp(l.promise.due)+'.'):
          l.done?'V příběhu „'+s.title+'“ převezmi vzkaz.':
          'Na místě otevři příběh „'+s.title+'“. Můžeš předat '+V.giftName(s.need)+' nebo pomoct jinak.';
        line(ui.body,'li-step',step);
        effects(ui,n,delta);
        actionTo(ui,destination);
    }
    function storedTip(ui,n,group='journal') {
        if(!V.life(n.id).tip) return;
        const target=V.find(PPOsudy[n.id].to);
        const b=row(ui,'Uložený tip',target.name+' · '+V.place(V.spot(target)),'map',()=>{
            const detail=open(n,'Uložený tip',false);
            hint(detail,n);
            button(detail.body,group==='help'?'Zpět ke spolupráci':'Zpět ke vzpomínkám','back',()=>show(n.id,group),'sk-back');
        });
        b.dataset.life='tip';
    }
    function messageTarget(ui,n,title) {
        line(ui.body,'sk-stripe',title);
        person(ui,n);
        actionTo(ui,n);
    }
    function tipList(npcs) {
        const entries=npcs.filter(n=>V.life(n.id).tip);
        if(!entries.length) return '';
        return '<details class="li-tips"><summary>Uložené tipy ('+entries.length+')</summary>'+
            entries.map(n=>'<button class="sk-contact pa-no-icons" onclick="PPLide.saved(\''+n.id+'\')">'+
            portrait(PPOsudy[n.id].to)+'<span>'+esc(V.name(PPOsudy[n.id].to))+'<small>Zdroj · '+esc(n.name)+'</small></span>'+icon('right')+'</button>').join('')+'</details>';
    }
    function saved(id) {
        const n=V.find(id);
        if(!n||!V.life(id).tip) return;
        const ui=open(n,'Uložený tip',false);
        hint(ui,n);
        button(ui.body,'Zpět na vztahy','back',ui.leave(showNPCRelations),'sk-back');
    }
    function featured(ui,n,container) {
        const id=n.id, s=PPOsudy[id], l=V.life(id), p=V.schedule(n);
        const first=V.incoming(id)[0];
        let title=s.title, detail=l.done?'Vyřídit vzkaz · '+V.name(s.to):'Osobní příběh', group='story';
        if(l.letter==='closed') {title='Příběh uzavřen';detail=s.title;}
        if(l.letter==='pending') detail='Vzkaz · '+V.name(s.to)+' · '+V.place(V.spot(V.find(s.to)));
        if(l.letter==='reply') detail='Předat odpověď';
        if(l.promise) detail=V.tasks(id)[0];
        if(first) {title='Neseš vzkaz';detail=first.name;group='messages';}
        if(p.type==='sick'||p.type==='fight') {group='story';title=s.title;detail=p.type==='sick'?'Pomoc při horečce':'Urovnat hádku';}
        if(p.type==='guest' && l.hosted!==V.day()) {title='Zásilka pro osadu';detail='Převzít do skladu';group='shop';}
        if(l.offense) {title=s.title;detail='Dát věci do pořádku · '+l.offense;group='story';}
        if(l.deal?.due<=Date.now() || l.loan) {
            title=l.loan?'Splatit dluh':'Vyzvednout podíl';
            detail=l.loan?V.tasks(id).find(t=>t.startsWith('Dluh')):'Karavana se vrátila';
            group='finance';
        }
        const b=row({...ui,body:container},title,detail,'story',()=>show(id,group),'li-feature sk-wide');
        b.dataset.life='featured';
        if(group!=='story') button(container,s.title,'story',()=>show(id,'story'),'sk-wide');
        if(first && group!=='messages') button(container,'Neseš vzkaz','send',()=>show(id,'messages'),'sk-wide');
    }
    function actions(ui,n,container) {
        const id=n.id;
        for(const [group,label,glyph] of [['shop','Obchod','trade'],['help','Spolupráce','relation']]) {
            const b=button(container,label,glyph,()=>show(id,group));
            b.dataset.life=group;
        }
    }
    function summary(ui,n) {
        const id=n.id,a=V.stats(id), l=V.life(id);
        const el=button(ui.body,'Vztah a vzpomínky','visits',()=>show(id,'journal'),'li-summary');
        el.dataset.life='journal';
        el.innerHTML='<span>Respekt <b>'+a.respect+'</b></span><span>Sympatie <b>'+a.like+'</b></span><span>Strach <b>'+a.fear+'</b></span>'+icon('right');
        el.setAttribute('aria-label','Vztah a vzpomínky. '+el.innerText);
        ui.body.querySelector('.sk-meter').after(el);
        const t=V.tasks(id);
        if(t.length) el.after(line(ui.body,'li-due',t.join(' · ')));
        else if(l.news && l.news.time>(l.readAt||0)) el.after(line(ui.body,'li-due','Nová zpráva · '+V.name(l.news.from)));
    }
    function journal(ui,n) {
        const id=n.id,a=V.stats(id), l=V.life(id), s=PPOsudy[id], pos=V.schedule(n);
        const {body}=ui;
        const stats=line(body,'li-stats','');
        for(const [key,label] of Object.entries(V.labels)) {
            const node=line(stats,'',label,'span');
            line(node,'',a[key],'b');
        }
        line(body,'li-hint','Respekt pomáhá u společných obchodů. Sympatie zlepšují ceny. Strach může zastavit spolupráci. Pověst sdílíš u všech lidí.');
        storedTip(ui,n);
        line(body,'sk-stripe','Kde se potkáte');
        line(body,'li-note',V.place(pos.location)+' · '+V.activity(n));
        if(pos.location!==n.location) line(body,'li-note','Domov · '+V.place(n.location));
        const pending=V.tasks(id);
        if(pending.length || l.favor) {
            line(body,'sk-stripe','Domluvené věci');
            for(const text of pending) line(body,'li-due',text);
            if(l.favor) line(body,'li-due','Jedna laskavost k dobru');
        }
        if(l.trained) line(body,'li-note',s.lesson+' · '+V.attributes[s.skill]+' +1 při rozhovorech');
        line(body,'sk-stripe','Vazby');
        if(l.news) say(body,'Zprávy z okolí · '+V.name(l.news.from)+' · '+l.news.reason+' · sympatie '+V.sign(l.news.delta));
        for(const [to,link] of Object.entries(n.relationships||{})) {
            const person=V.find(to);
            if(!person) continue;
            const known=V.life(to).metAt || V.trust(to)>0 || state.world.visitedLocations?.includes(person.location);
            const el=line(body,'li-link','','div');
            el.innerHTML=portrait(to)+'<span>'+esc(person.name)+'<small>'+esc(link)+(known?' · '+esc(V.place(V.spot(person))):'')+'</small></span>';
        }
        line(body,'sk-stripe','Poslední vzpomínky');
        if(!l.notes?.length) line(body,'li-note','Zatím tu nejsou nové záznamy.');
        for(const entry of l.notes||[]) {
            const item=line(body,'li-record','');
            line(item,'',V.stamp(entry.time),'small');
            line(item,'',entry.text,'span');
        }
    }
    function storyText(ui,n,expanded) {
        const id=n.id, l=V.life(id), s=PPOsudy[id], {body}=ui;
        const pos=V.schedule(n);
        if(pos.type==='sick') say(body,'Od rána mám horečku. Nemáš trochu bylin? Na obchod dnes nemám sílu.');
        if(pos.type==='fight') say(body,'Zase nám chybí zásoby. Druhá strana chce všechno hned. Pomůžeš dohodnout rozumný podíl?');
        if(l.offense) say(body,V.greeting(id,'Potřebujeme si promluvit.'));
        if(l.letter==='pending') {
            say(body,s.message);
            const to=V.find(s.to);
            messageTarget(ui,to,'Komu předat vzkaz');
        } else if(l.letter==='reply') {
            line(body,'sk-stripe',V.name(s.to)+' odpovídá');
            say(body,s.reply);
        } else if(l.letter==='closed') {
            line(body,'sk-gain','Příběh uzavřen');
            say(body,l.charged?'Za doručení už máme vyrovnáno.':s.end);
            line(body,'li-note',V.name(s.to)+' · '+s.reply);
        } else {
            say(body,l.done?s.thanks:l.promise?V.greeting(id,s.start):s.start);
            if(!l.done && !expanded && !l.promise) {
                row(ui,'Co přesně se stalo?','Zjistit podrobnosti','chat',()=>show(id,'story',true),'li-detail');
            } else if(!l.done) {
                line(body,'li-you','Co přesně se stalo?');
                say(body,s.detail);
            }
            if(l.promise) line(body,'li-due',V.supplies(s.need)+' · '+V.stamp(l.promise.due)+(l.promise.late?' · po termínu':''));
        }
    }
    function change(ui,id,group,choice) {
        if(!ui.overlay.isConnected) return;
        const n=V.find(id);
        if(!V.here(n)) {showNPCDetail(id);return;}
        const check=open(n,'Potvrdit volbu',false);
        const labels={info:'Zeptat se',buy:'Koupit',barter:'Vyměnit',learn:'Zaplatit za výcvik',borrow:'Půjčit si 50',repay:'Splatit dluh',
            invest:'Vložit 80',collect:'Vyzvednout podíl',supply:'Předat zásoby',promise:'Dát slib',lie:'Zalhat',pressure:'Zastrašit',
            letter:'Převzít vzkaz',return:'Předat zdarma',fee:'Požádat o 20',invite:'Pozvat do osady',escort:'Domluvit doprovod',
            haggle:'Zkusit smlouvat',skill:'Zkusit za 5 energie',favor:'Využít laskavost',leave:'Ukončit návštěvu'};
        line(check.body,'li-you',choice.label);
        line(check.body,choice.risk?'li-danger':'li-due',choice.detail);
        if(choice.key==='lie') line(check.body,'li-hint','I úspěšná lež sníží pověst. Při neúspěchu se zpráva rozšíří i mezi známé.');
        const accept=button(check.body,labels[choice.key]||(group==='messages'?'Předat vzkaz':'Potvrdit'),'done',()=>{
            if(!check.overlay.isConnected||accept.disabled) return;
            accept.disabled=true;
            const result=PPDohody.execute(id,choice);
            const title=result?.target?'Tip uložen ve Vztazích':result?.reason||'Situace se změnila';
            const out=open(n,title);
            if(!result) {
                line(out.body,'li-danger','Zkontroluj místo, čas a zásoby. Nic se neodečetlo.');
                return;
            }
            if(result.target) {
                hint(out,n,result.delta);
                return;
            }
            say(out.body,result.reply);
            effects(out,n,result.delta);
            if(choice.key==='letter') {
                messageTarget(out,V.find(PPOsudy[id].to),'Komu předat vzkaz');
                return;
            }
            if(group==='messages') {
                messageTarget(out,V.find(choice.key.slice('deliver-'.length)),'Vrať se s odpovědí');
                return;
            }
            if(choice.key==='info') line(out.body,'li-hint','Další pokus máš zítra.');
            if(V.here(n)) {
                const l=V.life(id);
                const next=group==='story'&&l.done&&!l.letter?'Zeptat se na vzkaz':
                    group==='shop'?'Zpět k obchodu':group==='finance'?'Další dohody':
                    group==='help'?'Další možnosti':'Pokračovat v příběhu';
                if(group!=='story'||l.letter!=='closed')
                    button(out.body,next,'chat',()=>show(id,group,true),'sk-main');
            }
        },choice.risk?'li-risk':'sk-main');
        accept.dataset.life='confirm';
        button(check.body,'Zpět bez potvrzení','back',()=>show(id,group,true),'sk-back');
    }
    function show(id,group='story',expanded=false) {
        V.settle();
        const n=V.find(id), s=PPOsudy[id];
        if(!n || !s) return;
        if(group!=='journal'&&!V.here(n)) {showNPCDetail(id);return;}
        if(group!=='journal'&&V.asleep(n)) {talkToFriendlyNPC(id);return;}
        const ui=open(n,groupTitle[group]||s.title);
        const {body}=ui;
        if(group==='journal') {journal(ui,n);return;}
        const choices=PPDohody.options(id).filter(a=>a.group===group);
        if(group==='story') storyText(ui,n,expanded);
        if(group==='messages') say(body,'Prý pro mě něco máš. Kdo tě posílá?');
        if(group==='shop') {
            line(body,'li-note','Jeden balíček denně. Cena závisí na náladě a vztahu. Máš '+V.count('money')+' peněz.');
            if(id!=='kid_peta') row(ui,groupTitle.finance,'Dluhy, vklady a podíly','trade',()=>show(id,'finance'),'li-feature').dataset.life='finance';
        }
        if(group==='finance') line(body,'li-hint','Máš '+V.count('money')+' peněz. Můžeš mít jednu půjčku a jeden společný podnik. Lhůty běží i mimo hru.');
        if(group==='help') storedTip(ui,n,group);
        if(choices.length && (group==='story'||group==='messages')) line(body,'sk-stripe',group==='story'?'Co odpovíš?':'Vzkazy na cestě');
        if(!choices.length && (!V.life(id).done || group!=='story')) line(body,'li-hint','Teď se nemůžeš domlouvat. Zkus to po probuzení nebo po boji.');
        const priority=k=>['guest','repay','sorry','cure','mediate','info'].includes(k)||k.startsWith('deliver-')?0:1;
        const art={info:'info',learn:'learn',invest:'money',buy:'buy',haggle:'money',borrow:'money',collect:'money',repay:'money',invite:'home',
            guest:'use',pressure:'danger',lie:'danger',supply:'use',promise:'time',skill:'dice',fee:'money',escort:'travel',letter:'send',return:'send'};
        choices.sort((a,b)=>priority(a.key)-priority(b.key));
        for(const a of choices) {
            const glyph=a.risk?'story':group==='story'?'chat':group==='messages'?'send':group==='help'?'relation':'trade';
            const b=row(ui,a.label,a.detail,art[a.key]||glyph,()=>change(ui,id,group,a),a.risk?'li-risk':'',a.lock);
            b.dataset.choice=a.key;
        }
        if(group==='story') {
            const l=V.life(id);
            if(l.letter) row(ui,'Další možnosti','Výcvik, informace a laskavosti','relation',()=>show(id,'help'));
            if(!l.done) line(body,'li-hint','Šanci ovlivňují schopnosti, výcvik, zkušenosti, nálada, vztah a pověst.');
        }
    }
    function visitors(location) {
        const atBase=location==='shelter';
        return FRIENDLY_NPCS.filter(n=>{
            const p=V.schedule(n);
            return atBase?p.type==='guest'||p.type==='leaving':p.type==='pub';
        }).map(n=>'<button type="button" class="li-visitor pa-no-icons" onclick="showNPCDetail(\''+n.id+'\')">'+portrait(n.id)+'<span>'+esc(n.name)+'<small>'+esc(V.activity(n))+'</small></span></button>').join('');
    }
    return {show,actions,summary,featured,visitors,mapPin,clearPin,tipList,saved};
})();
