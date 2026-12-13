// Ověření vazeb herních dat a dekódování obrázků po malých dávkách.
async () => {
  const keys=new Set(), errors=[], review=[], ids=new Set();
  const add=key=>{ if (key) keys.add(key); else errors.push('Prázdný klíč obrázku'); };
  const expected=(key,want,source)=>{
    if (key!==want) errors.push(source+' → '+key+' místo '+want);
    add(want);
  };
  const artwork=(id,boss=false)=>_cv2SpriteKey({team:'enemy',enemyId:id,isBoss:true,dungeonGuardian:boss});
  const enemyIds=new Set(ENEMIES.map(e=>e.id));
  const graph=new Map();
  for (const l of WORLD_LOCATIONS) {
    if (!l.id || ids.has(l.id)) errors.push('Chybí nebo se opakuje ID místa '+l.id);
    ids.add(l.id); graph.set(l.id,[]);
    add(cv2SceneFor(l));
    for (const id of l.enemies||[]) if (!enemyIds.has(id)) review.push('Neznámý nepřítel '+id+' v lokaci '+l.id);
  }
  for(const p of WORLD_PATHS) {
    if (!ids.has(p.from)||!ids.has(p.to)||p.from===p.to||!Number.isFinite(p.time)||p.time<=0) {
      errors.push('Chybná cesta '+p.from+' → '+p.to); continue;
    }
    graph.get(p.from).push(p.to); graph.get(p.to).push(p.from);
  }
  const seen=new Set(['shelter']);
  for (const id of seen) for (const other of graph.get(id)||[]) seen.add(other);
  for (const id of ids) if (!seen.has(id)) review.push('Bez běžné cesty z úkrytu · '+id);
  for(const e of ENEMIES) for(const id of [e.id,e.id+'_ranged',e.id+'_2'])
    expected(artwork(id),'enemy_'+e.id,id);
  for(const k of Object.keys(DUNGEON_BOSSES)) for(const id of [k,'mini_'+k,'comp_'+k+'_0','comp_'+k+'_1'])
    expected(artwork(id,true),'boss_'+k,id);
  for(const w of WORLD_BOSSES) {
    expected(artwork(w.id),'boss_'+w.id,w.id);
    add(_cv2Scene({units:[{enemyId:w.id,isWorldBoss:true}]}));
  }
  for(let i=1;i<=110;i++){
    for(let r of ['','r']) for(let n=0;n<5;n++){
      const id='abyss_boss_'+i+'_'+r+n;
      expected(artwork(id),'boss_abyss'+(Math.min(9,Math.max(0,Math.floor((i-1)/10)-n))+1),id);
    }
    add(abyssView(i));
  }
  for(const k of Object.keys(DUNGEON_FLOORS)) expected(cv2SceneFor({id:k}),'dng_'+k,k);
  for(let i=1;i<=50;i++) add(dungeonView('clan_dungeon_test',i));
  for (const id of CV2_COMP_ART) { add('boj_'+id); add('cesta_'+id); }
  for (const k of ['open_cache','sealed_cache','dng_rest','figurka0','figurka1','figurka2']) add(k);
  const items = new Set(ITEMS.map(i=>i.id));
  const missing = new Set();
  for(const [d,def] of Object.entries(DUNGEON_FLOORS))
    for (const f of def.floors) for (const loot of f.loot||[])
      if (typeof loot==='string' && !items.has(loot)) {
        const reward = typeof getDungeonRewardItem==='function' && getDungeonRewardItem(loot);
        if (!reward?.id || !reward.name || !reward.type) missing.add(d+' · '+loot);
      }
  for(const m of missing) review.push('Kořist mimo běžný katalog · '+m);
  const names=[...keys];
  let decoded=0;
  for(let i=0;i<names.length;i+=6) await Promise.all(names.slice(i,i+6).map(async k=>{
    const im=new Image();
    im.src=CV2_ART+k+'.webp';
    try { await im.decode(); if (!im.naturalWidth||!im.naturalHeight) throw Error(); decoded++; }
    catch { errors.push('Nečitelný obrázek '+k); }
  }));
  const counts={lokace:ids.size,cesty:WORLD_PATHS.length,nepratele:ENEMIES.length,
    bossovePodzemi:Object.keys(DUNGEON_BOSSES).length,svetoviBossove:WORLD_BOSSES.length,
    spolecnici:CV2_COMP_ART.size,obrazky:keys.size,dekodovano:decoded};
  for (const [k,v] of Object.entries(counts)) if (!v) errors.push('Prázdná sada '+k);
  return {counts,errors,review};
}
