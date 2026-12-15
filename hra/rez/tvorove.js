// Druh určuje kostru a případné zbarvení. Záložní atlasy mají pět úhlů a zrcadlené levé profily.
window.PPTvorove=(()=>{
    'use strict';
    const kinds=new Map(),paint=new Map();
    function model(name,group,scale=1,color='',effect=''){
        for(const id of group.split(' '))kinds.set(id,{name,scale,color,effect});
    }
    model('krysa','rat',.65);
    model('krysa','giant_rat',.93,'#49302a');
    model('krysa','mutant_rat',.9,'#89ab36','jed');
    model('kocka','feral_cat',.64,'#a65729');
    model('divoky','wild_dog',.94);
    model('vlk','wolf',1.04);
    model('vlk','alpha_wolf',1.12,'#b59263');
    model('bestie','mutant_dog',1.04);
    model('bestie','toxic_beast',1.14,'#5d802b','jed');
    model('bestie','acid_beast',1.13,'#aba73d','jed');
    model('bestie','irradiated_beast',1.23,'#686d35','zar');
    model('zaba','mutant_frog',.94);
    model('ryba','mutant_fish',.97,'#376d85');
    model('zaba','swamp_creature swamp_beast',1.26,'#404a2b','jed');
    model('jester','deathclaw',1.32,'#754124');
    model('pavouk','cave_spider',.91);
    model('had','snake',.86);
    model('netopyr','bat',.8,'#764c51');
    model('vez','turret');
    model('stroj','robot');
    model('stroj','elite_robot sentinel',1.02,'#4e657d');
    model('stroj','ancient_guardian ai_guardian',1.07,'#b18339','blesk');
    model('kupec','trader mysterious_trader');
    model('hlidka','guard');
    model('lapka','raider_weak',.94,'#423535');
    model('lapka','raider raider_boss');
    model('lapka','slaver slaver_boss',1.03,'#734723');
    model('stin','bandit');
    model('vojak','soldier');
    model('vojak','soldier_zombie',.99,'#716440','jed');
    model('vojak','zombie_cop',1,'#243f5a');
    model('chodec','zombie feral');
    model('chodec','ghoul',1.03,'#63442c');
    model('chodec','toxic_zombie glowing_ghoul glowing_one',1,'#789b42','jed');
    model('chodec','ghost',1,'#99c1be','duch');
    model('obr','experiment mutant',1.15);
    model('obr','mutant_brute zombie_hulk',1.25,'#4d5533');
    model('obr','mutant_behemoth mutant_giant giant_mutant',1.32,'#94592e');
    model('obr','ice_mutant',1.22,'#548cbd','led');
    model('obr','fire_mutant',1.22,'#ac4218','zar');
    model('obr','electric_mutant',1.18,'#3b7582','blesk');
    model('kralovna','mutant_queen',1.18);
    model('pes','dog',1.05);
    model('kocka','cat',.89);
    model('vran','crow',.86);
    model('tulak','survivor orphan_companion');
    model('zena','survivor_f maya_companion');
    model('hlidka','scout');
    model('lecitel','medic_npc');
    model('kupec','trader_npc');
    model('mechanik','engineer_npc');
    model('vojak','warrior legendary_warlord',1,'#515a36');
    model('stin','legendary_assassin',1,'#483756');
    model('stroj','robot_companion',1,'#27635a');
    // Strážci mají v horním panelu nadále vlastní portrét. Na bojišti potřebují
    // skutečnou chůzi, útok i zásah ve všech směrech stejně jako běžné hlídky.
    model('general','commander general_morrison fortress_warlord general_zero',1.04);
    model('general','sergeant drill_sergeant cryo_commander',1,'#36516b','led');
    model('vojak','vault_keeper ammo_guardian metro_guardian',1.05,'#705a3d');
    model('lapka','mine_foreman refinery_boss',1.06,'#5d4031','zar');
    model('vedec','mad_scientist professor_mutant',1.01,'#9b8a4c','jed');
    model('dron','attack_drone orbital_ai ai_core skynet_core',1.1,'#506d79','blesk');
    model('dron','power_core temporal_anomaly plasma_entity',1.13,'#6d4a90','duch');
    model('stroj','security_bot factory_overlord mech_titan',1.13,'#6e503d','blesk');
    model('general','cyber_overlord titan_overlord',1.09,'#385776','blesk');
    model('medved','cave_bear behemoth',1.22);
    model('cerv','sandworm tunnel_dweller',1.12);
    model('cerv','ancient_leviathan',1.15,'#2d6661','led');
    model('hydra','rad_hydra nuclear_abomination',1.17,'#7c9248','jed');
    model('kralovna','cave_queen plague_mother swarm_queen',1.19,'#563450','jed');
    model('bestie','cellar_king',1.14,'#613a2c');
    model('chodec','warden_ghoul corporate_zombie zombie_chief',1.07,'#7f633b','jed');
    model('obr','project_x chemical_horror bio_abomination',1.2,'#476731','jed');
    model('obr','ice_titan',1.24,'#5981b7','led');
    model('stin','shadow_patriarch',1.04,'#48405c','duch');
    ['lapka','general','bestie','stroj','hydra'].forEach((m,j)=>model(m,'clan_boss_t'+(1+j),1.1,'#684335','zar'));
    ['chodec','pavouk','obr','cerv','vedec','medved','jester','stroj','kralovna','hydra'].forEach((m,j)=>
        model(m,'abyss'+(j+1),1.1,'#673c53',j%3===0?'zar':j%3===1?'jed':'blesk'));
    const air=n=>n==='dron'||n==='vran'||n==='netopyr',reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function nameOf(u){
        if(u.isCompanion)return cv2CompanionArt(u.companionId,u.icon);
        const id=String(u.enemyId||u.id||'');
        if(u.isSettler||id.startsWith('settler_'))return 'survivor';
        const pit=/^abyss_boss_(\d+)_r?(\d+)$/.exec(id);
        if(pit)return 'abyss'+abyssTier(+pit[1],+pit[2]);
        return id.replace(/^(?:comp|mini)_/,'').replace(/_(?:ranged|[0-9]+)$/,'');
    }
    function idle(now,seed,guard=false){
        if(reduced.matches)return guard?13:0;
        const t=(now+seed*3571)%7560;
        if(!guard&&t>6250&&t<6990)return 19;
        if(t%1890>1110)return guard?20:18;
        return guard?13:0;
    }
    function colored(im,key,col,x,y){
        if(paint.has(key))return paint.get(key);
        const cv=document.createElement('canvas');
        cv.width=cv.height=128;
        const g=cv.getContext('2d');
        g.drawImage(im,x,y,128,128,0,0,128,128);
        g.globalCompositeOperation='source-atop';g.fillStyle=col+'48';g.fillRect(0,0,128,128);
        if(paint.size>=108)paint.delete(paint.keys().next().value);
        paint.set(key,cv);
        return cv;
    }
    const tools=new Map(),locals={jan:'lucerna',vitek:'hammer',tibor:'lucerna',sara:'posta',kuba:'lucerna',ela:'kosik',karla:'kosik',lea:'posta',urban:'lucerna'};
    const people=new Set(['general','vedec','vojak','lapka','stin','tulak','zena','hlidka','kupec','lecitel','mechanik']);
    // Lidé na ulici i v boji sdílejí kostru a délku kroku hráče.
    // Samostatné profily šetří paměť, výstroj hráče se při kreslení nemění.
    const dress=new Map(Object.entries({
        lapka:    ['kuze', 6,'#ac3d1c','raider'],
        stin:     ['oblek',8,'#393241','stealth'],
        vojak:    ['vesta',4,'#526251','combat'],
        general:  ['plat', 2,'#445069','steel'],
        hlidka:   ['vesta',7,'#6c6341','combat'],
        kupec:    ['kuze', 2,'#9b682f','leather'],
        mechanik: ['kosile',5,'#675d43','engineer'],
        tulak:    ['kosile',0,'#805c46','worn'],
        zena:     ['kosile',1,'#59756d','worn','z'],
        postacka: ['kuze', 3,'#485378','cap','z'],
        lecitel:  ['oblek',3,'#ece2c1','medic','z'],
        vedec:    ['oblek',6,'#d7c590','medic'],
        hostinsky:['kosile',2,'#863e23','leather'],
        rosa:     ['kuze', 1,'#783756','leather','z'],
        technik:  ['vesta',5,'#42657f','engineer','z']
    }).map(([role,[cut,head,color,helm,g='m']])=>[role,{
        signature:'role-'+role,g,head,helm:head>1?helm:'',color,
        mesh:cut+'-'+g,boot:'hiking',glove:head>=4?'leather':'',role
    }]));
    function handItem(u,m){
        if(!m||!people.has(m.name))return '';
        if(u.isCompanion){
            const comp=(state.companions||[]).find(c=>c.uniqueId===u.companionId||c.id===u.companionId);
            const tool=comp?.equipped?.weapon;
            const pic=String(tool?.icon||'').match(/img\/items\/([\w-]+)\.webp/);
            if(pic)return pic[1];
            if(tool?.id&&/^[\w-]+$/.test(tool.id))return tool.id;
            return ({mechanik:'hammer',kupec:'kosik',hlidka:'knife',vojak:'machete',lecitel:'posta'})[m.name]||'';
        }
        if(m.name==='vedec')return '';
        return u.isRanged||m.name==='vojak'||m.name==='general'?'rifle':m.name==='lapka'?'bat':'machete';
    }
    function accessory(g,item,grip,w,row,f,now){
        const [x,y]=grip;
        g.save();g.scale(w/128,w/128);g.translate(x-64,y-94.72);g.shadowBlur=0;g.shadowOffsetX=0;
        const walking=f>0&&f<=12;
        g.rotate(walking?.19*Math.sin(f*.52):.04*Math.sin(now*.004));
        if(item==='lucerna'){
            const brightness=.8+.096*Math.sin(now*.009+x)+.07*Math.sin(now*.016);
            g.fillStyle='#231c14';g.fillRect(-6,4,12,16);g.fillRect(-3,1,6,6);
            g.fillStyle='#fcc479';g.fillRect(-3.7,7,7.4,9);
            g.fillStyle='#fff9da';g.fillRect(-1.6,8,3.2,7);
            const light=g.createRadialGradient(0,12,0,0,12,38);
            light.addColorStop(0,'#ffb740d0');light.addColorStop(1,'#ff7b1300');
            g.globalAlpha*=brightness;g.globalCompositeOperation='screen';g.fillStyle=light;g.fillRect(-38,-26,76,76);
        }else if(item==='posta'||item==='kosik'){
            const basket=item==='kosik';
            g.strokeStyle='#322017';g.lineWidth=2;g.beginPath();g.arc(0,8,9,Math.PI,2*Math.PI);g.stroke();
            g.fillStyle='#251a14';g.fillRect(-12,6,24,16);
            g.fillStyle=basket?'#987043':'#77462b';g.fillRect(-11,6,22,14);
            g.fillStyle='#b28954';g.fillRect(-11,6,22,4);
            if(basket)for(let k=0;k<4;k++){g.fillStyle=k%2?'#7a2816':'#b59b4f';g.beginPath();g.arc(k*5-7,5,3.3,0,7);g.fill();}
            else{g.fillStyle='#d5bc8a';g.fillRect(-6,11,12,6);}
        }else{
            if(!tools.has(item)){
                const im=new Image();im.onload=()=>{ve2Kick();_cv2Kick();};
                im.src='img/items/'+item+'.webp?v=1';tools.set(item,im);
            }
            const im=tools.get(item),s=/knife|pistol/.test(item)?23:item==='rifle'?51:39;
            if(im.naturalWidth){
                const attack=f>13&&f<17;
                g.rotate(attack?.46:(f===13?.21:1.04)+.24*Math.cos(f*.5));
                g.scale(row===0||row===4?.65:1,1);
                if(/knife|machete/.test(item))g.rotate(Math.PI);
                g.drawImage(im,-s*.26,-s*.68,s,s);
            }
        }
        g.restore();
    }
    function draw(g,m,dir,frame,h,now,seed,item,who,step){
        if(!m)return false;
        const flip=dir>4,row=flip?8-dir:dir,bird=air(m.name);
        if(bird&&!reduced.matches&&(frame===0||frame===13||frame>=18))frame=1+Math.floor((now+seed*733)/61)%12;
        if(frame===20)frame=18;
        const w=h*m.scale*1.61,x=frame*128,y=row*128,t=now/1000+seed;
        const glow=({led:'#91d9ff',blesk:'#58dcff',zar:'#ff6b12',jed:'#bbec55',duch:'#b6efee'})[m.effect];
        g.save();
        if(glow){
            g.shadowColor=glow;g.shadowBlur=6;g.shadowOffsetX=0;
            if(m.effect==='duch')g.globalAlpha*=.62+.13*Math.cos(t*3);
        }
        const kit=dress.get(m.name);
        if(kit){
            h*=2.03/2.06*(kit.g==='z'?.965:1);
            if(step.activity&&step.walk==null){
                const a=step.activity;
                step={...step,look:a==='chat'||step.look,guard:a==='alert'||step.guard,
                    lean:a==='search'?.72:a==='work'?.39+Math.cos(now*.005)*.19:a==='rest'?.66:0};
            }
        }
        const live=window.PPTela?.draw(g,who,m,dir,step,h,now,kit,item?(p,width,yaw)=>{
            g.save();g.translate(p.x*width,p.y*width);
            if(Math.sin(yaw)<-.1)g.scale(-1,1);
            accessory(g,item,[64,94.72],w,row,frame,now);
            g.restore();
        }:null);
        if(!live){
            const img=PPLes.art.load('les-tvor-'+(m.name==='ryba'?'zaba':m.name));
            if(!img){g.restore();return false;}
            if(flip)g.scale(-1,1);
            if(bird&&!reduced.matches)g.translate(0,-h*(.136+.059*Math.sin(t*5)));
            const grip=item&&window.PPDlane?.[row*20+frame];
            if(grip?.[2])accessory(g,item,grip,w,row,frame,now);
            if(m.color)g.drawImage(colored(img,m.name+m.color+':'+x+':'+y,m.color,x,y),-w*.5,-w*.74,w,w);
            else g.drawImage(img,x,y,128,128,-w*.5,-w*.74,w,w);
            if(grip&&!grip[2])accessory(g,item,grip,w,row,frame,now);
        }
        if(glow&&!reduced.matches){
            g.fillStyle=glow;g.shadowBlur=2;
            for(let i=0;i<8;i++){
                const k=(i*.382+t*.68)%1;
                g.globalAlpha=.71*(1-k);
                const x=Math.sin(30*i+t*3)*w*.19,y=-(k*.47+.15)*w;
                g.fillRect(x,y,1.9,1.9);
                if(m.effect==='blesk'&&k<.18){
                    g.strokeStyle=glow;g.beginPath();g.moveTo(x,y);g.lineTo(x-3,y-9);g.lineTo(x+2,y-7);g.lineTo(x+1,y-17);g.stroke();
                }
            }
        }
        g.restore();return true;
    }
    function patrol(g,e,f,h,now,activity){
        const id=nameOf(e),m=kinds.get(id)||kinds.get(e.isBoss?'commander':'raider');
        const i=e.cell.x+e.cell.y*7,dir=e.facing??(i%8);
        const d=f<1?PPLes.art.turn(e.move.was??dir,dir,f):dir;
        const walk=f<1?(e.move.stride||0)+f*(e.move.length||1):null;
        return draw(g,m,d,f<1?1+Math.floor(walk%1*12):activity==='alert'?13:idle(now,i),h,now,i,handItem(e,m),e,
            {walk,activity});
    }
    function combat(g,G,cs,u,a,p,now,h){
        const m=kinds.get(nameOf(u))||kinds.get(u.isBoss?'commander':u.isCompanion?'survivor':'raider');
        const from=G.center(u.x,u.y);
        const {facing,turn}=PPLes.art;
        const strike=a?.strike,k=strike?(now-strike.t)/360:2,seed=u.x+u.y*7;
        let frame=idle(now,seed,true),d=u.facing??4;
        if(p.moving&&a){
            const to=facing(G.center(a.sx,a.sy),from,d);
            if(a.prevStep!==a.t0){a.fromDir=d;a.prevStep=a.t0;}
            d=turn(a.fromDir??d,to,p.k);
            frame=1+Math.min(11,Math.floor(p.k*12));
        }else if(k>=0&&k<1){
            d=facing(from,G.center(strike.x,strike.y),d);
            frame=k<.24?14:k<.57?15:16;
        }else{
            const near=_cv2Nearest(cs,u);
            if(near)d=facing(from,G.center(near.x,near.y),d);
        }
        if(a?.hitT&&now-a.hitT<230||!u.alive)frame=17;
        u.facing=d;
        return draw(g,m,d,frame,h,now,seed,handItem(u,m),u,PPLes.art.action(u,a,p,now));
    }
    const residents=['zena','tulak','lecitel','hlidka','zena','zena'];
    const clothes={rosa:'#783756',rada:'#42657f',sara:'#8a5e3a',karla:'#656734',lea:'#2e403e',zora:'#2c4867',jan:'#474837',tibor:'#844629',urban:'#433238',boris:'#b4804b'};
    const faces=['zena','tulak','lecitel','hlidka','kupec','mechanik','rosa','postacka','technik','hostinsky'];
    function resident(p){
        return ({vitek:'mechanik',kuba:'mechanik',otakar:'hostinsky',boris:'kupec',rosa:'rosa',
            sara:'postacka',rada:'technik',zora:'postacka',karla:'postacka',tibor:'tulak'})[p.id]||residents[p.style];
    }
    function portrait(g,p){
        const idx=faces.indexOf(resident(p)),img=PPLes.art.load('les-tvare');
        if(!img||idx<0)return false;
        g.drawImage(img,idx%5*192,Math.floor(idx/5)*192,192,192,-3,0,92,92);
        return true;
    }
    function citizen(g,p,now,target){
        const name=resident(p);
        const seed=p.id.charCodeAt(0)*13+p.id.length;
        const frame=p.frame||(target?(Math.sin(now*.008)>0?18:0):idle(now,seed));
        return draw(g,{name,scale:1,color:clothes[p.id]},p.dir,frame,PPTeren.other,now,seed,locals[p.id],p,
            {walk:p.frame?p.stride:null,look:target,activity:target||p.chat>0?'chat':p.activity});
    }
    return {idle,combat,patrol,citizen,resident,portrait,known:u=>kinds.has(nameOf(u)),model:id=>kinds.get(id)};
})();
