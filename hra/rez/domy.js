// Vrstevnice z ortografické kamery v tools/les/domy.py. Pořadí odpovídá atlas-domy.js.
window.PPDomy=(()=>{
    'use strict';
    const types=['Plechová dílna','Roubenka','Rozvodna','Cihlový dům','Zasněžený srub'];
    const mix={
        zem:[1,0],pole:[1,3],snih:[4],mesto:[3,0],pevnost:[2,3],tovarna:[0,2],
        pustina:[0,1],dul:[0,1],sopka:[2,0],pristav:[0,3],mocal:[1,0],laborator:[2,0],hrbitov:[3,1]
    };
    const file=(i,wide)=>(wide?'les-dum-siroky-':'les-dum-')+i;
    const textures=(zone,wide)=>(mix[zone]||mix.zem).map(i=>file(i,wide));
    const tiles=[[0,980,20,196,400,224]];
    for(let n=0;n<3;n++)for(let i=0;i<4;i++){
        tiles.push([220*i,270*n,i===0||i===3?26:194,(i<2?142:58)+(n===2?120:0),220,n===2?154:270]);
    }
    tiles.push([0,694,20,30,400,286],[400,694,20,30,400,286],[400,980,20,196,400,224]);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    // Bod v každém obsazeném hexu, společná odolnost celé stěny.
    function attach(houses,zone,cells,pos,objects){
        const models=mix[zone]||mix.zem;
        houses.forEach((h,index)=>{
            const model=models[index%models.length];
            const walls=Array.from({length:4},(_,i)=>({
                key:'d'+index+'s'+i, house:index, side:i, name:types[model], level:0
            }));
            const parts=[];
            for(const q of cells){
                const a=pos(q),x=(a.x-h.centre.x)*(h.flip?-1:1),y=a.y-h.centre.y;
                if(Math.abs(x)>(h.size>1?193:129)||Math.abs(y)>91)continue;
                const side=y>0?(x<0?0:1):(x<0?3:2);
                const wall=walls[side];
                const o={x:q.x,y:q.y,i:36,wall,key:wall.key+'x'+q.x+'y'+q.y,p:{x:a.x,y:a.y,s:1}};
                parts.push(o);objects.push(o);
            }
            h.model={model,walls,parts,gaps:0,fallen:false};
        });
    }
    // Obrys předního průčelí v projekci kamery. Vnitřek a políčka za otvorem zůstávají volná.
    function pick(houses,G,point,u,clear,dist,whole=false){
        for(const h of houses){
            const m=h.model;
            if(!m||m.fallen||h.inside(u)||h.door.x===u.x&&h.door.y===u.y)continue;
            const a=G.point(h.centre.x,h.centre.y);
            const x=(point.x-a.x)/G.z*(h.flip?-1:1)/h.size,y=(point.y-a.y)/G.z/h.size;
            const side=x<0?0:1,base=70-Math.abs(x)*.51;
            const roof=whole&&!m.gaps&&y<base-(m.model===3?151:86)/h.size&&y>-base-(m.model===3?194:132)/h.size;
            if(Math.abs(x)>136||y>base+3||!roof&&(y<base-(m.model===3?151:86)/h.size||m.walls[side].level===2))continue;
            if(!whole&&side===1&&Math.abs(x-90)<23&&y>base-59/h.size)continue;
            let best=null,score=Infinity;
            for(const o of m.parts){
                if(!roof&&o.wall.side!==side||o.gone)continue;
                const d=Math.abs(o.p.x-h.centre.x-x*h.size*(h.flip?-1:1))+dist(u,o)*10+(clear(u,o)?0:500);
                if(d<score){best=o;score=d;}
            }
            if(best)return best;
        }
    }
    function change(h,wall,level,save,release,restore=false){
        const m=h.model;
        if(wall.level>=level||m.fallen)return false;
        save[wall.key]=wall.level=level;
        if(level===2){
            m.gaps++;
            if(m.gaps>=2){
                m.fallen=true;
                for(const w of m.walls)save[w.key]=w.level=2;
            }
            for(const o of m.parts)if(o.wall.level===2&&!o.gone)release(o);
            if(!restore&&!reduced.matches&&!fieldArt.eco())m.drop={t:performance.now(),side:wall.side};
        }
        return level===2;
    }
    function restore(houses,saved,save,release){
        for(const h of houses)if(h.model){
            for(const w of h.model.walls){
                const v=saved?.[w.key];
                if(v===1||v===2)change(h,w,v,save,release,true);
            }
        }
    }
    function tile(g,atlas,n,a=1){
        if(a<=0)return;
        const hd=atlas.naturalWidth===1632&&(atlas.wide?window.PPDvorky:window.PPFasady)?.[atlas.kind];
        const [u,v,x,y,w,h]=hd?hd[n]:tiles[n],k=hd?2:1,scale=(PPTeren.metre*10.6/440)/k;
        g.save();g.globalAlpha*=a;
        g.drawImage(atlas,u,v,w,h,(x-220*k)*scale,(y-315*k)*scale,w*scale,h*scale);
        g.restore();
    }
    // Úlomky s výškou nad zemí a samostatnými stíny. V úsporném režimu stačí změna modelu.
    function debris(g,m,t){
        if(!m.drop)return;
        const k=(t-m.drop.t)/1000;
        if(k>1.16){m.drop=null;return;}
        if(k<0)return;
        const s=m.drop.side,dx=m.fallen?0:[-66,66,66,-66][s],dy=m.fallen?0:s<2?39:-39;
        const span=m.fallen?139:83;
        g.save();
        if(!m.drop.physical)for(let i=0;i<26;i++){
            const a=i*2.39,b=.35+.58*Math.abs(Math.sin(i*3.1)),p=Math.min(1,k/b);
            const x=dx+Math.cos(a)*span*(.21+.79*p),y=dy+Math.sin(a)*span*(.16+.42*p);
            const z=(1-p)*(32+(i*29%65)+p*109);
            g.globalAlpha=.6*(1-p);
            g.fillStyle='#190f0c';g.fillRect(x-5,y,11,3);
            g.save();g.translate(x,y-z);g.rotate(i+7*p);
            g.globalAlpha=1-p*p;
            g.fillStyle=i%2?'#9d7554':'#665343';g.fillRect(-6,-3,11,6);
            g.fillStyle='#c9a47d';g.fillRect(-6,-3,10,1.2);
            g.restore();
        }
        for(let j=0;j<14;j++){
            const v=Math.max(0,Math.min(1,(k-j%3*.081)));
            const x=dx+Math.cos(j*2.8)*span*(.41+.65*v),y=dy+Math.sin(j*2.8)*span*.34-v*(56+j*3);
            const r=19+58*v,c=g.createRadialGradient(x,y,0,x,y,r);
            c.addColorStop(0,'#cbab87');c.addColorStop(1,'#99836a00');
            g.globalAlpha=.52*Math.sin(Math.PI*Math.sqrt(v));g.fillStyle=c;g.fillRect(x-r,y-r,2*r,2*r);
        }
        g.restore();
    }
    function draw(g,h,atlas,front,roof,behind,inside,t){
        const m=h.model;atlas.kind=m.model;atlas.wide=h.size>1;
        g.save();g.translate(h.centre.x,h.centre.y);g.scale(h.flip?-h.size:h.size,h.size);
        if(!front){
            tile(g,atlas,0);
            if(m.fallen)tile(g,atlas,15);
            else for(const i of [3,2])tile(g,atlas,1+i+4*m.walls[i].level,behind.length?.5:1);
        }else{
            if(!m.fallen){
                // Zeslabit jen okolí zakryté postavy, zbytek fasády ponechat.
                const paint=fade=>{
                    // Uzavřený plášť se nasvítí jako celek. Při vstupu přejdeme na samostatné stěny.
                    if(!m.gaps&&roof>.001){
                        g.save();
                        g.globalAlpha*=roof*fade;
                        g.translate(0,-(1-roof)*13);
                        const ready=window.PPLitavaModely?.front(g,h);
                        g.restore();
                        if(ready)return;
                    }
                    for(const i of [0,1]){
                        const a=m.walls[i].level===2?1:m.gaps?(inside?.14:.74):roof;
                        tile(g,atlas,1+i+4*m.walls[i].level,a*fade);
                    }
                    if(!m.gaps)tile(g,atlas,m.walls.some(w=>w.level)?14:13,roof*fade);
                };
                if(!behind.length)paint(1);
                else{
                    paint(.23);
                    g.save();
                    for(const p of behind){
                        const x=(p.x-h.centre.x)*(h.flip?-1:1)/h.size,y=(p.y-h.centre.y)/h.size;
                        g.beginPath();g.rect(-190,-265,380,388);
                        g.ellipse(x,y-38,53,70,0,0,Math.PI*2);
                        g.clip('evenodd');
                    }
                    paint(1);
                    g.restore();
                }
            }
            debris(g,m,t);
        }
        g.restore();
    }
    return {file,attach,change,restore,draw,textures,pick};
})();
