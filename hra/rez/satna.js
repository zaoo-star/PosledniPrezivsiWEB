// Vrstevnice sdílí fázi kroku, směr i úchop ze stejné kostry v Blenderu.
window.PPSatna=(()=>{
    'use strict';
    const W=112,H=136,frames=new Map(),paint=document.createElement('canvas');
    paint.width=W;paint.height=H;
    const tint=paint.getContext('2d');
    let previous='',gear=null;
    const key=x=>x?.id||'';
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
    function outfit(){
        const e=state.equipped||{},g=state.char.gender==='female'?'z':'m';
        const power=key(e.powerArmor),body=power||key(e.armor),helm=power||key(e.helmet);
        const glove=power||key(e.gloves),boot=power||key(e.boots),item=key(e.weapon);
        const signature=[g,power,body,helm,glove,boot,item].join('|');
        if(signature===previous)return gear;
        previous=signature;frames.clear();
        const cut=power||/heavy|titan|tank|exo|plating|nano|plate|chitin|steel|zero/.test(body)?'plat':
            /hazmat|rad_|flame|alchemist|winter/.test(body)?'oblek':
            /vest|combat|scout|camo|riot|armored|stalker|assassin|medic|armor_set|_set_/.test(body)?'vesta':body?'kuze':'kosile';
        const head=power?9:!helm?(g==='z'?1:0):/cap|hunter/.test(helm)?(g==='z'?3:2):
            /hard_hat|engineer/.test(helm)?5:/gas_mask|scavenger|welding/.test(helm)?6:
            /rad_|alchemist|assassin|psychic|stalker/.test(helm)?8:/tank|demolition/.test(helm)?9:
            /motorcycle|tactical|ballistic|berserker|raider/.test(helm)?7:4;
        gear={signature,g,body,helm,glove,boot,head,cut,item,icon:null};
        if(item&&/^[a-z0-9_-]+$/i.test(item)){
            const im=gear.icon=new Image();
            im.onload=()=>{frames.clear();ve2Kick();_cv2Kick();};
            const src=String(e.weapon.icon||'').match(/img\/items\/[\w-]+\.webp/);
            im.src=(src?.[0]||'img/items/'+item+'.webp')+'?v=1';
        }
        return gear;
    }
    function layers(load,kit){
        const {cut,g,boot,glove}=kit;
        return [load('les-'+cut+'-'+g),load('les-hlavy'),boot?load('les-boty-'+g):true,glove?load('les-ruce-'+g):true];
    }
    function item(g,kit,d,f,wx,wy){
        const im=kit.icon;
        if(!im?.naturalWidth)return;
        const id=kit.item,short=/pistol|knife|sling|gauntlet|malorian/.test(id);
        const bow=/bow/.test(id),blade=/blade|sword|machete|knife|saber|zirael/.test(id);
        const side=d>4?-1:1,profile=Math.abs(Math.sin(d*Math.PI/4)),aim=f===17;
        const scale=(short?30:bow?54:62)*(aim?1.05:1);
        g.save();g.translate(wx,wy);g.scale(side,1);
        g.rotate((aim?.5:f>=14&&f<=16?-.19:.93)+(d===4?-.5:d===0?.35:0));
        g.scale(.56+.44*profile,1);
        if(blade){g.rotate(Math.PI);g.translate(0,-3);}
        if(/pistol/.test(id)){g.scale(-1,1);g.rotate(.34);g.drawImage(im,-.72*scale,-.64*scale,scale,scale);}
        else g.drawImage(im,-(bow?.45:.25)*scale,-(bow?.5:.7)*scale,scale,scale);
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
            tint.globalAlpha=1;tint.globalCompositeOperation='source-over';
            g.drawImage(paint,x,y);
        }
        const held=()=>item(g,kit,d,f,wx,wy);
        // V zadním pohledu by předmět zcela zmizel za batohem.
        const back=d===4&&(f<=13||f>=18);
        if(behind&&!back)held();
        layer(images[0],kit.body,kit.cut==='oblek'?.35:.18);
        if(kit.boot)layer(images[2],kit.boot,.26);
        if(back&&kit.icon?.naturalWidth){
            g.save();
            const small=/pistol|knife|sling|gauntlet|malorian/.test(kit.item);
            const size=small?29:61;
            g.translate(hx+(small?16:0),hy+(small?48:32));
            g.rotate(small?-.2:.05);
            g.drawImage(kit.icon,-size/2,-size/2,size,size);
            g.restore();
        }else if(!behind)held();
        if(kit.glove)layer(images[3],kit.glove,.22);
        const look=f===19?(d+1)%8:d;
        const [x0,y0]=PPKroky[kit.g][look*23];
        layer(images[1],kit.helm,.19,look,kit.head,Math.round(hx-x0),Math.round(hy-y0));
        return cv;
    }
    function draw(g,x,y,h,d,f,load){
        if(!window.PPKroky||!state.char)return false;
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
        const ok=PPTela.draw(g,who,{name,scale:kit.g==='z'?.965:1},d,step,h,now,kit,(p,w,yaw)=>held(g,kit,p,w,yaw,f,h));
        g.restore();return ok;
    }
    function held(g,kit,p,w,yaw,f,h){
        if(!kit.icon?.naturalWidth)return;
        g.save();
        g.translate(p.x*w,p.y*w);
        g.scale(h/106,h/106);
        item(g,kit,Math.round(yaw*4/Math.PI+8)%8,f,0,0);
        g.restore();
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
    return {draw,live,held,color,preload,outfit};
})();
