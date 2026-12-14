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
let gl,program,mesh=[],sim=null,zoom=1,slow=false,frame,cache=new Map();
const vert=`
attribute vec3 p;
attribute vec3 n;
attribute vec3 base;
uniform vec4 spin;
uniform vec3 offset;
uniform float shadow;
uniform vec2 scale;
uniform vec2 angle;

uniform float pivot;
varying vec3 world;
varying vec3 color;
void main(){
    float c=cos(angle.x),s=sin(angle.x),h=cos(angle.y),v=sin(angle.y);
    vec3 point=p+2.0*cross(spin.xyz,cross(spin.xyz,p)+spin.w*p)+offset;
    vec3 normal=n+2.0*cross(spin.xyz,cross(spin.xyz,n)+spin.w*n);
    if(shadow>.5){
        point.xy+=vec2(.31,.18)*point.z;
        point.z=-.03;
    }
    vec3 q=point-vec3(0.,0.,pivot);
    float d=s*q.x-c*q.y;
    gl_Position=vec4((q.x*c+q.y*s)*scale.x,(h*q.z-v*d)*scale.y,-(h*d+v*q.z)*.07,1.);
    float key=max(0.,dot(normal,normalize(vec3(-.44,-.68,.74))));
    vec3 light=vec3(.59,.62,.68)+vec3(.66,.53,.38)*key+max(0.,normal.z)*vec3(.17,.18,.2);
    color=base*light*(.67+.33*smoothstep(-.2,.69,point.z));
    if(base.r>.95&&base.g>.53&&base.b<.38)color=vec3(1.,.79,.42);
    world=p;
}`;
const frag=`
precision highp float;
uniform float shadow;
varying vec3 world;
varying vec3 color;
float noise(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
void main(){
    if(shadow>.5){gl_FragColor=vec4(.009,.007,.004,.52);return;}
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
            for(let k=2;k<face.length;k++){
                for(const p of [a,face[k-1],face[k]])result.push(...p,...normal,...color);
            }
        }
        return upload(new Float32Array(result));
    });
}
// Původní trojúhelníky řežeme rovinami buněk. Oříznuté díly dostanou vlastní
// těžiště a kolizní kvádr. Textura, barva a normála zůstanou z původního modelu.
function upload(raw){
    const data=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,data);
    gl.bufferData(gl.ARRAY_BUFFER,raw,gl.STATIC_DRAW);
    return {data,count:raw.length/9,raw};
}
function clip(poly,axis,level,side){
    const inside=a=>(a[axis]-level)*side>=0;
    const out=[];
    let a=poly.at(-1);
    for(const b of poly){
        if(inside(a)!==inside(b)){
            const k=(level-a[axis])/(b[axis]-a[axis]);
            out.push(a.map((x,i)=>x+k*(b[i]-x)));
        }
        if(inside(b))out.push(b);
        a=b;
    }
    return out;
}
function split(index){
    const src=mesh[index].raw;
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    const axes=[0,1,2],roof=!props&&index>=13,side=(index-1)%4;
    const grid=props?selected===8?[6,1,4]:[9,10].includes(selected)?[2,2,4]:[3,2,2]:
        roof?[4,4,1]:side%2?[1,4,3]:[4,1,3];
    for(let i=0;i<src.length;i+=9)for(const j of axes){
        min[j]=Math.min(min[j],src[i+j]);max[j]=Math.max(max[j],src[i+j]);
    }
    const step=axes.map(i=>Math.max(.001,(max[i]-min[i])/grid[i]));
    const bin=(a,i)=>Math.min(grid[i]-1,Math.max(0,Math.floor((a[i]-min[i])/step[i])));
    const groups=new Map();
    for(let at=0;at<src.length;at+=27){
        const face=axes.map(i=>Array.from(src.subarray(at+i*9,at+i*9+3)));
        const start=axes.map(i=>Math.min(...face.map(p=>bin(p,i))));
        const end=axes.map(i=>Math.max(...face.map(p=>bin(p,i))));
        const attr=src.subarray(at+3,at+9);
        for(let x=start[0];x<=end[0];x++)for(let y=start[1];y<=end[1];y++)for(let z=start[2];z<=end[2];z++){
            const id=x+y*8+z*64,cell=[x,y,z];
            let poly=face;
            for(const i of axes)if(start[i]!==end[i]){
                const a=min[i]+cell[i]*step[i];
                poly=clip(poly,i,a,1);
                if(poly.length)poly=clip(poly,i,a+step[i],-1);
                if(poly.length<3)break;
            }
            if(poly.length<3)continue;
            if(!groups.has(id))groups.set(id,{raw:[],lo:[...max],hi:[...min]});
            const {raw,lo,hi}=groups.get(id);
            for(let k=2;k<poly.length;k++)for(const p of [poly[0],poly[k-1],poly[k]]){
                raw.push(...p,...attr);
                for(const i of axes){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
            }
        }
    }
    const kind=props?['iron','sheet','sheet','rubber','iron','iron','iron','timber','brick','timber','timber','iron'][selected]:
        roof?(selected===3?'tile':'iron'):['sheet','timber','stone','brick','timber'][selected];
    for(const [id,{raw,lo,hi}] of groups){
        const dim=axes.map(i=>Math.max(.09,(hi[i]-lo[i])*.91));
        const pos=axes.map(i=>(lo[i]+hi[i])*.5);
        if(dim.filter(d=>d<.1).length>1&&raw.length<120)continue;
        for(let i=0;i<raw.length;i+=9)for(const j of axes)raw[i+j]-=pos[j];
        const blob=upload(new Float32Array(raw));
        blob.raw=null;
        const [x,y,z]=pos,r=Math.sin(id*7.2+index*2.9);
        const angle=props?Math.atan2(y,x):side*Math.PI/2-Math.PI/2;
        // Spodek zůstává u paty stěny, horní bloky se překlápějí přes něj.
        const v=props?1.52+z*.62:roof?.39:.37+z*1.04+r*.44;
        const dx=v*Math.cos(angle)+r*.59,dy=v*Math.sin(angle)+.48*Math.sin(x*5+z);
        pos[2]=Math.max(pos[2],dim[2]*.5+.012);
        sim.add(kind,dim,pos,[0,0,0],[dx,dy,(props?1.83:roof?.06:.69)+.34*r],
            [-dy*1.6+r,dx*1.6-r*.52,.52*Math.sin(x*11+y+z)],blob);
    }
}
function dispose(){
    if(!sim)return;
    sim.release();
    for(const p of sim.parts)gl.deleteBuffer(p.mesh.data);
    sim=null;drag=null;
}
function fracture(before){
    if(mode!=='3d'||!window.PPFyzika?.available()||stage%2||props&&stage!==4)return;
    if(!sim)sim=PPFyzika.create([],{limit:80,release:p=>gl.deleteBuffer(p.mesh.data)});
    sim.release();drag=null;
    if(props){split(1);return;}
    if(stage===2){
        const h=PPFyzika.heights[selected];
        sim.fixed(1,[2.8,0,h/2],[.24,5.48,h]);
        sim.fixed(2,[0,2.8,h/2],[5.48,.24,h]);
        sim.fixed(3,[-2.8,0,h/2],[.24,5.48,h]);
        split(5);
        if(before.includes(14))split(14);
    }else{
        for(let i=1;i<=3;i++)sim.forget(i);
        for(const n of [6,3,4])split(n);
    }
}
function ray(e){
    const r=cv.getBoundingClientRect(),size=Math.min(r.width/10.25,r.height/11.35)*zoom;
    const x=(e.clientX-r.left-r.width*.5)/size,y=(r.height*.475-e.clientY+r.top)/size;
    const c=Math.cos(yaw),s=Math.sin(yaw),h=Math.cos(tilt),v=Math.sin(tilt);
    const normal=[s*h,-c*h,v],base=[c*x-s*v*y,s*x+c*v*y,h*y+pivot()];
    return {point:k=>base.map((t,i)=>t+normal[i]*k),normal};
}
function pivot(){
    return props?[1.33,1.79,1.82,2.1,2.2,3.89,3.89,2.1,2.69,4.1,3.84,2.78][selected]:2.15;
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
    const moving=sim?.tick(t,slow?.28:1);
    const target=sim?.parts.length ? .66 : 1;
    zoom+=.13*(target-zoom);
    const size=Math.min(w/10.25,h/11.35)*zoom;
    const uniform=n=>gl.getUniformLocation(program,n);
    gl.uniform2f(uniform('scale'),2*size/w,2*size/h);
    gl.uniform2f(uniform('angle'),yaw,tilt);
    gl.uniform1f(uniform('pivot'),pivot());
    const spin=uniform('spin'),offset=uniform('offset'),shadow=uniform('shadow');
    const slots=['p','n','base'].map(name=>gl.getAttribLocation(program,name));
    function paint(m,b){
        if(b){
            const q=b.quaternion,p=b.position;
            gl.uniform4f(spin,q.x,q.y,q.z,q.w);
            gl.uniform3f(offset,p.x,p.y,p.z);
        }else{
            gl.uniform4f(spin,0,0,0,1);
            gl.uniform3f(offset,0,0,0);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,m.data);
        slots.forEach((loc,j)=>{
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,j*12);
        });
        gl.drawArrays(gl.TRIANGLES,0,m.count);
    }
    if(sim){
        gl.uniform1f(shadow,1);
        gl.depthMask(false);
        for(const p of sim.parts)paint(p.mesh,p.body);
        gl.depthMask(true);
    }
    gl.uniform1f(shadow,0);
    if(!(stage===4&&sim&&props)){
        for(const i of components())if(!sim||i!==15)paint(mesh[i]);
    }
    if(sim){
        for(const p of sim.parts)paint(p.mesh,p.body);
        const status=$('#status');
        const text=drag?.grab?'Pusť díl a sleduj dopad':sim.parts.length+' dílů · přetáhni trosky';
        if(status.textContent!==text)status.textContent=text;
    }
    if(moving||Math.abs(zoom-target)>.002)frame=requestAnimationFrame(draw);
}
function refresh(){
    $('.scene').classList.toggle('physical',!!sim);
    $('#name').textContent=names[selected];
    $('#position').textContent=String(selected+1).padStart(2,'0')+' / '+String(names.length).padStart(2,'0');
    $('#condition').textContent=stages[stage];
    $('#hit').textContent=verbs[stage];
    $('#hit').disabled=stage===4||mode==='loading';
    $('#roof').hidden=props||stage>=2;
    $('#slow').hidden=mode!=='3d'||!window.PPFyzika?.available();
    $('#scatter').hidden=mode!=='3d'||!sim;
    $('#slow').setAttribute('aria-pressed',String(slow));
    $('#slow').textContent=slow?'Běžná rychlost':'Zpomalit';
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
    dispose();selected=i;stage=0;roof=true;zoom=1;yaw=.78;tilt=.50;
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
$('#restart').onclick=()=>{dispose();stage=0;roof=true;zoom=1;refresh();};
$('#slow').onclick=()=>{slow=!slow;refresh();};
$('#scatter').onclick=()=>{
    if(!sim)return;
    sim.impulse(Math.sin(yaw)*1.5,-Math.cos(yaw)*1.5,8,4.2);draw();
};
$('#roof').onclick=()=>{roof=!roof;refresh();};
$('#hit').onclick=()=>{
    if(stage===4)return;
    const before=components();stage+=props?2:1;
    fracture(before);
    refresh();
};
cv.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY,yaw,tilt};
    cv.setPointerCapture(e.pointerId);
    if(sim){
        const {point,normal}=ray(e),hit=sim.grab(point(20),point(-20));
        if(hit){
            drag.grab=true;
            drag.distance=hit.reduce((sum,v,i)=>sum+(v-point(0)[i])*normal[i],0);
            draw();
        }
    }
};
cv.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    if(drag.grab&&sim){
        const p=ray(e).point(drag.distance);
        p[2]=Math.max(.15,Math.min(7,p[2]));
        sim.drag(p);draw();return;
    }
    yaw=drag.yaw-(e.clientX-drag.x)*.012;
    tilt=Math.max(.08,Math.min(1.43,drag.tilt+(e.clientY-drag.y)*.009));
    draw();
};
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=()=>{
    if(drag?.grab){sim?.release();drag=null;draw();}else drag=null;
};
cv.onkeydown=e=>{
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    yaw+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;
    tilt=Math.max(.08,Math.min(1.43,tilt+(e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0)));
    draw();
};
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();dispose();can3d=false;loadId++;mode='game';refresh();});
cv.addEventListener('webglcontextrestored',()=>{mesh=[];can3d=setup();select(selected);});
new ResizeObserver(()=>draw()).observe($('.scene'));
select(0);
})();
