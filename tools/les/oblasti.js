// Textury pro jednotlivá prostředí. Stejná projekce a opěrný bod jako v krajině.
window.oblasti = function(layer,{plate,rand,R,pick,poly,line,dot,glow,grain,fir,cabin,barrel,stone,grass}) {
const pi=Math.PI;
const palette={
    pole:[[73,78,43],[172,136,82]],snih:[[61,90,116],[188,206,206]],
    areal:[[43,43,38],[139,121,99]],mesto:[[53,51,48],[129,121,107]],tovarna:[[48,48,44],[142,119,94]],
    pustina:[[117,69,42],[190,146,91]],dul:[[30,27,30],[111,95,78]],
    sopka:[[42,28,29],[90,75,66]],mocal:[[30,49,33],[109,111,57]],
    pristav:[[27,59,64],[154,123,83]],laborator:[[29,48,57],[91,124,134]],
    pevnost:[[42,48,45],[116,121,107]],hrbitov:[[38,48,38],[102,100,77]]
};
function floor(){
    const g=plate(1520,1340);
    const [dark,lit]=palette[layer],table=Float32Array.from({length:65536},rand);
    const clamp=n=>Math.min(1,Math.max(0,n)), cos=Math.cos,sin=Math.sin;
    const urban=['areal','mesto','pevnost','tovarna','laborator'].includes(layer);
    const ash=layer==='sopka',mine=layer==='dul',cold=layer==='snih';
    function noise(x,y,d){
        const s=x/d,t=y/d,i=Math.floor(s),j=Math.floor(t),u=s-i,v=t-j;
        const h=(a,b)=>table[(a&255)+(b&255)*256];
        return (1-v)*((1-u)*h(i,j)+u*h(i+1,j))+v*((1-u)*h(i,j+1)+u*h(i+1,j+1));
    }
    const a=g.createImageData(1520,1340);
    for(let i=0;i<a.data.length;i+=4){
        const x=i/4%1520-300,y=Math.floor(i/6080)-340;
        const fuzz=noise(x,y,89)*.48+noise(x,y,33)*.27+noise(x,y,13)*.14+noise(x,y,5)*.11;
        const k=R(-11,11)+26*(noise(x,y,2)-.5);
        let path=Math.abs(x-451+(y-384)*.35+sin(y/100)*(urban?0:68));
        const water=layer==='pristav'&&(x>700+fuzz*98||x<108-fuzz*100||
            (y>608+37*sin(x/101)&&x>184+fuzz*70));
        const verge=clamp(Math.max(0,125-x,x-783,100-y,y-540)*.005);
        let mix=clamp(fuzz*1.6-.42+.43*clamp(1-path/176)+.12*sin(.023*x+.015*y)-verge);
        if(cold)mix=clamp(fuzz*1.6+.1-.33*clamp(1-path/100)-verge);
        if(urban)mix=clamp(.17+fuzz*.94-.31*verge);
        const point=4*(i/4);
        for(let q=0;q<3;q++)a.data[point+q]=dark[q]+(lit[q]-dark[q])*mix+k;
        if(water||layer==='mocal'&&fuzz<.39){
            const r=sin(y*1.7+x*.24+fuzz*91)*6+k*.48+fuzz*19;
            a.data[i]=r+(water?22:47);a.data[i+1]=r+(water?63:85);a.data[i+2]=r+(water?72:31);
        }
        if(ash){
            const heat=Math.pow(Math.max(0,1-Math.abs(fuzz-.34)*18),2);
            a.data[i]+=heat*243;a.data[i+1]+=heat*74;
        }
        a.data[i+3]=255;
    }
    g.putImageData(a,0,0);
    g.translate(300,340);
    if(urban){
        g.save();g.transform(1,.52,-1,.52,448,480);
        for(let x=-1300;x<1300;x+=65)for(let y=-1300;y<1300;y+=65){
            const t=layer==='laborator';
            g.fillStyle=pick(['#16130b19','#0d141a0c','#0c1a2919','#ffeac207']);
            g.fillRect(x,y,65,65);
            line('#0f14177d',1.2,x+65,y,x,y,x,y+65);
            line('#ffe7c344',.9,x+65,y+1,x+1,y+1,x+1,y+65);
            if(t||rand()<.22){
                for(const u of [4,61])for(const v of [4,61])dot('#0e191b94',x+u,y+v,1.3);
                if(t&&y%325===0&&x%195===0){
                    g.fillStyle='#19292b';g.fillRect(x+5,y+5,55,11);
                    for(let n=0;n<6;n++)line('#99faff',2,x+8+9*n,y+10,x+14+9*n,y+10);
                }
            }
        }
        if(layer==='areal'){
            // V areálu se koleje, pruhy a cesty řídí skutečnou polohou budov.
        }else if(!['laborator','tovarna'].includes(layer)){
            g.fillStyle='#16171765';g.fillRect(-1350,-117,2700,224);
            for(const y of [-118,107])line('#ffd56982',4,-1300,y,1300,y);
            for(let x=-1300;x<=1300;x+=86)line('#ede1ae94',6,x,0,x+47,0);
        }else for(const y of [-219,219]){
            line('#181c1ab5',15,-1000,y,1000,y);
            for(let x=-1000;x<1000;x+=27)line('#d6a440be',10,x,y-6,x+10,y+6);
        }
        g.restore();
    }
    if(mine||layer==='tovarna'||layer==='pristav'){
        // Koleje na pražcích, na břehu naopak dřevěné molo.
        g.save();g.transform(-.68,.46,1,.46,480,408);
        const pier=layer==='pristav';
        for(let x=-1300;x<1300;x+=pier?14:33){
            const len=R(42,49)*(pier?2:1);
            line('#120e0c96',pier?16:12,x,-len,x,len);
            line(pick(['#6e523b','#825538','#5c412c']),pier?12:9,x,-len,x,len);
            line('#caa8798c',1,x-3,-len,x-3,len);
            for(const y of [-len+6,len-6])dot('#302218',x,y,2);
        }
        if(!pier)for(const y of [-31,31]){
            line('#201f1e',8,-1240,y,1240,y);
            line('#908374',3,-1240,y,1240,y);
            line('#ebd2b685',.8,-1240,y-1,1240,y-1);
        }
        g.restore();
    }
    if(layer==='pole')for(let j=0;j<90;j++){
        const x=R(-140,1100),y=R(-120,770);
        if(Math.abs(x-445)<190)continue;
        for(let n=0;n<8;n++){
            line('#301c1272',7,x-83,y+n*8-44,x+83,y+n*8+44);
            for(let i=-85;i<85;i+=12)grass(x+i,y+n*8+i*.53,R(.5,1.2),n%3===0);
        }
    }
    for(let i=0;i<(layer==='laborator'?75:445);i++){
        let x=R(-249,1143),y=R(-240,901);
        if(layer==='pristav'&&(x<110||x>714||y>600))continue;
        for(let j=0;j<R(4,11);j++){
            const u=x+R(-15,19),v=y+R(-11,12);
            line(ash?'#d04413bb':'#0d0f105e',R(.3,1.8),x,y,u,v);line('#fff2cd48',.65,x,y+1,u,v+1);
            x=u;y=v;
        }
    }
    for(let i=0;i<(cold?8400:4600);i++){
        const x=R(-120,1030),y=R(-139,830);
        if(layer==='pristav'&&(x<110||x>710||y>600))continue;
        const w=R(.35,2.1);
        dot('#0f0f1247',x+1,y+1,w*1.6,w);
        dot(cold?'#e7f2eb':pick(['#827562','#bcaa8f','#5b5146','#403b34']),x,y,w*1.2,w*.63);
        if(!urban&&!cold&&!ash&&!mine&&rand()<.13)grass(x,y,R(.35,1.34),rand()<.63);
    }
    for(let i=0;i<48;i++){
        const x=R(-200,950),y=R(-110,850);
        glow(ash?'#f8431049':layer==='mocal'?'#9bb12e41':layer==='laborator'?'#6ef9ff24':cold?'#ddfdff36':'#13141b43',x,y,R(48,212),R(21,88));
    }
    grain(16);
}
function atlas(){
    const g=plate(1280,1800,1.5);
    function structure(type,roof) {
        const lab=type==='lab',iron=type==='iron';
        const paint=lab?'#a2b9bc':iron?'#73664f':'#9e5639',edge=lab?'#486065':iron?'#433932':'#53392f';
        function wall(x,y,angle,front,light){
            g.save();g.transform(angle,.55,0,1,x,y);
            const cut=front&&light;
            for(const [a,b] of cut?[[0,42],[96,144]]:[[0,144]]){
                g.save();g.beginPath();g.rect(a,-85,b-a,86);g.clip();
                g.fillStyle=edge;g.fillRect(a,-85,b-a,86);
                if(lab||iron)for(let j=0;j<144;j+=24){
                    g.fillStyle=paint;g.fillRect(j+1,-85,23,84);
                    for(const k of [-80,-60,-8])dot('#262220',j+4,k,1.4);
                    if(iron)for(let i=0;i<4;i++)line('#2a23218c',2,j+i*6,-83,j+i*6,-4);
                    if(lab){g.fillStyle='#24606c';g.fillRect(j,-41,24,9);}
                }else for(let j=0;j<12;j++)for(let i=-1;i<10;i++){
                    g.fillStyle=pick(['#834731','#9b5135','#ad6647','#a75739','#7e4330']);
                    g.fillRect(16*i+j%2*8,-85+j*7,15,6);
                }
                if(!light){g.fillStyle='#09101a54';g.fillRect(a,-85,b-a,86);}
                for(let j=0;j<630;j++){
                    const u=R(a,b),v=R(-85,0);
                    dot(pick(['#140d0941','#fadfae39']),u,v,R(.1,1.2),R(.25,2.7));
                }
                if(!light||!front){
                    g.fillStyle='#1f2629';g.fillRect(24,-66,94,41);
                    for(let j=0;j<5;j++){
                        g.fillStyle=rand()<.27?'#151712':lab?'#7fe4ea':iron?'#b35728':'#f3aa56';
                        g.fillRect(28+18*j,-63,14,34);
                    }
                    line(edge,5,21,-45,121,-45);
                    line('#b39b7a',3,20,-24,119,-24);
                    if(!lab)line('#644130',7,26,-32,102,-61);
                }
                g.restore();
            }
            line('#302924',12,0,-80,144,-80);line(paint,5,0,-83,144,-83);
            if(cut){
                for(const u of [41,96]){
                    line('#1f1712',5,u,-77,u,1);
                    for(let j=0;j<5;j++)line(iron?'#efb94a':'#ead7ae',3,u,-73+j*16,u,-65+j*16);
                }
                line(lab?'#8bffff':'#ffd272',4,53,-74,84,-74);
            }
            g.restore();
        }
        if(!roof){
            poly('#211d18',-144,0,0,-79,144,0,0,79);
            g.save();g.transform(1,.55,-1,.55,0,-79);
            for(let i=0;i<144;i+=24)for(let j=0;j<144;j+=24){
                g.fillStyle=lab?pick(['#8b9b9e','#65757e']):pick(['#675447','#453d36','#564f44']);
                g.fillRect(i,j,23,23);
            }
            g.restore();wall(0,-79,-1,false,false);wall(0,-79,1,false,true);
            glow(lab?'#3ed6e362':'#ffb84967',-38,-28,103,71);
            return;
        }
        wall(-144,0,1,true,false);wall(144,0,-1,true,true);
        poly('#191717',-149,-86,0,-168,149,-86,0,-3);
        for(let j=0;j<16;j++){
            const d=j*9.15;
            line(pick(lab?['#6d858e','#909ea1','#707d81']:['#4e4c48','#675f52','#504538','#54483a']),9.4,-143+d,-85+d*.55,d,-164+d*.55);
            line('#d8c29b79',1.2,-143+d,-85+d*.55,d,-164+d*.55);
        }
        for(const y of [0,5])line(y?'#352b22':'#beae92',4,-148,-87+y,0,-5+y,148,-87+y);
        for(let i=0;i<380;i++)dot(pick(['#160d0a54','#fed69842']),R(-72,72),R(-115,-57),R(.5,2.5),R(.5,1.9));
        if(lab){
            line('#255a60',23,-44,-61,44,-109);line('#255a60',23,-44,-109,44,-61);
            line('#a0effa',12,-44,-61,44,-109);line('#a0effa',12,-44,-109,44,-61);
        }else{
            for(let j=0;j<2;j++){
                const x=-29+59*j,y=-82-31*j;
                poly('#37312a',x-24,y-25,x+26,y-25,x+26,y+1,x+1,y+16,x-24,y);
                poly('#978878',x-26,y-25,x,y-39,x+26,y-25,x,y-10);
                for(let i=0;i<5;i++)line('#29231f',2,x-21+i*4,y-24+i*2,x+2+i*4,y-36+i*2);
            }
        }
        glow(lab?'#29fbff84':'#ffae2989',75,-34,51,47);
    }
    for(let i=0;i<20;i++){
        g.save();g.translate(i%4*320+160,Math.floor(i/4)*360+262);
        if(i===0){
            fir(200,false,false);
            g.save();g.globalCompositeOperation='source-atop';
            for(let j=0;j<90;j++){
                const y=R(-210,-25);
                line('#c1d9e3da',R(1,6),-65,y,0,y-18,65,y);
            }
            g.restore();
        }
        if([1,2,10].includes(i)){
            const glowColor=i===10?'#ff6002':'#4cb6ed';
            for(let k=0;k<8;k++){
                const x=R(-46,46),y=k*5-21,h=R(42,112),w=R(14,32);
                if(i!==1){
                    poly(i===2?'#235065':'#492a1c',x-w,y,x-5,y-h,x+w,y-21,x+w*.55,y+9,x-w*.63,y+15);
                    poly(i===2?'#5899ab':'#6d3520',x-5,y-h,x-w,y,x+2,y-14);
                    line(glowColor,2,x-w,y,x-5,y-h,x+w,y-21);
                    glow(glowColor+'48',x,y-35,40);
                }else stone(x,y,w);
            }
            for(let j=0;j<26;j++)stone(R(-52,51),R(8,24),R(2,7));
        }
        if(i===3){
            for(const [x,h] of [[-21,46],[22,77],[0,102]]){
                line('#212417',17,0,-12,x,-31,x,-h);
                line('#6c7947',12,-2,-12,x-1,-31,x-1,-h);
                line('#c4b257',3,x-5,-31,x-5,-h);
                dot('#637243',x-1,-h,7,6);
                for(let j=0;j<34;j++)dot('#ddd399',x+R(-6,6),R(-h,-30),.8);
            }
            grass(-12,0,1.3,false);grass(4,2,1.7,true);
        }
        if(i===4){
            g.transform(1,.48,0,1,-57,-25);
            for(let j=0;j<14;j++){
                const b=R(88,109)-j*4;
                for(let k=0;k<b;k+=18){
                    const x=k+j%2*9;
                    g.fillStyle=pick(['#7b492d','#924432','#673724','#854e3b']);g.fillRect(x,-j*8-8,17,7);
                    line('#c9a586',1,x,-j*8-8,x+16,-j*8-8);
                }
            }
            for(let k=0;k<46;k++)stone(R(-5,96),R(0,20),R(2,8));
        }
        if(i===5||i===8){
            for(const j of [0,1]){
                const x=36*j-19,h=j?74:109,r=j?17:23;
                for(let a=-r;a<=r;a++){
                    const u=(a+r)/(2*r);
                    line(i===8?u<.33?'#82913e':u<.54?'#596722':'#353f17':u<.33?'#ad7050':u<.54?'#885135':'#4a2d23',1.7,x+a,0,x+a,-h);
                }
                for(const y of [0,-9,-h+6,-h]){
                    dot('#312922',x,y,r+1,r*.48);
                    dot(i===8?'#939748':'#866649',x,y-2,r,r*.44);
                }
                for(let a=0;a<200;a++)dot('#1914135e',R(x-r,x+r),R(-h,-5),R(.25,1.9),R(.25,1.3));
                line('#392d1e',8,x,-h-1,x,-h-15,x+16,-h-21);
                if(i===8){line('#b8f13d',3,x-2,-h+2,x+4,-h+9,x+5,-36);glow('#c1f41f82',x,-h,43);}
            }
            if(i===8){dot('#8dbc42',-12,9,26,9);glow('#acf42955',-7,1,55);}
            else barrel(-18,10,12);
        }
        if(i===6){
            poly('#373632',-25,-4,4,-15,28,2,2,11,-25,2);
            for(let j=0;j<2;j++){
                const c=j?'#817d6e':'#33352f',k=j?-2:3;
                line(c,14,k,1,k,-71);line(c,14,k-21,-52,k+19,-33);
            }
            line('#b3ac92',2,-8,-72,-8,-5);
            grass(9,8,1,true);grass(-12,6,1.2,true);
        }
        if(i===7){
            for(const [x,y] of [[-22,-10],[18,10]]){
                line('#302116',18,x,y,x,y-54);line('#916446',7,x-4,y,x-4,y-53);
                dot('#ac7e54',x,y-54,9,5);
                for(let j=0;j<4;j++)line('#cc9e66',2,x-9,y-36+j*3,x+8,y-31+j*3);
            }
            line('#aa8654',3,-22,-43,0,-19,20,-21);barrel(-24,4,11);
        }
        if(i===9){
            line('#171815',7,0,0,0,-133,10,-145,42,-134);
            line('#a59b85',2,-2,0,-2,-134,8,-146,42,-135);
            line('#242320',12,34,-139,56,-129);
            line('#fff0bc',3,35,-133,55,-124);glow('#ffd27cbf',45,-123,45);
            poly('#ffbc5814',36,-132,54,-124,98,35,3,7);glow('#ffd38240',64,21,62,27);
        }
        if(i===11){
            for(let j=0;j<35;j++){
                const x=R(-31,31),y=R(-10,10),u=x+R(-13,13),v=y-R(20,66);
                line('#819043',1,x,y,u,v);line('#975925',4,u,v,u,v-10);
                if(j%3===0)grass(x,y,1.4,true);
            }
        }
        if(i===12||i===13)structure('brick',i%2);
        if(i===14||i===15)structure('iron',i%2);
        if(i===16){
            cabin(true);g.globalCompositeOperation='source-atop';
            for(let j=0;j<100;j++){
                const x=R(-79,73);
                line('#cfdee097',R(2,6),x,-83-x*.55-44,x+R(56,81),-83-x*.55+R(34,80));
            }
        }
        if(i===17||i===18)structure('lab',i===18);
        if(i===19){
            for(let x of [-25,18])dot('#120f0e',x,11,10,13);
            poly('#5a4337',-49,-42,25,-21,48,-31,39,10,24,19,-37,0);
            poly('#2a2621',-49,-42,25,-21,48,-31,-18,-56);
            for(let j=0;j<36;j++)stone(R(-21,22),R(-43,-30),R(3,12));
            line('#969089',4,-49,-42,25,-21,48,-31);line('#1e1914',4,25,-21,24,19);
        }
        g.restore();
    }
    grain(21);
}
if(layer==='svet')atlas();else floor();
};
