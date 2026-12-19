"""Make the report screenshots: recommendation views (32, 33) and cropped copies c_*.png of every shot."""
import asyncio, glob, os
from PIL import Image
from playwright.async_api import async_playwright
BASE='http://127.0.0.1:3100'; OUT='/home/claude/shots'
H={'01_home':1500,'05_product':1150,'10_checkout':980,'12_order_confirm':1000,'17_admin_analytics':1500,'24_admin_ops':1100,'26_offer':1150,'33_recs_cart':860}
async def recs():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1366,'height':860})
        await pg.goto(BASE+'/product/station-a'); await pg.wait_for_timeout(1500)
        await pg.get_by_text('Recommended with this product').scroll_into_view_if_needed(); await pg.evaluate("window.scrollBy(0,-60)"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{OUT}/32_recs_product.png')
        await pg.click('#add'); await pg.wait_for_timeout(600)
        await pg.goto(BASE+'/cart'); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/33_recs_cart.png', full_page=True)
        await b.close()
asyncio.run(recs())
for f in sorted(glob.glob(OUT+'/[0-9][0-9]_*.png')):
    n=os.path.basename(f)[:-4]
    if n.startswith(('29_','30_','31_')): continue
    im=Image.open(f); h=min(im.height, H.get(n,860)); im.crop((0,0,im.width,h)).save(f'{OUT}/c_{n}.png')
print('ok')
