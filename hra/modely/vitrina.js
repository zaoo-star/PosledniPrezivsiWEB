(()=>{
'use strict';
const $=s=>document.querySelector(s),cv=$('#model'),alt=$('#fallback');
const props=new URLSearchParams(location.search).has('objekty');
document.querySelectorAll('.modes a')[props?1:0].setAttribute('aria-current','page');
$('nav').classList.toggle('objects',props);
const names=props?['Vrak sedanu','Vrak dodávky','Kontejner','Pneumatiky','Červené sudy','Nádrže','Chemické nádrže','Důlní vozík','Cihlová zeď','Sloup vedení','Strážní věž','Generátor']:['Plechová dílna','Roubenka','Rozvodna','Cihlový dům','Zasněžený srub'];
const short=props?['Sedan','Dodávka','Kontejner','Gumy','Sudy','Nádrže','Chemie','Vozík','Zeď','Sloup','Věž','Generátor']:['Dílna','Roubenka','Rozvodna','Dům','Srub'];
const stages=props?['Původní stav','','Poškozeno','','Zničeno']:['Bez poškození','Prasklá stěna','Otevřený průchod','Poškozená druhá stěna','Průchozí sutiny'];
const verbs=props?['Poškodit','','Zničit','','Zničeno']:['Poškodit zeď','Prorazit zeď','Další stěna','Zbořit dům','Zříceno'];
const images=[],buttons=[],reduced=matchMedia('(prefers-reduced-motion: reduce)');
let selected=0,stage=0,roof=true,yaw=.78,tilt=.50,drag=null,mode='loading',loadId=0;
let gl,program,mesh=[],fall=null,frame,cache=new Map();
const vert=`
attribute vec3 p;
attribute vec3 n;
attribute vec3 base;
attribute vec3 origin;
uniform vec2 scale;
uniform vec2 angle;
uniform float time;
uniform float pivot;
varying vec3 world;
varying vec3 color;
void main(){
    float c=cos(angle.x),s=sin(angle.x),h=cos(angle.y),v=sin(angle.y);
    vec3 point=p;
    if(time>=0.0){
        float seed=fract(sin(dot(origin,vec3(73.1,93.3,17.1)))*103.13);
        float k=max(0.0,time-.12*seed);
        float a=k*(seed-.5)*8.0;
        vec3 local=(point-origin)*(1.0-smoothstep(.22,.91,k));
        local.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*local.xz;
        point=origin+local;
        point.xy+=vec2(cos(seed*39.0),sin(seed*39.0))*.98*k;
        point.z=local.z+max(.13,origin.z+k*seed*1.6-10.0*k*k);
    }
    vec3 q=point-vec3(0.,0.,pivot);
    float d=s*q.x-c*q.y;
    gl_Position=vec4((q.x*c+q.y*s)*scale.x,(h*q.z-v*d)*scale.y,-(h*d+v*q.z)*.07,1.);
    float key=max(0.,dot(n,normalize(vec3(-.44,-.68,.74))));
    vec3 light=vec3(.59,.62,.68)+vec3(.66,.53,.38)*key+max(0.,n.z)*vec3(.17,.18,.2);
    color=base*light*(.67+.33*smoothstep(-.2,.69,p.z));
    if(base.r>.95&&base.g>.53&&base.b<.38)color=vec3(1.,.79,.42);
    world=p;
}`;
const frag=`
precision highp float;
varying vec3 world;
varying vec3 color;
float noise(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
void main(){
    float grain=.8+.24*noise(floor(world*52.))+.16*noise(floor(world*11.));
    gl_FragColor=vec4(color*grain,1.);
}`;
function setup(){
    gl=cv.getContext('webgl',{antialias:true,alpha:true});
    if(!gl||!window.DecompressionStream)return false;
    program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
        const sh=gl.createShader(type);
        gl.shaderSource(sh,src);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))return false;
        gl.attachShader(program,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return false;
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
    return true;
}
let can3d=setup();
function decode(buffer){
    const src=new DataView(buffer);
    const factor=props?[1.86,1.66,1.66,3.35,4.14,2.39,2.39,2.7,2.23,1.42,1.16,2.57][selected]:1;
    let at=0;
    function word(){at+=2;return src.getUint16(at-2,true);}
    function coord(){at+=2;return src.getInt16(at-2,true)*.001*factor;}
    const byte=()=>src.getUint8(at++)/255;
    const sub=(a,b)=>a.map((v,i)=>v-b[i]);
    return Array.from({length:props?3:16},()=>{
        const nv=word(),nf=word();
        const pts=Array.from({length:nv},()=>[coord(),coord(),coord()]);
        const result=[];
        for(let i=0;i<nf;i++){
            const color=[byte(),byte(),byte()];
            const face=Array.from({length:src.getUint8(at++)},()=>pts[word()]);
            const [a,b,c]=face;
            const [x,y,z]=sub(b,a),[u,v,w]=sub(c,a);
            const cross=[y*w-z*v,z*u-x*w,x*v-y*u];
            const len=Math.hypot(...cross)||1;
            const normal=cross.map(t=>t/len);
            const center=a.map((r,j)=>face.reduce((total,t)=>total+t[j],0)/face.length);
            for(let k=2;k<face.length;k++){
                for(const p of [a,face[k-1],face[k]])result.push(...p,...normal,...color,...center);
            }
        }
        const data=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,data);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(result),gl.STATIC_DRAW);
        return {data,count:result.length/12};
    });
}
function components(){
    if(props)return [stage/2];
    if(stage===4)return [0,15];
    const parts=[0,1+Math.min(stage,2)*4,stage===3?6:2,3,4];
    if(roof&&stage<2)parts.push(stage?14:13);
    return parts;
}
function display2d(canvas,img,step=0,hide=false,i=selected){
    if(!img?.naturalWidth)return;
    const g=canvas.getContext('2d');
    const scale=Math.min(canvas.width/343,canvas.height/345);
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
    if(props){
        const n=i*3+step/2;
        const w=Math.min(canvas.width*1.35,canvas.height*1.13);
        const mid=[.656,.608,.62,.62,.62,.52,.52,.60,.57,.40,.48,.56][i];
        g.drawImage(img,n%6*320,Math.floor(n/6)*320,320,320,(canvas.width-w)/2,canvas.height*.49-mid*w,w,w);return;
    }
    g.setTransform(scale,0,0,scale,canvas.width*.5,canvas.height*.5+71*scale);
    const h={centre:{x:0,y:0},model:{fallen:step===4,gaps:step>=2?1:0,
        walls:[Math.min(step,2),step>=3?1:0,0,0].map(level=>({level}))}};
    for(const front of [false,true])PPDomy.draw(g,h,img,front,hide?0:1,[],false,0);
}
function draw(t=performance.now()){
    cancelAnimationFrame(frame);
    const screen=mode==='3d'?cv:alt;
    const dpr=Math.min(devicePixelRatio||1,2);
    const w=Math.round(screen.clientWidth*dpr),h=Math.round(screen.clientHeight*dpr);
    if(!w||!h)return;
    if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h;}
    if(mode!=='3d'){display2d(alt,images[selected],stage,!roof);return;}
    gl.viewport(0,Math.round(h*.025),w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const size=Math.min(w/10.25,h/11.35);
    const uniform=n=>gl.getUniformLocation(program,n);
    gl.uniform2f(uniform('scale'),2*size/w,2*size/h);
    gl.uniform2f(uniform('angle'),yaw,tilt);
    gl.uniform1f(uniform('pivot'),props?[1.33,1.79,1.82,2.1,2.2,3.89,3.89,2.1,2.69,4.1,3.84,2.78][selected]:2.15);
    function scene(parts,time){
        gl.uniform1f(uniform('time'),time);
        for(const i of parts){
            gl.bindBuffer(gl.ARRAY_BUFFER,mesh[i].data);
            ['p','n','base','origin'].forEach((key,j)=>{
                const loc=gl.getAttribLocation(program,key);
                gl.enableVertexAttribArray(loc);
                gl.vertexAttribPointer(loc,3,gl.FLOAT,false,48,j*12);
            });
            gl.drawArrays(gl.TRIANGLES,0,mesh[i].count);
        }
    }
    scene(components(),-1);
    if(fall){
        const elapsed=Math.max(0,(t-fall.t)*.001);
        if(elapsed<1.04){
            scene(fall.parts,elapsed);
            frame=requestAnimationFrame(draw);
        }else fall=null;
    }
}
function refresh(){
    $('#name').textContent=names[selected];
    $('#position').textContent=String(selected+1).padStart(2,'0')+' / '+String(names.length).padStart(2,'0');
    $('#condition').textContent=stages[stage];
    $('#hit').textContent=verbs[stage];
    $('#hit').disabled=stage===4||mode==='loading';
    $('#roof').hidden=props||stage>=2;
    $('#roof').textContent=roof?'Skrýt střechu':'Vrátit střechu';
    $('#roof').setAttribute('aria-pressed',String(!roof));
    cv.hidden=mode!=='3d';alt.hidden=!cv.hidden;
    $('#status').textContent=mode==='3d'?'Tahem otáčej modelem':mode==='loading'?'Načítám model…':'Pohled ze hry';
    document.querySelectorAll('i').forEach((el,i)=>el.classList.toggle('lost',i>=4-stage));
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    draw();
}
async function select(i){
    const id=++loadId;
    selected=i;stage=0;roof=true;fall=null;yaw=.78;tilt=.50;
    mode='loading';refresh();
    if(can3d){
        try{
            if(!cache.has(i)){
                const res=await fetch((props?i+5:i)+'.mesh');
                if(!res.ok)throw Error('Model není k dispozici');
                const stream=res.body.pipeThrough(new DecompressionStream('gzip'));
                cache.set(i,await new Response(stream).arrayBuffer());
            }
            if(id!==loadId)return;
            for(const p of mesh)gl.deleteBuffer(p.data);
            mesh=decode(cache.get(i));
            mode='3d';
        }catch(e){if(id!==loadId)return;mode='game';}
    }else mode='game';
    refresh();
}
short.forEach((name,i)=>{
    const b=document.createElement('button'),c=document.createElement('canvas'),img=props&&images[0]||new Image();
    b.setAttribute('aria-label',names[i]);c.width=180;c.height=154;b.append(c,name);
    b.onclick=()=>select(i);$('nav').appendChild(b);buttons.push(b);images.push(img);
    img.addEventListener('load',()=>{display2d(c,img,0,false,i);if(selected===i&&mode!=='3d')draw();});
    if(!props||!i)img.src='../rez/'+(props?'les-vraky':'les-dum-'+i)+'.webp?v=1';
});
$('#restart').onclick=()=>{stage=0;roof=true;fall=null;refresh();};
$('#roof').onclick=()=>{roof=!roof;refresh();};
$('#hit').onclick=()=>{
    if(stage===4)return;
    const before=components();stage+=props?2:1;
    const after=components();
    fall=reduced.matches||stage%2?null:{parts:before.filter(i=>!after.includes(i)),t:performance.now()};
    refresh();
};
cv.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY,yaw,tilt};
    cv.setPointerCapture(e.pointerId);
};
cv.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    yaw=drag.yaw-(e.clientX-drag.x)*.012;
    tilt=Math.max(.08,Math.min(1.43,drag.tilt+(e.clientY-drag.y)*.009));
    draw();
};
cv.onlostpointercapture=()=>{drag=null;};
cv.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    yaw+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;
    tilt=Math.max(.08,Math.min(1.43,tilt+(e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0)));
    draw();
};
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();can3d=false;loadId++;mode='game';refresh();});
cv.addEventListener('webglcontextrestored',()=>{mesh=[];can3d=setup();select(selected);});
new ResizeObserver(()=>draw()).observe($('.scene'));
select(0);
})();
