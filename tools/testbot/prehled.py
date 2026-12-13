"""Samostatný HTML přehled. Texty ze hry se vkládají výhradně jako obyčejný text."""
import base64
import html
from pathlib import Path

TITLES={
    "hrac":"Běžný hráč od první minuty", "bedny":"Jednorázový výběr kořisti",
    "map":"Mapa", "inv":"Výbava", "char":"Postava", "craft":"Výroba", "base":"Osada",
    "multiplayer":"Online", "start":"Vytvoření postavy", "dlouhy-sklad":"80 přesunů zásob",
    "sklad":"Osadní sklad", "vyroba":"Výroba lana", "cesta":"Cesta se psem", "prodej":"Prodej",
    "odlozeni":"Odložení setkání", "odmitnuti":"Odmítnutí psa", "zruseni":"Zrušení cesty",
    "pruzkum-boj":"Od bedny přes boj zpět na mapu", "propast":"Obnovení boje v Propasti",
    "sestavy":"Sestavy protivníků", "boss":"Strážce Starého sklepa", "okna":"Souběh oken",
    "ulozena-cesta":"Načtení během cesty", "urovne":"Postup na další úroveň", "odpocinek":"Odpočinek",
    "bez-penez":"Nákup bez peněz", "vybava":"Oblečení postavy", "katalog":"Lokace a obrázky",
    "obchod":"Obchod a spotřeba", "osada":"Pohledy na osadu", "ukoly":"Deník úkolů"
}
ORDER=["CHYBA","NEÚPLNÉ","PROVĚŘIT","OK"]
CSS="""
*{box-sizing:border-box}body{margin:0;background:#111719;color:#eceddf;font:16px/1.48 system-ui,sans-serif}
main{width:min(960px,100%);margin:auto;padding:clamp(14px,4vw,36px)}h1,h2,p{margin:0 0 .65rem}
h1{font-size:clamp(28px,6vw,46px);letter-spacing:-.04em}h2{font-size:20px;margin-top:1.55rem}
small,footer,.muted{color:#b4c1be}header{border-top:5px solid #e8ab57;padding-top:1.1rem}
header b,summary b{font:700 13px ui-monospace,monospace;letter-spacing:.09em}
aside{padding:12px 15px;background:#42351f;color:#ffdd97;margin:14px 0;border-left:3px solid #e8ab57}
button,input{font:inherit;background:#20292c;color:inherit;border:1px solid #435355;border-radius:6px;min-height:44px}
nav{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}
button{cursor:pointer;padding:7px}button:hover,button[aria-pressed=true]{border-color:currentColor;background:#2c383a}
button strong{display:block;font-size:30px}button span{font-size:12px;font-weight:700;letter-spacing:.04em}
.s0{color:#ff9482}.s1{color:#f4c578}.s2{color:#8ed1ef}.s3{color:#a1db99}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{font-size:14px;text-align:right;padding:8px 4px;border-bottom:1px solid #384447}
th{color:#b4c1be;font-size:13px}th:first-child,td:first-child{text-align:left}
details{border:1px solid #364548;border-radius:6px;background:#1a2224;margin:8px 0;overflow-wrap:anywhere}
summary{padding:13px;cursor:pointer}summary span{display:block;margin:4px 0 0 18px;font-weight:600}
section{padding:12px 15px;border-top:1px solid #364548;font-size:15px}pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#f6cb90;font-size:13px}
img{display:block;max-width:min(100%,520px);border-radius:4px}ol{padding-left:22px}
form{display:flex;gap:8px}input{width:100%;min-width:0;padding:8px}footer{margin-top:30px;font-size:13px;overflow-wrap:anywhere}
.group {display:block;border:1px solid #49585b;background:#20292c;padding:12px;border-radius:6px;color:inherit;text-decoration:none;margin-bottom:8px;overflow-wrap:anywhere}
.group strong{display:block;color:#ffcb84;font-size:15px}.group:hover{border-color:#ffcb84}
.crew{display:flex;flex-wrap:wrap;gap:6px}.crew button{font-size:14px;min-height:44px;text-align:left;flex:1 1 11rem;padding:10px 12px}.crew button b{display:block;color:#e8bc78;font-size:13px}
#journey td:first-child{max-width:22em}details{scroll-margin-block:16px}.tiny{font-size:13px;color:#c1ceca}
@media(max-width:540px){nav{grid-template-columns:1fr 1fr}td,th{font-size:12px;padding:7px 2px}.crew button{flex-basis:8rem}body{font-size:15px}}
"""
JS="""
const entries=Array.from(document.querySelectorAll('details')), query=document.querySelector('input');
let filter='',bot='';
function apply(){
 const text=query.value.toLocaleLowerCase('cs');let n=0;
 for(const el of entries){
  el.hidden=(!!bot && el.dataset.role!==bot)||(!!filter && el.dataset.state!==filter)||!el.textContent.toLocaleLowerCase('cs').includes(text);
  if(!el.hidden)n++;
 }
 document.querySelector('#num').textContent=n+' z '+entries.length;
 for(const b of document.querySelectorAll('.crew button'))b.setAttribute('aria-pressed',String(b.value===bot));
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.value===filter));
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{filter=filter===b.value?'':b.value;apply()};
function clearFilters(){bot='';filter='';query.value='';apply()}
document.querySelector('#all').onclick=clearFilters;
for(const b of document.querySelectorAll('.crew button'))b.onclick=()=>{
 bot=bot===b.value?'':b.value;filter='';query.value='';apply();
 document.querySelector('#num').parentElement.scrollIntoView();
};
for(const a of document.querySelectorAll('.group'))a.onclick=()=>{
 clearFilters();document.querySelector(a.hash).open=true;
};
query.oninput=apply;apply();
"""


def render(data, out, demo=False):
    esc=html.escape
    title="Zkouška TestBota" if demo else "Poslední přeživší"
    blocks=['<!doctype html><html lang="cs"><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">',
        f'<title>{title} · TestBot 3</title><style>{CSS}</style><main><header><b>TESTBOT / 03 &nbsp; · &nbsp; OFFLINE</b>',
        f'<h1>{title}</h1></header>']
    if demo:
        blocks.append('<aside><b>UKÁZKA NA UMĚLÉ STRÁNCE</b><br>Chyby jsou vložené úmyslně pro ověření bota. Hra při této zkoušce neběžela.</aside>')
    blocks.append(f'<p class="muted">{len(data["cases"])} kontrolních celků · {data["seconds"]} s · seed {data["seed"]}</p>')
    blocks.append('<h2>Filtrovat podle výsledku</h2><nav>')
    for i,st in enumerate(ORDER):
        blocks.append(f'<button class="s{i}" value="{st}"><strong>{data["counts"].get(st,0)}</strong><span>{st}</span></button>')
    blocks.append('</nav>')
    if not data.get("finished"):
        blocks.append('<aside>Běh zatím neskončil nebo byl přerušen. Zbývající úlohy nelze počítat jako úspěšné.</aside>')
    bots=data.get('bots',{})
    issues=data.get('issues',[])
    rows={c["id"]:c for c in data["cases"]}
    if bots:
        blocks.append(f'<p class="tiny">Zapojené role {len(bots)} · současně až {data["peak"]} z {data["workers"]} profilů · automatická opakování {sum(b["repeats"] for b in bots.values())}</p>')
    if issues:
        blocks.append(f'<h2>Skupiny nálezů · {len(issues)}</h2><p class="tiny">Stejné hlášení při opakování pomáhá určit, co lze zopakovat. Příčinou může být i test nebo prostředí.</p>')
        for item in issues:
            lead=(item["confirmed"] or item["ids"])[0]
            c=rows[lead]
            desc=" → ".join([TITLES.get(c['name'],c['name'])]+[v['name'] for v in c['path']])
            note=next((v for v in reversed(c["notes"]) if v),"")
            blocks.append(f'<a class="group" href="#pripad-{lead}"><strong>{esc(desc)}</strong>{esc(note.splitlines()[0][:145] if note else "")}<br><small>{item["status"]} · případů {len(item["ids"])} · zopakováno {len(item["confirmed"])} · otevřít #{lead}</small></a>')
    for c in data["cases"]:
        if not c.get("journey"):
            continue
        blocks.append('<h2>Deník běžného hráče</h2>')
        speed="skutečné čekání" if c.get("clock")=="reálný" else "čekání zkrácené posunem hodin prohlížeče"
        blocks.append(f'<p class="tiny">Nová postava · {speed} · pouze odměny ze hry</p><table id="journey"><tr><th>Průběh</th><th>XP</th><th>Peníze</th><th>Dřevo</th><th>Úkoly</th></tr>')
        for row in c["journey"]:
            blocks.append(f'<tr><td>{esc(row["step"])}</td><td>{esc(str(row["xp"]))}</td><td>{esc(str(row["money"]))}</td><td>{esc(str(row["wood"]))}</td><td>{len(row["tasks"])}</td></tr>')
        blocks.append('</table>')
    if bots:
        blocks.append('<h2>Výsledky podle role</h2><p class="tiny">Vyber roli a zobrazíš jen její kontroly.</p><div class="crew">')
        for role,info in bots.items():
            blocks.append(f'<button value="{esc(role)}">{esc(info["label"])}<b>Prošlo {info["passed"]} z {info["total"]}</b></button>')
        blocks.append('</div>')
    if data["tabs"]:
        blocks.append('<h2>Průchod záložkami</h2><table><tr><th>Část</th><th>Dotyky</th><th>Cesty</th><th>Zbývá</th><th>Vynecháno</th></tr>')
        for name,r in data["tabs"].items():
            blocks.append(f'<tr><td>{esc(TITLES.get(name,name))}</td><td>{r["taps"]}</td><td>{r["discovered"]}</td><td>{r["pending"]}</td><td>{r["skipped"]}</td></tr>')
        blocks.append(f'</table><p><small>Hloubka průchodu {data["depth"]}. Cesty jsou nalezené kombinace dotyků. Vynechané prvky zahrnují odkazy, zakázaná tlačítka a opakování. Úspěšný dotyk sám nepotvrzuje správnost herní logiky.</small></p>')
    blocks.append('<h2>Podrobnosti &nbsp;<small id="num"></small></h2><form onsubmit="return false"><input type="search" aria-label="Hledat" placeholder="Hledat v nálezech i krocích"><button type="button" id="all">Vše</button></form>')
    for c in sorted(data['cases'],key=lambda x:ORDER.index(x['status'])):
        i=ORDER.index(c["status"])
        title=TITLES.get(c['name'],c['name'])
        chain=" → ".join([title]+[e['name'] for e in c["path"]])
        blocks.append(f'<details id="pripad-{c["id"]}" data-role="{esc(c.get("role") or "")}" data-state="{c["status"]}"><summary><b class="s{i}">{c["status"]}</b> <small>#{c["id"]} · {c["size"][0]} × {c["size"][1]}</small><span>{esc(chain)}</span></summary><section>')
        blocks.append(f'<p class="tiny">Profil {c.get("worker","–")} · {c.get("total_seconds","–")} s</p>')
        if c.get('verification'):
            blocks.append(f'<p>Výsledek opakování · <b>{esc(c["verification"])}</b></p>')
            for j,check in enumerate(c.get("rechecks",[]),1):
                blocks.append(f'<p class="tiny">Opakování {j} · {check["status"]} · {check["seconds"]} s</p>')
                if check["notes"]!=c["notes"]:
                    blocks.append("<pre>"+esc("\n".join(check["notes"]))+"</pre>")
        for note in c['notes']:
            blocks.append(f'<pre>{esc(note)}</pre>')
        blocks.append('<ol>'+''.join('<li>'+esc(step)+'</li>' for step in c['steps'])+'</ol>')
        if c.get('shot'):
            shot=base64.b64encode((Path(out)/c["shot"]).read_bytes()).decode('ascii')
            blocks.append(f'<img loading="lazy" alt="Snímek pro kontrolu" src="data:image/jpeg;base64,{shot}">')
        if not demo and i!=3 and c.get('role') and "seconds" in c:
            source="--web " if data.get('source','').startswith("https://") else ""
            blocks.append(f'<small>Opakování ze složky s výsledky</small><pre>python cesta/k/testbot.py {source}--replay findings.json --case {c["id"]}</pre>')
        blocks.append('</section></details>')
    blocks.append(f'<footer>Lokální kontrola bez živých služeb. Otisk souboru HTML (SHA-256) {esc(data["game_sha256"])}</footer></main><script>{JS}</script></html>')
    return '\n'.join(blocks)
