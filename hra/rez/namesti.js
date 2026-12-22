// Jedna dobrovolná návštěva náměstí. Vzdálené postavy nemění místní svět ani uloženou hru.
window.PPNamesti=(()=>{
    'use strict';
    const T=(cs,en)=>window.PP_LANG==='en'?en:cs;
    const label=()=>T('Hráči','Players');
    const clean=n=>typeof n==='string'?[...n.slice(0,100).replace(/[\p{C}<>]/gu,'').trim()].slice(0,24).join(''):'';
    const channel='presence/bucovice-walk-v2/sessions';
    const ttl=16000;
    const stamp=()=>firebase.database.ServerValue.TIMESTAMP;
    const identity=()=>typeof multiplayerEnabled!=='undefined'&&multiplayerEnabled&&firebaseDB&&
        typeof currentUser!=='undefined'&&currentUser&&!currentUser.isAnonymous&&clean(getPlayerName());
    function init(m,{hide,sheet,note}){
        const button=m.$('[data-cmd=hraci]');
        const peers=new Map();
        let enabled=false,ready=false,db=null,self='',offset=0,own=null,query=null,connected=null,clock=null;
        let last=0,sent='',pending=false,wave=0,lastWave=-Infinity,problem=false;
        const now=()=>Date.now()+offset;
        m.guests=[];
        function refresh(){
            const title=label()+(ready?' · '+peers.size:'');
            if(button.textContent!==title)button.textContent=title;
            button.classList.toggle('joined',ready);
            if(m.mode!=='hraci')return;
            const connectedName=identity();
            const info=problem?T('Spojení se nezdařilo. Zkus to znovu.','Could not connect. Please try again.'):
                !connectedName?T('Pro setkání s hráči se přihlas k hernímu účtu a připoj se k internetu.','Sign in to your game account and go online to meet players.'):
                !enabled?T('Po připojení bude v ulicích veřejně vidět tvoje přezdívka a poloha postavy. Sdílení končí při odchodu z města.','When you join, your nickname and in-game position are publicly visible in town. Sharing ends when you leave town.'):
                !ready?T('Čekám na spojení…','Connecting…'):
                !peers.size?T('Jsi tu první. Až se připojí další hráči, uvidíš je v ulicích pod modrými jmény.','You are the first here. Other players will appear in the streets with blue names when they join.'):
                T('Klepnutím na jméno se podíváš, kde hráč stojí. Tlačítko Ke mně vrátí pohled k tobě.','Tap a name to find the player. Use Find me to return to your character.');
            const action=(id,text)=>'<button data-cmd="'+id+'">'+text+'</button>';
            const controls=(ready?action('pozdrav',T('Zamávat','Wave')):'')+
                (enabled?action('odpojit',T('Odpojit se','Disconnect')):connectedName?action('pripojit',T('Připojit se','Join')):'');
            const old=m.$('.bc-guests'),scroll=old?.scrollTop||0;
            sheet(m,T('Hráči ve městě','Players in town'),'<p class="bc-info" data-noi18n>'+info+'</p>'+
                '<div class="bc-grid bc-guests"></div><div class="bc-options" data-noi18n>'+controls+'</div>');
            const rows=m.$('.bc-guests');
            rows.hidden=!peers.size;
            for(const p of peers.values()){
                const b=document.createElement('button'),name=document.createElement('b'),district=document.createElement('small');
                b.dataset.cmd='ukaz';b.dataset.guest=p.key;
                name.setAttribute('data-noi18n','');name.textContent=p.name;
                district.textContent=PPMestoPlan.district(p.cell);
                b.append(name,district);rows.append(b);
            }
            rows.scrollTop=scroll;
        }
        function removePeer(key){
            if(!peers.delete(key))return;
            m.guests=Array.from(peers.values());refresh();
        }
        function receive(snap){
            if(!ready||!own||snap.key===own.key)return;
            const v=snap.val(),name=clean(v?.name);
            if(!Number.isFinite(v?.at))return removePeer(snap.key);
            const age=now()-v.at;
            if(!name||name===self||age>ttl||age< -5000||
                !Number.isInteger(v.i)||!Number.isInteger(v.j)||!Number.isInteger(v.dir)||v.dir<0||v.dir>7)return removePeer(snap.key);
            const cell=m.cell(v.i,v.j);
            if(!cell||cell.blocked)return removePeer(snap.key);
            let p=peers.get(snap.key),changed=!p;
            if(!p){
                if(peers.size>=24)return;
                p={guest:true,key:snap.key,id:'host-'+snap.key,style:v.f===1?0:1,dir:v.dir,
                    x:cell.x,y:cell.y,cell,frame:0,stride:0,shift:0};
                peers.set(snap.key,p);m.guests.push(p);
            }
            if(p.at>v.at)return;
            changed=changed||name!==p.name||PPMestoPlan.district(cell)!==PPMestoPlan.district(p.cell);
            p.name=name;p.at=v.at;p.face=v.dir;
            p.wave=Number.isFinite(v.wave)&&v.wave<=now()+1500?v.wave:0;
            // Mezi sousedními poli interpolujeme. Po výpadku nepoběží nikdo napříč domy.
            if(cell!==p.cell){
                const near=p.cell.next.includes(cell);
                p.cell=cell;
                if(!near){p.x=cell.x;p.y=cell.y;p.frame=0;}
            }
            if(changed)refresh();
        }
        function removed(snap){removePeer(snap.key);}
        function clearSession(){
            const ref=own;own=null;pending=ready=false;last=0;sent='';wave=0;
            if(query){
                query.off('child_added',receive);query.off('child_changed',receive);
                query.off('child_removed',removed);query=null;
            }
            peers.clear();m.guests=[];
            // Smazat pouze vlastní spojení, nikdy online profil ani druhou záložku.
            if(ref)ref.remove().then(()=>ref.onDisconnect().cancel()).catch(()=>{});
        }
        function leave(error=false){
            enabled=false;problem=error;
            if(connected)connected.off('value',link);
            if(clock)clock.off('value',adjust);
            connected=clock=db=null;clearSession();refresh();
        }
        function fail(){if(enabled)leave(true);}
        function adjust(s){const n=s.val();offset=Number.isFinite(n)?n:0;}
        function publish(force=false){
            if(!own||pending||(!ready&&!force))return;
            const h=m.hero,cell=h.to&&h.progress>=.5?h.to:h.cell;
            const mark=cell.id+'-'+h.dir+'-'+wave,t=performance.now();
            if(!force&&(t-last<325||mark===sent&&t-last<5000))return;
            const ref=own;
            sent=mark;last=t;pending=true;
            const data={name:self,i:cell.i,j:cell.j,dir:Math.round(h.dir)%8,at:stamp(),f:state.char.gender==='female'?1:0,wave};
            ref.set(data).then(()=>{
                if(own!==ref)return;
                pending=false;
                if(ready)return;
                ready=true;refresh();
                query=db.ref(channel).orderByKey().limitToLast(64);
                const denied=()=>{if(ref===own)fail()};
                query.on('child_added',receive,denied);
                query.on('child_changed',receive,denied);
                query.on('child_removed',removed,denied);
            }).catch(()=>{if(ref===own)fail()});
        }
        function link(s){
            if(!enabled)return;
            clearSession();refresh();
            if(!s.val()||document.hidden)return;
            const ref=own=db.ref(channel).push();
            ref.onDisconnect().remove().then(()=>{
                if(ref===own)publish(true);
            }).catch(()=>{if(ref===own)fail()});
        }
        function join(){
            self=identity();problem=false;
            if(!self||enabled||document.hidden)return refresh();
            enabled=true;db=firebaseDB;
            try{
                clock=db.ref('.info/serverTimeOffset');clock.on('value',adjust);
                connected=db.ref('.info/connected');connected.on('value',link,fail);
                refresh();
            }catch{fail()}
        }
        function suspend(){if(enabled){leave();enabled=true}}
        function resume(){if(enabled&&!connected&&!document.hidden){enabled=false;join()}}
        const opts={signal:m.signal.signal};
        document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume(),opts);
        window.addEventListener('pagehide',suspend,opts);window.addEventListener('pageshow',resume,opts);
        m.signal.signal.addEventListener('abort',()=>{m.mode=null;leave()},{once:true});
        function action(cmd,key){
            if(cmd==='hraci'){hide(m);m.mode='hraci';refresh();return;}
            if(m.mode!=='hraci')return;
            if(cmd==='pripojit')join();
            if(cmd==='odpojit')leave();
            if(cmd==='pozdrav'&&ready){
                hide(m);
                if(performance.now()-lastWave<4000)return note(m,T('Chvíli počkej','Wait a moment'));
                lastWave=performance.now();wave=now();publish(true);
                note(m,T('Máváš ostatním hráčům.','You wave to the other players.'));
            }
            if(cmd==='ukaz'){
                const p=peers.get(key);if(!p)return refresh();
                hide(m);m.follow=false;m.camera.x=p.x;m.camera.y=p.y-36;
                note(m,p.name+' · '+PPMestoPlan.district(p.cell));
            }
        }
        let check=0;
        function tick(dt,t){
            if(!enabled)return;
            if(t>=check){
                check=t+200;
                if(identity()!==self)return leave();
                publish();
                for(const p of peers.values())if(now()-p.at>ttl)removePeer(p.key);
            }
            let overlap=0;
            for(const p of peers.values()){
                const dx=p.cell.x-p.x,dy=p.cell.y-p.y,length=Math.hypot(dx,2*dy);
                const step=Math.min(length,dt*.086);
                if(length>.01){
                    p.dir=PPLes.art.facing(p,p.cell,p.face);
                    p.x+=dx*step/length;p.y+=dy*step/length;
                    p.stride=(p.stride+step/(PPMestoPlan.unit*114))%1;p.frame=1+Math.floor(p.stride*12);
                }else{p.frame=0;p.dir=p.face}
                p.waving=now()-p.wave<2700;
                const close=Math.hypot(p.x-m.hero.x,(p.y-m.hero.y)*2)<27;
                const n=close?++overlap:0;
                const side=n?(n%2?1:-1)*Math.min(3,Math.ceil(n/2))*24:0;
                p.shift+=(side-p.shift)*(1-Math.exp(-dt/105));
            }
        }
        refresh();
        return {action,tick};
    }
    return {init,label};
})();
