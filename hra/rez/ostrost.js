// Společné měřítko, detaily povrchu a efekty. Pouze dočasná data pro vykreslování.
window.PPDetail=(()=>{
    'use strict';
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const eco=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    const clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
    const limited=(navigator.deviceMemory||6)<=3||(navigator.hardwareConcurrency||6)<=3;
    const sampling=new WeakMap();
    // Počítáme čas kreslení konkrétní scény. Pauza mezi tahy nebo otevřené
    // okno tak nemohou snížit kvalitu postav. Stav se neukládá s hráčem.
    function finishFrame(cv){
        const s=sampling.get(cv);
        if(!s||!s.auto||s.flat||s.start==null)return;
        const cost=performance.now()-s.start;
        s.start=null;
        if(document.hidden||cost>2000){s.slow=s.over=0;return}
        // Skutečná cena práce i na zařízení, které se nevejde do okna měření fps.
        s.over=cost>46?s.over+1:Math.max(0,s.over-2);
        if(s.over>=5){s.level=Math.min(2,s.level+1);s.over=s.fast=0;}
        s.slow=cost>100?s.slow+1:Math.max(0,s.slow-2);
        if(s.slow>=3)s.level=2;
        // Některé telefony nabízejí WebGL, ale nestíhají skládat 3D postavy.
        // Po opakovaných propadech zůstane levnější animace do konce scény.
        if(s.slow>=6)s.flat=true;
    }
    const sprites=cv=>!!sampling.get(cv)?.flat;
    // Krátké série při čekání na povel nesmějí snižovat kvalitu. Obnova je pomalejší
    // než pokles, aby se mezi dvěma stupni zbytečně neměnila velikost plátna.
    function ratio(cv,now,walkCap=0,automatic){
        let s=sampling.get(cv);
        if(!s){s={time:0,total:0,count:0,level:0,fast:0,slow:0,over:0};sampling.set(cv,s)}
        s.start=performance.now();
        const dt=now-s.time;
        s.time=now;
        if(!document.hidden&&dt>3&&dt<(walkCap?150:88)){
            s.total+=dt;s.count++;
            if(s.total>=740&&s.count>=13){
                const fps=Math.round(s.count*1000/s.total);
                // Procházky běží na řadě mobilů při 30 snímcích za sekundu.
                if(fps<(walkCap?23:26)){s.level=Math.min(2,s.level+1);s.fast=0}
                else if(fps>=(walkCap?29:43)){
                    if(++s.fast===3){s.level=Math.max(0,s.level-1);s.fast=0}
                }else s.fast=0;
                s.total=s.count=0;
                cv.dispatchEvent(new CustomEvent('pp-render-rate',{detail:fps}));
            }
        }else if(!Number.isFinite(dt)||dt>2200||document.hidden){
            s.total=s.count=s.fast=0;
        }
        const auto=automatic??(typeof state==='object'&&state&&(state.settings?.batterySaver||'auto')==='auto');
        s.auto=auto;
        if(!auto){s.flat=false;s.slow=s.over=s.level=0}
        const scale=auto?[1,.86,.74][s.level]:1;
        const pixels=Math.max(1,cv.clientWidth*cv.clientHeight);
        const spare=document.body.classList.contains('pa-eco');
        const budget=spare?530000:limited?940000:1680000;
        const native=Math.min(devicePixelRatio||1,walkCap||Infinity,spare?1.35:limited?2:2.65,Math.sqrt(budget/pixels));
        return Math.max(.85,Math.min(native,Math.max(spare?1:Math.min(1.5,native*.88),native*scale)));
    }
    // Měkký okraj je vázaný na poměr stran displeje, ne na světovou polohu kamery.
    const corners=new WeakMap();
    function vignette(g,x,y,w,h,style){
        let cache=corners.get(g.canvas);
        if(!cache){cache={};corners.set(g.canvas,cache);}
        let image=cache[style];
        const factor=384/Math.max(w,h);
        const W=Math.max(1,Math.round(w*factor)),H=Math.max(1,Math.round(h*factor));
        if(!image||image.width!==W||image.height!==H){
            image=cache[style]=document.createElement('canvas');
            image.width=W;image.height=H;
            const c=image.getContext('2d');
            const city=style==='city',air=style==='air';
            const a=c.createRadialGradient(W/2,H*(air?.47:.5),Math.min(W,H)*(city?.3:air?.15:.22),
                W/2,H/2,Math.hypot(W,H)*(city?.52:air?.61:.58));
            a.addColorStop(0,city?'#00000000':air?'#02122300':'#1b160800');
            if(air)a.addColorStop(.67,'#02162916');
            a.addColorStop(1,city?'#0e060985':air?'#030e18a1':'#0c100e99');
            c.fillStyle=a;c.fillRect(0,0,W,H);
        }
        g.drawImage(image,x,y,w,h);
    }
    function stride(u,start,end){
        // Rozjezd jen na začátku a dobrzdění na konci. Mezi políčky zůstává rychlost stálá.
        const t=clamp(u,0,1),v=1-t;
        return t+(end?.74*t*t*v:0)-(start?.74*t*v*v:0);
    }
    function distance(G,a,x,y,cs){
        const c=G.center(a.x,a.y);
        const mid=cs?(cs.les?0:c.rh*.28)-_cv2Height(a,c.cw,cs)*.5:-c.cw*.49;
        return (c.x-x)**2+.49*(c.y+mid-y)**2;
    }
    function impact(g,t,h,weight){
        if(t<0||t>=1||eco()||reduce.matches)return;
        g.save();
        for(let i=0;i<11;i++){
            const angle=2.4*i,r=(.14+(i%5)*.064)*h*(.62+weight);
            const x=Math.cos(angle)*r*t,y=Math.sin(angle)*r*t*.48;
            const height=Math.max(0,(1-t)*h*(.42+.049*(i%4)+t*.65));
            g.globalAlpha=(1-t)*.44;
            g.fillStyle='#140d0a';g.fillRect(x-2,y,4,1.8);
            g.globalAlpha=1-t*t;
            g.fillStyle=i%3?'#ffc980':'#ff793b';
            g.beginPath();g.ellipse(x,y-height,1.2+weight,.9,angle+t*3,0,7);g.fill();
        }
        g.restore();
    }
    function health(g,x,y,w,pct){
        g.save();g.fillStyle='#fff9de82';g.fillRect(x-w/2,y,pct*w,1);
        g.fillStyle='#140f0b8c';
        for(let i=1;i<4;i++)g.fillRect(x-w/2+i*w/4-.5,y,1,5);
        g.restore();
    }
    // Zrno a praskliny jsou vázané na svět. Zrcadlené dlaždice bez čtení pixelů.
    const texture=new Map();
    function ground(g,G,zone,wet){
        if(eco()||G.z<.64)return;
        const paved=['mesto','pevnost','tovarna','laborator'].includes(zone);
        const family=paved?'asfalt':zone==='snih'?'snih':'hlina';
        const k=448;
        if(!texture.has(family)){
            texture.clear();
            const tile=document.createElement('canvas');tile.width=tile.height=k*2;
            const a=tile.getContext('2d');a.scale(2,2);
            let seed=34171;
            const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
            const grit=family==='snih'?'#dce2f2':paved?'#c5ad8b':'#e0c493';
            a.lineCap='round';
            function vein(x,y,angle,n,big){
                for(let j=0;j<n;j++){
                    const d=rand()*11+2;
                    const X=x+d*Math.cos(angle),Y=y+d*Math.sin(angle)*.62;
                    if(X<1||X>k-1||Y<1||Y>k-1)return;
                    a.strokeStyle='#d5b99947';a.lineWidth=.85;
                    a.beginPath();a.moveTo(x,y+.9);a.lineTo(X,Y+.9);a.stroke();
                    a.strokeStyle='#0c100ec7';a.lineWidth=(big?1.6:.84)*(1-j/n*.7);
                    a.beginPath();a.moveTo(x,y);a.lineTo(X,Y);a.stroke();
                    if(big&&rand()<.22)vein(X,Y,angle+1.9,5+rand()*7,false);
                    angle+=rand()*1.27-.64;x=X;y=Y;
                }
            }
            if(paved)for(let i=0;i<11;i++)vein(rand()*k,rand()*k,rand()*6.28,5+rand()*16,i%3===0);
            for(let i=0;i<4900;i++){
                const x=rand()*k,y=rand()*k,r=.37+Math.pow(rand(),6)*(paved?1.6:2.1);
                a.globalAlpha=.17+rand()*.45;
                a.fillStyle='#15120e';a.fillRect(x,y,r*1.41,r*.79);
                a.fillStyle=grit;a.fillRect(x-.17,y-r*.31,r*.91,r*.33);
            }
            for(let i=0;i<(paved?9:35);i++){
                const x=rand()*k,y=15+rand()*(k-16);
                for(let j=0;j<12;j++){
                    const l=rand()*9+2,dx=rand()*12-6;
                    a.strokeStyle=j%3?'#3b321f':'#e2bc6f';a.lineWidth=.6+rand();
                    a.beginPath();a.moveTo(x+dx*.22,y);a.quadraticCurveTo(x+dx*.37,y-l*.72,x+dx,y-l);a.stroke();
                }
            }
            texture.set(family,tile);
        }
        const {left,top,w,h,z}=G,tile=texture.get(family);
        g.save();g.globalAlpha=family==='snih'?.37:wet?.63:.73;
        for(let i=Math.floor(left/k);i*k<left+w/z;i++)for(let j=Math.floor(top/k);j*k<top+h/z;j++){
            g.save();g.translate((i+(j&1))*k,(j+(i&1))*k);g.scale(j&1?-1:1,i&1?-1:1);
            g.drawImage(tile,0,0,k,k);g.restore();
        }
        g.restore();
    }
    function ring(g,x,y,enemy,dir,t){
        g.save();g.translate(x,y);g.scale(1,.42);
        const tint=enemy?'#ff7b5c':'#d6f18c';
        g.fillStyle=enemy?'#410f0933':'#88aa4222';
        g.beginPath();g.arc(0,0,24,0,7);g.fill();
        g.strokeStyle='#120e0ad4';g.lineWidth=4.5;g.stroke();
        g.strokeStyle=tint;g.lineWidth=2.4;
        for(let i=0;i<4;i++){
            const a=i*Math.PI*.5+.09;g.beginPath();g.arc(0,0,24,a,a+1.39);g.stroke();
        }
        if(!enemy){
            g.rotate(-PPTela.angle(dir||0));g.fillStyle=tint;
            g.beginPath();g.moveTo(-5,29);g.lineTo(0,38);g.lineTo(5,29);g.closePath();g.fill();
        }
        g.restore();
    }
    function select(g,s,now){
        if(!s.ping||reduce.matches)return;
        const dt=clamp((now-s.ping.t)/430,0,1);
        if(dt>=1){s.ping=null;return;}
        g.save();g.globalAlpha=1-dt*dt;
        g.beginPath();g.ellipse(s.ping.x,s.ping.y,12+22*dt,6+10*dt,0,0,7);
        g.lineWidth=2;g.strokeStyle='#ffdc8a';g.stroke();g.restore();
    }
    function sun(g,G,zone,t,lights){
        if(eco())return;
        const {left,top,w,h,z}=G,W=w/z,H=h/z;
        const hour=state.time?.hours??14,inside=zone==='laborator'||zone==='dul';
        const night=hour<6||hour>=20||inside;
        const storm=/rain|storm|snow/.test(state.weather?.current);
        g.save();
        if(!night&&!storm){
            const late=hour>=17||hour<=8;
            // Pruh přímého světla v souřadnicích scény. Zůstává na témže místě při pohybu kamery.
            const px=reduce.matches?0:Math.sin(t*.00024)*11;
            g.globalCompositeOperation='screen';
            for(let x=Math.floor((left-.35*(top+H)-410)/980)*980;x<left+W+620;x+=980){
                const mid=x+332+px;
                const band=g.createLinearGradient(mid-185,60,mid+215,-80);
                for(const [q,v] of [[0,'00'],[.21,'05'],[.32,'15'],[.46,'07'],[.54,late?'33':'1c'],[.79,'0a'],[1,'00']])
                    band.addColorStop(q,(late?'#ffa142':'#ffd797')+v);
                g.fillStyle=band;g.fillRect(left,top,W,H);
            }
        }
        g.globalCompositeOperation='screen';
        for(const [x,y,r,fire] of lights){
            if(x<left-150||x>left+W+150||y<top-160||y>top+H+230||(!night&&!fire&&r>78))continue;
            const size=r*(fire?.92:.69);
            const glow=g.createRadialGradient(x,y-27,0,x,y-27,size);
            glow.addColorStop(0,fire?'#ffa43898':night?'#ffbf6a7c':'#ffb45750');
            glow.addColorStop(.29,fire?'#fa6d2855':'#ff932339');
            glow.addColorStop(1,'#ff912500');
            g.fillStyle=glow;g.fillRect(x-size,y-27-size,size*2,size*2);
        }
        g.restore();
    }
    return {sun,vignette,ratio,finishFrame,sprites,stride,distance,impact,health,ground,ring,select};
})();
