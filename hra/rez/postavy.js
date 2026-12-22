// Náhled používá přímo geometrii a animace ze hry. Nepřistupuje k účtu ani uložené hře.
(()=>{
    'use strict';
    const roster={
        "Nepřátelé":[
            ["rat", "Krysa"],
            ["giant_rat", "Obří krysa"],
            ["mutant_rat", "Mutantní krysa"],
            ["wild_dog", "Divoký pes"],
            ["feral_cat", "Zdivočelá kočka"],
            ["feral", "Zdivočelý člověk"],
            ["snake", "Mutantní had"],
            ["bat", "Radioaktivní netopýr"],
            ["zombie", "Zombie"],
            ["raider_weak", "Slabý nájezdník"],
            ["raider", "Nájezdník"],
            ["wolf", "Mutantní vlk"],
            ["soldier", "Voják"],
            ["soldier_zombie", "Zombie voják"],
            ["turret", "Střelecká věž"],
            ["cave_spider", "Jeskynní pavouk"],
            ["ghost", "Přízrak"],
            ["mutant_dog", "Mutantní pes"],
            ["mutant_frog", "Mutantní žába"],
            ["zombie_cop", "Zombie policista"],
            ["mutant_fish", "Mutantní ryba"],
            ["mutant", "Mutant"],
            ["bandit", "Bandita"],
            ["ghoul", "Ghúl"],
            ["raider_boss", "Vůdce nájezdníků"],
            ["robot", "Bojový robot"],
            ["slaver", "Otrokář"],
            ["experiment", "Experiment"],
            ["swamp_creature", "Bažinná příšera"],
            ["ice_mutant", "Ledový mutant"],
            ["fire_mutant", "Ohnivý mutant"],
            ["toxic_zombie", "Toxický zombie"],
            ["electric_mutant", "Elektrický mutant"],
            ["slaver_boss", "Vůdce otrokářů"],
            ["giant_mutant", "Obří Mutant"],
            ["alpha_wolf", "Alfa Vlk"],
            ["zombie_hulk", "Zombie Hulk"],
            ["elite_robot", "Elitní robot"],
            ["toxic_beast", "Toxická bestie"],
            ["acid_beast", "Kyselinová bestie"],
            ["swamp_beast", "Bažinná bestie"],
            ["glowing_ghoul", "Zářící ghúl"],
            ["mutant_brute", "Mutant Brutus"],
            ["glowing_one", "Zářící"],
            ["irradiated_beast", "Ozářená bestie"],
            ["mutant_behemoth", "Mutant Behemoth"],
            ["deathclaw", "Deathclaw"],
            ["mutant_giant", "Mutantní obr"],
            ["mutant_queen", "Mutantní královna"],
            ["ai_guardian", "AI Strážce"],
            ["sentinel", "Strážný sentinel"],
            ["ancient_guardian", "Prastarý strážce"]
        ],
        "Hráč":[
            ["kosile-m", "Přeživší • Bez zbroje", {"g": "m", "body": "", "helm": "", "head": 0, "glove": "", "boot": ""}],
            ["kosile-z", "Přeživší žena • Bez zbroje", {"g": "z", "body": "", "helm": "", "head": 1, "glove": "", "boot": ""}],
            ["kuze-m", "Přeživší • Kožená bunda", {"g": "m", "body": "leather", "helm": "cap", "head": 2, "glove": "leather", "boot": "leather"}],
            ["kuze-z", "Přeživší žena • Kožená bunda", {"g": "z", "body": "leather", "helm": "cap", "head": 3, "glove": "leather", "boot": "leather"}],
            ["vesta-m", "Přeživší • Polní výstroj", {"g": "m", "body": "combat", "helm": "helmet", "head": 4, "glove": "combat", "boot": "combat"}],
            ["vesta-z", "Přeživší žena • Polní výstroj", {"g": "z", "body": "combat", "helm": "helmet", "head": 4, "glove": "combat", "boot": "combat"}],
            ["oblek-m", "Přeživší • Ochranný oblek", {"g": "m", "body": "hazmat", "helm": "gas_mask", "head": 6, "glove": "hazmat", "boot": "hazmat"}],
            ["oblek-z", "Přeživší žena • Ochranný oblek", {"g": "z", "body": "hazmat", "helm": "gas_mask", "head": 6, "glove": "hazmat", "boot": "hazmat"}],
            ["plat-m", "Přeživší • Těžká zbroj", {"g": "m", "body": "heavy", "helm": "tank", "head": 9, "glove": "heavy", "boot": "heavy"}],
            ["plat-z", "Přeživší žena • Těžká zbroj", {"g": "z", "body": "heavy", "helm": "tank", "head": 9, "glove": "heavy", "boot": "heavy"}]
        ],
        "Společníci":[
            ["cat", "Mazaná kočka"],
            ["crow", "Bystrý havran"],
            ["dog", "Věrný pes"],
            ["engineer_npc", "Technik"],
            ["legendary_assassin", "Tichý zabiják"],
            ["legendary_warlord", "Vojevůdce"],
            ["maya_companion", "Maya"],
            ["medic_npc", "Polní medik"],
            ["orphan_companion", "Sirotek"],
            ["robot_companion", "Robot"],
            ["scout", "Zvěd"],
            ["survivor", "Přeživší"],
            ["survivor_f", "Přeživší žena"],
            ["trader_npc", "Obchodník"],
            ["warrior", "Válečník"],
            ["wolf", "Vlk"]
        ],
        "Bossové podzemí":[
            ["cellar_king", "Král sklepa"],
            ["nuclear_abomination", "Jaderná zrůda"],
            ["vault_keeper", "Strážce trezoru"],
            ["mine_foreman", "Důlní předák"],
            ["commander", "Velitel"],
            ["sergeant", "Seržant"],
            ["ai_core", "AI Jádro"],
            ["toxic_beast", "Toxická bestie"],
            ["general_morrison", "Generál Morrison"],
            ["mad_scientist", "Šílený vědec"],
            ["power_core", "Energetické jádro"],
            ["chemical_horror", "Chemická hrůza"],
            ["zombie_chief", "Zombie náčelník"],
            ["project_x", "Projekt X"],
            ["cave_bear", "Jeskynní medvěd"],
            ["security_bot", "Bezpečnostní robot"],
            ["ice_titan", "Ledový titán"],
            ["tunnel_dweller", "Obyvatel tunelů"],
            ["refinery_boss", "Pán rafinerie"],
            ["warden_ghoul", "Dozorce Ghúl"],
            ["corporate_zombie", "Korporátní zombie"],
            ["professor_mutant", "Profesor Mutant"],
            ["metro_guardian", "Strážce metra"],
            ["attack_drone", "Útočný dron"],
            ["bio_abomination", "Bio-zrůda"],
            ["skynet_core", "Jádro Skynetu"],
            ["temporal_anomaly", "Časová anomálie"],
            ["plasma_entity", "Plazmová entita"],
            ["clan_boss_t1", "Klanová stráž"],
            ["clan_boss_t2", "Klanový válečník"],
            ["clan_boss_t3", "Klanový vůdce"],
            ["clan_boss_t4", "Klanový Titan"],
            ["clan_boss_t5", "Klanový Démon"],
            ["drill_sergeant", "Vrtací seržant"],
            ["ammo_guardian", "Strážce muničáku"],
            ["cave_queen", "Královna jeskynních pavouků"],
            ["cryo_commander", "Kryogenní velitel"],
            ["factory_overlord", "Pán továrny"],
            ["fortress_warlord", "Warlord pevnosti"],
            ["cyber_overlord", "Kybernetický vládce"],
            ["orbital_ai", "Orbitální AI"],
            ["titan_overlord", "Titánův vládce"]
        ],
        "Světoví bossové":[
            ["sandworm", "Červ Pustiny"],
            ["behemoth", "Behemoth"],
            ["ancient_leviathan", "Prastarý Leviathan"],
            ["mech_titan", "Mechanický Titan"],
            ["shadow_patriarch", "Stínový Patriarcha"],
            ["rad_hydra", "Radioaktivní Hydra"],
            ["swarm_queen", "Královna Roje"],
            ["general_zero", "Generál Nula"],
            ["plague_mother", "Morová Matka"]
        ],
        "Propast":[
            ["abyss1", "Strážce Propasti"],
            ["abyss2", "Stínový Titán"],
            ["abyss3", "Prastarý Lich"],
            ["abyss4", "Temný Golem"],
            ["abyss5", "Vládce Propasti"],
            ["abyss6", "Void Leviathan"],
            ["abyss7", "Pán Stínů"],
            ["abyss8", "Apokalyptický Anděl"],
            ["abyss9", "Entropický Kolos"],
            ["abyss10", "Srdce Propasti"]
        ],
        "Bučovice":[
            ["ela", "Ela", "zena"],
            ["rosa", "Rosa", "rosa"],
            ["jan", "Jan", "hlidka"],
            ["otakar", "Ota", "hostinsky"],
            ["milena", "Milena", "lecitel"],
            ["karla", "Karla", "postacka"],
            ["vitek", "Vítek", "mechanik"],
            ["lea", "Lea", "zena"],
            ["urban", "Urban", "tulak"],
            ["sara", "Sára", "postacka"],
            ["tibor", "Tibor", "tulak"],
            ["rada", "Radka", "technik"],
            ["zora", "Zora", "postacka"],
            ["boris", "Boris", "kupec"],
            ["kuba", "Kuba", "mechanik"]
        ],
        "Setkání":[
            ["trader", "Obchodník"],
            ["guard", "Strážný"],
            ["mysterious_trader", "Tajemný kupec"]
        ],
    };
    const $=s=>document.querySelector(s),cv=$('canvas'),g=cv.getContext('2d');
    const group=$('#group'),actor=$('#actor'),info=$('#info'),play=$('#play'),rotate=$('#rotate');
    const modes=[...document.querySelectorAll('footer button')];
    const detail=window.parent!==window&&new URLSearchParams(location.search).has('detail');
    let first=location.hash.slice(1)||'raider';
    const personal=detail&&first.startsWith('vystroj=');
    if(detail){
        document.body.classList.add('detail');
        $('h1').textContent=personal?'Moje postava':'Bestiář';
    }
    if(personal){
        const parts=JSON.parse(decodeURIComponent(first.slice(8)));
        first=parts.cut+'-'+parts.g;
        roster['Hráč']=[[first,({kosile:'Bez zbroje',kuze:'Kožená bunda',vesta:'Vesta',oblek:'Ochranný oblek',plat:'Těžká zbroj'})[parts.cut],parts]];
    }
    const types=Object.keys(roster);
    for(const key of types)group.add(new Option(key,key));
    let clock=0,mode=new URLSearchParams(location.search).has('zivot')?'life':'walk',last=0,t0=0,spin=false,stopped=false,dir=1.36,zoom=1,span=0;
    const compare=$('#compare'),reference={},hero={mesh:'kosile-m',head:0,g:'m',signature:'reference'};
    let pair=new URLSearchParams(location.search).has('meritko');
    let subject,kit,m,ready=false,dirty=true;
    function layout(){
        compare.setAttribute('aria-pressed',String(pair));
        document.body.classList.toggle('pair',pair);
    }
    compare.onclick=()=>{pair=!pair;layout();change();};
    layout();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function choose(key,pos){
        group.value=key;
        actor.replaceChildren();
        for(const [id,name] of roster[key])actor.add(new Option(name,id));
        actor.selectedIndex=pos;
        change();
    }
    function warn(){
        info.hidden=false;
        info.textContent='Model se nepodařilo načíst. Zkontroluj připojení nebo otevři atlas v aktuálním prohlížeči.';
    }
    let caption,activities;
    const activityNames={walk:'Pohyb',rest:'Odpočinek',work:'Práce',search:'Hledání',scan:'Rozhlížení',chat:'Rozhovor',sniff:'Větření',alert:'Ve střehu'};
    async function change(){
        const [id,title,extra]=roster[group.value][actor.selectedIndex];
        $('#title').textContent=title;
        $('#type').textContent=caption=detail?(personal?'Aktuální výstroj':group.value):
            group.value+' · '+(actor.selectedIndex+1)+' / '+actor.length;
        zoom=1;
        const who=subject={};
        kit=extra&&typeof extra==='object'?extra:null;
        m=kit?{name:id}:extra?{name:extra}:PPTvorove.model(id);
        if(!m.scale)m=PPTvorove.profile(m.name,PPTvorove.townScale[id]||1);
        const personalKit=!!kit;
        kit??=PPTvorove.outfit(m.name);
        const special=['had','ryba','cerv','dron','vran','netopyr'].includes(m.name);
        $('[data-step=life]').hidden=personalKit||special;
        if(mode==='life'&&(personalKit||special))action('walk');
        activities=['stroj','vez','pavouk'].includes(m.name)?['scan','alert']:
            ['pes','divoky','vlk','bestie','krysa','kocka','jester','zaba','medved','hydra'].includes(m.name)?['sniff','scan','walk','rest']:
            group.value==='Bučovice'?['work','chat','search','scan','rest']:['search','scan','rest','walk'];
        const verb=({vran:'Let',netopyr:'Let',dron:'Let',had:'Plazení',ryba:'Plavání',cerv:'Pohyb',vez:'Hlídka',zaba:'Skok'})[m.name]||'Chůze';
        $('footer span').textContent=window.ppT && verb==='Let'?'Fly':verb;
        info.hidden=false;info.textContent='Načítám model…';
        ready=false;g.clearRect(0,0,cv.width,cv.height);
        if(!window.PPTela?.supported)return warn();
        const keys=[kit?.mesh||m.name];
        if(m.growth)keys.push(m.growth);
        if(kit){
            if(kit.role&&!kit.body)keys.push('role-'+kit.role);
            keys.push('hlava'+kit.head);
            if(kit.head>1)keys.push(kit.g==='z'?'hlava1':'hlava10');
            if(kit.boot)keys.push('boty-'+kit.g);
            if(kit.glove)keys.push('ruce-'+kit.g);
        }
        if(pair)keys.push(hero.mesh,'hlava0');
        const ok=await Promise.all([...new Set(keys)].map(id=>PPTela.request(id)));
        if(who!==subject)return;
        if(!ok.every(Boolean))return warn();
        ready=true;info.hidden=true;dirty=true;t0=clock;
    }
    function move(delta){
        const index=actor.selectedIndex+delta,which=types.indexOf(group.value);
        if(index<0){
            const prev=types[(which+types.length-1)%types.length];
            choose(prev,roster[prev].length-1);
        }else if(index>=actor.length)choose(types[(which+1)%types.length],0);
        else{actor.selectedIndex=index;change();}
    }
    function turn(d){
        dir=(d%8+8)%8;dirty=true;
        cv.setAttribute('aria-valuenow',Math.round(PPTela.angle(dir)*180/Math.PI));
    }
    function auto(v){spin=v;rotate.setAttribute('aria-pressed',String(v));}
    function pause(v){
        stopped=v;
        play.setAttribute('aria-label',v?'Spustit pohyb':'Pozastavit pohyb');
        play.querySelector('path').setAttribute('d',v?'M4 2l13 8L4 18Z':'M4 2h4v16H4zm8 0h4v16h-4z');
    }
    function action(v){
        mode=v;t0=clock;dirty=true;
        if(caption)$('#type').textContent=caption;
        modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.step===v)));
        pause(false);
    }
    function size(){
        const r=Math.min(devicePixelRatio,2);
        cv.width=Math.round(cv.clientWidth*r);cv.height=Math.round(cv.clientHeight*r);
        dirty=true;
    }
    function plate(radius,air,animal){
        g.save();g.scale(radius,radius*.32);
        const sh=g.createRadialGradient(0,0,.03,0,0,1.08);
        sh.addColorStop(0,'#1b140bdb');sh.addColorStop(.82,'#e5ad5c14');sh.addColorStop(1,'#e5ad5c00');
        g.fillStyle=sh;g.fillRect(-1.1,-1.1,2.2,2.2);
        g.strokeStyle='#ffcb7896';g.lineWidth=.009;
        g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.stroke();
        for(let i=0;i<60;i++){
            g.rotate(Math.PI/30);g.beginPath();g.moveTo(.99,0);g.lineTo(i%5?.968:.91,0);g.stroke();
        }
        g.scale(air?.46:animal?.8:.59,air?.39:.67);
        const shadow=g.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'#080504ed');shadow.addColorStop(1,'#10080300');
        g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
    }
    // Oba modely stojí na stejné základně. Kamera se řídí větší siluetou,
    // měřítko je stejné jako při vykreslování hry a nemění se s krokem ani směrem.
    function comparison(w,h,step,heading,tint,air,animal){
        const r=Math.max(.174,m.width*.71,air?m.scale*.8:0),gap=.196;
        const top=Math.max(1.02,m.top);
        const height=Math.min(w*.915/(.56+gap+2*r),w*.55,h*(h<w?.62:.677)/top);
        const left=w*.5-height*(r+.5*gap),right=w*.5+height*(.28+.5*gap);
        const y=h*.491+height*(.397*top);
        const base=height*2.06/2.03;
        const anchor=.5*(left+right);
        g.save();g.translate(anchor,y-height*.4);g.scale(zoom,zoom);g.translate(-anchor,height*.4-y);
        const x1=left,x2=right;
        g.lineWidth=Math.max(.8,w/600);g.strokeStyle='#e6c08573';
        g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y);g.stroke();
        g.save();g.translate(x1,y);plate(height*.28,false,false);
        const a=PPTela.draw(g,reference,{name:hero.mesh},.72,step.walk==null?{}:{walk:step.walk},height,clock,hero);
        g.restore();g.save();g.translate(x2,y);plate(height*r,air,animal);
        if(tint){g.shadowColor=tint;g.shadowBlur=height*.035;}
        if(m.flight)g.translate(0,-base*m.flight);
        const b=PPTela.draw(g,subject,m,heading,kit?PPTvorove.gesture(step,clock):step,
            kit?height:base,clock,kit);
        g.restore();g.restore();
        dirty=!(a&&b);
    }
    function draw(){
        const w=cv.width,h=cv.height;
        if(!w||!h)return;
        const air=['vran','dron','netopyr'].includes(m.name);
        const animal=['pes','divoky','vlk','bestie','krysa','kocka','jester','zaba','medved','hydra','ryba','pavouk','had','stroj','vez'].includes(m.name);
        // Celý rozsah při otočení a pohybu, včetně vztyčených křídel,
        // rohů, zdviženého ocasu a nohou v popředí. Kamera během kroku nemění měřítko.
        const tall=['hydra','kocka','stroj','vez'].includes(m.name);
        const offset=air?.53:tall?.38:m.name==='pavouk'?.19:animal?.31:.46;
        const limit=air?.57:tall?.62:animal?.71:.66;
        const unit=zoom*Math.min(w*(air?.44:animal?.46:.57),h*limit);
        g.clearRect(0,0,w,h);
        if(!pair){
            g.save();g.translate(w/2,h*.5+unit*offset);
            plate(Math.min(.402*w,unit*.68),air,animal);
        }
        const t=clock-t0,step={};
        if(mode==='life'){
            const act=activities[Math.floor(t/2630)%activities.length];
            if(act==='walk')step.walk=t/810;else step.activity=act;
            const label=window.ppT ? ppT(group.value)+' · '+ppT(activityNames[act]) : group.value+' · '+activityNames[act];
            if($('#type').textContent!==label)$('#type').textContent=label;
        }
        if(mode==='walk')step.walk=t/810;
        if(mode==='hit'||mode==='attack'){
            step.guard=true;
            step[mode]=(t%1880)/(mode==='hit'?740:950);
        }
        if(m.name==='vez'&&mode==='walk')step.look=t%3200>1800;
        const tint=({led:'#91d9ff',blesk:'#58dcff',zar:'#ff6b12',jed:'#bbec55',duch:'#b6efee'})[m.effect];
        const heading=m.name==='vez'&&mode==='walk'?dir+Math.sin(t*.002)*.92:dir;
        if(pair)return comparison(w,h,step,heading,tint,air,animal);
        if(tint){g.shadowColor=tint;g.shadowBlur=unit*.06;}
        const ok=PPTela.draw(g,subject,{name:m.name,color:m.color,growth:m.growth},heading,kit?PPTvorove.gesture(step,clock):step,unit,clock,kit);
        g.restore();dirty=!ok;
    }
    function animate(now){
        requestAnimationFrame(animate);
        const dt=Math.max(0,Math.min(now-last,80));
        if(dt<1000/40&&!dirty)return;
        last=now;
        if(!ready||document.hidden||stopped&&!dirty)return;
        if(!stopped){clock+=dt;if(spin)turn(dir+dt*.00083);}
        draw();
    }
    $('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
    group.onchange=()=>choose(group.value,0);actor.onchange=change;
    modes.forEach(b=>b.onclick=()=>action(b.dataset.step));
    rotate.onclick=()=>{auto(!spin);if(spin)pause(false);};
    play.onclick=()=>pause(!stopped);
    const points=new Map();
    function magnify(ratio){
        zoom=Math.max(1,Math.min(2.6,zoom*ratio));dirty=true;
    }
    function gap(){
        const [a,b]=points.values();
        return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y));
    }
    // Po gestu na modelu nesmí prohlížeč potlačit příští klepnutí do nabídky.
    cv.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
    cv.onpointerdown=e=>{
        if(points.size===2)return;
        auto(false);points.set(e.pointerId,{x:e.clientX,y:e.clientY});
        cv.setPointerCapture(e.pointerId);
        if(points.size===2)span=gap();
    };
    cv.onpointermove=e=>{
        const p=points.get(e.pointerId);
        if(!p)return;
        const dx=e.clientX-p.x;p.x=e.clientX;p.y=e.clientY;
        if(points.size===2){
            const next=gap();
            magnify(next/span);span=next;
        }else turn(dir+8*dx/(cv.clientWidth*Math.sqrt(zoom)));
    };
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>points.delete(e.pointerId);
    cv.ondblclick=()=>{zoom=zoom>1?1:1.55;dirty=true;};
    cv.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0012));};
    cv.onkeydown=e=>{
        if(e.key==='+'||e.key==='-'||e.key==='0'){
            e.preventDefault();magnify(e.key==='0'?1/zoom:e.key==='+'?1.15:1/1.15);
        }
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
            e.preventDefault();auto(false);turn(dir+(e.key==='ArrowRight'?.25:-.25));
        }
    };
    new ResizeObserver(size).observe(cv);
    const key=types.find(k=>roster[k].some(([id])=>id===first))||types[0];
    choose(key,Math.max(0,roster[key].findIndex(([id])=>id===first)));
    action(mode);pause(reduced.matches);size();turn(dir);requestAnimationFrame(animate);
})();
