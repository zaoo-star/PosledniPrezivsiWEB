// Vrstevnice sdílí fázi kroku, směr i úchop ze stejné kostry v Blenderu.
window.PPSatna=(()=>{
    'use strict';
    const W=112,H=136,frames=new Map(),paint=document.createElement('canvas');
    paint.width=W;paint.height=H;
    const tint=paint.getContext('2d');
    let previous='',gear=null;
    const key=x=>x?.id||'';
    // Mapy se přepočítají jen při přechodu mezi stupni opotřebení.
    const wearOf=e=>{
        const item=e.powerArmor?.id?e.powerArmor:e.armor;
        if(!item?.id||!(item.maxDurability>0)||!Number.isFinite(item.durability))return 0;
        const r=item.durability/item.maxDurability;
        return r<.2?1:r<.45?.66:r<.7?.33:0;
    };
    const palettes=[
        [/medic|surgeon|winter/,'#efe7dc'],[/stealth|stalker|assassin|night|shadow|biker/,'#101324'],
        [/rad_|hazmat|hard_hat|engineer|work_/,'#ab781b'],[/berserk|raider|flame|spiked|phoenix/,'#b52e16'],
        [/combat|hunter|camo|tactical|scout/,'#54744a'],[/psychic|alchemist|leviathan/,'#654663'],
        [/nano|power|exo|shock|zero|energy/,'#405e66'],[/leather|hiking|scavenger|nomad/,'#964918'],
        [/steel|plate|heavy|helmet_basic|plating/,'#b4bfc0'],[/torn|worn|makeshift|cardboard/,'#9b7955']
    ];
    function color(id){
        const c=palettes.find(([r])=>r.test(id));
        if(c)return c[1];
        const hash=Array.from(id).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0);
        return ['#7c3b25','#61765d','#876640','#49587a','#694530','#806655','#77483a'][hash%7];
    }
    function shape(g,power,body,helm){
        const cut=power||/heavy|titan|tank|exo|plating|nano|plate|chitin|steel|zero/.test(body)?'plat':
            /hazmat|rad_|flame|alchemist|winter/.test(body)?'oblek':
            /vest|combat|scout|camo|riot|armored|stalker|assassin|medic|armor_set|_set_/.test(body)?'vesta':body?'kuze':'kosile';
        const head=power?9:!helm?(g==='z'?1:0):/cap|hunter/.test(helm)?(g==='z'?3:2):
            /hard_hat|engineer/.test(helm)?5:/gas_mask|scavenger|welding/.test(helm)?6:
            /rad_|alchemist|assassin|psychic|stalker/.test(helm)?8:/tank|demolition/.test(helm)?9:
            /motorcycle|tactical|ballistic|berserker|raider/.test(helm)?7:4;
        return {cut,head};
    }
    const companions=new WeakMap();
    function companion(defaults,e){
        if(!defaults||!e)return defaults;
        const {g,role}=defaults,power=key(e.powerArmor);
        const body=power||key(e.armor),helm=power||key(e.helmet);
        const glove=power||key(e.gloves),boot=power||key(e.boots);
        if(!body&&!helm&&!glove&&!boot)return defaults;
        const wear=wearOf(e),signature=[role,power,body,helm,glove,boot,wear].join('|');
        const last=companions.get(e);
        if(last?.signature===signature)return last;
        const {cut,head}=shape(g,power,body,helm);
        const kit={...defaults,signature,wear,body,mesh:body?cut+'-'+g:defaults.mesh,
            head:helm?head:defaults.head,helm:helm||defaults.helm,
            glove:glove||defaults.glove,boot:boot||defaults.boot};
        companions.set(e,kit);
        return kit;
    }
    function outfit(){
        const e=state.equipped||{},g=state.char.gender==='female'?'z':'m';
        const power=key(e.powerArmor),body=power||key(e.armor),helm=power||key(e.helmet);
        const glove=power||key(e.gloves),boot=power||key(e.boots),item=key(e.weapon);
        const wear=wearOf(e),signature=[g,power,body,helm,glove,boot,item,wear].join('|');
        if(signature===previous)return gear;
        previous=signature;frames.clear();
        const {cut,head}=shape(g,power,body,helm);
        gear={signature,wear,g,body,helm,glove,boot,head,cut,item,icon:null,prop:item?profile(item):null};
        if(item){
            // Po založení postavy může být v ikoně jen znak. Použij stejné přiřazení jako v inventáři.
            const catalog=typeof ITEM_CUSTOM_ICONS==='undefined'?'':ITEM_CUSTOM_ICONS[item];
            const src=String(e.weapon.icon||'').match(/img\/items\/[\w-]+\.webp/)?.[0]
                || String(catalog||'').match(/^img\/items\/[\w-]+\.webp/)?.[0]
                || (/^[a-z0-9_-]+$/i.test(item)?'img/items/'+item+'.webp':null);
            if(src){
                const im=gear.icon=new Image();
                im.onload=()=>{frames.clear();ve2Kick();_cv2Kick();};
                im.src=src+'?v=1';
            }
        }
        return gear;
    }
    function layers(load,kit){
        const {cut,g,boot,glove}=kit;
        return [load('les-'+cut+'-'+g),load('les-hlavy'),boot?load('les-boty-'+g):true,glove?load('les-ruce-'+g):true];
    }
    // Rozměr čtverce s kresbou v souřadnicích postavy. Poloha barevné
    // siluety uvnitř čtverce se v jednotlivých sadách obrázků liší.
    function profile(id){
        const hip=/pistol|knife|sling|gauntlet|malorian|trader_set|medic_set|alchemist_set|scavenger_set|assassin_set/.test(id);
        const bow=/^(hunting_bow|bow|stalker_set_weapon)$/.test(id);
        const blade=/blade|sword|machete|knife|saber|zirael/.test(id);
        const flip=blade||/^(pistol|tesla_pistol|malorian)$/.test(id);
        const scale=hip?.248:bow?.72:/bat|hammer|axe|machete|crossbow|club/.test(id)?.54:.635;
        const angle=bow?.76:blade?-1.07:/^pistol$/.test(id)?.14:hip?.26:/pipe_rifle/.test(id)?.38:.5;
        // Úchop v souřadnicích ikony. Čepele a pistole mají rukojeť vpravo.
        const gun=flip&&!blade;
        return {scale,hip,bow,flip,angle,px:bow?.48:gun?.75:blade?.77:hip?.29:.33,py:bow?.5:gun?.7:blade?.22:hip?.59:.66};
    }
    // Délky paže a předloktí odpovídají kostře z clovek.py. Loket leží na
    // kružnici možných poloh mezi ramenem a dlaní, přirozeně směřuje ven.
    const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const unit=a=>{const n=Math.sqrt(dot(a,a))||1;return [a[0]/n,a[1]/n,a[2]/n];};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    function reach(a,sign,target,t){
        if(t<=0)return;
        const root=16*(sign>0?12:6);
        const point=i=>a.subarray(root+i+12,root+i+15);
        const shoulder=point(0),start=add(point(16),a.subarray(root+24,root+27),-.332);
        const tip=add(start,add(target,start,-1),t);
        const v=add(tip,shoulder,-1),axis=unit(v);
        const dist=Math.max(.06,Math.min(.652,Math.sqrt(dot(v,v))));
        const along=(dist*dist+.321**2-.332**2)/(2*dist);
        const bend=add(point(16),shoulder,-1);
        const pole=add(bend,add([sign*.16,.07,-.24],bend,-1),t);
        const side=unit(add(pole,axis,-dot(axis,pole)));
        const elbow=add(add(shoulder,axis,along),side,Math.sqrt(Math.max(0,.321**2-along**2)));
        function orient(k,p,q){
            const z=unit(add(p,q,-1)),y=unit(cross(z,[1,0,0])),x=cross(y,z);
            a.set(x,k);a.set(y,k+4);a.set(z,k+8);a.set(p,k+12);
            return z;
        }
        orient(root,shoulder,elbow);
        const forearm=orient(root+16,elbow,tip);
        a.copyWithin(root+32,root+16,root+28);
        a.set(add(elbow,forearm,-.257),root+44);
    }
    // Záda sledují kostru trupu, malé předměty opasek. Oblouk vede
    // po vnější straně paže i při otočce nebo přerušení animace.
    function attach(kit,body,t,out,aim,chop=0){
        const {scale,hip,flip,bow,angle,px,py}=kit.prop;
        const a=body.mat,b=hip?0:16*body.trunk,d=16*body.hand;
        const spine=body.trunk*16;
        const bag=kit.cut!=='kosile',arc=4*t*(1-t);
        const dx=hip?(kit.g==='z'?.164:.196):.018,dy=hip?-.082:bag?.329:.18,dz=hip?.014:.293;
        const roll=(hip?-.91:.46)*(1-t)-angle*t+.22*arc-chop*t;
        const cr=Math.cos(roll),sr=Math.sin(roll),sign=flip?-1:1;
        const spin=hip?1.28:-.151;
        const hand=[],support=[];
        const carry=aim&&t>0;
        const direction=carry?1.49:1.55;
        const turn=spin*(1-t)+direction*t;
        const cf=Math.cos(turn),sf=Math.sin(turn);
        for(let i=0;i<3;i++){
            const x=a[b+i],y=a[b+4+i],z=a[b+8+i];
            const up=z*(1-t)+(i===2?t:0);
            const left=x*(1-t)+(i===0?t:0),back=y*(1-t)+(i===1?t:0);
            const u=left*cf-back*sf;
            const start=a[b+12+i]+x*dx+y*dy+z*dz;
            const palm=carry?a[spine+12+i]+.081*a[spine+i]+.39*a[spine+8+i]-(hip?.466:.286)*a[spine+4+i]:
                a[d+12+i]-.332*a[d+8+i]-.007*a[d+4+i]-.019*a[d+i];
            out[i]=(u*cr+up*sr)*scale*sign;
            out[4+i]=(u*sr-up*cr)*scale;
            out[8+i]=(left*sf+back*cf)*(hip?.029:.045);
            const end=palm+(.5-px)*out[i]+(.5-py)*out[4+i];
            out[12+i]=start*(1-t)+end*t+arc*((hip?.074:.313)*x+(hip?.036:.143)*z);
            if(carry){
                hand[i]=out[12+i]+(px-.5)*out[i]+(py-.5)*out[4+i]+.02*left;
                support[i]=hand[i]-.052*left-(hip?.04:.195)*back-.014*up;
            }
        }
        if(carry){
            reach(a,1,hand,Math.min(1,2.4*t));
            if(!bow)reach(a,-1,support,Math.max(0,t*1.6-.6));
        }
        out[15]=1;
    }
    // Mobilní atlas bez WebGL. Přepnutí používá tentýž snímek jako paže.
    function item(g,kit,d,f,hx,hy,wx,wy){
        const {hip,scale,flip,angle,px,py}=kit.prop;
        const yaw=([0,32,90,148,180,212,270,328][d])*Math.PI/180;
        const c=Math.cos(yaw),s=Math.sin(yaw),size=scale*61;
        g.save();
        if(f>=14&&f<=17){
            g.translate(wx,wy);
            g.transform((d>4?-1:1)*(.18+.82*Math.abs(s)),c*.48,0,.91,0,0);
            // Nápřah, sek a dotažení drží krok s paží.
            g.rotate(angle+(f===17?0:f===14?-1.15:f===15?.9:1.5));
            if(flip)g.scale(-1,1);
            g.drawImage(kit.icon,-px*size,-py*size,size,size);
        }else{
            // V předrenderované sadě mají batoh i postavy v košili.
            const x=hip?12:0,y=hip?1:20;
            g.translate(hx+c*x-s*y,hy+35-(s*x+c*y)*.51+(hip?13:-12));
            g.transform(hip?(-s||.14):Math.abs(c)<.1?(s*.13):c,hip?.48*c:-.48*s,0,.88,0,0);
            g.rotate(hip?.91:-.46);
            if(flip)g.scale(-1,1);
            g.drawImage(kit.icon,-size/2,-size/2,size,size);
        }
        g.restore();
    }
    function pose(kit,images,d,f){
        const cv=document.createElement('canvas');
        cv.width=178;cv.height=160;
        const g=cv.getContext('2d');
        g.translate(33,8);
        const [hx,hy,wx,wy,behind]=PPKroky[kit.g][d*23+f];
        function layer(image,id,alpha,sx=f,sy=d,x=0,y=0){
            if(!id){g.drawImage(image,sx*W,sy*H,W,H,x,y,W,H);return;}
            tint.clearRect(0,0,W,H);
            tint.drawImage(image,sx*W,sy*H,W,H,0,0,W,H);
            tint.globalCompositeOperation='source-atop';tint.globalAlpha=alpha;
            tint.fillStyle=color(id);tint.fillRect(0,0,W,H);
            if(image===images[0]&&kit.wear){
                tint.fillStyle='#563a25';tint.globalAlpha=kit.wear*.36;tint.fillRect(0,0,W,H);
                tint.fillStyle='#e3b878';tint.globalAlpha=kit.wear*.50;
                for(let i=0;i<53;i++)tint.fillRect(28+(i*83)%55,40+(i*i*7)%46,i%3+1,1);
            }
            tint.globalAlpha=1;tint.globalCompositeOperation='source-over';
            g.drawImage(paint,x,y);
        }
        const equipped=!!kit.icon?.naturalWidth;
        const front=f>=14&&f<=17?!behind:kit.prop?.hip?d===0||d>=5:d>=3&&d<=5;
        if(equipped&&!front)item(g,kit,d,f,hx,hy,wx,wy);
        layer(images[0],kit.body,kit.cut==='oblek'?.35:.18);
        if(kit.boot)layer(images[2],kit.boot,.26);
        if(equipped&&front)item(g,kit,d,f,hx,hy,wx,wy);
        if(kit.glove)layer(images[3],kit.glove,.22);
        const look=f===19?(d+1)%8:d;
        const [x0,y0]=PPKroky[kit.g][look*23];
        layer(images[1],kit.helm,.19,look,kit.head,Math.round(hx-x0),Math.round(hy-y0));
        return cv;
    }
    function draw(g,x,y,h,d,f,load){
        if(!window.PPKroky||!state.char)return false;
        d=((Math.round(d)||0)%8+8)%8;
        if(!Number.isInteger(f)||f<0||f>=23)f=0;
        const kit=outfit(),index=d*23+f;
        let cv=frames.get(index);
        if(!cv){
            const images=layers(load,kit);
            if(!images.every(Boolean))return false;
            cv=pose(kit,images,d,f);frames.set(index,cv);
        }
        const k=h*(kit.g==='z'?.965:1)/106;
        g.drawImage(cv,x-89*k,y-128*k,178*k,160*k);
        return true;
    }
    function live(g,x,y,h,d,f,who,step,now){
        const kit=outfit(),name=kit.cut+'-'+kit.g;
        g.save();g.translate(x,y);
        const ok=PPTela.draw(g,who,{name,scale:kit.g==='z'?.965:1},d,step,h,now,kit);
        g.restore();return ok;
    }
    function preload(load){
        const kit=outfit();
        if(!window.PPTela?.supported)return layers(load,kit).every(Boolean);
        const keys=[kit.cut+'-'+kit.g,'hlava'+kit.head];
        if(kit.boot)keys.push('boty-'+kit.g);
        if(kit.glove)keys.push('ruce-'+kit.g);
        Promise.all(keys.map(k=>PPTela.request(k))).then(ok=>{
            if(!ok.every(Boolean))layers(load,kit);
        });
    }
    return {draw,live,attach,color,preload,outfit,companion};
})();
