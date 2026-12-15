(() => {
    'use strict';
    const box=document.querySelector('#trailer');
    const movie=box.querySelector('video');
    document.querySelectorAll('[data-film]').forEach(button=>button.addEventListener('click',()=>{
        box.showModal();
        if(!movie.src)movie.src=movie.dataset.src;
        if(movie.ended)movie.currentTime=0;
        movie.play().catch(()=>{}); // Při úspoře dat lze spustit ručně v přehrávači.
    }));
    movie.addEventListener('error',()=>{box.querySelector('a').hidden=false});
    box.querySelector('button').onclick=()=>box.close();
    box.onclick=e=>{if(e.target===box)box.close()};
    box.onclose=()=>movie.pause();
    const grid=document.querySelector('.shots-grid');
    const shots=[...grid.querySelectorAll('.shot')];
    for(const shot of shots)shot.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();shot.click()}
    };
    for(const b of document.querySelectorAll('[data-dir]')){
        b.onclick=()=>{
            const dir=Number(b.dataset.dir),step=shots[1].offsetLeft-shots[0].offsetLeft;
            const max=grid.scrollWidth-grid.clientWidth;
            const left=dir===1&&grid.scrollLeft>=max-2?0:dir===-1&&grid.scrollLeft<2?max:grid.scrollLeft+dir*step;
            grid.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        };
    }
    const nav=document.querySelector('#navLinks');
    const menu=document.getElementById('mobileMenuBtn');
    function dismiss(){if(nav.classList.contains('active'))toggleMobileMenu()}
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('active')){dismiss();menu.focus()}});
    document.addEventListener('click',e=>{if(!menu.contains(e.target))dismiss()});
    const links=[...nav.querySelectorAll('a[href^="#"]')].filter(a=>a.hash);
    if('IntersectionObserver' in window){
        const observer=new IntersectionObserver(entries=>{
            for(const e of entries)links.find(a=>a.hash==='#'+e.target.id)?.classList.toggle('current',e.isIntersecting);
        },{rootMargin:'-18% 0px -68%'});
        for(const a of links)observer.observe(document.querySelector(a.hash));
    }
})();

// Sdílené ukazatele na českém a anglickém úvodu. Stejné zdroje jako před úpravou webu.
(() => {
    'use strict';
    const get = id => document.getElementById(id);
    const toggle = get('onlineToggle');
    const dialog = get('onlineDialog');
    const en = document.documentElement.lang === 'en';
    const format = new Intl.NumberFormat(en ? 'en' : 'cs-CZ');
    const unavailable = (...ids) => ids.forEach(id => get(id).textContent = '—');
    if (!window.firebase?.apps?.length) {
        unavailable('onlinePlayers', 'dayPlayers', 'totalPlayers', 'visitCount');
        return;
    }
    const db = firebase.database();
    // Původní přepočet včetně 200 hráčů z doby před resetem.
    db.ref('leaderboard').on('value', snapshot => {
        get('totalPlayers').textContent = format.format(snapshot.numChildren() + 200);
    }, () => unavailable('totalPlayers'));

    let players = null;
    function paintOnline() {
        if (!players) return;
        const now = Date.now();
        const active = players.filter(p => now - p.lastSeen < 300000);
        get('onlinePlayers').textContent = format.format(active.length);
        get('dayPlayers').textContent = format.format(players.filter(p => now - p.lastSeen < 86400000).length);
        if (!dialog.open) return;
        get('onlineEmpty').hidden = active.length !== 0;
        // Jméno postavy je prostý text. Polohu ani další údaje záznamu nezobrazujeme.
        const names = active.map(p => p.name).sort((a,b) => a.localeCompare(b, en ? 'en' : 'cs'));
        get('onlineNames').replaceChildren(...names.map(name => {
            const row = document.createElement('li');
            row.textContent = name;
            return row;
        }));
    }
    toggle.addEventListener('click', () => {
        dialog.showModal();
        paintOnline();
    });
    db.ref('online').on('value', snapshot => {
        players = [];
        snapshot.forEach(child => {
            const player = child.val();
            if (!player || !Number.isFinite(player.lastSeen)) return;
            const name = typeof player.name === 'string' ? player.name.trim() : '';
            players.push({name: name || (en ? 'Guest' : 'Host'), lastSeen: player.lastSeen});
        });
        toggle.disabled = false;
        paintOnline();
    }, () => {
        players = null;
        toggle.disabled = true;
        if (dialog.open) dialog.close();
        unavailable('onlinePlayers', 'dayPlayers');
    });
    setInterval(paintOnline, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) paintOnline(); });

    const visits = db.ref('stats/visits');
    visits.on('value', snapshot => {
        get('visitCount').textContent = format.format(snapshot.val() || 0);
    }, () => unavailable('visitCount'));
    // Společný denní příznak pro oba jazyky. Při blokovaném úložišti lze stále číst počitadlo.
    const key = 'pp_visited_' + new Date().toDateString();
    try {
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, 'true');
    } catch { return; }
    visits.transaction(count => (count || 0) + 1, undefined, false).catch(() => {
        try { localStorage.removeItem(key); } catch { /* Úložiště není k dispozici. */ }
    });
})();
