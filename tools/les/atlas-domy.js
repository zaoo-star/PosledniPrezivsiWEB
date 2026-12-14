// Po exportu z Blenderu spusť node atlas-domy.js <složka s rendery>.
// Z transparentních okrajů se vynechají zhruba dvě třetiny pixelů.
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const src=process.argv[2],dest=path.join(__dirname,'../../hra/rez');
const tiles=[[0,980,20,196,400,224]];
for(let stage=0;stage<3;stage++)for(let i=0;i<4;i++){
    tiles.push([220*i,270*stage,i===0||i===3?26:194,(i<2?142:58)+(stage===2?120:0),220,stage===2?154:270]);
}
tiles.push([0,694,20,30,400,286],[400,694,20,30,400,286],[400,980,20,196,400,224]);
for(let n=0;n<5;n++){
    const cmd=['-size','880x1204','xc:none'];
    for(const [i,[tx,ty,x,y,w,h]] of tiles.entries()){
        const file=path.join(src,n+'-'+String(i).padStart(2,'0')+'.png');
        const [,width,height,x0,y0]=execFileSync('identify',['-format','%@',file]).toString().match(/(\d+)x(\d+)\+(\d+)\+(\d+)/).map(Number);
        if(x0<x||y0<y||x0+width>x+w||y0+height>y+h)throw Error('Oříznutí dílu '+file);
        cmd.push('(',file,'-crop',w+'x'+h+'+'+x+'+'+y,'+repage',')','-geometry','+'+tx+'+'+ty,'-composite');
    }
    execFileSync('convert',[...cmd,'-quality','90','-define','webp:method=6',path.join(dest,'les-dum-'+n+'.webp')]);
}
