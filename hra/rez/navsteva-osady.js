// Obsah dialogů procházky. Zprávy zpět nenesou inventář ani změnu výroby.
window.PPDvurOsady=options=>{
    'use strict';
    const {host,tr,dialog,street,show,reset,pic,night}=options;
    const find=id=>host.defs.find(b=>b.id===id);
    const post=data=>parent.postMessage(data,location.protocol==='file:'?'*':location.origin);
    const q=s=>dialog.querySelector(s),detail=q('#detail'),actions=q('#extras');
    const add=(parent,tag,label,cls='')=>{
        const el=document.createElement(tag);el.className=cls;el.textContent=label;parent.append(el);return el;
    };
    const btn=(title,fn,id)=>{
        const b=add(actions,'button',title);b.onclick=fn;if(id)b.dataset.do=id;return b;
    };
    function page(title,note){
        reset();q('h2').textContent=title;q('img').hidden=q('#change').hidden=true;
        detail.textContent=note;actions.replaceChildren();if(!dialog.open)dialog.showModal();
        dialog.scrollTop=0;
    }
    function resident(i){
        const p=host.residents[i];if(!p)return;
        page(p.name,p.role+' · '+tr('Spokojenost ','Happiness ')+p.mood+' %');
        if(p.break)add(detail,'p',tr('Přerušení práce. Chybí jídlo, voda nebo odpočinek.','Work stoppage. Needs food, water or rest.'));
        const send=talk=>post({type:'resident',index:i,ref:p.ref,talk});
        btn(tr('Promluvit','Talk'),()=>send(true),'talk');
        btn(tr('Potřeby a vztahy','Needs and relationships'),()=>send(false),'needs');
        for(const [id,title] of [[p.home,tr('Bydlí','Home')],[p.job,tr('Pracuje','Work')]])if(find(id))
            btn(title+' · '+find(id).name,()=>show(find(id)));
        if(i<host.people.length&&street.visible())btn(tr('Najít v ulicích','Find in the street'),()=>{dialog.close();street.visit(i);},'find');
        btn(tr('Všichni osadníci','All residents'),people);
    }
    function people(){
        page(tr('Osadníci','Residents'),host.residents.length?tr('Vyber obyvatele.','Choose a resident.'):tr('Zatím tu nikdo nebydlí.','Nobody lives here yet.'));
        host.residents.forEach((p,i)=>btn((p.break?'! ':'')+p.name+' · '+p.role,()=>resident(i),'person'));
    }
    function room(b){
        const residents=host.residents.map((p,i)=>({...p,i})).filter(p=>p.job===b.id||p.home===b.id);
        const inside=residents.filter(p=>(p.break||night()&&!p.guard?p.home:p.job)===b.id);
        page(b.name,night()?tr('Večerní návštěva','Evening visit'):tr('Denní směna','Day shift'));
        const c=add(detail,'canvas','','dv-room'),g=c.getContext('2d');
        c.width=640;c.height=398;c.setAttribute('aria-label',b.name);
        const sprites={},cold=['workshop','forge','infirmary','medbay','bunker','generator','storage','foundry'].includes(b.id);
        const draw=(src,...xy)=>{
            let im=sprites[src];
            if(!im){im=sprites[src]=new Image();im.onload=paint;im.src=src;}
            if(im.naturalWidth)g.drawImage(im,...xy);
        };
        const points=[[255,219],[386,235],[310,282],[180,248],[457,269]];
        function paint(){
            if(!c.isConnected)return;
            const poly=(color,...points)=>{
                g.beginPath();for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
                g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#211e1b';g.lineWidth=2;g.stroke();
            };
            g.fillStyle='#100e0c';g.fillRect(0,0,c.width,c.height);
            let seed=92+host.defs.indexOf(b);
            const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
            const stroke=(color,width,x,y,u,v)=>{
                g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
            };
            for(let i=0;i<8;i++)for(let j=0;j<8;j++){
                const x=320+(i-j)*36,y=110+(i+j)*17;
                poly((i+j)%2?cold?'#484846':'#765238':cold?'#3e4242':'#64462f',x,y,x+36,y+17,x,y+34,x-36,y+17);
                for(let k=0;k<23;k++){
                    const u=random(),v=random(),a=x+(u-v)*36,h=y+(u+v)*17;
                    const len=cold?2:Math.min(1-u,.38)*36;
                    stroke(k%3?'#230f094c':'#d7c69835',1,a,h,a+len,h+len*.47);
                }
                if(!cold)stroke('#392416',1.8,x-18,y+8.5,x+18,y+25.5);
            }
            for(const side of [-1,1])for(let i=0;i<8;i++){
                const x=320+side*i*36,y=110+i*17;
                poly(i%2?'#4b4032':'#594b3b',x,y,x+side*36,y+17,x+side*36,y-77,x,y-94);
                for(let k=0;k<28;k++){
                    const u=side*random()*35,v=y+Math.abs(u)*.47-random()*91;
                    stroke(k%3?'#1e141295':'#d3a26651',1,x+u,v,x+u,v-random()*15);
                }
                for(let h of [0,76,93])stroke('#241a12',5,x,y-h,x+side*36,y+17-h);
                if([1,4,7].includes(i))poly('#201b17',x,y,x+side*5,y+3,x+side*5,y-94,x,y-97);
            }
            for(const side of [-1,1]){
                const x=320+side*56;
                g.fillStyle='#241d17';g.fillRect(x-14,84,28,44);
                g.fillStyle=night()?'#434039':'#a69065';g.fillRect(x-10,88,20,36);
                stroke('#312818',3,x,88,x,124);stroke('#312818',3,x-12,106,x+12,106);
                PPPatina.shade(g,x,114,73,81,night()?'#ff9b2721':'#fcca8245');
                PPPatina.shade(g,320+138*side,220,108,33,'#0e0908ad');
            }
            draw('les-interier.webp',host.defs.indexOf(b)%2*800,cold?800:0,800,800,-44,-225,728,728);
            for(const [i,p] of inside.slice(0,5).entries()){
                const [x,y]=points[i],role=host.people[p.i],name=({warrior:'hlidka',medic_npc:'lecitel',trader_npc:'kupec'})[role]||'tulak';
                g.fillStyle='#100f0cbc';g.beginPath();g.ellipse(x,y,28,12,0,0,7);g.fill();
                draw('les-tvor-'+name+'.webp',0,128*(i%2),128,128,x-85,y-130,170,170);
            }
            const shade=g.createRadialGradient(320,175,24,320,175,335);
            shade.addColorStop(0,night()?'#ffaf493d':'#f6cf9118');shade.addColorStop(1,night()?'#080d1bca':'#100c0857');
            g.fillStyle=shade;g.fillRect(0,0,c.width,c.height);
        }
        paint();
        c.onclick=e=>{
            const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*640/r.width,y=(e.clientY-r.top)*398/r.height;
            const nearest=inside.slice(0,5).map((p,i)=>[p.i,Math.hypot(points[i][0]-x,points[i][1]-y-47)]).sort((a,b)=>a[1]-b[1])[0];
            if(nearest?.[1]<75)resident(nearest[0]);
        };
        if(!inside.length)add(detail,'p',tr('Uvnitř je ticho.','It’s quiet inside.'));
        for(const p of residents)btn(p.name+' · '+(inside.includes(p)?tr('Tady','Here'):tr('Najít','Find')),()=>resident(p.i),'person');
        btn(tr('Vyjít ven','Step outside'),()=>show(b),'outside');
    }
    function plan(b){
        const layout=street.layout(),styles={...host.styles},original=layout[b.id];
        if(!Number.isInteger(original))return;
        page(b.name,tr('Klepni na parcelu. U obsazené se budovy prohodí.','Tap a plot. Occupied plots swap buildings.'));
        const map=add(detail,'div','','dv-grid'),note=add(detail,'div','','dv-read');
        let target=original;
        function preview(){
            const other=find(Object.keys(layout).find(k=>layout[k]===target));
            note.textContent=String.fromCharCode(65+target%7)+(1+Math.floor(target/7))+' · '+(other?.name||tr('Volná parcela','Empty plot'));
            for(const [n,el] of [...map.children].entries())el.classList.toggle('on',target===n);
            const style=styles[target];
            trail.classList.toggle('on',style==='both'||style==='path');
            flowers.classList.toggle('on',style==='both'||style==='flowers');
        }
        for(let i=0;i<49;i++){
            const item=Object.keys(layout).find(k=>layout[k]===i),el=add(map,'button',item?'':'+');
            el.setAttribute('aria-label',String.fromCharCode(65+i%7)+(1+Math.floor(i/7))+' '+(find(item)?.name||tr('Volno','Free')));
            if(item)el.style.backgroundImage='url('+pic(item)+')';
            el.onclick=()=>{target=i;preview();};
        }
        function style(one,other){
            const s=styles[target];
            if(s===one)delete styles[target];else styles[target]=s==='both'?other:s===other?'both':one;
            preview();
        }
        const trail=btn(tr('Pěšina','Footpath'),()=>style('path','flowers'),'path');
        const flowers=btn(tr('Záhon','Flower bed'),()=>style('flowers','path'),'flowers');
        btn(tr('Uložit plán','Save plan'),()=>{
            const old=Object.keys(layout).find(k=>layout[k]===target);
            if(old)layout[old]=original;layout[b.id]=target;
            post({type:'town-plan',layout,styles});dialog.close();
            Object.assign(host,{layout,styles});street.update();street.locate(b.id);
        },'save').className='gold';
        btn(tr('Zrušit','Cancel'),()=>show(b),'cancel');preview();
    }
    function building(b,built,pending){
        q('img').hidden=q('#change').hidden=false;actions.replaceChildren();
        if(built){
            const outdoor=['garden','farmland','firepit','water','well','wall','solar','monument','windmill_power','turret'].includes(b.id);
            if(!outdoor)btn(tr('Vstoupit','Enter'),()=>room(b),'enter');
            else host.residents.forEach((p,i)=>{if(p.job===b.id||p.home===b.id)btn(p.name,()=>resident(i),'person');});
        }
        if(built||pending)btn(tr('Parcela a okolí','Plot and grounds'),()=>plan(b),'plan');
    }
    return {resident,building,people};
};
