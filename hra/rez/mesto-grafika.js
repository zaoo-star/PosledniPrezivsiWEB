// Podklad a městské památky se připraví pouze při vstupu do města.
window.PPMestoArt=(()=>{
    'use strict';
    const {N,project,unit,river}=PPMestoPlan;
    // Rovina ulic: u běží po proudu Litavy, v od náměstí k řece. Políčko měří 59,4 jednotky.
    const step=59.397,flow=project(19,river);
    const plane=(g,x,y)=>g.transform(.70711,.35355,-.70711,.35355,x,y);
    const onPlane=(o,u,v)=>[o.x+(u-v)*.70711,o.y+(u+v)*.35355];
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
            const x=i+(j%n?n/2:0),v=Math.floor(rnd()*13)+(plaza?29:22);
            t.fillStyle='hsl('+(26+rnd()*12)+' 10% '+v+'%)';
            t.beginPath();t.roundRect(x,j,n-1,n/2-.65,1.8);t.fill();
            line(t,'#f6dbac49',.8,x+.6,j+n/2-2,x+.6,j+1,x+n-2,j+1);
            if(rnd()<.18)line(t,'#362e2788',.8,x+4,j,x+n/2,j+n/4,x+n-7,j+n/2);
        }
        texture(t,rnd,45);
        return g.createPattern(t.canvas,'repeat');
    }
    function ground(m){
        const g=buffer(3520,1900),r=m.rand;
        g.translate(1760,140);
        g.fillStyle='#423c32';g.fillRect(-1760,-140,3520,1900);
        const grass=buffer(300,300);
        for(let k=0;k<20000;k++){
            const x=r()*300,y=r()*300;
            line(grass,['#32352c88','#876d4f70','#bba98e46','#34271980'][k%4],1+r()*2,x,y,x-1+r()*3,y-r()*4);
        }
        g.fillStyle=g.createPattern(grass.canvas,'repeat');g.fillRect(-1760,-140,3520,1900);
        for(let k=0;k<1200;k++){
            const x=r()*3400-1700,y=r()*1900;
            oval(g,x,y,10+r()*60,8+r()*30,r()<.5?'#23181017':'#c8ba9614');
        }
        const road=paving(g,r,false),square=paving(g,r,true);
        const tile=(x,y,w,h,c)=>poly(g,c,x-w,y,x,y-h,x+w,y,x,y+h);
        for(const t of m.cells)if(t.road||t.plaza||t.building?.id)tile(t.x,t.y,44,22,'#574932');
        for(const t of m.cells)if(t.road||t.plaza||t.building?.id)tile(t.x,t.y,43,21.5,t.plaza?square:road);
        // Kružba kolem kašny a dvě řady obroubených kamenů.
        const well=m.byId.kasna;
        for(let k=0;k<94;k++){
            const a=k*.067,b=a+.059;
            for(const rad of [98,132]){
                line(g,k%2?'#4a4234':'#82765d',6,well.x+Math.cos(a)*rad,well.y+Math.sin(a)*rad*.5,well.x+Math.cos(b)*rad,well.y+Math.sin(b)*rad*.5);
            }
        }
        for(const t of m.cells){
            for(let k=0;k<18;k++){
                const x=t.x+(r()-.5)*68,y=t.y+(r()-.5)*30;
                if(!t.road&&!t.plaza&&r()<.23){
                    const h=3+r()*8;
                    for(let n=-1;n<=1;n++)line(g,n===0?'#88775a':'#665840',1,x,y,x+n*3,y-r()*h);
                }else oval(g,x,y,.5+r()*2,.45+r()*.65,k%3?'#3f2a1580':'#e7cc8988');
            }
            if(t.building){
                oval(g,t.x+6,t.y+1,51,21,'#2217084a');
                oval(g,t.x,t.y+1,39,14,'#170d0852');
            }
        }
        for(const t of m.cells){
            if((t.road||t.plaza)&&r()<.32)stains(g,r,t.x,t.y,.39+r()*.7,r()<.18);
            if(t.building&&r()<.44)stains(g,r,t.x-23,t.y+15,.9,false);
        }
        PPPatina.city(g,well);
        // Litava teče podél osy i, mosty na Nádražní a Sokolovské ji kříží. Šířka odpovídá polím.
        const half=step*1.5;
        g.save();plane(g,flow.x,flow.y);
        g.fillStyle='#333c39';g.fillRect(-2600,-half,5200,2*half);
        for(let k=0;k<7600;k++){
            g.fillStyle=['#a2b99833','#1d34344a','#897d6835','#b1d6cb29'][k%4];
            g.fillRect(r()*3400-1700,half*(2*r()-1),2+r()*46,.6+r()*2.4);
        }
        const deep=g.createLinearGradient(0,-half,0,half);
        for(const [t,col] of [[0,'#090d0ce6'],[.1,'#172019b3'],[.3,'#16343380'],[.68,'#54777361'],[.9,'#202c2470'],[1,'#10100cc9']])
            deep.addColorStop(t,col);
        g.fillStyle=deep;g.fillRect(-2600,-half,5200,2*half);
        // Naplaveniny, mastné skvrny a trosky v řečišti.
        for(let k=0;k<46;k++){
            const x=r()*2700-1350,y=(r()*2-1)*(half-20),w=9+r()*38;
            oval(g,x,y,w,w*.45,k%3?'#3f3a2a8c':'#6d6a3f42');
            for(let q=0;q<7;q++)oval(g,x+(r()-.5)*w*1.7,y+(r()-.5)*w*.8,1+r()*5,1+r()*3,q%2?'#8a7f69':'#2a2620');
        }
        g.restore();
        for(const s of [-1,1])for(let u=-1650;u<1650;u+=15){
            const [x,y]=onPlane(flow,u,s*(half+3+r()*7));
            oval(g,x,y,12,7,'#272320');oval(g,x,y-3,10,5.5,s<0?'#595445':'#5d5547');
            if(r()<.5)for(let k=0;k<8;k++)line(g,k%2?'#5c593c':'#867458',1.7,x+k,y,x+k+r()*9-4,y-8-r()*14);
        }
        // Pod každým mostem si ponecháme původní hladinu i oba břehy.
        m.bridges=[];
        const spans=[...new Set(m.cells.filter(t=>t.bridge).map(t=>t.i))].filter((i,k,all)=>all[k-1]!==i-1);
        for(const first of spans){
            const tiles=m.cells.filter(t=>t.bridge&&t.i>=first&&t.i<first+3);
            const at=project(first+1,river),water=buffer(380,260);
            water.drawImage(g.canvas,1760+at.x-190,140+at.y-130,380,260,0,0,380,260);
            const bridge={...at,tiles,art:'bridge',name:'Most přes Litavu'};
            // Zřícený most odkryje jen svůj půdorys, okolní ulice zůstanou.
            bridge.sink=c=>{
                c.save();c.beginPath();
                for(const [u,v] of [[-97,-112],[97,-112],[97,112],[-97,112]])c.lineTo(...onPlane(at,u,v));
                c.closePath();c.clip();c.drawImage(water.canvas,at.x-190,at.y-130);c.restore();
            };
            for(const t of tiles)t.span=bridge;
            m.bridges.push(bridge);
            span(g,r,at);
        }
        g.save();g.beginPath();g.rect(-1760,-140,3520,1900);
        g.moveTo(0,-18);g.lineTo(1632,798);g.lineTo(0,1614);g.lineTo(-1632,798);g.closePath();
        g.fillStyle='#16140fa8';g.fill('evenodd');g.restore();
        m.outside=[];
        for(let i=-3;i<N+4;i++)for(let j=-3;j<N+4;j++){
            if(i>=0&&j>=0&&i<N&&j<N||Math.abs(j-river)<=2||r()<.23)continue;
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
            fill(side<0?'#695849':'#9b8769',0,-110,len,110);
            for(let k=0;k<700;k++)fill(k%2?'#6547301f':'#ffe6b320',rand()*len,rand()*108-109,rand()*6,rand()*4);
            scar(g,rand,len,110);
            for(const z of [-108,-79,-44,-6]){
                fill('#55402d',-1,z,len+2,5);fill('#827562',-1,z-1,len+2,4);fill('#a18d6a',-2,z-2,len+4,1.5);
            }
            for(let j=0;j<count;j++){
                const w=len/count,cx=j*w+w/2;
                for(let l=0;l<3;l++){
                    const y=-6-l*34,w2=l?6.5:w*.41;
                    g.save();g.translate(cx,y);
                    fill('#7e5638',-w2-2,-24,w2*2+4,24);
                    g.fillStyle=l?'#574338':'#38271e';
                    g.beginPath();g.arc(0,-24,w2,Math.PI,0);g.lineTo(w2,0);g.lineTo(-w2,0);g.fill();
                    g.strokeStyle='#978967';g.lineWidth=1.5;g.stroke();
                    if(l){
                        fill(rand()>.79?'#ae7440':'#2c2d2b',-4,-23,8,19);
                        fill('#291d16',-1,-25,2,24);fill('#412721',-6,-17,12,2);
                        fill('#b19972',-9,-3,18,3);
                        if(rand()<.5){
                            line(g,'#301e16',4,-9,-18,8,-8);line(g,'#7f5a3c',2,-9,-19,8,-9);
                            line(g,'#31221a',3,-8,-7,7,-23);
                        }
                    }else{
                        fill('#1e1612',-w2,-20,2*w2,20);fill('#513824',-w2+4,-13,2*w2-5,13);
                        fill('#968566',-w2-3,-22,3,23);fill('#a3926e',-w2-4,-24,7,3);
                    }
                    g.restore();
                }
            }
            poly(g,'#321e18',-5,-110,19,-148,len+2,-148,len+6,-110);
            for(let y=-145;y<-111;y+=3){
                const x0=(-y-110)*.57-3;
                line(g,side<0?'#4d3025':'#764430',2.4,x0,y,len+3,y);
                for(let i=x0;i<len+2;i+=5)line(g,rand()<.5?'#dc8b5757':'#3c1b15a0',1,i,y,i+1,y+2);
            }
            line(g,'#81523c',2,18,-148,len+5,-148);
            if(side<0||x===0)opening(g,rand,49+rand()*75,-128,.49+rand()*.57);
            if(x===-160)opening(g,rand,38,-109,.67);
            for(let k=0;k<4;k++){
                const v=32+rand()*107;
                line(g,'#211613',2,v,-111,v-3,-82,v+3,-73,v-4,-67);
            }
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
                g.fillStyle=s===1?'#6c5846':'#a89270';g.fillRect(0,top,33,-top);
                scar(g,rand,33,-top);
                for(let k=0;k<22;k++)line(g,'#69513755',1,0,-6*k,9,-6*k);
                for(let q=top+17;q<-7;q+=31){
                    g.fillStyle='#775032';g.fillRect(10,q,13,20);
                    g.fillStyle='#382a22';g.fillRect(12,q,9,18);
                    line(g,'#866343',1,16,q,16,q+16);line(g,'#b6874a',1,12,q+6,21,q+6);
                    line(g,'#af9d7c',2,8,q+19,25,q+19);
                }
                line(g,'#443526',4,-1,top+4,35,top+4);
                line(g,'#988467',3,-1,top+2,35,top+2);
                if(x===-160){
                    poly(g,'#38241b',0,top,0,top-29,9,top-24,12,top-34,18,top-12,31,top-9,36,top);
                    for(let j=0;j<4;j++)line(g,'#2e241d',2,6+j*7,top-6,9+j*5,top-29-rand()*19);
                    g.restore();continue;
                }
                poly(g,s===1?'#592b1d':'#7b442e',-3,top,0,top-59,36,top);
                for(let k=0;k<16;k++)line(g,'#3f2019a6',1,0,top-3*k,34-1.7*k,top-3*k);
                g.restore();
            }
            if(x===-160){
                line(g,'#201711',3,-15,top-14,18,top-47);g.restore();continue;
            }
            line(g,'#362318',2,0,top-55,7,top-82);
            poly(g,'#622a21',7,top-82,25,top-76,14,top-77,23,top-68,13,top-71,16,top-67,4,top-69);
            oval(g,0,top-61,3,3,'#98784b');
            if(!x){
                oval(g,0,-112,19,19,'#705335');oval(g,0,-112,16,16,'#b2a079');
                for(let k=0;k<12;k++)oval(g,13*Math.cos(k*.524),-112+13*Math.sin(k*.524),1.2,1.4,'#342519');
                line(g,'#241e1a',2,-4,-123,0,-112,8,-110);
                line(g,'#42362a',1,11,-123,6,-114,10,-109,6,-99);
                oval(g,0,-32,17,17,'#483022');g.fillStyle='#483022';g.fillRect(-17,-32,34,32);
                for(let k=-13;k<=13;k+=4)line(g,'#180f0d',2,k,-39,k,-2);
                line(g,'#c08c4b',2,-16,-24,16,-24);
            }
            g.restore();
        }
        for(let j=0;j<163;j++){
            const x=rand()*338-169,y=67-Math.abs(x)*.42+rand()*14;
            if(Math.abs(x)<24)continue;
            oval(g,x,y,6,3,'#211a15');oval(g,x,y-2,4,2,rand()<.4?'#714030':'#76604b');
        }
        texture(g,rand,42);return g.canvas;
    }
    // Vymleté spáry, kapsy popela a drobné střepy na povrchu bez nové kolize.
    function stains(g,r,x,y,size,wet=false){
        g.save();g.translate(x,y);g.scale(size,size*.53);
        const grad=g.createRadialGradient(0,0,3,0,0,62);
        grad.addColorStop(0,wet?'#20231ed9':'#19130fde');grad.addColorStop(.59,'#251d15a1');grad.addColorStop(1,'#36291c00');
        oval(g,0,0,63,63,grad);
        for(let i=0;i<64;i++){
            const t=r()*6.29,d=Math.sqrt(r())*56,a=d*Math.cos(t),b=d*Math.sin(t);
            const w=1+r()*6;
            oval(g,a,b,w,w*.46,i%2?'#1917147d':'#7155374f');
            if(i%5===0){
                poly(g,i%2?'#4d392f':'#847363',a,b,a-w,b-3,a+2,b-w,a+w,b);
                line(g,'#d7c09a88',1,a-w,b-3,a+1,b-w);
            }
            if(wet&&d<30)line(g,'#a2ad9a77',.6,a,b,a+w,b);
        }
        let a=0,b=0;
        for(let k=0;k<14;k++){
            const x1=a+14*r()-1,y1=b+(r()-.47)*21;
            line(g,'#b295765c',2,a+1,b,x1+1,y1);
            line(g,'#1d1914b4',2,a,b,x1,y1);
            if(k%3===0)line(g,'#13100da0',1,a,b,a-11,b+9,a-8,b+24,a-15,b+36);
            a=x1;b=y1;
        }
        g.restore();
    }
    function scar(g,r,wide,height){
        g.save();g.beginPath();g.rect(0,-height,wide,height);g.clip();
        for(let j=0;j<wide*.18;j++){
            const x=r()*wide,y=-r()*height,w=6+r()*14,h=6+r()*23;
            g.save();g.beginPath();
            for(let k=0;k<19;k++){
                const v=k/19*6.283;
                g.lineTo(x+Math.cos(v)*w*(.44+r()),y+Math.sin(v)*h*(.57+r()*.62));
            }
            g.closePath();g.fillStyle='#23171391';g.fill();g.clip();
            for(let n=-7;n<7;n++)for(let q=-4;q<4;q++){
                const a=x+q*9+n%2*4.5,b=y+n*4.4;
                g.fillStyle=r()<.5?'#633e2f':'#53382b';g.fillRect(a,b,8.5,3.8);
                line(g,'#f9d5a94d',.56,a,b,a+8,b);
            }
            g.restore();
        }
        for(let j=0;j<wide*.068;j++){
            let x=r()*wide,y=-height+r()*51;
            for(let k=0;k<17;k++){
                const a=x+r()*13-7,b=y+r()*8;
                line(g,'#130f0ae3',1.64,x,y,a,b);
                if(k%4===0)line(g,'#160d0ab4',.82,x,y,x-9,y+6,x-5,y+13,x-17,y+18);
                x=a;y=b;
            }
        }
        for(let j=0;j<wide*.67;j++){
            const x=r()*wide,h=8+48*r();
            const c=g.createLinearGradient(0,-height,0,-height+h);
            c.addColorStop(0,'#1c1714a6');c.addColorStop(1,'#1c171400');
            g.fillStyle=c;g.fillRect(x,-height,r()*6,h);
        }
        g.restore();
    }
    function opening(g,r,x,y,size){
        g.save();g.translate(x,y);g.scale(size,size*.63);g.rotate(r()*.8-.4);
        const edge=[];
        for(let t=0;t<6.28;t+=.27){
            const d=19+13*r();edge.push(d*Math.cos(t),d*Math.sin(t));
        }
        poly(g,'#181310',...edge);
        for(let i=-16;i<22;i+=11){
            line(g,'#17100b',6,i,-24,i-6,23);
            line(g,'#654531',3,i,-24,i-6,23);line(g,'#998166',1,i,-24,i-6,23);
        }
        line(g,'#885738',5,-24,14,18,3);line(g,'#33201c',3,-20,-12,21,15);
        g.restore();
    }
    // Betonový silniční most: propadlá deska, výztuž, prkna přes díry a zbytky zábradlí.
    function span(g,r,at){
        const w=90,l=108,edge=(u,v,h=0)=>{const [x,y]=onPlane(at,u,v);return [x,y-h];};
        poly(g,'#0b0d0bb0',...edge(w,-l),...edge(w+34,-l+8),...edge(w+34,l),...edge(w,l));
        poly(g,'#3b372f',...edge(w,-l),...edge(w,l),...edge(w,l,-17),...edge(w,-l,-17));
        line(g,'#85806f',2,...edge(w,-l),...edge(w,l));
        for(let k=0;k<11;k++){const v=(r()*2-1)*l;line(g,'#1a1612b8',2+r()*4,...edge(w,v),...edge(w,v,-6-r()*11));}
        g.save();plane(g,at.x,at.y);
        g.fillStyle='#57534a';g.fillRect(-w,-l,2*w,2*l);
        for(let k=0;k<900;k++){g.fillStyle=k%3?'#2824204a':'#a39c8838';g.fillRect(r()*2*w-w,r()*2*l-l,1+r()*9,1+r()*5);}
        for(const s of [-1,1]){
            g.fillStyle='#77725f';g.fillRect(s<0?-w:w-17,-l,17,2*l);
            line(g,'#26221d',3,s*(w-18),-l,s*(w-18),l);
            for(let v=-l;v<l;v+=27)line(g,'#2a2620a0',1.5,s*w,v,s*(w-17),v);
        }
        for(let v=-l+8;v<l;v+=40)if(r()<.75){g.fillStyle='#b9b09075';g.fillRect(-2.5,v,5,22);}
        for(let k=0;k<17;k++){
            let x=(r()*2-1)*w*.8,y=(r()*2-1)*l;
            for(let q=0;q<7;q++){const a=x+(r()-.5)*24,b=y+(r()-.5)*24;line(g,'#14110ed0',1+r()*1.6,x,y,a,b);x=a;y=b;}
        }
        // Díry až na hladinu, trčící dráty a provizorní prkna.
        for(const [x,y,s] of [[-47,-38,31],[38,50,35],[52,-66,20]]){
            const rim=n=>Array.from({length:15},(_,k)=>{const d=s*n*(.72+.4*Math.abs(Math.sin(k*2.3+s)));return [x+Math.cos(k*.419)*d,y+Math.sin(k*.419)*d];}).flat();
            poly(g,'#8b8473',...rim(1.13));poly(g,'#1b2624',...rim(1));
            for(let k=-2;k<=2;k++){line(g,'#6b412b',2,x-s*.95,y+k*s*.33,x+s*(.1+r()*.7),y+k*s*.33);line(g,'#6b412b',2,x+k*s*.33,y-s*.9,x+k*s*.33,y+s*(r()*.7-.1));}
        }
        for(const [x,y,a] of [[36,50,.2],[-44,-36,-.13]])for(let k=0;k<4;k++){
            g.save();g.translate(x+k*3,y-26+k*15);g.rotate(a+(r()-.5)*.14);
            g.fillStyle='#17120cb0';g.fillRect(-47,2,95,13);g.fillStyle='hsl(28 22% '+(25+r()*13)+'%)';g.fillRect(-48,0,95,12);
            line(g,'#d6bd9166',1,-47,1,46,1);oval(g,-42,6,2,2,'#241c14');oval(g,41,6,2,2,'#241c14');g.restore();
        }
        g.restore();
        for(const s of [-1,1]){
            const posts=[];
            for(let v=-l;v<=l;v+=27){
                const lost=r()<.2,lean=(r()-.5)*(r()<.3?22:4),a=edge(s*(w-4),v),b=[a[0]+lean,a[1]-(lost?6:25)];
                line(g,'#1d1712',6,...a,...b);line(g,'#7d5a40',3,...a,...b);posts.push(lost?null:b);
            }
            posts.forEach((b,k)=>{
                const a=posts[k-1];if(!a||!b||r()<.12)return;
                for(const h of [0,11]){line(g,'#1f1813',4,a[0],a[1]+h,b[0],b[1]+h);line(g,h?'#6d4d38':'#97714d',1.8,a[0],a[1]+h,b[0],b[1]+h);}
            });
        }
    }
    // Každé světlo se kreslí jednou. Intenzitu určuje jen místní čas.
    function evening(){
        const h=(state.time?.hours??12)+(state.time?.mins||0)/60;
        const u=Math.min(1,Math.max(0,(h-18)/2,(7-h)/2));
        return u*u*(3-2*u);
    }
    function cables(g,m,lit){
        const home=m.byId.zamek;
        if(home.gone)return;
        m.wires??=[-1,1].map(side=>m.props.filter(p=>p.art==='lampa'&&(p.x-home.x)*side>40)
            .sort((a,b)=>Math.hypot(a.x-home.x,a.y-home.y)-Math.hypot(b.x-home.x,b.y-home.y))[0]);
        m.wires.forEach((pole,n)=>{
            const side=n?1:-1;
            for(let j=0;j<2;j++){
                if(!pole||pole.gone)continue;
                const x0=home.x+36*side,y0=home.y-40,y1=pole.y-pole.size*unit;
                let px=x0,py=y0;
                for(let k=1;k<=25;k++){
                    const u=k/25,x=x0+u*(pole.x-x0),y=y0+u*(y1-y0)+Math.sin(Math.PI*u)*(24+j*8);
                    line(g,j?'#251d18':'#14130fe8',j?1.13:2.1,px,py,x,y);
                    if(j===0&&k%7===1){
                        const sway=side*.45;
                        line(g,'#171412',1.2,x,y,x+sway,y+8);oval(g,x+sway,y+9,3,4,'#312719');
                        if(lit&&k===15){
                            g.save();g.globalAlpha=lit;
                            oval(g,x+sway,y+11,1.9,3,'#ffe5ae');light(g,x+sway,y+9,15,'#ffa7338f');g.restore();
                        }
                    }
                    px=x;py=y;
                }
            }
        });
    }
    function lamp(g,x,y,h,lit){
        g.save();g.translate(x,y);g.transform(1,0,Math.sin(x+y)*.091,1,0,0);
        if(lit){
            g.save();g.globalAlpha*=lit;g.translate(19,0);g.scale(1,.46);
            light(g,0,0,84,'#ffb23b54');g.restore();
        }
        oval(g,0,0,9,4,'#27211b');
        line(g,'#1d1915',7,0,0,0,-h);line(g,'#82715d',1.7,-2,-1,-2,-h);
        for(let k=0;k<4;k++)line(g,'#64442f',3.3,-4,-12-k*5,4,-11-k*5);
        line(g,'#201e1a',4,-9,-h+6,21,-h,21,-h+7);
        poly(g,'#332820',11,-h+11,17,-h+4,25,-h+3,31,-h+11);
        oval(g,21,12-h,9,2,'#443424');
        oval(g,21,14-h,3,4,'#877c67');
        line(g,'#24221f',1.5,-8,6-h,1,23-h,-10,42-h,-4,52-h);
        if(lit){
            g.globalAlpha*=lit;
            light(g,21,13-h,57,'#ffaf448c');
            oval(g,21,12-h,9,2,'#e4be75');oval(g,21,14-h,3,4,'#ffe9b6');
        }
        g.restore();
    }
    function fountain(g,x,y,now){
        g.save();g.translate(x,y);
        for(let k=0;k<5;k++)oval(g,0,2-3*k,47-k*1.1,21-k*.46,['#271f1a','#51483d','#312b26','#8c7c61','#4a443b'][k]);
        oval(g,0,-10,37,15,'#3b4540');
        for(let k=0;k<35;k++){
            const a=k*.18,u=Math.cos(a),v=Math.sin(a);
            if(k!==7&&k!==6){
                line(g,'#342b22',9,u*42,-9+v*18,u*42,-14+v*18);
                line(g,k%3?'#847863':'#635444',7,u*42,-11+v*18,u*42,-15+v*18);
                line(g,'#c7af84',1,u*45,-18+v*18,u*39,-18+v*18);
            }
            const q=now*.002+17*k;
            line(g,'#dbdabc5c',.85,u*27,-10+10*Math.sin(q),u*27+6,-10+10*Math.sin(q));
        }
        for(let z=0;z<2;z++){
            const Y=-12-z*24,w=27-z*11;
            oval(g,0,Y,13,6,'#312719');
            line(g,'#4a3e30',14-z*3,0,Y,0,Y-21);line(g,'#a18c6b',3,-3,Y,-3,Y-19);
            oval(g,0,Y-17,w,9,'#38322a');oval(g,0,Y-21,w+2,8,'#968268');oval(g,0,Y-22,w-3,6,'#44483c');
            for(let k=0;k<11;k++){
                const t=(now*.0015+k*.37)%1;
                oval(g,Math.sin(k*7)*(w+4*t),Y-21+Math.cos(k*7)*4+21*t*t,1,1.8,'#c1dcd590');
            }
        }
        line(g,'#251c13',6,0,-57,0,-74,9,-75,9,-68);
        line(g,'#877358',1,-2,-57,-2,-76,11,-77,11,-71);
        line(g,'#d5e0cb9a',1.8,9,-69,10,-55);
        line(g,'#1d1714',2,-19,-39,-12,-30,-16,-27);
        for(let i=0;i<11;i++)oval(g,9+Math.cos(3*i)*13,10+Math.sin(7*i)*6,3+i%3,2,i%2?'#6a5a46':'#393226');
        g.restore();
    }

    function init(m){
        const {load}=PPLes.art;
        m.desaturated=new Map();
        for(const a of ['les-tvare','les-ruiny','les-trosky','les-obcane','les-objekty','les-ohen'])load(a);
        if(!fieldArt.eco()){
            window.PPPodlozi?.prepare();window.PPKulisy?.load('haj');
        }
        m.ground=ground(m);m.castle=castle(m.rand);
        // Rezavé výstrahy, elektrické sloupy a ohniště jsou orientační body.
        // Stejný typ znovu až po dostatečném odstupu od posledního.
        const placed=[];
        for(const p of [...m.props,...m.outside]){
            if(typeof p.art!=='number')continue;
            const variant=Math.floor(m.rand()*14);
            const repeats=variant<4&&placed.some(q=>q.variant===variant&&Math.hypot(p.x-q.x,(p.y-q.y)*1.6)<(variant===2?525:312));
            p.variant=repeats?7:variant;
            if(p.variant<4)placed.push(p);
        }
        refreshPlan(m);
    }
    function refreshPlan(m){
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
        if(!fieldArt.eco()){
            g.save();g.beginPath();g.moveTo(340,16);g.lineTo(668,180);
            g.lineTo(340,345);g.lineTo(12,180);g.closePath();g.clip();
            g.globalAlpha=.68;g.drawImage(m.ground,-12,-8,704,380);g.restore();
            for(const p of m.sites){
                const x=340+p.x*.2,y=20+p.y*.2;
                if(p.art==='zamek'){
                    const im=window.PPTrosky?.get('zamek');
                    if(im)g.drawImage(im,x-38,y-52,76,81);
                    else window.PPKulisy?.landmark(g,0,x,y+16,70,50);
                }
                else if(p.art==='kasna')window.PPKulisy?.landmark(g,1,x,y+3,23,23);
                else poly(g,'#553c26',x-11,y,x,y-9,x+11,y,x,y+7);
            }
        }
        for(const p of m.props)if(p.gone)for(const t of p.tiles){
            const x=340+t.x*.2,y=20+t.y*.2;
            poly(g,'#563527',x-8,y,x,y-4,x+8,y,x,y+4);
        }
        const dot=(o,r,col)=>{
            const x=340+o.x*.2,y=20+o.y*.2;
            oval(g,x,y,r+2,r+2,'#19140f');oval(g,x,y,r,r,col);
        };
        for(const p of m.sites)dot(p,5,'#ffc471');
        for(const p of m.people)dot(p,4,'#80e1d5');
        for(const p of m.guests||[])dot(p,6,'#68bbff');
        dot(m.hero,8,'#caff56');
        g.font='24px "PA Oswald", sans-serif';g.lineWidth=5;g.strokeStyle='#21160f';g.fillStyle='#ffe1a3';
        for(const [text,x,y] of [['Kalvárie',336,36],['Legionářská',500,155],['Náměstí Svobody',412,122],['Zámek',300,208],['Nádražní',384,262],['Litava',130,250]]){
            g.strokeText(text,x,y);g.fillText(text,x,y);
        }
    }
    function draw(m,now){
        const {g,camera:cam,hero,people,z,w,h,dpr}=m,{load,player}=PPLes.art;
        const left=cam.x-w/2/z,top=cam.y-h/2/z;
        const inView=(p,d=150)=>p.x>left-d&&p.x<left+w/z+d&&p.y>top-100&&p.y<top+h/z+260;
        const lit=evening();
        const blend=1-Math.exp(-Math.max(0,now-(m.lastDraw??now-800))/105);
        m.lastDraw=now;
        // Stejný převod kolem paty objektu pro grafiku, stíny i dotykové cíle.
        function anchor(x,y){
            g.save();g.translate(x*(1-unit),y*(1-unit));g.scale(unit,unit);
        }
        const targets=m.targets=[];
        function box(p,width,height){
            const x=(p.x-left)*z,y=(p.y-top)*z;
            targets.push({p,x,y:y-height*unit*z*.45,w:width*unit*z,h:height*unit*z});
        }
        g.setTransform(dpr*z,0,0,dpr*z,-left*dpr*z,-top*dpr*z);
        g.fillStyle='#18160e';g.fillRect(left-1,top-1,w/z+2,h/z+2);
        window.PPPodlozi?.town(m);
        window.PPTrosky?.litter(m);
        const sx=Math.max(0,Math.floor(left+1759)),sy=Math.max(0,Math.floor(top+139));
        const sw=Math.min(m.ground.width,Math.ceil(left+w/z+1761))-sx;
        const sh=Math.min(m.ground.height,Math.ceil(top+h/z+141))-sy;
        if(sw>0&&sh>0)g.drawImage(m.ground,sx,sy,sw,sh,sx-1760,sy-140,sw,sh);
        for(let k=0;k<80;k++){
            const u=(k*123+now*.026)%2310-1155,v=k*31%150-75,[x,y]=onPlane(flow,u,v);
            if(x<left-20||x>left+w/z+20||y<top-20||y>top+h/z+20||m.bridges.some(b=>!b.gone&&Math.abs((b.x-flow.x)/.70711-u)<116))continue;
            const n=9+Math.sin(k+now*.004)*7;line(g,'#ecfac140',1,x,y,x+n,y+n*.5);
        }
        PPObloha.ground(g,{left,top,w,h,z},'obec',now);
        PPUlice.ground(m,now,inView);
        window.PPPodlozi?.light(g,{left,top,w,h,z},'obec',state.time?.hours??12,PPTeren.wet());
        const field={left,top,w,h,z};
        const lights=[];
        for(const p of m.props){
            if(p.gone||!inView(p,250))continue;
            const size=p.size*unit;
            if(p.art==='lampa')lights.push([p.x+unit*(21+Math.sin(p.x+p.y)*.091*(13-p.size)),p.y,92,false,size-13*unit,true]);
            else if(p.art==='firepit')lights.push([p.x,p.y,size*.82,true,size*.26]);
            else if(['tavern','infirmary','market','workshop','barracks','medbay','nadrazi'].includes(p.art)){
                lights.push([p.x+size*.22,p.y-size*.071,size*.56,false,size*.234]);
            }
        }
        const env=window.PPLitava?.ground(g,field,now,'obec',hero,lights,{dark:lit,wet:PPTeren.wet(),dir:hero.dir});
        const items=[...m.outside,...m.props,hero,...people,...(m.guests||[])].filter(o=>!o.gone&&inView(o,o.art==='zamek'?260:o.tiles?.length>1?200:148));
        items.sort((a,b)=>a.y-b.y);
        const labels=[];
        for(const p of items){
            const {art,y,size}=p,x=p.x+(p.shift||0);
            anchor(x,y);
            if(art!==undefined){
                const small=typeof art==='number'||['deska','lampa','kasna'].includes(art);
                const W=small?(size<2?60:size):size;
                if(window.PPTrosky?.which(p)){
                    // Stín je součástí obrazu domu.
                }else if(!small&&p.tiles?.length>1){
                    // Stín kopíruje parcelu. U krátkých stánků nesmí zůstat za patou černý ovál.
                    const base=y+W*.035,dx=W*(.08+.11*(1-lit));
                    g.save();g.globalAlpha=.44;
                    for(let k=0;k<4;k++){
                        const u=dx*k*.33,hw=W*(.47+k*.012),hh=hw*.5;
                        poly(g,'#070d187a',x+u-hw,base-hh,x+u,base-2*hh,x+u+hw,base-hh,x+u,base);
                    }
                    g.restore();
                }else if(art!=='lampa')oval(g,x+W*.05,y,W*.36,W*.106,'#170f0866');
            }else{
                const scale=PPTvorove.townScale[p.id]||1;
                g.translate(x,y);g.scale(scale,scale);PPPatina.shadow(g,0,0,66);
            }
            g.restore();
        }
        if(m.end&&m.stepPing&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            const k=Math.max(0,(now-m.stepPing)/430);
            if(k<1){
                g.save();g.globalAlpha=1-k*k;g.strokeStyle='#ffdc8a';g.lineWidth=2;
                g.beginPath();g.ellipse(m.end.x,m.end.y,12+22*k,6+10*k,0,0,Math.PI*2);g.stroke();g.restore();
            }
        }
        const ruins=load('les-ruiny'),scrap=load('les-trosky');
        const atlas=load('les-objekty'),citizens=load('les-obcane'),fire=load('les-ohen'),fx=window.PPPopel;
        function person(p){
            const x=p.x+(p.shift||0),y=p.y;
            const you=p===hero,scale=PPTvorove.townScale[p.id]||1,human=PPTeren.person*scale;
            anchor(x,y);
            if(you||p.guest||p===m.target){
                g.strokeStyle=you?'#ccff67':p.guest?'#65beff':'#5fffee';g.lineWidth=2;
                g.beginPath();g.ellipse(x,y,20,9,0,0,Math.PI*2);g.stroke();
            }
            if(you){
                const aiming=!!m.shot;
                player(g,x,y,PPTeren.person,p.dir,aiming?17:p.frame||PPTvorove.idle(now,3),p,
                    {walk:p.frame&&m.mode!=='aim'?p.stride:null,aiming},now);
            }
            else{
                g.save();g.translate(x,y);
                const drawn=PPTvorove.citizen(g,p,now,p===m.target);
                g.restore();
                if(!drawn&&citizens){
                    const flip=p.dir>4,row=p.style*5+(flip?8-p.dir:p.dir);
                    g.save();g.translate(x,y);g.scale(flip?-scale:scale,scale);
                    g.drawImage(citizens,p.frame*100,row*120,100,120,-32,-68,64,76.8);g.restore();
                }else if(!drawn)player(g,x,y,human,p.dir,p.frame);
                if(!p.escape){
                    labels.push({p,height:human+10,person:true});
                    if(!p.guest)box(p,48,human+10);
                }
            }
            g.restore();
        }
        // Postava hráče i oslovený člověk zůstávají čitelní pod stromy.
        const caller=m.call?.until>now&&!state.settings?.disableExploreSpeech?m.call.p:null;
        const foreground=items.filter(o=>o===hero||o.guest||(o===m.target||o===caller||m.mode==='aim'||m.person===o)&&o.route);
        const hidden=new Set();
        for(const p of items){
            const {art,x,y,size:s}=p;
            if(art===undefined){
                if(!foreground.includes(p))person(p);
                continue;
            }
            const big=typeof art==='string'&&s>100;
            const ruin=window.PPTrosky?.which(p),tall=ruin?PPTrosky.height(p):0;
            const covers=a=>y+(art==='zamek'?32*unit:0)>a.y&&y-a.y<unit*(ruin?tall*.86:big?s*.6:art<=4?s*168:0)&&Math.abs(x-a.x)<unit*(ruin?PPTrosky.width(p)*.47:big?s*.44:44);
            const fade=foreground.some(covers);
            if(big&&!fade){
                for(const q of people)if(covers(q))hidden.add(q);
                for(const q of m.guests||[])if(covers(q))hidden.add(q);
            }
            anchor(x,y);
            const opacity=fade?.34:1;
            p.opacity=(p.opacity??1)+(opacity-(p.opacity??1))*blend;
            if(Math.abs(opacity-p.opacity)<.002)p.opacity=opacity;
            g.globalAlpha=p.opacity;
            let height=s*.75;
            if(ruin&&PPTrosky.draw(g,p,x,y,lit)){
                height=tall;
                if(fire&&['tovarna','spaleny'].includes(ruin))fx.smoke(g,fire,x-(ruin==='tovarna'?4:12),y-tall*(ruin==='tovarna'?.93:.5),ruin==='tovarna'?.62:.36,now/1000+Math.abs(x)*.01,true);
                if(fire&&ruin==='hospoda')fx.smoke(g,fire,x-4,y-tall*.92,.3,now/1000+3,true);
            }else if(typeof art==='number'){
                const variant=p.variant;
                const shape=art===0&&variant%3?2:art;
                if(art===7&&!(variant<4)&&load('les-vozidla')){
                    const car={x,y,cell:{x:p.i|0,y:p.j|0},i:7,flip:!!(p.i&1)};
                    PPTeren.contact(g,car,PPTeren.vehicle(car));
                    PPTeren.car(g,car,load('les-vozidla'));
                }else if(scrap&&variant<4){
                    g.drawImage(scrap,variant*440,0,440,520,x-110*s,y-222*s,220*s,260*s);
                    if(variant===3&&fire&&x%5===0)fx.fire(g,fire,x,y-31*s,s*.79,now,y*.01);
                }else if(atlas&&!window.PPKulisy?.tree(g,art,x,y,s,'obec'))g.drawImage(atlas,shape%4*480,Math.floor(shape/4)*540,480,540,x-160*s,y-262*s,320*s,360*s);
            }else if(art==='zamek'){
                if(!window.PPKulisy?.landmark(g,0,x,y+76,418,333))g.drawImage(m.castle,x-210,y-240,420,320);
                height=155;
                if(fire)fx.smoke(g,fire,x-157,y-146,.78,now/1000+1);
            }else if(art==='kasna'){
                if(!window.PPKulisy?.landmark(g,1,x,y+27,123,122))fountain(g,x,y,now);
                else{
                    for(let i=0;i<7;i++){
                        const t=(now*.00078+i*.43)%1;
                        oval(g,x+Math.sin(i*1.8)*32,y-34+29*t,1,.65,'#d7f0fc9c');
                    }
                }
                height=95;
            }else if(art==='lampa'){
                lamp(g,x,y,s,lit);height=s;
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
                const unique={market:15,tavern:12,infirmary:9,workshop:10,medbay:11,nadrazi:13,storage:5,
                    kitchen:1,forge:5,barracks:p.id?8:(x%84?3:14)};
                const n=unique[art];
                const model=p.id==='hotel'?'hotel':art;
                if(window.PPLitavaModely?.shop(g,model,x,y,s,lit>=.5?1:PPTeren.wet()?-.9:0,window.PP_LANG==='en',PPTeren.wet(),now*.001)){
                    if(fire&&['hotel','tavern','infirmary'].includes(model))fx.smoke(g,fire,x-s*.043,y-s*(model==='hotel'?.83:.68),s*.0019,now/1000+Math.abs(x)*.008,true);
                }else if(ruins&&n!=null){
                    PPLes.art.ruin(g,ruins,n,x,y,Math.max(s,p.id?236:207));
                    if(fire&&[1,8,9,12].includes(n))fx.smoke(g,fire,x-s*.171,y-s*(n===8?.677:.512),s*.002,now/1000+Math.abs(x)*.008,true);
                }else{
                    const im=load(art==='nadrazi'?'university':art);
                    if(im&&!m.desaturated.has(art)){
                        const copy=buffer(370,370);
                        copy.filter='saturate(.31) brightness(.77) contrast(1.11)';
                        copy.drawImage(im,0,0,370,370);m.desaturated.set(art,copy.canvas);
                    }
                    if(im)g.drawImage(m.desaturated.get(art),x-s/2,y-s*.77,s,s);
                }
                if(fire&&fx){
                    if(art==='firepit')fx.fire(g,fire,x,y-s*.28,s*.004,now,1);
                    if(['foundry','forge','industrial_complex'].includes(art))fx.smoke(g,fire,x+s*.1,y-s*.55,s*.004,now/1000+Math.abs(x)*.01,true);
                }
                height=s*(n===15?.36:n===8||n===13?.61:n!=null?.47:.64);
            }
            if(lit&&!ruin&&['tavern','market','barracks','infirmary','kitchen','forge','firepit','nadrazi'].includes(art)){
                g.globalAlpha=p.opacity*lit;
                light(g,x-s*.08,y-s*.19,s*.36,'#ffac4052');
            }
            if(p.damage){g.globalAlpha=p.opacity;PPUlice.cracks(g,p,height);}
            g.restore();
            if(m.mode==='aim'&&p.tiles){
                if(ruin)box(p,PPTrosky.width(p)*.9,height);
                else if(typeof art==='number'){
                    const tree=p.variant===1||p.variant>=4&&art<5;
                    box(p,(tree?76:86)*s,(tree?166:75)*s);
                }else box(p,art==='lampa'?28:s*.78,height);
            }
            if(p.id){
                if(!fade&&m.mode!=='aim')box(p,s*.76,height);
                labels.push({p,height:height+10,person:false,fade});
            }
        }
        if(inView(m.byId.zamek,330))cables(g,m,lit);
        PPPatina.light(g,{left,top,w,h,z},'obec',now,hero,[]);
        fx?.air(g,{left,top,w,h,z},'obec',now);
        PPObloha.sky(g,{left,top,w,h,z},'obec',now,hero,hero.dir,null,[]);
        env?.air(lights);
        for(const p of m.fleeing){
            g.save();
            if(!p.path.length)g.globalAlpha=1-p.progress;
            person(p);g.restore();
        }
        for(const p of foreground)person(p);
        g.setTransform(dpr,0,0,dpr,0,0);
        PPDetail.vignette(g,0,0,w,h,'city');
        const used=[];
        const priority=o=>o.p===m.target?-10000:o.p===caller?-1000:o.p.guest?-800:(o.person?0:80)+Math.hypot(o.p.x-hero.x,o.p.y-hero.y);
        labels.sort((a,b)=>priority(a)-priority(b));
        g.font='500 13px "PA Oswald",sans-serif';g.textAlign='center';g.textBaseline='middle';
        for(const {p,height,person,fade} of labels){
            if(hidden.has(p)||fade&&p!==m.target||z*unit<.55&&person&&!p.guest&&p!==m.target&&p!==caller)continue;
            const x=(p.x+(p.shift||0)-left)*z;
            let y=(p.y-height*unit-top)*z-7;
            const speaking=caller===p;
            const text=speaking?m.call.text:p.guest&&p.waving?p.name+(window.PP_LANG==='en'?' · Hi!':' · Ahoj!'):p.name;
            const bw=g.measureText(text).width+14;
            const overlap=()=>used.some(a=>Math.abs(a.y-y)<25&&Math.abs(a.x-x)<(bw+a.w)/2+4);
            const overHero=()=>Math.abs(x-(hero.x-left)*z)<bw/2+17&&y>(hero.y-top-78*unit)*z&&y<(hero.y-top+13)*z;
            // Při příchodu na stejné pole přesuň modrou jmenovku nad obě postavy.
            if(p.guest){
                if(overHero())y=(hero.y-top-78*unit)*z-12;
                for(let row=0;row<2&&overlap();row++)y-=25;
            }
            if(y<12||y>h-12||x<bw/2+1||x>w-bw/2-1||overlap()||overHero())continue;
            used.push({x,y,w:bw});if(!p.guest)targets.push({p,x,y,w:bw+6,h:33,label:true});
            const col=speaking?'#13201a':person?'#99ecdd':'#ffda88';
            if(!speaking&&p!==m.target){
                g.save();g.lineWidth=3.3;g.lineJoin='round';g.strokeStyle='#100d0b';g.strokeText(text,x,y+.5);
                g.fillStyle=p.guest?'#8fd4ff':person?'#b9ebbd':'#ffe0a2';g.fillText(text,x,y+.5);g.restore();continue;
            }
            if(speaking)poly(g,'#ffeac5',x-6,y+9,x+5,y+9,x+1,y+18);
            g.beginPath();g.roundRect(x-bw/2,y-11,bw,22,4);
            g.fillStyle=speaking?'#ffeac5':person?'#08221fde':'#241709ed';g.fill();g.strokeStyle=col;g.lineWidth=1;g.stroke();
            g.fillStyle=col;g.fillText(text,x,y+.5);
        }
        PPUlice.overlay(m,now,left,top);
    }
    return {init,draw,drawPlan,refreshPlan,evening};
})();
