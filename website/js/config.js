/* =========================================================
   TRAVELGATE SITE SETTINGS — EDIT THIS FILE ONLY
   Put your real contact details and the online store address here.
   Every page reads from this file automatically.
   The website sends NO e-mails.
   ========================================================= */
window.TG_CONFIG = {
  company: "Travelgate",

  // ---- Contact (shown on the site only) ----
  phone: "+20 101 946 4071",          // shown on the site and used for "Call us"
  whatsapp: "201019464071",           // international format, digits only (no +, no spaces)
  instagram: "_kolaly_",              // Instagram username without @
  email: "mazenkolaly@gmail.com",     // shown as a contact address
  address: "Cairo, Egypt",
  hours: "Sunday – Thursday, 9:00 – 17:00",

  currency: "EGP",

  // ---- Online store ----
  // Ordering and payment happen in the Travelgate online store (folder "09 E-Business Store"):
  // cart → checkout → card (Paymob) / bank transfer / government purchase order. No payment codes.
  // storeUrl: where the store runs online (free Vercel hosting). On this computer it is http://localhost:3100
  //           When the store is hosted, put its address here, e.g. "https://store.travelgate.com".
  storeUrl: "https://travelgate-store.vercel.app"

  // Products, descriptions and prices: js/catalog.js (the same catalogue as the online store).
};
