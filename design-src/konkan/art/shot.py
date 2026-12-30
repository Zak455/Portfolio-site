import sys,asyncio
from pathlib import Path
from playwright.async_api import async_playwright
# name w h scale full
async def main(jobs):
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='msedge')
        async def one(j):
            n,w,h,s,o=j.split(':');w=int(w);h=int(h)
            pg=await b.new_page(viewport={'width':w,'height':h or 900},device_scale_factor=float(s))
            await pg.goto(Path(n+'.html').resolve().as_uri());await pg.evaluate('document.fonts.ready');await pg.wait_for_timeout(300)
            await pg.screenshot(path=o+'.png',full_page=h==0);await pg.close()
        await asyncio.gather(*[one(j) for j in jobs]);await b.close()
asyncio.run(main(sys.argv[1:]))
