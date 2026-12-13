/* Samostatný čtecí pohled. Stavby a zdroje spravuje pouze původní hra. */
window.PPOsada = (() => {
    let frame, trigger;
    const ids = 'bed firepit garden water workshop storage well farmland infirmary kitchen wall tower market barracks forge training armory tavern chapel generator solar windmill_power purifier hydrofarm comms bunker reactor medbay cryo turret university monument ammo_factory foundry weapon_workshop trade_caravan_hub industrial_complex war_room'.split(' ');
    function snapshot() {
        const translate = text => window.PP_LANG === 'en' && window.ppT ? window.ppT(text) : text;
        const s = state.settlement || {}, hour = state.time?.hours ?? 12;
        const weather = state.weather?.current || '';
        const settlers = s.settlers || [];
        const roles = {guard:'warrior', medic_s:'medic_npc', trader_s:'trader_npc'};
        return {
            english: window.PP_LANG === 'en',
            defs: ids.map(id => ({id, name:translate(getBuildingName(id)), desc:translate(getBuildingDesc(id)), level:BUILDINGS.find(b=>b.id===id)?.level || 1})),
            built: [...(state.base || []), ...(s.buildings || [])],
            queue: (state.buildQueue || []).map(b => b.id),
            people: settlers.slice(0,4).map(s => roles[s.type] || 'scout'),
            name: s.name, level: s.level || 1, count: settlers.length,
            night: hour < 6 || hour >= 20,
            eco: document.body.classList.contains('pa-eco'),
            weather: /snow|blizzard/.test(weather) ? 2 : /rain|storm/.test(weather) ? 1 : 0
        };
    }
    function close(action) {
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
        view.src = 'rez/osada.html';
        view.onload = () => view.contentWindow.postMessage({type:'town-state',host:snapshot()}, location.protocol==='file:'?'*':location.origin);
        const dismiss = document.createElement('button');
        dismiss.textContent = '×';
        dismiss.setAttribute('aria-label',window.PP_LANG==='en'?'Close':'Zavřít');
        dismiss.onclick = () => close();
        frame.append(view,dismiss);
        document.body.append(frame);
        frame.showModal();
    }
    window.addEventListener('message', e => {
        if (!frame || e.source !== frame.querySelector('iframe').contentWindow) return;
        if (location.protocol !== 'file:' && e.origin !== location.origin) return;
        if (e.data?.type === 'town-close') close(e.data.action);
    });
    return {open};
})();
