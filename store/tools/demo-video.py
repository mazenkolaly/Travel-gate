"""Records the backup demo video of a complete purchase (chatbot -> order -> test payment -> staff).
Start the store with clean data (reset-demo-data.bat), then: python tools/demo-video.py <output folder>
Needs: pip install playwright && playwright install chromium, and ffmpeg."""
import asyncio, base64, os, subprocess, sys, time
from playwright.async_api import async_playwright
OUT = sys.argv[1]; B = 'http://localhost:3100'; FR = os.path.join(OUT, 'frames'); os.makedirs(FR, exist_ok=True)
INIT = r"""
(() => { if (window.__dv) return; window.__dv = 1;
 const boot = () => {
  const st = document.createElement('style'); st.textContent = `
   #dvc{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:transform .55s cubic-bezier(.3,.7,.2,1)}
   #dvr{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:4px solid #12b5a6;z-index:2147483646;pointer-events:none;opacity:0}
   #dvr.go{animation:dvr .5s ease-out} @keyframes dvr{0%{opacity:1;transform:scale(.3)}100%{opacity:0;transform:scale(1.4)}}
   #dvt{position:fixed;left:24px;bottom:22px;max-width:560px;border:2px solid #12b5a6;background:#0b1e3a;color:#fff;font:600 20px/1.35 Inter,Arial,sans-serif;padding:13px 20px;border-radius:12px;z-index:2147483645;pointer-events:none;box-shadow:0 8px 26px #0005}
   #dvt b{color:#5fe3d5;margin-right:9px}`;
  document.documentElement.appendChild(st);
  const c = document.createElement('div'); c.id='dvc'; c.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-7 1 4 7-3 1.6-4-7-5 5z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>';
  const r = document.createElement('div'); r.id='dvr'; const t = document.createElement('div'); t.id='dvt'; t.style.display='none';
  document.documentElement.append(c, r, t);
  const g = k => { try { return sessionStorage.getItem(k) } catch(e) { return null } };
  const pos = JSON.parse(g('dvp') || '[640,380]'); c.style.transition='none'; c.style.transform=`translate(${pos[0]}px,${pos[1]}px)`; c.offsetWidth; c.style.transition='';
  window.__cap = h => { sessionStorage.setItem('dvt', h||''); t.innerHTML = h||''; t.style.display = h ? '' : 'none'; }; __cap(g('dvt'));
  window.__mv = (x,y) => { sessionStorage.setItem('dvp', JSON.stringify([x,y])); c.style.transform=`translate(${x}px,${y}px)`; };
  window.__ck = (x,y) => { r.style.left=x+'px'; r.style.top=y+'px'; r.classList.remove('go'); r.offsetWidth; r.classList.add('go'); };
 };
 document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot(); })();"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        cx = await b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1.5, bypass_csp=True)
        await cx.add_init_script(INIT); pg = await cx.new_page(); pg.on('pageerror', lambda e: print('ERR', e))
        frames = []; cdp = await cx.new_cdp_session(pg)
        def on(f):
            n = len(frames); frames.append(f['metadata']['timestamp']); open(f'{FR}/{n:05d}.jpg', 'wb').write(base64.b64decode(f['data']))
            asyncio.ensure_future(cdp.send('Page.screencastFrameAck', {'sessionId': f['sessionId']}))
        cdp.on('Page.screencastFrame', on)
        W = pg.wait_for_timeout; marks = []
        async def cap(n, h): marks.append((time.time(), h)); await pg.evaluate('h=>__cap(h)', f'<b>{n}</b>{h}' if n else h)
        async def go(loc, dx=.5):
            loc = loc.first; await loc.wait_for(state='visible', timeout=15000)
            await loc.evaluate("e=>{const r=e.getBoundingClientRect(); if(!e.closest('.tgc')&&(r.top<90||r.bottom>innerHeight-90)) scrollTo({top:scrollY+r.top-innerHeight/2+r.height/2,behavior:'smooth'})}"); await W(650)
            q = await loc.bounding_box(); x, y = q['x'] + q['width'] * dx, q['y'] + q['height'] / 2
            await pg.evaluate('([x,y])=>__mv(x,y)', [x, y]); await W(700); return x, y
        async def click(loc, after=900, dx=.5):
            x, y = await go(loc, dx); await pg.evaluate('([x,y])=>__ck(x,y)', [x, y]); await W(160); await loc.first.click(); await W(after)
            try: await pg.wait_for_load_state('load', timeout=6000)
            except Exception: pass
        async def typ(loc, s, d=45): await click(loc, 150, .3); await loc.first.press_sequentially(s, delay=d); await W(250)
        async def scroll(y, w=1500): await pg.evaluate("y=>scrollTo({top:y,behavior:'smooth'})", y); await W(w)
        L = pg.locator
        await pg.goto(B + '/'); await W(2500)
        await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'everyNthFrame': 1})
        await cap('', 'Travelgate E-Business Store – a complete purchase in test mode'); await W(3500)
        await click(L('nav.main a', has_text='Shop'), 1800)
        await cap('1', 'Ask the assistant first'); await click(L('.tgc-launch'), 1500)
        for q, w in [('What is Station A?', 4200), ('How much is it with VAT?', 3800), ('Can I get a refund?', 4500)]:
            await typ(L('.tgc-input input'), q); await L('.tgc-input input').first.press('Enter'); await W(w)
        await click(L('.tgc-close'), 700)
        await cap('2', 'Search the shop for Station A'); await typ(L('header input[type=search]'), 'Station A', 70); await L('header input[type=search]').first.press('Enter'); await W(2200)
        await cap('3', 'Open the product: price, specifications, delivery time'); await click(L('#grid a[href="/product/station-a"]').first, 2200); await scroll(420, 2500); await scroll(0, 900)
        await cap('4', 'Add it to the cart'); await click(L('#add'), 1600); await click(L('header a.hdr-cart').or_(L('header a[href="/cart"]')), 1500)
        await cap('5', 'Cart: subtotal, 14 % VAT and total'); await go(L('#sum')); await W(2600)
        await cap('6', 'Before paying: the Privacy Policy – what data is kept and why'); await click(L('footer a', has_text='Privacy'), 2600)
        for h in ('/privacy', '/refund'):
            assert h in pg.url, pg.url
            await pg.screenshot(path=OUT + h + '.png')
            H = await pg.evaluate("document.querySelector('footer').getBoundingClientRect().top+scrollY-innerHeight")
            for k in (1, 2, 3): await scroll(H * k / 3, 2600)
            if h == '/privacy': await cap('7', 'Refund & Cancellation Policy – when the customer gets the money back'); await click(L('footer a', has_text='Refund'), 2600)
        await scroll(0, 900); await click(L('header a.hdr-cart').or_(L('header a[href="/cart"]')), 1500)
        await click(L('#go-checkout'), 1500)
        await cap('8', 'Sign in as the airport buyer'); await typ(L('#le'), 'buyer@cairo-airport.test', 30); await typ(L('#lp'), 'Buyer#2026test', 30); await click(L('#login button.btn-primary').or_(L('#login button[type=submit]')), 2200)
        if '/checkout' not in pg.url: await pg.goto(B + '/checkout'); await W(1200)
        await cap('9', 'Checkout: delivery airport and payment method'); await typ(L('#airport'), 'Cairo International Airport – Terminal 2', 28); await typ(L('#addr'), 'Airport Road, Heliopolis, Cairo', 28)
        await click(L('input[value=CARD_TEST]'), 900, .5); await go(L('.agree')); await W(1400); await click(L('#place'), 2200)
        await cap('10', 'Pay with a test Visa card – no real money'); await W(900); await typ(L('#card'), '4242424242424242', 70); await typ(L('#exp'), '1229', 90); await typ(L('#cvc'), '123', 90); await click(L('#paybtn'), 2800)
        no = pg.url.split('/order/')[-1].split('?')[0]; print('order', no, pg.url)
        await cap('11', 'Order confirmed and paid – invoice and delivery date created'); await W(3200); await scroll(380, 3200); await scroll(0, 700)
        await cap('12', 'The customer follows it in My account'); await click(L('#hdr-account'), 2800)
        await cx.clear_cookies(); await pg.goto(B + '/account?next=/admin'); await W(900)
        await cap('13', 'Staff side: sign in to the admin dashboard'); await typ(L('#le'), 'admin@travelgate.test', 30); await typ(L('#lp'), 'Admin#2026test', 30); await click(L('#login button.btn-primary').or_(L('#login button[type=submit]')), 3200)
        if '/admin' not in pg.url: await pg.goto(B + '/admin'); await W(1500)
        await cap('14', 'The same order reaches staff with its payment, invoice and shipment'); await click(L('#anav >> text=Orders'), 1500); await typ(L('#oq'), no, 40); await L('#oq').press('Enter'); await W(1300); await click(L('#olist tr[data-no]'), 3500)
        await pg.screenshot(path=OUT + '/drawer.png')
        b2 = L('#adv button')
        print('move buttons', await b2.count())
        if await b2.count(): await cap('15', 'Staff move it to “Being prepared”'); await click(b2.last, 3200)
        await cap('', 'Done: question → order → test payment → delivery'); await W(3500)
        await pg.evaluate('document.body.style.outline="0"'); await cdp.send('Page.stopScreencast'); await W(300); end = time.time(); await b.close()
    with open(OUT + '/list.txt', 'w') as f:
        for i, t in enumerate(frames):
            d = (frames[i + 1] if i + 1 < len(frames) else max(end, t + .5)) - t
            f.write(f"file 'frames/{i:05d}.jpg'\nduration {max(d, .001):.4f}\n")
        f.write(f"file 'frames/{len(frames) - 1:05d}.jpg'\n")
    print(len(frames), 'frames', round(end - frames[0]), 's'); [print(round(t - frames[0]), h) for t, h in marks]
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', OUT + '/list.txt', '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-movflags', '+faststart', OUT + '/demo.mp4'], check=True)
asyncio.run(main())
