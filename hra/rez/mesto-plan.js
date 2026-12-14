// Bučovice po pádu. Souřadnice platí pouze uvnitř této lokace.
window.PPMestoPlan=(()=>{
    'use strict';
    const N=39, key=(i,j)=>j*N+i;
    const project=(i,j)=>({x:42*(i-j),y:21*(i+j)});
    const distance=(a,b)=>Math.max(Math.abs(a.i-b.i),Math.abs(a.j-b.j));
    function district({i,j}){
        if(i+j>49)return i+j>58?'Kloboučky':'U nádraží';
        if(i+j>=46)return 'Litava';
        if(i-j>14)return 'Vícemilice';
        if(j-i>14)return 'Marefy';
        if(i+j<22)return 'Černčín';
        if(i+j<28)return 'Kostelní ulice';
        if(j-i>=7)return 'Zámecká zahrada';
        if(i-j>=7)return 'Řemeslnická čtvrť';
        if(i+j>42)return 'Nábřeží';
        return 'Náměstí Svobody';
    }
    // Boční vchody k obchodníkům respektují stejnou karanténu jako tržiště.
    function shop(show){
        if(typeof areShopsClosed==='function'&&areShopsClosed().closed)return openBucoviceMarket();
        return show();
    }
    const services={
        trh:()=>openBucoviceMarket(), pivo:()=>visitBucoviceTavern(), doktor:()=>visitBucoviceHealer(),
        hotel:()=>restAtBucovice(), deska:()=>showBucoviceBounties(), dilna:()=>shop(openBucoviceToolShop),
        lek:()=>shop(openBucoviceMedicShop), rosa:()=>showNPCDetail('fortune_rosa'),
        karma:()=>showStoryKarma(), chram:()=>showClassChange()
    };
    function create(){
        const cells=[],props=[],sites=[],people=[],byId={};
        const cell=(i,j)=>i<0||j<0||i>=N||j>=N?null:cells[key(i,j)];
        for(let j=0;j<N;j++)for(let i=0;i<N;i++){
            const sum=i+j,ax=i-j,river=Math.abs(sum-48)<=2;
            const bridge=river&&[-16,0,16].some(a=>Math.abs(ax-a)<=2);
            const plaza=Math.abs(ax)<=6&&sum>=29&&sum<=42;
            const road=Math.abs(sum-36)<=2||Math.abs(ax)<=1||Math.abs(Math.abs(ax)-16)<=1||
                [8,18,28].some(v=>Math.abs(i-v)<1||Math.abs(j-v)<1)||sum===45||sum===51;
            cells.push({i,j,...project(i,j),id:key(i,j),river,bridge,plaza,road,blocked:river&&!bridge});
        }
        // Půdorysy domů určí kolize, pořadí kreslení i místa, kam lze dojít.
        function place(i,j,w,h,art,size,id='',name='',desc='',action='',verb='Vstoupit'){
            const tiles=[];
            for(let a=i;a<i+w;a++)for(let b=j;b<j+h;b++){
                const t=cell(a,b);
                if(!t||t.blocked)throw Error('Chyba plánu města '+i+','+j+' '+art);
                t.blocked=true;
                tiles.push(t);
            }
            const mid={i:i+(w-1)/2,j:j+(h-1)/2};
            const p={...mid,...project(mid.i,mid.j),tiles,art,size,id,name,desc,action,verb};
            for(const t of tiles)t.building=p;
            props.push(p);
            if(id){sites.push(p);byId[id]=p;}
            return p;
        }
        place(12,12,4,4,'zamek',390,'zamek','Zámek','Pod arkádami nocují pocestní. Do omítky u vrat někdo vyrývá jména těch, kteří se vrátili.','karma','Moje karma');
        place(17,17,1,1,'kasna',90,'kasna','Kašna','Po letech zase teče. Na dně se místo mincí třpytí víčka od lahví.');
        place(14,18,2,2,'market',192,'trh','Tržiště','Pod plachtami se smlouvá o všem od léků po nářadí.','trh','Obchodovat');
        place(18,14,2,2,'tavern',207,'pivo','Hospoda','U Starého Bunkru. Zpoza dveří voní polévka a je slyšet cinkání půllitrů.','pivo');
        place(21,17,1,1,'deska',72,'deska','Nástěnka','Na prknech visí dnešní nabídky odměn.','deska','Přečíst');
        place(16,22,3,3,'barracks',254,'hotel','Hotel','Nová Naděje. V oknech svítí lampy, v recepci visí pár volných klíčů.','hotel','Zeptat se na nocleh');
        place(21,20,2,2,'infirmary',191,'doktor','Léčitel','Za bílými dveřmi je městská ordinace.','doktor','Do ordinace');
        place(20,10,2,2,'workshop',190,'dilna','Dílna','Na ponku leží opravené nářadí a bedna součástek.','dilna','Prohlédnout nářadí');
        place(25,15,2,2,'medbay',195,'lek','Lékárna','Ze staré ošetřovny je dnes malá výdejna léků.','lek','Prohlédnout zboží');
        place(9,14,2,2,'chapel',204,'chram','Kostel','Za těžkými dveřmi je ticho. Tady můžeš změnit své povolání.','chram','Převtělení');
        place(10,21,2,2,'garden',184,'park','Zahrada','Mezi záhony růží teď roste zelenina. Zámecká zeď ji chrání před větrem.');
        place(5,5,3,3,'windmill_power',239,'sever','Černčín','Na kopci se opírá vítr do lopatek. Proud odtud stačí na večerní světla na náměstí.');
        place(4,29,3,3,'trade_caravan_hub',247,'zapad','Marefy','U staré cesty zastavují karavany. Na korbách vozí zrní i poštu.');
        place(30,5,3,3,'industrial_complex',265,'vychod','Vícemilice','Z komínů stoupá kouř. Většinu strojů už tu rozebrali na díly.');
        place(30,23,3,3,'nadrazi',265,'vlak','Nádraží','Hodiny na peróně stojí. Po trati dnes jezdí jen ruční drezína.');
        place(32,32,3,3,'farmland',242,'jih','Kloboučky','Za řekou se znovu zvedá obilí. Na poli hlídá strašák v uniformě.');
        for(const [i,j,art,n=2] of [
            [2,8,'barracks'],[5,10,'farmland'],[9,4,'garden'],[11,7,'barracks'],[15,5,'tower'],
            [3,16,'farmland'],[6,17,'barracks'],[7,22,'well',1],[10,25,'garden'],
            [13,25,'kitchen'],[7,28,'storage'],[2,25,'barracks'],[7,33,'farmland'],[3,35,'tower'],
            [12,30,'tower'],[8,35,'barracks'],[15,9,'kitchen'],[19,5,'barracks'],[23,8,'forge'],
            [26,5,'storage'],[27,10,'barracks'],[33,10,'foundry'],[34,3,'generator'],[35,7,'tower'],
            [23,13,'forge'],[29,13,'tower'],[24,19,'well',1],[19,24,'firepit',1],[14,20,'kitchen'],
            [22,30,'barracks'],[25,28,'storage'],[19,34,'tower'],[23,34,'barracks'],[28,35,'farmland'],
            [34,27,'garden'],[35,18,'tower'],[32,20,'storage'],[36,34,'barracks'],[29,30,'well',1],
            [17,36,'storage'],[15,37,'tower',1],[36,15,'tower',1],[26,33,'garden'],[36,23,'water']
        ])place(i,j,n,n,art,n===1?98:art==='tower'?190:174);
        const actor=(i,j,dir)=>({cell:cell(i,j),...project(i,j),dir,frame:0,path:[],to:null,progress:0});
        const hero=actor(18,19,4);
        const reserved=new Set([hero.cell]);
        function local(id,name,role,style,points,greeting,question,reply,dest,service=''){
            const route=points.map(([i,j])=>cell(i,j));
            if(route.some(t=>!t||t.blocked))throw Error("Neprůchodná trasa "+name+JSON.stringify(points.filter(([i,j])=>cell(i,j)?.blocked)));
            for(const t of route)reserved.add(t);
            const p={...actor(...points[0],(people.length*3+1)%8),id,name,role,style,route,greeting,question,reply,dest,service,
                wait:people.length%3*700+500,stop:0,speed:390+people.length%4*32};
            people.push(p);byId[id]=p;
        }
        local('ela','Ela','Trhovkyně',0,[[16,19],[16,18],[18,18],[17,20]],
            'Přivoň si k těm jablkům. První letošní, včera ještě visela na stromě.','Odkud je vozíš?',
            'Z Maref. Košíky pak berou zpátky na poštu. Dopis teď voní po jablkách i dva týdny.','zapad','trh');
        local('rosa','Rosa','Kartářka',4,[[19,17],[20,15],[18,16],[19,19]],
            'Tebe už jsem viděla. Na kartě, co mi ráno vypadla pod stůl.','A co na té kartě bylo?',
            'Cesta a za ní otevřené dveře. Další kartu otočíš ty. Mám je v hospodě, pojď dál.','pivo','rosa');
        local('jan','Jan','Ponocný',3,[[20,20],[20,17],[19,16],[17,16],[16,17],[18,20]],
            'Slyšíš ty hodiny? Každou celou jim musím trochu pomoct.','Kolik je na věži?',
            'Pořád za pět dvanáct. Ale když zatáhnu za drát, zvoní po celém náměstí.','zamek');
        local('otakar','Ota','Hostinský',1,[[20,14],[18,13],[17,15],[20,16]],
            'Polívka je dneska hustá. Když v ní stojí lžíce, hosti se vracejí.','Proč U Starého Bunkru?',
            'Pod výčepem býval kryt. Děda tam přečkal nejhorší zimu a na jaře už čepoval.','pivo','pivo');
        local('milena','Milena','Ošetřovatelka',2,[[21,19],[23,19],[25,18],[24,17]],
            'Nejdřív si sedni, než mi řekneš, že ti nic není.','Kde berete léky?',
            'Co nevypěstujeme, doveze karavana. Posledně nám místo obvazů poslali celé svatební šaty. Už jsou nastříhané.','lek','doktor');
        local('karla','Karla','Zahradnice',5,[[12,21],[14,23],[12,24],[9,21]],
            'Tady opatrně. V mezerách mezi dlažkami mi vyrašila máta.','Co zbylo ze staré zahrady?',
            'Jedna hrušeň. Z její větve jsem vypěstovala dalších sedm. Každý rok kvetou o den dřív než máma.','park');
        local('vitek','Vítek','Zámečník',1,[[20,12],[23,11],[22,9],[24,12]],
            'Jestli ti vržou boty, zkus tkaničky. Olej ti na ně nedám.','Co máš na ponku?',
            'Staré kolečko z hodin. Na věž nepasuje, ale do hrací skříňky padlo jak ulité.','dilna','dilna');
        local('lea','Lea','Recepční',0,[[19,22],[19,23],[17,21],[15,23]],
            'Máme pokoj s výhledem na řeku. Pokud ti nevadí, že od rána kvákají žáby.','A pokoj do zahrady?',
            'Ten má na parapetu hnízdo a pár velmi časných zpěváků. Já bych brala ty žáby.','hotel','hotel');
        local('urban','Urban','Kostelník',1,[[11,15],[10,17],[8,15],[11,12]],
            'Vrata jsou otevřená, jen je musíš trochu nadzvednout.','Kdo opravil střechu?',
            'Půlka Černčína. Zbytek vařil dole guláš a hlídal žebřík.','chram');
        local('sara','Sára','Pošťačka',5,[[7,30],[8,27],[6,27],[4,32]],
            'Psaní do města? Vezmu ho, jestli se vejde pod čepici. V brašně mám vejce.','Kam dneska jdeš?',
            'Přes most do Klobouček. Pán na statku dostal dopis poprvé za šest let.','jih');
        local('tibor','Tibor','Správce mlýna',3,[[8,7],[8,10],[4,8],[6,4]],
            'Když na kopci foukne, rozsvítíme půl Bučovic.','A když je bezvětří?',
            'Vytáhneme karty a hrajeme o svíčky. Nejlepší hráčka sedává v hospodě na náměstí.','pivo');
        local('rada','Radka','Strojní technička',0,[[29,7],[31,8],[33,7],[31,4]],
            'Poznáš dobrý motor po sluchu? Já už i ve spaní.','Co opravuješ dnes?',
            'Čerpadlo ke kašně. Už běží, ale jednou za hodinu hvízdá. Děcka na něj hvízdají zpátky.','kasna');
        local('zora','Zora','Výpravčí',5,[[29,25],[31,26],[33,24],[30,22]],
            'Nastupovat! Ne, promiň. Zvyk. Vlak už tu nestavěl roky.','Schází ti vlaky?',
            'Spíš to vítání. Dneska mi aspoň z mostu zamává každý, kdo přejde Litavu.','vlak');
        local('boris','Boris','Včelař',1,[[31,33],[33,31],[35,33],[33,35]],
            'Nechoď za mnou moc blízko, mám na zádech pár pasažérek.','Kde mají včely pastvu?',
            'V zámecké zahradě. Karla tam nechává celý pruh louky pro ně. Na podzim jí nesu první sklenici.','park');
        local('kuba','Kuba','Mostný',3,[[24,24],[22,22],[20,25],[25,26]],
            'Prošel jsi už po všech třech mostech? Každý zní pod nohama jinak.','Který je nejstarší?',
            'Ten uprostřed. První prkna jsme přinesli z perónu. Zespodu je pořád vidět žlutá čára.','vlak');
        let seed=732;
        function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
        // Dekorace nesmějí odříznout ani jedinou volnou ulici.
        function clearPassage(t){
            const seen=new Set([t,hero.cell]),queue=[hero.cell];
            for(let k=0;k<queue.length;k++){
                const {i,j}=queue[k];
                for(const n of [cell(i-1,j),cell(i+1,j),cell(i,j-1),cell(i,j+1)]){
                    if(!n||n.blocked||seen.has(n))continue;
                    seen.add(n);queue.push(n);
                }
            }
            return cells.every(n=>n.blocked||seen.has(n));
        }
        for(const t of cells){
            if(t.blocked||t.road||t.plaza||t.river||reserved.has(t))continue;
            const r=rand();
            if(r<.26){
                const art=r<.04?6:r<.074?5:r<.11?3:r<.19?4:Math.floor(rand()*3);
                const size=(art>=5?.7:.65)+rand()*.32;
                if(clearPassage(t))place(t.i,t.j,1,1,art,size);
            }
        }
        // Na křižovatkách jsou lampy, mezi nimi podél cest stromy.
        for(const [i,j] of [[15,16],[17,14],[21,16],[16,21],[12,19],[22,18],[20,23],[22,14],[9,17],[27,14],
            [6,29],[9,8],[29,5],[29,26],[31,32],[22,23],[30,15],[15,30],[17,34],[26,25],[34,17]]){
            const t=cell(i,j);
            if(t&&!t.blocked&&!reserved.has(t)&&clearPassage(t))place(i,j,1,1,'lampa',88);
        }
        const steps=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
        function rebuild(){
            for(const t of cells)if(t.building?.gone){
                t.building=null;
                t.blocked=t.river&&!t.bridge;
            }
            for(const t of cells){
                t.next=[];
                if(t.blocked)continue;
                for(const [di,dj] of steps){
                    const n=cell(t.i+di,t.j+dj);
                    if(n&&!n.blocked&&(!di||!dj||(!cell(t.i+di,t.j).blocked&&!cell(t.i,t.j+dj).blocked)))t.next.push(n);
                }
            }
            for(const b of sites)if(!b.gone)b.entries=around(b.tiles);
        }
        // Každý krok stojí stejný čas. Šikmý průchod mezi dvěma zdmi je zakázán.
        function path(start,ends,avoid=new Set()){
            const goals=new Set(ends),queue=[start],prev=new Map([[start,null]]);
            for(let k=0;k<queue.length;k++){
                const v=queue[k];
                if(goals.has(v)){
                    const result=[];
                    for(let n=v;n!==start;n=prev.get(n))result.push(n);
                    return result.reverse();
                }
                for(const n of v.next)if(!prev.has(n)&&!avoid.has(n)){prev.set(n,v);queue.push(n);}
            }
            return null;
        }
        const around=ts=>cells.filter(t=>!t.blocked&&ts.some(a=>distance(t,a)===1));
        rebuild();
        return {cells,sites,props,people,byId,hero,cell,path,around,rand,rebuild};
    }
    return {N,project,distance,district,create,services};
})();
