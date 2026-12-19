(function () {
  var qs = new URLSearchParams(location.search);
  var st = { q: qs.get("q") || "", category: qs.get("category") || "", sort: qs.get("sort") || "", in_stock: qs.get("in_stock") === "1", min: qs.get("min") || "", max: qs.get("max") || "" };
  var $ = function (id) { return document.getElementById(id); };
  $("f-q").value = st.q; $("f-sort").value = st.sort; $("f-stock").checked = st.in_stock; $("f-min").value = st.min; $("f-max").value = st.max;
  var hq = document.querySelector(".hdr-search input"); if (hq) hq.value = st.q;

  api("GET", "/categories").then(function (cats) {
    $("f-cats").innerHTML = '<label><input type="radio" name="cat" value=""' + (st.category ? "" : " checked") + "> All products</label>" +
      cats.map(function (c) { return '<label><input type="radio" name="cat" value="' + esc(c.slug) + '"' + (st.category === c.slug ? " checked" : "") + "> " + esc(c.name) + " (" + c.n + ")</label>"; }).join("");
    $("f-cats").addEventListener("change", function (e) { st.category = e.target.value; load(); });
  });

  var timer;
  $("f-q").addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { st.q = $("f-q").value.trim(); load(); }, 250); });
  $("f-search").addEventListener("submit", function (e) { e.preventDefault(); st.q = $("f-q").value.trim(); load(); });
  $("f-sort").addEventListener("change", function () { st.sort = this.value; load(); });
  $("f-stock").addEventListener("change", function () { st.in_stock = this.checked; load(); });
  ["f-min", "f-max"].forEach(function (id) { $(id).addEventListener("change", function () { st.min = $("f-min").value; st.max = $("f-max").value; load(); }); });
  $("f-clear").addEventListener("click", function () { st = { q: "", category: "", sort: "", in_stock: false, min: "", max: "" };
    $("f-q").value = ""; $("f-sort").value = ""; $("f-stock").checked = false; $("f-min").value = ""; $("f-max").value = "";
    var r = document.querySelector('input[name=cat][value=""]'); if (r) r.checked = true; load(); });

  function load() {
    var p = new URLSearchParams();
    if (st.q) p.set("q", st.q); if (st.category) p.set("category", st.category); if (st.sort) p.set("sort", st.sort);
    if (st.in_stock) p.set("in_stock", "1"); if (st.min) p.set("min", st.min); if (st.max) p.set("max", st.max);
    history.replaceState(null, "", "/shop" + (p.toString() ? "?" + p : ""));
    api("GET", "/products?" + p).then(render).catch(function (e) { $("grid").innerHTML = '<div class="empty">' + esc(e.message) + "</div>"; });
  }
  function render(list) {
    $("count").textContent = list.length + (list.length === 1 ? " product" : " products") + (st.q ? " for “" + st.q + "”" : "");
    if (!list.length) { $("grid").innerHTML = '<div class="empty">No products match. Try another word or clear the filters.</div>'; return; }
    $("grid").innerHTML = list.map(function (p) {
      return '<article class="pcard">' +
        '<a class="img" href="/product/' + esc(p.slug) + '"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy"></a>' +
        '<div class="body"><span class="cat">' + esc(p.category) + "</span>" +
        '<h3><a href="/product/' + esc(p.slug) + '">' + esc(p.name) + "</a></h3>" +
        "<p>" + esc(p.short_desc) + "</p>" + stockLabel(p) +
        '<div class="row"><span class="price">' + egp(p.price) + " <small>/ " + esc(p.unit) + "</small></span>" +
        '<button class="btn btn-primary btn-sm" data-add="' + p.id + '"' + (p.in_stock ? "" : " disabled") + ">" + (p.in_stock ? "Add to cart" : "Unavailable") + "</button></div>" +
        "</div></article>";
    }).join("");
  }
  $("grid").addEventListener("click", function (e) { var b = e.target.closest("[data-add]"); if (b) addToCart(Number(b.dataset.add), 1, b); });
  $("f-toggle").addEventListener("click", function () { var f = $("filters"), o = !f.classList.contains("open"); f.classList.toggle("open", o); this.setAttribute("aria-expanded", o ? "true" : "false"); });
  load();
})();
