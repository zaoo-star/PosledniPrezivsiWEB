// Herní škody na kulisách. Zdraví jednotek, odměny a cenu akce řeší výhradně původní boj.
window.PPSkody=(()=>{
    'use strict';
    const events=new WeakMap(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const xy=o=>({x:o.x,y:o.y});
    const same=(a,b)=>a.x===b.x&&a.y===b.y;
    const basic={tree:0,bush:23,log:5,car:7,wall:16,barrel:6,sandbag:5,machine:31,crate:5,fence:19};
    const wood=i=>i<=4||[11,12,19,23,33,34].includes(i);
    const thick=i=>[0,1,7,12,16,31,32].includes(i);
    const label=i=>i===6?'sudy':i===7?'vrak':i===16||i===32?'zdivo':i===21||i===33?'sloup':i===11||i===34?'značka':wood(i)?'dřevo':'harampádí';
    const eco=()=>reduced.matches||fieldArt.eco();
    // Vedlejší bojiště mají malou obdélníkovou mapu. Nikdy neměnit cíle scénářů ani zvláštní terén.
    function plain(cs){
        const targets=[];
        cs.terrain?.forEach?.((row,y)=>row?.forEach?.((t,x)=>{
            if(t&&Object.hasOwn(basic,t.type)&&!t.indestructible&&!t.objective)targets.push({x,y,i:basic[t.type],t});
        }));
        return {targets,dist:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)),
            point:xy,clear:()=>true,breakAt(p,blast){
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
    function blast(cs,target,radius=2,from=null){
        if(!target||!cs?.terrain)return;
        const field=cs.les?PPLes.scenery(cs):plain(cs);
        const todo=[{p:target,radius,wait:from?145:30}],visited=new Set();
        let count=0;
        // Fronta je omezená počtem původních sudů. Každý se smí rozpadnout jen jednou.
        for(const {p,radius:r,wait} of todo){
            queue(cs,p,'blast',6,p===target?from:null,wait);
            field.scorch?.(p);
            const affected=field.targets.filter(q=>!q.gone&&!visited.has(q)&&field.dist(p,q)<=r&&field.clear(p,q));
            for(const q of affected){
                visited.add(q);
                if(!field.breakAt(q,true))continue;
                count++;
                queue(cs,q,'debris',q.i,null,wait+45);
                if(q.i===6&&!same(q,p))todo.push({p:q,radius:1,wait:Math.min(620,wait+148)});
            }
        }
        if(count)cs.log?.push('Výbuch ničí okolí · zničené překážky '+count);
        _cv2Kick(1850);
        return count;
    }
    function miss(cs,from,to,ranged,explosive=false){
        if(!from||!to||!cs?.terrain)return;
        const field=cs.les?PPLes.scenery(cs):plain(cs);
        const p=stray(field,from,to,!ranged);
        const end=p||to;
        if(!ranged&&!p){_kcAttackAnim(from,to,false);return;}
        _kcAttackAnim(from,end,ranged);
        if(explosive||p?.i===6)return blast(cs,end,explosive?2:1,from);
        const broken=p&&field.breakAt(p,false);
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
    function ground(g,G,cs){
        if(cs.les)return;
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
            if(age>(blast?1490:860)){list.splice(j,1);continue;}
            const b=G.center(e.pos.x,e.pos.y),size=b.cw/59;
            const y=b.y-size*(blast?6:18);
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
    return {draw,ground,blast,miss,patch,marked,rubble,thick};
})();
