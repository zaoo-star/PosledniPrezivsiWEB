// Stejný atlas pro detail průzkumu i samostatnou bojovou arénu. Souřadnice mají kotvu u paty.
window.PPKulisy=(()=>{
    'use strict';
    const root=document.currentScript.src,images=new Map();
    const compact=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    function load(file='kulisy'){
        if(!images.has(file)){
            const image=new Image();image.decoding='async';
            image.onload=()=>{window.ve2Kick?.(200);window._cv2Kick?.(200)};
            image.src=new URL(file+'.webp',root).href;images.set(file,image);
        }
        return images.get(file);
    }
    const decor=[[0,0,667,604],[688,4,563,588],[0,606,702,648],[706,598,548,656]];
    function landmark(g,n,x,y,w,h){
        if(compact())return false;
        const sheet=load('haj');
        if(!sheet.naturalWidth)return false;
        g.drawImage(sheet,...decor[n],x-w/2,y-h,w,h);return true;
    }
    // Zasněžené větve vycházejí ze stejného smrku. Maska zachytí jen horní
    // hrany jehličí. V paměti zůstává jediný hotový strom pro celou oblast.
    let winter=null;
    function spruce(g,x,y,s){
        if(!winter){
            const sheet=load('haj');
            if(!sheet.naturalWidth)return false;
            const c=document.createElement('canvas');c.width=338;c.height=406;
            const a=c.getContext('2d');
            a.filter='saturate(.25) brightness(1.35)';a.drawImage(sheet,...decor[3],0,0,338,406);
            a.filter='none';
            const snow=c.cloneNode(),b=snow.getContext('2d');
            b.drawImage(c,0,0);
            b.globalCompositeOperation='destination-out';b.drawImage(c,1,7);
            b.globalCompositeOperation='source-in';b.fillStyle='#e2f2ff';b.fillRect(0,0,338,406);
            a.globalCompositeOperation='source-atop';a.fillStyle='#a5c1d040';a.fillRect(0,0,338,406);
            a.globalCompositeOperation='source-over';a.drawImage(snow,0,0);a.globalAlpha=.66;a.drawImage(snow,1,-1);
            winter=c;
        }
        g.drawImage(winter,x-86*s,y-206*s,172*s,214*s);
        return true;
    }
    function tree(g,i,x,y,s,zone){
        if(i===12&&zone==='snih')return spruce(g,x,y,s);
        if(i>2||!['zem','mocal','osada','obec','pole','hrbitov'].includes(zone))return false;
        const choice=Math.abs(Math.floor(x*.41+y*1.73));
        if(i!==0&&(i!==1||choice%3===0))return false;
        const oak=zone==='mocal'||i===1;
        const w=s*(oak?202:147),h=s*(oak?183:225);
        return landmark(g,oak?2:3,x,y+8*s,w,h);
    }
    function sheet(i){return load(i<16?'kulisy':'teren-boje')}
    function place(g,i,x,y,w,h=w){
        const img=sheet(i);if(!img.naturalWidth)return false;
        i%=16;
        const a=img.naturalWidth/4,b=img.naturalHeight/4;
        g.drawImage(img,Math.floor(i%4*a)+2,Math.floor(i/4)*b+2,a-4,b-4,x-w*.5,y-h*.85,w,h);
        return true;
    }
    const sprites={tree:0,dense_forest:1,bush:1,reed:3,rock:2,crate:4,ammo_crate:5,barrel:6,
        rubble:7,wall:7,sandbag:8,cover:8,car:9,barricade:10,wreckage:11,unstable:11,
        fire:12,toxic:13,mud:14,crystal:15,mushroom:16,snare:17,log:18,high_ground:19,
        rad_water:20,rad_pool:20,acid_pool:20,lily:21,lava_crack:22,pit:23,crater:23,
        machine:24,pipe:25,steam_vent:25,electric:26,wire:27,glass:28,glow_moss:29,
        bones:30,mine_field:31,stalactite:2,turret_wreck:11,toxic_gas:13,deep_water:14};
    function combat(g,c,t,occupied){
        const i=sprites[t.type];
        if(i==null||compact()||!sheet(i).naturalWidth)return false;
        const flat=i===14||i>=20&&i<=23,hot=i===12||i===22;
        const w=c.cw*(t.blocked?.98:i===6?.75:.84),h=w*(flat?.54:hot?1.32:i===8||i===11?.72:.92);
        const x=c.x,y=c.y+c.rh*(flat?.18:.26);
        g.save();
        if(occupied)g.globalAlpha*=.42;
        if(!flat)PPPatina.shade(g,x+3,y,w*.67,w*.19,'#090905ed');
        if(hot||i===13||i===15){
            g.save();g.globalCompositeOperation='screen';
            PPPatina.shade(g,x,y,w*.95,w*.84,hot?'#ff6814ce':i===13?'#a1ed3f91':'#54c9ff8c');g.restore();
        }
        place(g,i,x,y,w,h);g.restore();
        // Nebezpečí, bonusy a neprůchodnost dál rozlišuje i barevný okraj pole.
        return true;
    }
    function undergrowth(g,zone,x,y,k=1){
        if(compact()||!load().naturalWidth)return;
        const f=Math.abs((x*31+y*73)|0)%17;
        const wet=zone==='mocal'||zone==='pristav';
        const i=wet?3:zone==='snih'||zone==='dul'||zone==='sopka'?2:1;
        const w=(23+f*1.3)*k;
        g.save();g.translate(x,y);if(f%2)g.scale(-1,1);
        g.globalAlpha*=.9;
        PPPatina.shade(g,0,1,w*.85,w*.27,'#0c0c06c4');
        place(g,i,0,0,w,w*(wet?.9:.73));
        if(f%3!==0)place(g,i,w*.58,4,w*.63,w*.44);
        g.restore();
    }
    function prop(g,i,x,y,s,zone){
        if(compact()||!load().naturalWidth)return false;
        if(tree(g,i,x,y,s,zone))return true;
        if(i===5||i===13)return place(g,2,x,y,44*s,31*s);
        if(i===23)return place(g,3,x,y,72*s,59*s);
        if(i===16)return place(g,7,x,y,114*s,91*s);
        if(i===14)return place(g,15,x,y,81*s,82*s);
        if(i===20)return place(g,13,x,y,69*s,59*s);
        if(i===22){
            if(!sheet(22).naturalWidth)return false;
            place(g,2,x-9*s,y-13*s,77*s,58*s);
            place(g,22,x,y+6*s,112*s,65*s);
            g.save();g.globalCompositeOperation='screen';
            PPPatina.shade(g,x,y-18*s,63*s,44*s,'#fe541674');g.restore();
            return true;
        }
        return false;
    }
    // Pevné trsy rostou na rozhraní cest. Trasy, vstupy i předměty zůstávají volné.
    const grown=new WeakSet();
    function verges(canvas,zone,id,all,pos,lane,inner,solid){
        if(grown.has(canvas)||compact()||!['zem','pole','mocal','hrbitov','pristav'].includes(zone))return;
        if(!load().naturalWidth)return;
        grown.add(canvas);
        let seed=3819;for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
        const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        const g=canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,80,80);
        for(const cell of all){
            if(lane(cell)||inner(cell)||solid(cell))continue;
            const {x,y}=pos(cell),moisture=Math.sin(x*.022+y*.019)+Math.sin(y*.038+x*.011);
            if(r()>.12+moisture*.085)continue;
            const px=x+r()*41-20,py=y+r()*22-11;
            g.globalAlpha=.68+.28*r();undergrowth(g,zone,px,py,.48+r()*.58);
            if(r()<.63)undergrowth(g,zone,px+21,py-6,.41+r()*.45);
        }
        g.restore();
        return true;
    }
    return {load,place,combat,undergrowth,prop,tree,landmark,verges};
})();
