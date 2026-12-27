/* Travelgate Assistant – a chatbot with ready answers and choice buttons, in English and Arabic.
   Answers come from the Travelgate project documentation; prices come from
   js/catalog.js (TG_CATALOG), the same catalogue as the online store. Ordering and payment happen in the store.
   Free questions about any product or service (price, specs, delivery, stock, fits, includes, compare, budget)
   are understood by understand() below; other questions use the topic keywords.
   Open it from any button with  data-chat="topic"  (e.g. data-chat="prices"). */
(function () {
  var C = window.TG_CONFIG || {};
  var lang = (function () {
    try { var s = localStorage.getItem("tg-chat-lang"); if (s) return s; } catch (e) {}
    return /^ar/i.test(navigator.language || "") ? "ar" : "en";
  })();
  var AR = function () { return lang === "ar"; };
  var tr = function (en, ar) { return AR() ? ar : en; };

  // Product data comes from js/catalog.js (TG_CATALOG) – the same catalogue the online store uses.
  var CAT = window.TG_CATALOG || [];
  var CATS = window.TG_CATS || {};
  var BY = {}; CAT.forEach(function (p) { BY[p.slug] = p; });
  var STORE = C.storeUrl || "";
  var EXT = /^https?:/.test(STORE);
  var num = function (n) { return Number(n).toLocaleString("en-US"); };
  var money = function (slug) {
    var p = BY[slug];
    if (!p) return tr("on request", "حسب الطلب");
    return tr("EGP " + num(p.price), num(p.price) + " جنيه");
  };
  var storeLink = function (path, en, ar) {
    return '<a class="tgc-link" href="' + STORE + path + '"' + (EXT ? ' target="_blank" rel="noopener"' : "") + ">" + tr(en, ar) + "</a>";
  };
  // "Buy online" button: opens the product page in the online store (add to cart → checkout → pay)
  var buyBtn = function (slug, en, ar) {
    return storeLink("/product/" + slug, "🛒 " + (en || "Order online"), "🛒 " + (ar || "اطلب أونلاين"));
  };
  var link3d = function (hash, en, ar) { return '<a class="tgc-link" href="/machines#' + hash + '">🧊 ' + tr(en, ar) + "</a>"; };
  var ul = function (items) { return "<ul>" + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul>"; };
  var ol = function (items) { return "<ol>" + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ol>"; };

  // ---------------------------------------------------------------- answers
  // label: [English, Arabic]   text(): uses tr() / AR() for the current language
  var MENU = ["stationA", "stationB", "software", "maintenance", "prices", "pilot", "install", "security", "pay", "contact"];
  var T = {
    start: {
      label: ["🏠 Main menu", "🏠 القائمة الرئيسية"],
      text: function () {
        return tr("Hi! 👋 I'm the <b>Travelgate assistant</b>. I can answer questions about our machines, software, prices and services. What would you like to know?",
          "أهلاً بك! 👋 أنا <b>مساعد Travelgate</b>. أقدر أجاوبك عن أجهزتنا والسوفت وير والأسعار والخدمات. تحب تعرف إيه؟");
      },
      next: MENU
    },
    // ---------- Station A
    stationA: {
      label: ["🧳 Station A – Check-in & Baggage Drop", "🧳 المحطة A – تسجيل الوصول وتسليم الحقائب"],
      text: function () {
        return tr("<b>Station A</b> is our <b>integrated Self Check-in &amp; Baggage Drop</b> machine. One machine takes the passenger from booking lookup to a checked-in, tagged and dropped bag – without waiting at a counter.",
          "<b>المحطة A</b> هي جهاز <b>تسجيل الوصول الذاتي وتسليم الحقائب</b> في جهاز واحد. المسافر بيخلص كل حاجة بنفسه: من البحث عن الحجز لحد تسجيل الوصول وتسليم الشنطة متعلّم عليها – من غير ما يستنى على الكاونتر.");
      },
      next: ["A_do", "A_steps", "A_inside", "A_price", "stationB"]
    },
    A_do: {
      label: ["What does Station A do?", "المحطة A بتعمل إيه؟"],
      text: function () {
        return AR()
          ? "المحطة A:" + ul(["بتجيب الحجز من نظام شركة الطيران (رقم الحجز + اسم العائلة، أو مسح باركود التذكرة)", "بتسأل لو المسافر عمل <b>check-in أونلاين</b> – لو آه بتطبع كارت الصعود على طول", "بتتأكد من الأهلية وبتعمل <b>تسجيل الوصول</b> – والمقعد بتحدده شركة الطيران", "المسافر بيأكد إن مفيش <b>ممنوعات</b> في الشنط",
              "بتطبع <b>كارت الصعود للطائرة</b>", "بتوزن <b>كل شنطة</b> وتتأكد إنها في حدود الوزن المسموح", "بتطبع <b>تاج للشنطة</b> برقم مميز",
              "الشنطة بتمشي على <b>سير بكرات</b> وحساسات بتأكد إنها اتحركت", "بتطبع <b>إيصال الحقائب</b>"])
          : "Station A:" + ul(["Finds the booking with the airline system (booking reference + surname, or ticket barcode scan)", "Asks if the passenger already <b>checked in online</b> – if yes, the boarding pass prints at once", "Checks eligibility and completes <b>check-in</b> – the seat is assigned by the airline", "Passenger confirms there are no <b>prohibited items</b> in the bags",
              "Prints the <b>boarding pass</b>", "<b>Weighs each bag</b> and checks the airline's per-bag limit", "Prints a <b>bag tag</b> with a unique Baggage ID",
              "Bag goes along a <b>roller conveyor</b>; sensors confirm it moved", "Prints a <b>baggage receipt</b>"]);
      },
      next: ["A_steps", "A_price", "A_inside", "A_overweight"]
    },
    A_steps: {
      label: ["How does a passenger use it?", "المسافر بيستخدمها إزاي؟"],
      text: function () {
        return AR()
          ? ol(["يكتب رقم الحجز واسم العائلة أو يمسح باركود التذكرة", "يجاوب: عملت check-in أونلاين؟ – لو آه الكارت بيتطبع على طول", "نظام شركة الطيران يأكد الحجز وتسجيل الوصول", "ياخد كارت الصعود للطائرة", "يأكد إن مفيش ممنوعات ويحط كل شنطة على الميزان",
              "يلزق التاج المطبوع على الشنطة", "يزق الشنطة على سير البكرات", "ياخد إيصال الحقائب ويروح للمحطة B"])
          : ol(["Types the booking reference and surname, or scans the ticket barcode", "Answers: checked in online? – if yes, the boarding pass prints at once", "The airline system confirms the booking and check-in", "Takes the boarding pass", "Confirms no prohibited items and places each bag on the scale",
              "Attaches the printed bag tag", "Pushes the bag along the roller conveyor", "Takes the baggage receipt and walks to Station B"]);
      },
      next: ["A_overweight", "A_price", "stationB"]
    },
    A_overweight: {
      label: ["What if a bag is too heavy?", "لو الشنطة وزنها زيادة؟"],
      text: function () {
        return tr("The passenger can repack and weigh the bag again. If it is still over the limit, the <b>airline's own policy</b> applies – payment, staff help or refusal, depending on the airline.",
          "المسافر يقدر يعيد ترتيب الشنطة ويوزنها تاني. ولو لسه وزنها زيادة، بتتطبق <b>سياسة شركة الطيران</b> – يا إما يدفع، أو يساعده موظف، أو تترفض، حسب كل شركة.");
      },
      next: ["A_price", "stationA"]
    },
    A_inside: {
      label: ["What's inside Station A?", "إيه اللي جوه المحطة A؟"],
      text: function () {
        return tr("Large touchscreen · ticket barcode scanner · boarding pass &amp; receipt printer · dedicated bag tag printer · digital scale with 4 load cells · manual roller conveyor · movement sensors · industrial computer · power supply · network switch · cooling fan · steel frame.",
            "شاشة لمس كبيرة · ماسح باركود التذاكر · طابعة كارت الصعود والإيصالات · طابعة مخصوصة لتاج الشنط · ميزان رقمي بـ 4 حساسات وزن · سير بكرات يدوي · حساسات حركة · كمبيوتر صناعي · مزود كهرباء · سويتش شبكة · مروحة تبريد · هيكل من الصلب.") +
          link3d("station-a", "Open Station A in 3D and take it apart", "افتح المحطة A بالـ 3D وفكّها");
      },
      next: ["A_price", "A_do"]
    },
    A_price: {
      label: ["How much is Station A?", "المحطة A بكام؟"],
      text: function () {
        return tr("<b>Station A</b> (machine): <b>", "<b>المحطة A</b> (الجهاز): <b>") + money("station-a") + "</b>" +
          tr("<br>Installation &amp; on-site training: ", "<br>التركيب والتدريب في الموقع: ") + money("installation-training") + tr(" per station", " للمحطة") +
          tr("<br>Also needed: Software licence (1 year, per airport): ", "<br>ومطلوب كمان: رخصة السوفت وير (سنة، لكل مطار): ") + money("platform-licence") +
          tr("<br>Optional: Maintenance contract (per year): ", "<br>اختياري: عقد الصيانة (في السنة): ") + money("maintenance-station-a") +
          buyBtn("station-a", "Order Station A online", "اطلب المحطة A أونلاين");
      },
      next: ["pay", "B_price", "prices"]
    },
    // ---------- Station B
    stationB: {
      label: ["🛂 Station B – Self-Immigration", "🛂 المحطة B – الجوازات الذاتية"],
      text: function () {
        return tr("<b>Station B</b> is our independent <b>Self-Immigration</b> machine. It reads the passport, checks the passenger's identity with the authorized government system using a live face photo, and prints a QR slip for the passport officer – there are no gates, and the government system always makes the decision.",
          "<b>المحطة B</b> هي جهاز <b>الجوازات الذاتية</b> المستقل. بيقرا الباسبور وبيتحقق من هوية المسافر مع النظام الحكومي المعتمد باستخدام صورة حية للوش، وبيطبع ورقة QR لضابط الجوازات – مفيش بوابات، والقرار دايماً للنظام الحكومي.");
      },
      next: ["B_do", "B_steps", "B_results", "B_inside", "B_price"]
    },
    B_do: {
      label: ["What does Station B do?", "المحطة B بتعمل إيه؟"],
      text: function () {
        return AR()
          ? "المحطة B:" + ul(["بتعرض الشروط: <b>18 سنة أو أكتر</b>، باسبور ساري، مسافر لوحده من غير أطفال", "المسافر بيختار: <b>سفر أو وصول أو رحلة داخلية</b> – وبيمسح كارت الصعود في السفر والداخلي",
              "<b>قارئ الباسبور</b> بيقرا الوثيقة (أو الرقم القومي للداخلي) والمسافر بيأكد سنه بس", "للوصول: الأجانب بيمسحوا <b>التأشيرة</b> (e-Visa QR أو صفحة التأشيرة)", "بتصوّر <b>صورة حية HD</b> للتحقق من الوش", "المصريين بيجاوبوا <b>إقرار سفر</b> (التجنيد للرجالة بس)", "بتطبع <b>ورقة QR</b> – النتيجة مش بتظهر للمسافر، وضابط الجوازات بيمسحها"]) +
            "Travelgate <b>مبتحتفظش</b> بأي بيانات بيومترية حكومية."
          : "Station B:" + ul(["Shows the rules: <b>18 or older</b>, valid passport, travelling alone without children", "Passenger chooses <b>departure, arrival or domestic</b> – departure and domestic scan the boarding pass",
              "The <b>passport reader</b> reads the document (national ID for domestic); the passenger only confirms the age", "Arrival: foreign visitors scan their <b>visa</b> (e-Visa QR or visa page)", "Takes a <b>live HD photo</b> for government face verification", "Egyptians answer a short <b>travel declaration</b> (military status for men only)", "Prints a <b>QR slip</b> – the result is not shown; the passport officer scans it"]) +
            "Travelgate does <b>not</b> keep government biometric records.";
      },
      next: ["B_steps", "B_results", "B_price"]
    },
    B_steps: {
      label: ["How does a passenger use it?", "المسافر بيستخدمها إزاي؟"],
      text: function () {
        return AR()
          ? ol(["يقرا الشروط ويختار نوع الرحلة", "يمسح كارت الصعود (سفر أو داخلي)", "يحط الباسبور على القارئ ويأكد سنه", "يمسح التأشيرة لو أجنبي واصل", "يبص للكاميرا عشان تتاخد صورة حية", "يجاوب إقرار السفر لو مصري", "ياخد ورقة QR ويسلمها لضابط الجوازات"])
          : ol(["Reads the rules and chooses the journey", "Scans the boarding pass (departure or domestic)", "Places the passport on the reader and confirms the age", "Scans the visa if arriving as a foreign visitor", "Looks at the camera for a live photo", "Answers the travel declaration if Egyptian", "Takes the QR slip to the passport officer"]);
      },
      next: ["B_results", "B_price", "stationA"]
    },
    B_results: {
      label: ["What happens with the result?", "النتيجة بتروح فين؟"],
      text: function () {
        return tr("The government decides: <b>Approved</b>, <b>Rejected</b> or <b>Referred</b>. The screen does <b>not</b> show it – Station B prints a <b>QR slip</b>, the passenger hands it to the passport officer, and the officer scans it to see the result and act. There are no gates.",
          "الحكومة بتقرر: <b>مقبول</b> أو <b>مرفوض</b> أو <b>محوّل للمراجعة</b>. الشاشة <b>مش</b> بتعرض النتيجة – المحطة B بتطبع <b>ورقة QR</b>، والمسافر بيسلمها لضابط الجوازات اللي بيمسحها ويشوف النتيجة ويتصرف. مفيش بوابات.");
      },
      next: ["B_price", "security"]
    },
    B_inside: {
      label: ["What's inside Station B?", "إيه اللي جوه المحطة B؟"],
      text: function () {
        return tr("Large touchscreen · passport / ID reader · barcode scanner · HD camera with LED illumination · QR slip printer · industrial computer · power supply · network module · cooling fan · steel frame.",
            "شاشة لمس كبيرة · قارئ باسبور / بطاقة · ماسح باركود · كاميرا HD بإضاءة LED · طابعة ورق QR · كمبيوتر صناعي · مزود كهرباء · وحدة شبكة · مروحة تبريد · هيكل من الصلب.") +
          link3d("station-b", "Open Station B in 3D and take it apart", "افتح المحطة B بالـ 3D وفكّها");
      },
      next: ["B_price", "B_do"]
    },
    B_price: {
      label: ["How much is Station B?", "المحطة B بكام؟"],
      text: function () {
        return tr("<b>Station B</b> (machine): <b>", "<b>المحطة B</b> (الجهاز): <b>") + money("station-b") + "</b>" +
          tr("<br>Installation &amp; on-site training: ", "<br>التركيب والتدريب في الموقع: ") + money("installation-training") + tr(" per station", " للمحطة") +
          tr("<br>Also needed: Software licence (1 year, per airport): ", "<br>ومطلوب كمان: رخصة السوفت وير (سنة، لكل مطار): ") + money("platform-licence") +
          tr("<br>Optional: Maintenance contract (per year): ", "<br>اختياري: عقد الصيانة (في السنة): ") + money("maintenance-station-b") +
          buyBtn("station-b", "Order Station B online", "اطلب المحطة B أونلاين");
      },
      next: ["pay", "A_price", "prices"]
    },
    // ---------- software
    software: {
      label: ["🖥️ Software platform", "🖥️ السوفت وير"],
      text: function () {
        return AR()
          ? "<b>منصة Travelgate</b> بتشغّل كل المحطات وبتدي فريقك <b>لوحة تحكم حكومية</b> واحدة فيها:" +
            ul(["إدارة الأجهزة عن بعد – الحالة والإصدارات والاتصال والصحة", "إدارة المستخدمين والصلاحيات", "سجلات المراجعة (Audit Logs)", "إدارة الاستثناءات بذكاء", "تحليلات وتقارير متقدمة"]) +
            "والمنصة متركبة <b>داخل الجهة الحكومية</b> (On-premises)."
          : "The <b>Travelgate Platform</b> runs every station and gives your team one <b>Government Control Dashboard</b>:" +
            ul(["Remote Device Management – status, versions, connectivity, health", "User &amp; Role Management", "Audit Logs", "Smart Exception Management", "Advanced Analytics &amp; Reports"]) +
            "It is hosted <b>on-premises</b> in your government environment.";
      },
      next: ["SW_price", "SW_updates", "security", "offline"]
    },
    SW_price: {
      label: ["How much is the software?", "السوفت وير بكام؟"],
      text: function () {
        return tr("<b>Software licence</b> (1 year, per airport): <b>", "<b>رخصة السوفت وير</b> (سنة، لكل مطار): <b>") + money("platform-licence") + "</b>" +
          tr("<br>One licence covers <b>all stations</b> in the airport.", "<br>رخصة واحدة بتغطي <b>كل المحطات</b> في المطار.") +
          buyBtn("platform-licence", "Order the licence online", "اطلب الرخصة أونلاين");
      },
      next: ["maintenance", "prices"]
    },
    SW_updates: {
      label: ["How are updates installed?", "التحديثات بتتنزل إزاي؟"],
      text: function () {
        return tr("Every update is first installed on a <b>test station</b>, checked, then <b>approved by your government team</b> before it goes to all stations.",
          "أي تحديث بيتنزل الأول على <b>محطة تجريبية</b>، ويتراجع، وبعدين <b>يوافق عليه فريقكم الحكومي</b> قبل ما ينزل على كل المحطات.");
      },
      next: ["SW_price", "security"]
    },
    // ---------- maintenance
    maintenance: {
      label: ["🔧 Maintenance & support", "🔧 الصيانة والدعم"],
      text: function () {
        return AR()
          ? "عقد الصيانة بيشمل:" + ul(["صيانة وقائية – فحوصات، معايرة الميزان، فحص الكاميرا والطابعات والسير والحساسات", "صيانة إصلاحية وإصلاحات متخصصة", "تحديثات السوفت وير", "كمية سنوية من رولات الورق والتاج، بتتبعت كل شهرين", "<b>كل قطع الغيار</b> اللي تبوظ أو تستهلك (طابعات، سكانر، ميزان، قارئ، كاميرا) من غير تكلفة زيادة",
              "دعم فني في مواعيد العمل", "خصم 25 % على كل عقد لو 3 محطات أو أكتر"]) + "العطل اللي من ناحيتكم بنصلحه ببلاش لحد 25 % من سعر العقد في السنة، وبتدفعوا الزيادة بس. وعيوبنا إحنا في أول سنة داخلة في الضمان المجاني."
          : "Our maintenance contract includes:" + ul(["Preventive maintenance – checks, scale calibration, camera, printer, conveyor and sensor inspection", "Corrective maintenance and specialized repairs", "Software updates", "A yearly set of paper and bag-tag rolls, sent every 2 months",
              "<b>All replacement parts</b> that wear out or fail (printers, scanner, scale, reader, camera) at no extra cost", "Business-hours technical support", "25 % off each contract from 3 stations"]) + "Damage from your side is repaired free up to 25 % of the contract price a year; you pay only the cost above that. Faults that are ours are under the free 1-year warranty.";
      },
      next: ["warranty", "MNT_price", "MNT_remote"]
    },
    MNT_price: {
      label: ["How much is maintenance?", "الصيانة بكام؟"],
      text: function () {
        return tr("<b>Maintenance contract</b> – per station per year (before VAT):", "<b>عقد الصيانة</b> – لكل محطة في السنة (قبل الضريبة):") +
          "<table class='tgc-table'><tr><td>" + tr("Station A", "المحطة A") + "</td><td><b>" + money("maintenance-station-a") + "</b></td></tr>" +
          "<tr><td>" + tr("Station B", "المحطة B") + "</td><td><b>" + money("maintenance-station-b") + "</b></td></tr></table>" +
          tr("All replacement parts are included. <b>25 % off each contract</b> when you order for 3 or more stations.", "كل قطع الغيار داخلة. و<b>خصم 25 % على كل عقد</b> لو طلبت لـ 3 محطات أو أكتر.") +
          buyBtn("maintenance-station-a", "Order maintenance – Station A", "اطلب صيانة المحطة A") +
          buyBtn("maintenance-station-b", "Order maintenance – Station B", "اطلب صيانة المحطة B");
      },
      next: ["prices"]
    },
    MNT_remote: {
      label: ["Can you fix it remotely?", "ممكن تصلحوها عن بعد؟"],
      text: function () {
        return tr("Yes – but only with <b>your approval</b>. Every remote support session is approved by the government, time-limited and logged, and our team sees <b>technical data only</b> (device health, software status) – never passenger data.",
          "أيوه – بس <b>بموافقتكم</b>. أي جلسة دعم عن بعد لازم توافق عليها الجهة الحكومية، وبتكون لوقت محدد ومتسجلة، وفريقنا بيشوف <b>بيانات فنية بس</b> (حالة الجهاز والسوفت وير) – ومش بيشوف أي بيانات مسافرين.");
      },
      next: ["security", "MNT_price"]
    },
    // ---------- prices
    prices: {
      label: ["💰 Prices", "💰 الأسعار"],
      text: function () {
        var rows = [["station-a", "Station A – Check-in &amp; Baggage Drop", "المحطة A – تسجيل الوصول والحقائب"], ["station-b", "Station B – Self-Immigration", "المحطة B – الجوازات الذاتية"],
          ["installation-training", "Installation &amp; training (per station)", "التركيب والتدريب (للمحطة)"], ["platform-licence", "Software licence (1 year, per airport)", "رخصة السوفت وير (سنة، لكل مطار)"],
          ["maintenance-station-a", "Maintenance – Station A (1 year)", "الصيانة – المحطة A (سنة)"], ["maintenance-station-b", "Maintenance – Station B (1 year)", "الصيانة – المحطة B (سنة)"],
          ["pilot-bundle", "Airport Pilot Bundle (A + B + licence + installation)", "باقة المطار التجريبية (A + B + الرخصة + التركيب)"]];
        return tr("Our starting prices in EGP, before 14 % VAT:", "أسعارنا المبدئية بالجنيه قبل ضريبة 14 %:") +
          "<table class='tgc-table'>" + rows.map(function (r) { return "<tr><td>" + tr(r[1], r[2]) + "</td><td><b>" + money(r[0]) + "</b></td></tr>"; }).join("") + "</table>" +
          tr("Replacement parts are included in the maintenance contracts. Add what you need to the cart and pay at checkout.", "قطع الغيار داخلة في عقود الصيانة. ضيف اللي محتاجه للكارت وادفع في الـ Checkout.") +
          storeLink("/shop", "🛒 Open the online store", "🛒 افتح المتجر الإلكتروني");
      },
      next: ["full", "A_price", "B_price", "pay"]
    },
    full: {
      label: ["Full solution price", "سعر الحل الكامل"],
      text: function () {
        var sep = (BY["station-a"] ? BY["station-a"].price + BY["station-b"].price + 2 * BY["installation-training"].price + BY["platform-licence"].price : 0);
        return tr("<b>Full solution</b> – Station A + Station B, installation, training and first-year software licence – is sold as the <b>Airport Pilot Bundle</b>: <b>",
          "<b>الحل الكامل</b> – المحطة A + المحطة B + التركيب + التدريب + رخصة السوفت وير لأول سنة – بيتباع كـ <b>باقة المطار التجريبية</b>: <b>") + money("pilot-bundle") + "</b>" +
          (sep ? tr(" instead of EGP " + num(sep) + " separately.", " بدل " + num(sep) + " جنيه لو اتشروا منفصلين.") : "") +
          buyBtn("pilot-bundle", "Order the bundle online", "اطلب الباقة أونلاين");
      },
      next: ["pilot", "pay"]
    },
    // ---------- pilot
    pilot: {
      label: ["🧪 Pilot project", "🧪 المشروع التجريبي"],
      text: function () {
        return AR()
          ? "بنبدأ بـ <b>مشروع تجريبي بجهازين</b> (محطة A + محطة B) في مطار واحد:" +
            ol(["تجهيز وضبط المحطتين", "اختبارات في المعمل", "اختبار الربط مع أنظمة شركات الطيران والجهات الحكومية", "التركيب وتدريب فريقكم في الموقع", "اختبارات القبول مع فريقكم", "موافقتكم، وبعدها التوسع على مراحل"]) +
            "سعر باقة المشروع التجريبي: <b>" + money("pilot-bundle") + "</b>" + buyBtn("pilot-bundle", "", "اطلب الباقة أونلاين")
          : "We start with a <b>2-machine pilot</b> (one Station A + one Station B) in one airport:" +
            ol(["Build and configure the stations", "Laboratory testing", "Integration testing with airline &amp; government systems", "Installation and on-site staff training", "Acceptance testing with your team", "Your approval, then phased rollout"]) +
            "Pilot Bundle price: <b>" + money("pilot-bundle") + "</b>" + buyBtn("pilot-bundle", "Order the Pilot Bundle online");
      },
      next: ["install", "prices"]
    },
    // ---------- installation
    install: {
      label: ["🛠️ Installation & training", "🛠️ التركيب والتدريب"],
      text: function () {
        return tr("Installation is shared: <b>your team</b> provides the site (power, network, space) and <b>Travelgate</b> defines the requirements, installs and configures the stations.<br>We also give <b>on-site training</b> to your staff. Installation &amp; training: <b>" + money("installation-training") + "</b> per station (before VAT); it is included in the Airport Pilot Bundle." + buyBtn("installation-training", "Order installation online"),
          "التركيب مسؤولية مشتركة: <b>فريقكم</b> بيجهز الموقع (الكهرباء والشبكة والمساحة) و<b>Travelgate</b> بتحدد المتطلبات وبتركّب وتضبط المحطات.<br>وكمان بنعمل <b>تدريب في الموقع</b> لفريقكم. التركيب والتدريب: <b>" + money("installation-training") + "</b> للمحطة (قبل الضريبة)، وداخلين في باقة المطار التجريبية." + buyBtn("installation-training", "", "اطلب التركيب أونلاين"));
      },
      next: ["maintenance", "pilot", "prices"]
    },
    // ---------- security
    security: {
      label: ["🔒 Security & data", "🔒 الأمان والبيانات"],
      text: function () {
        return AR()
          ? ul(["متركبة <b>داخل الجهة الحكومية</b> وتحت سيطرتها – والحكومة هي المالكة لكل بيانات المسافرين", "تشفير البيانات المخزنة، وTLS وVPN", "تسجيل دخول متعدد العوامل وصلاحيات حسب الدور",
              "سجلات مراجعة كاملة", "مطابقة الوش بيعملها النظام الحكومي", "الدعم عن بعد بموافقة الجهة الحكومية فقط"])
          : ul(["Hosted <b>on-premises</b> under government control – the government owns all passenger data", "Encryption of stored data, TLS and VPN", "Multi-factor login and role-based permissions",
              "Full audit logs", "Face comparison is done by the government system", "Remote support only with government approval"]);
      },
      next: ["offline", "software", "MNT_remote"]
    },
    offline: {
      label: ["What if the internet goes down?", "لو النت فصل؟"],
      text: function () {
        return AR()
          ? "المحطة بتفضل آمنة:" + ul(["<b>لو نظام شركة الطيران وقع:</b> تسجيل الوصول الجديد بيقف، وتسليم الشنط بيكمل بس للي سجلوا وصولهم قبل كده", "<b>لو النظام الحكومي وقع:</b> الجوازات الذاتية بتقف والمسافرين بيروحوا للضابط",
              "<b>لما الاتصال يرجع:</b> البيانات بتتزامن أوتوماتيك"]) + "نسبة التشغيل المستهدفة: <b>99.9%</b>، ومحددة في عقد الـ SLA."
          : "The station stays safe:" + ul(["<b>Airline system down:</b> new check-ins pause; bag drop continues only for passengers already checked in", "<b>Government system down:</b> self-immigration pauses and passengers go to an officer",
              "<b>Connection back:</b> data syncs automatically"]) + "Target availability: <b>99.9%</b>, defined in your SLA.";
      },
      next: ["security", "maintenance"]
    },
    // ---------- payment
    pay: {
      label: ["💳 How to order & pay", "💳 طريقة الطلب والدفع"],
      text: function () {
        return (AR()
          ? "مفيش أكواد دفع – الطلب والدفع من المتجر الإلكتروني:" + ol(["افتح المتجر وضيف المنتجات للكارت (الأجهزة، الرخصة، الخدمات، قطع الغيار)", "سجّل دخول أو اعمل حساب لمطارك أو جهتك (مرة واحدة)", "في الـ Checkout اكتب المطار واختار طريقة الدفع",
              "ادفع: <b>كارت</b> (فيزا / ماستركارد / ميزة عن طريق Paymob)، أو <b>تحويل بنكي</b>، أو <b>أمر شراء حكومي</b> (PO) بشروط 30 يوم", "تابع الطلب والفاتورة من «حسابي»"])
          : "No payment codes – you order and pay in our online store:" + ol(["Open the store and add products to the cart (machines, licence, services, consumables)", "Sign in or create an account for your airport or organisation (once)", "At checkout, enter the delivery airport and choose how to pay",
              "Pay by <b>card</b> (Visa / Mastercard / Meeza via Paymob), <b>bank transfer</b>, or a <b>government purchase order</b> (PO, net 30)", "Follow the order, invoice and delivery in “My account”"])) +
          storeLink("/shop", "🛒 Open the online store", "🛒 افتح المتجر الإلكتروني");
      },
      next: ["prices", "contact"]
    },
    // ---------- store policies
    refund: {
      label: ["↩️ Cancel & refund", "↩️ الإلغاء والاسترجاع"],
      text: function () {
        return (AR()
          ? ul(["<b>قبل الشحن:</b> تقدر تلغي الطلب وترجع فلوسك كاملة", "<b>المستهلكات:</b> ترجع خلال 14 يوم لو العلبة مقفولة", "<b>المحطات:</b> خلال 14 يوم من التسليم لو لسه متركبتش", "<b>منتج معيوب:</b> خلال 14 يوم من التسليم بنصلحه أو نبدله أو نرجع المبلغ على حسابنا، والمحطات عليها ضمان سنة ببلاش", "العطل اللي من ناحيتكم مش بيرجع فلوسه"])
          : ul(["<b>Before shipping:</b> cancel and get a full refund", "<b>Consumables:</b> return within 14 days, unopened", "<b>Stations:</b> within 14 days of delivery if not yet installed", "<b>Faulty product:</b> within 14 days of delivery we repair, replace or refund at our cost; stations also have a free 1-year warranty", "Damage from your side is not refunded"])) +
          storeLink("/refund", "Read the full refund policy", "اقرا سياسة الاسترجاع كاملة");
      },
      next: ["warranty", "privacy", "contact"]
    },
    warranty: {
      label: ["🛡️ Warranty", "🛡️ الضمان"],
      text: function () {
        return (AR()
          ? "كل محطة عليها <b>ضمان سنة ببلاش من يوم التركيب</b>:" + ul(["<b>العيب من عندنا</b> (قطعة أو سوفت وير): بنصلح أو نبدل على حسابنا", "<b>العطل من ناحيتكم ومعاكم عقد صيانة:</b> ببلاش لحد 25 % من سعر العقد في السنة، وبتدفعوا الزيادة بس", "<b>العطل من ناحيتكم ومن غير عقد:</b> بتدفعوا التكلفة كاملة", "السيستم بتاعنا بيتابع حالة القطع، وبنبعتلكم تقرير بالسبب قبل أي حساب"])
          : "Every station has a <b>free 1-year warranty from the installation day</b>:" + ul(["<b>Our fault</b> (part or software): we repair or replace at our cost", "<b>Your side, with a maintenance contract:</b> free up to 25 % of the contract price a year; you pay only the rest", "<b>Your side, without a contract:</b> you pay the full cost", "Our platform follows every part, and you get a report with the cause before any charge"])) +
          storeLink("/warranty", "Read the full warranty", "اقرا الضمان كامل");
      },
      next: ["maintenance", "refund", "contact"]
    },
    privacy: {
      label: ["🔏 Privacy", "🔏 الخصوصية"],
      text: function () {
        return (AR()
          ? ul(["بنطلب بيانات الطلب بس: الاسم والجهة والإيميل والتليفون وعنوان التسليم", "رقم الكارت مش بيتخزن – آخر 4 أرقام بس", "الباسورد متخزن مشفّر (hash)", "مفيش كوكيز إعلانات ومش بنبيع بياناتك", "تقدر تطلب تشوف بياناتك أو تعدلها أو تمسحها"])
          : ul(["We ask only for order details: name, organisation, e-mail, phone and delivery address", "Card numbers are never stored – only the last four digits", "Passwords are saved as a hash", "No advertising cookies, and we do not sell your data", "You can ask to see, correct or delete your data"])) +
          storeLink("/privacy", "Read the full privacy policy", "اقرا سياسة الخصوصية كاملة");
      },
      next: ["refund", "security", "contact"]
    },
    // ---------- contact
    contact: {
      label: ["📞 Talk to our team", "📞 كلّم فريقنا"],
      text: function () {
        var wa = "https://wa.me/" + C.whatsapp;
        return tr("You can reach us directly:", "تقدر تتواصل معانا مباشرة:") +
          "<br>📞 <a dir='ltr' href='tel:" + String(C.phone || "").replace(/[^\d+]/g, "") + "'>" + C.phone + "</a>" +
          "<br>💬 <a href='" + wa + "' target='_blank' rel='noopener'>WhatsApp</a>" +
          "<br>📷 <a href='https://instagram.com/" + C.instagram + "' target='_blank' rel='noopener'>@" + C.instagram + "</a>" +
          "<br><small>" + tr(C.hours || "", "من الأحد للخميس، 9:00 – 17:00") + "</small>";
      },
      next: ["prices", "pay", "start"]
    }
  };
  var label = function (id) { return T[id].label[AR() ? 1 : 0]; };

  // free text → topic (English and Arabic words)
  var PRICE = "price|cost|how much|سعر|بكام|تكلف|كام";
  var KEYWORDS = [
    ["warranty", /warrant|guarantee|ضمان/i],
    ["refund", /refund|money back|cancel|return (policy|it|the|my|a )|can i return|استرجاع|استرداد|ارجع|أرجع|مرتجع|فلوسي|الغي|ألغي|الغاء|إلغاء/i],
    ["privacy", /privacy|personal data|my data|cookie|خصوصيه|خصوصية|بياناتي|كوكيز/i],
    ["prices", /quot|عرض سعر|عرض اسعار|عرض أسعار|offer/i],
    ["A_price", new RegExp("(station\\s*a|check.?in|baggage|bag drop|شنط|تشيك|الأول|المحطة a|محطة a).*(" + PRICE + ")|(" + PRICE + ").*(station\\s*a|check.?in|baggage|شنط|تشيك|محطة a)", "i")],
    ["B_price", new RegExp("(station\\s*b|immigration|passport|هجرة|جواز|الجوازات|محطة b).*(" + PRICE + ")|(" + PRICE + ").*(station\\s*b|immigration|هجرة|جواز|محطة b)", "i")],
    ["SW_price", new RegExp("(software|licen|سوفت|برنامج|رخص).*(" + PRICE + ")|(" + PRICE + ").*(software|licen|سوفت|برنامج|رخص)", "i")],
    ["MNT_price", new RegExp("(mainten|صيان).*(" + PRICE + ")|(" + PRICE + ").*(mainten|صيان)", "i")],
    ["full", new RegExp("(full|complete|كامل|الكل).*(" + PRICE + ")|(" + PRICE + ").*(full|complete|كامل)", "i")],
    ["prices", /price|cost|how much|سعر|اسعار|أسعار|بكام|تكلف|فلوس/i],
    ["A_overweight", /overweight|too heavy|تقيل|تقيلة|وزن زايد|الوزن زيادة/i],
    ["stationA", /station\s*a\b|محطة a|check.?in|baggage|bag drop|scale|conveyor|boarding|شنط|شنطة|تشيك|ميزان|حقائب/i],
    ["B_results", /reject|refer|approv|مرفوض|رفض|مقبول/i],
    ["stationB", /station\s*b\b|محطة b|immigration|passport|face|camera|هجرة|جواز|الجوازات|كاميرا|وش/i],
    ["SW_updates", /update|تحديث/i],
    ["software", /software|licen|dashboard|platform|سوفت|برنامج|داشبورد|لوحة/i],
    ["MNT_remote", /remote|عن بعد/i],
    ["maintenance", /mainten|support|repair|spare|warrant|صيان|دعم|عطل|اصلاح|إصلاح|ضمان/i],
    ["pilot", /pilot|trial|تجرب|تجريبي/i],
    ["install", /install|train|setup|تركيب|تدريب/i],
    ["offline", /offline|internet|down|network|النت|نت |انترنت|إنترنت|فصل/i],
    ["security", /secur|data|privacy|biometric|أمان|امان|بيانات|خصوصي/i],
    ["pay", /pay|instapay|invoice|receipt|دفع|ادفع|فاتور|انستاباي|إنستاباي/i],
    ["contact", /contact|phone|call|whatsapp|email|human|person|تواصل|رقم|اتصل|واتس|ايميل|إيميل|حد/i],
    ["start", /^(hi|hello|hey|menu|start|السلام|سلام|اهلا|أهلا|مرحبا|هاي|القائمة)/i]
  ];

  // ================================================================ product & service questions
  // Understands free questions about any product or service in TG_CATALOG (js/catalog.js):
  // what it is, price, specs, delivery time, stock, what it fits, what is included, how to order,
  // comparisons, cheapest / budget, and lists by category. Follow-up questions use the last product.
  var NORM = function (s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/[^\w\u0600-\u06FF\s.,-]/g, " ").replace(/\s+/g, " ").trim();
  };
  CAT.forEach(function (p) { p._kw = (p.kw || []).map(NORM); p._text = NORM(p.name[0] + " " + p.name[1] + " " + p.short[0] + " " + p.short[1]); });
  var lastProduct = null;
  var TOPIC_PRODUCT = { stationA: "station-a", A_do: "station-a", A_steps: "station-a", A_inside: "station-a", A_price: "station-a", A_overweight: "station-a",
    stationB: "station-b", B_do: "station-b", B_steps: "station-b", B_inside: "station-b", B_price: "station-b", B_results: "station-b",
    software: "platform-licence", SW_price: "platform-licence", SW_updates: "platform-licence", pilot: "pilot-bundle", full: "pilot-bundle", install: "installation-training" };

  var INTENTS = [
    ["compare", /differ|compare|\bvs\b|versus|which is better|الفرق|فرق|قارن|مقارنه|احسن|افضل/],
    ["price", /price|cost|how much|pricing|بكام|سعر|السعر|تكلف|تمن|ثمن|فلوس|كام جنيه/],
    ["specs", /spec|feature|technical|detail|dimension|مواصفات|المواصفات|تفاصيل|مميزات|امكانيات|إمكانيات/],
    ["delivery", /deliver|lead time|how long|how many days|when.*(arriv|ship|get)|ship|توصيل|يوصل|توصل|يتسلم|استلام|امتي|كام يوم|مده التوريد|شحن|التوريد/],
    ["stock", /stock|availab|have it|متاح|متاحه|متوفر|متوفره|موجود|موجوده|المخزون|فيه منه/],
    ["fits", /\bfit|compatib|work with|which station|use with|يركب|تركب|ينفع|تنفع|متوافق|لانهي محطه|لاي محطه|انهي محطه|مع انهي/],
    ["includes", /includ|come with|in the box|what do i get|بيشمل|بتشمل|بيشمل ايه|فيها ايه|فيه ايه|معاه ايه|بيجي معاه|بتيجي معاها|يشمل/],
    ["order", /\bbuy|order|purchase|add to cart|checkout|اشتري|اشتريه|اطلب|اطلبه|عايز اشتري|شراء|اضيف|اضيفه|للكارت/],
    ["info", /what is|what's|what are|tell me|describe|explain|about|ايه هو|ايه هي|ايه ده|ايه دي|يعني ايه|عرفني|اشرح|احكيلي|بيعمل ايه|بتعمل ايه|وظيفه/]
  ];
  var CAT_RX = {
    parts: /consumab|supplies|paper and tags|مستهلكات|المستهلكات|ورق وتاج/,
    services: /services|خدمات|الخدمات/,
    software: /software products|licences|licenses|البرامج|السوفت وير والرخص|الرخص/,
    machines: /machines|devices|stations|الاجهزه|اجهزه|المحطات/
  };
  var LIST_RX = /all products|what do you (sell|have|offer)|catalog|product list|list|show me|كل المنتجات|بتبيعوا ايه|عندكم ايه|المنتجات|المتاح|ورني|وريني|اعرض/;

  var vat = function (n) { return Math.round(n * 1.14); };
  var daysAr = function (n) { return n >= 3 && n <= 10 ? n + " أيام عمل" : n + " يوم عمل"; };
  var pname = function (p) { return p.name[AR() ? 1 : 0]; };
  var unitOf = function (p) { return p.unit[AR() ? 1 : 0]; };
  var priceLine = function (p) {
    return tr("💰 <b>EGP " + num(p.price) + "</b> per " + unitOf(p) + " (before VAT) · EGP " + num(vat(p.price)) + " with 14 % VAT",
      "💰 <b>" + num(p.price) + " جنيه</b> لكل " + unitOf(p) + " (قبل الضريبة) · " + num(vat(p.price)) + " جنيه بضريبة 14 %");
  };
  var leadLine = function (p) {
    return tr("🚚 Usually " + (p.cat === "services" ? "scheduled" : p.cat === "software" ? "activated" : "delivered") + " within <b>" + p.lead + " working days</b> after the order is confirmed",
      "🚚 عادةً " + (p.cat === "services" ? "بيتحدد ميعادها" : p.cat === "software" ? "بتتفعّل" : "بيوصل") + " خلال <b>" + daysAr(p.lead) + "</b> من تأكيد الطلب");
  };
  var stockLine = function (p) {
    if (p.cat === "services" || p.cat === "software") return tr("✅ Always available – we schedule it after your order.", "✅ متاحة دايماً – بنحدد الميعاد بعد طلبك.");
    if (p.stock == null) return tr("📦 Live stock is shown on the product page in the store.", "📦 المخزون الحالي بيظهر في صفحة المنتج في المتجر.");
    return p.stock > 0 ? tr("✅ In stock now (" + p.stock + " available).", "✅ متاح دلوقتي (" + p.stock + " في المخزن).")
      : tr("⏳ Out of stock right now – you can still order; delivery takes about " + p.lead + " working days.", "⏳ مش متاح في المخزن دلوقتي – تقدر تطلبه برضه وهيوصل في حوالي " + daysAr(p.lead) + ".");
  };
  var specsTable = function (p) {
    return "<table class='tgc-table'>" + p.specs.map(function (s) { return "<tr><td>" + (AR() ? s[1] : s[0]) + "</td><td><b>" + (AR() ? s[3] : s[2]) + "</b></td></tr>"; }).join("") + "</table>";
  };
  var includesOf = function (p) {
    var row = p.specs.filter(function (s) { return /includ|you get|in the kit|rolls|covers/i.test(s[0]); });
    return row.length ? row.map(function (s) { return (AR() ? s[1] : s[0]) + ": <b>" + (AR() ? s[3] : s[2]) + "</b>"; }).join("<br>") : p.desc[AR() ? 1 : 0];
  };

  var ANSWER = {
    info: function (p) { return "<b>" + pname(p) + "</b><br>" + p.short[AR() ? 1 : 0] + "<br><br>" + p.desc[AR() ? 1 : 0] + "<br><br>" + priceLine(p) + "<br>" + leadLine(p) + buyBtn(p.slug); },
    price: function (p) {
      return "<b>" + pname(p) + "</b><br>" + priceLine(p) +
        (p.slug === "pilot-bundle" ? tr("<br>Includes both stations, the 1-year licence, installation and training.", "<br>بتشمل المحطتين ورخصة السنة والتركيب والتدريب.") : "") +
        (p.cat === "machines" && p.slug !== "pilot-bundle" ? tr("<br>Add installation & training (" + money("installation-training") + " per station) and the platform licence (" + money("platform-licence") + " / year).",
          "<br>ضيف التركيب والتدريب (" + money("installation-training") + " للمحطة) ورخصة المنصة (" + money("platform-licence") + " / سنة).") : "") + buyBtn(p.slug);
    },
    specs: function (p) { return tr("<b>" + pname(p) + "</b> – specifications:", "<b>" + pname(p) + "</b> – المواصفات:") + specsTable(p) + buyBtn(p.slug); },
    delivery: function (p) { return "<b>" + pname(p) + "</b><br>" + leadLine(p) + ".<br>" + stockLine(p) + buyBtn(p.slug); },
    stock: function (p) { return "<b>" + pname(p) + "</b><br>" + stockLine(p) + "<br>" + leadLine(p) + "." + buyBtn(p.slug); },
    fits: function (p) { return "<b>" + pname(p) + "</b><br>🔧 " + tr("Works with: ", "بيشتغل مع: ") + "<b>" + p.fits[AR() ? 1 : 0] + "</b>" + buyBtn(p.slug); },
    includes: function (p) { return "<b>" + pname(p) + "</b><br>" + includesOf(p) + buyBtn(p.slug); },
    order: function (p) {
      return tr("To order <b>" + pname(p) + "</b>: open it in the store, choose the quantity and <b>Add to cart</b>, then sign in and pick card, bank transfer or purchase order at checkout.",
        "علشان تطلب <b>" + pname(p) + "</b>: افتحه في المتجر، اختار الكمية ودوس <b>Add to cart</b>، وبعدين سجّل دخول واختار كارت أو تحويل بنكي أو أمر شراء في الـ Checkout.") + "<br>" + priceLine(p) + buyBtn(p.slug);
    }
  };
  var INTENT_CHIPS = [["price", "💰 Price", "💰 السعر"], ["specs", "📋 Specs", "📋 المواصفات"], ["delivery", "🚚 Delivery time", "🚚 مدة التوصيل"], ["fits", "🔧 What it fits", "🔧 بيركب على إيه"], ["includes", "📦 What's included", "📦 بيشمل إيه"], ["order", "🛒 How to order", "🛒 إزاي أطلب"]];

  function productChips(p, used) {
    var list = INTENT_CHIPS.filter(function (c) { return c[0] !== used; }).map(function (c) {
      return { l: [c[1], c[2]], f: function () { answerProduct(p, c[0]); } };
    });
    CAT.filter(function (q) { return q.cat === p.cat && q.slug !== p.slug; }).slice(0, 2).forEach(function (q) {
      list.push({ l: ["➕ " + q.name[0], "➕ " + q.name[1]], f: function () { answerProduct(q, "info"); } });
    });
    return list;
  }
  function answerProduct(p, intent) {
    intent = ANSWER[intent] ? intent : "info";
    lastProduct = p.slug;
    botSay(ANSWER[intent](p), function () { setDyn(productChips(p, intent)); });
  }
  function listProducts(items, title) {
    if (!items.length) return botSay(tr("I couldn't find a product for that. Here are our categories:", "ملقتش منتج مناسب. دي الأقسام عندنا:"), function () { setDyn(catChips()); });
    botSay(title + "<table class='tgc-table'>" + items.map(function (p) { return "<tr><td>" + pname(p) + "</td><td><b>" + money(p.slug) + "</b></td></tr>"; }).join("") + "</table>" +
      tr("Tap a product to learn more.", "دوس على أي منتج تعرف عنه أكتر."), function () {
      setDyn(items.slice(0, 9).map(function (p) { return { l: p.name, f: function () { answerProduct(p, "info"); } }; }));
    });
  }
  function catChips() {
    return Object.keys(CATS).map(function (c) {
      return { l: [CATS[c][0], CATS[c][1]], f: function () { listProducts(CAT.filter(function (p) { return p.cat === c; }), "<b>" + CATS[c][AR() ? 1 : 0] + "</b>"); } };
    });
  }
  function compare(a, b) {
    var row = function (l, f) { return "<tr><td>" + l + "</td><td>" + f(a) + "</td><td>" + f(b) + "</td></tr>"; };
    botSay("<table class='tgc-table tgc-compare'><tr><td></td><td><b>" + pname(a) + "</b></td><td><b>" + pname(b) + "</b></td></tr>" +
      row(tr("What it does", "بيعمل إيه"), function (p) { return p.short[AR() ? 1 : 0]; }) +
      row(tr("Price", "السعر"), function (p) { return "<b>" + money(p.slug) + "</b>"; }) +
      row(tr("Delivery", "التوصيل"), function (p) { return AR() ? daysAr(p.lead) : p.lead + " working days"; }) +
      row(tr("Works with", "بيشتغل مع"), function (p) { return p.fits[AR() ? 1 : 0]; }) + "</table>", function () {
      setDyn([{ l: a.name, f: function () { answerProduct(a, "info"); } }, { l: b.name, f: function () { answerProduct(b, "info"); } }]);
    });
  }

  function findProducts(t) {
    var scores = [];
    CAT.forEach(function (p) {
      var best = 0;
      p._kw.forEach(function (k) {
        var hit = /[a-z]/.test(k) && k.length < 6 ? new RegExp("(^|[^a-z])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^a-z])").test(t) : t.indexOf(k) >= 0;
        if (hit && k.length > best) best = k.length;
      });
      if (best) scores.push({ p: p, s: best });
    });
    scores.sort(function (x, y) { return y.s - x.s; });
    return scores;
  }
  function budgetOf(t) {
    var m = t.match(/(under|less than|below|up to|max|budget|cheaper than|اقل من|تحت|لحد|في حدود|ميزانيه|ميزانيتي|ارخص من)\s*(of\s*)?(egp\s*)?([\d][\d,.]*)\s*(k|الاف|الف|thousand|million|مليون)?/);
    if (!m) return null;
    var n = parseFloat(m[4].replace(/,/g, "")); var u = m[5] || "";
    if (/k|الف|الاف|thousand/.test(u)) n *= 1000; if (/million|مليون/.test(u)) n *= 1e6;
    return n;
  }

  // returns true when the question was answered here
  function understand(raw) {
    var t = NORM(raw);
    var intent = null;
    // store policies
    if (/warrant|guarantee|ضمان|مضمون|who pays|مين (بيدفع|هيدفع|يدفع)|misuse|accident|سوء استخدام|حادثه/.test(t)) { show("warranty"); return true; }
    if (/refund|money back|cancel|return policy|return (it|the|my|a )|can i return|استرجاع|استرداد|مرتجع|ارجع|فلوسي|الغي|الغاء/.test(t)) { show("refund"); return true; }
    if (/privacy|personal data|my data|cookie|خصوصي|بياناتي|كوكيز/.test(t)) { show("privacy"); return true; }
    for (var i = 0; i < INTENTS.length; i++) if (INTENTS[i][1].test(t)) { intent = INTENTS[i][0]; break; }
    var found = findProducts(t);
    var cat = null; Object.keys(CAT_RX).some(function (c) { if (CAT_RX[c].test(t)) { cat = c; return true; } return false; });
    var pool = cat ? CAT.filter(function (p) { return p.cat === cat; }) : CAT;

    // spare parts are not sold one by one: they are part of the maintenance contracts
    if (/spare|replacement part|broken|faulty|printer|scanner|scale|camera|reader|sensor|قطع غيار|قطع الغيار|قطعه|عطلان|بايظ|باظ|طابعه|سكانر|ميزان|كاميرا|قارئ|حساس/.test(t) && !/paper|roll|tag roll|ورق|رول/.test(t) && !/station (a|b) (price|cost)/.test(t)) {
      botSay(tr("We don't sell replacement parts one by one. In the <b>first year after installation</b>, a part that fails because of us is replaced free under the <b>warranty</b>. With a <b>maintenance contract</b>, worn and failed parts are always free, and damage from your side is free up to a yearly limit. Without a contract, repairs from your side are paid in full. Contracts: Station A <b>" + money("maintenance-station-a") + "</b> / year, Station B <b>" + money("maintenance-station-b") + "</b> / year – 25 % off each from 3 stations.",
        "مش بنبيع قطع الغيار لوحدها. في <b>أول سنة من التركيب</b>، القطعة اللي تبوظ بسببنا بتتغير ببلاش في <b>الضمان</b>. ومع <b>عقد الصيانة</b>، القطع اللي تستهلك أو تبوظ ببلاش دايمًا، والعطل اللي من ناحيتكم ببلاش لحد مبلغ معين في السنة. من غير عقد، العطل اللي من ناحيتكم بتدفعوه كامل. العقود: المحطة A <b>" + money("maintenance-station-a") + "</b> في السنة، والمحطة B <b>" + money("maintenance-station-b") + "</b> في السنة – وخصم 25 % على كل عقد من 3 محطات."),
        function () { setDyn([{ l: BY["maintenance-station-a"].name, f: function () { answerProduct(BY["maintenance-station-a"], "info"); } }, { l: BY["maintenance-station-b"].name, f: function () { answerProduct(BY["maintenance-station-b"], "info"); } }]); });
      return true;
    }
    // "what do you have for Station B?" → parts and services that fit that station
    var forSt = t.match(/(station|محطه)\s*(a|b)\b/);
    if (forSt && /(what|parts|spare|accessor|have|sell|for|قطع|عندكم|مستلزمات|اكسسوار|ايه اللي|لل|ل )/.test(t) && /(have|parts|spare|accessor|sell|قطع|عندكم|مستلزمات|اكسسوار|بتبيعوا)/.test(t)) {
      var st = "Station " + forSt[2].toUpperCase();
      listProducts(CAT.filter(function (p) { return (p.cat === "parts" || p.cat === "services") && p.fits[0].indexOf(st) >= 0; }),
        tr("Consumables and services for <b>" + st + "</b>:", "المستهلكات والخدمات الخاصة بـ <b>" + (forSt[2] === "a" ? "المحطة A" : "المحطة B") + "</b>:"));
      return true;
    }
    // comparison of two products
    if (intent === "compare" && found.length >= 2) { compare(found[0].p, found[1].p); return true; }
    // budget, cheapest, most expensive
    var budget = budgetOf(t);
    if (budget) { listProducts(pool.filter(function (p) { return p.price <= budget; }).sort(function (a, b) { return a.price - b.price; }),
      tr("Products up to <b>EGP " + num(budget) + "</b> (before VAT):", "المنتجات لحد <b>" + num(budget) + " جنيه</b> (قبل الضريبة):")); return true; }
    if (/cheapest|lowest price|least expensive|ارخص|اقل سعر/.test(t) && !found.length) { var c1 = pool.slice().sort(function (a, b) { return a.price - b.price; })[0]; answerProduct(c1, "price"); return true; }
    if (/most expensive|highest price|اغلي|اعلي سعر/.test(t) && !found.length) { var c2 = pool.slice().sort(function (a, b) { return b.price - a.price; })[0]; answerProduct(c2, "price"); return true; }
    // a whole category or the full list
    if (cat && !found.length) { listProducts(pool, "<b>" + CATS[cat][AR() ? 1 : 0] + "</b>"); return true; }
    if (!found.length && LIST_RX.test(t) && !intent) { botSay(tr("We sell " + CAT.length + " products and services in " + Object.keys(CATS).length + " categories. Choose one:", "عندنا " + CAT.length + " منتج وخدمة في " + Object.keys(CATS).length + " أقسام. اختار قسم:"), function () { setDyn(catChips()); }); return true; }

    if (found.length) {
      var top = found.filter(function (f) { return f.s === found[0].s; }).map(function (f) { return f.p; });
      // "maintenance" without A or B
      if (top.length > 1 && top.every(function (p) { return /^maintenance/.test(p.slug); })) {
        var which = /station\s*b|محطه b|\bb\b/.test(t) ? "maintenance-station-b" : /station\s*a|محطه a|\ba\b/.test(t) ? "maintenance-station-a" : null;
        if (which) { answerProduct(BY[which], intent || "info"); return true; }
        if (intent === "price" || intent === "order") { show("MNT_price"); return true; }
        if (!intent || intent === "info") return false; // general maintenance answer
      }
      if (top.length > 1) {
        botSay(tr("Which one do you mean?", "تقصد أنهي واحد؟"), function () {
          setDyn(top.map(function (p) { return { l: p.name, f: function () { answerProduct(p, intent || "info"); } }; }));
        });
        return true;
      }
      var p = top[0];
      // how the stations work is answered by the detailed station topics
      if ((p.slug === "station-a" || p.slug === "station-b") && (!intent)) return false;
      answerProduct(p, intent || "info");
      return true;
    }
    // follow-up question about the last product ("how much?", "delivery?")
    if (intent && intent !== "info" && intent !== "compare" && lastProduct && BY[lastProduct]) { answerProduct(BY[lastProduct], intent); return true; }
    if (intent === "delivery") { listProducts(CAT.slice().sort(function (a, b) { return a.lead - b.lead; }), tr("Usual delivery times: consumables 3 working days, services and software 3–14, machines 40–50. Prices:", "مدة التوصيل المعتادة: المستهلكات 3 أيام عمل، الخدمات والسوفت وير 3–14، الأجهزة 40–50. والأسعار:")); return true; }
    return false;
  }
  // last resort: words shared with a product name or short description
  function fuzzy(raw) {
    var words = NORM(raw).split(" ").filter(function (w) { return w.length >= 4; });
    if (!words.length) return false;
    var best = null, bs = 0;
    CAT.forEach(function (p) { var s = 0; words.forEach(function (w) { if (p._text.indexOf(w) >= 0) s++; }); if (s > bs) { bs = s; best = p; } });
    if (best && bs >= 1) { answerProduct(best, "info"); return true; }
    return false;
  }

  // ---------------------------------------------------------------- UI
  var root = document.createElement("div");
  root.className = "tgc";
  root.innerHTML =
    '<button class="tgc-launch" type="button" aria-label="Open the Travelgate assistant">' +
      '<span class="tgc-launch-icon">💬</span><span class="tgc-launch-text"></span></button>' +
    '<div class="tgc-panel" role="dialog" aria-label="Travelgate assistant" hidden>' +
      '<div class="tgc-head"><div class="tgc-avatar">TG</div><div class="tgc-title"><b></b><small><span class="tgc-dot"></span><span class="tgc-sub"></span></small></div>' +
        '<button class="tgc-lang" type="button"></button>' +
        '<button class="tgc-close" type="button" aria-label="Close">✕</button></div>' +
      '<div class="tgc-body"></div>' +
      '<div class="tgc-chips"></div>' +
      '<form class="tgc-input"><input type="text" aria-label="Your message"><button type="submit" aria-label="Send">➤</button></form>' +
    "</div>";
  document.body.appendChild(root);

  var panel = root.querySelector(".tgc-panel");
  var body = root.querySelector(".tgc-body");
  var chips = root.querySelector(".tgc-chips");
  var form = root.querySelector(".tgc-input");
  var input = form.querySelector("input");
  var started = false;
  var flow = null;       // quotation form in progress
  var lastTopic = "start";

  function applyLang() {
    root.querySelector(".tgc-launch-text").textContent = tr("Ask Travelgate", "اسأل Travelgate");
    root.querySelector(".tgc-title b").textContent = tr("Travelgate Assistant", "مساعد Travelgate");
    root.querySelector(".tgc-sub").textContent = tr("Online · instant answers", "متاح · إجابات فورية");
    root.querySelector(".tgc-lang").textContent = tr("عربي", "English");
    root.querySelector(".tgc-lang").setAttribute("aria-label", tr("Switch to Arabic", "Switch to English"));
    panel.setAttribute("dir", AR() ? "rtl" : "ltr");
    panel.setAttribute("lang", lang);
    input.placeholder = flow ? tr("Type your answer…", "اكتب إجابتك…") : tr("Type your question…", "اكتب سؤالك…");
  }
  function setLang(l, announce) {
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem("tg-chat-lang", l); } catch (e) {}
    applyLang();
    if (announce && started) { flow = null; show(lastTopic); }
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function scroll() { body.scrollTop = body.scrollHeight; }
  function addMsg(html, who) {
    var d = document.createElement("div");
    d.className = "tgc-msg " + who;
    d.innerHTML = html;
    body.appendChild(d);
    scroll();
    return d;
  }
  function botSay(html, then) {
    var typing = addMsg('<span class="tgc-typing"><i></i><i></i><i></i></span>', "bot");
    setTimeout(function () { typing.innerHTML = html; scroll(); if (then) then(); }, 450);
  }
  function setChips(ids) {
    chips.innerHTML = "";
    ids.forEach(function (id) {
      if (!T[id]) return;
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label(id);
      b.addEventListener("click", function () { choose(id, true); });
      chips.appendChild(b);
    });
  }
  // chips with their own action (product answers)
  function setDyn(list) {
    chips.innerHTML = "";
    list.concat([{ l: T.start.label, f: function () { show("start"); } }]).forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = c.l[AR() ? 1 : 0];
      b.addEventListener("click", function () { addMsg(esc(b.textContent.replace(/^[^\w\u0600-\u06FF]+\s/, "")), "user"); flow = null; c.f(); });
      chips.appendChild(b);
    });
  }
  function show(id) {
    if (TOPIC_PRODUCT[id]) lastProduct = TOPIC_PRODUCT[id];
    var node = T[id] || T.start;
    lastTopic = T[id] ? id : "start";
    botSay(node.text(), function () {
      var next = (node.next || []).slice();
      if (id !== "start" && next.indexOf("start") < 0) next.push("start");
      setChips(next);
    });
  }
  function choose(id, asUser) {
    if (asUser && T[id]) addMsg(esc(label(id).replace(/^[^\w؀-ۿ]+\s/, "")), "user");
    flow = null;
    applyLang();
    show(id);
  }

  // ---------- free text ----------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return;
    input.value = "";
    addMsg(esc(v), "user");
    // reply in the language the visitor writes in
    if (/[؀-ۿ]/.test(v)) setLang("ar"); else if (/[a-z]{3,}/i.test(v)) setLang("en");
    if (understand(v)) return;
    for (var i = 0; i < KEYWORDS.length; i++) {
      if (KEYWORDS[i][1].test(v)) return show(KEYWORDS[i][0]);
    }
    if (fuzzy(v)) return;
    botSay(tr("Sorry, I didn't catch that. I can help with these topics – please choose one:", "معلش، مفهمتش سؤالك. أقدر أساعدك في المواضيع دي – اختار واحد:"),
      function () { setChips(MENU); });
  });

  // In the store itself: take live prices, delivery times and stock from the store API
  if (!EXT && window.fetch) {
    fetch(STORE + "/api/products", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      (Array.isArray(d) ? d : (d && d.data) || []).forEach(function (x) {
        var p = BY[x.slug]; if (!p) return;
        p.price = x.price; p.lead = x.lead_time_days; p.stock = x.stock;
      });
    }).catch(function () {});
  }

  // ---------- open / close ----------
  function open(topic) {
    panel.hidden = false;
    root.classList.add("open");
    if (!started) { started = true; show("start"); }
    if (topic && topic !== "start") choose(topic, true);
    else if (topic === "start" && body.children.length > 1) choose("start", false);
    setTimeout(function () { if (window.innerWidth > 600) input.focus(); }, 50);
  }
  function close() { panel.hidden = true; root.classList.remove("open"); }
  root.querySelector(".tgc-launch").addEventListener("click", function () { panel.hidden ? open() : close(); });
  root.querySelector(".tgc-close").addEventListener("click", close);
  root.querySelector(".tgc-lang").addEventListener("click", function () { setLang(AR() ? "en" : "ar", true); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-chat]");
    if (!t) return;
    e.preventDefault();
    open(t.getAttribute("data-chat") || "start");
  });
  if (location.hash === "#chat") setTimeout(function () { open(); }, 400);
  applyLang();
  window.TGChat = { open: open, close: close, setLang: setLang };
})();