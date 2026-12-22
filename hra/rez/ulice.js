// Bučovice mají čtvercovou síť. Pro společný náhled výbuchu se převádí na x,y.
// Do uložené hry patří jen zásahy a stopy, nikdy obyvatelé, grafika ani cesty.
window.PPUlice=(()=>{
    'use strict';
    const D=PPSkody,{distance,project,unit}=PPMestoPlan;
    const key=p=>p.route?'n'+p.id:p.id?'b'+p.id:'t'+(p.plot??p.tiles[0].id);
    const hp=p=>p.route?1:p.art==='zamek'?4:p.tiles.length>1?3:
        typeof p.art==='string'&&!['lampa','deska','firepit'].includes(p.art)?2:1;
    const tile=p=>p.route?[p.progress>=.5&&p.to||p.cell]:p.tiles;
    const kind=p=>p.art==='bridge'?19:typeof p.art!=='number'?p.art==='lampa'?21:16:p.variant<4?32+p.variant:p.art;
    const name=p=>p.name||PPTeren.labels[p.art]||({lampa:'Pouliční lampa',kitchen:'Kuchyně',barracks:'Dům',garden:'Zahrada',ruina:'Trosky'})[p.art]||D.name({i:kind(p)});
    const grid=t=>({x:t.i,y:t.j});
    const changed=m=>!!(m.damage.dents?.length||Object.keys(m.damage.hits).length||Object.keys(m.damage.pits).length);
    function rebuild(m){
        m.sites=m.sites.filter(p=>!p.gone);
        m.people=m.people.filter(p=>!p.gone);
        const collapsed=m.bridges.filter(b=>b.gone);
        for(const span of collapsed)for(const t of span.tiles){
            t.bridge=false;t.blocked=true;
        }
        m.rebuild();
        // Uložená poloha či dříve vybraná cesta obyvatele může vést přes zřícený most.
        if(collapsed.length)for(const p of m.people){
            p.route=p.route.filter(t=>!t.blocked);
            if(p.cell.blocked||p.to&&!p.cell.next.includes(p.to)||
                p.path.some((t,i)=>!(i?p.path[i-1]:p.to||p.cell).next.includes(t))){
                const busy=new Set([m.hero.cell,m.hero.to,...m.people.flatMap(q=>[q.cell,q.to])]);
                const safe=p.cell.blocked?m.cells.filter(t=>!t.blocked&&!t.river&&!busy.has(t))
                    .sort((a,b)=>distance(a,p.cell)-distance(b,p.cell))[0]:p.cell;
                if(!safe)continue;
                Object.assign(p,{cell:safe,x:safe.x,y:safe.y,path:[],progress:0,to:null,frame:0,stop:0});
            }
        }
        PPMestoArt.refreshPlan(m);
    }
    // Škody z dřívějšího plánu města. Zůstávají u služeb a lidí, zbytek ulic se změnil.
    function moved(old){
        const keep=o=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>/^[bn]/.test(k)));
        const next={map:2,hits:keep(old.hits),pits:{},fires:keep(old.fires)};
        if(state.cityDamage)state.cityDamage=next;
        return next;
    }
    function init(m,note){
        m.note=note;m.fleeing=[];
        m.damage=state.cityDamage||{hits:{},pits:{},fires:{}};
        if(m.damage.map!==2)m.damage=moved(m.damage);
        m.shotBox=document.createElement('div');
        m.shotBox.className='bc-shot';m.shotBox.hidden=true;
        m.shotBox.setAttribute('aria-live','polite');
        m.$('.bc-view').append(m.shotBox);
        m.weapon=m.$('[data-cmd="mirit"]');
        PPOkoli.weaponButton(m.weapon,false);
        m.objects=[...m.props,...m.bridges];
        for(const p of [...m.objects,...m.people]){
            p.damage=m.damage.hits[key(p)]||0;
            p.gone=p.damage>=hp(p);
        }
        m.fireTiles=new Map();
        for(const p of m.objects)if(m.damage.fires[key(p)]>Date.now())m.fireTiles.set(p,m.damage.fires[key(p)]);
        if(PPSvet.flood(m)||changed(m))rebuild(m);
    }
    function cancel(m){
        m.shot=m.options=null;
        m.shotBox.hidden=true;
        m.root.classList.remove('bc-fighting');
        m.$('header strong').textContent='BUČOVICE';
        PPOkoli.weaponButton(m.weapon,false);
        m.note('');
    }
    function start(m){
        _ensureWeaponProperties();
        m.mode='aim';m.call=m.target=m.end=null;
        m.hero.path=[];m.walk=!!m.hero.to;
        m.root.classList.add('bc-fighting');
        m.$('header strong').textContent='BOJOVÝ MÓD';
        PPOkoli.weaponButton(m.weapon,true);
        m.ammoText=PPOkoli.ammoText();
        m.note(PPOkoli.canShoot(state.equipped?.weapon)?'Vyber postavu, předmět nebo zem':'Ve výbavě zvol zbraň na dálku',60000);
    }
    function clear(m,a,b){
        const n=distance(a,b);
        for(let j=1;j<n;j++){
            const t=m.cell(Math.round(a.i+(b.i-a.i)*j/n),Math.round(a.j+(b.j-a.j)*j/n));
            if(t?.building&&t.building!==a.building&&t.building!==b.building)return false;
        }
        return true;
    }
    function area(m,at,r){
        const targets=m.objects.flatMap(p=>p.gone?[]:p.tiles.map(t=>({...grid(t),i:kind(p),item:p})));
        const field={targets,valid:q=>!!m.cell(q.x,q.y),
            dist:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),
            clear:(a,b)=>clear(m,m.cell(a.x,a.y),m.cell(b.x,b.y))};
        const pattern=D.plan({units:[]},field,grid(at),r,true);
        const inWave=t=>pattern.cells.has(t.i+','+t.j);
        const objects=new Set([...pattern.broken.keys()].map(q=>q.item));
        for(const p of m.people)if(inWave(tile(p)[0]))objects.add(p);
        const underFoot=[m.hero.cell,m.hero.to].some(t=>t?.span&&objects.has(t.span));
        return {pattern,objects,unsafe:underFoot||inWave(m.hero.cell)||m.hero.to&&inWave(m.hero.to)};
    }
    function inspect(m,p,t){
        const w=state.equipped?.weapon;
        if(!PPOkoli.canShoot(w)||p?.gone)return;
        const a=m.hero.progress>=.5&&m.hero.to||m.hero.cell;
        // U vícedílné stavby zvol nejbližší nezakrytou část půdorysu.
        const cost=b=>distance(a,b)+(clear(m,a,b)?0:100);
        const at=p?[...tile(p)].sort((b,c)=>cost(b)-cost(c))[0]:t;
        if(!at)return;
        const dist=distance(a,at),ammo=getAmmoCount(w.ammoType);
        const blast=w.special==='splash'||p&&kind(p)===6;
        const wave=blast?area(m,at,w.special==='splash'?2:1):null;
        const onBridge=p?.art==='bridge'&&(m.hero.cell.span===p||m.hero.to?.span===p);
        const reason=!ammo?'Chybí munice':onBridge?'Nejdřív sejdi z mostu':!dist?'Stojíš na cíli':dist>PPLes.reach(w)?'Mimo dosah • přijdi blíž':
            !clear(m,a,at)?'Ve výhledu je překážka':wave?.unsafe?'Ustup z dosahu výbuchu':'';
        return {p,t,at,wid:w.id,ammo,dist,reason,wave};
    }
    function pick(m,hits,t,x,y){
        const valid=Math.abs(t.x-x)+2*Math.abs(t.y-y)<=43;
        const choices=[...new Set([...hits.map(h=>h.p),valid&&t.building,valid&&t.span].filter(p=>p&&!p.gone))];
        if(!choices.length&&!valid){
            m.shot=null;m.shotBox.hidden=true;
            return m.note('Vyber cíl na mapě');
        }
        m.options={choices,t:valid?t:null,index:0};
        retarget(m);
    }
    function retarget(m,cmd){
        if(!m.options||m.mode!=='aim')return;
        const {choices,t}=m.options;
        if(cmd==='dalsi')m.options.index=(m.options.index+1)%choices.length;
        const p=cmd==='zem'?null:choices[m.options.index];
        const s=m.shot=inspect(m,p,t);
        if(!s){m.shotBox.hidden=true;return m.note('Ve výbavě zvol zbraň na dálku');}
        m.note('');
        const {at,reason,wave}=s;
        m.hero.dir=PPLes.art.facing(m.hero,p||at,m.hero.dir);
        const left=p?hp(p)-p.damage-1:0;
        const water=at.river&&!at.bridge;
        const people=wave?[...wave.objects].filter(o=>o.route).length:0;
        const effect=wave?'Výbuch • zničené objekty '+(wave.objects.size-people)+(people?' • ohrožení lidé '+people:''):
            !p?water?'Zásah vodní hladiny':'Na zemi zůstane stopa po zásahu.':
            p.route?'Postava uteče a nebude v ulicích k zastižení.':
            left?'Po zásahu zbude odolnost '+left+' / '+hp(p):'Objekt se zřítí a místo bude průchozí.';
        const bridgeFalls=wave?m.bridges.some(b=>wave.objects.has(b)):p?.art==='bridge'&&!left;
        const box=m.shotBox;
        box.hidden=false;
        box.classList.toggle('up',(p||at).y>m.camera.y);
        box.innerHTML='<div><b>'+_cv2Esc(p?name(p):water?'Řeka':at.bridge?'Povrch mostu':'Zem')+'</b><span>1 rána z '+s.ammo+'</span></div>'+
            '<small>'+(bridgeFalls?(wave?effect+' • ':'')+'Most se zřítí. Přechod přes řeku zmizí.':effect)+'</small>'+(reason?'<em>'+reason+'</em>':p?.route||people||bridgeFalls||p?.id&&!left?'<em>Vrátit zpět lze v plánu města.</em>':'')+
            '<div><button data-cmd="vystrel" '+(reason?'disabled':'')+'>Vystřelit</button>'+
            (choices.length>1?'<button data-cmd="dalsi">Další cíl</button>':'')+
            (p&&t?'<button data-cmd="zem">Na zem</button>':'')+
            '<button data-cmd="odlozit">Zrušit</button></div>';
    }
    function unselect(m){
        m.shot=m.options=null;
        m.shotBox.hidden=true;
        m.note('Vyber další cíl • Chůze ukončí bojový mód');
    }
    function flee(m,p){
        if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        // Doběhni rozdělaný krok, pak pokračuj ulicí směrem od hráče.
        const start=p.to||p.cell;
        const d=t=>Math.hypot(t.x-m.hero.x,(t.y-m.hero.y)*2);
        const avoid=new Set([m.hero.cell,...m.people.filter(q=>q!==p).map(q=>q.cell)]);
        const goals=m.cells.filter(t=>!t.blocked&&distance(t,start)===4).sort((a,b)=>d(b)-d(a));
        const path=goals.length&&m.path(start,[goals[0]],avoid);
        if(path?.length)m.fleeing.push({...p,path:path.slice(0,5),speed:160,escape:true});
    }
    function fire(m){
        const s=m.shot;
        if(!s||m.mode!=='aim'||s.reason)return;
        const check=inspect(m,s.p,s.t);
        if(!check||check.reason||check.wid!==s.wid||check.at!==s.at){
            m.shotBox.hidden=true;m.shot=null;
            return m.note(check?.reason||'Změna cíle • zamiř znovu');
        }
        if(!consumeAmmo(state.equipped.weapon.ammoType,1))return m.note('Chybí munice');
        m.ammoText=PPOkoli.ammoText();
        const {at,p,wave}=check,from=m.hero;
        m.shot=m.options=null;m.shotBox.hidden=true;
        const data=m.damage;
        if(!m.sim){
            m.sim=PPFyzika.create([]);
            if(m.sim)for(const obj of m.objects){
                if(obj.gone||obj.tiles.length<4||['bridge','farmland','garden'].includes(obj.art))continue;
                const span=obj.size*unit/33,[x,y]=PPFyzika.worldPos(obj.x,obj.y-obj.size*unit*.18);
                m.sim.fixed(obj,[x,y,span*.19],[span*.616,span*.616,span*.38],Math.PI*.25);
            }
        }
        const objects=wave?wave.objects:p?[p]:[];
        for(const q of objects){
            q.damage=data.hits[key(q)]=wave?hp(q):q.damage+1;
            q.gone=q.damage>=hp(q);
            if(q.route){flee(m,q);continue;}
            const size=q.tiles.length>1?1.4:.85;
            if(q.gone)m.sim?.forget(q);
            const building=q.tiles.length>=4&&typeof q.art==='string'&&!['bridge','farmland','garden'].includes(q.art);
            if(q.gone&&building)m.sim?.facade(q,unit,!!wave);
            else m.sim?.prop({i:kind(q),x:q.x,y:q.y,s:size},!q.gone,!!wave);
            if(wave){
                data.fires[key(q)]=Date.now()+17000;
                m.fireTiles.set(q,data.fires[key(q)]);
            }
        }
        if(wave){
            for(const w of wave.pattern.waves){
                const t=m.cell(w.p.x,w.p.y);
                if(!t.river)data.pits[t.id]=Math.min(3,(data.pits[t.id]||0)+1);
                D.queue(m,t,'blast',6,w.delay?null:from,144+w.delay);
                m.sim?.impulse(...PPFyzika.worldPos(t.x,t.y),4,3);
            }
        }else{
            if(!p&&!at.river)D.dent(data,at);
            D.queue(m,p||at,!p?'dust':p.gone&&!p.route?'debris':'chip',p?kind(p):5,from,144);
            m.sim?.impulse(...PPFyzika.worldPos(at.x,at.y),1.6,1.3);
        }
        if(wave||p?.gone)rebuild(m);
        PPRutina.alarm(m,at);
        PPSousede.alarm(m,at);
        state.cityDamage=data;
        saveGame(true);
        m.note(wave?'Výbuch • okolí je poškozené':!p?'Zásah':p.route?'Postava prchla z ulic':
            !p.gone?'Poškozeno • '+name(p):p.art==='bridge'?'Most se zřítil':'Cesta je volná',1500);
    }
    function ground(m,now,inView){
        const {g,damage:data}=m;
        if(!changed(m))return;
        for(const b of m.bridges)if(b.damage&&inView(b)){
            if(!b.gone){
                for(let i=0;i<b.damage;i++)D.marked(g,{x:b.x-34+i*66,y:b.y+19,s:1.55});
            }else{
                b.sink(g);
                for(const side of [-1,1])for(let i=-1;i<=1;i++){
                    g.save();g.translate(b.x+(52*i-side*92)*.707,b.y+(52*i+side*92)*.354);
                    D.rubble(g,19,b.x+i+side);g.restore();
                }
            }
        }
        for(const id in data.pits){
            const t=m.cells[id];
            if(t&&inView(t))PPTeren.crater(g,{...grid(t),level:data.pits[id]},'mesto',t.x,t.y,now);
        }
        D.dents(g,data,p=>p);
        for(const p of m.props)if(p.gone&&inView(p,250)){
            for(const t of p.tiles){
                g.save();g.translate(t.x,t.y);D.rubble(g,kind(p),t.id);g.restore();
            }
            const until=data.fires[key(p)];
            if(until>Date.now())PPTeren.burn(g,PPLes.art.load('les-ohen'),p.x,p.y,.85,now,(until-Date.now())/17000);
        }
        if(m.sim){
            m.sim.tick(now);PPFyzika.draw(g,m.sim);
        }
    }
    function cracks(g,p,h){
        for(let i=0;i<p.damage;i++){
            const x=p.x+(i===0?0:i%2?1:-1)*p.size*.19;
            D.marked(g,{x,y:p.y-(.12+.09*i)*h,s:1+i*.36});
        }
    }
    function overlay(m,now,left,top){
        const {g,z,shot:s}=m;
        const center=(x,y)=>({x:(x-left)*z,y:(y-top)*z,cw:59*z,rh:37*z});
        if(s){
            g.save();
            if(s.wave)for(const c of s.wave.pattern.cells.values()){
                const p=project(c.x,c.y),a=center(p.x,p.y);
                g.beginPath();g.moveTo(a.x-42*z,a.y);g.lineTo(a.x,a.y-21*z);
                g.lineTo(a.x+42*z,a.y);g.lineTo(a.x,a.y+21*z);g.closePath();
                g.fillStyle='#ff4d163e';g.fill();g.strokeStyle='#ff915aaf';g.stroke();
            }
            const a=center(m.hero.x,m.hero.y-38*unit),t=s.p||s.at,b=center(t.x,t.y-(s.p?27*unit:0));
            g.setLineDash([6,4]);g.strokeStyle=s.reason?'#ed6760':'#ffe6a3';g.lineWidth=1.7;
            g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.restore();
            PPOkoli.marker(g,{...b,scale:z},true,false,now);
        }
        D.draw(g,{center},m,now);
    }
    return {init,cancel,start,pick,fire,retarget,unselect,ground,cracks,overlay,changed};
})();
