// Izometrické ruiny. Půdorys a zárubně odpovídají šestiúhelníkové mapě,
// aby průchozí dlaždice zůstaly přesně pod vstupem při obou orientacích.
window.ruiny=function(layer,{plate,rand,R,pick,poly,line,dot,glow,grain,stone,barrel}){
    const g=plate(4*320,4*360,1.5);
    const {sin,cos,PI}=Math;
    const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const plank=['#67432e','#98714a','#624931','#6f583e','#92704a','#423124'];
    const soot=['#332e29','#413c31','#262323','#4e453b'];
    const brick=['#5f3929','#91604a','#65382a','#825140','#79462f','#8b614e'];
    const tin=['#594337','#474641','#7c7362','#504336','#624433','#736054'];
    function chip(x,y,w,h,n=12){
        g.beginPath();
        for(let i=0;i<n;i++){
            const t=i*PI*2/n,a=x+w*cos(t)*R(.55,1.2),b=y+h*sin(t)*R(.58,1.18);
            if(!i)g.moveTo(a,b);else g.lineTo(a,b);
        }
        g.closePath();
    }
    function crack(x,y,length){
        const drift=R(-.66,.66);
        let d=R(1.43,2.4);
        for(let j=0;j<length;j++){
            const u=x+R(-6,6)+drift*4,v=y+R(2,8);
            line('#dcb88870',d,x+1,y,u+1,v);line('#1a1814da',d,x,y,u,v);
            if(rand()<.4){
                const k=R(-15,15);line('#312519',d*.66,x,y,x+k*.36,y+7,x+k,y+12,x+k*.6,y+17);
            }
            x=u;y=v;d*=.88;
        }
    }
    function expose(x,y,w,h,right){
        g.save();
        chip(x,y,w,h,22);
        g.fillStyle='#32271f';g.fill();g.strokeStyle='#d5bb857a';g.lineWidth=2;g.stroke();g.clip();
        for(let j=-Math.ceil(h/6)-2;j<h/6+2;j++){
            for(let k=-Math.ceil(w/14)-1;k<=w/14+1;k++){
                const v=y+6*j,u=x+14*k+j%2*7;
                rect(pick(brick),u,v,13.4,5.3);
                line('#e1c4a04a',.84,u,v,u+13,v);
            }
        }
        if(right)rect('#19191c4c',x-w*1.3,y-h*1.3,w*2.7,h*2.7);
        g.restore();
    }
    function dust(w,h,n){
        for(let k=0;k<n;k++){
            const x=R(0,w),y=R(-h,0),d=R(.3,3.8);
            rect(pick(['#1a120f2e','#ffe7b02b','#1f151336','#e9dcb924']),x,y,d,d*R(.25,1.5));
            if(k%43===0)rect('#291a1040',x,y,d*.9,d*R(2,13));
        }
    }
    function timber(x,y,u,v,thick,c=pick(plank)){
        g.save();g.translate(x,y);g.rotate(Math.atan2(v-y,u-x));
        const w=Math.hypot(u-x,v-y);
        rect('#180e0bab',0,-thick/2+2,w,thick+2);
        rect(c,0,-thick/2,w,thick);
        line('#f4d8a566',.93,0,-thick*.48,w,-thick*.48);
        for(let i=0;i<5;i++){
            const k=R(-thick*.41,thick*.4);
            line('#1b100d66',.4,R(0,.66*w),k,R(.7*w,w),k+R(-.9,.9));
        }
        for(const a of [3,w-3])dot('#100e0b',a,0,1.15);
        g.restore();
    }
    function opening(x,y,w,h,lit,boards){
        g.save();g.translate(x,y);
        rect('#1a1411',-w*.5-4,-h-4,w+8,h+8);
        rect('#211816',-w*.5,-h,w,h);
        rect(lit?'#c8802e':'#333633',-w*.5+3,-h+2,w-5,h-2);
        if(lit){
            rect('#ffd57e',-w*.5+4,-h*.7,w-7,h*.46);
            for(let i=0;i<4;i++)rect('#43291890',R(-w*.5,w*.4),-h*.87,1.8,h*.87);
        }else{
            poly('#11100e',-w*.5,-h,w*.2,-h,w*.06,-h*.74,w*.4,-h*.55,w*.06,-h*.36,w*.4,-2,-w*.49,-2);
            for(let k=0;k<4;k++){
                const a=R(-w*.42,w*.43);poly('#7d817a',a,0,a+2,-R(2,13),a+4,-1);
            }
        }
        for(const k of [-.5,0,.5]){
            line('#241b15',3,k*w,-h,k*w,0);
            line('#977e5a',.85,k*w+1,-h,k*w+1,-1);
        }
        line('#201815',3,-w*.5,-h*.63,w*.5,-h*.63);
        timber(-w*.5-5,0,w*.5+5,0,4,'#756859');
        if(boards)for(let k=0;k<boards;k++)
            timber(-w*.5-R(3,10),-h*(.21+k*.21)+R(-5,3),w*.5+R(3,10),-h*(.18+k*.21)+R(-10,6),R(5,9));
        if(lit)glow('#f4902a67',1,-h*.45,43,48);
        g.restore();
    }
    function metal(x,y,w,h){
        for(let a=0;a<w;a+=5){
            rect(pick(tin),x+a,y,5,h);
            rect('#201e1eb2',x+a+3,y,2,h);
            rect('#e7d0ac83',x+a,y,1,h);
            for(let i=0;i<8;i++)rect('#9b431e69',x+a+R(0,4),y+R(0,h),1.6,R(2,8));
        }
    }
    function writing(x,y,w,txt,reverse=false){
        g.save();g.translate(x,y);if(reverse)g.scale(-1,1);
        rect('#1b160f',-w/2-2,-13,w+4,27);rect('#604837',-w/2,-12,w,23);
        rect('#242823',-w/2+1,-11,w-2,21);
        g.font='900 16px sans-serif';g.textAlign='center';g.fillStyle='#e2d4ad';g.fillText(txt,0,5,w-7);
        for(let k=0;k<62;k++)rect(k%2?'#241814a1':'#c8855359',R(-w*.5,w*.5),R(-11,10),R(1,4),R(.4,2));
        g.restore();
    }
    function facade(side,h,kind){
        const right=side===1,lab=kind===6,steel=kind===4,boards=kind<2||kind===7;
        g.save();
        g.transform(-side,.55,0,1,144*side,0);
        const wall=steel?'#5c5446':lab?'#868579':kind===9?'#9c8b69':kind===11?'#958465':pick(['#84755c','#796954','#958675','#947c5f']);
        rect(wall,0,-h,144,h);
        g.save();g.beginPath();g.rect(0,-h,144,h);g.clip();
        if(boards){
            for(let j=0;j<145;j+=9){
                timber(j,-h,j,R(-3,4),8.6);
                if(rand()>.74)rect('#1a130dda',j-4,-h,8,R(h*.4,h*.9));
            }
        }else if(steel)metal(0,-h,144,h);
        else{
            for(let j=0;j<94;j++){
                chip(R(0,144),R(-h,0),R(4,22),R(2,17));
                g.fillStyle=pick(['#dec79720','#1918161e','#221c131f','#8a511722']);g.fill();
            }
            if(lab||kind===9||kind===11)rect('#692e22',0,-h*.48,144,13);
            for(let j=0;j<10;j++)expose(R(0,144),R(-h,0),R(9,43),R(6,27),right);
            for(let j=0;j<7;j++)crack(R(0,144),R(-h,-15),R(6,18));
        }
        for(let j=0;j<39;j++){
            const x=R(0,144),d=R(4,31);
            const soot=g.createLinearGradient(0,-h,0,-h+d);
            soot.addColorStop(0,'#1b140db5');soot.addColorStop(1,'#29170c00');
            rect(soot,x,-h,R(2,9),d);
        }
        rect('#241f1bb3',0,-11,144,12);
        if(right)rect('#100e1161',0,-h,144,h);
        dust(144,h,875);
        g.restore();
        timber(0,-h,0,1,5,boards?'#33251c':'#615542');
        if(h>134){
            timber(0,-83,145,-83,4,'#655749');
            for(let j=0;j<3;j++)opening(23+j*47,-98,24,36,kind===8&&j===1,rand()<.52?2:0);
        }
        if(!right){
            for(let j=0;j<2;j++)opening(39+j*66,-19,37,43,j===0&&[8,9,10,11,12].includes(kind),j?2:1);
            if(kind>=8&&kind<14)writing(72,-82,122,({8:'HOTEL',9:'OŠETŘOVNA',10:'DÍLNA',11:'LÉKÁRNA',12:'U BUNKRU',13:'BUČOVICE'})[kind]);
            if(boards||kind===14){
                metal(1,-57,16,54);timber(5,-3,58,-69,5,'#4e372a');
            }
            if(kind===9||kind===11){
                for(const [w,h] of [[7,28],[28,7]])rect('#d0bfa2',72-w/2,-38-h/2,w,h);
                for(const [w,h] of [[5,23],[23,5]])rect('#8d261a',72-w/2,-38-h/2,w,h);
            }
        }else{
            rect('#1a1410',24,-72,47,72);
            timber(24,-73,24,0,5);timber(70,-73,70,0,5);timber(19,-73,75,-73,6);
            const ajar=kind===10||kind===4;
            if(ajar){
                metal(26,-68,41,46);
            }else{
                for(let j=0;j<5;j++)timber(30+7*j,-68,30+7*j,-1,6.6);
                timber(27,-13,61,-13,5);timber(28,-54,61,-54,5);
                timber(29,-14,57,-54,4);dot('#f2c771',57,-33,2);
            }
            timber(19,1,73,1,4,'#817768');
            opening(108,-23,34,41,kind>=8&&kind!==13,kind===2||kind===3?3:1);
            if(kind>=8&&kind!==13||kind===1){
                line('#171614',3,20,-72,20,-54);dot('#ffe19f',20,-53,3.3,6);
                glow('#ff9c23a1',20,-53,34);glow('#ff982533',20,-27,62);
            }
        }
        timber(141,-h,141,-1,5,'#40352a');
        for(let i=0;i<19;i++){
            let x=R(4,142);
            if(right&&x>18&&x<80)continue;
            stone(x,R(-2,8),R(2,9));
        }
        if(right&&kind===13){
            dot('#2e2a24',105,-115,18,18);dot('#b69c74',105,-115,15,15);
            line('#161415',2,96,-122,105,-115,102,-104);
            crack(98,-131,6);
        }
        g.restore();
    }
    function roof(h,kind){
        const rise=kind===6?15:kind===4||kind===10?38:55,damaged=kind<8||kind===14;
        // Štít je za trámy. Otvory v krytině odhalují vnitřek a prasklé krokve.
        g.save();g.transform(-1,.55,0,1,144,-h);
        poly('#382e25',0,0,72,-rise,144,0);
        for(let i=0;i<rise;i+=5){
            const u=72*i/rise;
            line(pick(soot),4,u,-i,144-u,-i);
        }
        if(rise>31){
            rect('#15120f',61,-rise*.54,20,20);
            timber(56,-rise*.37,84,-rise*.37,5);
            timber(61,-rise*.22,84,-rise*.21,4);
        }
        timber(0,0,144,0,6,'#342c21');
        timber(-5,5,72,-rise-1,8,'#685642');
        g.restore();
        // Dvě různě osvětlené střešní roviny, výpadky krytiny v jednotlivých řádcích.
        g.save();g.transform(1,.55,.72,(-39.6-rise)/100,-144,-h);
        rect('#211d18',-5,-3,154,103);
        for(let x=0;x<=144;x+=16)timber(x,-6,x,100,6,'#493522');
        for(let y=4;y<100;y+=13)timber(-4,y,148,y,3,'#493625');
        const holes=Array.from({length:damaged?4:2},()=>[R(19,135),R(3,98),R(13,damaged?29:19)]);
        if(damaged)holes.push([52,50,24]);
        const tinRoof=[0,1,4,6,7,10,14].includes(kind);
        for(let j=0;j<13;j++){
            for(let x=-4;x<148;x+=8){
                const y=-4+j*8;
                if(holes.some(([a,b,r])=>Math.hypot(x-a,y-b)<r+R(-6,6)))continue;
                if(tinRoof){
                    rect(pick(tin),x,y,8,9);
                    line('#c1ae8d',1,x,y,x,y+8);line('#1d1b19',2,x+7,y,x+7,y+8);
                    for(let k=0;k<8;k++)rect(k%2?'#9e441882':'#ecdbbc33',x+R(1,7),y+R(0,8),R(.6,2),R(.7,3));
                }else{
                    const a=kind===7?soot:brick;
                    rect(pick(a),x,y,7.88,8);
                    line('#1f1712',1,x,y,x+7,y);line('#cfa67b77',.86,x+1,y+1,x+6,y+1);
                    line('#271d185c',1,x+6,y+1,x+6,y+8);
                    if(rand()>.86)line('#271d18b0',.85,x+6,y,x+3,y+4,x+5,y+7);
                }
            }
        }
        timber(-9,100,151,100,6,'#887361');
        if(damaged){
            timber(12,18,79,67,4,'#291c13');
            timber(53,45,95,34,4,'#573923');
            timber(127,11,101,47,3,'#38241c');
            for(let j=0;j<39;j++)dot('#21151090',R(30,75),R(31,67),R(.8,2),R(1,4));
        }
        if(kind===7){
            for(let k=0;k<33;k++){
                const x=R(0,130),y=R(0,90);
                if(holes.some(([a,b,r])=>Math.hypot(x-a,y-b)<r))continue;
                for(let l=0;l<11;l++){
                    chip(x+R(-10,10),y+R(-6,5),R(.8,8),R(.7,4.2));
                    g.fillStyle='#b8c5cb7c';g.fill();
                }
            }
        }
        g.restore();
        timber(-151,-h+1,2,-h+85,8,'#211d19');
        timber(-151,-h-3,2,-h+81,3,'#645a4a');
        timber(1,-h+84,72,-h+39-rise,7,'#70513b');
        // Torza komínů a pruty starých antén
        if(kind%3!==1){
            const x=-52,y=-h-13;
            for(let j=0;j<(kind===8?6:9);j++){
                const u=y-j*6;
                poly(pick(brick),x,u,x-16,u-8,x-16,u-13,x,u-5);
                poly('#402f26',x,u,x+11,u-5,x+11,u-10,x,u-5);
                line('#b29a76',.8,x-16,u-13,x,u-5);
            }
        }else{
            line('#191a19',3,-36,-h+19,-49,-h-83);
            for(let j=0;j<5;j++)line('#63574d',2,-70,-h-91+j*11,-26,-h-68+j*11);
        }
        if(kind===12||kind===10||kind===13){
            g.save();g.transform(1,.55,0,1,-144,0);
            for(const x of [3,137])timber(x,16,x,-58,4,'#31271e');
            for(let j=0;j<11;j++){
                const x=j*13-3;
                poly((j%2&&kind===12)?'#774031':pick(tin),x,-67,x+13,-67,x+11,-41,x-3,-41);
                line('#c1a17f',1,x,-67,x-3,-41);
                line('#211b16',1.8,x-2,-41,x+10,-41);
            }
            g.restore();
        }
    }
    function interior(kind){
        const shop=kind>=2;
        poly('#211d18',-144,0,0,-79,144,0,0,79);
        g.save();g.transform(1,.55,-1,.55,0,-79);
        const d=shop?18:9;
        for(let i=0;i<144;i+=d)for(let j=0;j<144;j+=shop?18:48){
            rect(pick(shop?tin:plank),i+.4,j+.6,d-.95,(shop?18:48)-1.2);
            if(rand()>.81)line('#16100cb3',1,i,j,i+d*.45,j+7,i+2,j+12);
            line('#ecdfbc5a',.9,i+1,j+1,i+1,j+(shop?17:47));
        }
        g.restore();
        for(const s of [-1,1]){
            g.save();g.transform(s,.55,0,1,0,-79);
            rect(shop?'#514940':'#423526',0,-93,144,93);
            if(!shop)for(let j=0;j<16;j++)timber(4+9*j,-93,4+9*j,0,8,pick(soot));
            else{
                expose(63,-18,36,19,false);
                expose(112,-44,23,26,false);
                for(let j=0;j<6;j++)crack(R(15,120),-91,9);
            }
            rect('#1a181482',0,-93,144,93);dust(144,93,605);
            opening(93,-31,36,46,s===-1,2);
            timber(0,-90,144,-90,7,'#615043');
            for(const x of [3,137])timber(x,-93,x,0,6,'#33291c');
            g.restore();
        }
        for(const s of [-1,1]){
            if(s===1){
                timber(0,79,27,64,7);
                timber(82,34,144,0,7);
            }else timber(0,79,-144,0,7);
            for(let k=0;k<44;k++){
                const x=R(40,123);
                stone(s*x,-79+x*.55+R(2,21),R(1,5));
            }
        }
        if(kind!==6){barrel(-98,3,13);barrel(-82,17,11);}
        else{
            metal(-119,-45,28,44);metal(-93,-32,23,45);
            for(let j=0;j<4;j++)line('#82cbc3',1,-111,-36+j*3,-99,-36+j*3);
            glow('#a0ece94c',-109,-35,31);
        }
        for(let j=0;j<5;j++)timber(57+j*7,-31+j*4,89+j*7,-11+j*5,7);
        glow('#e7a54445',-80,-23,54);
    }
    function collapse(i,h){
        const w=i===14?81:i===3?54:31;
        // Částečně stržený štít, obnažený průřez zdí, pod ním odpadlé cihly.
        g.save();g.translate(-144,-h);g.transform(1,.55,0,1,0,0);
        const edge=[-20,-121,w+21,-131,w,-74,w+12,-50,w-8,-36,w-6,-24,w+7,-14,w+6,3,w-7,1,
            w-7,17,w-27,19,w-29,30,w-11,34,w-13,48,w-24,48,w-27,59,5,61,-4,69,-17,69];
        g.globalCompositeOperation='destination-out';poly('#000',...edge);
        g.globalCompositeOperation='source-over';
        poly('#191713',-1,70,2,47,19,49,22,34,w-16,38,w-9,15,w+9,4,w-2,52,w-19,80,0,86);
        for(let l=0;l<18;l++)stone(R(0,w),R(48,85),R(3,11));
        for(let j=0;j<9;j++){
            const u=w-R(7,28),v=R(-58,23);
            timber(u+12,v+20,u-R(10,31),v,3.8,pick(soot));
        }
        for(let j=0;j<14;j++){
            const x=w-R(0,8),y=R(-25,38);
            rect(pick(brick),x,y,9,6);rect('#221a15',x,y,9,1);
        }
        for(let j=0;j<4;j++)line('#2a2825',2,14+j*8,64,18+j*4,32,1+j*9,8);
        timber(5,16,w-4,69,6,'#3b3029');
        g.restore();
        for(let k=0;k<23;k++){
            const x=R(6,w);stone(-147+x,x*.55+R(-2,17),R(3,10));
        }
    }
    function market(){
        poly('#261f19',-141,1,-16,-69,129,5,0,72);
        for(const [x,y] of [[-126,0],[-10,-61],[130,8],[0,71]]){
            timber(x,y,x-5,y-131,8,'#48382e');timber(x-7,y-104,x+6,y-104,4);
        }
        for(const s of [-1,1]){
            g.save();g.transform(s,.53,0,1,-8,-60);
            rect('#30271e',0,-98,122,98);metal(0,-98,120,67);
            writing(61,-65,86,s===1?'BAZAR':'VÝKUP',s<0);
            g.restore();
        }
        for(let j=0;j<6;j++)barrel(-91+j*34,16+18*sin(j),13);
        for(const s of [-1,1]){
            g.save();g.transform(-s,.5,0,1,128*s,4);
            for(let j=0;j<4;j++)timber(0,-7-8*j,124,-7-8*j,8);
            for(let i=0;i<24;i++){
                const x=R(8,117),h=R(8,26);
                rect(pick([...soot,...tin,'#5a6145','#884421','#ae8c47']),x,-31-h,6,h);
                line('#ffcd8d7a',1,x+1,-29-h,x+1,-32);
            }
            glow('#ff9d2166',89,-54,51);dot('#ffcc70',89,-62,3,7);
            g.restore();
        }
        for(let i=0;i<16;i++){
            const k=i/16,x=-136+k*138,y=-122+k*67;
            poly(i%3?'#5c5642':'#594135',x,y,x+9,y+5,x+131,y-60,x+121,y-66);
            line('#d1b9856e',1,x,y,x+121,y-66);
            if(i%4!==0)poly('#514532',x,y,x+9,y+5,x+R(8,14),y+R(11,23),x,y+11);
        }
        for(let j=0;j<102;j++){
            const x=R(-87,45),y=-114+x*.46+R(-38,9);
            chip(x,y,R(1,8),R(2,7));
            g.fillStyle=j%3?'#1a181449':'#eec9852a';g.fill();
        }
        g.save();g.transform(1,.48,0,1,-66,-87);writing(0,-2,99,'TRŽIŠTĚ');g.restore();
        timber(85,7,85,-117,4);line('#1a1813',2,84,-101,108,-96,108,-73);
        glow('#ff9a2c83',109,-71,48);dot('#fff4be',108,-71,4,8);
    }
    for(let i=0;i<16;i++){
        g.save();g.translate(i%4*320+160,Math.floor(i/4)*360+262);
        if([0,2,4,6].includes(i))interior(i);
        else if(i===15)market();
        else{
            const h=[0,98,0,151,0,113,0,98,158,103,112,106,108,148,138][i];
            // Pro skládání průzkumných domů se první patro kreslí přes interiér.
            for(const s of [-1,1])facade(s,h,i===5?4:i===7?1:i);
            roof(h,i===5?4:i);
            if(i===14||i===3||i===5)collapse(i,h);
            if(i===12||i===13||i===9||i===8)barrel(-112,24,11);
            if(i>=8&&i!==14){
                for(let j=0;j<43;j++)stone(R(-143,-97),R(9,27),R(1,5));
                for(let l=0;l<2;l++){
                    g.beginPath();g.moveTo(-143,-h-2);g.quadraticCurveTo(-75,-h+127+l*10,3,-h+81);
                    g.strokeStyle='#221d19';g.lineWidth=1.6;g.stroke();
                }
            }
        }
        g.restore();
    }
    grain(21);
};
