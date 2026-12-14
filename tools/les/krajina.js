// Výtvarné podklady pro Okraj lesa. Spouští se jen při sestavení grafiky.
// Plátno v souřadnicích scény, teplé světlo zleva, vpravo studené stíny.
window.krajina = function (vrstva) {
let seed=827, g, cv;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const R=(a,b)=>a+(b-a)*rand(),pick=l=>l[Math.floor(rand()*l.length)],sin=Math.sin,cos=Math.cos,pi=Math.PI;
function plate(w,h,s=1){
    cv=document.createElement('canvas');cv.width=w*s;cv.height=h*s;g=cv.getContext('2d');g.scale(s,s);return g;
}
function poly(c,...p){
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.closePath();g.fillStyle=c;g.fill();
}
function line(c,w,...p) {
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function dot(c,x,y,w,h=w,a=0){
    g.beginPath();g.ellipse(x,y,w,h,a,0,2*pi);g.fillStyle=c;g.fill();
}
function glow(c,x,y,w,h=w){
    g.save();g.translate(x,y);g.scale(w,h);
    let r=g.createRadialGradient(0,0,0,0,0,1);r.addColorStop(0,c);r.addColorStop(1,c.slice(0,7)+'00');dot(r,0,0,1);g.restore();
}
function grain(amount){
    const im=g.getImageData(0,0,cv.width,cv.height),a=im.data;
    for(let i=0;i<a.length;i+=4) {
        const d=(rand()+rand()-1)*amount;
        for(let k=0;k<3;k++)a[i+k]+=d;
    }
    g.putImageData(im,0,0);
}
function grass(x,y,z,shade){
    dot('#1e160f49',x,y,6*z,2*z);
    let cols=shade?['#202517','#31331a','#636029','#494625']:['#464220','#817236','#b39846','#d1b865'];
    for(let n=0;n<16;n++){
        const d=R(-8,8),h=R(3,12)-Math.abs(d)*.5;
        poly(pick(cols),x+d*.4*z,y,x+d*z,y-h*z,x+(d*.4+.9)*z,y+.5);
    }
}
function earth(){
    plate(1520,1340,1.5);
    g.translate(300,340);
    const road=y=>460-120*Math.sin((y-395)/196)-.09*(y-418)+20*Math.sin(y*.019);
    const branch=(x,y)=>Math.abs(y-(408+(x-440)*.52))+Math.max(x-440,346-x,0);
    // Fraktální barevná pole, podloží, udusané krajnice a vyjeté koleje.
    let noise=Float32Array.from({length:65536},()=>rand()-.5);
    function n(x,y,d){
        let s=x/d,t=y/d,i=Math.floor(s),j=Math.floor(t),u=s-i,v=t-j;
        const h=(a,b)=>noise[(a&255)+(b&255)*256];
        return (1-v)*((1-u)*h(i,j)+u*h(i+1,j))+v*((1-u)*h(i,j+1)+u*h(i+1,j+1));
    }
    const im=g.createImageData(cv.width,cv.height),a=im.data;
    for(let i=0;i<a.length;i+=4) {
        let x=(i/4%cv.width)/1.5-300,y=Math.floor(i/4/cv.width)/1.5-340;
        let base=n(x,y,82)*.75+n(x,y,34)*.6+n(x,y,13)*.45+n(x,y,4)*.35+n(x,y,1.8)*.21;
        let dist=Math.abs(x-road(y)),d=Math.min(dist,branch(x,y)*1.8);
        let path=Math.min(1,Math.max(0,1.56-d*.012+base*1.35));
        let m=.34+.66*path;
        let k=base*51+14*n(x,y,3)+R(-13,13)+12*Math.cos(x*.023+y*.031);
        k-=Math.max(0,1-Math.abs(dist-42+base*6)/13)*18;
        k+=Math.max(0,1-d/94)*21;
        k-=Math.min(40,Math.max(0,-x+150,x-756,-y+92,y-565)*.39);
        a[i]=48+m*91+k;a[i+1]=61+m*45+k*.88;a[i+2]=36+m*31+k*.73;a[i+3]=255;
    }
    g.putImageData(im,0,0);
    // Poškozený asfalt pod vrstvami hlíny.
    for(let j=0;j<800;j++){
        let y=R(-120,780),x=road(y)+R(-71,71),w=R(1,20);
        dot(pick(['#e4bc7417','#4c322816','#6f583c21']),x,y,w,w*.57,R(-.4,.4));
    }
    for(let j=0;j<135;j++){
        let x=R(-140,1060),y=R(-100,870);
        for(let k=0;k<R(3,10);k++){
            const nx=x+R(-10,16),ny=y+R(-6,5);
            line('#31231b6a',R(.3,1.1),x,y,nx,ny);line('#ffe0a336',.7,x,y+1,nx,ny+1);
            x=nx;y=ny;
        }
    }
    for(let j=0;j<23000;j++){
        const x=R(-230,1110),y=R(-180,860),d=Math.min(Math.abs(x-road(y)),branch(x,y)*2);
        let s=R(.35,2.1)*(d<60?.6:1);
        dot('#21160c61',x+.6,y+.8,s*1.5,.85*s);
        dot(pick(['#99835c','#68533e','#ad8a59','#c2a073','#473c29','#484433','#956636']),x,y,s*1.25,s*.7,R(-1,1));
        if(d>75+R(-42,45)&&rand()<.22)grass(x,y,R(.25,1.34),rand()<.68);
    }
    for(let k=0;k<240;k++){
        let x=R(-100,970),y=R(-80,740),a=R(-pi,pi);
        if(Math.abs(x-road(y))<83)continue;
        g.save();g.translate(x,y);g.rotate(a);
        line('#392917',2,0,0,16,1,25,5);line('#bc9768',.8,0,-1,16,0,23,3);
        line('#392917',.9,10,1,16,-4);g.restore();
    }
    for(let i=0;i<190;i++){
        let x=R(-180,1000),y=R(-140,830);if(Math.abs(x-road(y))<130)continue;
        glow('#19202263',x,y,R(50,150),R(29,60));
    }
    for(let i=0;i<10;i++){
        g.save();g.translate(R(-40,950),R(0,700));g.rotate(.66);glow('#fbd98415',0,0,430,45);g.restore();
    }
    grain(17);
}
function fir(h,dead,fall){
    const t=R(-5,5);
    for(let j=0;j<7;j++){
        const x=R(-14,14),y=R(-3,4);
        poly('#221e16',x,y,-4,-1,0,-20,3,-2);line('#85664a',.6,x,y-1,0,-12);
    }
    poly('#241d17',-6,1,-3,-h*.5,t,-h,5,-2);
    for(let j=0;j<65;j++) {
        let a=rand()*.83,x=R(-5,3)*(1-a);
        line(pick(['#c28f56','#362618','#68452c','#7e5d43']),R(.3,1.6),x,-h*a,x*.95,-h*a-R(4,23));
    }
    function twig(x,y,l,a,depth){
        const x1=x+l*cos(a),y1=y+l*sin(a);
        line('#35271d',Math.max(.5,depth),x,y,x1,y1);
        line('#9e8159',Math.max(.25,depth*.29),x,y-depth*.3,x1,y1-depth*.3);
        if(depth>0)for(let k=0;k<2;k++)twig(x1,y1,l*R(.48,.85),a+R(-.84,.76)-.24,depth-1);
        if(!depth&&fall)for(let j=0;j<60;j++){
            const dx=R(-13,13),dy=R(-8,7);
            dot(pick(dy<0?['#e79932','#b9631c','#e9ac45','#d67b23']:['#7c3712','#a64f0d','#543615']),x1+dx,y1+dy,R(.7,3),R(.4,2),R(-.4,.4));
        }
    }
    for(let i=0;i<(dead||fall?21:10);i++){
        const u=R(.19,.86);
        twig(0,-h*u,R(9,24)*(1.35-u),i%2?R(-.8,.21):R(-3.15,-2.36),3);
    }
    if(dead||fall)return;
    for(let j=0;j<230;j++){
        let a=R(0,6.28),level=(j/230),len=h*(.04+level*.32)*R(.5,1.12);
        let x=t*(1-level),y=-h*(1.02-level*.76);
        let dx=cos(a)*len,dy=sin(a)*len*.37+len*.42;
        line('#312820',1.8,x,y,x+dx,y+dy);
        const col=rand()*.35+.3-.18*cos(a)-.17*sin(a);
        for(let i=0;i<84;i++){
            const u=rand(),v=R(-1,1)*(1-u*.68)*len*.22,b=x+dx*u+v*sin(a),d=y+dy*u+v*cos(a)*.64+sin(u*pi)*len*.105;
            let bright=col+.22*u+rand()*.25+(i>66?.09:0);
            let tint=['#101711','#152017','#212c1b','#2d3820','#3d4826','#52572b','#767236','#969148','#b9ac59'][Math.max(0,Math.min(8,Math.floor(bright*9-4)))];
            line(tint,R(.7,2.3),b,d,b+R(-3,3),d+R(-4,1));
        }
    }
}
function stone(x,y,w){
    let h=w*R(.6,1.1);
    dot('#271f18a4',x+3,y,w*1.16,h*.44);
    poly('#493c29',x-w,y,x-w*.45,y-h,x+w*.7,y-h*.8,x+w,y,x,y+h*.34);
    poly('#877860',x-w,y,x-w*.45,y-h,x+w*.5,y-h*.83,x+.25*w,y-h*.5,x-w*.45,y-h*.25);
    poly('#635747',x-w,y,x-w*.45,y-h*.22,x+.25*w,y-h*.5,x,y+h*.34);
    line('#c4b397',1,x-w+1,y-2,x-w*.55,y-h*.87,x+w*.48,y-h*.87);
}
function junk(){
    for(let i=0;i<16;i++)stone(R(-23,19),R(-7,8),R(2,12));
    for(let i=0;i<4;i++){let x=R(-22,12),y=R(-13,9);grass(x,y,R(.7,1.55),i%2);}
}
function barrel(x,y,r){
    dot('#150f0cc4',x+5,y,r*1.3,r*.72);
    for(let i=-r;i<=r;i++){
        const u=i/r;
        line(u<-.7?'#d98642':u<-.1?'#a44721':u<.55?'#7b3215':'#3e2017',1.4,x+i,y-2.28*r,x+i,y+.43*r*Math.sqrt(1-u*u));
    }
    for(let i=0;i<4;i++){
        dot('#392a1e',x,y-r*i*.75,r+1,r*.48);
        dot(i===3?'#a26337':'#99421b',x,y-r*i*.75-1,r,r*.44);
        if(i!==3)g.fillStyle='#954823';
        if(i!==3) {g.fillStyle='#783519';g.fillRect(x-r,y-r*i*.75-r*.54,2*r,r*.59);}
    }
    dot('#372219',x-r*.5,y-r*2.35,r*.18,r*.1);
    for(let i=0;i<96;i++)dot(pick(['#2c221693','#ecb57491']),R(x-r,x+r),R(y-2.3*r,y),R(.2,1.1),R(.2,.8));
}
function cabin(roof){
    function side(x,y,sign,front,light){
        g.save();g.transform(sign,.55,0,1,x,y);
        for(let i=0;i<18;i++){
            if(front&&light&&i>=5&&i<12)continue;
            const a=i*8,h=R(65,76);
            const c=pick(light?['#985f32','#8d572e','#855734','#744629']:['#4a3626','#624027','#553a24','#564134']);
            poly(c,a,1,a+8.1,1,a+8.1,-h,a,-h+1);
            line('#281f19',1.2,a,0,a,-h);line(light?'#dca566':'#867457',.9,a+1,0,a+1,-h);
            for(let k=0;k<11;k++) {
                let b=R(a,a+7),z=R(0,h-8);
                line(pick(['#24170fad','#ffdc983d']),R(.4,1.3),b,-z,b+rand(),-z-R(1,13));
            }
        }
        for(const y of [-7,-61,-70]){
            for(const [a,b] of (front&&light&&y===-7?[[0,42],[95,144]]:[[0,144]])){
                line('#281b14',7,a,y,b,y);line(light?'#996337':'#594331',4,a,y-1,b,y-1);line('#d4ad71',.85,a,y-3,b,y-3);
            }
        }
        if(!light){
            g.fillStyle='#1c170e';g.fillRect(45,-51,45,32);
            g.fillStyle=front?'#ffbf57':'#7b642f';g.fillRect(49,-49,37,27);
            for(let i=0;i<3;i++)line('#2a2018',3,49+i*17,-49,49+i*17,-20);
            line('#3f3125',4,41,-52,94,-52);line('#352618',5,47,-22,93,-27);
            line('#8d603b',5,42,-46,91,-35);line('#a0774d',1,42,-47,91,-36);
        }
        g.restore();
    }
    if(!roof){
        poly('#20170e',-146,0,0,-80,146,0,0,81);
        for(let i=0;i<18;i++){
            const t=i*8;
            poly(pick(['#855937','#6d492c','#6a4529','#895731']),-144+t,.55*t,-136+t,.55*(t+8),t+8,(t+8-144)*.55,t,(t-144)*.55);
            line('#281b15',1.3,-144+t,.55*t,t,(t-144)*.55);
            for(let j=0;j<35;j++){
                let q=R(0,127),x=-144+t+q+R(0,5),y=.55*(t-q);
                line('#391e1087',.75,x,y,x+12,y-6);
            }
        }
        side(0,-79,1,false,true);side(0,-79,-1,false,false);
        glow('#ff9c2c75',-36,-26,97,76);
        return;
    }
    side(144,0,-1,true,true);side(-144,0,1,true,false);
    poly('#29211b',-144,-68,-72,-84,0,11);
    poly('#67432a',-144,-68,-72,-84,0,11);
    // Stará plechová krytina s chybějícími pásy a odkrytými trámy.
    for(let i=0;i<=6;i++){
        const x=i*24,y=-x*.55;
        line('#392519',7,-152+x,-68+y,-79+x,-82+y,4+x,14+y);
        line('#d5924e',1.7,-152+x,-71+y,-79+x,-85+y,4+x,11+y);
    }
    for(let side of [-1,1]){
        g.save();g.transform(1,-.55,side,.68+side*.55,-81,-85);
        for(let i=0;i<22;i++){
            const x=i*7.5,h=i===8||i===9||i===10?R(20,41):R(75,88);
            let col=pick(side===1?['#6c6860','#786d5b','#706256','#8b5633','#844826']:['#474a45','#474033','#624235']);
            poly(col,x,0,x+7.6,0,x+7.6,h,x,h+1);
            line('#32281e',1.8,x,0,x,h);
            line('#d1b798',1,x+1,0,x+1,h);
            for(let j=0;j<50;j++){
                const y=rand()*h;
                dot(pick(['#24160c73','#863915ad','#e585357d','#ffe5bb42']),x+rand()*7.2,y,R(.25,1.6),R(.25,2.4));
            }
        }
        g.restore();
    }
    line('#231914',7,-82,-85,82,-175);line('#e3994b',2,-82,-88,82,-178);
    g.save();g.translate(-3,115);
    poly('#422c1f',14,-174,14,-246,25,-239,25,-172);
    poly('#745139',25,-239,40,-247,40,-182,25,-173);
    for(let j=0;j<9;j++)line('#30271e',1,14,-240+7*j,25,-234+7*j,40,-242+7*j);
    poly('#aa855c',11,-245,26,-254,43,-246,25,-237);poly('#201b14',15,-245,27,-251,38,-246,25,-240);
    g.restore();
    glow('#f8893166',-78,4,50);glow('#fbb04077',73,25,57);
    dot('#ffda71',97,-4,4,6);glow('#fc9f36b0',97,-5,24);
}
function car(){
    // Boční a čelní stěny vraku, rozbitá okna, pneumatiky.
    g.save();g.translate(-3,-8);
    dot('#0b0c0ccc',4,4,89,26,.36);
    function tire(x,y){
        dot('#141413',x,y,10,14,-.38);dot('#3c3631',x-1,y,7,10,-.38);
        dot('#624432',x-1,y,5,8,-.38);dot('#181515',x-1,y,3,5,-.38);
        for(let i=-1;i<2;i++)dot('#b27340',x+i*3-1,y-3,1,1);
    }
    tire(-8,23);tire(65,20);
    const metal='#894125';
    poly('#552817',-85,-31,-45,-52,85,5,84,29,44,52,-85,-5);
    poly('#914524',-85,-30,43,23,43,48,-85,-8);
    poly('#ad6b3b',-85,-31,-45,-52,85,4,43,26);
    poly('#251d17',42,27,84,5,84,27,43,48);
    line('#34251a',6,-84,-11,42,45,85,23);
    line('#c4ac88',1.5,-84,-14,42,42,85,20);
    line('#492511',1,-85,-27,43,27,85,5);
    for(let i=0;i<7;i++)line('#72604c',1,49,26+i*1.6,80,10+i*1.6);
    dot('#d8b576',48,30,4,5);dot('#a38456',80,13,3,4);
    poly('#452417',-67,-23,-56,-46,-22,-66,32,-45,49,-12,8,11);
    poly('#613a23',-66,-24,-55,-46,0,-22,10,9);
    poly('#24251f',-60,-25,-54,-43,-34,-34,-34,-14);
    poly('#192328',-30,-13,-30,-32,-3,-20,5,3);
    poly('#172023',0,-22,33,-40,46,-12,11,6);
    poly('#485153',2,-21,31,-37,38,-25,19,-18,10,1);
    poly('#9c5330',-58,-46,-20,-67,33,-44,-1,-24);
    line('#db9b6b',1.7,-58,-46,-1,-22,33,-42);line('#b36842',2,-66,-23,10,9,47,-11);
    for(const x of [-57,-32,5])line('#412c1e',1.3,x,-24+(x+67)*.43,x,-1+(x+67)*.43);
    for(let i=0;i<1100;i++){
        let x=R(-82,41),y=R(-29,-9)+(x+82)*.418;
        dot(pick(['#2c201a74','#452a2077','#efaa6852']),x,y,R(.3,1.5),R(.2,1.2));
    }
    tire(-62,-3);tire(20,34);grass(-74,5,1.2,true);grass(28,48,1.4,false);
    g.restore();
}
// Ohořelé kmeny. Zbytky větví, zlomené vršky a praskliny v uhelnaté kůře.
function snag(h,index){
    const dark='#151718',edge='#82766a',warm='#5f4c39';
    const lean=[0,-14,8,-9,21][index],broken=index===4;
    dot('#1c1a17a4',0,-2,27,9);
    for(let i=0;i<60;i++){
        const a=R(-24,24),b=R(-8,6);
        dot(pick(['#332c27','#574a3b','#17191b','#302f2b']),a,b,R(.3,4),R(.6,2));
    }
    function limb(x,y,a,l,w,d){
        const x1=x+l*cos(a),y1=y+l*sin(a);
        const mid={x:(x1+x)/2+R(-2,2),y:(y1+y)/2+R(-2,2)};
        line(dark,w+.4,x,y,mid.x,mid.y,x1,y1);
        line(edge,w*.26,x-w*.3,y-.75,mid.x-w*.3,mid.y-.7,x1,y1);
        if(d>0){
            limb(x1,y1,a+R(-.66,.25),l*R(.47,.84),w*.61,d-1);
            if(rand()<.86)limb(x1,y1,a+R(-1.04,1.05),l*R(.55,.93),w*.55,d-1);
            if(w>1&&rand()>.42)limb(mid.x,mid.y,a+R(-1.32,-.4),l*.6,w*.34,d-1);
        }
    }
    for(let j=0;j<9;j++){
        const x=R(-24,24),y=R(-4,6);
        poly(dark,x,y,-10,-1,0,-29,7,0);line(edge,1,x,y-1,-5,-9,-5,-24);
    }
    const H=h*(broken?.71:1),center=u=>lean*u+Math.sin(index+u*8)*u*6;
    for(let i=0;i<16;i++){
        const u=(i+1)/18;
        if(rand()<.24)continue;
        g.save();g.translate(center(u),-H*u);g.scale(i%2?-1:1,1);
        limb(0,0,R(-1.29,-.1),R(10,26)*(1.27-u*.45),R(2.5,4.7)*(1.2-u*.62),broken?2:3);
        g.restore();
    }
    for(let i=0;i<22;i++){
        const u=i/22,v=(i+1)/22,x=center(u),b=center(v),y=-H*u,z=-H*v,w=9-(broken?4:8)*u;
        poly(dark,x-w,y,b-w+.3,z,b+w,z,x+w,y);
        for(let j=0;j<11;j++){
            const l=R(-w,w);
            line(l< -w*.56?pick([edge,warm,'#aa8d64']):pick(['#292824',dark,'#3a3430','#0e1011']),R(.6,1.6),x+l,y,b+l,z+R(-2,3));
        }
    }
    if(broken)for(let i=-5;i<5;i++)line(i<0?edge:dark,1.8,center(1)+i,-H,center(1)+i+1,-H-R(1,16));
}
function patina(layer){
    const im=g.getImageData(0,0,cv.width,cv.height),a=im.data;
    const ground=layer==='zem';
    for(let i=0;i<a.length;i+=4){
        if(!a[i+3])continue;
        const r=a[i],v=a[i+1],b=a[i+2],l=r*.28+v*.61+b*.11;
        const sat=ground?.35:(r>1.5*v?.63:.42),base=l*(1-sat),h=Math.max(0,1-l/142);
        a[i]=base+r*sat-h*4;
        a[i+1]=base+v*sat;
        a[i+2]=base+b*sat+h*5-3;
    }
    g.putImageData(im,0,0);
}
function objects(){
    // Atlas 4 × 3. Každý sprit má patu v (160,262), dlaždice 320 × 360.
    plate(1280,1080,1.5);
    for(let i=0;i<12;i++){
        g.save();g.translate(i%4*320+160,Math.floor(i/4)*360+262);
        if(i===0)fir(179,false,false);
        if(i>0&&i<5)snag([0,202,138,169,152][i],i);
        if(i===5)junk();
        if(i===6){barrel(-10,-5,13);barrel(11,7,11);grass(-16,7,1,false);}
        if(i===7)car();
        if(i===8||i===9)cabin(i===9);
        if(i===10){
            poly('#231b13',-20,0,-20,-51,-7,-58,17,-48,17,0,5,8);
            poly('#554f39',-18,0,-18,-49,4,-40,4,7);
            poly('#938365',-18,-49,-6,-55,16,-47,4,-40);
            for(let j=0;j<3;j++){
                line('#151510',2,-15,-42+j*3,-8,-39+j*3);line('#151510',2,-5,-38+j*3,1,-35+j*3);
            }
            line('#29251c',1,-7,-43,-7,4);line('#c9b589',1,-3,-16,-3,-11);
        }
        if(i===11){
            for(let k=0;k<7;k++)grass(R(-18,20),R(-9,6),R(.5,1.5),k%2);
            line('#2b2218',5,2,1,0,-76);line('#b89767',1,0,-2,-2,-76);
            poly('#3b2918',-24,-63,12,-73,25,-69,13,-59,-24,-49);
            line('#b6955a',1,-24,-63,12,-73,25,-69);line('#d7bb8e',2,-16,-58,15,-66,10,-68);line('#d7bb8e',2,15,-66,11,-61);
        }
        g.restore();
    }
    grain(26);
}
if(vrstva==='ruiny')ruiny(vrstva,{plate,rand,R,pick,poly,line,dot,glow,grain,stone,barrel});
else if(vrstva==='zem')earth();
else if(vrstva==='objekty')objects();
else if(['ohen','trosky'].includes(vrstva))spaleniste(vrstva,{plate,rand,R,pick,poly,line,dot,glow,grain,stone});
else oblasti(vrstva,{plate,rand,R,pick,poly,line,dot,glow,grain,fir,cabin,barrel,stone,grass});
if(vrstva==='zem'||vrstva==='objekty')patina(vrstva);
return cv.toDataURL('image/webp',['ruiny','svet','objekty','trosky'].includes(vrstva)?.93:vrstva==='zem'?.81:.76).split(',')[1];
};
