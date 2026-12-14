/* Vzhled mapy je oddělený od cest a uložených souřadnic postavy. */
window.PPAtlas = (() => {
    'use strict';
    const step = 48, landscape = [.76, 1, 1.28, 1.62], portrait = [.66, .76, 1.04, 1.42];
    const icons = {
        home:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M11 12h2',
        out:'M5 12h14', in:'M5 12h14M12 5v14',
        fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M9 10l3-2 3 2v5H9Z',
        eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
        compass:'M12 2 5 21l7-5 7 5Z M12 2v14'
    };
    const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
    const button = (cmd, name, label='') => '<button type="button" class="pa-no-icons" data-view="'+cmd+
        '" aria-label="'+name+'" title="'+name+'">'+icon(cmd)+label+'</button>';
    // Při periodickém obnovení DOM zachovej pohled, při příchodu na jiné místo sleduj hráče.
    let camera;
    function open(loc, km) {
        const name = escapeHtml(loc?.name || 'Moje poloha');
        return '<pp-atlas data-km="'+km+'"><div class="ma-tools pa-no-icons">'+
            button('home','Zaměřit vlastní polohu', '<span>'+name+'</span>')+
            button('out','Oddálit')+button('in','Přiblížit')+button('fit','Celá mapa')+
            '</div><div class="ma-port" tabindex="0" role="region" aria-label="Mapa světa">'+
            '<div class="ma-paper">';
    }
    const close = '</div></div><div class="ma-bottom pa-no-icons">'+
        '<span class="ma-north">'+icon('compass')+'S</span><span class="ma-scale"></span>'+
        button('eye','Zobrazovat značky','<span>Značky</span>')+'</div></pp-atlas>';

    class Atlas extends HTMLElement {
        connectedCallback() {
            queueMicrotask(() => { if (this.isConnected && !this.ready) this.mount(); });
        }
        disconnectedCallback() {
            this.resize?.disconnect();
            this.events?.abort();
            this.ready = false;
        }
        mount() {
            const grid = this.querySelector('#worldMapGrid');
            if (!grid) return;
            this.ready = true;
            // Světla jsou součástí výjevu pod ikonami, neznačí cíle ani herní nebezpečí.
            if (!grid.querySelector('.ma-glow')) {
                grid.insertAdjacentHTML('afterbegin',
                    '<div class="ma-glow" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>');
            }
            const port = this.querySelector('.ma-port'), paper = grid.parentElement;
            const here = grid.querySelector('.wm-here');
            const W = parseFloat(grid.style.width), H = parseFloat(grid.style.height);
            const player = () => here ? [parseFloat(here.style.left)+step/2,parseFloat(here.style.top)+step/2] : [W/2,H/2];
            const key = [here?.dataset.loc, ...player(), window._mapLayoutApplied].join('/');
            if (camera?.key !== key) camera = {key, point:player(), level:1, fit:false, marks:true};
            const view = camera;
            const pin = grid.querySelector('.li-map-pin');
            if (pin && view.pin !== pin.textContent) {
                view.fit = false;
                view.marks = true;
                view.level = 1;
                view.point = [parseFloat(pin.style.left),parseFloat(pin.style.top)];
            }
            view.pin = pin?.textContent;
            if (view.filter !== state.mapFilter) view.marks = true;
            view.filter = state.mapFilter;
            const tool = k => this.querySelector('[data-view="'+k+'"]');
            let scales = landscape;
            let scale = 1, lockedX, lockedY;
            const mark = () => {
                this.classList.toggle('ma-quiet', !view.marks);
                tool('eye').setAttribute('aria-pressed',String(view.marks));
                tool('eye').title = view.marks ? 'Skrýt značky' : 'Ukázat značky';
            };
            const place = () => {
                if (!port.clientWidth) return;
                const fit = Math.min(port.clientWidth/W, Math.max(240,window.innerHeight*.70)/H);
                scales = port.clientWidth < 610 && window.innerHeight > window.innerWidth ? portrait : landscape;
                scale = view.fit ? fit : scales[view.level];
                this.classList.toggle('ma-fit',view.fit);
                this.classList.toggle('ma-tiny',scale < .55);
                this.style.setProperty('--ma-zoom',scale);
                paper.style.width = W*scale+'px';
                paper.style.height = H*scale+'px';
                tool('out').disabled = view.fit;
                tool('in').disabled = !view.fit && view.level===scales.length-1;
                tool('fit').setAttribute('aria-pressed',String(view.fit));
                tool('fit').title = view.fit ? 'Zpět na detail' : 'Celá mapa';
                const dist = scale < .5 ? 4 : scale < .95 ? 2 : 1;
                const bar = this.querySelector('.ma-scale');
                bar.textContent = Number(this.dataset.km)*dist+' km';
                bar.style.width = dist*step*scale+'px';
                port.scrollLeft = view.point[0]*scale-port.clientWidth/2;
                port.scrollTop = view.point[1]*scale-port.clientHeight/2;
                // Po změně měřítka prohlížeč zaokrouhlí posun na celé pixely.
                // Původní přesný střed měň jen při skutečném posunu uživatelem.
                lockedX = port.scrollLeft;
                lockedY = port.scrollTop;
            };
            this.events = new AbortController();
            const listen = (el, type, cb, capture=false) => el.addEventListener(type, cb, {capture,signal:this.events.signal});
            listen(port,'scroll',()=>{
                if (view.fit || !port.clientWidth || (port.scrollLeft===lockedX && port.scrollTop===lockedY)) return;
                lockedX = lockedY = null;
                view.point = [port.scrollWidth<=port.clientWidth ? W/2 : (port.scrollLeft+port.clientWidth/2)/scale,
                    port.scrollHeight<=port.clientHeight ? H/2 : (port.scrollTop+port.clientHeight/2)/scale];
            });
            listen(this,'click',e=>{
                const cmd = e.target.closest('[data-view]')?.dataset.view;
                if (!cmd) return;
                if (cmd==='eye') { view.marks = !view.marks; mark(); return; }
                if (cmd==='home') { view.point=player(); view.fit=false; view.marks=true; mark(); }
                if (cmd==='fit') view.fit=!view.fit;
                if (cmd==='out') {
                    if (view.level) view.level--;
                    else view.fit=true;
                }
                if (cmd==='in') {
                    if (view.fit) {view.fit=false; view.level=0;}
                    else view.level=Math.min(scales.length-1,view.level+1);
                }
                place();
            });
            // Přehled na malém displeji slouží jen k zaměření detailu. Klepnutí nesmí zahájit cestu.
            let drag, moved = false;
            listen(port,'pointerdown',e=>{
                moved=false;
                if (e.pointerType!=='mouse' || e.button!==0) return;
                drag = {x:e.clientX,y:e.clientY,l:port.scrollLeft,t:port.scrollTop};
            });
            listen(port,'pointermove',e=>{
                if (!drag || !(e.buttons&1)) return;
                const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
                if (!moved && Math.hypot(dx,dy)<5) return;
                if (!moved) port.setPointerCapture(e.pointerId);
                moved=true;
                port.scrollLeft=drag.l-dx;
                port.scrollTop=drag.t-dy;
            });
            const end=()=>{drag=null;};
            listen(port,'pointerup',end);
            listen(port,'pointercancel',end);
            listen(port,'click',e=>{
                if (moved && e.detail) { e.stopPropagation(); moved=false; return; }
                if (!view.fit || !e.detail || e.target.closest('.li-map-pin')) return;
                e.stopPropagation();
                if (!grid.contains(e.target)) return;
                const box=grid.getBoundingClientRect();
                view.point=[(e.clientX-box.left)/scale,(e.clientY-box.top)/scale];
                view.fit=false;
                place();
            },true);
            listen(port,'keydown',e=>{
                const tile=e.target.closest('.wm-tile');
                if (tile && (e.key==='Enter'||e.key===' ')) {e.preventDefault();tile.click();}
            });
            let hovered;
            listen(grid,'pointerover',e=>{
                hovered?.classList.remove('ma-highlight');
                const id=e.target.closest('.wm-path')?.dataset.loc;
                hovered=id ? grid.querySelector('line[data-road="'+CSS.escape(id)+'"]') : null;
                hovered?.classList.add('ma-highlight');
            });
            listen(grid,'pointerleave',()=>hovered?.classList.remove('ma-highlight'));
            mark();
            place();
            listen(window,'resize',place);
            if (window.ResizeObserver) {
                this.resize = new ResizeObserver(place);
                this.resize.observe(port);
            }
        }
    }
    customElements.define('pp-atlas',Atlas);
    return {step,open,close};
})();
