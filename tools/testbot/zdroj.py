"""Čtecí přístup jen ke statickým souborům ostré verze, bez cookies a přesměrování."""
import asyncio
from contextlib import asynccontextmanager
import re
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request

GAME_URL="https://posledniprezivsi.cz/hra/"
ALLOWED={'.html','.js','.css','.woff2','.woff','.ttf','.jpg','.jpeg','.png','.webp','.svg','.ico','.json','.txt','.wav','.mp3','.ogg'}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None


def validate_index(data):
    """Odmítni chybovou stránku, testovací přesměrování i jinou aplikaci pod stejnou adresou."""
    if re.search(br'<meta[^>]*robots[^>]*noindex',data[:8192],re.I):
        raise ValueError("Stránka má příznak noindex. Ověř verzi hry v /hra/.")
    if not all(token in data for token in (b"function renderGame(", b"function confirmCharacter(", b"function switchTab(")):
        raise ValueError("Stažený soubor neobsahuje očekávané funkce hry.")


def read_static(rel):
    if (rel.suffix.lower() not in ALLOWED or rel.is_absolute() or '..' in rel.parts
        or re.search(r'[\\%?#:\x00-\x1f]',rel.as_posix())):
        raise ValueError("Mimo povolené soubory ostré verze")
    url=GAME_URL+quote(rel.as_posix(),safe='/')
    req=Request(url,headers={"User-Agent":"PP-TestBot-3 (static test assets)","Accept-Encoding":"identity"})
    with build_opener(NoRedirect()).open(req,timeout=22) as response:
        if response.status!=200 or response.geturl()!=url:
            raise ValueError("Nepovolená odpověď ostré verze")
        data=response.read(24*1024*1024+1)
        if len(data)>24*1024*1024:
            raise ValueError("Příliš velký soubor")
        if rel.as_posix()=='index.html':
            validate_index(data)
        return data


class Cache:
    def __init__(self,root):
        self.base=root/"hra"
        self.gate=asyncio.Condition()
        self.slots=3
        self.urgent=0
        self.locks={}
        self.missing=set()

    @asynccontextmanager
    async def slot(self,rel):
        # Nově otevřený dokument nesmí čekat za celým katalogem obrázků.
        priority=rel.suffix.lower() in ('.html','.css','.js')
        async with self.gate:
            self.urgent+=int(priority)
            try:
                await self.gate.wait_for(lambda: self.slots>0 and (priority or not self.urgent))
                self.slots-=1
            finally:
                self.urgent-=int(priority)
                if priority:
                    self.gate.notify_all()
        try:
            yield
        finally:
            async with self.gate:
                self.slots+=1
                self.gate.notify_all()

    async def get(self,path,*,active=None):
        rel=path.relative_to(self.base)
        async with self.locks.setdefault(rel,asyncio.Lock()):
            if path.exists() or path in self.missing:
                return
            async with self.slot(rel):
                if active is not None and not active():
                    return
                try:
                    data=await asyncio.to_thread(read_static,rel)
                except HTTPError as exc:
                    if exc.code!=404:
                        raise
                    self.missing.add(path)
                    return
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
