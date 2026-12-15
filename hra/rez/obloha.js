// Světlo, povrch a stopy jsou ve světových souřadnicích. Nepřepočítávej
// viditelnost při posunu kamery. Vzdálenost zvuku měř od hráče.
window.PPObloha=(()=>{
    'use strict';
    const K=PPKraj,reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const low=()=>fieldArt.eco()||reduce.matches;
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    function sound(kind,pan,level){
        if(document.hidden||!SoundSystem.enabled||!navigator.userActivation?.hasBeenActive)return;
        try{
            const c=getAudioContext();if(c.state!=='running')return;
            const now=c.currentTime,bird=kind==='bird',length=bird?.32:kind==='wall'?.65:.12;
            const buf=c.createBuffer(1,Math.floor(c.sampleRate*length),c.sampleRate),d=buf.getChannelData(0);
            let seed=1793;
            for(let i=0;i<d.length;i++){
                seed=Math.imul(seed,1664525)+1013904223>>>0;
                d[i]=(seed/2147483648-1)*(bird?.1:1)+(bird?.63*Math.sin(i/c.sampleRate*(7800-1690*i/d.length)):0);
            }
            const n=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain(),p=c.createStereoPanner();
            n.buffer=buf;p.pan.value=clamp(pan,-1,1);
            filter.type=bird?'bandpass':'lowpass';filter.frequency.value=bird?1340:kind==='wall'?340:770;
            amp.gain.setValueAtTime(.0001,now);amp.gain.linearRampToValueAtTime(level*.55,now+.017);
            amp.gain.exponentialRampToValueAtTime(.0001,now+length);
            n.connect(filter).connect(amp).connect(p).connect(c.destination);n.start();
        }catch{}
    }
    function tick(E,s,t){
        const x=K.view(E);if(!x)return;
        const {map}=x,h=E.ve2.hero;
        for(const e of E.enemies){
            if(!e.alive||!e.move||e.move.noted)continue;
            e.move.noted=true;
            const d=map.dist(e.cell,h);if(d>11)continue;
            if(d<=6&&t>(x.heard||0)){
                const hidden=!map.clear(h,e.cell);
                sound('step',clamp((map.pos(e.cell).x-map.pos(h).x)/300,-1,1),(hidden?.115:.24)/(1+d*.38));
                if(hidden)window.PPParta?.warn(x,e);
                x.heard=t+490;
            }
            if(!/drone|bat|bird|crow/.test(e.enemyId))
                x.tracks.push({from:e.move.from,cell:e.cell,at:t,other:true,animal:!K.isHuman(e)});
        }
        x.tracks=x.tracks.filter(o=>t-o.at<46000).slice(-65);
        if(!K.night()&&!low()&&t>(x.birds||0)){
            x.birds=t+38500;
            if(!['dul','laborator'].includes(map.zone)&&t/1000%46>32&&t/1000%46<41)sound('bird',-.65,.04);
        }
        const a=x.event;
        if(!a||a.done)return;
        if(a.kind==='fall'&&!a.fallen){
            a.since??=t;
            if(t-a.since>5500&&!s.walk&&!s.aim){
                const house=map.collapse(E);a.fallen=true;
                if(house){
                    const d=map.dist(h,house.cell);
                    sound('wall',(house.cell.x-h.x)/7,.84/(1+d*.22));PPLes.sound(E,house.cell,true);
                    a.cell=house.door;
                    add3DLog('Zřítila se opuštěná budova. U dveří leží brašna.');ve2Kick(1000);
                }else a.kind='cache';
            }
        }
        if(a.kind!=='flee'||s.walk||s.aim||map.dist(h,a.cell)<2||x.goal===a||(a.steps||0)>=4||a.next>t)return;
        const q=map.near(a.cell).find(q=>!map.solid(q)&&!map.inner(q)&&map.dist(h,q)<map.dist(h,a.cell)&&
            !E.enemies.some(e=>e.alive&&map.dist(q,e.cell)<2)&&!E.lootItems.some(o=>map.eq(q,o.cell)));
        if(q){
            a.move={from:a.cell,t,was:a.facing||0,length:1,duration:450};
            a.facing=PPLes.art.facing(map.pos(a.cell),map.pos(q),0);
            a.cell=q;a.steps=(a.steps||0)+1;a.next=t+740;ve2Kick(600);
        }
    }
    function pose(E,x,t,stride,frame){
        const slow=x?.mode==='sneak',duck=x?.mode==='crouch';
        const fatigued=state.status.energy<18||state.char.hp<state.char.maxHp*.28;
        return {walk:stride,aiming:frame===17,defend:duck,lean:x?.searchUntil>t?.89:duck?.73:slow?.35:fatigued?.19:0,
            activity:x?.searchUntil>t?'search':fatigued?'weary':x?.mode};
    }
    function wind(g,x,y,t){
        if(low())return;
        const k=(state.weather.current==='storm'?.037:.013)*Math.sin(t*.00148+x*.002+y*.003);
        g.transform(1,0,k,1,-k*y,0);
    }
    function shadow(g,x,y,height){
        const h=state.time.hours+state.time.mins/60,angle=(h-12)/12*Math.PI;
        const r=height*(.13+.28*Math.abs(Math.sin(angle)));
        g.save();g.translate(x,y);
        const k=Math.sin(angle);g.scale(1,.54);g.rotate(Math.atan2(.32,k));
        g.fillStyle=K.night()?'#11121b38':'#110e0a55';
        g.beginPath();g.ellipse(r*.62,0,r,Math.min(27,height/4),0,0,Math.PI*2);g.fill();g.restore();
    }
    function ground(g,G,zone,t,x){
        if(zone==='dul'||zone==='laborator')return;
        const snow=zone==='snih'||state.weather.current==='snow',wet=PPTeren.wet();
        if(!snow&&!wet&&zone!=='mocal')return;
        const {top,left,w,h,z}=G;
        g.save();
        if(snow){g.fillStyle='#cedbec28';g.fillRect(left,top,w/z,h/z);}
        const cheap=low(),now=cheap?0:t;
        const hp=x&&!cheap?x.map.pos(x.E.ve2.hero):null;
        for(let i=Math.floor(left/216);i<=(left+w/z+60)/216;i++)for(let j=Math.floor(top/198);j<=(top+h/z+48)/198;j++){
            const n=Math.sin(47*i+31*j),px=i*216+80+n*70,py=j*198+92+n*41;
            if(n<-.42||x&&x.map.inner({x:Math.round(px/64),y:Math.round(py/30)}))continue;
            g.fillStyle=snow?'#dce4ec47':'#101e24a1';g.beginPath();
            for(let k=0;k<23;k++){
                const a=k*Math.PI*2/23,b=1+.22*Math.sin(5*a+n)+.11*Math.sin(9*a);
                g.lineTo(px+Math.cos(a)*(42+n*14)*b,py+Math.sin(a)*13*b);
            }
            g.closePath();g.fill();g.strokeStyle=snow?'#fcfff237':'#bdd0d049';g.lineWidth=1;g.stroke();
            if(wet&&!snow){
                g.save();g.clip();
                if(!cheap){
                    const sky=g.createLinearGradient(0,py-12,0,py+13);
                    sky.addColorStop(0,'#1e2d2ec0');sky.addColorStop(1,K.night()?'#40567062':'#accad967');
                    g.fillStyle=sky;g.fillRect(px-72,py-20,144,42);
                    // Stín v odrazu sleduje hráče. Voda odráží jen vnitřek louže.
                    if(hp&&Math.abs(hp.x-px)<75&&py>=hp.y-11&&py<hp.y+72){
                        g.fillStyle='#152022aa';
                        for(let y=-13;y<14;y+=2){
                            const d=y+py-hp.y;
                            if(d<0||d>68)continue;
                            const w=d>54?6:d>24?12:8;
                            g.fillRect(hp.x-w+2.3*Math.sin(y*.75+t*.004),py+y,2*w,2);
                        }
                    }
                }
                g.fillStyle='#acbdca37';
                for(let l=0;l<9;l++)g.fillRect(px-35+l*5,py-6+Math.sin(l*8+now*.002)*7,18,1.3);
                const k=(now*.001+n+1)%1;
                g.strokeStyle='rgba(185,212,224,'+(.57*(1-k))+')';
                g.beginPath();g.ellipse(px+6,py+3,19*k,6*k,0,0,Math.PI*2);g.stroke();g.restore();
            }
        }
        for(const o of x?.tracks||[]){
            const age=t-o.at;if(age<0||age>46000)continue;
            const a=x.map.pos(o.from),b=x.map.pos(o.cell);
            g.save();g.translate(a.x,a.y);g.scale(1,.54);g.rotate(Math.atan2((b.y-a.y)*1.85,b.x-a.x));
            g.globalAlpha=(1-age/46000)*.86;
            for(let k=0;k<2;k++){
                const u=17+k*30,v=k?6:-6;g.fillStyle=snow?'#39404b':'#1f1712';
                g.beginPath();g.ellipse(u,v,o.animal?4:8,4,0,0,Math.PI*2);g.fill();
                if(o.animal)for(let f=-1;f<=1;f++)g.fillRect(u+5,v+f*4,2,2);
                else {g.fillStyle='#d5c4a641';g.fillRect(u-3,v-4,2,8);}
            }
            g.restore();
        }
        g.restore();
    }
    function sky(g,G,zone,t,p,dir,x,lights){
        const {left,top,w,h,z}=G,W=w/z,H=h/z;
        const dark=K.night()||zone==='dul'||zone==='laborator',time=low()?0:t/1000;
        g.save();
        if(!low()&&state.weather.current==='fog'&&!['dul','laborator'].includes(zone)){
            for(let i=0;i<4;i++){
                const fx=left+((i*W*.39+time*(4+i))%(W*2))-W*.5,fy=top+H*(.15+.23*i)+16*Math.sin(time*.24+i);
                g.save();g.translate(fx,fy);g.scale(1,.32);
                const mist=g.createRadialGradient(0,0,4,0,0,W*.78);
                mist.addColorStop(0,'#c7d7c440');mist.addColorStop(1,'#c7d7c400');
                g.fillStyle=mist;g.fillRect(-W,-W,W*2,W*2);g.restore();
            }
        }
        if(dark&&x){
            const grad=g.createRadialGradient(p.x,p.y-25,35,p.x,p.y-25,310);
            grad.addColorStop(0,'#03081b0d');grad.addColorStop(1,'#02061966');
            g.fillStyle=grad;g.fillRect(left,top,W,H);
            g.globalCompositeOperation='screen';
            if(x.lamp){
                g.save();g.translate(p.x,p.y-25);g.scale(1,.55);g.rotate(-Math.PI*(dir||0)/4);
                const beam=g.createRadialGradient(0,0,0,0,0,492);
                beam.addColorStop(0,'#fff5b700');beam.addColorStop(.16,'#ffecb21b');
                beam.addColorStop(.45,'#ffe9ae37');beam.addColorStop(.76,'#ffe59730');beam.addColorStop(1,'#ffe69a00');
                const rays=[];
                for(let i=-21;i<=21;i++){
                    const angle=i*.032,ray=(dir||0)*Math.PI/4+angle;
                    let r=455;
                    for(let u=56;u<455;u+=29){
                        const y=Math.round((p.y+Math.cos(ray)*u*.55)/30);
                        const q={x:Math.round((p.x+Math.sin(ray)*u-32*(y&1))/64),y};
                        if(x.map.valid(q)&&x.map.solid(q)){r=u+16;break;}
                    }
                    rays.push([Math.sin(angle)*r,Math.cos(angle)*r]);
                }
                // Vnořené výseče mají společný střed a měkké kraje.
                const layers=low()?3:6;
                g.fillStyle=beam;g.globalAlpha=1/layers;
                for(let l=0;l<layers;l++){
                    const skip=Math.floor(l*10/layers);
                    g.beginPath();g.moveTo(-4,0);
                    for(let i=skip;i<rays.length-skip;i++)g.lineTo(...rays[i]);
                    g.lineTo(4,0);g.fill();
                }
                g.restore();
            }
            for(const [a,b,r] of lights)PPPatina.shade(g,a,b-15,r,r*.75,'#ffc17745');
            g.globalCompositeOperation='source-over';
        }
        if(!low()&&!['dul','laborator'].includes(zone)){
            const snow=zone==='snih'||state.weather.current==='snow';
            const ash=zone==='sopka'||lights.some(l=>l[3]);
            g.fillStyle=snow?'#e7f2feb3':ash?'#ffd18e77':'#f9e58991';
            for(let i=0;i<(snow?60:ash?17:8);i++){
                const a=left+((i*179+time*(snow?19:5)+Math.sin(i+time)*8)%W),
                    b=top+((i*241+time*(snow?26:ash?-20:2)+Math.sin(i+time*2)*4)%H+H)%H;
                g.fillRect(a,b,snow?2.6:1.55,snow?2.6:1.6);
            }
            const k=(time+12)%46;
            if(!dark&&k<8&&zone!=='snih'){
                g.strokeStyle='#19160edf';g.lineWidth=2.3;
                for(let i=0;i<5;i++){
                    const a=left+k*(W+210)/8-45-i*26,b=top+H*.26+i*7+Math.sin(time+i)*15;
                    const lift=-3+5*Math.sin(9*time+i*3);
                    g.beginPath();g.moveTo(a-10,b+lift);g.quadraticCurveTo(a-5,b-3,a,b+1);g.quadraticCurveTo(a+4,b-4,a+9,b+lift);g.stroke();
                }
            }
        }
        g.restore();
    }
    let meat;
    function marks(g,G,x,t,badge){
        const {map,r,E}=x;
        const lure=x.bait;
        if(lure&&t<lure.until){
            if(!meat){meat=new Image();meat.src='img/items/raw_meat.webp';}
            const a=map.pos(lure.from),b=map.pos(lure.cell);
            const k=reduce.matches?1:clamp((t-lure.start)/430,0,1);
            const u=a.x+(b.x-a.x)*k,v=a.y+(b.y-a.y)*k;
            const lift=22*(1-k)+Math.sin(k*Math.PI)*66;
            g.save();
            g.beginPath();g.ellipse(u,v,19,9,0,0,Math.PI*2);
            g.fillStyle='#160f08ac';g.fill();g.strokeStyle='#ffcb70';g.lineWidth=2;g.stroke();
            if(meat.naturalWidth)g.drawImage(meat,u-19,v-lift-25,38,38);
            g.restore();
            if(k===1)badge(g,u,v+22,'Maso • '+Math.ceil((lure.until-t)/1000)+' s','#ffdb87');
        }
        const a=x.event;
        if(r.camp&&K.visible(E,r.camp)){
            const {x:u,y:v}=map.pos(r.camp);
            g.save();g.translate(u,v);
            PPPatina.shadow(g,0,0,75);
            g.beginPath();g.moveTo(-44,0);g.lineTo(-8,-57);g.lineTo(45,-38);g.lineTo(65,13);g.lineTo(12,21);g.closePath();
            g.fillStyle='#504c32';g.fill();g.lineWidth=2;g.strokeStyle='#292017';g.stroke();
            g.beginPath();g.moveTo(-44,0);g.lineTo(-8,-57);g.lineTo(12,21);g.fillStyle='#79704b';g.fill();
            g.beginPath();g.moveTo(-28,6);g.lineTo(-9,-36);g.lineTo(1,17);g.fillStyle='#1e1914';g.fill();
            for(let i=0;i<3;i++){g.beginPath();g.moveTo(-8+i*26,-57+i*9);g.lineTo(13+i*27,22-i*4);g.stroke();}
            g.restore();
        }
        if(a&&!a.done&&K.visible(E,a.cell)){
            const k=a.move?clamp((t-a.move.t)/450,0,1):1;
            const b=map.pos(a.cell),p=k<1?map.pos(a.move.from):b;
            const u=p.x+(b.x-p.x)*k,v=p.y+(b.y-p.y)*k;
            const person=['help','flee','trade'].includes(a.kind);
            g.save();g.translate(u,v);
            PPPatina.shadow(g,0,0,55);
            if(person){
                a.enemyId=a.kind==='trade'?'trader':'survivor';
                PPTvorove.patrol(g,a,k,PPTeren.other,t,a.kind==='help'?'rest':'alert');
            }else{
                const img=_cv2Img('nalez0');
                if(img?.naturalWidth)g.drawImage(img,-20,-37,40,40);
            }
            badge(g,0,person?-60:-44,({trade:'Obchodník',help:'Pomoc!',flee:'Uprchlík',cache:'Brašna',fall:'Suť'})[a.kind],'#ffda88');g.restore();
        }
        for(const [key] of Object.entries(r.boxes)){
            const p=map.all[key];if(!p)continue;
            const q=map.pos(p);badge(g,q.x,q.y+17,'Skrýš','#a9dcf9');
        }
        for(const n of r.shelters){
            const h=map.houses[n];
            if(h&&!h.model?.fallen){
                const danger=K.hostiles(E)>0;
                badge(g,h.entry.x,h.entry.y+18,danger?'Úkryt • nelze spát':'Tvůj úkryt',danger?'#ffbc79':'#b9efff');
            }
        }
    }
    function fog(g,G,x){
        if(!x)return;
        const {map}=x;
        if(x.fogAt!==x.last){
            x.fogAt=x.last;
            const c=x.mask??=document.createElement('canvas');
            c.width=312;c.height=228;
            const m=c.getContext('2d');
            for(const p of map.all){
                const id=map.id(p);
                if(x.visible.has(id))continue;
                m.fillStyle=x.seen.has(id)?'#1115133e':'#070a0cca';
                m.fillRect(p.x*8+(p.y&1)*4,p.y*4,8,4);
            }
            const blur=x.blur??=document.createElement('canvas');
            blur.width=c.width;blur.height=c.height;
            const f=blur.getContext('2d');f.filter='blur(3px)';f.drawImage(c,0,0);
        }
        if(x.blur)g.drawImage(x.blur,-32,-15,2496,1710);
    }
    function plan(g,x,point,all,big){
        if(!x)return;
        if(x.fogMini!==x.last){
            x.fogMini=x.last;
            const c=x.mini??=document.createElement('canvas');c.width=420;c.height=340;
            const m=c.getContext('2d');
            for(const p of all){
                if(x.seen.has(x.map.id(p))||x.map.passages.some(e=>x.map.dist(e.gate,p)<=2))continue;
                const a=point(p);m.fillStyle='#0c100eed';m.fillRect(a.x-5,a.y-3,10,6);
            }
        }
        g.drawImage(x.mini,0,0);
        function cross(q,color){
            const a=point(q);g.fillStyle=color;g.fillRect(a.x-8,a.y-2,16,4);g.fillRect(a.x-2,a.y-8,4,16);
        }
        for(const key of Object.keys(x.r.boxes))if(all[key])cross(all[key],'#78d8ff');
        for(const n of x.r.shelters){
            const h=x.map.houses[n];if(!h||h.model?.fallen)continue;
            const a=point(h.cell);g.strokeStyle=K.hostiles(x.E)?'#ffae62':'#9fe1fa';g.lineWidth=4;g.beginPath();g.moveTo(a.x-11,a.y);g.lineTo(a.x,a.y-9);g.lineTo(a.x+11,a.y);g.stroke();
        }
        if(x.bait?.until>performance.now()){
            const a=point(x.bait.cell);
            g.beginPath();g.arc(a.x,a.y,6,0,Math.PI*2);
            g.fillStyle='#ffcd68';g.fill();g.strokeStyle='#291807';g.lineWidth=2;g.stroke();
        }
        for(const q of x.tip||[])cross(q,'#eb704e');
        if(x.event&&!x.event.done)cross(x.event.cell,'#fadb8d');
    }
    return {sound,ground,sky,shadow,wind,tick,marks,fog,plan,pose};
})();
