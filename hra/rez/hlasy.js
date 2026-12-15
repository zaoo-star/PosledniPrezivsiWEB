// Jedna promluva na scénu. Polohy, časovače ani DOM se nedostanou do uloženého boje.
window.PPHlasy=(()=>{
    'use strict';
    const scenes=new WeakMap(),last=new Map();
    const quiet=()=>!!state.settings?.disableExploreSpeech;
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    function pick(key,lines){
        const i=last.has(key)?(last.get(key)+1)%lines.length:Math.floor(performance.now())%lines.length;
        last.set(key,i);return lines[i];
    }
    function clear(owner){
        const s=scenes.get(owner);
        if(!s?.line)return;
        clearTimeout(s.line.timer);
        s.line.el?.remove();s.line=null;
    }
    function speak(owner,who,text,priority=0){
        const combat=!!owner.units;
        if(!text||(combat?state.settings?.disableCombatNotifs:quiet()))return false;
        if(combat?owner!==window.combatState:owner!==window._explore3D||owner.inCombat)return false;
        if(!scenes.has(owner))scenes.set(owner,{next:0});
        const s=scenes.get(owner),now=performance.now();
        // Drobné postřehy mají pauzu. Výsledek prohledání má vždy přednost.
        if(!priority&&now<s.next)return false;
        if(combat&&s.line&&now-s.line.at<850&&priority<=s.line.priority)return false;
        clear(owner);
        // Přeložit celou větu před měřením, zalomením a kreslením po řádcích.
        if(window.ppT)text=window.ppT(text);
        const duration=combat?clamp(text.length*65,2350,3200):clamp(text.length*80,priority===3?4650:3300,4900);
        const line=s.line={who,text,priority,at:now,duration,until:now+12000};
        s.next=now+12500;
        // Hláška nesmí vypršet během načítání scény. Záložní časovač ji
        // uklidí i v případě, že se mluvčí do výřezu vůbec nedostane.
        line.expire=()=>{if(s.line===line)clear(owner);};
        line.timer=setTimeout(line.expire,12000);
        if(combat){
            const v=s.lastFight;
            if(v?.cv.isConnected&&v.list.some(a=>a.u===who))fight(owner,v.cv,v.G,v.list,v.floats);
            _cv2Kick(180);
        }else {
            // Během načítání modelů může být další snímek opožděný. Nález se
            // vykreslí rovnou v poslední známé poloze a při pohybu ji opraví mapa.
            const v=s.lastView;
            if(v?.cv.isConnected&&who===null)map(owner,v.cv,v.G,v.figures);
            ve2Kick(500);
        }
        return true;
    }

    const place={
        zem:['V tomhle tichu je slyšet každej krok.','Kam se poděli všichni ptáci?'],
        pole:['Tady se kdysi muselo dobře žít.','Snad tu po sklizni něco zbylo.'],
        snih:['V tom sněhu po mně zůstanou stopy.','Už ani necítím prsty.'],
        sopka:['I přes podrážky to pálí.','Popel mezi zubama. Paráda.'],
        mocal:['Radši nechci vědět, co mi čvachtá v botě.','Dýchat mělce. A hlavně nic nepít.'],
        dul:['To jsou moje kroky, nebo tu někdo je?','Snad ten strop ještě chvíli vydrží.'],
        mesto:['Za každým oknem může někdo být.','Tolik oken a nikde ani záclona.'],
        pristav:['Pořád je tu cítit nafta.','Co asi zůstalo pod hladinou?'],
        pevnost:['Nejdřív si najdu cestu ven.','Tady asi návštěvy nečekají.'],
        tovarna:['Ten pach oleje už z bundy nedostanu.','Hlavně o nic nezakopnout. Bude to slyšet.'],
        laborator:['Na nic tu nesahám holou rukou.','Jestli tu zbyly léky, chci je najít.'],
        hrbitov:['Jen projdu. Slibuju.','Tady by člověk čekal větší klid.'],
        pustina:['Písek už mám i v uších.','Tak co tu zbylo pro mě?'],
        junkyard:['Pepa by se tu vyřádil.','Tolik aut. A domů se zas půjde pěšky.','Jestli je někde šrot, tak tady.']
    };
    const remarks={
        hurt:['Tohle chce obvaz. A chvíli klidu.','Ještě kousek. Pak si musím odpočinout.'],
        win:['Tak. Teď se tu porozhlídnu.','Konečně slyším vlastní dech.'],
        escape:['Uf. Příště to vezmu oklikou.','Tak blízko už nepůjdu.'],
        pit:['Odtud mi kouká sotva hlava.','Dobrý úkryt. Horší bude vylézt.'],
        lock:['Zámek. No jistě.','Co tak asi stojí za to zamykat?'],
        fire:['O láhev míň. Aspoň už to nehoří.','Tak. Až to vychladne, mrknu se tam.'],
        rubble:['Teď už tu snad nezakopnu.','Prach až za ušima.'],
        cabinet:['Ještě kouknu do skříně.','Co asi schovávají v té skříni?'],
        last:['Tady už mám hotovo. Kudy ven?','Všechno prohledáno. Čas najít východ.']
    };
    function enter(E,zone){
        const key=place[E.locationId]?E.locationId:zone;
        speak(E,null,pick(key,place[key]||place.pustina));
    }
    function remark(E,key,important=false){
        if(!important&&performance.now()<(scenes.get(E)?.next||0))return;
        speak(E,null,pick(key,remarks[key]),important?1:0);
    }
    const empty={
        broken:['Křup. Tak tohle už nespravím.','Sakra. Uvnitř je všechno na kusy.'],
        jam:['Ani se nehne. Ten zámek je v háji.','Zaseklo se to. Nadobro.'],
        key:['Klíč nikde. Kam ho jen schovali?','Tady klíč není. Zkusím to pak.'],
        blast:['Au! Ta truhla mi málem vzala ruku.','No výborně. Zbyl jenom kouř.'],
        leave:['Nechám to radši na jindy.','Za to riziko mi to teď nestojí.'],
        nothing:['Ani šroubek.','Tady už někdo byl.','Prach. A pod ním další prach.']
    };
    const goods={
        scrap:['Kus šrotu','kusy šrotu','kusů šrotu','Pepa z toho něco vykouzlí.','To se v dílně neztratí.'],
        leather:['Kus kůže','kusy kůže','kusů kůže','Z toho bude řemen.','Na boty se to hodí.'],
        cloth:['Kus látky','kusy látky','kusů látky','Konečně si zašiju rukáv.','To se bude hodit na záplaty.'],
        chemicals:['Chemikálie','dávky chemikálií','dávek chemikálií','Hlavně to nevylít.','Tohle dám dál od jídla.'],
        electronics:['Elektronika','kusy elektroniky','kusů elektroniky','Snad to ještě funguje.','Tohle v osadě ocení.']
    };
    const words=['','Jeden','Dva','Tři','Čtyři','Pět','Šest','Sedm','Osm','Devět'];
    function findText(li,items){
        // Stejné položky z více hodů se sčítají jen v řeči, odměny se nemění.
        const group=new Map();
        for(const it of items){
            const key=it.id||it.name;
            if(!key)continue;
            if(!group.has(key))group.set(key,{...it,total:0});
            group.get(key).total+=Number(it.count)||1;
        }
        const all=[...group.values()];
        if(!all.length)return pick('nothing',empty.nothing);
        const it=all.find(i=>['legendary','epic','rare'].includes(i.rarity))||all[0];
        if(window.ppT){
            const tr=window.ppT, g=goods[it.id], n=it.total;
            const what=g ? (n===1 ? tr(g[0]) : n+' '+tr(g[2])) :
                (n>1?n+'× ':'')+tr(it.name||'Něco užitečného');
            if(all.length>1){
                const other=tr(all.find(i=>i!==it)?.name);
                return what+(other && other.length+what.length<=40?'! And '+other+'.':'! And that’s not all.');
            }
            if(it.effect==='thirst'&&state.status?.thirst<30)return what+'! My throat’s bone dry.';
            if(it.effect==='hunger'&&state.status?.hunger<30)return what+'! My stomach’s growling.';
            if(it.effect==='heal'&&state.char.hp<state.char.maxHp*.4)return what+'! Just what I need.';
            const place=li.kind==='Ostatky'?'by the remains':li.kind==='Skříň'?'in the cabinet':li.locked?'in the chest':'in the crate';
            const ends=g?[tr(g[3]),tr(g[4])]:it.ammoType?['I’ll take it all.','I’m not sharing this.']:['I’ll keep that.','That’ll come in handy.'];
            return what+pick('find',['! Just lying '+place+'…','. '+ends[0],'. Didn’t expect to find that '+place+'.','. '+ends[1]]);
        }
        const n=it.total,g=goods[it.id],two=n===2&&it.id==='chemicals'?'Dvě':words[n]||n;
        let what=it.name||'Něco užitečného';
        if(g)what=n===1?g[0]:two+' '+g[n<5?1:2];
        else if(it.ammoType==='arrow')what=n===1?'Šíp':two+(n<5?' šípy':' šípů');
        else if(it.ammoType==='9mm'||it.ammoType==='shell')what=n===1?'Náboj':two+(n<5?' náboje':' nábojů')+(it.ammoType==='9mm'?' ráže 9 mm':' do brokovnice');
        else if(n>1)what=n+'× '+what;
        if(all.length>1){
            const other=all.find(i=>i!==it)?.name;
            if(other&&other.length+what.length<=40)return what+'! A ještě '+other.toLocaleLowerCase('cs')+'.';
            return what+'! A to není všechno.';
        }
        if(it.effect==='thirst'&&state.status?.thirst<30)return what+'! Už mám úplně sucho v krku.';
        if(it.effect==='hunger'&&state.status?.hunger<30)return what+'! Už mi kručí v břiše.';
        if(it.effect==='heal'&&state.char.hp<state.char.maxHp*.4)return what+'! Přesně to teď potřebuju.';
        const where=li.kind==='Ostatky'?'u ostatků':li.kind==='Skříň'?'ve skříni':li.locked?'v truhle':'v bedně';
        const endings=g?[g[3],g[4]]:it.ammoType?['Beru všechno.','O tohle se dělit nebudu.']:['To si nechám.','To se bude hodit.'];
        return what+pick('find',['! A to jen tak '+where+'…','. '+endings[0],'. Tohle bych '+where+' nečekal'+(state.char.gender==='female'?'a':'')+'.','. '+endings[1]]);
    }
    function found(E,li,got,result){
        const items=got.flatMap(g=>g.items||[]);
        let text=empty[result]?pick(result,empty[result]):findText(li,items);
        if(result==='trap')text=window.ppT?'Ow! '+ppT(text):'Au! '+text;
        return speak(E,null,text,3);
    }

    function creature(u){
        const id=u.isCompanion?cv2CompanionArt(u.companionId,u.icon):u.enemyId;
        const model=PPTvorove.model(id)?.name;
        if(['vez','stroj','dron'].includes(model))return 'robot';
        if(['chodec','obr','kralovna','hydra'].includes(model)||/zombie|ghoul/.test(id))return 'zombie';
        if(['krysa','kocka','divoky','pes','vlk','bestie','zaba','jester','ryba','pavouk','had','netopyr','vran','medved','cerv'].includes(model))return 'animal';
        return '';
    }
    // Jen hlídka v záběru a v doslechu. Každá se ozve nanejvýš jednou za průzkum.
    const sounds={
        robot:['Skenuji prostor.','Kontrola perimetru.','Zaznamenán pohyb.'],
        animal:['Grrr…','*zavrčí*','*zavětří*'],
        zombie:['*zachrčí*','Hlad…','*zasténá*'],
        human:['Kdopak se tu courá?','Něco jsem zaslechl…','Už aby mě vystřídali.','Zase držím hlídku já.']
    };
    function patrol(E,G,activity){
        const s=scenes.get(E);
        if(!G||!s||quiet()||performance.now()<s.next)return;
        s.heard??=new WeakSet();
        const guard=E.enemies.find(e=>{
            if(!e.alive||!PPKraj.visible(E,e.cell)||s.heard.has(e)||PPLes.dist(E.ve2.hero,e.cell)>5)return false;
            const a=G.center(e.cell.x,e.cell.y);
            return a.x>35&&a.x<G.w-35&&a.y>100&&a.y<G.h-56;
        });
        if(!guard)return;
        const kind=creature(guard)||'human';
        const act=activity?.(guard);
        const lines=kind==='human'&&{
            search:['Něco tu chrastí…','Tohle už někdo přebral.','Ještě kouknu na dno.'],
            alert:['Slyšels to taky?','Co to bylo?','Někdo je tady.'],
            rest:['Chvíli si sednu…','Aspoň na chvíli klid.']
        }[act];
        if(speak(E,guard,pick('patrol'+(lines?act:kind),lines||sounds[kind])))s.heard.add(guard);
    }
    const human={
        enemyHurt:['Au! To si vypiješ!','Hej! To byl můj dobrej kabát!','Sakra, to bolí!','Ještě nejsem ze hry!','Krev? To snad ne…','Počkej, až tě dostanu.'],
        enemyMiss:['Ani škrábnutí!','Vedle!','To bylo o fous…','Zkus to znova!'],
        playerHeal:['Uf. Už je to lepší.','Zase můžu dýchat.','Tohle bodlo.','Bolest pomalu ustupuje.']
    };
    function battle(cs,u,type,custom){
        if(!u||!u.alive||!cs.units.includes(u)||state.settings?.disableCombatNotifs)return;
        const species=u.isPlayer?'':creature(u);
        let key=type;
        if(species)key=species+(/Hurt$/.test(type)?'Hurt':'Taunt');
        else if(u.isCompanion&&type==='companionHurt')key='companionHumanHurt';
        else if(!u.isPlayer&&!PPTvorove.model(u.enemyId))key=getCreatureBubbleType(u,type);
        const lines=human[key]||COMBAT_BUBBLES[key]||COMBAT_BUBBLES[type];
        if(!lines&&!custom)return;
        const priority=type==='playerKill'?4:/Crit|Stun/.test(type)?3:u.isPlayer?2:1;
        speak(cs,u,custom||pick(key,lines),priority);
    }
    function toggle(button){
        state.settings??={};
        state.settings.disableExploreSpeech=!quiet();
        clear(window._explore3D);
        button.textContent=quiet()?'Zapnout hlášky v průzkumu':'Vypnout hlášky v průzkumu';
        saveGame(true);
    }

    // Hrot míří na postavu i při posunu kamery. Velikost písma je v pixelech displeje.
    function show(owner,cv,line,x,head,feet,others){
        const W=cv.clientWidth,H=cv.clientHeight,stage=cv.parentElement;
        if(!stage||!W||!H)return;
        if(!line.el){
            const el=line.el=document.createElement('div');
            el.className='pp-voice';
            el.setAttribute('role','status');
            const u=line.who;
            el.dataset.voice=!u||u.isPlayer?'ja':u.isCompanion?'druh':'souper';
            el.textContent=line.text;
        }
        const el=line.el;
        if(el.parentElement!==stage){
            el.style.setProperty('--life',line.duration+'ms');
            stage.appendChild(el);
        }
        const w=el.offsetWidth,h=el.offsetHeight;
        if(x<0||x>W||feet<0||head>H||!w||!h){el.style.visibility='hidden';return;}
        const fight=!!owner.units;
        const top=fight?(stage.querySelector('.tt-strip')?.offsetHeight||0)+10:7;
        const bottom=H-(stage.querySelector('.cv2-hint')?.offsetHeight||0)-13;
        const obstacles=others;
        if(!fight){
            const radar=stage.querySelector('.ve2-radar'),log=stage.querySelector('.ve2-log');
            if(radar)obstacles.push([radar.offsetLeft-3,0,W,radar.offsetTop+radar.offsetHeight+3]);
            if(log?.childElementCount)obstacles.push([0,0,log.offsetLeft+log.offsetWidth,log.offsetTop+log.offsetHeight]);
        }
        let best;
        for(const below of [false,true]){
            const y=Math.round(below?feet+17:head-h-13);
            if(y<top||y+h>bottom)continue;
            for(const fraction of [.5,.15,.85]){
                const left=clamp(Math.round(x-w*fraction),7,W-w-7);
                let score=(below?120:0)+Math.abs(left+w*.5-x);
                for(const [a,b,c,d] of obstacles){
                    const dx=Math.min(c,left+w)-Math.max(a,left),dy=Math.min(d,y+h)-Math.max(b,y);
                    if(dx>0&&dy>0)score+=dx*dy*5;
                }
                if(!best||best.score>score)best={left,y,below,score};
            }
        }
        if(!best){el.style.visibility='hidden';return;}
        if(!line.started){
            line.started=true;
            requestAnimationFrame(()=>{
                if(scenes.get(owner)?.line!==line)return;
                clearTimeout(line.timer);
                line.until=performance.now()+line.duration;
                line.timer=setTimeout(line.expire,line.duration);
            });
        }
        el.style.visibility='visible';
        el.classList.toggle('under',best.below);
        el.style.transform='translate3d('+best.left+'px,'+best.y+'px,0)';
        el.style.setProperty('--tip',clamp(Math.round(x-best.left),12,w-12)+'px');
    }
    function map(E,cv,G,figures){
        const s=scenes.get(E);
        if(!s)return;
        s.lastView={cv,G,figures};
        const line=s.line;
        if(!line)return;
        if(quiet()||E.inCombat||performance.now()>=line.until)return clear(E);
        const others=[];
        let speaker;
        for(const {who,x,y} of figures){
            const a=G.point(x,y);
            const head=a.y-(who?PPTvorove.unit(who).top*PPTeren.other+30:77)*G.z;
            if(who===line.who)speaker=[a.x,head,a.y];
            else others.push([a.x-24*G.z,head,a.x+24*G.z,a.y+6]);
        }
        if(speaker)show(E,cv,line,...speaker,others);else clear(E);
    }
    function fight(cs,cv,G,list,floats){
        if(!scenes.has(cs))scenes.set(cs,{next:0});
        const s=scenes.get(cs);
        s.lastFight={cv,G,list,floats};
        const line=s.line;
        if(!line)return;
        if(!line.who.alive||state.settings?.disableCombatNotifs||performance.now()>=line.until)return clear(cs);
        const others=[];
        let speaker;
        for(const {u,p,dying} of list){
            if(dying)continue;
            const c=G.center(p.fx,p.fy),h=_cv2Height(u,c.cw,cs);
            const feet=c.y+(cs.les?0:c.rh*.28)+(cs.terrain?.[u.y]?.[u.x]?.type==='crater'?(G.z||1)*5:0);
            let head=feet-h*1.02-17;
            if(floats.some(f=>f.u===u))head=Math.min(head,c.y-c.cw*1.45-40);
            if(u===line.who)speaker=[c.x,head,feet];
            else others.push([c.x-h*.31,head,c.x+h*.31,feet+4]);
        }
        if(speaker)show(cs,cv,line,...speaker,others);else clear(cs);
    }
    return {enter,remark,found,toggle,clear,map,battle,fight,patrol,speak};
})();
