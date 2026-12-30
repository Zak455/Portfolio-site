# render film frames: several browsers, each with its own slice of time
import sys,asyncio,os
from pathlib import Path
from playwright.async_api import async_playwright
FPS=30;DUR=14.4;N=int(FPS*DUR);films=sys.argv[1:];W=3
async def main():
    async with async_playwright() as p:
        async def part(n,k):
            b=await p.chromium.launch(channel='msedge')
            pg=await b.new_page(viewport={'width':1280,'height':800});await pg.goto(Path(n+'.html').resolve().as_uri());await pg.wait_for_function('window.ok')
            for f in range(k*N//W,(k+1)*N//W):
                await pg.evaluate('t=>seek(t)',f/FPS);await pg.screenshot(path=f'fr/{n}/{f:04d}.jpg',type='jpeg',quality=94)
            await b.close()
        for n in films:os.makedirs('fr/'+n,exist_ok=True)
        await asyncio.gather(*[part(n,k) for n in films for k in range(W)])
asyncio.run(main())
