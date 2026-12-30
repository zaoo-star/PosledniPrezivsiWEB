// Průzkum a souboj na společném šestiúhelníkovém plánu. Liché řady jsou posunuty o půl pole doprava.
// Na stejné mapě se pohybují družina, hlídky i jednotky tahového boje.
window.PPLes = (() => {
    'use strict';
    const cols=39, rows=57, clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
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
    function path(start,goal,blocked,radius=0,arrived=null) {
        const queue=[start], prev=new Map([[id(start),null]]);
        for(const p of queue){
            if(arrived?arrived(p):dist(p,goal)<=radius){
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
    const stepDuration=346;
    function load(k){
        if(!caches.has(k)){
            // Mapa se na mobilu sdílí mezi souboji. Snímky kostýmů a tvorů z minulé
            // oblasti lze uvolnit, každý dekódovaný atlas by jinak zabral několik MB.
            if(caches.size>18){
                const t=performance.now();
                for(const [name,img] of caches)if(img.lastDraw&&t-img.lastDraw>15000&&
                    /^les-(tvor-|kosile|kuze|vesta|plat|oblek|boty|ruce)/.test(name))caches.delete(name);
            }
            const image=new Image();
            image.onload=()=>{ve2Kick();_cv2Kick();};
            image.src='rez/'+(k.startsWith('les-')?k:'osada/'+k)+'.webp?v='+(k.startsWith('les-tvor-')?'tvorove2':/^les-(dum-|vraky)/.test(k)?5:/^les-(kosile|kuze|vesta|plat|oblek|boty|ruce|hlavy)/.test(k)?4:['les-zem','les-objekty'].includes(k)?2:1);
            caches.set(k,image);
        }
        const img=caches.get(k);
        img.lastDraw=performance.now();
        return img.complete&&img.naturalWidth?img:null;
    }
    function ruin(g,atlas,n,x,y,w=320){
        g.drawImage(atlas,n%4*480,Math.floor(n/4)*540,480,540,x-w*.5,y-w*.81875,w,w*1.125);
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
    function player(g,x,y,h,dir,frame,who,step,now){
        if(window.PPDetail?.sprites?.(g.canvas)&&window.PPSatna?.draw(g,x,y,h,(Math.round(dir)+8)%8,frame,load))return true;
        if(who&&window.PPTela&&window.PPSatna?.live(g,x,y,h,dir,frame,who,step,now))return true;
        dir=(Math.round(dir)+8)%8;
        if(window.PPSatna?.draw(g,x,y,h,dir,frame,load))return true;
        const art=load('les-poutnik');
        if(frame>=17)frame=frame>=18&&frame<20?0:13;
        if(!art)return false;
        const k=h/150;
        g.drawImage(art,frame*160,dir*192,160,192,x-80*k,y-170*k,160*k,192*k);
        return true;
    }
    function action(u,a,p,now){
        const tiles=p.moving&&a?Math.max(1,Math.round(Math.max(Math.abs(a.x-a.sx),Math.abs(a.y-a.sy)))):0;
        return {walk:p.moving?(p.progress??p.k)*tiles:null,guard:true,defend:u.defending,
            attack:a?.strike?(now-a.strike.t)/360:2,ranged:a?.strike?.ranged,
            hit:a?.hitT?(now-a.hitT)/320:2,fall:p.fall};
    }
    function actor(g,G,cs,u,a,p,now,h){
        const here=G.center(u.x,u.y);
        const moving=p.moving&&a;
        const step=action(u,a,p,now);
        const time=step.attack;
        let frame=u.defending?22:PPTvorove.idle(now,3,true);
        if(moving){
            if(a.prevStep!==a.t0){a.fromDir=u.facing??4;a.prevStep=a.t0;}
            u.facing=turn(a.fromDir,facing(G.center(a.sx,a.sy),here,u.facing),p.k);
            frame=1+Math.min(11,Math.floor(p.k*12));
        }else if(time>=0&&time<1){
            u.facing=facing(here,G.center(a.strike.x,a.strike.y),u.facing);
            frame=a.strike.ranged?17:time<.26?14:time<.58?15:16;
        }else{
            const selected=cs.selectedUnit===u,enemy=cv2FocusUnit(cs);
            const aim=selected&&PPOkoli.target(cs,u);
            const target=aim||enemy;
            if(target)u.facing=facing(here,G.center(target.x,target.y),u.facing);
            if(selected&&u.alive&&PPOkoli.canShoot(state.equipped?.weapon)&&
                (aim||!PPOkoli.active(cs)&&cs.selectedAction==='attack'&&cs.validTargets?.includes(enemy))){
                step.aiming=true;frame=17;
            }
        }
        if(a?.hitT&&now-a.hitT<230||!u.alive)frame=21;
        return player(g,0,0,cs.les?h:h*.94,u.facing??4,frame,u,step,now);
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
    function build(loc,revision){
        const first=loc.id==='forest_edge',zone=terrain(loc),wide=revision>=6;
        const [building,small,border,landmarks]=themes[zone];
        const area=revision>=2&&PPDvur.paved(zone),yard=area&&PPDvur.scrap(loc);
        const ground=area?PPDvur.ground(zone):'les-'+zone;
        let seed=585;
        if(!first)for(const ch of loc.id)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
        const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const pick=a=>a[Math.floor(random()*a.length)];
        const mirror=!first&&random()<.5;
        const home=at(7,16),gate=first?at(8,1):at(pick([5,6,7,8,9]),1);
        const gates=[gate,at(34,54)];
        const atGate=p=>gates.some(g=>eq(g,p));
        const firstHut=first?at(5,10):at(mirror?pick([9,10]):pick([4,5]),pick([8,10,12]));
        // Každý dům má průchod, vlastní střechu a místo pro nález.
        const houses=[firstHut,at(pick([25,28,30]),pick([7,9,11])),at(pick([17,19,21]),pick([24,26,28])),
            at(pick([6,8,10]),pick([37,39,41])),at(pick([27,29,31]),pick([41,43,45]))].map((cell,n)=>{
            const flip=n?random()<.5:mirror;
            const size=wide?1.44:1;
            const door=wide?at(cell.x+(flip?-2:2),cell.y+2):at(cell.x+(flip?-2:1)+(cell.y&1),cell.y+1);
            const centre=pos(cell),entry=pos(door);
            const inside=p=>Math.abs(pos(p).x-centre.x)/142+Math.abs(pos(p).y-centre.y)/78<.78*size;
            return {cell,flip,size,door,centre,entry,inside,cab:at(cell.x,cell.y-1),art:n===2&&zone==='zem'?[26,27]:building};
        });
        const inner=p=>houses.some(h=>h.inside(p));
        const blocked=new Set(),props=[],walls=new Set(),obscured=new Set();
        const block=(x,y)=>blocked.add(id(at(x,y)));
        const solid=p=>blocked.has(id(p));
        function prop(i,x,y,s=1,dx=0,dy=0) {
            const p=pos(at(x,y));
            props.push({i,x:p.x+dx,y:p.y+dy,s,cell:at(x,y)});
            if(valid(at(x,y))&&i!==11){
                block(x,y);
                if(typeof i==='string'||[0,1,2,4,12,16,19,20,26].includes(i))obscured.add(id(at(x,y)));
            }
        }
        for(const h of houses)for(const p of all){
            if(!h.inside(p)&&near(p).some(h.inside)&&!eq(p,h.door))walls.add(id(p));
        }
        // Na hlavních cestách musí zůstat dost místa pro obejití hlídky.
        const lane=area?PPDvur.lane:p=>Math.abs(p.y-18-Math.round(Math.sin(p.x*.27)*3))<=1||
            Math.abs(p.x-14-Math.round(Math.sin(p.y*.25)*3))<=1||
            Math.abs(p.y-48+Math.round(Math.sin(p.x*.23)*3))<=1||
            Math.abs(p.x-31+Math.round(Math.sin(p.y*.18)*3))<=1;
        const reserved=p=>inner(p)||wide&&houses.some(h=>dist(p,h.cell)<=3)||houses.some(h=>dist(p,h.door)<=1)||gates.some(g=>dist(p,g)<=1)||
             dist(p,home)<=2||lane(p)||Math.abs(7-p.x)<=1&&p.y>4&&p.y<16;
        const entryArea=p=>p.x<14&&p.y<23;
        function populate(){
            props.length=0;blocked.clear();obscured.clear();
            walls.forEach(i=>{blocked.add(i);obscured.add(i);});
            if(area){
                PPDvur.arrange({loc,zone,revision,at,all,valid,block,solid,prop,props,random,pick,dist,houses,gates,home,reserved});
                return;
            }
            if(first){
                for(const [x,y] of [[8,14],[9,14],[9,16],[10,16],[4,18],[4,19],[5,20],[8,6],[9,6],[11,7]])block(x,y);
                prop(7,9,15,.98,-10);prop(6,8,14,.91);prop(6,3,13);prop(6,10,5);
                prop(11,6,14,.74);prop(11,10,12,.76);
                prop('tower',4,19,1);prop('storage',9,6,.86);prop('firepit',10,20,.78);
                for(const p of [[5,15],[8,18],[11,16],[10,7],[7,7],[6,4],[12,2],[2,5],[6,21],[4,14],[3,12],[11,11],[9,19],[4,3],[2,16],[12,15]])if(!wide||!reserved(at(...p)))prop(5,...p);
                for(const p of [[1,5],[5,5],[10,2],[10,9],[3,16],[12,13],[11,18],[5,21],[1,19],[2,8],[6,7],[12,6],[2,13]])if(!wide||!reserved(at(...p)))prop(3,...p);
                for(const [x,y,i] of [[3,4,0],[4,6,4],[3,7,2],[11,3,1],[12,9,0],[2,15,1],[3,20,0],[5,22,4],[10,22,0],[11,15,4],[9,21,2],[12,19,1],[12,18,0],[12,16,2],[2,11,1],[7,3,3],[3,1,1],[10,18,2]])if(!wide||!reserved(at(x,y)))prop(i,x,y);
            }
            const city=['mesto','pevnost','tovarna','laborator','pustina'].includes(zone);
            for(let y=-6;y<rows+8;y++)for(let x=-5;x<cols+5;x++){
                if(x>=1&&x<cols-1&&y>=0&&y<rows)continue;
                if(valid(at(x,y)))block(x,y);
                if(zone==='pristav'&&random()<.70)continue;
                if(revision>=2&&random()>.32)continue;
                if(random()<.62&&(!city||(x+y)%3!==0))prop(pick(border),x,y,.75+random()*.48,random()*36-18,random()*24-12);
            }
            for(const g of gates)prop(11,g.x-1,g.y,.97);
            const key=loc.id==='old_mill'||loc.id==='windmill_ruins'?'windmill_power':
                /gas_station|motel|shop/.test(loc.id)?'trade_caravan_hub':
                /tower|radio|radar|observatory/.test(loc.id)?'comms':null;
            const landmark=({zem:4,pole:4,snih:12,mesto:7,tovarna:17,pevnost:16,dul:31,pristav:19,
                sopka:22,mocal:20,hrbitov:18,laborator:21,pustina:15})[zone];
            const pins=[[4,19],[11,6],[19,4],[32,19],[23,14],[7,28],[29,32],[17,39],[35,43],[21,52]];
            for(const [i,[x,y]] of pins.entries()){
                if(first&&i<2)continue;
                const p=at(x,y),a=[p,...near(p)].find(q=>!solid(q)&&!inner(q)&&!houses.some(h=>dist(q,h.door)<=1)&&
                    (!wide||!reserved(q)&&houses.every(h=>dist(q,h.cell)>=6)&&props.every(o=>typeof o.i!=='string'||dist(o.cell,q)>=6)));
                if(!a)continue;
                prop(i===0&&key?key:i%3===2?landmark:landmarks[i%2],a.x,a.y,1);
            }
            for(const p of all){
                if((first&&entryArea(p))||solid(p)||reserved(p))continue;
                const dense=Math.sin(p.x*.46+p.y*.23)+Math.sin(p.y*.55-p.x*.21)>0;
                if(random()>(wide?(dense?.182:.084):(dense?.29:.13))||near(p).filter(solid).length>=3)continue;
                const i=pick(small);
                if(revision>=2){
                    const gap=[6,17,20,21,7].includes(i)?(wide?8:6):2;
                    if(wide&&[0,1,2,4,6,7,12,16,17,19,20,21].includes(i)&&
                        (near(p).some(solid)||props.some(o=>typeof o.i==='string'&&dist(o.cell,p)<3)))continue;
                    if(props.some(o=>o.i===i&&dist(o.cell,p)<gap))continue;
                    if(i===21&&(props.filter(o=>o.i===21).length>=4||!near(p).some(lane)))continue;
                }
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
        // V revizi 5 má objekt jeden identifikátor a může současně zabírat několik polí.
        // Před rozmístěním lidí a kořisti vyřadíme z cest i krajní části podvozků.
        const occupied=new Map();
        function volumes(){
            occupied.clear();
            for(const p of props){
                PPTeren.prepare(p);
                if(revision<5||!valid(p.cell)||!PPTeren.shape(p)||inner(p.cell)||walls.has(id(p.cell)))continue;
                if(first&&((p.i===7&&p.cell.x===9&&p.cell.y===15)||
                    (p.i==='tower'&&p.cell.x===4&&p.cell.y===19)||(p.i==='storage'&&p.cell.x===9&&p.cell.y===6)))continue;
                for(const q of near(p.cell)){
                    if(solid(q)||inner(q)||eq(q,home)||houses.some(h=>eq(q,h.door))||
                        gates.some(g=>dist(g,q)<=1)||!PPTeren.occupies(p,pos(q)))continue;
                    const key=id(q);
                    blocked.add(key);occupied.set(key,p);
                    if(p.i!==7||PPTeren.vehicle(p)?.row===1)obscured.add(key);
                    (p.extra??=[]).push(q);
                }
            }
        }
        let reachable;
        for(let attempt=0;attempt<24;attempt++){
            populate();volumes();reachable=connected();
            if([...gates,...houses.flatMap(h=>[h.door,h.cab,h.cell])].every(p=>reachable.has(id(p)))&&reachable.size>1450)break;
        }
        for(const p of all)if(!reachable.has(id(p)))blocked.add(id(p));
        const free=all.filter(p=>!solid(p)&&!inner(p)&&houses.every(h=>dist(p,h.door)>1)&&gates.every(g=>dist(p,g)>1));
        const used=new Set(),allowedCells=new Set(free.map(id));
        const allowed=p=>valid(p)&&allowedCells.has(id(p))&&!used.has(id(p))&&dist(p,home)>=4&&
            (!(area||wide)||houses.every(h=>{
                const q=pos(p);
                return Math.abs(q.x-h.centre.x)>160*h.size||q.y<h.centre.y-195*h.size||q.y>h.centre.y+54*h.size;
            }));
        const loops=free.map(p=>[p,at(p.x+1,p.y),at(p.x+1,p.y+1),at(p.x,p.y+1)]);
        const closest=(list,point,get=a=>a)=>list.reduce((best,p)=>!best||dist(get(p),point)<dist(get(best),point)?p:best,null);
        const patrols=[];
        // Počítej celý okruh, aby se i lidé na protějších koncích tras míjeli s odstupem.
        const spaced=(p,gap)=>allowed(p)&&patrols.every(row=>row.every(q=>dist(p,q)>=gap));
        const routes=[[mirror?4:9,10],[gate.x,4],[26,14],[10,34],[27,42],[19,28],[32,50],[29,13]];
        for(const [i,[x,y]] of routes.entries()){
            const point=at(x,y);
            let cycle=first&&i===0?[[9,10],[10,10],[10,11],[9,11]].map(a=>at(...a)):
                first&&i===1?[[7,4],[7,5],[8,5],[8,4]].map(a=>at(...a)):
                closest(loops.filter(loop=>loop.every(wide?p=>spaced(p,7):allowed)),point,l=>l[0]);
            if(!cycle&&wide)cycle=closest(loops.filter(loop=>loop.every(p=>spaced(p,5))),point,l=>l[0]);
            if(!cycle){
                const p=closest(free.filter(allowed),point);
                cycle=[p,near(p).find(allowed)||p];
            }
            cycle.forEach(p=>used.add(id(p)));patrols.push(cycle);
        }
        const lootCells=[];
        for(const point of [area?at(7,21):at(7,19),houses[0].cab,houses[1].cab,houses[2].cab,houses[3].cab,houses[4].cab,
            at(33,28),at(17,49),at(17,11),at(4,27)]){
            const p=inner(point)?point:closest(free.filter(a=>!used.has(id(a))&&dist(a,home)>=2&&(!area||!lane(a))),point);
            used.add(id(p));lootCells.push(p);
        }
        window.PPPopel?.dress(props,zone,first,random,area,revision>=3&&!area?p=>near(p).some(lane):null);
        // Hromady pneumatik u příjezdu jsou přenosný kryt. Požár vznikne až po zásahu.
        if(wide&&yard)for(const p of props)if(p.sprite===5&&dist(home,p.cell)<9)delete p.fire;
        for(const p of props)if(p.i===32||p.sprite>=6){
            const r=Math.round(p.y/30);
            obscured.add(id(at(Math.round((p.x-32*(r&1))/64),r)));
        }
        const {paths:passages,outside}=PPHranice.create({gates,pos,at,id,solid,area,props,lootCells,patrols,cols,rows});
        const thresholds=passages.flatMap(e=>[e.gate,e.last]);
        // Seznam překážek vzniká až po ověření cest a výběru kulis. V uložené hře stačí
        // číslo pole, stupeň poškození a místa dopadů. Neuchováváme další kopii mapy.
        const damage={objects:{},marks:[],fires:{},out:{},lit:{},moved:{},trosky:[]},objects=[],pits=new Map();
        let physics=null,terrainDirty=false,geometryDirty=false;
        const worldPoint=p=>{const a=pos(p);return PPFyzika.worldPos(a.x,a.y);};
        const relief=()=>damage.marks.map(m=>({...pos(m),level:m.level}));
        function dynamics(){
            if(!physics&&window.PPFyzika?.available()){
                physics=PPFyzika.create(damage.trosky,{pits:relief()});
                terrainDirty=false;geometryDirty=true;
            }
            return physics;
        }
        const loose=q=>physics?.near(...worldPoint(q),1.04).length>0;
        const pit=p=>pits.get(id(p));
        const surface=p=>pit(p)?{type:'crater',name:'Kráter',defenseBonus:.2,desc:'Obrana +20 %'}:{type:'empty'};
        function changeGround(cs,p,level){
            const old=pit(p);
            if(level){
                const m=old||at(p.x,p.y);
                m.level=clamp(level,1,3);
                if(!old){damage.marks.push(m);pits.set(id(m),m);}
            }else if(old){
                pits.delete(id(old));damage.marks.splice(damage.marks.indexOf(old),1);
            }
            if(cs.terrain?.[p.y]?.[p.x]&&!solid(p)&&!cs.les.away?.some(a=>eq(p,a.cell)))cs.terrain[p.y][p.x]=surface(p);
            terrainDirty=true;
            session(cs.les).radar=null;
        }
        for(const p of props){
            const q=p.cell;
            if(!valid(q)||walls.has(id(q))||inner(q)||atGate(q))continue;
            // Původní uložené boje mají na hranici pevnou kulisu.
            if(revision<4&&(q.x<1||q.y<1||q.x>=cols-1||q.y>=rows-1||[13,14,15,18,22].includes(p.i)))continue;
            p.key='p'+id(q)+'i'+p.i;
            objects.push({...q,i:p.i,p,key:p.key,origin:id(q)});
        }
        if(revision>=4)PPDomy.attach(houses,zone,all.filter(q=>walls.has(id(q))),pos,objects);
        // Na první mapě mají vrak, věž a sklad větší půdorys než jedno pole.
        function footprint(o){
            if(o.p.extra)return [o,...o.p.extra];
            if(first&&o.i===7&&o.x===9&&o.y===15)return [o,at(9,14),at(9,16),at(10,16)];
            if(first&&o.i==='tower'&&o.x===4&&o.y===19)return [o,at(4,18),at(5,20)];
            if(first&&o.i==='storage'&&o.x===9&&o.y===6)return [o,at(8,6),at(11,7)];
            return [o];
        }
        // Při přesunu zůstává klíč předmětu odvozený od původní pozice.
        const mobile=o=>o&&!o.gone&&(o.i===35||o.i===31&&o.p.sprite==null);
        const initial=new Set(objects.map(id));
        function relocate(o,q,animate){
            const old=id(o);
            blocked.delete(old);obscured.delete(old);
            if(animate)o.p.slide={t:performance.now(),from:pos(o)};
            Object.assign(o,at(q.x,q.y));
            Object.assign(o.p,pos(q),{cell:at(q.x,q.y)});
            blocked.add(id(q));
            damage.moved[o.key]=o.p.cell;
            if(physics){
                physics.forget(o.key);geometryDirty=true;
                physics.impulse(...worldPoint(q),1.57,2.4);
            }
        }
        function destination(E,o){
            if(!mobile(o)||dist(o,E.ve2.hero)!==1)return;
            const a=pos(E.ve2.hero),b=pos(o);
            const q=near(o).find(p=>pos(p).x===2*b.x-a.x&&pos(p).y===2*b.y-a.y);
            if(!q||solid(q)||(!reachable.has(id(q))&&id(q)!==o.origin)||inner(q)||pit(q)||eq(home,q)||(initial.has(id(q))&&id(q)!==o.origin)||
                thresholds.some(g=>dist(g,q)<=1)||houses.some(h=>dist(h.door,q)<=1)||
                E.enemies.some(e=>e.alive&&(eq(e.cell,q)||e.move&&eq(e.move.from,q)))||patrols.some(c=>c.some(p=>eq(p,q)))||
                E.lootItems.some(a=>!a.collected&&eq(a.cell,q))||props.some(p=>p!==o.p&&eq(p.cell,q)))return;
            // Původní místo musí být po přesunu přístupné a žádná dříve dostupná část se neodřízne.
            blocked.delete(id(o));
            const total=connected().size;
            blocked.add(id(q));
            const after=connected();
            blocked.delete(id(q));blocked.add(id(o));
            return after.size===total-1&&after.has(id(o))?q:null;
        }
        function remove(cs,o){
            o.gone=o.p.gone=true;
            if(o.placed){damage.walls=damage.walls.filter(q=>!eq(q,o));props.splice(props.indexOf(o.p),1);}
            const view=PPKraj.view(cs);
            if(view){view.last=null;session(cs.les).radar=null;}
            for(const q of footprint(o)){
                if(q.x===0||q.x===cols-1||o.i===11||walls.has(id(q))||props.some(a=>!a.gone&&a.i!==11&&eq(a.cell,q)))continue;
                blocked.delete(id(q));obscured.delete(id(q));occupied.delete(id(q));
                if(cs?.terrain?.[q.y]?.[q.x]&&!cs.les.away?.some(a=>eq(q,a.cell)))cs.terrain[q.y][q.x]=surface(q);
            }
        }
        function freeWall(cs,o){
            walls.delete(id(o));
            remove(cs,o);
        }
        function reapply(cs){
            const saved=cs.les.damage;
            if(!saved)return;
            for(const o of objects){
                const q=saved.moved?.[o.key];
                if(mobile(o)&&q&&valid(q)&&!solid(q)&&!inner(q)&&!atGate(q))relocate(o,q,false);
            }
            PPDomy.restore(houses,saved.objects,damage.objects,o=>freeWall(cs,o));
            for(const o of objects){
                if(o.wall)continue;
                if(saved.taken===o.key){damage.taken=o.key;o.p.taken=true;}
                if(saved.out?.[o.key])damage.out[o.key]=true;
                if(saved.lit?.[o.key]&&o.i==='firepit'){damage.lit[o.key]=true;o.p.fire=.64;}
                const f=saved.fires?.[o.key];
                if(PPTeren.heat(f)>0)damage.fires[o.key]=f;
                const value=saved.objects?.[o.key];
                if(value===1)o.p.chipped=true;
                else if(value===2)remove(cs,o);
                else continue;
                damage.objects[o.key]=value;
            }
            for(const m of saved.marks||[])if(m&&valid(m)&&!solid(m)&&!atGate(m)&&!inner(m))changeGround(cs,m,m.level||1);
            if(Array.isArray(saved.dents))damage.dents=saved.dents.filter(m=>m&&valid(m)&&Number.isFinite(m.seed)).slice(-64);
            if(Array.isArray(saved.trosky)&&saved.trosky.length){
                damage.trosky=saved.trosky.slice(-64);dynamics();
            }
            for(const q of saved.walls||[])if(q&&valid(q))barrier(cs,q,true,true);
            cs.les.damage=damage;
        }
        function scenery(cs){
            cs.les.damage=damage;
            const boxes=(cs.ve2?cs.lootItems:cs.les.loot||[]).flatMap((box,n)=>box.collected?[]:[
                {...box.cell,box,i:19,key:'box'+(box.source??n)}
            ]);
            return {targets:objects,boxes,dist,clear,valid,
                nudge:p=>physics?.impulse(...worldPoint(p),1.35,1.43),
                wallAt:(G,p,u)=>PPDomy.pick(houses,G,p,u,clear,dist,true),point:p=>{
                const v=pos(p);return {x:v.x,y:v.y*1.84};
            },shake(p,radius){
                if(!valid(p))return;
                physics?.impulse(...worldPoint(p),2.7+radius*1.13,4.35);
            },scorch(p,radius=1){
                if(!valid(p)||solid(p)||atGate(p)||inner(p))return;
                const level=pit(p)?.level||0;
                changeGround(cs,p,Math.max(level+1,radius));
                if(!level)cs.log?.push('Vznikl kráter. Kdo v něm stojí, má o 20 % vyšší obranu.');
            },breakAt(o,blast,source){
                if(o.gone)return false;
                const sim=dynamics();
                geometryDirty=true;
                if(o.box){
                    if(o.box.collected)return false;
                    o.box.collected=o.box.destroyed=o.gone=true;
                    const entry=cs.les.trip?.boxes?.[o.box.source];
                    if(entry)entry.collected=entry.destroyed=true;
                    if(cs.ve2)cs.lootRemaining=Math.max(0,cs.lootRemaining-1);
                    session(cs.les).radar=null;
                    sim?.prop({...pos(o),i:19,s:.7},false,blast);
                    return true;
                }
                if(o.wall){
                    const h=houses[o.wall.house],m=h.model;
                    const intact=m.walls.filter(w=>w.level!==2),first=!m.gaps;
                    const breach=PPDomy.change(h,o.wall,blast?2:o.wall.level+1,damage.objects,q=>freeWall(cs,q));
                    if(sim){
                        for(const wall of intact){
                            if(wall!==o.wall&&wall.level!==2)continue;
                            sim.wall(h,wall.side,wall!==o.wall,first&&breach&&wall===o.wall,
                                !breach,source&&worldPoint(source));
                        }
                        if(m.drop)m.drop.physical=true;
                    }
                    if(breach){
                        const s=session(cs.les);
                        s.radar=null;s.roofs[o.wall.house]=0;
                        cs.log?.push(m.fallen?'Budova se zřítila. Sutinami se dá projít.':'Ve zdi vznikl průchod.');
                    }
                    return breach;
                }
                if(!blast&&PPSkody.thick(o.i)&&!o.p.chipped){
                    sim?.prop(o.p,true,false);
                    o.p.chipped=true;damage.objects[o.key]=1;return false;
                }
                sim?.prop(o.p,false,blast);
                damage.objects[o.key]=2;
                const f=blast||o.p.fire&&!damage.out[o.key]?PPTeren.ignite(o.p):null;
                if(f)damage.fires[o.key]=f;
                remove(cs,o);session(cs.les).radar=null;
                return true;
            }};
        }
        // Zátaras je součástí stejného pole jako ostatní kryty a vzniká až po
        // ověření, že zůstanou přístupné všechny ostatní volné buňky.
        function barrier(E,p,commit,restore=false){
            if(!valid(p)||solid(p)||inner(p)||pit(p)||!reachable.has(id(p))||eq(home,p)||
                !restore&&dist(p,E.ve2.hero)!==1||thresholds.some(q=>dist(p,q)<2)||houses.some(h=>dist(h.door,p)<2)||
                patrols.some(row=>row.some(q=>eq(p,q)))||lootCells.some(q=>eq(p,q))||
                E.enemies?.some(e=>e.alive&&(eq(p,e.cell)||e.move&&eq(p,e.move.from)))||
                !restore&&(PPKraj.view(E)?.r.boxes[id(p)]||E.lootItems.some(o=>eq(p,o.cell))||PPKraj.view(E)?.event&&eq(p,PPKraj.view(E).event.cell))||
                props.some(o=>eq(o.cell,p)))return false;
            if(!restore){
                const total=connected().size;
                blocked.add(id(p));const after=connected().size;blocked.delete(id(p));
                if(after!==total-1)return false;
            }
            if(!commit)return true;
            const key='b'+id(p);
            prop(19,p.x,p.y,.9);
            const item=props.at(-1);item.key=key;
            objects.push({x:p.x,y:p.y,i:19,p:item,key,origin:id(p),placed:true});
            (damage.walls??=[]).push(at(p.x,p.y));delete damage.objects[key];
            if(E.les)session(E.les).radar=null;
            return true;
        }
        const field={id,dist,valid,all,near,pos,eq,passages,houses,objects,solid,clear,inner,zone,damage,session,world,reapply,barrier,
            takeCar(o){damage.taken=o.key;o.p.taken=true;damage.objects[o.key]=2;remove(null,o);geometryDirty=true;},
            collapse(E){
                const h=houses.find(h=>h.model&&!h.model.gaps&&!h.model.fallen&&!PPKraj.view(E)?.r.shelters.includes(houses.indexOf(h))&&
                    dist(h.cell,E.ve2.hero)>3&&!E.enemies.some(e=>h.inside(e.cell)));
                if(!h)return;
                for(const side of [0,1]){
                    const o=h.model.parts.find(o=>!o.gone&&o.wall.side===side);
                    if(o)scenery(E).breakAt(o,true);
                }
                return h;
            }};
        function init(E) {
            const v=E.ve2;
            E.les={locationId:loc.id,revision,gates,damage};v.hero=home;v.facing=4;v.route=[];
            E.enemies.forEach((e,i)=>{e.cell=patrols[i][0];e.patrol=0;e.facing=facing(pos(e.cell),pos(home));});
            E.lootItems.forEach((o,i)=>{
                o.cell=lootCells[i];
                o.kind=inner(o.cell)?'Skříň':'Bedna';
                o.icon=inner(o.cell)?'🗄️':'📦';
            });
            new Set(props.filter(p=>typeof p.i==='string').map(p=>p.i)).forEach(load);
            if(E===window._explore3D){
                PPKraj.attach(E,field);
                const start=pos(E.ve2.hero),s=session(E.les);s.cx=start.x;s.cy=start.y-40;
                PPKraj.sight(E);
            }
            _cv2Img('nalez0');
        }
        let minds;
        function world(){
            return minds??=PPHlidky.create({id,dist,near,pos,facing,clear,solid,lane,inner,pit,objects,gates:thresholds,houses,home,damage},seed);
        }
        function sound(E,p,loud){
            world().signal(p,loud);
            session(E.les).next=0;
        }
        function progress(e,t){
            return e.move?clamp((t-e.move.t)/(e.move.duration||620),0,1):1;
        }
        function session(key) {
            if(!sessions.has(key))sessions.set(key,{cx:448,cy:425,z:1.19,auto:true,roofs:houses.map(()=>1),next:0});
            return sessions.get(key);
        }
        function aim(E,e) {
            _ensureWeaponProperties();
            const w=state.equipped?.weapon;
            if(!w?.ammoType||w.id==='chainsaw')return null;
            const a=E.ve2.hero,b=e.cell,n=dist(a,b),ammo=getAmmoCount(w.ammoType);
            const reach=PPLes.reach(w);
            let reason='';
            if(!e.alive||e.opened)reason='První výstřel už není dostupný';
            else if(ammo<1)reason='Chybí munice';
            else if(n>reach)reason='Mimo dosah';
            else if(!n||!clear(a,b))reason='Ve výhledu je překážka';
            return {reach,n,ammo,reason,weapon:w.name};
        }
        // Převod úsečky na nejbližší středy šestiúhelníků. Vysoké objekty a zdi brání výhledu.
        function clear(from,to){
            const a=pos(from),b=pos(to),n=dist(from,to);
            for(let i=1;i<n;i++){
                const p=mix(a,b,i/n),r=Math.round(p.y/30);
                let best,d=Infinity;
                for(let y=r-1;y<=r+1;y++){
                    const q=at(Math.round((p.x-32*(y&1))/64),y),c=pos(q);
                    const score=(c.x-p.x)**2+3.41333*(c.y-p.y)**2;
                    if(score<d){best=q;d=score;}
                }
                if(!valid(best)||obscured.has(id(best)))return false;
            }
            return true;
        }
        function freeMode(s,on){
            s.free=on;
            if(!on)s.ground=null;
            const b=s.freeButton;
            if(!b)return;
            const root=b.closest('#cv2');
            if(!root)return;
            root.classList.toggle('les-fighting',on);
            root.querySelector('h1').textContent=on?'BOJOVÝ MÓD':'PRŮZKUM';
            PPOkoli.weaponButton(b,on);
            const status=root.querySelector('.cv2-state strong');
            if(status)status.textContent=on?PPOkoli.ammoText():'';
        }
        function cancel(E,keep=false){
            if(!E?.les)return;
            const view=PPKraj.view(E);
            if(view?.quiet){view.quiet=null;ve2Hint('Přestal jsi čekat.');}
            const s=session(E.les);
            if(s.beforeAim){Object.assign(s,s.beforeAim);s.beforeAim=null;}
            freeMode(s,keep&&s.free);PPOkoli.discard(E);s.aim=null;s.blockedAim=false;s.waitFor=null;s.seek=null;s.work=null;
            const panel=document.getElementById('ve2choice');
            if(panel){panel.replaceChildren();panel.classList.remove('les-aim','ok-trip','les-work');}
            ve2Kick(240);
        }
        function choose(E,e){
            const s=session(E.les),v=E.ve2,o=document.getElementById('ve2choice');
            const check=aim(E,e);
            if(!check||!o)return go(E,e.cell,null,e);
            s.goal=s.loot=s.foe=null;v.route=[];
            if(s.walk){s.waitFor=e;return;}
            s.aim=e;s.blockedAim=!!check.reason;
            v.facing=facing(pos(v.hero),pos(e.cell),v.facing);
            o.classList.add('les-aim');
            const nearby=group(E,e).length;
            const down=s.free&&s.ground;
            const seek=check.reason&&check.ammo>0&&!e.opened&&e.alive;
            o.innerHTML='<div><b>'+_cv2Esc(e.name)+(nearby?'  +'+nearby:'')+'</b><span>'+check.n+' / '+check.reach+' polí</span></div>'+
                '<small>'+_cv2Esc(check.weapon)+' · Munice '+check.ammo+(check.reason?' · '+check.reason:' · 1 rána před prvním tahem')+'</small>'+
                '<div><button id="lesFire" '+(check.reason?'disabled':'')+'>Vystřelit</button>'+
                '<button id="lesApproach">'+(down?'Na zem':seek?'Na dosah':'Jít do boje')+'</button><button id="lesCancel">Zrušit</button></div>';
            // Z mapy lze vybrat i cíl za krajem obrazu. Oba konce záměrné čáry
            // se musí vejít nad volby, především při držení telefonu na šířku.
            if(s.G&&!check.reason){
                const {w,h,z}=s.G,a=pos(v.hero),b=pos(e.cell),room=Math.max(86,h-o.offsetHeight-12);
                const visible=p=>{
                    const t=s.G.center(p.x,p.y);
                    return t.x>35&&t.x<w-35&&t.y>78*z&&t.y<room-11;
                };
                if(!visible(v.hero)||!visible(e.cell)){
                    s.beforeAim={z:s.z,cx:s.cx,cy:s.cy,auto:s.auto};
                    const fit=Math.min(z,(w-54)/(Math.abs(a.x-b.x)+1),room/(Math.abs(a.y-b.y)+104));
                    s.z=clamp(s.z*fit/z,.42,1.85);
                    s.auto=false;s.cx=(a.x+b.x)/2;s.cy=(a.y+b.y)/2-36+(h-room)/(2*Math.max(fit,.42));
                }
            }
            o.querySelector('#lesCancel').onclick=()=>{cancel(E,true);ve2Hint('Vyber další cíl');};
            o.querySelector('#lesApproach').onclick=()=>{
                if(s.aim!==e||window._explore3D!==E||v.busy||!E.running||E.inCombat)return;
                if(down){
                    cancel(E,true);
                    return PPOkoli.explore(E,s,PPOkoli.floor(down));
                }
                cancel(E);
                if(!seek)return go(E,e.cell,null,e);
                // Zastavit na prvním volném místě s výhledem, bez spuštění boje či výstřelu.
                const route=path(v.hero,e.cell,p=>solid(p)||E.enemies.some(a=>a.alive&&dist(a.cell,p)<=2),0,
                    p=>dist(p,e.cell)<=check.reach&&clear(p,e.cell));
                if(!route?.length){ve2Hint('Bezpečná cesta není volná • zkus jiný směr');return;}
                s.auto=true;s.seek=e;s.goal=route.at(-1);v.route=route;
                ve2Hint('Na dosah • '+e.name);step(E,s,performance.now());ve2Kick();
            };
            o.querySelector('#lesFire').onclick=()=>{
                if(s.aim!==e||window._explore3D!==E||v.busy||!E.running||E.inCombat||window.combatState)return;
                const current=aim(E,e);
                if(!current||current.reason){cancel(E);ve2Hint(current?.reason||'Změna výbavy');return;}
                cancel(E);v.busy=true;
                const a=pos(v.hero),b=pos(e.cell),G=view(s,s.G.w,s.G.h);
                s.auto=false;s.cx=(a.x+b.x)/2;s.cy=(a.y+b.y)/2-36;
                const fit=Math.min((G.w-58)/(Math.abs(a.x-b.x)||1),(G.h-120)/(Math.abs(a.y-b.y)||1));
                s.z=clamp(s.z*Math.min(1,fit/G.z),.49,1.5);
                s.shot={t:performance.now(),a,b};
                ve2Hint('První výstřel • '+e.name);ve2Kick(650);
                setTimeout(()=>{
                    s.shot=null;v.busy=false;s.auto=true;
                    if(window._explore3D!==E||!E.running||E.inCombat||window.combatState||state.char.hp<=0)return;
                    const check=aim(E,e);
                    if(!check||check.reason){ve2Hint(check?.reason||'Změna výbavy');ve2Kick();return;}
                    E.inCombat=true;E.running=false;
                    start3DCombat(e,{opening:true});
                },570);
            };
            ve2Hint('');ve2Kick(220);
        }
        function shootFX(g,s,t,hero){
            const target=s.aim?pos(s.aim.cell):s.shot?.b;
            if(!target)return;
            const b=at(target.x,target.y-28);
            const a=mix(at(hero.x,hero.y-48),b,Math.min(.4,25/Math.max(1,Math.hypot(b.x-hero.x,b.y-hero.y+48))));
            g.save();
            if(s.aim?.prop){
                if(s.aim.work){
                    g.strokeStyle='#ffcb73';g.lineWidth=1.8;
                    g.beginPath();g.ellipse(target.x,target.y,35,17,0,0,Math.PI*2);g.stroke();
                }
                g.restore();return;
            }
            if(s.aim){
                g.lineWidth=1.6;g.strokeStyle=s.blockedAim?'#dca585':'#ffce78';g.setLineDash([6,5]);g.lineDashOffset=-t*.018;
                g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.setLineDash([]);
                dot(g,b.x,b.y,26,26,null,'#ffb25f',2);
            }else{
                const k=clamp((t-s.shot.t-80)/270,0,1);
                const p=mix(a,b,k),q=mix(a,b,Math.max(k-.32,0));
                if(k<1){
                    g.lineCap='round';g.lineWidth=3.5;g.strokeStyle='#ffe2a0';
                    g.shadowBlur=12;g.shadowColor='#ff8120';
                    g.beginPath();g.moveTo(q.x,q.y);g.lineTo(p.x,p.y);g.stroke();
                    dot(g,p.x,p.y,5,5,'#fff7dd');
                }
                if(k===1||k<.27){
                    const c=k<.27?a:b;
                    for(let i=0;i<8;i++){
                        const angle=i*2.37,l=(i%3+1)*6;
                        dot(g,c.x+Math.sin(angle)*l,c.y+Math.cos(angle)*l,2,2,'#ffcd70');
                    }
                    dot(g,c.x,c.y,10,9,'#ffbf637a');
                }
            }
            g.restore();
        }
        const tracks=[
            Array.from({length:cols},(_,x)=>pos(at(x,18+Math.round(Math.sin(x*.27)*3)))),
            Array.from({length:cols},(_,x)=>pos(at(x,48-Math.round(Math.sin(x*.23)*3)))),
            Array.from({length:rows},(_,y)=>pos(at(14+Math.round(Math.sin(y*.25)*3),y))),
            Array.from({length:rows},(_,y)=>pos(at(31-Math.round(Math.sin(y*.18)*3),y)))
        ];
        function route(E,goal,loot,foe) {
            return path(session(E.les).walk?.to||E.ve2.hero,goal,p=>solid(p)||E.enemies.some(e=>e.alive&&(eq(p,e.cell)||e.move&&eq(p,e.move.from))),foe||loot?1:0);
        }
        function go(E,goal,loot,foe,passage=null,direct=false) {
            const s=session(E.les),v=E.ve2;
            if(!E.running||v.busy||E.inCombat||E._diceBusy)return;
            s.menuAfterStep=false;
            const live=PPKraj.view(E);
            if(live?.goal&&(!eq(live.goal.cell,goal)||passage))live.goal=null;
            const steps=route(E,goal,loot,foe);
            if(!steps){ve2Hint('Tudy to nejde • vyber volné místo');return;}
            s.ping={...pos(steps.at(-1)||goal),t:performance.now()};
            s.passage=passage;s.direct=direct;
            s.auto=true;s.goal=goal;s.loot=loot;s.foe=foe;v.route=steps;
            ve2Hint(foe?'Blížíš se • '+foe.name:loot?'Prohledat • '+loot.kind:passage?direct?'Odcházíš • klepnutím změníš směr':'Jdeš k okraji mapy':'Klepnutím změníš směr');
            if(!s.walk&&foe&&dist(v.hero,foe.cell)<=2&&steps.length<=1){
                v.route=[];s.goal=s.foe=s.loot=null; E.inCombat=true;E.running=false;
                return start3DCombat(foe);
            }
            if(!s.walk)step(E,s,performance.now());
            ve2Kick();
        }
        // Dlouhé podržení je oddělené od běžného klepnutí a potvrzení zásahu.
        function work(E,s,q){
            const v=E.ve2,panel=document.getElementById('ve2choice');
            const free=()=>window._explore3D===E&&E.running&&!v.busy&&!E._diceBusy&&!s.walk&&!E.inCombat&&
                !window.combatState&&!document.getElementById('ve2over')?.dataset.k;
            if(!panel||!free())return false;
            q=occupied.get(id(q))?.cell||q;
            const site=objects.filter(o=>!o.wall&&eq(o,q));
            const burning=o=>o.gone?PPTeren.heat(damage.fires[o.key])>0:o.p.fire&&!damage.out[o.key];
            const o=site.find(burning)||site.find(a=>!a.gone),hole=pit(q);
            const debris=!hole&&!o&&loose(q);
            if(!o&&!hole&&!debris)return false;
            cancel(E);
            const far=(o?footprint(o).every(cell=>dist(v.hero,cell)>1):dist(v.hero,q)>1),hot=o&&burning(o),risky=o&&!o.gone&&PPSkody.volatile(o);
            const water=()=>state.inv.find(a=>a.id==='water'&&(a.count??1)>0);
            const name=hole?'Kráter':debris?'Volné trosky':PPSkody.name(o);
            const desc=debris?'Můžeš projít, rozhrnout trosky do stran nebo je úplně odstranit.':hole?'V jámě jdeš pomaleji. V boji máš o 20 % vyšší obranu. Zasypáním o kryt přijdeš.':
                risky?'Výbušný obsah. Tuhle překážku nelze rozebrat ručně.':
                o.i==='firepit'?'Rozsvítíš okolí ohniště.':o.p.chipped?'Dokonči rozebrání a uvolníš cestu.':
                PPSkody.remaining(o)>1?'Rozebrání má dvě fáze. První poškodí kryt, druhá uvolní cestu.':'Odstraníš překážku a uvolníš cestu.';
            const push=!far&&!hot&&mobile(o);
            const info=hot?'Hoří tu. Hašením spotřebuješ jednu láhev vody.':push?
                'Odsuneš kryt o pole od sebe, nebo ho rozebereš. Pokud není místo, zkus jinou stranu.':desc;
            const aim=s.aim={cell:q,prop:o||hole||q,work:true};
            s.blockedAim=true;s.goal=s.loot=s.foe=null;v.route=[];
            panel.classList.add('les-aim','ok-trip','les-work');
            panel.innerHTML='<div class="ok-data"><div><b>'+_cv2Esc(name)+'</b><span>'+(far?'Mimo dosah':'Na dosah')+
                '</span></div><small>'+info+'</small></div><div class="ok-actions"></div>';
            function button(title,fn,disabled=false){
                const b=document.createElement('button');
                b.type='button';b.textContent=title;b.disabled=disabled;
                b.onclick=()=>{
                    if(!free()||s.aim!==aim||(!far&&(o?footprint(o):[q]).every(cell=>dist(v.hero,cell)>1)))return;
                    cancel(E);fn();ve2Kick(350);
                };
                panel.lastChild.appendChild(b);
            }
            const fieldView=PPKraj.view(E);
            if(!far&&!hot&&fieldView&&o&&PPTabor.type(o))button(PPTabor.type(o)==='Kufr auta'?'Kufr / auto':'Prohledat',()=>PPTabor.object(fieldView,o));
            if(push)button('Odsunout',()=>{
                const to=destination(E,o);
                if(!to)return ve2Hint('Tudy to nejde • zkus jinou stranu');
                relocate(o,to,true);sound(E,to);s.radar=null;ve2Hint('Kryt odsunutý • původní pole je volné');
            },!destination(E,o));
            if(far&&(hot||!risky))button('Přijít blíž',()=>{
                const approaches=o?footprint(o):[q];
                const steps=approaches.map(cell=>path(v.hero,cell,p=>solid(p)||E.enemies.some(e=>e.alive&&dist(e.cell,p)<=2),1))
                    .filter(Boolean).sort((a,b)=>a.length-b.length)[0];
                if(!steps?.length){ve2Hint('Bezpečná cesta není volná');return;}
                s.auto=true;s.work=q;s.goal=q;v.route=steps;step(E,s,performance.now());
                ve2Hint('Jdeš blíž • klepnutím změníš směr');
            });
            else if(hot)button(water()?'Uhasit · 1 láhev':'Chybí voda',()=>{
                if(!burning(o))return ve2Hint('Už dohořelo');
                const item=water();
                if(!item||!removeItemFromInventory(item))return ve2Hint('Chybí láhev vody');
                damage.out[o.key]=true;delete damage.fires[o.key];delete damage.lit[o.key];
                ve2Hint('Uhašeno • spotřeba 1 láhev vody');
                window.PPHlasy?.remark(E,'fire');
            },!water());
            else if(debris){
                button('Rozhrnout',()=>{
                    physics.impulse(...worldPoint(q),2.1,3.8);
                    ve2Hint('Volné kusy se rozletěly do stran');
                });
                button('Odklidit',()=>{
                    physics.clear(...worldPoint(q),1.04);
                    ve2Hint('Volné trosky odklizeny');
                    window.PPHlasy?.remark(E,'rubble');
                });
            }
            else if(hole)button('Zasypat',()=>{
                changeGround(E,q,0);ve2Hint('Jáma zasypaná • tudy zase projdeš běžným tempem');
            });
            else if(o.i==='firepit')button('Rozdělat oheň',()=>{
                delete damage.out[o.key];damage.lit[o.key]=true;o.p.fire=.64;ve2Hint('Oheň osvětluje okolí');
            });
            else if(!risky)button(o.p.chipped?'Dokončit':'Rozebrat',()=>{
                if(o.gone)return;
                sound(E,q);
                if(scenery(E).breakAt(o,false))ve2Hint('Překážka odstraněna');
                else work(E,s,q);
            });
            button('Zavřít',()=>ve2Hint('Klepni, kam jít • podrž objekt nebo jámu'));
            ve2Hint('');ve2Kick();return true;
        }
        function interact(E,p,screen){
            if(!E.running||E.ve2.busy||E.inCombat||E._diceBusy||window.combatState)return;
            const free=session(E.les).free;
            cancel(E,true);
            const loot=E.lootItems.find(o=>!o.collected&&eq(p,o.cell)&&PPKraj.visible(E,o.cell));
            const foe=E.enemies.find(e=>e.alive&&eq(p,e.cell)&&PPKraj.visible(E,e.cell));
            if(free&&screen){
                const s=session(E.les);
                if(!PPOkoli.canShoot(state.equipped?.weapon))return ve2Hint('Vyber ve výbavě zbraň na dálku');
                const G=s.G,ground=G.hit(screen.x,screen.y);
                s.ground=ground;
                if(foe)return choose(E,foe);
                const target=loot?scenery(E).boxes.find(a=>a.box===loot):PPOkoli.pick(E,G,screen.x,screen.y,true);
                const o=target||PPOkoli.floor(ground);
                if(!o||!PPOkoli.explore(E,s,o,ground))ve2Hint('Vyber cíl uvnitř mapy');
                return;
            }
            const x=PPKraj.view(E),s0=session(E.les);
            if(x&&!s0.walk&&!free&&screen){
                const a=x.event;
                if(a&&!a.done&&eq(a.cell,p)&&PPKraj.visible(E,p)){
                    if(dist(p,E.ve2.hero)<=1)return PPTabor.event(x);
                    x.goal=a;return go(E,p);
                }
                if(eq(p,E.ve2.hero)&&!loot)return PPTabor.open(E);
            }
            const flagged=screen&&PPOkoli.hazardAt(E,session(E.les).G,screen.x,screen.y);
            if(flagged&&PPOkoli.explore(E,session(E.les),flagged))return;
            if(foe)return choose(E,foe);
            if(!loot&&screen&&!inner(p)&&!houses.some(h=>eq(p,h.door))&&state.equipped?.weapon?.ammoType){
                const s=session(E.les),o=p.wall?p:PPOkoli.pick(E,s.G,screen.x,screen.y);
                if(o&&PPOkoli.explore(E,s,o))return;
            }
            go(E,p,loot);
        }
        // Bod na společné hraně je bezpečný jen tehdy, když jsou obě pole volná.
        function stepEnd(E,from,start,dest,next){
            const end=pos(dest),base=pos(from);
            if(next&&Math.abs(from.y-next.y)===2&&pos(next).x===base.x){
                const side=at(dest.x+Math.sign(base.x-end.x),dest.y);
                if(valid(side)&&!solid(side)&&!E.enemies.some(e=>e.alive&&
                    (dist(dest,e.cell)<=2||eq(side,e.cell))))end.x=start.x;
            }
            return end;
        }
        // Délku počítáme na zemi, před izometrickým zkrácením.
        const span=(a,b)=>Math.hypot(b.x-a.x,(b.y-a.y)/PPTeren.depth)/65;
        function step(E,s,t,prior) {
            const v=E.ve2;
            if(s.menuAfterStep){
                s.menuAfterStep=false;
                return PPTabor.open(E);
            }
            if(!s.goal)return;
            const dest=v.route.shift();
            if(dest){
                const start=prior?.end||pos(v.hero),next=v.route[0];
                const was=prior?.velocity?facing(at(0,0),prior.velocity,v.facing):v.facing;
                const end=stepEnd(E,v.hero,start,dest,next);
                const length=span(start,end),pace=stepDuration*PPKraj.speed(E);
                const duration=pace*(pit(dest)?1.35:1)*clamp(length,.79,1.14);
                const delta=at(end.x-start.x,end.y-start.y);
                // Společná tečna sousedních úseků zaoblí zatáčku uvnitř polí.
                // Pozice na hranici kroku zůstává přesná i při změně cíle za chůze.
                const enter=prior?.velocity&&prior.next&&eq(prior.next,dest)?
                    at(prior.velocity.x*duration,prior.velocity.y*duration):delta;
                let velocity=null,leave=delta;
                if(next){
                    const after=stepEnd(E,dest,end,next,v.route[1]);
                    const time=duration+pace*(pit(next)?1.35:1)*clamp(span(end,after),.79,1.14);
                    velocity=at((after.x-start.x)/time,(after.y-start.y)/time);
                    leave=at(velocity.x*duration,velocity.y*duration);
                }
                v.facing=facing(start,end,was);
                s.walk={from:v.hero,to:dest,start,end,t,was,length,launch:!prior,duration,next,velocity,enter,leave,delta};
                return;
            }
            const loot=s.loot,goal=s.goal,passage=s.passage;
            s.passage=null;
            s.goal=s.loot=s.foe=null;
            const x=PPKraj.view(E);
            if(x?.goal){
                const a=x.goal;x.goal=null;
                if(a===x.event&&!a.done&&eq(a.cell,v.hero)&&!passage)return PPTabor.event(x);
            }
            if(s.seek){
                const target=s.seek;s.seek=null;
                if(target.alive)return choose(E,target);
            }
            if(loot&&!loot.collected&&dist(loot.cell,v.hero)<=1) {
                v.facing=facing(pos(v.hero),pos(loot.cell),v.facing);
                ve2OpenChest(E,loot).then(result=>{
                    if(window._explore3D!==E)return;
                    const failed={broken:'Obsah se rozbil',blast:'Truhla vybuchla',jam:'Zámek se zasekl',key:'Klíč se nenašel'};
                    ve2Hint(failed[result]||(loot.collected?'Prohledáno • '+loot.kind:'Zámek zůstal zavřený'));
                });
            } else if(passage&&eq(v.hero,goal)&&!s.work){
                if(s.direct&&eq(passage.last,v.hero))cross(E,s,passage,t);
                else if(eq(passage.gate,v.hero)){s.waiting=passage;ve2AskExit(E);}
            }
            else if(s.work){const cell=s.work;s.work=null;work(E,s,cell);}
            else {
                const n=x?PPTabor.here(x):-1;
                if(n>=0&&!houses[n].model?.fallen){
                    ve2Hint(PPKraj.hostiles(E)?'Klepni na postavu • počkat v domě':'Klepni na postavu • patro, sklep a odpočinek');return;
                }
                const hole=pit(v.hero);
                const edge=passages.some(e=>dist(v.hero,e.gate)<=2||dist(v.hero,e.last)<=2);
                ve2Hint(hole?'Kráter • v boji máš o 20 % vyšší obranu':edge?'Klepni na zelené šipky a odejdeš z mapy':'Podrž objekt • dvěma prsty přibliž');
                const box=E.lootItems.find(o=>!o.collected&&dist(o.cell,v.hero)<=2&&
                    (o.kind!=='Skříň'||s.roofs[houses.findIndex(h=>h.inside(o.cell))]<=.5));
                const topic=hole?'pit':box?.locked?'lock':box?.kind==='Skříň'?'cabinet':!E.lootRemaining?'last':null;
                if(topic)window.PPHlasy?.remark(E,topic);
            }
        }
        function update(E,s,t) {
            const v=E.ve2;
            if(s.walk?.outside){
                if(t>=s.walk.t+s.walk.duration&&E===window._explore3D&&E.running&&!E.inCombat&&!E.exitReached){
                    s.walk=null;E.exitReached=true;
                    clearTimeout(s.timer);s.timer=null;
                    exit3DExploration(true);
                }
                return;
            }
            if(!E.running||v.busy||E.inCombat||E._diceBusy||document.getElementById('ve2over')?.dataset.k)return;
            if(s.walk&&t-s.walk.t>=s.walk.duration){
                const w=s.walk;s.walk=null;s.stride=((s.stride||0)+w.length)%50;
                v.trail.unshift(w.from);v.trail.length=Math.min(24,v.trail.length);
                v.hero=w.to;PPKraj.foot(E,w.from,w.to);
                if(physics)physics.impulse(...worldPoint(w.from),1.07,1.31);
                const foe=E.enemies.find(e=>e.alive&&dist(v.hero,e.cell)<=2&&(e===s.foe||PPKraj.notice(E,e))&&
                    (!s.cooldown||e===s.foe||dist(v.hero,e.cell)===1)&&
                    (dist(v.hero,e.cell)===1||near(v.hero).some(a=>!solid(a)&&dist(a,e.cell)===1)));
                if(s.cooldown)s.cooldown--;
                if(foe){
                    v.route=[];s.goal=s.foe=s.loot=s.seek=s.waitFor=s.work=null;
                    E.inCombat=true;E.running=false;s.auto=true;
                    start3DCombat(foe);return;
                }
                if(s.waitFor){
                    const enemy=s.waitFor;s.waitFor=null;
                    if(enemy.prop)PPOkoli.explore(E,s,enemy.prop,enemy.ground);else choose(E,enemy);return;
                }
                step(E,s,Math.max(w.t+w.duration,t-65),w);
            }
            if(!v.busy&&!s.aim&&!s.shot&&t>=s.next&&E.running&&!v.busy&&!document.hidden){
                const life=world();
                life.tick(E,s,t);PPObloha.tick(E,s,t);
                window.PPHlasy?.patrol(E,s.G,life.activity);
            }
        }
        function aiPath(cs,x,y,u,v){
            const busy=cs.units.filter(o=>o.alive);
            return path(at(x,y),at(u,v),p=>!cs.terrain[p.y]?.[p.x]||cs.terrain[p.y][p.x].blocked||busy.some(o=>eq(p,o)),1)||[];
        }
        function fight(cs,E){
            world().reset(E);
            const s=session(E.les);s.passage=s.waiting=null;s.menuAfterStep=false;
            const foes=[E._pendingEnemy,...(E._pendingGroup||[])];
            const away=E.enemies.filter(e=>e.alive&&!foes.includes(e));
            cs.gridW=cs.gridCols=cols;cs.gridH=cs.gridRows=rows;
            cs.les={locationId:loc.id,revision,damage,loot:E.lootItems.flatMap((o,source)=>o.collected?[]:[{kind:o.kind,cell:o.cell,art:o.art||null,source}]),away:away.map(e=>({cell:e.cell,enemyId:e.enemyId,facing:e.facing}))};
            if(E===window._explore3D){
                const v=E.ve2;
                PPKraj.remember(E);
                cs.les.trip={event:E.les.event||null,enemies:E.enemies,group:foes.map(e=>E.enemies.indexOf(e)),boxes:E.lootItems,
                    loot:E.loot,killed:E.killedEnemies,hero:v.hero,trail:v.trail,facing:v.facing,
                    history:(v.history||[]).slice(-50).map(line=>line.textContent)};
            }
            sessions.set(cs.les,s);
            cs.terrain=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>{
                const p=at(x,y);
                return solid(p)||away.some(o=>eq(p,o.cell))?{blocked:true,type:'wall'}:surface(p);
            }));
            let f=0;
            // Dočasná místa spojenců vznikají až na začátku boje.
            const available=[E.ve2.hero],seen=new Set(available.map(id));
            for(const a of available){
                if(available.length>35)break;
                for(const p of near(a))if(!solid(p)&&!seen.has(id(p))){
                    available.push(p);seen.add(id(p));
                }
            }
            const used=[E.ve2.hero,...E.enemies.filter(e=>e.alive).map(e=>e.cell)];
            // Nechej hráči volný první krok k protivníkovi. Spojenci stojí raději za ním.
            const approach=cs.units.some(u=>u.isCompanion)?foes.map(e=>path(E.ve2.hero,e.cell,p=>cs.terrain[p.y][p.x].blocked,1)?.[0]).filter(Boolean):[];
            const rank=p=>(approach.some(q=>eq(p,q))?1000:0)+10*dist(p,E.ve2.hero)-Math.min(...foes.map(e=>dist(p,e.cell)));
            if(approach.length)available.sort((a,b)=>rank(a)-rank(b));
            // Při přechodu z průzkumu nepovolat družinu rovnou do ohlášené exploze.
            if(E._openingObject){
                const target=PPOkoli.resolve(E,E._openingObject);
                if(target){
                    const blast=PPSkody.plan(E,scenery(E),target,state.equipped?.weapon?.special==='splash'?2:1,true);
                    const risk=q=>Number(blast.cells.has(q.x+','+q.y));
                    available.sort((a,b)=>risk(a)-risk(b));
                }
            }
            for(const u of cs.units){
                let p=u.isPlayer?E.ve2.hero:u.team==='enemy'?foes[f++]?.cell:null;
                if(!p||(!u.isPlayer&&u.team!=='enemy'&&used.some(o=>eq(o,p)))) {
                    p=available.find(a=>!used.some(o=>eq(o,a)))||all.find(a=>!solid(a)&&!used.some(o=>eq(o,a)));
                }
                u.x=p.x;u.y=p.y;used.push(p);
                if(u.isPlayer)u.facing=E.ve2.facing;
            }
            s.units=cs.units;s.auto=true;
            const centre=pos(E.ve2.hero);
            s.cx=centre.x;s.cy=centre.y-42;s.beforeFight=s.z;s.z=Math.min(Math.max(1.05,s.z),1.25);s.manualLens=false;
            if(E._pendingOpening){
                cs._pendingOpening=true;cs._openingObject=E._openingObject||null;
                E._pendingOpening=false;delete E._openingObject;
            }
        }
        // Přerušený souboj se načítá z JSON. Odkazy na konkrétní hlídku obnovujeme
        // pomocí pořadí, protože stejný typ nepřítele může být na mapě několikrát.
        function restore(cs,won){
            const save=cs.les.trip;
            if(!save||!Array.isArray(save.enemies)||!save.group?.length||!save.hero||!valid(save.hero))return null;
            const group=save.group.map(n=>save.enemies[n]);
            if(group.some(e=>!e?.cell||!valid(e.cell)))return null;
            const E=ve2Create(loc);
            Object.assign(E,{
                les:{locationId:loc.id,revision,gates,damage},running:false,inCombat:true,_pendingEnemy:group[0],
                _pendingGroup:group.slice(1),_wonEncounter:!!won,enemies:save.enemies,
                loot:save.loot||[],lootItems:save.boxes,killedEnemies:save.killed||[],
                lootRemaining:save.boxes.filter(o=>!o.collected).length
            });
            for(const enemy of E.enemies){delete enemy.move;_cv2Img('enemy_'+enemy.enemyId);}
            Object.assign(E.ve2,{hero:save.hero,trail:save.trail||[],facing:save.facing??4,
                history:(save.history||[]).map(t=>{const el=document.createElement('div');el.textContent=t;return el;})});
            const s=session(cs.les),p=pos(cs.units.find(u=>u.isPlayer)||save.hero);
            s.units=cs.units;s.cx=p.x;s.cy=p.y-40;s.auto=true;
            sessions.set(E.les,s);
            E.les.event=save.event;PPKraj.attach(E,field,true);
            return E;
        }
        function finish(E){
            const s=session(E.les),v=E.ve2,units=s.units||[],player=units.find(u=>u.isPlayer);
            E.lootRemaining=E.lootItems.filter(o=>!o.collected).length;
            if(s.beforeFight){s.z=s.beforeFight;delete s.beforeFight;}
            if(E._wonEncounter){
                if(player){v.hero=at(player.x,player.y);v.facing=player.facing??v.facing;}
                const foes=units.filter(u=>u.team==='enemy');
                [E._pendingEnemy,...(E._pendingGroup||[])].forEach((e,i)=>{
                    const u=foes[i];
                    if(u)e.cell=at(u.x,u.y);
                    if(u?.left||e.left){e.left=true;return;}
                    E.lootItems.push({cell:e.cell,kind:'Ostatky',art:e.enemyId,icon:'🎒',locked:false,collected:false});
                    E.lootRemaining++;
                });

            } else {
                v.hero=v.trail.find(p=>E.enemies.every(e=>!e.alive||dist(p,e.cell)>2))||home;
            }
            s.cooldown=E._wonEncounter?0:1;s.auto=true;s.units=null;s.next=0;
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
        const baseZoom=(w,h)=>Math.min(1.18,Math.max(.8,w/490),Math.max(.67,h/475));
        const bounds=(w,h)=>Math.max(w/2980,h/2240,.42);
        function view(s,w,h) {
            const sc=baseZoom(w,h);
            const z=s.scale=clamp(sc*s.z,bounds(w,h),Math.max(bounds(w,h),2.18));
            const marginX=Math.max(121,(w/z-(cols-1)*64)/2),marginY=Math.max(150,122/z,(h/z-(rows-1)*30)/2);
            const left=clamp(s.cx-w/2/z,-marginX,(cols-1)*64+marginX-w/z);
            const top=clamp(s.cy-h/2/z,-marginY,(rows-1)*30+marginY-h/z);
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
            // Prsty mohou přijít rychleji než překreslení. Kotvu proto vždy počítej z poslední změny.
            function zoom(f,p,to=p,follow=false) {
                if(!s.G||!Number.isFinite(f)||f<=0)return;
                const {w,h}=s.G,G=view(s,w,h),base=baseZoom(w,h);
                const z=clamp(G.z*f,bounds(w,h),2.18);
                s.manualLens=true;s.z=z/base;
                if(!follow||!s.auto){
                    s.auto=false;
                    s.cx=G.left+p.x/G.z+(w/2-to.x)/z;
                    s.cy=G.top+p.y/G.z+(h/2-to.y)/z;
                }
                kick();
            }
            function pick(p){
                const G=s.G;if(!G)return;
                if(E){
                    const objs=[...E.enemies.filter(e=>e.alive),...E.lootItems.filter(o=>!o.collected)];
                    let closest=null,score=Infinity;
                    for(const o of objs){
                        if(!PPKraj.visible(E,o.cell))continue;
                        if(o.kind==='Skříň'&&s.roofs[houses.findIndex(h=>h.inside(o.cell))]>.5)continue;
                        const f=progress(o,performance.now());
                        const a=f<1?mix(pos(o.move.from),pos(o.cell),f):pos(o.cell);
                        const c=G.point(a.x,a.y);
                        const model=o.enemyId?PPTvorove.unit(o):null;
                        const height=Math.max(40,(model?model.top*PPTeren.other+13:o.kind==='Skříň'?73:51)*G.z);
                        if(Math.abs(p.x-c.x)<Math.max(22,(model?Math.min(34,model.width*30):24)*G.z)&&p.y>=c.y-height&&p.y<c.y+Math.max(7,10*G.z)){
                            const d=(p.x-c.x)**2+(.69*(p.y-c.y+height*.4))**2;
                            if(d<score){score=d;closest=o.cell;}
                        }
                    }
                    if(closest)return closest;
                    const a=PPKraj.view(E)?.event;
                    if(a&&!a.done&&PPKraj.visible(E,a.cell)){
                        const t=G.center(a.cell.x,a.cell.y);
                        if(Math.abs(p.x-t.x)<22&&p.y>t.y-60*G.z&&p.y<t.y+9)return a.cell;
                    }
                    const t=G.center(E.ve2.hero.x,E.ve2.hero.y);
                    if(!s.free&&!s.walk&&Math.abs(p.x-t.x)<18*G.z&&p.y>=t.y-61*G.z&&p.y<t.y+6)return E.ve2.hero;
                    for(const h of houses){
                        if(h.model?.gaps)continue;
                        const d=G.center(h.door.x,h.door.y);
                        if(!h.inside(E.ve2.hero)&&Math.abs(p.x-d.x)<31*G.z&&p.y>d.y-63*G.z&&p.y<d.y+14*G.z)return h.cell;
                    }
                    if(state.equipped?.weapon?.ammoType){
                        const wall=PPDomy.pick(houses,G,p,E.ve2.hero,clear,dist);
                        if(wall)return wall;
                    }
                }
                return G.hit(p.x,p.y);
            }
            cv.onpointerdown=e=>{
                if(e.button!==0||s.walk?.outside)return;
                const p=local(e);cv.setPointerCapture(e.pointerId);clearTimeout(timer);
                if(!points.size){origin=p;drag=cv.skipTap=false;}
                points.set(e.pointerId,p);
                if(points.size>1){s.touchActor=null;drag=cv.skipTap=true;return;}
                if(E){
                    // Kamera může při dlouhém dotyku ještě dojíždět za postavou.
                    const at=pick(p);
                    s.touchActor=E.enemies.find(a=>a.alive&&a.cell===at);
                    pressView=s.G;
                    pressTime=e.timeStamp;
                    timer=setTimeout(()=>hold(p),holdMs);
                }else if(cs){
                    pressTime=e.timeStamp;pressed=pick(p);
                    timer=setTimeout(inspect,holdMs);
                }
            };
            const holdMs=380;
            let pressTime,pressed,pressView;
            function hold(p){
                if(s.free||E?.ve2.busy||!cv.isConnected||drag||!E||!pressView||s.walk||window._explore3D!==E)return;
                const cell=pressView.hit(p.x,p.y);
                const direct=cell&&(occupied.has(id(cell))||pit(cell)||loose(cell)||objects.some(o=>!o.wall&&eq(o,cell)&&(!o.gone||PPTeren.heat(damage.fires[o.key]))));
                const o=direct?cell:PPOkoli.pick(E,pressView,p.x,p.y,true);
                if(o&&!o.wall&&work(E,s,at(o.x,o.y)))drag=cv.skipTap=true;
            }
            function inspect(){
                if(PPOkoli.active(cs)||!cv.isConnected||drag||window.combatState!==cs||!pressed)return;
                drag=cv.skipTap=true;
                const foe=cs.units.find(u=>u.alive&&u.team==='enemy'&&eq(u,pressed));
                if(foe)cv2Inspect(cs,foe);else if(cv2CanAct(cs))cv2PreviewPath(cs,pressed);
            }
            cv.onpointermove=e=>{
                const prev=points.get(e.pointerId);if(!prev||!s.G)return;
                const p=local(e);
                if(!drag&&Math.hypot(p.x-origin.x,p.y-origin.y)<8)return;
                clearTimeout(timer);s.touchActor=null;drag=cv.skipTap=true;
                if(points.size>2){points.set(e.pointerId,p);return;}
                if(points.size>1){
                    const q=[...points.values()].find(a=>a!==prev);
                    zoom(Math.hypot(p.x-q.x,p.y-q.y)/Math.max(6,Math.hypot(prev.x-q.x,prev.y-q.y)),at((prev.x+q.x)/2,(prev.y+q.y)/2),at((p.x+q.x)/2,(p.y+q.y)/2));
                }else{
                    s.auto=false;s.cx=clamp(s.cx+(prev.x-p.x)/s.G.z,0,cols*64-32);s.cy=clamp(s.cy+(prev.y-p.y)/s.G.z,0,(rows-1)*30);
                }
                points.set(e.pointerId,p);kick();
            };
            cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
                if(!points.delete(e.pointerId))return;
                const held=s.touchActor;s.touchActor=null;
                clearTimeout(timer);
                if(e.type==='pointerup'&&e.timeStamp-pressTime>=holdMs){
                    if(cs)inspect();else if(E)hold(origin);
                }
                if(e.type!=='pointerup'||drag||!E||E!==window._explore3D)return;
                if(document.getElementById('ve2over')?.dataset.k)return ve2ClosePanel();
                const screen=local(e);
                const passage=!s.free&&s.G&&PPHranice.hit(passages,s.G,screen);
                if(s.waiting){
                    if(passage===s.waiting)return confirm3DExit(true);
                    confirm3DExit(false);
                }
                if(E.ve2.busy)return;
                if(passage&&!s.aim)return exit(E,passage,true);
                const p=held?.alive?held.cell:pick(screen);
                if(p)interact(E,p,screen);else ve2Hint('Ven z mapy vedou zelené šipky');
            };
            cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012),local(e));};
            const focus=document.createElement('button');
            focus.type='button';focus.className='les-center';focus.setAttribute('aria-label','Zpět k postavě');
            focus.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/></svg>';
            focus.onclick=()=>{s.auto=true;s.z=1.19;s.manualLens=false;kick();};
            const lens=document.createElement('div');lens.className='les-lens';
            for(const sign of [1,-1]){
                const button=document.createElement('button');
                button.type='button';button.title=sign===1?'Přiblížit scénu':'Oddálit scénu';
                button.setAttribute('aria-label',button.title);
                button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 12h16'+(sign===1?'M12 4v16':'')+'"/></svg>';
                button.onclick=()=>{if(s.G)zoom(1.31**sign,at(s.G.w/2,s.G.h/2),at(s.G.w/2,s.G.h/2),true);};
                lens.appendChild(button);
            }
            cv.parentNode.querySelectorAll('.les-center,.les-lens').forEach(el=>el.remove());
            cv.parentNode.appendChild(lens);
            cv.parentNode.appendChild(focus);
            if(E){
                PPTabor.bind(E,cv);
                const b=s.freeButton=document.createElement('button');
                b.type='button';b.id='lesAim';
                const row=cv.closest('#cv2').querySelector('.cv2-act');
                row.insertBefore(b,row.children[2]);
                b.onclick=()=>{
                    if(E!==window._explore3D||!E.running||E.ve2.busy||E.inCombat||E._diceBusy||window.combatState)return;
                    const on=!s.free;
                    cancel(E);
                    if(!on)return ve2Hint('Klepni, kam jít • podrž objekt nebo jámu');
                    _ensureWeaponProperties();
                    s.goal=s.loot=s.foe=null;E.ve2.route=[];
                    freeMode(s,true);
                    ve2Hint(PPOkoli.canShoot(state.equipped?.weapon)?'Vyber postavu, předmět nebo zem':'Ve výbavě zvol zbraň na dálku');
                };
                cancel(E);
                ve2Hint('Klepni, kam jít • podrž objekt nebo jámu');
            }
        }
        function dot(g,x,y,w,h,fill,stroke,sz=1.5){
            g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);
            if(fill){g.fillStyle=fill;g.fill();}
            if(stroke){g.strokeStyle=stroke;g.lineWidth=sz;g.stroke();}
        }
        const signs={'Brašna':'Satchel','Bedna':'Crate','Ostatky':'Remains','Žere maso':'Eating meat',
            'Jde za masem':'Following the bait','Suť':'Rubble','Uprchlík':'Refugee','Skrýš':'Stash',
            'Úkryt • nelze spát':'Shelter • cannot sleep','Tvůj úkryt':'Your shelter','Obchodník':'Trader'};
        function badge(g,x,y,text,c='#ffdf97'){
            if(window.PP_LANG==='en'&&typeof text==='string'){
                text=Object.hasOwn(signs,text)?signs[text]:(window.ppT?.(text)||text).replace(/^Maso • /,'Meat • ');
            }
            g.save();const {a:scale,e:offset}=g.getTransform();
            const size=clamp(13*(g.canvas.width/g.canvas.clientWidth||1)/scale,8.6,24);
            g.font='600 '+size+'px "PA Oswald", sans-serif';g.textAlign='center';
            const left=-offset/scale,right=(g.canvas.width-offset)/scale;
            if(x<left||x>right){g.restore();return;}
            const margin=g.measureText(text).width/2+5;
            x=clamp(x,left+margin,right-margin);
            g.fillStyle='#100e0cd9';g.beginPath();g.roundRect(x-margin-1,y-size-1,2*margin+2,size*1.35,3);g.fill();
            g.fillStyle=c;g.fillRect(x-margin-1,y-size-1,1.4,size*1.35);
            g.fillStyle=c;g.fillText(text,x,y+.5);g.restore();
        }
        function image(g,im,x,y,w,h=w){if(im)g.drawImage(im,x-w/2,y-h,w,h);}
        function mix(a,b,k){return at(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k);}
        function along(w,k){
            const p=mix(w.start,w.end,k);
            if(!w.delta)return p;
            const a=k*(1-k)*(1-k),b=k*k*(1-k);
            p.x+=a*(w.enter.x-w.delta.x)-b*(w.leave.x-w.delta.x);
            p.y+=a*(w.enter.y-w.delta.y)-b*(w.leave.y-w.delta.y);
            return p;
        }
        function footfall(g,walk,k){
            const a=walk.start,b=walk.end;
            const wet=zone==='pristav'||zone==='mocal';
            if(zone==='laborator')return;
            for(let step=0;step<2;step++){
                const t=k*2-step;
                if(t<0||t>=1)continue;
                const f=along(walk,.12+step*.5),side=step===0?1:-1;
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
        function groundView(g,s,G,light,rain){
            const {left,top,w,h,z}=G;
            // Odražené okraje podkladu na sebe navazují bez roztažení původní dlažby.
            if(light){
                const x0=Math.floor((left+300)/1520),y0=Math.floor((top+340)/1340);
                for(let yi=y0;yi<=Math.floor((top+h/z+340)/1340);yi++){
                    for(let xi=x0;xi<=Math.floor((left+w/z+300)/1520);xi++){
                        g.save();
                        g.translate(-300+(xi+(xi&1))*1520,-340+(yi+(yi&1))*1340);
                        g.scale(xi&1?-1:1,yi&1?-1:1);
                        g.drawImage(light,0,0,1520.6,1340.6);g.restore();
                    }
                }
            }else{g.fillStyle='#615634';g.fillRect(left,top,w/z,h/z);}
            if(area){
                // Stín za plotem odlišuje konec oblasti i při oddálení.
                g.fillStyle='#100f0ce0';
                g.fillRect(-500,-600,3520,586);g.fillRect(-500,1710,3520,620);
                g.fillRect(-500,-14,526,1724);g.fillRect(2458,-14,630,1724);
            }
            const sx=Math.max(0,Math.floor(left+79)),sy=Math.max(0,Math.floor(top+79));
            const sw=Math.min(s.roads.width-sx,Math.ceil(left+w/z+81)-sx);
            const sh0=Math.min(s.roads.height-sy,Math.ceil(top+h/z+81)-sy);
            if(sw>0&&sh0>0)g.drawImage(s.roads,sx,sy,sw,sh0,sx-80,sy-80,sw,sh0);
            PPDetail.ground(g,G,zone,rain);
            if(!area)for(const line of tracks){
                g.save();g.lineCap='round';g.lineJoin='round';
                g.beginPath();for(const p of line)g.lineTo(p.x,p.y);
                g.lineWidth=44;g.strokeStyle='#40341e0c';g.stroke();
                g.lineWidth=31;g.strokeStyle='#d3b47e07';g.stroke();
                g.lineWidth=21;g.strokeStyle='#3226100b';g.stroke();g.restore();
            }
        }
        // Na snímku se hýbe jen kamera. Dlažba, štěrk a cesty drží společnou
        // dlaždici s přesahem. Stopy, jámy, domy, viditelnost a lidé jsou vždy živí.
        function backdrop(g,s,G,light,rain){
            const {left,top,w,h,z}=G,t=g.getTransform();
            const r=t.a,b=t.d,eco=fieldArt.eco();
            const pad=64,W=Math.ceil(w/z*r)+2*pad,H=Math.ceil(h/z*b)+2*pad;
            // Při změně přiblížení nepřekreslovat mezivrstvu pro každý stupeň.
            const zoom=s.previousZoom;
            s.previousZoom=z;
            if(eco||!light||W*H>2100000||t.b||t.c||r<=0||b<=0||Math.abs(zoom-z)>.002){
                if(eco||W*H>2100000)s.backdrop=null;
                groundView(g,s,G,light,rain);
                return;
            }
            let tile=s.backdrop;
            if(!tile||tile.rain!==rain||tile.light!==light||tile.fine!==(z>=.64)||
                Math.abs(tile.r/r-1)>.006||Math.abs(tile.b/b-1)>.006||
                left<tile.x||top<tile.y||left+w/z>tile.x+tile.w||top+h/z>tile.y+tile.h){
                const image=tile?.image||document.createElement('canvas');
                if(image.width!==W)image.width=W;
                if(image.height!==H)image.height=H;
                const c=image.getContext('2d',{alpha:false});
                const x=left-pad/r,y=top-pad/b;
                c.setTransform(r,0,0,b,-x*r,-y*b);
                groundView(c,s,{left:x,top:y,w:W*z/r,h:H*z/b,z},light,rain);
                tile=s.backdrop={image,x,y,r,b,light,rain,fine:z>=.64,w:W/r,h:H/b};
            }
            g.drawImage(tile.image,tile.x,tile.y,tile.w,tile.h);
        }
        function scene(g,w,h,now,E,cs){
            const s=session(cs?cs.les:E.les),v=E?.ve2;
            const walk=s.walk,linear=walk?clamp((now-walk.t)/walk.duration,0,1):1;
            const k=walk&&!walk.outside?PPDetail.stride(linear,walk.launch,!walk.next):linear;
            const lead=cs?.units.find(u=>u.isPlayer)||v?.hero||home;
            const hero=walk?along(walk,k):pos(lead);
            if(cs&&s.lastCell!==id(lead)){s.lastCell=id(lead);s.auto=true;}
            const focus=cs?.selectedUnit,follow=walk?.outside?walk.start:focus?.isCompanion&&cs.manualCompanions?pos(focus):hero;
            const elapsed=clamp(now-(s.tick||now),1,90);s.tick=now;
            if(s.auto){
                const ease=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.exp(-elapsed*.012);
                let tx=follow.x,ty=follow.y-clamp(h*.085,25,60);
                if(cs&&!s.manualLens){
                    const watched=cv2FocusUnit(cs);
                    if(watched?.alive){
                        const target=pos(watched),dx=target.x-follow.x,dy=target.y-follow.y;
                        const fit=Math.min(baseZoom(w,h)*1.46,(w-78)/(Math.abs(dx)+44),(h-58)/(Math.abs(dy)+138));
                        const goal=clamp(fit,Math.min(.57,baseZoom(w,h)),1.54)/baseZoom(w,h);
                        s.z+=(goal-s.z)*ease;
                        if(Math.abs(goal-s.z)>.002)_cv2Kick(125);
                        tx+=clamp(dx*.5,-w*.31/(s.z*baseZoom(w,h)),w*.31/(s.z*baseZoom(w,h)));
                        ty+=clamp(dy*.5,-h*.23/(s.z*baseZoom(w,h)),h*.23/(s.z*baseZoom(w,h)));
                    }
                }else if(walk&&!walk.outside&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
                    // Kamera sleduje tečnu, ne skoky mezi směry jednotlivých polí.
                    const a=along(walk,Math.max(0,k-.1)),b=along(walk,Math.min(1,k+.1));
                    const ahead=(walk.launch?Math.min(1,k*3):1)*(walk.next?1:1-k);
                    const scale=.24*ahead/(Math.min(1,k+.1)-Math.max(0,k-.1));
                    tx+=(b.x-a.x)*scale;
                    ty+=(b.y-a.y)*scale;
                }
                s.cx+=(tx-s.cx)*ease;
                s.cy+=(ty-s.cy)*ease;
                if(Math.abs(tx-s.cx)+Math.abs(ty-s.cy)>1)(cs?_cv2Kick:ve2Kick)(160);
            }
            const G=s.G=view(s,w,h),{left,top,z}=G;
            if(physics){
                if(terrainDirty){physics.ground(relief());terrainDirty=false;}
                if(geometryDirty){physics.sync(objects,houses);geometryDirty=false;}
                if(physics.tick(now))(cs?_cv2Kick:ve2Kick)(80);
            }
            const list=[],figures=[],labels=[],add=(y,paint)=>list.push({y,paint});
            const salvage=yard?load("les-srot"):null;
            const light=load(ground),atlas=load('les-objekty'),extra=load('les-svet');
            const wrecks=load('les-vraky'),cars=load('les-vozidla'),clock=Date.now(),rain=PPTeren.wet();
            if(s.rain!==rain){
                for(const f of Object.values(damage.fires))PPTeren.weather(f,rain,clock);
                s.rain=rain;
            }
            const fire=load('les-ohen'),fx=window.PPPopel;
            let flame=false;const lamps=[];
            g.save();g.scale(z,z);g.translate(-left,-top);
            // Příčné cesty pomáhají přečíst rozložení delších tras.
            if(!s.roads){
                s.roads=PPPopel.tracks(area?[]:tracks,zone,loc.id);
                if(area){
                    let seed=8735;
                    PPDvur.surface(s.roads,zone,gates,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
                }
                PPPatina.lanes(s.roads,zone,area);
            }
            const material=window.PPPodlozi?.bake(s.roads,zone,loc.id);
            const foliage=window.PPKulisy?.verges(s.roads,zone,loc.id,all,pos,lane,inner,solid);
            if(material||foliage){s.radar=null;s.backdrop=null;}
            backdrop(g,s,G,light,rain);
            function art(i,x,y,scale=1){
                if(window.PPKulisy?.prop(g,i,x,y,scale,zone))return;
                if(i===6)return PPPatina.barrel(g,x,y,scale);
                if(typeof i==='string'){
                    const size=i==='tower'?213:i==='firepit'?106:i==='well'?120:215;
                    const shape={workshop:10,market:15,medbay:11,storage:5,forge:5};
                    const ruins=shape[i]!=null&&load('les-ruiny');
                    if(ruins)ruin(g,ruins,shape[i],x,y,231);
                    else image(g,load(i),x,y+21,size*scale);
                    return;
                }
                if(i>=32){
                    const decay=load('les-trosky');
                    if(decay)g.drawImage(decay,(i-32)*440,0,440,520,x-110*scale,y-222*scale,220*scale,260*scale);
                    return;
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
            const viewE=E&&PPKraj.view(E);
            if(viewE)PPKraj.sight(E);
            const items=cs?cs.les.loot:E.lootItems.filter(o=>PPKraj.visible(E,o.cell));
            const patrol=cs?cs.les.away:E.enemies.filter(e=>PPKraj.visible(E,e.cell));
            const actors=cs?cs.units.filter(u=>u.alive).map(pos):[hero];
            for(const e of patrol)if(e.alive!==false){
                const k=progress(e,now);
                actors.push(k===1?pos(e.cell):mix(pos(e.move.from),pos(e.cell),k));
            }
            const people=actors.length;
            actors.push(...items.filter(o=>!o.collected).map(o=>pos(o.cell)));
            for(const m of damage.marks){
                const p=pos(m);
                if(p.x<left-80||p.x>left+w/z+80||p.y<top-50||p.y>top+h/z+50)continue;
                PPTeren.crater(g,m,zone,p.x,p.y,now,rain);
            }
            PPSkody.dents(g,damage,pos);
            PPObloha.ground(g,G,zone,now,viewE);
            window.PPPodlozi?.light(g,G,zone,state.time?.hours??12,rain);
            const underground=['dul','laborator'].includes(zone);
            const env=window.PPLitava?.ground(g,G,now,zone,hero,lamps,
                {wet:rain&&!underground,dark:underground||PPKraj.night()?1:0,dir:v?.facing,lamp:viewE?.lamp});
            for(const item of props){
                if(outside.has(item))continue;
                let prop=item;
                if(item.slide){
                    const k=clamp((now-item.slide.t)/295,0,1);
                    if(k<1)prop={...item,...mix(item.slide.from,item,k*k*(3-2*k))};
                    else delete item.slide;
                }
                const {i,x,y,s:size}=prop;
                if(x<left-168||x>left+w/z+168||y<top-94||y>top+h/z+310)continue;
                if(prop.taken)continue;
                if(prop.gone){
                    const hole=pit(prop.cell),h=PPTeren.heat(damage.fires[prop.key],clock);
                    if(!h&&damage.fires[prop.key]){
                        delete damage.fires[prop.key];
                        if(E&&s.aim?.work&&eq(s.aim.cell,prop.cell)){
                            cancel(E);ve2Hint(hole?'Dohořelo • podrž jámu, pokud ji chceš zasypat':'Dohořelo');
                        }
                    }
                    if(!hole&&!PPTeren.paint(g,prop,wrecks,1,cars)){
                        g.save();g.translate(x,y);g.scale(size,size);
                        PPSkody.rubble(g,i,id(prop.cell));g.restore();
                    }
                    if(h>0){
                        const dx=hole?27:0,dy=hole?-8:-4;
                        if(h>.25){lamps.push([x+dx,y+dy,90*h*size,true]);flame=true;}
                        PPTeren.burn(g,fire,x+dx,y+dy,.82*size,now,h);
                    }
                    continue;
                }
                const physical=PPTeren.shape(prop);
                const tree=i<=4||i===12||i===33,big=tree||prop.sprite>=6||i>=32||typeof i==='string'||[14,16,17,20,21,22].includes(i);
                const obstruction=i==='tower'?235:prop.sprite!=null?[61,73,60,48,54,39,113,99,98][prop.sprite]:tree?221:big?161:72;
                const fade=physical?actors.slice(0,people).some(a=>a.y<=y+5&&PPTeren.contains(prop,a.x,a.y,.11)):
                    actors.some(a=>Math.abs(a.x-x)<(big?74:i===7?68:40)*size&&a.y<=y+6&&y-a.y<obstruction*size);
                if(tree&&!prop.fire&&i!==2)window.PPKulisy?.undergrowth(g,zone,x-15*size,y+3,size);
                if(physical)PPTeren.contact(g,prop,physical);
                g.save();g.translate(x,y);g.scale(size,size);
                if(physical)PPObloha.shadow(g,0,0,physical.height*PPTeren.metre*PPTeren.lift);else if(big)PPObloha.shadow(g,0,0,obstruction);
                dot(g,3,3,tree?20:29,tree?7:13,'#110f0b5c');g.restore();
                const burning=prop.fire&&!damage.out[prop.key];
                if(burning){flame=true;lamps.push([x,y,128*size,true]);}
                if(i===21)lamps.push([x+(prop.cell.x===11||prop.cell.x===22?44:-44),y-30,105*size,false]);
                add(y,()=>{
                    g.globalAlpha=fade?([6,17,20].includes(i)?.62:i===7?.47:.19):1;
                    const sway=tree&&i!==2&&!fieldArt.eco();
                    if(sway){g.save();PPObloha.wind(g,x,y,now);}
                    if(!PPTeren.paint(g,prop,wrecks,1,cars)){
                        if(!PPDvur.paint(g,prop,salvage))art(i,x,y,size);
                        if(prop.chipped)PPSkody.marked(g,prop);
                    }
                    if(sway)g.restore();
                    if(burning||prop.smoke)fx?.draw(g,fire,prop,now);
                    g.globalAlpha=1;
                });
            }
            const roofAt=p=>houses.findIndex(h=>h.inside(p));
            const shown=new Set();
            houses.forEach((house,index)=>{
                const {cell,centre,entry,inside,door,art:parts,flip,model,size}=house;
                const entered=inside(lead)||eq(lead,door)||cs?.units.some(a=>a.alive&&inside(a));
                const open=entered||model?.gaps>0;
                if(open)shown.add(index);
                s.roofs[index]=clamp(s.roofs[index]+(open?-1:1)*elapsed/210,0,1);
                if(centre.x<left-180*size||centre.x>left+w/z+180*size||centre.y<top-104*size||centre.y>top+h/z+258*size)return;
                g.save();g.translate(centre.x+19,centre.y+2);g.scale(size,size*.54);
                const shade=g.createRadialGradient(0,0,35,0,0,168);
                shade.addColorStop(0,'#1a120ad9');shade.addColorStop(.51,'#170e08a2');shade.addColorStop(1,'#0c090300');
                dot(g,0,0,168,168,shade);g.restore();
                const atlasHouse=model&&load(PPDomy.file(model.model,wide));
                function structure(i){
                    g.save();g.translate(centre.x,centre.y);if(flip)g.scale(-1,1);
                    const pair=parts[0]===8?(zone==='snih'?[0,7]:index===3?[2,3]:[0,1]):
                        parts[0]===24?[2,index%2?14:3]:parts[0]===29?[6,5]:[4,5];
                    const ruins=load('les-ruiny');
                    if(ruins)ruin(g,ruins,pair[i],0,0);
                    else art(parts[i],0,0);
                    g.restore();
                }
                // Zprůhlednit jen tehdy, když silueta budovy skutečně zasahuje
                // do postavy. Protivník projíždějící za rohem neodkryje celý dům.
                const occluded=actors.slice(0,people).filter(p=>{
                    const dx=Math.abs(p.x-centre.x)/size,dy=(p.y-centre.y)/size;
                    return dx<151&&dy>-(model?.model===3?253:198)/size+dx*.42&&dy<62-dx*.48&&
                        dx/142+Math.abs(dy)/78>=.78;
                });
                const behind=occluded.length>0;
                if(atlasHouse)PPDomy.draw(g,house,atlasHouse,false,s.roofs[index],occluded,entered,now);
                else if(!model?.fallen){g.save();if(behind)g.globalAlpha=.54;structure(0);g.restore();}
                if(model?.fallen){
                    if(atlasHouse&&model.drop)add(centre.y+65*size,()=>PPDomy.draw(g,house,atlasHouse,true,0,occluded,entered,now));
                    return;
                }
                if(open||s.roofs[index]<1){
                    if(wide){
                        const room=load('les-interier');
                        if(room){
                            const w=15.264*PPTeren.metre;
                            const cold=['laborator','tovarna','pevnost','dul'].includes(zone);
                            g.save();g.translate(centre.x,centre.y);if(flip)g.scale(-1,1);
                            g.drawImage(room,index%2*800,cold?800:0,800,800,-w*.5,-w*.5-2.66*PPTeren.lift*PPTeren.metre,w,w);
                            g.restore();
                        }
                    }else PPPatina.room(g,centre.x,centre.y,zone,flip,index);
                    lamps.push([centre.x,centre.y,134,false]);
                }else lamps.push([entry.x,entry.y,73,false]);
                if(atlasHouse)add(centre.y+65*size,()=>PPDomy.draw(g,house,atlasHouse,true,s.roofs[index],occluded,entered,now));
                else add(centre.y+65*size,()=>{g.globalAlpha=s.roofs[index]*(behind?.18:1);structure(1);g.globalAlpha=1;});
                if(fire&&!open&&s.roofs[index]>.9&&index===3&&!['laborator','dul'].includes(zone)){
                    const chimney=model?.model??0;
                    if(chimney!==2)add(centre.y+66*size,()=>fx.smoke(g,fire,centre.x+(flip?13:-13)*size,centre.y-[160,171,0,227,171][chimney],.76,now/1000+index));
                }
                if(!cs&&!open&&!behind&&s.roofs[index]>.92&&Math.abs(entry.x-hero.x)+Math.abs(entry.y-hero.y)<520)labels.push(()=>badge(g,entry.x+(flip?9:-9),entry.y-39,'Vstoupit'));
            });
            if(physics)PPFyzika.draw(g,physics,add,G);
            if(cs){
                const current=cs.selectedUnit, moves=new Set((cs.validMoves||[]).map(id));
                for(const p of all){
                    if(p.y*30<top-22||p.y*30>top+h/z+22||p.x*64<left-78||p.x*64>left+w/z+46)continue;
                    if(!cs.terrain[p.y]?.[p.x]||cs.terrain[p.y][p.x].blocked||inner(p)&&!shown.has(roofAt(p)))continue;
                    const a=pos(p),u=cs.units.find(o=>o.alive&&eq(o,p)),mov=moves.has(id(p)),target=u&&u.team==='enemy';
                    const active=u&&u===current;
                    g.beginPath();
                    for(let i=0;i<6;i++)g.lineTo(a.x+36.2*Math.sin(i*Math.PI/3),a.y-19.4*Math.cos(i*Math.PI/3));
                    g.closePath();
                    if(!mov&&!u)continue;
                    if(mov||u){
                        g.fillStyle=target?'#e6321c4d':active?'#a8e04450':mov?'#6da69a36':'#91c54c34';g.fill();
                    }
                    g.strokeStyle=target?'#ff7153':active?'#dcff9e':mov?'#a3dac8c9':'#ffeeb453';
                    g.lineWidth=u?1.8:1.28;g.stroke();
                }
            }
            for(const o of items){
                if(o.collected||o.kind==='Skříň'&&s.roofs[roofAt(o.cell)]>.5)continue;
                const {x,y}=pos(o.cell),cab=o.kind==='Skříň',corpse=o.kind==='Ostatky';
                add(y,()=>{
                    dot(g,x,y,21,9,'#1714089c',cs?null:'#ffca5c');
                    if(cab)art(10,x,y);
                    else if(corpse){
                        g.save();g.translate(x,y);g.rotate(-1.35);image(g,_cv2Img('enemy_'+o.art),0,17,36);g.restore();
                    } else if(o.kind!=='Bedna'||fieldArt.eco()||!window.PPKulisy?.place(g,4,x,y,40,34)){
                        image(g,_cv2Img('nalez0'),x,y+3,42);
                    }
                    if(!cs)labels.push(()=>badge(g,x,y-(cab?65:corpse?25:44),o.locked?'Zamčeno':o.kind));
                });
            }
            for(const e of patrol){
                if(e.alive===false)continue;
                const f=progress(e,now);
                const a=f===1?pos(e.cell):mix(pos(e.move.from),pos(e.cell),f);
                const x=a.x,y=a.y+(pit(e.cell)?5*f:0)+(f<1&&pit(e.move.from)?5*(1-f):0);
                figures.push({x,y,who:e,paint:()=>{
                    const model=PPTvorove.unit(e);
                    PPTvorove.shadow(g,x,y,PPTeren.other,model);
                    const ring=clamp(model.width/.66,.56,1.25);
                    g.save();g.translate(x,y);g.scale(ring,ring);
                    PPDetail.ring(g,0,0,true,0,now);g.restore();
                    g.save();g.translate(x,y);
                    if(!PPTvorove.patrol(g,e,f,PPTeren.other,now,cs?null:minds?.activity(e))){
                        if(f<1&&pos(e.move.from).x>x)g.scale(-1,1);
                        image(g,_cv2Img('enemy_'+e.enemyId),0,3-Math.abs(Math.sin(f*12))*3,PPTeren.other*model.top);
                    }
                    g.restore();
                    if(!cs)labels.push(()=>{
                        const h=model.top*PPTeren.other+7;
                        const bait=viewE?.bait,lured=bait&&now<bait.until&&bait.pack.has(e);
                        badge(g,x,y-h,lured?(dist(e.cell,bait.cell)<=1&&!e.move?'Žere maso':'Jde za masem'):e.name,lured?'#ffde8a':'#ff9877');
                    });
                }});
            }
            if(!cs){
                const depth=p=>pit(p)?4+pit(p).level*1.6:0;
                const x=hero.x,y=hero.y+(walk?.outside?depth(lead)*(1-k):walk?depth(walk.from)*(1-k)+depth(walk.to)*k:depth(lead));
                figures.push({x,y,who:null,paint:()=>{
                    g.save();
                    if(walk?.outside)g.globalAlpha=clamp((1-k)*2.8,0,1);
                    PPPatina.shadow(g,x,y,PPTeren.person);
                    const phase=walk?((s.stride||0)+k*walk.length)*1.42%1:k;
                    const frame=s.shot||s.aim&&!s.aim.work&&!s.blockedAim?17:walk?1+Math.min(11,Math.floor(phase*12)):PPTvorove.idle(now,3);
                    let dir=v.facing;
                    if(walk){
                        const blend=Math.min(1,k*3.1);
                        dir=walk.was+((v.facing-walk.was+12)%8-4)*blend*blend*(3-2*blend);
                        if(walk.velocity&&k>.72){
                            const target=facing(at(0,0),walk.velocity,v.facing),u=(k-.72)/.28;
                            dir+=((target-v.facing+12)%8-4)*u*u*(3-2*u);
                        }
                    }
                    PPDetail.ring(g,x,y,false,dir,now);
                    if(walk&&!fieldArt.eco())footfall(g,walk,k);
                    const stride=walk?((s.stride||0)+k*walk.length)*1.42:null;
                    const pose=PPObloha.pose(E,viewE,now,stride,frame);
                    if(!player(g,x,y,PPTeren.person,dir,frame,v,pose,now))image(g,_cv2Img('figurka0'),x,y,57);
                    g.restore();
                }});
            }
            list.sort((a,b)=>a.y-b.y);for(const l of list)l.paint();
            if(viewE)PPObloha.marks(g,G,viewE,now,badge);
            if(!cs)PPObloha.fog(g,G,viewE);
            if(!cs&&!s.free&&!s.aim&&!walk?.outside)PPHranice.draw(g,G,passages,now,s.passage||s.waiting);
            // Postavy nepatří pod střechu ani do vrstvy kulis.
            // Kreslení počasí je oddělené od postav a navigace.
            if(!s.fxFailed){
                g.save();
                try{
                    PPPatina.light(g,G,zone,now,hero,lamps);
                    PPDetail.sun(g,G,zone,now,lamps);
                    fx?.air(g,G,zone,now);
                    PPObloha.sky(g,G,zone,now,hero,v?.facing,viewE,lamps);
                    env?.air(lamps);
                }catch(err){
                    s.fxFailed=true;
                    console.warn('Efekty počasí se nepodařilo zobrazit',err);
                }finally{g.restore();}
            }
            // Mlha a světlo lamp nesmějí zakrýt hrdinu a odhalené hlídky.
            if(!cs)PPDetail.select(g,s,now);
            figures.sort((a,b)=>a.y-b.y);for(const actor of figures)actor.paint();
            fx?.tick(s,E,cs,flame);
            if(!cs){
                for(const label of labels)label();
                v.pops=v.pops.filter(a=>now-a.t<1450);
                for(const a of v.pops){const p=pos(a);badge(g,p.x,p.y-41-(now-a.t)*.039,a.txt,'#cbf991');}
                shootFX(g,s,now,hero);
            }
            g.restore();
            PPDetail.vignette(g,0,0,w,h,'field');
            if(walk?.outside){
                const fade=clamp((k-.55)/.43,0,1);
                g.save();g.globalAlpha=fade*fade*(3-2*fade);
                g.fillStyle='#0b0907';g.fillRect(0,0,w,h);g.restore();
            }else if(!cs)window.PPHlasy?.map(E,g.canvas,G,figures);
            return G;
        }
        function radar(E,cv,big=false){
            if(!cv)return;
            const g=cv.getContext('2d'),s=session(E.les);
            g.setTransform(cv.width/420,0,0,cv.height/340,0,0);
            const sx=386/(64*cols),sy=306/(30*(rows-1));
            const point=p=>at(17+pos(p).x*sx,17+pos(p).y*sy);
            if(!s.radar){
                const cache=document.createElement('canvas');
                cache.width=840;cache.height=680;
                const c=cache.getContext('2d');c.scale(2,2);
                c.fillStyle='#141711';c.fillRect(0,0,420,340);
                const bg=load(ground);
                const detailed=bg&&s.roads&&!fieldArt.eco();
                if(detailed){
                    c.save();c.beginPath();c.rect(12,14,396,312);c.clip();
                    c.translate(17,17);c.scale(sx,sy);
                    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
                        c.save();c.translate(-300+i*3040,-340+j*2680);c.scale(i?-1:1,j?-1:1);
                        c.drawImage(bg,0,0,1521,1341);c.restore();
                    }
                    c.drawImage(s.roads,-80,-80);c.restore();
                }
                for(const p of all){
                    const q=point(p);
                    if(detailed&&!solid(p)&&!pit(p)&&!inner(p)&&!lane(p))continue;
                    if(detailed)c.globalAlpha=solid(p)?.53:.36;
                    c.fillStyle=solid(p)?'#292820':pit(p)?'#17110d':inner(p)?'#b68d52':lane(p)?'#82714f':'#51543b';
                    c.fillRect(q.x-5.3,q.y-2.9,10.6,5.8);
                }
                c.globalAlpha=1;
                if(detailed){
                    for(const o of props){
                        if(o.gone||o.taken||outside.has(o)||!valid(o.cell))continue;
                        const tx=17+o.x*sx,ty=17+o.y*sy;
                        if(o.i<=4||o.i===12)dot(c,tx,ty,3.8,2.7,'#233728','#526038',.7);
                        else if(o.i===7){c.fillStyle='#997760';c.fillRect(tx-6,ty-3,12,6)}
                    }
                }
                for(const h of houses){
                    const a=point(h.cell);
                    if(detailed&&!h.model?.fallen){
                        c.fillStyle='#2d2119';c.fillRect(a.x-19,a.y-13,38,26);
                        c.fillStyle='#88694c';c.fillRect(a.x-18,a.y-12,36,11);
                        c.fillStyle='#4e3827';c.fillRect(a.x-18,a.y+1,36,11);
                        c.fillStyle='#e2b875';c.fillRect(a.x-3,a.y+10,6,4);
                    }
                    if(h.model?.fallen){
                        c.fillStyle='#504438';c.fillRect(a.x-19,a.y-13,38,26);
                        c.strokeStyle='#aa8970';c.beginPath();c.moveTo(a.x-17,a.y-11);c.lineTo(a.x+17,a.y+11);
                        c.moveTo(a.x+17,a.y-11);c.lineTo(a.x-17,a.y+11);c.stroke();continue;
                    }
                    c.strokeStyle=h.model?.gaps?'#ef9652':'#e2b875';c.lineWidth=1.5;
                    c.strokeRect(a.x-19,a.y-13,38,26);
                }
                s.radar=cache;
            }
            g.drawImage(s.radar,0,0,420,340);
            if(s.G){
                const G=s.G;g.strokeStyle='#f8edd18c';g.lineWidth=big?1.5:3;
                g.strokeRect(17+G.left*sx,17+G.top*sy,G.w/G.z*sx,G.h/G.z*sy);
            }
            const marks=[];
            function marker(p,c,r,style,a=point(p)){
                marks.push({p,a});
                g.save();g.translate(a.x,a.y);g.fillStyle=c;g.strokeStyle='#13100d';g.lineWidth=2;
                if(style){
                    if(style==='loot')g.rotate(Math.PI/4);
                    g.beginPath();g.moveTo(-r,r);g.lineTo(r,r);
                    g.lineTo(r,-r);g.lineTo(-r,-r);
                    g.closePath();g.fill();g.stroke();
                }else dot(g,0,0,r,r,c,'#100d05',2);g.restore();
            }
            for(const e of passages){
                const a=point(e.gate);
                marks.push({p:e.gate,a,passage:e});
                PPHranice.arrow(g,e,a,big);
            }
            PPObloha.plan(g,PPKraj.view(E),point,all,big);
            for(const item of E.lootItems)if(!item.collected&&PPKraj.visible(E,item.cell))marker(item.cell,'#ffc156',big?6:8,'loot');
            for(const foe of E.enemies)if(foe.alive&&PPKraj.visible(E,foe.cell)){
                const end=point(foe.cell),f=progress(foe,performance.now());
                marker(foe.cell,'#ff553a',big?8:10,null,f<1?mix(point(foe.move.from),end,f):end);
            }
            const here=point(E.ve2.hero);
            dot(g,here.x,here.y,big?13:18,big?13:18,'#22241cb0','#bced6d',big?2:4);
            marker(E.ve2.hero,'white',big?8:10);
            if(big)cv.onclick=e=>{
                const b=cv.getBoundingClientRect(),x=(e.clientX-b.left)*420/b.width,y=(e.clientY-b.top)*340/b.height;
                const d=q=>Math.hypot(q.x-x,q.y-y);
                const m=marks.filter(m=>d(m.a)<16).sort((a,b)=>d(a.a)-d(b.a))[0];
                const cell=m?.p||all.filter(a=>!solid(a)).sort((a,b)=>d(point(a))-d(point(b)))[0];
                if(d(point(cell))>26)return;
                ve2ClosePanel();
                if(m?.passage)exit(E,m.passage);else interact(E,cell);
            };
        }
        function draw(E,cv,t){
            const s=session(E.les),w=cv.clientWidth,h=cv.clientHeight;
            if(!w||!h||!E.running||E.inCombat||document.getElementById('ve2over')?.dataset.k)return;
            const d=PPDetail.ratio(cv,t);
            if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){
                cv.width=Math.round(w*d);cv.height=Math.round(h*d);
            }
            update(E,s,t);
            if(!E.running||!cv.isConnected)return;
            const g=cv.getContext('2d');g.setTransform(cv.width/w,0,0,cv.height/h,0,0);
            const G=scene(g,w,h,t,E,null);
            if(s.walk?.outside){ve2Kick(90);return;}
            PPOkoli.overlay(g,G,E,t,true);
            if(!s.aim||s.aim.prop)PPOkoli.overlay(g,G,E,t,false,s.free);
            PPSkody.draw(g,G,E,t);
            radar(E,document.getElementById('ve2mini'));
            PPDetail.finishFrame?.(cv);
            const moving=s.walk||s.shot||s.roofs.some(x=>x>0&&x<1)||E.enemies.some(e=>e.move&&t-e.move.t<(e.move.duration||620)+50);
            if(moving)ve2Kick(90);
            else if(!s.timer)s.timer=setTimeout(()=>{
                s.timer=null;
                if(window._explore3D===E&&E.running&&!E.inCombat&&!s.aim)ve2Kick();
            },Math.max(120,Math.min(2300,s.next-t+30)));
        }
        function bind(E,cv){
            controls(cv,E,null);
            const s=session(E.les);
            clearTimeout(s.timer);s.timer=null;
        }
        function bindFight(cs,cv){controls(cv,null,cs);}
        function board(cs,g,w,h,t){return scene(g,w,h,t,null,cs);}
        function group(E,foe){
            return E.enemies.filter(e=>e!==foe&&e.alive&&(dist(e.cell,foe.cell)<=3||
                PPKraj.isHuman(foe)&&PPKraj.isHuman(e)&&e.alertUntil>performance.now()&&dist(e.cell,foe.cell)<=6&&clear(e.cell,foe.cell))).slice(0,5);
        }
        function exit(E,selected,direct=false){
            if(!E.running||E.inCombat||E.ve2.busy||E._diceBusy||E.exitReached)return;
            cancel(E);
            if(selected&&!passages.includes(selected))return;
            const ports=selected?[selected]:passages;
            const options=ports.map(e=>{
                const goal=direct?e.last:e.gate;
                return {e,goal,n:route(E,goal)?.length??Infinity};
            }).sort((a,b)=>a.n-b.n);
            const best=options[0];
            if(!Number.isFinite(best?.n))return ve2Hint('Cesta je zablokovaná • vyber jiný průchod na mapě');
            go(E,best.goal,null,null,best.e,direct);
        }
        // Po rozhodnutí se normálně projde i zbývající část mapy. Odměna
        // se přizná až za hranicí, jednou, v posledním snímku animace.
        function confirmExit(E,leave){
            const s=session(E.les),e=s.waiting;
            if(!e||!E._exitConfirmPending||E.exitReached||E.inCombat||!eq(E.ve2.hero,e.gate))return;
            s.waiting=null;E._exitConfirmPending=false;E.ve2.busy=false;
            document.querySelector('#cv2 .les-decision')?.remove();
            document.getElementById('cv2')?.classList.remove('les-edge');
            if(leave)exit(E,e,true);
            else{ve2Hint('Zůstáváš na mapě • zelené šipky vedou ven');ve2Kick();}
        }
        function cross(E,s,e,t){
            const v=E.ve2;
            if(E!==window._explore3D||E.inCombat||!E.running||E.exitReached||!eq(v.hero,e.last))return;
            E.edge=PPKraj.side(e);
            s.walk=PPHranice.stride(e,pos(v.hero),v.facing,t,stepDuration);
            v.facing=facing(s.walk.start,s.walk.end,v.facing);v.busy=true;
            document.getElementById('cv2')?.classList.add('les-out');
            window.PPHlasy?.clear(E);
            ve2Kick(90);
        }
        function point(E,p){
            const a=session(E.les).G?.center(p.x,p.y);
            return a&&{x:a.x,y:a.y,z:session(E.les).G.z};
        }

        return {point,init,scenery,sound,reapply,restore,bind,aim,cancel,draw,exit,confirmExit,radar,fight,finish,group,bindFight,board,cover,aiPath};
    }
    // Uložený boj obsahuje pouze identifikátor lokace a herní data.
    // Vykreslování a geometrii po obnovení získáme znovu ze stejného základu.
    function revisionOf(name){
        const previous=state.world?.kraj?.places?.[name];
        if(!previous?.damage||![4,5].includes(previous.revision))return 6;
        // I jediná přemístěná bedna musí mít po návratu stejné souřadnice.
        const changed=Object.values(previous.damage).some(a=>a&&
            (typeof a!=='object'||Object.keys(a).length>0));
        return changed?previous.revision:6;
    }
    function forState(key){
        let map=fields.get(key);
        if(!map){
            const name=key.locationId||key.les?.locationId||'forest_edge';
            const loc=WORLD_LOCATIONS.find(x=>x.id===name)||{id:name};
            // Při načtení starší bitvy musí zůstat souřadnice, terén i poškození shodné.
            const revision=key.les?(key.les.revision||1):revisionOf(name);
            map=build(loc,revision);
            if(key.les?.damage)map.reapply(key);
            fields.set(key,map);
        }
        return map;
    }
    function ready(loc){
        const ground=PPDvur.ground(terrain(loc));
        if(PPDvur.scrap(loc))load('les-srot');
        const modern=revisionOf(loc.id)>=6;
        if(modern)load('les-interier');
        const models=PPDomy.textures(terrain(loc),modern);
        for(const name of caches.keys())if(name.startsWith('les-dum-')&&!models.includes(name))caches.delete(name);
        if(!fieldArt.eco()){
            window.PPPodlozi?.prepare();
            window.PPKulisy?.load();
            const zone=terrain(loc);
            if(zone==='snih'||zone==='zem'||zone==='mocal')window.PPKulisy?.load('haj');
            if(zone==='sopka')window.PPKulisy?.load('teren-boje');
        }
        const layers=[ground,'les-objekty','les-vozidla',...models];
        if(!window.PPTela?.supported)layers.push('les-poutnik');
        layers.push('les-svet');
        load('les-ohen');load('les-vraky');
        window.PPSatna?.preload(load);
        // Nenechávej v telefonu dekódované podklady všech předešlých oblastí.
        for(const name of caches.keys()){
            if(name.startsWith('les-')&&(themes[name.slice(4)]||name==='les-areal'||name==='les-srot'&&!PPDvur.scrap(loc))&&name!==ground)caches.delete(name);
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
            show3DExploration(loc.id);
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
    // Jeden běžný útok ještě před iniciativou. Cenu, zásah, obranu, zkušenosti a výhru
    // vyhodnocuje stejný kód jako u dalších útoků, bez zvláštního přičítání kořisti.
    function opening(cs){
        if(!cs?.les||!cs._pendingOpening)return false;
        delete cs._pendingOpening;
        const object=cs._openingObject;delete cs._openingObject;
        const E=window._explore3D,enemy=E?._pendingEnemy;
        const u=cs.units.find(a=>a.isPlayer&&a.alive);
        const t=cs.units.find(a=>a.team==='enemy'&&a.alive&&enemy&&eq(a,enemy.cell));
        const w=state.equipped?.weapon;
        if(!enemy||enemy.opened||!u||!t||!w?.ammoType)return false;
        if((weaponHasMagazine(w)?u.magazine:getAmmoCount(w.ammoType))<1)return false;
        const burst=cs.burstModeActive;
        cs._openingStrike=true;cs.burstModeActive=false;cs.selectedUnit=u;
        if(!object)cs.log.push('První výstřel • '+t.name+' • před zahájením tahu');
        try {
            if(object){
                if(!PPOkoli.opening(cs,u,object))return false;
            }else playerAttackTarget(t);
            enemy.opened=true;
        }finally{
            delete cs._openingStrike;
            cs.burstModeActive=burst;cs.selectedUnit=null;
            cs._actionInProgress=false;cs._lastPlayerAttackAt=0;
        }
        // I okamžité vítězství musí projít návratem do téže rozehrané lokace.
        if(window.combatState!==cs)return true;
        if(checkCombatEnd()){renderHeroesCombatUI();return true;}
        return false;
    }
    function resume(cs,won=false){
        if(!cs?.les?.trip||cs.combatType!=='explore3d'||window._explore3D)return;
        const map=forState(cs),E=map.restore(cs,won);
        if(!E)return;
        fields.set(E,map);
        window._explore3D=E;
        window._explore3D_returnAfterCombat=window._explore3D_combatStarted=true;
        setupExplore3DCombatHook();
    }
    const reach=w=>typeof w.range==='number'&&w.range>1?w.range:
                w.range==='long'||/sniper|gauss/.test(w.id)?9:
                /shell|fuel/.test(w.ammoType)?4:/9mm|arrow/.test(w.ammoType)?6:7;
    const api={dist,reach,ready,actor,fight,terrain,opening,resume,art:{load,player,turn,facing,ruin,action}};
    for(const action of ['init','bind','aim','cancel','draw','group','exit','confirmExit','point','radar','finish','bindFight','board','aiPath','cover','scenery','sound']){
        api[action]=(owner,...args)=>forState(owner)[action](owner,...args);
    }
    return api;
})();
