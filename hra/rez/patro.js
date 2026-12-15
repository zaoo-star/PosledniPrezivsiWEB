// Malá pochozí místnost nad nebo pod půdorysem domu. Zpět se vždy vracíme
// na stejné pole. Nálezy se účtují spolu se zbytkem výpravy.
window.PPPatro=(()=>{
    'use strict';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const shelves=['Lednice','Odpadkový koš','Skříň','Zásuvka','Kufr'];
    function enter(x,n,level){
        const {E,r}=x,T=PPTabor,back=()=>T.house(x,n);
        if(T.here(x)!==n)return;
        const key='h'+n+'p'+level,secret='tunel'+n;
        let cell=20,walk=[],start=0,frame=0,dir=4,action,here;
        const down=level<0,tr=PPSvet.T;
        const safe=tr('Trezor','Safe'),token='vault'+n;
        const hasKey=()=>!!r.keys?.[token];
        const dog=window.PPParta?.dog();
        const wall=down?new Set([2,7,12,17]):new Set([6,7,8,18]);
        const goods=new Map(down?[[0,0],[16,1],[4,4],[14,2]]:[[0,2],[9,3],[21,4]]);
        const hidden=q=>down&&!r.opened[secret]&&q%5>2;
        const blocked=q=>wall.has(q)&&!(q===12&&r.opened[secret]&&down)||hidden(q);
        const point=i=>({x:200+39*(i%5-Math.floor(i/5)),y:79+20*(i%5+Math.floor(i/5))});
        const neighbors=i=>[i-5,i+5,...(i%5===0?[]:[i-1]),...(i%5===4?[]:[i+1])].filter(q=>q>=0&&q<25&&!blocked(q));
        const title=down?'Sklep':'Horní patro';
        const box=T.panel(x,title,down&&dog&&!r.opened[secret]?tr('Pes škrábe na prostřední kámen.','The dog is scratching at the middle stone.'):'Klepni na podlahu nebo na předmět.',[['Zpět do přízemí',back,null,false,'','back']],{view:'room',sub:'DŮM '+(n+1)+' · '+(down?'−1':'+1')});
        if(!box)return;
        box.classList.add('kr-room');
        const cv=document.createElement('canvas'),g=cv.getContext('2d');
        cv.width=800;cv.height=546;cv.setAttribute('aria-label',title+' • klepni, kam chceš jít');
        const note=box.querySelector('p'),btn=document.createElement('button');
        note.before(cv);box.lastChild.prepend(btn);btn.className='yes';btn.disabled=true;btn.textContent='Prohlédnout';
        btn.onclick=()=>{if(action&&!walk.length&&cv.isConnected&&window._explore3D===E&&!E.inCombat)action();};
        let seed=((n+1)*119+Math.abs(level))>>>0;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const grit=document.createElement('canvas');
        grit.width=800;grit.height=546;
        const gc=grit.getContext('2d');
        for(let i=0;i<46000;i++){
            gc.fillStyle=rand()<.44?'#e1bd8750':'#120b0959';
            gc.fillRect(rand()*800,rand()*546,rand()*2.2+1,rand()+.8);
        }
        function line(c,w,...coords){
            g.beginPath();g.strokeStyle=c;g.lineWidth=w;
            for(let i=0;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);
            g.stroke();g.lineWidth=1;
        }
        function metal(x,y,i,opened){
            g.save();g.translate(x,y);
            const left=['#958a71','#645849','#65412c','#71523a','#594532'][i];
            const h=[45,21,46,22,12][i];
            if(i===1){
                g.fillStyle='#33271e';g.beginPath();g.ellipse(0,0,15,7,0,0,2*Math.PI);g.fill();
                poly([[-15,-21],[15,-21],[12,0],[6,4],[-6,4],[-12,0]],'#584b3e','#281d17');
                for(let l=-10;l<=10;l+=4)line(l<0?'#281d17':'#968572',1.8,l,-18,l*.85,1);
                g.beginPath();g.ellipse(0,-21,15,6,0,0,2*Math.PI);g.fillStyle='#201715';g.fill();g.strokeStyle='#b39569';g.lineWidth=2;g.stroke();
            }else{
                block(0,0,19,h,left,opened?'#504639':i===0?'#c5bca4':'#977d59');
                g.transform(1,.5,0,1,-19,-9.5);
                g.fillStyle=opened?'#2a2117':i===0?'#c1baa5':left;g.fillRect(1,1-h,17,h-2);
                for(let j=0;j<16;j++){
                    g.fillStyle=['#ffffff0d','#2914092d','#1207001a'][j%3];
                    g.fillRect(j+1,-h+1,1,h-2);
                }
                line('#140f0c',1.3,1,-h*.72,18,-h*.72);
                if(i===0){
                    line('#5b5040',2,14,-h*.65,14,-h*.42);
                    g.fillStyle='#953d24';g.fillRect(4,-h*.91,5,4);
                    g.fillStyle='#efd390';g.fillRect(4,-h*.61,6,7);
                }else if(i===2){
                    line('#1f130d',1.6,9,0,9,-h+2);
                    for(const j of [6,12])line('#c9a354',1.25,j,-h*.57,j,-h*.42);
                }else if(i===3){
                    for(let r=1;r<4;r++){line('#1d130d',1,0,-r*5,18,-r*5);line('#d6b885',1,7,-r*5+2,11,-r*5+2);}
                }else{
                    for(const u of [4,14])line('#b69258',2,u,-h,u,-1);
                    line('#302013',2,7,-h,7,-h-4,12,-h-4,12,-h);
                }
                if(opened)poly([[1,-h],[1,0],[-8,10],[-8,10-h]],left,'#1d130e');
            }
            g.restore();
        }
        function poly(pts,c,s){
            g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fillStyle=c;g.fill();
            if(s){g.strokeStyle=s;g.stroke();}
        }
        function block(x,y,a,h,color,top){
            const b=a*.5;
            poly([[x-a,y],[x,y+b],[x,y+b-h],[x-a,y-h]],color,'#1d1513');
            poly([[x+a,y],[x,y+b],[x,y+b-h],[x+a,y-h]],'#241f1b','#17110b');
            poly([[x-a,y-h],[x,y+b-h],[x+a,y-h],[x,y-b-h]],top,'#907757');
        }
        function draw(t){
            if(!cv.isConnected||E!==window._explore3D)return;
            let a=point(cell),k=0;
            if(walk.length){
                k=reduced.matches?1:Math.max(0,Math.min(1,(t-start)/245));
                const b=point(walk[0]);dir=PPLes.art.facing(a,b,dir);
                a={x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k};
                if(k>=1){PPObloha.sound('step',(a.x-200)/350,.17);cell=walk.shift();start=t;k=0;if(!walk.length)arrive();}
            }
            g.setTransform(2,0,0,2,0,0);
            const floor=g.createRadialGradient(195,125,24,202,135,210);
            floor.addColorStop(0,'#483426');floor.addColorStop(1,'#0e0b0a');
            g.fillStyle=floor;g.fillRect(0,0,400,273);
            for(let i=0;i<5;i++)for(const side of [-1,1]){
                const x=200+side*i*39,y=61+i*20;
                if(hidden(i)&&side===1)continue;
                for(let j=0;j<6;j++){
                    const u=x+(j%2?7:0),v=y-j*9;
                    poly([[u,v],[u+side*39,v+20],[u+side*39,v+11],[u,v-9]],down?['#403a33','#54493a'][(j+i)%2]:'#503728','#261a15');
                }
            }
            for(const sign of [-1,1]){
                const len=sign>0&&hidden(4)?61:169;
                for(let j=0;j<2;j++){
                    const y=18+j*6;
                    line('#1d1410',4,200,y,200+sign*len,y+len*.5);
                    line(down?'#9c7353':'#b38b58',1.3,200,y-1,200+sign*len,y+len*.5-1);
                }
                for(let i=0;i<len;i+=39)line('#271a14',3,200+sign*i,14+i*.5,200+sign*i,28+i*.5);
            }
            for(const u of [-100,-65,26]){
                if(u>0&&down&&hidden(4))continue;
                const y=30+Math.abs(u)*.5;
                g.save();g.translate(200+u,y);g.transform(1,u>0?.5:-.5,0,1,0,0);
                g.fillStyle='#1b130d';g.fillRect(-10,-2,22,24);
                g.fillStyle=down?'#452e20':'#d99d57';g.fillRect(-8,0,18,19);
                line('#302219',2,1,-1,1,20);line('#302219',2,-9,9,10,9);
                if(down)line('#956039',4,-12,16,12,4);g.restore();
            }
            const tiles=Array.from({length:25},(_,q)=>q).sort((a,b)=>point(a).y-point(b).y);
            for(const q of tiles){
                if(hidden(q))continue;
                const {x,y}=point(q);
                block(x,y,39,4,'#352820',walk.includes(q)?'#988354':(down?['#514c40','#62584b']:['#845a39','#715236'])[q%2]);
                if(!down)for(let k=-2;k<=2;k++){
                    const u=k*6;
                    line('#2c1a14a1',.85,x-18+u,y-13-u*.5,x+18+u,y+5-u*.5);
                }else if(q%3===0)line('#261b14ac',1.4,x-26,y-3,x-11,y-1,x-5,y-7,x+2,y-5,x+6,y-11);
                for(let j=1;j<=6;j++){
                    const u=x-33+(q*911+j*13)%62,v=y-4+((j*537+q)%8-4);
                    g.fillStyle=j%3?'#1e120e44':'#e0c99352';g.fillRect(u,v,1+j%4,1);
                }
                if(q===20)for(let f=0;f<4;f++)block(x+f*7-12,y-f*3,13,3+f*4,'#826444','#b99059');
            }
            function hero(){
                PPPatina.shadow(g,a.x,a.y,53);
                g.strokeStyle='#c1ed7f';g.beginPath();g.ellipse(a.x,a.y,17,8,0,0,2*Math.PI);g.stroke();
                if(!PPLes.art.player(g,a.x,a.y,64,dir,k?1+Math.floor(k*12):0,E.ve2,{walk:k||null},t)){
                    const img=_cv2Img('figurka0');if(img?.naturalWidth)g.drawImage(img,a.x-20,a.y-54,40,55);
                }
            }
            let painted=false;
            for(const q of tiles){
                if(hidden(q))continue;
                const {x,y}=point(q);
                if(y>a.y+3&&!painted){hero();painted=true;}
                if(blocked(q)){
                    for(let i=0;i<4;i++){
                        block(x,y-i*10,26,10,i%2?'#584539':'#67503a','#8e7653');
                        const j=i%2?7:17;
                        for(const side of [-1,1])line('#211710',1,x+side*j,y-i*10+12-j*.5,x+side*j,y-i*10+2-j*.5);
                    }
                    if(q===12&&down){
                        line('#1c1310',2,x-14,y-34,x-9,y-24,x-13,y-17,x-6,y-11);
                        line('#d8ad67',1.7,x-18,y-10,x-5,y-4);
                    }
                }else if(goods.has(q)){
                    const i=goods.get(q),opened=r.opened[key+'_'+q]&&Date.now()-r.opened[key+'_'+q]<PPKraj.day;
                    const h=[40,19,46,22,10][i];
                    metal(x,y,i,opened);
                    if(!opened){
                        g.fillStyle='#ffe391';g.textAlign='center';g.font='600 13px "PA Oswald"';
                        const label=down&&q===14?safe:tr(shelves[i],['Fridge','Bin','Wardrobe','Drawer','Trunk'][i]);
                        g.strokeStyle='#150e08';g.lineWidth=3;g.strokeText(label,x,y-h-15);g.fillText(label,x,y-h-15);g.lineWidth=1;
                    }
                }
            }
            if(!painted)hero();
            g.save();g.globalCompositeOperation='overlay';g.globalAlpha=.88;g.drawImage(grit,0,0,400,273);g.restore();
            const u=down?87:236,v=down?69:35;
            line('#19130f',1.6,u,v-26,u,v+10);
            poly([[u-10,v+15],[u-3,v+7],[u+3,v+7],[u+10,v+15]],'#362118','#b6844d');
            PPPatina.shade(g,u,v+17,42,38,'#f9a04191');
            g.fillStyle='#fff5cb';g.fillRect(u-3,v+15,6,4);
            const shade=g.createRadialGradient(a.x,a.y-20,28,a.x,a.y-10,286);
            shade.addColorStop(0,'#ffc87717');shade.addColorStop(1,down?'#080b10b5':'#1c150e82');
            g.fillStyle=shade;g.fillRect(0,0,400,273);
            if(walk.length||t<start+800)frame=requestAnimationFrame(draw);
        }
        function arrive(){
            btn.disabled=false;
            if(here===12&&down&&!r.opened[secret]){
                note.textContent='Za uvolněnou cihlou je dutina.';btn.textContent='Odkrýt průchod';
                action=()=>{r.opened[secret]=Date.now();saveGame(true);btn.disabled=true;note.textContent='Vzadu je další místnost. Projdi otvorem.';draw(performance.now());};
            }else if(goods.has(here)){
                const locked=down&&here===14;
                if(locked&&!hasKey()){
                    note.textContent=tr('Zamčeno. Na štítku stojí „zásuvka v patře“.','Locked. The tag reads “upstairs drawer”.');
                    btn.textContent=tr('Chybí klíč','Key needed');btn.disabled=true;action=null;return;
                }
                const what=locked?safe:shelves[goods.get(here)];
                note.textContent=window.ppT?ppT(what):what;btn.textContent=tr('Prohledat','Search');
                action=()=>{
                    if(btn.disabled)return;
                    btn.disabled=true;
                    const wasOpen=!!r.opened[key+'_'+here]&&Date.now()-r.opened[key+'_'+here]<PPKraj.day;
                    let result=T.search(x,key+'_'+here,locked?'Kufr':what);
                    if(window.ppT)result=ppT(result);
                    if(locked&&!wasOpen)result=safe+' • '+result.split(' • ').at(-1);
                    if(!down&&here===9&&!hasKey()){
                        (r.keys??={})[token]=true;
                        result=tr('Klíč k trezoru ve sklepě • ','Key to the cellar safe • ')+result;
                        window.PPParta?.remember('key');
                    }
                    note.textContent=result;add3DLog(result);saveGame(true);draw(performance.now());
                };
            }else if(here===20){
                note.textContent='Schody do přízemí';btn.textContent='Po schodech';action=back;
            }else{
                note.textContent=down&&!r.opened[secret]?'Prostřední kámen zní dutě.':'Klepni na předmět, který tě zajímá.';
                btn.disabled=true;action=null;
            }
        }
        cv.onclick=e=>{
            if(walk.length)return;
            const b=cv.getBoundingClientRect(),u=(e.clientX-b.left)*400/b.width,v=(e.clientY-b.top)*273/b.height;
            const d=q=>Math.abs(point(q).x-u)+Math.abs(point(q).y-v)*1.95;
            const found=Array.from(goods.keys()).filter(q=>!hidden(q)&&Math.abs(point(q).x-u)<18&&v>=point(q).y-44&&v<=point(q).y+5);
            here=found[0]??Array.from({length:25},(_,q)=>q).filter(q=>!hidden(q)).sort((a,b)=>d(a)-d(b))[0];
            if(down&&!r.opened[secret]&&Math.abs(u-200)<24&&v>111&&v<165)here=12;
            else if(!found.length&&d(here)>43)return;
            const goals=goods.has(here)||blocked(here)?neighbors(here):[here];
            const queue=[[cell]],seen=new Set([cell]);
            for(const path of queue){
                const p=path.at(-1);
                if(goals.includes(p)){
                    walk=path.slice(1);start=performance.now();btn.disabled=true;
                    if(!walk.length)arrive();
                    cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);return;
                }
                for(const q of neighbors(p))if(!seen.has(q)&&!goods.has(q)){seen.add(q);queue.push([...path,q]);}
            }
            note.textContent='Tudy cesta nevede.';
        };
        start=performance.now();frame=requestAnimationFrame(draw);
    }
    return {enter};
})();
