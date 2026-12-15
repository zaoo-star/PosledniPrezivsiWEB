// Tahové volby pro polní souboje. Stav efektu je na jednotce, do uložení nepřidáváme DOM ani odkazy na cíl.
window.PPTactics = (() => {
    'use strict';
    function enabled(cs) {
        return !!cs && ['normal','explore3d'].includes(cs.combatType) && !cs.isVillageRaid &&
            !cs.isDungeon && !cs.isPvP && !cs.units.some(a=>a.isBoss||a.isWorldBoss||a.isRaidBoss||a.dungeonGuardian);
    }
    function covered(cs,p,foe) {
        if(!p||!foe)return false;
        if(cs.les)return PPLes.cover(cs,p,foe);
        const dx=foe.x-p.x,dy=foe.y-p.y,n=Math.max(Math.abs(dx),Math.abs(dy));
        if(n<2)return false;
        return !!cs.terrain?.[p.y+Math.round(dy/n)]?.[p.x+Math.round(dx/n)]?.blocked;
    }
    const T=(cs,en)=>window.PP_LANG==='en'?en:cs;
    // Jen běžní lidé se záznamem na mapě. Žádné duely, bossové ani nájezdy.
    function parley(cs,u,foe){
        const trip=cs?.les?.trip;
        if(!trip||cs.combatType!=='explore3d'||!enabled(cs)||!u?.isPlayer||!foe?.alive||
            foe.hp<=0||foe.left||foe.confused||foe.team!=='enemy'||cs._openingStrike)return;
        const enemies=cs.units.filter(q=>q.team==='enemy'),index=enemies.indexOf(foe);
        const e=trip.enemies?.[trip.group?.[index]];
        if(!e||e.left||e.isBoss||!PPKraj.isHuman(e))return;
        const morale=Math.max(0,Math.ceil(foe.hp*100/foe.maxHp)-enemies.filter(q=>!q.alive).length*15-(foe.trailWeak?10:0));
        return {e,morale,cost:morale<=35?0:morale<=65?2:4};
    }
    function high(cs,a,b){
        const pit=q=>cs.terrain?.[q.y]?.[q.x]?.type==='crater';
        return cs.les&&!pit(a)&&pit(b)&&PPLes.dist(a,b)>1;
    }
    function status(foe) {
        return [foe.trailMark>0?'Značka ×'+foe.trailMark:'',foe.trailWeak?'Oslabení':''].filter(Boolean).join(' · ');
    }
    function boost(cs,source,target,raw,mode) {
        if(source.team!=='player' ||target.team!=='enemy'|| raw<=0)return raw;
        let mult=1;
        if(enabled(cs)&&high(cs,source,target)){
            mult+=.1;
            cs.log.push(T('Výhoda převýšení +10 %.','Higher ground +10%.'));
        }
        if(mode==='power'){
            mult+=.75;
            cs.log.push(source.name+' • Silný úder (+75 % před obranou).');
        } else if(mode==='weak'){
            target.trailWeak=true;
            cs.log.push(target.name+' • Příští běžný zásah má poloviční sílu.');
        }
        if(target.trailMark>0){
            target.trailMark--;
            mult+=.35;
            cs.log.push(source.name+' • Využitá značka (+35 % před obranou).');
        }
        return mult===1?raw:Math.round(raw*mult);
    }
    function damageAI(cs,source,target,raw) {
        if(source.team==='player')return boost(cs,source,target,raw);
        return raw;
    }
    function reduce(cs,source,target,hit) {
        if(source.team!=='enemy'||target.team!=='player'||hit<=0)return hit;
        let amount=hit;
        if(enabled(cs)&&cs.pairShield){
            cs.pairShield=false;
            amount=Math.max(1,Math.floor(amount*.5));
            cs.log.push(T('Souhra zachytila polovinu zásahu.','Teamwork absorbed half the hit.'));
        }
        if(source.trailWeak){
            source.trailWeak=false;
            amount=Math.max(1,Math.floor(amount*.5));
            cs.log.push(source.name+' • Oslabení snížilo zásah na '+amount+'.');
        }
        if(cv2On()&&enabled(cs)&&covered(cs,target,source)){
            amount=Math.max(1,Math.floor(amount*.7));
            cs.log.push(target.name+' • Kryt snížil zásah na '+amount+'.');
        }
        return amount;
    }
    function badge(g,G,c) {
        const p=G.center(c.x,c.y),s=Math.max(4,Math.min(8,p.cw*.16));
        g.save();g.translate(p.x,p.y);
        g.beginPath();g.moveTo(-s,-s);g.lineTo(s,-s);g.lineTo(s,s*.2);
        g.lineTo(0,s);g.lineTo(-s,s*.2);g.closePath();
        g.fillStyle='#153e39';g.fill();g.lineWidth=1.5;g.strokeStyle='#94ffcf';g.stroke();g.restore();
    }
    function draw(g,G,cs) {
        if(!enabled(cs))return;
        const u=cs.selectedUnit,foe=cv2FocusUnit(cs);
        if(cv2CanAct(cs) && foe){
            if(cs.selectedAction==='move'){
                for(const m of cs.validMoves||[])if(covered(cs,m,foe))badge(g,G,m);
            }
            if(covered(cs,u,foe)){
                const p=G.center(u.x,u.y);
                g.save();g.translate(p.cw*.34,0);badge(g,G,u);g.restore();
            }
        }
        for(const target of cs.units){
            if(!target.alive||(!target.trailMark&&!target.trailWeak))continue;
            const p=G.center(target.x,target.y);
            g.save();g.translate(p.x,p.y+p.rh*.24);
            g.strokeStyle=target.trailMark?'#ffb245':'#a2deff';g.lineWidth=2;g.setLineDash([3,3]);
            g.beginPath();g.ellipse(0,0,p.cw*.52,p.rh*.34,0,0,7);g.stroke();g.restore();
        }
    }
    function canReach(cs,u,foe) {
        const prev=cs.validTargets, n=cs.log.length;
        try {
            calculateValidTargets(u);
            return cs.validTargets.includes(foe);
        } finally {
            cs.validTargets=prev;
            cs.log.length=n;
        }
    }
    function open() {
        const cs=window.combatState;
        if(!enabled(cs)||!cv2CanAct(cs))return;
        const u=cs.selectedUnit,foe=cv2FocusUnit(cs);
        const stage=document.querySelector('#cv2 .cv2-stage');
        if(!foe||!stage||stage.querySelector('.tr-sheet'))return;
        const inRange=canReach(cs,u,foe);
        const root=document.createElement('section');
        root.className='tr-sheet tt-sheet';
        root.setAttribute('role','dialog');
        root.setAttribute('aria-label','Taktika');
        const cover=covered(cs,u,foe);
        const st=status(foe);
        const n=u.actionsLeft;
        root.innerHTML=`<div class="tt-head">${_cv2Portrait(foe)}<div><span class="tr-sub">Taktika · ${n} ${n>=5?'akcí':'akce'}</span>
            <h2>${_cv2Esc(String(foe.name).replace(/^💀\s*/,'Elita • '))}</h2><small>${Math.ceil(foe.hp)} / ${Math.ceil(foe.maxHp)} HP · ${inRange?'V dosahu':'Mimo dosah'}</small></div></div>
            <button type="button" class="tr-close" aria-label="Zavřít taktiku">×</button>
            <div class="tr-main"><div class="tr-note">${cover?'Jsi v krytu vůči tomuto cíli. Běžný zásah je o 30 % slabší.':'Zelený štít na poli označuje kryt vůči vybranému cíli (−30 % z běžného zásahu).'}${st?'<br>'+st:''}</div>
            <div class="tr-options"></div></div>`;
        stage.append(root);
        root.querySelector('.tr-close').onclick=()=>root.remove();
        function add(mode,title,desc,cost,pic,disabled) {
            const b=document.createElement('button');
            b.type='button';b.dataset.tactic=mode;b.disabled=disabled||cost>n;b.className='tr-pick';
            b.innerHTML=`<img src="img/tlacitka/${pic}.webp" alt=""><span><b>${title}</b><small>${desc}</small></span><strong>${'◆'.repeat(cost)}</strong>`;
            b.onclick=()=>{
                if(!b.isConnected)return;
                root.remove();
                if(window.combatState!==cs||cs.selectedUnit!==u||!cv2CanAct(cs)||!foe.alive||u.actionsLeft<cost||!cs.units.includes(foe))return;
                if(mode==='show')return selectAction('move');
                if(mode==='parley'){
                    const p=parley(cs,u,foe);
                    if(!p||p.cost!==offer.cost||p.cost&&!PPKraj.pay({scrap:p.cost}))return;
                    foe.left=p.e.left='yield';foe.alive=false;foe.actionsLeft=0;
                    cs.log.push(foe.name+T(' přijímá dohodu a odchází.',' accepts the deal and leaves.'));
                    PPParta.remember('peace');
                    cs.selectedAction=null;cs.validTargets=[];cs.validMoves=[];
                    if(!checkCombatEnd())useAction(u,1);
                    return;
                }
                if(mode==='pair'){
                    if(!u.isPlayer||cs.pairUsed||!PPParta.partner(cs))return;
                    cs.pairUsed=cs.pairShield=true;
                    cs.log.push(T('Souhra • další zásah družiny −50 %.','Teamwork • next hit against the party −50%.'));
                    cs.selectedAction=null;cs.validTargets=[];cs.validMoves=[];
                    return useAction(u,1);
                }
                if(mode==='mark'){
                    if(foe.trailMark>0)return;
                    foe.trailMark=2;
                    cs.log.push(u.name+' • Označený cíl '+foe.name+' na dva zásahy.');
                    cs.selectedAction=null;cs.validTargets=[];cs.validMoves=[];
                    useAction(u,1);
                } else {
                    if(!canReach(cs,u,foe))return cv2HintText('Cíl už není v dosahu.');
                    if(Date.now()-(cs._lastPlayerAttackAt||0)<350)return cv2HintText('Počkej na konec předchozího útoku.');
                    playerAttackTarget(foe,mode);
                }
            };
            root.querySelector('.tr-options').append(b);
        }
        const offer=parley(cs,u,foe);
        if(offer)add('parley',offer.cost?T('Dohodnout odchod','Negotiate withdrawal'):T('Přijmout kapitulaci','Accept surrender'),
            T('Morálka ','Morale ')+offer.morale+' % · '+offer.cost+T('× šrot. Cíl odejde bez kořisti.',' scrap. The target leaves without dropping loot.'),
            1,'handshake',offer.cost>0&&!PPKraj.can({scrap:offer.cost}));
        if(u.isPlayer&&PPParta.partner(cs)&&!cs.pairUsed)
            add('pair',T('Souhra','Teamwork'),T('Další zásah proti družině −50 %. Jednou za boj.','Halve the next hit against your party. Once per fight.'),1,'checked-shield',false);
        if(high(cs,u,foe))root.querySelector('.tr-note').append(T(' Převýšení +10 %.',' Higher ground +10%.'));
        add('power','Silný úder','Síla zásahu +75 % před odečtením obrany.',2,'biceps',!inRange);
        add('weak','Vyvedení z rovnováhy','Zasáhni a oslab příští běžný zásah cíle o 50 %.',2,'lightning-arc',!inRange||foe.trailWeak);
        add('mark','Označit pro družinu','Dva další zásahy proti cíli mají +35 % před obranou. Funguje i z dálky.',1,'eye-target',foe.trailMark>0);
        add('show','Ukázat pohyb','Zobraz cesty a kryt. Každý krok stojí jednu akci.',0,'compass',false);
    }
    return {enabled,open,parley,draw,boost,damageAI,reduce,covered,status};
})();
