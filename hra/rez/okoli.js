// Zaměření předmětu je dočasné. Ukládají se až následky potvrzené akce.
window.PPOkoli=(()=>{
    'use strict';
    const D=PPSkody,plans=new WeakMap(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
    const canShoot=w=>!!w?.ammoType&&w.id!=='chainsaw';
    function available(cs){
        return cv2CanAct(cs)&&canShoot(getUnitWeapon(cs.selectedUnit))&&
            D.fieldFor(cs).targets.some(o=>!o.gone);
    }
    const key=o=>o.key||o.x+','+o.y+','+o.i;
    function inspect(cs,obj,unit){
        const field=D.fieldFor(cs);
        const o=field.targets.find(a=>!a.gone&&key(a)===key(obj));
        if(!o)return null;
        const outside=!!cs.ve2,u=outside?cs.ve2.hero:unit;
        const w=outside?state.equipped?.weapon:getUnitWeapon(u);
        if(!canShoot(w))return null;
        const mag=!outside&&u.isPlayer&&weaponHasMagazine(w);
        const ammo=u.isCompanion?null:mag?u.magazine||0:getAmmoCount(w.ammoType);
        const fog=cs.combatModifier?.effect==='range'?Math.abs(cs.combatModifier.value):0;
        const dist=field.dist(u,o);
        const range=outside?PPLes.aim(cs,{alive:true,cell:o})?.reach:fog?Math.max(2,4-fog):99;
        const pattern=D.volatile(o)||w.special==='splash'?D.plan(cs,field,o,w.special==='splash'?2:1):null;
        const hits=pattern?.hits||[],foes=hits.filter(a=>a.u.team!=='player'),friends=hits.filter(a=>a.u.team==='player');
        let reason='';
        if(!dist)reason='Stojíš na cíli';
        else if(ammo===0)reason=mag?'Nejdřív přebij':'Chybí munice';
        else if(dist>range)reason='Mimo dosah';
        else if(!field.clear(u,o))reason='Ve výhledu je překážka';
        else if(outside&&friends.length)reason='Ustup z dosahu výbuchu';
        else if(outside&&foes.some(a=>a.u.opened))reason='První výstřel už proběhl';
        return {o,field,pattern,u,w,foes,friends,dist,reason,ammo,round:cs.round};
    }
    // Zásah do kresby předmětu i do jeho pole. V režimu Okolí lze zvolit i kryt pod jednotkou.
    function pick(cs,G,x,y,all=false,body=false){
        const tile=G.hit(x,y);
        const field=D.fieldFor(cs);
        let best=null,score=Infinity;
        for(const o of field.targets){
            if(o.gone)continue;
            const danger=D.volatile(o);
            if(!all&&!danger&&body)continue;
            if(!cs.les){
                if(same(tile,o)&&(all||!body&&(danger||o.t.blocked)))return o;
                continue;
            }
            const a=anchor(o,G),dx=Math.abs(x-a.x),dy=Math.abs(y-a.y);
            const large=typeof o.i==='string',wide=large||[7,16].includes(o.i)||o.p?.sprite===8;
            const sx=Math.max(16,(wide?53:23)*a.scale),sy=Math.max(15,(large?61:wide?33:22)*a.scale);
            let d=Math.hypot(dx/sx,dy/sy);
            const direct=same(tile,o);
            if(o.wall&&!all&&!direct)continue;
            if(danger&&onIcon(a,x,y))d=.12;
            if(direct)d=Math.min(d,.86);
            if(d>1||(!all&&body&&!direct&&d>.53))continue;
            if(!all&&!danger&&!direct&&cs.selectedAction!=='attack'&&(o.i!==7||d>.74))continue;
            if(d<score){score=d;best=o;}
        }
        if(!cs.ve2&&all&&(!best||best.wall)){
            const face=field.wallAt?.(G,{x,y},cs.selectedUnit);
            if(face)return face;
        }
        return best;
    }
    const onIcon=(a,x,y)=>Math.abs(a.y-y-(Math.max(11,Math.min(28,21*a.scale))+6))<9&&Math.abs(x-a.x)<11;
    function anchor(o,G){
        const a=G.center(o.x,o.y);
        if(!o.p)return {...a,scale:a.cw/59};
        const p=G.point(o.p.x,o.p.y),scale=G.z*o.p.s;
        const dy=({5:6,6:19,7:21,16:30,17:41,20:41,31:25,32:26,34:31,35:15,tower:76,firepit:16,generator:32})[o.i]||(typeof o.i==='string'?51:28);
        return {x:p.x,y:p.y-dy*scale,scale};
    }
    function info(p,outside){
        const {o,pattern,foes,friends,reason}=p;
        const charge=pattern?.total;
        const name=D.name(o);
        let effect=charge?(charge>1?'Řetězec ×'+charge:'Výbuch')+' · dosah 2 pole':
            !pattern&&D.remaining(o)>1?'Poškodíš kryt · vydrží 2 zásahy':'Zničíš kryt';
        if(o.wall&&!charge){
            const another=p.field.targets.some(a=>a.wall?.house===o.wall.house&&a.gone);
            effect=!pattern&&!o.wall.level?'První zásah poškodí zeď. Druhý otevře průchod.':
                another?'Budova se zřítí. Sutinami projdeš.':'Ve zdi vznikne průchod.';
        }
        if(charge)effect+=foes.length?' · nepřátelé '+foes.length:' · bez nepřátel';
        if(pattern&&p.field.scorch&&!o.wall)effect+=' · zůstane kráter';
        if(!outside)effect+=' · zásah '+Math.round(100*(1-manualMissChance(p.u,p.w)))+' %';
        const cost=outside?'1 rána':p.u.isCompanion?'1 akce':'1 akce · 1 rána';
        const risk=friends.map(a=>a.u.isPlayer?'ty':a.u.name||'společník').join(', ');
        const warn=reason||(risk?'V ohrožení · '+_cv2Esc(risk):'');
        return '<div class="ok-data"><div><b>'+_cv2Esc(name)+'</b><span>'+cost+'</span></div>'+
            '<small>'+effect+'</small>'+(warn?'<strong>'+warn+'</strong>':'')+'</div>'+
            '<div class="ok-actions"><button type="button" class="ok-fire" '+(reason?'disabled':'')+'>Vystřelit</button>'+
            '<button type="button" class="ok-off">Zrušit</button></div>';
    }
    function discard(cs){
        const p=plans.get(cs);
        if(!p)return;
        plans.delete(cs);
        p.panel?.parentNode?.style.removeProperty('min-height');p.panel?.remove();
        if(cs.ve2)ve2Kick(160);
        else {
            const r=document.getElementById('cv2');
            if(r){r.classList.remove('ok-active','ok-armed');r.querySelector('#okOpen')?.setAttribute('aria-pressed','false');}
            _cv2Kick(160);
        }
    }
    function open(cs){
        if(!available(cs)||cs!==window.combatState)return;
        if(plans.has(cs)){discard(cs);return;}
        const r=document.getElementById('cv2');
        plans.set(cs,{u:cs.selectedUnit,round:cs.round});
        cv2Detail(cs).path=null;
        r.classList.add('ok-active');
        r.querySelector('#okOpen')?.setAttribute('aria-pressed','true');
        _cv2Kick(280);
    }
    function tap(cs,G,x,y,body){
        const edit=plans.has(cs);
        if(!edit&&(!canShoot(getUnitWeapon(cs.selectedUnit))||cs.selectedAction==='move'))return false;
        const o=pick(cs,G,x,y,edit,body);
        if(!o)return edit;
        const p=inspect(cs,o,cs.selectedUnit);
        if(!p)return edit;
        const r=document.getElementById('cv2'),foot=r.querySelector('.cv2-foot');
        discard(cs);
        cv2Detail(cs).path=null;
        const panel=p.panel=document.createElement('div');
        panel.className='ok-panel';panel.setAttribute('aria-live','polite');
        panel.innerHTML=info(p,false);
        plans.set(cs,p);
        foot.style.minHeight=foot.offsetHeight+'px';
        r.classList.add('ok-active','ok-armed');
        r.querySelector('#okOpen')?.setAttribute('aria-pressed','true');
        foot.append(panel);
        panel.querySelector('.ok-off').onclick=()=>discard(cs);
        panel.querySelector('.ok-fire').onclick=()=>{
            if(!panel.isConnected||window.combatState!==cs||plans.get(cs)!==p||cs.round!==p.round||
                !cv2CanAct(cs)||cs.selectedUnit!==p.u||!cs.units.some(a=>a.alive&&a.team==='enemy'))return;
            if(Date.now()-(cs._lastPlayerAttackAt||0)<350)return cv2HintText('Počkej na konec útoku');
            const check=inspect(cs,o,p.u);
            discard(cs);
            if(!check||check.reason||check.w.id!==p.w.id||check.friends.some(a=>!p.friends.some(b=>a.u===b.u)))
                return cv2HintText(check?.reason||'Změna cíle, zamiř znovu');
            strike(cs,check,false);
        };
        _cv2Kick(300);
        return true;
    }
    function strike(cs,p,first){
        const {u,w,o,pattern,field}=p;
        window._lastShotSilver=false;
        if(!u.isCompanion){
            if(weaponHasMagazine(w)){
                if(!(u.magazine>0))return false;
                if(u.silverCount>0){u.silverCount--;window._lastShotSilver=true;}
                u.magazine--;
            }else if(!consumeAmmo(w.ammoType,1))return false;
        }
        cs._actionInProgress=true;cs._actionInProgressAt=cs._lastPlayerAttackAt=Date.now();
        cs.selectedAction=null;cs.validMoves=[];cs.validTargets=[];
        try{
            cs.log.push((first?'První výstřel':u.name)+' → '+D.name(o));
            if(!first&&Math.random()<manualMissChance(u,w)){
                cs.log.push('Střela míjí cíl.');
                D.miss(cs,u,o,true,w.special==='splash');
            }else{
                _kcAttackAnim(u,o,true);
                D.impact(cs,field,o,pattern,u);
            }
        }finally{
            cs._actionInProgress=false;
            if(!first&&window.combatState===cs)useAction(u,1);
        }
        return true;
    }
    function opening(cs,u,id){
        const p=inspect(cs,{key:id},u);
        return !!p&&!p.reason&&strike(cs,p,true);
    }
    function explore(E,s,o){
        const p=inspect(E,o);
        const panel=document.getElementById('ve2choice');
        if(!p||!panel)return false;
        s.goal=s.loot=s.foe=null;E.ve2.route=[];
        if(s.walk){s.waitFor={prop:o};return true;}
        s.aim={cell:o,prop:o};s.blockedAim=!!p.reason;
        const a=s.G.center(p.u.x,p.u.y),b=s.G.center(o.x,o.y);
        E.ve2.facing=PPLes.art.facing(a,b,E.ve2.facing);
        panel.classList.add('les-aim','ok-trip');
        panel.innerHTML=info(p,true);
        const G=s.G,limit=G.h-panel.offsetHeight-14;
        if(!p.reason&&b.y+2*G.z*30>limit&&G.h>240){
            s.beforeAim={z:s.z,cx:s.cx,cy:s.cy,auto:s.auto};
            s.auto=false;s.cy+=(b.y+2*G.z*30-limit)/G.z;
        }
        plans.set(E,p);
        panel.querySelector('.ok-off').onclick=()=>PPLes.cancel(E);
        panel.querySelector('.ok-fire').onclick=()=>{
            if(window._explore3D!==E||plans.get(E)!==p||E.ve2.busy||!E.running||E._diceBusy||E.inCombat||window.combatState)return;
            const check=inspect(E,o);
            PPLes.cancel(E);
            if(!check||check.reason||p.w.id!==check.w.id)return ve2Hint(check?.reason||'Zamiř znovu');
            if(check.foes.length){
                E.running=false;E.inCombat=true;
                start3DCombat(check.foes[0].u,{opening:true,object:key(o),caught:check.foes.map(a=>a.u)});
            }else{
                if(!consumeAmmo(p.w.ammoType,1))return ve2Hint('Chybí munice');
                const result=D.impact(E,check.field,o,check.pattern,check.u);
                const fallen=o.wall&&check.field.targets.every(a=>a.wall?.house!==o.wall.house||a.gone);
                ve2Hint(E.les.damage.marks.some(m=>same(m,o))?'Kráter • uvnitř máš o 20 % vyšší obranu':o.wall?(fallen?'Dům se zřítil • sutinami projdeš':o.gone?'Ve zdi je průchod':'Zeď praskla • ještě jeden zásah'):
                    (result?'Zničeno':'Poškozeno')+' • '+D.name(o));
                E.ve2.busy=true;
                setTimeout(()=>{E.ve2.busy=false;if(E===window._explore3D)ve2Kick();},420);
                ve2Status();ve2Kick(1800);
            }
        };
        ve2Hint('');ve2Kick(300);
        return true;
    }
    function area(g,G,cs,p,now){
        if(!p?.o)return;
        g.save();
        if(p.pattern)for(const v of p.pattern.cells.values()){
            const a=G.center(v.x,v.y);
            const pts=cs.les?Array.from({length:6},(_,i)=>[a.x+a.cw*.61*Math.sin(i*Math.PI/3),a.y-a.rh*.52*Math.cos(i*Math.PI/3)]):G.cell(v.x,v.y);
            g.beginPath();for(const q of pts)g.lineTo(...q);g.closePath();
            g.fillStyle=v.power>20?'#ff3e143e':'#f693141f';g.fill();
            g.lineWidth=1.1;g.strokeStyle=v.power>20?'#ff845de8':'#eec06aaa';g.stroke();
        }
        const a=G.center(p.u.x,p.u.y),b=anchor(p.o,G);
        {
            g.setLineDash([6,4]);g.lineDashOffset=reduced.matches?0:-now*.019;
            g.strokeStyle=p.reason?'#ed6760':'#ffe6a3';g.lineWidth=1.75;
            g.beginPath();g.moveTo(a.x,a.y-.68*a.cw);g.lineTo(b.x,b.y);g.stroke();
        }
        g.restore();
    }
    function marker(g,a,focus,danger,now){
        const {x,y}=a;
        g.save();g.translate(x,y);
        const size=Math.max(11,Math.min(28,21*a.scale));
        const col=focus?'#ffed97':danger?'#ff9845':'#e5e8ca';
        g.beginPath();
        if(focus){
            g.arc(0,0,size,0,Math.PI*2);
            for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.moveTo(0,size-6);g.lineTo(0,size+6);}
        }else if(danger){
            g.translate(0,-size-6+(reduced.matches?0:Math.sin(now*.004)*1.3));
            g.moveTo(0,-8);g.lineTo(8,6);g.lineTo(-8,6);g.closePath();
            g.fillStyle='#35170ef2';g.fill();g.moveTo(0,-3);g.lineTo(0,1.3);g.moveTo(0,2.7);g.lineTo(0,4.1);
        }else{
            for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.moveTo(-6,-8);g.lineTo(0,-14);g.lineTo(6,-8);}
        }
        g.strokeStyle='#120e0bdd';g.lineWidth=3.7;g.stroke();
        g.strokeStyle=col;g.lineWidth=focus?2:1.55;g.stroke();
        g.restore();
    }
    function overlay(g,G,cs,now,under=false){
        const p=plans.get(cs);
        if(under){area(g,G,cs,p,now);return;}
        if(cs.ve2?!canShoot(state.equipped?.weapon):!cv2CanAct(cs)||!canShoot(getUnitWeapon(cs.selectedUnit)))return;
        const field=p?.field||D.fieldFor(cs);
        const w=G.w||cs._cv2W,h=G.h||cs._cv2H;
        const marked=new Set();
        for(const o of field.targets){
            if(o.gone)continue;
            const danger=D.volatile(o),focus=p?.o&&key(p.o)===key(o);
            if(!focus&&!danger&&(!p||p.o||cs.ve2))continue;
            const a=anchor(o,G);if(a.x<13||a.x>w-13||a.y<(cs.ve2?14:56)||a.y>h-10)continue;
            if(o.wall&&!focus){
                if(marked.has(o.wall)||!field.clear(cs.selectedUnit,o))continue;
                marked.add(o.wall);
            }
            marker(g,a,focus,danger,now);
        }
        if(p?.pattern)for(const {u,p:pos,amount} of p.pattern.hits){
            const a=G.center(pos.x,pos.y);
            g.save();g.translate(a.x,cs.les?Math.max(14,a.y-1.42*a.cw):a.y+a.rh*.4);
            g.font='600 13px "PA Oswald",sans-serif';g.textAlign='center';g.textBaseline='middle';
            const friend=u.team==='player',txt=cs.ve2?'!':'−'+Math.min(u.hp,amount);
            g.fillStyle=friend?'#8f1f0a':'#2b1009';g.fillRect(-15,-9,30,18);
            g.fillStyle=friend?'#fff5b4':'#ffb074';g.fillText(txt,0,0);g.restore();
        }
    }
    function hazardAt(E,G,x,y){
        if(!canShoot(state.equipped?.weapon))return null;
        return D.fieldFor(E).targets.find(o=>!o.gone&&D.volatile(o)&&onIcon(anchor(o,G),x,y));
    }
    return {available,tap,discard,open,pick,hazardAt,explore,opening,overlay};
})();
