(function () {
  var $ = function (id) { return document.getElementById(id); };
  var no = decodeURIComponent(location.pathname.split("/").pop());
  $("ono").textContent = no;
  api("GET", "/orders/" + encodeURIComponent(no)).then(function (o) {
    if (o.status !== "PENDING_PAYMENT") { location.href = "/order/" + no; return; }
    $("lines").innerHTML = o.items.map(function (i) { return '<div class="sum"><span>' + i.qty + " × " + esc(i.product_name) + "</span><span>" + egp(i.line_total) + "</span></div>"; }).join("");
    renderSummary({ count: o.items.reduce(function (s, i) { return s + i.qty; }, 0), subtotal: o.subtotal, vat: o.vat, total: o.total }, $("sum"));
    $("paybtn").textContent = "🔒 Pay " + egp(o.total);
  }).catch(function (e) { if (e.status === 401) location.href = "/account?next=" + encodeURIComponent(location.pathname); else $("err").textContent = e.message; });
  $("card").addEventListener("input", function () { var d = this.value.replace(/\D/g, "").slice(0, 16); this.value = d.replace(/(.{4})/g, "$1 ").trim(); });
  $("exp").addEventListener("input", function () { var d = this.value.replace(/\D/g, "").slice(0, 4); this.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; });
  $("payf").addEventListener("submit", function (e) {
    e.preventDefault(); $("err").textContent = ""; $("paybtn").disabled = true;
    api("POST", "/orders/" + encodeURIComponent(no) + "/pay", { card: $("card").value, exp: $("exp").value, cvc: $("cvc").value })
      .then(function () { location.href = "/order/" + no + "?paid=1"; })
      .catch(function (x) { $("err").textContent = x.message; $("paybtn").disabled = false; });
  });
})();
