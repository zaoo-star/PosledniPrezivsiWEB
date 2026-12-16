// Poškození kulis a následky výbuchů na obou typech bojiště.
window.PPSkody=(()=>{
    'use strict';
    const events=new WeakMap(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const xy=o=>({x:o.x,y:o.y});
    const same=(a,b)=>a.x===b.x&&a.y===b.y;
    const basic={tree:0,bush:23,log:5,car:7,wall:16,barrel:6,sandbag:5,machine:31,crate:5,fence:19,barricade:19,pipe:19,wreckage:7,wire:19};
    const wood=i=>i<=4||[11,12,19,23,33,34].includes(i);
    const thick=i=>[0,1,7,12,16,31,32,33,35].includes(i)||typeof i==='string'&&i!=='firepit';
    const label=i=>i===36?'stěna domu':i===6?'sudy':i===7?'vrak':i===16||i===32?'zdivo':i===21||i===33?'sloup':i===11||i===34?'značka':wood(i)?'dřevo':'harampádí';
    const eco=()=>reduced.matches||fieldArt.eco();
    // Vedlejší bojiště mají malou obdélníkovou mapu. Nikdy neměnit cíle scénářů ani zvláštní terén.
    function plain(cs){
        const targets=[];
        cs.terrain?.forEach?.((row,y)=>row?.forEach?.((t,x)=>{
            if(t&&Object.hasOwn(basic,t.type)&&!t.indestructible&&!t.objective)targets.push({x,y,i:basic[t.type],t});
        }));
        return {targets,dist:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),
            point:xy,valid:p=>!!cs.terrain[p.y]?.[p.x],
            clear(a,b){
                const n=this.dist(a,b);
                for(let j=1;j<n;j++){
                    const x=Math.round(a.x+(b.x-a.x)*j/n),y=Math.round(a.y+(b.y-a.y)*j/n);
                    if(cs.terrain[y]?.[x]?.blocked)return false;
                }
                return true;
            },breakAt(p,blast){
                if(p.gone)return false;
                if(!blast&&thick(p.i)&&!p.t.chipped){p.t.chipped=true;return false;}
                cs.terrain[p.y][p.x]={type:'empty',debris:p.i};
                return p.gone=true;
            }};
    }
    function queue(cs,where,kind,i,from=null,wait=0){
        if(!events.has(cs))events.set(cs,[]);
        const list=events.get(cs);
        list.push({pos:xy(where),kind,i,from:from&&xy(from),t:performance.now()+wait});
        if(list.length>24)list.shift();
    }
    // Volná střela může zasáhnout kulisu u cíle nebo v prostoru za ním. Směr vybíráme
    // v souřadnicích mapy, takže posun a zoom kamery neovlivní výsledek útoku.
    function stray(field,from,to,close){
        const a=field.point(from),b=field.point(to);
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
        let best=null,score=Infinity;
        for(const p of field.targets){
            if(p.gone||same(p,from)||same(p,to))continue;
            const n=field.dist(p,to);
            if(close?field.dist(p,from)>1||n>1:n>3)continue;
            const c=field.point(p),u=c.x-b.x,v=c.y-b.y;
            const cos=(u*dx+v*dy)/(len*(Math.hypot(u,v)||1));
            if(!close&&(n>1?cos<.6:cos<-.92))continue;
            const d=n*(1.12-.69*cos);
            if(d<score&&field.clear(to,p)){best=p;score=d;}
        }
        return best;
    }
    const fieldFor=cs=>cs.les?PPLes.scenery(cs):plain(cs);
    const volatile=o=>!!o&&(o.t?o.t.explode===true:[6,17,20].includes(o.i));
    const remaining=o=>o.wall?2-o.wall.level:thick(o.i)&&!(o.p||o.t).chipped?2:1;
    const name=o=>o.floor?'Zem':o.box?o.box.kind:o.actor?o.actor.name:o.wall?o.wall.name+' · stěna':o.t?.name||PPTeren.vehicle(o.p)?.name||PPTeren.labels[o.i]||window.PPDvur?.names[o.p?.sprite]||({5:'Kamenný kryt',6:'Výbušné sudy',7:'Vrak auta',11:'Rozcestník',
        13:'Skalisko',14:'Ledový krystal',15:'Kaktus',18:'Náhrobek',22:'Sopečná skála',16:'Cihlová zeď',17:'Nádrže',19:'Zátaras',20:'Chemické nádrže',21:'Pouliční lampa',
        23:'Křoví',31:'Vozík',32:'Zbytky zdi',33:'Sloup vedení',34:'Výstražná tabule',35:'Hromada pneumatik'})[o.i]||'Strom';
    // Náhled i zásah používají stejný výpočet nad dosud nezměněným terénem.
    // První výbuch zasahuje kulisy dle rádiusu události, další přeskakují jen na sousední pole.
    function plan(cs,field,target,radius=1,aimed=false){
        // Běžné bojové útoky už mají vlastní výpočet plošného poškození.
        const objects=aimed&&field.boxes?[...field.targets,...field.boxes]:field.targets;
        const waves=[{p:target,radius,delay:0}],broken=new Map(),cells=new Map();
        const scheduled=new Set(),sections=new Set(),centres=new Map();
        for(const wave of waves){
            const {p,radius:r,delay}=wave;
            for(const q of objects){
                if(q.gone||broken.has(q)||field.dist(p,q)>r||!field.clear(p,q))continue;
                if(q.wall){
                    if(sections.has(q.wall))continue;
                    sections.add(q.wall);
                }
                broken.set(q,delay);centres.set(q,p);
                if(!volatile(q))continue;
                const id=q.x+','+q.y;
                if(scheduled.has(id))continue;
                scheduled.add(id);
                if(same(p,q))wave.source=q;
                else waves.push({p:q,radius:1,source:q,delay:Math.min(620,delay+148)});
            }
            if(!wave.source&&!(aimed&&r>1))continue;
            // Silnější zásah uprostřed, bez násobení při překryvu. Zeď stíní i v kole, kdy sama padne.
            for(let y=p.y-2;y<=p.y+2;y++)for(let x=p.x-2;x<=p.x+2;x++){
                const v={x,y},d=field.dist(p,v);
                if(!field.valid(v)||d>2||!field.clear(p,v))continue;
                const power=d<2?36:18,key=x+','+y;
                if((cells.get(key)?.power||0)<power)cells.set(key,{x,y,power});
            }
        }
        const units=cs.ve2?[{isPlayer:true,team:'player',alive:true,cell:cs.ve2.hero},...cs.enemies]:cs.units;
        const hits=[];
        for(const u of units||[]){
            if(!u.alive)continue;
            const p=cs.ve2?u.cell:u;
            const area=cells.get(p.x+','+p.y);
            if(area)hits.push({u,p,amount:Math.max(1,area.power-Math.min(12,Math.floor((u.defense||0)*.25)))});
        }
        return {waves,broken,cells,hits,centres,total:scheduled.size};
    }
    function detonate(cs,field,pattern,from){
        const {waves,broken,hits,total}=pattern;
        for(const wave of waves){
            const {p,delay,source}=wave;
            queue(cs,p,'blast',source?.i||6,delay?null:from,(from?145:30)+delay);
        }
        let count=0;
        for(const [q,delay] of broken){
            if(!field.breakAt(q,true,pattern.centres?.get(q)))continue;
            count++;
            queue(cs,q,'debris',q.i,null,(from?190:75)+delay);
        }
        // Až po uvolnění půdorysu. Zeď, která ještě drží, se nesmí změnit na průchozí díru.
        for(const {p,radius} of waves){
            field.scorch?.(p,radius);field.shake?.(p,radius);
        }
        if(total>1)cs.log?.push('Řetězový výbuch • počet ohnisek '+total);
        if(count)cs.log?.push('Výbuch ničí okolí · zničené překážky '+count);
        if(!cs.ve2)for(const {u,amount} of hits)hurt(cs,u,amount,'Výbuch');
        (cs.ve2?ve2Kick:_cv2Kick)(2060);
        return count;
    }
    function hurt(cs,u,amount,what){
        if(!u.alive||u.hp<=0)return;
        const loss=Math.min(amount,u.hp);
        u.hp=Math.max(0,u.hp-loss);
        cs.log?.push(what+' • '+u.name+' −'+loss+' HP');
        if(u.hp<=0&&!_tryUndyingSave(u,cs)){
            u.alive=false;
            cs.log?.push('Vyřazení z boje • '+u.name);
        }
        if(u.isPlayer&&cs===window.combatState)state.char.hp=u.hp;
    }
    function blast(cs,target,radius=2,from=null){
        if(!target||!cs?.terrain)return;
        const field=fieldFor(cs);
        return detonate(cs,field,plan(cs,field,target,radius),from);
    }
    function impact(cs,field,o,pattern,from){
        if(pattern)return detonate(cs,field,pattern,from);
        if(o.actor){
            hurt(cs,o.actor,o.amount,'Zásah spojence');
            queue(cs,o,'chip',5,from,144);
            _cv2Kick(1120);
            return true;
        }
        if(o.floor){
            dent(cs.les?.damage||cs,o);
            field.nudge?.(o);
            queue(cs,o,'dust',5,from,144);
            (cs.ve2?ve2Kick:_cv2Kick)(1120);
            return true;
        }
        const broken=field.breakAt(o,false,from);
        cs.log?.push((broken?'Zničeno':'Poškozeno')+' · '+name(o));
        queue(cs,o,broken?'debris':'chip',o.i,from,144);
        (cs.ve2?ve2Kick:_cv2Kick)(1120);
        return broken;
    }
    function miss(cs,from,to,ranged,explosive=false){
        if(!from||!to||!cs?.terrain)return;
        const field=cs.les?PPLes.scenery(cs):plain(cs);
        const p=stray(field,from,to,!ranged);
        const end=p||to;
        if(!ranged&&!p){_kcAttackAnim(from,to,false);return;}
        _kcAttackAnim(from,end,ranged);
        if(explosive||volatile(p))return blast(cs,end,explosive?2:1,from);
        const broken=p&&field.breakAt(p,false,from);
        if(p)cs.log?.push((broken?'Zničeno':'Poškozeno')+' · '+label(p.i));
        queue(cs,end,p?broken?'debris':'chip':'dust',p?.i,ranged?from:null,144);
        _cv2Kick(1120);
        return broken;
    }
    function oval(g,x,y,w,h,c){
        g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
    }
    function point(g,x,y,u,v,c,r){
        g.strokeStyle=c;g.lineWidth=r;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    function patch(g,scale=1){
        g.save();g.scale(scale,scale*.54);
        const d=g.createRadialGradient(0,0,4,0,0,65);
        d.addColorStop(0,'#100c09d1');d.addColorStop(.54,'#17140f96');d.addColorStop(1,'#14110b00');
        g.fillStyle=d;g.fillRect(-65,-65,130,130);
        for(let i=0;i<34;i++){
            const cos=Math.cos(i*13.7),sin=Math.sin(i*13.7),k=27+14*Math.sin(i*12.3);
            point(g,cos*k,sin*k,cos*k*1.72,sin*k*1.72,'#14120f64',i%3+1);
        }
        g.restore();
    }
    function rubble(g,i,seed){
        const timber=wood(i),brick=i===16||i===32;
        const a=timber?['#32251b','#63462e','#846343','#251d19']:brick?['#512d24','#934c33','#615548','#443830']:['#252423','#654130','#414242','#8a7463'];
        oval(g,0,2,32,12,'#100d0b72');
        for(let j=0;j<28;j++){
            const x=Math.sin(21.3*j+seed)*((j%5)+2)*6,y=Math.sin(.71*j+seed)*14;
            g.save();g.translate(x,y);g.rotate(Math.sin(.56*j+seed)*.72);
            const w=timber&&j%4===0?21:3+j%9,h=2+j%5;
            g.fillStyle='#160f0c';g.fillRect(-w/2,-h,w+2,h+2);
            g.fillStyle=a[j%4];g.fillRect(-w/2,-h,w,h);
            g.fillStyle='#f9cd8c65';g.fillRect(-w/2,-h,w,.98);
            g.restore();
        }
        if(i<=4||i===12||i===33){
            for(let j=-4;j<=4;j++)point(g,j*2.7,1,j*2.3,-13-6*Math.cos(j*7.7),a[(j+4)%4],3.7);
            oval(g,0,-13,9,3,'#a67a4d');oval(g,0,-13,6,2,'#674329');
        }
        if(i===6||i===7||i===35){
            g.save();g.translate(-8,-9);g.rotate(-.27);
            oval(g,0,0,19,9,'#171511');oval(g,0,-4,18,8,i===6?'#6c3720':'#30302b');
            oval(g,0,-5,13,5,'#100e0b');g.restore();
            point(g,8,2,19,-18,'#211d19',4);point(g,9,2,19,-18,'#987454',1);
        }
    }
    function marked(g,p){
        g.save();g.translate(p.x,p.y-22*p.s);g.scale(p.s,p.s);
        oval(g,0,0,7,6,'#22160dcc');
        for(let j=0;j<9;j++){
            const x=Math.sin(j*4.3),y=Math.cos(j*4.3);
            point(g,0,0,17*x,16*y,'#190f0c',1.6);point(g,2*x,2*y,9*x,10*y,'#c59865',.86);
        }
        g.restore();
    }
    function dent(data,p){
        const list=data.dents??=[];
        if(list.length>=64)list.shift();
        list.push({...xy(p),seed:Math.random()*40});
    }
    function dents(g,data,point){
        for(const m of data?.dents||[]){
            const p=point(m),s=(p.cw||59)/59;
            const x=p.x+Math.sin(m.seed)*9*s,y=p.y+Math.cos(m.seed)*4*s;
            oval(g,x,y+1.6*s,5.4*s,2.7*s,'#deb88b99');
            oval(g,x,y,5.6*s,2.8*s,'#24190fe3');
            oval(g,x+Math.sin(5*m.seed)*8*s,y+3*s,1.8*s,1.1*s,'#261907da');
        }
    }
    function ground(g,G,cs){
        if(cs.les)return;
        dents(g,cs,p=>G.center(p.x,p.y));
        cs.terrain?.forEach?.((row,y)=>row?.forEach?.((t,x)=>{
            if(t?.debris==null)return;
            const c=G.center(x,y);g.save();g.translate(c.x,c.y);g.scale(c.cw/74,c.cw/74);
            rubble(g,t.debris,x+y*13);g.restore();
        }));
    }
    function draw(g,G,cs,now){
        const list=events.get(cs);
        if(!list)return;
        const atlas=PPLes.art.load('les-ohen'),small=eco();
        for(let j=list.length-1;j>=0;j--){
            const e=list[j],age=now-e.t,blast=e.kind==='blast';
            if(age>(blast?2600:e.kind==='debris'?1930:860)){list.splice(j,1);continue;}
            const b=G.center(e.pos.x,e.pos.y),size=b.cw/59;
            const y=b.y-size*(blast?6:e.kind==='dust'?0:18);
            if(!small)window.PPLitava?.impact(g,e,age,b.x,y,size);
            if(age>(blast?1490:860))continue;
            if(age<0){
                if(!e.from||age< -144||reduced.matches)continue;
                const a=G.center(e.from.x,e.from.y),x1=a.x,y1=a.y-a.cw*.73,k=1+age/144;
                const dx=b.x-x1,dy=y-y1;
                g.save();g.globalCompositeOperation='lighter';
                point(g,x1+dx*Math.max(0,k-.34),y1+dy*Math.max(0,k-.34),x1+dx*k,y1+dy*k,'#fb8129b9',3*size);
                point(g,x1+dx*Math.max(0,k-.15),y1+dy*Math.max(0,k-.15),x1+dx*k,y1+dy*k,'#fff4c2',1.6*size);
                g.restore();continue;
            }
            const f=age/(blast?1490:860);
            g.save();g.translate(b.x,y);g.scale(size,size);
            if(reduced.matches){
                g.globalAlpha=(1-f)*.5;oval(g,0,0,blast?57:19,blast?29:9,'#eea944');g.restore();continue;
            }
            if(blast&&e.i===20)g.filter='hue-rotate(70deg)';
            if(blast&&age<502){
                const k=age/502,r=15+129*Math.sqrt(k);
                g.save();g.scale(1,.55);g.lineWidth=7*(1-k);g.strokeStyle='#e49a52';
                g.globalAlpha=(1-k)*.67;g.beginPath();g.arc(0,0,r,0,7);g.stroke();g.restore();
                const grad=g.createRadialGradient(0,-17,1,0,-23,r);
                grad.addColorStop(0,'#fffcd6');grad.addColorStop(.24,'#ffb22a');grad.addColorStop(.56,'#ff460cb8');grad.addColorStop(1,'#ff4a0000');
                g.save();g.globalCompositeOperation='lighter';g.globalAlpha=(1-k)*.91;g.fillStyle=grad;
                g.fillRect(-r,-r-24,r*2,r*2+30);g.restore();
            }
            if(atlas&&e.kind!=='debris'){
                const n=small?2:blast?10:4;
                for(let l=0;l<n;l++){
                    const k=f*(1.3+.3*Math.cos(l*13))-l*.014;
                    if(k<0||k>1)continue;
                    const x=(10+Math.sqrt(k)*(blast?76:27))*Math.cos(l*4)+k*26;
                    const y=-k*(blast?84:32)+(blast?22:7)*Math.sin(l*8);
                    const w=(blast?66:23)*(1+1.4*k);
                    g.save();g.translate(x,y);g.rotate(l*4+k);
                    g.globalAlpha=Math.sin(k*Math.PI)**.5*(blast?.81:.59);
                    g.drawImage(atlas,blast&&l%3?0:512,512,256,256,-w/2,-w/2,w,w);
                    g.restore();
                }
                if(blast&&f<.57){
                    g.save();g.globalAlpha=1-f/.57;
                    for(let n=0;n<(small?1:4);n++){
                        const frame=(Math.floor(age*.036)+n*11)%32,w=(104+22*Math.cos(n*4)+92*f);
                        g.drawImage(atlas,(frame%8)*96,Math.floor(frame/8)*128,96,128,-w/2+Math.cos(8*n)*33,11-w*.89,w,w);
                    }
                    g.restore();
                }
            }
            const n=small?6:blast?46:e.kind==='dust'?8:22;
            for(let l=0;l<n;l++){
                const k=age/(265+(l*157)%571);
                if(k>=1)continue;
                const gain=blast?1.77:e.kind==='dust'?.52:1;
                const x=Math.sin(47*l+e.pos.x)*(40+l%41)*gain*k;
                const y=Math.cos(l*61)*(l%39)*gain*k-4*k*(1-k)*(23+(l*9)%58)*gain+17*k;
                const r=1+(l*13%5)*.8;
                g.save();g.translate(x,y);g.rotate(k*(6+l%7)+l);g.globalAlpha=1-k*k;
                if(l%3||e.kind==='dust'){
                    g.fillStyle=l%2?'#3b2e23':wood(e.i)?'#a2784b':'#766452';
                    g.fillRect(-r,-r,2*r,r*1.6);g.fillStyle='#ffce8f9e';g.fillRect(-r,-r,r*1.8,.9);
                }else{g.fillStyle=l%2?'#fff0a5':'#ff9b31';g.fillRect(-1,-r,2,2*r);}
                g.restore();
            }
            g.restore();
        }
        if(!list.length)events.delete(cs);
    }
    return {draw,queue,dent,dents,ground,blast,miss,patch,marked,rubble,thick,fieldFor,volatile,remaining,name,plan,impact};
})();
