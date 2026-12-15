/* Poslední Přeživší – jazyková vrstva (v7.71)
   Překládá vykreslený text (DOM, title/placeholder, alert/confirm, canvas) podle slovníku window.PP_EN.
   Slovník: { exact: {cz: en}, tpl: {"Našel jsi #× §": "Found #× §"}, names: {"Šrot": "Scrap"} }
   # = číslo, § = známé jméno (předmět, lokace, nepřítel…). Nepřeložené zůstává česky a zapíše se do PP_I18N_MISSING. */
(function () {
    if (window.PP_LANG !== 'en' || window.__ppI18nOn) return;
    window.__ppI18nOn = true;
    var D = window.PP_EN || {};
    var EX = D.exact || {}, TPL = D.tpl || {}, NAMES = D.names || {}, FRAG = D.frag || [];
    var NUM_RE = /\d+(?:[.,]\d+)?/g;
    // klíče s odřádkováním/více mezerami → i v normalizované podobě (tr() hledá podle sjednocených mezer)
    Object.keys(EX).forEach(function (k) { if (/\s\s|[\n\t]/.test(k) || k !== k.trim()) { var n = k.replace(/\s+/g, ' ').trim(); if (EX[n] == null) EX[n] = EX[k]; } });
    var LETTER_RE = /[A-Za-zÀ-ÖØ-öø-ž]/;
    var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var NAME_RE = null;
    function buildNames() {
        var nameKeys = Object.keys(NAMES).filter(function (k) { return k.length > 2; }).sort(function (a, b) { return b.length - a.length; });
        NAME_RE = nameKeys.length ? new RegExp('(^|[^A-Za-zÀ-ÖØ-öø-ž])(' + nameKeys.map(esc).join('|') + ')(?=$|[^A-Za-zÀ-ÖØ-öø-ž])', 'g') : null;
    }
    buildNames();
    // jméno hráče a společníků = známá jména (dosazují se do šablon beze změny)
    setInterval(function () {
        try {
            var add = [];
            var st = (typeof state !== 'undefined') ? state : null;
            if (st && st.char && st.char.name && !NAMES[st.char.name]) add.push(st.char.name);
            (st && st.companions || []).forEach(function (c) { if (c && c.name && !NAMES[c.name]) add.push(c.name); });
            var named = false;
            // [v7.88] názvy předmětů, které mají překlad, se můžou dosazovat do šablon („Steak (99x) byl vyroben!“)
            if (!window.__ppItemNames && typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) {
                window.__ppItemNames = true;
                ITEMS.forEach(function (it) { var n = it && it.name; if (n && n.length > 2 && NAMES[n] == null && EX[n] != null) { NAMES[n] = EX[n]; named = true; } });
                if (typeof CRAFTING !== 'undefined' && Array.isArray(CRAFTING)) CRAFTING.forEach(function (r) { var n = r && (r.name || (r.result && r.result.name)); if (n && n.length > 2 && NAMES[n] == null && EX[n] != null) { NAMES[n] = EX[n]; named = true; } });
            }
            if (add.length) { add.forEach(function (n) { NAMES[n] = n; }); named = true; }
            if (named) { buildNames(); cache.clear(); }
        } catch (e) {}
    }, 1500);
    var MISSING = window.PP_I18N_MISSING = new Map();
    var cache = new Map();

    function fillNums(t, nums) { var i = 0; return t.replace(/#/g, function () { return nums[i++] != null ? nums[i - 1] : '#'; }); }
    function translateCore(k) {
        if (typeof EX[k] === 'string') return EX[k];
        var nums = k.match(NUM_RE) || [];
        var kn = k.replace(NUM_RE, '#');
        if (nums.length && TPL[kn] != null) return fillNums(TPL[kn], nums);
        if (NAME_RE) {
            var names = [];
            var ks = k.replace(NAME_RE, function (m, pre, nm) { names.push(nm); return pre + '§'; });
            if (names.length) {
                // 1) celé jméno samotné ↔ přímý překlad
                var ksn = ks.replace(NUM_RE, '#');
                var t = TPL[ksn] != null ? TPL[ksn] : (EX[ks] != null ? EX[ks] : null);
                if (t != null) {
                    // Číslice uvnitř názvu nejsou množství. Dosazuj je až po číslech šablony.
                    t = fillNums(t, ks.match(NUM_RE) || []);
                    var j = 0;
                    return t.replace(/§/g, function () { var n = names[j++]; return n != null ? (NAMES[n] || n) : '§'; });
                }
            }
        }
        return null;
    }
    function part(x) {
        var t = translateCore(x); if (t != null) return t;
        if (typeof NAMES[x] === 'string') return NAMES[x];
        var pm = x.match(/^([^A-Za-z\u00C0-\u017F0-9+\-]+)([\s\S]+)$/);
        if (pm) { t = translateCore(pm[2]); if (t == null && typeof NAMES[pm[2]] === 'string') t = NAMES[pm[2]]; if (t != null) return pm[1] + t; }
        return null;
    }
    // Např. „Kořist 2 / 8 • Nepřátelé 6“ nebo „Rosa · Důvěra +3“.
    // Skládej celé fráze od nejdelší. Neznámé části vět nepřepisuj po slovech.
    // Index podle prvního slova drží vyhledávání mimo hlavní smyčku vykreslování.
    var phrases = new Map(), word = /[A-Za-zÀ-ÖØ-öø-ž]+/g;
    function rememberPhrase(src) {
        var first = src.match(/^[A-Za-zÀ-ÖØ-öø-ž]+/);
        if (!first || src.length < 3 || src.length > 200) return;
        var list = phrases.get(first[0]);
        if (!list) phrases.set(first[0], list = []);
        list.push(src);
    }
    var pieces = Object.create(null);
    Object.keys(D.extra || {}).forEach(function (src) {
        rememberPhrase(src);
        var clean = src.replace(/^[.,•·!)]\s*/, '');
        if (clean !== src && clean.length > 3 && !EX[clean]) {
            pieces[clean] = EX[src].replace(/^[.,•·!)]\s*/, '');
            rememberPhrase(clean);
        }
    });
    Object.keys(NAMES).forEach(rememberPhrase);
    phrases.forEach(function (list) { list.sort(function (a,b) { return b.length-a.length; }); });
    function compose(k) {
        if (k.length > 850) return null;
        var pos = 0, out = '', changed = false, m;
        word.lastIndex = 0;
        while ((m = word.exec(k))) {
            var start = m.index, token = m[0], list = phrases.get(token);
            var src = '', dst;
            if (list) for (var i = 0; i < list.length; i++) {
                var key = list[i];
                if (k.startsWith(key, start) && !LETTER_RE.test(k.charAt(start + key.length))) {
                    src = key; break;
                }
            }
            if (!src) {
                // Krátké starší překlady mohou obsahovat i více slov (např. název počasí).
                var end = k.slice(start).search(/[•·|,;:()!?+×=→—–\d]/);
                var part = (end < 0 ? k.slice(start) : k.slice(start, start + end)).trim();
                if (typeof EX[part] === 'string') src = part;
                else if (typeof EX[token] === 'string' || typeof NAMES[token] === 'string') src = token;
                else if (/^(?:HP|XP|LVL|LV|AP|RAD|DMG|DEF|ATK|kg|m|min|s|h|x|km|l|ks|lvl|NPC|PvP|D|d|AM|PM)$/.test(token)) src = token;
                else return null;
            }
            dst = EX[src] || NAMES[src] || pieces[src] || src;
            if (typeof dst !== 'string') return null;
            out += k.slice(pos,start) + dst;
            if (dst !== src) changed = true;
            pos = word.lastIndex = start + src.length;
        }
        return changed ? out + k.slice(pos) : null;
    }
    function tr(s) {
        if (!s || typeof s !== 'string' || !LETTER_RE.test(s)) return s;
        var hit = cache.get(s);
        if (hit !== undefined) return hit === null ? s : hit;
        var lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
        // víceřádkový text (pre-line odstavce, deníky): přelož po řádcích, ať zůstane členění
        var lineOut = null;
        if (s.indexOf('\n') !== -1) {
            var lines = s.split('\n'), nonEmpty = 0, allOk = true, anyOk = false;
            var mapped = lines.map(function (ln) {
                if (!ln.trim()) return ln;
                nonEmpty++;
                var r = tr(ln);
                if (r !== ln) anyOk = true; else if (/[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]/.test(ln)) allOk = false;
                return r;
            });
            if (nonEmpty > 1 && anyOk) {
                lineOut = mapped.join('\n');
                if (allOk) { if (cache.size > 20000) cache.clear(); cache.set(s, lineOut); return lineOut; }
            }
        }
        var k = s.replace(/\s+/g, ' ').trim();
        var out = translateCore(k);
        if (out == null) {
            // čistě název (např. jen „Šrot“)
            if (typeof NAMES[k] === 'string') out = NAMES[k];
        }
        if (out == null) {
            // obal: emoji/symboly/uvozovky kolem známé věty („"…"“, „📖 🏆 …“)
            var wm = k.match(/^([^A-Za-z\u00C0-\u017F0-9]*)([\s\S]*?)(["\u201C\u201D\u00BB)]*)$/);
            if (wm && (wm[1] || wm[3]) && wm[2]) {
                var wc = translateCore(wm[2]); if (wc == null && typeof NAMES[wm[2]] === 'string') wc = NAMES[wm[2]];
                if (wc == null && wm[3]) { wc = translateCore(wm[2] + wm[3]); if (wc != null) wm[3] = ''; }
                if (wc != null) out = wm[1] + wc + wm[3];
            }
        }
        if (out == null && k.indexOf(': ') > 0) {
            // „Název: popis“ – přelož obě půlky zvlášť
            var ci = k.indexOf(': '), ca = k.slice(0, ci), cb = k.slice(ci + 2);
            var ta = part(ca), tb = part(cb);
            if (ta != null && tb != null) out = ta + ': ' + tb;
        }
        if (out == null && (/[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]/.test(k) || /[•·×+0-9]/.test(k))) out = compose(k);
        if (out == null && NAME_RE) {
            // jména → anglicky + fragmenty; přijmi jen když nezůstane česká diakritika
            var g = k.replace(/Munice pro /g, 'Ammo for ').replace(NAME_RE, function (m, pre, nm) { return pre + (NAMES[nm] || nm); });
            for (var gi = 0; gi < FRAG.length; gi++) if (g.indexOf(FRAG[gi][0]) !== -1) g = g.split(FRAG[gi][0]).join(FRAG[gi][1]);
            if (g !== k && !/[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]/.test(g)) out = g;
        }
        if (out == null && FRAG.length) {
            // poslední možnost: známé kousky textu („(dostupné)“, „/den“…)
            var f = k;
            for (var i = 0; i < FRAG.length; i++) if (f.indexOf(FRAG[i][0]) !== -1) f = f.split(FRAG[i][0]).join(FRAG[i][1]);
            if (f !== k) out = f;
        }
        if (out == null && lineOut != null) { if (cache.size > 20000) cache.clear(); cache.set(s, lineOut); return lineOut; }
        if (out == null) {
            // [v7.88] anglická věta (bez diakritiky, s anglickými slovy) není nepřeložená čeština
            var _enLike = !/[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]/.test(k) && /\b(the|I|I'll|you|your|my|is|it|what|of|and|to|we|have|can|like|that|this)\b/.test(k);
            if ((window.PP_I18N_COLLECT_ALL || (!_enLike && /[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]|\b(a|je|se|na|do|jsi|ti|tě|si|ze|ve|od|pro|nebo|už|není|máš)\b/.test(k))) && k.length < 400) MISSING.set(k, (MISSING.get(k) || 0) + 1);
            if (cache.size > 20000) cache.clear();
            cache.set(s, null);
            return s;
        }
        out = lead + out + trail;
        if (cache.size > 20000) cache.clear();
        cache.set(s, out);
        if (!cache.has(out)) cache.set(out, out); // výstup už je přeložený – znovu ho neřeš
        return out;
    }
    window.ppT = tr;

    var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 };
    var done = new WeakMap();
    function skipEl(el) {
        for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
            if (SKIP[e.tagName] || e.isContentEditable) return true;
            if (e.hasAttribute && e.hasAttribute('data-noi18n')) return true;
        }
        return false;
    }
    function doText(n) {
        var v = n.nodeValue;
        if (done.get(n) === v) return;
        if (!n.parentElement || skipEl(n.parentElement)) return;
        var o = tr(v);
        if (o !== v) n.nodeValue = o;
        done.set(n, n.nodeValue);
    }
    var ATTRS = ['placeholder', 'title', 'aria-label', 'aria-description', 'aria-valuetext', 'alt', 'data-tip'];
    function doEl(el) {
        if (el.nodeType !== 1 || (el.tagName !== 'TEXTAREA' && skipEl(el))) return;
        if (el.tagName === 'TEXTAREA' && el.closest('[data-noi18n]')) return;
        for (var i = 0; i < ATTRS.length; i++) {
            var a = el.getAttribute(ATTRS[i]);
            if (a) { var o = tr(a); if (o !== a) el.setAttribute(ATTRS[i], o); }
        }
        if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) { var ov = tr(el.value); if (ov !== el.value) el.value = ov; }
    }
    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) { doText(root); return; }
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) { doEl(root); if (skipEl(root)) return; }
        var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
        var n;
        while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
    }
    window.ppI18nWalk = walk;

    // === Datové pooly hlášek (HUMOR, COMBAT_HUMOR) – přepiš rovnou v datech ===
    var EX = (window.PP_EN && window.PP_EN.exact) || {};
    function getG(n) { try { return new Function('return typeof ' + n + ' !== "undefined" ? ' + n + ' : null')(); } catch (e) { return null; } }
    function patchStrings(o, depth) {
        if (!o || depth > 4) return;
        for (var k in o) {
            if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
            var v = o[k];
            if (typeof v === 'string') { if (typeof EX[v] === 'string') o[k] = EX[v]; }
            else if (v && typeof v === 'object') patchStrings(v, depth + 1);
        }
    }
    var CH_EN = {
        playerHit: [
            function (t, d) { return 'You hit ' + t + ' for ' + d + ' HP. Nothing personal.'; },
            function (t, d) { return '→ ' + t + ': -' + d + ' HP. That will hurt in the morning.'; },
            function (t, d) { return t + ' took ' + d + ' HP. Thanks, V.A.T.S.!'; },
            function (t, d) { return 'Greetings from the wasteland for ' + t + ': -' + d + ' HP.'; },
            function (t, d) { return t + ' walked away with -' + d + ' HP. Not happy about it.'; },
            function (t, d) { return 'You smacked ' + t + ' for ' + d + ' HP. That\'s how it goes.'; },
            function (t, d) { return t + ' caught ' + d + ' HP. Dodge next time.'; }
        ],
        playerCrit: [
            function (t, d) { return '💥 CRIT! ' + t + ': -' + d + ' HP! Right in the face!'; },
            function (t, d) { return '💥 DIRECT HIT on ' + t + '! -' + d + ' HP! V.A.T.S. delivers!'; },
            function (t, d) { return '💥 Devastating blow! ' + t + ': -' + d + ' HP! Should have stayed home.'; },
            function (t, d) { return '💥 CRITICAL on ' + t + '! -' + d + ' HP! He\'ll remember that.'; },
            function (t, d) { return '💥 DEVASTATION! ' + t + ': -' + d + ' HP! That\'s how it\'s done!'; }
        ],
        enemyHit: [
            function (a, d) { return a + ' hit you for ' + d + ' HP. Ouch.'; },
            function (a, d) { return a + ' → you: -' + d + ' HP. That won\'t heal by itself.'; },
            function (a, d) { return a + ' gave you ' + d + ' HP of hurt. Nasty.'; },
            function (a, d) { return a + ' hits! -' + d + ' HP. Wear more armor next time.'; },
            function (a, d) { return a + ' served you ' + d + ' HP of pain. Yuck.'; },
            function (a, d) { return a + ' connects! -' + d + ' HP. Classic.'; }
        ],
        enemyCrit: [
            function (a, d) { return '💥 ' + a + ' CRITS! -' + d + ' HP! That hurt!'; },
            function (a, d) { return '💥 ' + a + ' took you down ' + d + ' HP! Morale is dropping.'; },
            function (a, d) { return '💥 ' + a + ' landed a critical! -' + d + ' HP! Damn.'; }
        ],
        enemyHitAlly: [
            function (a, t, d) { return a + ' hit ' + t + ' for ' + d + ' HP.'; },
            function (a, t, d) { return a + ' → ' + t + ': -' + d + ' HP. Hold on!'; },
            function (a, t, d) { return a + ' smacked ' + t + ' for ' + d + ' HP. Hang in there!'; }
        ],
        kill: [
            function (a, t) { return '☠️ ' + t + ' is gone. Rest now.'; },
            function (a, t) { return '☠️ ' + t + ' passed into eternity. Goodbye.'; },
            function (a, t) { return '☠️ ' + t + ' is history. Next!'; },
            function (a, t) { return '☠️ ' + t + ' won\'t bother anyone anymore.'; },
            function (a, t) { return '☠️ The end of ' + t + '. The wasteland took its toll.'; },
            function (a, t) { return '☠️ ' + t + ' is done. It was a short career.'; }
        ],
        playerKilled: [
            function (a) { return '☠️ ' + a + ' killed you. A classic day in the wasteland.'; },
            function (a) { return '☠️ The end. ' + a + ' got you.'; },
            function (a) { return '☠️ ' + a + ' said goodbye to you. Forever.'; }
        ],
        dodge: [
            function (t) { return t + ' dodged! Just air.'; },
            function (t) { return 'Miss! ' + t + ' is faster than he looks.'; },
            function (t) { return 'You missed. ' + t + ' smirked.'; }
        ],
        enemyDodge: [
            function () { return 'You dodged! Still alive.'; },
            function () { return 'Missed! Luck or skill?'; },
            function () { return 'Miss! You avoided it this time.'; }
        ],
        block: [
            function (t) { return '🛡️ ' + t + ' deflected it. Not a scratch.'; },
            function (t) { return '🛡️ Blocked! ' + t + ' just smiled.'; },
            function (t) { return '🛡️ ' + t + ' caught it on the shield. Nothing.'; }
        ],
        stunApplied: [
            function (t) { return '💫 ' + t + ' is seeing stars! Good night.'; },
            function (t) { return '💫 ' + t + ' is stunned! Who turned off the lights?'; }
        ],
        stunResisted: [
            function (t) { return '💪 ' + t + ' shook his head — stun refused.'; },
            function (t) { return '💪 ' + t + ' resisted! Tough guy.'; }
        ],
        playerStunSkip: [
            function () { return '💫 Stunned. The world is spinning. Turn skipped.'; },
            function () { return '💫 Bells are ringing in your head. Skipping.'; },
            function () { return '💫 You\'re seeing stars. Turn skipped.'; }
        ],
        defend: [
            function (u) { return '🛡️ ' + u + ' crouches behind a shield. Smart move.'; },
            function (u) { return '🛡️ ' + u + ' takes a defensive stance.'; }
        ],
        move: [function (u) { return u + ' moved.'; }],
        noAmmo: [
            function (u) { return u + ': *click click* Empty magazine!'; },
            function (u) { return u + ': Out of ammo! Damn.'; }
        ],
        survive: [
            function (t) { return '😤 ' + t + ' survived at the last second! 1 HP.'; },
            function (t) { return '😤 ' + t + ' refused to die. For now.'; }
        ]
    };
    var dataDone = false;
    function patchData() {
        if (dataDone) return;
        var H = getG('HUMOR'), C = getG('COMBAT_HUMOR');
        if (!H && !C) return;
        dataDone = true;
        if (H) patchStrings(H, 0);
        ['SETTLER_DIALOGS'].forEach(function (n) { var o = getG(n); if (o) patchStrings(o, 0); });
        if (C) for (var k in CH_EN) if (Array.isArray(C[k]) && C[k].length) { C[k].length = 0; Array.prototype.push.apply(C[k], CH_EN[k]); }
    }
    window.ppI18nPatchData = patchData;

    var pending = new Set(), scheduled = false;
    function flush() { scheduled = false; var arr = Array.from(pending); pending.clear(); for (var i = 0; i < arr.length; i++) walk(arr[i]); }
    var mo = new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
            var m = ms[i];
            if (m.type === 'characterData') pending.add(m.target);
            else if (m.type === 'attributes') pending.add(m.target);
            else for (var j = 0; j < m.addedNodes.length; j++) pending.add(m.addedNodes[j]);
        }
        // hned synchronně v mikroúloze → žádné bliknutí češtiny
        if (!scheduled) { scheduled = true; Promise.resolve().then(flush); }
    });
    function start() {
        walk(document.body);
        mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        document.title = tr(document.title);
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    document.addEventListener('DOMContentLoaded', patchData);
    window.addEventListener('load', patchData);

    // alert / confirm / prompt
    ['alert', 'confirm', 'prompt'].forEach(function (fn) {
        var orig = window[fn];
        if (typeof orig !== 'function') return;
        window[fn] = function (msg) { var a = Array.prototype.slice.call(arguments); if (typeof a[0] === 'string') a[0] = tr(a[0]); return orig.apply(window, a); };
    });
    // text kreslený do canvasu (průzkum, mapa)
    try {
        var C = CanvasRenderingContext2D.prototype;
        ['fillText', 'strokeText'].forEach(function (fn) {
            var orig = C[fn];
            C[fn] = function (t) { var a = Array.prototype.slice.call(arguments); if (typeof a[0] === 'string') a[0] = tr(a[0]); return orig.apply(this, a); };
        });
    } catch (e) {}

    // nepřeložené texty pro doplnění slovníku
    window.ppI18nMissing = function (min) {
        return Array.from(MISSING.entries()).filter(function (e) { return e[1] >= (min || 1); }).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return e[0]; });
    };
})();
