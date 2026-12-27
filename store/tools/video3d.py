# Renders the Station A / B 3D videos: python3 tools/video3d.py A|B  (store served on :8099)
import asyncio, base64, os, sys, time, subprocess
from playwright.async_api import async_playwright
S = sys.argv[1]; FPS = 30; LEN = 12; W, H = 1280, 1000
D = f'/home/claude/vid{S}'; os.makedirs(D, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(); pg.on('pageerror', lambda e: print('err', e))
        az = 35 if S == 'A' else 30
        await pg.goto(f'http://127.0.0.1:8099/tools/video3d.html?s={S}&w={W}&h={H}&az={az}&el=14')
        await pg.wait_for_function('window.READY', timeout=120000)
        n = int(sys.argv[2]) if len(sys.argv) > 2 else FPS * LEN; t0 = time.time()
        for i in range(n):
            d = await pg.evaluate(f'window.frame({i / FPS})')
            open(f'{D}/f{i:04d}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
            if i % 60 == 0: print(S, i, round(time.time() - t0, 1), flush=True)
        await b.close()
asyncio.run(main())
