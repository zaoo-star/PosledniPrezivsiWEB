/* Rozhovory používají stejný portrét, navigaci a ovládání jako původní úkoly. */
window.PPLide = (() => {
    'use strict';
    const V=PPVztahy;
    const {open,button,icon,portrait}=PPSetkani;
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
    function featured(ui,n,container) {
        const id=n.id, s=PPOsudy[id], l=V.life(id), p=V.schedule(n);
        const first=V.incoming(id)[0];
        let title=s.title, detail=l.done?'Vyřídit vzkaz · '+V.name(s.to):'Osobní příběh', group='story';
        if(l.letter==='closed') {title='Příběh uzavřen';detail=s.title;}
        if(l.letter==='pending') detail='Vzkaz · '+V.name(s.to)+' · '+V.place(V.spot(V.find(s.to)));
        if(l.letter==='reply') detail='Předat odpověď';
        if(l.promise) detail=V.tasks(id)[0];
        if(first) {title='Neseš vzkaz';detail=first.name;group='messages';}
        if(p.type==='sick'||p.type==='fight') {group='story';title=p.type==='sick'?'Pomoc při horečce':'Urovnat hádku';detail=V.activity(n);}
        if(p.type==='guest' && l.hosted!==V.day()) {title='Zásilka pro osadu';detail='Převzít do skladu';group='shop';}
        if(l.offense) {title='Dát věci do pořádku';detail=l.offense;group='story';}
        if(l.deal?.due<=Date.now() || l.loan) {
            title=l.loan?'Splatit dluh':'Vyzvednout podíl';
            detail=l.loan?V.tasks(id).find(t=>t.startsWith('Dluh')):'Karavana se vrátila';
            group='finance';
        }
        const b=row({...ui,body:container},title,detail,'story',()=>show(id,group),'li-feature sk-wide');
        b.dataset.life='featured';
        if(group!=='story') button(container,s.title,'story',()=>show(id,'story'),'sk-wide');
        if(first && group!=='messages') button(container,'Předat vzkaz','send',()=>show(id,'messages'),'sk-wide');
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
            line(body,'li-due','Vyřiď vzkaz · '+to.name+' · '+V.place(V.spot(to)));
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
            if(l.promise) line(body,'li-due',V.describe(s.need)+' · '+V.stamp(l.promise.due)+(l.promise.late?' · po termínu':''));
        }
    }
    function change(ui,id,group,choice) {
        if(!ui.overlay.isConnected) return;
        const n=V.find(id);
        if(!V.here(n)) {showNPCDetail(id);return;}
        const check=open(n,'Potvrdit volbu',false);
        line(check.body,'li-you',choice.label);
        line(check.body,choice.risk?'li-danger':'li-due',choice.detail);
        if(choice.key==='lie') line(check.body,'li-hint','I úspěšná lež sníží pověst. Při neúspěchu se zpráva rozšíří i mezi známé.');
        const accept=button(check.body,'Potvrdit','done',()=>{
            if(!check.overlay.isConnected||accept.disabled) return;
            accept.disabled=true;
            const result=PPDohody.execute(id,choice);
            const out=open(n,result?'Odpověď':'Situace se změnila');
            if(result) {
                line(out.body,'li-you',choice.label);
                say(out.body,result.reply);
                line(out.body,'sk-stripe',result.reason);
                const deltas=line(out.body,'li-outcome','');
                for(const text of result.delta) line(deltas,/−|-[0-9]/.test(text)?'li-negative':'',text,'span');
                if(!result.delta.length) deltas.remove();
                if(V.here(n)) {
                    const next=group==='story'&&V.life(id).done&&!V.life(id).letter?'Komu mám co vyřídit?':'Pokračovat';
                    button(out.body,next,'chat',()=>show(id,group==='messages'?'story':group,group!=='messages'),'sk-main');
                }
            } else {
                line(out.body,'li-note','Volba už není dostupná. Zkontroluj místo, čas a zásoby. Nic se neodečetlo.');
            }
        },choice.risk?'li-risk':'sk-main');
        accept.dataset.life='confirm';
        button(check.body,'Zpět','back',()=>show(id,group,true),'sk-back');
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
        if(group==='messages') {
            say(body,'Prý pro mě něco máš. Kdo tě posílá?');
            for(const sender of V.incoming(id)) {
                const link=line(body,'li-link','','div');
                link.innerHTML=portrait(sender.id)+'<span>'+esc(sender.name)+'<small>'+esc(PPOsudy[sender.id].title)+'</small></span>';
            }
        }
        if(group==='shop') {
            line(body,'li-note','Jeden balíček denně. Cena závisí na náladě a vztahu. Máš '+V.count('money')+' peněz.');
            if(id!=='kid_peta') row(ui,groupTitle.finance,'Dluhy, vklady a podíly','trade',()=>show(id,'finance'),'li-feature').dataset.life='finance';
        }
        if(group==='finance') line(body,'li-hint','Máš '+V.count('money')+' peněz. Můžeš mít jednu půjčku a jeden společný podnik. Lhůty běží i mimo hru.');
        if(group==='help') line(body,'li-hint','Výcvik zlepší šanci při rozhovorech se všemi lidmi. Od každého se můžeš naučit jednu věc.');
        if(choices.length) line(body,'sk-stripe',group==='story'?'Co odpovíš?':group==='messages'?'Vzkazy na cestě':'Možnosti');
        else if(!V.life(id).done || group!=='story') line(body,'li-hint','Teď se nemůžeš domlouvat. Zkus to po probuzení nebo po boji.');
        const priority=k=>['guest','repay','sorry','cure','mediate'].includes(k)||k.startsWith('deliver-')?0:1;
        choices.sort((a,b)=>priority(a.key)-priority(b.key));
        for(const a of choices) {
            const glyph=a.risk?'story':group==='story'?'chat':group==='messages'?'send':group==='help'?'relation':'trade';
            const b=row(ui,a.label,a.detail,glyph,()=>change(ui,id,group,a),a.risk?'li-risk':'',a.lock);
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
    return {show,actions,summary,featured,visitors};
})();
