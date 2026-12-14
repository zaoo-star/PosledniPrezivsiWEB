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
        // Krátké hledání po průchozích sousedech. Překážky se kontrolují znovu
        // před každým krokem, takže chování reaguje i na změny během průzkumu.
        function plan(E,e,m,t,allowed,focus,event){
            const hero=E.ve2.hero,night=state.time.hours<6||state.time.hours>=20;
            const wet=PPTeren.wet(),n=dist(hero,e.cell);
            const {kind,rand,origin}=m;
            const current=PPKraj.view(E);
            const reach=night?current?.lamp?6:4:5;
            const detected=t>=m.watch&&n<=reach&&clear(e.cell,hero)&&PPKraj.notice(E,e);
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
            let goal=event?.cell,action='scan',target=null;
            if(event||detected){
                m.watch=t+7800+rand()*5000;
                if(!retreat&&!event&&kind!=='hunter'&&kind!=='lost'){
                    rest(e,m,t,'alert',hero);return;
                }
                goal??=hero;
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
                }else goal=E.ve2.trail.find(a=>dist(a,e.cell)<=6&&dist(a,hero)>2);
            }
            if(!goal&&m.turn&&rand()<(wet?.3:.12)&&kind!=='machine'&&kind!=='lost'){
                rest(e,m,t,'rest');m.turn=0;return;
            }
            const limit=retreat||goal?m.range:2+Math.floor(rand()*(m.range-1));
            const front=[{cell:e.cell,depth:0}],seen=new Set([id(e.cell)]);
            let best,score=-Infinity;
            for(const parent of front){
                if(parent.depth>=limit)continue;
                for(const q of near(parent.cell)){
                    const key=id(q);
                    if(seen.has(key))continue;
                    seen.add(key);
                    if(!allowed(q)||dist(q,origin)>m.radius)continue;
                    const node={cell:q,depth:parent.depth+1,prev:parent};
                    front.push(node);
                    const ring=near(q),item=ring.map(id).find(k=>focus.has(k));
                    const shelter=ring.some(solid),street=lane(q);
                    let value=rand()*2.2+node.depth*.58-(m.last.includes(key)?3.4:0);
                    if(dist(q,origin)>m.radius-2)value-=1.4;
                    if(goal)value+=retreat?dist(q,goal)*3+(shelter?1:0):-dist(q,goal)*3;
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
            const hero=E.ve2.hero;
            const occupied=new Set();
            for(const e of E.enemies)if(e.alive){
                occupied.add(id(e.cell));
                if(e.move)occupied.add(id(e.move.from));
            }
            const soon=[hero,s.walk?.to,...E.ve2.route.slice(0,3)].filter(Boolean);
            const route=new Set(E.ve2.route.map(id));
            let sites,delay=750;
            const ping=sound;sound=null;
            for(const [i,e] of E.enemies.entries()){
                if(!e.alive)continue;
                const m=minds.get(e)||newMind(e,i,t);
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
                    if(!m.track.length&&!m.event)rest(e,m,t,m.after||'scan',m.target);
                    else m.due=Math.max(t-42,end);
                }
                if(s.foe===e||s.seek===e||s.waitFor===e||s.touchActor===e)continue;
                if(!m.event&&t<m.due){delay=Math.min(delay,m.due-t);continue;}
                const event=m.event;m.event=null;
                if(m.kind==='fixed'){
                    rest(e,m,t,event?'alert':'scan',event?.cell||hero);
                    continue;
                }
                sites??=hazards(E);
                const eventCell=PPKraj.view(E)?.event;
                if(eventCell&&!eventCell.done)sites.avoid.add(id(eventCell.cell));
                const allowed=q=>!solid(q)&&!occupied.has(id(q))&&!excluded.has(id(q))&&!sites.avoid.has(id(q))&&
                    !route.has(id(q))&&!pit(q)&&!inner(q)&&dist(home,q)>1&&soon.every(a=>dist(a,q)>2);
                if(event||!m.track.length||!allowed(m.track[0])||dist(e.cell,m.track[0])!==1){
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
            for(const e of E.enemies){delete e.move;minds.delete(e);}
        }
        return {tick,signal,reset,activity:e=>minds.get(e)?.action};
    }
    return {create};
})();
