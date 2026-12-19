(function () {
  var main = document.getElementById("amain");
  var PM = { CARD_TEST: "Card (test)", BANK_TRANSFER: "Bank transfer", PURCHASE_ORDER: "Purchase order" };
  var state = { days: 30, sample: "1" };
  var tabs = { overview: overview, orders: orders, products: products, customers: customers, ops: ops, audit: audit };
  document.getElementById("anav").addEventListener("click", function (e) {
    var t = e.target.dataset.t; if (!t) return;
    document.querySelectorAll("#anav button").forEach(function (b) { b.classList.toggle("on", b.dataset.t === t); });
    location.hash = t; tabs[t]();
  });
  var start = (location.hash || "#overview").slice(1); if (!tabs[start]) start = "overview";
  document.querySelector('#anav [data-t="' + start + '"]').click();

  function drawer(html) {
    closeDrawer();
    var sh = document.createElement("div"); sh.className = "shade"; sh.onclick = closeDrawer;
    var d = document.createElement("div"); d.className = "drawer"; d.innerHTML = '<button class="x" aria-label="Close">✕</button>' + html;
    d.querySelector(".x").onclick = closeDrawer;
    document.body.appendChild(sh); document.body.appendChild(d); return d;
  }
  function closeDrawer() { document.querySelectorAll(".drawer,.shade").forEach(function (x) { x.remove(); }); }

  // ---------------- Analytics ----------------
  function overview() {
    main.innerHTML = '<p class="count">Loading…</p>';
    api("GET", "/admin/analytics?days=" + state.days + "&sample=" + state.sample).then(function (a) {
      var k = a.kpi;
      var topCamp = a.campaign.filter(function (c) { return c.campaign !== "No campaign"; })[0];
      var base = a.campaign.filter(function (c) { return c.campaign === "No campaign"; })[0];
      var cr = function (c) { return c && c.visitors ? Math.round(c.orders / c.visitors * 1000) / 10 : 0; };
      main.innerHTML =
        '<div class="toolbar"><h2 style="margin:0">Sales analytics</h2><div class="inline-form">' +
          '<label>Period <select id="days">' + [7, 30, 60, 90].map(function (d) { return '<option value="' + d + '"' + (d === a.days ? " selected" : "") + ">Last " + d + " days</option>"; }).join("") + "</select></label>" +
          '<label><input type="checkbox" id="sample"' + (a.include_sample ? " checked" : "") + "> Include sample data</label></div></div>" +
        (a.include_sample ? '<div class="sample-note">🧪 <b>Sample data:</b> ' + a.sample_rows + " orders and their visits were generated for the demo (marked “sample”). Untick the box to see only real orders placed on the site.</div>" : "") +
        '<div class="kpis">' +
          kpi(egp(k.revenue), "Revenue (paid orders)", "Booked incl. pending: " + egp(k.booked)) +
          kpi(k.orders, "Orders", k.paid_orders + " paid") +
          kpi(k.conversion + " %", "Order conversion", "visitors who ordered ÷ visitors") +
          kpi(egp(k.aov), "Average order value", "booked ÷ orders") +
          kpi(k.visitors, "Visitors", "unique visitors") +
          kpi(k.buyers, "Customers who ordered", k.new_customers + " new accounts") +
          kpi(k.abandoned_carts, "Carts left without an order", k.cart_abandon_rate + " % of carts") +
          kpi(k.repeat_rate + " %", "Repeat customers", k.repeat_customers + " ordered more than once") +
        "</div>" +
        '<div class="insight"><b>What the numbers say:</b> ' + insight(k, a.funnel, topCamp, base, cr) + "</div>" +
        '<div class="cards2"><div class="box"><h3>Visitors and orders per day</h3>' + lineChart(a.daily) + "</div>" +
          '<div class="box"><h3>Conversion funnel</h3>' + bars(a.funnel.map(function (f) { return [f[0], f[1], f[1]]; }), a.funnel[0][1]) + "</div></div>" +
        '<div class="cards2"><div class="box"><h3>Revenue by category</h3>' + bars(a.byCategory.map(function (c) { return [c.category, c.revenue, egp(c.revenue)]; })) + "</div>" +
          '<div class="box"><h3>Top products (units)</h3>' + bars(a.topProducts.map(function (p) { return [p.name, p.units, p.units + " units"]; })) + "</div></div>" +
        '<div class="cards2"><div class="box"><h3>Campaign results</h3><table class="list"><thead><tr><th>Campaign</th><th class=right>Visitors</th><th class=right>Orders</th><th class=right>Conversion</th></tr></thead><tbody>' +
          a.campaign.map(function (c) { return "<tr><td>" + esc(c.campaign) + "</td><td class=right>" + c.visitors + "</td><td class=right>" + c.orders + "</td><td class=right>" + cr(c) + " %</td></tr>"; }).join("") + "</tbody></table></div>" +
          '<div class="box"><h3>Orders by status · low stock</h3>' + a.byStatus.map(function (s) { return badge(s.status, s.label + " · " + s.n) + " "; }).join("") +
          '<h4 style="margin-top:16px">Low stock (≤ 3)</h4>' + (a.lowStock.length ? a.lowStock.map(function (p) { return "<div>" + (p.stock ? "🟠" : "🔴") + " " + esc(p.name) + " – <b>" + p.stock + "</b></div>"; }).join("") : "<p class=count>None</p>") + "</div></div>";
      document.getElementById("days").onchange = function () { state.days = Number(this.value); overview(); };
      document.getElementById("sample").onchange = function () { state.sample = this.checked ? "1" : "0"; overview(); };
    }).catch(err);
  }
  function kpi(v, l, h) { return '<div class="kpi"><div class="v">' + v + '</div><div class="l">' + esc(l) + '</div><div class="h">' + esc(h || "") + "</div></div>"; }
  function insight(k, f, camp, base, cr) {
    var s = "";
    if (k.visitors) s += k.conversion + " % of visitors placed an order (" + f[3][1] + " of " + k.visitors + "). ";
    if (k.carts) s += k.cart_abandon_rate + " % of the visitors who added something to the cart left without ordering – most of them stop at checkout. ";
    if (k.cart_abandon_rate > 50) s += "<b>Action:</b> show the delivery time, VAT and the purchase-order option already in the cart, and send a reminder e-mail to signed-in customers who leave a cart. ";
    if (camp && base) s += "The “" + esc(camp.campaign) + "” campaign converts at " + cr(camp) + " % against " + cr(base) + " % without a campaign" + (cr(camp) > cr(base) ? " – keep it running and move budget to it." : " – change the offer or the landing page.");
    return s || "Not enough data yet.";
  }
  function bars(rows, maxv) {
    if (!rows.length) return '<p class="count">No data for this period.</p>';
    var m = maxv || Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    return rows.map(function (r) { return '<div class="bar-row"><span>' + esc(r[0]) + '</span><span class="bar"><i style="width:' + Math.max(2, r[1] / m * 100) + '%"></i></span><span class="right">' + esc(r[2]) + "</span></div>"; }).join("");
  }
  function lineChart(d) {
    if (!d.length) return '<p class="count">No data.</p>';
    var W = 560, H = 210, P = 28, mx = Math.max.apply(null, d.map(function (x) { return x.visitors; })) || 1;
    var X = function (i) { return P + i * (W - 2 * P) / Math.max(1, d.length - 1); }, Y = function (v) { return H - P - v / mx * (H - 2 * P); };
    var line = function (key) { return d.map(function (x, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(x[key]).toFixed(1); }).join(" "); };
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Visitors and orders per day">' +
      '<line x1="' + P + '" y1="' + (H - P) + '" x2="' + (W - P) + '" y2="' + (H - P) + '" stroke="#cdd7e3"/>' +
      '<text x="' + P + '" y="14" font-size="11" fill="#5b6b7f">max ' + mx + ' visitors/day</text>' +
      '<path d="' + line("visitors") + '" fill="none" stroke="#1f6feb" stroke-width="2"/>' +
      d.map(function (x, i) { return x.orders ? '<circle cx="' + X(i) + '" cy="' + Y(x.orders) + '" r="' + (2 + x.orders) + '" fill="#f2b134"><title>' + x.d + ": " + x.orders + " orders</title></circle>" : ""; }).join("") +
      '<text x="' + P + '" y="' + (H - 8) + '" font-size="10" fill="#5b6b7f">' + d[0].d + '</text><text x="' + (W - P) + '" y="' + (H - 8) + '" font-size="10" fill="#5b6b7f" text-anchor="end">' + d[d.length - 1].d + "</text>" +
      '<text x="' + (W - P) + '" y="14" font-size="11" text-anchor="end"><tspan fill="#1f6feb">— visitors</tspan>  <tspan fill="#c48a00">● orders</tspan></text></svg>';
  }

  // ---------------- Orders ----------------
  function orders(filter) {
    filter = filter || {};
    main.innerHTML = '<div class="toolbar"><h2 style="margin:0">Orders</h2><form class="inline-form" id="of"><input id="oq" placeholder="Order no., airport or e-mail" value="' + esc(filter.q || "") + '">' +
      '<select id="os"><option value="">All statuses</option>' + ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "INSTALLED", "CANCELLED"].map(function (s) { return '<option' + (filter.status === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" +
      '<label><input type="checkbox" id="osm"' + (filter.sample === "0" ? "" : " checked") + "> sample</label><button class=\"btn btn-primary btn-sm\">Filter</button></form></div><div class=\"box\" id=\"olist\"><p class=count>Loading…</p></div>";
    document.getElementById("of").onsubmit = function (e) { e.preventDefault(); orders({ q: document.getElementById("oq").value.trim(), status: document.getElementById("os").value, sample: document.getElementById("osm").checked ? "1" : "0" }); };
    var p = new URLSearchParams(); if (filter.q) p.set("q", filter.q); if (filter.status) p.set("status", filter.status); if (filter.sample === "0") p.set("sample", "0");
    api("GET", "/admin/orders?" + p).then(function (list) {
      document.getElementById("olist").innerHTML = '<table class="list"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Payment</th><th>Status</th><th class=right>Total</th></tr></thead><tbody>' +
        list.map(function (o) { return '<tr class="click" data-no="' + esc(o.order_no) + '"><td><b>' + esc(o.order_no) + "</b> " + (o.is_sample ? badge("sample", "sample") : "") + "</td><td>" + esc(o.organization) + "<br><small class=count>" + esc(o.full_name) + "</small></td><td>" + fmtDate(o.created_at) + "</td><td>" + esc(PM[o.payment_method]) + "<br>" + badge(o.payment_status || "PENDING") + "</td><td>" + badge(o.status, o.status_label) + "</td><td class=right>" + egp(o.total) + "</td></tr>"; }).join("") +
        "</tbody></table>" + (list.length ? "" : "<p class=count>No orders.</p>");
      document.getElementById("olist").onclick = function (e) { var tr = e.target.closest("tr[data-no]"); if (tr) orderDrawer(tr.dataset.no, filter); };
    }).catch(err);
  }
  function orderDrawer(no, filter) {
    api("GET", "/admin/orders/" + encodeURIComponent(no)).then(function (o) {
      var d = drawer('<h2>Order ' + esc(o.order_no) + " " + badge(o.status, o.status_label) + "</h2>" +
        '<p><b>' + esc(o.organization) + "</b> · " + esc(o.full_name) + " · " + esc(o.email) + "<br>Delivery: " + esc(o.delivery_airport) + " – " + esc(o.delivery_address) + (o.po_number ? "<br>PO: " + esc(o.po_number) : "") + (o.notes ? "<br><i>" + esc(o.notes) + "</i>" : "") + "</p>" +
        (o.next_labels.length ? '<div class="box"><h3>Update the order</h3><form class="inline-form" id="adv"><select id="ns">' + o.next_labels.map(function (n) { return '<option value="' + n.status + '">' + esc(n.label) + "</option>"; }).join("") + '</select><input id="nn" placeholder="Note (optional)" maxlength="200"><button class="btn btn-primary btn-sm">Move order</button></form><div id="aerr" class="msg err"></div></div>' : "") +
        "<h3>Linked database records</h3>" +
        '<table class="list"><thead><tr><th>Item (order_item)</th><th class=right>Qty</th><th class=right>Total</th></tr></thead><tbody>' + o.items.map(function (i) { return "<tr><td>" + esc(i.sku) + " · " + esc(i.product_name) + "</td><td class=right>" + i.qty + "</td><td class=right>" + egp(i.line_total) + "</td></tr>"; }).join("") +
        '<tr><td colspan=2 class=right>Subtotal / VAT / <b>Total</b></td><td class=right>' + egp(o.subtotal) + " / " + egp(o.vat) + " / <b>" + egp(o.total) + "</b></td></tr></tbody></table>" +
        '<h4>Payments (payment)</h4><table class="list"><tbody>' + o.payments.map(function (p) { return "<tr><td>" + esc(p.provider) + "</td><td>" + badge(p.status) + "</td><td>" + esc(p.provider_ref) + (p.card_last4 ? " · ••••" + esc(p.card_last4) : "") + "</td><td class=right>" + egp(p.amount) + "</td></tr>"; }).join("") + "</tbody></table>" +
        "<h4>ERP · invoice</h4>" + (o.invoice ? "<p>" + esc(o.invoice.invoice_no) + " " + badge(o.invoice.status) + " " + egp(o.invoice.total) + "</p>" : "<p class=count>Issued when the payment is confirmed.</p>") +
        "<h4>SCM · stock & delivery</h4>" + (o.shipment ? "<p>" + badge(o.shipment.status) + " ETA " + esc(o.shipment.eta) + " · " + esc(o.shipment.carrier) + " · " + esc(o.shipment.installer_team) + "</p>" : "<p class=count>Delivery opens when the payment is confirmed.</p>") +
        (o.stock.length ? "<ul>" + o.stock.map(function (m) { return "<li>" + esc(m.sku) + ": " + (m.change > 0 ? "+" : "") + m.change + " – " + esc(m.reason) + "</li>"; }).join("") + "</ul>" : "") +
        "<h4>CRM · customer history</h4>" + (o.crm.length ? o.crm.map(function (c) { return "<p>" + badge(c.status) + " " + esc(c.type) + " – " + esc(c.subject) + " <small class=count>(" + esc(c.owner) + ")</small></p>"; }).join("") : "<p class=count>None</p>") +
        '<h4>Status history</h4><ul class="timeline">' + o.history.map(function (h) { return "<li><b>" + esc(h.label) + "</b> " + esc(h.note) + "<small>" + fmtDate(h.at) + "</small></li>"; }).join("") + "</ul>");
      var f = d.querySelector("#adv");
      if (f) f.onsubmit = function (e) {
        e.preventDefault();
        api("POST", "/admin/orders/" + encodeURIComponent(no) + "/status", { status: d.querySelector("#ns").value, note: d.querySelector("#nn").value })
          .then(function () { toast("Order updated"); orderDrawer(no, filter); orders(filter); }).catch(function (x) { d.querySelector("#aerr").textContent = x.message; });
      };
    }).catch(err);
  }

  // ---------------- Products ----------------
  function products() {
    main.innerHTML = '<div class="toolbar"><h2 style="margin:0">Products & stock</h2><button class="btn btn-primary btn-sm" id="newp">+ New product</button></div><div class="box" id="plist"><p class=count>Loading…</p></div>';
    document.getElementById("newp").onclick = function () { productForm(null); };
    api("GET", "/admin/products").then(function (list) {
      window.__products = list;
      document.getElementById("plist").innerHTML = '<table class="list"><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th class=right>Price</th><th class=right>Stock</th><th>Shown</th><th></th></tr></thead><tbody>' +
        list.map(function (p) { return '<tr data-id="' + p.id + '"><td>' + esc(p.sku) + "</td><td>" + esc(p.name) + "</td><td>" + esc(p.category) + "</td><td class=right>" + egp(p.price) + '</td><td class=right>' + (p.tracks_stock ? '<input type="number" min="0" value="' + p.stock + '" style="width:80px" data-stock> <button class="btn btn-light btn-sm" data-save-stock>Save</button>' : '<span class="count" title="Services and licences have no stock">— no stock</span>') + '</td><td>' + (p.active ? "✅" : "🚫") + '</td><td><button class="btn btn-outline btn-sm" data-edit>Edit</button></td></tr>'; }).join("") + "</tbody></table>";
      document.getElementById("plist").onclick = function (e) {
        var tr = e.target.closest("tr[data-id]"); if (!tr) return; var p = list.find(function (x) { return x.id == tr.dataset.id; });
        if (e.target.hasAttribute("data-edit")) productForm(p);
        if (e.target.hasAttribute("data-save-stock")) api("PUT", "/admin/products/" + p.id, { stock: Number(tr.querySelector("[data-stock]").value) }).then(function () { toast("Stock updated – " + p.sku); products(); }).catch(function (x) { toast(x.message); });
      };
    }).catch(err);
  }
  function productForm(p) {
    var v = p || { sku: "", name: "", category: "parts", price: 0, stock: 0, unit: "unit", lead_time_days: 14, supplier: "Travelgate Assembly – Cairo", short_desc: "", description: "", active: 1, featured: 0 };
    var d = drawer("<h2>" + (p ? "Edit " + esc(p.sku) : "New product") + '</h2><form id="pf" novalidate>' +
      '<div class="form-grid"><div class="field"><label>SKU</label><input name="sku" value="' + esc(v.sku) + '"></div><div class="field"><label>Category</label><select name="category">' +
      [["machines", "Self-service machines"], ["software", "Software & licences"], ["services", "Services & support"], ["parts", "Spare parts & consumables"]].map(function (c) { return '<option value="' + c[0] + '"' + (v.category === c[0] ? " selected" : "") + ">" + c[1] + "</option>"; }).join("") + "</select></div></div>" +
      '<div class="field"><label>Name</label><input name="name" value="' + esc(v.name) + '"></div>' +
      '<div class="form-grid"><div class="field"><label>Price (EGP, before VAT)</label><input name="price" type="number" min="0" value="' + v.price + '"></div><div class="field"><label>Unit</label><input name="unit" value="' + esc(v.unit) + '"></div>' +
      '<div class="field" id="stockf"><label>Stock</label><input name="stock" type="number" min="0" value="' + v.stock + '"><small>Only machines and spare parts have stock.</small></div><div class="field"><label>Lead time (days)</label><input name="lead_time_days" type="number" min="0" value="' + v.lead_time_days + '"></div></div>' +
      '<div class="field"><label>Supplier (SCM)</label><input name="supplier" value="' + esc(v.supplier) + '"></div>' +
      '<div class="field"><label>Short description</label><input name="short_desc" value="' + esc(v.short_desc) + '"></div>' +
      '<div class="field"><label>Description</label><textarea name="description" rows="4">' + esc(v.description) + "</textarea></div>" +
      '<label><input type="checkbox" name="active"' + (v.active ? " checked" : "") + '> Shown in the shop</label> &nbsp; <label><input type="checkbox" name="featured"' + (v.featured ? " checked" : "") + "> Featured</label>" +
      '<div id="perr" class="msg err"></div><div class="inline-form"><button class="btn btn-primary">' + (p ? "Save changes" : "Create product") + "</button>" + (p ? '<button type="button" class="btn btn-outline" id="del">Delete</button>' : "") + "</div></form>");
    var f = d.querySelector("#pf");
    var stockShown = function () { var s = f.elements.category.value; d.querySelector("#stockf").hidden = !(s === "machines" || s === "parts"); };
    f.elements.category.addEventListener("change", stockShown); stockShown();
    f.onsubmit = function (e) {
      e.preventDefault(); var b = {};
      ["sku", "category", "name", "unit", "supplier", "short_desc", "description"].forEach(function (k) { b[k] = f.elements[k].value.trim(); });
      ["price", "stock", "lead_time_days"].forEach(function (k) { b[k] = Number(f.elements[k].value); });
      b.active = f.elements.active.checked; b.featured = f.elements.featured.checked;
      (p ? api("PUT", "/admin/products/" + p.id, b) : api("POST", "/admin/products", b)).then(function () { toast(p ? "Product saved" : "Product created"); closeDrawer(); products(); })
        .catch(function (x) { d.querySelector("#perr").textContent = x.message; });
    };
    var del = d.querySelector("#del");
    if (del) del.onclick = function () {
      if (!confirm("Delete " + p.sku + "? Products in past orders are hidden instead.")) return;
      api("DELETE", "/admin/products/" + p.id).then(function (r) { toast(r.hidden ? "In past orders – hidden from the shop" : "Product deleted"); closeDrawer(); products(); }).catch(function (x) { d.querySelector("#perr").textContent = x.message; });
    };
  }

  // ---------------- Customers (CRM) ----------------
  function customers() {
    main.innerHTML = '<h2>Customers</h2><div class="box" id="clist"><p class=count>Loading…</p></div>';
    api("GET", "/admin/customers").then(function (list) {
      document.getElementById("clist").innerHTML = '<table class="list"><thead><tr><th>Organization</th><th>Contact</th><th>Role</th><th class=right>Orders</th><th class=right>Spent</th><th>Since</th></tr></thead><tbody>' +
        list.map(function (c) { return '<tr class="click" data-id="' + c.id + '"><td><b>' + esc(c.organization) + "</b> " + (c.is_sample ? badge("sample", "sample") : "") + "</td><td>" + esc(c.full_name) + "<br><small class=count>" + esc(c.email) + "</small></td><td>" + esc(c.role) + "</td><td class=right>" + c.orders + "</td><td class=right>" + egp(c.spent) + "</td><td>" + fmtDate(c.created_at).slice(0, 11) + "</td></tr>"; }).join("") + "</tbody></table>";
      document.getElementById("clist").onclick = function (e) {
        var tr = e.target.closest("tr[data-id]"); if (!tr) return;
        api("GET", "/admin/customers/" + tr.dataset.id).then(function (c) {
          drawer("<h2>" + esc(c.organization) + "</h2><p>" + esc(c.full_name) + " · " + esc(c.job_title) + "<br>" + esc(c.email) + " · " + esc(c.phone) + " · " + esc(c.country) + "</p>" +
            "<h3>Orders</h3>" + (c.orders.length ? '<table class="list"><tbody>' + c.orders.map(function (o) { return "<tr><td>" + esc(o.order_no) + "</td><td>" + badge(o.status, o.status_label) + "</td><td class=right>" + egp(o.total) + "</td></tr>"; }).join("") + "</tbody></table>" : "<p class=count>No orders.</p>") +
            "<h3>CRM history</h3>" + (c.crm.length ? c.crm.map(function (k) { return "<p>" + badge(k.status) + " <b>" + esc(k.type) + "</b> – " + esc(k.subject) + "<br><small class=count>" + fmtDate(k.created_at) + " · " + esc(k.owner) + "</small></p>"; }).join("") : "<p class=count>None.</p>"));
        });
      };
    }).catch(err);
  }

  // ---------------- Operations ----------------
  function ops() {
    main.innerHTML = '<h2>Operations after checkout</h2><p class="count">Every paid order passes its data on: CRM (customer & support history) → ERP (invoice) → SCM (stock reservation, supplier and delivery).</p><div id="opsb"><p class=count>Loading…</p></div>';
    api("GET", "/admin/operations").then(function (o) {
      document.getElementById("opsb").innerHTML =
        '<div class="cards2"><div class="box"><h3>CRM · customer cases</h3><table class="list"><tbody>' + o.crm.map(function (c) { return '<tr><td>' + badge(c.status) + "</td><td><b>" + esc(c.type) + "</b> " + esc(c.subject) + "<br><small class=count>" + esc(c.organization) + '</small></td><td><select data-case="' + c.id + '"><option value="">Change…</option><option>OPEN</option><option>IN_PROGRESS</option><option>CLOSED</option></select></td></tr>'; }).join("") + "</tbody></table></div>" +
        '<div class="box"><h3>ERP · invoices</h3><table class="list"><tbody>' + (o.invoices.map(function (v) { return "<tr><td>" + esc(v.invoice_no) + "</td><td>" + esc(v.order_no) + "</td><td>" + badge(v.status) + "</td><td class=right>" + egp(v.total) + "</td></tr>"; }).join("") || "<tr><td class=count>No invoices yet – they are issued when a payment is confirmed.</td></tr>") + "</tbody></table></div></div>" +
        '<div class="cards2"><div class="box"><h3>SCM · deliveries</h3><table class="list"><tbody>' + (o.shipments.map(function (s) { return "<tr><td>" + esc(s.order_no) + "</td><td>" + esc(s.delivery_airport) + "</td><td>" + badge(s.status) + "</td><td>ETA " + esc(s.eta) + "</td></tr>"; }).join("") || "<tr><td class=count>No deliveries yet.</td></tr>") + "</tbody></table>" +
        '<h3 style="margin-top:16px">Suppliers</h3><table class="list"><tbody>' + o.suppliers.map(function (s) { return "<tr><td>" + esc(s.supplier) + "</td><td class=right>" + s.products + " products</td><td class=right>" + s.units + " units</td><td>" + (s.low ? "⚠️ " + s.low + " low" : "✓") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<div class="box"><h3>SCM · stock movements</h3><table class="list"><tbody>' + o.stock.map(function (m) { return "<tr><td>" + esc(m.sku) + "</td><td class=right><b>" + (m.change > 0 ? "+" : "") + m.change + "</b></td><td>" + esc(m.reason) + "</td><td><small class=count>" + fmtDate(m.at) + "</small></td></tr>"; }).join("") + "</tbody></table></div></div>";
      document.getElementById("opsb").onchange = function (e) { var id = e.target.dataset.case; if (id && e.target.value) api("POST", "/admin/crm/" + id, { status: e.target.value }).then(function () { toast("CRM case updated"); ops(); }); };
    }).catch(err);
  }
  function audit() {
    main.innerHTML = '<h2>Audit log</h2><p class="count">Sign-ins, failed sign-ins, blocked admin access, orders, payments and every staff change.</p><div class="box" id="al"><p class=count>Loading…</p></div>';
    api("GET", "/admin/audit").then(function (l) {
      document.getElementById("al").innerHTML = '<table class="list"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>' + l.map(function (a) { return "<tr><td>" + fmtDate(a.at) + "</td><td>" + esc(a.email || "–") + "</td><td><b>" + esc(a.action) + "</b></td><td>" + esc(a.details) + "</td></tr>"; }).join("") + "</tbody></table>";
    }).catch(err);
  }
  function err(e) { if (e.status === 401 || e.status === 403) location.href = "/account?next=/admin"; else main.innerHTML = '<div class="msg err">' + esc(e.message) + "</div>"; }
})();
