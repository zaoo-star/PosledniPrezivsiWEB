// Podklady se vyrobí při sestavení hry. Telefon vykresluje už jen jednotlivé snímky.
window.spaleniste=function(layer,{plate,rand,R,pick,poly,line,dot,glow,grain,stone}){
    const pi=Math.PI;
    if(layer==='trosky'){
        const g=plate(880,260,2);
        // Každý objekt má patu uprostřed, 222 bodů od horního okraje.
        function soot(){
            for(let j=0;j<110;j++){
                const x=R(-58,57),y=R(-14,14)+x*.18;
                dot(pick(['#141416ba','#14161775','#443b32ad','#292620c7']),x,y,R(1,8),R(.8,2.4),R(-.66,.57));
            }
        }
        for(let i=0;i<4;i++){
            g.save();g.translate(110+220*i,222);soot();
            if(i===0){
                // Zbytek zdi a výztuž
                for(let j=0;j<6;j++){
                    const x=R(-45,20);
                    line('#1e1815',2,x,0,x+2,-65,x+R(-15,16),R(-89,-65));
                }
                g.save();g.transform(1,.38,0,1,-56,-19);
                for(let y=0;y<12;y++)for(let x=0;x<7;x++){
                    if(y>[7,11,10,7,5,4,2][x]+R(-1,1))continue;
                    const u=x*15+(y&1)*6,v=-7*y;
                    const c=pick(['#503f37','#7a5442','#533730','#684d3e','#4c4542','#453630']);
                    poly('#716254',u,v,u,v-7,u+10,v-11,u+25,v-11,u+15,v,u,v);
                    poly('#332825',u+14,v,u+25,v-4,u+25,v-11,u+14,v-7);
                    g.fillStyle=c;g.fillRect(u,v-7,14.4,6.6);
                    line('#bc9073',.65,u,v-7,u+14,v-7);
                    for(let k=0;k<8;k++)dot('#211f2088',u+rand()*14,v-rand()*6,R(.25,1.3),.4);
                }
                g.restore();
                for(let k=0;k<16;k++){
                    const x=R(-55,52);stone(x,x*.34+R(-4,9),R(3,10));
                }
            }else if(i===1){
                // Nakloněný sloup se zbytky vedení
                g.rotate(-.128);
                for(const [x,c,w] of [[0,'#181619',10],[-2,'#645444',5],[-4,'#a18d6a',1.2],[1,'#3b3734',1.4]])line(c,w,x,0,x,-184);
                for(const y of [-144,-168]){
                    line('#201d1b',6,-40,y-12,44,y+12);
                    line('#887356',1.4,-40,y-15,44,y+9);
                    line('#261e1b',2,-32,y-9,1,y+13,34,y+10);
                    for(const k of [-33,-22,27,40]){
                        const v=y+k*.295;
                        line('#262522',3,k,v,k,v-12);
                        for(let t=0;t<3;t++){
                            dot('#242726',k,v-6-t*2.7,3.8,1.4);
                            dot('#bfbda5',k-1,v-7-t*2.7,2.2,.6);
                        }
                    }
                }
                for(const x of [-33,40,27]){
                    g.beginPath();g.moveTo(x,-179+x*.295);
                    g.bezierCurveTo(x*1.6,-112,x*.68,-129,x*1.4,R(-94,-21));
                    g.strokeStyle='#16171a';g.lineWidth=1.6;g.stroke();
                }
                for(let y=-41;y<-20;y+=8)line('#c39436',3,-5,y,4,y+3);
            }else if(i===2){
                // Roztržená výstražná cedule
                g.rotate(.22);
                for(const x of [-21,19]){
                    line('#201d19',5,x,0,x,-104);
                    line('#9a8974',1,x-1,0,x-1,-104);
                }
                g.transform(1,-.28,0,1,0,-12);
                g.fillStyle='#452e22';g.fillRect(-39,-85,74,45);
                g.fillStyle='#c39847';g.fillRect(-37,-83,70,41);
                for(let j=0;j<3;j++){
                    g.save();g.translate(-3,-63);g.rotate(j*2*pi/3);
                    g.beginPath();g.arc(0,0,17,-2.14,-1.03);g.lineTo(0,0);g.fillStyle='#231f1c';g.fill();g.restore();
                }
                dot('#c39847',-3,-63,5);dot('#221f1c',-3,-63,3.6);
                for(let j=0;j<380;j++){
                    const x=R(-37,33),y=R(-83,-42);
                    dot(pick(['#211b19b3','#74462f95','#b196715e']),x,y,R(.3,1.6),R(.3,1.4));
                }
                for(let j=0;j<6;j++)dot('#181511',R(-30,25),R(-77,-51),1.4);
            }else{
                // Hromada pneumatik a zkroucených plechů
                for(let j=0;j<7;j++){
                    const x=R(-48,48);
                    poly(pick(['#6e3c27','#9b6b46','#45372d']),x-7,0,x-10,R(-65,-22),x+6,-45,x+11,-4);
                }
                for(let k=0;k<5;k++){
                    const x=k<2?19:-13,y=k<2?-k*11-10:-8-(k-2)*13;
                    dot('#0e1010',x,y+3,23,11);
                    for(let t=0;t<18;t++)line('#323235',1,x-21+2.4*t,y,x-20+2.4*t,y+7);
                    dot('#373738',x,y-4,23,10);dot('#171719',x,y-5,21,9);
                    dot('#464240',x,y-6,13,6);dot('#0d0f0f',x,y-5,11,5);
                }
            }
            g.restore();
        }
        grain(22);
        return;
    }
    const g=plate(768,768);
    const noise=Float32Array.from({length:65536},rand);
    const at=(x,y)=>noise[(x&255)+256*(y&255)];
    function field(x,y){
        const i=Math.floor(x),j=Math.floor(y);
        let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
        return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
    }
    function cloud(x,y){
        return field(x,y)*.52+field(2*x,2*y)*.26+field(4*x,4*y)*.15+field(8*x,8*y)*.07;
    }
    // Dvě překrývající se turbulentní vrstvy s uzavřenou časovou smyčkou.
    const clamp=n=>Math.min(1,Math.max(0,n));
    for(let n=0;n<32;n++){
        const frame=g.createImageData(96,128),data=frame.data,k=n/32,m=(1-Math.cos(2*pi*k))*.5;
        const hot=(x,y)=>cloud(x,y+k*10)*(1-m)+cloud(x,y+((k+.5)%1)*10)*m;
        for(let i=0;i<data.length;i+=4){
            const y=1-Math.floor(i/384)/128,x=(i/4%96-48)/48;
            const a=y+.2*Math.abs(x),u=(x-.24*y+.51*(hot(x+29,6*y)-.5));
            const heat=hot(3.2*u+32,-5*y)+(1-a)*.53-Math.abs(u)*.53-y*.42;
            data[i]=255;data[i+1]=Math.min(247,45+(heat-.52)*420);data[i+2]=Math.max(9,(heat-.85)*570);
            data[i+3]=255*clamp((heat-.49)*7)*clamp(y*14)*clamp((1-y)*14)*clamp((.88-Math.abs(x))*8);
        }
        g.putImageData(frame,n%8*96,Math.floor(n/8)*128);
    }
    for(let k=0;k<3;k++){
        const frame=g.createImageData(256,256),data=frame.data;
        for(let i=0;i<data.length;i+=4){
            const x=(i/4%256-128)/128,y=(Math.floor(i/1024)-128)/128;
            const n=cloud(x*2.9+23*k,3*y),r=Math.hypot(x,y);
            const c=(k===2?101:13)+Math.max(0,(k===2?78:45)*(n-y*.25));
            data[i]=c+4;data[i+1]=c+1;data[i+2]=c;
            data[i+3]=255*clamp((.6-r*.93+n*.38)*2.8)*clamp(n*1.5-.25)*clamp((1-r)*8);
        }
        g.putImageData(frame,256*k,512);
    }
};
