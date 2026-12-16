// Společný náhled zboží. Údaje z konkrétní nabídky mají přednost před katalogem.
window.PPNabidka = (() => {
    'use strict';
    const en=()=>window.PP_LANG==='en';
    const txt=(cs,english)=>en()?english:cs;
    const tr=val=>en() ? (window.ppT?.(val) || val) : val;
    const esc=val=>escapeHtml(String(val));
    const num=n=>String(Math.round(n*100)/100).replace('.',txt(',','.'));
    const sign=n=>(n>0?'+':'')+num(n);
    const attrs={
        str:['Síla','Strength'],per:['Vnímavost','Perception'],end:['Výdrž','Endurance'],
        agi:['Obratnost','Agility'],int:['Inteligence','Intelligence'],lck:['Štěstí','Luck'],
        cha:['Charisma','Charisma'],maxHp:['Maximum HP','Max HP'],carryWeight:['Nosnost','Capacity',' kg'],
        poisonDamage:['Poškození jedem','Poison damage'],regenPerTurn:['HP za kolo','HP per turn'],
        damageBonus:['Poškození','Damage','%'],lowHpDamage:['Poškození při nízkém HP','Low HP damage','%'],
        damageReduction:['Snížení zranění','Damage reduction','%'],healingBonus:['Léčení','Healing','%'],
        critChance:['Šance na kritický zásah','Critical chance','%'],critDamage:['Kritické poškození','Critical damage','%'],
        dodgeChance:['Úhyb','Dodge','%'],lifesteal:['Vysávání života','Life steal','%'],
        radResist:['Odolnost vůči radiaci','Radiation resistance','%'],potionDuration:['Trvání lektvarů','Potion duration','%'],
        lootBonus:['Kořist','Loot','%'],lootChance:['Šance na kořist','Loot chance','%'],
        animalDamage:['Poškození proti zvířatům','Damage vs animals','%'],animalCrit:['Kritický zásah proti zvířatům','Critical vs animals','%'],
        craftBonus:['Výroba','Crafting','%'],repairBonus:['Opravy','Repairs','%'],
        robotDamage:['Poškození proti robotům','Damage vs robots','%'],shopDiscount:['Sleva','Shop discount','%'],
        radHeal:['Léčení radiací','Radiation healing']
    };
    const label=key=>attrs[key]?.[en()?1:0] || key;
    function model(offer) {
        const base=ITEMS.find(i=>i.id===offer.id);
        const item={id:'',...base,...offer};
        // Výchozí stav nového kusu dopočti jen pro náhled. Opotřebení z tržnice ponech.
        _ensureGearDurability(item);
        return item;
    }
    function facts(item,includeSpecial=true) {
        const rows=[],errors=[];
        const row=(k,v,kind='')=>rows.push('<div class="pp-offer-line '+kind+'"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>');
        const limit=(key,required,current)=>{
            const ok=current>=required;
            row(key,current+' / '+required+(ok?' ✓':' ✕'),ok?'met':'low');
            if (!ok) errors.push(key+' '+required);
        };
        const level=itemReqLevel(item);
        if (level>1) limit(txt('Úroveň','Level'),level,state.char?.level || 1);
        if (item.classRequired) {
            const name=tr(getClassName(item.classRequired));
            const ok=state.char?.classId===item.classRequired;
            row(txt('Povolání','Class'),name+(ok?' ✓':' ✕'),ok?'met':'low');
            if (!ok) errors.push(name);
        }
        if (item.type==='weapon') {
            const requirements=meetsWeaponRequirement(item.id);
            for (const q of requirements.details) limit(label(q.attr),q.required,q.current);
            if (!requirements.met) row(txt('Postih za atributy','Attribute penalty'),'−30 % DMG','low');
        }
        const needs=rows.length;
        const key=item.damage?'damage':item.defense?'defense':null;
        let change='';
        if (key) {
            const equipped=state.equipped?.[item.type];
            const unit=key==='damage'?'DMG':'DEF';
            if (equipped && Number.isFinite(equipped[key]) && Number.isFinite(item[key])) {
                const diff=item[key]-equipped[key];
                change=diff ? sign(diff)+' '+unit : '';
                row(txt('Nasazeno','Equipped')+' · '+packName(equipped),equipped[key]+' → '+item[key]+' '+unit,
                    diff>0?'met':diff<0?'low':'');
            }
        }
        if (item.durability!=null) row(txt('Stav','Condition'),item.durability+(item.maxDurability?' / '+item.maxDurability:''),item.durability===0?'low':'');
        if (item.ammoType && item.type!=='ammo') row(txt('Munice','Ammo'),tr(getAmmoName(item.ammoType)));
        if (item.critChance) row(txt('Kritický zásah','Critical chance'),num(item.critChance*100)+' %');
        if (item.critBonus && !item.critChance) row(txt('Bonus ke kritickému zásahu','Critical bonus'),sign(item.critBonus)+' %');
        if (item.critMultiplier) row(txt('Kritické poškození','Critical damage'),'×'+num(item.critMultiplier));
        if (item.accuracy) row(txt('Přesnost','Accuracy'),num(item.accuracy*100)+' %');
        if (item.range==='long') row(txt('Dosah','Range'),txt('Dlouhý','Long'));
        else if (item.range && Number.isFinite(+item.range)) row(txt('Dosah','Range'),num(item.range)+' m');
        if (item.armorPen) row(txt('Průraz','Penetration'),num(item.armorPen));
        if (item.attackSpeed) row(txt('Rychlost útoku','Attack speed'),'×'+num(item.attackSpeed));
        if (item.burstCount) row(txt('Počet v dávce','Burst count'),item.burstCount);
        if (item.type==='power_armor') {
            row(txt('Obsadí','Occupies'),txt('Zbroj, helma a boty','Armor, helmet and boots'));
            if (item.stats?.damage) row(txt('Poškození','Damage'),sign(item.stats.damage)+' DMG');
            if (item.stats?.hp) row(txt('Maximum HP','Max HP'),sign(item.stats.hp)+' HP');
            if (item.carryBonus) row(txt('Nosnost','Capacity'),sign(item.carryBonus)+' kg');
            if (item.fuelConsumption) row(txt('Palivo za den','Fuel per day'),item.fuelConsumption);
            if (item.speedPenalty) row(txt('Rychlost bez paliva','Speed without fuel'),sign(-100*item.speedPenalty)+'%');
        }
        if (item.setId) {
            const set=CLASS_SETS[item.setId];
            if (set) row(txt('Sada','Set'),tr(set.name));
        }
        if (typeof item.bonus==='object' && item.bonus) {
            for (const [k,v] of Object.entries(item.bonus)) {
                if (!Object.hasOwn(attrs,k) || !v) continue;
                const unit=attrs[k][2] || '';
                row(label(k),v===true?txt('Ano','Yes'):sign(unit==='%'?v*100:v)+unit,'met');
            }
        }
        const effect=includeSpecial && item.special && (SPECIAL_TRUE_TEXT[item.special] || SPECIAL_EFFECT_DETAILS[item.special]?.name);
        const title=needs ? '<div class="pp-offer-title">'+txt('Požadavky · máš / potřebuješ','Requirements · current / required')+'</div>' : '';
        const warning=errors.length ? '<span class="low">'+txt('Vyžaduje','Requires')+' · '+esc(errors.join(', '))+'</span>' : '';
        if (needs && rows.length>needs) rows.splice(needs,0,'<div class="pp-offer-title">'+txt('Parametry','Stats')+'</div>');
        const html=title+rows.join('')+(effect?'<div class="pp-offer-note">'+esc(tr(effect))+'</div>':'');
        return {html,warning,change};
    }
    function preview(offer) {
        if (!offer) return '';
        const item=model(offer);
        const f=facts(item);
        const main=item.damage ? item.damage+' DMG' : item.defense ? item.defense+' DEF' :
            item.type==='ammo'&&item.ammoType ? tr(getAmmoName(item.ammoType)) : itemEffectLabel(item);
        const small=[main,itemMass(item,1)].filter(Boolean).join(' · ');
        const diff=f.change?'<span class="'+(f.change.startsWith('+')?'met':'low')+'">'+esc(f.change)+'</span>':'';
        const rarity=item.rarity && item.rarity!=='common' ? tr(getRarityName(item.rarity)) : '';
        return '<details class="pp-offer" data-noi18n onclick="event.stopPropagation()">'+
            '<summary><span class="pp-offer-summary">'+esc(small)+' '+diff+'</span>'+f.warning+
            '<span class="pp-offer-more">'+txt('Vlastnosti','Item details')+(rarity?' · '+esc(rarity):'')+'</span></summary>'+
            '<div class="pp-offer-body">'+f.html+
            (item.type==='consumable' ? itemProjection(item) : '')+
            '<div class="pp-offer-hint">'+esc(itemUseHint(item))+'</div></div></details>';
    }
    function detail(offer,count=1) {
        const item=model(offer);
        const f=facts(item);
        const rarity=item.rarity && item.rarity!=='common' ? '<div class="pp-offer-title">'+esc(tr(getRarityName(item.rarity)))+'</div>' : '';
        return itemGuide(item,false,count)+(f.html||rarity?'<div class="pp-offer pp-offer-body" data-noi18n>'+rarity+f.html+'</div>':'');
    }
    function attributes(offer) {
        const f=facts(model(offer),false);
        return f.html?'<div class="pp-offer pp-offer-body" data-noi18n>'+f.html+'</div>':'';
    }
    return {preview,detail,attributes};
})();
