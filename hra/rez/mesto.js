// Městská procházka používá vlastní dočasný stav. Inventář, dialogy a ceny spravuje původní hra.
window.PPMesto=(()=>{
    'use strict';
    const {create,services,district,distance,unit}=PPMestoPlan;
    const story=window.PPSousedstvi;
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    const here=()=>state.world?.currentLocation==='bucovice'&&!state.world.traveling&&state.char?.hp>0&&!state.isSleeping;
    const modal=()=>!!(document.getElementById('modal')?.classList.contains('show')||document.getElementById('npcModalOverlay')||document.getElementById('postApoModalOverlay'));
    let active=null;
    const glyph={
        mapa:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',
        lide:'M12 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M2 21v-2a6 5 0 0 1 12 0v2 M16 5a4 4 0 0 1 0 8 M17 15q5 0 5 6',
        mirit:'M12 4a8 8 0 1 0 .1 0 M12 1v6 M12 17v6 M1 12h6 M17 12h6 M10 12a2 2 0 1 0 .1 0',
        stred:'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M12 5a7 7 0 1 0 .1 0 M9 15l3-7 3 7-3-1z',
        zpet:'M10 3H3v18h7 M9 12h13 M17 7l5 5-5 5',
        zavrit:'M5 5l14 14 M19 5L5 19'
    };
    const icon=k=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyph[k]+'"/></svg>';
    const button=(key,title)=>'<button data-cmd="'+key+'">'+icon(key)+title+'</button>';
    function open(){
        if(active||!here())return;
        if(modal())closeModal();
        if(modal())return;
        const m=create(),root=document.createElement('section');
        root.id='ppCity';root.setAttribute('aria-label','Procházka po Bučovicích');
        root.innerHTML='<header><div><strong>BUČOVICE</strong><span id="bcDistrict"></span></div><time></time>'+
            (window.PPNamesti?'<button data-cmd="hraci" data-noi18n></button>':'')+
            '<button aria-label="Zavřít město" data-cmd="zpet">'+icon('zavrit')+'</button></header>'+
            '<div class="bc-view"><canvas aria-label="Ulice Bučovic"></canvas><div class="bc-toast" role="status"></div></div>'+
            '<footer>'+button('mapa','Plán')+button('lide','Lidé')+button('mirit','Mířit')+button('stred','Ke mně')+button('zpet','Odejít')+'</footer>'+
            '<div class="bc-panel" hidden></div>';
        const $=q=>root.querySelector(q),canvas=$('canvas'),hero=m.hero;
        Object.assign(m,{root,$,canvas,g:canvas.getContext('2d',{alpha:false}),panel:$('.bc-panel'),toast:$('.bc-toast'),
            camera:{x:hero.x,y:hero.y-58},follow:true,since:0,z:1,targets:[],walk:false,tab:state.activeTab,
            signal:new AbortController(),person:null,opened:document.activeElement});
        PPMestoArt.init(m);
        PPUlice.init(m,(text,ms)=>note(m,text,ms));
        PPSousede.arrive(m);
        PPRutina.init(m);
        m.square=window.PPNamesti?.init(m,{hide,sheet,note});
        document.body.appendChild(root);active=m;
        size(m,true);
        m.observer=new ResizeObserver(()=>size(m,false));m.observer.observe(canvas);
        root.addEventListener('click',e=>{
            const b=e.target.closest('button');
            if(b)command(m,b.dataset);
            else if(e.target===m.panel)hide(m);
        });
        document.addEventListener('keydown',e=>keys(m,e),{signal:m.signal.signal,capture:true});
        controls(m);
        note(m,'Klepni, kam jít, nebo koho oslovit',4800);
        tick(m,performance.now());
    }
    function close(){
        const m=active;
        if(!m)return;
        active=null;cancelAnimationFrame(m.raf);m.signal.abort();m.observer.disconnect();m.root.remove();
        if(!modal()&&m.opened?.isConnected)m.opened.focus({preventScroll:true});
    }
    function size(m,first,dpr){
        const {canvas:c}=m,w=c.clientWidth,h=c.clientHeight;
        if(!w||!h)return;
        dpr??=m.dpr??clamp(window.devicePixelRatio,1,2);
        if(!first&&m.w===w&&m.h===h&&m.dpr===dpr)return;
        if(first)m.z=clamp(Math.min(w/535,h/(w>780?492:720)),.65,1.12)/unit;
        m.w=w;m.h=h;m.dpr=dpr;
        c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
    }
    function note(m,text,ms=2000){
        m.toast.textContent=text;m.expire=performance.now()+ms;
    }
    function hide(m){
        if(m.mode==='aim')PPUlice.cancel(m);
        m.panel.hidden=true;m.panel.replaceChildren();m.person=null;m.mode=null;m.lastTalk=null;
        if(!m.walk)m.target=null;
    }
    function sheet(m,title,body,sub=''){
        m.panel.innerHTML='<article><div class="bc-title"><div><strong>'+title+'</strong><small>'+sub+'</small></div>'+
            '<button aria-label="Zavřít panel" data-cmd="zavrit">'+icon('zavrit')+'</button></div>'+body+'</article>';
        m.panel.hidden=false;m.toast.textContent='';
    }
    function browse(m,mode){
        hide(m);m.mode=mode;
        const persons=mode==='lide',list=persons?m.people:m.sites;
        const repair=PPUlice.changed(m)?'<button data-cmd="obnova" class="bc-repair">Obnovit město</button>':'';
        const rows=list.map(o=>{
            const lead=story?.hint(o);
            return '<button data-go="'+o.id+'">'+(persons&&story?story.portrait(o.id):'')+'<span><b>'+o.name+'</b><small>'+
                (persons?o.role+' · ':'')+district(o.cell||o)+'</small>'+
                (persons?'<span class="bc-doing">'+(o.chat>0?(window.PP_LANG==='en'?'Talking to ':'Povídá si • ')+o.partner:o.doing)+'</span>':'')+
                (lead?'<small data-noi18n class="bc-lead">'+lead+'</small>':'')+'</span></button>';
        }).join('');
        sheet(m,persons?'Lidé v ulicích':'Plán města',
            (persons?'':'<canvas id="bcMap" width="680" height="360" aria-label="Plán ulic"></canvas><a class="bc-osm" data-noi18n href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>')+
            (persons?story?.bookButton()||'':PPSousede.clue(m))+repair+'<div class="bc-grid'+(persons&&story?' bc-locals':'')+'">'+(rows||'V ulicích nikdo nezůstal.')+'</div>',persons?'Vyber, za kým dojít':'Klepni na plán nebo vyber cíl');
        if(!persons){
            const map=m.$('#bcMap');PPMestoArt.drawPlan(m,map);
            map.onclick=e=>{
                const r=map.getBoundingClientRect();
                const x=(680*(e.clientX-r.left)/r.width-340)*5,y=(360*(e.clientY-r.top)/r.height-20)*5;
                const d=o=>Math.hypot(o.x-x,o.y-y);
                const best=[...m.sites,...m.people].sort((a,b)=>d(a)-d(b))[0];
                if(best&&d(best)<75)go(m,best);else terrain(m,x,y);
            };
        }
    }
    function meet(m,p,answer=false){
        m.mode='dialog';m.person=p;m.target=p;m.reply=m.call=null;
        if(p.route){p.frame=0;p.chat=0;}
        const people=!!p.route;
        const service=people?p.service:p.action;
        const primary=people?(service==='rosa'?'Promluvit s Rosou':m.byId[service]?.verb):p.verb;
        const dest=m.byId[p.dest]?.gone?null:m.byId[p.dest];
        const intro=PPSousede.inspect(m,p,answer);
        const extra=PPSousede.actions(m,p);
        const actions=(story?.entry(p)||'')+(people&&!answer?'<button data-cmd="zeptat">'+p.question+'</button>':'')+
            (story?.workButton(p)||'')+extra+(service&&!PPSousede.closed(p)?'<button class="bc-primary" data-cmd="sluzba">'+primary+'</button>':'')+
            (dest&&answer?'<button data-go="'+dest.id+'">'+(window.PP_LANG==='en'&&window.ppT?'Walk to – '+ppT(dest.name):'Dojít – '+dest.name)+'</button>':'')+
            '<button data-cmd="zavrit">'+(people?'Rozloučit se':'Zpět do ulic')+'</button>';
        const face=people?(story?.portrait(p.id)||'<canvas width="86" height="91"></canvas>'):'';
        sheet(m,p.name,'<div class="bc-talk">'+face+
            '<p>'+intro+'</p></div><div class="bc-options">'+actions+'</div>',people?p.role+(story?' · <span class="bc-rank" data-noi18n>'+story.label(p.id)+'</span>':''):district(p));
        if(people&&!story){
            const g=m.panel.querySelector('canvas').getContext('2d');
            if(!PPTvorove.portrait(g,p)){
                const img=PPLes.art.load('les-obcane');
                if(img)g.drawImage(img,23,p.style*600+8,54,57,0,0,86,91);
            }
        }
    }
    function command(m,{cmd,go:id,guest}){
        if(!here()||modal())return;
        if(id&&m.byId[id]&&!m.byId[id].gone){go(m,m.byId[id]);return;}
        if(cmd?.startsWith('pr-'))return story?.command(m,cmd.slice(3),{sheet,meet,browse});
        if(cmd?.startsWith('kr-'))return PPSousede.command(m,cmd.slice(3),{hide,sheet,note});
        if(['hraci','pripojit','odpojit','ukaz','pozdrav'].includes(cmd))return m.square?.action(cmd,guest);
        switch(cmd){
            case 'mirit':
                if(m.mode==='aim')hide(m);
                else {hide(m);PPUlice.start(m);}
                break;
            case 'odlozit':PPUlice.unselect(m);break;
            case 'vystrel':PPUlice.fire(m);break;
            case 'zem':case 'dalsi':PPUlice.retarget(m,cmd);break;
            case 'obnova':
                m.mode='obnova';
                sheet(m,'Obnovit město?', '<p>Domy, předměty i obyvatelé se vrátí na původní místa. Spotřebovaná munice se nevrátí.</p>'+
                    '<button data-cmd="potvrdit">Obnovit město</button><button data-cmd="mapa">Zrušit</button>');
                break;
            case 'potvrdit':
                if(m.mode==='obnova'){
                    delete state.cityDamage;
                    saveGame(true);close();open();
                }
                break;
            case 'zpet':close();break;
            case 'zavrit':hide(m);break;
            case 'stred':hide(m);m.follow=true;center(m);break;
            case 'mapa':case 'lide':browse(m,cmd);break;
            case 'zeptat':meet(m,m.person,true);break;
            case 'sluzba':{
                const p=m.person,action=services[p?.service||p?.action];
                hide(m);
                if(action)action();
                break;
            }
        }
    }
    function center(m,dt=1000){
        const wide=m.w>=640&&m.h<455&&m.mode==='dialog';
        const x=m.hero.x+(wide?Math.min(m.w*.26,218)/m.z:0);
        const y=m.hero.y-(m.mode==='dialog'? -m.h*.08:Math.min(58,m.h*.1))/m.z;
        const k=1-Math.exp(-dt/85);
        m.camera.x+=(x-m.camera.x)*k;m.camera.y+=(y-m.camera.y)*k;
    }
    function nearest(m,x,y,free=false){
        let t,score=Infinity;
        for(const a of m.cells){
            if(free&&a.blocked)continue;
            const d=Math.abs(x-a.x)+Math.abs(y-a.y)*2;
            if(d<score){t=a;score=d;}
        }
        return t;
    }
    function terrain(m,x,y){
        const t=nearest(m,x,y);
        if(t.building?.id){go(m,t.building);return;}
        if(t.river&&!t.bridge){
            note(m,m.bridges.some(b=>!b.gone)?'Litava • najdi průchozí most':'Mosty jsou zničené • Plán → Obnovit město');
            return;
        }
        go(m,null,t.blocked?nearest(m,x,y,true):t);
    }
    function go(m,p,ground){
        const a=m.hero,base=a.to||a.cell;
        // Při změně cíle dokončit rozběhnutý krok, aby postava neposkočila.
        let ends;
        if(p?.route)ends=(p.to||p.cell).next;
        else if(p){
            const front=p.entries.filter(t=>t.y>=p.y);
            ends=front.length?front:p.entries;
        }else ends=[ground];
        const occupied=new Set();
        for(const n of m.people){occupied.add(n.cell);if(n.to)occupied.add(n.to);}
        // Při rozhovoru upřednostni volné místo vedle postavy.
        const side=p?.route?ends.filter(t=>t.x!==(p.to||p.cell).x):[];
        const free=(side.length?m.path(base,side,occupied):null)||m.path(base,ends,occupied);
        // Kolemjdoucí umí uhnout. Kvůli chvilkovému zdržení neobcházet celý blok.
        const direct=m.path(base,ends,p?.route?new Set([p.to||p.cell]):undefined);
        // V úzké uličce musí mít každý, kdo stojí v cestě, volný krok stranou.
        const canPass=t=>!occupied.has(t)||t.next.some(q=>q!==base&&!occupied.has(q)&&!direct.includes(q));
        const path=!free||(direct&&free.length>direct.length+2&&direct.every(canPass))?direct:free;
        if(!path){note(m,'Sem cesta nevede');return;}
        hide(m);m.reply=m.call=null;m.target=p;m.traffic=0;m.walk=true;m.end=path.at(-1)||base;
        if(!m.follow)center(m);
        m.follow=true;a.path=path;m.stepPing=performance.now();
        note(m,p?(window.PP_LANG==='en'&&window.ppT?'Destination • '+ppT(p.name):'Cíl • '+p.name):'',p?12000:0);
    }
    function arrived(m){
        const p=m.target,h=m.hero;
        m.walk=false;m.end=null;note(m,'',0);
        if(p){
            h.dir=PPLes.art.facing(h,p,h.dir);
            if(p.route){p.dir=PPLes.art.facing(p,h,p.dir);p.wait=1700;}
            meet(m,p);
        }
    }
    function step(a,dt){
        const {turn,facing}=PPLes.art;
        if(!a.to&&a.path.length){
            a.to=a.path.shift();a.from=a.dir;a.heading=facing(a.cell,a.to,a.dir);
            const straight=a.to.x===a.cell.x||a.to.y===a.cell.y;
            // Jeden krok po síti není jeden dvojkrok animace. Útěk zůstává svižný.
            const hurry=a.alarm||a.activity==='alert'||a.escape||(a.pace&&a.speed<a.pace*.7);
            // Krok má odpovídat šířce ulice po změně měřítka. Přepočet je
            // společný pro hráče i obyvatele, i při chůzi úhlopříčně.
            const pace=hurry?1.13:1.46/unit*1.08;
            a.duration=(a.speed||300)*(straight?Math.SQRT2:1)*pace;
        }
        if(!a.to)return;
        // Zbytek snímku patří dalšímu kroku. Na rohu neztrácet čas při každém překročení políčka.
        dt+=a.stepRest||0;a.stepRest=0;
        const before=a.progress,k=Math.min(1,before+dt/a.duration);
        a.progress=k;
        const span=Math.hypot(a.cell.x-a.to.x,2*(a.cell.y-a.to.y));
        a.stride=((a.stride||0)+(k-before)*span/(unit*114))%1;
        a.dir=turn(a.from,a.heading,k);
        a.x=a.cell.x+(a.to.x-a.cell.x)*k;a.y=a.cell.y+(a.to.y-a.cell.y)*k;
        a.frame=1+Math.floor(a.stride*12);
        if(k>=1){
            if(a.path.length)a.stepRest=Math.max(0,dt-(1-before)*a.duration);
            a.cell=a.to;a.to=null;a.progress=0;if(!a.path.length)a.frame=0;
        }
    }
    const calls={
        ela:'Jablka z Maref!',rosa:'Karty nelžou…',jan:'Klidnou cestu!',otakar:'Polívka je hotová!',
        milena:'Všechno v pořádku?',karla:'Pozor na záhon!',vitek:'Něco na opravu?',lea:'Máme volno!',
        urban:'Dveře jsou otevřené.',sara:'Neseš dopis?',tibor:'Dneska fouká!',rada:'Zdravím tě!',
        zora:'Pozor u nástupiště!',boris:'Neboj, nebodnou.',kuba:'Zdravím na mostě!'
    };
    // Oslovení cestou nikdy nezastaví chůzi ani neotevře nabídku.
    function greet(m,now){
        if(state.settings?.disableExploreSpeech||m.reply||m.call?.until>now||now<m.nextCall)return;
        const p=m.people.find(q=>!q.greeted&&!q.alarm&&q.activity!=='alert'&&distance(m.hero.cell,q.cell)<=2);
        if(!p)return;
        p.greeted=true;m.nextCall=now+6200;
        if(!p.to){p.wait=Math.max(p.wait,1040);p.dir=PPLes.art.facing(p,m.hero,p.dir);}
        const text=p.id==='ela'&&PPKraj.night()?'Ráno otevírám v šest.':
            state.world.kraj?.people?.[p.id]?.offence?'Pamatuju si tě.':story?.call(p.id)||calls[p.id];
        m.call={p,text,until:now+2100};
    }
    function update(m,dt){
        const h=m.hero;
        PPRutina.update(m,dt,step,performance.now());
        if(m.walk){
            const next=h.path[0];
            const blocked=!h.to&&next&&m.people.some(p=>p.cell===next||p.to===next);
            if(!blocked){m.traffic=0;step(h,dt);}
            else if((m.traffic=(m.traffic||0)+dt)>900&&m.traffic-dt<=900){
                // Kdo stojí v průchodu delší chvíli, toho zkus obejít.
                const busy=new Set(m.people.flatMap(p=>p.to?[p.cell,p.to]:[p.cell]));
                const around=m.path(h.cell,[h.path.at(-1)],busy);
                if(around?.length)h.path=around;
            }
            else if(m.traffic>2700){
                h.path=[];h.frame=0;m.walk=false;m.end=m.target=null;
                note(m,'Ulice je zrovna plná. Zkus to za chvíli.');
            }
            if(m.walk&&!h.to&&!h.path.length&&!m.target?.to)arrived(m);
        }
        if(m.follow)center(m,dt);
        if(m.walk&&m.follow&&!m.target?.route)greet(m,performance.now());
    }
    function tick(m,now){
        if(active!==m)return;
        if(!here()||state.activeTab!==m.tab){close();return;}
        m.raf=requestAnimationFrame(t=>tick(m,t));
        const elapsed=now-m.since;
        if(elapsed<(m.walk&&!fieldArt.eco()?15:25))return;
        m.since=now;
        if(modal()||document.hidden){m.paused=true;return;}
        // Po pomalém snímku dohnat pohyb v krátkých krocích, po návratu z pozadí nepřeskakovat.
        const delta=m.paused?0:Math.min(elapsed,200);
        if(m.paused){m.paused=false;size(m,false);}
        if(now>m.expire&&m.toast.textContent)m.toast.textContent='';
        for(let ms=delta;ms>0&&(!m.mode||m.mode==='dialog');ms-=60)update(m,Math.min(ms,60));
        m.square?.tick(delta,now);
        m.fleeing=m.fleeing.filter(p=>{
            step(p,delta);
            return p.to||p.path.length;
        });
        const name=district(m.mode==='dialog'&&m.person&&!m.person.route?m.person:m.hero.cell);
        if(name!==m.place){m.$('#bcDistrict').textContent=name;m.place=name;}
        const hh=m.mode==='aim'?m.ammoText:[state.time.hours,state.time.mins].map(x=>String(x).padStart(2,'0')).join(':');
        if(m.hour!==hh){m.hour=hh;m.$('time').textContent=hh;}
        const dpr=window.PPDetail?.ratio(m.canvas,now,2);
        if(dpr&&m.dpr!==dpr)size(m,false,dpr);
        PPMestoArt.draw(m,now);
        window.PPDetail?.finishFrame?.(m.canvas);
    }
    function keys(m,e){
        if(modal()||e.altKey||e.ctrlKey||e.metaKey)return;
        if(e.key==='Escape'){
            e.stopPropagation();e.preventDefault();
            if(m.mode)hide(m);else close();return;
        }
        if(m.mode)return;
        const d={ArrowUp:[-1,-1],ArrowDown:[1,1],ArrowLeft:[-1,1],ArrowRight:[1,-1],
            w:[-1,-1],s:[1,1],a:[-1,1],d:[1,-1],q:[-1,0],e:[0,-1],z:[0,1],c:[1,0]}[e.key];
        if(!d)return;
        e.preventDefault();e.stopPropagation();
        const t=m.hero.to||m.hero.cell,next=m.cell(t.i+d[0],t.j+d[1]);
        if(next&&t.next.includes(next))go(m,null,next);
    }
    function controls(m){
        const c=m.canvas,pts=new Map();
        let start;
        // Před každou změnou měřítka si ponech bod světa pod středem gesta.
        // Výpočet nečeká na další vykreslení a funguje i při současném posunu.
        function transform(from,to,factor){
            const r=c.getBoundingClientRect();
            const x=r.left+r.width/2,y=r.top+r.height/2;
            const next=clamp(m.z*factor,.53,1.63/unit);
            const cx=clamp(m.camera.x+(from.x-x)/m.z-(to.x-x)/next,-1596,1596);
            const cy=clamp(m.camera.y+(from.y-y)/m.z-(to.y-y)/next,Math.abs(cx)*.5-40,1630-Math.abs(cx)*.5);
            m.z=next;m.follow=false;
            m.camera.x=cx;m.camera.y=cy;
        }
        function hits(x,y){
            const found=m.targets.filter(t=>Math.abs(x-t.x)<=Math.max(t.w/2,17)&&Math.abs(y-t.y)<=Math.max(t.h/2,17));
            const weight=t=>(t.label?0:t.p.route?100:300)+Math.hypot(x-t.x,y-t.y);
            return found.sort((a,b)=>weight(a)-weight(b));
        }
        c.onpointerdown=e=>{
            if(e.button!==0||pts.size>=2)return;
            c.setPointerCapture(e.pointerId);
            const p={x:e.clientX,y:e.clientY};pts.set(e.pointerId,p);
            if(pts.size===1){
                const r=c.getBoundingClientRect();
                const touched=hits(p.x-r.left,p.y-r.top)[0]?.p;
                start={...p,pan:false,person:touched?.route?touched:null};
            }
            else start.pan=true;
        };
        c.onpointermove=e=>{
            const prev=pts.get(e.pointerId);if(!prev)return;
            const x=e.clientX,y=e.clientY;
            const current={x,y};pts.set(e.pointerId,current);
            if(pts.size===2){
                const [a,b]=pts.values(),other=a===current?b:a;
                const before=Math.max(6,Math.hypot(prev.x-other.x,prev.y-other.y));
                const after=Math.max(6,Math.hypot(x-other.x,y-other.y));
                transform({x:(prev.x+other.x)/2,y:(prev.y+other.y)/2},
                    {x:(x+other.x)/2,y:(y+other.y)/2},after/before);
                return;
            }
            if(!start.pan&&Math.hypot(x-start.x,y-start.y)<7)return;
            transform(start.pan?prev:start,current,1);
            start.pan=true;
        };
        c.onpointercancel=c.onlostpointercapture=e=>pts.delete(e.pointerId);
        c.onpointerup=e=>{
            if(!pts.delete(e.pointerId)||start.pan||pts.size||modal())return;
            const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
            const hit=hits(x,y);
            if(m.mode==='aim'){
                const wx=m.camera.x+(x-m.w/2)/m.z,wy=m.camera.y+(y-m.h/2)/m.z;
                return PPUlice.pick(m,hit,nearest(m,wx,wy),wx,wy);
            }
            if(start.person&&!start.person.gone)go(m,start.person);
            else if(hit.length)go(m,hit[0].p);
            else terrain(m,m.camera.x+(x-m.w/2)/m.z,m.camera.y+(y-m.h/2)/m.z);
        };
        c.onwheel=e=>{
            e.preventDefault();
            const p={x:e.clientX,y:e.clientY};transform(p,p,Math.exp(-e.deltaY*.0012));
        };
    }
    return {open,close};
})();
