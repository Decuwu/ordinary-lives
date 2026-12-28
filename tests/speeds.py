# Every speed on a phone-sized page: what rate is really reached, no errors, and no flashing at the fast ones.
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        cx = await b.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = await cx.new_page(); errs=[]; ev=pg.evaluate
        pg.on('pageerror', lambda e: errs.append(str(e)[:400]))
        await pg.goto('http://localhost:8099/?fresh&shot&t=1'); await pg.wait_for_function('window.G&&G.ready', timeout=120000)
        await ev('G.V.span=200')
        for s in range(1, 7):
            await pg.click(f'[data-s="{s}"]'); await pg.wait_for_timeout(5000); await pg.screenshot(path=f'/tmp/s{s}.png')
            lum = await ev('''async()=>{const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d',{willReadFrequently:true}),o=[];for(let i=0;i<14;i++){await new Promise(r=>setTimeout(r,180));g.drawImage(document.querySelector('#c'),0,0,8,8);const d=g.getImageData(0,0,8,8).data;let t=0;for(let k=0;k<d.length;k+=4)t+=d[k]+d[k+1]+d[k+2];o.push(t/192|0)}return o}''')
            print(s, 'true rate', round(await ev('G.trueRate'), 3), 'min/s, bar:', (await ev('document.querySelector("#dock").innerText')).split('\n')[0], '| brightness', lum, 'biggest step', max(abs(a-b) for a,b in zip(lum, lum[1:])))
        print('errors', errs); await b.close()
asyncio.run(main())
