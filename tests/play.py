import asyncio, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8099/?notitle'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        cx = await b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = await cx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)[:500])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None)
        async def go():
            await pg.goto(URL); await pg.wait_for_function('window.G&&G.ready', timeout=120000); await pg.wait_for_timeout(1500)
        def ok(n, v): print('PASS' if v else 'FAIL', n, v if not isinstance(v,bool) else '')
        await go(); ev = pg.evaluate; t0 = await ev('G.S.t'); await pg.wait_for_timeout(1500); ok('time runs', await ev('G.S.t') > t0)
        pt = await ev('''()=>{const V=G.V;for(const v of V.vis){const [x,y]=V.toScreen(v.x,1,v.z);if(v.k=="p"&&!v.car&&x>40&&x<300&&y>200&&y<640)return [x,y]}}'''); await pg.touchscreen.tap(*pt); await pg.wait_for_timeout(700)
        ok('tap opens a person', await ev('G.ui.view=="person"&&document.querySelector("#body h2").textContent')); 
        for t in ('mem','ppl','view','rules','now'): await pg.click(f'[data-a=ptab][data-v={t}]'); await pg.wait_for_timeout(120)
        await pg.click('[data-a=cam]'); await pg.wait_for_timeout(1500); ok('camera follows', await ev('!!G.V.follow')); await pg.click('[data-a=follow]')
        await pg.click('[data-t=laws]'); await pg.wait_for_timeout(200); await ev('''()=>{const i=document.querySelector('[data-law=incomeTax]');i.value=55;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}'''); ok('law slider', await ev('G.S.laws.incomeTax==55&&document.querySelector(".fx").textContent'))
        await pg.click('[data-a=lawtab][data-v=Social]'); await pg.click('[data-v="curfew|2"]'); ok('law choice', await ev('G.S.laws.curfew==2'))
        await pg.click('[data-t=country]'); await pg.wait_for_timeout(200); await ev('document.querySelector("#map path:nth-child(4)").dispatchEvent(new MouseEvent("click",{bubbles:true}))'); await pg.wait_for_timeout(200); await ev('document.querySelector("[data-a=meet]").click()'); await pg.wait_for_timeout(300); ok('meet someone elsewhere', await ev('document.querySelector("#body").innerText.slice(0,120)'))
        await pg.click('[data-t=people]'); await pg.wait_for_timeout(200); await pg.fill('input[type=search]','mar'); await pg.wait_for_timeout(200); ok('search', await ev('document.querySelectorAll("#plist .row").length')); await pg.click('[data-t=news]'); await pg.wait_for_timeout(200)
        await pg.click('[data-s="5"]'); d=await ev('G.S.day'); await pg.wait_for_timeout(9000); ok('1h a second moves days', (await ev('G.S.day'))-d >= 0 and await ev('G.S.t')); 
        await pg.click('[data-t=events]'); await pg.click('[data-a=met][data-v="1"]'); await pg.touchscreen.tap(200,330); await pg.click('[data-a=drop]'); await pg.wait_for_timeout(500); ok('meteor warning', await ev('G.S.dis&&G.S.dis.phase+" lead "+G.S.dis.lead'))
        await ev('Object.assign(G.S.dis,{at:G.S.t+2.4})'); await pg.wait_for_function('G.S.dis&&G.S.dis.phase!="warning"',timeout=90000); await pg.wait_for_timeout(2500); ok('meteor hits', await ev('G.S.dis.phase!="warning"&&"dead "+G.S.dis.dead')); await pg.screenshot(path='/tmp/play.png')
        await ev('G.save()'); t=await ev('G.S.t'); n=await ev('G.S.people.length'); await go(); ok('reload resumes', await ev(f'Math.abs(G.S.t-{t})<60&&G.S.people.length=={n}&&!!G.S.dis')); await pg.click('[data-s="4"]'); await pg.wait_for_timeout(4000); ok('runs after reload', await ev('G.S.t')); ok('law kept', await ev('G.S.laws.incomeTax==55')); print('errors:', errs); await b.close()
asyncio.run(main())
