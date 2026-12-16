// Zobrazení ze snímku osady. Poloha při procházce je místní, čas výstavby a inventář řídí hra.
window.PPProchazka=options=>{
    'use strict';
    const {host,tr,pic,show,dialog,resident}=options;
    const slotNo=o=>(o.j+3)*7+o.i+3;
    const layout=()=>Object.fromEntries(Array.from(plots,([k,o])=>[k,slotNo(o)]));
    let design='';
    const el=id=>document.getElementById(id);
    const canvas=el('street'),g=canvas.getContext('2d',{alpha:false}),project=el('project');
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),dist=(x,y)=>Math.hypot(x,2*y);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const hero={x:0,y:130,dir:7,steps:0,path:[],main:true};
    const camera={x:0,y:6,z:1,lock:true};
    const gear=[],assets=new Map(),plots=new Map(),crowd=[];
    const lots=[],foliage=[],wip=new Map(),hits=[];
    const width={firepit:125,bed:176,water:152,garden:162,well:110,solar:174,storage:215,market:266,
        tavern:307,wall:294,forge:218,tower:211,monument:122,windmill_power:252,comms:174,reactor:313,
        barracks:285,university:295,foundry:278,industrial_complex:321,trade_caravan_hub:291,training:196};
    const W=1380,H=1040,dx=384,dy=316;
    const floor=document.createElement('canvas'),floorG=floor.getContext('2d',{alpha:false});
    let active=false,night,weather,widthPx,heightPx,ratio,last=0,frame=0,selected=0,stamp='',stale=true,peopleKey='';
    let seed=441;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const x=i*dx+(j%2)*37+(random()-.5)*53,y=j*dy+(random()-.5)*31;
        lots.push({x,y,i,j,order:i*i+j*j+.17*random()});
    }
    lots.sort((a,b)=>a.order-b.order);
    // Odstup po obou stranách ulic. Hlavní náves zůstane volná i po dostavbě.
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
        const edge=Math.abs(i)===4||Math.abs(j)===4;
        for(let k=0;k<(edge?6:3);k++){
            const x=i*dx+(j%2)*37+(edge?0:157)+random()*(edge?384:69);
            const y=j*dy+(random()-.58)*(edge?330:121);
            if(!edge&&Math.abs(x)<232&&Math.abs(y)<140)continue;
            const type=edge?Math.floor(random()*3):k===0?Math.floor(random()*3):random()<.62?3:5;
            foliage.push({x,y,type,s:(type<3?(edge?1.12:.7):.5)+random()*.51});
        }
    }
    const lamps=[];
    function dress(){
        gear.length=0;lamps.length=0;
        for(const a of plots.values()){
            const side=a.i%2?-1:1;
            const x=a.x+side*(a.w*.32+31),y=a.y+a.w*.126+5;
            gear.push({x,y,n:a.j%2?1:3});
            const post={x:a.x-side*(a.w*.426+16),y:a.y+a.w*.122+13,n:0};
            gear.push(post);lamps.push(post);
            if(a.id==='market'||a.id==='tavern'||a.id==='workshop')
                gear.push({x:a.x+.48*a.w,y:a.y+67,n:2});
        }
    }
    const names={scout:'tulak',medic_npc:'lecitel',trader_npc:'kupec',warrior:'hlidka'};
    const defs=new Map(host.defs.map(b=>[b.id,b]));
    const workList=()=>Array.from(wip.values());
    const clock=b=>Number.isFinite(b.startTime)&&b.duration>0&&Number.isFinite(b.duration)?
        clamp((Date.now()-b.startTime)/b.duration,0,1):null;
    function status(id){
        const b=wip.get(id);if(!b)return '';
        const f=clock(b);if(f===null)return tr('Ve výstavbě','Under construction');
        if(f>=1)return tr('Dokončování…','Finishing…');
        const s=Math.ceil((1-f)*b.duration/1000);
        const t=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].slice(s>=3600?0:1).map(v=>String(v).padStart(2,'0')).join(':');
        return Math.floor(f*100)+' % · '+t;
    }
    function controls(){
        const b=workList()[selected]||workList()[0];
        project.hidden=!b;
        if(!b)return;
        const text=defs.get(b.id).name+'  ·  '+status(b.id);
        if(project.textContent!==text){
            project.textContent=text;project.style.setProperty('--done',100*(clock(b)||0)+'%');
        }
    }
    function image(path){
        if(!assets.has(path)){
            const img=new Image();
            img.onload=()=>{if(path==='les-zem.webp'||path===pic('teren'))stale=true;wake()};
            img.src=path;assets.set(path,img);
        }
        const img=assets.get(path);return img.naturalWidth?img:null;
    }
    // Síť pro chůzi má v projekci poloviční výšku. Nesmí se zkracovat přes roh domu.
    const cols=W/10+1,rows=H/5+1,N=cols*rows;
    const free=new Uint8Array(N),prev=new Int32Array(N),todo=new Int32Array(N);
    const point=n=>({x:(n%cols)*20-W,y:Math.floor(n/cols)*10-H});
    const cell=(x,y)=>clamp(Math.round((y+H)/10),0,rows-1)*cols+clamp(Math.round((x+W)/20),0,cols-1);
    function block(x,y,rx,ry){
        for(let j=Math.floor((y-ry+H)/10);j<=(y+ry+H)/10;j++){
            for(let i=Math.floor((x-rx+W)/20);i<=(x+rx+W)/20;i++){
                if(i<0||i>=cols||j<0||j>=rows)continue;
                if(Math.abs(i*20-W-x)/rx+Math.abs(j*10-H-y)/ry<=1.05)free[j*cols+i]=0;
            }
        }
    }
    function roads(){
        free.fill(1);
        for(const o of plots.values())block(o.x,o.y,o.w*.48+19,o.w*.205+16);
        for(const o of gear)block(o.x,o.y,o.n?43:18,o.n?21:10);
        for(const o of foliage)if(o.type<3)block(o.x,o.y,24*o.s,14*o.s);
    }
    // Úsečku zkracujeme, jen když celý její průchod zůstane na volných políčkách.
    function clearLine(from,to){
        let n=from,i=0,j=0;
        const x=to%cols-from%cols,y=Math.floor(to/cols)-Math.floor(from/cols);
        const dx=Math.abs(x),dy=Math.abs(y),sx=Math.sign(x),sy=Math.sign(y)*cols;
        while(i<dx||j<dy){
            const d=(1+2*i)*dy-(1+2*j)*dx;
            if(d===0&&(!free[n+sx]||!free[n+sy]))return false;
            if(d<=0){n+=sx;i++}
            if(d>=0){n+=sy;j++}
            if(!free[n])return false;
        }
        return true;
    }
    function route(a,x,y){
        const start=cell(a.x,a.y),end=cell(x,y);
        let best=start,score=Infinity,tail=1;todo[0]=start;prev.fill(-1);prev[start]=start;
        for(let k=0;k<tail;k++){
            const n=todo[k],u=n%cols,v=Math.floor(n/cols);
            const d=(u-end%cols)**2+(v-Math.floor(end/cols))**2;
            if(d<score){score=d;best=n;if(!d)break;}
            for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
                const next=n+j*cols+i;
                if(u+i<0||u+i>=cols||!free[next]||prev[next]!==-1)continue;
                if(i&&j&&(!free[n+i]||!free[n+j*cols]))continue;
                prev[next]=n;todo[tail++]=next;
            }
        }
        const via=[];
        for(let n=best;n!==start;n=prev[n])via.push(n);
        a.path=[];
        let anchor=start;
        for(let i=via.length-1;i>=0;i--){
            if(i&&clearLine(anchor,via[i-1]))continue;
            anchor=via[i];a.path.push(point(anchor));
        }
        if(a.main)camera.lock=true;
    }
    function settle(a){
        if(free[cell(a.x,a.y)])return;
        let best=Infinity,spot;
        for(let n=0;n<N;n++)if(free[n]){
            const p=point(n),d=dist(p.x-a.x,p.y-a.y);
            if(d<best){best=d;spot=p;}
        }
        if(spot)Object.assign(a,spot);a.path=[];
    }
    function move(a,dt){
        let remain=dt*(a.main?69:48);
        while(a.path.length&&remain>0){
            const p=a.path[0],x=p.x-a.x,y=p.y-a.y,d=dist(x,y);
            if(d<.01){a.path.shift();continue;}
            const step=Math.min(d,remain);
            a.x+=step*x/d;a.y+=step*y/d;a.steps+=step/55;remain-=step;
            a.dir=Math.atan2(x,2*y)*4/Math.PI;
            if(step>=d)a.path.shift();
        }
    }
    function update(){
        const old=design;
        const ids=new Set([...host.built,...host.queue].filter(k=>defs.has(k)));
        wip.clear();
        for(const b of host.works||[])if(ids.has(b.id)&&!host.built.includes(b.id))wip.set(b.id,b);
        plots.clear();
        for(const id of ids){
            const slot=lots.find(q=>slotNo(q)===host.layout?.[id]);
            if(slot&&![...plots.values()].some(p=>p.slot===slot))plots.set(id,{...slot,slot,id,w:width[id]||239});
        }
        const taken=new Set(Array.from(plots.values(),a=>a.slot));
        for(const id of ids){
            if(plots.has(id))continue;
            const slot=lots.find(q=>!taken.has(q));taken.add(slot);
            plots.set(id,{...slot,slot,id,w:width[id]||239});
        }
        design=JSON.stringify([layout(),host.styles]);
        const sig=JSON.stringify([host.people,host.residents?.map(p=>p.ref)]);
        if(peopleKey!==sig){
            peopleKey=sig;crowd.length=0;
            host.people.forEach((role,i)=>{
                const job=workList()[i],lot=job?plots.get(job.id):plots.get(host.residents?.[i]?.job)||lots[(i+1)%Math.max(1,plots.size)];
                const name=names[role]||'tulak';
                crowd.push({x:lot.x+(job?-lot.w*.24:i%2?122:-109),y:lot.y+(job?lot.w*.19+27:111+(i%4)*16),name,
                    dir:i%2?6:2,steps:0,path:[],wait:1+i*.7,index:i});
            });
        }
        if(old!==design||!free[0]){
            dress();roads();stale=true;
            for(const a of [hero,...crowd]){a.path=[];settle(a)}
        }else crowd.forEach(settle);
        selected=0;controls();wake();
    }
    function focus(o){
        if(!o)return;
        const h=point(cell(o.x+54,o.y+o.w*.24+43));
        if(!active){Object.assign(hero,h);settle(hero);camera.x=hero.x-34;camera.y=hero.y-137}
        else {camera.lock=false;camera.x=o.x;camera.y=o.y-32}
    }
    function resolution(next){
        ratio=next;
        const w=Math.round(widthPx*ratio),h=Math.round(heightPx*ratio);
        if(canvas.width!==w)canvas.width=w;
        if(canvas.height!==h)canvas.height=h;
    }
    function resize(){
        if(!active||!canvas.clientWidth)return;
        widthPx=canvas.clientWidth;heightPx=canvas.clientHeight;
        resolution(Math.min(devicePixelRatio||1,host.eco?1.25:2.25,Math.sqrt(1680000/(widthPx*heightPx))));
        wake();
    }
    let surfaceRequested=false;
    function toggle(on){
        if(on&&!host.eco&&!surfaceRequested&&window.PPPodlozi){
            surfaceRequested=true;
            const surface=PPPodlozi.prepare();
            if(surface.naturalWidth)stale=true;
            else if(!surface.complete)surface.addEventListener('load',()=>{stale=true;wake()},{once:true});
            window.PPKulisy?.load();window.PPKulisy?.load('haj');
        }
        active=on;resize();wake();
    }
    function refresh(n,w){
        if(night!==n)for(const a of crowd){a.path=[];a.wait=.25+a.index*.13;}
        night=n;weather=w;wake();
    }
    function wake(){
        if(!active||document.hidden||frame||dialog.open)return;
        frame=requestAnimationFrame(tick);
    }
    function yard(){
        // Trvalé vrstvy v jediné textuře. Při posuvu se zkopíruje jen viditelný výřez.
        stale=false;
        const k=host.eco?.55:.98;
        floor.width=(W+400)*2*k;floor.height=(H+450)*2*k;
        const c=floorG;c.setTransform(k,0,0,k,(W+400)*k,(H+450)*k);
        const soil=image('les-zem.webp');
        c.fillStyle='#484333';c.fillRect(-1900,-1600,3800,3200);
        if(soil)c.drawImage(soil,-1900,-1600,3800,3200);
        c.fillStyle='#50463339';c.fillRect(-1900,-1600,3800,3200);
        if(!host.eco)window.PPPodlozi?.camp(c);
        const tile=document.createElement('canvas');tile.width=320;tile.height=160;
        const ink=tile.getContext('2d');
        ink.fillStyle='#29241f';ink.fillRect(0,0,320,160);
        const rr=()=>random();
        for(let y=0;y<160;y+=10)for(let x=-20;x<=320;x+=20){
            const u=x+(y%20?10:0);
            ink.fillStyle='hsl('+(29+rr()*16)+' 11% '+(24+rr()*13)+'%)';
            ink.beginPath();ink.roundRect(u+.6,y+.37,18.86,9.21,1.3);ink.fill();
            ink.fillStyle='#bcad925b';ink.fillRect(u+1,y+.67,18,1);
            if(rr()<.29){ink.strokeStyle='#211c17ad';ink.beginPath();ink.moveTo(u+7,y);ink.lineTo(u+5,y+4);ink.lineTo(u+10,y+9);ink.stroke()}
        }
        const data=ink.getImageData(0,0,320,160);
        for(let i=0;i<data.data.length;i+=4){
            const f=(rr()+rr()-1)*65;
            for(let j=0;j<3;j++)data.data[i+j]+=f;
        }
        ink.putImageData(data,0,0);
        const path=(!host.eco&&window.PPPodlozi?.cobbles(c))||c.createPattern(tile,'repeat');
        seed=5423;
        c.lineCap=c.lineJoin='round';
        function lane(x,y,ax,ay){
            c.beginPath();c.moveTo(x,y);
            const n=Math.max(1,Math.ceil(Math.hypot(ax-x,ay-y)/69));
            for(let i=1;i<=n;i++){
                const f=i/n;
                c.lineTo(x+(ax-x)*f+(random()-.5)*13,y+(ay-y)*f+(random()-.5)*9);
            }
            for(const w of [83,69,55,33,19]){
                c.strokeStyle='#cba8770d';c.lineWidth=(ax===x?1.5:1)*w;c.stroke();
            }
            c.save();c.globalAlpha=.75;c.strokeStyle=path;c.lineWidth=ax===x?94:51;c.stroke();c.restore();
            for(let j=0;j<n*22;j++){
                const k=random(),sign=j%2?1:-1;
                const px=x+(ax-x)*k+(ax===x?sign*(35+random()*32):0),py=y+(ay-y)*k+(ax!==x?sign*(18+random()*17):0);
                PPPatina.shade(c,px,py,8+random()*31,4+random()*13,j%4?'#362f23ba':'#82704c87');
            }
            for(let i=0;i<n*66;i++){
                const f=random(),px=x+(ax-x)*f+(random()-.5)*117,py=y+(ay-y)*f+(random()-.5)*87;
                c.fillStyle=random()>.42?'#0c090722':'#f3d9aa2a';c.fillRect(px,py,1+random()*5,1.3);
            }
        }
        for(let j=-4;j<=3;j++){
            lane(-1470,j*dy+144,1470,j*dy+144);
            lane(j*dx+dx*.5,-1120,j*dx+dx*.5,1120);
        }
        for(const q of lots){
            const kind=host.styles?.[slotNo(q)];
            if(kind==='path'||kind==='both')lane(q.x,q.y+15,q.x,q.j*dy+144);
            if(kind==='flowers'||kind==='both')for(const side of [-1,1]){
                const x=q.x+92*side,y=q.y+83;
                PPPatina.shade(c,x,y,43,17,'#171508ce');
                for(let k=0;k<95;k++){
                    const u=x+(random()-.5)*68,v=y+random()*11;
                    c.fillStyle=k%2?'#555430':'#3e452b';c.fillRect(u,v-12,3,14);
                    c.fillStyle=['#a36133','#c6a06a','#e4c484','#993e28'][k%4];
                    c.beginPath();c.arc(u,v-10-random()*7,2.4,0,Math.PI*2);c.fill();
                }
            }
        }
        for(const q of plots.values()){
            c.save();c.translate(q.x,q.y);
            const w=q.w;
            c.fillStyle='#17120ed9';
            c.beginPath();c.moveTo(-w*.54,0);c.lineTo(0,-w*.251);c.lineTo(w*.54,0);c.lineTo(0,w*.244);c.fill();
            c.fillStyle=path;c.beginPath();c.moveTo(-w*.52,0);c.lineTo(0,-w*.24);c.lineTo(w*.52,0);c.lineTo(0,w*.232);c.fill();
            c.restore();
            PPPatina.shade(c,q.x+7,q.y+4,q.w*.79,q.w*.34,'#1a120fe8');
            PPPatina.shade(c,q.x+27,q.y-15,q.w*.6,q.w*.237,'#0e0b0afa');
            for(let j=0;j<90;j++){
                const x=q.x+(random()-.5)*(q.w+82),y=q.y+(random()-.49)*136;
                const f=1+random()*5;
                c.fillStyle='#1b110b99';c.fillRect(x+1,y+1,f,2.4);
                c.fillStyle=random()>.5?'#b9a17c9a':'#615443';c.fillRect(x,y,f,2);
            }
        }
        for(const a of foliage)if(a.type<3){
            PPPatina.shade(c,a.x,a.y,55*a.s,21*a.s,'#0e0c08e7');
            c.save();c.translate(a.x,a.y);c.rotate(-.43);
            PPPatina.shade(c,74*a.s,0,124*a.s,16*a.s,'#100d0b9a');c.restore();
        }
        for(const a of gear){
            PPPatina.shade(c,a.x,a.y,62,21,'#0f0c09fb');
            if(a.n===0){
                c.strokeStyle='#120f0b68';c.lineWidth=6;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(a.x+67,a.y-54);c.stroke();
            }
        }
        for(let j=0;j<1811;j++){
            const x=random()*2800-1400,y=random()*2180-1090;
            if(Math.abs(y-dy*Math.round((y-144)/dy)-144)<33||Math.abs(x-dx*Math.round((x-dx/2)/dx)-dx/2)<58)continue;
            PPPatina.shade(c,x,y,23,6,'#16150da4');
            for(let i=0;i<17;i++){
                c.strokeStyle=['#a3905975','#c1ab748a','#656338ae','#373723db'][i%4];
                c.lineWidth=.85+random()*.91;
                const k=x+random()*19;c.beginPath();c.moveTo(k,y);c.lineTo(k+random()*10-5,y-random()*15);c.stroke();
            }
        }
    }
    // Stín i dotyk používají průhlednost stejné fasády. Malou masku počítáme jen při prvním záběru.
    function silhouette(o){
        if(o.mask)return o.mask;
        const im=image(pic(o.id));if(!im)return;
        const c=document.createElement('canvas');
        c.width=128;c.height=Math.max(1,Math.round(c.width*im.height/im.width));
        const m=c.getContext('2d',{willReadFrequently:true});
        m.drawImage(im,0,0,c.width,c.height);
        m.globalCompositeOperation='source-in';m.fillStyle='#110e0b';m.fillRect(0,0,c.width,c.height);
        try{o.alpha=m.getImageData(0,0,c.width,c.height).data}catch(e){o.alpha=null}
        return o.mask=c;
    }
    function cast(o){
        const mask=silhouette(o);if(!mask||night)return;
        const b=wip.get(o.id),f=b?clock(b)||0:1,w=o.w,h=mask.height*w/mask.width;
        const k=.06+.94*Math.min(1,Math.max(0,(f-.1)/.8));
        g.save();g.translate(o.x,o.y+w*.072);
        g.transform(1,0,-.52*k,.14+.315*k,0,0);
        g.globalAlpha=(weather?.118:.32)*(.35+.65*k);
        g.drawImage(mask,-w*.5,w*.094-h,w,h);
        g.restore();
    }
    const quietTime=()=>reduce.matches?0:performance.now()*.001;
    function build(o,f,im,scaff){
        const w=o.w,base=.166*w,h=im?im.height*w/im.width:w*.86;
        const sprite=(n,alpha)=>{
            if(!scaff||alpha<=0)return;
            const s=w*1.265;
            g.save();g.globalAlpha*=Math.min(1,alpha);
            g.drawImage(scaff,n%3*600,Math.floor(n/3)*600,600,600,-s*.5,-s*.714,s,s);g.restore();
        };
        // Oddělená přední a zadní vrstva nechává mezi vzpěrami růst skutečnou budovu.
        if(f<1){
            const k=Math.min(3,f*5.7),part=Math.floor(k);
            sprite(part,Math.min(1,(1-f)*5));
            if(part<3)sprite(part+1,clamp((k-part-.61)/.39,0,1));
        }
        if(im&&f>.43){
            g.save();
            if(f<1){
                const y=base-(f-.43)/.57*(h+w*.27);
                g.beginPath();g.moveTo(-w*.54,y);g.lineTo(0,y+w*.21);g.lineTo(w*.54,y);g.lineTo(w*.54,base+1);g.lineTo(-w*.54,base+1);g.closePath();g.clip();
            }
            if(f<1||host.eco||!window.PPLitavaModely?.shop(g,o.id,0,0,w,night?1:weather===1?-.9:0,host.english,weather===1,quietTime()))
                g.drawImage(im,-w*.5,base-h,w,h);
            g.restore();
        }
        if(f<1&&f>.164)sprite(f<.54?4:5,Math.min(1,(f-.164)*10,(1-f)*10));
        return h;
    }
    function building(o,t){
        const work=wip.get(o.id),f=work?Math.min(.998,clock(work)||0):1,im=image(pic(o.id));
        g.save();g.translate(o.x,o.y);
        const screenHeight=im?im.height*o.w/im.width:o.w;
        const hidden=hero.y<o.y+7&&hero.y>o.y-screenHeight+o.w*.166-6&&Math.abs(hero.x-o.x)<o.w*.46;
        if(hidden){
            g.save();g.globalAlpha=.21;build(o,f,im,work?image('lesen.webp'):null);g.restore();
            g.beginPath();g.rect(-o.w,-screenHeight-100,o.w*2,screenHeight+300);
            g.ellipse(hero.x-o.x,hero.y-o.y-26,36,55,0,0,Math.PI*2);g.clip('evenodd');
        }
        const h=build(o,f,im,work?image('lesen.webp'):null);
        const hot=['firepit','kitchen','tavern','forge','generator','foundry','industrial_complex'].includes(o.id);
        if(!work&&hot){
            const fire=image('les-ohen.webp'),pit=o.id==='firepit';
            if(fire){
                if(pit){
                    const idx=Math.floor(t*22)%32;
                    g.drawImage(fire,idx%8*96,Math.floor(idx/8)*128,96,128,-23,-66,46,74);
                }
                g.save();
                for(let j=0;j<7;j++){
                    const u=(t*.264+j/7)%1,r=23+67*u;
                    g.globalAlpha=.31*(1-u)*Math.sin(u*Math.PI);
                    g.drawImage(fire,512,512,256,256,(pit?0:-.13*o.w)+u*34+Math.sin(t+j)*3-r*.5,(pit?-25:-.68*h)-u*103-r*.5,r,r);
                }
                g.restore();
            }
        }
        g.restore();hits.push({o,h:work&&f<.45?o.w*.52:h});
    }
    function prop(a){
        const atlas=image('nadvori.webp');if(!atlas)return;
        g.save();g.translate(a.x,a.y);
        if(hero.y<=a.y+4&&a.y-hero.y<(a.n?76:171)&&Math.abs(hero.x-a.x)<35)g.globalAlpha=.35;
        g.drawImage(atlas,a.n%2*512,Math.floor(a.n/2)*512,512,512,-120,-171.56,240,240);
        if(a.n===0){
            g.globalCompositeOperation='screen';
            PPPatina.shade(g,-27,-96,night?58:20,night?56:16,night?'#ffbd55cb':'#ffc67678');
            g.fillStyle=night?'#fffbd9':'#ffe6b4';g.fillRect(-32,-97,11,2.4);
        }
        g.restore();
    }
    function plant(a){
        const atlas=image('les-objekty.webp');if(!atlas)return;
        const i=a.type,s=a.s;
        if(!host.eco&&i<4)window.PPKulisy?.undergrowth(g,'osada',a.x+21*s,a.y+5,s);
        g.save();
        if(a.y>=hero.y&&a.y-hero.y<250*s&&Math.abs(a.x-hero.x)<98*s)g.globalAlpha=.24;
        if(!host.eco&&window.PPKulisy?.tree(g,i,a.x,a.y,s,'osada')){g.restore();return}
        g.drawImage(atlas,i%4*480,Math.floor(i/4)*540,480,540,a.x-160*s,a.y-262*s,320*s,360*s);g.restore();
    }
    function person(a,now){
        const kit=a.main?host.hero:PPTvorove.outfit(a.name);
        const name=a.main?(kit?.mesh||'kosile-m'):a.name,h=60*(kit?.g==='z'?.961:1);
        g.save();g.translate(a.x,a.y);
        PPPatina.shadow(g,0,0,h);
        if(a.main){
            g.beginPath();g.ellipse(0,0,22,10,0,0,Math.PI*2);
            g.lineWidth=3.3;g.strokeStyle='#0c1009';g.stroke();g.strokeStyle='#d3eb81';g.lineWidth=1.5;g.stroke();
        }
        const walk=a.path.length?a.steps:null;
        const step=walk!==null?{walk}:a.job?{activity:'work',lean:.38+.163*Math.cos(now*.006)}:{look:!a.main&&a.wait>1};
        step.background=!a.main;
        const fallback=()=>image('les-tvor-'+(a.main?(kit?.g==='z'?'zena':'tulak'):name)+'.webp?v=pustina6');
        const ready=window.PPDetail?.sprites?.(canvas)&&fallback();
        if(ready||!window.PPTela?.draw(g,a,{name},a.dir,step,h,now,kit)){
            const sheet=ready||fallback();
            if(sheet){
                const d=(Math.round(a.dir)+8)%8,key=walk==null?0:1+Math.floor(walk*12)%12;
                if(d>4)g.scale(-1,1);
                g.drawImage(sheet,key*128,Math.min(d,8-d)*128,128,128,-52,-77,104,104);
            }
        }
        if(a.carry){
            g.fillStyle='#452e1a';g.fillRect(-18,-35,36,13);
            g.fillStyle='#af7d47';g.fillRect(-18,-34,36,4);g.fillRect(-18,-28,36,4);
            g.fillStyle='#352a1a';g.fillRect(-10,-35,3,13);g.fillRect(8,-35,3,13);
        }
        g.restore();
    }
    function tick(now){
        frame=0;if(!active||document.hidden||dialog.open||!widthPx)return;
        const quiet=reduce.matches;
        if(now-last<(host.eco?48:hero.path.length&&!quiet?15:30)){wake();return}
        const dt=Math.max(0,Math.min(.092,(now-last)/1000));
        last=now;const t=quiet?0:now/1000;
        if(!host.eco&&window.PPDetail){
            const next=PPDetail.ratio(canvas,now,2.25,host.adapt);
            if(next!==ratio)resolution(next);
        }
        if(stale)yard();
        move(hero,dt);
        if(camera.lock){
            const a=quiet?1:1-Math.exp(-7*dt);
            camera.x+=(hero.x-camera.x)*a;camera.y+=(hero.y-86-camera.y)*a;
        }
        camera.x=clamp(camera.x,-W,W);camera.y=clamp(camera.y,-H,H);
        const z=camera.z,w=widthPx/z,h=heightPx/z,l=camera.x-w*.5,b=camera.y-h*.5;
        g.setTransform(ratio*z,0,0,ratio*z,-l*ratio*z,-b*ratio*z);
        g.fillStyle='#2e2921';g.fillRect(l,b,w,h);
        g.drawImage(floor,-W-400,-H-450,(W+400)*2,(H+450)*2);
        if(!host.eco)window.PPPodlozi?.light(g,{left:l,top:b,w:widthPx,h:heightPx,z},'osada',night?22:16,!!weather);
        const list=[],sites=Array.from(plots.values());
        const lighting=lamps.map(a=>[a.x-27,a.y,110,false,96,true]);
        for(const o of sites)if(!wip.has(o.id)&&['firepit','kitchen','tavern','forge','workshop','market'].includes(o.id))
            lighting.push([o.x,o.y,o.w*.67,o.id==='firepit',o.w*.29]);
        const env=window.PPLitava?.ground(g,{left:l,top:b,w:widthPx,h:heightPx,z},now,'osada',hero,lighting,
            {dark:night?1:0,wet:weather===1,eco:host.eco,dir:hero.dir});
        const team=workList();
        const first=team.length?host.residents?.findIndex((p,i)=>i<crowd.length&&p.builder&&!p.break):-1;
        for(const a of crowd){
            if(!quiet){
                const info=host.residents?.[a.index],job=info?.break?null:team[first>0?(a.index===first?0:a.index===0?first:a.index):a.index];
                a.job=false;
                if(job){
                    const site=plots.get(job.id),x=site.x-site.w*.24,y=site.y+site.w*.19+27;
                    const store=plots.get('storage')||plots.get('workshop');
                    if(!a.path.length&&a.fetch){
                        a.fetch=false;a.carry=true;route(a,x,y);
                    }else if(!a.path.length&&dist(x-a.x,y-a.y)>32)route(a,x,y);
                    if(!a.path.length){
                        a.dir=3;a.job=true;a.carry=false;
                        if((a.wait-=dt)<=0){
                            a.wait=7;route(a,store&&store!==site?store.x:site.x+130,store&&store!==site?store.y+105:site.y+119);a.fetch=true;
                        }
                    }
                }else if(!a.path.length&&(a.wait-=dt)<=0){
                    a.carry=a.fetch=false;
                    const dest=info?.break?info.home:night&&!info?.guard?(host.hour>=23||host.hour<5?info?.home:'firepit'):info?.job;
                    const q=plots.get(dest)||plots.get(info?.home)||sites[a.index%sites.length]||lots[0];
                    const angle=a.index*2.4;
                    const dx=105*Math.cos(angle)+random()*56-28,dy=106+33*Math.sin(angle)+random()*15;
                    route(a,q.x+dx,q.y+dy);a.wait=5+random()*7;
                }
                move(a,dt);
            }
        }
        const visible=(a,p,up)=>a.x>=l-p&&a.x<=l+w+p&&a.y>=b-p&&a.y<=b+h+up;
        for(const o of sites){
            if(visible(o,354,422))cast(o);
            if(visible(o,183,422))list.push({y:o.y+9,item:o,paint:building});
        }
        for(const a of gear)if(visible(a,70,202))list.push({y:a.y,item:a,paint:prop});
        for(const a of foliage)if(visible(a,146,387))list.push({y:a.y,item:a,paint:plant});
        for(const a of [...crowd,hero])if(visible(a,70,94))list.push({y:a.y,item:a,paint:person});
        if(hero.ping&&!quiet&&hero.path.length){
            const k=Math.max(0,(now-hero.ping.time)/430);
            if(k<1){
                g.save();g.globalAlpha=1-k*k;g.strokeStyle='#ffdc8a';g.lineWidth=2/z;
                g.beginPath();g.ellipse(hero.ping.x,hero.ping.y,(12+22*k)/z,(6+10*k)/z,0,0,Math.PI*2);g.stroke();g.restore();
            }else hero.ping=null;
        }
        hits.length=0;
        list.sort((a,b)=>a.y-b.y);
        for(const it of list)it.paint(it.item,it.paint===person?now:t);
        // Dráty jsou nad ulicí. Průvěs závisí na vzdálenosti mezi podpěrami.
        for(const a of lamps){
            if(!visible(a,565,477))continue;
            const b=lamps.find(q=>q.x>a.x+112&&q.x-a.x<598&&Math.abs(q.y-a.y)<88);
            if(!b)continue;
            for(const sign of [-1,1]){
                const x=sign*13,y=sign*6-152;
                g.strokeStyle='#100e0cd9';g.lineWidth=1.27;g.beginPath();g.moveTo(a.x+x,a.y+y);
                g.quadraticCurveTo((a.x+b.x)*.5+x,(a.y+b.y)*.5+y+40+(b.x-a.x)*.09,b.x+x,b.y+y);g.stroke();
            }
        }
        if(night||weather){
            g.fillStyle=night?'#05132894':'#0a1c2936';g.fillRect(l,b,w,h);
            g.save();g.globalCompositeOperation='screen';
            if(night){
                PPPatina.shade(g,hero.x,hero.y-27,142,107,'#ffc87656');
                for(const {o} of hits)PPPatina.shade(g,o.x,o.y-28,o.w*.67,o.w*.46,'#ffb74c44');
                for(const a of lamps)if(visible(a,154,211)){
                    PPPatina.shade(g,a.x-25,a.y+22,108,52,'#ffa5419c');
                    PPPatina.shade(g,a.x-27,a.y-96,39,39,'#ffb54ccc');
                }
            }
            g.restore();
        }
        env?.air(lighting);
        g.setTransform(ratio,0,0,ratio,0,0);
        const grade=g.createLinearGradient(0,0,widthPx,heightPx);
        grade.addColorStop(0,night?'#1328423a':'#ffc07323');grade.addColorStop(.51,'#25180705');grade.addColorStop(1,'#0a1e2a35');
        g.fillStyle=grade;g.fillRect(0,0,widthPx,heightPx);
        for(const hit of hits){
            const o=hit.o;
            if(!wip.has(o.id)&&z<.72)continue;
            const x=(o.x-l)*z,y=(o.y+o.w*.184-b)*z+12;
            const title=defs.get(o.id).name;
            if(Math.abs(hero.x-o.x)<85&&Math.abs(hero.y-o.y-o.w*.184)<51)continue;
            g.font='14px V,sans-serif';g.textAlign='center';
            const a=Math.min(149,g.measureText(title).width)+19;
            hit.label={x,y,w:a};
            g.fillStyle='#110e0ad9';g.fillRect(x-a/2,y-14,a,23);
            g.fillStyle=wip.has(o.id)?'#e5b35e':'#8c794f';g.fillRect(x-a/2,y-14,2,23);
            g.fillStyle='#ffe4b2';g.fillText(title,x,y+3,a-10);
        }
        for(const a of crowd){
            const info=host.residents?.[a.index];
            if(!info||!visible(a,65,112)||z<.7)continue;
            const x=(a.x-l)*z,y=(a.y-b-66)*z;
            g.textAlign='center';g.font='13px V,sans-serif';
            const title=info.break?'! '+info.name:info.name,n=Math.min(110,g.measureText(title).width)+10;
            g.fillStyle='#13100cd9';g.fillRect(x-n/2,y-14,n,18);
            g.fillStyle=info.break?'#ff8b67':'#e4d7a1';g.fillText(title,x,y,n-9);
        }
        if(weather){
            g.beginPath();
            for(let i=0;i<(host.eco?45:122);i++){
                const y=(i*127+t*(weather===1?401:32+i%18))%(heightPx+20),x=(i*97+410-y*.14+Math.cos(i+t)*7)%widthPx;
                g.moveTo(x,y);g.lineTo(x-(weather===1?2:0),y+(weather===1?13:2));
            }
            g.strokeStyle='#e7f5ff69';g.lineWidth=weather===1?.96:2.4;g.stroke();
        }
        const where=Math.round(hero.x)+','+Math.round(hero.y),moving=String(!!hero.path.length);
        if(canvas.dataset.position!==where)canvas.dataset.position=where;
        if(canvas.dataset.moving!==moving)canvas.dataset.moving=moving;
        window.PPDetail?.finishFrame?.(canvas);
        if(!quiet||hero.path.length)wake();
    }
    const pointers=new Map();
    const local=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
    function view(p){return {x:camera.x+(p.x-widthPx/2)/camera.z,y:camera.y+(p.y-heightPx/2)/camera.z}}
    function at(p){
        const q=view(p);
        const near=crowd.filter(a=>host.residents?.[a.index]).map(a=>[a,Math.hypot((a.x-q.x)*camera.z,(a.y-q.y-35)*camera.z)])
            .sort((a,b)=>a[1]-b[1])[0];
        if(near&&near[1]<Math.max(23,camera.z*39))return resident(near[0].index);
        for(let i=hits.length-1;i>=0;i--){
            const {o,h}=hits[i];
            const x=Math.abs(q.x-o.x),y=q.y-o.y;
            const label=hits[i].label;
            if(label&&Math.abs(p.x-label.x)<=label.w/2+4&&Math.abs(p.y-label.y)<=18){show(defs.get(o.id));return}
            if(x>=o.w*.5||y>o.w*.2||y<o.w*.166-h)continue;
            const pad=x/(o.w*.46)+Math.abs(y)/(o.w*.195)<1;
            const mask=silhouette(o);
            if(!pad&&mask&&o.alpha){
                const u=Math.floor((.5+(q.x-o.x)/o.w)*mask.width);
                const v=Math.floor((1+(y-o.w*.166)/h)*mask.height);
                if(!(o.alpha[4*(v*mask.width+u)+3]>67))continue;
                const f=clock(wip.get(o.id)||{});
                if(f!=null&&f<.45&&y<-.28*o.w)continue;
            }
            show(defs.get(o.id));return;
        }
        route(hero,q.x,q.y);
        hero.ping=hero.path.length?{...hero.path.at(-1),time:performance.now()}:null;
        wake();
    }
    function gesture(){
        const [a,b]=pointers.values();
        if(!b)return {...a,r:0};
        return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,r:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    function zoom(f,p){
        const a=p&&view(p);
        camera.z=clamp(camera.z*f,.59,2.38);
        if(p){
            const b=view(p);camera.x+=a.x-b.x;camera.y+=a.y-b.y;camera.lock=false;
        }
        wake();
    }
    let start,drag=false;
    canvas.onpointerdown=e=>{
        if(e.button!==0)return;
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,local(e));start=gesture();drag=pointers.size>1;
    };
    canvas.onpointermove=e=>{
        if(!pointers.has(e.pointerId))return;
        pointers.set(e.pointerId,local(e));const p=gesture();
        if(!drag&&Math.hypot(start.x-p.x,start.y-p.y)<7)return;
        drag=true;camera.lock=false;
        camera.x-=(p.x-start.x)/camera.z;camera.y-=(p.y-start.y)/camera.z;
        if(start.r&&p.r)zoom(p.r/start.r,p);
        start=p;wake();
    };
    canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
        if(!pointers.delete(e.pointerId))return;
        if(!drag&&!pointers.size&&e.type==='pointerup')at(local(e));
        if(pointers.size){start=gesture();drag=true}
    };
    canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012),local(e))};
    canvas.onkeydown=e=>{
        const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(dir){e.preventDefault();route(hero,hero.x+dir[0]*80,hero.y+dir[1]*40);wake()}
    };
    el('plus').onclick=()=>zoom(1.235);
    el('minus').onclick=()=>zoom(1/1.235);
    el('center').onclick=()=>{camera.x=hero.x;camera.y=hero.y-86;camera.lock=true;wake()};
    project.onclick=()=>{
        const tasks=workList();if(!tasks.length)return;
        if(tasks.length>1&&camera.x===plots.get(tasks[selected].id).x)selected=(selected+1)%tasks.length;
        focus(plots.get(tasks[selected].id));controls();wake();
    };
    for(const [id,cs,en] of [['plus','Přiblížit','Zoom in'],['minus','Oddálit','Zoom out'],['center','K postavě','Find player'],
        ['street','Procházka osadou','Walk through settlement']])el(id).setAttribute('aria-label',tr(cs,en));
    image('les-zem.webp');image('lesen.webp');image('nadvori.webp');
    update();
    focus(plots.get(workList()[0]?.id)||plots.values().next().value||lots[0]);
    camera.lock=false;
    new ResizeObserver(resize).observe(canvas);
    dialog.addEventListener('close',wake);
    document.addEventListener('visibilitychange',wake);
    window.ve2Kick=wake;
    setInterval(()=>{
        if(document.hidden)return;
        controls();
        const progress=el('progress');
        if(dialog.open&&progress){
            const id=host.defs.find(b=>b.name===document.querySelector('h2').textContent)?.id;
            progress.textContent=status(id);
        }
        if(reduce.matches&&wip.size)wake();
    },500);
    return {visible:()=>active,refresh,update,toggle,status,layout,
        visit:i=>{const a=crowd[i];if(a){camera.lock=false;camera.x=a.x;camera.y=a.y-32;wake();}},
        locate:id=>{const b=plots.get(id);if(b){focus(b);wake();}}};
};
