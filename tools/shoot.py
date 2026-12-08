# Screenshot pages at mobile + desktop. Usage: python3 tools/shoot.py out_dir path1 path2 ...
import sys, asyncio, subprocess, time
from playwright.async_api import async_playwright
out=sys.argv[1]; paths=sys.argv[2:]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for vw,vh,tag,full in [(390,844,'m',True),(1440,900,'d',True)]:
            ctx=await b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=1)
            pg=await ctx.new_page()
            errs=[]
            pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            for path in paths:
                await pg.goto('http://localhost:8081'+path, wait_until='networkidle')
                # trigger lazy images
                h=await pg.evaluate('document.body.scrollHeight')
                for y in range(0,h,700):
                    await pg.evaluate(f'window.scrollTo(0,{y})'); await pg.wait_for_timeout(60)
                await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(400)
                name=(path.strip('/').replace('/','_') or 'home')
                await pg.screenshot(path=f'{out}/{name}-{tag}.png', full_page=full)
            if errs: print(tag,'ERRORS',set(errs))
            await ctx.close()
        await b.close()
asyncio.run(main())
