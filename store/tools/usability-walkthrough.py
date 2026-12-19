"""Usability task walkthrough for the Travelgate store.
Start the store first (start-store.bat), then: pip install playwright && playwright install chromium && python tools/usability-walkthrough.py
Runs the 5 test tasks on a desktop (1366 px) and a phone (390 px) screen, counts actions and estimates user time with the
Keystroke-Level Model. Results: tools/usability-results/results.json + screenshots. Note: it places 2 test orders and creates 2 accounts;
run reset-demo-data.bat afterwards for clean demo data."""
import asyncio, json, time, random, os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'usability-results'); os.makedirs(OUT, exist_ok=True)
from playwright.async_api import async_playwright
B='http://127.0.0.1:3100'
# KLM operators (Card, Moran & Newell): M=1.35 mental, P=1.1 point, B=0.2 click, H=0.4 homing, K=0.28 per key (average typist)
class Run:
  def __init__(s,pg,shot): s.pg=pg; s.act=0; s.klm=0.0; s.sys=0.0; s.notes=[]; s.shot=shot; s.n=0
  async def wait(s,ms=500):
    t=time.time()
    try: await s.pg.wait_for_load_state('load',timeout=8000)
    except: pass
    s.sys+=time.time()-t; await s.pg.wait_for_timeout(ms)
  async def click(s,loc,ms=500):
    await loc.first.scroll_into_view_if_needed(); await loc.first.click(); s.act+=1; s.klm+=1.35+1.1+0.2; await s.wait(ms)
  async def type(s,loc,text,enter=False):
    await loc.first.click(); await loc.first.fill(text); s.act+=1; s.klm+=1.35+1.1+0.2+0.4+0.28*len(text)
    if enter: await loc.first.press('Enter'); s.klm+=0.28; await s.wait(700)
  async def snap(s,name):
    s.n+=1; await s.pg.screenshot(path=os.path.join(OUT,f'{s.shot}_{name}.png'))
async def task(b, vp, name, fn, login=None):
  ctx=await b.new_context(viewport=vp, is_mobile=vp['width']<500, has_touch=vp['width']<500); pg=await ctx.new_page()
  errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
  if login:
    await pg.goto(B+'/account'); await pg.wait_for_timeout(700); await pg.fill('#le',login[0]); await pg.fill('#lp',login[1]); await pg.click('#login button'); await pg.wait_for_timeout(1200)
  await pg.goto(B+'/'); await pg.wait_for_timeout(1500)
  r=Run(pg,('m' if vp['width']<500 else 'd')+'_'+name)
  ok=False
  try: ok=await fn(r,pg)
  except Exception as e: r.notes.append('FAILED: '+str(e)[:160])
  await r.snap('end'); await ctx.close()
  return dict(task=name, device='phone 390px' if vp['width']<500 else 'desktop 1366px', success=bool(ok), actions=r.act, klm_s=round(r.klm,1), system_s=round(r.sys,1), est_s=round(r.klm+r.sys), notes=r.notes+errs)
async def search(r,pg):
  box=pg.locator('header input[type=search]')
  if not await box.first.is_visible():
    r.notes.append('Search box not visible'); return False
  await r.type(box,'maintenance',enter=True)
  await r.snap('results')
  await r.click(pg.locator('#grid a', has_text='Station B').filter(has_text='Maintenance'))
  t=await pg.inner_text('#pd'); return 'maintenance' in t.lower() and 'station b' in t.lower() and 'EGP' in t
async def cart(r,pg):
  for slug in ['bag-tag-rolls','boarding-pass-paper']:
    await pg.goto(B+'/product/'+slug); await pg.wait_for_timeout(700)
    if not await pg.locator('#add').count():
      await pg.goto(B+'/shop'); await pg.wait_for_timeout(500); r.notes.append('slug '+slug+' missing')
    await pg.click('#add'); await pg.wait_for_timeout(500)
  await r.click(pg.locator('header a.hdr-cart').or_(pg.locator('a[href="/cart"]')))
  before=await pg.inner_text('#sum')
  await r.click(pg.locator('#items [data-d="1"]'),700)
  mid=await pg.inner_text('#sum'); await r.snap('qty')
  rm=pg.locator('#items [data-rm]')
  await r.click(rm,700)
  after=await pg.inner_text('#sum')
  if before==mid: r.notes.append('Total did not change after +')
  return before!=mid and mid!=after
async def register(r,pg):
  await r.click(pg.locator('#hdr-account'))
  await r.click(pg.locator('[data-tab=register]'))
  em='tester%d@hurghada-airport.test'%random.randint(1000,99999)
  await r.type(pg.locator('#rn'),'Omar Khaled'); await r.type(pg.locator('#rj'),'IT Manager'); await r.type(pg.locator('#ro'),'Hurghada International Airport')
  await r.type(pg.locator('#re'),em); await r.type(pg.locator('#rph'),'+20 100 123 4567')
  await r.type(pg.locator('#rp'),'short'); 
  m=await pg.inner_text('#pwmeter'); r.notes.append('Weak password shown live: "'+m.strip()[:60]+'"')
  await r.type(pg.locator('#rp'),'Hurghada2026x'); await r.type(pg.locator('#rp2'),'Hurghada2026x')
  await r.click(pg.locator('#register button.btn-primary'),1200)
  await r.snap('done'); t=await pg.inner_text('main'); return 'ready' in t.lower() or 'my orders' in t.lower()
async def buy_po(r,pg):
  if not await pg.locator('nav.main a').first.is_visible(): await r.click(pg.locator('.menu-btn'))
  await r.click(pg.locator('nav.main a', has_text='Shop'))
  await r.click(pg.locator('#grid a[href="/product/station-b"]').filter(has_text='Station B'))
  await r.click(pg.locator('#add')); await r.click(pg.locator('a[href="/cart"]').last)
  await r.click(pg.locator('#go-checkout'),900)
  await r.type(pg.locator('#airport'),'Cairo International Airport – Terminal 2'); await r.type(pg.locator('#addr'),'Airport Road, Heliopolis, Cairo')
  await r.click(pg.locator('input[value=PURCHASE_ORDER]'))
  await r.click(pg.locator('#place'),900)
  e=await pg.inner_text('#err') if await pg.locator('#err').count() else ''
  if e.strip(): r.notes.append('Message when PO number missing: "'+e.strip()[:90]+'"'); await r.type(pg.locator('#po'),'PO-CAI-2026-117'); await r.click(pg.locator('#place'),1200)
  await pg.wait_for_timeout(1500); await r.snap('done'); t=await pg.inner_text('body'); r.notes.append('ordered: '+('Station B' if 'Station B' in t else '?')+', PO shown: '+str('PO-CAI-2026-117' in t)); return '/order/TG-' in pg.url and 'PO-CAI-2026-117' in t and 'Station B' in t
async def status(r,pg):
  await r.click(pg.locator('#hdr-account'))
  await r.click(pg.locator('#t-orders tr[data-no]'),900)
  await r.snap('order'); t=await pg.inner_text('main')
  return any(w in t for w in ['Waiting','Paid','Being prepared','Shipped','Delivered','Cancelled','Status'])
async def main():
  out=[]
  async with async_playwright() as p:
    b=await p.chromium.launch()
    L=('buyer@cairo-airport.test','Buyer#2026test')
    for vp in [{'width':1366,'height':860},{'width':390,'height':844}]:
      out.append(await task(b,vp,'search',search))
      out.append(await task(b,vp,'cart',cart))
      out.append(await task(b,vp,'register',register))
      out.append(await task(b,vp,'buy_po',buy_po,login=L))
      out.append(await task(b,vp,'status',status,login=L))
    await b.close()
  json.dump(out,open(os.path.join(OUT,'results.json'),'w'),indent=1)
  for o in out: print(o)
asyncio.run(main())
