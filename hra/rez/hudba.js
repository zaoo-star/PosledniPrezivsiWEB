// Vlastní hudba na pozadí. Skladby počítá tools/hudba/hudba.py. Stahuje se jen ta, která má právě hrát.
window.PPHudba=(()=>{
    'use strict';
    const V='1',EDGE=1.5,RATE=24000; // soubor má na obou koncích přesah, opakuje se jen vnitřek
    const tracks={pustina:160,mesto:48*4*60/70,podzemi:152,boj:56*4*60/104};
    const levels=[0,.16,.32,.55],names=[['Vypnuto','Off'],['Potichu','Low'],['Středně','Medium'],['Nahlas','High']];
    const under=/cellar|mine|bunker|vault|cave|tunnel|lake_under|underground|metro|crypt|empty_(?:19|45|46)$/;
    let level=2,now=null,want='',since=0,loading='',failed={},buffers=new Map();
    const pos={};
    try{const v=localStorage.getItem('pp_music');if(v!==null&&levels[+v]!==undefined)level=+v;}catch{}
    const small=()=>(navigator.deviceMemory||4)<=2||_ecoOn();
    function scene(){
        if(typeof state==='undefined'||!state.char?.name)return 'pustina';
        if(window.combatState||state.activeCombat)return 'boj';
        const place=state.world?.currentLocation||'',hour=state.time?.hours??12;
        if(document.getElementById('ppCity'))return 'mesto';
        if(window._explore3D||state.dungeon?.active)return state.dungeon?.active||under.test(place)||hour>=22||hour<5?'podzemi':'pustina';
        return place==='shelter'||place==='bucovice'?'mesto':'pustina';
    }
    const volume=()=>levels[level]*(window.PPVysilani?.playing?.()?0:1);
    function position(n){return (n.start+(n.ctx.currentTime-n.at))%tracks[n.name];}
    function fade(n,to,time){
        const g=n.gain.gain,t=n.ctx.currentTime;
        g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(to,t+time);
    }
    function drop(time=0){
        if(!now)return;
        const n=now;now=null;
        try{
            pos[n.name]=position(n);
            if(n.ctx.state==='closed')return;
            if(time){fade(n,0,time);n.source.stop(n.ctx.currentTime+time+.05);}
            else n.source.stop();
        }catch{}
        n.source.onended=()=>n.gain.disconnect();
    }
    async function load(name){
        if(buffers.has(name))return buffers.get(name);
        const r=await fetch('zvuk/'+name+'.mp3?v='+V);
        if(!r.ok)throw Error('hudba '+r.status);
        const data=await r.arrayBuffer(),Off=window.OfflineAudioContext||window.webkitOfflineAudioContext;
        const buffer=await new Promise((ok,no)=>{const p=new Off(small()?1:2,1,RATE).decodeAudioData(data,ok,no);p?.then?.(ok,no);});
        // V paměti zůstane hrající skladba a nejvýš jedna předchozí.
        for(const k of buffers.keys())if(small()||buffers.size>1){if(k!==now?.name)buffers.delete(k);}
        buffers.set(name,buffer);return buffer;
    }
    async function begin(name){
        if(loading||failed[name]>Date.now())return;
        loading=name;
        try{
            const buffer=await load(name);
            if(!level||!SoundSystem.enabled||document.hidden||want!==name)return;
            const ctx=getAudioContext();
            if(ctx.state==='suspended')await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,800))]);
            if(ctx.state!=='running'||want!==name)return;
            const quick=name==='boj',source=ctx.createBufferSource(),gain=ctx.createGain(),start=quick?0:pos[name]||0;
            source.buffer=buffer;source.loop=true;source.loopStart=EDGE;source.loopEnd=EDGE+tracks[name];
            gain.gain.value=0;source.connect(gain).connect(ctx.destination);source.start(0,EDGE+start);
            drop(quick?.9:3.5);
            now={name,ctx,source,gain,at:ctx.currentTime,start,vol:-1};
            now.vol=volume();fade(now,now.vol,quick?.6:3.5);
        }catch{failed[name]=Date.now()+60000;}
        finally{loading='';}
    }
    function tick(){
        if(now&&(now.ctx!==SoundSystem.context||now.ctx.state==='closed'))now=null;
        if(!level||document.hidden||!SoundSystem.enabled){drop(.4);return;}
        if(!navigator.userActivation?.hasBeenActive)return;
        const s=scene(),t=Date.now();
        if(s!==want){
            // Boj nastoupí hned, ostatní změny počkají, ať hudba neposkakuje.
            if(!since)since=t;
            if(want&&s!=='boj'&&t-since<2600)return;
            want=s;
        }
        since=0;
        if(now){
            pos[now.name]=position(now);
            const v=volume();if(v!==now.vol){now.vol=v;fade(now,v,1.2);}
        }
        if(now?.name!==want)begin(want);
    }
    function cycle(){
        level=(level+1)%levels.length;
        try{localStorage.setItem('pp_music',level);}catch{}
        const b=document.querySelector('#hudGrid [data-option="music"]');
        if(b){b.setAttribute('aria-pressed',!!level);b.querySelector('b').textContent=label();}
        if(level&&!SoundSystem.enabled)notifyInfo(window.PP_LANG==='en'?'Music':'Hudba',window.PP_LANG==='en'?'Turn the sound on to hear it.':'Uslyšíš ji, až zapneš zvuk.');
        tick();
    }
    const label=()=>names[level][window.PP_LANG==='en'?1:0];
    document.addEventListener('visibilitychange',()=>{if(document.hidden)drop();});
    setInterval(tick,700);
    return {cycle,label,scene,get on(){return level>0;},get state(){return {level,want,playing:now?.name||'',loading,at:now?position(now):0,volume:now?.gain.gain.value,cached:[...buffers.keys()],channels:buffers.get(now?.name)?.numberOfChannels};}};
})();
