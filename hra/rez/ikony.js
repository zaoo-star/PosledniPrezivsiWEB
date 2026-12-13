// Piktogramy jsou jen prezentační. Vstupy, chat a data hráčů zůstávají beze změny.
window.PPArt=(()=>{
'use strict';
// Malé značky mapy jsou balené v jediné textuře (16 × 11, buňky 56 px).
// Pořadí lokací v poli hry se může měnit. Identifikátor určuje pozici v textuře.
const mapArt={
 shelter:0,water_well:1,forest_edge:2,old_farm:3,trader_camp:4,small_pond:5,
 berry_bushes:6,old_shed:7,campsite:8,old_cellar:9,dense_forest:2,hunters_cabin:10,
 old_sawmill:11,mountain_pass:12,abandoned_mine:13,ruined_village:14,old_church:15,cemetery:16,
 swamp:17,highway:18,gas_station:19,motel:20,junkyard:21,radio_tower:22,
 workshop:23,warehouse:24,frozen_lake:25,military_outpost:26,research_camp:27,toxic_lake:28,
 raider_camp:29,slave_camp:30,factory:31,power_plant:32,chemical_plant:33,ruined_city:34,
 hospital:35,police_station:36,shopping_mall:37,military_base:38,nuclear_plant:39,underground_bunker:40,
 crater:41,wasteland_depths:42,mutant_nest:43,abandoned_house:44,research_facility:45,trading_post:46,
 secret_lab:47,old_bunker:48,wandering_merchant:49,hermit_hut:50,safehouse:51,crossroads:52,
 empty_field:53,broken_bridge:54,dried_riverbed:41,watchtower:55,roadside_camp:56,old_bridge:54,
 ruins_north:57,ruins_south:58,empty_01:41,empty_02:59,empty_03:34,empty_04:41,
 empty_05:11,empty_06:12,bucovice:60,quarry_01:61,empty_09:2,empty_10:59,
 empty_11:62,empty_12:21,empty_13:63,empty_14:64,empty_15:8,empty_16:63,
 empty_17:65,empty_18:66,empty_19:67,empty_20:34,empty_21:68,empty_22:69,
 empty_23:70,empty_24:71,empty_25:1,empty_26:72,empty_27:73,empty_28:7,
 empty_29:74,empty_30:75,empty_31:8,empty_32:42,empty_33:76,empty_34:71,
 empty_35:19,empty_36:16,empty_37:77,empty_38:78,empty_39:42,empty_40:54,
 empty_41:28,empty_42:14,empty_43:24,empty_44:79,empty_45:80,bazaar:81,
 bunker:51,mutant_village:82,toxic_zone:76,checkpoint:63,ancient_vault:83,empty_46:84,
 empty_47:85,empty_48:71,empty_49:48,empty_50:34,mushroom_grove:86,old_orchard:6,
 fishing_pier:87,hunters_blind:88,herb_garden:59,windmill_ruins:89,ranger_station:79,beaver_dam:11,
 cliff_overlook:12,abandoned_camp:62,logging_camp:90,waterfall:66,bear_cave:91,moonshine_shack:92,
 flooded_quarry:93,train_yard:69,greenhouse:94,radio_bunker:95,vineyard:96,old_mill:31,
 swamp_cabin:97,sunken_boat:98,radar_station:99,ice_cave:100,mountain_refuge:25,collapsed_tunnel:101,
 weather_station:102,toxic_marsh:103,pirate_cove:42,sunken_village:93,mutant_breeding:104,acid_lake:75,
 oil_refinery:105,prison:106,scrapyard_boss:107,toxic_dump:28,office_tower:108,sports_arena:109,
 university:110,subway_hub:111,ground_zero:78,military_airfield:112,biolab:113,ai_complex:114,
 ghost_city:115,underground_lake:66,cult_temple:116,titan_graveyard:117,quantum_lab:118,fusion_reactor:119,
 trout_stream:120,overgrown_yard:121,pigeon_loft:122,sand_quarry:12,dog_kennel:123,dam_reservoir:84,
 reed_marsh:59,barracks:124,car_dealership:34,vegetable_farm:3,stone_quarry:61,motorbike_club:125,
 power_substation:126,mountain_village:44,water_mill_old:72,botanical_ruin:59,ammo_depot:127,fishing_camp:87,
 river_crossing:66,forest_clearing:2,metal_workshop:128,mountain_spring:129,spa_ruins:130,cave_stalactite:131,
 highway_rest:62,barn_ruins:3,toxic_mine:67,arctic_base:132,flooded_cathedral:15,secret_factory:133,
 industrial_mine:13,nuclear_tower:28,contaminated_harbor:98,fortress:134,radioactive_dump:76,cyber_lab:135,
 pirate_warehouse:136,volcano_edge:137,crashed_satellite:138,plague_city:139,titan_forge:140,animal_shelter:141,
 ruined_library:142,old_brewery:143,observatory:144,gambling_den:145,fighter_arena:146,tailor_shop:147,
 antique_shop:57,ruined_spa:148,radio_shack:149,cl_crossroads_fort:52,cl_north_mine:13,cl_east_pass:12,
 cl_salt_flats:41,cl_river_delta:66,cl_rock_formation:61,cl_western_mine:150,cl_fuel_depot:151,cl_dead_city_north:34,
 cl_south_highland:12,cl_swamp_island:66,cl_canyon_base:41,cl_east_depot:69,cl_south_tower:55,cl_copper_hill:152,
 cl_hidden_valley:59,cl_storm_ridge:32,cl_lakeshore:66,cl_jungle_outpost:2,cl_east_watchtower:79,cl_frozen_ridge:25,
 cl_oil_spring:153,cl_reef_ruins:98,cl_coral_mine:154,cl_iron_mesa:155,cl_tide_platform:156,cl_desolate_peak:42,
 cl_northern_fortress:134,cl_deep_mine_south:157,cl_southern_tower:55,cl_nordic_mine:67,cl_tropical_mine:137,cl_volcanic_lair:158,
 cl_eastern_fortress:159,cl_coastal_battery:98,cl_tundra_post:25,cl_jungle_fortress:160,cl_northern_void:161,cl_cliffside_hold:61,
 cl_sunken_fortress:51,cl_mountain_mine:162,cl_omega_point:32,cl_southern_pole:52,cl_far_west_mine:13,cl_arctic_citadel:132,
 cl_abyss_north:161,cl_abyss_south:163,cl_deep_north_mine:164,cl_deep_south:137,cl_void_station:102,cl_eastern_paradise:2,
 cl_far_east_mine:165,cl_northwest_citadel:166
};
function place(loc){
 const slot=mapArt[loc.id];
 if(!Number.isInteger(slot)||typeof loc.icon!=='string'||!/^\p{Extended_Pictographic}/u.test(loc.icon))return loc.icon;
 const x=slot%16*100/15,y=Math.floor(slot/16)*10;
 return '<pp-mark class="pp-place" style="--mx:'+x+'%;--my:'+y+'%"><pp-label>'+escapeHtml(loc.icon)+'</pp-label></pp-mark>';
}
function banner(title){
 for(const [k,re] of Object.entries({med:/Zdravotní stav|Léčitel|Ošetřovna|Lékárna|🏥/,trade:/Obchod|Tržiště|Karavana|Nakoupit|🏪|Nákup/,quest:/Přehled úkolů|Deník|Úkoly|Zakázky/,rank:/Žebříček|Síň slávy/i,party:/Společníci|Družina|Nábor/,forge:/Výroba|Dílna|Kovárna/}))
  if(re.test(title))return 'sv-banner sv-'+k;
 return '';
}

const keys=Array.from("☢🌐🔄🔇🐞🔧🆕💀🎨💥🔋⚡🏚⚔🧭🌄🃏↗🔒⚫🔊⬆🧹📝👁✅🔑🔓📧❌👑⏳📦🎒💰⭐📜💾⚠ℹ🔗↔🎯🧪🐕❤🍖💧🗺🐪🌅❗🎁🚨⏰🕵💸🛠📱👤🗑👍👨👩🔨🪓🛡🏋🏹🗡⚕⚗🔪🔍💣🔫🏜🦎🔮🩸🪖🦺🔥👹🏅🏰⛑🌑🎭🧥🥷🥼🔦☠😷💉💎🥽🦌🎩⚙👷🧨🚀💵🧕💚🧙💪🧠🍀🧬🪬🤯🎰🍒🍋🪵🪨🧵🌿➰🔩⛽🟤💛🥩🐟💊🤖🦊⬜🟡🟢🎲🎓🧤💍🐾✨✔✖🚶📍⚪🏠🖼🥫🫘🧃☕🍺🥃🍷🥓🍵🩹🦴🧴🍲💨⚾🪚🔶🛏🔭🌲🗿🫐🍫💠📕📗📘📙📓⛏📻🍳🏏🔱🔵🔴☄🌩❄🧛🥊🥾👟🩴🦶🦘🦿🧢🦾🏃🏥🔬🌙🎽👢🦵⛓🥋👕🎮🦖💜🏺💡🟠🟣🪙☀🌋☣🏛🌱🚰🌾🧱🗼🏪⚒⛪🌀📡🗽🏭🪣🏗💹📚📖❓😄😒🤘😰💗💢⛺🚪🛤😊🙂😐😟😢😡🤩😍🥺💤👥🍼🎉🛒🦠🦝👶⚖🐺🏍🦷🦅🦇🐀🎖💂🧫👮🐻🥶🛢👻🧟🚇🛩😈🕷🛰👴♀🦹👵🤪🧓👦📨♨🧘😤🧩📁👧🧸👂💼🐈🐍🐸🐊👾🪱🐉🔰👿🐲🦟🕸📿♻🌍🏯📅🏆💫🌟⛈🏘📈☮🤝👊🕳🏕🆘👋🤕😔😠☁🌧🌫🤧🤒🤮😱😩🦀🙏👃🐭🐆🦁💕😻⬛🖤🗣🗨🎴🌌🧗🌪⏱📢📣🌵🌳🪴🫂🏦🕊🏷🧐🪤✊🦸🤜💞♾🗝🍜💖🐠🐡🎣🐰🐗🌆🪪📋🦲🧑🧔🎤⚰📊👣💻🤢🚿😵🛖⛰🪦🛣🏨🚗🧊🚔🔀🌉🏖🚧🅿🚏⭕🚛🍄🍎🏡🦫🏔💦🏊🚂🍇🚤🌡🏴🥚🏢🏟🚉✈🌊🕯⚛🥕🌺🛁⚓🏝🟫🌴🪸🗳⏸⛲📉🛍🚫🚷⛔🤐🧳🔐🔸🎧🪄💬↩💔▶🪟📥🪢🩺🎫💱🔹🟥🐛🖥🕐🔔✝◀🍽📭🎚✋💭✏👆🧺📌🔎📷👓🥈🤫📤📟🥴🐌⏩⚧🔤🧍⏭🏁🥇🥉💋👀➡⬅⬇↘↖↙🐢🤷🌶🎵🗄🧰🗃⏪❔🪜🌤🍞♥💝👔💌📒✉☯😞😂😏📏😴✂➕🔌🔷🦍🏳🎡🔢🚽♠🤵♣✌👫⏫♦🎱🤔😇🫳🔆🛑🎊👈👉🆓🏬⛩🪷🪡🧯🦂🐜🦗🪲🤸🐶🐱🐦🗂🚩👡🧿🥜💳🦦🌸🫣🙈🫨🪼🦑🪽🫎😀🐴🐎🦉🐓🐐🔁😓♂🏙📲🔕🔖📩🔃⌨🎟☑📬🎬📯📸🆔👎💙🥖🍕😅🥤🕛🚓🔟🍴📐🌦🚸🤥🛌🏫📄🌚👳💅♟🤿🗓⏹🎛😫🌹🕑🕓📺👇🕒🎙📰"),glyph=new Map(keys.map((key,i)=>[key,i]));
const art={'🆕':'bonus','❌':'cancel','✅':'ok','🗑':'bin','🔄':'refresh','⏰':'clock','📋':'tasks','📕':'diary','🔓':'unlock','💰':'pouch','🎁':'bonus','⚙':'cog','🔑':'key','🔦':'light','🧮':'counter','🚨':'alert','📍':'pin','🗝':'key','📒':'diary','📟':'counter','🔃':'refresh','📊':'counter'};
// Stejný obrázek pro názvy, řádky surovin i malé ukazatele. Barvy stavů a šipky necháváme čitelné.
const resources={
 '🪵':'wood','🪨':'stone','🥩':'raw_meat','🧵':'cloth','🪢':'rope','🍖':'food','🔩':'scrap','⛽':'fuel',
 '🥫':'food','💉':'stimpack','🩹':'bandage','🥾':'combat_boots','🪖':'ballistic_helmet','🥽':'gas_mask','⛑':'helmet_basic','🥊':'combat_gloves',
 '💧':'water','🌿':'herbs','🌾':'herbs','🐟':'fish','🫐':'berries','💎':'gems','🦊':'fur','🦎':'leather',
 '🔋':'fusion_cell','🤖':'ai_chip','💊':'painkillers','⚕':'medkit','🩺':'medkit','🦶':'running_shoes','👕':'worn_jacket','✊':'combat_gloves','🥼':'medic_vest',
 '☕':'coffee','🧤':'work_gloves','🧥':'worn_jacket','🔭':'binoculars',
 '📄':'documents','🧾':'documents','📝':'documents','🔮':'crystal','🧳':'backpack','🪓':'axe_craft',
 '🛢':'fuel','🔌':'electronics','🍫':'chocolate','🛠':'repair_kit'
};
const tiles={
 '🏚':'village','🎯':'eye-target','☠':'skull-crossed-bones','🧑':'three-friends','👤':'three-friends',
 '🗼':'tower','💤':'bed','⚰':'skull-crossed-bones','🧱':'crane','🚶':'run','👹':'invasion','🎭':'gas-mask','⚧':'three-friends','🏬':'market','👾':'invasion','💂':'checked-shield','♥':'heart-beats','🎟':'poker-hand','🔎':'magnifying-glass','🌐':'compass',
 '☮':'handshake','🗣':'chat-bubble','💭':'chat-bubble','🔗':'cycle','💞':'heart-beats','⛺':'campfire',
 '🏕':'campfire','🏡':'village','🔨':'anvil-impact','🔰':'checked-shield','🗡':'crossed-swords',
 '🗂':'board','❔':'help','👣':'run','👋':'handshake','🎚':'gears','⭐':'medal','🥇':'medal','🥈':'medal','🥉':'medal',
 '🕐':'hourglass','💚':'heart-beats','👥':'three-friends','📚':'open-book','📘':'open-book',
 '🔐':'padlock','🧟':'invasion','♻':'cycle','🛍':'shopping-cart','⚖':'scales','🏦':'two-coins'
};
const scenes={'❄':'img/vypravy/snih.webp',
 '🏭':'img/vypravy/tovarna.webp','🌊':'img/vypravy/voda.webp','🌋':'img/vypravy/sopka.webp','🌳':'img/vypravy/les.webp',
 '🌲':'img/vypravy/les.webp','🏔':'img/vypravy/lom.webp','🛤':'img/vypravy/nadrazi.webp','🚂':'img/vypravy/nadrazi.webp',
 '🏜':'img/vypravy/pustina.webp','🎨':'img/items/family_photo.webp?v=1',
 '🌱':'rez/osada/garden.webp','💡':'rez/ui/light.webp','📏':'img/tlacitka/scales.webp?v=1','💹':'rez/ui/counter.webp','📈':'rez/ui/counter.webp','🌀':'rez/osada/windmill_power.webp','💨':'img/tlacitka/run.webp?v=1','📉':'rez/ui/counter.webp','👑':'img/items/queen_crown.webp?v=1',
 '📌':'rez/ui/pin.webp','💼':'img/tlacitka/backpack.webp?v=1','📅':'rez/ui/diary.webp','📷':'img/items/family_photo.webp?v=1','💻':'img/items/ai_module.webp?v=1','🛰':'img/tlacitka/radar-dish.webp?v=1',
 '🎓':'rez/osada/university.webp','🐕':'img/vypravy/boj_dog.webp','🐺':'img/vypravy/boj_wolf.webp','🐈':'img/vypravy/boj_cat.webp','🐾':'img/items/dog_collar.webp?v=1',
 '✏':'rez/ui/tasks.webp','⏱':'rez/ui/clock.webp','ℹ':'img/tlacitka/help.webp?v=1','🌟':'img/tlacitka/medal.webp?v=1'};
function artUrl(ch){
 if(art[ch])return 'rez/ui/'+art[ch]+'.webp';
 if(resources[ch])return 'img/items/'+resources[ch]+'.webp?v=1';
 if(tiles[ch])return 'img/tlacitka/'+tiles[ch]+'.webp?v=1';
 if(scenes[ch])return scenes[ch];
 const tile=typeof PA_EMOJI_ICONS==='object'&&PA_EMOJI_ICONS[ch];
 return tile?_paIconSrc(tile):'';
}
const expression=/\p{Extended_Pictographic}[\ufe0e\ufe0f]?[\u{1f3fb}-\u{1f3ff}]?(?:\u200d\p{Extended_Pictographic}[\ufe0e\ufe0f]?)*/gu;
const ignore='script,style,noscript,svg,canvas,textarea,input,option,select,template,[contenteditable],pp-mark,pp-label,[id*="chat" i],[class*="chat-message" i],[id*="poker" i],.pa-no-icons,[translate=no],pre,code';
const target='#main,#guideBar,#modalContent,#statusBars,#nav,header,button,.btn,#notificationContainer,.toast,#startScreen,#gameHeader';
const atlas=new Image();
atlas.src='rez/ui/atlas.webp';
let ready=false;
atlas.onload=()=>{ready=true;if(document.getElementById('cv2c'))window.requestAnimationFrame(()=>{if(typeof _cv2Kick==='function')_cv2Kick()});if(document.getElementById('ve2c')&&typeof ve2Kick==='function')ve2Kick()};
function paint(g,text,x,y,size){
 if(!ready||typeof text!=='string')return false;
 const ids=(text.match(expression)||[]).map(t=>glyph.get(Array.from(t)[0]));
 if(!ids.length||ids.some(i=>i==null))return false;
 ids.forEach((v,j)=>g.drawImage(atlas,v%26*48,Math.floor(v/26)*48,48,48,x+(j-ids.length/2)*size,y-size/2,size,size));
 return true;
}
function icon(token,compact){
 const ch=Array.from(token)[0],n=glyph.get(ch);
 if(n==null&&(compact||!artUrl(ch)))return document.createTextNode(token);
 const m=document.createElement('pp-mark'),label=document.createElement('pp-label');
 label.textContent=token;m.append(label);
 const url=compact?'':artUrl(ch);
 if(url){m.className='pp-art';m.style.setProperty('--art','url("'+new URL(url,document.baseURI).href+'")')}
 else{m.className='pp-glyph';m.style.setProperty('--sx',(n%26*4)+'%');m.style.setProperty('--sy',(Math.floor(n/26)*100/24)+'%')}
 return m;
}
// Změna pouze vzhledu. Text, obsluha a dostupnost akce zůstávají původní.
const akcni=[
 ['close',/^(zavřít|zavřít okno|zavři|hotovo|close|dismiss|done|skrýt|sbalit|ukončit prohlídku)( |$)/],
 ['back',/^(zpět|zpátky|návrat|vrátit se|předchozí|odejít|opustit|back|return|leave|previous)( |$)/],
 ['cancel',/^(zrušit|odmítnout|ne|storno|cancel|no|decline)( |$)/],
 ['danger',/^(zbourat|demolish|smazat|odebrat|odstranit|zahodit|vyhodit|zničit|propustit|resetovat|delete|remove|discard|destroy|reset)( |$)/],
 ['buy',/^(koupit|nakoupit|zakoupit|vykoupit|dokoupit|buy|purchase|nákup)( |$)/],
 ['sell',/^(prodat|prodávat|rozprodat|prodej|sell)( |$)/],
 ['ok',/^(zaregistrovat|přihlásit se|povolit|potvrdit|ano|ok|přijmout|vyzvednout|uložit|vybrat|sebrat|nasadit|vybavit|pokračovat|aktivovat|claim|confirm|accept|save|yes|continue|equip)( |$)/],
 ['action',/^(obnovit stránku|poslat|připojit|vyléčit|použít|vyrobit|postavit|najmout|vylepšit|odeslat|opravit|léčit|otevřít|spustit|smlouvat|rozebrat|přidat|změnit|přesunout|vybrat vše|sundat|vybrat|zaplatit|use|craft|send|open|upgrade|build|repair)( |$)/]
];
const buttons='button,.btn,[role="button"]';
function styleActions(root){
 const list=Array.from(root.querySelectorAll(buttons));
 const parent=root.closest?.(buttons);if(parent)list.push(parent);
 for(const b of list){
  if(b.matches('.pa-tilebtn,.nav-btn,.cr2-cat,.cr2-sec,.inv2-slot,.wm-tile,.cv2-more,.st2-walk,.st2-up,.pa-no-icons')||b.closest('#cv2,#nav,.dice-box,.kc-unit,.cv2-act,.cv2-foot,.wm-tile,#worldMapGrid,.ol2-grid'))continue;
  const raw=b.textContent.trim();
  const t=raw.replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').toLowerCase();
  const value=/^[+−-]\d{1,3}$/.test(raw);
  const x=/^[×✕✖✗❌xX]️?$/.test(raw);
  let name=x?'x':value?'count':akcni.find(([,re])=>re.test(t))?.[0];
  // Filtry a přepínače mají vlastní stav. U dlaždic nerozhoduje text ani následné přepnutí záložky.
  if(b.matches('.st2-actions>.btn,.ch2-hero .btns button,.cc2-dice button'))name=b.classList.contains('hot')?'ok':'plain';
  if(b.matches('.cc2-ok'))name=b.classList.contains('off')?'plain':'ok';
  if(!name&&b.matches('#tabMultiplayer .ch2-acc button.btn')&&t)name='plain';
  if(!name&&b.matches('.cc2-at button')&&/^[+−-]$/.test(raw))name='count';
  if(!name&&b.closest('#modalContent')&&/^[+−-]$|^MAX$/.test(raw))name='count';
  if(!name&&b.matches('button.btn')&&!t&&!b.querySelector('div,br,small,input,canvas')&&
      /^(editName|showLanguageSelector|mergeInventoryStacks|showLootFilterSettings|showRuneBook|showBuildAdvisor|showAdminLogin|showInventorySortMenu|showBulkActionsModal)\(/.test(b.getAttribute('onclick')||''))name='plain';
  if(!name&&t&&raw.length<=42&&b.matches('button.btn')&&!b.querySelector('div,br,small,input,canvas')&&!b.matches('[aria-pressed],.active,.on,[style*="position:"]')&&!/filter|switch|toggle|selectTab|sortBy/i.test(b.getAttribute('onclick')||''))name='plain';
  if(!name||raw.length>85||b.querySelector('table,canvas,progress,textarea')){if(b.hasAttribute('data-plate')){delete b.dataset.plate;b.removeAttribute('data-emblem')}continue}
  if(b.dataset.plate!==name)b.dataset.plate=name;
  const icon=!/\p{Extended_Pictographic}/u.test(raw)&&!b.querySelector('img,svg,pp-mark')&&!/^[✓✗✕←↩✔✖]/.test(raw);
  b.toggleAttribute('data-emblem',icon&&['back','close','buy','sell','ok','danger','cancel'].includes(name));
 }
}

const inserted=new WeakSet();
function display(scope){
 if(!scope||scope.nodeType===1&&scope.closest(ignore))return;
 styleActions(scope);
 const w=document.createTreeWalker(scope,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){
  if(n.nodeType===1)return n.matches(ignore)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP;
  return /\p{Extended_Pictographic}/u.test(n.data)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP;
 }});
 let n;const todo=[];
 while(n=w.nextNode())if(n.parentElement?.closest(target))todo.push(n);
 for(const t of todo){
  const el=t.parentElement;if(!el||!el.isConnected)continue;
  const compact=!!el.closest('.wm-tile,.cv2-order,.cv2-log');
  const f=document.createDocumentFragment();let pos=0;
  for(const match of t.data.matchAll(expression)){
   const ch=Array.from(match[0])[0];
   if((!ready||!glyph.has(ch))&&(compact||!artUrl(ch)))continue;
   if(pos<match.index)f.append(t.data.slice(pos,match.index));
   f.append(icon(match[0],compact));pos=match.index+match[0].length;
  }
  if(pos){if(pos<t.data.length)f.append(t.data.slice(pos));for(const item of f.childNodes)inserted.add(item);t.replaceWith(f)}
 }
}
atlas.addEventListener('load',()=>{if(document.body.classList.contains('pa-theme'))display(document)});
return {display,banner,paint,place,own:n=>inserted.has(n)};
})();
