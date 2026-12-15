// Zaměření předmětu je dočasné. Ukládají se až následky potvrzené akce.
window.PPOkoli=(()=>{
    'use strict';
    const D=PPSkody,plans=new WeakMap(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
    const canShoot=w=>!!w?.ammoType&&w.id!=='chainsaw';
    const icon='<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="3"/><path d="M16 1v9m0 12v9M1 16h9m12 0h9"/></svg>';
    function ammoText(){
        const w=state.equipped?.weapon;
        return canShoot(w)?'Munice '+getAmmoCount(w.ammoType):'Bez střelby';
    }
    function weaponButton(b,on){
        const w=state.equipped?.weapon;
        const id=w?.id||'';
        const src=ITEM_CUSTOM_ICONS[id]||'img/tlacitka/crossed-swords.webp';
        b.classList.toggle('on',on);
        b.setAttribute('aria-pressed',String(on));
        b.setAttribute('aria-label',on?'Ukončit bojový mód':'Zbraň • zapnout bojový mód');
        if(!b.firstElementChild||b.dataset.equipped!==id){
            b.dataset.equipped=id;
            const img=document.createElement('img');img.alt='';img.src=src;
            img.onerror=()=>{img.onerror=null;img.src='img/tlacitka/crossed-swords.webp';};
            b.replaceChildren(img,document.createElement('span'));
        }
        b.lastElementChild.textContent=on?'Chůze':'Zbraň';
    }
    const available=cs=>cv2CanAct(cs)&&canShoot(getUnitWeapon(cs.selectedUnit));
    const active=cs=>plans.has(cs);
    function target(cs,u){
        const p=plans.get(cs);
        return p?.u===u&&p.o&&!p.reason&&p.round===cs.round?p.o:null;
    }
    const floor=p=>p&&{x:p.x,y:p.y,floor:true,key:'zem:'+p.x+':'+p.y};
    function resolve(cs,id,field=D.fieldFor(cs)){
        const f=/^zem:(\d+):(\d+)$/.exec(id);
        if(f){
            const q={x:+f[1],y:+f[2]};
            return field.valid(q)?floor(q):null;
        }
        const actor=/^postava:(\d+)$/.exec(id);
        if(actor&&!cs.ve2){
            const u=cs.units[+actor[1]];
            return u?.alive?{key:id,actor:u,x:u.x,y:u.y}:null;
        }
        return field.boxes?.find(b=>b.key===id)||field.targets.find(a=>!a.gone&&key(a)===id);
    }
    const key=o=>o.key||o.x+','+o.y+','+o.i;
    function inspect(cs,obj,unit){
        const field=D.fieldFor(cs);
        const o=resolve(cs,key(obj),field);
        if(!o)return null;
        const outside=!!cs.ve2,u=outside?cs.ve2.hero:unit;
        const w=outside?state.equipped?.weapon:getUnitWeapon(u);
        if(!canShoot(w))return null;
        const mag=!outside&&u.isPlayer&&weaponHasMagazine(w);
        const ammo=u.isCompanion?null:mag?u.magazine||0:getAmmoCount(w.ammoType);
        const fog=cs.combatModifier?.effect==='range'?Math.abs(cs.combatModifier.value):0;
        const dist=field.dist(u,o);
        const range=outside?PPLes.aim(cs,{alive:true,cell:o})?.reach:fog?Math.max(2,4-fog):99;
        const pattern=o.actor?.team==='enemy'?null:D.volatile(o)||w.special==='splash'?D.plan(cs,field,o,w.special==='splash'?2:1,true):null;
        if(o.actor)o.amount=Math.max(1,Math.round((Number(w.damage)||10)-(o.actor.defense||0)*.25));
        const hits=pattern?.hits||[],foes=hits.filter(a=>a.u.team!=='player'),friends=hits.filter(a=>a.u.team==='player');
        let reason='';
        if(!dist)reason='Stojíš na cíli';
        else if(o.floor&&cs.terrain?.[o.y]?.[o.x]?.blocked&&!cs.les)reason='Tady je pevná překážka';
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
            // Dotek horní části stožáru, stromu či věže má patřit tomuto modelu.
            if(all&&o.p&&!o.wall&&o.p.sprite==null){
                const height=o.i==='tower'?205:[0,1,2,3,4,12,33].includes(o.i)?175:o.i===21?114:large?97:0;
                const z=a.scale,base=G.point(o.p.x,o.p.y);
                if(height&&y<base.y&&y>base.y-z*height&&dx<z*(o.i===21?13:large?43:25))d=Math.min(d,.48+dx/(94*z));
            }
            if(o.p&&PPTeren.shape(o.p)){
                const q=G.point(o.p.x,o.p.y);
                const mask=PPTeren.contains(o.p,o.p.x+(x-q.x)/G.z,o.p.y+(y-q.y)/G.z,.055);
                if(mask)d=Math.min(d,.57);
                else if(!same(tile,o)&&!(danger&&onIcon(a,x,y)))continue;
            }
            const direct=same(tile,o);
            if(o.wall&&!all&&!direct)continue;
            if(danger&&onIcon(a,x,y))d=.12;
            if(direct)d=Math.min(d,.86);
            if(d>1||(!all&&body&&!direct&&d>.53))continue;
            if(!all&&!danger&&!direct&&cs.selectedAction!=='attack'&&(o.i!==7||d>.74))continue;
            if(d<score){score=d;best=o;}
        }
        if(all&&(!best||best.wall)){
            const face=field.wallAt?.(G,{x,y},cs.ve2?.hero||cs.selectedUnit);
            if(face)return face;
        }
        return best;
    }
    const onIcon=(a,x,y)=>Math.abs(a.y-y-(Math.max(11,Math.min(28,21*a.scale))+6))<9&&Math.abs(x-a.x)<11;
    function anchor(o,G){
        const a=G.center(o.x,o.y);
        if(!o.p)return {...a,y:a.y-(o.actor?.55:o.box?.29:0)*a.cw,scale:a.cw/59};
        const p=G.point(o.p.x,o.p.y),scale=G.z*o.p.s;
        const dy=PPTeren.shape(o.p)?.height*PPTeren.metre*.41||({5:6,6:19,7:21,16:30,17:41,20:41,31:25,32:26,34:31,35:15,tower:76,firepit:16,generator:32})[o.i]||(typeof o.i==='string'?51:28);
        return {x:p.x,y:p.y-dy*scale,scale};
    }
    function info(p,outside){
        const {o,pattern,foes,friends,reason}=p;
        const charge=pattern?.total||(pattern?1:0);
        const name=D.name(o);
        let effect=charge?(charge>1?'Řetězec ×'+charge:'Výbuch')+' · dosah 2 pole':
            o.floor?'Na zemi zůstane stopa po zásahu.':o.box?'Zničíš skrýš i celý její obsah.':
            o.actor?o.actor.team==='enemy'?'Běžný útok na protivníka':'Zásah spojence • −'+Math.min(o.amount,o.actor.hp)+' HP':
            D.remaining(o)>1?'Poškodíš objekt. Další zásah ho zničí.':'Zničíš objekt.';
        if(o.wall&&!charge){
            const another=p.field.targets.some(a=>a.wall?.house===o.wall.house&&a.gone);
            effect=!pattern&&!o.wall.level?'První zásah poškodí zeď. Druhý otevře průchod.':
                another?'Budova se zřítí. Sutinami projdeš.':'Ve zdi vznikne průchod.';
        }
        if(charge)effect+=foes.length?' · nepřátelé '+foes.length:' · bez nepřátel';
        if(pattern&&p.field.scorch&&!o.wall)effect+=' · může vzniknout kráter';
        if(!outside)effect=effect.replace(/\.$/,'')+' · zásah '+Math.round(100*(1-manualMissChance(p.u,p.w)))+' %';
        const cost=outside?'1 rána':p.u.isCompanion?'1 akce':'1 akce · 1 rána';
        const risk=friends.map(a=>a.u.isPlayer?'ty':a.u.name||'společník').join(', ');
        const lost=pattern&&[...pattern.broken.keys()].some(q=>q.box);
        const warn=reason||[o.actor?.team==='player'?'Pozor, míříš na vlastní tým!':'',
            risk?'V ohrožení · '+_cv2Esc(risk):'',lost?'Přijdeš o kořist v dosahu.':''].filter(Boolean).join(' • ');
        const count=p.ammo==null?'':' z '+p.ammo;
        return '<div class="ok-data"><div><b>'+_cv2Esc(name)+'</b><span>'+cost+count+'</span></div>'+
            '<small>'+effect+'</small>'+(warn?'<strong>'+warn+'</strong>':'')+'</div>'+
            '<div class="ok-actions"><button type="button" class="ok-fire" '+(reason?'disabled':'')+'>Vystřelit</button>'+
            (p.ground&&!o.floor?'<button type="button" class="ok-ground">Na zem</button>':'')+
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
            _cv2Kick(240);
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
    function tap(cs,G,x,y,body,forceGround=false){
        const edit=plans.has(cs);
        if(!edit&&(!canShoot(getUnitWeapon(cs.selectedUnit))||cs.selectedAction==='move'))return false;
        const ground=G.hit(x,y);
        let o;
        if(edit&&!forceGround){
            if(body&&body!==cs.selectedUnit&&cs.units.includes(body))o={key:'postava:'+cs.units.indexOf(body)};
            else o=D.fieldFor(cs).boxes?.find(q=>{
                const a=anchor(q,G);
                return same(ground,q)||Math.abs(a.x-x)<Math.max(14,20*a.scale)&&Math.abs(a.y-y)<Math.max(14,24*a.scale);
            });
        }
        if(!o&&!forceGround)o=pick(cs,G,x,y,edit,body);
        if(!o&&edit)o=floor(ground);
        if(!o)return edit;
        const p=inspect(cs,o,cs.selectedUnit);
        if(!p)return edit;
        const r=document.getElementById('cv2'),foot=r.querySelector('.cv2-foot');
        discard(cs);
        cv2Detail(cs).path=null;
        const panel=p.panel=document.createElement('div');
        panel.className='ok-panel';panel.setAttribute('aria-live','polite');
        if(edit)p.ground=ground;
        panel.innerHTML=info(p,false);
        const down=panel.querySelector('.ok-ground');
        if(down)down.onclick=()=>tap(cs,G,x,y,null,true);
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
            if(check.o.actor&&(check.o.actor!==p.o.actor||!same(check.o,p.o)))return cv2HintText('Cíl se změnil');
            if(check.o.actor?.team==='enemy'){
                cs.selectedAction=null;
                cv2Detail(cs).focus=check.o.actor;
                return clickCell(check.o.x,check.o.y);
            }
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
    function explore(E,s,o,ground){
        const p=inspect(E,o);
        const panel=document.getElementById('ve2choice');
        if(!p||!panel)return false;
        s.goal=s.loot=s.foe=null;E.ve2.route=[];
        if(s.walk){s.waitFor={prop:o,ground};return true;}
        s.aim={cell:o,prop:o};s.blockedAim=!!p.reason;
        const a=s.G.center(p.u.x,p.u.y),b=s.G.center(o.x,o.y);
        E.ve2.facing=PPLes.art.facing(a,b,E.ve2.facing);
        panel.classList.add('les-aim','ok-trip');
        p.ground=ground;
        panel.innerHTML=info(p,true);
        const down=panel.querySelector('.ok-ground');
        if(down)down.onclick=()=>{
            if(plans.get(E)!==p)return;
            explore(E,s,floor(ground));
        };
        const G=s.G,limit=G.h-panel.offsetHeight-14;
        if(!p.reason&&b.y+2*G.z*30>limit&&G.h>240){
            s.beforeAim??={z:s.z,cx:s.cx,cy:s.cy,auto:s.auto};
            s.auto=false;s.cy+=(b.y+2*G.z*30-limit)/G.z;
        }
        plans.set(E,p);
        panel.querySelector('.ok-off').onclick=()=>{PPLes.cancel(E,true);ve2Hint(s.free?'Vyber další cíl':'Klepni, kam jít');};
        panel.querySelector('.ok-fire').onclick=()=>{
            if(window._explore3D!==E||plans.get(E)!==p||E.ve2.busy||!E.running||E._diceBusy||E.inCombat||window.combatState)return;
            const check=inspect(E,o);
            PPLes.cancel(E,true);
            if(!check||check.reason||p.w.id!==check.w.id)return ve2Hint(check?.reason||'Zamiř znovu');
            if(check.foes.length){
                E.running=false;E.inCombat=true;
                start3DCombat(check.foes[0].u,{opening:true,object:key(o),caught:check.foes.map(a=>a.u)});
            }else{
                if(!consumeAmmo(p.w.ammoType,1))return ve2Hint('Chybí munice');
                const status=document.querySelector('#cv2.les-fighting .cv2-state strong');
                if(status)status.textContent=ammoText();
                const result=D.impact(E,check.field,check.o,check.pattern,check.u);
                PPLes.sound(E,check.o,true);
                const fallen=o.wall&&check.field.targets.every(a=>a.wall?.house!==o.wall.house||a.gone);
                ve2Hint(o.floor&&!check.pattern?'Zásah země':o.box?'Kořist zničena':E.les.damage.marks.some(m=>same(m,o))?'Kráter • uvnitř máš o 20 % vyšší obranu':o.wall?(fallen?'Dům se zřítil • sutinami projdeš':o.gone?'Ve zdi je průchod':'Zeď praskla • ještě jeden zásah'):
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
    function overlay(g,G,cs,now,under=false,free=false){
        const p=plans.get(cs);
        if(under){area(g,G,cs,p,now);return;}
        if(cs.ve2?!canShoot(state.equipped?.weapon):!cv2CanAct(cs)||!canShoot(getUnitWeapon(cs.selectedUnit)))return;
        const field=p?.field||D.fieldFor(cs);
        const w=G.w||cs._cv2W,h=G.h||cs._cv2H;
        const marked=new Set();
        const user=cs.ve2?.hero||cs.selectedUnit;
        const show=free&&!p?.o,range=show?PPLes.reach(state.equipped.weapon):0;
        for(const o of field.targets){
            if(o.gone)continue;
            const danger=D.volatile(o),focus=p?.o&&key(p.o)===key(o);
            if(!focus&&!danger&&!show&&(!p||p.o||cs.ve2))continue;
            const a=anchor(o,G);if(a.x<13||a.x>w-13||a.y<(cs.ve2?14:56)||a.y>h-10)continue;
            if(show&&!danger&&(field.dist(user,o)>range||!field.clear(user,o)))continue;
            if(o.wall&&!focus){
                if(marked.has(o.wall)||!field.clear(user,o))continue;
                marked.add(o.wall);
            }
            marker(g,a,focus,danger,now);
        }
        if(p?.o&&(p.o.actor||p.o.floor||p.o.box))marker(g,anchor(p.o,G),true,false,now);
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
    return {available,active,target,canShoot,icon,weaponButton,ammoText,marker,resolve,floor,tap,discard,open,pick,hazardAt,explore,opening,overlay};
})();
