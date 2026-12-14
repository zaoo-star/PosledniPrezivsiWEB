"""Koordinátor. Rozdělení práce se mění podle toho, jak rychle jednotlivé profily dokončují kontrolu."""
import asyncio
import hashlib
import os
import re
from collections import defaultdict, deque, Counter
from dataclasses import dataclass

ROLES = {
    "hrac": ("Běžný hráč", ("hrac",)),
    "cesty": ("Mapa a cestování", ("map","cesta","zruseni")),
    "boj": ("Boj a nepřátelé", ("pruzkum-boj","sestavy","dobeh-tahu","odolnost","taktika")),
    "pruzkum": ("Průzkum a kořist", ("bedny","svet-*","mesto-*","setkani-*","les-*","vyprava-*","sber-boj")),
    "podzemi": ("Podzemí a bossové", ("boss","propast","podzemi-*")),
    "inventar": ("Výbava a postava", ("inv","char","vybava","urovne","denik")),
    "obchod": ("Výroba a obchod", ("craft","obchod","prodej","vyroba","vyroba-zasoby")),
    "osada": ("Osada a sklad", ("base","osada","osada-limit","nazev-osady","sklad","sklad-vse")),
    "druzina": ("Společníci a úkoly", ("odmitnuti","odlozeni","ukoly")),
    "online": ("Online rozhraní", ("multiplayer",)),
    "grafika": ("Grafika a mobil", ("mobil-*","kostky-*","katalog")),
    "ulozeni": ("Ukládání a obnova", ("start","ulozena-cesta","sber-obnova","dlouhy-sklad")),
    "hranice": ("Nestandardní situace", ("okna","bez-penez","odpocinek")),
    "souboje": ("Boje do konce a kombinace", ("souboj-*",)),
}


def owner(name):
    for key,(_,patterns) in ROLES.items():
        for pat in patterns:
            if name==pat or (pat.endswith("*") and name.startswith(pat[:-1])):
                return key
    raise ValueError(f"Chybí přiřazení testu {name}")


def parallelism():
    cpus = os.cpu_count() or 2
    try:
        cpus = min(cpus,len(os.sched_getaffinity(0)))
    except (AttributeError,OSError):
        pass
    return min(6,max(1,cpus//2))


def fingerprint(row):
    # Seskupujeme jen stejné příčiny a stejné akce. Rozměr zůstane u konkrétního případu.
    name=re.sub(r"^(mobil|podzemi)-[0-9]+$",r"\1",row["name"])
    notes=row["notes"]
    keys=[v["key"] for v in row["path"]]
    message="\n".join(note.split("Call log:")[0].split("\n    at ")[0] for note in notes)
    message=re.sub(r"(?<=o )\d+ px\b","N px",message)
    cause=(name,keys,row["status"],message)
    return hashlib.sha256(repr(cause).encode()).hexdigest()[:16]


def overview(rows):
    bots={}
    groups={}
    for c in rows:
        role=c.get('role')
        if role:
            rec=bots.setdefault(role,dict(label=ROLES[role][0],total=0,passed=0,confirmed=0,repeats=0))
            rec["total"]+=1
            rec["passed"]+=int(c["status"]=="OK")
            rec["repeats"]+=len(c.get("rechecks",[]))
            rec["confirmed"]+=int(c.get("verification")=="opakováno")
        if c["status"] in ("CHYBA","PROVĚŘIT"):
            group=groups.setdefault(fingerprint(c),dict(status=c["status"],ids=[],confirmed=[]))
            group["ids"].append(c["id"])
            if c.get("verification")=="opakováno":
                group["confirmed"].append(c["id"])
    return bots,list(groups.values())


@dataclass
class Work:
    name: str
    path: tuple=()
    replay: bool=False

    @property
    def role(self):
        return owner(self.name)


class Coordinator:
    def __init__(self,run,tabs,tests,walk,skip):
        self.run,self.tabs,self.tests,self.walk,self.skip=run,tabs,tests,walk,skip
        self.config=run.cfg
        self.queues={k:deque() for k in ROLES}
        self.rotation=deque(ROLES)
        self.running={}
        self.seen=set()
        self.reserved=Counter()
        self.queue_size=0
        self.limited=defaultdict(list)
        self.window=0

    def enqueue(self,task):
        signature=(task.name,tuple((x["key"],x["modal"]) for x in task.path))
        if signature in self.seen:
            return
        self.seen.add(signature)
        if task.name in self.tabs:
            stats=self.run.tabs.setdefault(task.name,dict(discovered=0,taps=0,skipped=0,pending=0,attempted=0))
            if task.path:
                stats["discovered"]+=1
                stats["pending"]+=1
        self.queues[task.role].append(task)
        self.queue_size+=1

    def take(self):
        # Krátká spravedlivá kolečka. Při prázdných frontách smí více profilů sdílet stejnou specializaci.
        for _ in range(len(self.rotation)):
            role=self.rotation[0]
            self.rotation.rotate(-1)
            q=self.queues[role]
            while q:
                task=q.popleft()
                self.queue_size-=1
                if task.path and self.reserved[task.name]>=self.config.limit:
                    self.limited[task.name].append(task)
                    continue
                if task.path:
                    self.reserved[task.name]+=1
                return task
        return None

    async def perform(self,job,slot):
        run=self.run
        children=[]
        tab=job.name in self.tabs
        if tab:
            async def routine(c):
                fixed=bool(job.path) and (job.replay or self.config.resume_jobs is not None)
                await self.walk(c,job.name,list(job.path),self.skip,None if fixed else children)
            size=(390,844)
            seconds=48
        else:
            routine,size=self.tests[job.name]
            seconds=115
            if job.name=="hrac":
                seconds=1200 if self.config.real_time else 210
            elif job.name=="dlouhy-sklad":
                seconds=240
            elif job.name.startswith("mobil-") or job.name=="katalog":
                seconds=180
            elif job.name.startswith("souboj-"):
                seconds=280
        # Stažení stovek souborů z /hra/ probíhá přes tři sdílené sloty.
        # Lokální časové limity ani celkový čas týmu se nemění.
        if self.config.web:
            if job.name=="katalog":
                seconds=900
            elif job.name.startswith("mobil-") or job.name=="osada":
                seconds=420
        row=await run.case(job.name,routine,size=size,path=list(job.path),seconds=seconds,
                           role=job.role,slot=slot,retries=0 if job.replay else self.config.retry)
        if tab:
            stats=run.tabs[job.name]
            if job.path:
                stats['attempted']+=1
                stats['pending']-=1
                stats['taps']+=int(row.get('tapped',False))
            for path in children:
                self.enqueue(Work(job.name,tuple(path)))

    async def drive(self):
        run=self.run
        cfg=self.config
        if cfg.resume_jobs is not None:
            for item in cfg.resume_jobs:
                self.enqueue(Work(item["name"],tuple(item["path"])))
        else:
            for name in cfg.only:
                self.enqueue(Work(name,tuple(cfg.replay_row["path"]) if cfg.replay_row else (),bool(cfg.replay_row)))
        slots=deque(range(1,cfg.workers+1))
        run.pending=self.queue_size
        run.save()
        try:
            while self.queue_size or self.running:
                while slots and run.remaining()>0:
                    job=self.take()
                    if not job:
                        break
                    slot=slots.popleft()
                    task=asyncio.create_task(self.perform(job,slot))
                    self.running[task]=(job,slot)
                    self.window=max(self.window,len(self.running))
                    run.peak=self.window
                if not self.running:
                    break
                done,_=await asyncio.wait(self.running,return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    job,slot=self.running.pop(task)
                    slots.append(slot)
                    task.result()
                run.pending=self.queue_size
                if len(run.cases)<10 or len(run.cases)%5==0 or any(c['status']=='CHYBA' for c in run.cases[-len(done):]):
                    run.save()
        finally:
            for task in self.running:
                task.cancel()
            await asyncio.gather(*self.running,return_exceptions=True)
            for q in self.queues.values():
                for job in q:
                    self.limited[job.name].append(job)
            for name,jobs in self.limited.items():
                # Shodný popisek může označovat několik různých lokací i předmětů.
                run.pending_jobs.extend(dict(name=name,path=list(job.path)) for job in jobs)
                if name in run.tabs:
                    run.tabs[name]["waiting"]=[[x['name'] for x in job.path] for job in jobs]
                run.incomplete(name,f"Limit vypršel. Nevyzkoušeno {len(jobs)} cest nebo scénářů.",owner(name))
            run.pending=sum(map(len,self.limited.values()))
