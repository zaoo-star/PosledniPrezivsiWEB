// Zkušební scéna používá stejné modely a efekty jako mapa. Nespouští klienta ani přihlášení.
const fieldArt={eco:()=>false},state={weather:{current:'sunny'}};
const sprites=new Map();
window.PPLes={art:{load(name){
    if(!sprites.has(name)){
        const img=new Image();
        img.src='../rez/'+name+'.webp?v=1';sprites.set(name,img);
    }
    const img=sprites.get(name);
    return img.naturalWidth?img:null;
}}};
function ve2Kick(){}
(()=>{
    const $=s=>document.querySelector(s),cv=$('#yard'),g=cv.getContext('2d');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const tabs=[...document.querySelectorAll('nav button')],areas=['areal','zem','snih'];
    const art=PPLes.art.load,hit=$('#hit'),status=$('#status');
    let area=0,stage=0,cs,fire,sim,loaded=false,last=0,stamp=0;
    function reset(){
        sim=PPFyzika.create();
        if(sim){
            sim.fixed('vrak',[...PPFyzika.worldPos(38,-42),.2],[4.92,1.94,.4],-Math.PI/4);
            if(!area)sim.fixed('zed',[...PPFyzika.worldPos(123,-68),1.22],[3.86,.34,2.44],-Math.PI/4);
        }
        cs={ve2:{hero:{x:10,y:15}},enemies:[]};
        fire=null;stage=0;stamp=0;update();
    }
    function update(){
        const rain=PPTeren.wet();
        hit.disabled=!loaded;
        hit.textContent=['Spustit výbuch','Uhasit','Zasypat jámu','Znovu'][stage];
        $('#condition').textContent=['Neporušený terén',rain?'Trosky v dešti dohoří rychleji':'Trosky hoří a postupně dohasnou','Kráter zpomalí chůzi a zlepší obranu','Jáma je zasypaná. Vrak zůstal.'][stage];
        status.textContent=loaded?['Vyzkoušej poškození okolí','Oheň na kraji jámy','Obrana v jámě +20 %','Klepni do trosek'][stage]:'Načítám oblast…';
        $('#roof').setAttribute('aria-pressed',String(rain));
        $('#roof').textContent=rain?'Bez deště':'Déšť';
        tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===area)));
        $('h1').textContent=tabs[area].textContent;
    }
    async function select(i){
        area=i;loaded=false;reset();
        const keys=['les-vraky','les-plamen','les-ohen','les-'+areas[i]];
        if(i)keys.push(i===1?'les-objekty':'les-svet');
        keys.forEach(art);
        try{
            await Promise.all(keys.map(k=>sprites.get(k).decode()));
            if(i!==area)return;
            loaded=true;update();draw(performance.now());
        }catch(e){if(i===area)status.textContent='Načtení selhalo. Vyber místo znovu.';}
    }
    tabs.forEach((b,i)=>b.onclick=()=>select(i));
    $('#restart').onclick=()=>{reset();draw(performance.now());};
    $('#roof').onclick=()=>{
        const wet=PPTeren.wet(),now=Date.now();
        state.weather.current=wet?'sunny':'rain';
        PPTeren.weather(fire,!wet,now);
        update();
    };
    hit.onclick=()=>{
        if(!loaded)return;
        if(stage===3)return reset();
        if(!stage){
            const p={x:0,y:0,i:6};
            const field={targets:[p],valid:()=>true,clear:()=>true,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
                breakAt:()=>true,scorch:()=>{fire=PPTeren.ignite(p);fire.duration*=.42;}};
            PPSkody.impact(cs,field,p,PPSkody.plan(cs,field,p));
            if(sim){
                sim.ground([{x:-26,y:19,level:3}]);
                sim.prop({i:6,x:-26,y:19,s:1.55},false,true);
                sim.prop({i:7,x:38,y:-42,s:1},false,true);
                sim.impulse(...PPFyzika.worldPos(-26,19),4.6,4.4);
            }
            stamp=performance.now();
        }else if(stage===1)fire=null;
        else sim?.ground();
        stage++;update();draw(performance.now());
    };
    function draw(now){
        if(!loaded)return;
        const rain=PPTeren.wet(),dpr=Math.min(2,devicePixelRatio||1);
        const width=Math.round(cv.clientWidth*dpr),height=Math.round(cv.clientHeight*dpr);
        if(!width||!height)return;
        if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height;}
        const scale=Math.min(width/310,height/298),W=width/scale,H=height/scale;
        g.setTransform(scale,0,0,scale,width*.5,height*.55);
        const bg=art('les-'+areas[area]);
        const bw=Math.max(960,W*1.12,H*1.25);
        g.drawImage(bg,-bw*.5,-bw*.47,bw,bw*.882);
        const shade=g.createRadialGradient(0,-10,50,0,-10,Math.max(W,H)*.65);
        shade.addColorStop(0,'#1d19111a');shade.addColorStop(1,'#0e1114cf');
        g.fillStyle=shade;g.fillRect(-W,-H,2*W,2*H);
        function prop(i,x,y,s,chipped=false,gone=false,sprite=null,flip=false){
            const w=(i===7?84:i===6?39:i===33?18:48)*s;
            g.save();g.translate(x+3,y+1);g.scale(w,w*.4);
            const shadow=g.createRadialGradient(0,0,0,0,0,1.22);
            shadow.addColorStop(0,'#100905dd');shadow.addColorStop(.63,'#0f0b0897');shadow.addColorStop(1,'#0f0b0800');
            g.fillStyle=shadow;g.fillRect(-1.25,-1.25,2.5,2.5);g.restore();
            PPTeren.paint(g,{i,x,y,s,chipped,gone,sprite,flip},art('les-vraky'));
        }
        if(!area){
            prop(31,107,-153,1.66,false,false,8);
            prop(7,-58,-136,1.29,true,false,1);
            prop(33,-121,-29,1.02);
            prop(16,123,-68,1.16,true);
            prop(35,-116,105,1.42);
            prop(31,106,141,1.24,false,false,null,true);
        }else{
            function tree(x,y,s){
                const img=art(area===1?'les-objekty':'les-svet');
                g.drawImage(img,10,0,459,421,x-153*s,y-262*s,306*s,281*s);
            }
            tree(-141,-49,1.14);tree(-41,-138,.92);tree(142,-76,1);
            prop(16,32,-145,1.21,true);
            prop(35,-109,102,1.1);
        }
        prop(7,38,-42,1.42,false,!!stage);
        if(!stage)prop(6,-26,19,1.63);
        else if(stage===3)prop(6,-26,19,1,false,true);
        else PPTeren.crater(g,{x:6,y:1,level:3},areas[area],-26,19,now);
        if(sim){
            sim.tick(now);PPFyzika.draw(g,sim);
        }
        if(fire){
            const h=PPTeren.heat(fire);
            PPTeren.burn(g,art('les-ohen'),17,-7,1.32,now,h);
            PPTeren.burn(g,art('les-ohen'),-59,4,.72,now,h);
            if(!h){fire=null;stage=2;update();}
        }
        if(stamp&&now-stamp<1800)PPSkody.draw(g,{center:()=>({x:-26,y:19,cw:59})},cs,now);
        if(area){
            const img=art(area===1?'les-objekty':'les-svet');
            g.drawImage(img,10,0,459,421,131-153*.94,172-262*.94,306*.94,281*.94);
        }
        if(rain){
            g.fillStyle='#44678136';g.fillRect(-W,-H,2*W,2*H);
            g.strokeStyle='#c1e1ff65';g.lineWidth=.85;g.beginPath();
            for(let i=0;i<118;i++){
                const v=(i*.729+(reduced.matches?0:now*.0012))%1;
                const x=W*((i*.4641)%1-.55)+v*33,y=H*(v-.58);
                g.moveTo(x,y);g.lineTo(x+2.4,y+12);
            }
            g.stroke();
        }
    }
    function loop(t){
        if(t-last>=(reduced.matches?350:32)&&(sim?.active||fire||PPTeren.wet()||t-stamp<1900||t-last>450)){
            draw(t);last=t;
        }
        requestAnimationFrame(loop);
    }
    cv.onclick=e=>{
        if(!sim||stage<1)return;
        const r=cv.getBoundingClientRect(),k=Math.min(r.width/310,r.height/298);
        const point=PPFyzika.worldPos((e.clientX-r.left-r.width*.5)/k,(e.clientY-r.top-r.height*.55)/k);
        sim.impulse(...point,2.8,3.8);
    };
    new ResizeObserver(()=>draw(performance.now())).observe(cv);
    select(0);requestAnimationFrame(loop);
})();
