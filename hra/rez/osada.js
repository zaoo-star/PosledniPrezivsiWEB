/* Procházka ukazuje snímek osady. Stavby a zdroje spravuje pouze původní hra. */
window.PPOsada = (() => {
    let frame, trigger, slowLoad, watch;
    const ids = 'bed firepit garden water workshop storage well farmland infirmary kitchen wall tower market barracks forge training armory tavern chapel generator solar windmill_power purifier hydrofarm comms bunker reactor medbay cryo turret university monument ammo_factory foundry weapon_workshop trade_caravan_hub industrial_complex war_room'.split(' ');
    const jobs={farmer:'farmland garden',guard:'tower wall barracks',scavenger_s:'storage market',
        medic_s:'infirmary medbay',builder:'workshop storage',blacksmith:'forge foundry',cook:'kitchen tavern',
        scout:'tower comms',trader_s:'market trade_caravan_hub',alchemist:'infirmary garden',hunter:'storage kitchen',
        water_carrier:'well water purifier',lumberjack:'storage workshop'};
    const tired=p=>(p.happiness??50)<15&&p.needs&&Math.min(p.needs.hunger,p.needs.thirst,p.needs.rest)<20;
    function snapshot() {
        const translate = text => window.PP_LANG === 'en' && window.ppT ? window.ppT(text) : text;
        const s = state.settlement || {}, hour = state.time?.hours ?? 12;
        const weather = state.weather?.current || '';
        const settlers = s.settlers || [];
        const roles = {guard:'warrior', medic_s:'medic_npc', trader_s:'trader_npc'};
        const kit=window.PPSatna?.outfit();
        const built=[...(state.base||[]),...(s.buildings||[])].filter(id=>ids.includes(id));
        const first=opts=>opts.split(' ').find(k=>built.includes(k))||built[0]||null;
        const residents=settlers.map((p,i)=>({
            name:p.name||translate(getSettlerName(p.type)),role:translate(getSettlerName(p.type)),
            job:first((jobs[p.type]||'')+' workshop firepit bed'),home:first(i%2?'barracks bed firepit':'bed barracks firepit'),
            mood:Math.round(p.happiness??50),break:!!tired(p),guard:p.type==='guard',builder:p.type==='builder',
            ref:String(p.uniqueId||p.id||p.name||'')+'|'+p.type
        }));
        return {
            residents,layout:s.lots||{},styles:Object.fromEntries(Object.entries(s.streetStyle||{}).filter(([,v])=>v)),hour,
            hero:kit?{mesh:kit.cut+'-'+kit.g,head:kit.head,g:kit.g,wear:kit.wear,body:kit.body,boot:kit.boot,glove:kit.glove,signature:kit.signature}:null,
            works:(state.buildQueue||[]).filter(b=>ids.includes(b?.id)).map(({id,startTime,duration})=>({id,startTime:Number(startTime),duration:Number(duration)})),
            english: window.PP_LANG === 'en',
            defs: ids.map(id => ({id, name:translate(getBuildingName(id)), desc:translate(getBuildingDesc(id)), level:BUILDINGS.find(b=>b.id===id)?.level || 1})),
            built: [...(state.base || []), ...(s.buildings || [])],
            queue: (state.buildQueue || []).map(b => b.id),
            people: settlers.slice(0,14).map(s => roles[s.type] || 'scout'),
            name: s.name, level: s.level || 1, count: settlers.length,
            night: hour < 6 || hour >= 20,
            eco: document.body.classList.contains('pa-eco'),
            adapt: (state.settings?.batterySaver||'auto')==='auto',
            weather: /snow|blizzard/.test(weather) ? 2 : /rain|storm/.test(weather) ? 1 : 0
        };
    }
    function close(action) {
        clearTimeout(slowLoad);
        clearInterval(watch);
        frame?.remove();
        frame = null;
        trigger?.focus({preventScroll:true});
        if(action === 'manage') showBuildingsModal();
    }
    function open(button) {
        if(frame) return;
        trigger = button;
        frame = document.createElement('dialog');
        frame.className = 'rez-town';
        frame.addEventListener('cancel', e => {e.preventDefault(); close()});
        const view = document.createElement('iframe');
        view.title = button.textContent;
        view.src = 'rez/osada.html?v=vykon1';
        // Dokončuje pouze processBuildQueue ve hře. Do pohledu se posílá jen změna.
        let key='';
        const sync=force=>{
            if(!view.isConnected)return;
            const s=state.settlement||{};
            const next=JSON.stringify([state.base,s.buildings,s.settlers?.map(x=>[x.name,x.type,x.happiness,!!tired(x)]),s.name,s.level,state.buildQueue,s.lots,s.streetStyle,state.time.hours,state.weather?.current]);
            if(!force&&key===next)return;
            key=next;
            view.contentWindow.postMessage({type:'town-state',host:snapshot()},location.protocol==='file:'?'*':location.origin);
        };
        view.onload=()=>{
            if(!view.isConnected)return;
            clearInterval(watch);sync(true);
            watch=setInterval(()=>{if(!document.hidden)sync(false)},850);
        };
        const english = window.PP_LANG === 'en';
        const loading = document.createElement('div');
        loading.className = 'rez-town-loading';
        loading.setAttribute('role','status');
        loading.textContent = english ? 'Loading settlement…' : 'Načítám osadu…';
        slowLoad = setTimeout(() => {
            if (!loading.isConnected) return;
            loading.textContent = english ? 'Still waiting for the settlement.' : 'Načítání osady trvá déle než obvykle.';
            const retry = document.createElement('button');
            retry.className = 'btn';
            retry.textContent = english ? 'Try again' : 'Zkusit znovu';
            retry.onclick = () => { close(); open(button); };
            loading.append(retry);
        }, 12000);
        const dismiss = document.createElement('button');
        dismiss.textContent = '×';
        dismiss.setAttribute('aria-label',window.PP_LANG==='en'?'Close':'Zavřít');
        dismiss.onclick = () => close();
        frame.append(view,loading,dismiss);
        document.body.append(frame);
        frame.showModal();
    }
    window.addEventListener('message', e => {
        if (!frame || e.source !== frame.querySelector('iframe').contentWindow) return;
        if (location.protocol !== 'file:' && e.origin !== location.origin) return;
        if (e.data?.type === 'town-ready') {
            clearTimeout(slowLoad);
            frame.querySelector('.rez-town-loading')?.remove();
        }
        if (e.data?.type === 'town-close') close(e.data.action);
        const s=state.settlement;
        if(!s)return;
        if(e.data?.type==='resident'){
            const {index,ref,talk}=e.data;
            if(!Number.isInteger(index)||!s.settlers?.[index]||snapshot().residents[index]?.ref!==ref)return;
            close();if(talk)showSettlerTalk(index);else showSettlerDetail(index);
        }
        if(e.data?.type==='town-plan'){
            const {layout,styles}=e.data;
            const valid=v=>Number.isInteger(v)&&v>=0&&v<49;
            const all=new Set([...state.base||[],...s.buildings||[],...(state.buildQueue||[]).map(b=>b.id)].filter(id=>ids.includes(id)));
            if(!layout||!styles||typeof layout!=='object'||typeof styles!=='object')return;
            const slots=Object.values(layout);
            if(slots.length!==all.size||new Set(slots).size!==all.size||!slots.every(valid)||Object.keys(layout).some(k=>!all.has(k)))return;
            if(Object.entries(styles).some(([k,v])=>!valid(+k)||String(+k)!==k||!['path','flowers','both'].includes(v)))return;
            s.lots=layout;s.streetStyle=styles;
            saveGame(true);
        }
    });
    return {open,tired};
})();
