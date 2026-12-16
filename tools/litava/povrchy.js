// Periodický profil je nezávislý na poloze a čase. Vypočítat jen při vydání.
window.povrchy=(()=>{
    const {sin,cos,abs,min,max,PI,hypot,floor}=Math;
    const clamp=n=>min(1,max(0,n)),turn=PI*2;
    const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const make=(w,h=w)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d');};
    // Periodický výškový profil s jemným štěrkem. Louže zůstávají ve stejném místě při pohybu kamery.
    let pool,grit;
    function materials(){
        const r=rand(11032),n=512,L=n*n;
        const height=new Float32Array(L);
        for(let m=4;m<=n;m*=2){
            const src=Float32Array.from({length:m*m},()=>r()-.5),amp=Math.pow(4/m,.36);
            for(let y=0;y<n;y++){
                const v=y*m/n,a=floor(v)*m,b=(a+m)%(m*m),s=v-floor(v),t=s*s*(3-2*s);
                for(let x=0;x<n;x++){
                    const u=x*m/n,i=floor(u),j=(i+1)%m,f=u-i,k=f*f*(3-2*f);
                    height[y*n+x]+=amp*((src[a+i]*(1-k)+src[a+j]*k)*(1-t)+(src[b+i]*(1-k)+src[b+j]*k)*t);
                }
            }
        }
        const water=make(n),stone=make(n),im=water.createImageData(n,n),base=stone.createImageData(n,n);
        for(let i=0;i<L;i++){
            const t=height[i],s=r(),edge=clamp(.06-abs(t-.216))*11;
            const a=clamp((t-.18)*8),lit=(height[(i+2*n)%L]-t)*44;
            const v=90+height[(i*3)%L]*41+s*65+lit;
            im.data[i*4]=v*.69;im.data[i*4+1]=v*.88;im.data[i*4+2]=v*1.14;
            im.data[i*4+3]=min(155,a*(95+s*78)+edge*123);
            const c=82+78*s+58*t;
            base.data[i*4]=c*.84;base.data[i*4+1]=c*.97;base.data[i*4+2]=c*1.15;
            base.data[i*4+3]=s<.04?182:75;
        }
        water.putImageData(im,0,0);stone.putImageData(base,0,0);
        for(let i=0;i<122;i++){
            let x=r()*n,y=r()*n,a=r()*turn;
            stone.beginPath();stone.moveTo(x,y);
            for(let j=0;j<4+r()*17;j++){
                a+=r()*1.8-.9;x+=cos(a)*r()*6;y+=sin(a)*r()*6;
                stone.lineTo(x,y);
            }
            stone.strokeStyle='#140e0b89';stone.lineWidth=.5+r()*.9;stone.stroke();
        }
        pool=water.canvas;grit=stone.canvas;
        return {louze:pool.toDataURL('image/webp',.87),sterk:grit.toDataURL('image/webp',.85)};
    }
    return materials;
})();
