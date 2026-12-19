(function () {
  var el = document.getElementById("home-featured"); if (!el) return;
  api("GET", "/products?sort=").then(function (list) {
    el.innerHTML = list.filter(function (p) { return p.featured; }).slice(0, 4).map(function (p) {
      return '<article class="pcard"><a class="img" href="/product/' + esc(p.slug) + '"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></a><div class="body"><span class="cat">' + esc(p.category) +
        '</span><h3><a href="/product/' + esc(p.slug) + '">' + esc(p.name) + "</a></h3><p>" + esc(p.short_desc) + '</p><div class="row"><span class="price">' + egp(p.price) + '</span><a class="btn btn-primary btn-sm" href="/product/' + esc(p.slug) + '">View</a></div></div></article>';
    }).join("");
  });
})();
