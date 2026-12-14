// Vedlejší výpravy používají stejná pole, odměny i kostky jako běžný průzkum.
window.PPZone = (() => {
    'use strict';
    const esc = value => _cv2Esc(String(value ?? ''));
    const img = name => 'img/ilu/ilu_'+name+'.webp';
    const icon = name => 'img/tlacitka/'+name+'.webp';
    const roomArt = name => 'img/vypravy/'+name+'.webp';
    const stories = [
        {
            name:'Cizí hlas', npc:'Ela', role:'Spojařka', face:'zena', sprite:'cesta_survivor_f',
            opener:'Z rádia se ozývá hlas mého bratra. Jenže já ho před třemi lety pohřbila. Dneska poprvé vyslovil moje jméno.',
            ask:'Jak víš, že to není nahrávka?',
            secret:'Je to nahrávka. Po každé větě je slyšet stejné zakašlání. Ale někdo ty věty skládá dohromady. V dílně býval seznam obsluhy.',
            mission:'Zjisti, kdo vysílá', shop:'Stará dílna', tower:'Vysílač 12', vault:'Kryt pod věží',
            scenes:['dng_factory','dng_radar_station','dng_old_bunker'],
            supply:'Pojistka', note:'Kniha směn', clue:'V knize chybí poslední stránka. Na další se ale otisklo jméno „Vít“ a číslo 12.',
            signal:'Na každé volání odpoví jediné slovo. „Dole.“ Pod pultem je plán schodiště a klíč od krytu.',
            evidence:'Na stole leží krabice s pásky. Na jedné je vzkaz pro Elu. Na druhé seznam lidí, které převaděči nechali dole.',
            guest:'Vít', guestFace:'muz', guestSprite:'cesta_engineer_npc',
            plea:'Bez těch pásek by mě nikdo neslyšel. Elin bratr mě tu zavřel, když šel pro pomoc. Jestli je venku, řekni jí, že to nevzdal.',
            choice:['Vyvedu tě ven k Ele.','Vezmu pásky výměnou za tvoje zásoby.','Přehrajeme všem poslední zprávu.'],
            result:['Ela chvíli mlčí. Pak Vítovi podá druhé sluchátko a spolu začnou hledat další hlasy.',
                'Ela dostane hlas svého bratra zpátky. Když se zeptá, kdo držel tlačítko vysílače, neodpovíš.',
                'Na kanálu dvanáct se ozvou další tři hlasy. Ela s Vítem konečně vědí, kde hledat zbytek směny.']
        },
        {
            name:'Poslední příděl', npc:'Radek', role:'Správce pumpy', face:'muz', sprite:'cesta_engineer_npc',
            opener:'Nádrže jsou prázdné, ale počítadlo se pořád točí. Jestli ráno nepoteče voda, lidi z tábora půjdou po mně.',
            ask:'Kdo měl přístup k čerpadlu?',
            secret:'Moje sestra. Opravovala potrubí pro polní ošetřovnu. Pak zmizela i s klíči. Zkus najít původní plán rozvodu.',
            mission:'Najdi ztracenou vodu', shop:'Servisní hala', tower:'Čerpací stanice', vault:'Podzemní cisterna',
            scenes:['dng_abandoned_mine','dng_power_plant','dng_flood'],
            supply:'Náhradní ventil', note:'Plán rozvodu', clue:'Pod mastným papírem je ukrytá třetí větev potrubí. Vede až k ošetřovně.',
            signal:'Za sklem se houpá svazek klíčů. Ručička tlakoměru ukazuje odběr přímo pod stanicí. Odemkl jsi cestu k nádrži.',
            evidence:'Ve výkazu spotřeby je dvacet tři jmen. U každého dva litry denně a datum, kdy má dorazit další cisterna.',
            guest:'Bára', guestFace:'zena', guestSprite:'cesta_survivor_f',
            plea:'Odpojila jsem tábor. Dole leží třiadvacet nemocných. Radek by jim nedal ani kapku, kdyby věděl, kolik dní tu ještě budou.',
            choice:['Necháme přítok ošetřovně.','Vrať vodu do tábora za odměnu.','Rozdělíme vodu třetí větví.'],
            result:['Bára otevírá přívod k lůžkům. Lidé v táboře se dobrovolně dělí o poslední lahve.',
                'U pumpy se stojí fronta. Radek ti zaplatí a zamkne dveře, než ho někdo požádá o vodu pro nemocné.',
                'Rozděluješ přítok mezi tábor a lůžka. Na obou koncích potrubí je konečně slyšet téct voda.']
        }
    ];
    const rewards = [['bandage','water'],['scrap','electronics','food'],['medkit','water','electronics']];
    const loc = () => window._explore3D;
    const valid = E => E && E===loc() && E.story && E.running && !E.inCombat && !E._diceBusy &&
        !E._exitConfirmPending && !E.ve2.busy && !window.combatState;
    const point = (key,title,art,u,r,sprite) => ({key,title,art,cell:ve2At(u,r),sprite});
    function init(E,place) {
        const past = state.world.trailRecords || {};
        const id=(Number(past.count)||0)%stories.length, s=stories[id];
        const q=E.story={id, s, zone:0, trust:Math.max(-3,Math.min(3,Number(past.trust)||0)),
            notes:[],done:{},rooms:[],flags:{},end:null,
            contact:past.ending===2 && past.story===1-id ? (id?'Vít':'Bára') : null};
        const room=(name,scene,points)=>({name,scene,points,enemies:[],lootItems:[]});
        q.rooms=[
            room(place.name,E.ve2.scene,[point('npc',s.npc,'chat-bubble',2,8,s.sprite)]),
            room(s.shop,s.scenes[0],[point('note',s.note,'open-book',-3,7),point('supply',s.supply,'workbench',3,7),point('search','Skrýš','magnifying-glass',0,4)]),
            room(s.tower,s.scenes[1],[point('panel',id?'Rozvod':'Pojistky','lightning-arc',-3,7),point('signal',id?'Čerpadlo':'Vysílač',id?'water-pump':'radio-tower',0,4),point('decoy','Siréna','walkie-talkie',3,7)]),
            room(s.vault,s.scenes[2],[point('survivor',s.guest,'chat-bubble',0,4,s.guestSprite),point('evidence',id?'Výkaz':'Nahrávky','scroll-unfurled',3,7),point('safe','Skříňka','padlock',-3,7)])
        ];
        const choices=(place.enemies||[]).map(k=>ENEMIES.find(a=>a.id===k)).filter(a=>a && a.tier>=1 && a.tier<=3 && !a.boss && !a.isBoss && !a.id.includes('boss'));
        const foe=choices[0] || ENEMIES.find(a=>a.id==='mutant_rat');
        q.rooms[2].enemies=[{cell:ve2At(1,3),enemyId:foe.id,name:foe.name,icon:foe.icon,alive:true,x:0,y:0}];
        q.rooms[1].lootItems=[{cell:ve2At(4,4),icon:'📦',collected:false,locked:false,x:0,y:0}];
        // První obrazovka se dál generuje z dané lokace včetně všech původních beden.
        _cv2Img(s.sprite);
    }
    function spots(q) {return q.rooms[q.zone].points;}
    const passage=q=>q.done.signal||q.flags.tunnel;
    function objective(q) {
        if(q.end!==null) return q.zone?'Vrať se na povrch':'Dojdi k východu';
        if(!q.started) return 'Promluv si • '+q.s.npc;
        if(passage(q)) return q.zone===3?'Promluv si • '+q.s.guest:'Sejdi dolů • '+q.s.vault;
        if(q.contact && q.zone!==2)return 'Tajný vstup • '+(q.zone===1?q.s.note:q.s.shop);
        if(q.zone===2) return q.id?'Prozkoumej čerpadlo':'Prozkoumej vysílač';
        if(q.zone===1 && !q.done.supply) return 'Vezmi součástku pro opravu';
        return q.s.mission+' • '+q.s.tower;
    }
    function note(E,text) {
        E.story.notes.push(text);
        add3DLog(esc(text));
        update(E);
        ve2Kick(600);
    }
    function update(E) {
        const q=E.story, btn=document.getElementById('trailQuest');
        if(!q||!btn)return;
        btn.innerHTML='<img src="'+icon(q.end!==null?'exit-door':q.started?'compass':'chat-bubble')+'" alt=""><span><b>'+esc(q.s.name)+'</b><small>'+esc(objective(q))+'</small></span><i>›</i>';
        btn.onclick=()=>open(E);
        const title=document.querySelector('#cv2.ve2 .cv2-top b');
        if(title)title.textContent=q.rooms[q.zone].name;
        const out=document.querySelector('#cv2.ve2 [onclick="ve2ExitBtn()"] span');
        if(out)out.textContent=q.zone?'Zpět':'Odejít';
        if(q.zone){
            if(q.zone===2&&!E.enemies.some(e=>e.alive&&!e.ignored)) q.done.panel=q.done.decoy=true;
            const left=spots(q).filter(a=>!q.done[a.key]).length+E.lootRemaining;
            document.getElementById('ve2loot').textContent=left?'K průzkumu • '+left:'Prozkoumáno';
        }
    }
    function mark(E,g,tag,oval,actors) {
        const q=E.story;
        if(!q)return;
        for(const a of spots(q)){
            const {x,y}=a.cell, done=!!q.done[a.key], tint=done?'#aab5ac':'#82f4d8';
            const here=E.ve2.hero===a.cell&&!E.ve2.walking;
            const tx=x+(a.key==='signal'? -26 : a.sprite&&here? 50:0);
            if(a.sprite)actors.push({x:tx,y:y-3,key:a.sprite,k:.87});
            else {
                g.save();
                oval(x,y,16,6,'#19110cba',tint);
                const im=stamp(a.art);
                g.lineWidth=2;g.strokeStyle=tint;g.beginPath();g.moveTo(x,y);g.lineTo(tx,y-31);g.stroke();
                g.beginPath();g.arc(tx,y-32,26,0,Math.PI*2);g.fillStyle='#160f08';g.fill();g.stroke();
                g.beginPath();g.arc(tx,y-32,24,0,Math.PI*2);g.clip();
                if(done)g.globalAlpha=.6;
                if(im)g.drawImage(im,tx-24,y-56,48,48);
                g.restore();
            }
            if(here&&!a.sprite)continue;
            const y0=y-(a.sprite?(a.key==='npc'?126:98):67);
            tag((done?'✓ ':'')+a.title,Math.min(363,Math.max(58,tx)),y0,tint);
        }
    }
    const stamps=new Map();
    function stamp(name) {
        if(!stamps.has(name)) {
            const im=new Image();im.onload=()=>ve2Kick();im.src=icon(name);stamps.set(name,im);
        }
        const im=stamps.get(name);
        return im.complete && im.naturalWidth?im:null;
    }
    function hit(E,x,y) {
        const q=E.story;
        if(!q)return;
        return spots(q).find(a=>{
            const dx=x-a.cell.x,dy=y-a.cell.y;
            if(a.key==='signal')return dx>=-58&&dx<14&&dy>=-85&&dy<11;
            if(a.sprite&&E.ve2.hero===a.cell&&Math.abs(dx-50)<25&&dy>=-138&&dy<10)return true;
            return Math.abs(dx)<(a.sprite?23:33) && dy>=-(a.sprite?138:84) && dy<10;
        })?.cell;
    }
    function label(E,c) {return E.story && spots(E.story).find(a=>a.cell===c)?.title;}
    function radar(E,g,big) {
        if(!E.story)return;
        for(const a of spots(E.story)){
            const p=ve2RadarPoint(a.cell),d=big?10:12;
            g.save();g.fillStyle=E.story.done[a.key]?'#738a87':'#76fadc';g.strokeStyle='#061d15';g.lineWidth=2;
            g.beginPath();g.rect(p.x-d,p.y-d,2*d,2*d);g.fill();g.stroke();
            if(big){
                g.fillStyle='#13241e';g.font='bold 17px sans-serif';g.textAlign='center';g.fillText(E.story.done[a.key]?'✓':'!',p.x,p.y+6);
            }
            g.restore();
        }
    }
    function items(keys) {return keys.map(id=>ITEMS.find(i=>i.id===id)).filter(Boolean);}
    function names(keys) {return items(keys).map(i=>i.name).join(' · ');}
    function pay(q) {return (q.end===null?[]:rewards[q.end]).concat(q.done.safe&&q.flags.openSafe?['bandage']:[],q.flags.cache?['food']:[]);}
    function clues(q) {return +!!q.done.note + +!!q.done.evidence;}
    const choice=(name,detail,run,art,muted=false)=>({name,detail,run,art,muted});
    function panel(E,{title,sub,picture,body,options,extra='',kind=''}) {
        if(!valid(E))return;
        const root=document.getElementById('ve2over');
        if(!root)return;
        ve2ClearPreview();
        root.dataset.k='trail';
        root.innerHTML='<section class="ve2-panel tr-sheet '+kind+'" role="dialog" aria-label="'+esc(title)+'">'+
            '<div class="tr-banner"><img src="'+picture+'" alt=""><div><small>'+esc(sub)+'</small><h2>'+esc(title)+'</h2></div></div>'+
            '<button type="button" class="tr-close" aria-label="Zavřít" onclick="ve2ClosePanel()">×</button>'+
            '<div class="tr-main">'+(body?'<p>'+esc(body)+'</p>':'')+extra+'<div class="tr-options"></div></div></section>';
        for(const a of options.filter(Boolean)) {
            const el=document.createElement('button');
            el.type='button';el.disabled=!a.run;
            el.className='tr-pick'+(a.muted?' muted':'');
            el.innerHTML=(a.art?'<img src="'+a.art+'" alt="">':'')+'<span><b>'+esc(a.name)+'</b>'+(a.detail?'<small>'+esc(a.detail)+'</small>':'')+'</span><i>'+(a.run?'›':'–')+'</i>';
            el.onclick=()=>{if(el.isConnected&&valid(E)&&a.run){ve2ClosePanel();a.run();}};
            root.querySelector('.tr-options').append(el);
        }
    }
    function open(E) {
        if(!valid(E))return;
        ve2ClosePanel();ve2ClearPreview();
        const q=E.story;
        if(!q.started)return ve2Go(spots(q)[0].cell);
        chart(E);
    }
    function chart(E) {
        const q=E.story;
        const lines=['Zde můžeš ukončit průzkum',q.contact&&!q.done.note?'Stopa k tajnému vstupu':q.done.supply?'Součástka vyzvednuta':'Náhradní díl a první stopa',
            q.done.signal?'Cesta do podzemí je volná':(q.rooms[2].enemies.some(a=>a.alive&&!a.ignored)?'Hlídka • lze ji odlákat':'Bez hlídky'),
            q.flags.tunnel?'Tajný vstup • '+q.contact:q.done.signal?'Přeživší a druhá stopa':'Nejdřív prozkoumej '+(q.id?'čerpadlo':'vysílač')];
        const options=q.rooms.map((r,i)=>{
            const locked=i===3&&!passage(q), here=i===q.zone;
            return choice((here?'Tady • ':'')+r.name,lines[i],locked||here?null:()=>travel(E,i),roomArt(r.scene));
        });
        if(q.end!==null)options.push(choice('Výsledek výpravy',names(pay(q)),()=>outcome(E),icon('open-book')));
        panel(E,{title:q.s.name,sub:'Cesty v okolí',picture:img(q.id?'osada':'vysilac'),body:objective(q),options,kind:'tr-map',
            extra:'<div class="tr-bits"><span>Stopy '+clues(q)+'/2</span><span>Důvěra '+trust(q.trust)+'</span>'+(q.done.supply?'<span>'+q.s.supply+'</span>':'')+'</div>'});
    }
    const trust=n=>n>0?'+'+n:String(n);
    async function travel(E,id) {
        if(!valid(E))return;
        const q=E.story;
        if(id===q.zone||!q.started||!q.rooms[id]||(id===3&&!passage(q)))return;
        const start=ve2At(0,8),v=E.ve2;
        ve2ClosePanel();ve2ClearPreview();
        if(v.hero!==start)await ve2Go(start);
        if(!valid(E)||v.hero!==start||v.preview||document.getElementById('ve2over')?.dataset.k)return;
        Object.assign(q.rooms[q.zone],{lootItems:E.lootItems,enemies:E.enemies});
        q.zone=id;
        const r=q.rooms[id];
        Object.assign(E,{lootItems:r.lootItems,lootRemaining:r.lootItems.filter(l=>!l.collected).length,enemies:r.enemies});
        Object.assign(v,{scene:r.scene,hero:start,tracks:null,trail:[],pops:[],walking:null,foot:null,preview:null,nextGoal:null});
        _cv2Img(r.scene);
        ve2Status();ve2Kick(700);
        ve2Hint(id?'Klepni na označené místo':'Zpátky v původní oblasti');
        add3DLog('Přicházíš • '+esc(r.name));
        const cv=document.getElementById('ve2c');
        if(!fieldArt.eco()&&cv?.animate)cv.animate([{opacity:.12},{opacity:1}],{duration:380});
    }
    function meet(E,asked=false) {
        const q=E.story,s=q.s;
        if(q.end!==null)return outcome(E);
        const history=state.world.trailRecords?.last;
        if(asked)q.flags.asked=true;
        const lead=q.contact ? q.contact+' posílá vzkaz. „Znám vstup mimo hlídku. Najdi první stopu v místě označeném na mapě.“' : history;
        const remark=lead?'<div class="tr-note">'+esc(lead)+' • Důvěra '+trust(q.trust)+'</div>':'';
        panel(E,{title:s.npc,sub:s.role+' • '+s.name,picture:img(s.face),body:asked?s.secret:s.opener,extra:remark,kind:'tr-person',
            options:[choice(q.started?'Ukázat okolí':'Pomůžu ti.',s.mission,()=>{
                if(!q.started){q.started=true;q.done.npc=true;note(E,'Domluveno • '+s.mission);}
                chart(E);
            },icon('compass')),
            !asked&&choice(s.ask,'',()=>meet(E,true),icon('chat-bubble')),
            choice('Zatím půjdu dál.','K rozhovoru se můžeš vrátit.',()=>ve2Hint('Pokračuj v průzkumu'),null,true)]});
    }
    function info(E,title,text,art='bedna') {
        panel(E,{title,sub:E.story.rooms[E.story.zone].name,picture:img(art),body:text,
            options:[choice('Pokračovat tady','',()=>ve2Hint(objective(E.story)),icon('magnifying-glass')),
                choice('Cesty v okolí',objective(E.story),()=>chart(E),icon('compass'))]});
    }
    function quiet(E) {
        const q=E.story;
        q.rooms[2].enemies.forEach(e=>{if(e.alive)e.ignored=true;});
        q.done.panel=q.done.decoy=true;
        ve2Status();ve2Kick();
    }
    function check(E,key,attr,base,title,success,failure,apply) {
        const q=E.story;
        const dc=base-(q.trust>=2?1:q.trust<=-2?-1:0);
        const help=diceHelper(attr);
        const detail=DICE_ATTRS[attr].n+' • '+diceChance(attr,dc)+' %'+(help?' • 2× D20':' • D20')+' • jeden pokus';
        return choice(title,detail,async()=>{
            if(q.flags[key])return;
            q.flags[key]=true;
            E.ve2.busy=E._diceBusy=true;
            let result;
            try {result=await diceRoll({attr,dc,label:title});}
            catch(err){delete q.flags[key];console.warn('Výprava • přerušený hod',err);}
            finally {E.ve2.busy=E._diceBusy=false;}
            if(!valid(E))return;
            if(!result){delete q.flags[key];return info(E,'Hod se přerušil','Zkus to znovu.');}
            const ok=result.success;
            apply(ok);
            note(E,(ok?'Úspěch • ':'Neúspěch • ')+title);
            info(E,ok?'Povedlo se':'Pokus nevyšel',ok?success:failure,ok?'dilna':'hlidka');
        },icon('dice'));
    }
    function investigate(E,a) {
        const q=E.story,s=q.s,k=a.key;
        if(k==='npc')return meet(E);
        if(k==='survivor')return q.end===null?resolve(E):outcome(E);
        if(k==='supply'||k==='note'||k==='evidence'||k==='signal') {
            const text={
                supply:'U ovládacího panelu teď můžeš odlákat hlídku bez hodu.',
                note:s.clue, evidence:s.evidence, signal:s.signal
            }[k];
            if(!q.done[k]) {
                q.done[k]=true;
                note(E,a.title+' • '+text);
                if(k==='note'&&q.contact&&!q.done.signal) {
                    q.flags.tunnel=true;
                    note(E,'Tajný průchod • '+q.s.vault);
                }
                ve2Status();
            }
            if(k==='note'&&q.flags.tunnel) {
                const hint=q.id?'Vítův popis sedí. Za skříní na nářadí najdeš žebřík přímo k cisterně.':
                    'Bára měla pravdu. Číslo dvanáct je i na poklopu mezi ponky. Chodba vede přímo do krytu.';
                return panel(E,{title:a.title,sub:'Tajný průchod • '+q.contact,picture:img('dilna'),body:text+' '+hint,
                    options:[choice('Použít tajný vstup',s.vault+' • bez střetu',()=>travel(E,3),icon('dungeon-gate')),
                        choice('Zůstat tady','Vstup zůstane na mapě okolí.',()=>ve2Hint(objective(q)),icon('magnifying-glass')),
                        choice('Cesty v okolí','',()=>chart(E),icon('compass'),true)]});
            }
            if(k==='signal')return panel(E,{title:a.title,sub:'Odhalený průchod',picture:img('bunker'),body:text,
                options:[choice('Sejít do podzemí',s.vault,()=>travel(E,3),icon('dungeon-gate')),
                    choice('Zůstat tady','',()=>ve2Hint(objective(q)),null,true)]});
            return info(E,a.title,text,k==='evidence'?'hlidka':'dilna');
        }
        if(k==='safe'||k==='search') {
            const safe=k==='safe',bonus=safe?'openSafe':'cache';
            if(q.done[k])return info(E,a.title,q.flags[bonus]?'Místo je prázdné. Nález si odneseš východem.':'Nic dalšího tu není.');
            panel(E,{title:a.title,sub:s.name,picture:img('bedna'),body:safe?'Zámek je celý od rzi. Když se zasekne, skříňku už neotevřeš.':'V prachu je čerstvá stopa. Kousek pod podlahou něco zašustilo.',
                options:[check(E,k,safe?'agi':'per',safe?12:10,safe?'Otevřít zámek':'Prohledat podlahu',
                    safe?'Uvnitř je čistý obvaz. Odneseš si ho při odchodu.':'Za prknem je konzerva. Odneseš si ji při odchodu.',
                    safe?'Zámek se zasekl. Cesta dál je volná.':'Stopy se ztrácejí mezi sutinami. Můžeš pokračovat v pátrání.',
                    ok=>{q.done[k]=true;q.flags[bonus]=ok;ve2Status();}),
                choice('Nechat být','',()=>{},null,true)]});return;
        }
        if(k==='panel'||k==='decoy') {
            const decoy=k==='decoy';
            if(!E.enemies.some(e=>e.alive&&!e.ignored))return info(E,a.title,'Nikdo už tu nehlídkuje. Cesta je volná.','vysilac');
            const clear='Hlídka zmizela v postranní chodbě. Teď se můžeš dostat k cíli bez boje.';
            const fail=decoy?'Siréna zůstala potichu. Zkus druhý panel, případně přines součástku z dílny.':'Panel zhasl. Zkus sirénu nebo přines součástku z dílny. Průchod můžeš zkusit i přímo.';
            panel(E,{title:a.title,sub:'Obejít hlídku',picture:img(decoy?'vysilac':'dilna'),
                body:decoy?'Zrezivělá siréna míří do prázdného nádvoří. Hluk by odvedl pozornost od vchodu.':'Z ovládací skříně vedou dráty k poplašnému zvonci. Součástka z dílny by ho zprovoznila.',
                options:[decoy&&q.flags.asked&&q.done.note&&choice(q.id?'Otevřít třetí větev':'Přehrát výzvu směny č. 12','Rozhovor a nalezená stopa • bez hodu',()=>{
                    quiet(E);note(E,'Díky rozhovoru jsi našel cestu kolem hlídky.');info(E,'Volná cesta',clear,'vysilac');
                },icon('chat-bubble')),
                !decoy&&choice('Použít součástku',q.done.supply?s.supply+' • bez hodu':'Potřebuješ • '+s.supply,q.done.supply?()=>{
                    quiet(E);note(E,'Hlídku odlákal zvonec.');info(E,'Volná cesta',clear,'vysilac');
                }:null,icon('wrench')),
                !q.flags[k]&&check(E,k,decoy?'str':'int',decoy?13:11,decoy?'Roztočit sirénu':'Obnovit napájení',clear,fail,ok=>{if(ok)quiet(E);}),
                choice('Cesty v okolí','Zkusit jinou cestu',()=>chart(E),icon('compass'),true)]});
        }
    }
    function resolve(E) {
        const q=E.story,s=q.s;
        const effects=['Důvěra +1','Důvěra −1','Důvěra +2'];
        panel(E,{title:s.guest,sub:s.vault,picture:img(s.guestFace),body:s.plea,kind:'tr-person',
            extra:'<div class="tr-note">Rozhodnutí je konečné. Odměnu získáš u východu.</div>',
            options:s.choice.map((name,i)=>{
                const locked=i===2&&clues(q)<2;
                return choice(name,locked?'Chybí • '+[!q.done.note&&s.note,!q.done.evidence&&(q.id?'Výkaz':'Nahrávky')].filter(Boolean).join(' a '):
                    effects[i]+' • '+names(rewards[i]),locked?null:()=>{
                        if(q.end!==null)return;
                        q.end=i;q.done.survivor=true;note(E,'Rozhodnutí • '+name);
                        ve2Status();outcome(E);
                    },icon(locked?'padlock':['handshake','two-coins','three-friends'][i]));
            })});
    }
    const nextTrust=q=>Math.max(-3,Math.min(3,q.trust+[1,-1,2][q.end]));
    function outcome(E) {
        const q=E.story;
        panel(E,{title:q.s.name,sub:'Rozhodnuto • důvěra '+trust(q.trust)+' → '+trust(nextTrust(q)),picture:img(q.end===1?'pustina':'osada'),
            body:q.s.result[q.end],extra:'<div class="tr-note">U východu • '+esc(names(pay(q)))+'</div>',
            options:[choice(q.zone?'Vrátit se na povrch':'Jít k východu',q.rooms[0].name,()=>q.zone?travel(E,0):ve2ExitBtn(),icon('exit-door')),
                choice('Ještě se porozhlédnout','',()=>{},null,true)]});
    }
    function arrive(E,cell) {
        const q=E.story;
        if(!q||!valid(E)||cell!==E.ve2.hero)return false;
        const a=spots(q).find(p=>p.cell===cell);
        if(!a)return false;
        investigate(E,a);
        return true;
    }
    function journal(E) {
        const q=E?.story;
        if(!q)return '';
        return '<h3>'+esc(q.s.name)+'</h3><div>'+esc(objective(q))+'</div><div>Stopy '+clues(q)+'/2 • Důvěra '+trust(q.trust)+'</div>'+
            (q.contact?'<div>'+q.contact+' • '+(q.flags.tunnel?'Tajný vstup je otevřen.':'První stopa ukrývá cestu kolem hlídky.')+'</div>':'')+
            (q.done.note?'<div>'+esc(q.s.note)+' • '+esc(q.s.clue)+'</div>':'')+
            (q.done.evidence?'<div>'+esc(q.id?'Výkaz':'Nahrávky')+' • '+esc(q.s.evidence)+'</div>':'')+
            '<small>Od +2 je obtížnost hodů v příběhu o 1 nižší. Od −2 je o 1 vyšší.</small>'+
            (pay(q).length?'<div>U východu • '+esc(names(pay(q)))+'</div>':'')+'<h3>Události</h3>';
    }
    function recap(E) {
        const q=E.story;
        if(!q?.started)return '';
        return '<div class="tr-recap"><b>'+esc(q.s.name)+'</b><br>'+esc(q.end===null?'Úkol ještě není dokončen.':q.s.result[q.end])+
            (pay(q).length?'<br>Odměna při odchodu • '+esc(names(pay(q))):'')+'</div>';
    }
    function finish(E) {
        const q=E.story;
        if(!q || q.paid || !E.exitReached || q.zone!==0)return [];
        q.paid=true;
        if(q.end!==null){
            const last=(q.id?[
                'Bára vzkazuje, že na ošetřovně mají ještě dost vody.',
                'Radek si tvou cenu pamatuje. Ošetřovna na vodu stále čeká.',
                'Bára má zprávy z tábora i z ošetřovny.'
            ]:[
                'Ela s Vítem pořád hledají zbytek směny.',
                'Ela poznala, že na pásce chybí poslední vzkaz.',
                'Vít se na kanálu dvanáct stále hlásí.'
            ])[q.end];
            state.world.trailRecords={count:(Number(state.world.trailRecords?.count)||0)+1,trust:nextTrust(q),last,ending:q.end,story:q.id};
            addLog(q.s.name+' • '+q.s.result[q.end],'📻');
        }
        return items(pay(q)).map(i=>({...i,count:1}));
    }
    return {init,update,mark,hit,label,radar,arrive,travel,chart,journal,recap,finish};
})();
