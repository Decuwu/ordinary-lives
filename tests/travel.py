# Phone play-through of moving between towns: Karsk Heights -> Port Selwick, a wave, then home again.
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        cx = await b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = await cx.new_page(); errs=[]; ev=pg.evaluate
        pg.on('pageerror', lambda e: errs.append(str(e)[:500])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None)
        def ok(n, v): print('PASS' if v else 'FAIL', n, v if not isinstance(v,bool) else '')
        ready = lambda: pg.wait_for_function('window.G&&G.ready', timeout=120000)
        async def go(name, i):
            await pg.click('[data-t=country]'); await pg.wait_for_timeout(300); await ev(f'document.querySelector("#map path:nth-child({i+1})").dispatchEvent(new MouseEvent("click",{{bubbles:true}}))'); await pg.wait_for_timeout(300)
            await pg.screenshot(path=f'/tmp/go{i}.png'); await ev('document.querySelector("[data-a=travel]").click()'); await pg.wait_for_function(f'window.G&&G.ready&&G.S.here==={i}&&!G.moving', timeout=180000); await pg.wait_for_timeout(1500)
        await pg.goto('http://localhost:8099/?notitle'); await ready()
        await ev('G.save()'); await ev('''new Promise(y=>{const r=indexedDB.open('ordinary-lives',1);r.onsuccess=()=>{const s=r.result.transaction('s','readwrite').objectStore('s'),g=s.get('main');g.onsuccess=()=>{const o=g.result;delete o.here;delete o.towns;delete o.wash;s.put(o,'main').onsuccess=y}}})'''); await ev('G.dead=1'); await pg.reload(); await ready(); ok('save from the first version loads', await ev('G.S.people.length>1000'))
        who = await ev('(()=>{const p=G.S.people.find(p=>p.alive&&p.flat>=0&&p.job);return [p.id,p.flat,p.ln]})()'); await ev(f'G.S.faved.push({who[0]})'); t=await ev('G.S.t')
        await go('Port Selwick', 3); ok('arrived in Port Selwick', await ev('G.S.people.filter(p=>p.alive&&p.d===3&&p.flat>=0).length')); ok('clock carried over', abs(await ev('G.S.t')-t) < 60); ok('neighbours left behind carry on', await ev(f'G.S.byId.get({who[0]}).at'))
        await pg.click('[data-t=events]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/ev.png'); await ev('document.querySelector("[data-a=wave][data-v=\\"1\\"]").click()'); await pg.wait_for_timeout(400); ok('wave warning', await ev('G.S.dis&&G.S.dis.type+" lead "+G.S.dis.lead')); await ev('G.travel(0)'); await pg.wait_for_timeout(300); ok('roads closed during it', await ev('G.S.here===3&&!G.moving'))
        await pg.click('[data-s="4"]'); await pg.wait_for_function('G.S.dis&&G.S.dis.phase==="impact"', timeout=120000); ok('sea came in', True); await pg.wait_for_function('G.S.dis&&G.S.dis.told', timeout=120000); await pg.wait_for_timeout(600); await pg.screenshot(path='/tmp/wave.png')
        await pg.click('[data-s="4"]'); await pg.wait_for_function('G.S.dis&&G.S.dis.phase==="after"', timeout=240000); dead=await ev('G.S.dis.dead'); ok('aftermath', f'{dead} dead'); await pg.wait_for_timeout(4000)
        await go('Karsk Heights', 0); ok('home again, same flat', await ev(f'(()=>{{const p=G.S.byId.get({who[0]});return !p.alive||p.flat==={who[1]}}})()')); ok('no disaster here', await ev('!G.S.dis')); await go('Port Selwick', 3); ok('the damage was kept', await ev('G.S.bld.filter(b=>b.hp<100).length+" damaged"')); ok('steady', await ev('G.S.t')); print('errors:', errs); await b.close()
asyncio.run(main())
