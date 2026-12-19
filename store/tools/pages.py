# Generates the store HTML pages (run once; output goes to public/)
import os
OUT = '/home/claude/store/public'
def page(fname, title, desc, pid, body, script, extra_head=''):
    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="stylesheet" href="/css/style.css?v=15">
<link rel="stylesheet" href="/css/store.css?v=15">
{extra_head}</head>
<body data-page="{pid}">
{body}
<script src="/js/config.js?v=15"></script>
<script src="/js/main.js?v=15"></script>
<script src="/js/store.js?v=15"></script>
{''.join(f'<script src="/js/{s}?v=15"></script>' for s in script)}
</body>
</html>
'''
    open(os.path.join(OUT, fname), 'w').write(html)

page('shop.html', 'Shop – airport self-service machines, software & parts | Travelgate',
 'Buy Travelgate Station A, Station B, the Travelgate Platform licence, services and original spare parts online. Search, filter and order for your airport.', 'shop', '''
<div class="page-head"><div class="container">
  <div class="crumbs"><a href="/">Home</a> › Shop</div>
  <h1>Travelgate online shop</h1>
  <p>Order machines, software licences, services and original spare parts for your airport. Prices are starting prices in EGP before 14 % VAT.</p>
</div></div>
<main class="store"><div class="container shop-grid">
  <aside class="filters" aria-label="Filters">
    <div class="grp"><h4>Category</h4><div id="f-cats"></div></div>
    <div class="grp"><h4>Availability</h4><label><input type="checkbox" id="f-stock"> In stock only</label></div>
    <div class="grp"><h4>Price (EGP)</h4>
      <div class="field"><input type="number" id="f-min" placeholder="Min" min="0" step="1000"></div>
      <div class="field"><input type="number" id="f-max" placeholder="Max" min="0" step="1000"></div>
    </div>
    <button class="btn btn-outline btn-sm" id="f-clear" type="button">Clear filters</button>
  </aside>
  <section style="padding:0">
    <div class="toolbar">
      <form class="search" id="f-search" role="search"><input type="search" id="f-q" placeholder="Search by name, part or SKU – e.g. printer, Station B, TG-P" maxlength="60" aria-label="Search the catalog"></form>
      <label>Sort <select id="f-sort">
        <option value="">Featured</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="name">Name A–Z</option><option value="newest">Newest</option>
      </select></label>
    </div>
    <p class="count" id="count"></p>
    <div class="products" id="grid"></div>
  </section>
</div></main>''', ['page-shop.js'])

page('product.html', 'Product | Travelgate shop', 'Travelgate product details, price, availability and specifications.', 'shop', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/">Home</a> › <a href="/shop">Shop</a> › <span id="crumb">Product</span></div></div></div>
<main class="store"><div class="container" id="pd"><p class="count">Loading…</p></div></main>''', ['page-product.js'])

page('cart.html', 'Your cart | Travelgate', 'Your Travelgate shopping cart.', 'shop', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/">Home</a> › <a href="/shop">Shop</a> › Cart</div><h1>Your cart</h1><p>Change quantities or remove items – the total updates at once. Your cart is saved while you move between pages and after you sign in.</p></div></div>
<main class="store"><div class="container two">
  <div class="box"><div id="items"><p class="count">Loading…</p></div></div>
  <div class="box"><h3>Order summary</h3><div id="sum"></div>
    <a class="btn btn-primary" style="width:100%;margin-top:14px" id="go-checkout" href="/checkout">Continue to checkout →</a>
    <a class="btn btn-light" style="width:100%;margin-top:8px" href="/shop">Continue shopping</a></div>
</div></main>''', ['page-cart.js'])

page('checkout.html', 'Checkout | Travelgate', 'Confirm your Travelgate order and choose how to pay.', 'shop', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/">Home</a> › <a href="/cart">Cart</a> › Checkout</div><h1>Checkout</h1><p>Confirm the delivery airport, choose how your organization pays and place the order.</p></div></div>
<main class="store"><div class="container two">
  <form class="box" id="co" novalidate>
    <div id="who" class="msg info"></div>
    <h3>1 · Delivery</h3>
    <div class="form-grid">
      <div class="field"><label for="airport">Airport that receives the order</label><input id="airport" required maxlength="120" placeholder="e.g. Cairo International Airport – Terminal 2"></div>
      <div class="field"><label for="po">Purchase-order number <small>(for purchase orders)</small></label><input id="po" maxlength="40" placeholder="e.g. PO-2026-1187"></div>
    </div>
    <div class="field"><label for="addr">Delivery address</label><input id="addr" required maxlength="200" placeholder="Street, city, country"></div>
    <div class="field"><label for="notes">Notes for our team <small>(optional)</small></label><textarea id="notes" rows="2" maxlength="400" placeholder="Site access, preferred installation dates…"></textarea></div>
    <h3>2 · Payment method</h3>
    <label class="pay-opt"><input type="radio" name="pm" value="CARD_TEST" checked><span><b>💳 Card – online payment gateway (TEST mode)</b><small>Visa / Mastercard through our sandbox gateway. No real money is taken. Paid at once.</small></span></label>
    <label class="pay-opt"><input type="radio" name="pm" value="BANK_TRANSFER"><span><b>🏦 Bank transfer</b><small>We send our bank details with the invoice. The order starts when finance confirms the transfer.</small></span></label>
    <label class="pay-opt"><input type="radio" name="pm" value="PURCHASE_ORDER"><span><b>🏛️ Government purchase order (net 30)</b><small>For public bodies: enter your PO number. Payment due 30 days after the invoice.</small></span></label>
    <div id="err" class="msg err"></div>
    <button class="btn btn-primary" id="place" type="submit" style="width:100%">Place order</button>
  </form>
  <div class="box"><h3>Your order</h3><div id="lines"></div><div id="sum"></div><a href="/cart" class="count">← Edit cart</a></div>
</div></main>''', ['page-checkout.js'])

page('pay.html', 'Secure payment (test) | Travelgate', 'Pay your Travelgate order with a test card.', 'shop', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/account">My account</a> › Payment</div><h1>Secure card payment</h1><p>Travelgate test payment gateway (sandbox).</p></div></div>
<main class="store"><div class="container two">
  <form class="box" id="payf" novalidate autocomplete="off">
    <div class="test-banner">🧪 <b>TEST MODE.</b> This is a sandbox gateway – no real money is taken and card numbers are never stored. Use a test card below.</div>
    <div class="field"><label for="card">Card number</label><input id="card" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242"></div>
    <div class="form-grid">
      <div class="field"><label for="exp">Expiry (MM/YY)</label><input id="exp" maxlength="5" placeholder="12/29"></div>
      <div class="field"><label for="cvc">CVC</label><input id="cvc" inputmode="numeric" maxlength="3" placeholder="123"></div>
    </div>
    <div id="err" class="msg err"></div>
    <button class="btn btn-primary" id="paybtn" style="width:100%" type="submit">Pay</button>
    <h4 style="margin-top:20px">Test cards</h4>
    <table class="testcards"><tr><td><code>4242 4242 4242 4242</code></td><td>Visa – approved</td></tr><tr><td><code>5555 5555 5555 4444</code></td><td>Mastercard – approved</td></tr><tr><td><code>4000 0000 0000 0002</code></td><td>Declined (insufficient funds)</td></tr></table>
    <p class="count">Any future expiry date and any 3-digit CVC.</p>
  </form>
  <div class="box"><h3>Order <span id="ono"></span></h3><div id="lines"></div><div id="sum"></div></div>
</div></main>''', ['page-pay.js'])

page('order.html', 'Order | Travelgate', 'Your Travelgate order status.', 'shop', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/account">My account</a> › Order</div><h1 id="title">Order</h1><p id="sub"></p></div></div>
<main class="store"><div class="container" id="od"><p class="count">Loading…</p></div></main>''', ['page-order.js'])

page('account.html', 'My account | Travelgate', 'Sign in or create a Travelgate customer account, see your profile and orders.', 'account', '''
<div class="page-head"><div class="container"><div class="crumbs"><a href="/">Home</a> › My account</div><h1 id="h">My account</h1><p id="hp">Sign in or create an account for your airport or organization.</p></div></div>
<main class="store"><div class="container" id="acc"><p class="count">Loading…</p></div></main>''', ['page-account.js'])

page('admin.html', 'Staff admin | Travelgate', 'Travelgate staff dashboard.', 'admin', '''
<div class="admin-wrap">
  <nav class="admin-nav" id="anav">
    <button data-t="overview" class="on">📈 Analytics</button><button data-t="orders">🧾 Orders</button><button data-t="products">📦 Products & stock</button>
    <button data-t="customers">👥 Customers (CRM)</button><button data-t="ops">🔗 Operations (ERP · SCM)</button><button data-t="audit">📜 Audit log</button>
  </nav>
  <div class="admin-main" id="amain"><p class="count">Loading…</p></div>
</div>''', ['page-admin.js'])

page('offer.html', 'Airport Pilot Bundle – self check-in & self-immigration in one terminal | Travelgate',
 'Run a 3-month pilot of airport self check-in, baggage drop and self-immigration: Station A + Station B + platform licence + installation & training. Save 150,000 EGP. Order online.', 'shop', '''
<section class="hero" style="padding:70px 0 60px;background:linear-gradient(135deg,#0f2c4c,#163d66);color:#dbe8f7">
  <div class="container pd" style="align-items:center">
    <div>
      <span class="eyebrow">Limited pilot offer · Q1 2027</span>
      <h1 style="color:#fff">Prove self-service at your airport in 3 months</h1>
      <p class="lead" style="color:#cfe0f3">The Airport Pilot Bundle gives one terminal everything it needs: Station A (self check-in &amp; baggage drop), Station B (self-immigration), the Travelgate Platform licence, installation and on-site training.</p>
      <p style="font-size:1.4rem;font-weight:800;color:#fff;margin:.4rem 0">2,750,000 EGP <small style="font-size:.95rem;font-weight:500;color:#cfe0f3;text-decoration:line-through">2,900,000 EGP</small></p>
      <p style="color:#9fb7d3">Save 150,000 EGP · before 14 % VAT · weekly pilot reports from the dashboard</p>
      <div class="btn-row"><button class="btn btn-gold" id="offer-add" type="button">🛒 Add the Pilot Bundle to cart</button><a class="btn btn-light" href="/product/pilot-bundle">See the details</a></div>
    </div>
    <div class="gallery" style="background:rgba(255,255,255,.06);border-radius:16px;display:grid;place-items:center;padding:20px"><img src="/images/products/pilot.svg" alt="Airport Pilot Bundle: Station A and Station B" style="max-height:340px"></div>
  </div>
</section>
<section><div class="container">
  <div class="grid-3" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px">
    <div class="card"><div class="icon">⏱️</div><h3>Shorter queues</h3><p>Passengers check in, drop bags and pass self-immigration alone – staff handle only the exceptions.</p></div>
    <div class="card"><div class="icon">🏛️</div><h3>Government in control</h3><p>On-premises platform, government-owned data, every remote session and update approved by you.</p></div>
    <div class="card"><div class="icon">📊</div><h3>Results you can show</h3><p>Weekly reports: passengers served, processing time, completion rate and device availability.</p></div>
  </div>
  <p class="center" style="margin-top:30px"><a class="btn btn-primary" href="/shop">Browse the whole catalog</a></p>
</div></section>''', ['page-offer.js'])

page('403.html', 'Access denied | Travelgate', 'Access denied.', '', '''
<main class="store"><div class="container center" style="padding:60px 0"><h1>🔒 Access denied</h1><p class="lead" style="margin:0 auto 20px">This area is only for authorized Travelgate staff. Your customer account cannot open it, and the attempt was written to the audit log.</p><a class="btn btn-primary" href="/account">Back to my account</a></div></main>''', [])
page('404.html', 'Page not found | Travelgate', 'Page not found.', '', '''
<main class="store"><div class="container center" style="padding:60px 0"><h1>Page not found</h1><p class="lead" style="margin:0 auto 20px">The page you asked for does not exist.</p><a class="btn btn-primary" href="/shop">Go to the shop</a></div></main>''', [])
print('pages ok')
