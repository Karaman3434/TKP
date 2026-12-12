/* dil.js — TKP.12.12.26-22:03.1855
   MADDE 6c-1 / 7 (12.12.2026, Abdullah onayı: "ONAYLIYORUM 6c-1'den başla")
   Uygulama dili. Firma Ayarları › Dil › Uygulama Dili = English seçilince ekrandaki
   Türkçe metinler bu sözlükle İngilizceye çevrilir. Türkçe (varsayılan) seçiliyken bu
   dosya HİÇBİR ŞEY yapmaz: sayfalar eskisiyle birebir aynı çalışır.

   Nasıl çalışır: firma-ayar.js'ten hemen sonra <head> içinde yüklenir. Dil "en" ise
   sayfa çizilirken ve sonradan eklenen her metin (MutationObserver) sözlükten çevrilir;
   placeholder / title / aria-label öznitelikleri de. Sözlükte olmayan metin olduğu gibi
   kalır. Müşteri adları, ürün adları ve kayıtlı notlar sözlükte olmadığı için çevrilmez.
   Üst bardaki CSS etiketleri (Menü/Geri/Beklet/Kapat…) aşağıdaki stil ile değişir.

   Kapsam 6c-1: üst bar, rota, çekmece üst düzeyi, Menü, Firma Ayarları, Finansal Ayarlar,
   Mesaj Ayarları ekranları ve tüm sayfa adları. Diğer ekranlar 6c-3'te eklenecek.
   6c-2: müşteriye giden belge/mail dili ayrı — aşağıdaki BelgeDil. [data-belge-alan] içine Dil dokunmaz. */

var Dil = (function(){
  // Birebir metin → İngilizce (baştaki/sondaki boşluk korunur).
  var S = {
    // Üst bar, rota, ortak
    "Menü": "Menu", "Geri": "Back", "Beklet": "Hold", "Kapat": "Close", "Kaydet": "Save", "Gönder": "Send",
    "Bilgi": "Info", "Önizleme": "Preview", "Vazgeç": "Cancel", "✓ Kaydet": "✓ Save", "Ana Sayfa": "Home", "Ana Sayfa ›": "Home ›",
    "Menüyü aç": "Open menu", "GELDİĞİN YOL": "HOW YOU GOT HERE", "BURADASIN": "YOU ARE HERE", "git ›": "go ›",
    "Bulunduğunuz sayfa ve gezinme rotası": "Current page and navigation path",
    "Sürüm geçmişini aç": "Open version history", "Sürüm ve kodlama geçmişini aç": "Open version and change history",
    "İşlemi Sil": "Delete Transaction",
    "📴 Çevrimdışısın — kayıtların bağlantı gelince otomatik gönderilecek.": "📴 You are offline — your records will be sent automatically when the connection is back.",
    // Sayfa adları (rota ve üst bar)
    "Avans Takibi": "Advance Tracking", "Avanslar": "Advances", "Bildirimler": "Notifications",
    "Cihazlar ve Kullanıcılar": "Devices and Users", "Fatura Vade Takip": "Invoice Due Tracking",
    "Finansal Ayarlar": "Financial Settings", "Firma Ayarları": "Company Settings", "Hata Kayıtları": "Error Logs",
    "Hızlı Hesapla": "Quick Calculator", "KM Takibi": "Mileage Tracking", "Katalog Güncelle": "Update Catalogue",
    "Kayıtlar": "Records", "Kaçan Satışlar": "Lost Sales", "Maaş Hesaplama": "Salary Calculator",
    "Marka Karşılaştırma": "Brand Comparison", "Mesaj Ayarları": "Message Settings", "Raporlar": "Reports",
    "Satış": "Sales", "Son İşlemler": "Recent Transactions", "Takip Gerekenler": "Follow-ups",
    "Veri Yönetimi": "Data Management", "Yeni Müşteri": "New Customer", "Yıllık KM Ödeme": "Annual Mileage Payment",
    "Ziyaret Takvimi": "Visit Calendar", "Ürün Kataloğu Yükle": "Upload Product Catalogue", "İstatistikler": "Statistics",
    "Sepet": "Cart", "Cari Kart": "Customer Card", "İşlem Önizleme": "Transaction Preview", "Müşteri": "Customer",
    // Çekmece (üst düzey)
    "Müşteri Arama Motoru…": "Customer Search…", "Ürün Arama Motoru…": "Product Search…",
    "Müşteri ara": "Search customers", "Ürün ara": "Search products",
    "Müşteri işlemleri": "Customer actions", "Ürün işlemleri": "Product actions",
    "Ziyaret ve Ödeme Takip": "Visit and Payment Tracking", "Araç KM": "Vehicle Mileage",
    "Karşılaştırma Tablosu": "Comparison Table", "Tümü": "All", "ÜRÜN GRUBU:": "PRODUCT GROUP:", "Hesabım": "My Account",
    "Kişisel": "Personal", "Bu sayfayı beklet": "Hold this page", "Şu an bekleyen bir işlemin yok.": "You have no held transactions.",
    "Bir işi bekletip başka bir işe geçebilirsin — en fazla 2 işlem aynı anda bekletilebilir. Birine dokunarak kaldığın yerden devam et.":
      "You can put a job on hold and switch to another — up to 2 transactions can be on hold at once. Tap one to continue where you left off.",
    // Menü
    "Veri": "Data", "Ayarlar": "Settings", "Yönetim": "Administration",
    "Tüm veriyi yedekle · JSON yükle": "Back up all data · Load JSON",
    "Fiyat listesi JSON dosyası": "Price list JSON file", "Katalog PDF dosyası": "Catalogue PDF file",
    "Firma adı · logo · kod adları · para birimi": "Company name · logo · code names · currency",
    "Firma adı · logo · kod adları · para birimi · dil": "Company name · logo · code names · currency · language",
    "Güncel kur · KDV oranı · Aylık satış hedefi": "Exchange rate · VAT rate · Monthly sales target",
    "E-posta ve WhatsApp metinleri": "E-mail and WhatsApp texts",
    "Kullanıcı bilgisi · yönetici paneli": "User info · admin panel",
    "Programda oluşan hatalar": "Errors in the app", "🔒 Çıkış Yap": "🔒 Sign Out", "Çıkış Yap": "Sign Out",
    "🔐 Uygulama PIN Değiştir": "🔐 Change App PIN",
    // Firma Ayarları
    "Firma": "Company", "Firma Adı": "Company Name", "Logo": "Logo", "Ürün Web Sayfası": "Product Web Page",
    "Ürün Kodları": "Product Codes", "1. Kod Adı": "1st Code Name", "2. Kod Adı": "2nd Code Name",
    "Para Birimi": "Currency", "Fiyat Listesi Para Birimi": "Price List Currency", "Yerel Para Birimi": "Local Currency",
    "Dil": "Language", "Uygulama Dili": "App Language", "Belge Dili (varsayılan)": "Document Language (default)", "BELGE DİLİ (VARSAYILAN)": "DOCUMENT LANGUAGE (DEFAULT)",
    "BELGE DİLİ": "DOCUMENT LANGUAGE", "METİN DİLİ": "TEXT LANGUAGE", "Belge dili": "Document language",
    "Varsayılan logo": "Default logo", "Yüklenen logo": "Uploaded logo",
    "Yeni logo seç": "Choose new logo", "Varsayılan logoya dön": "Back to default logo",
    "Boş bırakılan alan varsayılana döner. Sadece ekranda görünen adlar değişir; kayıtlı veriler değişmez.":
      "An empty field returns to its default. Only the names shown on screen change; saved data does not change.",
    "FİRMA ADI": "COMPANY NAME", "ÜRÜN WEB SAYFASI": "PRODUCT WEB PAGE", "1. KOD ADI": "1ST CODE NAME", "2. KOD ADI": "2ND CODE NAME",
    "LOGO": "LOGO", "FİYAT LİSTESİ PARA BİRİMİ": "PRICE LIST CURRENCY", "YEREL PARA BİRİMİ": "LOCAL CURRENCY", "UYGULAMA DİLİ": "APP LANGUAGE",
    "Diğer para birimi olarak seçili": "Selected as the other currency",
    "Euro": "Euro", "ABD Doları": "US Dollar", "İngiliz Sterlini": "British Pound", "İsviçre Frangı": "Swiss Franc", "Türk Lirası": "Turkish Lira",
    "İngilizce": "English",
    "Bu dosya resim olarak açılamadı": "This file could not be opened as an image", "Dosya okunamadı": "The file could not be read",
    // Finansal Ayarlar
    "💱 Finansal Ayarlar": "💱 Financial Settings", "💱 Güncel Kur": "💱 Exchange Rate", "📊 KDV Oranı": "📊 VAT Rate",
    "🎯 Aylık Satış Hedefi": "🎯 Monthly Sales Target", "Güncel Kur": "Exchange Rate", "Güncel Kur (": "Exchange Rate (",
    "KDV Oranı": "VAT Rate", "KDV Oranı (%)": "VAT Rate (%)", "Aylık Satış Hedefi": "Monthly Sales Target", "Aylık Satış Hedefi (": "Monthly Sales Target (",
    "Belgelerde ve hesaplamalarda kullanılan": "Used in documents and calculations:", "kuru": "rate",
    "Belge ve hesaplamalarda kullanılan KDV yüzdesi": "VAT percentage used in documents and calculations",
    "Ana sayfadaki ilerleme çubuğu bu hedefe göre hesaplanır — her ay başında güncellemeyi unutma. Boş bırakılırsa ana sayfada ilerleme çubuğu gösterilmez.":
      "The progress bar on the home page is based on this target — remember to update it at the start of each month. If left empty, no progress bar is shown on the home page.",
    "🏦 TCMB Günlük Döviz Kurları — güncel kuru öğrenmek için dokun": "🏦 Central Bank daily exchange rates — tap to see the current rate",
    "TCMB sayfasını tarayıcıda aç": "Open the Central Bank page in the browser",
    "🔄 Şimdi Dene (Otomatik Çek)": "🔄 Try Now (Fetch Automatically)", "⏳ Deneniyor...": "⏳ Trying...",
    "✕ Başarısız — internet bağlantısını kontrol et": "✕ Failed — check your internet connection",
    "Son otomatik güncelleme: hiç yapılmadı": "Last automatic update: never", "Henüz girilmedi": "Not entered yet",
    "Girilmedi": "Not entered", "✓ Ayarlar kaydedildi.": "✓ Settings saved.", "Örn: 15000": "e.g. 15000",
    "Günün döviz kurları": "Today's exchange rates", "Günün Döviz": "Today's Exchange", "Kurları": "Rates",
    // Mesaj Ayarları
    "Hangi hareket için metin düzenlemek istiyorsun?": "Which transaction do you want to edit the text for?",
    "📧 E-posta metni": "📧 E-mail text", "📱 WhatsApp metni": "📱 WhatsApp text",
    "Mail metnini buraya yaz": "Write the e-mail text here", "WhatsApp metnini buraya yaz": "Write the WhatsApp text here",
    "Kaydediliyor…": "Saving…", "✓ Kaydedildi — tüm cihazlarda geçerli": "✓ Saved — applies on all devices",
    "✓ Bu cihazda kaydedildi — diğer cihazlara ulaşmadı, internet gelince tekrar Kaydet'e bas":
      "✓ Saved on this device — not yet on other devices, press Save again when online",
    // Cihaz adı penceresi (her sayfada çıkabilir)
    "Kullanıcı Adını Tanımla": "Set User Name", "Kullanıcı adını düzenle": "Edit user name",
    "✓ Kaydet ve Devam Et": "✓ Save and Continue", "Lütfen bir isim gir.": "Please enter a name.",
    "Örnek: ANKARA BOLGE 19": "Example: ANKARA BOLGE 19", "örn. ANKARA BOLGE 19": "e.g. ANKARA BOLGE 19",
    "Kullanıcı bilgisi · yönetici paneli (Samsung S22, PIN)": "User info · admin panel (Samsung S22, PIN)",
    // İşlem türü kısa etiketleri (tüm ekranlarda aynı)
    "NUM": "SMP", "F.TEK": "QUO", "P.FAT": "PRO", "SİP": "ORD",
    "🎁 NUMUNE metinleri": "🎁 SAMPLE texts", "💰 FİYAT TEKLİFİ metinleri": "💰 QUOTATION texts",
    "🧾 PROFORMA FATURA metinleri": "🧾 PROFORMA INVOICE texts", "📦 SİPARİŞ metinleri": "📦 ORDER texts",
    // Mesaj Ayarları açıklaması (<b> ile bölünmüş parçalar). Yer tutucular ve örnek Türkçe kalır:
    // (Yer tutucu kelimeler büyük harfle aynı kalır; İngilizce metinlerde de HAREKET / BELGE yazılır.)
    "Her hareketin (NUMUNE / FİYAT TEKLİFİ / PROFORMA FATURA / SİPARİŞ) kendi mail ve WhatsApp metni ayrı ayrı kaydedilir — biri değişince diğerleri etkilenmez. Yazdığın metin olduğu gibi gönderilir. İki özel yer tutucu var (büyük harfle):":
      "Each transaction type (SAMPLE / QUOTATION / PROFORMA INVOICE / ORDER) has its own e-mail and WhatsApp text, saved separately — changing one does not affect the others. Your text is sent exactly as written. There are two special placeholders (in capitals):",
    "— gönderirken işleme göre \"Siparişi / Fiyat teklifini / Proforma faturayı / Numuneyi\" olur.":
      "— when sending, it becomes \"Siparişi / Fiyat teklifini / Proforma faturayı / Numuneyi\" depending on the transaction.",
    "— \"Sipariş / Fiyat teklifi / Proforma fatura / Numune\" olur. Örn: \"...HAREKET göndermenizi rica ederim. BELGE formu ektedir.\"":
      "— becomes \"Sipariş / Fiyat teklifi / Proforma fatura / Numune\". Example: \"...HAREKET göndermenizi rica ederim. BELGE formu ektedir.\""
  };
  // Değişken içeren metinler: [düzenli ifade, çeviri fonksiyonu]
  var K = [
    [/^Bulunduğunuz sayfa: (.+?)(?:\. Geldiğiniz yol: (.+?))?\. Yolu göstermek için dokunun\.$/, function(m){
      return "Current page: " + c(m[1]) + (m[2] ? ". You came from: " + m[2].split(", ").map(c).join(", ") : "") + ". Tap to show the path."; }],
    [/^Bekleyen İşlemler \((\d+)\/(\d+)\)$/, function(m){ return "Held Transactions (" + m[1] + "/" + m[2] + ")"; }],
    [/^Son güncelleme: (.+)$/, function(m){
      var z = m[1].replace(/^az önce$/, "just now").replace(/(\d+) saat (\d+) dakika önce/, "$1 h $2 min ago").replace(/(\d+) dakika önce/, "$1 min ago");
      return "Last update: " + z; }],
    [/^✓ Başarılı — (.+?)(?: \(yedek kaynak\))?$/, function(m){ return "✓ Success — " + m[1].replace(/\(yedek kaynak\)/, "(backup source)"); }],
    [/^Sürüm (.+)$/, function(m){ return "Version " + m[1]; }],
    [/^%(\d+(?:[.,]\d+)?)$/, function(m){ return m[1] + "%"; }],  // Türkçe "%20" → İngilizce "20%"
    [/^Ayarlar okunamadı: (.*)$/, function(m){ return "Settings could not be read: " + m[1]; }],
    [/^Ayarlar kaydedilemedi: (.*)$/, function(m){ return "Settings could not be saved: " + m[1]; }],
    [/^Metin kaydedilemedi: (.*)$/, function(m){ return "Text could not be saved: " + m[1]; }],
    [/^Kaydedilemedi: (.*)$/, function(m){ return "Could not save: " + m[1]; }]
  ];
  function c(s){ return S[s] || s; }

  function enMi(){ return typeof FirmaAyar !== "undefined" && FirmaAyar.dil && FirmaAyar.dil() === "en"; }

  // Tek bir metni çevirir; çevirisi yoksa aynen döner. Dil Türkçe ise hiç dokunmaz.
  function t(metin){
    if(metin == null || !enMi()) return metin;
    var ham = String(metin), cekirdek = ham.trim();
    if(!cekirdek) return ham;
    var ceviri = S[cekirdek];
    if(ceviri == null){
      for(var i = 0; i < K.length; i++){
        var m = K[i][0].exec(cekirdek);
        if(m){ ceviri = K[i][1](m); break; }
      }
    }
    if(ceviri == null) return ham;
    return ham.replace(cekirdek, ceviri);
  }

  var OZNITELIKLER = ["placeholder", "title", "aria-label"];
  function dugumCevir(n){
    if(n.nodeType === 3){
      var p = n.parentNode;
      if(p && (p.nodeName === "SCRIPT" || p.nodeName === "STYLE" || p.nodeName === "TEXTAREA")) return;
      if(p && p.closest && p.closest("[data-belge-alan]")) return;   // 6c-2: belge alanı BelgeDil'e ait
      var y = t(n.nodeValue);
      if(y !== n.nodeValue) n.nodeValue = y;
      return;
    }
    if(n.nodeType !== 1 || n.nodeName === "SCRIPT" || n.nodeName === "STYLE") return;
    if(n.closest && n.closest("[data-belge-alan]")) return;   // 6c-2: belge alanı BelgeDil'e ait
    oznitelikCevir(n);
    if(n.querySelectorAll) n.querySelectorAll("[placeholder],[title],[aria-label]").forEach(oznitelikCevir);
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, {acceptNode: function(x){
      return (x.parentNode && x.parentNode.closest && x.parentNode.closest("[data-belge-alan]")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }}), d;
    while((d = w.nextNode())) dugumCevir(d);
  }
  function oznitelikCevir(el){
    for(var i = 0; i < OZNITELIKLER.length; i++){
      var a = OZNITELIKLER[i], v = el.getAttribute && el.getAttribute(a);
      if(v){ var y = t(v); if(y !== v) el.setAttribute(a, y); }
    }
  }

  // Üst bar düğme etiketleri CSS ::after ile yazılıyor (ust-bar-b2.css); aynı seçici + data-dil.
  var UST_BAR = {menu: "Menu", geri: "Back", bekle: "Hold", kapat: "Close", kaydet: "Save", gonder: "Send", bilgi: "Info"};
  function stilEkle(){
    var on = "html[data-dil=\"en\"] body:not(:has(.as-sayfa)) .ub-bar .ub-grup .ub-btn--", css = "";
    Object.keys(UST_BAR).forEach(function(k){ css += on + k + "::after{content:\"" + UST_BAR[k] + "\"!important}"; });
    css += on + "gonder.ub-btn--onizleme::after{content:\"Preview\"!important}";
    var st = document.createElement("style"); st.id = "dilStil"; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  var gozcu = null;
  function baslat(){
    if(!enMi() || gozcu) return;
    stilEkle();
    if(document.title) document.title = t(document.title);
    if(document.body) dugumCevir(document.body);
    gozcu = new MutationObserver(function(kayitlar){
      kayitlar.forEach(function(k){
        if(k.type === "characterData") dugumCevir(k.target);
        else if(k.type === "attributes") oznitelikCevir(k.target);
        else k.addedNodes.forEach(dugumCevir);
      });
    });
    gozcu.observe(document.documentElement, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: OZNITELIKLER});
  }
  baslat(); // <head> içinde: gövde ayrıştırılırken eklenen düğümler gözcüye düşer
  document.addEventListener("DOMContentLoaded", function(){ if(enMi() && document.body) dugumCevir(document.body); });

  return { t: t, en: enMi, sozluk: S };
})();


/* =====================================================================
   BelgeDil — MADDE 6c-2 / 7 (12.12.2026, Abdullah onayı: "ONAYLIYORUM 6c-2'yi kodla")
   Müşteriye giden belgenin (teklif / sipariş / proforma / numune: ekran önizlemesi,
   mail/WhatsApp görseli, PDF, metin) ve mail konusu/metninin dili. Uygulama dilinden
   BAĞIMSIZDIR: uygulama Türkçe iken belge İngilizce gidebilir.
   - Varsayılan: Firma Ayarları › Dil › Belge Dili (FirmaAyar.belgeDil()).
   - Gönder ekranındaki TR | EN seçimi MÜŞTERİ BAŞINA hatırlanır (bu cihazda anında,
     Firebase "ayarlar/belgeDilMusteri" ile tüm cihazlarda).
   - Türkçe seçiliyken HİÇBİR ŞEY değişmez (sözlük uygulanmaz).
   - Ekranda belge çizilen kutulara data-belge-alan yazılır; BelgeDil.izle(kutu)
     içine gelen her metni belge diline çevirir. Müşteri/ürün adları sözlükte
     olmadığı için çevrilmez.
   ===================================================================== */
var BelgeDil = (function(){
  var ANAHTAR = "weicon_belge_dil_musteri", YOL = "ayarlar/belgeDilMusteri";
  var aktifMusteri = null;
  var S = {
    // Tür adları (başlık, ürün ayracı, konu)
    "SİPARİŞ": "ORDER", "FİYAT TEKLİFİ": "QUOTATION", "PROFORMA FATURA": "PROFORMA INVOICE", "NUMUNE": "SAMPLE",
    "P.FATURA": "PRO.INV", "KAÇAN İŞLEM": "LOST SALE", "KAÇAN SATIŞ": "LOST SALE",
    "Sipariş": "Order", "Fiyat Teklifi": "Quotation", "Proforma Fatura": "Proforma Invoice", "Numune": "Sample",
    "SİP": "ORD", "F.TEK": "QUO", "P.FAT": "PRO", "NUM": "SMP",
    "SİPARİŞ EDİLEN ÜRÜNLER": "ORDERED PRODUCTS", "TEKLİF EDİLEN ÜRÜNLER": "QUOTED PRODUCTS",
    "PROFORMA FATURA ÜRÜNLERİ": "PROFORMA INVOICE PRODUCTS", "NUMUNE ÜRÜNLERİ": "SAMPLE PRODUCTS",
    "İşlem türü, tarih ve saat": "Transaction type, date and time",
    // Cari blok
    "VADE": "TERM", "FATURA": "INVOICE", "KARGO": "SHIPPING", "FATURA ADRESİ": "BILLING ADDRESS",
    "TESLİMAT ADRESİ": "DELIVERY ADDRESS", "YETKİLİ": "CONTACT", "👤 YETKİLİ": "👤 CONTACT", "NOT": "NOTE",
    "Girilmemiş": "Not entered", "Peşin": "Prepayment", "peşin": "prepayment",
    "Bize ait": "Paid by Seller", "Müşteriye ait": "Paid by Buyer", "Alıcı Ödemeli": "Paid by Buyer", "Satıcı Ödemeli": "Paid by Seller",
    "A.Ö": "Paid by Buyer", "Ekle": "Add", "Düzenle": "Edit", "Değiştir": "Change", "ŞEHİR": "CITY", "İLÇE - İL": "DISTRICT - CITY",
    // Ürün tablosu
    "ADET": "QTY", "LİSTE": "LIST", "İSK": "DISC", "NET": "NET", "TOPLAM": "TOTAL", "PRİM": "BONUS",
    "BİRİM FİYAT": "UNIT PRICE", "ÜRÜN BİLGİSİ": "PRODUCT", "SR": "NO", "Ö.F": "S.P", "BEDELSİZ": "FREE", "BDLSİZ": "FREE",
    "Bu işlem kuru": "Rate for this order", "İşlem kuru": "Order rate", "Günün kuru": "Today's rate",
    "GENEL TOPLAM": "GRAND TOTAL", "KDV DAHİL": "INCL. VAT", "KDV HARİÇ": "EXCL. VAT", "ARA TOPLAM": "SUBTOTAL", "KDV": "VAT"
  };
  var K = [
    [/^(\d+) [Gg]ün$/, function(m){ return m[1] + (m[1] === "1" ? " Day" : " Days"); }],
    [/^(.+) [Ff]atura$/, function(m){ return m[1] + " Invoice"; }],
    [/^(LİSTE|NET|TOPLAM|PRİM) (.+)$/, function(m){ return S[m[1]] + " " + m[2]; }],
    [/^%(\d+(?:[.,]\d+)?)$/, function(m){ return m[1] + "%"; }],
    [/^(.+) KODU:$/, function(m){ return m[1] + " CODE:"; }],
    [/^(.+) KODU$/, function(m){ return m[1] + " CODE"; }],
    [/^KDV \(%(\d+(?:[.,]\d+)?)\)$/, function(m){ return "VAT (" + m[1] + "%)"; }]
  ];

  function anahtar(m){
    if(!m) return "";
    var k = String(m.id || m.kod || m.ad || "").trim();
    return k.replace(/[.#$\[\]\/]/g, "_");
  }
  function hafiza(){ try{ return JSON.parse(localStorage.getItem(ANAHTAR) || "{}") || {}; }catch(e){ return {}; } }
  function varsayilan(){ return (typeof FirmaAyar !== "undefined" && FirmaAyar.belgeDil) ? FirmaAyar.belgeDil() : "tr"; }
  function dilAl(m){
    var k = anahtar(m === undefined ? aktifMusteri : m), v = k ? hafiza()[k] : null;
    return (v === "tr" || v === "en") ? v : varsayilan();
  }
  function enMi(m){ return dilAl(m) === "en"; }

  function cevirZorla(metin){
    if(metin == null) return metin;
    var ham = String(metin), cekirdek = ham.trim();
    if(!cekirdek) return ham;
    var ceviri = S[cekirdek];
    if(ceviri == null){
      for(var i = 0; i < K.length; i++){ var m = K[i][0].exec(cekirdek); if(m){ ceviri = K[i][1](m); break; } }
    }
    return ceviri == null ? ham : ham.replace(cekirdek, ceviri);
  }
  // Tek metin: belge dili İngilizce ise çevirir, değilse aynen döner.
  function t(metin, m){ return enMi(m) ? cevirZorla(metin) : metin; }

  function cevir(kok){
    if(kok && kok.nodeType === 1 && kok.hasAttribute("data-belge-alan")) isaretle(kok);   // görsel hemen yakalanırsa da doğru dil
    if(!kok || !enMi()) return;
    if(kok.nodeType === 3){ var y = cevirZorla(kok.nodeValue); if(y !== kok.nodeValue) kok.nodeValue = y; return; }
    if(kok.nodeType !== 1 || kok.nodeName === "SCRIPT" || kok.nodeName === "STYLE") return;
    var w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT), d;
    while((d = w.nextNode())){
      var p = d.parentNode;
      if(p && (p.nodeName === "SCRIPT" || p.nodeName === "STYLE" || p.nodeName === "TEXTAREA")) continue;
      var z = cevirZorla(d.nodeValue); if(z !== d.nodeValue) d.nodeValue = z;
    }
  }
  var izlenen = [];
  // İngilizce yazım farkları (CSS ile basılan "%" önde → sonda; uzun "BONUS ₺" başlığı sığsın).
  function stilEkle(){
    if(document.getElementById("belgeDilStil")) return;
    var on = "[data-belge-dil-aktif=\"en\"] .belge-urun-tablo tbody td.belge-td-", st = document.createElement("style");
    st.id = "belgeDilStil";
    // belge-urun-kart.css kuralları "@layer urunKart" içinde: aynı katmana yazılır ki !important öncelik kazansın.
    st.textContent = "@layer urunKart{" + on + "isk .belge-birim-deger::before{content:none!important}"
      + on + "isk .belge-birim-deger::after{content:\"%\"}"
      + on + "prim .bk-et{letter-spacing:-.3px!important;font-size:9px!important}}";
    (document.head || document.documentElement).appendChild(st);
  }
  function isaretle(el){ el.setAttribute("data-belge-dil-aktif", dilAl()); }
  function izle(el){
    if(!el || izlenen.indexOf(el) !== -1) return;
    izlenen.push(el);
    stilEkle(); isaretle(el);
    cevir(el);
    new MutationObserver(function(kayitlar){
      if(el.getAttribute("data-belge-dil-aktif") !== dilAl()) isaretle(el);
      if(!enMi()) return;
      kayitlar.forEach(function(k){ if(k.type === "characterData") cevir(k.target); else k.addedNodes.forEach(cevir); });
    }).observe(el, {childList: true, subtree: true, characterData: true});
  }

  function ayarla(m, dil){
    var k = anahtar(m); if(!k || (dil !== "tr" && dil !== "en")) return Promise.resolve();
    var h = hafiza(); h[k] = dil;
    try{ localStorage.setItem(ANAHTAR, JSON.stringify(h)); }catch(e){}
    try{
      if(typeof firebase !== "undefined" && firebase.apps.length && firebase.database)
        return firebase.database().ref(YOL + "/" + k).set(dil);
    }catch(e){}
    return Promise.resolve();
  }
  // Başka cihazda seçilen müşteri dilini getir (giriş yapılmışsa).
  function tazele(bitince){
    try{
      if(typeof firebase === "undefined" || !firebase.apps.length || !firebase.database) return;
      firebase.database().ref(YOL).once("value").then(function(snap){
        var v = snap.val() || {}, h = hafiza(), once = JSON.stringify(h);
        Object.keys(v).forEach(function(k){ if(v[k] === "tr" || v[k] === "en") h[k] = v[k]; });
        if(JSON.stringify(h) !== once){ try{ localStorage.setItem(ANAHTAR, JSON.stringify(h)); }catch(e){} if(bitince) bitince(); }
      }).catch(function(){});
    }catch(e){}
  }

  return {
    dil: dilAl, en: enMi, t: t, cevir: cevir, izle: izle, ayarla: ayarla, tazele: tazele, sozluk: S,
    musteri: function(m){ aktifMusteri = m || null; }
  };
})();
