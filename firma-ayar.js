/* firma-ayar.js — TKP.12.12.26-22:03.1855
  =====================================================================
  MADDE 6a / 7 (12.12.2026, Abdullah onayı: "ONAYLIYORUM kodlayalım") —
  FİRMA AYARLARI: firma adı, logo, ürün web sayfası ve iki ürün kodunun
  adı (BERTA / ABAS) artık programa sabit yazılı değil, Menü → Firma
  Ayarları'ndan değiştirilebilir.

  KURALLAR
   - Varsayılanlar bugünküyle AYNI (WEICON, BERTA, ABAS, weicon.com.tr,
     İş Takip logosu): ayarlara dokunulmadıkça hiçbir şey değişmez.
   - Sadece EKRANDA GÖRÜNEN yazılar değişir. Kayıtlı veri alanları
     (urun.berta / urun.abas), localStorage anahtarları (weicon_*) ve
     Firebase yolları AYNEN kalır — hiçbir kayıt kaybolmaz.
   - Değerler Firebase "ayarlar/firma" altında tutulur (Finansal Ayarlar
     gibi tüm cihazlarda aynı); bu cihazda "weicon_firma_ayar" önbelleğinden
     ANINDA okunur, Firebase'den gelen değişiklik önbelleği günceller.

  KULLANIM
   FirmaAyar.ad()          → "WEICON"
   FirmaAyar.kod1()        → "BERTA"      FirmaAyar.kod1Baslik() → "Berta"
   FirmaAyar.kod2()        → "ABAS"       FirmaAyar.kod2Baslik() → "Abas"
   FirmaAyar.web()         → "https://www.weicon.com.tr"
   FirmaAyar.webAra(kod)   → ".../search?search=<kod>"
   FirmaAyar.logo()        → yüklenen logo (data URL) ya da "is-takip-logo.png"
   HTML: data-firma-metin="ad|kod1|kod2|web" (yazı), data-firma-ph="kod1|kod2"
   (placeholder "<Kod> Kodu"). CSS: var(--firma-kod1, "BERTA") gibi.
  ===================================================================== */
var FirmaAyar = (function(){
  var ANAHTAR = "weicon_firma_ayar";
  var VARSAYILAN = {
    ad: "WEICON",
    web: "https://www.weicon.com.tr",
    kod1: "BERTA",
    kod2: "ABAS",
    logo: "",
    fiyatPB: "EUR",   // MADDE 6b: fiyat listesi para birimi
    yerelPB: "TRY",   // MADDE 6b: yerel para birimi
    dil: "tr",        // MADDE 6c-1: uygulama dili ("tr" | "en")
    belgeDil: "tr"    // MADDE 6c-2: belge/mail varsayılan dili ("tr" | "en")
  };
  var DILLER = { tr: "Türkçe", en: "English" };
  // MADDE 6b / 7 (12.12.2026, Abdullah onayı) — seçilebilen para birimleri.
  // "yazi" = programın rakam yanında kullandığı kelime (EUR için bugünkü "EURO",
  // TRY için bugünkü "TL" korunur).
  var PARA_BIRIMLERI = {
    EUR: {sem: "€",  yazi: "EURO", ad: "Euro"},
    USD: {sem: "$",  yazi: "USD",  ad: "ABD Doları"},
    GBP: {sem: "£",  yazi: "GBP",  ad: "İngiliz Sterlini"},
    CHF: {sem: "Fr", yazi: "CHF",  ad: "İsviçre Frangı"},
    TRY: {sem: "₺",  yazi: "TL",   ad: "Türk Lirası"}
  };
  var dinleyiciler = [];

  function oku(){
    var o = {};
    try{ o = JSON.parse(localStorage.getItem(ANAHTAR) || "{}") || {}; }catch(e){ o = {}; }
    var r = {};
    Object.keys(VARSAYILAN).forEach(function(k){
      var v = o[k];
      r[k] = (v != null && String(v).trim() !== "") ? String(v).trim() : VARSAYILAN[k];
    });
    if(!PARA_BIRIMLERI[r.fiyatPB]) r.fiyatPB = VARSAYILAN.fiyatPB;
    if(!PARA_BIRIMLERI[r.yerelPB]) r.yerelPB = VARSAYILAN.yerelPB;
    if(r.fiyatPB === r.yerelPB){ r.fiyatPB = VARSAYILAN.fiyatPB; r.yerelPB = VARSAYILAN.yerelPB; }
    if(!DILLER[r.dil]) r.dil = VARSAYILAN.dil;
    if(!DILLER[r.belgeDil]) r.belgeDil = VARSAYILAN.belgeDil;
    return r;
  }
  var A = oku();

  function baslikYap(s){
    s = String(s || "");
    return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1).toLocaleLowerCase("tr-TR");
  }
  function webTemiz(s){
    s = String(s || "").trim().replace(/\/+$/, "");
    if(s && !/^https?:\/\//i.test(s)) s = "https://" + s;
    return s;
  }

  function cssUygula(){
    try{
      var kok = document.documentElement, st = kok.style;
      // Dil: lang özniteliği büyük harf dönüşümünü (İ/I) doğru yapar; data-dil CSS etiketleri içindir.
      kok.lang = A.dil; kok.setAttribute("data-dil", A.dil);
      st.setProperty("--firma-kod1", JSON.stringify(A.kod1));
      st.setProperty("--firma-kod2", JSON.stringify(A.kod2));
      st.setProperty("--firma-fiyat-sem", JSON.stringify(PARA_BIRIMLERI[A.fiyatPB].sem));
      st.setProperty("--firma-yerel-sem", JSON.stringify(PARA_BIRIMLERI[A.yerelPB].sem));
      st.setProperty("--firma-fiyat-yazi", JSON.stringify(PARA_BIRIMLERI[A.fiyatPB].yazi));
      st.setProperty("--firma-yerel-yazi", JSON.stringify(PARA_BIRIMLERI[A.yerelPB].yazi));
    }catch(e){}
  }
  function domUygula(kok){
    try{
      kok = kok || document;
      kok.querySelectorAll("[data-firma-metin]").forEach(function(el){
        var k = el.getAttribute("data-firma-metin");
        if(k === "web") el.textContent = api.webKisa();
        else if(k === "fs") el.textContent = api.fiyatSem();
        else if(k === "fk") el.textContent = api.fiyatKod();
        else if(k === "yk") el.textContent = api.yerelYazi();
        else if(k === "fy") el.textContent = api.fiyatYazi();
        else if(k === "ys") el.textContent = api.yerelSem();
        else if(k === "yy") el.textContent = api.yerelYazi();
        else if(A[k] != null) el.textContent = A[k];
      });
      kok.querySelectorAll("[data-firma-ph]").forEach(function(el){
        var k = el.getAttribute("data-firma-ph");
        if(k === "kod1" || k === "kod2") el.placeholder = baslikYap(A[k]) + " Kodu";
      });
    }catch(e){}
  }
  function hepsiniUygula(){
    cssUygula();
    domUygula();
    dinleyiciler.forEach(function(fn){ try{ fn(A); }catch(e){ console.error("FirmaAyar dinleyicisi:", e); } });
  }

  function onbellegeYaz(ham){
    var temiz = {};
    Object.keys(VARSAYILAN).forEach(function(k){ if(ham && ham[k] != null && String(ham[k]).trim() !== "") temiz[k] = ham[k]; });
    try{ localStorage.setItem(ANAHTAR, JSON.stringify(temiz)); }catch(e){}
    A = oku();
  }

  function firebaseDinle(){
    try{
      if(typeof firebase === "undefined" || typeof ISTAKIP_FIREBASE_CONFIG === "undefined") return;
      if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }
      firebase.database().ref("ayarlar/firma").on("value", function(snap){
        var once = JSON.stringify(A);
        onbellegeYaz(snap.val() || {});
        if(JSON.stringify(A) !== once) hepsiniUygula();
      }, function(){ /* okuma izni yoksa önbellek/varsayılan kullanılır */ });
    }catch(e){}
  }

  var api = {
    VARSAYILAN: VARSAYILAN,
    hepsi: function(){ return JSON.parse(JSON.stringify(A)); },
    ad: function(){ return A.ad; },
    kod1: function(){ return A.kod1; },
    kod2: function(){ return A.kod2; },
    kod1Baslik: function(){ return baslikYap(A.kod1); },
    kod2Baslik: function(){ return baslikYap(A.kod2); },
    web: function(){ return webTemiz(A.web); },
    webKisa: function(){ return webTemiz(A.web).replace(/^https?:\/\//i, ""); },
    webAra: function(q){ return webTemiz(A.web) + "/search?search=" + encodeURIComponent(q || ""); },
    logo: function(){ return A.logo || "is-takip-logo.png"; },
    logoOzelMi: function(){ return !!A.logo; },
    // ---- MADDE 6b: para birimleri (sadece etiket/sembol; rakamlar çevrilmez) ----
    PARA_BIRIMLERI: PARA_BIRIMLERI,
    fiyatKod: function(){ return A.fiyatPB; },          // "EUR"
    fiyatSem: function(){ return PARA_BIRIMLERI[A.fiyatPB].sem; },   // "€"
    fiyatYazi: function(){ return PARA_BIRIMLERI[A.fiyatPB].yazi; }, // "EURO"
    DILLER: DILLER,
    dil: function(){ return A.dil; },                   // "tr" | "en"
    belgeDil: function(){ return A.belgeDil; },         // "tr" | "en" (MADDE 6c-2)
    yerelKod: function(){ return A.yerelPB; },          // "TRY"
    yerelSem: function(){ return PARA_BIRIMLERI[A.yerelPB].sem; },   // "₺"
    yerelYazi: function(){ return PARA_BIRIMLERI[A.yerelPB].yazi; }, // "TL"
    dosyaAdi: function(){ return String(A.ad).replace(/[^\wÇĞİÖŞÜçğıöşü-]+/g, "_").replace(/^_+|_+$/g, "") || "Firma"; },
    // Bir alanı kaydeder: boş değer = varsayılana dön. Promise döner.
    kaydet: function(alan, deger){
      if(!(alan in VARSAYILAN)) return Promise.reject(new Error("Bilinmeyen alan: " + alan));
      var v = (deger == null) ? "" : String(deger).trim();
      if(alan === "web" && v) v = webTemiz(v);
      if(alan === "fiyatPB" || alan === "yerelPB"){
        if(v && !PARA_BIRIMLERI[v]) return Promise.reject(new Error("Geçersiz para birimi: " + v));
        var diger = alan === "fiyatPB" ? A.yerelPB : A.fiyatPB;
        if(v && v === diger) return Promise.reject(new Error("Fiyat listesi ve yerel para birimi aynı olamaz."));
      }
      if((alan === "dil" || alan === "belgeDil") && v && !DILLER[v]) return Promise.reject(new Error("Geçersiz dil: " + v));
      var ham = {};
      try{ ham = JSON.parse(localStorage.getItem(ANAHTAR) || "{}") || {}; }catch(e){}
      if(v) ham[alan] = v; else delete ham[alan];
      onbellegeYaz(ham);
      hepsiniUygula();
      try{
        if(typeof firebase !== "undefined" && firebase.apps.length){
          return firebase.database().ref("ayarlar/firma/" + alan).set(v || null);
        }
      }catch(e){ return Promise.reject(e); }
      return Promise.resolve();
    },
    degisince: function(fn){ if(typeof fn === "function") dinleyiciler.push(fn); },
    uygula: domUygula
  };

  cssUygula();
  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", function(){ domUygula(); });
  }else{
    domUygula();
  }
  // Okuma için giriş gerekli (database.rules: auth != null): auth.js'in
  // "istakipAuthHazir" olayında dinlemeye başla; olay kaçtıysa ve kullanıcı
  // zaten girişliyse sayfa yüklenince başla. Tek dinleyici kurulur.
  var dinliyor = false;
  function basla(){
    if(dinliyor) return;
    try{
      if(typeof firebase === "undefined" || !firebase.database) return;
      if(firebase.auth && firebase.apps.length && !firebase.auth().currentUser) return;
    }catch(e){ return; }
    dinliyor = true;
    firebaseDinle();
  }
  window.addEventListener("istakipAuthHazir", function(){ setTimeout(basla, 0); });
  window.addEventListener("load", function(){ setTimeout(basla, 0); });

  return api;
})();

/* Kısa yardımcılar (MADDE 6b) — rakam yanındaki para birimi etiketleri için.
   firma-ayar.js her sayfada <head>'de ilk yüklenir; yine de tanımsızsa
   bugünkü değerlere düşer. */
function PB_FS(){ return typeof FirmaAyar !== "undefined" ? FirmaAyar.fiyatSem()  : "€"; }    // fiyat sembolü
function PB_FY(){ return typeof FirmaAyar !== "undefined" ? FirmaAyar.fiyatYazi() : "EURO"; } // fiyat yazısı
function PB_YS(){ return typeof FirmaAyar !== "undefined" ? FirmaAyar.yerelSem()  : "₺"; }    // yerel sembol
function PB_FK(){ return typeof FirmaAyar !== "undefined" ? FirmaAyar.fiyatKod()  : "EUR"; }  // fiyat kodu (EUR)
function PB_YY(){ return typeof FirmaAyar !== "undefined" ? FirmaAyar.yerelYazi() : "TL"; }   // yerel yazı
