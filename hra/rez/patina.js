// Vlastní izometrické detaily. Pevné vrstvy vznikají jednou, v souřadnicích světa.
// Výtvarná náhoda nemění obsah mapy ani hod kostkou.
window.PPPatina=(()=>{
    'use strict';
    function rng(seed){
        let s=seed|0;
        return ()=>((s=(Math.imul(s,1664525)+1013904223)|0)>>>0)/4294967296;
    }
    const cache=new Map();
    function stamp(key,w,h,paint,scale=1){
        if(!cache.has(key)){
            const c=document.createElement('canvas');
            c.width=w*scale;c.height=h*scale;
            const g=c.getContext('2d');g.scale(scale,scale);paint(g);cache.set(key,c);
        }
        return cache.get(key);
    }
    const rect=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    function poly(g,c,...xy){
        g.fillStyle=c;g.beginPath();for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);g.closePath();g.fill();
    }
    function line(g,c,w,...xy){
        g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);g.stroke();
    }
    function oval(g,c,x,y,a,b){
        g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill();
    }
    function shade(g,x,y,w,h,c,edge='#08090800'){
        g.save();g.translate(x,y);g.scale(w,h);
        const grad=g.createRadialGradient(0,0,.03,0,0,1);
        grad.addColorStop(0,c);grad.addColorStop(1,edge);rect(g,grad,-1,-1,2,2);
        g.restore();
    }
    function scatter(g,r,x,y,w,h,n){
        for(let i=0;i<n;i++){
            const a=x+(r()-.5)*w,b=y+(r()-.5)*h,d=.6+r()**4*5;
            rect(g,'#0e0b0aaa',a+.55,b+.4,d,d*.65);
            rect(g,['#746557','#c1ad8c','#82533c','#302f29','#484038'][i%5],a,b,d,d*.51);
            if(d>3)rect(g,'#edd3ad91',a,b,d*.8,.64);
        }
    }
    function crack(g,r,x,y,len){
        let a=r()*6;
        for(let i=0;i<len;i++){
            const u=x+Math.sin(a)*9,v=y+Math.cos(a)*6;
            line(g,'#b3a18488',1,x,y+.9,u,v+.9);
            line(g,'#151411af',1.25,x,y,u,v);
            if(i%4===0)line(g,'#1713138a',.84,x,y,x+Math.cos(a)*8,y+Math.sin(a)*6);
            a+=r()*2-1;x=u;y=v;
        }
    }
    // Obrubníky z jednotlivých desek, kanály, vyjeté pásy a trhliny.
    function street(g,r,x,y,dx,dy,w,walk){
        const len=Math.hypot(dx,dy*2),c=dx/len,s=dy*2/len;
        g.save();g.transform(c,s*.5,-s,c*.5,x,y);
        const b=w/2;
        rect(g,'#2d2b26',0,-b-walk,len,w+walk*2);
        for(let i=0;i<len;i+=35){
            const width=Math.min(35,len-i);
            for(const sign of [-1,1]){
                const ky=sign<0?-b-walk:b;
                const d=sign<0?-b:b;
                const v=i+1;
                rect(g,r()<.25?'#625f55':'#56544e',v,ky+1,width-1.6,walk-2);
                line(g,'#88867a',1.3,v,ky+walk-3,v,ky+1,v+width-1,ky+1);
                line(g,'#1b1916',3.3,v,d+3,v+width-1,d+3);
                line(g,'#a09a85',2.4,v,d-1,v+width-1,d-1);
                if(r()<.34)crack(g,r,i+14,ky+6,3);
                if(r()<.15)scatter(g,r,v,d,33,19,21);
            }
            if(i%140===0)rect(g,'#ae824375',i,-1.7,width*.94,3.8);
            if(r()<.42)crack(g,r,i,r()*(w-8)-b+4,6);
        }
        for(const z of [-1,1]){
            line(g,'#14151632',8,0,z*b*.54,len,z*b*.54);
            line(g,'#1b191587',2,0,z*b*.75,len,z*b*.75);
        }
        for(let i=0;i<len*.05;i++){
            const x=r()*len,y=(r()-.5)*w;
            shade(g,x,y,16+r()*39,8+r()*34,i%2?'#85776047':'#100f0cbc');
            if(i%3===0)scatter(g,r,x,y,26,38,12);
        }
        for(let k=0;k<len*5;k++)rect(g,k%2?'#e1d4b52d':'#0a0a092d',len*r(),(r()-.5)*(w+walk*2),1+r()*2,1.3+r()*1.7);
        for(let t=79;t<len;t+=284){
            const y=b-11;
            rect(g,'#080806',t,y-6,21,13);
            for(let i=1;i<20;i+=3)rect(g,'#766857',t+i,y-5,1.2,11);
            line(g,'#897a67',1,t,y-6,t+21,y-6);
        }
        g.restore();
    }
    // Asfalt a chodníky vedou po skutečných ulicích, kolem kašny popraskaná dlažba.
    function city(g,well){
        const r=rng(411),{streets,project}=PPMestoPlan;
        const paved={'Slavkovská':1,'Legionářská':1,'Komenského':1,'Nádražní':1,'Revoluční':1,'Sokolovská':1,'Dvorská':.9,'Mírová':.9,'Vyškovská':.9};
        for(const [name,...p] of streets)if(paved[name])for(let k=2;k<p.length;k+=2){
            const a=project(p[k-2]-.5,p[k-1]-.5),b=project(p[k]-.5,p[k+1]-.5);
            street(g,r,a.x,a.y,b.x-a.x,b.y-a.y,76*paved[name],20);
        }
        for(let i=0;i<100;i++){
            const a=i*2.7,b=92+134*r(),x=well.x+b*Math.cos(a),y=well.y+.54*b*Math.sin(a);
            if(i%2)crack(g,r,x,y,6);
            else scatter(g,r,x,y,39,19,10);
        }
    }
    function barrel(g,x,y,s){
        const spr=stamp('sudy',78,70,t=>{
            const r=rng(96);
            for(const [x,y,w,h] of [[25,50,16,36],[51,59,15,34]]){
                shade(t,x+4,y,25,11,'#090704dc');
                const a=t.createLinearGradient(x-w,0,x+w,0);
                ['#381e18','#a43b23','#bb4d2e','#792a19','#4e241b','#271c14'].forEach((col,i)=>a.addColorStop(i/5,col));
                rect(t,a,x-w,y-h,w*2,h);oval(t,a,x,y,w,6);
                for(const k of [y-1,y-9,y-h+8]){
                    oval(t,'#1b1815',x,k,w+1,6.6);
                    oval(t,'#887361',x,k-1.6,w+1,6.3);
                    oval(t,a,x,k-2.6,w,6);
                }
                oval(t,'#2d211b',x,y-h+2,w+.7,6);
                oval(t,'#b29b76',x,y-h,w+.5,6);
                oval(t,'#6a3924',x,y-h,w-1,5);
                oval(t,'#90563b',x,y-h+.8,w-2.3,4);
                oval(t,'#3b2b20',x+6,y-h+1,2.1,1.5);
                for(let l=0;l<115;l++){
                    const a=x-w+r()*w*2,b=y-h+r()*h;
                    rect(t,l%3?'#1e140d77':'#f8bc7270',a,b,r()*1.5,r()*3.8);
                }
                poly(t,'#dbbb63',x-11,y-13,x-4,y-24,x+4,y-11);
                rect(t,'#31180f',x-5,y-20,1.9,5);rect(t,'#31180f',x-5,y-14,1.9,1);
            }
        },2);
        g.drawImage(spr,x-39*s,y-58*s,78*s,70*s);
    }
    // Izometrické hranoly tvoří nábytek uvnitř odkrytého domu.
    function box(g,x,y,w,d,h,colors){
        const l=x-w,r=x+d,v=y-w*.5,b=y-d*.5;
        poly(g,colors[0],x,y,l,v,l,v-h,x,y-h);
        poly(g,colors[1],x,y,r,b,r,b-h,x,y-h);
        poly(g,colors[2],l,v-h,x+d-w,y-(w+d)*.5-h,r,b-h,x,y-h);
        line(g,'#f9dca17f',1,l,v-h,x,y-h,r,b-h);
        line(g,'#140c09bd',1.2,l,v,x,y,r,b);
    }
    function room(g,x,y,kind,flip,index){
        const cold=['laborator','tovarna','pevnost','dul'].includes(kind);
        const n=(index%3)+(cold?3:0);
        const spr=stamp('mistnost'+n,292,280,t=>{
            t.translate(146,197);
            const r=rng(341+n);
            const wood=['#573b26','#35251b','#8f6840'],iron=['#48504a','#232621','#747970'];
            const mat=cold?iron:wood;
            shade(t,-54,-21,68,31,'#15110bcb');
            shade(t,63,-21,59,29,'#15110bdd');
            // Pracovní ponk s plechovkami, léky a nářadím.
            box(t,-55,0,43,21,27,mat);
            for(let j=0;j<4;j++)line(t,'#221c16',1,-55,-4-j*6,-97,-25-j*6);
            for(let k=0;k<8;k++){
                const x=-82+r()*34,y=-44+(x+82)*.5;
                const h=4+r()*9;
                rect(t,'#1b1610',x-1,y-h,5,h);
                rect(t,['#78755b','#927042','#59432e','#ab9b7a'][k%4],x,y-h,3,h);
                rect(t,'#d4ba91',x,y-h,3,1);
            }
            if(cold||n===2){
                box(t,-65,-43,18,8,17,iron);
                poly(t,'#0e180d',-66,-47,-81,-54,-81,-66,-66,-59);
                for(let j=0;j<4;j++)line(t,'#91df73',.9,-80,-64+2*j,-70+j%2*3,-59+j*2);
            }
            box(t,60,0,18,36,49,iron);
            for(let k=0;k<5;k++){
                const h=-3-9*k;
                poly(t,'#171715',62,h,94,h-16,94,h-22,62,h-6);
                for(let i=0;i<7;i++){
                    const u=63+r()*27;
                    rect(t,['#987552','#49605c','#c4b38a','#903833'][i%4],u,h-(u-60)/2-5,2+r()*2.5,4);
                }
            }
            if(n%3!==1){
                box(t,21,43,44,18,11,mat);
                box(t,20,31,42,18,6,cold?['#687370','#384443','#a3ac9d']:['#625640','#443822','#8c8566']);
                box(t,-12,9,10,16,3,['#726655','#665e4e','#b0a090']);
            }else{
                for(let i=0;i<3;i++)box(t,-11+20*i,44-i*10,17,16,22-i*4,wood);
            }
            scatter(t,r,-22,13,39,21,29);scatter(t,r,22,-14,34,11,22);
            const sx=-91,sy=-54;
            line(t,'#161614',1.5,sx,sy,sx,sy-43);
            poly(t,'#231d18',sx-10,sy,sx-4,sy-8,sx+3,sy-8,sx+10,sy);
            oval(t,'#fff2bb',sx,sy,7,2);
            t.globalCompositeOperation='screen';
            shade(t,sx,sy+4,41,46,cold?'#69b69baa':'#f7a545af');
            shade(t,-69,-21,68,30,cold?'#7ecaca51':'#ffb35a45');
        },1.5);
        g.save();g.translate(x,y);if(flip)g.scale(-1,1);
        g.drawImage(spr,-146,-197,292,280);g.restore();
    }
    // Průjezd po starém asfaltu ve zničených průmyslových oblastech.
    function lanes(canvas,zone,straight=false){
        const g=canvas.getContext('2d'),r=rng(43);
        g.save();g.translate(80,80);
        if(!straight&&['mesto','pevnost','tovarna','laborator','pristav'].includes(zone)){
            for(const y of [546,1443])street(g,r,0,y,2472,0,96,26);
            for(const x of [902,1982])street(g,r,x,0,0,1680,66,21);
        }
        // Zvětralé hlinité okraje, staré zbytky oplocení a šrot.
        for(let i=0;i<257;i++){
            const x=r()*2470,y=r()*1675;
            if(i%4===0)shade(g,x,y,93,35,'#1714108a');
            scatter(g,r,x,y,54,23,21);
            if(i%3)continue;
            g.save();g.translate(x,y);g.transform(.9,.48,-1,.45,0,0);
            for(let j=0;j<4;j++){
                const a=r()*22,b=r()*31;
                rect(g,'#0e0e0cae',a,b,22,6);
                rect(g,j%2?'#7a654b':'#453f32',a,b-2,21,5);
                rect(g,'#cfb482a2',a,b-2,20,.8);
            }
            g.restore();
        }
        g.restore();
    }
    function shadow(g,x,y,h){
        g.save();g.translate(x,y);g.transform(.94,.06,-.83,.43,0,0);
        shade(g,3,-h*.46,18,h*.63,'#0c09069a');
        oval(g,'#100d0b38',2,-h*.46,11,h*.31);
        oval(g,'#0b07082f',2,-h*.84,6,h*.12);
        g.restore();
        shade(g,x,y,26,9,'#0d0906ef');
    }
    function light(g,G,zone,t,focus,lamps){
        const hour=state.time?.hours??12,night=hour<6||hour>=20,inside=['dul','laborator'].includes(zone);
        const rain=!inside&&/rain|storm/.test(state.weather?.current||'');
        const {left,top,w,h,z}=G,W=w/z,H=h/z;
        const low=fieldArt.eco()||matchMedia('(prefers-reduced-motion: reduce)').matches;
        g.save();
        if(night||inside){
            rect(g,inside?'#0615184b':'#06152c58',left,top,W,H);
            g.globalCompositeOperation='screen';
            shade(g,focus.x,focus.y-22,176,131,inside?'#78ab8c30':'#ffcb742a');
            for(const [x,y,r,hot] of lamps){
                const a=low?1:1+.05*Math.sin(t*.008+x);
                shade(g,x,y-14,r*a,r*.73*a,hot?'#ff8e307d':'#ffc16845');
                shade(g,x,y-7,r*.58,r*.22,'#f9932335');
            }
            g.globalCompositeOperation='source-over';
        }else if(hour===6||hour>=18){
            const grad=g.createLinearGradient(left,top,left+W,top+H);
            grad.addColorStop(0,'#ffb05633');grad.addColorStop(.51,'#8b531214');grad.addColorStop(1,'#29152840');
            rect(g,grad,left,top,W,H);
        }
        if(rain){
            rect(g,'#2029383a',left,top,W,H);
            const time=low?0:t/1000,n=low?28:Math.min(186,Math.ceil(W*H/2850));
            g.beginPath();
            for(let i=0;i<n;i++){
                const x=left+((i*457-time*103-left)%(W+40)+W+40)%(W+40)-20;
                const y=top+((i*537+time*433-top)%(H+36)+H+36)%(H+36)-18;
                g.moveTo(x,y);g.lineTo(x-3-i%2,y+12+i%7);
            }
            g.strokeStyle='#c7e4f653';g.lineWidth=.8;g.stroke();
            for(let i=0;i<n;i+=6){
                const a=(i*.417+time*1.35)%1;
                g.strokeStyle='rgba(200,218,237,'+(.34*(1-a))+')';
                g.beginPath();g.ellipse(left+(i*363)%W,top+i*561%H,2+9*a,1+3*a,0,0,2*Math.PI);g.stroke();
            }
        }
        g.restore();
    }
    function fence(g,x,y,u,v){
        const len=Math.max(2,Math.round(Math.hypot(u-x,v-y)/14));
        line(g,'#130f0dd4',4,x+3,y+1,u+4,v+1);
        for(let j=0;j<len;j++){
            const a=x+(u-x)*j/len,b=y+(v-y)*j/len;
            const c=x+(u-x)*(j+1)/len,d=y+(v-y)*(j+1)/len;
            const h=14+2.7*Math.cos(j*11+y);
            poly(g,j%2?'#564a38':'#7a4c38',a,b,a,b-h,c,d-h+2,c,d);
            for(let i=0;i<=6;i++){
                const e=a+(c-a)*i/6,f=b+(d-b)*i/6;
                line(g,i%2?'#18130fc9':'#dbc09066',1,e,f,e,f-h+2*i/6);
            }
            line(g,'#cfb28f',.87,a,b-h,c,d-h+2);
            if(j%3===0)line(g,'#231c14',3,a,b+1,a,b-22);
        }
        line(g,'#231811',1.2,x,y-19,u,v-19);
        for(let i=0;i<len;i++){
            const a=x+(u-x)*i/len,b=y+(v-y)*i/len;
            line(g,'#30231b',1.2,a-2,b-22,a+2,b-16);
        }
    }
    // Cesty spojují stejné parcely, na které hráč skutečně klepá.
    function camp(g,plots,district,night){
        const r=rng(32+district);
        g.clearRect(0,0,420,630);
        rect(g,night?'#12203630':'#493b2c26',0,0,420,630);
        for(const [x,y,u,v] of [[45,117,356,555],[366,120,54,560],[10,300,410,300],[39,426,396,427],[40,549,380,554]]){
            line(g,'#3127194b',21,x,y,u,v);
            line(g,'#5b524260',15,x,y,u,v);
            for(const off of [-5,5]){
                line(g,'#231c1755',2.2,x+off,y+off,u+off,v+off);
                line(g,'#ecd39448',.75,x+off+2,y+off+1,u+off+2,v+off+1);
            }
            for(let i=0;i<900;i++){
                const j=r(),p=x+(u-x)*j+(r()-.5)*32,q=y+(v-y)*j+(r()-.5)*22;
                rect(g,i%2?'#120f0c66':'#ddc7986a',p,q,.5+r()*1.7,.45+r()*.9);
            }
        }
        for(const [x,y,has,pending] of plots){
            shade(g,x+4,y+12,68,31,has?'#110e0bcf':'#392d21bb');
            if(!has){
                const c=pending?'#ca994a':'#aa9571';
                line(g,'#39302b',3,x-45,y+11,x,y-10,x+45,y+11,x,y+32,x-45,y+11);
                line(g,c,1.3,x-45,y+9,x,y-12,x+45,y+9,x,y+30,x-45,y+9);
                for(const [a,b] of [[-45,10],[45,10],[0,-11],[0,31]]){
                    rect(g,'#382619',x+a-2,y+b-8,4,10);rect(g,c,x+a-2,y+b-9,3,3);
                }
            }
            scatter(g,r,x-27,y+17,42,19,51);
            scatter(g,r,x+34,y+19,22,12,22);
        }
        for(let i=0;i<31;i++)scatter(g,r,28+r()*367,50+r()*530,24,13,16);
        fence(g,0,76,156,56);fence(g,255,56,420,77);
        fence(g,-5,621,153,599);fence(g,264,597,428,618);
        for(let y=116;y<590;y+=114){
            fence(g,-4,y,20,y+65);fence(g,424,y,407,y+65);
            if(y%3)barrel(g,y%4?386:32,y+51,.38);
        }
        for(const x of [151,265]){
            line(g,'#241e17',5,x,63,x,16);
            line(g,'#977451',1.5,x-1,62,x-1,16);
            line(g,'#1c1c19',3,x-10,23,x+10,23);
        }
        g.strokeStyle='#191712';g.lineWidth=1.35;
        g.beginPath();g.moveTo(-2,14);g.quadraticCurveTo(95,55,151,21);g.quadraticCurveTo(207,49,265,23);g.quadraticCurveTo(349,52,425,8);g.stroke();
        for(let i=1;i<12;i++){
            const t=i/12,x=151+t*114,y=21+2*t+53*t*(1-t);
            rect(g,'#100e0b',x-1.6,y-1,3.2,4);
            if(night){shade(g,x,y+4,13,13,'#ffaa44ce');oval(g,'#fff4bf',x,y+3,1.3,1.5);}
        }
    }
    return {barrel,street,city,room,lanes,light,shadow,camp,shade,fence};
})();
