// Jediná prostorová kamera pro postavy na izometrickém plátně. Mapa si dál
// řídí třídění, výběr cíle, stíny a počasí. Klouby ani GL objekty se neukládají.
window.PPTela=(()=>{
    'use strict';
    const base=new URL('.',document.currentScript.src);
    // Tvorové s vlastní texturou mají i vlastní soubor, jinak by se kvůli kryse stahovala celá zvěř.
    const own=new Set('obr chodec kralovna stroj vez pavouk pes divoky vlk bestie krysa kocka jester medved zaba ryba had netopyr vran dron cerv hydra'.split(' '));
    const pack=new Map(),data=new Map(),loaded=new Map(),reading=new Map();
    const groups={
        lide:'tulak hlidka zena lecitel kupec mechanik rosa postacka technik hostinsky',
        lidstvo:'lapka vojak chodec obr kralovna stin general vedec',
        zvirata:'pes divoky vlk bestie krysa kocka jester zaba medved hydra ryba',
        tvory:'had vran netopyr stroj vez pavouk cerv dron'
    };
    for(const [group,list] of Object.entries(groups))for(const id of list.split(' '))pack.set(id,group);
    const detail=document.currentScript.hasAttribute('data-detail');
    const size=detail?768:512,span=3.54,cy=.706,tilt=.51,up=Math.sqrt(1-tilt*tilt),tau=2*Math.PI;
    // V atlasu se při omezeném pohybu rozběhne animace až na pokyn.
    const reduced=detail?{matches:false}:matchMedia('(prefers-reduced-motion: reduce)');
    const eco=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    const ready=()=>{window.ve2Kick?.(240);window._cv2Kick?.(240);};
    const preview=!!window.DecompressionStream;
    let gl,canvas,program,uniform,soft,failed=!preview||(!detail&&!window.WebGL2RenderingContext),serial=0;
    const models=new Map(),actors=new WeakMap();
    const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 point;
    layout(location=1) in vec2 indexAO;
    layout(location=2) in vec3 normal;
    layout(location=3) in float glow;
    layout(location=4) in vec4 paint;
    layout(location=5) in vec2 uv;
    // Druhá kost a její váha. Starší sítě mají váhu nulovou.
    layout(location=6) in vec2 skin;
    out vec2 texcoord;
    out vec3 fabricLight;
    out vec4 surface;
    uniform mat4 bone[56];
    uniform float finish;
    uniform vec4 view;
    uniform float studio;
    uniform vec2 lens;
    uniform vec4 tint;
    out vec3 shade;
    out vec3 pos;
    void main(){
        mat4 m=bone[int(indexAO.x)];
        if(skin.y>0.)m+=(bone[int(skin.x)]-m)*(skin.y/255.);
        mat3 rot=mat3(view.x,view.y,0., -view.y,view.x,0., 0.,0.,1.);
        vec3 p=rot*(m*vec4(point/8192.,1.)).xyz;
        mat3 axis=mat3(m);
        vec3 lengths=vec3(dot(axis[0],axis[0]),dot(axis[1],axis[1]),dot(axis[2],axis[2]));
        vec3 n=normalize(rot*axis*(normal/max(lengths,vec3(.000001))));
        float a=cos(view.w),b=sin(view.w);
        mat3 fall=mat3(1.,0.,0., 0.,a,b, 0.,-b,a);
        p=fall*p;
        p.z+=view.z;
        n=fall*n;
        surface=vec4(n,indexAO.y/255.);
        float elevation=mix(.51,.034,studio);
        float front=sqrt(1.-elevation*elevation);
        gl_Position=vec4(p.x/lens.x,(p.y*elevation+p.z*front-lens.y)/lens.x,(p.y*front-p.z*elevation)/4.,1.);
        if(tint.a<0.){
            texcoord=uv;
            shade=vec3(.96,.93,.87)*glow;
            return;
        }
        vec3 key=normalize(vec3(-.68,-.68,.9));
        vec3 eye=vec3(0.,-front,elevation);
        float occlusion=indexAO.y/255.;
        float diff=max(0.,dot(key,n));
        float rim=max(0.,dot(n,normalize(vec3(.6,.68,.67))));
        float sheen=pow(max(0.,dot(normalize(key+eye),n)),18.)*(.045+paint.w*.61);
        vec3 pigment=mix(paint.rgb,tint.rgb,tint.a);
        if(finish>0.)pigment=mix(paint.rgb,paint.rgb*(.42+1.6*tint.rgb),tint.a);
        vec3 ambient=vec3(.389,.434,.515)+n.z*.139;
        vec3 light=ambient+diff*vec3(1.02,.89,.73)+rim*vec3(.61,.43,.26);
        shade=pigment*light*occlusion + vec3(1.,.91,.73)*sheen*occlusion
             +rim*vec3(.195,.126,.069)*occlusion+paint.rgb*glow*.84;
        float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        shade+=vec3(.23,.36,.46)*edge*max(0.,n.x)*occlusion;
        pos=point/8192.;
        // Kůže končetin je v souřadnicích článku dlouhého jednu jednotku.
        if(finish==1.&&lengths.z<.48)pos=vec3(pos.x,pos.z*sqrt(lengths.z),pos.y);
        texcoord=uv;
        float lambert=max(0.,dot(n,normalize(vec3(-.5,-.88,.6))));
        fabricLight=vec3(.69,.73,.79)+vec3(.45,.395,.30)*lambert+vec3(.29,.19,.085)*rim+vec3(.06,.085,.12)*edge;
        fabricLight+=vec3(.12)*n.z;
    }`;
    const fs=`#version 300 es
    precision highp float;
    in vec3 shade;
    in vec3 pos;
    in vec2 texcoord;
    in vec3 fabricLight;
    in vec4 surface;
    uniform sampler2D skinMap;
    uniform float wear;
    uniform vec3 lids;
    uniform float finish;
    uniform vec4 tint;
    out vec4 pixel;
    void main(){
        if(tint.a<0.){
            vec4 source=texture(skinMap,texcoord,-.45);
            if(source.a<.39)discard;
            vec3 ink=shade.x<.9?mix(vec3(.24,.205,.168),source.rgb,.43):source.rgb;
            pixel=vec4(ink*shade,1.);
            return;
        }
        vec3 p=fract(floor(pos*136.)*vec3(.105,.113,.121));
        p+=dot(p,p.zyx+31.7);
        float grain=fract((p.x+p.y)*p.z);
        float dust=smoothstep(.35,1.,abs(sin(pos.z*89.+pos.y*14.)))*grain;
        vec3 base=shade*(.93+.126*grain)+vec3(.052,.031,.011)*dust;
        if(finish>4.5){
            // Upečená textura tvora. Průhlednost nese výšku povrchu, z jejích
            // rozdílů vznikne drobný reliéf vrásek, šupin a látky.
            if(texcoord.x>.0001){
                vec4 source=texture(skinMap,texcoord,-.5);
                vec3 n=normalize(surface.xyz);
                vec2 slope=clamp(vec2(dFdx(source.a),dFdy(source.a))*4.2,-.6,.6);
                n=normalize(n-vec3(slope.x,-.51*slope.y,.86*slope.y));
                float key=max(0.,dot(n,normalize(vec3(-.56,-.72,.78))));
                float rim=pow(max(0.,dot(n,normalize(vec3(.55,.62,.62)))),1.35);
                float gloss=pow(max(0.,dot(n,normalize(vec3(-.36,-.98,.92)))),26.);
                vec3 ink=source.rgb*mix(vec3(1.),.43+1.6*tint.rgb,min(1.,tint.a*2.5));
                base=ink*(vec3(.47,.53,.62)+n.z*.2+vec3(1.10,1.0,.88)*key+vec3(.66,.55,.42)*rim);
                float edge=pow(1.-clamp(dot(n,vec3(0.,-.86,.51)),0.,1.),3.);
                base+=ink*vec3(.5,.62,.72)*edge+vec3(.20,.185,.16)*gloss*smoothstep(.55,.95,source.a);
            }
        }else if(finish>0.){
            // Vzor sleduje kost i při změně směru. Mipmapy slučují jemné chlupy v dálce.
            vec2 uv0=vec2(pos.x+pos.z*.76,pos.y+pos.z*.32);
            vec2 uv1=vec2(pos.z-pos.x*.36,pos.y+pos.x*.55);
            vec4 field=texture(skinMap,uv0*.96,-.41);
            vec4 detail=texture(skinMap,uv1*1.74,-.32);
            // Jemné rýhy v mokré kůži a záblesk na hranách přímo ve směru světla.
            vec4 fleck=texture(skinMap,uv1*3.93,-.25);
            vec3 normal=normalize(surface.xyz+vec3(fleck.b-.5,field.g-.5,detail.b-.5)*.24);
            float spec=pow(max(0.,dot(normal,normalize(vec3(-.48,-1.28,1.05)))),24.);
            float side=pow(max(0.,dot(normal,normalize(vec3(.91,.18,.64)))),6.);
            float frost=(field.g-.5)*.51+(detail.g-.5)*.34;
            if(finish<1.5){
                float hair=(fleck.r-.5)*.58+(detail.r-.5)*.24;
                base+=vec3(.059,.065,.074)*spec;
                base*=.94+hair+frost*.61;
                base+=vec3(.142,.116,.085)*max(hair,0.);
            }else if(finish<2.5){
                float d=field.g*.7+detail.g*.3;
                float pattern=smoothstep(.57,.642,d);
                float border=smoothstep(.506,.596,d)-pattern;
                base*=.86+border*.38-pattern*.59+(detail.b-.5)*.56;
                base+=vec3(.174,.187,.167)*smoothstep(.78,.96,field.b);
                base+=vec3(.227,.246,.235)*spec*(.72+fleck.g);
            }else if(finish<3.5){
                float oxide=smoothstep(.55,.74,field.g+.18*(detail.g-.5));
                base=mix(base,base*vec3(.98,.55,.31),oxide*.75);
                base=base*(.91+frost)+vec3(.32,.288,.231)*smoothstep(.59,.91,field.a);
            }else{
                float scars=smoothstep(.444,.482,detail.g)-smoothstep(.49,.54,detail.g);
                base*=vec3(.94,.94,.937)+frost+(fleck.b-.5)*.34-vec3(.093,.219,.225)*scars;
                base+=vec3(.153,.154,.147)*spec*(.59+detail.b);
                base+=vec3(.085,.021,.006)*smoothstep(.58,.8,field.g);
            }
            base+=vec3(.189,.215,.226)*side*surface.w;
            base=mix(vec3(dot(base,vec3(.27,.58,.15))),base,.87);
        }
        if(texcoord.x>.0001&&finish<4.5){
            vec4 source=texture(skinMap,texcoord,-.34);
            vec3 ink=source.rgb*(.985+.03*grain);
            // Drobné sevření víček jen na obličeji v detailu výbavy.
            if(lids.z>.001&&pos.y<-.048){
                vec2 eyePatch=texcoord*1254.-lids.xy;
                float u=(abs(eyePatch.x)-37.)/17.8;
                if(abs(u)<1.&&abs(eyePatch.y)<11.){
                    float border=sqrt(max(0.,1.-u*u));
                    float line=border*5.2;
                    float y=eyePatch.y+1.6*u;
                    float cover=(1.-smoothstep(.76,1.05,length(vec2(u,y/9.3))))*lids.z;
                    vec3 skin=textureLod(skinMap,vec2(texcoord.x,(lids.y+12.+2.*u)/1254.),.5).rgb;
                    float edge=smoothstep(.35,2.1,abs(y-line*.62));
                    ink=mix(ink,skin*(.43+.47*edge),cover);
                }
            }
            // Přimíchání barev zachovává jas původních švů a texturu povrchu.
            ink*=mix(vec3(1.),.43+1.6*tint.rgb,tint.a);
            base=mix(base,ink*surface.w*fabricLight*(.948+.067*smoothstep(-.25,.84,surface.z))+.045*pow(max(0.,dot(surface.xyz,vec3(-.39,-.61,.68))),14.),smoothstep(.35,.91,source.a));
        }
        if(wear>0.){
            float grime=smoothstep(.15,.87,grain+.24*sin(pos.z*29.+pos.x*17.));
            base=mix(base,base*vec3(.69,.48,.36)+vec3(.084,.051,.02),wear*(.35+.63*grime));
            float nick=abs(fract(pos.x*39.+pos.z*93.)-.5);
            base+=wear*vec3(.24,.18,.11)*smoothstep(.42,.49,nick)*smoothstep(.80,.98,grain);
        }
        pixel=vec4(base,1.);
    }`;
    function init(){
        if(failed)return false;
        if(soft)return true;
        if(gl)return !!program&&!gl.isContextLost();
        try{
            if(hardware())return true;
        }catch(e){console.warn('3D bez grafického zrychlení',e);}
        if(detail&&window.PPProjekce){
            soft=PPProjekce(size);
            return true;
        }
        failed=true;return false;
    }
    function hardware(){
        canvas=document.createElement('canvas');canvas.width=canvas.height=size;
        gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
        if(!gl)return false;
        canvas.addEventListener('webglcontextlost',e=>{
            e.preventDefault();program=null;models.clear();reading.clear();
        });
        canvas.addEventListener('webglcontextrestored',()=>{gl=null;prop=null;reading.clear();surfaces.clear();ready();});
        const prog=gl.createProgram();
        for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
            const s=gl.createShader(type);
            gl.shaderSource(s,src);gl.compileShader(s);
            if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
            gl.attachShader(prog,s);gl.deleteShader(s);
        }
        gl.linkProgram(prog);
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);program=prog;
        gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
        uniform={};blank=bindSurface(null);surfaces.clear();swatch=null;
        for(const k of ['bone','view','tint','studio','lens','lids','finish','wear'])uniform[k]=gl.getUniformLocation(program,k);
        return true;
    }
    const surfaces=new Map();
    let blank;
    function bindSurface(image){
        const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,image?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
        if(image){
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
            gl.generateMipmap(gl.TEXTURE_2D);
        }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        return tex;
    }
    // Jediná sdílená dlaždice 128 × 128 pro srst, kůži a zvětralý kov.
    // Všechny čtyři kanály připravíme až při prvním setkání s tvorem.
    let swatch;
    function materials(){
        if(swatch)return swatch;
        const n=128,noise=new Float32Array(n*n),pixels=new Uint8Array(n*n*4);
        let seed=127;
        for(let i=0;i<noise.length;i++){
            seed=(Math.imul(seed,1664525)+1013904223)>>>0;
            noise[i]=seed/4294967296;
        }
        const field=(x,y,n=128)=>noise[((y&(n-1))<<7)+(x&(n-1))];
        function sample(x,y,n){
            const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
            return (field(u,v,n)*(1-a)+field(u+1,v,n)*a)*(1-b)+
                (field(u,v+1,n)*(1-a)+field(u+1,v+1,n)*a)*b;
        }
        for(let y=0;y<n;y++)for(let x=0;x<n;x++){
            const i=(y*n+x)*4,d=sample(x/8,y/8,16),k=sample(x/4,y/4,32);
            const stripe=x+4.3*d+1.41*k+.56*sample(x/2,y/2,64);
            const v=Math.floor(stripe);
            pixels[i]=255*sample(v,y/8,128);
            pixels[i+1]=255*(.54*d+.3*k+.16*sample(x/2,y/2,64));
            pixels[i+2]=255*field(x,y);
            pixels[i+3]=field(x+y,y>>3)>.946?255:24;
        }
        swatch=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,swatch);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        return swatch;
    }
    function finishOf(id){
        if(id.startsWith('mut-'))return id==='mut-vlk-trn'?1:/-(mor|krev)$/.test(id)?4:2;
        if(/^(pes|vlk|bestie|divoky|krysa|kocka|medved|vran)$/.test(id))return 1;
        if(/^(zaba|jester|hydra|had|ryba|pavouk|netopyr|cerv)$/.test(id))return 2;
        if(/^(stroj|vez|dron)$/.test(id))return 3;
        return /^(obr|chodec|kralovna)$/.test(id)?4:0;
    }
    function surface(no){
        if(!no||soft)return Promise.resolve(null);
        if(!surfaces.has(no)){
            const image=new Image(),key=['body0','body1','body2','body3','heads'][no-1];
            image.src=new URL('poutnik-'+key+'.webp?v=2',base);
            surfaces.set(no,image.decode().then(()=>bindSurface(image)).catch(()=>null));
        }
        return surfaces.get(no);
    }
    // Kůže velkých tvorů má vlastní obrázek, uvolňuje se spolu s modelem.
    async function hide(id){
        if(soft)return null;
        const image=new Image();
        image.src=new URL('tvor-'+id+'.webp?v=4',base);
        // Bez staženého obrázku zůstane tvor v základní barvě.
        return image.decode().then(()=>bindSurface(image)).catch(()=>null);
    }
    function add(id,bytes){data.set(id,bytes);}
    function getPack(id){
        const group=id.startsWith('mut-')?'mutace':own.has(id)?'tvor-'+id:id.startsWith('role-')?'profese':pack.get(id)||'hrdina';
        if(!loaded.has(group))loaded.set(group,new Promise((resolve,reject)=>{
            const s=document.createElement('script');
            // Hrdina má nový formát sítě, soubor se starším názvem zůstává pro rozehrané stránky.
            s.src=new URL(group==='hrdina'?'modely-hrdina2.js?v=1':'modely-'+group+'.js?v=tvorove2',base);
            s.onload=()=>{s.remove();resolve();};
            s.onerror=()=>{s.remove();reject(Error(group));};
            document.head.append(s);
        }));
        return loaded.get(group);
    }
    function upload(bytes){
        const [nv,nt,count]=new Uint16Array(bytes,0,3);
        // Kód textury nad 16 a kód 9 (tvor s vlastní texturou) značí tělo v klidové póze se dvěma kostmi na vrchol.
        const [frames,hand,head,trunk]=new Uint8Array(bytes,6,4);
        const off=12+frames*count*20,tex=new Uint8Array(bytes,10,2)[0],rich=tex===9||tex>16;
        if(!count||count>56||bytes.byteLength!==off+nv*16+nt*6+(rich?nv*8:tex?nv*4:0))throw Error('Neplatná síť');
        const pose=new Int16Array(bytes,12,count*frames*10);
        const model={count,frames,hand,head,trunk,pose,mat:new Float32Array(count*16)};
        if(rich)model.rest=restOf(model);
        if(soft)return Object.assign(model,soft.mesh(bytes,off,nv,nt));
        const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER,vb);
        gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,off,nv*16),gl.STATIC_DRAW);
        for(const [i,n,type,norm,offset] of [[0,3,gl.SHORT,false,0],[1,2,gl.UNSIGNED_BYTE,false,6],
            [2,3,gl.BYTE,true,8],[3,1,gl.UNSIGNED_BYTE,true,11],[4,4,gl.UNSIGNED_BYTE,true,12]]){
            gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,16,offset);
        }
        if(tex){
            const tb=model.tb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,tb);
            gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,off+nv*16+nt*6,nv*(rich?8:4)),gl.STATIC_DRAW);
            gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,2,gl.UNSIGNED_SHORT,true,rich?8:4,0);
            if(rich){gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,2,gl.UNSIGNED_BYTE,false,8,4);}
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(bytes,off+nv*16),gl.STATIC_DRAW);
        return Object.assign(model,{vao,vb,ib,indices:nt*3});
    }
    async function read(id){
        try{
            await getPack(id);
            if(!data.has(id))throw Error('Chybí model '+id);
            const packed=atob(data.get(id)),bytes=new Uint8Array(packed.length);
            for(let i=0;i<packed.length;i++)bytes[i]=packed.charCodeAt(i);
            const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
            const buf=await new Response(stream).arrayBuffer();
            if(!init())return false;
            const m=upload(buf);
            const kind=new Uint8Array(buf,10,2)[0];
            m.own=kind===9;m.finish=m.own?5:finishOf(id);
            m.texture=m.own?await hide(id):m.finish&&!soft?materials():await surface(kind&15);
            if(m.own&&!m.texture)m.finish=0;
            models.set(id,m);
            // Malá společná paměť i při častém přecházení mezi oblastmi.
            if(models.size>24){
                const first=models.keys().next().value,o=models.get(first);
                if(!soft){gl.deleteVertexArray(o.vao);gl.deleteBuffer(o.vb);gl.deleteBuffer(o.ib);if(o.tb)gl.deleteBuffer(o.tb);if(o.own)gl.deleteTexture(o.texture);}
                models.delete(first);reading.delete(first);
            }
            ready();return true;
        }catch(e){console.warn('Náhradní animace',id,e);return false;}
    }
    function request(id){
        if(failed)return Promise.resolve(false);
        if(!reading.has(id))reading.set(id,read(id));
        const result=reading.get(id);
        if(/^hlava[2-9]$/.test(id))return Promise.all([result,request('hlava10'),request('hlava1')]).then(a=>a.every(Boolean));
        return result;
    }
    function get(id){
        const m=models.get(id);
        if(!m){request(id);return null;}
        models.delete(id);models.set(id,m);
        return m;
    }
    const clamp=n=>Math.max(0,Math.min(1,n));
    const ease=k=>k*k*(3-2*k);
    const dirs=[0,32,90,148,180,212,270,328,360];
    function angle(d){
        const x=(d%8+8)%8,i=Math.floor(x);
        return (dirs[i]+(dirs[i+1]-dirs[i])*(x-i))*Math.PI/180;
    }
    function sequence(keys,t){
        for(let i=1;i<keys.length;i++){
            const [b,y]=keys[i],[a,x]=keys[i-1];
            if(t<=b)return [x,y,ease(clamp((t-a)/(b-a)))];
        }
        return [keys.at(-1)[1],0,0];
    }
    const attacks=[[0,13],[.23,14],[.46,15],[.69,16],[1,13]];
    // Člověk se napřáhne, na okamžik zadrží a pak sekne rychle s dotažením.
    const swing=[[0,13],[.25,14],[.33,14],[.46,15],[.63,16],[.74,16],[1,13]];
    const aim=[[0,13],[.24,17],[.68,17],[1,13]];
    function pose(id,step,s,now,player,frames){
        const {walk,guard,hit,attack,defend,ranged,aiming,fall,look}=step;
        const rest=defend&&player?22:guard?13:0;
        const quiet=reduced.matches;
        const idle=quiet?0:now/1000+s.seed;
        const fly=['vran','netopyr','dron'].includes(id);
        let pair,cycle=walk;
        if(fly)cycle=idle*(id==='dron'?2.4:id==='vran'?1.1:1.75);
        if(id==='ryba'||id==='had'||id==='cerv')cycle=(walk??0)+idle*.34;
        if(quiet)pair=[aiming&&player?17:rest,0,0];
        else if(fall!=null)pair=[13,player?21:17,clamp(fall*5)];
        else if(hit>=0&&hit<1)pair=sequence([[0,rest],[.23,player?21:17],[1,rest]],hit);
        else if(attack>=0&&attack<1)pair=sequence(player?ranged?aim:swing:attacks,attack);
        else if(aiming&&player)pair=[17,0,0];
        else if(cycle!=null&&id!=='vez'){
            // Fázi určuje uražená vzdálenost, let a vlnění mají vlastní rytmus.
            if(id==='chodec')cycle+=.052*Math.sin(cycle*tau);
            const f=(cycle-Math.floor(cycle))*12,i=Math.floor(f);
            pair=[1+i,1+(i+1)%12,f-i];
        }else if(!player&&!guard&&frames>=28&&step.activity){
            const pulse=speed=>.5-.5*Math.cos(idle*speed);
            switch(step.activity){
            case 'search':pair=[20,21,pulse(2.4)];break;
            case 'sniff':pair=[20,21,pulse(4.5)];break;
            case 'work':pair=[22,23,ease(pulse(4.2))];break;
            case 'chat':pair=[0,24,pulse(3.2)];break;
            case 'rest':pair=[0,25,.76+.19*pulse(1.7)];break;
            default:pair=[26,27,pulse(step.activity==='alert'?3.4:1.55)];
            }
        }else{
            const breathing=.5-.5*Math.cos(idle*(2.18+.31*Math.sin(s.seed)));
            const lookAround=look?.75:Math.max(0,1-Math.abs(idle%9.8-7)*.99);
            if(!guard&&lookAround>0)pair=[0,19,ease(lookAround)];
            else if(guard&&!player)pair=[13,18,breathing*.105];
            else pair=[rest,guard&&player?20:18,breathing*(defend?.12:.87)];
        }
        const lift=(fly?.145+.068*Math.sin(idle*5):id==='ryba'?.054:0)*(1-clamp(fall||0));
        return {pair,lift};
    }
    // Přímá interpolace polohy a délky. Kvaterniony se otáčejí kratším obloukem.
    function matrices(m,[i,j,t],track,blend){
        const a=m.pose,out=m.mat;
        const saved=track.last??=new Float32Array(m.count*10);
        if(blend.start)track.from=saved.slice();
        const from=track.from,r=from?blend.weight:0;
        for(let k=0;k<m.count;k++){
            const p=(i*m.count+k)*10,q=(j*m.count+k)*10,b=k*16,h=k*10;
            const l=1-t;
            const wgt=a[p+3]*a[q+3]+a[p+4]*a[q+4]+a[p+5]*a[q+5]+a[p+6]*a[q+6]<0?-t:t;
            let x=a[p+3]*l+a[q+3]*wgt,y=a[p+4]*l+a[q+4]*wgt,z=a[p+5]*l+a[q+5]*wgt,w=a[p+6]*l+a[q+6]*wgt;
            // Při změně postoje se dokončí poslední načatý pohyb. Plynule
            // navazujeme i u přerušeného kroku nebo při rychlém obratu.
            if(r){
                const sign=from[h+3]*x+from[h+4]*y+from[h+5]*z+from[h+6]*w<0?-r:r;
                x=x*(1-r)+from[h+3]*sign;y=y*(1-r)+from[h+4]*sign;
                z=z*(1-r)+from[h+5]*sign;w=w*(1-r)+from[h+6]*sign;
            }
            const f=1/Math.sqrt(x*x+y*y+z*z+w*w);
            saved[h+3]=x*f*32000;saved[h+4]=y*f*32000;saved[h+5]=z*f*32000;saved[h+6]=w*f*32000;
            x*=f;y*=f;z*=f;w*=f;
            for(let u=0;u<3;u++){
                saved[h+u]=(a[p+u]*l+a[q+u]*t)*(1-r)+(r?from[h+u]*r:0);
                saved[h+7+u]=(a[p+7+u]*l+a[q+7+u]*t)*(1-r)+(r?from[h+7+u]*r:0);
            }
            if(blend.bend&&m.pose.length>=23*m.count*10){
                const key=(22*m.count+k)*10;
                const wt=blend.bend;
                for(let u=0;u<3;u++)saved[h+u]+=(a[key+u]-saved[h+u])*wt;
                const sign=x*a[key+3]+y*a[key+4]+z*a[key+5]+w*a[key+6]<0?-1:1;
                x=x*(1-wt)+a[key+3]*wt*sign/32000;
                y=y*(1-wt)+a[key+4]*wt*sign/32000;
                z=z*(1-wt)+a[key+5]*wt*sign/32000;
                w=w*(1-wt)+a[key+6]*wt*sign/32000;
                const length=Math.hypot(x,y,z,w)||1;x/=length;y/=length;z/=length;w/=length;
            }
            const sx=saved[h+7]/4096,sy=saved[h+8]/4096,sz=saved[h+9]/4096;
            out[b]=(1-2*(y*y+z*z))*sx;out[b+1]=2*(x*y+z*w)*sx;out[b+2]=2*(x*z-y*w)*sx;
            out[b+4]=2*(x*y-z*w)*sy;out[b+5]=(1-2*(x*x+z*z))*sy;out[b+6]=2*(z*y+x*w)*sy;
            out[b+8]=2*(x*z+y*w)*sz;out[b+9]=2*(y*z-x*w)*sz;out[b+10]=(1-2*(x*x+y*y))*sz;
            out[b+12]=saved[h]/4096;out[b+13]=saved[h+1]/4096;out[b+14]=saved[h+2]/4096;out[b+15]=1;
        }
    }
    // Souvislé tělo je uložené v klidové póze. Pro dvě kosti na jednom vrcholu
    // stačí odečíst klidovou polohu kloubu, měřítka i výrůstky mutací zůstávají.
    function restOf(m){
        const inverse=new Float32Array(m.count*16);
        matrices(m,[0,0,0],{},{});
        for(let k=0;k<m.count;k++){
            const b=k*16,a=m.mat;
            for(let i=0;i<3;i++){
                const l=a[b+i*4]**2+a[b+i*4+1]**2+a[b+i*4+2]**2;
                for(let j=0;j<3;j++)inverse[b+j*4+i]=a[b+i*4+j]/l;
            }
            for(let i=0;i<3;i++)inverse[b+12+i]=-(inverse[b+i]*a[b+12]+inverse[b+4+i]*a[b+13]+inverse[b+8+i]*a[b+14]);
            inverse[b+15]=1;
        }
        m.skin=new Float32Array(m.count*16);
        return inverse;
    }
    function palette(m){
        if(!m.rest)return m.mat;
        const a=m.mat,r=m.rest,o=m.skin;
        for(let b=0;b<o.length;b+=16)for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)
            o[b+j+i]=a[b+i]*r[b+j]+a[b+4+i]*r[b+j+1]+a[b+8+i]*r[b+j+2]+a[b+12+i]*r[b+j+3];
        return o;
    }
    function part(m,color,alpha,wear=0){
        const tint=color?parseInt(color.slice(1),16):0;
        if(soft)return soft.part(m.rest?{...m,mat:palette(m)}:m,wear?0x67452b:tint,wear?(.19+.26*wear):color?alpha:0);
        gl.uniform1f(uniform.wear,wear);
        gl.bindTexture(gl.TEXTURE_2D,m.texture||blank);
        gl.uniform1f(uniform.finish,m.finish||0);
        gl.uniform4f(uniform.tint,(tint>>16)/255,(tint>>8&255)/255,(tint&255)/255,color?alpha:0);
        gl.uniformMatrix4fv(uniform.bone,false,palette(m));
        gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.indices,gl.UNSIGNED_SHORT,0);
    }
    // Obrys načteme jen při výměně výstroje. Obě strany i nízký okraj
    // se kreslí v jediném průchodu se stejnou hloubkou jako postava.
    let prop;
    function accessory(image){
        if(prop?.image===image&&prop.context===gl)return prop;
        if(prop?.vao&&prop.context===gl){
            gl.deleteVertexArray(prop.vao);gl.deleteBuffer(prop.vb);gl.deleteTexture(prop.texture);
        }
        prop={image,context:gl};
        const n=72,mask=document.createElement('canvas');
        mask.width=mask.height=n;
        const g=mask.getContext('2d',{willReadFrequently:true});
        g.drawImage(image,0,0,n,n);
        let pixels;
        try{pixels=g.getImageData(0,0,n,n).data;}
        catch(e){return prop;} // Lokální soubor může zakazovat čtení pixelů.
        const filled=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&pixels[(y*n+x)*4+3]>120;
        const points=[];
        function vertex(x,y,z,u,v,light){
            const depth=.18+.82*Math.min(1,x/18,(n-x)/32);
            points.push((x/n-.5)*8192,(y/n-.5)*8192,z*4096*depth,u/n,v/n,light);
        }
        for(const z of [-1,1]){
            for(const [l,r] of [[0,18],[18,n-32],[n-32,n]]){
                for(const [x,y] of [[l,0],[r,0],[r,n],[l,0],[r,n],[l,n]])vertex(x,y,z,x,y,1);
            }
        }
        function edge(x,y,dx,dy,u,v,shade){
            const r=x+dx,b=y+dy;
            vertex(x,y,-1,u,v,shade);vertex(r,b,-1,u,v,shade);vertex(x,y,1,u,v,shade);
            vertex(r,b,1,u,v,shade);vertex(x,y,1,u,v,shade);vertex(r,b,-1,u,v,shade);
        }
        for(let y=0;y<n;y++)for(let x=0;x<n;x++){
            if(!filled(x,y))continue;
            if(!filled(x-1,y))edge(x,y,0,1,x+.5,y+.5,.67);
            if(!filled(x+1,y))edge(x+1,y,0,1,x+.5,y+.5,.58);
            if(!filled(x,y-1))edge(x,y,1,0,x+.5,y+.5,.84);
            if(!filled(x,y+1))edge(x,y+1,1,0,x+.5,y+.5,.47);
        }
        prop.texture=bindSurface(image);
        prop.vao=gl.createVertexArray();prop.vb=gl.createBuffer();
        gl.bindVertexArray(prop.vao);gl.bindBuffer(gl.ARRAY_BUFFER,prop.vb);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
        for(const [i,count,offset] of [[0,3,0],[5,2,12],[3,1,20]]){
            gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,gl.FLOAT,false,24,offset);
        }
        prop.count=points.length/6;
        return prop;
    }
    function poseProp(kit,s,body,step,now,reset){
        const attack=step.attack>=0&&step.attack<1;
        const active=!!(step.aiming||attack||step.studio&&step.guard)&&step.fall==null;
        if(reset||s.equip!==active||attack&&s.delay>82&&s.amount<1){
            s.equip=active;s.changed=now;
            s.start=reset||s.amount==null?+active:s.amount;
            s.delay=attack?82:active?158:204;
        }
        const t=reduced.matches?1:ease(clamp((now-s.changed)/s.delay));
        s.amount=s.start+(+active-s.start)*t;
        if(t<1)s.animating=true;
        const matrix=s.accessory??=new Float32Array(16);
        if(active||reset)s.raised=step.aiming||attack&&step.ranged||step.studio&&step.guard;
        // Zbraň nablízko opisuje oblouk spolu s paží: nápřah za rameno, sek a dotažení.
        let chop=0;
        if(attack&&!step.ranged&&!reduced.matches){
            const [a,b,k]=sequence([[0,0],[.25,-1.15],[.33,-1.2],[.46,.95],[.63,1.55],[.74,1.5],[1,0]],step.attack);
            chop=a+(b-a)*k;
        }
        PPSatna.attach(kit,body,s.amount,matrix,s.raised,chop);
    }
    function drawProp(kit,s){
        const mesh=accessory(kit.icon),matrix=s.accessory;
        if(!mesh.vao){s.flat=matrix;return;}
        gl.bindTexture(gl.TEXTURE_2D,mesh.texture);
        gl.uniform4f(uniform.tint,0,0,0,-1);
        gl.uniformMatrix4fv(uniform.bone,false,matrix);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    }
    // Prohlížeč s omezením původu obrázku může stále kreslit přes Canvas 2D.
    function overlayProp(g,s,image,w,extent,studio){
        const m=s.flat,k=w/extent,c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
        const x=i=>k*(m[i]*c-m[i+1]*sn);
        const y=i=>-k*((m[i]*sn+m[i+1]*c)*(studio?.034:tilt)+m[i+2]*(studio?.999:up));
        g.save();
        g.transform(x(0),y(0),x(4),y(4),x(12),y(12));
        g.drawImage(image,-.5,-.5,1,1);
        g.restore();
    }
    function grip(m,c,sin,lift,studio){
        if(m.hand===255)return;
        const a=m.mat,b=m.hand*16;
        const coord=i=>a[b+12+i]-a[b+4+i]*.04-a[b+8+i]*.302;
        const x=coord(0),y=coord(1),z=coord(2);
        const u=x*c-y*sin,v=y*c+x*sin;
        return {x:u/span,y:-(v*(studio?.1:tilt)+(z+lift)*(studio?.995:up))/span,behind:v>0};
    }
    function actorState(who,dir){
        if(!actors.has(who)){
            const image=document.createElement('canvas');image.width=image.height=1;
            actors.set(who,{ctx:image.getContext('2d'),yaw:angle(dir),stamp:-1e5,seed:++serial*2.39996});
        }
        return actors.get(who);
    }
    function draw(g,who,model,dir,step,h,now,kit,held){
        if(failed||!who||!model||!Number.isFinite(dir))return false;
        const transform=g.getTransform();
        const targetPx=2.06*h*Math.hypot(transform.a,transform.b)*(model.scale||1);
        // Hranice čtverce kolem chodidel včetně šikmého stínu.
        if(!detail&&!step.studio&&!transform.b&&!transform.c&&transform.d>0){
            const edge=targetPx*.65;
            if(transform.e< -edge||transform.e>g.canvas.width+edge||
                transform.f< -targetPx*.36||transform.f>g.canvas.height+targetPx*.76)return true;
        }
        try{
            if(!init())return false;
            const id=kit?.mesh||model.name,body=get(id);
            let head,boot,glove,face;
            if(kit){
                head=get('hlava'+kit.head);
                if(kit.head>1){
                    face=get(kit.g==='z'?'hlava1':'hlava10');
                    if(!face)return false;
                }
                if(kit.boot)boot=get('boty-'+kit.g);
                if(kit.glove)glove=get('ruce-'+kit.g);
                if(!head||kit.boot&&!boot||kit.glove&&!glove)return false;
            }
            if(!body)return false;
            const s=actorState(who,dir),dt=now-s.stamp;
            // Do snímku se kopíruje jen využitý čtverec GPU. Velké plátno patří výhradně detailu.
            const studio=!!step.studio,portrait=!!step.portrait&&studio&&!soft;
            // Při přiblížení snímáme přímo hlavu a ramena ve vysokém rozlišení.
            const extent=portrait?1.12:studio&&!soft?2.16:span,center=portrait?1.457:studio&&!soft?.915:cy;
            const low=eco();
            const px=detail||soft?size:studio?(portrait?1024:step.large?1064:752):
                targetPx<=86?112:targetPx<=116?144:targetPx<=158?176:low?192:targetPx<=245?256:targetPx<=346?352:512;
            if(s.ctx.canvas.width!==px){
                s.ctx.canvas.width=s.ctx.canvas.height=px;s.last=null;
            }
            const target=angle(dir);
            const delta=Math.atan2(Math.sin(target-s.yaw),Math.cos(target-s.yaw));
            const mode=step.fall!=null?'fall':step.hit<1?'hit':step.attack<1?'attack':step.aiming?'aim':
                step.walk!=null?'walk':step.defend?'defend':step.guard?'guard':step.activity||'idle';
            const move=mode==='walk'||mode==='hit'||mode==='attack'||mode==='fall'||Math.abs(delta)>.02||
                ['dron','vran','netopyr','ryba','had','cerv'].includes(id);
            // Vlastní zbroj společníka má přednost před profesní vrstvou.
            const role=kit?.role&&!kit.body?get('role-'+kit.role):null;
            const growth=model.growth&&!kit?get(model.growth):null;
            const skin=id+(kit?.signature||'')+(model.color||'')+(role?'*':'')+(growth?model.growth:'');
            const equipped=!!(kit?.prop&&kit.icon?.naturalWidth&&!portrait&&!soft);
            const signature=skin+equipped+portrait+!!step.guard+!!step.aiming+!!step.defend+!!step.look+(step.activity==='work'?'work':step.lean||0);
            // Animaci vzdálených postav vzorkujeme řidčeji, souřadnice se stále mění
            // každý snímek. Útoky, zásahy, obraty a přechody mezi pózami mají přednost.
            const background=!!step.background&&targetPx<200&&!step.look&&Math.abs(delta)<.02;
            const interval=detail?15:s.animating?(low?46:15):studio?(step.walk!=null||step.large||Math.abs(delta)>.001?26:86):
                s.until>s.stamp||move&&mode!=='walk'?(low?46:15):
                move?(low?46:background?32:15):low?218:background?125+(s.seed%5)*8:101;
            if(s.last!==signature||dt<0||dt>=interval||s.mode!==mode||s.moving!==move||s.reduced!==reduced.matches||(detail||studio)&&Math.abs(delta)>.0001){
                s.yaw=dt>600||reduced.matches||detail||studio?target:s.yaw+delta*(1-Math.exp(-Math.max(10,dt)/54));
                const c=Math.cos(s.yaw),sn=Math.sin(s.yaw),anim=pose(id,step,s,now,!!kit,body.frames);
                const reset=s.skin!==skin||dt>350||dt<0||reduced.matches;
                if(reset){
                    s.parts=[{},{},{}];s.until=0;
                }
                const start=!!s.mode&&mode!==s.mode&&s.skin===skin&&dt>=0&&dt<=350&&!reduced.matches;
                if(start){
                    s.duration=mode==='hit'||mode==='fall'?40:mode==='attack'?58:108;
                    s.until=now+s.duration;
                }
                const bend=kit&&step.lean?(step.activity==='search'?.75+.23*Math.sin(now*.012):step.lean):0;
                const blend={start,weight:now<s.until?ease(clamp((s.until-now)/s.duration)):0,bend};
                s.skin=skin;s.mode=mode;
                const drop=reduced.matches?0:ease(clamp((step.fall||0)*1.4));
                const lift=anim.lift+.14*drop;
                const recoil=step.attack>=0&&step.attack<1&&step.ranged?.065*Math.exp(-Math.pow((step.attack-.49)*10,2)):0;
                if(soft)soft.frame(c,sn,lift);
                else{
                    if(px>canvas.width)canvas.width=canvas.height=px;
                    gl.viewport(0,0,px,px);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,px,px);
                    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
                    gl.uniform1f(uniform.studio,studio?1:0);
                    gl.uniform2f(uniform.lens,extent*.5,center);
                    gl.uniform4f(uniform.view,c,sn,lift,1.48*drop-recoil);
                }
                matrices(body,anim.pair,s.parts[0],blend);
                s.animating=false;s.flat=null;
                if(equipped)poseProp(kit,s,body,step,now,reset);
                part(body,kit?.body?PPSatna.color(kit.body):model.color||kit?.color,kit?.role ? .35 : kit?.body ? .19 : .25,kit?.wear);
                const focus=studio&&kit&&!soft&&step.large&&!reduced.matches;
                if(focus){
                    const blink=(now+1537*s.seed)%5210;
                    const level=1-ease(clamp(Math.abs(blink-1460)/128));
                    gl.uniform3f(uniform.lids,kit.g==='z'?475:166,kit.g==='z'?158:150,level);
                }
                if(growth&&growth.count===body.count){
                    growth.mat.set(body.mat);part(growth,null,0);
                }
                if(role&&role.count===body.count){
                    role.mat.set(body.mat);part(role,null,0);
                }
                if(face){
                    face.mat.set(body.mat.subarray(body.head*16,body.head*16+16),face.head*16);
                    part(face,null,0);
                }
                if(head){
                    head.mat.set(body.mat.subarray(body.head*16,body.head*16+16),head.head*16);
                    part(head,kit.helm&&PPSatna.color(kit.helm),.17);
                }
                if(focus)gl.uniform3f(uniform.lids,0,0,0);
                if(boot){matrices(boot,anim.pair,s.parts[1],blend);part(boot,PPSatna.color(kit.boot),.24);}
                if(glove){
                    matrices(glove,anim.pair,s.parts[2],blend);
                    if(equipped&&s.raised&&s.amount)glove.mat.set(body.mat);
                    part(glove,PPSatna.color(kit.glove),.22);
                }
                if(equipped)drawProp(kit,s);
                s.hand=grip(body,c,sn,lift,studio);
                if(soft)soft.paint(s.ctx);
                else{s.ctx.globalCompositeOperation='copy';s.ctx.drawImage(canvas,0,canvas.height-px,px,px,0,0,px,px);}
                s.stamp=now;s.last=signature;s.moving=move;s.reduced=reduced.matches;
            }
            const w=h*(model.scale||1)*(kit?2.06:2.03)*extent/span;
            const item=()=>held?.(s.hand,w,s.yaw);
            if(!detail&&!studio&&!eco()&&!step.fall){
                // Zploštěná silueta se odvíjí od skutečného kroku, kotva leží na chodidlech.
                g.save();g.globalAlpha*=.33;g.globalCompositeOperation='multiply';
                const hour=typeof state==='object'?state.time?.hours:12;
                const sun=Math.sin(((hour||12)-12)*.262);
                g.transform(1,0,-.33-sun*.28,.265,0,0);
                g.drawImage(s.ctx.canvas,-w/2,-w*(.5+center/extent),w,w);g.restore();
            }
            const behind=s.flat&&s.flat[12]*Math.sin(s.yaw)+s.flat[13]*Math.cos(s.yaw)>0;
            if(behind)overlayProp(g,s,kit.icon,w,extent,studio);
            if(s.hand?.behind)item();
            g.drawImage(s.ctx.canvas,-w/2,-w*(.5+center/extent),w,w);
            if(s.flat&&!behind)overlayProp(g,s,kit.icon,w,extent,studio);
            if(s.hand&&!s.hand.behind)item();
            return true;
        }catch(e){
            failed=true;
            console.warn('Přepínám na atlas postav',e);
            return false;
        }
    }
    const timers=new WeakMap();
    function idle(cv,kick){
        if(timers.has(cv))clearTimeout(timers.get(cv));
        if(reduced.matches||failed||!cv.isConnected)return;
        // I při čekání na povel mají postavy dýchat. Neudržovat plnou
        // snímkovou frekvenci ve stojící scéně ani budit neviditelné plátno.
        timers.set(cv,setTimeout(()=>{
            if(cv.isConnected&&cv.clientWidth&&!document.hidden)kick();
        },eco()?240:96));
    }
    return {add,draw,request,angle,idle,preview,get supported(){return !failed;},get count(){return models.size;}};
})();
