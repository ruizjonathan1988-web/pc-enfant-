import sys,asyncio
from playwright.async_api import async_playwright
async def main(ts,out):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files'])
        pg=await b.new_page(viewport={'width':1600,'height':900})
        await pg.goto('file:///tmp/lutins/m.html'); await pg.evaluate('document.fonts.ready')
        for i,t in enumerate(ts):
            await pg.evaluate(f'rendu({t})')
            await pg.screenshot(path=out%i,type='jpeg',quality=92)
        await b.close()
mode=sys.argv[1]
if mode=='test': asyncio.run(main([4.3,5.3,5.75,7],'/tmp/lutins/t%d.jpg'))
else: asyncio.run(main([i/30 for i in range(int(15*30))],'/tmp/lutins/v/%04d.jpg'))
