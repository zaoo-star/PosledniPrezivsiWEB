// Piktogramy jsou jen prezentační. Vstupy, chat a data hráčů zůstávají beze změny.
window.PPArt=(()=>{
'use strict';
const sections=[
 ['med',/Zdravotní stav|Léčitel|Ošetřovna|Lékárna|Nemoc|Zranění|Health|🏥/i],
 ['trade',/Obchod|Tržiště|Karavana|Nakoupit|🏪|Nákup|Prodej|Market|Shop|Trader/i],
 ['quest',/Úkol|Deník|Zakázk|Mise|Quest|Journal/i],
 ['rank',/Žebříček|Síň slávy|Leaderboard/i],
 ['party',/Společní|Družin|Nábor|Zatoulan|Companion|Věrný pes/i],
 ['forge',/Výroba|Dílna|Kovárna|Vyrobit|Výrobní|Craft|Upgrade/i],
 ['gear',/Výbav|Inventář|Brnění|Nasadit|Zbraně|Zbraň|Přilba|Batoh|Počáteční|Equipment|Inventory/i],
 ['camp',/Osad|Stavba|Budov|Settlement|Building/i],
 ['survival',/Dovednost|Schopnost|Specializace|Atribut|Průvodce|Přehled postavy|Guide|Skill/i],
 ['woods',/Rybolov|Lov zvěře|Sběr|Sbírání|Tábořiště|Fishing/i],
 ['map',/Map[ay]|Lokac|Cest[aoěuy]|Počasí|Průzkum|Travel|Weather|Explor/i],
 ['radio',/Zpráv|Rádio|Chat|Online|Přihlášení|Připojování|Hlášení|Message|Radio/i],
 ['danger',/Přepadení|Nebezpečí|Útok|Bojovat|Nepřítel|Souboj|Bitva|Vítězství|Porážka|Ambush|Victory|Defeat/i],
 ['shelter',/Úkryt|Spánek|Odpočinek|Shelter|Resting/i],
 ['supplies',/Zásob|Odměna|Kořist|Skrýš|Nález|Sklad|Loot|Reward/i]
];
function banner(title){
 for(const [k,re] of sections)if(re.test(title))return 'sv-banner sv-'+k;
 return '';
}

const keys=Array.from("☢🌐🔄🔇🐞🔧🆕💀🎨💥🔋⚡🏚⚔🧭🌄🃏↗🔒⚫🔊⬆🧹📝👁✅🔑🔓📧❌👑⏳📦🎒💰⭐📜💾⚠ℹ🔗↔🎯🧪🐕❤🍖💧🗺🐪🌅❗🎁🚨⏰🕵💸🛠📱👤🗑👍👨👩🔨🪓🛡🏋🏹🗡⚕⚗🔪🔍💣🔫🏜🦎🔮🩸🪖🦺🔥👹🏅🏰⛑🌑🎭🧥🥷🥼🔦☠😷💉💎🥽🦌🎩⚙👷🧨🚀💵🧕💚🧙💪🧠🍀🧬🪬🤯🎰🍒🍋🪵🪨🧵🌿➰🔩⛽🟤💛🥩🐟💊🤖🦊⬜🟡🟢🎲🎓🧤💍🐾✨✔✖🚶📍⚪🏠🖼🥫🫘🧃☕🍺🥃🍷🥓🍵🩹🦴🧴🍲💨⚾🪚🔶🛏🔭🌲🗿🫐🍫💠📕📗📘📙📓⛏📻🍳🏏🔱🔵🔴☄🌩❄🧛🥊🥾👟🩴🦶🦘🦿🧢🦾🏃🏥🔬🌙🎽👢🦵⛓🥋👕🎮🦖💜🏺💡🟠🟣🪙☀🌋☣🏛🌱🚰🌾🧱🗼🏪⚒⛪🌀📡🗽🏭🪣🏗💹📚📖❓😄😒🤘😰💗💢⛺🚪🛤😊🙂😐😟😢😡🤩😍🥺💤👥🍼🎉🛒🦠🦝👶⚖🐺🏍🦷🦅🦇🐀🎖💂🧫👮🐻🥶🛢👻🧟🚇🛩😈🕷🛰👴♀🦹👵🤪🧓👦📨♨🧘😤🧩📁👧🧸👂💼🐈🐍🐸🐊👾🪱🐉🔰👿🐲🦟🕸📿♻🌍🏯📅🏆💫🌟⛈🏘📈☮🤝👊🕳🏕🆘👋🤕😔😠☁🌧🌫🤧🤒🤮😱😩🦀🙏👃🐭🐆🦁💕😻⬛🖤🗣🗨🎴🌌🧗🌪⏱📢📣🌵🌳🪴🫂🏦🕊🏷🧐🪤✊🦸🤜💞♾🗝🍜💖🐠🐡🎣🐰🐗🌆🪪📋🦲🧑🧔🎤⚰📊👣💻🤢🚿😵🛖⛰🪦🛣🏨🚗🧊🚔🔀🌉🏖🚧🅿🚏⭕🚛🍄🍎🏡🦫🏔💦🏊🚂🍇🚤🌡🏴🥚🏢🏟🚉✈🌊🕯⚛🥕🌺🛁⚓🏝🟫🌴🪸🗳⏸⛲📉🛍🚫🚷⛔🤐🧳🔐🔸🎧🪄💬↩💔▶🪟📥🪢🩺🎫💱🔹🟥🐛🖥🕐🔔✝◀🍽📭🎚✋💭✏👆🧺📌🔎📷👓🥈🤫📤📟🥴🐌⏩⚧🔤🧍⏭🏁🥇🥉💋👀➡⬅⬇↘↖↙🐢🤷🌶🎵🗄🧰🗃⏪❔🪜🌤🍞♥💝👔💌📒✉☯😞😂😏📏😴✂➕🔌🔷🦍🏳🎡🔢🚽♠🤵♣✌👫⏫♦🎱🤔😇🫳🔆🛑🎊👈👉🆓🏬⛩🪷🪡🧯🦂🐜🦗🪲🤸🐶🐱🐦🗂🚩👡🧿🥜💳🦦🌸🫣🙈🫨🪼🦑🪽🫎😀🐴🐎🦉🐓🐐🔁😓♂🏙📲🔕🔖📩🔃⌨🎟☑📬🎬📯📸🆔👎💙🥖🍕😅🥤🕛🚓🔟🍴📐🌦🚸🤥🛌🏫📄🌚👳💅♟🤿🗓⏹🎛😫🌹🕑🕓📺👇🕒🎙📰"),glyph=new Map(keys.map((key,i)=>[key,i]));
const art={'❌':'cancel','✅':'ok','🗑':'bin','🔄':'refresh','⏰':'clock','📋':'tasks','📕':'diary','🔓':'unlock','💰':'pouch','🎁':'bonus','⚙':'cog','🔑':'key','🔦':'light','🧮':'counter','🚨':'alert','📍':'pin','🗝':'key','📒':'diary','📟':'counter','🔃':'refresh','📊':'counter'};
const resources={'🪵':'wood','🪨':'stone','🥩':'raw_meat','🧵':'cloth','🪢':'rope','🍖':'meat','🔩':'scrap','⛽':'fuel','🥫':'food','💉':'stimpack','🩹':'bandage','🥾':'combat_boots','🪖':'ballistic_helmet','🥽':'gas_mask'};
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
 if(n==null)return document.createTextNode(token);
 const m=document.createElement('pp-mark'),label=document.createElement('pp-label');
 label.textContent=token;m.append(label);
 let url='';
 if(!compact){
  const tile=typeof PA_EMOJI_ICONS==='object'&&PA_EMOJI_ICONS[ch];
  if(art[ch])url='rez/ui/'+art[ch]+'.webp';
  else if(resources[ch])url='img/items/'+resources[ch]+'.webp';
  else if(tile&&typeof PA_TILES!=='undefined'&&PA_TILES?.has(tile))url=_paIconSrc(tile);
 }
 if(url){m.className='pp-art';m.style.setProperty('--art','url("'+new URL(url,document.baseURI).href+'")')}
 else{m.className='pp-glyph';m.style.setProperty('--sx',(n%26*4)+'%');m.style.setProperty('--sy',(Math.floor(n/26)*100/24)+'%')}
 return m;
}
// Změna pouze vzhledu. Text, obsluha a dostupnost akce zůstávají původní.
const akcni=[
 ['close',/^(zavřít|zavřít okno|zavři|hotovo|close|dismiss|done|skrýt|sbalit|ukončit prohlídku)( |$)/],
 ['back',/^(zpět|zpátky|návrat|vrátit se|předchozí|odejít|opustit|back|return|leave|previous)( |$)/],
 ['cancel',/^(zrušit|odmítnout|nechat být|ne|storno|cancel|no|decline)( |$)/],
 ['danger',/^(smazat|odebrat|odstranit|zahodit|vyhodit|utéct|zničit|propustit|resetovat|delete|remove|discard|destroy|reset)( |$)/],
 ['buy',/^(koupit|nakoupit|zakoupit|vykoupit|dokoupit|buy|purchase|nákup)( |$)/],
 ['sell',/^(prodat|prodávat|rozprodat|prodej|sell)( |$)/],
 ['ok',/^(potvrdit|ano|ok|přijmout|vzít k sobě|vzít vše|vyzvednout|uložit|vybrat|sebrat|nasadit|vybavit|pokračovat|aktivovat|claim|confirm|accept|save|yes|continue|equip)( |$)/],
 ['action',/^(použít|prozkoumat|vstoupit|pokračovat dál|vyrazit|vyrobit|postavit|najmout|vylepšit|odeslat|opravit|léčit|otevřít|spustit|smlouvat|rozebrat|přidat|změnit|přesunout|vybrat vše|sundat|vybrat|zaplatit|use|craft|send|open|upgrade|build|repair)( |$)/]
];
const buttons='button,.btn,[role="button"]';
function styleActions(root){
 const list=Array.from(root.querySelectorAll(buttons));
 const parent=root.closest?.(buttons);if(parent)list.push(parent);
 for(const b of list){
  if(b.matches('.pa-tilebtn,.nav-btn,.cr2-cat,.cr2-sec,.inv2-slot,.wm-tile,.cv2-more,.st2-walk,.pa-no-icons')||b.closest('#cv2,#nav,.dice-box,.kc-unit,.cv2-act,.cv2-foot,.wm-tile,#worldMapGrid,.ol2-grid'))continue;
  const raw=b.textContent.trim();
  const t=raw.replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').toLowerCase();
  const value=/^[+−-]\d{1,3}$/.test(raw);
  const x=/^[×✕✖✗❌xX]️?$/.test(raw);
  let name=x?'x':value?'count':akcni.find(([,re])=>re.test(t))?.[0];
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
 if(!ready)return;
 const w=document.createTreeWalker(scope,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){
  if(n.nodeType===1)return n.matches(ignore)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP;
  return /\p{Extended_Pictographic}/u.test(n.data)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP;
 }});
 let n;const todo=[];
 while(n=w.nextNode())if(n.parentElement?.closest(target))todo.push(n);
 for(const t of todo){
  const el=t.parentElement;if(!el||!el.isConnected)continue;
  const compact=!!el.closest('#statusBars,.wm-tile,.cv2-state,.cv2-top,.ve2-meters,.cv2-order,.inv2-res,.cr2-res,.st2-res,.bar,small,.cv2-log');
  const f=document.createDocumentFragment();let pos=0;
  for(const match of t.data.matchAll(expression)){
   if(!glyph.has(Array.from(match[0])[0]))continue;
   if(pos<match.index)f.append(t.data.slice(pos,match.index));
   f.append(icon(match[0],compact));pos=match.index+match[0].length;
  }
  if(pos){if(pos<t.data.length)f.append(t.data.slice(pos));for(const item of f.childNodes)inserted.add(item);t.replaceWith(f)}
 }
}
atlas.addEventListener('load',()=>{if(document.body.classList.contains('pa-theme'))display(document)});
return {display,banner,paint,own:n=>inserted.has(n)};
})();
