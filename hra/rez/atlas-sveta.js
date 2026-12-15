// Reliéfní mapa používá souřadnice a oprávnění z klasické mapy. Nemění stav cesty.
window.PPAtlasSveta=(()=>{
    'use strict';
    const T=(cs,en)=>window.PP_LANG==='en'?en:cs;
    const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
    const icon=path=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
    const paths={
        fit:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M7 12l5-5 5 5-5 5z',
        eye:'M2 12Q12 -1 22 12Q12 25 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
        close:'M5 5L19 19M5 19L19 5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
        hero:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M11 12h2',
        list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
        compass:'M12 1V5M12 19v4M1 12h4M19 12h4M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 7l-6 3-2 7 6-3z'
    };
    const types={home:['Úkryt','Shelter'],resource:['Suroviny','Resources'],explore:['Průzkum','Exploration'],
        shop:['Obchod','Shop'],rest:['Odpočinek','Rest'],dungeon:['Podzemí','Dungeon'],dangerous:['Nebezpečí','Danger'],
        radio:['Vysílač','Radio'],service:['Služby','Services'],hostile:['Nepřátelé','Hostiles'],medical:['Léčení','Healing'],
        npc:['Setkání','Encounter'],settlement:['Osada','Settlement'],brothel:['Podnik','Club'],empty:['Volná krajina','Open country'],
        city:['Město','Town'],mine:['Důl','Mine'],faction:['Frakce','Faction']};
    const prime=['bucovice','frozen_lake','ruined_city','nuclear_plant','volcano_edge','ghost_city','mountain_pass',
        'swamp','trader_camp','crater','military_base','sunken_village','observatory','power_plant','pirate_cove',
        'old_church','swamp_cabin','waterfall','abandoned_mine','dense_forest','radio_tower','airport','junkyard'];
    function button(){
        return '<button type="button" class="pp-otevrit-atlas" data-noi18n onclick="PPAtlasSveta.open()">'+
          T('Otevřít mapu krajiny','Open terrain map')+icon(paths.compass)+'</button>';
    }
    function open(){
        const grid=document.getElementById('worldMapGrid');
        if(!grid||document.querySelector('.pp-atlas-sveta'))return;
        const cells=new Map(Array.from(grid.querySelectorAll('.wm-tile[data-loc]'),el=>[el.dataset.loc,el]));
        const current=state.world.currentLocation;
        const places=[];
        for(const loc of WORLD_LOCATIONS){
            const el=cells.get(loc.id);
            if(!el||(+el.style.opacity<.1&&el.style.opacity&&loc.id!==current))continue;
            const known=el.classList.contains('wm-known');
            const name=known?(window.ppT?.(loc.name)||loc.name):T('Neznámé místo','Unknown location');
            places.push({x:loc.x,y:loc.y,id:loc.id,type:known?loc.type:'?',name,near:el.classList.contains('wm-path')});
        }
        show({places,current,unit:GRID_SIZE_KM,src:'rez/atlas-sveta.webp',action:id=>{
            // Počasí, čas i stav mapy se mohly během prohlížení změnit.
            if(state.world.currentLocation!==current || state.world.traveling || window.combatState)return;
            const dest=Array.from(document.querySelectorAll('#worldMapGrid .wm-tile[data-loc]')).find(el=>el.dataset.loc===id);
            if(dest)dest.click();
        }});
    }
    function show({places,current,unit,src,action}){
        if(!places.length||document.querySelector('.pp-atlas-sveta'))return;
        const home=places.find(p=>p.id===current);
        if(!home)return;
        const preview=!action,dialog=document.createElement('dialog');
        const title=T('Pustina','The Wasteland');
        const hint=T('Vybrat místo','Choose location');
        dialog.className='pp-atlas-sveta';dialog.setAttribute('data-noi18n','');dialog.setAttribute('aria-label',title);
        const btn=(key,name)=>'<button data-a="'+key+'" title="'+name+'" aria-label="'+name+'">'+icon(paths[key])+'</button>';
        dialog.innerHTML='<header><div class="pa-flex"><div class="pa-title">'+title+'</div><small>'+
            (preview?T('NÁHLED MAPY','MAP PREVIEW'):T('MAPA KRAJINY','TERRAIN MAP'))+
            '</small></div><div class="pa-menu" title="'+hint+'">'+icon(paths.list)+'<select aria-label="'+hint+'"></select></div>'+
            btn('eye',T('Značky na mapě','Map markers'))+btn('fit',T('Celá mapa','Whole map'))+
            (preview?'':btn('close',T('Zpět na původní mapu','Back to the original map')))+'</header>'+
            '<div class="pa-field"><canvas tabindex="0" aria-label="'+T('Mapa. Šipky posouvají, plus a minus mění měřítko.','Map. Pan with arrows and zoom with plus and minus.')+'"></canvas>'+
            '<div class="pa-tools">'+btn('plus',T('Přiblížit','Zoom in'))+btn('minus',T('Oddálit','Zoom out'))+
            btn('hero',T('Moje poloha','My location'))+'</div><div class="pa-scale"><span></span><i></i></div></div>'+
            '<footer><div aria-live="polite" class="pa-flex"><small></small><strong class="pa-place"></strong><small></small></div><button data-a="go"></button></footer>';
        document.body.append(dialog);
        const q=s=>dialog.querySelector(s),cv=q('canvas'),g=cv.getContext('2d',{alpha:false}),menu=q('select'),go=q('[data-a=go]');
        const eye=q('[data-a=eye]'),fit=q('[data-a=fit]');
        const opt=document.createDocumentFragment();
        for(const p of [...places].sort((a,b)=>a.name.localeCompare(b.name,window.PP_LANG==='en'?'en':'cs'))){
            opt.append(new Option(p.name+'  ['+p.x+', '+p.y+']',p.id));
        }
        menu.append(opt);
        const art=new Image(),pointers=new Map();
        let width,height,ratio,zoom=0,min,max,px=0,py=0,selected=home,markers=true,raf=0,hit=[],failed=false;
        const scale=p=>[width/2+(p.x-px)*zoom,height/2+(p.y-py)*zoom];
        function limit(){
            const u=Math.max(0,11.5-(width/2-48)/zoom),v=Math.max(0,10.5-(height/2-48)/zoom);
            px=clamp(px,-u,u);py=clamp(py,-v,v);
        }
        function redraw(){if(!raf&&dialog.open)raf=requestAnimationFrame(draw)}
        function resize(){
            const old=zoom===min;
            width=cv.clientWidth;height=cv.clientHeight;
            if(width<1||height<1)return;
            ratio=Math.min(devicePixelRatio||1,2.4,Math.sqrt(2300000/(width*height)));
            cv.width=Math.round(width*ratio);cv.height=Math.round(height*ratio);
            min=Math.min(width/23,height/21);
            max=Math.max(min*1.6,134);
            if(old||!zoom||zoom<min)overview();else{zoom=Math.min(zoom,max);limit();redraw()}
        }
        function overview(){zoom=min;px=py=0;redraw()}
        function change(z,x=width/2,y=height/2){
            const next=clamp(z,min,max);
            px+=(x-width/2)*(1/zoom-1/next);py+=(y-height/2)*(1/zoom-1/next);
            zoom=next;limit();redraw();
        }
        function detail(p){
            selected=p;menu.value=p.id;
            const here=p===home,dist=Math.hypot(p.x-home.x,p.y-home.y)*unit;
            const flag=here?T('VAŠE POLOHA','YOU ARE HERE'):T(...(types[p.type]||['Neznámé','Unknown'])).toUpperCase();
            q('footer small').textContent=flag+'   ·   ['+p.x+', '+p.y+']';
            q('.pa-place').textContent=p.name;
            q('footer small:last-child').textContent=here?
                T('Táhni mapu nebo přibliž dvěma prsty','Drag to pan or pinch to zoom'):
                (+dist.toFixed(1)).toLocaleString(window.PP_LANG==='en'?'en-GB':'cs-CZ')+' km  ·  '+
                (p.near?T('Přímá cesta','Direct route'):T('Vzdálená lokalita','Distant location'));
            go.textContent=preview?T('Přiblížit','Zoom in'):p.type==='?'&&p.near?T('Vyrazit','Travel'):T('Detail','Details');
            redraw();
        }
        function focus(p){markers=true;zoom=clamp(Math.max(74,zoom),min,max);px=p.x;py=p.y;limit();detail(p)}
        const colors={home:'#ffdf9a',hostile:'#fa8960',dangerous:'#ff9b72',medical:'#89d8ac',shop:'#ffd885',dungeon:'#c8b1fa',city:'#ffe0a2',rest:'#93dad2',mine:'#d1bea5',resource:'#b8d698'};
        function pin(x,y,p,large){
            const own=p===home,sel=p===selected,r=own?12:sel?10:large?6:3;
            const col=sel||own?'#ffe098':colors[p.type]||'#e4dbbd';
            g.save();g.translate(x,y);
            if(own||sel){
                const halo=g.createRadialGradient(0,0,r*.65,0,0,r*2.7);
                halo.addColorStop(0,own?'#edb44599':'#ffd88680');halo.addColorStop(1,'#ffb84c00');
                g.fillStyle=halo;g.fillRect(-3*r,-3*r,6*r,6*r);
                g.beginPath();g.arc(0,0,r+5,0,2*Math.PI);g.lineWidth=1.1;g.strokeStyle=col;g.stroke();
            }
            g.rotate(Math.PI/4);g.fillStyle='#151a19';g.strokeStyle='#151615';g.lineWidth=3;
            g.strokeRect(-r,-r,2*r,2*r);g.fillRect(-r,-r,2*r,2*r);
            g.strokeStyle=col;g.lineWidth=own||sel?2:1.15;g.strokeRect(-r,-r,2*r,2*r);
            if(large&&p.type!=='?'){g.fillStyle=col;g.fillRect(-r*.45,-r*.45,.9*r,.9*r)}
            if(own||p.type==='?'){
                g.rotate(-Math.PI/4);
                if(own){
                    g.fillStyle='#181b19';g.fillRect(-9,-7,18,14);g.beginPath();g.moveTo(0,-10);g.lineTo(7,7);g.lineTo(0,3);g.lineTo(-7,7);g.closePath();g.fillStyle=col;g.fill();
                }else if(large){g.font='bold 11px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText('?',0,0)}
            }
            g.restore();
        }
        function draw(){
            raf=0;if(!zoom||!dialog.open)return;
            g.setTransform(ratio,0,0,ratio,0,0);
            g.fillStyle='#0d1516';g.fillRect(0,0,width,height);
            const [mx,my]=scale({x:-11.5,y:-10.5}),w=23*zoom,h=21*zoom;
            if(art.naturalWidth){
                g.imageSmoothingEnabled=true;
                if(mx>0||my>0||mx+w<width||my+h<height){
                    // Kartografický rám při oddálení na obrazovkách jiného poměru stran.
                    const size=Math.max(width,height);
                    g.save();g.globalAlpha=.13;
                    g.drawImage(art,(width-size)/2,(height-size)/2,size,size);
                    g.restore();
                    g.strokeStyle='#ead4a91a';g.lineWidth=.8;g.beginPath();
                    for(let x=width/2%38;x<width;x+=38){g.moveTo(x,0);g.lineTo(x,height)}
                    for(let y=height/2%38;y<height;y+=38){g.moveTo(0,y);g.lineTo(width,y)}
                    g.stroke();
                    const top=my>=103;
                    if(top||mx>=120){
                        g.save();g.translate(top?width/2:mx*.5,top?my*.5:height*.5);
                        for(let i=0;i<16;i++){
                            g.rotate(Math.PI/8);
                            g.fillStyle=i%4===3?'#e4cb98':'#bfa36b9c';
                            g.beginPath();g.moveTo(-2,0);g.lineTo(0,i%4===3?-34:-21);g.lineTo(3,0);g.fill();
                        }
                        g.strokeStyle='#d5bc87';g.beginPath();g.arc(0,0,27,0,Math.PI*2);g.stroke();
                        g.fillStyle='#ffde9e';g.textAlign='center';g.textBaseline='middle';g.font='600 13px "PA Oswald", sans-serif';
                        g.fillText(T('S','N'),0,-41);g.fillText(T('J','S'),0,41);
                        g.fillText(T('Z','W'),-41,0);g.fillText(T('V','E'),41,0);g.restore();
                    }
                }
                g.drawImage(art,mx,my,w,h);
                if(markers){g.fillStyle='#09101326';g.fillRect(mx,my,w,h)}
                g.lineWidth=1;g.strokeStyle='#d2a46399';g.strokeRect(mx+.5,my+.5,w-1,h-1);
            }else{
                g.fillStyle='#e6d3ac';g.textAlign='center';g.font='16px "PA Oswald", sans-serif';
                g.fillText(failed?T('Podklad se nenačetl','Terrain unavailable'):T('Načítám krajinu…','Loading terrain…'),width/2,36);
            }
            const km=zoom<35?4:zoom<78?2:1;
            q('.pa-scale i').style.width=Math.max(1,km*zoom/unit)+'px';
            q('.pa-scale span').textContent=km+' km';
            eye.setAttribute('aria-pressed',String(markers));fit.setAttribute('aria-pressed',String(zoom===min));
            q('[data-a=plus]').disabled=zoom>=max;
            q('[data-a=minus]').disabled=zoom<=min;
            hit=[];
            if(!markers)return;
            const all=[];
            for(const p of places){
                const [x,y]=scale(p);
                if(x<-10||y<-10||x>width+10||y>height+10)continue;
                const major=prime.indexOf(p.id);
                const order=p===selected?-5:p===home?-4:p.type==='?'?60:major>=0?major:p.type==='empty'?90:p.near?35:50;
                if(zoom<34&&order>=Math.max(3,Math.floor(w/105)))continue;
                if(zoom<53&&order>=35)continue;
                all.push({x,y,p,order});
            }
            all.sort((a,b)=>a.order-b.order);
            const boxes=[];
            const overlaps=(x,y,w,h)=>boxes.some(b=>Math.abs(x-b.x)<w+b.w&&Math.abs(y-b.y)<h+b.h);
            for(const o of all){
                if(o.order>=0&&overlaps(o.x,o.y,zoom<50?18:8,zoom<50?18:8))continue;
                boxes.push({x:o.x,y:o.y,w:9,h:9});hit.push(o);
            }
            if(selected!==home&&selected.near){
                const a=scale(home),b=scale(selected);
                g.save();g.beginPath();g.moveTo(...a);g.lineTo(...b);
                g.lineWidth=4;g.strokeStyle='#20180591';g.stroke();g.lineWidth=2;g.setLineDash([5,4]);g.strokeStyle='#ffe198';g.stroke();g.restore();
            }
            for(let i=hit.length-1;i>=0;i--){
                const {x,y,p,order}=hit[i];pin(x,y,p,order<35||zoom>=73&&order<90);
            }
            g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
            for(const o of hit){
                const {x,y,p,order}=o;
                if(order>=60||zoom<65&&order>=35)continue;
                const star=order<0,big=order<25;
                g.font=big?'bold '+(star?17:15)+'px Georgia, serif':'500 13px "PA Oswald", sans-serif';
                const half=g.measureText(p.name).width*.5+6;
                const cx=clamp(x,half+3,width-half-3);
                const dy=star?30:20;
                for(const cy of [y+dy,y-dy]){
                    if(cy>height-12||cy<13||overlaps(cx,cy,half,10))continue;
                    if(cx+half>width-66&&cy>height-180||cx-half<80&&cy>height-56)continue;
                    boxes.push({x:cx,y:cy,w:half,h:10});// Popisek patří k místu, i když se posunul u okraje.
                    o.label={cx,cy,half};
                    g.save();g.fillStyle=star?'#17170fdf':'#0b1112a6';g.beginPath();g.roundRect(cx-half,cy-10,half*2,21,4);g.fill();
                    g.strokeStyle='#090b0a';g.lineWidth=2.2;g.strokeText(p.name,cx,cy+1);
                    g.fillStyle=star?'#ffe097':'#fff3d4';g.fillText(p.name,cx,cy+1);g.restore();break;
                }
            }
        }
        let moved=false,span=0,mid=null;
        const point=e=>{const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
        function pair(){
            const [a,b]=Array.from(pointers.values());
            return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
        }
        cv.onpointerdown=e=>{
            if(e.button!==0||pointers.size>=2)return;
            cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));
            moved=pointers.size>1;span=0;mid=moved?pair():null;
        };
        cv.onpointermove=e=>{
            const prev=pointers.get(e.pointerId);if(!prev)return;
            const next=point(e);pointers.set(e.pointerId,next);
            if(mid){
                const a=pair();
                px-=(a.x-mid.x)/zoom;py-=(a.y-mid.y)/zoom;
                change(zoom*a.d/mid.d,a.x,a.y);mid=a;
            }else{
                const dx=next.x-prev.x,dy=next.y-prev.y;
                span+=Math.hypot(dx,dy);if(span>6)moved=true;
                if(moved){px-=dx/zoom;py-=dy/zoom;limit();redraw()}
            }
        };
        cv.onpointercancel=cv.onlostpointercapture=e=>{if(pointers.delete(e.pointerId)){mid=null;moved=true}};
        cv.onpointerup=e=>{
            if(!pointers.delete(e.pointerId))return;
            mid=null;if(moved)return;
            const {x,y}=point(e);
            const label=hit.find(o=>o.label&&Math.abs(o.label.cx-x)<=o.label.half&&Math.abs(o.label.cy-y)<=12);
            const best=label||hit.reduce((best,o)=>Math.hypot(x-o.x,y-o.y)<(best?Math.hypot(x-best.x,y-best.y):22)?o:best,null);
            if(best){if(zoom<51)focus(best.p);else detail(best.p)}
            else if(zoom<51)change(Math.max(60,zoom*2),x,y);
        };
        cv.onwheel=e=>{e.preventDefault();const p=point(e);change(zoom*Math.exp(-clamp(e.deltaY,-150,150)*.0025),p.x,p.y)};
        cv.onkeydown=e=>{
            if(e.key==='+'||e.key==='=')change(zoom*1.4);
            else if(e.key==='-')change(zoom/1.4);
            else if(e.key==='Home')focus(home);
            else if(e.key.startsWith('Arrow')){
                px+=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;py+=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
                limit();redraw();
            }else return;
            e.preventDefault();e.stopPropagation();
        };
        menu.onchange=()=>focus(places.find(p=>p.id===menu.value)||home);
        dialog.onclick=e=>{
            const key=e.target.closest('button')?.dataset.a;
            if(key==='close')dialog.close();
            if(key==='hero')focus(home);
            if(key==='plus')change(zoom*1.42);
            if(key==='minus')change(zoom/1.42);
            if(key==='fit'){if(zoom===min)focus(selected);else overview()}
            if(key==='eye'){markers=!markers;redraw()}
            if(key==='go'){if(preview){focus(selected);change(zoom*1.4)}else{dialog.close();action(selected.id)}}
        };
        const observer=new ResizeObserver(resize);
        dialog.onclose=()=>{observer.disconnect();cancelAnimationFrame(raf);art.onload=art.onerror=null;dialog.remove()};
        if(preview)dialog.oncancel=e=>e.preventDefault();
        dialog.showModal();resize();detail(home);
        if(!preview)focus(home);
        else change(Math.max(width/23,height/21));
        observer.observe(cv);art.onload=redraw;art.onerror=()=>{failed=true;redraw()};art.src=src;
        document.fonts.ready.then(redraw);
    }
    return {button,open,show};
})();
