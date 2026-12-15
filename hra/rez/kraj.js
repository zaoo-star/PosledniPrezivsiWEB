// Paměť hráčova světa. Ukládají se jen změny proti deterministickému plánu.
// Čas běží i se zavřenou hrou. Zmeškaná období dopočítáme při vstupu.
window.PPKraj=(()=>{
    'use strict';
    const hour=3600000,day=24*hour,find=id=>WORLD_LOCATIONS.find(a=>a.id===id);
    function get(){
        const k=state.world.kraj??={};
        // Některá vzdálená úložiště při zápisu vynechají prázdné objekty.
        k.places??={};k.people??={};return k;
    }
    function place(id){
        const r=get().places[id]??={};
        r.opened??={};r.shelters??=[];r.boxes??={};
        return r;
    }
    const same=(a,b)=>a.x===b.x&&a.y===b.y;
    const hash=id=>Array.from(id).reduce((s,c)=>(Math.imul(s,31)+c.charCodeAt(0))>>>0,17);
    const label={N:'sever',S:'jih',W:'západ',E:'východ'};
    const side=e=>e.dy<0?'N':e.dy>0?'S':e.dx<0?'W':'E';
    function direction(a,b){
        if(!a||!b)return;
        const x=b.x-a.x,y=b.y-a.y;
        if(!x&&!y)return;
        return Math.abs(x)>Math.abs(y)?x<0?'W':'E':y<0?'N':'S';
    }
    const names={wood:'dřevo',metal:'kov',scrap:'šrot',cloth:'látka',electronics:'elektronika',fuel:'benzín',herbs:'byliny'};
    const cost=a=>Object.entries(a).map(([k,n])=>n+'× '+names[k]).join(', ');
    const can=a=>Object.entries(a).every(([k,n])=>Number.isSafeInteger(n)&&n>=0&&state.resources[k]>=n);
    function pay(a){
        if(!can(a))return false;
        for(const [k,n] of Object.entries(a))state.resources[k]-=n;
        return true;
    }
    const car=()=>state.world.kraj?.car;
    function drives(from,to){
        const c=car();
        return !!(c?.enabled&&c.at===from&&to!==from&&state.resources.fuel>=1);
    }
    function depart(from,to){
        if(car()?.trip)delete car().trip;
        if(!drives(from,to)||!pay({fuel:1}))return;
        car().trip={from,to};
    }
    function arrive(from,to){
        if(!to||from===to)return;
        const k=get(),c=k.car;
        k.arrival={id:to,via:direction(find(to),find(from))||null};
        if(c?.trip?.to===to&&c.trip.from===from){
            c.at=to;delete c.trip;
        }
    }
    // Karavana se vrací stejnou cestou. Každý úsek musí být skutečná spojnice.
    let circuit;
    function caravan(now=Date.now()){
        if(!circuit){
            const route=['bucovice','junkyard','old_farm','shelter','water_well','trader_camp','ruined_village','ruined_city','bucovice'];
            circuit=[route[0]];
            for(const to of route.slice(1)){
                const front=[[circuit.at(-1)]],seen=new Set(front[0]);
                for(const path of front){
                    const a=path.at(-1);
                    if(a===to){circuit.push(...path.slice(1));break;}
                    for(const e of WORLD_PATHS){
                        const b=e.from===a?e.to:e.to===a?e.from:null;
                        if(b&&!seen.has(b)){seen.add(b);front.push([...path,b]);}
                    }
                }
            }
            if(circuit.length>1&&circuit[0]===circuit.at(-1))circuit.pop();
        }
        const t=Math.floor(now/(2*hour)),i=t%circuit.length;
        return {id:circuit[i],next:circuit[(i+1)%circuit.length],until:(t+1)*2*hour};
    }
    function exchange(id,discount=0){
        if(caravan().id!==id||state.world.currentLocation!==id||state.world.traveling)return 'Karavana už odjela.';
        const k=get();
        if(k.traded===caravan().until)return 'Obchodník už další benzín nemá.';
        if(!pay({scrap:PPSvet.price()-discount}))return 'Chybí šrot.';
        k.traded=caravan().until;addResource('fuel',1,true);saveGame(true);
        return 'Získáváš litr benzínu.';
    }
    function tradeRow(id){
        const c=caravan();
        if(c.id!==id||state.world.currentLocation!==id||state.world.traveling)return '';
        const known=state.world.visitedLocations?.includes(c.next);
        return '<div class="kr-trade"><strong>Karavana</strong> · '+(known?'Další zastávka je '+_cv2Esc(find(c.next).name):'Brzy vyrazí dál')+
            '<button type="button" onclick="this.parentNode.textContent=PPKraj.exchange(state.world.currentLocation)" '+
            (get().traded===c.until?'disabled>Vyprodáno':' >'+PPSvet.offer())+'</button></div>';
    }
    function neighbors(id,dir){
        const a=find(id),result=new Map();
        for(const e of WORLD_PATHS){
            const to=e.from===id?e.to:e.to===id?e.from:null;
            if(!to||result.has(to))continue;
            const b=find(to);
            if(!b||direction(a,b)!==dir)continue;
            result.set(to,{id:to,name:state.world.visitedLocations?.includes(to)||state.world.revealedLocations?.includes(to)?b.name:'Neznámá lokace ['+b.x+', '+b.y+']',time:e.time});
        }
        return [...result.values()].sort((a,b)=>a.time-b.time);
    }
    function onward(E){
        if(!E.edge||state.world.currentLocation!==E.locationId)return '';
        const routes=neighbors(E.locationId,E.edge);
        if(!routes.length)return '';
        const list=routes.map(a=>'<button type="button" data-way="'+_cv2Esc(a.id)+'" onclick="PPKraj.continueTo(this.dataset.way)">'+_cv2Esc(a.name)+' <b>›</b></button>').join('');
        return '<details class="kr-way"><summary>Cesty dál na '+label[E.edge]+' · '+routes.length+'</summary>'+list+'</details>';
    }
    function continueTo(id){
        if(state.world.traveling||!find(id)||window._explore3D)return;
        closeModal();_exploreAfterQuestPickup();
        if(!document.querySelector('#modal.show'))PPCesta.preview(id);
    }
    // 39 × 57 polí se vejde do 278 bajtů namísto několika tisíc čísel.
    function pack(seen){
        const bits=new Uint8Array(278);
        for(const n of seen)bits[n>>3]|=1<<(n&7);
        return btoa(String.fromCharCode(...bits));
    }
    function unpack(value){
        if(Array.isArray(value))return new Set(value);
        const seen=new Set();
        if(typeof value==='string'&&value.length===372)try{
            const raw=atob(value);
            for(let i=0;i<2223;i++)if(raw.charCodeAt(i>>3)&(1<<(i&7)))seen.add(i);
        }catch{}
        return seen;
    }
    const records=new WeakMap();
    function attach(E,map,restored=false){
        const k=get(),r=place(E.locationId),now=Date.now();
        const {id,houses,dist,objects,passages,damage,solid}=map;
        const x={map,r,E,seen:unpack(r.seen),visible:new Set(),tracks:[],last:null,story:[],mode:'walk',lamp:true};
        records.set(E,x);PPSvet.lamp(x);
        if(!restored&&r.damage&&r.revision===E.les.revision){
            map.reapply({les:{damage:r.damage}});
        }
        r.damage=damage;r.revision=E.les.revision;
        if(!restored){
            const event=Math.floor(now/(6*hour))+hash(E.locationId);
            const away=now-(r.visit||now);
            const entry=k.arrival?.id===E.locationId?k.arrival.via:null;
            const port=passages.find(e=>side(e)===entry&&!solid(e.gate)&&E.enemies.every(a=>dist(a.cell,e.gate)>2));
            if(port){
                E.ve2.hero=port.gate;
                E.ve2.facing=({N:0,S:4,E:6,W:2})[entry];
                x.story.push('Přicházíš '+({N:'ze severu',S:'od jihu',E:'od východu',W:'od západu'})[entry]+'.');
            }
            for(const [key,t] of Object.entries(r.opened))if(!key.startsWith('tunel')&&now-t>=day)delete r.opened[key];
            if(away>=6*hour&&E.lootItems.length>=5){
                const box=E.lootItems[event%E.lootItems.length];
                if(!r.opened[id(box.cell)]){
                    r.opened[id(box.cell)]=now;
                    x.story.push('V prachu jsou cizí stopy. Jednu skrýš někdo vybral.');
                }
            }
            for(const box of E.lootItems)if(r.opened[id(box.cell)])box.old=box.collected=true;
            // Tři povolené návštěvy. Při opakované výpravě přesuň část
            // zásob do jiných, dosažitelných venkovních schránek.
            const reserve=E.lootItems.filter(o=>!o.collected).length;
            if(reserve<4&&E.lootItems.length>=5){
                const free=map.all.filter(p=>!solid(p)&&!map.inner(p)&&!r.opened[id(p)]&&!r.boxes[id(p)]&&
                    dist(p,E.ve2.hero)>4&&passages.every(e=>dist(p,e.gate)>2)&&
                    E.enemies.every(e=>dist(p,e.cell)>2)&&!E.lootItems.some(o=>same(p,o.cell)));
                for(const box of E.lootItems.filter(o=>o.old).slice(0,4-reserve)){
                    if(!free.length)break;
                    const [p]=free.splice((event+free.length*17+id(box.cell)*127)%free.length,1);
                    Object.assign(box,{cell:p,kind:'Bedna',old:false,collected:false});
                }
                x.story.push('Pátrej i mimo domy. Našly se nové zásoby.');
            }
            E.lootRemaining=E.lootItems.filter(o=>!o.collected).length;
            if(away>=day&&E.enemies.length){
                const group=E.enemies.filter(e=>isHuman(e));
                if(group.length>1){
                    const base=group[0].cell;
                    const watch=E.les.revision>=6?map.all.filter(p=>dist(p,base)===3&&
                        E.enemies.every(e=>e===group[1]||dist(p,e.cell)>=3)&&houses.every(h=>dist(p,h.door)>1)):map.near(base);
                    const dest=watch.find(p=>!solid(p)&&dist(p,E.ve2.hero)>3&&!map.inner(p)&&
                        !passages.some(e=>dist(p,e.gate)<2)&&!E.enemies.some(e=>same(p,e.cell))&&!E.lootItems.some(o=>same(p,o.cell)));
                    if(dest){group[1].cell=dest;x.story.push('Dvojice hlídá nový tábor.');r.camp=base;}
                }
            }
            if(away>0&&r.visit&&Object.keys(damage.objects).length)x.story.push('Škody z minulé výpravy jsou pořád vidět.');
            r.visit=now;
            x.event=E.les.event=PPSvet.meet(x)||makeEvent(x,event);
        }else {
            x.event=E.les.event;
            if(x.event){delete x.event.move;delete x.event.next;delete x.event.since;}
        }
        // Přerušený boj používá zmrazené pozice z uložené partie.
        for(const o of E.lootItems)if(o.collected&&o.kind!=='Ostatky')r.opened[id(o.cell)]??=now;
        x.houses=houses;x.objects=objects;
        return x;
    }
    function isHuman(e){
        return !/boss|zombie|ghoul/.test(e.enemyId)&&['stin','hlidka','lapka','vojak','lovec','tulak','hostinsky','kupec','technik','mechanik','vedec','lecitel','zena','postacka'].includes(PPTvorove.model(e.enemyId)?.name);
    }
    function makeEvent(x,n){
        const {map,E,r}=x,a=E.ve2.hero;
        if(!E.lootItems.length||r.done===n)return null;
        const kind=caravan().id===E.locationId?'trade':['help','cache','flee','help','cache','flee','fall','cache'][n%8];
        const p=map.all.find(p=>map.dist(a,p)===4&&!map.solid(p)&&!map.inner(p)&&map.clear(a,p)&&
            !map.passages.some(e=>map.dist(p,e.gate)<2)&&!E.enemies.some(e=>map.dist(p,e.cell)<3)&&!E.lootItems.some(o=>same(p,o.cell)));
        if(!p)return null;
        x.story.push(({trade:'U cesty se zastavila karavana.',help:'Někdo volá o pomoc.',flee:'Po cestě utíká člověk.',fall:'Od domu se ozývá praskání.',cache:'Na zemi se leskne zapadlá brašna.'})[kind]);
        return {kind,cell:p,n};
    }
    function remember(E){
        const x=records.get(E);if(!x)return;
        const {map,r}=x;
        r.seen=pack(x.seen);
        for(const o of E.lootItems)if(o.collected&&o.kind!=='Ostatky')r.opened[map.id(o.cell)]??=Date.now();
        r.visit=Date.now();
    }
    function collect(E,li){
        const x=records.get(E);
        if(!x||!li?.cell||li.kind==='Ostatky')return;
        x.r.opened[x.map.id(li.cell)]=Date.now();
    }
    // I obejitá nebo dosud neobjevená hlídka zůstává na mapě.
    const hostiles=E=>E.enemies.reduce((n,e)=>n+(e.alive?1:0),0);
    function speed(E){
        const x=records.get(E);
        if(!x)return 1;
        if(state.status.energy<3&&x.mode==='run'){x.mode='walk';PPTabor.tag(x);ve2Hint('Dochází ti dech • pokračuješ pěšky');}
        return ({run:.64,crouch:1.75,sneak:1.41,walk:1})[x.mode]*(state.char.hp<state.char.maxHp*.25?1.16:1);
    }
    function foot(E,p,q){
        const x=records.get(E);if(!x)return;
        PPSvet.step(x,q);
        const run=x.mode==='run';
        if(run){state.status.energy=Math.max(0,state.status.energy-.36);PPLes.sound(E,q);}
        x.tracks.push({from:p,cell:q,at:performance.now()});
        if(x.tracks.length>48)x.tracks.shift();
        window.PPObloha?.sound('step',0,run?.34:.17);
    }
    function notice(E,e){
        const x=records.get(E);
        if(!x)return true;
        const {dist,pos,clear}=x.map,p=E.ve2.hero,d=dist(p,e.cell);
        if(d<=1)return true;
        if(x.bait?.until>performance.now()&&x.bait.pack.has(e))return false;
        if(!clear(e.cell,p))return false;
        if(x.mode==='walk'||x.mode==='run'||e.alertUntil>performance.now())return true;
        const a=pos(e.cell),b=pos(p),angle=(e.facing||0)*Math.PI/4;
        const facing=(b.x-a.x)*Math.sin(angle)+(b.y-a.y)*1.84*Math.cos(angle);
        return facing>0&&(x.mode!=='crouch'||x.lamp&&night());
    }
    const night=()=>state.time.hours<6||state.time.hours>=20;
    function sight(E){
        const x=records.get(E);if(!x)return;
        const {id,valid,dist,clear,pos,zone}=x.map,p=E.ve2.hero;
        const dark=night()||zone==='dul'||zone==='laborator',range=dark?(x.lamp?8:4):10;
        const key=[id(p),range,dark?E.ve2.facing:0,x.lamp].join(',');
        if(x.last===key)return;
        x.last=key;x.visible.clear();
        const a=pos(p),angle=(E.ve2.facing||0)*Math.PI/4;
        for(let y=p.y-range;y<=p.y+range;y++)for(let u=p.x-range-1;u<=p.x+range+1;u++){
            const q={x:u,y};if(!valid(q))continue;
            const n=dist(p,q);if(n>range||n>1&&!clear(p,q))continue;
            if(dark&&n>4){
                const b=pos(q),dx=b.x-a.x,dy=(b.y-a.y)*1.84;
                if(dx*Math.sin(angle)+dy*Math.cos(angle)<Math.hypot(dx,dy)*.77)continue;
            }
            x.visible.add(id(q));x.seen.add(id(q));
        }
    }
    function visible(E,p){
        const x=records.get(E);
        return !x||!x.last||x.visible.has(x.map.id(p));
    }
    function morale(cs,u){
        // Ústup může nastat jen u řadových protivníků zapojených v této výpravě.
        if(cs?.combatType!=='explore3d'||!cs.les?.trip||!u.alive||u.team!=='enemy'||u.isBoss||
            u.isWorldBoss||u.isRaidBoss||u.confused||u.left||u.hp<=0||!(u.hp<=u.maxHp*.18))return false;
        const foes=cs.units.filter(a=>a.team==='enemy'),index=foes.indexOf(u);
        const e=cs.les.trip.enemies[cs.les.trip.group[index]];
        if(!e||!isHuman(e)||e.isBoss||!foes.some(a=>a!==u&&a.alive)&&u.hp>u.maxHp*.1)return false;
        u.left=foes.some(a=>a!==u&&a.alive)?'flee':'yield';
        e.left=u.left;u.alive=false;u.actionsLeft=0;
        if(u.left==='yield')window.PPParta?.remember('peace');
        cs.log.push(u.name+(u.left==='yield'?' se vzdává.':' utíká z boje.'));
        return true;
    }
    function show(E){
        const x=records.get(E);if(!x)return;
        for(const text of x.story)add3DLog(text);
        if(x.story.length)ve2Hint(x.story.at(-1));
        x.story=[];
    }
    return {get,place,hostiles,morale,attach,remember,collect,show,view:e=>records.get(e),car,drives,depart,arrive,exchange,tradeRow,caravan,side,neighbors,onward,continueTo,
        cost,pay,can,night,notice,visible,sight,foot,speed,isHuman,hour,day};
})();
