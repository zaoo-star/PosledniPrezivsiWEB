// Průzkum a souboj na společném šestiúhelníkovém plánu. Liché řady jsou posunuty o půl pole doprava.
// Na stejné mapě se pohybují družina, hlídky i jednotky tahového boje.
window.PPLes = (() => {
    'use strict';
    const cols=15, rows=23, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    const at=(x,y)=>({x,y}), id=p=>p.y*cols+p.x, eq=(p,q)=>p.x===q.x&&p.y===q.y;
    const valid=p=>p.x>=0&&p.x<cols&&p.y>=0&&p.y<rows;
    const pos=p=>at(64*p.x+32*(p.y&1),30*p.y);
    const all=Array.from({length:rows*cols},(_,i)=>at(i%cols,Math.floor(i/cols)));
    function dist(a,b) {
        const q=a.x-Math.floor(a.y/2)-b.x+Math.floor(b.y/2), r=a.y-b.y;
        return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
    }
    function near(p) {
        const {x,y}=p,l=x-1+(y&1);
        return [at(x-1,y),at(x+1,y),at(l,y-1),at(l+1,y-1),at(l,y+1),at(l+1,y+1)].filter(valid);
    }
    // Trasa končí na cíli nebo na volném políčku vedle předmětu či protivníka.
    function path(start,goal,blocked,radius=0) {
        const queue=[start], prev=new Map([[id(start),null]]);
        for(const p of queue){
            if(dist(p,goal)<=radius){
                const result=[];
                for(let q=p;q&&!eq(q,start);q=prev.get(id(q)))result.unshift(q);
                return result;
            }
            const n=near(p).sort((a,b)=>dist(a,goal)-dist(b,goal));
            for(const q of n)if(!prev.has(id(q))&&!blocked(q)){
                prev.set(id(q),p);queue.push(q);
            }
        }
        return null;
    }
    // Všechny směry sdílejí dvanáct fází dvojkroku, klid a čtyři bojové postoje.
    const caches=new Map(),sessions=new WeakMap(),fields=new WeakMap();
    const stepDuration=408;
    function load(k){
        if(!caches.has(k)){
            const image=new Image();
            image.onload=()=>{ve2Kick();_cv2Kick();};
            image.src='rez/'+(k.startsWith('les-')?k:'osada/'+k)+'.webp?v=1';
            caches.set(k,image);
        }
        const img=caches.get(k);
        return img.complete&&img.naturalWidth?img:null;
    }
    function facing(a,b,fallback=4) {
        const dx=b.x-a.x,dy=b.y-a.y;
        if(!dx&&!dy)return fallback;
        const deg=Math.atan2(dx,dy*1.84)*180/Math.PI;
        const angle=Math.abs(deg);
        const dir=angle<15?0:angle<60?1:angle<120?2:angle<165?3:4;
        return deg<0?(8-dir)%8:dir;
    }
    // Na rozcestí se postava krátce otočí kratší cestou k příštímu kroku.
    function turn(from,to,k){
        const delta=(to-from+12)%8-4;
        return (from+Math.round(delta*Math.min(1,k*3.8))+8)%8;
    }
    function player(g,x,y,h,dir,frame){
        const art=load('les-poutnik');
        if(!art)return false;
        const k=h/150;
        g.drawImage(art,frame*160,dir*192,160,192,x-80*k,y-170*k,160*k,192*k);
        return true;
    }
    function actor(g,G,cs,u,a,p,now,h){
        const here=G.center(u.x,u.y);
        const moving=p.moving&&a;
        const time=a?.strike?(now-a.strike.t)/360:2;
        let frame=13;
        if(moving){
            u.facing=facing(G.center(a.sx,a.sy),here,u.facing);
            frame=1+Math.min(11,Math.floor(p.k*12));
        }else if(time>=0&&time<1){
            u.facing=facing(here,G.center(a.strike.x,a.strike.y),u.facing);
            if(!a.strike.ranged)frame=time<.26?14:time<.58?15:16;
        }else{
            const enemy=cv2FocusUnit(cs);
            if(enemy?.alive)u.facing=facing(here,G.center(enemy.x,enemy.y),u.facing);
        }
        return player(g,0,0,h*.94,u.facing??4,frame);
    }
    // Klasifikace podle herní lokace. Podzemí má pro vlastní režim jiné názvy scén.
    function terrain(loc) {
        const k=loc.id, scene=cv2SceneFor(loc);
        if(/ice_cave|arctic|frozen|nordic|tundra|northern_fortress|southern_pole/.test(k))return 'snih';
        if(/volcan|crater|titan_forge/.test(k))return 'sopka';
        if(/toxic|swamp|acid|chemical|plague|radioactive|ground_zero|mutant_|marsh/.test(k))return 'mocal';
        if(/lab|ai_complex|hospital|research_facility|fusion_reactor|university/.test(k))return 'laborator';
        if(/mine|cave|tunnel|abyss|quarry|underground_lake|canyon|rock_formation/.test(k))return 'dul';
        if(/island|pier|coast|harbor|tide|pirate|sunken|reef|flooded/.test(k))return 'pristav';
        if(/prison|military|barracks|bunker|ammo_depot|vault|fortress|outpost|citadel|fort$/.test(k))return 'pevnost';
        if(/radar_station|factory|plant|refinery|old_cellar|satellite|tower|substation/.test(k))return 'tovarna';
        if(/subway_hub|police_station|highway$/.test(k))return 'mesto';
        return ({les:'zem',tabor:'zem',vesnice:'pole',tovarna:'tovarna',srot:'tovarna',nadrazi:'tovarna',
            kryt:'pevnost',pevnost:'pevnost',kostel:'hrbitov',hrbitov:'hrbitov',ulice:'mesto',centrum:'mesto',
            snih:'snih',jed:'mocal',nemocnice:'laborator',laborator:'laborator',benzinka:'mesto',
            pristav:'pristav',voda:'pristav',dul:'dul',jeskyne:'dul',sopka:'sopka'})[scene]||'pustina';
    }
    // 0–11 jsou původní objekty, 12–31 další výtvarná sada. Každý typ prostředí má
    // vlastní dvojici interiér/střecha, objekty u cesty, kulisy a dva orientační body.
    const themes={
        zem:       [[8,9],[0,2,3,4,5,6,17],[0,1,2,3,4],['tower','firepit']],
        pole:      [[8,9],[4,5,6,3,23,17,7],[0,4,1,3],['farmland','well']],
        snih:      [[8,28],[12,3,13,14,6,5],[12,12,3,13],['tower','comms']],
        mesto:     [[24,25],[16,21,6,7,5,16],[16,16,3,21],['market','workshop']],
        pevnost:   [[26,27],[16,21,6,17,7,13],[16,13,17,3],['bunker','tower']],
        tovarna:   [[26,27],[17,21,31,6,16,7,5],[17,16,21,13],['foundry','storage']],
        pustina:   [[8,9],[13,15,3,5,6,7],[3,15,13,15],['windmill_power','firepit']],
        dul:       [[26,27],[13,14,31,6,5,13],[13,13,14,13],['forge','generator']],
        sopka:     [[26,27],[13,22,22,6,13,31],[13,22,13,3],['foundry','forge']],
        pristav:   [[8,9],[19,23,6,5,21,17],[19,23,13,19],['water','storage']],
        mocal:     [[8,9],[20,23,3,5,20,23],[3,23,23,0],['purifier','storage']],
        laborator: [[29,30],[21,20,17,6,21,16],[16,17,21,20],['medbay','cryo']],
        hrbitov:   [[24,25],[18,18,3,5,16,18],[0,1,3,18],['chapel','monument']]
    };
    function build(loc){
        const first=loc.id==='forest_edge',zone=terrain(loc);
        const [building,small,border,landmarks]=themes[zone];
        const ground='les-'+zone;
        let seed=585;
        if(!first)for(const ch of loc.id)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
        const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const pick=a=>a[Math.floor(random()*a.length)];
        const mirror=!first&&random()<.5;
        const home=at(7,16),gate=first?at(8,1):at(pick([5,6,7,8,9]),1);
        const cottage=first?at(5,10):at(mirror?pick([9,10]):pick([4,5]),pick([8,10,12]));
        const door=at(cottage.x+(mirror?-2:1),cottage.y+1);
        const centre=pos(cottage),entry=pos(door);
        const inner=p=>Math.abs(pos(p).x-centre.x)/142+Math.abs(pos(p).y-centre.y)/78<.78;
        const blocked=new Set(),props=[];
        const block=(x,y)=>blocked.add(id(at(x,y)));
        const solid=p=>blocked.has(id(p));
        function prop(i,x,y,s=1,dx=0,dy=0) {
            const p=pos(at(x,y));
            props.push({i,x:p.x+dx,y:p.y+dy,s});
            if(valid(at(x,y))&&i!==11)block(x,y);
        }
        for(const p of all)if(!inner(p)&&near(p).some(inner)&&!eq(p,door))blocked.add(id(p));
        if(first){
            for(const [x,y] of [[8,14],[9,14],[9,16],[10,16],[4,18],[4,19],[5,20],[8,6],[9,6],[11,7]])block(x,y);
            prop(7,9,15,.98,-10);prop(6,8,14,.91);prop(6,3,13);prop(6,10,5);
            prop(11,7,1);prop(11,6,14,.74);prop(11,10,12,.76);
            prop('tower',4,19,1);prop('storage',9,6,.86);prop('firepit',10,20,.78);
            for(const p of [[5,15],[8,18],[11,16],[10,7],[7,7],[6,4],[12,2],[2,5],[6,21],[4,14],[3,12],[11,11],[9,19],[4,3],[2,16],[12,15]])prop(5,...p);
            for(const p of [[1,5],[5,5],[10,2],[10,9],[3,16],[12,13],[11,18],[5,21],[1,19],[2,8],[6,7],[12,6],[2,13]])prop(3,...p);
            for(let y=-6;y<32;y++)for(let x=-5;x<20;x++){
                if((x<2||x>12||y<0||y>22)&&random()<.58)
                    prop(Math.floor(random()*5),x,y,.72+random()*.62,random()*30-15,random()*16-8);
            }
            for(const [x,y,i] of [[3,4,0],[4,6,4],[3,7,2],[11,3,1],[12,9,0],[2,15,1],[3,20,0],[5,22,4],[10,22,0],[11,15,4],[9,21,2],[12,19,1],[12,18,0],[12,16,2],[2,11,1],[7,3,3],[3,1,1],[10,18,2]])prop(i,x,y);
        }
        // Místa s neprůchozím okrajem obklopíme kulisami, uvnitř necháme prostor družině.
        function populate(){
            const reserved=p=>inner(p)||dist(p,door)<=1||dist(p,gate)<=1||dist(p,home)<=2||
                Math.abs(7-p.x)<=1&&p.y>4&&p.y<16;
            const placable=p=>valid(p)&&!solid(p)&&!reserved(p);
            for(let y=-6;y<30;y++)for(let x=-5;x<20;x++){
                const p=at(x,y);
                if(x<2||x>12||y<0||y>22){
                    if(valid(p))block(x,y);
                    if(zone==='pristav'&&random()<.70)continue;
                    if(random()<.62){
                        const i=pick(border),size=.75+random()*.48,dx=random()*36-18,dy=random()*24-12;
                        const city=['mesto','pevnost','tovarna','laborator','pustina'].includes(zone);
                        if(city&&(x+y)%3!==0)continue;
                        prop(i,x,y,size,dx,dy);
                    }
                }
            }
            prop(11,gate.x-1,gate.y,.97);
            // Dvě dominanty oddělené od vchodu, aby nebránily ve výhledu.
            const pins=[at(mirror?10:4,19),at(mirror?4:10,6)];
            for(const [i,p] of pins.entries()){
                const a=all.filter(placable).sort((a,b)=>dist(p,a)-dist(p,b))[0];
                if(!a)continue;
                const key=loc.id==='old_mill'||loc.id==='windmill_ruins'?'windmill_power':
                    /gas_station|motel|shop/.test(loc.id)?'trade_caravan_hub':
                    /tower|radio|radar|observatory/.test(loc.id)?'comms':null;
                prop(i===0&&key?key:landmarks[i],a.x,a.y,1);
                for(const q of near(a))if(placable(q)&&q.y<=a.y)block(q.x,q.y);
            }
            const landmark=({zem:4,pole:4,snih:12,mesto:7,tovarna:17,pevnost:16,dul:31,pristav:19,
                sopka:22,mocal:20,hrbitov:18,laborator:21,pustina:15})[zone];
            prop(landmark,mirror?4:10,15,landmark===7?.83:1);
            for(const p of all){
                if(!placable(p)||random()>.175)continue;
                if(near(p).filter(solid).length>=3)continue;
                const i=pick(small);
                prop(i,p.x,p.y,i===7?.65:.7+random()*.4);
            }
        }
        function connected(){
            const reachable=new Set([id(home)]),frontier=[home];
            for(const p of frontier)for(const q of near(p)){
                if(solid(q)||reachable.has(id(q)))continue;
                reachable.add(id(q));frontier.push(q);
            }
            return reachable;
        }
        let reachable=connected();
        if(!first){
            const walls=[...blocked];
            // Průjezdná cesta musí existovat i po nasazení kulis.
            for(let attempt=0;attempt<24;attempt++){
                props.length=0;blocked.clear();walls.forEach(i=>blocked.add(i));
                populate();reachable=connected();
                if(reachable.has(id(gate))&&reachable.has(id(cottage))&&reachable.size>145)break;
            }
        }
        for(const p of all)if(!reachable.has(id(p)))blocked.add(id(p));
        const patrols=[[[9,10],[10,10],[10,11],[9,11]],[[7,4],[7,5],[8,5],[8,4]],
            [[11,4],[12,4],[12,5],[11,5]],[[1,12],[2,12]]];
        let lootCells=[[7,19],[5,9],[9,4],[11,10],[4,5]];
        if(!first){
            const free=all.filter(p=>!solid(p)&&!inner(p)&&dist(p,door)>1&&dist(p,gate)>1);
            const used=new Set(),allowedCells=new Set(free.map(id));
            const allowed=p=>valid(p)&&allowedCells.has(id(p))&&!used.has(id(p))&&dist(p,home)>=4;
            const loops=free.map(p=>[p,at(p.x+1,p.y),at(p.x+1,p.y+1),at(p.x,p.y+1)]);
            const rank=p=>(a,b)=>dist(a,p)-dist(b,p);
            patrols.length=0;
            for(const point of [at(mirror?4:9,10),at(gate.x,4),at(mirror?10:4,17),at(mirror?4:10,13)]){
                const candidates=loops.filter(loop=>loop.every(allowed)).sort((a,b)=>rank(point)(a[0],b[0]));
                let cycle=candidates[0];
                if(!cycle){
                    const p=free.filter(allowed).sort(rank(point))[0];
                    cycle=[p,near(p).find(allowed)||p];
                }
                cycle.forEach(p=>used.add(id(p)));
                patrols.push(cycle.map(p=>[p.x,p.y]));
            }
            const cabinet=at(cottage.x,cottage.y-1);
            lootCells=[];
            for(const point of [at(pick([6,7,8]),19),cabinet,at(gate.x+1,4),at(mirror?4:10,9),at(mirror?10:4,5)]){
                const p=point===cabinet?cabinet:free.filter(a=>!used.has(id(a))&&dist(a,home)>=2).sort(rank(point))[0];
                used.add(id(p));lootCells.push([p.x,p.y]);
            }
        }
        function init(E) {
            const V=E.ve2;
            E.les={locationId:loc.id};V.hero=home; V.facing=4; V.route=[];
            const s=session(E.les);
            E.enemies.forEach((e,i)=>{e.cell=at(...patrols[i][0]);e.patrol=0;});
            E.lootItems.forEach((o,i)=>{
                o.cell=at(...lootCells[i]);
                o.kind=i===1?'Skříň':'Bedna';
                o.icon=i===1?'🗄️':'📦';
            });
            s.party=_ve2Party();placeParty(s,E);
            new Set(props.filter(p=>typeof p.i==='string').map(p=>p.i)).forEach(load);
            _cv2Img('nalez0');
        }
        function session(key) {
            if(!sessions.has(key))sessions.set(key,{cx:448,cy:425,z:1,auto:true,roof:1,next:performance.now()+2400,followers:[],party:[]});
            return sessions.get(key);
        }
        function placeParty(s,E){
            const used=[E.ve2.hero,...E.enemies.filter(e=>e.alive).map(e=>e.cell)];
            s.followers=s.party.map((_,i)=>{
                const free=p=>valid(p)&&!solid(p)&&!used.some(a=>eq(p,a));
                const p=s.followers[i];
                const next=p&&free(p)&&dist(p,E.ve2.hero)<=4?p:
                    all.filter(free).sort((a,b)=>dist(a,E.ve2.hero)-dist(b,E.ve2.hero)||b.y-a.y)[0];
                used.push(next);return next;
            });
        }
        function route(E,goal,loot,foe) {
            return path(session(E.les).walk?.to||E.ve2.hero,goal,p=>solid(p)||E.enemies.some(e=>e.alive&&eq(p,e.cell)),foe||loot?1:0);
        }
        function go(E,goal,loot,foe) {
            const s=session(E.les),v=E.ve2;
            if(!E.running||v.busy||E.inCombat||E._diceBusy)return;
            const steps=route(E,goal,loot,foe);
            if(!steps){ve2Hint('Tudy to nejde • vyber volné místo');return;}
            s.auto=true;s.goal=goal;s.loot=loot;s.foe=foe;v.route=steps;
            ve2Hint(foe?'Blížíš se • '+foe.name:loot?'Prohledat • '+loot.kind:eq(goal,gate)?'Cesta k východu':'Klepnutím změníš směr');
            if(!s.walk&&foe&&dist(v.hero,foe.cell)===1){
                s.goal=s.foe=s.loot=null; E.inCombat=true;E.running=false;
                return start3DCombat(foe);
            }
            if(!s.walk)step(E,s,performance.now());
            ve2Kick();
        }
        function interact(E,p){
            const loot=E.lootItems.find(o=>!o.collected&&eq(p,o.cell));
            const foe=E.enemies.find(e=>e.alive&&eq(p,e.cell));
            go(E,p,loot,foe);
        }
        function step(E,s,t,start) {
            const v=E.ve2;
            if(!s.goal)return;
            const dest=v.route.shift();
            if(dest){
                const was=v.facing,from=pos(v.hero),end=pos(dest),next=v.route[0];
                start=start||from;
                // Dvě sousední volná pole umožní jít po společné hraně přímo.
                // U překážky a před bojem se vracíme přesně do středu políčka.
                if(next&&Math.abs(v.hero.y-next.y)===2&&pos(next).x===from.x){
                    const side=at(dest.x+Math.sign(from.x-end.x),dest.y);
                    if(valid(side)&&!solid(side)&&!E.enemies.some(e=>e.alive&&
                        (dist(dest,e.cell)<=2||eq(side,e.cell))))end.x=start.x;
                }
                v.facing=facing(start,end,was);
                s.walk={from:v.hero,to:dest,start,end,t,was,party:s.followers.slice()};
                return;
            }
            const loot=s.loot,goal=s.goal;
            s.goal=s.loot=s.foe=null;
            if(loot&&!loot.collected&&dist(loot.cell,v.hero)<=1) {
                v.facing=facing(pos(v.hero),pos(loot.cell),v.facing);
                ve2OpenChest(E,loot).then(()=>{
                    if(window._explore3D===E)ve2Hint(loot.collected?'Prohledáno • '+loot.kind:'Zámek zůstal zavřený');
                });
            } else if(eq(goal,gate))ve2AskExit(E);
            else ve2Hint('Táhni mapu • dvěma prsty přibliž');
        }
        function update(E,s,t) {
            const v=E.ve2;
            if(!E.running||v.busy||E.inCombat||E._diceBusy||document.getElementById('ve2over')?.dataset.k)return;
            if(s.walk&&t-s.walk.t>=stepDuration){
                const w=s.walk;s.walk=null;
                v.trail.unshift(w.from);v.trail.length=Math.min(24,v.trail.length);
                v.hero=w.to; s.followers=[w.from,...w.party].slice(0,s.party.length);placeParty(s,E);
                const foe=E.enemies.find(e=>e.alive&&dist(v.hero,e.cell)<=2&&
                    (!s.cooldown||e===s.foe||dist(v.hero,e.cell)===1)&&
                    (dist(v.hero,e.cell)===1||near(v.hero).some(a=>!solid(a)&&dist(a,e.cell)===1)));
                if(s.cooldown)s.cooldown--;
                if(foe){
                    v.route=[];s.goal=s.foe=s.loot=null;
                    E.inCombat=true;E.running=false;s.auto=true;
                    start3DCombat(foe);return;
                }
                step(E,s,Math.max(w.t+stepDuration,t-45),w.end);
            }
            if(!s.walk&&t>s.next&&E.running&&!v.busy){
                s.next=t+2350;
                for(const [i,e] of E.enemies.entries()){
                    if(!e.alive)continue;
                    const j=(e.patrol+1)%patrols[i].length,p=at(...patrols[i][j]);
                    if(dist(v.hero,p)<=2||s.followers.some(c=>eq(c,p)))continue;
                    e.move={from:e.cell,t}; e.cell=p;e.patrol=j;
                }
            }
        }
        function aiPath(cs,x,y,u,v){
            const busy=cs.units.filter(o=>o.alive);
            return path(at(x,y),at(u,v),p=>cs.terrain[p.y]?.[p.x]?.blocked||busy.some(o=>eq(p,o)),1)||[];
        }
        function fight(cs,E){
            const s=session(E.les);
            const foes=[E._pendingEnemy,...(E._pendingGroup||[])];
            const away=E.enemies.filter(e=>e.alive&&!foes.includes(e));
            cs.gridW=cs.gridCols=cols;cs.gridH=cs.gridRows=rows;
            cs.les={locationId:loc.id,loot:E.lootItems.filter(o=>!o.collected).map(o=>({kind:o.kind,cell:o.cell,art:o.art||null})),away:away.map(e=>({cell:e.cell,enemyId:e.enemyId}))};
            sessions.set(cs.les,s);
            cs.terrain=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>{
                const p=at(x,y);
                return solid(p)||away.some(o=>eq(p,o.cell))?{blocked:true,type:'wall'}:{type:'empty'};
            }));
            let f=0,c=0;
            const used=[E.ve2.hero,...E.enemies.filter(e=>e.alive).map(e=>e.cell)];
            for(const u of cs.units){
                let p=u.isPlayer?E.ve2.hero:u.team==='enemy'?foes[f++]?.cell:s.followers[c++];
                if(!p||(!u.isPlayer&&u.team!=='enemy'&&used.some(o=>eq(o,p)))) {
                    p=all.filter(a=>!solid(a)&&!used.some(o=>eq(o,a))).sort((a,b)=>dist(a,E.ve2.hero)-dist(b,E.ve2.hero))[0];
                }
                u.x=p.x;u.y=p.y;used.push(p);
                if(u.isPlayer)u.facing=E.ve2.facing;
            }
            s.units=cs.units;s.auto=true;
        }
        function finish(E){
            const s=session(E.les),v=E.ve2,units=s.units||[],player=units.find(u=>u.isPlayer);
            if(E._wonEncounter){
                if(player){v.hero=at(player.x,player.y);v.facing=player.facing??v.facing;}
                const foes=units.filter(u=>u.team==='enemy');
                [E._pendingEnemy,...(E._pendingGroup||[])].forEach((e,i)=>{
                    const u=foes[i];
                    if(u)e.cell=at(u.x,u.y);
                    E.lootItems.push({cell:e.cell,kind:'Ostatky',art:e.enemyId,icon:'🎒',locked:false,collected:false});
                    E.lootRemaining++;
                });
                s.followers=units.filter(u=>u.isCompanion&&u.alive).map(u=>at(u.x,u.y));
            } else {
                v.hero=v.trail.find(p=>E.enemies.every(e=>!e.alive||dist(p,e.cell)>2))||home;
            }
            s.cooldown=E._wonEncounter?0:1;s.auto=true;s.units=null;s.next=performance.now()+2200;
        }
        function cover(cs,p,foe) {
            // Při těsném střetu chrání překážka přímo u boku obou postav.
            if(dist(p,foe)===1)return near(p).some(a=>solid(a)&&dist(a,foe)===1);
            if(!dist(p,foe))return false;
            const a=pos(p),b=pos(foe),theta=Math.atan2((b.y-a.y)*1.84,b.x-a.x);
            return near(p).some(q=>{
                if(!solid(q)||!cs.terrain[q.y][q.x].blocked)return false;
                const c=pos(q);return Math.cos(theta-Math.atan2((c.y-a.y)*1.84,c.x-a.x))>.85;
            });
        }
        function view(s,w,h) {
            const sc=Math.min(1.3,Math.max(.82,w/420),Math.max(.68,h/495));
            const z=s.scale=clamp(sc*s.z,Math.max(w/1450,h/1280,.54),Math.max(w/1450,h/1280,1.78));
            const left=clamp(s.cx-w/2/z,-295,1215-w/z), top=clamp(s.cy-h/2/z,-335,995-h/z);
            const point=(x,y)=>at((x-left)*z,(y-top)*z);
            function center(x,y){
                // Při animaci kroku se sudý a lichý posun plynule vystřídají.
                const p=point(x*64+32*(1-Math.abs(1-y%2)),y*30);
                return {...p,cw:59*z,rh:37*z};
            }
            function hit(x,y){
                const u=left+x/z,v=top+y/z;
                let best=null,score=Infinity;
                const r=Math.round(v/30);
                for(let j=r-1;j<=r+1;j++){
                    const i=Math.round((u-32*(j&1))/64),p=at(i,j),o=pos(p);
                    const d=(o.x-u)**2+3.41333*(o.y-v)**2;
                    if(d<score){best=p;score=d;}
                }
                return valid(best)?best:null;
            }
            return {center,hit,point,left,top,z,w,h};
        }
        function controls(cv,E,cs){
            const s=session(cs?cs.les:E.les), points=new Map();
            const kick=()=>cs?_cv2Kick(160):ve2Kick(160);
            const local=e=>{const b=cv.getBoundingClientRect();return at(e.clientX-b.left,e.clientY-b.top);};
            let drag=false,timer,origin;
            cv.style.touchAction='none';cv.oncontextmenu=e=>e.preventDefault();
            function zoom(f,p) {
                const G=s.G;
                if(!G)return;
                s.auto=false;
                const old=s.z;s.z=clamp(old*f,.68,1.85);
                const k=(1-old/s.z)/G.z;
                s.cx+=(p.x-G.w/2)*k;s.cy+=(p.y-G.h/2)*k;kick();
            }
            function pick(p){
                const G=s.G;if(!G)return;
                if(E){
                    const objs=[...E.lootItems.filter(o=>!o.collected),...E.enemies.filter(e=>e.alive)];
                    for(const o of objs){
                        if(o.kind==='Skříň'&&s.roof>.5)continue;
                        const c=G.center(o.cell.x,o.cell.y);
                        if(Math.abs(p.x-c.x)<Math.max(17,24*G.z)&&p.y>=c.y-(o.enemyId||o.kind==='Skříň'?73:53)*G.z&&p.y<c.y+10*G.z)return o.cell;
                    }
                    const d=G.center(door.x,door.y);
                    if(!inner(E.ve2.hero)&&Math.abs(p.x-d.x)<31*G.z&&p.y>d.y-63*G.z&&p.y<d.y+14*G.z)return cottage;
                }
                return G.hit(p.x,p.y);
            }
            cv.onpointerdown=e=>{
                if(e.button!==0)return;
                const p=local(e);cv.setPointerCapture(e.pointerId);clearTimeout(timer);
                if(!points.size){origin=p;drag=cv.skipTap=false;}
                points.set(e.pointerId,p);
                if(points.size>1){drag=cv.skipTap=true;return;}
                if(cs)timer=setTimeout(()=>{
                    if(!cv.isConnected||drag||window.combatState!==cs)return;
                    const cell=pick(p);if(!cell)return;
                    drag=cv.skipTap=true;
                    const foe=cs.units.find(u=>u.alive&&u.team==='enemy'&&eq(u,cell));
                    if(foe)cv2Inspect(cs,foe);else if(cv2CanAct(cs))cv2PreviewPath(cs,cell);
                },380);
            };
            cv.onpointermove=e=>{
                const prev=points.get(e.pointerId);if(!prev||!s.G)return;
                const p=local(e);
                if(!drag&&Math.hypot(p.x-origin.x,p.y-origin.y)<8)return;
                clearTimeout(timer);drag=cv.skipTap=true;
                if(points.size>1){
                    const q=[...points.values()].find(a=>a!==prev);
                    zoom(Math.hypot(p.x-q.x,p.y-q.y)/Math.max(6,Math.hypot(prev.x-q.x,prev.y-q.y)),at((p.x+q.x)/2,(p.y+q.y)/2));
                }else{
                    s.auto=false;s.cx=clamp(s.cx+(prev.x-p.x)/s.G.z,0,928);s.cy=clamp(s.cy+(prev.y-p.y)/s.G.z,0,660);
                }
                points.set(e.pointerId,p);kick();
            };
            cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
                if(!points.delete(e.pointerId))return;
                clearTimeout(timer);
                if(e.type!=='pointerup'||drag||!E||E!==window._explore3D)return;
                if(document.getElementById('ve2over')?.dataset.k)return ve2ClosePanel();
                const p=pick(local(e));if(p)interact(E,p);else ve2Hint('Drž se cesty • mapa je vpravo nahoře');
            };
            cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012),local(e));};
            const focus=document.createElement('button');
            focus.type='button';focus.className='les-center';focus.setAttribute('aria-label','Zpět k postavě');
            focus.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/></svg>';
            focus.onclick=()=>{s.auto=true;s.z=1;kick();};
            cv.parentNode.appendChild(focus);
            if(E){
                s.party=_ve2Party();placeParty(s,E);
                ve2Hint('Klepni, kam jít • táhni mapu');
            }
        }
        function dot(g,x,y,w,h,fill,stroke,sz=1.5){
            g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);
            if(fill){g.fillStyle=fill;g.fill();}
            if(stroke){g.strokeStyle=stroke;g.lineWidth=sz;g.stroke();}
        }
        function badge(g,x,y,text,c='#ffdf97'){
            g.save();g.font='600 13px "PA Oswald", sans-serif';g.textAlign='center';
            const w=g.measureText(text).width+14;
            g.fillStyle='#14130eef';g.strokeStyle=c;g.lineWidth=.85;
            g.beginPath();g.roundRect(x-w/2,y-14,w,20,4);g.fill();g.stroke();
            g.fillStyle=c;g.fillText(text,x,y+.5);g.restore();
        }
        function image(g,im,x,y,w,h=w){if(im)g.drawImage(im,x-w/2,y-h,w,h);}
        function mix(a,b,k){return at(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k);}
        function footfall(g,walk,k){
            const a=walk.start,b=walk.end;
            const wet=zone==='pristav'||zone==='mocal';
            if(zone==='laborator')return;
            for(let step=0;step<2;step++){
                const t=k*2-step;
                if(t<0||t>=1)continue;
                const f=mix(a,b,.12+step*.5),side=step===0?1:-1;
                f.x+=side*(b.y-a.y)*.14;f.y-=side*(b.x-a.x)*.049;
                g.save();g.globalAlpha=(1-t)*.5;
                if(wet)dot(g,f.x,f.y,5+t*12,2+t*5,null,'#d7f0dc',1);
                else for(let j=0;j<7;j++){
                    const r=2+t*(j%3)*1.5;
                    dot(g,f.x+Math.sin(j*23)*t*11,f.y-t*(j+3),r,r*.75,zone==='snih'?'#f2ffff':'#e2c29d');
                }
                g.restore();
            }
        }
        function scene(g,w,h,now,E,cs){
            const s=session(cs?cs.les:E.les),v=E?.ve2;
            const walk=s.walk,k=walk?clamp((now-walk.t)/stepDuration,0,1):1;
            const lead=cs?.units.find(u=>u.isPlayer)||v?.hero||home;
            const hero=walk?mix(walk.start,walk.end,k):pos(lead);
            if(cs&&s.lastCell!==id(lead)){s.lastCell=id(lead);s.auto=true;}
            const focus=cs?.selectedUnit,follow=focus?.isCompanion&&cs.manualCompanions?pos(focus):hero;
            const elapsed=clamp(now-(s.tick||now),1,90);s.tick=now;
            if(s.auto){
                const ease=1-Math.exp(-elapsed*.014);
                s.cx+=(follow.x-s.cx)*ease;
                s.cy+=(follow.y-clamp(h*.085,25,60)-s.cy)*ease;
                if(Math.abs(follow.x-s.cx)+Math.abs(follow.y-clamp(h*.085,25,60)-s.cy)>1)(cs?_cv2Kick:ve2Kick)(160);
            }
            const G=s.G=view(s,w,h),{left,top,z}=G;
            const list=[],labels=[],add=(y,paint)=>list.push({y,paint});
            const light=load(ground),atlas=load('les-objekty'),extra=first?null:load('les-svet');
            g.save();g.scale(z,z);g.translate(-left,-top);
            if(light)g.drawImage(light,-300,-340,1520,1340);
            else{g.fillStyle='#615634';g.fillRect(-300,-340,1520,1340);}
            function art(i,x,y,scale=1){
                if(typeof i==='string'){
                    const size=i==='tower'?172:142;
                    image(g,load(i),x,y+21,size*scale);return;
                }
                if(i>=12){
                    if(!extra)return;
                    const j=i-12;
                    const [a,b,c]=j>=12&&j<=18?[160,237,90]:j===0?[110,245,18]:[100,176,74];
                    g.drawImage(extra,j%4*480+1.5*(160-a),Math.floor(j/4)*540+1.5*(262-b),a*3,(b+c)*1.5,
                        x-a*scale,y-b*scale,2*a*scale,(b+c)*scale);
                    return;
                }
                if(!atlas)return;
                // Při pohybu kamery nekresli průhledné okraje malých spritů.
                const [a,b,c]=i<=4?[107,250,10]:i===7?[99,86,60]:i===8||i===9?[160,201,87]:[43,84,24];
                g.drawImage(atlas,i%4*480+1.5*(160-a),Math.floor(i/4)*540+1.5*(262-b),a*3,(b+c)*1.5,
                    x-a*scale,y-b*scale,2*a*scale,(b+c)*scale);
            }
            const items=cs?cs.les.loot:E.lootItems;
            const actors=cs?cs.units.filter(u=>u.alive).map(pos):[hero,...s.followers.map(pos),...E.enemies.filter(e=>e.alive).map(e=>pos(e.cell))];
            actors.push(...items.filter(o=>!o.collected).map(o=>pos(o.cell)));
            for(const {i,x,y,s:size} of props){
                if(x<left-144||x>left+w/z+144||y<top-68||y>top+h/z+310)continue;
                const tree=i<=4||i===12,big=tree||typeof i==='string'||[14,16,17,20,21,22].includes(i);
                const fade=actors.some(a=>Math.abs(a.x-x)<(big?74:i===7?84:40)*size&&a.y<=y+6&&y-a.y<(tree?221:big?161:72)*size);
                g.save();g.translate(x,y);g.scale(size,size);
                if(big){g.rotate(.26);dot(g,46,0,70,19,'#1018134d');dot(g,24,0,51,13,'#12140d4d');}
                dot(g,3,3,tree?20:29,tree?7:13,'#110f0b5c');g.restore();
                add(y,()=>{g.globalAlpha=fade?.16:1;art(i,x,y,size);g.globalAlpha=1;});
            }
            g.save();g.translate(centre.x+19,centre.y+2);g.scale(1,.54);
            const shade=g.createRadialGradient(0,0,35,0,0,168);
            shade.addColorStop(0,'#1a120ad9');shade.addColorStop(.51,'#170e08a2');shade.addColorStop(1,'#0c090300');
            dot(g,0,0,168,168,shade);g.restore();
            function structure(i){
                g.save();g.translate(centre.x,centre.y);if(mirror)g.scale(-1,1);
                art(building[i],0,0);g.restore();
            }
            structure(0);
            const opened=inner(lead)||eq(lead,door)||cs?.units.some(a=>a.alive&&inner(a));
            s.roof=clamp(s.roof+(opened?-1:1)*elapsed/210,0,1);
            const hidden=actors.slice(0,cs?cs.units.filter(u=>u.alive).length:1+s.followers.length).some(p=>Math.abs(p.x-centre.x)<132&&p.y>=centre.y-165&&p.y<centre.y-2&&
                Math.abs(p.x-centre.x)/142+Math.abs(p.y-centre.y)/78>=.78);
            add(centre.y+65,()=>{g.globalAlpha=s.roof*(hidden?.27:1);structure(1);g.globalAlpha=1;});
            if(cs){
                const current=cs.selectedUnit, moves=new Set((cs.validMoves||[]).map(id));
                for(const p of all){
                    if(solid(p)||!opened&&inner(p))continue;
                    const a=pos(p),u=cs.units.find(o=>o.alive&&eq(o,p)),mov=moves.has(id(p)),target=u&&u.team==='enemy';
                    const active=u&&u===current;
                    g.beginPath();
                    for(let i=0;i<6;i++)g.lineTo(a.x+36.2*Math.sin(i*Math.PI/3),a.y-19.4*Math.cos(i*Math.PI/3));
                    g.closePath();
                    if(mov||u){
                        g.fillStyle=target?'#f3382280':active?'#baed3c78':mov?'#38d7ef65':'#91c54c44';g.fill();
                    }
                    g.strokeStyle=target?'#ff8b67':active?'#d8ff94':mov?'#a0f4ff':'#ffeeb453';
                    g.lineWidth=mov||u?1.9:.8;g.stroke();
                }
            } else if(s.goal){
                const pts=[hero,...(walk?[walk.end]:[]),...v.route.map(pos)];
                g.beginPath();for(const p of pts)g.lineTo(p.x,p.y);
                g.lineWidth=5;g.strokeStyle='#251806b3';g.stroke();g.lineWidth=2;g.strokeStyle='#ffde8a';
                g.setLineDash([6,6]);g.stroke();g.setLineDash([]);
                const dest=pts.at(-1);dot(g,dest.x,dest.y,20,10,'#ffc25238','#ffd36c',2);
            }
            const exit=pos(gate);
            dot(g,exit.x,exit.y,28,12,'#8dc24261','#bcf280',2);
            if(!cs)badge(g,exit.x,exit.y-18,'VÝCHOD','#c2ee86');
            for(const o of items){
                if(o.collected||o.kind==='Skříň'&&s.roof>.5)continue;
                const {x,y}=pos(o.cell),cab=o.kind==='Skříň',corpse=o.kind==='Ostatky';
                add(y,()=>{
                    dot(g,x,y,21,9,'#1714089c',cs?null:'#ffca5c');
                    if(cab)art(10,x,y);
                    else if(corpse){
                        g.save();g.translate(x,y);g.rotate(-1.35);image(g,_cv2Img('enemy_'+o.art),0,17,36);g.restore();
                    } else image(g,_cv2Img('nalez0'),x,y+3,42);
                    if(!cs)labels.push(()=>badge(g,x,y-(cab?65:corpse?25:44),o.locked?'Zamčeno':o.kind));
                });
            }
            for(const e of (cs?cs.les.away:E.enemies)){
                if(e.alive===false)continue;
                const f=e.move?clamp((now-e.move.t)/620,0,1):1;
                const {x,y}=f===1?pos(e.cell):mix(pos(e.move.from),pos(e.cell),f);
                add(y,()=>{
                    dot(g,x,y,23,9,'#280f09a6','#f46446',1.8);
                    g.save();g.translate(x,y);
                    if(f<1&&pos(e.move.from).x>x)g.scale(-1,1);
                    image(g,_cv2Img('enemy_'+e.enemyId),0,3-Math.abs(Math.sin(f*12))*3,57);
                    g.restore();
                    if(!cs)labels.push(()=>badge(g,x,y-60,e.name,'#ff9877'));
                });
            }
            if(!cs){
                for(const [i,p] of s.followers.entries()){
                    const q=walk?[walk.from,...walk.party][i]:p;
                    const {x,y}=walk&&q?mix(pos(p),pos(q),k):pos(p);
                    add(y,()=>{
                        dot(g,x,y,17,6,'#121408aa','#b0d8c0');
                        g.save();g.translate(x,y);
                        const flip=walk&&q?pos(q).x<pos(p).x:hero.x<x;
                        if(flip)g.scale(-1,1);
                        image(g,_cv2Img('cesta_'+s.party[i]),0,4-(walk?3*Math.abs(Math.sin(k*2*Math.PI)):0),73*(VE2_COMP_SIZE[s.party[i]]||.95));
                        g.restore();
                    });
                }
                const {x,y}=hero;
                add(y,()=>{
                    dot(g,x,y,22,9,'#161007ab','#ccfc77',2);
                    const frame=walk?1+Math.min(11,Math.floor(k*12)):0;
                    const dir=walk?turn(walk.was,v.facing,k):v.facing;
                    if(walk&&!fieldArt.eco())footfall(g,walk,k);
                    if(!player(g,x,y,80,dir,frame))image(g,_cv2Img('figurka0'),x,y,82);
                });
            }
            list.sort((a,b)=>a.y-b.y);for(const l of list)l.paint();
            if(!cs){
                for(const label of labels)label();
                v.pops=v.pops.filter(a=>now-a.t<1450);
                for(const a of v.pops){const p=pos(a);badge(g,p.x,p.y-41-(now-a.t)*.039,a.txt,'#cbf991');}
                if(!opened&&s.roof>.92)badge(g,entry.x+(mirror?9:-9),entry.y-39,'Vstoupit');
            }
            g.restore();
            const sh=g.createRadialGradient(w/2,h/2,Math.min(w,h)*.22,w/2,h/2,Math.hypot(w,h)*.58);
            sh.addColorStop(0,'#1b160800');sh.addColorStop(1,'#0c100ec7');
            g.fillStyle=sh;g.fillRect(0,0,w,h);
            return G;
        }
        function radar(E,cv,big=false){
            if(!cv)return;
            const g=cv.getContext('2d'),s=session(E.les);
            g.setTransform(cv.width/420,0,0,cv.height/340,0,0);
            const point=p=>at(48+pos(p).x*.35,36+pos(p).y*.405);
            g.fillStyle='#141711';g.fillRect(0,0,420,340);
            for(const p of all){
                const q=point(p);g.fillStyle=solid(p)?'#373729':inner(p)?'#99734d':'#54583a';
                g.fillRect(q.x-10,q.y-5,20,10);
            }
            if(s.G&&!big){
                const G=s.G;g.strokeStyle='#c2cfab99';g.lineWidth=3;
                g.strokeRect(48+G.left*.35,36+G.top*.405,G.w/G.z*.35,G.h/G.z*.405);
            }
            const marks=[];
            function marker(p,c,r,style){
                const a=point(p);marks.push({p,a});
                g.save();g.translate(a.x,a.y);g.fillStyle=c;g.strokeStyle='#13100d';g.lineWidth=2;
                if(style){
                    if(style==='loot')g.rotate(Math.PI/4);
                    g.beginPath();g.moveTo(-r,r);g.lineTo(r,r);
                    if(style==='exit')g.lineTo(0,-r);else{g.lineTo(r,-r);g.lineTo(-r,-r);}
                    g.closePath();g.fill();g.stroke();
                }else dot(g,0,0,r,r,c,'#100d05',2);g.restore();
            }
            marker(gate,'#b3ff6f',11,'exit');
            for(const item of E.lootItems)if(!item.collected)marker(item.cell,'#ffc156',8,'loot');
            for(const foe of E.enemies)if(foe.alive)marker(foe.cell,'#ff553a',10);
            marker(E.ve2.hero,'white',10);
            if(big)cv.onclick=e=>{
                const b=cv.getBoundingClientRect(),x=(e.clientX-b.left)*420/b.width,y=(e.clientY-b.top)*340/b.height;
                const d=q=>Math.hypot(q.x-x,q.y-y);
                const m=marks.filter(m=>d(m.a)<16).sort((a,b)=>d(a.a)-d(b.a))[0];
                const cell=m?.p||all.filter(a=>!solid(a)).sort((a,b)=>d(point(a))-d(point(b)))[0];
                if(d(point(cell))>26)return;
                ve2ClosePanel();interact(E,cell);
            };
        }
        function draw(E,cv,t){
            const s=session(E.les),w=cv.clientWidth,h=cv.clientHeight;
            if(!w||!h||!E.running||E.inCombat)return;
            const d=Math.min(fieldArt.eco()?1.25:2,window.devicePixelRatio||1);
            if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){
                cv.width=Math.round(w*d);cv.height=Math.round(h*d);
            }
            update(E,s,t);
            if(!E.running||!cv.isConnected)return;
            const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);
            scene(g,w,h,t,E,null);
            radar(E,document.getElementById('ve2mini'));
            const moving=s.walk||(s.roof>0&&s.roof<1)||E.enemies.some(e=>e.move&&t-e.move.t<670);
            if(moving)ve2Kick(90);
            else if(!s.timer)s.timer=setTimeout(()=>{
                s.timer=null;
                if(window._explore3D===E&&E.running&&!E.inCombat)ve2Kick();
            },Math.max(120,Math.min(2300,s.next-t+30)));
        }
        function bind(E,cv){
            controls(cv,E,null);
            const s=session(E.les);
            clearTimeout(s.timer);s.timer=null;
        }
        function bindFight(cs,cv){controls(cv,null,cs);}
        function board(cs,g,w,h,t){return scene(g,w,h,t,null,cs);}
        function group(E,foe){return E.enemies.filter(e=>e!==foe&&e.alive&&dist(e.cell,foe.cell)<=3);}
        function exit(E){go(E,gate);}
        function point(E,p){
            const a=session(E.les).G?.center(p.x,p.y);
            return a&&{x:a.x,y:a.y,z:session(E.les).G.z};
        }

        return {point,init,bind,draw,exit,radar,fight,finish,group,bindFight,board,cover,aiPath};
    }
    // Uložený boj obsahuje pouze identifikátor lokace a herní data.
    // Vykreslování a geometrii po obnovení získáme znovu ze stejného základu.
    function forState(key){
        let map=fields.get(key);
        if(!map){
            const name=key.locationId||key.les?.locationId||'forest_edge';
            const loc=WORLD_LOCATIONS.find(x=>x.id===name)||{id:name};
            map=build(loc);
            fields.set(key,map);
        }
        return map;
    }
    function ready(loc){
        const ground='les-'+terrain(loc);
        const layers=[ground,'les-objekty','les-poutnik'];
        if(loc.id!=='forest_edge')layers.push('les-svet');
        // Nenechávej v telefonu dekódované podklady všech předešlých oblastí.
        for(const name of caches.keys()){
            if(name.startsWith('les-')&&themes[name.slice(4)]&&name!==ground)caches.delete(name);
        }
        if(layers.every(k=>caches.has(k)&&load(k)))return true;
        if(document.querySelector('#modal.show #les-loading'))return false;
        showModal(_cv2Esc(loc.name),'<div id="les-loading" style="text-align:center;padding:1rem">Načítám oblast a postavy…</div>');
        const panel=document.getElementById('les-loading');
        if(!panel)return false;
        for(const k of layers)load(k);
        Promise.all(layers.map(k=>caches.get(k).decode())).then(()=>{
            if(!panel.isConnected||!document.querySelector('#modal.show #les-loading')||window.combatState)return;
            closeModal();
            show3DExploration(loc.id,true);
        }).catch(()=>{
            for(const k of layers)if(!load(k))caches.delete(k);
            if(panel.isConnected)panel.textContent='Mapu se nepodařilo načíst. Denní pokus ti zůstal. Zavři okno a zkus to znovu.';
        });
        return false;
    }
    function fight(cs,E){
        const map=forState(E);
        map.fight(cs,E);
        fields.set(cs,map);
    }
    const api={dist,ready,actor,fight,terrain,art:{load,player,turn,facing}};
    for(const action of ['init','bind','draw','group','exit','point','radar','finish','bindFight','board','aiPath','cover']){
        api[action]=(owner,...args)=>forState(owner)[action](owner,...args);
    }
    return api;
})();
