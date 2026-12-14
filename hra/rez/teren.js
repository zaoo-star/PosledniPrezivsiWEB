// Společné výtvarné vrstvy průzkumu, boje a prohlížeče modelů.
// Atlas 6 × 6, po sobě původní stav, poškození a zbytek. Kotva je v 75 % výšky.
window.PPTeren=(()=>{
    'use strict';
    const widths=[198,216,218,122,123,167,167,136,182,242,326,165];
    const types={7:0,35:3,6:4,17:5,20:6,31:7,16:8,33:9,tower:10,generator:11};
    const labels={tower:'Strážní věž',storage:'Sklad',generator:'Generátor',firepit:'Ohniště',foundry:'Slévárna',
        forge:'Kovárna',well:'Studna',market:'Tržiště',workshop:'Dílna',windmill_power:'Větrný mlýn',water:'Vodojem',
        comms:'Vysílač',bunker:'Bunkr',purifier:'Čistička',farmland:'Záhon',medbay:'Ošetřovna',cryo:'Kryokomora',
        trade_caravan_hub:'Karavana',chapel:'Kaple',monument:'Památník'};
    const model=p=>p.sprite==null?types[p.i]:({0:0,1:1,5:3,8:2})[p.sprite];
    function paint(g,p,img,scale=1){
        const i=model(p);
        if(i==null||!img)return false;
        const n=i*3+(p.gone?2:p.chipped?1:0),w=widths[i]*p.s*scale*(p.sprite===0?.85:1);
        g.save();g.translate(p.x,p.y);
        if(p.flip)g.scale(-1,1);
        g.drawImage(img,n%6*320,Math.floor(n/6)*320,320,320,-w*.5,-w*.75,w,w);
        g.restore();return true;
    }
    const wet=()=>['rain','storm','radstorm'].includes(typeof state!=='undefined'&&state.weather?.current);
    // Expirace je podle skutečného času, i když hráč opustí kartu nebo načte rozehraný boj.
    function ignite(p){
        if(![0,1,2,3,4,6,7,12,17,19,23,31,33,35,'tower','storage','generator','workshop','market','firepit'].includes(p.i)&&!p.fire)return;
        return {start:Date.now(),rain:wet(),duration:(wet()?.48:1)*([7,17,35].includes(p.i)?54000:32000)};
    }
    function heat(f,clock=Date.now()){
        if(!f||!(f.duration>0))return 0;
        return Math.max(0,Math.min(1,1-(clock-f.start)/f.duration));
    }
    function weather(f,rain,clock=Date.now()){
        if(!f||rain===f.rain)return;
        const remaining=heat(f,clock);
        if(!remaining)return;
        f.duration*=rain?.48:1/.48;
        f.start=clock-(1-remaining)*f.duration;
        f.rain=rain;
    }
    function burn(g,img,x,y,k,now,h){
        if(!img||!h)return;
        if(h>.25)PPPopel.fire(g,img,x,y,k*Math.min(1,.13+(h-.25)*1.95),now,x*.061+y*.003);
        else{
            g.save();g.globalAlpha*=Math.min(1,h*7);
            PPPopel.smoke(g,img,x,y-4,.66*k,now/1000+x*.017,true);
            g.globalCompositeOperation='screen';
            for(let i=0;i<10;i++){
                g.fillStyle=i%2?'#ff8e31':'#f84908';
                g.fillRect(x+Math.sin(13*i)*17*k,y+Math.cos(5*i)*6*k,1.9*k,1.6*k);
            }
            g.restore();
        }
    }
    const pits=new Map(),tau=Math.PI*2;
    // Nepravidelný okraj, svah, tmavé dno a vyvržené kameny. Dvanáct sdílených
    // variant v každém podkladu, omezená paměť bez ohledu na počet dopadů.
    function texture(zone,variant,level){
        const style=zone==='snih'?2:['mesto','tovarna','laborator','pevnost','dul','sopka'].includes(zone)?1:0;
        const key=style*100+level*4+variant;
        if(pits.has(key))return pits.get(key);
        let seed=13973+variant;
        const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const cv=document.createElement('canvas');
        cv.width=360;cv.height=208;
        const g=cv.getContext('2d');g.setTransform(2.4,0,0,2.4,180,104);
        const shade=g.createRadialGradient(0,0,12,0,0,67);
        shade.addColorStop(0,'#0e0908ee');shade.addColorStop(.57,'#1b100b9f');shade.addColorStop(1,'#13090000');
        g.save();g.scale(1,.54);g.fillStyle=shade;g.fillRect(-68,-68,136,136);g.restore();
        const rock=[['#392a21','#5d422f','#805c3d','#ab845a','#c19869'],
            ['#302b29','#49413a','#645a4a','#91816b','#b8a58d'],
            ['#3d4040','#5b615c','#888e86','#b8bdb0','#e9e9d8']][style];
        const poly=(c,...pts)=>{
            g.fillStyle=c;g.beginPath();for(const a of pts)g.lineTo(...a);g.closePath();g.fill();
        };
        const N=46;
        const ring=Array.from({length:N},(_,i)=>{
            const a=tau*(i+.33*random())/N,c=Math.cos(a),s=Math.sin(a);
            const pt=(r,z)=>[c*r,s*r*.534-z];
            const r=28+random()*5+2*Math.cos(a*3+variant);
            return [pt(9+random()*5, -4-level*1.1),pt(r*.64,-3+random()*2),pt(r,1+random()*4),
                pt(r+1+random()*4,random()*2),pt(r+7+random()*6,-1)];
        });
        for(let i=0;i<15;i++){
            const a=random()*tau;
            let x=Math.cos(a)*30,y=Math.sin(a)*16;
            for(let j=0;j<5;j++){
                const v=x+Math.cos(a)*6+random()*6-3,w=y+Math.sin(a)*3+random()*4-2;
                poly('#130d0bb0',[x-1+j*.16,y-.8],[x+1-j*.16,y+.8],[v,w]);x=v;y=w;
            }
        }
        poly('#100d0b',...ring.map(a=>a[2]));
        for(const j of [3,2,1,0])for(let i=0;i<N;i++){
            const a=ring[i],b=ring[(i+1)%N],light=Math.sin(i*tau/N+.8);
            const k=Math.max(0,Math.min(3,Math.floor(1.63+light+random()*1.45)));
            const tones=['#191411','#261c17','#362820','#453428'];
            const c=j===3?rock[k>>1]:j===2?rock[k+1]:j===1?rock[(3-k)>>1]:tones[(3-k)>>1];
            poly(c,a[j],b[j],b[j+1],a[j+1]);
            poly(j===2?rock[k]:'#0d090778',a[j],b[j],b[j+1]);
        }
        for(let i=0;i<220;i++){
            const a=random()*tau,r=33+Math.pow(random(),2)*30;
            const x=r*Math.cos(a),y=r*.53*Math.sin(a),s=(.6+random()*3.2)*(1-(r-32)*.023);
            poly('#16100bd6',[x-s,y],[x+1.6*s,y+.6*s],[x+s,y-s],[x,y-s*1.3]);
            poly(rock[Math.floor(random()*4)],[x-s,y],[x+s*.2,y],[x+s,y-s],[x,y-s*1.3]);
            poly(rock[i%3===0?3:2],[x-s,y],[x,y-s*1.3],[x+s,y-s]);
        }
        if(pits.size>=18)pits.delete(pits.keys().next().value);
        pits.set(key,cv);return cv;
    }
    function crater(g,p,zone,x,y,now,rain=wet()){
        const level=p.level||1,s=.96+.16*(level-1),k=(p.x+3*p.y)%4;
        g.save();g.translate(x,y);g.scale(s,s);
        if(p.x%2)g.scale(-1,1);
        g.drawImage(texture(zone,k,level),-75,-43.33,150,86.66);
        if(rain){
            g.fillStyle='#414640b5';g.beginPath();g.ellipse(0,5,14,4,0,0,tau);g.fill();
            for(let j=0;j<3;j++){
                const t=(now/980+.41*j)%1;
                g.strokeStyle='rgba(183,204,205,'+(.56*(1-t))+')';g.lineWidth=.69;
                g.beginPath();g.ellipse(-7+7*j,4+j,t*6,t*1.9,0,0,tau);g.stroke();
            }
        }
        g.restore();
    }
    return {model,paint,labels,ignite,heat,weather,burn,crater,wet};
})();
