(function () {
  var no = decodeURIComponent(location.pathname.split("/").pop());
  var qs = new URLSearchParams(location.search);
  var box = document.getElementById("od");
  var FLOW = [["PENDING_PAYMENT", "Waiting for payment"], ["PAID", "Paid"], ["PROCESSING", "Being prepared"], ["SHIPPED", "Shipped"], ["INSTALLED", "Delivered & installed"]];
  var PM = { CARD_TEST: "Card (test gateway)", BANK_TRANSFER: "Bank transfer", PURCHASE_ORDER: "Government purchase order (net 30)" };
  api("GET", "/orders/" + encodeURIComponent(no)).then(function (o) {
    document.getElementById("title").textContent = "Order " + o.order_no;
    document.getElementById("sub").textContent = "Placed " + fmtDate(o.created_at) + " · " + o.organization;
    var idx = FLOW.findIndex(function (f) { return f[0] === o.status; });
    var pay = o.payments[o.payments.length - 1] || {};
    box.innerHTML =
      (qs.get("paid") ? '<div class="msg ok">✅ Thank you – your payment was approved (test mode) and your order is confirmed. A confirmation was added to your account.</div>' : "") +
      (qs.get("new") ? '<div class="msg ok">✅ Thank you – your order is placed. ' + (o.payment_method === "BANK_TRANSFER" ? "Our finance team will send the invoice with the bank details." : "Our team will confirm your purchase order.") + "</div>" : "") +
      '<div class="two"><div>' +
        '<div class="box"><h3>Status: ' + badge(o.status, o.status_label) + "</h3>" +
          (o.status === "CANCELLED" ? "" : '<div class="steps">' + FLOW.map(function (f, i) { return '<span class="' + (i < idx ? "done" : i === idx ? "now" : "") + '">' + f[1] + "</span>"; }).join("") + "</div>") +
          (o.status === "PENDING_PAYMENT" && o.payment_method === "CARD_TEST" ? '<p><a class="btn btn-primary" href="/pay/' + esc(o.order_no) + '">Pay now</a></p>' : "") +
          (o.shipment ? "<p>🚚 Expected delivery: <b>" + esc(o.shipment.eta) + "</b> · " + esc(o.shipment.carrier) + "</p>" : "") +
        "</div>" +
        '<div class="box" style="margin-top:16px"><h3>Items</h3><table class="list"><thead><tr><th>Product</th><th class="right">Unit price</th><th class="right">Qty</th><th class="right">Total</th></tr></thead><tbody>' +
          o.items.map(function (i) { return '<tr><td><a href="/product/' + esc(i.slug) + '">' + esc(i.product_name) + "</a></td><td class=right>" + egp(i.unit_price) + "</td><td class=right>" + i.qty + "</td><td class=right>" + egp(i.line_total) + "</td></tr>"; }).join("") +
        "</tbody></table></div>" +
        '<div class="box" style="margin-top:16px"><h3>History</h3><ul class="timeline">' + o.history.map(function (h) { return "<li><b>" + esc(h.label) + "</b> " + esc(h.note) + "<small>" + fmtDate(h.at) + "</small></li>"; }).join("") + "</ul></div>" +
      "</div><div>" +
        '<div class="box"><h3>Payment</h3>' +
          '<div class="sum"><span>Method</span><span>' + esc(PM[o.payment_method]) + "</span></div>" +
          '<div class="sum"><span>Payment status</span><span>' + badge(pay.status || "PENDING") + "</span></div>" +
          (pay.card_last4 ? '<div class="sum"><span>Card</span><span>•••• ' + esc(pay.card_last4) + "</span></div>" : "") +
          (o.po_number ? '<div class="sum"><span>PO number</span><span>' + esc(o.po_number) + "</span></div>" : "") +
          (o.invoice ? '<div class="sum"><span>Invoice</span><span>' + esc(o.invoice.invoice_no) + "</span></div>" : "") +
          '<div class="sum"><span>Subtotal</span><span>' + egp(o.subtotal) + '</span></div><div class="sum"><span>VAT 14 %</span><span>' + egp(o.vat) + '</span></div><div class="sum total"><span>Total</span><span>' + egp(o.total) + "</span></div>" +
          (pay.test_mode ? '<p class="count" style="margin-top:10px">🧪 Test environment – no real money was taken.</p>' : "") +
        "</div>" +
        '<div class="box" style="margin-top:16px"><h3>Delivery</h3><p><b>' + esc(o.delivery_airport) + "</b><br>" + esc(o.delivery_address) + "</p>" + (o.notes ? '<p class="count">' + esc(o.notes) + "</p>" : "") +
          '<p class="count">Questions? Our Customer Success team follows up every order – ask the assistant or call us.</p></div>' +
        '<p style="margin-top:14px"><a href="/account#orders">← All my orders</a></p>' +
      "</div></div>";
  }).catch(function (e) {
    if (e.status === 401) location.href = "/account?next=" + encodeURIComponent(location.pathname);
    else box.innerHTML = '<div class="empty">' + esc(e.message) + ' <a href="/account">My account</a></div>';
  });
})();
