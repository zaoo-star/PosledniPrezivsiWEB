// Funkce pro Playwright. Nic se neukládá do hry. Klíč prvku platí jen v daném okně.
({op, key, modal, expected}) => {
  const visible = el => {
    // Chromium vrací rozměry i pro prvky uvnitř sbalených sekcí.
    for(let d=el.parentElement; d; d=d.parentElement) {
      if(d.matches('details:not([open])') && !d.querySelector(':scope > summary')?.contains(el)) return false;
    }
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' &&
      !el.closest('[hidden],[inert],[aria-hidden=true]');
  };
  const top = [...document.querySelectorAll(
    '#postApoModalOverlay>div,.pp-zoom,.rez-town,#modal.show #modalContent,[role=dialog],dialog[open]'
  )].filter(visible).sort((a,b) => {
    function z(el) {
      let n = 0;
      for (;el;el = el.parentElement) n = Math.max(n, Number(getComputedStyle(el).zIndex)||0);
      return n;
    }
    return z(b)-z(a);
  })[0];
  // Režim dovolené záměrně nahradí všechny záložky jedinou obrazovkou.
  const root = top || document.querySelector('#main .tab.active,.tab.active') ||
    (typeof state !== 'undefined' && state.confirmed && state.vacationMode &&
      document.querySelector('#main button[onclick="confirmEndVacation()"]')?.closest('#main'));
  if (!root || !visible(root)) throw new Error('Chybí viditelné okno nebo aktivní záložka');
  const label = e => (e.innerText || e.title || e.getAttribute('aria-label') ||
    e.value || e.querySelector('img')?.alt || '').trim().replace(/\s+/g,' ').slice(0,85);
  const elements = [...root.querySelectorAll(
    'button,summary,[onclick],[role=button],a[href],input[type=button],input[type=submit],.btn'
  )].filter(visible);
  if (op === 'layout') {
    const clipped = [];
    for (const e of elements) {
      const r = e.getBoundingClientRect();
      let scroll = false;
      for (let p = e.parentElement;p && p !== root;p=p.parentElement)
        if (p.matches('#worldMapGrid,.cr2-cats') || /auto|scroll/.test(getComputedStyle(p).overflowX)) scroll=true;
      if (!scroll && (r.left < -3 || r.right > innerWidth+3)) clipped.push(label(e) || e.tagName);
    }
    const rect = root.getBoundingClientRect();
    return {width:Math.ceil(Math.max(0, root.scrollWidth-root.clientWidth,
      document.documentElement.scrollWidth-innerWidth, rect.right-innerWidth, -rect.left)),
      modal:!!top, count:elements.length, clipped:clipped.slice(0,8),
      images:[...root.querySelectorAll('img')].filter(e => visible(e) && e.complete && !e.naturalWidth)
        .map(e => e.src.slice(-100)).slice(0,8)};
  }
  if (op === 'stamp') {
    const s = state;
    const digest = v => {
      const str = JSON.stringify(v) || '';
      let hash = 0;
      for(let i=0;i<str.length;i++) hash = (Math.imul(hash,31)+str.charCodeAt(i))|0;
      return hash;
    };
    return [s.activeTab, !!top, digest([s.money,s.resources,s.inv,s.equipped,s.char,s.base,
      s.companions,s.world?.currentLocation,s.world?.traveling,s.settings,s.currentAction,s.craftFilter,window._logFilter,document.querySelector('#modal.show .pp-recipe')?.dataset.batches]),
      digest(root.innerText.replace(/\b\d+:\d+(?::\d+)?\b/g,'čas')),
      digest(elements.map(e=>[e.className,e.disabled,e.getAttribute('aria-pressed'),e.value])),
      digest([...document.querySelectorAll('.notification,.toast,[role=alert]')].map(label))];
  }
  const occurrences = new Map(), items = [];
  for (const e of elements) {
    const handler = e.getAttribute('onclick') || '';
    const name = label(e);
    const id = handler || e.id || e.getAttribute('data-action') || name || e.className || '';
    const prefix = JSON.stringify([e.tagName,id]);
    const n = occurrences.get(prefix) || 0;
    occurrences.set(prefix,n+1);
    const k = prefix + '#' + n;
    if (op === 'get' && k === key) {
      if (typeof modal === 'boolean' && modal!==!!top) return null;
      if (e.closest('a[href]') || e.matches(':disabled,[aria-disabled=true]')) return null;
      if (expected && expected!==(name || handler.slice(0,70) || e.id || e.tagName)) {
        // Před obrázkem může hra krátce ukázat původní ikonu v textu.
        // Stejný obslužný kód i celý zbývající popisek musí souhlasit.
        const title=s=>s.replace(/^\p{Extended_Pictographic}\uFE0F?\s+/u,'');
        if (!handler || !name || !title(name) || title(expected)!==title(name)) return null;
      }
      return e;
    }
    items.push({key:k, name:name || handler.slice(0,70) || e.id || e.tagName,
      scroll:e.classList.contains('scroll-arrow-btn') ? (e.closest('.scroll-arrow-up-wrap') ? -1 : 1) : 0,
      handler, link:!!e.closest('a[href]'), disabled:e.matches(':disabled,[aria-disabled=true]')});
  }
  if (op === 'get') return null;
  return {modal:!!top, items};
}
