// Půdorys areálu je společný pro grafiku, trasy hlídek, překážky a mapku.
window.PPDvur=(()=>{
    'use strict';
    const paved=zone=>['tovarna','laborator','mesto','pevnost'].includes(zone);
    const scrap=loc=>cv2SceneFor(loc)==='srot';
    const ground=zone=>paved(zone)&&zone!=='laborator'?'les-areal':'les-'+zone;
    const crossings=[18,50],streets=[13,24];
    function lane(p){
        return crossings.some(y=>Math.abs(p.y-y)<=1)||
            streets.some(x=>Math.abs(p.x+(p.y&1)*.5-x)<=1);
    }
    function surface(c,zone,gates,random){
        const g=c.getContext('2d');
        g.save();g.translate(80,80);
        // Jedna obslužná silnice mezi sklady a dvě příjezdové ulice.
        for(const x of streets)PPPatina.street(g,random,x*64,-10,0,1700,136,18);
        for(const y of crossings){
            if(y===18&&zone==='tovarna')continue;
            PPPatina.street(g,random,0,y*30,2480,0,98,19);
        }
        if(zone==='tovarna'){
            // Koleje v jedné ose s volným průjezdem, včetně přejezdů.
            const y=540;
            g.fillStyle='#271f1ac9';g.fillRect(0,y-23,2480,46);
            for(let x=0;x<2480;x+=21){
                g.fillStyle='#140d0aa8';g.fillRect(x,y-20,13,44);
                g.fillStyle=random()>.45?'#634b3b':'#594638';g.fillRect(x,y-21,11,42);
                g.fillStyle='#b295714f';g.fillRect(x,y-21,2,42);
                for(const sign of [-1,1]){
                    g.fillStyle='#171410';g.fillRect(x+3,y+sign*16,4,2);
                }
            }
            for(const x of streets){
                for(let j=-2;j<3;j++){
                    g.fillStyle=j%2?'#715d49':'#584d40';g.fillRect(x*64-52,y+j*10-4,104,9);
                }
            }
            for(const sign of [-1,1]){
                g.fillStyle='#130f0df0';g.fillRect(0,y+sign*12-1,2480,5);
                g.fillStyle='#937661';g.fillRect(0,y+sign*12-2,2480,3);
                g.fillStyle='#e7d4b8aa';g.fillRect(0,y+sign*12-2,2480,1);
            }
        }
        // Vybledlé čáry, šmouhy pneumatik a olej podél kolejí.
        if(zone==='tovarna'){
            for(let x=45;x<2460;x+=95){
                if(streets.some(v=>Math.abs(x-v*64)<93))continue;
                for(const y of [491,589]){
                    g.fillStyle='#d7ac5b85';g.fillRect(x,y,62,2);
                    if(random()<.63)PPPatina.shade(g,x,y,48,20,'#14110dad');
                }
            }
            for(let i=0;i<1200;i++){
                g.fillStyle=i%2?'#9c7e545b':'#14130fe0';
                g.fillRect(random()*2472,540+(random()-.5)*53,1+random()*4,1+random()*2);
            }
        }
        const fence=PPPatina.fence;
        for(const [j,Y] of [-14,1710].entries()){
            const x=gates[j].x*64+(gates[j].y&1)*32;
            fence(g,26,Y,x-82,Y);fence(g,x+82,Y,2458,Y);
            g.fillStyle='#291e16';g.fillRect(x-82,Y-6,164,9);
            for(let i=0;i<8;i++){
                g.fillStyle='#cf9d47aa';g.beginPath();const xx=x-81+i*20;
                g.moveTo(xx,Y-5);g.lineTo(xx+9,Y-5);g.lineTo(xx+16,Y+2);g.lineTo(xx+7,Y+2);g.fill();
            }
        }
        for(const x of [26,2458]){
            for(const [a,b] of [[-14,480],[600,1440],[1560,1710]])fence(g,x,a,x,b);
        }
        g.restore();
    }

    // Stará uložená bitva používá původní rozložení. Nová pole nemají neprůchozí
    // objekty pod střechou, v průjezdu ani před východem.
    function arrange({loc,zone,revision,at,all,valid,block,solid,prop,props,random,pick,dist,houses,gates,home,reserved}){
        const yard=scrap(loc),wide=revision>=6;
        for(let y=0;y<57;y++){block(0,y);block(38,y);}
        const limits=new Map([[21,zone==='mesto'?6:zone==='laborator'?2:4],[33,2],[17,yard?2:5],[20,5],[16,8],[32,9],[7,yard?18:7],[6,12],[34,4],[35,9],[31,8]]);
        const used=new Map();
        const high=i=>[16,17,20,21,32,33,7].includes(i)||typeof i==='string';
        function place(i,p,size=1,sprite=null){
            const arrival=revision>=5&&yard&&sprite===0&&p.x===5&&p.y===15;
            if(!valid(p)||p.x<1||p.x>37||p.y<1||p.y>55||solid(p)||!arrival&&reserved(p))return false;
            const x=64*p.x+32*(p.y&1),y=30*p.y;
            const large=high(i)||sprite!=null&&sprite>=6;
            if(!arrival&&houses.some(h=>Math.abs(x-h.centre.x)<(wide?(large?314:244):(large?215:173))&&
                Math.abs(y-h.centre.y)<(wide?(large?210:129):(large?152:106))))return false;
            if(gates.some(q=>dist(q,p)<4)||!arrival&&dist(p,home)<3)return false;
            if((used.get(i)||0)>=(limits.get(i)??Infinity)&&sprite==null)return false;
            const spacing=i===21?575:i===33?510:i===17||i===20?430:
                i===6||i===16||i===32?240:i===7?178:145;
            for(const q of props){
                const d=Math.hypot(x-q.x,(y-q.y)*1.58);
                if(wide&&d<(large&&high(q.i)?(yard?197:262):large||high(q.i)?159:95))return false;
                if(d<(large||high(q.i)?123:78)||q.i===i&&d<spacing)return false;
                if((i===33||i===21)&&(q.i===33||q.i===21)&&d<475)return false;
                if((i===16||i===32)&&(q.i===16||q.i===32)&&d<235)return false;
            }
            prop(i,p.x,p.y,size);
            const o=props.at(-1);
            if(sprite!=null)o.sprite=sprite;
            o.flip=random()<.5;
            used.set(i,(used.get(i)||0)+1);
            return true;
        }
        for(const g of gates)prop(11,g.x-1,g.y,.86);
        // Světla stojí na krajnici vždy u konkrétního přejezdu nebo příjezdu.
        const poles=[[11,16],[26,20],[11,48],[26,52],[15,34],[22,4]];
        for(const [x,y] of poles)place(21,at(x,y),.92);
        if(yard){
            // Příjem aut u příjezdu, třídění jižně od kolejí, lis a expedice v zadní části.
            for(const [x,y,k] of [[revision>=5?5:4,15,0],[revision>=5?10:9,revision>=5?13:14,6],[9,21,2],wide?[6,26,1]:[5,24,1],[4,21,5],[8,7,4],
                ...(wide?[[17,3,6],[32,32,7]]:[]),[2,3,8],[8,3,1],[10,9,3],[16,9,8],[20,9,8],[20,15,4],[29,20,7],[32,23,2],
                [27,25,2],[30,28,5],[35,34,4],[15,35,3],[18,37,8],[33,48,1],[4,46,3],[10,53,0]]){
                place(k<3?7:k===5?35:31,at(x,y),.95,k);
            }
        }else{
            const special=/station|radar|tower|radio/.test(loc.id)?'comms':/gas_station|motel|shop/.test(loc.id)?'trade_caravan_hub':null;
            const anchors=({tovarna:['foundry','storage','generator','forge'],mesto:['market','workshop','storage','comms'],
                pevnost:['bunker','tower','comms','storage'],laborator:['medbay','cryo','generator','storage']})[zone];
            if(anchors)for(const [i,[x,y]] of [[4,22],[19,10],[34,29],[17,40]].entries())place(i===0&&special?special:anchors[i],at(x,y),1.04);
        }
        const choices=yard?[7,7,35,5,5,31,6,5,32,17,7,35,5,31]:
            ({mesto:[7,7,6,5,5,16,32,35,34,33,5],tovarna:[17,31,6,7,5,5,16,32,33,35,5],
            laborator:[20,5,5,31,32,6,16,17,5],pevnost:[16,32,6,7,13,33,5,5,35,17]})[zone];
        const candidates=all.filter(p=>!solid(p)&&!reserved(p));
        for(let i=candidates.length-1;i>0;i--){
            const j=Math.floor(random()*(i+1));
            [candidates[i],candidates[j]]=[candidates[j],candidates[i]];
        }
        for(const p of candidates){
            if(props.length>=(wide?(yard?82:86):(yard?99:128)))break;
            if(yard&&p.x<12&&p.y<25)continue;
            const i=pick(choices);
            if((used.get(i)||0)>=(limits.get(i)??44))continue;
            const sprite=yard?(i===35?5:i===31?pick([3,4]):i===7?pick([0,1,2]):null):null;
            place(i,p,(i===7&&sprite==null?.58:.76)+random()*.17,sprite);
        }
        if(revision>=5&&yard){
            // Původní číslo výřezu zůstává kvůli kompatibilitě se slisovanými vraky.
            const cars=props.filter(p=>p.i===7&&p.sprite!==2);
            cars.forEach((car,i)=>{car.bodyType=i%4;});
        }
        // Za plotem končí hrací plocha. Další kulisy tam nezakrývají krajní pole.
        for(let j=0;j<2;j++)for(let x=0;x<39;x+=2){
            if(Math.abs(x-gates[j].x)<2)continue;
            prop(pick([13,5,3,35]),x,j?61:-3,.48+random()*.3);
        }
    }

    // Výřezy z jedné společné sady. Střed podvozku leží na středu příslušného pole.
    const crops=[[9,41,405,316,117],[427,38,402,324,129],[843,52,401,311,158],
        [13,425,399,332,119],[415,411,422,355,134],[875,407,356,338,55],
        [3,782,409,438,236],[415,782,406,445,201],[835,805,414,425,170]];
    const names=['Vrak auta','Vrak dodávky','Slisované vraky','Ocelové trubky','Kontejner se šrotem','Pneumatiky','Bagr s magnetem','Lis na auta','Kontejner'];
    function paint(g,o,atlas){
        const {x,y,s,i,sprite}=o;
        if(sprite!=null&&atlas){
            const [sx,sy,sw,sh,width]=crops[sprite];
            const w=width,h=w*sh/sw;
            g.save();g.translate(x,y);
            if(o.flip)g.scale(-1,1);
            PPPatina.shade(g,0,1,w*.69,w*.29,'#090905ed');
            g.drawImage(atlas,sx,sy,sw,sh,-w*(sprite===6?.424:.5),-h+w*(sprite===6?.267:sprite===7?.251:.226),w,h);
            g.restore();return true;
        }
        if(i!==21)return false;
        // Ve dne nesvítí. Rameno míří k vozovce.
        const hour=state.time?.hours??12,lit=hour<6||hour>=20;
        g.save();g.translate(x,y);g.scale(o.cell.x===11||o.cell.x===22?1.32:-1.32,1.32);
        g.fillStyle='#171614';g.fillRect(-6,-9,12,10);
        g.fillStyle='#70644e';g.fillRect(-5,-10,10,3);
        for(const [c,a,b] of [['#171616',0,6],['#675f53',-1,3],['#aa9b80',-2,1]]){
            g.strokeStyle=c;g.lineWidth=b;g.lineJoin='round';
            g.beginPath();g.moveTo(a,-6);g.lineTo(a,-102);g.lineTo(9+a,-112);g.lineTo(34+a,-106);g.stroke();
        }
        g.fillStyle='#262524';g.translate(34,-106);g.rotate(.26);
        g.fillRect(-11,-4,23,8);g.fillStyle=lit?'#ffe9ac':'#aaa186';g.fillRect(-8,1,17,3);
        if(lit){g.globalCompositeOperation='screen';PPPatina.shade(g,0,3,44,31,'#ffb640ae');}
        g.restore();return true;
    }
    return {paved,ground,scrap,lane,arrange,surface,paint,names};
})();
