// Litava – ortografická projekce v metrech. Stejná osa y, výška kamery a kotvy jako PPTeren.
// WebGL řeší povrchy a stíny. Hotové projekce se sdílejí, ani při zoomu se znovu nepřepočítávají.
window.PPLitavaModely=(()=>{
    'use strict';
    const base=document.currentScript.src.split('?')[0].replace(/[^/]+$/,'');
    const vert=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 ink;
    uniform vec4 camera;
    uniform vec3 shape;
    uniform vec3 sun;
    uniform bool prepass;
    out vec3 p,c,shadow;
    void main(){
        p=position*vec3(shape.x,shape.x,1.)/2048.;
        c=ink;
        vec3 r=normalize(vec3(-sun.y,sun.x,0.));
        vec3 u=cross(sun,r);
        vec3 q=p-vec3(0.,0.,2.);
        shadow=vec3(dot(q,r),dot(q,u),-dot(q,sun))/6.7;
        vec2 v=vec2(dot(p.xy,camera.xy),dot(p.xy,vec2(-camera.y,camera.x)));
        float z=(v.y*.51+p.z*.86017-camera.w)*2./camera.z;
        gl_Position=prepass?vec4(shadow,1.):vec4(v.x*2./camera.z,z,(v.y*.86017-p.z*.51)/13.,1.);
    }`;
    const frag=`#version 300 es
    precision highp float;
    in vec3 p,c,shadow;
    uniform bool prepass;
    uniform vec4 camera;
    uniform vec3 shape;
    uniform vec3 sun;
    uniform sampler2D dirt,map;
    out vec4 pixel;
    float sat(float x){return clamp(x,0.,1.);}
    void main(){
        if(prepass){pixel=vec4(vec3(gl_FragCoord.z),1.);return;}
        vec3 norm=normalize(cross(dFdx(p),dFdy(p)));
        vec3 eye=vec3(camera.y*.86017,-camera.x*.86017,.51);
        if(dot(norm,eye)<0.)norm=-norm;
        float direct=max(0.,dot(norm,sun));
        vec3 uvw=.5+shadow*.5;
        float sh=0.;
        if(direct>0.){
            float d=uvw.z-.0011-.0016*(1.-direct);
            for(int i=0;i<9;i++){
                vec2 off=(vec2(i%3,i/3)-1.)/640.;
                sh+=step(d,texture(map,uvw.xy+off).x)/9.;
            }
        }
        vec2 uv=vec2(p.x-p.y*.81,p.y*.77+p.x*.43+p.z);
        vec3 t=texture(dirt,uv*.089).xyz;
        vec3 grain=texture(dirt,uv*.32).rgb;
        float rust=texture(dirt,uv*.012).x*.48+.26*t.y+.26*grain.r;
        float car=shape.y,dusk=shape.z;
        float wet=abs(dusk);
        float night=max(0.,dusk);
        vec3 base=c;
        float dust=1.-smoothstep(.0,.44+.29*(1.-car),p.z);
        float steel=step(.49,c.b/max(.05,c.r))*step(.26,c.r);
        float rim=sat(1.-abs(dot(eye,norm)));
        float oxide=smoothstep(.625,.705,rust+.095*dust+.033*rim);
        base=mix(base,vec3(.39,.17,.086),oxide*(.36+.5*steel));
        base=mix(base,vec3(.29,.215,.16),dust*.37);
        base*=.53+.47*t.x+.25*grain.y+.215*grain.z;
        float gleam=pow(sat(dot(normalize(sun+eye),norm)),22.);
        float ao=.48+.52*smoothstep(-.05,.47,p.z);
        vec3 sky=mix(vec3(.58,.65,.71),vec3(.56,.70,.85),night);
        vec3 light=mix(vec3(.68,.53,.39),vec3(.49,.51,.55),night);
        vec3 color=base*(sky*(.84+.23*norm.z)+light*sh*direct)*ao;
        color+=vec3(.58,.71,.83)*(gleam*.57*sh+rim*rim*.22)*steel*(1.-oxide)*(.57+.43*wet);
        if(c.r>.98&&c.g>.63&&c.g<.7&&c.b<.3)color=vec3(1.,.66,.25)*(.57+.59*night)*(.72+.42*t.y+.12*grain.x);
        if(car<.5){
            vec3 d=abs(p)-vec3(2.74,2.95,2.65);
            color+=vec3(.32,.147,.035)*(.35+night)/(1.+dot(d,d)*3.);
        }
        pixel=vec4(color,1.);
    }`;
    let gl,canvas,program,shadow,sunDepth,vertices,indices,uniforms,failed=false,bytes=0;
    const projections=new Map(),parts=new Map(),pending=new Set();
    function stop(e){
        if(!failed)console.warn('Litava – záložní zobrazení',e);
        failed=true;projections.clear();parts.clear();bytes=0;
    }
    function init(){
        if(failed||!window.DecompressionStream)return false;
        if(gl)return !!window.PPBloky;
        canvas=document.createElement('canvas');
        gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
        if(!gl){failed=true;return false;}
        canvas.addEventListener('webglcontextlost',event=>{
            event.preventDefault();stop('WebGL');
        });
        canvas.addEventListener('webglcontextrestored',()=>{failed=false;gl=null;});
        const a=gl;
        program=a.createProgram();
        for(const [text,type] of [[vert,a.VERTEX_SHADER],[frag,a.FRAGMENT_SHADER]]){
            const s=a.createShader(type);
            a.shaderSource(s,text);a.compileShader(s);
            if(!a.getShaderParameter(s,a.COMPILE_STATUS))throw Error(a.getShaderInfoLog(s));
            a.attachShader(program,s);a.deleteShader(s);
        }
        a.linkProgram(program);
        if(!a.getProgramParameter(program,a.LINK_STATUS))throw Error(a.getProgramInfoLog(program));
        a.useProgram(program);
        uniforms={};
        for(const key of ['prepass','camera','sun','shape','dirt','map'])uniforms[key]=a.getUniformLocation(program,key);
        vertices=a.createBuffer();indices=a.createBuffer();
        a.bindBuffer(a.ARRAY_BUFFER,vertices);a.bindBuffer(a.ELEMENT_ARRAY_BUFFER,indices);
        a.enableVertexAttribArray(0);a.enableVertexAttribArray(1);
        a.vertexAttribPointer(0,3,a.SHORT,false,10,0);a.vertexAttribPointer(1,3,a.UNSIGNED_BYTE,true,10,6);
        a.enable(a.DEPTH_TEST);
        shadow=a.createFramebuffer();a.bindFramebuffer(a.FRAMEBUFFER,shadow);
        sunDepth=a.createTexture();a.bindTexture(a.TEXTURE_2D,sunDepth);
        a.texImage2D(a.TEXTURE_2D,0,a.DEPTH_COMPONENT24,640,640,0,a.DEPTH_COMPONENT,a.UNSIGNED_INT,null);
        for(const key of [a.TEXTURE_MIN_FILTER,a.TEXTURE_MAG_FILTER])a.texParameteri(a.TEXTURE_2D,key,a.NEAREST);
        a.framebufferTexture2D(a.FRAMEBUFFER,a.DEPTH_ATTACHMENT,a.TEXTURE_2D,sunDepth,0);
        a.drawBuffers([a.NONE]);a.readBuffer(a.NONE);
        if(a.checkFramebufferStatus(a.FRAMEBUFFER)!==a.FRAMEBUFFER_COMPLETE)throw Error('depth');
        a.bindFramebuffer(a.FRAMEBUFFER,null);
        a.uniform1i(uniforms.map,0);a.uniform1i(uniforms.dirt,1);
        a.activeTexture(a.TEXTURE1);
        let seed=576;
        const noise=Uint8Array.from({length:256*256*4},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>24));
        a.bindTexture(a.TEXTURE_2D,a.createTexture());
        a.texImage2D(a.TEXTURE_2D,0,a.RGBA,256,256,0,a.RGBA,a.UNSIGNED_BYTE,noise);
        a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR);
        a.activeTexture(a.TEXTURE0);
        if(!window.PPBloky){
            const s=document.createElement('script');
            s.src=base+'litava/bloky.js?v=1';s.onerror=()=>stop('data');document.head.appendChild(s);
        }
        return !!window.PPBloky;
    }
    async function read(id){
        pending.add(id);
        try{
            const packed=Uint8Array.from(atob(window.PPBloky[id]),x=>x.charCodeAt(0));
            const raw=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            const n=new DataView(raw).getUint32(0,true);
            if(!failed)parts.set(id,{v:new Uint8Array(raw,4,n),i:new Uint16Array(raw,4+n)});
        }catch(e){stop(e);}
        finally{pending.delete(id);}
    }
    function bake(ids,side,angle,width,offset,scale,night,metal){
        const a=gl,dim=side;
        if(canvas.width!==dim)canvas.width=canvas.height=dim;
        const v=uniforms;
        a.uniform4f(v.camera,Math.cos(angle),Math.sin(angle),width,offset);
        a.uniform3f(v.shape,scale,metal?1:0,night);
        a.uniform3f(v.sun,-.365,-.646,.670);
        a.bindTexture(a.TEXTURE_2D,null);
        for(const pass of [1,0]){
            a.uniform1i(v.prepass,pass);
            if(!pass)a.bindTexture(a.TEXTURE_2D,sunDepth);
            a.bindFramebuffer(a.FRAMEBUFFER,pass?shadow:null);
            a.viewport(0,0,pass?640:dim,pass?640:dim);
            a.clear(a.DEPTH_BUFFER_BIT|a.COLOR_BUFFER_BIT);
            for(const id of ids){
                const {v,i}=parts.get(id);
                a.bufferData(a.ARRAY_BUFFER,v,a.STREAM_DRAW);
                a.bufferData(a.ELEMENT_ARRAY_BUFFER,i,a.STREAM_DRAW);
                a.drawElements(a.TRIANGLES,i.length,a.UNSIGNED_SHORT,0);
            }
        }
        if(a.isContextLost())return;
        const target=document.createElement('canvas');target.width=target.height=dim;
        target.getContext('2d').drawImage(canvas,0,0);
        return target;
    }
    const economy=()=>typeof fieldArt!=='undefined'&&fieldArt.eco();
    let rendered=false;
    function project(ids,wide=1,night=0,model=null){
        if(failed||economy())return;
        const key=ids.join(',')+':'+wide+':'+night;
        let target=projections.get(key);
        if(target){
            projections.delete(key);projections.set(key,target);return target;
        }
        try{
            if(!init())return;
            let ready=true;
            for(const id of ids)if(!parts.has(id)){
                ready=false;
                if(!pending.has(id))read(id);
            }
            if(!ready||rendered)return;
            // Při vstupu na mapu doplňovat po jednom modelu, nezastavit pohyb kvůli celé ulici.
            rendered=true;requestAnimationFrame(()=>{rendered=false;});
            target=model?bake(ids,404,model.theta,model.span,model.span*.166,1,night,true):
                bake(ids,wide>1?648:536,Math.PI/4,10.8*wide,2.31*wide,wide,night,false);
            if(!target)return;
            projections.set(key,target);bytes+=target.width*target.height*4;
            while(bytes>22*1024*1024){
                const first=projections.keys().next().value,old=projections.get(first);
                bytes-=old.width*old.height*4;projections.delete(first);old.width=1;
            }
            return target;
        }catch(e){stop(e);}
    }
    const time=()=>typeof state==='undefined'?0:(state.time?.hours>=19||state.time?.hours<6)?1:PPTeren.wet()?-.9:0;
    const styles=new Set(['market','tavern','infirmary','workshop','hotel']);
    const ripples=new WeakMap();
    function reflection(g,image,x,y,w,t){
        let s=ripples.get(image);
        if(!s){
            s=document.createElement('canvas');s.width=324;s.height=172;
            const ctx=s.getContext('2d');
            // Odraz každého sloupce se láme u jeho vlastní paty, včetně rohu fasády.
            for(let u=0;u<s.width;u++){
                const v=Math.abs(u/s.width-.5),bottom=.904-v*.51;
                const src=bottom*image.height;
                ctx.setTransform(1,0,0,1,u,21+v*116);
                ctx.drawImage(image,u/s.width*image.width,src-image.height*.63,2,image.height*.63,0,0,1,153);
            }
            ctx.resetTransform();ctx.globalCompositeOperation='destination-in';
            const fade=ctx.createLinearGradient(0,0,0,169);
            fade.addColorStop(0,'#0000');fade.addColorStop(.85,'#000e');fade.addColorStop(1,'#000');
            ctx.fillStyle=fade;ctx.fillRect(0,0,324,172);
            ripples.set(image,s);
        }
        g.save();
        for(let n=0;n<27;n++){
            const offset=Math.sin(n*17+t*1.26)*Math.cos(n*5.7+t*.74);
            g.globalAlpha=(.16+.083*Math.cos(n*11.2+t))*(1-n/27);
            g.drawImage(s,0,166-n*6,324,6,x-w*.5+offset*(1+n*.19),y-w*.201+n*w*.019,w,w*.019+.5);
        }
        g.restore();
    }
    function shop(g,type,x,y,w,night=time(),english=window.PP_LANG==='en',wet=false,t=0){
        if(!styles.has(type))return false;
        const image=project(['s'+type],1,night);
        if(!image)return false;
        const span=w*1.22;
        if(wet&&g.globalAlpha>.96)reflection(g,image,x,y,span,t);
        g.drawImage(image,x-span*.5,y-span*.885,span,span);
        if(type!=='market'){
            const names={tavern:['U BUNKRU','BUNKER INN'],hotel:['HOTEL','HOTEL'],infirmary:['OŠETŘOVNA','CLINIC'],workshop:['DÍLNA','WORKSHOP']};
            g.save();
            g.translate(x-span*.218,y-span*.263);g.transform(1,.51,0,1,0,0);
            g.fillStyle='#29221d';g.fillRect(-span*.15,-span*.021,span*.3,span*.042);g.fillStyle='#ffdfa1';g.font='bold '+(span*.031)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
            g.fillText(names[type][english?1:0],0,0,span*.274);g.restore();
        }
        return true;
    }
    function front(g,h){
        const m=h.model;
        if(m.gaps||m.fallen)return false;
        const ids=[1,2,3,4].map((n,i)=>'h'+m.model+'.'+(n+4*m.walls[i].level));
        ids.push('h'+m.model+'.'+(m.walls.some(p=>p.level)?14:13));
        const image=project(ids,h.size,time());
        if(!image)return false;
        const span=10.8*33;
        g.drawImage(image,-span*.5,-span*.5-2.31*33,span,span);
        return true;
    }
    function car(g,p,model,scale=1){
        if(!model||p.gone)return false;
        const image=project(['c'+model.row+'.'+(p.chipped?1:0)],1,time(),model);
        if(!image)return false;
        const w=model.span*33*scale;
        g.save();g.translate(p.x,p.y);if(p.flip)g.scale(-1,1);
        g.drawImage(image,-w*.5,-w*.666,w,w);g.restore();return true;
    }
    return {shop,front,car,stats:()=>({cached:projections.size,bytes,failed,ready:parts.size,pending:pending.size})};
})();
