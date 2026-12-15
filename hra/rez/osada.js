/* Samostatný čtecí pohled. Stavby a zdroje spravuje pouze původní hra. */
window.PPOsada = (() => {
    let frame, trigger, slowLoad, watch;
    const ids = 'bed firepit garden water workshop storage well farmland infirmary kitchen wall tower market barracks forge training armory tavern chapel generator solar windmill_power purifier hydrofarm comms bunker reactor medbay cryo turret university monument ammo_factory foundry weapon_workshop trade_caravan_hub industrial_complex war_room'.split(' ');
    function snapshot() {
        const translate = text => window.PP_LANG === 'en' && window.ppT ? window.ppT(text) : text;
        const s = state.settlement || {}, hour = state.time?.hours ?? 12;
        const weather = state.weather?.current || '';
        const settlers = s.settlers || [];
        const roles = {guard:'warrior', medic_s:'medic_npc', trader_s:'trader_npc'};
        const kit=window.PPSatna?.outfit();
        return {
            hero:kit?{mesh:kit.cut+'-'+kit.g,head:kit.head,g:kit.g,body:kit.body,boot:kit.boot,glove:kit.glove,signature:kit.signature}:null,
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
        view.src = 'rez/osada.html?v=krajina2';
        // Dokončuje pouze processBuildQueue ve hře. Do pohledu se posílá jen změna.
        let key='';
        const sync=force=>{
            if(!view.isConnected)return;
            const s=state.settlement||{};
            const next=JSON.stringify([state.base,s.buildings,s.settlers?.map(x=>x.type),s.name,s.level,state.buildQueue]);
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
    });
    return {open};
})();
