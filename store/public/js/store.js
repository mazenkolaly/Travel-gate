/* Shared helpers for the store pages */
(function () {
  var csrf = function () { var m = document.cookie.match(/(?:^|; )tg_csrf=([a-f0-9]{32})/); return m ? m[1] : ""; };
  window.api = function (method, url, body) {
    return fetch("/api" + url, {
      method: method, credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf() },
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "Request failed"); e.status = r.status; throw e; }
        return d;
      });
    });
  };
  window.egp = function (n) { return Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 }) + " EGP"; };
  window.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  window.toast = function (t) {
    var d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2600);
  };
  // Only machines and consumables have stock; services and software licences show no stock line.
  window.stockLabel = function (p) {
    if (p.tracks_stock === false || p.stock === null || p.stock === undefined) return "";
    if (p.stock <= 0) return '<span class="stock out">Out of stock · made to order</span>';
    if (p.stock <= 3) return '<span class="stock low">Only ' + p.stock + " left</span>";
    return '<span class="stock in">In stock (' + p.stock + ")</span>";
  };
  window.badge = function (status, label) { return '<span class="badge b-' + esc(status) + '">' + esc(label || status) + "</span>"; };
  window.fmtDate = function (s) { if (!s) return ""; var d = new Date(s.replace(" ", "T") + (s.length <= 19 ? "Z" : "")); return isNaN(d) ? s : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  window.addToCart = function (id, qty, btn) {
    if (btn) btn.disabled = true;
    return api("POST", "/cart", { product_id: id, qty: qty || 1 }).then(function (c) {
      toast("Added to cart ✓  (" + c.count + " items)"); if (window.TG_refreshHeader) TG_refreshHeader(); return c;
    }).catch(function (e) { toast(e.message); }).finally(function () { if (btn) btn.disabled = false; });
  };
  window.recCard = function (r) {
    return '<article class="pcard"><a class="img" href="/product/' + esc(r.slug) + '"><img src="' + esc(r.image) + '" alt="' + esc(r.name) + '"></a><div class="body"><span class="cat">' + esc(r.reason) + '</span><h3><a href="/product/' + esc(r.slug) + '">' + esc(r.name) +
      '</a></h3><div class="row"><span class="price">' + egp(r.price) + '</span><button class="btn btn-primary btn-sm" data-add="' + r.id + '"' + (r.in_stock ? "" : " disabled") + '>' + (r.in_stock ? "Add" : "Unavailable") + "</button></div></div></article>";
  };
  window.renderSummary = function (c, el) {
    el.innerHTML = '<div class="sum"><span>Items</span><span>' + c.count + "</span></div>" +
      (c.discount ? '<div class="sum"><span>Before discount</span><span>' + egp(c.gross) + '</span></div><div class="sum disc" title="' + esc(c.discount_note) + '"><span>🎉 Multi-station −25 % maintenance</span><span style="white-space:nowrap">− ' + egp(c.discount) + "</span></div>" : "") +
      '<div class="sum"><span>Subtotal</span><span>' + egp(c.subtotal) + "</span></div>" +
      '<div class="sum"><span>VAT (14 %)</span><span>' + egp(c.vat) + "</span></div>" +
      '<div class="sum total"><span>Total</span><span>' + egp(c.total) + "</span></div>";
  };
})();
