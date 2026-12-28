import sys, json, asyncio, time
from playwright.async_api import async_playwright
# usage: shot.py out_prefix  'name|js to run before drawing' ...
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2 if '-hi' in sys.argv[1] else 1.5)
        pg.on('console', lambda m: print('LOG', m.type, m.text[:600]) if m.type in('error','warning') else None); pg.on('pageerror', lambda e: print('ERR', str(e)[:900]))
        await pg.goto(__import__('os').environ.get('URL','http://localhost:8099/')+'?fresh&shot'+__import__('os').environ.get('Q','')); await pg.wait_for_function('window.G&&G.ready', timeout=120000)
        await pg.evaluate('G.dead=true; document.querySelector("#load")?.remove()')
        for a in sys.argv[2:]:
            n, js = a.split('|',1); t=time.time()
            r = await pg.evaluate('async()=>{const S=G.S,V=G.V;'+js+';V.dirty=true;V.winAt=0;for(let i=0;i<3;i++){V.dirty=true;V.shadowAt=0;V.draw(S,.5,performance.now()+i*500);} for(let i=0;i<30;i++)V.light(S);V.draw(S,.5,performance.now()+2000);G.ui.hud();G.ui.render();return V.r.info.render.triangles+" tris, "+V.r.info.render.calls+" calls, people "+V.pm.count+" cars "+V.cm.count}')
            if '-c' in sys.argv[1]:
                import base64; d=await pg.evaluate('G.V.canvas.toDataURL("image/jpeg",.9)'); open(f'{sys.argv[1]}{n}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
            else: await pg.screenshot(path=f'{sys.argv[1]}{n}.png'); print(n, r, round(time.time()-t,1),'s')
        await b.close()
asyncio.run(main())
