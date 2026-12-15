// Spusť node tools/les/atlas-domy.js <adresář s rendery 880 × 880>
// Každá fáze dostane dvoupixelový přesah kvůli bilineární filtraci.
const {execFileSync:run}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const wide=!!process.env.DVORCE;
const src=process.argv[2],dest=path.join(__dirname,'../../hra/rez'),maps=[];
for(let n=0;n<5;n++){
    const parts=Array.from({length:16},(_,i)=>{
        const file=path.join(src,n+'-'+String(i).padStart(2,'0')+'.png');
        const [,w,h,x,y]=run('identify',['-format','%@',file]).toString().match(/(\d+)x(\d+)\+(\d+)\+(\d+)/).map(Number);
        if(x<2||y<2||x+w>878||y+h>878)throw Error('Přesah '+file);
        return {file,i,w:w+4,h:h+4,x:x-2,y:y-2};
    });
    let x=0,y=0,line=0;const cmd=[],map=maps[n]=[];
    for(const t of parts.sort((a,b)=>b.h-a.h)){
        if(x+t.w>1632){x=0;y+=line;line=0}
        cmd.push('(',t.file,'-crop',t.w+'x'+t.h+'+'+t.x+'+'+t.y,'+repage',')','-geometry','+'+x+'+'+y,'-composite');
        map[t.i]=[x,y,t.x,t.y,t.w,t.h];line=Math.max(line,t.h);x+=t.w;
    }
    run('convert',['-size','1632x'+(y+line),'xc:none',...cmd,'-quality','92','-define','webp:method=6',path.join(dest,(wide?'les-dum-siroky-':'les-dum-')+n+'.webp')]);
}
fs.writeFileSync(path.join(dest,wide?'dvorky.js':'fasady.js'),(wide?'window.PPDvorky=':'window.PPFasady=')+JSON.stringify(maps)+';\n');
