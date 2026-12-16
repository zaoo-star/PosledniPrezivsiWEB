// Litava – jedna soustava světel pro průzkum, tahový boj, město a procházku osadou.
// Všechny dočasné stopy patří plátnu. Ukládání postavy, kolize a odměny je nikdy nečtou.
window.PPLitava=(()=>{
    'use strict';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)'),walks=new WeakMap();
    const {sin,cos,abs,min,max,PI,hypot,floor}=Math;
    const clamp=n=>min(1,max(0,n)),turn=PI*2;
    const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const eco=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    const make=(w,h=w)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d');};
    const sprites=new Map();
    function glow(g,x,y,w,h,tint,alpha=1){
        if(alpha<=0||w<=0||h<=0)return;
        let s=sprites.get(tint);
        if(!s){
            const c=make(128),gr=c.createRadialGradient(64,64,0,64,64,64);
            for(const [u,a] of [[0,'ff'],[.11,'db'],[.29,'85'],[.55,'38'],[.82,'0c'],[1,'00']])gr.addColorStop(u,tint+a);
            c.fillStyle=gr;c.fillRect(0,0,128,128);s=c.canvas;sprites.set(tint,s);
        }
        const prev=g.globalAlpha;g.globalAlpha*=clamp(alpha);g.drawImage(s,x-w,y-h,w*2,h*2);g.globalAlpha=prev;
    }
    function oval(g,x,y,w,h,col,lw){
        g.beginPath();g.ellipse(x,y,w,h,0,0,turn);
        if(lw){g.strokeStyle=col;g.lineWidth=lw;g.stroke();}
        else{g.fillStyle=col;g.fill();}
    }
    // Periodický výškový profil s jemným štěrkem. Louže zůstávají ve stejném místě při pohybu kamery.
    let pool,clouds,grit;
    function materials(){
        const r=rand(11032),n=512,L=n*n;
        const height=new Float32Array(L);
        for(let m=4;m<=n;m*=2){
            const src=Float32Array.from({length:m*m},()=>r()-.5),amp=Math.pow(4/m,.36);
            for(let y=0;y<n;y++){
                const v=y*m/n,a=floor(v)*m,b=(a+m)%(m*m),s=v-floor(v),t=s*s*(3-2*s);
                for(let x=0;x<n;x++){
                    const u=x*m/n,i=floor(u),j=(i+1)%m,f=u-i,k=f*f*(3-2*f);
                    height[y*n+x]+=amp*((src[a+i]*(1-k)+src[a+j]*k)*(1-t)+(src[b+i]*(1-k)+src[b+j]*k)*t);
                }
            }
        }
        const water=make(n),stone=make(n),im=water.createImageData(n,n),base=stone.createImageData(n,n);
        for(let i=0;i<L;i++){
            const t=height[i],s=r(),edge=clamp(.06-abs(t-.216))*11;
            const a=clamp((t-.18)*8),lit=(height[(i+2*n)%L]-t)*44;
            const v=90+height[(i*3)%L]*41+s*65+lit;
            im.data[i*4]=v*.69;im.data[i*4+1]=v*.88;im.data[i*4+2]=v*1.14;
            im.data[i*4+3]=min(155,a*(95+s*78)+edge*123);
            const c=82+78*s+58*t;
            base.data[i*4]=c*.84;base.data[i*4+1]=c*.97;base.data[i*4+2]=c*1.15;
            base.data[i*4+3]=s<.04?182:75;
        }
        water.putImageData(im,0,0);stone.putImageData(base,0,0);
        for(let i=0;i<122;i++){
            let x=r()*n,y=r()*n,a=r()*turn;
            stone.beginPath();stone.moveTo(x,y);
            for(let j=0;j<4+r()*17;j++){
                a+=r()*1.8-.9;x+=cos(a)*r()*6;y+=sin(a)*r()*6;
                stone.lineTo(x,y);
            }
            stone.strokeStyle='#140e0b89';stone.lineWidth=.5+r()*.9;stone.stroke();
        }
        pool=water.canvas;grit=stone.canvas;
        clouds=['#d1bfa8','#524940','#24272a'].map(c=>{
            const g=make(152);
            for(let k=0;k<88;k++){
                const a=k*2.39,b=41*r(),d=14+22*r();
                glow(g,76+b*cos(a),76+b*sin(a),d,d,c,.19);
            }
            return g.canvas;
        });
    }
    function tile(g,G,img,w,h,alpha){
        const {left,top}=G;
        g.globalAlpha=alpha;
        for(let x=floor(left/w)*w;x<left+G.w/G.z;x+=w)
            for(let y=floor(top/h)*h;y<top+G.h/G.z;y+=h)
                g.drawImage(img,x,y,w+.33,h+.33);
        g.globalAlpha=1;
    }
    function track(g,G,hero,t,wet,zone){
        let s=walks.get(g.canvas);
        if(!s||s.zone!==zone||hypot(hero.x-s.x,hero.y-s.y)>128){
            s={x:hero.x,y:hero.y,side:1,trail:[],zone};walks.set(g.canvas,s);
        }
        const dx=hero.x-s.x,dy=2*(hero.y-s.y),speed=hypot(dx,dy);
        const unit=zone==='obec'?.68:1;
        if(speed>13*unit){
            s.side*=-1;
            s.trail.push({x:hero.x+s.side*4*unit*dy/speed,y:hero.y-s.side*2*unit*dx/speed,t,angle:Math.atan2(dy,dx)});
            s.x=hero.x;s.y=hero.y;
        }
        s.trail=s.trail.filter(p=>t-p.t<1350).slice(-12);
        for(const p of s.trail){
            const k=clamp((t-p.t)/1350);
            g.save();g.translate(p.x,p.y);g.scale(unit,unit*.5);
            g.globalAlpha=(1-k)*(1-k);
            if(wet){
                const u=min(k*2,1);
                g.globalAlpha*=1-u;
                oval(g,0,0,4+u*18,4+u*18,'#caeaffb5',1.25);
                oval(g,0,0,2+u*13,2+u*13,'#0e2032cb',1);
                for(let i=0;i<5;i++){
                    const h=max(0,95*u-286*u*u);
                    g.fillStyle='#ceeaffc0';g.fillRect(sin(i*7.72)*u*53,cos(i*7.72)*u*35-h*2,1.3,2.4);
                }
            }else{
                g.rotate(p.angle);oval(g,0,0,5.5,2.9,'#17191286');
                g.globalAlpha*=.39;g.drawImage(clouds[0],-19-14*k,-12-24*k,23+13*k,19+19*k);
            }
            g.restore();
        }
    }
    function shaft(g,x,y,h,r,light){
        g.save();g.globalAlpha*=light;
        const grad=g.createLinearGradient(x,y-h,x,y);
        grad.addColorStop(0,'#ffb85470');grad.addColorStop(.4,'#ffc07527');grad.addColorStop(1,'#ffa74100');
        g.fillStyle=grad;
        for(let k=0;k<3;k++){
            const b=r*(.19+k*.105);
            g.beginPath();g.moveTo(x-3,y-h);g.lineTo(x+3,y-h);g.lineTo(x+b,y+2);g.lineTo(x-b,y+2);g.fill();
        }
        glow(g,x,y-h,30,27,'#ff8e27',.68);glow(g,x,y-h,13,9,'#ffdb87',.84);
        glow(g,x,y-h,39,2,'#ffd392',.36);g.restore();
    }
    function ground(g,G,now,zone,hero,lights,opt={}){
        if(opt.eco||eco())return;
        if(!pool)materials();
        const quiet=reduced.matches,t=quiet?0:now/1000;
        const {left:x,top:y}=G,w=G.w/G.z,h=G.h/G.z;
        const dark=opt.dark||0,wet=!!opt.wet&&zone!=='snih';
        const paved=['obec','osada','tovarna','pristav','mesto','pevnost','laborator'].includes(zone);
        const hub=zone==='obec'||zone==='osada';
        const visible=(u,v)=>u>x-194&&u<x+w+194&&v>y-140&&v<y+h+194;
        g.save();
        if(G.z>.64&&paved)tile(g,G,grit,682,392,.74);
        if(wet)tile(g,G,pool,774,390,.92);
        g.fillStyle=wet?'#2043692a':paved?'#26456f1d':'#2750770e';
        g.fillRect(x,y,w,h);
        if(!quiet)track(g,G,hero,now,wet,zone);
        if(wet&&!quiet){
            g.lineWidth=.84;
            for(let i=0;i<min(55,w*h/8200);i++){
                const u=x+((i*457)%w),v=y+((i*273)%h),k=(t*1.73+i*.748)%1;
                g.globalAlpha=.52*(1-k);
                oval(g,u,v,1+k*10,.5+k*4,'#c6eaff',.86);
            }
            g.globalAlpha=1;
        }
        g.globalCompositeOperation='screen';
        if(hub)for(const [u,v,r,hot] of lights){
            if(!visible(u,v))continue;
            glow(g,u,v,r*1.43,r*.72,'#ff9b37',hot?.38:.31*dark);
        }
        glow(g,hero.x,hero.y-8,157,92,'#96ccff',dark?.19:.075);
        g.restore();
        return {air(list){
            g.save();
            // Neutrální ocelové stíny a teplé lokální odrazy, bez blikání elektrických lamp.
            g.globalCompositeOperation='screen';
            for(const [u,v,r,hot,height,isLamp] of list){
                if(!visible(u,v)||!hot&&!dark&&!wet)continue;
                const f=hot?.91+.08*sin(t*12+u):.28+.61*dark;
                if(height&&!hot){
                    if(isLamp)shaft(g,u,v,height,r,f*.78);
                    else{
                        glow(g,u,v-height,31,26,'#ffb04d',.72*f);
                        glow(g,u,v-height,9,7,'#ffec9f',.82*f);
                    }
                }
                if(hot)glow(g,u,v-21,r*.79,r*.88,'#ff7225',.25*f);
                if(wet){
                    const a=hot?.78:.46*f;
                    glow(g,u,v+r*.33,r*.24,r*.74,'#ff9d39',a*.54);
                    for(let i=1;i<=19;i++){
                        const k=i/20,b=r*(.11+sin(i*4.631+u)*.06);
                        g.fillStyle=i%2?'#ffc475':'#ffb356';g.globalAlpha=a*(1-k)*(.51+.23*cos(i*67+t*3));
                        g.fillRect(u-b*.5+sin(i+u)*r*.056,v+1+k*r*.75,b,1.13);
                    }
                    g.globalAlpha=1;
                }
                if(hot&&!quiet)for(let i=0;i<9;i++){
                    const k=(i*.382+t*.52)%1;
                    const a=u+sin(i*2.32+k*7)*7+k*k*23,b=v-21-r*k*.78;
                    glow(g,a,b,3,4,'#ffb82e',1-k);
                }
            }
            if(hub&&dark>0){
                const d=(hero.dir??0)*PI/4;
                glow(g,hero.x+sin(d)*50,hero.y-7+cos(d)*26,82,47,'#ffe7b6',.23*dark);
            }else if(opt.lamp&&dark)glow(g,hero.x,hero.y-30,39,29,'#ffe7ab',.45);
            if(wet||dark){
                const grad=g.createLinearGradient(x,y,x+w*.52,y+h);
                if(!hub)glow(g,hero.x,hero.y-35,260,197,'#234673',dark?.35:.18);
                grad.addColorStop(0,'#28548241');grad.addColorStop(.55,'#1d4b7925');grad.addColorStop(1,'#0d2f5209');
                g.fillStyle=grad;g.fillRect(x,y,w,h);
            }
            g.globalCompositeOperation='source-over';
            const v=g.createRadialGradient(x+w*.5,y+h*.47,.15*min(w,h),x+w*.5,y+h*.5,hypot(w,h)*.61);
            v.addColorStop(0,'#02122300');v.addColorStop(.67,'#02162916');v.addColorStop(1,'#030e18a1');
            g.fillStyle=v;g.fillRect(x,y,w,h);
            g.restore();
        }};
    }
    // Jeden zvuk na skutečnou událost, bez fronty časovačů po zavření mapy.
    const heard=new WeakSet(),lastSound=new WeakMap();
    function sound(g,e,age,x){
        if(age<0||age>270||heard.has(e))return;
        heard.add(e);
        const canvas=g.canvas,stamp=e.t;
        if(abs((lastSound.get(canvas)??-500)-stamp)<84)return;
        lastSound.set(canvas,stamp);
        const big=e.kind==='blast'||e.kind==='debris';
        const pan=2*x/Math.max(1,canvas.clientWidth)-1;
        if(typeof SoundSystem==='undefined'||!SoundSystem.enabled)return;
        window.PPObloha?.sound(big?'wall':'step',pan,big?.73:.28);
    }
    function impact(g,e,age,x,y,scale){
        if(age<0||reduced.matches||eco())return;
        sound(g,e,age,x);
        const blast=e.kind==='blast',fall=e.kind==='debris',metal=[6,7,17,20,21,31].includes(e.i);
        if(!pool)materials();
        const t=age*.001,life=blast?2.6:fall?1.93:.86,n=blast?19:fall?14:6;
        if(t>=life)return;
        const k=t/life,r=rand((e.pos.x*1347+e.pos.y*71)|0);
        g.save();g.translate(x,y);g.scale(scale,scale);
        if(t<.34&&(blast||fall)){
            const a=t/.34,radius=(1-(1-a)**3)*(blast?168:79);
            g.globalAlpha=(1-a)**2;
            if(blast){
                g.globalCompositeOperation='screen';
                glow(g,0,0,284,190,'#ffae46',.87);
                glow(g,0,-12,145,116,'#ffedb9',1);
            }
            oval(g,0,6,radius,radius*.48,'#d7cdb2b0',3*(1-a));
            g.globalCompositeOperation='source-over';
        }
        for(let i=0;i<n;i++){
            const a=i*2.399,b=blast?92:fall?53:21,j=.45+.98*r(),u=sin(a)*j*b,v=cos(a)*j*b*.43;
            const delay=i%4*.048,q=clamp((t-delay)/(life-delay));
            const p=1-(1-q)**4;
            const lift=blast&&i%2===0;
            const radius=(.3+1.4*q)*b*(.55+r()*.63);
            if(q>0){
                g.globalAlpha=(1-q)**1.39*(lift?.93:.67)*min(1,q*20);
                const x=u*p+q*q*39,y=v*p+8-q*(lift?176:37);
                g.drawImage(clouds[lift?2:i%3===0?1:0],x-radius,y-radius,radius*2,radius*2);
            }
        }
        if((blast||metal)&&t<.84){
            g.globalCompositeOperation='lighter';g.globalAlpha=(1-t/.84)**1.42;
            for(let i=0;i<(blast?29:11);i++){
                const vx=(r()-.5)*(blast?496:230),vy=-35-r()*(blast?299:152);
                const a=vx*t,b=vy*t+380*t*t;
                if(b>24)continue;
                g.lineWidth=.65+r()*1.1;g.strokeStyle=i%3?'#ffa72c':'#fff4c4';
                g.beginPath();g.moveTo(a,b);g.lineTo(a-vx*.023,b-(vy+760*t)*.023);g.stroke();
            }
        }
        g.restore();
    }
    // Výsledek souboje vyhodnocuje hra. Světelnou stopu vede animace útoku,
    // náraz a prach spustí výhradně skutečná změna HP.
    function fight(g,G,list,anim,now){
        if(reduced.matches||eco())return;
        g.save();
        for(const it of list){
            const a=anim.get(it.u);
            if(!a)continue;
            const c=G.center(it.p.fx,it.p.fy),w=c.cw,s=a.strike;
            if(s?.ranged&&now>=s.t&&now<s.t+262){
                const b=G.center(s.x,s.y),k=clamp((now-s.t)/225),u=max(0,k-.27);
                const x=c.x,y=c.y-.63*w,dx=b.x-x,dy=b.y-.41*b.cw-y;
                const lift=f=>-f*(1-f)*min(.44*w,.07*hypot(dx,dy));
                g.globalCompositeOperation='screen';
                glow(g,x,y,w*.8,w*.67,'#ffc075',max(0,1-4*k)*.8);
                g.globalAlpha=clamp(2.5-k*2);
                const beam=g.createLinearGradient(x+dx*u,y+dy*u,x+dx*k,y+dy*k);
                beam.addColorStop(0,'#ffb24400');beam.addColorStop(1,'#fff3c9');
                g.strokeStyle=beam;g.lineWidth=max(1,w*.032);
                g.beginPath();g.moveTo(x+dx*u,y+dy*u+lift(u));g.lineTo(x+dx*k,y+dy*k+lift(k));g.stroke();
                glow(g,x+dx*k,y+dy*k+lift(k),w*.14,w*.11,'#ffbf57',.8);
                g.globalAlpha=1;g.globalCompositeOperation='source-over';
            }
            if(a.hitT&&now>=a.hitT&&now<a.hitT+580){
                const k=(now-a.hitT)/580;
                const f=(1-k)**2*(.55+.45*(a.impact||0));
                g.globalCompositeOperation='screen';
                glow(g,c.x,c.y-w*.42,w*.63,w*.63,'#ff992d',f*.59);
                g.globalCompositeOperation='source-over';
                g.globalAlpha=f;
                for(let i=0;i<10;i++){
                    const h=k*(1-k)*w*(.35+.081*(i%4)),x=c.x+w*sin(i*2.39)*k*.84,y=c.y-h+cos(i*2.39)*k*w*.4;
                    oval(g,x,y,w*.029,w*.022,i%2?'#b69974':'#695947');
                }
                g.globalAlpha=1;
            }
        }
        g.restore();
    }
    return {ground,impact,fight};
})();
