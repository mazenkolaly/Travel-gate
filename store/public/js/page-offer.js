(function () {
  try { sessionStorage.setItem("tg-campaign", (new URLSearchParams(location.search).get("utm_campaign") || "pilot-launch").replace(/[^a-z0-9-]/g, "").slice(0, 40)); } catch (e) {}
  document.getElementById("offer-add").addEventListener("click", function () {
    var b = this;
    api("GET", "/products/pilot-bundle").then(function (p) { return addToCart(p.id, 1, b); }).then(function (c) { if (c) location.href = "/cart"; });
  });
})();
