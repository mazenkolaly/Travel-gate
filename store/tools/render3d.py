import asyncio, json, base64, sys
from playwright.async_api import async_playwright
OUT = '/home/claude/rep2/img/'
JOBS = [('A', 1, 2000, 1500, 38, 16, 'stationA_exploded'), ('A', 0, 1600, 1100, 38, 12, 'stationA_assembled'),
        ('B', 1, 1500, 1700, 35, 16, 'stationB_exploded'), ('B', 0, 1000, 1300, 30, 10, 'stationB_assembled')]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page()
        pg.on('console', lambda m: print('console', m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: print('err', e))
        meta = {}
        for s, k, w, h, az, el, name in JOBS:
            await pg.goto(f'http://127.0.0.1:8099/tools/render3d.html?s={s}&k={k}&w={w}&h={h}&az={az}&el={el}')
            await pg.wait_for_function('window.RESULT', timeout=120000)
            r = await pg.evaluate('window.RESULT')
            open(OUT + name + '.png', 'wb').write(base64.b64decode(r['png'].split(',')[1]))
            meta[name] = r['pts']; print(name, len(r['pts']))
        json.dump(meta, open(OUT + 'stations3d.json', 'w'), indent=1)
        await b.close()
asyncio.run(main())
