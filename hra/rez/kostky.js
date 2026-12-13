/* Vykreslení hodu na 2D plátně. Výsledek dodává hra, animace nepoužívá herní náhodu. */
(() => {
    'use strict';
    const tau = Math.PI * 2;
    const verts = [], faces = [];
    // Čtyři trojice vrcholů kolem osy protilehlých stěn.
    for (const z of [.79465447, .18759247, -.18759247, -.79465447]) {
        const r = Math.sqrt(1-z*z);
        for (let k=0;k<3;k++) {
            const a = k*tau/3 + ((verts.length/3|0)%2)*tau/6 - tau/4;
            verts.push([r*Math.cos(a),r*Math.sin(a),z]);
        }
    }
    const edge = (a,b) => verts[a].reduce((s,n,i)=>s+(n-verts[b][i])**2,0)<1.11;
    for (let i=0;i<12;i++) for (let j=i+1;j<12;j++) for (let k=j+1;k<12;k++) {
        if (!edge(i,j)||!edge(j,k)||!edge(k,i)) continue;
        const a=verts[i],b=verts[j],c=verts[k];
        const nz=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
        faces.push((nz>0)===(a[2]+b[2]+c[2]>0)?[i,j,k]:[i,k,j]);
    }
    // Protilehlé stěny vždy dávají 21. Při hodu měníme pouze pořadí stěn.
    const opposite = verts.map(p=>verts.findIndex(q=>Math.hypot(...q.map((v,i)=>v+p[i]))<.01));
    const numbers = [20, 2, 8, 14, 12, 4, 6, 10, 18, 16];
    const layout = Array(20).fill(0);
    let next=0;
    for (const [i,f] of faces.entries()) {
        if (layout[i]) continue;
        const back=faces.findIndex(other=>other.every(k=>f.includes(opposite[k])));
        layout[i]=numbers[next++];layout[back]=21-layout[i];
    }
    function order(roll) {
        const list=layout.slice(), r=list.indexOf(roll), other=list.indexOf(21-roll);
        if (r!==0) {
            list[r]=20;list[other]=1;
            list[0]=roll;list[layout.indexOf(1)]=21-roll;
        }
        return list;
    }
    // Sdílené patiny. Připraví se pouze při prvním hodu.
    const cache=new Map();
    function surface(cold,front) {
        const key=Number(cold)*2+Number(front);
        if(cache.has(key)) return cache.get(key);
        const tile=document.createElement('canvas');
        tile.width=256;tile.height=224;
        const ctx=tile.getContext('2d');
        let seed=37;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const col=front?(cold?['#93afba','#e6fbf4','#a8c9cd','#678e9d']:['#c98e43','#ffedb9','#edbd69','#aa5c20'])
                       :(cold?['#40545d','#26333d','#516973','#152126']:['#81532f','#39291c','#704424','#2b1d17']);
        const grad=ctx.createLinearGradient(64,0,180,224);
        [0,.38,.76,1].forEach((v,i)=>grad.addColorStop(v,col[i]));
        ctx.fillStyle=grad;ctx.fillRect(0,0,256,224);
        const bits=ctx.getImageData(0,0,256,224);
        for(let i=0;i<bits.data.length;i+=4) {
            const v=(rand()+rand()-1)*34+(rand()<.015?-72:0);
            for(let k=0;k<3;k++) bits.data[i+k]+=v;
        }
        ctx.putImageData(bits,0,0);
        for(let i=0;i<220;i++) {
            const x=rand()*256,y=rand()*224;
            ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*rand()*34,y-rand()*12);
            ctx.strokeStyle=i%2?'#ffebc638':'#1f130b40';ctx.lineWidth=.25+rand();ctx.stroke();
        }
        const outline=(k,c,w)=>{
            ctx.beginPath();ctx.moveTo(128,148-148*k);ctx.lineTo(128+128*k,148+74*k);
            ctx.lineTo(128-128*k,148+74*k);ctx.closePath();
            ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineJoin='round';ctx.stroke();
        };
        outline(.95,'#170f0cd6',8);
        outline(.9,cold?'#b8e4ed':'#f9c677',2);
        outline(.82,front?'#542e17bc':'#271912',3);
        outline(.798,front?'#fff5d97a':cold?'#aad6e1aa':'#d99b59ba',1.5);
        for(const [x,y] of [[128,46],[42,198],[214,198]]) {
            ctx.beginPath();ctx.arc(x,y+1.6,4,0,tau);ctx.fillStyle='#ffebaeaa';ctx.fill();
            ctx.beginPath();ctx.arc(x,y,3.8,0,tau);ctx.fillStyle='#251919';ctx.fill();
        }
        cache.set(key,tile);return tile;
    }

    function paint(d,t) {
        const {ctx,size,order:labels,cold}=d, dir=cold?-1:1;
        const left=1-t, spin=left*left;
        const a=dir*(spin*9.67 + .12*left*Math.sin(t*23)),
              b=spin*6.86, r=dir*(spin*4.55+.6*left*Math.sin(t*15));
        const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cr=Math.cos(r),sr=Math.sin(r);
        const points=verts.map(([x,y,z])=>{
            const u=x*ca+z*sa, v=z*ca-x*sa, w=y*cb-v*sb, depth=v*cb+y*sb;
            const f=1/(1-depth/6.6);
            return [(u*cr-w*sr)*f,(w*cr+u*sr)*f,depth];
        });
        const scale=size*.486;
        ctx.setTransform(scale,0,0,scale,size/2,size/2);ctx.clearRect(-1.1,-1.1,2.2,2.2);
        for(let i=0;i<20;i++) {
            const [ia,ib,ic]=faces[i], A=points[ia],B=points[ib],C=points[ic];
            const x1=B[0]-A[0],x2=C[0]-A[0],y1=B[1]-A[1],y2=C[1]-A[1];
            if (x1*y2-x2*y1 < .003) continue;
            const light=Math.max(0,Math.min(1,.46+.32*(A[2]+B[2]+C[2])-.27*(A[1]+B[1]+C[1])-.16*(A[0]+B[0]+C[0])));
            const front=i===0&&t>.68;
            ctx.save();
            ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.lineTo(C[0],C[1]);ctx.closePath();
            ctx.strokeStyle='#130d09';ctx.lineWidth=.038;ctx.lineJoin='round';ctx.stroke();
            ctx.save();ctx.clip();
            ctx.transform((x1-x2)/256,(y1-y2)/256,(x1+x2)/444,(y1+y2)/444,A[0]-(x1-x2)*.5,A[1]-(y1-y2)*.5);
            ctx.drawImage(surface(cold,front),0,0);
            if(!front) {
                ctx.fillStyle='rgba(0,0,0,'+(.66-.55*light)+')';ctx.fillRect(0,0,256,224);
            }
            ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.font=(front?(labels[i]>=10?'bold 109px':'bold 119px'):'bold 78px')+' "PA Oswald", sans-serif';
            const n=String(labels[i]);
            ctx.fillStyle=front?'#fff3cc':'#110d0b';ctx.fillText(n,128,front?149:151,126);
            ctx.fillStyle=front?'#23160d':cold?'#c3d8d9':'#f7d197';ctx.fillText(n,128,front?146:148,126);
            if(n==='6'||n==='9') ctx.fillRect(107,front?199:188,42,4);
            ctx.restore();
            const shine=cold?['#54747d','#ebfcff','#5b879a']:['#975224','#ffda91','#c08954'];
            const rim=ctx.createLinearGradient(A[0],A[1],C[0],C[1]);
            shine.forEach((s,j)=>rim.addColorStop(j*.5,s));
            ctx.lineWidth=.02;ctx.strokeStyle=rim;ctx.stroke();
            ctx.restore();
        }
    }
    function start(box,result,ms) {
        const values=[result.d1,result.d2];
        const dice=[...box.querySelectorAll('.dice-die')].map((e,i)=>{
            const canvas=document.createElement('canvas');
            const size=Math.max(180,Math.min(420,Math.ceil(e.offsetWidth*(window.devicePixelRatio||1))));
            canvas.width=canvas.height=size;
            const ctx=canvas.getContext('2d');
            if(!ctx) throw Error('canvas');
            canvas.setAttribute('aria-hidden','true');
            const d={size,ctx,order:order(values[i]),cold:i===1};
            paint(d,ms?0:1);e.appendChild(canvas);return d;
        });
        box.classList.add('engraved');
        let raf=0,stopped=false,prev=-100;
        const begin=performance.now();
        function draw(now) {
            if (stopped || !box.isConnected) return;
            const dt=now-begin;
            if(dt-prev>=31||dt>=ms) {
                dice.forEach((d,i)=>paint(d, Math.max(0,Math.min(1,(dt-i*45)/(ms-i*45)))));
                prev=dt;
            }
            if(dt<ms) raf=requestAnimationFrame(draw);
        }
        if(ms) raf=requestAnimationFrame(draw);
        return () => {
            stopped=true;cancelAnimationFrame(raf);
            if(box.isConnected) dice.forEach(d=>paint(d,1));
        };
    }
    window.PPHod={start};
})();
