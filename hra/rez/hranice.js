// Okraje izometrických map. Směr (dx,dy) míří z hrací plochy.
// Brána, poslední průchozí hex a bod animace za hranicí mají různé souřadnice.
window.PPHranice=(()=>{
    'use strict';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function create({gates,pos,at,id,solid,area,props,lootCells,patrols,cols,rows}){
        const paths=[];
        const right=(cols-1)*64+26,bottom=rows*30;
        function add(gate,last,x,y,dx,dy){
            paths.push({gate,last,x,y,dx,dy,half:dy?80:54});
        }
        for(const [i,g] of gates.entries()){
            const last=at(g.x,i?rows-1:0);
            add(g,solid(last)?g:last,pos(g).x,i?bottom:-14,0,i?1:-1);
        }
        const used=new Set([...lootCells,...patrols.flat()].map(id));
        // V areálech končí silnice v mezerách v plotě. Ve volné krajině
        // hledej nejbližší volný průchod v okolí skutečného konce cesty.
        for(const dx of [-1,1])for(const line of [18,50]){
            const x=dx<0?1:cols-2;
            const y=area?line:line===18?18+Math.round(Math.sin(x*.27)*3):48-Math.round(Math.sin(x*.23)*3);
            const offsets=area?[0,1,-1]:[0,1,-1,2,-2,3,-3,4,-4,5,-5];
            const cell=offsets.map(d=>at(x,y+d)).find(p=>!solid(p)&&!used.has(id(p))&&
                !props.some(o=>o.cell.x===x+dx&&Math.abs(o.cell.y-p.y)<=1));
            if(cell)add(cell,cell,dx<0?26:right,area?line*30:pos(cell).y,dx,0);
        }
        // Kulisy zvenku mohou přesahovat cestu. Skutečné předměty uvnitř
        // zůstávají na svých místech, včetně jejich kolizí a poškození.
        const outside=new Set(props.filter(o=>{
            const p=o.cell;
            if(p.x>=0&&p.x<cols&&p.y>=0&&p.y<rows)return false;
            return paths.some(e=>Math.abs(o.x-e.x)<(e.dx?225:128)&&Math.abs(o.y-e.y)<(e.dy?206:118));
        }));
        return {paths,outside};
    }
    function hit(paths,G,p){
        const x=G.left+p.x/G.z,y=G.top+p.y/G.z;
        return paths.find(e=>{
            const a=x-e.x,b=y-e.y;
            const along=a*e.dx+b*e.dy,across=a*e.dy-b*e.dx;
            return along>=-(e.dy?14:23)&&along<=(e.dy?128:148)&&Math.abs(across)<e.half+5;
        });
    }
    // Pás na zemi pokračuje směrem do stínu. Odstup šipek i šířka odpovídají průchodu.
    function stripe(g,e,t,selected){
        g.save();g.translate(e.x,e.y);g.rotate(Math.atan2(-e.dx,e.dy));
        if(e.dy)g.scale(1,.66);
        const w=e.half;
        const light=g.createLinearGradient(0,-22,0,146);
        light.addColorStop(0,'#83ba4700');light.addColorStop(.14,'#8ed34669');
        light.addColorStop(.37,'#89c75055');light.addColorStop(1,'#93b95800');
        g.fillStyle=light;g.fillRect(-w,-22,2*w,168);
        g.fillStyle='#192416cb';g.fillRect(-w,-2,2*w,5);
        g.fillStyle=selected?'#ecffad':'#bde779';g.fillRect(-w,0,2*w,2);
        for(let i=-1;i<=1;i++){
            const x=i*w*.64;
            for(let j=0;j<2;j++){
                const a=j*14+12+(reduced.matches?0:Math.sin(t*.004)*2.8);
                g.beginPath();g.moveTo(x-10,a);g.lineTo(x,a+7);g.lineTo(x+10,a);
                g.lineJoin='round';g.strokeStyle='#122006bd';g.lineWidth=7;g.stroke();
                g.strokeStyle=selected?'#f0ffb3':j?'#a1cf65':'#d6ff98';g.lineWidth=3.6;g.stroke();
            }
        }
        g.restore();
    }
    function draw(g,G,paths,t,selected){
        for(const e of paths){
            const a=G.point(e.x,e.y),r=165*G.z;
            if(a.x>=-r&&a.y>=-r&&a.x<=G.w+r&&a.y<=G.h+r)stripe(g,e,t,selected===e);
        }
    }
    function arrow(g,e,a,big){
        g.save();g.translate(a.x,a.y);g.rotate(Math.atan2(-e.dx,e.dy));
        g.scale(big?1:1.35,big?1:1.35);
        g.fillStyle='#101808';g.fillRect(-12,-7,24,5);
        g.fillStyle='#b9ee71';g.fillRect(-11,-6,22,3);
        g.beginPath();g.moveTo(-9,-1);g.lineTo(9,-1);g.lineTo(0,8);g.closePath();
        g.strokeStyle='#14200e';g.lineWidth=3;g.stroke();g.fill();g.restore();
    }
    // Pouze poslední krok probíhá mimo síť. Uložená pozice je vždy platné pole.
    function stride(e,start,was,t,stepDuration){
        const end={x:e.x+e.dx*113,y:e.y+e.dy*74};
        const length=Math.hypot(end.x-start.x,(end.y-start.y)*1.9)/65;
        return {outside:e,start,end,was,length,t,duration:reduced.matches?110:length*stepDuration};
    }
    return {create,hit,draw,arrow,stride};
})();
