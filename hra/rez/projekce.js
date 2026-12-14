// Záložní 3D náhled pro prohlížeče bez WebGL 2. Atlas má v záběru jedinou
// postavu. Díly sdílejí hloubku i kloubové matice s hardwarovou verzí.
window.PPProjekce=function(size){
    'use strict';
    const pixels=new ImageData(size,size),rgba=pixels.data,zbuf=new Float32Array(size*size);
    const scale=size/3.54,tilt=.463,up=Math.sqrt(1-tilt*tilt);
    let c,s,lift;
    function frame(cos,sin,z){
        c=cos;s=sin;lift=z;
        rgba.fill(0);zbuf.fill(Infinity);
    }
    function mesh(bytes,offset,nv,nt){
        return {points:new Int16Array(bytes,offset,nv*8),bytes:new Uint8Array(bytes,offset,nv*16),
            normals:new Int8Array(bytes,offset,nv*16),faces:new Uint16Array(bytes,offset+nv*16,nt*3),
            screen:new Float32Array(nv*6)};
    }
    function part(m,tint,alpha){
        const {points,bytes,normals,faces,screen:v,mat}=m;
        const r=(tint>>16)*alpha,g=(tint>>8&255)*alpha,b=(tint&255)*alpha,dye=1-alpha;
        for(let i=0,k=0;i<bytes.length;i+=16,k+=6){
            const j=i>>1,h=bytes[i+6]*16;
            const x=points[j]/8192,y=points[j+1]/8192,z=points[j+2]/8192;
            const tx=mat[h]*x+mat[h+4]*y+mat[h+8]*z+mat[h+12];
            const ty=mat[h+1]*x+mat[h+5]*y+mat[h+9]*z+mat[h+13];
            const tz=mat[h+2]*x+mat[h+6]*y+mat[h+10]*z+mat[h+14]+lift;
            const side=c*tx-s*ty,depth=s*tx+c*ty;
            v[k]=size*.5+scale*side;
            v[k+1]=size*.5-scale*(depth*tilt+tz*up-.706);
            v[k+2]=depth*up-tz*tilt;
            let nx=0,ny=0,nz=0;
            for(let axis=0;axis<3;axis++){
                const p=h+axis*4,ax=mat[p],ay=mat[p+1],az=mat[p+2];
                const n=normals[i+8+axis]/Math.max(1e-6,ax*ax+ay*ay+az*az);
                nx+=n*ax;ny+=n*ay;nz+=n*az;
            }
            const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1);
            const a=(c*nx-s*ny)*inv,bn=(s*nx+c*ny)*inv,f=nz*inv;
            const ao=bytes[i+7]/255,glow=bytes[i+11]*.84/255;
            const diff=Math.max(0,-.47*a-.407*bn+.783*f);
            const rim=Math.max(0,.532*a+.603*bn+.594*f);
            const spec=255*Math.pow(Math.max(0,-.254*a-.701*bn+.665*f),18)*(.105+bytes[i+15]*.47/255);
            v[k+3]=((r+bytes[i+12]*dye)*(.53+f*.16+diff*.86+rim*.64)+spec+rim*60)*ao+bytes[i+12]*glow;
            v[k+4]=((g+bytes[i+13]*dye)*(.57+f*.16+diff*.78+rim*.40)+spec*.91+rim*37)*ao+bytes[i+13]*glow;
            v[k+5]=((b+bytes[i+14]*dye)*(.65+f*.16+diff*.62+rim*.19)+spec*.73+rim*16)*ao+bytes[i+14]*glow;
        }
        // Ortografická projekce umožňuje interpolovat hloubku a barvu přímo
        // v souřadnicích obrazovky. Test hloubky platí i mezi vrstvami oděvu.
        for(let i=0;i<faces.length;i+=3){
            const p=faces[i]*6,q=faces[i+1]*6,t=faces[i+2]*6;
            const ax=v[p],ay=v[p+1],bx=v[q],by=v[q+1],cx=v[t],cy=v[t+1];
            const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
            if(Math.abs(det)<.001)continue;
            const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(size,Math.ceil(Math.max(ax,bx,cx)));
            const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(size,Math.ceil(Math.max(ay,by,cy)));
            const ux=(by-cy)/det,uy=(cx-bx)/det,vx=(cy-ay)/det,vy=(ax-cx)/det;
            for(let y=y0;y<y1;y++){
                let u=ux*(x0+.5-cx)+uy*(y+.5-cy),w=vx*(x0+.5-cx)+vy*(y+.5-cy);
                for(let x=x0;x<x1;x++,u+=ux,w+=vx){
                    const h=1-u-w;
                    if(u<0||w<0||h<0)continue;
                    const j=size*y+x,z=u*v[p+2]+w*v[q+2]+h*v[t+2];
                    if(z>=zbuf[j])continue;
                    zbuf[j]=z;
                    const k=j*4;
                    rgba[k]=u*v[p+3]+w*v[q+3]+h*v[t+3];
                    rgba[k+1]=u*v[p+4]+w*v[q+4]+h*v[t+4];
                    rgba[k+2]=u*v[p+5]+w*v[q+5]+h*v[t+5];
                    rgba[k+3]=255;
                }
            }
        }
    }
    return {frame,mesh,part,paint:ctx=>ctx.putImageData(pixels,0,0)};
};
