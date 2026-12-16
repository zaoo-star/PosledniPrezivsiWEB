// Litava – hotové pohledy z tools/litava/projekce.py. Každý pohled má společnou
// kotvu pro stín, průchod i dotyk. Není potřeba druhý kontext WebGL na telefonu.
window.PPLitavaModely=(()=>{
    'use strict';
    const base=document.currentScript.src.split('?')[0].replace(/[^/]+$/,'')+'litava/';
    const bounds={
        "smarket":[26, 87, 484, 414, 536],
        "stavern":[42, 87, 452, 410, 536],
        "shotel":[27, 26, 467, 471, 536],
        "sinfirmary":[42, 87, 452, 410, 536],
        "sworkshop":[42, 111, 452, 386, 536],
        "h0":[42, 117, 452, 371, 536],
        "h0-w":[51, 206, 546, 384, 648],
        "h1":[42, 101, 452, 388, 536],
        "h1-w":[51, 205, 546, 388, 648],
        "h2":[44, 103, 448, 388, 536],
        "h2-w":[54, 201, 540, 394, 648],
        "h3":[42, 19, 452, 469, 536],
        "h3-w":[51, 130, 546, 460, 648],
        "h4":[42, 101, 452, 388, 536],
        "h4-w":[51, 205, 546, 387, 648],
        "c0.0":[58, 158, 288, 161, 404],
        "c0.1":[58, 163, 288, 156, 404],
        "c1.0":[65, 103, 274, 217, 404],
        "c1.1":[65, 114, 274, 208, 404],
        "c2.0":[55, 147, 294, 163, 404],
        "c2.1":[55, 164, 294, 147, 404],
        "c3.0":[68, 150, 268, 173, 404],
        "c3.1":[67, 150, 270, 175, 404]
    };
    // Konec souřadnic
    const cache=new Map(),pending=new Set(),retry=new Map();
    const budget=((navigator.deviceMemory||6)<=3?10:16)*1024*1024;
    const economy=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    let bytes=0;
    async function load(key){
        pending.add(key);
        const image=new Image();
        try{
            image.decoding='async';
            image.src=base+key+'.webp?v=vykon1';
            await image.decode();
            const size=image.naturalWidth*image.naturalHeight*4;
            if(!size)throw Error(key);
            cache.set(key,image);
            retry.delete(key);
            bytes+=size;
            while(bytes>budget){
                const first=cache.keys().next().value,old=cache.get(first);
                bytes-=old.naturalWidth*old.naturalHeight*4;
                cache.delete(first);
            }
        }catch(e){
            // Při výpadku zůstane běžný atlas. Další pokus až s odstupem.
            retry.set(key,performance.now()+30000);
            return;
        }finally{pending.delete(key);}
        if(window.combatState?.les)window._cv2Kick?.(90);
        else if(window._explore3D?.running)window.ve2Kick?.(90);
    }
    function project(id,night){
        if(!bounds[id]||economy())return;
        const key=id+(night>0?'-noc':night<0?'-dest':'-den');
        const image=cache.get(key);
        if(image){
            if(cache.size>6){cache.delete(key);cache.set(key,image);}
            return image;
        }
        if(!pending.has(key)&&pending.size<5&&(!retry.has(key)||performance.now()>retry.get(key)))load(key);
    }
    function paint(g,image,id,x,y,span){
        const [l,t,w,h,side]=bounds[id],s=span/side;
        g.drawImage(image,0,0,w,h,x+l*s,y+t*s,w*s,h*s);
    }
    const time=()=>typeof state==='undefined'?0:(state.time?.hours>=19||state.time?.hours<6)?1:PPTeren.wet()?-.9:0;
    const signs={tavern:['U BUNKRU','BUNKER INN'],hotel:['HOTEL','HOTEL'],infirmary:['OŠETŘOVNA','CLINIC'],workshop:['DÍLNA','WORKSHOP']};
    // Zvlnění se animuje nad odrazem uloženým pod fasádou. Mimo obraz se nic neskládá.
    function reflection(g,image,id,x,y,w,t){
        const tr=g.getTransform(),px=tr.a*x+tr.e,py=tr.d*y+tr.f;
        const span=Math.abs(tr.a*w);
        if(px+span*.54<0||px-span*.54>g.canvas.width||py+span*.34<0||py-span*.22>g.canvas.height)return;
        const rows=span<350?9:span<580?18:27,step=27/rows;
        const origin=bounds[id][3]+2;
        g.save();
        for(let i=0;i<rows;i++){
            const n=i*step,offset=Math.sin(n*17+t*1.26)*Math.cos(n*5.7+t*.74);
            g.globalAlpha=(.16+.083*Math.cos(n*11.2+t))*(1-n/27);
            g.drawImage(image,0,origin+172-(n+step)*6,324,step*6,
                x-w*.5+offset*(1+n*.19),y-w*.201+n*w*.019,w,w*.019*step+.5);
        }
        g.restore();
    }
    function shop(g,type,x,y,w,night=time(),english=window.PP_LANG==='en',wet=false,t=0){
        const id='s'+type,image=project(id,night);
        if(!image)return false;
        const span=w*1.22;
        if(wet&&night!==0&&g.globalAlpha>.96)reflection(g,image,id,x,y,span,t);
        paint(g,image,id,x-span*.5,y-span*.885,span);
        if(type!=='market'){
            g.save();
            g.translate(x-span*.218,y-span*.263);g.transform(1,.51,0,1,0,0);
            g.fillStyle='#29221d';g.fillRect(-span*.15,-span*.021,span*.3,span*.042);g.fillStyle='#ffdfa1';g.font='bold '+(span*.031)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
            g.fillText(signs[type][english?1:0],0,0,span*.274);g.restore();
        }
        return true;
    }
    function front(g,h){
        const m=h.model;
        // Při poškození necháme PPDomy složit jednotlivé stěny a střechu podle stavu každé z nich.
        if(m.gaps||m.fallen||m.walls.some(p=>p.level))return false;
        const id='h'+m.model+(h.size>1?'-w':''),image=project(id,time());
        if(!image)return false;
        const span=10.8*33;
        paint(g,image,id,-span*.5,-span*.5-2.31*33,span);
        return true;
    }
    function car(g,p,model,scale=1){
        if(!model||p.gone)return false;
        const id='c'+model.row+'.'+(p.chipped?1:0),image=project(id,time());
        if(!image)return false;
        const w=model.span*33*scale;
        g.save();g.translate(p.x,p.y);if(p.flip)g.scale(-1,1);
        paint(g,image,id,-w*.5,-w*.666,w);g.restore();return true;
    }
    return {shop,front,car,stats:()=>({cached:cache.size,bytes,failed:!!retry.size,ready:cache.size,pending:pending.size})};
})();
