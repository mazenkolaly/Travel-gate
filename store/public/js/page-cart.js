(function () {
  var items = document.getElementById("items"), sum = document.getElementById("sum"), go = document.getElementById("go-checkout");
  function render(c) {
    renderSummary(c, sum);
    go.classList.toggle("disabled", !c.items.length); go.style.pointerEvents = c.items.length ? "" : "none"; go.style.opacity = c.items.length ? "" : ".5";
    if (!c.items.length) { items.innerHTML = '<div class="empty">Your cart is empty. <a href="/shop">Browse the shop →</a></div>'; return; }
    items.innerHTML = c.items.map(function (i) {
      return '<div class="citem" data-id="' + i.product_id + '"><img src="' + esc(i.image) + '" alt="">' +
        '<div class="nm"><a href="/product/' + esc(i.slug) + '">' + esc(i.name) + "</a><small>" + (i.discount ? "<s>" + egp(i.list_price) + "</s> <b style=\"color:#1e9e6a\">" + egp(i.unit_price) + "</b>" : egp(i.price)) + " / " + esc(i.unit) + (i.ok ? "" : ' · <b style="color:#c0392b">only ' + i.stock + " in stock</b>") + "</small></div>" +
        '<div class="qty"><button type="button" data-d="-1" aria-label="Less">−</button><input type="number" min="1" max="99" value="' + i.qty + '" aria-label="Quantity"><button type="button" data-d="1" aria-label="More">+</button></div>' +
        '<div class="lt">' + egp(i.line_total) + "</div>" +
        '<button class="icon-btn" data-rm title="Remove" aria-label="Remove">✕</button></div>';
    }).join("");
  }
  function change(id, qty) { api("PATCH", "/cart/" + id, { qty: qty }).then(function (c) { render(c); TG_refreshHeader(); }).catch(function (e) { toast(e.message); load(); }); }
  items.addEventListener("click", function (e) {
    var row = e.target.closest(".citem"); if (!row) return; var id = row.dataset.id, inp = row.querySelector("input");
    if (e.target.dataset.d) { var n = Math.max(1, Math.min(99, (+inp.value || 1) + Number(e.target.dataset.d))); inp.value = n; change(id, n); }
    if (e.target.hasAttribute("data-rm")) api("DELETE", "/cart/" + id).then(function (c) { render(c); TG_refreshHeader(); toast("Removed from cart"); });
  });
  items.addEventListener("change", function (e) { var row = e.target.closest(".citem"); if (row && e.target.tagName === "INPUT") change(row.dataset.id, Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1))); });
  function recs() {
    api("GET", "/recommendations").then(function (rec) {
      var el = document.getElementById("recs");
      el.innerHTML = rec.length ? '<h2>✨ You may also need</h2><p class="count">Recommended from what other airports ordered with these items.</p><div class="products">' + rec.map(recCard).join("") + "</div>" : "";
    });
  }
  document.getElementById("recs").addEventListener("click", function (e) { var b = e.target.closest("[data-add]"); if (b) addToCart(Number(b.dataset.add), 1, b).then(function () { load(); }); });
  function load() { api("GET", "/cart").then(function (c) { render(c); recs(); }); }
  load();
})();
