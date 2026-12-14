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
        const t=now*.001+phase,flow=wind(now*.001);
        const f=.95+Math.sin(10*t)*.079+.04*Math.sin(t*21.43)+Math.sin(3*t)*.1;
        g.save();g.translate(x,y);g.scale(k,k);
        smoke(g,im,0,-18,1,t);
        g.globalCompositeOperation='screen';
        glow(g,4,-3,103*f,43*f,'#ff9b37ce','#fc540656');
        glow(g,4,-28,59*f,68*f,'#ff6615b4','#eb440343');
        g.globalCompositeOperation='source-over';
        for(let j=0;j<3;j++){
            const l=j===2?1:j===1?.71:.55,p=j===2?0:j===1?-13:12;
            const a=Math.floor((t*(j===1?22:26)+11*j)%32),w=(52+j*4)*l,h=(90+Math.sin(t*8+j)*12)*l*f;
            g.save();g.translate(p,4-Math.abs(p)*.18);g.transform(1,0,-.21*flow,1,0,0);
            g.drawImage(im,a%8*96,Math.floor(a/8)*128,96,128,-w/2,-h,w,h);g.restore();
        }
        g.globalCompositeOperation='lighter';
        glow(g,0,-12,34,19,'#ffca56c9','#ff6b0a52');
        for(let j=0;j<(eco()?5:18);j++){
            const v=frac(t*(.57+j*.013)+j*.66),height=v*(59+j*3);
            const xx=(flow+.15)*v*v*50+Math.cos(6*v+2.318*j)*(8+v*6);
            g.fillStyle=j%3?'#ff8b23':'#ffd470';
            g.save();g.globalAlpha*=Math.sin(Math.PI*v);
            g.fillRect(xx,-height,1.3,1+(j%3));g.restore();
        }
        g.restore();
    }
    // Přidělit efekty jen existujícím překážkám. Kolem východů a dveří nevzniká žádná nová kolize.
    function dress(props,zone,first,random){
        const flames=[];
        const wild=['zem','pole','hrbitov','mocal'].includes(zone);
        for(const p of props){
            const {x,y}=p;
            if(x<40||x>2416||y<30||y>1660)continue;
            const r=random(),near=first&&x<900&&y<690;
            if(near){
                if(p.i===3&&x===192&&y===480)p.i=33;
                if(p.i===5&&x===352&&y===450)p.i=34;
                if(p.i===3&&x===672&&y===270)p.i=35;
            }else if(p.i===5&&r<.65){
                p.i=r<.2?35:34;
            }else if([2,3,4,16,17].includes(p.i)&&r<(wild?.21:.35)){
                p.i=r<.1?33:32;
            }
            const pit=p.i==='firepit';
            if(p.i==='forge'||p.i==='foundry'||p.i==='generator'){p.smoke=true;continue;}
            if(!pit&&![7,6,35,17,22].includes(p.i))continue;
            if(!pit&&!(near&&p.i===7)&&random()>(zone==='sopka'?.52:p.i===7?.47:.19))continue;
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
            const dx=i===7?-19:i===6?8:0,dy=i===7?-24:i===6?-19:i===35?-33:i==='firepit'?-24:-14;
            fire(g,im,x+dx*s,y+dy*s,p.fire*s,now,x*.061+y*.003);
        }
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
            fog.addColorStop(0,toxic?'#81904631':hot?'#bf421728':'#8c979b2f');
            fog.addColorStop(.63,'#86766203');fog.addColorStop(1,'#2828351c');
            g.fillStyle=fog;g.fillRect(left-1,top-1,W+2,H+2);
        }
        if(!reduced.matches){
            const breeze=wind(t);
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
        },eco()?162:flame?45:89);
    }
    document.addEventListener('visibilitychange',()=>{
        if(!document.hidden){if(window.combatState?.les)_cv2Kick();else if(window._explore3D?.les)ve2Kick();}
    });
    return {dress,draw,fire,smoke,air,tick};
})();
