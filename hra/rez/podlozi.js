// Materiál se zapeče do existujícího podkladu jednou. Vykreslení nečte pixely displeje.
// Při selhání stažení nebo v úsporném režimu dál funguje původní terén.
window.PPPodlozi=(()=>{
    'use strict';
    const src=new URL('podlozi.webp',document.currentScript.src).href;
    const plans=new WeakSet();
    let atlas=null;
    function prepare(){
        if(atlas)return atlas;
        atlas=new Image();atlas.decoding='async';
        atlas.onload=()=>{window.ve2Kick?.(250);window._cv2Kick?.(250)};
        atlas.src=src;return atlas;
    }
    const limited=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    function rng(name){
        let s=7139;
        for(const a of name)s=Math.imul(s^a.charCodeAt(0),16777619)>>>0;
        return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
    }
    const styles={
        // Podklad, krytí, vegetace, druhý materiál, průměr
        zem:[3,.56,.58,0,290],pole:[3,.57,.45,0,325],hrbitov:[2,.42,.49,0,260],
        mocal:[3,.51,.5,0,264],snih:[1,.11,.08,3,259],pristav:[2,.43,.27,3,262],
        mesto:[1,.62,.18,0,300],pevnost:[1,.51,.2,3,285],tovarna:[1,.63,.24,3,314],
        laborator:[1,.16,.07,1,320],dul:[1,.27,.25,3,285],sopka:[1,.29,.12,3,244],
        pustina:[3,.45,.12,1,315],osada:[3,.69,.52,0,292],obec:[3,.4,.32,0,306]
    };
    // Oříznuté čtvrtiny atlasu. Přechody povrchů netvoří opakující se mřížku.
    function brush(id,choice){
        const c=document.createElement('canvas');c.width=392;c.height=224;
        const g=c.getContext('2d'),n=atlas.naturalWidth/2,v=atlas.naturalHeight/2;
        g.drawImage(atlas,n*(id%2)+8+(choice%2)*98,v*Math.floor(id/2)+8+(choice>>1)*98,n-118,v-118,0,0,c.width,c.height);
        g.scale(1,c.height/c.width);
        const mask=g.createRadialGradient(196,196,40,196,196,194);
        mask.addColorStop(0,'#000');mask.addColorStop(.42,'#000e');mask.addColorStop(.75,'#0008');mask.addColorStop(1,'#0000');
        g.globalCompositeOperation='destination-in';g.fillStyle=mask;g.fillRect(0,0,392,392);
        return c;
    }
    function stamp(g,zone,seed,x0,y0,w,h){
        const r=rng(seed),[a,mix,amount,b,width]=styles[zone]||styles.pustina;
        const brushes=new Map();
        function patch(i,x,y,d,opacity){
            const f=Math.floor(4*r()),key=f*4+i;
            if(!brushes.has(key))brushes.set(key,brush(i,f));
            g.save();g.globalAlpha=opacity;g.translate(x,y);
            if(i!==2)g.transform(r()<.5?1:-1,r()*.34-.17,0,.92+r()*.21,0,0);
            g.drawImage(brushes.get(key),-d*.5,-d*.295,d,d*.59);g.restore();
        }
        // Na průzkumné mapě se vkládá pod stopy, ve městě přes holou zem.
        function patches(){
            for(let y=y0;y<y0+h+60;y+=width*.26){
                for(let x=x0;x<x0+w+90;x+=width*.47){
                    const d=width*(.85+r()*.38);
                    patch(a,x+(r()-.5)*95,y+(r()-.5)*37,d,mix*(.68+.31*r()));
                }
            }
        }
        function clusters(){
            for(let j=0;j<w*h/24000;j++){
                const x=x0+r()*w,y=y0+r()*h;
                const f=.5+.5*r(),k=135+140*r();
                const opacity=amount*f*(.67+.34*Math.sin(x/170+y/93));
                for(let i=0;i<3;i++)patch(b,x+(r()-.5)*196,y+(r()-.5)*97,k,opacity);
            }
        }
        if(g.globalCompositeOperation==='destination-over'){clusters();patches()}
        else {patches();clusters()}
        for(const c of brushes.values()){c.width=1;c.height=1}
    }
    function bake(canvas,zone,id){
        if(!canvas||plans.has(canvas)||limited()||!prepare().naturalWidth)return;
        plans.add(canvas);
        const g=canvas.getContext('2d');
        g.save();
        try{
            g.resetTransform();g.globalCompositeOperation='destination-over';
            stamp(g,zone,id,0,0,canvas.width,canvas.height);
            return true;
        }finally{g.restore()}
    }
    function cobbles(g){
        const im=prepare();if(!im.naturalWidth)return null;
        const c=document.createElement('canvas');c.width=280;c.height=143;
        const w=im.naturalWidth/2,h=im.naturalHeight/2;
        c.getContext('2d').drawImage(im,6,h+7,w-12,h-14,0,0,c.width,c.height);
        return g.createPattern(c,'repeat');
    }
    function town(m){
        const canvas=m.ground;
        if(!canvas||plans.has(canvas)||limited()||!prepare().naturalWidth)return;
        plans.add(canvas);
        const g=canvas.getContext('2d');
        g.save();
        try{
            g.setTransform(1,0,0,1,1760,140);
            // Kameny končí na okraji ulic, voda a mosty zůstávají volné.
            const [a,b]=[-60,100].map(i=>PPMestoPlan.project(i,PPMestoPlan.river)),h=1.62;
            g.beginPath();g.rect(-1760,-140,3520,1900);
            g.moveTo(a.x+42*h,a.y-21*h);g.lineTo(b.x+42*h,b.y-21*h);g.lineTo(b.x-42*h,b.y+21*h);g.lineTo(a.x-42*h,a.y+21*h);
            g.closePath();g.clip('evenodd');
            stamp(g,'obec','litava',-1760,-140,3520,1900);
            g.beginPath();
            for(const p of m.cells)if(p.road&&!p.asphalt||p.plaza||p.building?.id){
                g.moveTo(p.x-43,p.y);g.lineTo(p.x,p.y-21.5);
                g.lineTo(p.x+43,p.y);g.lineTo(p.x,p.y+21.5);g.closePath();
            }
            g.globalAlpha=.72;g.fillStyle=cobbles(g);g.fill();
            g.globalAlpha=1;
            const r=rng('dlazba');
            // Polámané kameny a listí u kraje, obrys kruhu kolem kašny.
            for(const p of m.cells){
                if(!p.building)continue;
                const prop=typeof p.building.art==='number';
                PPPatina.shade(g,p.x+8,p.y+3,prop?44:62,prop?17:24,prop?'#211d176b':'#17130e88');
                for(let k=0;k<8;k++){
                    const x=p.x+(r()-.5)*116,y=p.y+13+r()*18;
                    g.fillStyle=k%2?'#3c3224b8':'#d7b05b80';g.fillRect(x,y,1+r()*4,1+r());
                }
            }
            for(const radius of [100,132]){
                g.beginPath();g.ellipse(m.byId.kasna.x,m.byId.kasna.y,radius,radius/2,0,0,7);
                g.strokeStyle='#19160faa';g.lineWidth=7;g.stroke();
                g.strokeStyle='#d5bc8a77';g.lineWidth=4;g.setLineDash([6,1.5]);g.stroke();g.setLineDash([]);
            }
        }finally{g.restore()}
    }
    // Chladný rozptyl ve stínu, teplé pásy světla. Poloha se s kamerou nemění.
    function light(g,G,zone,hour,wet){
        if(limited()||hour<6||hour>=20||zone==='laborator'||zone==='dul')return;
        const {left:x,top:y}=G,w=G.w/G.z,h=G.h/G.z;
        const late=hour<9||hour>=15,cold=wet||zone==='snih';
        const k=hour>=12?1:-1;
        const step=zone==='zem'||zone==='pole'?562:794;
        g.save();
        g.fillStyle=cold?'#0c294124':'#0921361a';g.fillRect(x,y,w,h);
        if(!wet){
            const gold=cold?'#fff5dc':late?'#ffbf63':'#fff1c3';
            const fade='#0b2333';
            const start=x-k*y*.52,span=w+h*.52;
            const base=Math.floor((start-(k>0?h*.52:0))/step)*step;
            // Pásy mají společnou osu. Jediný přechod na snímek i při oddálení.
            const end=base+(Math.ceil(span/step)+1)*step,dx=(end-base)/1.2704;
            const grad=g.createLinearGradient(base,0,base+dx,-k*dx*.52);
            for(let u=base;u<end;u+=step){
                for(const [a,c] of [[0,fade+'32'],[.11,fade+'43'],[.22,fade+'00'],[.28,gold+'1f'],[.31,gold+'09'],
                    [.36,gold+'27'],[.45,gold+'05'],[.52,fade+'19'],[.72,fade+'0e'],[.83,gold+'17'],[.91,gold+'00']])
                    grad.addColorStop((u+a*step-base)/(end-base),c);
            }
            grad.addColorStop(1,fade+'32');g.globalAlpha=late?.86:.55;
            g.fillStyle=grad;g.fillRect(x,y,w,h);
        }
        g.restore();
    }
    function camp(g){if(prepare().naturalWidth)stamp(g,'osada','stan',-1760,-1480,3520,2960)}
    return {bake,prepare,town,light,camp,cobbles};
})();
