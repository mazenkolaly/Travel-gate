(function () {
  var box = document.getElementById("acc");
  var next = new URLSearchParams(location.search).get("next") || "";
  if (!/^\/[a-z0-9\/\-]*$/i.test(next)) next = "";
  var $ = function (id) { return document.getElementById(id); };

  document.addEventListener("tg:me", function (ev) { ev.detail.user ? showAccount(ev.detail.user) : showAuth(); }, { once: true });

  function showAuth() {
    $("h").textContent = "Sign in or create an account";
    box.innerHTML = '<div class="auth box">' +
      '<div class="tabs"><button class="on" data-tab="login" type="button">Sign in</button><button data-tab="register" type="button">Create account</button></div>' +
      '<form id="login" novalidate>' +
        '<div class="field"><label for="le">Work e-mail</label><input id="le" type="email" autocomplete="username" required></div>' +
        '<div class="field"><label for="lp">Password</label><input id="lp" type="password" autocomplete="current-password" required></div>' +
        '<div id="lerr" class="msg err"></div><button class="btn btn-primary" style="width:100%">Sign in</button>' +
        '<p class="count" style="margin-top:12px">Test customer: <code>buyer@cairo-airport.test</code> / <code>Buyer#2026test</code></p>' +
      "</form>" +
      '<form id="register" hidden novalidate>' +
        '<div class="form-grid"><div class="field"><label for="rn">Full name</label><input id="rn" required maxlength="80" autocomplete="name"></div>' +
        '<div class="field"><label for="rj">Job title</label><input id="rj" maxlength="80" placeholder="e.g. Operations Director"></div></div>' +
        '<div class="field"><label for="ro">Airport / organization</label><input id="ro" required maxlength="120" autocomplete="organization"></div>' +
        '<div class="form-grid"><div class="field"><label for="re">Work e-mail</label><input id="re" type="email" required autocomplete="email"></div>' +
        '<div class="field"><label for="rph">Phone</label><input id="rph" maxlength="20" placeholder="+20 …" autocomplete="tel"></div></div>' +
        '<div class="form-grid"><div class="field"><label for="rp">Password</label><input id="rp" type="password" required autocomplete="new-password"><small>10+ characters with upper-case, lower-case and a number.</small></div>' +
        '<div class="field"><label for="rp2">Repeat password</label><input id="rp2" type="password" required autocomplete="new-password"></div></div>' +
        '<div id="pwmeter" class="count"></div>' +
        '<div id="rerr" class="msg err"></div><p class="agree">By creating an account you accept the <a href="/privacy" target="_blank">Privacy Policy</a>.</p><button class="btn btn-primary" style="width:100%">Create account</button>' +
      "</form></div>";
    box.querySelector(".tabs").addEventListener("click", function (e) {
      var t = e.target.dataset.tab; if (!t) return;
      box.querySelectorAll(".tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === t); });
      $("login").hidden = t !== "login"; $("register").hidden = t !== "register";
    });
    $("rp").addEventListener("input", function () {
      var v = this.value, ok = [v.length >= 10, /[a-z]/.test(v), /[A-Z]/.test(v), /\d/.test(v)];
      $("pwmeter").textContent = ["10+ characters", "lower-case", "upper-case", "number"].map(function (l, i) { return (ok[i] ? "✓ " : "✗ ") + l; }).join("  ·  ");
    });
    $("login").addEventListener("submit", function (e) {
      e.preventDefault(); $("lerr").textContent = "";
      api("POST", "/login", { email: $("le").value.trim(), password: $("lp").value })
        .then(function (r) { location.href = next || (r.user.role === "admin" ? "/admin" : "/account"); })
        .catch(function (x) { $("lerr").textContent = x.message; });
    });
    $("register").addEventListener("submit", function (e) {
      e.preventDefault(); $("rerr").textContent = "";
      var b = { full_name: $("rn").value.trim(), job_title: $("rj").value.trim(), organization: $("ro").value.trim(), email: $("re").value.trim(), phone: $("rph").value.trim(), password: $("rp").value, password2: $("rp2").value };
      if (b.password !== b.password2) return ($("rerr").textContent = "The two passwords do not match.");
      api("POST", "/register", b).then(function () { location.href = next || "/account?welcome=1"; }).catch(function (x) { $("rerr").textContent = x.message; });
    });
  }

  function showAccount(user) {
    $("h").textContent = "Welcome, " + user.full_name.split(" ")[0];
    $("hp").textContent = user.organization;
    box.innerHTML = (new URLSearchParams(location.search).get("welcome") ? '<div class="msg ok">Your account is ready. You can now order online.</div>' : "") +
      '<div class="tabs"><button class="on" data-tab="orders" type="button">My orders</button><button data-tab="profile" type="button">Profile</button><button data-tab="security" type="button">Password</button>' +
      (user.role === "admin" ? '<a class="btn btn-gold btn-sm" href="/admin" style="margin-left:auto">Open staff admin →</a>' : "") +
      '<button type="button" id="logout" class="btn btn-outline btn-sm" style="' + (user.role === "admin" ? "" : "margin-left:auto") + '">Sign out</button></div>' +
      '<div id="t-orders" class="box"><p class="count">Loading…</p></div>' +
      '<form id="t-profile" class="box" hidden novalidate></form>' +
      '<form id="t-security" class="box" hidden novalidate>' +
        '<div class="form-grid"><div class="field"><label for="pc">Current password</label><input id="pc" type="password" autocomplete="current-password"></div>' +
        '<div class="field"><label for="pn">New password</label><input id="pn" type="password" autocomplete="new-password"><small>10+ characters with upper-case, lower-case and a number.</small></div></div>' +
        '<div id="serr" class="msg"></div><button class="btn btn-primary">Change password</button></form>';
    box.querySelector(".tabs").addEventListener("click", function (e) {
      var t = e.target.dataset.tab; if (!t) return;
      box.querySelectorAll(".tabs button[data-tab]").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === t); });
      ["orders", "profile", "security"].forEach(function (x) { $("t-" + x).hidden = x !== t; });
    });
    $("logout").onclick = function () { api("POST", "/logout", {}).then(function () { location.href = "/"; }); };
    api("GET", "/orders").then(function (list) {
      $("t-orders").innerHTML = list.length ? '<table class="list"><thead><tr><th>Order</th><th>Date</th><th>Payment</th><th>Status</th><th class="right">Total</th></tr></thead><tbody>' +
        list.map(function (o) { return '<tr class="click" data-no="' + esc(o.order_no) + '"><td><b>' + esc(o.order_no) + "</b></td><td>" + fmtDate(o.created_at) + "</td><td>" + esc(o.payment_method.replace("_", " ").toLowerCase()) + "</td><td>" + badge(o.status, o.status_label) + "</td><td class=right>" + egp(o.total) + "</td></tr>"; }).join("") +
        "</tbody></table>" : '<div class="empty">No orders yet. <a href="/shop">Visit the shop →</a></div>';
      $("t-orders").addEventListener("click", function (e) { var tr = e.target.closest("tr[data-no]"); if (tr) location.href = "/order/" + tr.dataset.no; });
    });
    api("GET", "/profile").then(function (p) {
      $("t-profile").innerHTML = '<p class="count">Signed in as <b>' + esc(p.email) + "</b> · customer since " + fmtDate(p.created_at) + "</p>" +
        '<div class="form-grid"><div class="field"><label for="pf">Full name</label><input id="pf" value="' + esc(p.full_name) + '"></div><div class="field"><label for="pj">Job title</label><input id="pj" value="' + esc(p.job_title) + '"></div></div>' +
        '<div class="field"><label for="po">Airport / organization</label><input id="po" value="' + esc(p.organization) + '"></div>' +
        '<div class="form-grid"><div class="field"><label for="pp">Phone</label><input id="pp" value="' + esc(p.phone) + '"></div><div class="field"><label for="pco">Country</label><input id="pco" value="' + esc(p.country) + '"></div></div>' +
        '<div id="perr" class="msg"></div><button class="btn btn-primary">Save profile</button>';
    });
    $("t-profile").addEventListener("submit", function (e) {
      e.preventDefault(); var m = $("perr");
      api("PUT", "/profile", { full_name: $("pf").value.trim(), job_title: $("pj").value.trim(), organization: $("po").value.trim(), phone: $("pp").value.trim(), country: $("pco").value.trim() })
        .then(function () { m.className = "msg ok"; m.textContent = "Profile saved."; TG_refreshHeader(); }).catch(function (x) { m.className = "msg err"; m.textContent = x.message; });
    });
    $("t-security").addEventListener("submit", function (e) {
      e.preventDefault(); var m = $("serr");
      api("POST", "/password", { current: $("pc").value, password: $("pn").value })
        .then(function () { m.className = "msg ok"; m.textContent = "Password changed. Other devices were signed out."; $("pc").value = $("pn").value = ""; })
        .catch(function (x) { m.className = "msg err"; m.textContent = x.message; });
    });
    if (location.hash === "#orders") {}
  }
})();
