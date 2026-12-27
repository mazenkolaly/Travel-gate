/* Shared header, footer, contact links and WhatsApp button for every page. */
(function () {
  var C = window.TG_CONFIG || {};
  var page = document.body.getAttribute("data-page") || "";
  var telHref = "tel:" + String(C.phone || "").replace(/[^\d+]/g, "");
  var waHref = function (text) {
    return "https://wa.me/" + C.whatsapp + (text ? "?text=" + encodeURIComponent(text) : "");
  };
  var igHref = "https://instagram.com/" + C.instagram;

  var ICON = {
    wa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg>',
    ig: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    phone: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.8 2z"/></svg>',
    mail: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/></svg>'
  };
  window.TG_ICON = ICON;

  var nav = [
    ["/", "Home", "home"],
    ["/shop", "Shop", "shop"],
    ["/machines", "Our Machines", "machines"],
    ["/software", "Software", "software"],
    ["/#contact", "Contact", "contact"]
  ];

  // ---- Top bar + header ----
  var header = document.createElement("div");
  header.innerHTML =
    '<div class="topbar"><div class="container">' +
      '<span class="hours">Airport self-service solutions for government authorities · ' + C.hours + '</span>' +
      '<span class="links">' +
        '<a href="' + telHref + '">📞 ' + C.phone + '</a>' +
        '<a href="' + waHref() + '" target="_blank" rel="noopener">WhatsApp</a>' +
        '<a href="' + igHref + '" target="_blank" rel="noopener">Instagram @' + C.instagram + '</a>' +
      '</span>' +
    '</div></div>' +
    '<header class="site"><div class="container">' +
      '<a class="logo" href="/"><span class="logo-mark">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-7h6v7"/></svg>' +
      '</span>' + C.company + '</a>' +
      '<button class="menu-btn" aria-label="Open menu">☰</button>' +
      '<nav class="main">' +
        nav.map(function (n) {
          return '<a href="' + n[0] + '"' + (n[2] === page ? ' class="active"' : "") + ">" + n[1] + "</a>";
        }).join("") +
      "</nav>" +
      '<div class="hdr-actions">' +
        '<form class="hdr-search" action="/shop" method="get" role="search"><input name="q" type="search" placeholder="Search products…" aria-label="Search products" maxlength="60"><button aria-label="Search">🔍</button></form>' +
        '<a class="hdr-icon" href="/account" id="hdr-account" title="Sign in / my account">👤 <span>Sign in</span></a>' +
        '<a class="hdr-icon hdr-cart" href="/cart" title="Cart">🛒 <span>Cart</span> <b id="hdr-cart-count">0</b></a>' +
      "</div>" +
    "</div></header>";
  document.body.insertBefore(header, document.body.firstChild);

  var btn = header.querySelector(".menu-btn");
  var navEl = header.querySelector("nav.main");
  btn.addEventListener("click", function () { navEl.classList.toggle("open"); });
  navEl.addEventListener("click", function (e) { if (e.target.tagName === "A") navEl.classList.remove("open"); });

  // ---- Footer ----
  var footer = document.createElement("footer");
  footer.className = "site";
  footer.innerHTML =
    '<div class="container"><div class="foot-grid">' +
      "<div><h4>" + C.company + "</h4>" +
        "<p>We design, assemble, supply and support airport self-service machines and software for government airport authorities: an integrated Self Check-in &amp; Baggage Drop station and an independent Self-Immigration station.</p>" +
        '<div class="social">' +
          '<a href="' + igHref + '" target="_blank" rel="noopener" aria-label="Instagram">' + ICON.ig + "</a>" +
          '<a href="' + waHref() + '" target="_blank" rel="noopener" aria-label="WhatsApp">' + ICON.wa + "</a>" +
          '<a href="' + telHref + '" aria-label="Phone">' + ICON.phone + "</a>" +
          '<a href="mailto:' + C.email + '" aria-label="E-mail">' + ICON.mail + "</a>" +
        "</div></div>" +
      "<div><h4>Products</h4><ul>" +
        '<li><a href="/machines#station-a">Station A – Check-in &amp; Baggage Drop</a></li>' +
        '<li><a href="/machines#station-b">Station B – Self-Immigration</a></li>' +
        '<li><a href="/software">Travelgate Platform</a></li>' +
        '<li><a href="/software#dashboard">Government Control Dashboard</a></li>' +
      "</ul></div>" +
      "<div><h4>Company</h4><ul>" +
        '<li><a href="/#how">How it works</a></li>' +
        '<li><a href="/shop">Online shop</a></li>' +
        '<li><a href="/#pricing">Pricing model</a></li>' +
        '<li><a href="/offer/pilot">Pilot Bundle offer</a></li>' +
        '<li><a href="/#faq">FAQ</a></li>' +
        '<li><a href="/payment">Order &amp; pay</a></li>' +
        '<li><a href="/privacy">Privacy Policy</a></li>' +
        '<li><a href="/refund">Refund &amp; Cancellation</a></li>' +
        '<li><a href="/warranty">Warranty</a></li>' +
      "</ul></div>" +
      "<div><h4>Contact</h4><ul>" +
        '<li>📞 <a href="' + telHref + '">' + C.phone + "</a></li>" +
        '<li>💬 <a href="' + waHref() + '" target="_blank" rel="noopener">WhatsApp us</a></li>' +
        '<li>📷 <a href="' + igHref + '" target="_blank" rel="noopener">@' + C.instagram + "</a></li>" +
        '<li>✉️ <a href="mailto:' + C.email + '">' + C.email + "</a></li>" +
        "<li>📍 " + C.address + "</li>" +
      "</ul></div>" +
    "</div>" +
    '<div class="foot-bottom"><span>© ' + new Date().getFullYear() + " " + C.company + ". All rights reserved.</span>" +
    "<span>B2G airport self-service technology</span></div></div>";
  document.body.appendChild(footer);

  // ---- Travelgate Assistant (chatbot) replaces the floating WhatsApp button ----
  var ver = (document.currentScript && (document.currentScript.src.split("v=")[1] || "")) || "1";
  // the product catalogue first, then the assistant that uses it
  var catJs = document.createElement("script");
  catJs.src = "/js/catalog.js?v=" + ver;
  catJs.onload = catJs.onerror = function () {
    var cb = document.createElement("script");
    cb.src = "/js/chatbot.js?v=" + ver;
    document.body.appendChild(cb);
  };
  document.body.appendChild(catJs);

  // ---- Account name + cart count from the store API; visit tracking for analytics ----
  window.TG_csrf = function () { var m = document.cookie.match(/(?:^|; )tg_csrf=([a-f0-9]{32})/); return m ? m[1] : ""; };
  window.TG_refreshHeader = function () {
    return fetch("/api/me", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (me) {
      var c = document.getElementById("hdr-cart-count"); if (c) { c.textContent = me.cart_count; c.classList.toggle("zero", !me.cart_count); }
      var a = document.getElementById("hdr-account");
      if (a && me.user) { a.querySelector("span").textContent = me.user.role === "admin" ? "Admin" : me.user.full_name.split(" ")[0]; a.href = me.user.role === "admin" ? "/admin" : "/account"; }
      window.TG_ME = me; document.dispatchEvent(new CustomEvent("tg:me", { detail: me })); return me;
    }).catch(function () {});
  };
  window.TG_refreshHeader();
  (function () {
    var q = new URLSearchParams(location.search); var camp = (q.get("utm_campaign") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
    if (camp) try { sessionStorage.setItem("tg-campaign", camp); } catch (e) {}
    fetch("/api/track", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": window.TG_csrf() }, body: JSON.stringify({ path: location.pathname, campaign: camp }) }).catch(function () {});
  })();

  // ---- Links to the online store: data-store="/shop" → <storeUrl>/shop ----
  document.querySelectorAll("[data-store]").forEach(function (el) {
    var base = C.storeUrl || "";
    el.href = base + el.getAttribute("data-store");
    if (/^https?:/.test(base)) { el.target = "_blank"; el.rel = "noopener"; }
  });

  // ---- Fill any element marked with data-tg="..." ----
  document.querySelectorAll("[data-tg]").forEach(function (el) {
    var key = el.getAttribute("data-tg");
    var msg = el.getAttribute("data-msg") || "";
    if (key === "phone") { el.href = telHref; if (!el.dataset.keep) el.textContent = C.phone; }
    if (key === "whatsapp") { el.href = waHref(msg); el.target = "_blank"; el.rel = "noopener"; if (!el.dataset.keep) el.textContent = "+" + C.whatsapp; }
    if (key === "instagram") { el.href = igHref; el.target = "_blank"; el.rel = "noopener"; if (!el.dataset.keep) el.textContent = "@" + C.instagram; }
    if (key === "email") { el.href = "mailto:" + C.email; if (!el.dataset.keep) el.textContent = C.email; }
    if (key === "address") el.textContent = C.address;
    if (key === "hours") el.textContent = C.hours;
  });

})();
