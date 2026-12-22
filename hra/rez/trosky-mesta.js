// Rozbité Bučovice – hotové pohledy z tools/mesto/dily.py. Den je obraz s průhledným okolím,
// noc jen světlo na černé, které se k obrazu přičte. Půdorysy a kolize zůstávají v mesto-plan.js.
window.PPTrosky=(()=>{
    'use strict';
    const base=document.currentScript.src.split('?')[0].replace(/[^/]+$/,'')+'mesto/';
    const version='?v=2',scale=26,unit=.68; // výtvarné jednotky města na metr modelu
    // Šířka, výška, poloha předního rohu, bodů na metr, strany půdorysu v metrech.
    const views={
        // Začátek souřadnic
        'cinzak':[473,664,0.5,0.9502,43.92,5.6,5.6,1],
        'panelak':[490,703,0.5,0.9512,43.93,5.8,5.8,1],
        'spaleny':[465,554,0.4933,0.9413,43.96,5.6,5.4,0],
        'polovina':[482,592,0.4936,0.9431,43.97,5.8,5.6,0],
        'obchod':[482,486,0.4807,0.9306,43.97,6,5.4,0],
        'rodinny':[465,516,0.5067,0.9369,43.96,5.4,5.6,1],
        'hala':[490,467,0.5,0.9266,43.93,5.8,5.8,1],
        'kontejnery':[482,547,0.4936,0.9383,43.97,5.8,5.6,1],
        'zbytek':[473,557,0.5,0.9406,43.92,5.6,5.6,0],
        'hospoda':[490,596,0.5,0.9425,43.93,5.8,5.8,1],
        'hotel':[677,783,0.5,0.9395,44.0,8,8,1],
        'osetrovna':[490,497,0.5,0.9311,43.93,5.8,5.8,1],
        'lekarna':[482,577,0.4936,0.9416,43.97,5.8,5.6,1],
        'dilna':[490,467,0.5,0.9266,43.93,5.8,5.8,1],
        'trziste':[490,429,0.5,0.9201,43.93,5.8,5.8,1],
        'kostel':[575,862,0.5649,0.9534,43.96,5.6,8,1],
        'nadrazi':[600,650,0.443,0.9354,43.94,8.2,6,1],
        'tovarna':[693,893,0.5,0.9457,43.94,8.2,8.2,1],
        'karavana':[677,551,0.5,0.914,44.0,8,8,1],
        'hlidka':[317,474,0.5,0.9533,43.95,3.4,3.4,1],
        'zamek':[964,1033,0.5,0.9347,43.97,11.4,11.4,1],
        'vrak0':[280,256,0.5,0.9236,44.0,3,3,0],
        'vrak1':[280,256,0.5,0.9236,44.0,3,3,0],
        'vrak2':[280,256,0.5,0.9236,44.0,3,3,0],
        'vrak3':[280,256,0.5,0.9236,44.0,3,3,0],
        'sut0':[423,297,0.5,0.9005,43.99,5,5,0],
        'sut1':[423,297,0.5,0.9005,43.99,5,5,0],
        'sut2':[423,297,0.5,0.9005,43.99,5,5,0],
        'krater':[473,321,0.5,0.8972,43.92,5.6,5.6,0],
        'patro-i':[452,615,0.6203,0.9486,43.93,3.1,6.6,0],
        'patro-j':[410,611,0.3673,0.953,43.95,6.6,3.1,0],
        'nizky-i':[452,501,0.6203,0.9369,43.93,3.1,6.6,0],
        'nizky-j':[410,496,0.3673,0.9422,43.95,6.6,3.1,0],
        'vyhorely-i':[452,509,0.6203,0.9379,43.93,3.1,6.6,0],
        'vyhorely-j':[410,504,0.3673,0.9431,43.95,6.6,3.1,0],
        'kramek-i':[452,524,0.6203,0.9397,43.93,3.1,6.6,0],
        'kramek-j':[410,519,0.3673,0.9448,43.95,6.6,3.1,0],
        'sesuty-i':[452,433,0.6203,0.927,43.93,3.1,6.6,0],
        'sesuty-j':[410,428,0.3673,0.933,43.95,6.6,3.1,0],
        'obydleny-i':[452,509,0.6203,0.9379,43.93,3.1,6.6,1],
        'obydleny-j':[410,504,0.3673,0.9431,43.95,6.6,3.1,1],
        'domek':[289,450,0.5,0.9551,43.95,3.1,3.1,0],
        'hromada':[289,313,0.5,0.9355,43.95,3.1,3.1,0],
        'obchodak':[820,643,0.6251,0.9108,43.95,6.4,13,1],
        'socha':[280,408,0.5,0.9521,44.0,3,3,0],
        'autobus':[448,370,0.625,0.9154,44.0,3,6.6,0],
        'zataras':[452,379,0.6203,0.9167,43.93,3.1,6.6,1],
        // Konec souřadnic
    };
    // Služby mají vlastní dům. Podobu ostatních domů určuje mesto-plan.js.
    const named={trh:'trziste',pivo:'hospoda',hotel:'hotel',doktor:'osetrovna',dilna:'dilna',lek:'lekarna',
        chram:'kostel',zapad:'karavana',vychod:'tovarna',vlak:'nadrazi',zamek:'zamek'};
    function which(p){
        if(p.ruin!==undefined)return p.ruin;
        let id='';
        if(typeof p.art==='number'){
            if(p.tiles&&(p.art===1||p.art===6)&&!(p.variant<4))id='vrak'+(p.i*5+p.j*3)%4;
        }else id=named[p.id]||p.look||'';
        return p.ruin=views[id]?id:'';
    }
    const cache=new Map(),pending=new Set(),retry=new Map(),seen=new Map(),littered=new WeakSet();
    const eco=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    const small=()=>eco()||(navigator.deviceMemory||6)<=3;
    const weight=image=>image.naturalWidth*image.naturalHeight*4;
    let bytes=0;
    async function load(key){
        pending.add(key);
        const image=new Image();
        try{
            image.decoding='async';image.src=base+key+'.webp'+version;
            await image.decode();
            if(!weight(image))throw Error(key);
            cache.set(key,image);seen.set(key,performance.now());retry.delete(key);bytes+=weight(image);
            // Celé město má kolem 55 MB. Slabší telefon pustí domy, které už nejsou v záběru.
            if(small()&&bytes>16*1048576)for(const [old,im] of cache){
                if(performance.now()-seen.get(old)<5000)continue;
                bytes-=weight(im);cache.delete(old);
                if(bytes<=16*1048576)break;
            }
        }catch(e){retry.set(key,performance.now()+30000);}
        finally{pending.delete(key);}
    }
    function get(key){
        const image=cache.get(key);
        if(image){seen.set(key,performance.now());return image;}
        if(!pending.has(key)&&pending.size<6&&!(retry.get(key)>performance.now()))load(key);
    }
    // Vrací false jen při výpadku souboru. Pak město nakreslí původní dům.
    function draw(g,p,x,y,lit){
        const id=which(p);
        if(!id)return false;
        const v=views[id],image=get(id);
        if(!image)return !retry.has(id);
        const [w,h,fx,fy,m,a,b]=v,s=scale/m;
        const left=x+(b-a)*.35355*scale-fx*w*s,top=y+(a+b)*.17678*scale-fy*h*s;
        g.drawImage(image,left,top,w*s,h*s);
        if(lit>.02&&v[7]){
            const glow=get(id+'-noc');
            if(glow){
                const alpha=g.globalAlpha,mode=g.globalCompositeOperation;
                g.globalAlpha=alpha*lit;g.globalCompositeOperation='lighter';
                g.drawImage(glow,left,top,w*s,h*s);
                g.globalAlpha=alpha;g.globalCompositeOperation=mode;
            }
        }
        return true;
    }
    // Krátery a suť se jednou otisknou do hotového podkladu ulic. Jsou jen na pohled, projít se dá všude.
    function litter(m){
        if(littered.has(m.ground)||!m.ground)return;
        const kinds=['sut0','sut1','sut2','krater'],images=kinds.map(get);
        if(!images.every(Boolean)||!eco()&&window.PPPodlozi&&!PPPodlozi.prepare().naturalWidth)return;
        littered.add(m.ground);
        const g=m.ground.getContext('2d');
        let seed=4127;
        const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
        g.save();g.setTransform(1,0,0,1,1760,140);
        const put=(k,x,y,size)=>{
            const [w,h,fx,fy,q,a,b]=views[kinds[k]],s=size*scale*unit/q,flip=k<3&&rnd()<.5;
            g.save();g.translate(x,y+(a+b)*.17678*scale*unit*size);if(flip)g.scale(-1,1);
            g.drawImage(images[k],-fx*w*s,-fy*h*s,w*s,h*s);g.restore();
        };
        const taken=[];
        const free=(t,d)=>!t.river&&!t.building&&Math.abs(t.j-PPMestoPlan.river)>2&&!taken.some(q=>Math.hypot(q.x-t.x,(q.y-t.y)*2)<d);
        const pick=(n,k,d,ok)=>{
            for(let tries=0;n>0&&tries<1500;tries++){
                const t=m.cells[Math.floor(rnd()*m.cells.length)];
                if(!free(t,d)||!ok(t))continue;
                taken.push(t);n--;
                g.globalAlpha=k===3?.92:.95;put(k,t.x+(rnd()-.5)*24,t.y+(rnd()-.5)*12,(k===3?.95:.62)+rnd()*.42);
            }
        };
        // Náměstí kolem kašny zůstává průhledné, hráč tu hledá obchody.
        const well=m.byId.kasna,away=t=>Math.hypot(t.x-well.x,(t.y-well.y)*2)>210;
        pick(13,3,300,t=>(t.road||rnd()<.2)&&away(t));
        for(let k=0;k<3;k++)pick(26,k,105,away);
        g.restore();
    }
    const height=p=>{const v=views[which(p)];return v?(v[1]*v[3]/v[4]-(v[5]+v[6])*.35-.6)*scale*.92:0;};
    const width=p=>{const v=views[which(p)];return v?(v[5]+v[6])*.7071*scale:0;};
    return {draw,litter,which,height,width,get,views,stats:()=>({cached:cache.size,bytes,pending:pending.size,failed:retry.size})};
})();
