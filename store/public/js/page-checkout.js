(function () {
  var $ = function (id) { return document.getElementById(id); };
  document.addEventListener("tg:me", function (ev) {
    var me = ev.detail;
    if (!me.user) { location.href = "/account?next=/checkout"; return; }
    $("who").innerHTML = "Ordering as <b>" + esc(me.user.full_name) + "</b> · " + esc(me.user.organization) + ' <a href="/account">(change)</a>';
  }, { once: true });
  api("POST", "/checkout/start", {}).catch(function () {});
  api("GET", "/cart").then(function (c) {
    if (!c.items.length) { location.href = "/cart"; return; }
    $("lines").innerHTML = c.items.map(function (i) { return '<div class="sum"><span>' + i.qty + " × " + esc(i.name) + "</span><span>" + egp(i.line_total) + "</span></div>"; }).join("");
    renderSummary(c, $("sum"));
    $("place").textContent = "Place order · " + egp(c.total);
  });
  $("co").addEventListener("submit", function (e) {
    e.preventDefault(); $("err").textContent = "";
    var pm = document.querySelector("input[name=pm]:checked").value;
    var body = { delivery_airport: $("airport").value.trim(), delivery_address: $("addr").value.trim(), po_number: $("po").value.trim(), notes: $("notes").value.trim(), payment_method: pm };
    if (body.delivery_airport.length < 2) return ($("err").textContent = "Enter the airport that receives the order.");
    if (body.delivery_address.length < 5) return ($("err").textContent = "Enter the delivery address.");
    if (pm === "PURCHASE_ORDER" && body.po_number.length < 3) return ($("err").textContent = "Enter your government purchase-order number.");
    try { body.campaign = sessionStorage.getItem("tg-campaign") || ""; } catch (x) {}
    $("place").disabled = true;
    api("POST", "/orders", body).then(function (o) {
      TG_refreshHeader();
      location.href = pm === "CARD_TEST" ? "/pay/" + o.order_no : "/order/" + o.order_no + "?new=1";
    }).catch(function (x) { $("err").textContent = x.message; $("place").disabled = false; });
  });
})();
