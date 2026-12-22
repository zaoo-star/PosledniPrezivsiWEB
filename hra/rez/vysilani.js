window.PPVysilani=(()=>{
    'use strict';
    const S=PPSvet,T=S.T,esc=s=>escapeHtml(String(s)),text=s=>window.ppT?ppT(s):s;
    const loc=id=>text(WORLD_LOCATIONS.find(a=>a.id===id)?.name||id);
    const station=()=>T('Bunkr 7','Bunker 7');
    function news(){
        const c=PPKraj.caravan(),r=S.report(),ev=window._invasionEventCache,closed=areShopsClosed();
        const weather=T(getCurrentWeather().name,({sunny:'Sunny',cloudy:'Cloudy',rain:'Rain',storm:'Thunderstorm',fog:'Fog',radstorm:'Radiation storm'})[getCurrentWeather().id]||'Overcast');
        const lines=[T('Počasí • ','Weather • ')+weather+' · '+String(state.time.hours).padStart(2,'0')+':'+String(state.time.mins||0).padStart(2,'0'),
            T('Karavana • ','Caravan • ')+loc(c.id)+' → '+loc(c.next)+' · '+S.offer()];
        if(ev?.active)lines.push(T('Společná obrana • ','Community defence • ')+ev.progress+' % · '+T('Od 75 % levnější palivo a průjezd při povodni.','At 75% everyone gets cheaper fuel and a flood crossing.'));
        if(closed?.closed)lines.push(T('Obchody jsou zavřené.','Shops are closed.'));
        lines.push((r.done?T('Dobré zprávy','Good news'):r.title)+' • '+(r.done?r.end:r.lead));
        return lines;
    }
    let timer,voiceTimer,output,phrase,beat=0,mode='off';
    function stop(){
        clearInterval(timer);clearInterval(voiceTimer);mode='off';
        if(phrase){speechSynthesis.cancel();phrase=null;}
        if(output){output.disconnect();output=null;}
    }
    function inform(s){
        const el=document.querySelector('.sv-msg');
        if(el)el.textContent=s;
    }
    function speak(){
        if(!SoundSystem.enabled||document.hidden||!S.radio()){stop();return;}
        if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return inform(T('Hlas není dostupný. Zprávy jsou níže.','Voice unavailable. See the bulletin below.'));
        if(phrase)speechSynthesis.cancel();
        const v=phrase=new SpeechSynthesisUtterance(station()+'. '+news().join('. '));
        v.lang=T('cs-CZ','en-US');v.rate=.95;v.volume=.8;
        v.onend=v.onerror=e=>{
            if(phrase!==v)return;
            phrase=null;
            if(e.error)inform(T('Hlas není dostupný. Zprávy jsou níže.','Voice unavailable. See the bulletin below.'));
        };
        speechSynthesis.speak(v);
    }
    // Osm taktů. Tiché basy, zvonivé tóny s různě dlouhým dozvukem.
    function bar(ctx){
        if(!SoundSystem.enabled||document.hidden||!S.radio()){stop();return;}
        const n=beat++%8,base=[38,34,41,36,38,34,33,36][n],bus=output;
        function note(key,delay,duration,vol){
            const o=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+delay;
            o.type=key<48?'sine':'triangle';o.frequency.value=440*2**((key-69)/12);
            const g=v.gain;g.setValueAtTime(0,t);g.linearRampToValueAtTime(vol*(phrase?.3:1),t+.075);
            g.exponentialRampToValueAtTime(.0001,t+duration);
            o.connect(v).connect(bus);o.start(t);o.stop(t+duration+.01);
        }
        note(base,0,4,.065);note(base+7,.13,3.8,.025);
        const melody=[[62,69,65],[65,62],[60,65,69],[67,64],[62,69,72],[70,65,62],[64,69],[67,60]][n];
        melody.forEach((v,i)=>note(v,.31+i*.81,2.1,.022));
    }
    async function tune(next){
        stop();
        if(next==='off'||!S.radio())return open();
        if(!SoundSystem.enabled)return open(T('Nejdřív zapni zvuk v nastavení.','Enable sound in settings first.'));
        try{
            const ctx=getAudioContext();mode=next;
            output=ctx.createGain();output.connect(ctx.destination);
            const bus=output;
            if(ctx.state==='suspended')await ctx.resume();
            if(mode!==next||bus!==output)return;
            open();
            bar(ctx);timer=setInterval(()=>bar(ctx),3240);
            if(next==='live'){speak();voiceTimer=setInterval(speak,180000);}
        }catch{stop();open(T('Přehrávání není dostupné.','Playback unavailable.'));}
    }
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden){
            stop();
            for(const b of document.querySelectorAll('[data-station]'))b.classList.toggle('sv-active',b.dataset.station==='off');
            const dial=document.querySelector('.sv-dial .sv-channel');
            if(dial)dial.textContent='77.0 MHz · '+T('PŘIJÍMAČ','RECEIVER');
        }
    });
    window.addEventListener('pagehide',stop);
    function entry(){
        if(!S.radio()&&mode==='off'&&!S.report().active)return '';
        return '<button data-noi18n class="btn sv-link" onclick="PPVysilani.open()"><img src="img/items/radio.webp" alt="">'+station()+' · '+(mode!=='off'?T('Vysíláme','On air'):S.report().title)+'</button>';
    }
    function open(message=''){
        const r=S.report(),heard=S.radio(),lines=news(),ev=window._invasionEventCache;
        const btn=(id,label,active=false)=>'<button data-station="'+id+'" class="'+(active?'sv-active':'')+'">'+label+'</button>';
        const details=r.done?T('Pomoc dorazila. Karavana ti dnes nabídne lepší cenu.','Help arrived. You get a better caravan price today.'):
            r.active?T('Vstup do průzkumu. U vchodu najdi zlatý křížek a oslov spojku. Zbývá ','Explore the location. Look for the gold cross near the entrance and talk to the courier. Time left ')+
                Math.max(1,Math.ceil(((r.day+2)*24+5)-Date.now()/PPKraj.hour))+' h':
            T('Výzva se mění denně. Po přijetí platí do konce dalšího cyklu.','New call daily. Once accepted it remains open until the end of the next cycle.')+
            (r.index===0?T(' Jeden most se dočasně uzavře.',' One bridge will close temporarily.'):
            [1,2].includes(r.index)?T(' Palivo může zdražit na 5 šrotů.',' Fuel can rise to 5 scrap.'):'');
        showModal(station(),'<section data-noi18n class="sv-box"><div class="sv-dial"><img src="img/items/radio.webp" alt=""><div><small class="sv-channel">77.0 MHz · '+(mode==='off'?T('PŘIJÍMAČ','RECEIVER'):T('VYSÍLÁME','ON AIR'))+'</small><h3>'+esc(r.title)+'</h3></div></div>'+
            '<div class="sv-list">'+(heard?[btn('live',T('Hlas a hudba','Voice & music'),mode==='live'),btn('music',T('Hudba','Music'),mode==='music')].join(''):'')+btn('off',T('Vypnout','Off'),mode==='off')+'</div>'+
            '<div class="sv-msg" role="status">'+esc(message||(!heard?T('Pro příjem si opatři rádio nebo dojdi k vysílači.','Get a radio or go to the radio tower for reception.'):''))
            +'</div><article><small>'+esc(loc(r.loc))+'</small><p>'+esc(r.done?r.end:r.lead)+'</p><p>'+details+'</p>'+
            (r.active?btn('map',T('Ukázat cíl','Show destination')):heard&&!r.done?btn('accept',T('Přijmout volání','Answer call')):'')+'</article>'+
            lines.slice(0,-1).map(l=>'<p>'+esc(l)+'</p>').join('')+
            (ev?.active?btn('defence',T('Společná obrana','Community defence')):'')+
            (window.PP_LANG==='en'?'':btn('archive','Původní relace Bunkru 7'))+
            btn('back',T('Zavřít','Close'))+'</section>');
        for(const b of document.querySelectorAll('.sv-box [data-station]'))b.onclick=()=>{
            if(!b.isConnected)return;
            switch(b.dataset.station){
                case 'accept':return open(S.accept(r.day)?'':T('Nelze přijmout během cesty nebo akce.','Unavailable while travelling or busy.'));
                case 'archive':return showBroadcast(false,true);
                case 'back':return closeModal();
                case 'map':closeModal();return PPCesta.preview(r.loc);
                case 'defence':return showInvasionModal();
                default:return tune(b.dataset.station);
            }
        };
    }
    return {entry,open,stop,news,playing:()=>mode!=='off'};
})();
