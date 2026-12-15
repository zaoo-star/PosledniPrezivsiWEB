// Čas je společný pro průzkum i boj. Efekty se neukládají do postavy ani do terénu.
window.PPPopel=(()=>{
    'use strict';
    const tau=Math.PI*2;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const eco=()=>reduced.matches||fieldArt.eco();
    const wind=t=>.56+.26*Math.sin(t*.57)+.38*Math.sin(t*.31);
    const frac=x=>x-Math.floor(x);
    function glow(g,x,y,w,h,core,rim){
        g.save();g.translate(x,y);g.scale(w,h);
        const grad=g.createRadialGradient(0,0,0,0,0,1);
        grad.addColorStop(0,core);grad.addColorStop(.38,rim);grad.addColorStop(1,'#ff630000');
        g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
    }
    function smoke(g,im,x,y,k,t,light=false){
        const n=eco()?5:10;
        g.save();g.translate(x,y);g.scale(k,k);
        for(let i=n-1;i>=0;i--){
            const v=frac(t*.32+i/n),age=v*3.125;
            const size=27+v*89;
            g.save();
            g.translate(age*(30*wind(t-age*.5)+5*Math.sin(2*t-age))+v*9*Math.sin(i*3),-145*v);
            g.rotate(i*2.4+age*(i%2?.54:-.44));
            g.globalAlpha*=Math.sin(v*Math.PI)**.62*(1-v)*(light?.31:.76)*(10/n);
            const sx=light?512:256*(i%2);
            g.drawImage(im,sx,512,256,256,-size*.5,-size*.58,size,size*1.16);
            g.restore();
        }
        g.restore();
    }
    function fire(g,im,x,y,k,now,phase){
        if(!im)return;
        const sheet=window.PPLes?.art.load('les-plamen');
        if(reduced.matches)now=0;
        const t=now*.001+phase,flow=wind(now*.001);
        const f=.95+Math.sin(10*t)*.079+.04*Math.sin(t*21.43)+Math.sin(3*t)*.1;
        g.save();g.translate(x,y);g.scale(k,k);
        smoke(g,im,0,-18,1,t);
        g.globalCompositeOperation='screen';
        glow(g,4,-3,103*f,43*f,'#ff9b37ce','#fc540656');
        glow(g,4,-28,59*f,68*f,'#ff6615b4','#eb440343');
        g.globalCompositeOperation='source-over';
        // Oddělená ohniska mají různou fázi a rychlost. Proudění ohýbá hlavně vrcholy.
        const lean=.15*flow+.05*Math.sin(3*t);
        for(let j=eco()?1:0;j<3;j++){
            const l=j===2?1:j===1?.59:.41,p=j===2?0:j===1?-17:18;
            const a=Math.floor(t*(j===1?19:24)+13*j)%(sheet?48:32),w=64*l,h=93*l*f;
            g.save();g.translate(p,8-Math.abs(p)*.24);g.transform(j===1?-1:1,0,-lean,1,0,0);
            if(sheet)g.drawImage(sheet,a%8*128,Math.floor(a/8)*160,128,160,-w/2,-h,w,h);
            else g.drawImage(im,a%8*96,Math.floor(a/8)*128,96,128,-w/2,-h,w,h);
            g.restore();
        }
        g.globalCompositeOperation='lighter';
        glow(g,0,-9,32,14,'#ffca5673','#ff6b0a42');
        for(let j=0;j<(eco()?5:18);j++){
            const v=frac(t*(.57+j*.013)+j*.66),height=v*(59+j*3);
            const xx=(flow+.15)*v*v*50+Math.cos(6*v+2.318*j)*(8+v*6);
            g.fillStyle=j%3?'#ff8b23':'#ffd470';
            g.save();g.globalAlpha*=Math.sin(Math.PI*v);
            g.translate(xx,-height);g.rotate(flow*v*.91);g.fillRect(0,0,1.16,1+(j%4)*.87);g.restore();
        }
        g.restore();
    }
    // Přidělit efekty jen existujícím překážkám. Kolem východů a dveří nevzniká žádná nová kolize.
    // Venkovní mapy od třetí verze. Když se sem kulisa nehodí, zůstane
    // původní kámen, strom nebo keř na stejném políčku.
    function roadside(zone,byRoad){
        const limits={
            zem:[3,1,2,1],pole:[5,3,3,3],hrbitov:[6,1,2,0],snih:[3,2,2,1],
            pustina:[7,3,4,5],pristav:[5,3,3,4],mocal:[3,0,4,1],dul:[0,0,3,0],sopka:[0,0,0,0]
        }[zone]||[0,0,0,0];
        const placed=[[],[],[],[]],spacing=[285,540,470,360];
        return (p,i)=>{
            const k=i-32;
            if(placed[k].length>=limits[k]||k!==0&&!byRoad(p.cell))return false;
            for(const [j,items] of placed.entries())for(const other of items){
                if(Math.hypot(p.x-other.x,(p.y-other.y)*1.6)<(j===k?spacing[k]:165))return false;
            }
            placed[k].push(p);
            return true;
        };
    }
    function dress(props,zone,first,random,area=false,byRoad=null){
        const flames=[],fits=byRoad&&roadside(zone,byRoad);
        const wild=['zem','pole','hrbitov','mocal'].includes(zone);
        for(const p of props){
            const {x,y}=p;
            if(x<40||x>2416||y<30||y>1660)continue;
            const before=p.i,r=random(),near=first&&x<900&&y<690;
            if(near){
                if(p.i===3&&x===192&&y===480)p.i=33;
                if(p.i===5&&x===352&&y===450)p.i=34;
                if(p.i===3&&x===672&&y===270)p.i=35;
            }else if(!area&&p.i===5&&r<.65){
                p.i=r<.2?35:34;
            }else if(!area&&[2,3,4,16,17].includes(p.i)&&r<(wild?.21:.35)){
                p.i=r<.1?33:32;
            }
            if(fits&&p.i!==before&&!fits(p,p.i))p.i=before;
            const pit=p.i==='firepit';
            if(p.i==='forge'||p.i==='foundry'||p.i==='generator'){p.smoke=true;continue;}
            if(!pit&&![7,6,35,17,22].includes(p.i))continue;
            if(!pit&&!(near&&p.i===7)&&random()>(area?.13:zone==='sopka'?.52:p.i===7?.47:.19))continue;
            if(flames.some(f=>Math.hypot((x-f.x)*.69,y-f.y)<294))continue;
            p.fire=.79+random()*.46;
            if(near&&p.i===7)p.fire=1.24;
            if(pit)p.fire=.64;
            flames.push(p);
        }
    }
    function draw(g,im,p,now){
        if(!im)return;
        const {x,y,i,s}=p;
        if(p.smoke)smoke(g,im,x+15*s,y-65*s,.71*s,now/1000+x*.017,true);
        else if(p.fire){
            const dx=i===7?(p.flip?-24:24):i===6?8:0,dy=i===7?-17:i===6?-19:i===35?-27:i===17?-49:i==='firepit'?-24:-14;
            fire(g,im,x+dx*s,y+dy*s,p.fire*s,now,x*.061+y*.003);
        }
    }
    // Pruh mezi poli je stále průchozí. Starý asfalt, pražce i koleje v hlíně se
    // počítají jen při prvním vstupu a nemění generování mapy ani náhodu souboje.
    function tracks(paths,zone,id){
        const cv=document.createElement('canvas');
        cv.width=2640;cv.height=1850;
        const g=cv.getContext('2d');
        g.translate(80,80);
        let seed=127;
        for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
        const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
        const paved=['mesto','pevnost','tovarna','pristav','laborator'].includes(zone);
        const rail=['pristav','dul','tovarna'].includes(zone);
        const white=zone==='snih';
        function stroke(path,w,color){
            g.beginPath();
            for(const a of path)g.lineTo(a.x,a.y);
            g.lineWidth=w;g.strokeStyle=color;g.stroke();
        }
        g.lineJoin='round';g.lineCap='round';
        paths.forEach((list,i)=>{
            const train=rail&&i===0,asphalt=paved&&!train;
            const way=[];
            // Mírné oblouky místo poskakování mezi lichými a sudými řádky.
            for(let j=0;j<list.length-1;j++){
                const a=list[j-1]||list[j],b=list[j],c=list[j+1];
                for(let k=0;k<6;k++){
                    const u=k/6,v=1-u;
                    way.push({x:(v*v*a.x+(1+2*u*v)*b.x+u*u*c.x)/2,y:(v*v*a.y+(1+2*u*v)*b.y+u*u*c.y)/2});
                }
            }
            const shift=(a,v)=>({x:a.x+(i>=2?v:0),y:a.y+(i<2?v*.69:0)});
            const width=i>=2?74:48;
            stroke(way,width+12,'#2d1f142b');
            stroke(way,width+3,white?'#aab4af4a':asphalt?'#665c4bc2':'#654f3444');
            stroke(way,width,asphalt?'#29292cb1':white?'#54525245':'#ab855023');
            for(const side of [-1,1]){
                const edge=way.map(a=>shift(a,side*33));
                if(asphalt){
                    stroke(edge,2,'#191713b5');
                    stroke(way.map(a=>shift(a,side*31)),1.6,'#ccb78c52');
                }
                stroke(way.map(a=>shift(a,side*16)),i>=2?8:6,'#251e1961');
            }
            if(asphalt){
                g.setLineDash([17,11,7,30]);stroke(way,2.4,'#e1c58189');g.setLineDash([]);
            }
            for(const [j,a] of way.entries()){
                if(train&&j%2===0){
                    stroke([shift(a,-27),shift(a,27)],7,'#261e19');
                    stroke([shift(a,-27),shift(a,27)],4,'#70513a');
                }
                if(!asphalt&&j%2===0)for(const d of [-16,16])stroke([shift(a,d-4),shift(a,d+4)],1.4,'#170f0860');
                if(asphalt&&r()<.21){
                    let x=a.x+r()*28-14,y=a.y+r()*19-10;
                    for(let k=0;k<9;k++){
                        const b={x:x+16*r()-9,y:y+10*r()-6};
                        stroke([{x,y},b],1.7,'#13100fe0');x=b.x;y=b.y;
                    }
                }
                if(r()<.145){
                    const d=shift(a,(r()-.5)*68);
                    g.save();g.translate(d.x,d.y);g.scale(1,.51);
                    const grad=g.createRadialGradient(0,0,1,0,0,32);
                    grad.addColorStop(0,'#1c150fa8');grad.addColorStop(1,'#36251a00');
                    g.fillStyle=grad;g.fillRect(-32,-32,64,64);g.restore();
                }
                for(let k=0;k<38;k++){
                    const q=shift(a,(r()-.5)*93);
                    g.fillStyle=r()<.6?'#150d0655':'#e8c99e45';
                    g.fillRect(q.x+14*r()-7,q.y+8*r()-4,.5+r()*3,.5+r()*1.7);
                }
            }
            if(train)for(const side of [-1,1]){
                const a=way.map(v=>shift(v,side*18));
                stroke(a,5,'#2b221d');stroke(a,2.8,'#895d40');stroke(a,1,'#c7ae8c');
            }
        });
        g.resetTransform();
        return cv;
    }
    function air(g,G,zone,now){
        const {left,top,w,h,z}=G,t=now/1000;
        const snow=zone==='snih',toxic=zone==='mocal',hot=zone==='sopka',town=zone==='obec';
        const n=Math.min(170,Math.ceil(w*h/(town?14000:snow?3600:5750)));
        const W=w/z,H=h/z;
        g.save();
        if(!town){
            const drift=.5+.4*Math.sin(t*.32+left*.002);
            const fog=g.createLinearGradient(left,top,left+W*drift,top+H);
            fog.addColorStop(0,toxic?'#81904631':hot?'#bf421728':'#8c979b14');
            fog.addColorStop(.63,'#86766203');fog.addColorStop(1,'#2828351c');
            g.fillStyle=fog;g.fillRect(left-1,top-1,W+2,H+2);
        }
        if(!reduced.matches){
            const breeze=wind(t);
            // Útržky novin a cáry plachet se ve větru převracejí a na chvíli dosednou.
            if(!eco()&&(town||['mesto','tovarna','pristav','pevnost'].includes(zone))){
                for(let j=0;j<4;j++){
                    const a=frac(t*.119+j*.346);
                    const x=left-42+frac((t*44+Math.sin(j+t*1.3)*15+379*j-left)/(W+84))*(W+84);
                    const y=top+frac((j*487+t*10-top)/(H+76))*(H+76)-32;
                    const z=Math.max(0,Math.sin(a*tau))*Math.abs(Math.sin(j+t*3.2))*29;
                    g.save();g.translate(x,y);
                    g.fillStyle='#160f093f';g.fillRect(1,1,9,3);
                    g.translate(0,-z);g.rotate(Math.sin(t*2.7+j)*(.26+z*.035));
                    g.scale(1,.16+.83*Math.abs(Math.sin(3*t+j)));
                    g.fillStyle=j%3?'#ac9774bb':'#533930';g.fillRect(-5,-4,10,7);
                    g.fillStyle='#312b2066';g.fillRect(-4,-2,7,1);g.fillRect(-4,0,5,1);
                    g.restore();
                }
            }
            for(let i=0;i<(eco()?n*.45:n);i++){
                const k=.48+(i%17)/17;
                const x=left-12+frac((i*343.51-left*k+Math.sin(i+t*.83)*12+((t*20-14*Math.cos(.57*t)-24*Math.cos(.31*t))*k))/(W+24))*(W+24);
                const y=top-10+frac((i*179.34-top*k+t*(snow?32:hot?-28:14)*k+Math.sin(t*1.6+i)*7)/(H+20))*(H+20);
                const len=k*(snow?2.45:hot?1.8:1.55);
                g.globalAlpha=(.28+.23*Math.sin(t*1.7+i))*(town?.67:1);
                g.fillStyle=snow?'#fff':hot?'#ffa12a':toxic?'#ddf978':i%4?'#ebd9b7':'#29221e';
                g.fillRect(x,y,len+breeze,len);
            }
        }
        g.restore();
    }
    // Při nečinnosti spouštíme jediný překreslovací snímek. Skrytá mapa pracovní cyklus ukončí.
    function tick(s,E,cs,flame){
        if(s.ambient||document.hidden||reduced.matches)return;
        s.ambient=setTimeout(()=>{
            s.ambient=null;
            if(document.hidden)return;
            if(cs&&cs===window.combatState&&document.getElementById('cv2c'))_cv2Kick(-1);
            else if(E&&E===window._explore3D&&E.running&&!E.inCombat&&!document.getElementById('ve2over')?.dataset.k)ve2Kick(-1);
        },eco()?230:flame?55:121);
    }
    document.addEventListener('visibilitychange',()=>{
        if(!document.hidden){if(window.combatState?.les)_cv2Kick();else if(window._explore3D?.les)ve2Kick();}
    });
    return {dress,draw,fire,smoke,air,tick,tracks};
})();
