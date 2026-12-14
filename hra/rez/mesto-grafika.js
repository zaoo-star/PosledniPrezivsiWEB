// Podklad a městské památky se připraví pouze při vstupu do města.
window.PPMestoArt=(()=>{
    'use strict';
    const {N,project}=PPMestoPlan;
    function buffer(w,h){
        const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    }
    function poly(g,col,...v){
        g.fillStyle=col;g.beginPath();g.moveTo(v[0],v[1]);
        for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);
        g.closePath();g.fill();
    }
    function line(g,col,w,...v){
        g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(v[0],v[1]);
        for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);g.stroke();
    }
    function oval(g,x,y,w,h,c){
        g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
    }
    function light(g,x,y,r,color){
        const glow=g.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,color);glow.addColorStop(1,'#ffb83b00');
        g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
    }
    function texture(g,rand,amount){
        const p=g.getImageData(0,0,g.canvas.width,g.canvas.height),v=p.data;
        for(let j=0;j<v.length;j+=4){
            if(!v[j+3])continue;
            const d=(rand()+rand()-1)*amount;
            v[j]+=d;v[j+1]+=d;v[j+2]+=d;
        }
        g.putImageData(p,0,0);
    }
    function paving(g,rnd,plaza){
        const t=buffer(256,128),n=plaza?16:32;
        t.fillStyle='#50483d';t.fillRect(0,0,256,128);
        for(let j=0;j<128;j+=n/2)for(let i=-n;i<=256;i+=n){
            const x=i+(j%n?n/2:0),v=Math.floor(rnd()*13)+(plaza?40:32);
            t.fillStyle='hsl('+(30+rnd()*14)+' 14% '+v+'%)';
            t.beginPath();t.roundRect(x,j,n-1,n/2-.65,1.8);t.fill();
            line(t,'#ffedbc57',.8,x+.6,j+n/2-2,x+.6,j+1,x+n-2,j+1);
            if(rnd()<.18)line(t,'#362e2788',.8,x+4,j,x+n/2,j+n/4,x+n-7,j+n/2);
        }
        texture(t,rnd,45);
        return g.createPattern(t.canvas,'repeat');
    }
    function ground(m){
        const g=buffer(3520,1900),r=m.rand;
        g.translate(1760,140);
        g.fillStyle='#534d35';g.fillRect(-1760,-140,3520,1900);
        const grass=buffer(300,300);
        for(let k=0;k<20000;k++){
            const x=r()*300,y=r()*300;
            line(grass,['#2d301d88','#aa9a5c70','#e9c9774d','#34271980'][k%4],1+r()*2,x,y,x-1+r()*3,y-r()*4);
        }
        g.fillStyle=g.createPattern(grass.canvas,'repeat');g.fillRect(-1760,-140,3520,1900);
        for(let k=0;k<1200;k++){
            const x=r()*3400-1700,y=r()*1900;
            oval(g,x,y,10+r()*60,8+r()*30,r()<.5?'#23181017':'#d7ad5411');
        }
        const road=paving(g,r,false),square=paving(g,r,true);
        const tile=(x,y,w,h,c)=>poly(g,c,x-w,y,x,y-h,x+w,y,x,y+h);
        for(const t of m.cells)if(t.road||t.plaza||t.building?.id)tile(t.x,t.y,44,22,'#ac9368');
        for(const t of m.cells)if(t.road||t.plaza||t.building?.id)tile(t.x,t.y,43,21.5,t.plaza?square:road);
        // Kružba kolem kašny a dvě řady obroubených kamenů.
        for(let k=0;k<94;k++){
            const a=k*.067,b=a+.059;
            for(const rad of [98,132]){
                line(g,k%2?'#897152':'#c6ad7c',6,Math.cos(a)*rad,714+Math.sin(a)*rad*.5,Math.cos(b)*rad,714+Math.sin(b)*rad*.5);
            }
        }
        for(const t of m.cells){
            for(let k=0;k<18;k++){
                const x=t.x+(r()-.5)*68,y=t.y+(r()-.5)*30;
                if(!t.road&&!t.plaza&&r()<.23){
                    const h=3+r()*8;
                    for(let n=-1;n<=1;n++)line(g,n===0?'#d0b367':'#867636',1,x,y,x+n*3,y-r()*h);
                }else oval(g,x,y,.5+r()*2,.45+r()*.65,k%3?'#3f2a1580':'#e7cc8988');
            }
            if(t.building){
                oval(g,t.x+6,t.y+1,51,21,'#2217084a');
                oval(g,t.x,t.y+1,39,14,'#170d0852');
            }
        }
        // Litava a tři mosty. Okraje a šířka odpovídají průchozím polím.
        const Y=21*48;
        g.fillStyle='#344d4d';g.fillRect(-1760,Y-54,3520,108);
        for(let k=0;k<6400;k++){
            g.fillStyle=['#a2b99833','#1d34344a','#9ba48c35','#b1d6cb29'][k%4];
            g.fillRect(r()*3500-1750,Y-53+106*r(),2+r()*40,.5+r()*2.2);
        }
        for(const s of [-1,1]){
            for(let x=-1440;x<1440;x+=23){
                const y=Y+s*(57+r()*5);
                oval(g,x,y,19,10,'#272320');oval(g,x,y-3,17,8,s<0?'#777360':'#8c8269');
                if(r()<.7)for(let k=0;k<10;k++)line(g,k%2?'#76753e':'#c2af5f',1.8,x+k,y,x+k+r()*9-4,y-8-r()*14);
            }
        }
        for(const x of [-672,0,672]){
            g.fillStyle='#312118';g.fillRect(x-98,Y-75,196,156);
            for(let k=-75;k<75;k+=10){
                const y=Y+k;
                g.fillStyle='hsl(32 30% '+(29+r()*15)+'%)';g.fillRect(x-95,y,190,9);
                line(g,'#ecd1967a',1,x-94,y,x+94,y);
                for(const d of [-80,80])oval(g,x+d,y+4,2,1.5,'#2c2317');
            }
            for(const s of [-1,1]){
                const a=x+s*94;
                for(let k=-70;k<=70;k+=35){line(g,'#3b2619',8,a,Y+k,a,Y+k-28);oval(g,a,Y+k-28,5,2,'#b49768');}
                line(g,'#49362c',5,a,Y-94,a,Y+45);line(g,'#c7a46d',1,a-2,Y-94,a-2,Y+45);
            }
        }
        for(let x=80;x<=740;x+=14)line(g,'#4a3626',5,x,1196,x+6,1223);
        for(const y of [1200,1218]){line(g,'#292725',4,80,y,740,y);line(g,'#b2aa95',1,80,y-2,740,y-2);}
        g.save();g.beginPath();g.rect(-1760,-140,3520,1900);
        g.moveTo(0,-18);g.lineTo(1632,798);g.lineTo(0,1614);g.lineTo(-1632,798);g.closePath();
        g.fillStyle='#16140fa8';g.fill('evenodd');g.restore();
        m.outside=[];
        for(let i=-3;i<N+4;i++)for(let j=-3;j<N+4;j++){
            if(i>=0&&j>=0&&i<N&&j<N||Math.abs(i+j-48)<=2||r()<.23)continue;
            const {x,y}=project(i,j);
            m.outside.push({x,y,art:Math.floor(r()*5),size:.61+r()*.49});
        }
        return g.canvas;
    }
    // Dvě křídla renesančního zámku, arkády a nárožní věže.
    function castle(rand){
        const g=buffer(840,640);
        g.scale(2,2);g.translate(210,240);
        function wing(x,y,side,len,count){
            g.save();g.transform(side,.42,0,1,x,y);
            const fill=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
            fill(side<0?'#ab916f':'#ebd3a8',0,-110,len,110);
            for(let k=0;k<700;k++)fill(k%2?'#6547301f':'#ffe6b320',rand()*len,rand()*108-109,rand()*6,rand()*4);
            for(const z of [-108,-79,-44,-6]){
                fill('#55402d',-1,z,len+2,5);fill('#c2a681',-1,z-1,len+2,4);fill('#ffe7ad',-2,z-2,len+4,1.5);
            }
            for(let j=0;j<count;j++){
                const w=len/count,cx=j*w+w/2;
                for(let l=0;l<3;l++){
                    const y=-6-l*34,w2=l?6.5:w*.41;
                    g.save();g.translate(cx,y);
                    fill('#7e5638',-w2-2,-24,w2*2+4,24);
                    g.fillStyle=l?'#574338':'#38271e';
                    g.beginPath();g.arc(0,-24,w2,Math.PI,0);g.lineTo(w2,0);g.lineTo(-w2,0);g.fill();
                    g.strokeStyle='#faf0c4';g.lineWidth=1.5;g.stroke();
                    if(l){
                        fill(rand()>.36?'#b57b3b':'#5c5446',-4,-23,8,19);
                        fill('#291d16',-1,-25,2,24);fill('#412721',-6,-17,12,2);
                        fill('#ead3a1',-9,-3,18,3);
                    }else{
                        fill('#1e1612',-w2,-20,2*w2,20);fill('#513824',-w2+4,-13,2*w2-5,13);
                        fill('#ffedbd',-w2-3,-22,3,23);fill('#ffe6ac',-w2-4,-24,7,3);
                    }
                    g.restore();
                }
            }
            poly(g,'#512919',-5,-110,19,-148,len+2,-148,len+6,-110);
            for(let y=-145;y<-111;y+=3){
                const x0=(-y-110)*.57-3;
                line(g,side<0?'#83432b':'#b96238',2.4,x0,y,len+3,y);
                for(let i=x0;i<len+2;i+=5)line(g,rand()<.5?'#fcad6560':'#3c1b15a0',1,i,y,i+1,y+2);
            }
            line(g,'#e1a266',2,18,-148,len+5,-148);
            g.restore();
        }
        wing(0,-66,1,160,6);wing(0,-66,-1,160,6);
        poly(g,'#66513b',-157,0,0,-66,157,0,0,67);
        wing(-160,0,1,160,6);wing(160,0,-1,160,6);
        for(const [x,y] of [[-160,0],[160,0],[0,65]]){
            g.save();g.translate(x,y);
            const top=x===0?-149:-129;
            for(const s of [-1,1]){
                g.save();g.transform(s,-.39,0,1,0,0);
                g.fillStyle=s===1?'#ab8c66':'#ead3a3';g.fillRect(0,top,33,-top);
                for(let k=0;k<22;k++)line(g,'#69513755',1,0,-6*k,9,-6*k);
                for(let q=top+17;q<-7;q+=31){
                    g.fillStyle='#775032';g.fillRect(10,q,13,20);
                    g.fillStyle='#382a22';g.fillRect(12,q,9,18);
                    line(g,'#dfac62',1,16,q,16,q+16);line(g,'#f3c282',1,12,q+6,21,q+6);
                    line(g,'#fff5ce',2,8,q+19,25,q+19);
                }
                line(g,'#443526',4,-1,top+4,35,top+4);
                line(g,'#ffe7b0',3,-1,top+2,35,top+2);
                poly(g,s===1?'#592b1d':'#ac4e2a',-3,top,0,top-59,36,top);
                for(let k=0;k<16;k++)line(g,'#3f2019a6',1,0,top-3*k,34-1.7*k,top-3*k);
                g.restore();
            }
            line(g,'#362318',2,0,top-55,0,top-82);
            poly(g,'#a33120',0,top-81,24,top-76,15,top-71,21,top-65,0,top-68);
            oval(g,0,top-61,3,3,'#ecba55');
            if(!x){
                oval(g,0,-112,19,19,'#705335');oval(g,0,-112,16,16,'#f0d7a3');
                for(let k=0;k<12;k++)oval(g,13*Math.cos(k*.524),-112+13*Math.sin(k*.524),1.2,1.4,'#342519');
                line(g,'#241e1a',2,-4,-123,0,-112,8,-110);
                oval(g,0,-32,17,17,'#483022');g.fillStyle='#483022';g.fillRect(-17,-32,34,32);
                for(let k=-13;k<=13;k+=4)line(g,'#180f0d',2,k,-39,k,-2);
                line(g,'#c08c4b',2,-16,-24,16,-24);
            }
            g.restore();
        }
        texture(g,rand,48);return g.canvas;
    }
    function lamp(g,x,y,h){
        line(g,'#2c2018',6,x,y,x,y-h+5);line(g,'#b19162',1.8,x-2,y,x-2,y-h+10);
        oval(g,x,y,7,3,'#473422');
        g.fillStyle='#e49e3b';g.fillRect(x-6,y-h,12,17);
        g.fillStyle='#fff9c9';g.fillRect(x-4,y-h+1,7,13);
        poly(g,'#3c2b1f',x-11,y-h,x+11,y-h,x,y-h-10);
        line(g,'#302720',3,x-8,y-h,x-7,y-h+17,x+7,y-h+17,x+8,y-h);
    }
    function fountain(g,x,y,now){
        for(const [dy,w,c] of [[3,48,'#493827'],[0,46,'#c4ab82'],[-6,42,'#695846'],[-12,44,'#e0ca9e'],[-12,38,'#4e8685']])
            oval(g,x,y+dy,w,w*.46,c);
        for(let k=0;k<32;k++){
            const a=k*Math.PI/32,dx=Math.cos(a),dy=Math.sin(a);
            line(g,k%2?'#594b3d':'#fff3ce',.9,x+dx*39,y-12+dy*18,x+dx*44,y-12+dy*20,x+dx*44,y-4+dy*20);
            const u=now*.003+k*7;
            line(g,'#cfeddd8a',1,x+dx*28,y-12+Math.sin(u)*11,x+dx*28+5,y-12+Math.sin(u)*11);
        }
        for(let z=0;z<3;z++){
            const Y=y-14-z*21,w=29-z*9;
            oval(g,x,Y,10,5,'#564532');
            line(g,'#796047',13-z*3,x,Y,x,Y-18);line(g,'#d7c49f',4-z,x-2,Y,x-2,Y-18);
            oval(g,x,Y-15,w,7,'#8a7454');oval(g,x,Y-19,w+2,7,'#f1deb3');oval(g,x,Y-19,w-2,5,'#598785');
            for(let k=0;k<9;k++){
                const a=k*.698,t=(now*.0018+k*.45)%1;
                oval(g,x+Math.sin(a)*(w+5*t),Y-18+Math.cos(a)*5+18*t*t,1.35,1.9,'#baf3eddd');
            }
        }
        oval(g,x,y-83,5,7,'#d4ad63');
        for(const side of [-1,1]){
            for(let k=0;k<16;k++){
                const t=(k/16+now*.0009)%1;
                oval(g,x+side*31*t,y-81-33*t+102*t*t,.95,1.3,'#cef7edb5');
            }
        }
    }
    function bunting(g,now){
        for(const side of [-1,1]){
            let px=0,py=496;
            for(let k=1;k<=15;k++){
                const u=k/15,x=side*u*221,y=496+91*u+Math.sin(Math.PI*u)*33;
                line(g,'#382317',1.5,px,py,x,y);
                poly(g,['#973623','#dfaa45','#2c6263','#c9a868'][k%4],px,py,x,y,(x+px)*.5+3*Math.sin(k+now*.002),y+17);
                px=x;py=y;
            }
        }
    }
    function init(m){
        const {load}=PPLes.art;
        for(const a of ['les-obcane','les-poutnik','les-objekty','les-ohen','university','barracks'])load(a);
        m.ground=ground(m);m.castle=castle(m.rand);
        const plan=buffer(680,360);
        plan.fillStyle='#242419';plan.fillRect(0,0,680,360);
        for(const t of m.cells){
            const x=340+t.x*.2,y=20+t.y*.2;
            poly(plan,t.bridge?'#d89f57':t.river?'#48868f':t.building?.id?'#c08c4b':typeof t.building?.art==='string'?'#6c5034':
                    t.blocked?'#434326':t.plaza?'#ae9b7a':t.road?'#82765b':'#555335',x-9,y,x,y-5,x+9,y,x,y+5);
        }
        m.plan=plan.canvas;
    }
    function drawPlan(m,c){
        const g=c.getContext('2d');
        g.drawImage(m.plan,0,0);
        const dot=(o,r,col)=>{
            const x=340+o.x*.2,y=20+o.y*.2;
            oval(g,x,y,r+2,r+2,'#19140f');oval(g,x,y,r,r,col);
        };
        for(const p of m.sites)dot(p,5,'#ffc471');
        for(const p of m.people)dot(p,4,'#80e1d5');
        for(const t of m.hero.path)dot(t,2,'#fff6b8');
        dot(m.hero,8,'#caff56');
        g.font='24px "PA Oswald", sans-serif';g.lineWidth=5;g.strokeStyle='#21160f';g.fillStyle='#ffe1a3';
        for(const [text,x,y] of [['Černčín',234,55],['Marefy',66,144],['Vícemilice',526,134],['Kloboučky',362,316],['Litava',95,230]]){
            g.strokeText(text,x,y);g.fillText(text,x,y);
        }
    }
    function draw(m,now){
        const {g,camera:cam,hero,people,z,w,h,dpr}=m,{load,player}=PPLes.art;
        const left=cam.x-w/2/z,top=cam.y-h/2/z;
        const inView=(p,d=150)=>p.x>left-d&&p.x<left+w/z+d&&p.y>top-100&&p.y<top+h/z+260;
        const hour=state.time?.hours??12,night=hour<6||hour>19,dusk=hour===6||hour===19;
        const targets=m.targets=[];
        function box(p,width,height){
            const x=(p.x-left)*z,y=(p.y-top)*z;
            targets.push({p,x,y:y-height*z*.45,w:width*z,h:height*z});
        }
        g.setTransform(dpr*z,0,0,dpr*z,-left*dpr*z,-top*dpr*z);
        g.fillStyle='#18160e';g.fillRect(left-1,top-1,w/z+2,h/z+2);
        g.drawImage(m.ground,-1760,-140);
        if(top+h/z>944&&top<1064)for(let k=0;k<80;k++){
            const x=(k*123+now*.026)%2410-1205;
            if([0,672,-672].some(v=>Math.abs(v-x)<100))continue;
            line(g,'#ecfac140',1,x,960+k*31%97,x+10+Math.sin(k+now*.004)*7,960+k*31%97);
        }
        const items=[...m.outside,...m.props,hero,...people].filter(o=>inView(o,o.art==='zamek'?220:148));
        items.sort((a,b)=>a.y-b.y);
        const lights=[],labels=[];
        for(const p of items){
            const {art,x,y,size}=p;
            if(art!==undefined){
                const small=typeof art==='number'||['deska','lampa','kasna'].includes(art);
                const W=small?(size<2?60:size):size;
                oval(g,x+W*.15,y,W*.46,W*.14,'#170f0866');
                if(!small)oval(g,x,y+5,W*.36,W*.12,'#130c0954');
            }else oval(g,x+6,y,21,6,'#160d08a8');
        }
        for(const t of [hero.to,...hero.path])if(t){
            oval(g,t.x,t.y,5,3,'#30280f');oval(g,t.x,t.y,3.8,2,'#ffec93');
        }
        if(m.end){
            g.strokeStyle='#ffd46b';g.lineWidth=2;
            g.beginPath();g.ellipse(m.end.x,m.end.y,23+Math.sin(now*.006)*2,11,0,0,Math.PI*2);g.stroke();
        }
        const atlas=load('les-objekty'),citizens=load('les-obcane'),fire=load('les-ohen'),fx=window.PPPopel;
        function person(p){
            const {x,y}=p;
            const you=p===hero,human=you?72:60;
            if(you||p===m.target){
                g.strokeStyle=you?'#ccff67':'#5fffee';g.lineWidth=2;
                g.beginPath();g.ellipse(x,y,20,9,0,0,Math.PI*2);g.stroke();
            }
            if(you)player(g,x,y,human,p.dir,p.frame);
            else{
                if(citizens){
                    const flip=p.dir>4,row=p.style*5+(flip?8-p.dir:p.dir);
                    g.save();g.translate(x,y);if(flip)g.scale(-1,1);
                    g.drawImage(citizens,p.frame*100,row*120,100,120,-32,-68,64,76.8);g.restore();
                }else player(g,x,y,55,p.dir,p.frame);
                labels.push({p,height:human+13,person:true});box(p,45,human+10);
            }
        }
        // Postava hráče i oslovený člověk zůstávají čitelní pod stromy.
        const foreground=items.filter(o=>o===hero||o===m.target&&o.route);
        const hidden=new Set();
        for(const p of items){
            const {art,x,y,size:s}=p;
            if(art===undefined){
                if(!foreground.includes(p))person(p);
                continue;
            }
            const big=typeof art==='string'&&s>100;
            const covers=a=>y+(art==='zamek'?32:0)>a.y&&y-a.y<(big?s*.59:art<=4?s*168:0)&&Math.abs(x-a.x)<(big?s*.43:44);
            const fade=foreground.some(covers);
            if(big&&!fade)for(const q of people)if(covers(q))hidden.add(q);
            if(fade)g.globalAlpha=.31;
            let height=s*.75;
            if(typeof art==='number'){
                if(atlas)g.drawImage(atlas,art%4*480,Math.floor(art/4)*540,480,540,x-160*s,y-262*s,320*s,360*s);
            }else if(art==='zamek'){
                g.drawImage(m.castle,x-210,y-240,420,320);height=155;
            }else if(art==='kasna'){
                fountain(g,x,y,now);height=91;
            }else if(art==='lampa'){
                lamp(g,x,y,s);lights.push([x,y-s+8,78]);height=s;
            }else if(art==='deska'){
                for(const a of [-23,23])line(g,'#382214',6,x+a,y,x+a,y-66);
                g.fillStyle='#583b25';g.fillRect(x-30,y-64,60,44);
                line(g,'#b67d43',5,x-36,y-63,x,y-71,x+36,y-63);
                for(let k=0;k<4;k++){
                    const u=x-25+k%2*25,v=y-60+Math.floor(k/2)*18;
                    g.fillStyle=k===2?'#e7bd71':'#cab38b';g.fillRect(u,v,19,14);
                    for(let j=0;j<3;j++)line(g,'#6a4225',.7,u+2,v+3+j*3,u+15,v+3+j*3);
                }
                height=71;
            }else{
                const im=load(art==='nadrazi'?'university':art);
                if(im)g.drawImage(im,x-s/2,y-s*.77,s,s);
                if(fire&&fx){
                    if(art==='firepit')fx.fire(g,fire,x,y-s*.28,s*.004,now,1);
                    if(['foundry','forge','kitchen'].includes(art))fx.smoke(g,fire,x+s*.1,y-s*.55,s*.004,now/1000+Math.abs(x)*.01,true);
                }
                height=s*(art==='market'||art==='barracks'?.52:.64);
                if(['tavern','market','barracks','infirmary','kitchen','forge','firepit','nadrazi'].includes(art))
                    lights.push([x-s*.08,y-s*.19,s*.44]);
            }
            g.globalAlpha=1;
            if(p.id){
                if(!fade)box(p,s*.76,height);
                labels.push({p,height:height+10,person:false,fade});
            }
        }
        if(inView({x:0,y:585},250))bunting(g,now);
        if(night||dusk){
            g.fillStyle=night?'#12204440':'#f08b2922';g.fillRect(left-1,top-1,w/z+2,h/z+2);
        }
        g.globalCompositeOperation='screen';
        for(const [x,y,r] of lights){
            light(g,x,y,r*(night?1:.64),night?'#ffae467e':'#ffb83b44');light(g,x,y,r*.21,'#ffb63e9a');
        }
        g.globalCompositeOperation='source-over';
        fx?.air(g,{left,top,w,h,z},'obec',now);
        for(const p of foreground)person(p);
        g.setTransform(dpr,0,0,dpr,0,0);
        const border=g.createRadialGradient(w/2,h/2,Math.min(w,h)*.3,w/2,h/2,Math.hypot(w,h)*.52);
        border.addColorStop(0,'#00000000');border.addColorStop(1,'#0e060985');
        g.fillStyle=border;g.fillRect(0,0,w,h);
        const used=[];
        const caller=m.call?.until>now?m.call.p:null;
        const priority=o=>o.p===m.target?-10000:o.p===caller?-1000:(o.person?0:80)+Math.hypot(o.p.x-hero.x,o.p.y-hero.y);
        labels.sort((a,b)=>priority(a)-priority(b));
        g.font='500 13px "PA Oswald",sans-serif';g.textAlign='center';g.textBaseline='middle';
        for(const {p,height,person,fade} of labels){
            if(hidden.has(p)||fade&&p!==m.target||z<.66&&person&&p!==m.target)continue;
            const x=(p.x-left)*z,y=(p.y-height-top)*z-7;
            const speaking=caller===p;
            const text=speaking?m.call.text:(person?'●  ':'')+p.name,bw=g.measureText(text).width+14;
            if(y<12||y>h-12||x<bw/2+1||x>w-bw/2-1||used.some(a=>Math.abs(a.y-y)<25&&Math.abs(a.x-x)<(bw+a.w)/2+4))continue;
            if(Math.abs(x-(hero.x-left)*z)<bw/2+17&&y>(hero.y-top-78)*z&&y<(hero.y-top+13)*z)continue;
            used.push({x,y,w:bw});targets.push({p,x,y,w:bw+6,h:33,label:true});
            const col=speaking?'#13201a':person?'#99ecdd':'#ffda88';
            if(speaking)poly(g,'#ffeac5',x-6,y+9,x+5,y+9,x+1,y+18);
            g.beginPath();g.roundRect(x-bw/2,y-11,bw,22,4);
            g.fillStyle=speaking?'#ffeac5':person?'#08221fde':'#241709ed';g.fill();g.strokeStyle=col;g.lineWidth=1;g.stroke();
            g.fillStyle=col;g.fillText(text,x,y+.5);
        }
    }
    return {init,draw,drawPlan};
})();
