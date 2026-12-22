// Bučovice po pádu. Souřadnice platí pouze uvnitř této lokace.
window.PPMestoPlan=(()=>{
    'use strict';
    // Širší ulice bez změny souřadnic uložených stop, mostů a cest.
    const unit=.68;
    // Náměstí Svobody a okolí podle skutečného plánu města (© přispěvatelé OpenStreetMap, ODbL).
    // Políčko je zhruba 15 m. Osa i míří na jihovýchod podél Legionářské, osa j na jihozápad podél Nádražní,
    // sever je na obrazovce nahoře. Mapu skládá tools/mesto/plan.py.
    const N=39, key=(i,j)=>j*N+i;
    // . dvůr a tráva, # dlážděná ulice, % asfaltová silnice, = náměstí, ~ Litava, M most
    const land=[
        '.............#%%...........%%..........',
        '..........####%%%..........%%..........',
        '.........#####%%%..........%%..........',
        '.....#######...%%..........%%..........',
        '...######......%%..........%%..........',
        '.######........%%..........%%..........',
        '#####..........%%..........%%..........',
        '###............%%..........%%..........',
        '#.............%%%%%%%%%%%%%%%%%%%%%....',
        '..........%%%%%%%%%%%%%%%%%%%%%%%%%%%%.',
        '......%%%%%%%%%%.=====....%%.....%%%%%%',
        '....%%%%%%%%.....=====....%%........%%%',
        '...%%%%%.........=====....%%.........%%',
        '.%%%%%...........=====####%%.........%%',
        '%%%%.............=====####%%.........%%',
        '%%%..............=====....%%.........%%',
        '%................=====##..%%.........%%',
        '..........#######=====####%%.........%%',
        '.....##############.......%%.........%%',
        '.###########..####........%%%%%%%%...%%',
        '#######.##..#####.........%%%%%%%%%%%%%',
        '##......##.#####..........%%....%%%%%%%',
        '.....##########...........%%.........%%',
        '.############.............%%.........%%',
        '############..............%%.........%%',
        '###...####................%%.........%%',
        '....#####.................%%.........%%',
        '...####...................%%.........%%',
        '.#####....................%%.........%%',
        '#####.....................%%.........%%',
        '###%%.....................%%.........%%',
        '###%%#####################%%#########%%',
        '###%%#####################%%###########',
        '~~~MMM~~~~~~~~~~~~~~~~~~~~MMM~~~~~~~~~~',
        '~~~MMM~~~~~~~~~~~~~~~~~~~~MMM~~~~~~~~~~',
        '~~~MMM~~~~~~~~~~~~~~~~~~~~MMM~~~~~~~~~~',
        '###%%#####################%%###########',
        '###%%#####..##############%%###########',
        '..........................%%...........',
    ];
    // Číslo je druh kulisy, L pouliční lampa.
    const scenery=[
        '0..........0.....0..0.....2.L.0........',
        '..0.........L........4...........0...0.',
        '..............1..0.0..0.0....4.0....2..',
        '........1...............25..12....2....',
        '.....L...3..2........3.......5.........',
        '........2..................L......5....',
        '...........2.......................3...',
        '6....42..3....26.......................',
        '.2..................6L..........L.....2',
        '..............L.................6......',
        '.2.......L.............................',
        '..............................2.3....L.',
        '.........2..5....................2.....',
        '..6.........2.............L..3.......6.',
        '.........2..................4..........',
        '...........................6........3..',
        '.................................3.....',
        '...........6..........16..............6',
        '.................1.....................',
        '................L..24.........6......1.',
        '......1...2............................',
        '...................2.2.......2........L',
        '4.........L..6...........3L..5.2.......',
        '........6....5........5..2....4....2...',
        '............40.......2.2............4..',
        '.6.........02........4..........53.....',
        '.2.......0.............3........4......',
        '........4..............................',
        '........0.....0...............3........',
        '........2........5.........L...........',
        '.6..1.3.0.0.0.0........................',
        '....L.......6...............1.......6.L',
        '.....6.....L.....L.....................',
        '.......................................',
        '.......................................',
        '.......................................',
        '...L.1..................6..............',
        '.6............L........................',
        '.0.02.0.20..0.0.0230.0..05L..0.0.......',
    ];
    // Podoba domu, počet políček podél i a j, dvojice souřadnic rohů.
    const houses=[
        ['obchodak',4,2,29,29],
        ['hala',2,2,34,24,10,37],
        ['panelak',2,2,35,13,4,14],
        ['obchod',2,2,23,11],
        ['polovina',2,2,24,15,6,16],
        ['spaleny',2,2,29,6,30,14],
        ['cinzak',2,2,7,7],
        ['zbytek',2,2,10,14,32,2],
        ['rodinny',2,2,7,1],
        ['kontejnery',2,2,6,28],
        ['socha',1,1,21,10,21,15],
        ['autobus',2,1,20,30,33,20],
        ['hromada',1,1,32,28,29,0,17,5,14,6,23,7,33,7,13,8,36,8,9,9,16,10,28,11,35,11,22,12,25,12,36,12,0,13,3,15,22,15,10,16,0,17,4,18,36,19,11,20,6,21,16,21,4,22,0,23,28,23,3,26,28,27,25,30,18,0,25,0,31,0,36,1,36,3,0,4,25,5,19,6,22,6,38,7,5,8,2,10,1,11,14,12,12,15,23,19,22,26,23,27],
        ['zataras',2,1,26,23,7,12,30,9],
        ['domek',1,1,10,0,0,5,29,5,26,7,32,10,14,11,33,18,31,21,36,23,0,28,28,30,7,0,3,1,37,2,32,5,31,6,35,15,16,22],
        ['nizky-j',1,2,26,1,28,21],
        ['vyhorely-j',1,2,17,3,25,10,28,17],
        ['patro-j',1,2,26,3,36,17,32,12],
        ['nizky-i',2,1,1,4,21,7,4,10,33,11,4,25,34,1,10,5,31,16,17,27],
        ['sesuty-j',1,2,14,4,22,10,28,25,4,8,30,16],
        ['kramek-j',1,2,26,5,13,12],
        ['vyhorely-i',2,1,19,7,12,11,8,17,34,19,30,13,17,28],
        ['patro-i',2,1,31,7,11,8,7,9,31,18,37,0,37,6,19,27],
        ['sesuty-i',2,1,28,10,6,13,1,16,19,18,21,18,23,18,4,21,34,22,10,7,12,14,21,19],
        ['obydleny-i',2,1,30,10,1,12,1,22,21,0,1,2,32,15,20,28],
        ['kramek-i',2,1,29,18,2,21,1,27,23,0,35,7,32,14,34,18],
        ['obydleny-j',1,2,7,20,31,4,38,4,21,5,9,15],
    ];
    const streets=[
        ['Slavkovská',0,15.8,6.9,11.4,17.3,9],
        ['Legionářská',17.3,9,22.2,9,27.5,9,35.1,9.6,39,11.6],
        ['Komenského',27,9,27,19],
        ['Nádražní',27,19,27,39],
        ['Vyškovská',15.3,0,16,6,16.5,9],
        ['Revoluční',28,0,27.6,8],
        ['Zahradní',15.3,1,7,4,0,7.6],
        ['Smetanova',21,13.6,27,13.6],
        ['Jiráskova',20,17.2,27,17.2],
        ['Mírová',27,20,39,21],
        ['Zámecká',18.5,17,15.7,19.7,12.4,22.4,0,31],
        ['Československé armády',15.7,19,13.6,18,6,19.6,0,20.8],
        ['Trávnická',0,24.9,9.4,22.6,9.4,19],
        ['U Litavy',0,31.6,39,31.6],
        ['Za Litavou',0,37,39,37],
        ['Sokolovská',4,31,4,37],
        ['Dvorská',37.6,11,37.6,31],
    ];
    const river=34; // střední řada Litavy
    const project=(i,j)=>({x:42*(i-j),y:21*(i+j)});
    const distance=(a,b)=>Math.max(Math.abs(a.i-b.i),Math.abs(a.j-b.j));
    const places=new Map();
    function district(at){
        const id=at.j*N+at.i;
        if(!places.has(id))places.set(id,locate(at));
        return places.get(id);
    }
    function locate({i,j}){
        if(j>river+1)return 'Za Litavou';
        if(j>=river-1)return 'Litava';
        if(i>=14&&i<=22&&j>=10&&j<=17)return 'Náměstí Svobody';
        if(i>=15&&i<=20&&j>=22&&j<=27)return 'Zámecká';
        if(i>=8&&i<15&&j>=24&&j<=30)return 'Zámecká zahrada';
        if(i<9&&j<3)return 'Kalvárie';
        let name='',best=Infinity;
        for(const [street,...p] of streets)for(let k=2;k<p.length;k+=2){
            const [a,b,c,d]=p.slice(k-2,k+2),x=i+.5,y=j+.5;
            const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2)));
            const far=Math.hypot(a+(c-a)*t-x,b+(d-b)*t-y);
            if(far<best-.05){best=far;name=street;}
        }
        return name;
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
            const c=land[j][i],water=c==='~'||c==='M',bridge=c==='M';
            cells.push({i,j,...project(i,j),id:key(i,j),river:water,bridge,plaza:c==='=',asphalt:c==='%',
                road:'#%M'.includes(c),blocked:water&&!bridge});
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
        place(16,23,4,4,'zamek',390,'zamek',window.PP_LANG==='en'?'Castle':'Zámek','Pod arkádami nocují pocestní. Do omítky u vrat někdo vyrývá jména těch, kteří se vrátili.','karma','Moje karma');
        place(20,12,1,1,'kasna',90,'kasna','Kašna','Po letech zase teče. Na dně se místo mincí třpytí víčka od lahví.');
        place(17,15,2,2,'market',192,'trh','Tržiště','Pod plachtami se smlouvá o všem od léků po nářadí.','trh','Obchodovat');
        place(15,11,2,2,'tavern',207,'pivo','Hospoda','U Starého Bunkru. Zpoza dveří voní polévka a je slyšet cinkání půllitrů.','pivo');
        place(17,10,1,1,'deska',72,'deska','Nástěnka','Na prknech visí dnešní nabídky odměn.','deska','Přečíst');
        place(14,14,3,3,'barracks',254,'hotel','Hotel','Nová Naděje. V oknech svítí lampy, v recepci visí pár volných klíčů.','hotel','Zeptat se na nocleh');
        place(24,6,2,2,'infirmary',191,'doktor','Léčitel','Na staré poště je dnes městská ordinace.','doktor','Do ordinace');
        place(29,25,2,2,'workshop',190,'dilna','Dílna','Na ponku leží opravené nářadí a bedna součástek.','dilna','Prohlédnout nářadí');
        place(12,19,2,2,'medbay',195,'lek','Lékárna','Ze staré ošetřovny je dnes malá výdejna léků.','lek','Prohlédnout zboží');
        place(18,4,2,2,'chapel',204,'chram','Kostel','Za těžkými dveřmi je ticho. Tady můžeš změnit své povolání.','chram','Převtělení');
        place(11,27,2,2,'garden',184,'park','Zahrada','Mezi záhony růží teď roste zelenina. Zámecká zeď ji chrání před větrem.');
        place(4,0,3,3,'windmill_power',239,'sever','Kalvárie','Na kopci se opírá vítr do lopatek. Proud odtud stačí na večerní světla na náměstí.');
        place(1,17,3,3,'trade_caravan_hub',247,'zapad','Slavkovská','U staré cesty zastavují karavany. Na korbách vozí zrní i poštu.');
        place(34,27,3,3,'industrial_complex',265,'vychod','Fabrika','Z komínů stoupá kouř. Většinu strojů už tu rozebrali na díly.');
        place(22,28,3,3,'nadrazi',265,'vlak','Autobusové nádraží','Hodiny nad nástupištěm stojí. Poslední autobus leží převrácený hned vedle.');
        place(36,36,3,3,'farmland',242,'jih','Pole za Litavou','Za řekou se znovu zvedá obilí. Na poli hlídá strašák v uniformě.');
        // Číslo parcely drží uložené škody u stejného domu.
        for(const [look,w,h,...at] of houses)for(let k=0;k<at.length;k+=2){
            const [i,j]=[at[k],at[k+1]],small=w*h===1;
            const p=place(i,j,w,h,look==='socha'||look==='autobus'||look==='zataras'?'ruina':'barracks',small?104:w*h>4?265:174);
            p.look=look;p.plot=4000+key(i,j);
        }
        const actor=(i,j,dir)=>({cell:cell(i,j),...project(i,j),dir,frame:0,path:[],to:null,progress:0});
        const hero=actor(20,16,4);
        // Zastávka na zastavěném poli se posune k nejbližšímu volnému místu.
        const open=(i,j)=>cells.filter(t=>!t.blocked&&!used.has(t)&&t!==hero.cell&&!(t.i===hero.cell.i&&t.j===hero.cell.j+1))
            .sort((a,b)=>Math.hypot(a.i-i,a.j-j)-Math.hypot(b.i-i,b.j-j))[0];
        const used=new Set(scenery.flatMap((row,j)=>[...row].map((c,i)=>c!=='.'&&cell(i,j)).filter(Boolean)));
        const reserved=new Set([hero.cell]);
        function local(id,name,role,style,points,greeting,question,reply,dest,service=''){
            const route=points.map(([i,j])=>open(i,j));
            if(route.some(t=>!t||t.blocked))throw Error("Neprůchodná trasa "+name+JSON.stringify(points.filter(([i,j])=>cell(i,j)?.blocked)));
            for(const t of route)reserved.add(t);
            const p={...actor(route[0].i,route[0].j,(people.length*3+1)%8),id,name,role,style,route,greeting,question,reply,dest,service,
                wait:people.length%3*700+500,stop:0,speed:390+people.length%4*32};
            people.push(p);byId[id]=p;
        }
        local('ela','Ela','Trhovkyně',0,[[19,17],[17,17],[19,15],[21,17]],
            'Přivoň si k těm jablkům. První letošní, včera ještě visela na stromě.','Odkud je vozíš?',
            'Z Maref. Košíky pak berou zpátky na poštu. Dopis teď voní po jablkách i dva týdny.','zapad','trh');
        local('rosa','Rosa','Kartářka',4,[[17,12],[18,12],[17,10],[21,12]],
            'Tebe už jsem viděla. Na kartě, co mi ráno vypadla pod stůl.','A co na té kartě bylo?',
            'Cesta a za ní otevřené dveře. Další kartu otočíš ty. Mám je v hospodě, pojď dál.','pivo','rosa');
        local('jan','Jan','Ponocný',3,[[21,13],[18,9],[19,12],[17,14],[20,11],[16,22]],
            'Slyšíš ty hodiny? Každou celou jim musím trochu pomoct.','Kolik je na věži?',
            'Pořád za pět dvanáct. Ale když zatáhnu za drát, zvoní po celém náměstí.','zamek');
        local('otakar','Ota','Hostinský',1,[[17,11],[17,13],[18,10],[20,12]],
            'Polívka je dneska hustá. Když v ní stojí lžíce, hosti se vracejí.','Proč U Starého Bunkru?',
            'Pod výčepem býval kryt. Děda tam přečkal nejhorší zimu a na jaře už čepoval.','pivo','pivo');
        local('milena','Milena','Ošetřovatelka',2,[[25,8],[23,9],[26,9],[24,9]],
            'Nejdřív si sedni, než mi řekneš, že ti nic není.','Kde berete léky?',
            'Co nevypěstujeme, doveze karavana. Posledně nám místo obvazů poslali celé svatební šaty. Už jsou nastříhané.','lek','doktor');
        local('karla','Karla','Zahradnice',5,[[11,26],[13,28],[10,27],[12,29]],
            'Tady opatrně. V mezerách mezi dlažkami mi vyrašila máta.','Co zbylo ze staré zahrady?',
            'Jedna hrušeň. Z její větve jsem vypěstovala dalších sedm. Každý rok kvetou o den dřív než máma.','park');
        local('vitek','Vítek','Zámečník',1,[[28,26],[28,24],[29,27],[27,24]],
            'Jestli ti vržou boty, zkus tkaničky. Olej ti na ně nedám.','Co máš na ponku?',
            'Staré kolečko z hodin. Na věž nepasuje, ale do hrací skříňky padlo jak ulité.','dilna','dilna');
        local('lea','Lea','Recepční',0,[[17,14],[15,18],[18,17],[17,16]],
            'Máme pokoj s výhledem na řeku. Pokud ti nevadí, že od rána kvákají žáby.',window.PP_LANG==='en'?'How about a room overlooking the garden?':'A pokoj do zahrady?',
            'Ten má na parapetu hnízdo a pár velmi časných zpěváků. Já bych brala ty žáby.','hotel','hotel');
        local('urban','Urban','Kostelník',1,[[18,6],[17,4],[17,7],[16,3]],
            'Vrata jsou otevřená, jen je musíš trochu nadzvednout.','Kdo opravil střechu?',
            'Půlka Černčína. Zbytek vařil dole guláš a hlídal žebřík.','chram');
        local('sara','Sára','Pošťačka',5,[[3,16],[4,18],[4,20],[2,20]],
            'Psaní do města? Vezmu ho, jestli se vejde pod čepici. V brašně mám vejce.','Kam dneska jdeš?',
            'Přes most do Klobouček. Pán na statku dostal dopis poprvé za šest let.','jih');
        local('tibor','Tibor','Správce mlýna',3,[[5,3],[7,2],[3,1],[4,3]],
            'Když na kopci foukne, rozsvítíme půl Bučovic.','A když je bezvětří?',
            'Vytáhneme karty a hrajeme o svíčky. Nejlepší hráčka sedává v hospodě na náměstí.','pivo');
        local('rada','Radka','Strojní technička',0,[[33,28],[35,30],[33,30],[33,27]],
            'Poznáš dobrý motor po sluchu? Já už i ve spaní.','Co opravuješ dnes?',
            'Čerpadlo ke kašně. Už běží, ale jednou za hodinu hvízdá. Děcka na něj hvízdají zpátky.','kasna');
        local('zora','Zora','Výpravčí',5,[[23,31],[25,29],[21,29],[24,31]],
            'Nastupovat! Ne, promiň. Zvyk. Autobus už tu nestavěl roky.','Schází ti autobusy?',
            'Spíš to vítání. Dneska mi aspoň z mostu zamává každý, kdo přejde Litavu.','vlak');
        local('boris','Boris','Včelař',1,[[35,37],[34,36],[35,38],[33,37]],
            'Nechoď za mnou moc blízko, mám na zádech pár pasažérek.','Kde mají včely pastvu?',
            'V zámecké zahradě. Karla tam nechává celý pruh louky pro ně. Na podzim jí nesu první sklenici.','park');
        local('kuba','Kuba','Mostný',3,[[27,32],[28,31],[27,36],[28,37]],
            'Prošel jsi už po obou mostech? Každý zní pod nohama jinak.','Který je starší?',
            'Ten na Nádražní. První prkna jsme přinesli z perónu. Zespodu je pořád vidět žlutá čára.','vlak');
        let seed=732;
        function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
        scenery.forEach((row,j)=>[...row].forEach((c,i)=>{
            if(c==='.')return;
            const lamp=c==='L',art=lamp?'lampa':+c;
            if(reserved.has(cell(i,j)))throw Error('Chyba parcely '+i+','+j);
            place(i,j,1,1,art,lamp?88:(art>=5?.7:.65)+rand()*.32).plot=4000+key(i,j);
        }));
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
    return {N,unit,project,distance,district,create,services,streets,river};
})();
