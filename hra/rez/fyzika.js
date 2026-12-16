// Společný svět pro 3D prohlídku a izometrické mapy. Jednotky jsou metry a sekundy.
// Do JSON patří jen rozměry, materiál a poloha těles, nikoli vazby uvnitř enginu.
window.PPFyzika=(()=>{
    'use strict';
    const C=window.PPCannon,dt=1/60;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const eco=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    const available=()=>!!C?.World&&!reduced.matches;
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
    const quant=n=>Math.round(n*10000)/10000;
    const scale=33,depth=.51,lift=Math.sqrt(1-depth*depth);
    const worldPos=(x,y)=>[x/scale,-y/(scale*depth)];
    const project=p=>({x:p.x*scale,y:-p.y*scale*depth,z:p.z*scale*lift});
    const kinds={
        brick:[1480,.19,.64,'a15a3c'],stone:[2090,.14,.72,'88786b'],timber:[570,.22,.59,'946339'],
        iron:[960,.26,.45,'876251'],sheet:[330,.21,.49,'577271'],glass:[810,.31,.38,'799898'],
        rubber:[480,.55,.72,'363433'],tile:[1270,.24,.59,'995137'],snow:[320,.12,.76,'cdd0cc']
    };
    const vec=(a)=>new C.Vec3(...a);
    const sleeping=b=>b.sleepState===C.Body.SLEEPING;
    const rnd=(seed)=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function create(records=[],options={}){
        if(!available())return null;
        const low=!!eco(),limit=options.limit||(low?26:64),parts=[],obstacles=new Map();
        const w=new C.World({gravity:new C.Vec3(0,0,-9.81),allowSleep:true});
        w.broadphase=new C.SAPBroadphase(w);
        w.broadphase.useBoundingBoxes=true;
        w.solver.iterations=low?5:9;
        w.solver.tolerance=.0005;
        w.defaultContactMaterial.friction=.54;
        w.defaultContactMaterial.restitution=.12;
        w.defaultContactMaterial.contactEquationStiffness=2e6;
        w.defaultContactMaterial.contactEquationRelaxation=4;
        const materials={};
        for(const [name,[,bounce,grip]] of Object.entries(kinds)){
            materials[name]=new C.Material({friction:Math.sqrt(grip),restitution:Math.sqrt(bounce)});
        }
        let floor,field,started=false,previous=null,carry=0,age=0,serial=0,grip=null;
        const floorMaterial=new C.Material({friction:.83,restitution:.51});
        function ground(pits=[]){
            if(floor)w.removeBody(floor);
            field=null;
            let position=new C.Vec3(),shape;
            if(!pits.length)shape=new C.Plane();
            else{
                // Síť má stejný střed a poloměr jako kresba jámy. Vyplnění zvedne i úlomky na dně.
                const size=.5,x0=-16,y0=-120;
                const data=Array.from({length:220},()=>new Float32Array(276));
                for(const pit of pits){
                    const [x,y]=worldPos(pit.x,pit.y);
                    const r=1.02+.16*(pit.level-1);
                    const u=(x-x0)/size,v=(y-y0)/size;
                    for(let i=Math.floor(u)-3;i<=Math.ceil(u)+3;i++)for(let j=Math.floor(v)-3;j<=Math.ceil(v)+3;j++){
                        if(!data[i]||j<0||j>=data[i].length)continue;
                        const t=Math.hypot(i-u,j-v)*size/r;
                        data[i][j]=Math.min(data[i][j],-(.25+.13*pit.level)*Math.max(0,1-t*t));
                    }
                }
                field=shape=new C.Heightfield(data,{elementSize:size});
                position=new C.Vec3(x0,y0,0);
            }
            floor=new C.Body({mass:0,shape,position,material:floorMaterial});
            w.addBody(floor);
            for(const p of parts){
                const b=p.body,a=b.position,z=height(a);
                if(a.z<z){a.z=z+Math.min(...p.dim)*.52;b.aabbNeedsUpdate=true;}
                b.wakeUp();
            }
            if(parts.length)wake();
        }
        function height(a){
            return field?field.getHeightAt(a.x-floor.position.x,a.y-floor.position.y,true):0;
        }
        ground(options.pits);
        function wake(){
            if(!started){previous=null;carry=0;}
            started=true;age=0;
        }
        function forget(key){
            const body=obstacles.get(key);
            if(!body)return;
            w.removeBody(body);obstacles.delete(key);
            for(const p of parts)if(p.body.position.distanceTo(body.position)<body.boundingRadius+2){
                p.body.wakeUp();wake();
            }
        }
        function fixed(key,pos,dim,angle=0){
            if(obstacles.has(key))return;
            const b=new C.Body({position:vec(pos),shape:new C.Box(vec(dim.map(n=>n*.5))),mass:0,material:floorMaterial});
            b.quaternion.setFromEuler(0,0,angle);b.aabbNeedsUpdate=true;
            w.addBody(b);obstacles.set(key,b);
        }
        function save(p){
            const b=p.body,r=p.record;
            const a=b.position,q=b.quaternion,v=b.velocity,u=b.angularVelocity;
            r[4]=quant(a.x);r[5]=quant(a.y);r[6]=quant(a.z);
            r[7]=quant(q.x);r[8]=quant(q.y);r[9]=quant(q.z);r[10]=quant(q.w);
            if(sleeping(b))r.length=11;
            else{
                r[11]=quant(v.x);r[12]=quant(v.y);r[13]=quant(v.z);
                r[14]=quant(u.x);r[15]=quant(u.y);r[16]=quant(u.z);
            }
        }
        function drop(p){
            if(grip?.body===p.body)release();
            w.removeBody(p.body);
            parts.splice(parts.indexOf(p),1);records.splice(records.indexOf(p.record),1);
            options.release?.(p);
        }
        function add(kind,dim,pos,rotation=[0,0,0],velocity=[0,0,0],spin=[0,0,0],mesh=null){
            if(!kinds[kind])kind='stone';
            if(parts.length>=limit)drop(parts.find(p=>sleeping(p.body))||parts[0]);
            const mass=dim.reduce((total,x)=>total*x,kinds[kind][0]);
            const shape=new C.Box(vec(dim.map(n=>n*.5)));
            const b=new C.Body({mass,shape,position:vec(pos),material:materials[kind],
                velocity:vec(velocity),angularVelocity:vec(spin),angularDamping:.29,linearDamping:.11,
                sleepSpeedLimit:.24,sleepTimeLimit:.48});
            if(rotation.length===4){
                b.quaternion.set(...rotation);b.quaternion.normalize();
            }else b.quaternion.setFromEuler(...rotation,'ZYX');
            b.aabbNeedsUpdate=true;
            const p={body:b,kind,dim,record:[kind,...dim.map(quant)],mesh};
            w.addBody(b);parts.push(p);records.push(p.record);serial++;
            save(p);wake();return p;
        }
        const stored=records.splice(0).slice(-limit);
        for(const a of stored){
            if(!Array.isArray(a)||![11,17].includes(a.length)||!Object.hasOwn(kinds,a[0])||
               !a.slice(1).every(Number.isFinite)||a.slice(1,4).some(v=>v<.04||v>9))continue;
            const p=add(a[0],a.slice(1,4),a.slice(4,7),a.slice(7,11),a.slice(11,14),a.slice(14,17));
            if(a.length===11){p.body.sleep();save(p);}
        }
        started=parts.some(p=>!sleeping(p.body));
        // Impuls působí i na dříve spadlé trosky. Mimo střed mění rovněž moment hybnosti.
        function impulse(x,y,radius,strength,z=.12){
            let count=0;
            for(const p of parts){
                const b=p.body,a=b.position;
                const dx=a.x-x,dy=a.y-y,d=Math.hypot(dx,dy,a.z-z);
                if(d>=radius)continue;
                const k=strength*(1-d/radius)**1.35*Math.min(1.7,Math.pow(35/b.mass,.22));
                const length=Math.max(.16,Math.hypot(dx,dy));
                const m=b.mass*k;
                b.wakeUp();
                b.applyImpulse(new C.Vec3(m*dx/length,m*dy/length,m*.69),
                    new C.Vec3(p.dim[0]*.1,p.dim[1]*.08,-p.dim[2]*.1));
                save(p);count++;
            }
            if(count)wake();
            return count;
        }
        // Pevný krok odděluje simulaci od obnovovací frekvence. Pauza na pozadí nevytvoří skok.
        function tick(now,speed=1){
            if(!started||reduced.matches){previous=null;return false;}
            const elapsed=previous==null?0:clamp((now-previous)/1000,0,low?.084:.11);
            previous=now;carry+=elapsed*speed;
            let stepped=false;
            while(carry+1e-8>=dt){
                for(const {body:b} of parts)if(!sleeping(b)){
                    const v=b.velocity.length(),a=b.angularVelocity.length();
                    if(v>12)b.velocity.scale(12/v,b.velocity);
                    if(a>15)b.angularVelocity.scale(15/a,b.angularVelocity);
                }
                w.step(dt);
                carry-=dt;age+=dt;stepped=true;
            }
            if(stepped){
                started=false;
                for(const p of parts.slice()){
                    const b=p.body,a=b.position;
                    if(!Number.isFinite(a.x+a.y+a.z)||a.z< -3){drop(p);continue;}
                    // V těsné hromadě se po dopadu může objevit drobný numerický třes.
                    if(!grip&&age>5.5&&b.velocity.lengthSquared()<.12&&b.angularVelocity.lengthSquared()<.6)b.sleep();
                    if(!grip&&age>9&&b.velocity.lengthSquared()<.36&&b.angularVelocity.lengthSquared()<1.2)b.sleep();
                    if(!sleeping(b))started=true;
                    save(p);
                }
            }
            return started;
        }
        function near(x,y,r){
            return parts.filter(p=>Math.hypot(p.body.position.x-x,p.body.position.y-y)<r);
        }
        function clear(x,y,r){
            for(const p of near(x,y,r))drop(p);
            for(const p of near(x,y,r+2)){p.body.wakeUp();wake();}
        }
        function sync(objects,houses){
            for(const h of houses)if(h.model){
                const [x,y]=worldPos(h.centre.x,h.centre.y);
                for(const wall of h.model.walls){
                    if(wall.level===2){forget(wall.key);continue;}
                    const angle=direction(wall.side,h.flip),ht=heights[h.model.model];
                    fixed(wall.key,[x+Math.cos(angle)*2.87,y+Math.sin(angle)*2.87,ht/2],[.24,5.55,ht],angle);
                }
            }
            for(const o of objects){
                if(o.wall||o.i===11)continue;
                if(o.gone){forget(o.key);continue;}
                const [x,y]=worldPos(o.p.x,o.p.y);
                // Kolize vzdálených kulis počítáme až při změně v jejich okolí.
                if(!parts.some(p=>Math.abs(p.body.position.x-x)<7&&Math.abs(p.body.position.y-y)<7))continue;
                const i=o.i;
                const volume=window.PPTeren?.shape(o.p);
                if(volume){
                    const {length,width,height,theta}=volume;
                    const top=height*(o.p.chipped?.82:1);
                    fixed(o.key,[x,y,top/2],[length,width,top],o.p.flip?theta:-theta);
                    continue;
                }
                const [l,b,h]=i===16||i===32?[3.1,.29,2.1]:
                    [0,1,2,3,4,12,21,33].includes(i)?[.33,.33,4.2]:typeof i==='string'?[2,1.7,2.5]:[1.13,.91,1.24];
                const k=o.p.s;
                fixed(o.key,[x,y,h*k/2],[l*k,b*k,h*k],o.p.flip?Math.PI/4:-Math.PI/4);
            }
        }
        // Nosné pásy zdí a části střechy začínají v lokálních osách domu. Každý kus
        // má vlastní kolizní tvar a hmotnost odvozenou od materiálu a objemu.
        function wall(h,side,collapse,roof,chip,source){
            const [x,y]=worldPos(h.centre.x,h.centre.y),model=h.model.model;
            const ht=heights[model],kind=['sheet','timber','stone','brick','timber'][model];
            const random=rnd(1937+serial*37+side),angle=direction(side,h.flip);
            const c=Math.cos(angle),s=Math.sin(angle);
            const n=chip?2:low?2:collapse?3:4,rows=chip?1:low?1:kind==='brick'?3:2;
            for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
                const along=chip?random()-.5:5.25*((i+.5)/n-.5);
                const z=chip?ht*.71+random()*.32:.19+(ht-.19)*(j+.5)/rows;
                const X=x+c*(chip?3.18:2.86)-s*along,Y=y+s*(chip?3.18:2.86)+c*along;
                const push=source?Math.atan2(Y-source[1],X-source[0]):angle;
                const force=(collapse?.34:.69)+z*.43+random()*(source?1.27:.66);
                const dim=chip?[.15,.22,.18]:[kind==='sheet'?.13:.24,(4.55+random()*.48)/n,(ht-.3)/rows];
                const turn=(.54+random()*1.7)*(collapse&&i%2?-1:1);
                add(kind,dim,[X,Y,z],[0,0,angle],[Math.cos(push)*force,Math.sin(push)*force,.15+random()*.7],
                    [-s*turn,c*turn,(random()-.5)*1.5]);
            }
            if(roof){
                const pitch=[.17,.357,.028,.225,.357][model],a=h.flip?-Math.PI*.75:-Math.PI*.25;
                for(const sign of [-1,1])for(let i=0;i<(low?2:3);i++){
                    const u=sign*1.52,v=(i-(low?.5:1))*(low?2.91:1.93);
                    const X=x+Math.cos(a)*u-Math.sin(a)*v,Y=y+Math.sin(a)*u+Math.cos(a)*v;
                    add(model===3?'tile':model===4?'snow':model===0?'iron':'sheet',
                        [2.26+random()*.58,low?2.38:1.51+random()*.32,.14],[X,Y,ht+.35+pitch*1.47],[0,sign*Math.atan(pitch),a],
                        [c*(random()-.3)+u*.21,s*(random()-.3)+v*.24,random()*.45],
                        [(random()-.53)*2.1,(random()-.45)*2.1,(random()-.5)*1.23]);
                }
            }
        }
        // Městská zástavba používá menší měřítko než dvorce. Rozpad vychází z půdorysu
        // konkrétní parcely, aby se střecha při pádu opřela o nosníky i sousední stavbu.
        function facade(p,unit,blast){
            const width=p.size*unit,span=width/scale,market=p.art==='market';
            const tower=p.art==='tower',high=tower||p.art==='zamek'||p.id==='hotel';
            const [x,y]=worldPos(p.x,p.y-.18*width);
            const edge=span*(tower?.32:.626),ht=span*(high?.554:.343);
            const random=rnd(13+Math.abs(Math.floor(p.x*53+p.y*219)));
            const n=low?2:3,levels=high&&!low?2:1;
            const kind=market||tower?'timber':p.art==='workshop'?'sheet':p.art==='zamek'?'stone':'brick';
            const base=-Math.PI*.25;
            for(let i=0;i<4;i++){
                const a=base+i*Math.PI*.5,c=Math.cos(a),s=Math.sin(a);
                for(let j=0;j<n;j++)for(let row=0;row<levels;row++){
                    const u=((j+.5)/n-.5)*edge,v=edge*.48;
                    const column=market||tower;
                    const section=column?.14:edge*.92/n;
                    const force=(.45+random()*1.14)*(blast?2.16:1);
                    const torque=1.36+(random()-.5)*3;
                    add(kind,[.16,section,ht*.91/levels],[x+c*v-s*u,y+s*v+c*u,ht*(row+.5)/levels],
                        [0,0,a],[c*force,s*force,.22+random()*.51],[-s*torque,c*torque,random()-.5]);
                }
            }
            const c=Math.cos(base),s=Math.sin(base);
            for(const sign of [-1,1])for(let i=0;i<n;i++){
                const u=sign*edge*.27,v=((i+.5)/n-.5)*edge;
                add(high?'tile':market?'timber':'sheet',[edge*.54,edge*.96/n,.11],
                    [x+c*u-s*v,y+s*u+c*v,ht+edge*.089+.12],[0,sign*.238,base],
                    [c*u*.38,s*u*.38,random()*.28],[random()-.5,random()*2-1,random()-.5]);
            }
        }
        function prop(p,chip=false,blast=false){
            const [x,y]=worldPos(p.x,p.y),i=p.i,k=p.s||1,angle=p.flip?Math.PI/4:-Math.PI/4;
            const kind=i===16||i===32?'brick':i===35?'rubber':i===5?'stone':
                i<=4||[12,19,23,31,33,'tower','storage'].includes(i)?'timber':'iron';
            const wide=i===7||i===16||i===32||i==='tower',n=chip?2:low?3:wide?8:5;
            const random=rnd(355+serial*117+Math.round(x*13+y*23));
            for(let j=0;j<n;j++){
                const a=j*2.39+random()*.35,t=chip?.13:k*(wide?.85:.45);
                const mat=i===7&&j===3?'rubber':i===7&&j===6?'glass':kind;
                const dim=chip?[.16,.11,.14]:mat==='timber'?[1.32,.19,.16]:mat==='rubber'?[.54,.53,.19]:
                    mat==='brick'?[.52,.23,.26]:mat==='iron'?[.57,.32,.14]:[.34,.26,.23];
                const speed=(.45+random())*(blast?1.29:.67);
                const z=chip?1.66:i==='tower'?4.83-j*.5:.45+(j%3)*.51;
                add(mat,dim.map(d=>d*k),[x+Math.cos(a)*t,y+Math.sin(a)*t,k*z],[0,random()*.34,angle+a*.19],
                    [Math.cos(a)*speed,Math.sin(a)*speed,(blast?1.82:.42)+random()],
                    [(random()-.5)*7,(random()-.5)*6,random()*4]);
            }
        }
        // Vazba na bod pod prstem působí i mimo těžiště a dovolí díl otočit.
        function release(){
            if(!grip)return;
            w.removeConstraint(grip.joint);w.removeBody(grip.anchor);
            grip.body.wakeUp();
            grip=null;wake();
        }
        function grab(a,b){
            release();
            const ray=new C.RaycastResult();
            w.raycastClosest(vec(a),vec(b),{skipBackfaces:true},ray);
            if(!ray.hasHit||!ray.body.mass)return;
            const body=ray.body,hit=ray.hitPointWorld;
            const anchor=new C.Body({mass:0,position:hit.clone(),type:C.Body.KINEMATIC,collisionFilterMask:0});
            const joint=new C.PointToPointConstraint(body,body.pointToLocalFrame(hit),anchor,new C.Vec3(),body.mass*75);
            w.addBody(anchor);w.addConstraint(joint);body.wakeUp();
            grip={anchor,joint,body};wake();
            return [hit.x,hit.y,hit.z];
        }
        function drag(p){
            if(!grip)return;
            grip.anchor.position.set(...p);
            grip.anchor.aabbNeedsUpdate=true;
            grip.body.wakeUp();wake();
        }
        return {parts,grab,release,drag,add,tick,impulse,fixed,forget,ground,wall,facade,prop,sync,near,clear,height,get active(){return started;}};
    }
    const heights=[3.04,2.85,3.16,5.16,2.85];
    function direction(side,flip){
        const angle=(side-1.5)*Math.PI/2;
        return flip?Math.PI-angle:angle;
    }
    const surfaces=new Map();
    function texture(kind){
        if(surfaces.has(kind))return surfaces.get(kind);
        const tile=document.createElement('canvas');
        tile.width=192;tile.height=128;
        const g=tile.getContext('2d'),random=rnd(13279+kind.length);
        g.fillStyle='#'+kinds[kind][3];g.fillRect(0,0,192,128);
        if(kind==='brick'||kind==='stone'||kind==='tile'){
            const l=kind==='brick'?47:kind==='tile'?34:97,d=kind==='brick'?26:kind==='tile'?44:61;
            for(let j=0;j<128/d;j++)for(let i=-1;i<192/l;i++){
                const x=i*l+(j%2?0:l*.5),y=j*d;
                g.fillStyle='#26180f9c';g.fillRect(x,y,l,3);g.fillRect(x,y,3,d);
                g.fillStyle='#f8caaa73';g.fillRect(x+2,y+3,l-2,2);
                g.fillStyle=random()>.36?'#40221c3e':'#d48e6139';g.fillRect(x+3,y+5,l-3,d-5);
            }
        }else if(kind==='timber'||kind==='iron'||kind==='sheet'){
            const step=kind==='timber'?26:14;
            for(let i=0;i<128;i+=step){
                g.fillStyle='#210f0c78';g.fillRect(0,i,192,5);
                g.fillStyle='#fff4bc64';g.fillRect(0,i+5,192,2);
                for(const x of [9,182]){
                    g.fillStyle='#281e16';g.fillRect(x,i+7,4,4);
                    g.fillStyle='#ceb588';g.fillRect(x,i+7,3,2);
                }
            }
        }
        for(let i=0;i<1950;i++){
            g.fillStyle=random()>.32?'#210e092e':'#ffffde32';
            g.fillRect(random()*192,random()*128,random()*(kind==='timber'?24:5),random()*4);
        }
        g.strokeStyle='#27180f94';g.lineWidth=5;g.strokeRect(0,0,192,128);
        surfaces.set(kind,tile);return tile;
    }
    const sides=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    const normals=[[0,0,-1],[0,0,1],[0,-1,0],[1,0,0],[0,1,0],[-1,0,0]];
    function paint(g,p){
        const {body:b,dim:[l,d,h],kind}=p;
        const points=[];
        for(const z of [-h/2,h/2])for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
            const q=project(b.quaternion.vmult(new C.Vec3(x*l/2,y*d/2,z)));
            points.push([q.x,q.y-q.z]);
        }
        for(let i=0;i<6;i++){
            const [ia,ib,,ic]=sides[i],a=points[ia],b1=points[ib],c=points[ic];
            const u=b1[0]-a[0],v=b1[1]-a[1],s=c[0]-a[0],t=c[1]-a[1];
            if(u*t-v*s>=-.05)continue;
            const n=b.quaternion.vmult(vec(normals[i]));
            const light=clamp(.65*n.z-.43*n.x-.45*n.y,-.35,.95);
            g.save();
            if(u*u+v*v>=s*s+t*t)g.transform(u/192,v/192,s/128,t/128,a[0],a[1]);
            else g.transform(s/192,t/192,u/128,v/128,a[0],a[1]);
            g.drawImage(texture(kind),0,0);
            g.fillStyle=light<.54?'rgba(26,16,11,'+(.34-.58*light)+')':'rgba(255,230,177,'+((light-.54)*.35)+')';
            g.fillRect(0,0,192,128);g.restore();
        }
    }
    // Z-třídění zůstává stejné jako u domů, takže postavy i směrové značky mají přednost.
    function draw(g,sim,add,view){
        if(!sim)return;
        const list=[];
        for(const p of sim.parts){
            const a=p.body.position,{x,y,z}=project(a);
            if(view&&(x<view.left-96||x>view.left+view.w/view.z+96||
                y-z<view.top-120||y-z>view.top+view.h/view.z+135))continue;
            const base=sim.height(a)*scale*lift;
            const r=clamp(Math.max(...p.dim)*13,3.8,34);
            g.save();g.fillStyle='rgba(12,7,5,'+(.56/(1+Math.max(0,z-base)*.022))+')';
            g.beginPath();g.ellipse(x+(z-base)*.19,y-base,r,r*.44,0,0,2*Math.PI);g.fill();g.restore();
            const render=()=>{
                g.save();g.translate(x,y-z);
                if(z<base-4)g.globalAlpha*=.38;
                paint(g,p);g.restore();
            };
            if(add)add(y+1,render);
            else list.push({order:y+z*.24,render});
        }
        for(const o of list.sort((a,b)=>a.order-b.order))o.render();
    }
    return {available,create,draw,worldPos,project,heights};
})();
