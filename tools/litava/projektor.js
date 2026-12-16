// Litava – ortografická projekce v metrech. Stejná osa y, výška kamery a kotvy jako PPTeren.
// WebGL řeší povrchy a stíny. Hotové projekce se sdílejí, ani při zoomu se znovu nepřepočítávají.
window.Projektor=(()=>{
    'use strict';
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
    let gl,canvas,program,shadow,sunDepth,vertices,indices,uniforms;
    const parts=new Map();
    function stop(e){
        throw new Error(e);
    }
    function init(){
        if(!window.PPBloky||!window.DecompressionStream)return false;
        if(gl)return !!window.PPBloky;
        canvas=document.createElement('canvas');
        gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'});
        if(!gl)return false;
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
        return !!window.PPBloky;
    }
    async function read(id){
        try{
            const packed=Uint8Array.from(atob(window.PPBloky[id]),x=>x.charCodeAt(0));
            const raw=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            const n=new DataView(raw).getUint32(0,true);
            parts.set(id,{v:new Uint8Array(raw,4,n),i:new Uint16Array(raw,4+n)});
        }catch(e){stop(e);}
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
    function mirror(image){
        const s=document.createElement('canvas');s.width=324;s.height=172;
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
        return s;
    }
    // Zahodit průhledné okraje. Poloha vůči původnímu čtverci se uloží s názvem modelu.
    function crop(image,wet){
        const n=image.width,ctx=image.getContext('2d'),data=ctx.getImageData(0,0,n,n).data;
        let l=n,t=n,r=0,b=0;
        for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(data[(y*n+x)*4+3]){
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
        }
        if(l>r)throw Error('Prázdný model');
        const out=document.createElement('canvas'),w=r-l+1,h=b-t+1;
        out.width=wet?Math.max(w,324):w;out.height=h+(wet?174:0);
        const g=out.getContext('2d');
        g.drawImage(image,-l,-t);
        if(wet)g.drawImage(mirror(image),0,h+2);
        return {rect:[l,t,w,h,n],url:out.toDataURL('image/webp',.94)};
    }
    async function prepare(){
        if(!init())throw Error('WebGL2 nebo data modelů chybí');
        await Promise.all(Object.keys(PPBloky).map(read));
    }
    function render(key,night){
        if(key.startsWith('c')){
            const m=PPTeren.vehicle({i:7,bodyType:Number(key[1])});
            return crop(bake([key],404,m.theta,m.span,m.span*.166,1,night,true),false);
        }
        const shop=key.startsWith('s'),wide=key.endsWith('-w')?1.44:1;
        const ids=shop?[key]:[1,2,3,4,13].map(i=>key.slice(0,2)+'.'+i);
        return crop(bake(ids,wide>1?648:536,Math.PI/4,10.8*wide,2.31*wide,wide,night,false),shop&&night!==0);
    }
    return {prepare,render};
})();
