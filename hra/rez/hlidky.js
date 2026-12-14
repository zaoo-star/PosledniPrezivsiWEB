// Záměry a uběhlý čas žijí v právě otevřené scéně. Do uloženého boje
// přecházejí jen běžné údaje protivníků a jejich skutečná pole.
window.PPHlidky=(()=>{
    'use strict';
    const kinds={
        vez:'fixed',stroj:'machine',dron:'machine',chodec:'lost',obr:'lost',kralovna:'lost',
        krysa:'shy',kocka:'shy',zaba:'shy',ryba:'shy',vran:'shy',netopyr:'shy',
        pes:'hunter',divoky:'hunter',vlk:'hunter',bestie:'hunter',jester:'hunter',
        medved:'hunter',hydra:'hunter',pavouk:'hunter',had:'hunter',cerv:'hunter'
    };
    // Délka jednoho kroku, rozsah jedné cesty, vzdálenost od vlastního území.
    const profiles={
        human:[534,5,9],shy:[339,4,7],hunter:[406,6,10],
        lost:[846,4,9],machine:[543,6,9],fixed:[0,0,0]
    };
    function create(map,seed){
        const {id,dist,near,pos,facing,clear,solid,lane,inner,pit,objects,gates,houses,home,damage}=map;
        const minds=new WeakMap();
        const excluded=new Set();
        for(const q of [...gates,...houses.map(h=>h.door)]){
            excluded.add(id(q));for(const n of near(q))excluded.add(id(n));
        }
        let sound=null;
        function newMind(e,i,t){
            const name=window.PPTvorove?.model(e.enemyId)?.name||'lapka';
            const kind=kinds[name]||(/zombie|ghoul/.test(e.enemyId)?'lost':'human');
            const [pace,range,radius]=profiles[kind];
            // Vlastní generátor neovlivní kořist, hody, počasí ani rozmístění mapy.
            let n=(seed^Math.imul(i+1,2654435761)^id(e.cell))>>>0;
            const rand=()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
            const m={kind,range,radius,rand,pace:pace*(.89+rand()*.21),origin:e.cell,
                due:t+280+rand()*1380,action:'scan',track:[],last:[],stride:0,turn:0,watch:0};
            minds.set(e,m);return m;
        }
        function face(e,p){
            if(p)e.facing=facing(pos(e.cell),pos(p),e.facing);
        }
        function signal(p,loud=false){
            sound={cell:{x:p.x,y:p.y},loud,range:loud?10:6};
        }
        function rest(e,m,t,action,target){
            m.action=action;m.track=[];
            m.due=t+(action==='rest'?3800:action==='alert'?860:1250)+m.rand()*(action==='rest'?3600:1890);
            if(target)face(e,target);
            else e.facing=((e.facing??0)+(m.rand()<.5?7:1))%8;
        }
        function hazards(E){
            const avoid=new Set(E.lootItems.filter(o=>!o.collected).map(o=>id(o.cell)));
            const focus=new Map();
            for(const o of objects){
                if(o.wall)continue;
                if(o.gone){
                    if(PPTeren.heat(damage.fires[o.key])>0)avoid.add(id(o));
                }else if(o.p.fire&&!damage.out[o.key])avoid.add(id(o));
                else if([7,31,32,33,34,35,'storage','market','workshop','well'].includes(o.i))focus.set(id(o),o);
            }
            for(const o of E.lootItems)if(!o.collected)focus.set(id(o.cell),o.cell);
            return {avoid,focus};
        }
        // Návrat po útěku z boje používá ve2.trail. Zvířata smějí vyšetřit
        // jen čerstvý hráčův otisk. Cizí tlapky ani starší část téže stopy je nevedou zpět.
        function scent(x,e,m,t,wet){
            const life=wet?7000:18000;
            if(!x)return;
            for(let i=x.tracks.length-1;i>=0;i--){
                const a=x.tracks[i];
                if(a.other||a.at>t||t-a.at>=life||a.at<=(m.checkedAt??-1))continue;
                const p=a.from,d=dist(p,e.cell);
                if(d>6||inner(p)||solid(p)||dist(p,x.E.ve2.hero)<=2)continue;
                m.checkedAt=a.at;
                if(d>1&&!excluded.has(id(p))){
                    m.followUntil=a.at+life;
                    return p;
                }
                break;
            }
        }
        const dog=e=>e.alive&&!e.isBoss&&(e.enemyId==='wild_dog'||e.enemyId==='mutant_dog');
        const dogsNear=(E,from)=>E.enemies.filter(e=>dog(e)&&dist(e.cell,from)<=6);
        // Hledání po sousedních polích. I při lákání zůstávají zdi a obsazená pole neprůchodná.
        function reach(start,max,free){
            const first={cell:start,steps:0};
            const nodes=new Map([[id(start),first]]);
            for(const a of nodes.values()){
                if(a.steps>=max)continue;
                for(const p of near(a.cell)){
                    const k=id(p);
                    if(nodes.has(k)||!free(p))continue;
                    nodes.set(k,{cell:p,steps:a.steps+1,first:a.first||p});
                }
            }
            return nodes;
        }
        const patrolGround=q=>!inner(q)&&!solid(q)&&!pit(q)&&!excluded.has(id(q))&&dist(home,q)>1;
        function baitPlan(E,from){
            const dogs=dogsNear(E,from);
            if(!dogs.length)return null;
            const {avoid}=hazards(E),x=PPKraj.view(E);
            if(x?.event&&!x.event.done)avoid.add(id(x.event.cell));
            for(const e of E.enemies)if(e.alive&&!dogs.includes(e)){
                avoid.add(id(e.cell));if(e.move)avoid.add(id(e.move.from));
            }
            const free=q=>patrolGround(q)&&!avoid.has(id(q))&&dist(q,E.ve2.hero)>2;
            const paths=dogs.map(e=>reach(e.cell,11,free));
            // Z okna u vchodu nebo z místa hráče. Přednost má místo stranou
            // od cesty k nejbližšímu východu, k němuž doběhne co nejvíc psů.
            const gate=gates.reduce((a,b)=>dist(a,from)<dist(b,from)?a:b);
            let best=null,score=-Infinity;
            for(const {cell} of reach(from,6,p=>!solid(p)&&!inner(p)).values()){
                const d=dist(cell,from);
                if(d<4||!free(cell)||!clear(from,cell)||dogs.some(e=>dist(e.cell,cell)<2))continue;
                const ring=near(cell).filter(free),approaches=new Set();
                const pack=new Set();let cost=0;
                for(let i=0;i<dogs.length;i++){
                    const way=paths[i].get(id(cell));if(!way)continue;
                    pack.add(dogs[i]);cost+=way.steps;
                    for(const q of ring)if(paths[i].get(id(q))?.steps===way.steps-1)approaches.add(id(q));
                }
                // Každý pes potřebuje své místo. Při více psech upřednostni
                // různé přístupy, aby první nezůstal stát v úzkém průchodu.
                if(!pack.size||ring.length<pack.size)continue;
                const access=Math.min(pack.size,approaches.size);
                const value=pack.size*1000+access*60+dist(cell,gate)*3+d*2-cost;
                if(value>score){best={cell,pack,from};score=value;}
            }
            return best;
        }
        function divert(E,plan,t){
            const x=PPKraj.view(E);
            const hint=plan.pack.size===1?'Počkej, až pes odběhne za masem.':'Počkej, až psi odběhnou za masem.';
            x.bait={...plan,start:t,until:t+15000,hint};
            for(const e of plan.pack){
                const m=minds.get(e)||newMind(e,E.enemies.indexOf(e),t);
                m.checkedAt=t;m.due=t;m.track=[];m.followUntil=0;m.event=null;
            }
            x.map.session(E.les).next=0;
            return hint;
        }
        function waitInside(E,door,t){
            const x=PPKraj.view(E);
            x.quiet={door,until:t+6000};
            x.map.session(E.les).next=0;
            add3DLog('Tiše čekáš, až se uvolní vchod.');
        }
        function distractions(E,t){
            const x=PPKraj.view(E);
            if(!x)return;
            const bait=x.bait;
            if(bait){
                const expired=t>=bait.until;
                if(expired||!bait.arrived&&[...bait.pack].every(e=>!e.move&&dist(e.cell,bait.cell)<=1)){
                    const line=expired?'Maso už psy neláká.':'Maso zabralo. Projdi s odstupem.';
                    if(document.getElementById('ve2hint')?.textContent===bait.hint)ve2Hint(line);
                    if(expired){x.bait=null;add3DLog(line);}
                    else{bait.arrived=true;bait.hint=line;}
                }
            }
            const wait=x.quiet;if(!wait)return;
            const left=Math.ceil((wait.until-t)/1000);
            if(left<=0){
                x.quiet=null;
                // Až po dokončení čekání psi ztratí stopu. Zrušení nabídky
                // ani krátké klepnutí na čekání hráče před hlídkami neskryje.
                for(const e of E.enemies){
                    const m=minds.get(e);
                    if(m?.wait!==wait)continue;
                    m.checkedAt=wait.until;
                    m.watch=Math.max(m.watch,wait.until+2500);
                    m.avoidUntil=wait.until+2500;
                }
                const close=E.enemies.some(e=>e.alive&&dist(e.cell,wait.door)<=3);
                const line=close?'Někdo je pořád u vchodu.':'U vchodu je teď klid. Rozhlédni se.';
                ve2Hint(line);add3DLog(line);
            }else if(wait.left!==left){
                wait.left=left;ve2Hint('Tiše čekáš • '+left+' s • pohybem přerušíš');
            }
        }
        // Krátké hledání po průchozích sousedech. Překážky se kontrolují znovu
        // před každým krokem, takže chování reaguje i na změny během průzkumu.
        function plan(E,e,m,t,allowed,focus,event){
            const hero=E.ve2.hero,night=state.time.hours<6||state.time.hours>=20;
            const wet=PPTeren.wet(),n=dist(hero,e.cell);
            const {kind,rand,origin}=m;
            const current=PPKraj.view(E);
            const senseRange=night?current?.lamp?6:4:5;
            const quiet=current?.quiet;
            const leaveDoor=quiet&&!event&&dist(quiet.door,e.cell)<=5;
            const detected=!quiet&&t>=m.watch&&n<=senseRange&&clear(e.cell,hero)&&PPKraj.notice(E,e);
            if(current&&kind==='human'&&(event||detected)&&!event?.relay){
                e.alertUntil=t+7500;
                for(const other of E.enemies){
                    if(!other.alive||other===e||dist(e.cell,other.cell)>6||!PPKraj.isHuman(other))continue;
                    const ally=minds.get(other)||newMind(other,E.enemies.indexOf(other),t);
                    ally.event={cell:event?.cell||hero,relay:true};ally.due=t;
                    other.alertUntil=t+7600;
                }
                if(!event)PPHlasy.speak(E,e,'Hej! Pojď sem!',1);
            }
            const retreat=kind==='shy'&&(event||detected);
            m.followUntil=0;
            let goal=event?.cell,action='scan',target=null;
            if(event||detected){
                m.watch=t+7800+rand()*5000;
                if(!retreat&&!event&&kind!=='hunter'&&kind!=='lost'){
                    rest(e,m,t,'alert',hero);return;
                }
                goal??=hero;
            }else if(leaveDoor){
                // Při klidu hlídka pokračuje dál, nezkoumá vchod stále znovu.
                goal=quiet.door;
            }else if(kind==='hunter'){
                const animal=current&&E.enemies.find(a=>a.alive&&a!==e&&dist(a.cell,e.cell)<=6&&
                    minds.get(a)?.kind==='shy'&&clear(e.cell,a.cell));
                if(animal){
                    const prey=minds.get(animal);
                    if(dist(e.cell,animal.cell)===1&&!animal.move&&dist(animal.cell,hero)>3&&
                        ![current.map.session(E.les).foe,current.map.session(E.les).touchActor].includes(animal)){
                        animal.alive=false;
                        E.lootItems.push({kind:'Ostatky',art:animal.enemyId,cell:animal.cell,locked:false,collected:false});
                        E.lootRemaining++;ve2Status();rest(e,m,t,'sniff',animal.cell);return;
                    }
                    prey.event={cell:e.cell};prey.due=t;goal=animal.cell;
                }else if(!quiet)goal=scent(current,e,m,t,wet);
            }
            if(!goal&&m.turn&&rand()<(wet?.3:.12)&&kind!=='machine'&&kind!=='lost'){
                rest(e,m,t,'rest');m.turn=0;return;
            }
            const limit=retreat||goal?m.range:2+Math.floor(rand()*(m.range-1));
            const radius=Math.max(m.radius,dist(e.cell,origin)-1);
            const front=[{cell:e.cell,depth:0}],seen=new Set([id(e.cell)]);
            let best,score=-Infinity;
            for(const parent of front){
                if(parent.depth>=limit)continue;
                for(const q of near(parent.cell)){
                    const key=id(q);
                    if(seen.has(key))continue;
                    seen.add(key);
                    if(!allowed(q)||dist(q,origin)>radius)continue;
                    const node={cell:q,depth:parent.depth+1,prev:parent};
                    front.push(node);
                    const ring=near(q),item=ring.map(id).find(k=>focus.has(k));
                    const shelter=ring.some(solid),street=lane(q);
                    let value=rand()*2.2+node.depth*.58-(m.last.includes(key)?3.4:0);
                    if(dist(q,origin)>m.radius-2)value-=1.4;
                    if(goal)value+=retreat||leaveDoor?dist(q,goal)*3+(shelter?1:0):-dist(q,goal)*3;
                    else if(kind==='shy')value+=shelter?1.9:0;
                    else if(kind==='machine')value+=street?2.8:0;
                    else if(kind==='human')value+=(street?.96:0)+(item!=null?2.6:0);
                    else if(kind==='hunter')value+=item!=null?1.65:0;
                    else if(kind==='lost')value+=dist(q,origin)*.09;
                    if(!goal&&wet&&shelter)value+=1.8;
                    if(value<=score)continue;
                    best=node;score=value;
                    target=goal||focus.get(item);
                    action=retreat?'rest':event?'alert':kind==='hunter'||kind==='shy'?'sniff':
                        kind==='lost'?'rest':kind==='human'&&item!=null?'search':'scan';
                }
            }
            if(!best){rest(e,m,t,'scan',goal);return;}
            for(let u=best;u.prev;u=u.prev)m.track.unshift(u.cell);
            m.turn++;m.after=action;m.target=target;
            m.fast=retreat||!!event;
        }
        function tick(E,s,t){
            distractions(E,t);
            const view=PPKraj.view(E),quiet=view?.quiet,bait=view?.bait;
            const hero=E.ve2.hero;
            const occupied=new Set();
            for(const e of E.enemies)if(e.alive){
                occupied.add(id(e.cell));
                if(e.move)occupied.add(id(e.move.from));
            }
            const soon=[hero,s.walk?.to,...E.ve2.route.slice(0,3)].filter(Boolean);
            const route=new Set(E.ve2.route.map(id));
            let sites,delay=quiet?Math.min(250,quiet.until-t):bait?Math.min(500,bait.until-t):750;
            const ping=sound;sound=null;
            for(const [i,e] of E.enemies.entries()){
                if(!e.alive)continue;
                const m=minds.get(e)||newMind(e,i,t);
                const drawn=bait?.pack.has(e);
                if(m.followUntil&&m.followUntil<=t){
                    m.track=[];m.followUntil=0;m.target=null;
                }
                if(quiet&&m.wait!==quiet&&m.kind!=='fixed'&&dist(quiet.door,e.cell)<=6){
                    m.wait=quiet;m.track=[];m.followUntil=0;
                    m.due=t+900;
                }
                if(ping&&dist(e.cell,ping.cell)<=ping.range)m.event=ping;
                if(PPKraj.view(E)&&m.kind==='human'&&!m.event&&!e.move&&t>(m.investigate||0)){
                    const body=E.lootItems.find(o=>o.kind==='Ostatky'&&!o.collected&&dist(o.cell,e.cell)<6&&clear(e.cell,o.cell));
                    const hazard=damage.marks.find(q=>dist(e.cell,q)<4)||objects.find(o=>o.gone&&o.wall&&dist(e.cell,o)<4);
                    const fire=objects.find(o=>!o.wall&&dist(e.cell,o)<4&&(o.p.fire&&!damage.out[o.key]&&!o.gone||PPTeren.heat(damage.fires[o.key])>0));
                    if(body||hazard||fire){
                        m.investigate=t+32500;m.event={cell:body?.cell||fire||hazard,relay:true};m.due=t;
                        if(PPKraj.visible(E,e.cell))PPHlasy.speak(E,e,body?'Kdo ho tady nechal?':fire?'Hoří! Pozor!':'Tady to někdo zboural.',0);
                    }
                }
                if(e.move){
                    const end=e.move.t+(e.move.duration||620);
                    if(t<end){delay=Math.min(delay,end-t);continue;}
                    m.stride=((e.move.stride||0)+(e.move.length||1))%1;
                    delete e.move;
                    if(!drawn&&!m.track.length&&!m.event)rest(e,m,t,m.after||'scan',m.target);
                    else m.due=Math.max(t-42,end);
                }
                if(s.foe===e||s.seek===e||s.waitFor===e||s.touchActor===e)continue;
                if(!drawn&&!m.event&&t<m.due){delay=Math.min(delay,m.due-t);continue;}
                const event=m.event;m.event=null;
                if(m.kind==='fixed'){
                    rest(e,m,t,event?'alert':'scan',event?.cell||hero);
                    continue;
                }
                sites??=hazards(E);
                const eventCell=PPKraj.view(E)?.event;
                if(eventCell&&!eventCell.done)sites.avoid.add(id(eventCell.cell));
                // Hlídka, která už odešla od dveří, se hned neotočí zpátky.
                const door=!drawn&&!event&&(quiet||t<m.avoidUntil&&m.wait)?.door;
                const passed=door&&dist(door,e.cell)>4;
                const allowed=q=>!occupied.has(id(q))&&!sites.avoid.has(id(q))&&!route.has(id(q))&&
                    (!passed||dist(q,door)>4)&&patrolGround(q)&&soon.every(a=>dist(a,q)>2);
                if(drawn){
                    // Každý pes hledá vlastní cestu. Nemůže projít dalším psem ani hrdinou.
                    m.track=[];m.target=bait.cell;m.fast=true;m.after='sniff';
                    if(dist(e.cell,bait.cell)>1){
                        const ways=reach(e.cell,12,allowed);
                        const next=near(bait.cell).map(p=>ways.get(id(p))).filter(Boolean).sort((a,b)=>a.steps-b.steps)[0];
                        if(next?.first)m.track.push(next.first);
                    }
                    if(!m.track.length){
                        m.action='sniff';m.due=t+250;face(e,bait.cell);continue;
                    }
                }else if(event||!m.track.length||!allowed(m.track[0])||dist(e.cell,m.track[0])!==1){
                    m.track=[];plan(E,e,m,t,allowed,sites.focus,event);
                }
                if(m.track.length){
                    const q=m.track.shift(),a=pos(e.cell),b=pos(q),length=Math.hypot(a.x-b.x,(a.y-b.y)*1.9)/64;
                    const duration=Math.max(210,m.pace*length*(m.fast?.74:1));
                    const start=event?t:Math.max(t-42,m.due);
                    e.move={from:e.cell,was:e.facing,t:start,duration,stride:m.stride,length};
                    face(e,q);
                    m.last.push(id(e.cell));if(m.last.length>10)m.last.shift();
                    e.cell=q;occupied.add(id(q));m.action='walk';m.due=start+duration;
                }
                delay=Math.min(delay,m.due-t);
            }
            s.next=t+Math.max(1,delay);
        }
        function reset(E){
            sound=null;
            const x=PPKraj.view(E);
            if(x){x.bait=null;x.quiet=null;}
            for(const e of E.enemies){delete e.move;minds.delete(e);}
        }
        return {tick,signal,reset,waitInside,divert,dogsNear,baitPlan,activity:e=>minds.get(e)?.action};
    }
    return {create};
})();
