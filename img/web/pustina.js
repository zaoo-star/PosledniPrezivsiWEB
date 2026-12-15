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
