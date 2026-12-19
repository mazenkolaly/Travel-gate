(function () {
  var slug = decodeURIComponent(location.pathname.split("/").pop());
  var box = document.getElementById("pd");
  api("GET", "/products/" + encodeURIComponent(slug)).then(function (p) {
    document.title = p.name + " | Travelgate shop";
    document.getElementById("crumb").textContent = p.name;
    box.innerHTML =
      '<div class="pd">' +
        '<div class="gallery"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></div>' +
        "<div>" +
          '<span class="eyebrow">' + esc(p.category) + " · SKU " + esc(p.sku) + "</span>" +
          "<h1>" + esc(p.name) + "</h1>" +
          '<p class="lead" style="font-size:1rem">' + esc(p.short_desc) + "</p>" +
          '<div class="price" style="font-size:1.6rem">' + egp(p.price) + ' <small>per ' + esc(p.unit) + " · before 14 % VAT</small></div>" +
          '<div class="meta-list" style="margin-top:8px">' + stockLabel(p) + (p.tracks_stock === false ? "<span>📅 Scheduled within about " + p.lead_time_days + " days of your order</span>" : "<span>🚚 Delivery in about " + p.lead_time_days + " days</span>") + "</div>" +
          '<div class="buy"><div class="qty"><button type="button" id="minus" aria-label="Less">−</button><input id="q" type="number" min="1" max="99" value="1" aria-label="Quantity"><button type="button" id="plus" aria-label="More">+</button></div>' +
          '<button class="btn btn-primary" id="add"' + (p.in_stock ? "" : " disabled") + ">" + (p.in_stock ? "🛒 Add to cart" : "Out of stock") + "</button>" +
          '<a class="btn btn-light" href="/cart">View cart</a></div>' +
          "<h3>Description</h3><p>" + esc(p.description) + "</p>" +
          (p.specs.length ? '<h3>Specifications</h3><table class="specs">' + p.specs.map(function (s) { return "<tr><td>" + esc(s[0]) + "</td><td>" + esc(s[1]) + "</td></tr>"; }).join("") + "</table>" : "") +
        "</div>" +
      "</div>" +
      (p.related.length ? '<h2 style="margin-top:50px">Related products</h2><div class="products">' + p.related.map(function (r) {
        return '<article class="pcard"><a class="img" href="/product/' + esc(r.slug) + '"><img src="' + esc(r.image) + '" alt="' + esc(r.name) + '"></a><div class="body"><span class="cat">' + esc(r.category) + '</span><h3><a href="/product/' + esc(r.slug) + '">' + esc(r.name) + '</a></h3><div class="row"><span class="price">' + egp(r.price) + "</span></div></div></article>";
      }).join("") + "</div>" : "");
    api("GET", "/recommendations?product=" + encodeURIComponent(p.slug)).then(function (rec) {
      if (!rec.length) return;
      var d = document.createElement("div");
      d.innerHTML = '<h2 style="margin-top:50px">✨ Recommended with this product</h2><p class="count">Suggested by our recommendation engine from what other airports ordered together.</p><div class="products">' + rec.map(recCard).join("") + "</div>";
      box.appendChild(d);
      d.addEventListener("click", function (e) { var b = e.target.closest("[data-add]"); if (b) addToCart(Number(b.dataset.add), 1, b); });
    });
    var q = document.getElementById("q");
    document.getElementById("minus").onclick = function () { q.value = Math.max(1, (+q.value || 1) - 1); };
    document.getElementById("plus").onclick = function () { q.value = Math.min(99, (+q.value || 1) + 1); };
    document.getElementById("add").onclick = function () { addToCart(p.id, Math.max(1, Math.min(99, parseInt(q.value, 10) || 1)), this); };
  }).catch(function (e) { box.innerHTML = '<div class="empty">' + esc(e.message) + ' <a href="/shop">Back to the shop</a></div>'; });
})();
