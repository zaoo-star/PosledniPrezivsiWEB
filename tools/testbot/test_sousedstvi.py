"""Bučovice bez připojení. Stejné volby, vztahy a uložený postup v obou jazycích."""
from pathlib import Path
import os
import unittest

from playwright.sync_api import sync_playwright


HRA = Path(__file__).resolve().parents[2] / "hra"
# Stejně jako test_kraj otevíráme i vzdálená setkání bez čekání na animaci trasy.
OPEN = (HRA / 'rez/mesto.js').read_text(encoding="utf-8").replace(
    'return {open,close};', 'return {open,close,meet,active:()=>active};')
SETUP = """() => {
    Object.assign(state.char,{gender:'male',classId:'survivor',name:'Test',hp:100});
    Object.assign(state,{activeTab:'map',confirmed:true,starterToolChosen:true});
    Object.assign(state.world,{currentLocation:'bucovice',traveling:false});
    state.guide={enabled:false,done:{}};state.time.hours=13;
    checkAchievements();closeModal();PPMesto.open();
    window.m=PPMesto.active();
    window.visit=id=>{m.walk=false;PPMesto.meet(m,m.byId[id])};
    window.button=id=>m.root.querySelector('[data-cmd="'+id+'"],[data-tale="'+id+'"]');
    window.click=id=>{
        const b=button(id);
        if(!b||b.disabled)throw Error(id+' / '+m.panel.innerText);
        b.click();return b;
    };
    window.listenTo=(id,promise=false)=>{
        visit(id);click('pr-dej');click('ask');click(promise?'promise':'record');
    };
    window.reloadTown=()=>state.world.kraj=JSON.parse(localStorage.survival_hero_save).world.kraj;
    window.bond=PPSousedstvi.bond;
    window.check=(ok,what)=>{if(!ok)throw Error(what+' / '+m.panel.innerText)};
}"""
ROUTES = """() => {
    let count=0;
    for(const s of PPKronika){
        const ids=Object.keys(s.cast);
        check(ids.length===3&&m.byId[s.site].entries.length,s.site);
        for(const who of ids){
            const peers=ids.filter(id=>id!==who);
            for(const to of peers){
                delete state.world.kraj;
                const promised=to===peers[0]?to:who;
                listenTo(promised,true);
                visit(s.site);click('pr-dej');
                check(!m.$('.bc-plan'),'one voice');
                for(const id of ids)if(id!==promised)listenTo(id);
                reloadTown();
                visit(s.site);click('pr-dej');
                check(m.$('.bc-picks').querySelectorAll('.bc-plan').length===3,'proposals');
                click(who);click('reconsider');
                check(!PPKraj.get().chronicle[s.site].choice,'cancel');
                click(who);
                const stale=click('decide');stale.click();
                reloadTown();
                check(PPKraj.get().chronicle[s.site].choice===who,'winner '+who);
                check(bond(who)===(promised===who?4:3),'trust '+who);
                check(bond(to)===(promised===to?-2:1),'promise '+to);
                check(PPSousedstvi.shift(m.byId[who])[0]===s.site,'job');
                check(PPSousedstvi.exchange(who)[0]===s.cast[who].call,'street news');
                check(PPSousedstvi.reaction(who)===s.cast[who].win,'personal');
                visit(s.site);click('pr-dej');check(!button('decide')&&!m.$('.bc-plan'),'locked');
                visit(who);click('pr-dej');click(to);click('rethink');click(to);click('bring');
                reloadTown();visit(to);click('pr-dej');
                const old=click('deliver');old.click();
                reloadTown();
                check(PPKraj.get().chronicle[s.site].delivered,'delivery');
                check(bond(to)===(promised===to?1:3),'restored');
                check(PPSousedstvi.reaction(to)===s.cast[to].reply,'reply');
                visit(to);click('pr-dej');check(!button('deliver'),'no duplicate');
                count++;
            }
        }
    }
    return count;
}"""
CHECKS = """() => {
    delete state.world.kraj;
    visit('ela');click('pr-dej');click('ask');click('back');
    check(!PPKraj.get().chronicle,'no progress on exit');
    listenTo('ela');click('again');click('ask');click('record');check(bond('ela')===1,'repeat');
    listenTo('otakar');visit('trh');click('pr-dej');
    check(!button('sara')&&button('ela')&&button('otakar'),'two proposals');
    click('ela');click('decide');check(bond('ela')===3,'neutral choice');
    visit('ela');click('pr-prace');
    const before=state.resources.cloth,old=click('paid');old.click();
    reloadTown();
    check(state.resources.cloth===before+2&&bond('ela')===4,'double wage once');
    visit('ela');check(!button('pr-prace'),'same neighbour');
    visit('tibor');click('pr-prace');check(!button('paid'),'daily cap');
    const scrap=state.resources.scrap;click('gift');
    check(state.resources.scrap===scrap&&bond('tibor')===2,'unpaid');
    PPKraj.get().errand.day--;PPKraj.get().people.tibor.helpDay--;
    visit('tibor');click('pr-prace');check(!!button('paid'),'next day');
    delete state.world.kraj;
    visit('jan');PPKraj.get().people.jan.offence='theft';PPKraj.get().debt=10;
    click('pr-prace');check(!button('paid'),'witness');
    click('back');click('pr-dej');click('ask');check(!button('promise'),'no pledge to witness');
    click('record');m.byId.urban.gone=true;
    visit('jan');click('pr-dej');check(button('missing')?.disabled,'unavailable');
    m.byId.urban.gone=false;
    delete state.world.kraj;
    listenTo('rosa',true);visit('rosa');click('zeptat');
    check(PPVztahy.life('fortune_rosa').pubCard==='invited','Rosa');
    return PPKraj.get().chronicle;
}"""


class Stories(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw=sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
                                      args=['--disable-gpu','--disable-software-rasterizer'])
        cls.addClassCleanup(cls.browser.close)

    def start(self,lang):
        self.errors=[]
        p=self.browser.new_page(offline=True,service_workers='block',has_touch=True,is_mobile=True,
                                viewport={'width':320,'height':568},locale='cs-CZ')
        self.addCleanup(p.close)
        for pattern in ['https://**','http://**']:
            p.route(pattern,lambda r:r.abort())
        p.route_web_socket('**/*',lambda ws:ws.close())
        p.on('pageerror',lambda e:self.errors.append(e.stack))
        p.goto((HRA/'index.html').as_uri()+'?lang='+lang,timeout=90000,wait_until='domcontentloaded')
        p.evaluate(OPEN)
        p.evaluate(SETUP)
        return p

    def run_stories(self,lang):
        p=self.start(lang)
        p.locator('#ppCity [data-cmd=lide]').tap()
        p.locator('#ppCity [data-cmd=pr-kniha]').tap()
        self.assertIn('Castle' if lang=='en' else 'Zámek',p.locator('.bc-page').inner_text())
        p.locator('[data-tale=trh]').tap()
        p.locator('.bc-page [data-go=ela]').tap()
        p.wait_for_function("m.person?.id==='ela'",timeout=35000)
        p.locator('[data-cmd=pr-dej]').tap()
        p.locator('[data-tale=ask]').tap()
        self.assertIn('spring' if lang=='en' else 'jarní',p.locator('.bc-page').inner_text())
        self.assertFalse(p.evaluate("!!PPKraj.get().chronicle"))
        p.locator('[data-tale=record]').tap()
        self.assertTrue(p.evaluate("!!m.$('[data-go=sara]')"))
        self.assertEqual(p.evaluate(ROUTES),30)
        self.assertEqual(p.evaluate(CHECKS),{'vlak':{'heard':{'rosa':True},'pledge':'rosa'}})
        for width,height in [(320,568),(410,844),(844,390)]:
            p.set_viewport_size(dict(width=width,height=height))
            issues=p.evaluate("""()=>{
                const problems=[];
                const checkLayout=(id)=>{
                    const panel=m.$('article');
                    if(panel.scrollWidth>panel.clientWidth+2||panel.getBoundingClientRect().right>innerWidth+2)problems.push(id);
                };
                delete state.world.kraj;
                for(const o of m.people){
                    visit(o.id);checkLayout(o.id);
                    click('pr-dej');checkLayout(o.id);click('ask');checkLayout(o.id);
                    click('record');checkLayout(o.id);
                }
                return problems;
            }""")
            self.assertEqual(issues,[])
        self.assertEqual(self.errors,[])

    def test_preklad_pribehu(self):
        # Ověření všech textů včetně nepovinných témat a alternativních doslovů.
        p=self.browser.new_page(offline=True,service_workers='block')
        self.addCleanup(p.close)
        source=(HRA/'rez/kronika.js').read_text(encoding="utf-8")
        def lines(lang):
            p.evaluate('lang=>window.PP_LANG=lang',lang)
            p.evaluate(source)
            return p.evaluate("""() => Object.fromEntries(PPKronika.flatMap(s=>[
                [s.site+'-title',s.title],[s.site+'-dilemma',s.dilemma],
                ...Object.entries(s.cast).flatMap(([id,c])=>Object.keys(c)
                    .filter(k=>k!=='pay').map(k=>[id+'-'+k,c[k]]))
            ]))""")
        cs,en=lines('cs'),lines('en')
        self.assertGreaterEqual(len(cs),220)
        self.assertEqual(cs.keys(),en.keys())
        self.assertEqual([k for k in cs if not cs[k] or not en[k] or cs[k]==en[k]],[])

    def test_cs(self):
        self.run_stories('cs')

    def test_en(self):
        self.run_stories('en')


if __name__=='__main__':
    unittest.main()
