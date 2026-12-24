/*
  musteri-pencere.js — TKP.24.12.26-12:26.1903 (YENİ DOSYA, 02.12.2026 — Abdullah'ın fotoğraflı tasarımı)
  =========================================================================================
  MÜŞTERİ PENCERELERİNİN TEK KAYNAĞI. Üç pencere AYNI kabuğu ve AYNI ölçüyü kullanır
  (Ana Sayfa menü paneliyle birebir: üst barın hemen altından başlar, kenardan kenara, 452 px yükseklik):

    1) MÜŞTERİ İŞLEMLERİ   MusteriPencere.ac(musteri, {rozetler, aksiyon, kapandi})
         Temas · İşlem Yap · Fatura ve Ödeme Takip · İşlem Geçmişi · Ürün Geçmişi · Bekleyen Ürünler · Cari Kart
    2) İŞLEM YAP           MusteriPencere.islemAc(musteri, tipSecilince, {kapandi})   (IslemPopup.ac aynı şey)
         Vade · Fatura · Kargo açılır seçiciler, Fatura Adresi / Teslimat Adresi / Yetkili Kişi satırları,
         İŞLEM SEÇ → altında 2×2 tip düğmeleri (Numune · Fiyat Teklifi · Proforma Fatura · Sipariş).
         09.12.2026: yerine tek "İŞLEME BAŞLA ›" tuşu — tür Sepet'te ÖNİZLEME'de seçilir (tipSecilince(null)).
    3) CARİ KART           customer-cari-kart.html bu kabuğu MusteriPencere.kabuk() ile kullanır; İŞLEM SEÇ YOK.
         Vade/Fatura/Kargo yalnız görüntülenir (müşteri oluşturulurken seçilir, sonra BİM > Cari'den değişir).

  İŞLEME ÖZEL KOŞUL (30.11.2026 kuralı aynen): İşlem Yap'ta vade/fatura/kargo yalnız kullanıcı DEĞİŞTİRİRSE
  weiconv2_secili_iletisim'e vadeOzel / faturaOzel / kargoOzel yazılır; müşteri kartı DEĞİŞMEZ.
  weiconv2_secili_iletisim biçimi (fatura, teslimat, yetkili, yetkililer, yetkiliIsimleri, musteriId) eskisiyle aynıdır —
  Sepet / Gönder / Belge Önizleme / Cari Kart okumaya devam eder.

  Renk dili: çok özel yerler KIRMIZI (müşteri kodu, konum, teslimat/yetkili simgeleri, İşlem Yap kutusu, rozet);
  gerisi yoğun MAVİ + lacivert başlık + gri.
*/
var MusteriPencere = (function(){

  var NAVY = "#073B70", MAVI = "#0a56a8", KIRMIZI = "#c8202a";
  var PENCERE_YUKSEKLIK = 452;   // Ana Sayfa menü panelinin ölçülmüş yüksekliği (.mm-panel)

  var TIPLER = [
    {tip:"numune",   ikon:"🧪", renk:"#b7601f", zemin:"#faeeda"},
    {tip:"teklif",   ikon:"💬", renk:"#0e6b34", zemin:"#eafaf0"},
    {tip:"proforma", ikon:"🧾", renk:"#8e44ad", zemin:"#f6f0fd"},
    {tip:"siparis",  ikon:"📦", renk:"#3569b8", zemin:"#f0f7ff"}
  ];
  var VADE_HAZIR = [0, 15, 30, 45, 60, 75, 90, 120];
  var FATURA_SECENEK = [{k:"TL", ad:"TL", deger:"TL fatura"}, {k:"EURO", ad:"EURO", deger:"EURO fatura"}];
  var KARGO_SECENEK  = [{k:"BIZ", ad:"Bize ait", deger:"Bize ait"}, {k:"MUSTERI", ad:"Müşteriye ait", deger:"Müşteriye ait"}];

  function sv(yol, ek){ return "<svg viewBox='0 0 24 24' aria-hidden='true'" + (ek || "") + ">" + yol + "</svg>"; }
  // İKONLAR TEK KAYNAK: ikon-svg.js (IkonSvg.PATH). Burada yalnız eski ad -> yeni ad eşlemesi var.
  var IK_ESLEME = {islem:"islemyap", fatura:"belge", teslimat:"kargo", takvim:"vade"};
  function ikYol(ad){
    var P = (typeof IkonSvg !== "undefined" && IkonSvg.PATH) ? IkonSvg.PATH : {};
    return P[IK_ESLEME[ad] || ad] || "";
  }


  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];
    });
  }

  // ---------------------------------------------------------------- CSS (tek yer)
  function stilEkle(){
    if(document.getElementById("mpStil")) return;
    var st = document.createElement("style");
    st.id = "mpStil";
    st.textContent =
      // yer: üst barın altı, kenardan kenara; dışına dokunmak kapatır
      ".mp-ov{position:fixed;left:0;right:0;bottom:0;top:84px;z-index:2100;background:rgba(10,25,50,.5);overflow:hidden}"
    + ".mp-win{position:relative;display:flex;flex-direction:column;height:" + PENCERE_YUKSEKLIK + "px;max-height:100%;background:#fff;border-bottom:3px solid " + NAVY + ";overflow:hidden;font-family:inherit;box-sizing:border-box}"
    + ".mp-win--sayfa{width:100vw;max-width:100vw;margin:0 0 10px calc(50% - 50vw);max-height:none}"   // sayfa içinde de kenardan kenara
    // başlık
    + ".mp-head{flex:none;height:46px;display:flex;align-items:center;gap:10px;padding:0 6px 0 14px;background:" + NAVY + ";color:#fff;font-weight:800;font-size:16px}"
    + ".mp-head svg{width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".mp-head-ad{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".mp-x{flex:none;width:40px;height:40px;border:0;border-radius:8px;background:transparent;color:#fff;font-size:24px;font-weight:700;line-height:1;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-x:active{background:rgba(255,255,255,.16)}"
    // müşteri şeridi (kart görünümü musteri-serit.js'te — TEK kaynak)
    + ".mp-serit{flex:none;padding:8px;background:#fff;box-sizing:border-box}"
    // gövde
    + ".mp-govde{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 8px 10px;box-sizing:border-box}"
    + ".mp-kosul + .mp-govde{padding-top:8px}"
    // 1) menü kutuları — düz renk + kendi renginin 1.5px koyusu kenarlık
    + ".mp-tam{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;height:64px;margin:0 0 8px;border:1.5px solid #9d1820;border-radius:14px;background:" + KIRMIZI + ";color:#fff;font-family:inherit;font-weight:800;font-size:21px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-tam svg{width:32px;height:32px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".mp-tam-ay{flex:none;width:1.5px;height:32px;background:rgba(255,255,255,.55)}"
    + ".mp-tam:active,.mp-tus:active{opacity:.85}"
    + ".mp-izgara{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:62px;gap:8px}"
    + ".mp-tus{position:relative;display:flex;align-items:center;gap:9px;border:1.5px solid #0b3d91;border-radius:14px;background:#1257c7;color:#fff;font-family:inherit;font-weight:800;font-size:15.5px;line-height:1.15;text-align:left;padding:0 10px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-tus svg{width:28px;height:28px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".mp-tus-et{min-width:0}"
    + ".mp-tus--turuncu{background:#e8820c;border-color:#b8650a}"
    + ".mp-tus--yesil{background:#169a4c;border-color:#0f7a3a}"
    + ".mp-tus[data-bos]{cursor:default}"
    + ".mp-rozet{position:absolute;right:-4px;top:-7px;min-width:21px;height:21px;border-radius:999px;background:" + KIRMIZI + ";border:1.5px solid #9d1820;color:#fff;font-size:11.5px;font-weight:800;line-height:18px;text-align:center;padding:0 5px;box-sizing:border-box}"
    // 2) koşul çubuğu (vade · fatura · kargo)
    + ".mp-kosul{flex:none;display:grid;grid-template-columns:1fr .85fr 1.3fr;gap:8px;padding:8px 12px;background:" + NAVY + ";border-top:1px solid rgba(255,255,255,.18)}"
    + ".mp-kb{min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;border:0;border-radius:10px;background:rgba(255,255,255,.12);color:#fff;font-family:inherit;padding:5px 10px 6px;text-align:left;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;position:relative}"
    + ".mp-kb[disabled]{cursor:default}"
    + ".mp-kb-et{display:flex;align-items:center;gap:4px;font-size:10.5px;font-weight:700;color:#b9cdea;letter-spacing:.3px}"
    + ".mp-kb-et svg{width:12px;height:12px;stroke:#b9cdea;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".mp-kb-de{max-width:100%;font-size:15px;font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".mp-kb:not([disabled]) .mp-kb-de:after{content:' ▾';font-size:12px;opacity:.85}"
    + ".mp-kb--acik{background:#fff;color:" + NAVY + "}"
    + ".mp-kb--acik .mp-kb-et{color:#5b6b82}.mp-kb--acik .mp-kb-et svg{stroke:#5b6b82}"
    // açılır seçici
    + ".mp-pop{position:absolute;z-index:6;background:#fff;border:1.5px solid " + NAVY + ";border-radius:12px;box-shadow:0 8px 22px rgba(0,0,0,.3);padding:10px;box-sizing:border-box}"
    + ".mp-pop-bas{font-size:12px;font-weight:800;color:#5b6b82;margin:0 2px 8px}"
    + ".mp-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}"
    + ".mp-chip{height:42px;border:1.5px solid #b8c9df;border-radius:10px;background:#fff;color:" + NAVY + ";font-family:inherit;font-weight:800;font-size:15px;cursor:pointer;touch-action:manipulation}"
    + ".mp-chip--on{background:" + MAVI + ";border-color:" + MAVI + ";color:#fff}"
    + ".mp-kay{display:flex;align-items:center;gap:12px;margin-top:12px;padding:0 2px}"
    + ".mp-kay input[type=range]{flex:1 1 auto;min-width:0;height:34px;margin:0;accent-color:" + MAVI + ";touch-action:pan-x}"
    + ".mp-kay-de{flex:none;min-width:62px;text-align:right;font-size:17px;font-weight:800;color:" + NAVY + "}"
    + ".mp-sec{display:flex;flex-direction:column;gap:7px}"
    + ".mp-sec-b{height:46px;border:1.5px solid #b8c9df;border-radius:10px;background:#fff;color:" + NAVY + ";font-family:inherit;font-weight:800;font-size:15px;cursor:pointer;touch-action:manipulation;text-align:left;padding:0 14px}"
    + ".mp-sec-b--on{background:" + MAVI + ";border-color:" + MAVI + ";color:#fff}"
    // satırlar (fatura adresi / teslimat / yetkili)
    + ".mp-satir{display:flex;align-items:center;gap:10px;min-height:50px;margin:0 0 6px;padding:6px 8px 6px 10px;border:1.5px solid #cfd8e6;border-radius:10px;background:#fff;box-sizing:border-box}"
    + ".mp-satir--acik{border-color:" + MAVI + ";background:#f1f6fd}"
    + ".mp-kutu{flex:none;width:26px;height:26px;border:2px solid #9aa6b5;border-radius:6px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#fff;padding:0;cursor:pointer;touch-action:manipulation}"
    + ".mp-kutu--on{background:" + MAVI + ";border-color:" + MAVI + "}"
    + ".mp-kutu--on:after{content:'';width:6px;height:12px;border:solid #fff;border-width:0 3px 3px 0;transform:rotate(45deg) translate(-1px,-1px)}"
    + ".mp-kutu--kilit{cursor:default}"
    + ".mp-satir-ik{flex:none;width:22px;height:22px;stroke:" + MAVI + ";fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".mp-satir-ik--kirmizi{stroke:" + KIRMIZI + "}"
    + ".mp-satir-met{flex:1 1 auto;min-width:0;border:0;background:transparent;font-family:inherit;text-align:left;padding:0;cursor:pointer;touch-action:manipulation;color:inherit}"
    + ".mp-satir-et{display:block;font-size:11px;font-weight:800;color:#5b6b82;letter-spacing:.3px}"
    + ".mp-satir-oz{display:block;font-size:14.5px;font-weight:700;color:#1a2a3a;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".mp-satir-ok{flex:none;width:20px;height:20px;stroke:#8793a6;fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s}"
    + ".mp-satir--acik .mp-satir-ok{transform:rotate(90deg)}"
    + ".mp-pil{display:inline-block;vertical-align:1px;margin-left:4px;background:#c8202a;color:#fff;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:900;line-height:1.5;white-space:nowrap}"
    + ".mp-ozel-adres{display:block;width:100%;box-sizing:border-box;margin:4px 0 4px;padding:8px 10px;border:2px solid #c8202a;border-radius:9px;font-family:inherit;font-size:15px;color:#14243a;resize:vertical;background:#fff}"
    + ".mp-liste{margin:-2px 0 8px 12px;border-left:3px solid #cfd8e6;padding-left:8px}"
    + ".mp-oge{display:flex;align-items:center;gap:10px;min-height:44px;padding:5px 8px;border-radius:9px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-oge--on{background:#e6f0fb}"
    + ".mp-isaret{flex:none;width:22px;height:22px;box-sizing:border-box;border:2px solid #9aa6b5;border-radius:50%;display:flex;align-items:center;justify-content:center}"
    + ".mp-isaret--kare{border-radius:6px}"
    + ".mp-oge--on .mp-isaret{border-color:" + MAVI + "}"
    + ".mp-oge--on .mp-isaret--daire:after{content:'';width:11px;height:11px;border-radius:50%;background:" + MAVI + "}"
    + ".mp-oge--on .mp-isaret--kare{background:" + MAVI + "}"
    + ".mp-oge--on .mp-isaret--kare:after{content:'';width:5px;height:10px;border:solid #fff;border-width:0 3px 3px 0;transform:rotate(45deg) translate(-1px,-1px)}"
    + ".mp-oge-met{min-width:0;flex:1 1 auto}"
    + ".mp-oge-ana{font-size:14.5px;font-weight:700;color:#1a2a3a;line-height:1.25;word-break:break-word}"
    + ".mp-oge-alt{font-size:12.5px;color:#667085;word-break:break-word}"
    + ".mp-not{padding:6px 2px;font-size:14px;color:#556170}"
    // İŞLEM SEÇ + tipler
    + ".mp-islem{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:50px;margin-top:4px;border:0;border-radius:12px;background:" + MAVI + ";color:#fff;font-family:inherit;font-weight:800;font-size:17px;letter-spacing:.6px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-islem svg{width:20px;height:20px;stroke:#fff;fill:none;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s}"
    + ".mp-islem--acik svg{transform:rotate(180deg)}"
    + ".mp-tipler{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}"
    + ".mp-tipler[hidden]{display:none}"
    + ".mp-tip{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;border:2px solid;border-radius:12px;padding:4px 8px;font-family:inherit;font-weight:800;font-size:14.5px;line-height:1.15;text-align:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-tip:active{opacity:.8}"
    // 06.12.2026 — YENİ CARİ TASARIMI (Abdullah: aynı işi yapan bilgi tabloları aynı tasarım; bkz. cari-blok-style.css .cb-kt/.cb-tek):
    // koşul kutuları beyaz zeminde renkli (vade mavi, fatura yeşil, kargo turuncu); adres/yetkili satırları TEK kartta, etiket kapsül.
    + ".mp-kosul{grid-template-columns:1fr 1.05fr 1fr;gap:5px;padding:0 8px 2px;background:#fff;border-top:0}"
    + ".mp-kb{flex-direction:row;align-items:center;justify-content:flex-start;gap:6px;border:1px solid;border-radius:9px;padding:3px 8px;color:#fff;background:#1257c7;border-color:#0b3d91}"
    + ".mp-kb[data-kb=fatura]{background:#169a4c;border-color:#0f7a3a}.mp-kb[data-kb=kargo]{background:#e8820c;border-color:#b8650a}"
    + ".mp-kb-et{flex-direction:column;align-items:flex-start;gap:0;font-size:9px;font-weight:800;color:#fff;opacity:.92;letter-spacing:.3px;line-height:1.1}"
    + ".mp-kb-et svg{display:none}"
    + ".mp-kb-ik{flex:none;width:18px;height:18px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
    + ".mp-kb-m{display:flex;flex-direction:column;min-width:0;align-items:flex-start}"
    + ".mp-kb-de{font-size:13.5px;line-height:1.1;white-space:normal;overflow:visible;text-overflow:clip;text-align:left}"
    + ".mp-kb--acik{outline:3px solid #f4c542;outline-offset:1px;color:#fff}"
    + ".mp-kb--acik.mp-kb[data-kb=vade]{background:#1257c7}.mp-kb--acik.mp-kb[data-kb=fatura]{background:#169a4c}.mp-kb--acik.mp-kb[data-kb=kargo]{background:#e8820c}"
    + ".mp-kb--acik .mp-kb-et{color:#fff}"
    + ".mp-kosul + .mp-govde{padding-top:5px}"
    + ".mp-tek{border:1.5px solid #0b4fb8;border-radius:12px;background:#fff;overflow:hidden;margin:0 0 8px}"
    + ".mp-tek .mp-satir{margin:0;min-height:44px;border:0;border-top:1px solid #e1e8f1;border-radius:0;padding:6px 8px;gap:8px;background:#fff}"
    + ".mp-tek .mp-satir:first-child{border-top:0}"
    + ".mp-tek .mp-satir[data-satir=teslimat]{background:#fff6f6}"
    + ".mp-tek .mp-satir--acik{background:#eef4fd}"
    + ".mp-tek .mp-satir-met{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;line-height:1.35}"
    + ".mp-tek .mp-satir-et{display:inline-flex;align-items:center;gap:3px;vertical-align:1px;padding:1px 6px 1px 4px;border-radius:6px;background:#e3edfc;color:#0b4fb8;font-size:10px;font-weight:900;letter-spacing:.2px;line-height:1.5}"
    + ".mp-tek .mp-satir-et svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}"
    + ".mp-tek .mp-satir-et--teslimat{background:#fde3e3;color:#c8202a}"
    + ".mp-tek .mp-satir-oz{display:inline;font-size:14px;font-weight:600;color:#14243a;white-space:normal}"
    + ".mp-tek .mp-liste{margin:0;padding:2px 8px 6px 42px;border-left:0;border-top:1px dashed #d6e0ea;background:#fbfdff}"
    // Cari Kart sayfası içinde (kabuk statik)
    + ".mp-win--sayfa{height:auto;overflow:visible}"   // Cari Kart: içerik kadar uzar, sayfa kayar
    + ".mp-win--sayfa .mp-govde{overflow:visible;flex:none}"
    + "@media (prefers-reduced-motion:reduce){.mp-satir-ok,.mp-islem svg{transition:none}}";
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- müşteri çözümleme / koşul okuma
  // Müşteri kaydını mümkün olduğunda daima CustomerData'nın güncel listesinden, öncelikle kalıcı cari ID ile çöz.
  function tamMusteri(m){
    if(!m) return {};
    try{
      if(typeof CustomerData !== "undefined" && CustomerData.ara){
        var l = CustomerData.ara("") || [];
        if(m.id){
          var idli = (typeof CustomerData.musteriIdIleBul === "function")
            ? CustomerData.musteriIdIleBul(m.id)
            : l.filter(function(x){ return x && x.id === m.id; })[0];
          if(idli) return idli;
        }else if(m.ad){
          var ad = String(m.ad).trim().toLocaleLowerCase("tr-TR");
          var es = l.filter(function(x){ return x && String(x.ad || "").trim().toLocaleLowerCase("tr-TR") === ad; });
          if(es.length === 1) return es[0];
        }
      }
    }catch(e){ console.warn("Müşteri kaydı güncel listeden çözülemedi:", e); }
    return m;
  }
  var vadeParse = KosulOkuma.vadeParse, faturaAnahtar = KosulOkuma.faturaAnahtar, kargoAnahtar = KosulOkuma.kargoAnahtar; // → ortak-araclar.js (Madde 7c)
  // Çubukta görünecek metinler. Okunamayan eski serbest metin (ör. "A.Ö") olduğu gibi gösterilir; boşsa "—".
  function kosulDegerleri(m){
    m = m || {};
    var v = vadeParse(m.vade);
    var f = faturaAnahtar(m.fatura), k = kargoAnahtar(m.kargo);
    return {
      vade:   v != null ? v + " gün" : (String(m.vade || "").trim() || "—"),
      fatura: f ? FATURA_SECENEK.filter(function(o){ return o.k === f; })[0].ad : (String(m.fatura || "").trim() || "—"),
      kargo:  k ? KARGO_SECENEK.filter(function(o){ return o.k === k; })[0].ad : (String(m.kargo || "").trim() || "—")
    };
  }
  function kosulBar(d, opt){
    var salt = !!(opt && opt.salt);
    function kb(ad, et, ikon, de){
      // 06.12.2026: yeni cari tasarımı — ikon solda, etiket üstte küçük, değer altta (cari-blok-style.css .cb-kt ile aynı düzen).
      return "<button type='button' class='mp-kb' data-kb='" + ad + "'" + (salt ? " disabled" : "") + ">"
        + "<svg class='mp-kb-ik' viewBox='0 0 24 24' aria-hidden='true'>" + ikYol(ikon) + "</svg>"
        + "<span class='mp-kb-m'><span class='mp-kb-et'>" + et + "</span><span class='mp-kb-de'>" + esc(de) + "</span></span></button>";
    }
    return "<div class='mp-kosul'>"
      + kb("vade", "VADE", "vade", d.vade)
      + kb("fatura", "FATURA", "fatura", d.fatura)
      + kb("kargo", "KARGO", "kargo", d.kargo)
      + "</div>";
  }

  // ---------------------------------------------------------------- kabuk (başlık + müşteri şeridi + gövde)
  function seritHtml(m, opt){
    opt = opt || {};
    if(typeof MusteriSeridi === "undefined" || !MusteriSeridi.kart) return "";
    return MusteriSeridi.kart(m, {tikla: !!opt.seritTikla});
  }
  // opt: {baslik, ikon, musteri, x: fn, sayfa: bool, seritSiz: bool (kendi müşteri kartını çizen sayfalar için)}  →  {win, govde, serit}
  function kabuk(opt){   // opt.seritTikla: fn → şeride dokununca çağrılır (› tüm şeritlerde ortak)
    stilEkle();
    var m = opt.musteri || {};
    var win = document.createElement("div");
    win.className = "mp-win" + (opt.sayfa ? " mp-win--sayfa" : "");
    win.setAttribute("role", "dialog");
    win.setAttribute("aria-label", opt.baslik || "Müşteri İşlemleri");
    win.innerHTML =
        "<div class='mp-head'>" + sv(ikYol(opt.ikon || "musteri")) + "<span class='mp-head-ad'>" + esc(opt.baslik || "Müşteri İşlemleri") + "</span>"
      +   "<button type='button' class='mp-x' aria-label='Kapat'>✕</button></div>"
      + (opt.seritSiz ? "" : "<div class='mp-serit'>" + seritHtml(m, opt) + "</div>")
      + "<div class='mp-govde'></div>";
    var x = win.querySelector(".mp-x");
    x.addEventListener("click", function(ev){ ev.stopPropagation(); if(typeof opt.x === "function") opt.x(); });
    var seritEl = win.querySelector(".mp-serit");
    if(seritEl && typeof opt.seritTikla === "function"){
      seritEl.addEventListener("click", function(ev){
        if(ev.target.closest && ev.target.closest("[data-ms-tikla]")) opt.seritTikla();
      });
    }
    return {win: win, govde: win.querySelector(".mp-govde"), serit: seritEl, seritTikla: opt.seritTikla};
  }
  function seritiGuncelle(k, m){ if(k && k.serit) k.serit.innerHTML = seritHtml(m || {}, {seritTikla: k.seritTikla}); }

  // ---------------------------------------------------------------- tek pencere yöneticisi
  var kok = null, kapandiCb = null;

  function ustPx(){
    var bar = document.querySelector(".app-ust-sabit") || document.querySelector(".ub-bar");
    var alt = bar ? Math.round(bar.getBoundingClientRect().bottom) : 0;
    return alt > 0 ? alt : 84;
  }
  function konumla(){ if(kok) kok.style.top = ustPx() + "px"; }
  window.addEventListener("resize", konumla);

  function sessizKapat(){
    if(kok && kok.parentNode) kok.parentNode.removeChild(kok);
    kok = null; kapandiCb = null;
  }
  // Kullanıcı kapatması (dışına dokunma, ✕, Geri): temizleme fonksiyonunu çağırır.
  function kapat(){
    var cb = kapandiCb;
    sessizKapat();
    if(typeof cb === "function"){ try{ cb(); }catch(e){} }
  }

  function kokKur(k, kapandi){
    sessizKapat();
    stilEkle();
    var ov = document.createElement("div");
    ov.id = "mpKok";
    ov.className = "mp-ov";
    ov.appendChild(k.win);
    // Altındaki sayfanın "dışına dokununca kapat" dinleyicileri tetiklenmesin.
    ["click", "touchstart", "mousedown"].forEach(function(ev){
      ov.addEventListener(ev, function(e){ e.stopPropagation(); });
    });
    ov.addEventListener("click", function(e){ if(e.target === ov) kapat(); });
    document.body.appendChild(ov);
    kok = ov; kapandiCb = kapandi || null;
    konumla();
    return ov;
  }

  // ================================================================ 1) MÜŞTERİ İŞLEMLERİ
  // 02.12.2026 (Abdullah'ın fotoğraflı tasarımı): İşlem Yap TAM SATIR; altında satır başına 2 sekme. "Cari Kart" sekmesi KALDIRILDI —
  // müşteri şeridine dokunmak Cari Kart'ı açar (aksiyon "cari"). "Ziyaret ve Ödeme Takip" şimdilik BOŞTA (yalnız sekme, işlev/rozet yok).
  var MENU_KUTULARI = [
    {ad:"temas",    et:"Temas",                  ik:"temas"},
    {ad:"gecmis",   et:"İşlem Geçmişi",          ik:"gecmis",   renk:"turuncu"},
    {ad:"fatura",   et:"Fatura ve Ödeme Takip",  ik:"fatura",   renk:"yesil"},
    {ad:"urun",     et:"Ürün Geçmişi",           ik:"urun"},
    {ad:"bekleyen", et:"Bekleyen Ürünler",       ik:"bekleyen"},
    {ad:"ziyaret",  et:"", ik:"takvim",   bos:true}   // 07.12.2026: etiketsiz boş tuş (eskiden "Ziyaret ve Ödeme Takip")
  ];
  // opt: {rozetler:{temas,fatura,gecmis,urun,bekleyen}, aksiyon(ad), kapandi()}
  function ac(musteri, opt){
    opt = opt || {};
    var m = musteri || {};
    var roz = opt.rozetler || {};
    function aksiyonVer(ad){
      // Pencere sessizce kaybolur (İşlem Yap'ta aynı yere yenisi açılır); ne yapılacağı çağıran sayfanındır.
      sessizKapat();
      if(typeof opt.aksiyon === "function") opt.aksiyon(ad, m);
    }
    var k = kabuk({baslik:"Müşteri İşlemleri", ikon:"musteri", musteri:m, x:kapat, seritTikla:function(){ aksiyonVer("cari"); }});
    k.govde.innerHTML =
        "<button type='button' class='mp-tam' data-aksiyon='islemyap'>" + sv(ikYol("islem")) + "<span class='mp-tam-ay'></span><span>İşlem Yap</span></button>"
      + "<div class='mp-izgara'>" + MENU_KUTULARI.map(function(o){
          var n = o.bos ? 0 : (roz[o.ad] || 0);
          return "<button type='button' class='mp-tus" + (o.renk ? " mp-tus--" + o.renk : "") + "' data-aksiyon='" + o.ad + "'" + (o.bos ? " data-bos='1'" : "") + ">"
            // 07.12.2026 (Abdullah isteği): boştaki tuşta (bos) etiket ve ikon YOK — kafa karıştırıyordu
            + (o.bos ? "" : sv(ikYol(o.ik)) + "<span class='mp-tus-et'>" + esc(o.et) + "</span>")
            + (n > 0 ? "<span class='mp-rozet'>" + n + "</span>" : "") + "</button>";
        }).join("") + "</div>";
    kokKur(k, opt.kapandi);
    k.govde.querySelectorAll("[data-aksiyon]").forEach(function(b){
      b.addEventListener("click", function(){
        if(this.getAttribute("data-bos")) return;      // henüz işlevi yok — pencere açık kalır
        aksiyonVer(this.getAttribute("data-aksiyon"));
      });
    });
    return k;
  }

  // ================================================================ 2) İŞLEM YAP
  // tipSecilince(tip); secenek: {kapandi}
  function islemAc(musteriGelen, tipSecilince, secenek){
    secenek = secenek || {};
    var m = tamMusteri(musteriGelen);
    // 24.12.2026 düzeltme: ayrı fatura adresi yoksa Açık Adres (Cari Kart ile aynı kural — CustomerData.faturaListesi).
    var fat = (typeof CustomerData !== "undefined" && CustomerData.faturaListesi) ? CustomerData.faturaListesi(m) : (m.faturaAdresleri || []);
    var tes = m.teslimatAdresleri || [];
    var yet = m.iletisimler || [];
    // 24.12.2026 (Abdullah onayı): fatura ve teslimat da yetkili gibi ÇOKLU seçilir ve BOŞ bırakılabilir;
    // teslimatta ek seçenekler: "Fatura adresiyle aynı" (yalnız seçilirse yazılır) ve "Bu işleme özel teslimat adresi" (cari karta kaydedilmez).
    var secim = {faturalar: fat.length ? [0] : [], teslimatlar: tes.length ? [0] : [], teslimatAyni: false, teslimatOzel: "", ozelAcik: false, yetkili: [0]};
    var acikSatir = null;              // genişletilmiş satır (alan adı)

    // İşleme özel koşul: açılışta müşteri kartındaki değer; yalnız kullanıcı DEĞİŞTİRİRSE işleme özel sayılır.
    var vadeKart = vadeParse(m.vade);
    var ilkFatura = faturaAnahtar(m.fatura), ilkKargo = kargoAnahtar(m.kargo);
    var kosul = {vadeKullanici: false, vadeDeger: (vadeKart != null ? Math.min(120, vadeKart) : 0), fatura: null, kargo: null};
    var gorunen = kosulDegerleri(m);

    var k = kabuk({baslik:"Müşteri İşlemleri", ikon:"musteri", musteri:m, x:kapat});
    var win = k.win;
    // Koşul çubuğu gövdenin üstünde sabit durur (kaydırılmaz): başlık ve şeritten sonra, gövdeden önce.
    k.serit.insertAdjacentHTML("afterend", kosulBar(gorunen, {salt:false}));
    var kosulEl = win.querySelector(".mp-kosul");

    var BOLUM = {
      fatura:   {et:"FATURA ADRESİ", kisa:"FATURA", ik:"fatura",   kirmizi:false, kare:true, liste:fat, sabit:false,
                 ana:function(x){ return x.adres || x.etiket || "(adres yok)"; }, alt:function(x){ return x.adres ? (x.etiket || "") : ""; }},
      teslimat: {et:"TESLİMAT ADRESİ", kisa:"TESLİMAT", ik:"teslimat", kirmizi:true,  kare:true,  liste:tes, sabit:false, hep:true,
                 ana:function(x){ return x.etiket || "Teslimat Adresi"; }, alt:function(x){ return x.adres || ""; }},
      yetkili:  {et:"YETKİLİ KİŞİ", kisa:"YETKİLİ", ik:"kisi",     kirmizi:true,  kare:true,  liste:yet, sabit:true,
                 ana:function(x){ return x.isim || "(isimsiz)"; }, alt:function(x){ return x.gorev || ""; }}
    };
    var SIRA = ["fatura", "teslimat", "yetkili"];
    var alanlar = SIRA.filter(function(a){ return BOLUM[a].liste.length >= 1 || BOLUM[a].hep; });
    function dizi(a){ return a === "fatura" ? secim.faturalar : (a === "teslimat" ? secim.teslimatlar : secim.yetkili); }
    function teslimatVar(){ return secim.teslimatlar.length > 0 || secim.teslimatAyni || (secim.ozelAcik && !!secim.teslimatOzel.trim()); }
    function seciliMi(a){ return a === "teslimat" ? teslimatVar() : dizi(a).length > 0; }
    function listeAcilir(a){ return a === "teslimat" || BOLUM[a].liste.length > 1; }

    function ozet(a){
      var b = BOLUM[a];
      if(a === "yetkili") return secim.yetkili.map(function(i){ return b.ana(b.liste[i] || {}); }).join(", ");
      if(a === "fatura"){
        if(!secim.faturalar.length) return "Boş bırakıldı";
        return secim.faturalar.map(function(i){ return b.ana(b.liste[i] || {}); }).join(" + ");
      }
      var p = [];
      if(secim.teslimatAyni) p.push("Fatura adresiyle aynı");
      secim.teslimatlar.forEach(function(i){ var x = b.liste[i] || {}; p.push(b.alt(x) || b.ana(x)); });   // teslimatta özet = adres metni
      if(secim.ozelAcik && secim.teslimatOzel.trim()) p.push("İşleme özel: " + secim.teslimatOzel.trim());
      return p.length ? p.join(" + ") : "Seçilmedi";
    }
    // OK STANDARDI (24.12.2026, Abdullah onayı): aşağı açılan listede kırmızı kutulu AŞAĞI ok; açıkken dolu kırmızı kutu + beyaz YUKARI ok.
    function okHtml(a, acik){
      return "<button type='button' class='okk" + (acik ? " okk--acik" : "") + "' data-ac='" + a + "' aria-label='" + (acik ? "Listeyi kapat" : "Listeyi aç") + "' aria-expanded='" + (acik ? "true" : "false") + "'>"
        + "</button>";   // görünüm: ok-standardi.css (.okk / .okk--acik)
    }
    function satirHtml(a){
      var b = BOLUM[a], coklu = listeAcilir(a);
      var secili = seciliMi(a);
      var ekPil = (a === "yetkili" && secim.yetkili.length > 1) ? " <span class='mp-pil'>+" + (secim.yetkili.length - 1) + " yetkili</span>" : "";
      var kutu = "<button type='button' class='mp-kutu" + (secili ? " mp-kutu--on" : "") + (b.sabit ? " mp-kutu--kilit" : "") + "' data-kutu='" + a + "' aria-label='" + esc(b.et) + "'" + (b.sabit ? " tabindex='-1'" : "") + "></button>";
      return "<div class='mp-satir" + (acikSatir === a ? " mp-satir--acik" : "") + "' data-satir='" + a + "'>"
        + kutu
        // 06.12.2026 (Abdullah: "programda aynı işi yapan bilgi tabloları aynı tasarım"): yeni cari kart gibi — etiket yazının başında
        // renkli kapsül (ikon + kısa ad), yazı yanından akar, en çok 2 satır.
        + "<button type='button' class='mp-satir-met' data-ac='" + a + "'><span class='mp-satir-et mp-satir-et--" + a + "'>" + sv(ikYol(b.ik)) + b.kisa + "</span> <span class='mp-satir-oz'>" + esc(a === "yetkili" && secim.yetkili.length > 1 ? b.ana(b.liste[secim.yetkili[0]] || {}) : ozet(a)) + "</span>" + ekPil + "</button>"
        + (coklu ? okHtml(a, acikSatir === a) : "<span style='width:32px;flex:none'></span>")
        + "</div>"
        + (acikSatir === a && coklu ? listeHtml(a) : "");
    }
    function listeHtml(a){
      var b = BOLUM[a];
      function ekOge(kod, on, ana, alt){
        return "<div class='mp-oge" + (on ? " mp-oge--on" : "") + "' data-oge='" + a + "' data-i='" + kod + "'><span class='mp-isaret mp-isaret--kare'></span>"
          + "<span class='mp-oge-met'><div class='mp-oge-ana'>" + ana + "</div>" + (alt ? "<div class='mp-oge-alt'>" + alt + "</div>" : "") + "</span></div>";
      }
      var son = "";
      if(a === "teslimat"){
        son = ekOge("ayni", secim.teslimatAyni, "Fatura adresiyle aynı", "Belgeye “Teslimat adresi ve fatura adresi aynıdır.” yazılır")
          + ekOge("ozel", secim.ozelAcik, "➕ Bu işleme özel teslimat adresi", "Cari karta kaydedilmez, yalnız bu işlemde görünür")
          + (secim.ozelAcik ? "<textarea class='mp-ozel-adres' rows='3' placeholder='Örn. Sakarya fabrika teslim adresi…'>" + esc(secim.teslimatOzel) + "</textarea>" : "");
      }
      return "<div class='mp-liste' data-liste='" + a + "'>" + b.liste.map(function(x, i){
        var on = dizi(a).indexOf(i) >= 0;
        var alt = b.alt(x);
        var ilt = a === "yetkili" ? [x.telefon, x.eposta].filter(Boolean).join("  ·  ") : "";
        return "<div class='mp-oge" + (on ? " mp-oge--on" : "") + "' data-oge='" + a + "' data-i='" + i + "'>"
          + "<span class='mp-isaret " + (b.kare ? "mp-isaret--kare" : "mp-isaret--daire") + "'></span>"
          + "<span class='mp-oge-met'><div class='mp-oge-ana'>" + esc(b.ana(x)) + (a === "yetkili" && alt ? " <small style='color:#667085;font-weight:600'>(" + esc(alt) + ")</small>" : "") + "</div>"
          + (a !== "yetkili" && alt ? "<div class='mp-oge-alt'>" + esc(alt) + "</div>" : "")
          + (ilt ? "<div class='mp-oge-alt'>" + esc(ilt) + "</div>" : "")
          + "</span></div>";
      }).join("") + son + "</div>";
    }

    var govde = k.govde;
    var tiplerAcik = false;
    function govdeCiz(){
      var ust = govde.scrollTop;
      var tipAd = function(t){
        return (typeof TipEtiket !== "undefined" && TipEtiket.uzun) ? TipEtiket.uzun[t.tip] : ({numune:"Numune", teklif:"Fiyat Teklifi", proforma:"Proforma Fatura", siparis:"Sipariş"}[t.tip] || t.tip);
      };
      var govdeHtml = alanlar.length
        ? "<div class='mp-tek'>" + alanlar.map(satirHtml).join("") + "</div>"
        : "<div class='mp-not'>Kayıtlı ek adres veya yetkili bilgisi bulunmuyor.</div>";
      govde.innerHTML = govdeHtml
        // 09.12.2026 (Abdullah onayı — "işlem türü Önizleme'de"): İŞLEM SEÇ + 2×2 tür ızgarası kalktı; tür artık
        // Sepet'te ÖNİZLEME'ye basınca sorulur. Bu tuş doğrudan Sepet'e geçer (tipSecilince(null)).
        + "<button type='button' class='mp-islem' id='mpIslemBasla'>İŞLEME BAŞLA " + sv(ikYol("sag")) + "</button>";
      govde.scrollTop = ust;
    }

    // ---- açılır seçiciler (vade / fatura / kargo)
    var pop = null, popKaynak = null;
    function popKapat(){
      if(pop && pop.parentNode) pop.parentNode.removeChild(pop);
      if(popKaynak) popKaynak.classList.remove("mp-kb--acik");
      pop = null; popKaynak = null;
    }
    function kbMetniYaz(ad, metin){
      var el = kosulEl.querySelector(".mp-kb[data-kb='" + ad + "'] .mp-kb-de");
      if(el) el.textContent = metin;
    }
    function popAc(btn, html, genis){
      popKapat();
      tiplerKapat();
      var wr = win.getBoundingClientRect(), br = btn.getBoundingClientRect(), kr = kosulEl.getBoundingClientRect();
      pop = document.createElement("div");
      pop.className = "mp-pop";
      pop.innerHTML = html;
      win.appendChild(pop);
      var top = Math.round(kr.bottom - wr.top + 4);
      pop.style.top = top + "px";
      if(genis){ pop.style.left = "8px"; pop.style.right = "8px"; }
      else{
        var w = Math.min(wr.width - 16, 210);
        var left = Math.round(br.left - wr.left);
        if(left + w > wr.width - 8) left = wr.width - 8 - w;
        if(left < 8) left = 8;
        pop.style.left = left + "px"; pop.style.width = w + "px";
      }
      pop.style.maxHeight = Math.max(120, wr.height - top - 8) + "px";
      pop.style.overflowY = "auto";
      btn.classList.add("mp-kb--acik");
      popKaynak = btn;
      return pop;
    }
    function vadePopAc(btn){
      var p = popAc(btn,
          "<div class='mp-pop-bas'>VADE (gün)</div>"
        + "<div class='mp-chips'>" + VADE_HAZIR.map(function(g){ return "<button type='button' class='mp-chip' data-g='" + g + "'>" + g + "</button>"; }).join("") + "</div>"
        + "<div class='mp-kay'><input type='range' min='0' max='120' step='1' value='" + kosul.vadeDeger + "' aria-label='Vade günü'><span class='mp-kay-de'>" + kosul.vadeDeger + " gün</span></div>", true);
      var rg = p.querySelector("input"), de = p.querySelector(".mp-kay-de");
      function chipBoya(){
        var belirli = vadeKart != null || kosul.vadeKullanici;
        p.querySelectorAll(".mp-chip").forEach(function(c){ c.classList.toggle("mp-chip--on", belirli && parseInt(c.getAttribute("data-g"), 10) === kosul.vadeDeger); });
      }
      function degerYaz(g){
        kosul.vadeKullanici = true; kosul.vadeDeger = g;
        de.textContent = g + " gün"; rg.value = g;
        kbMetniYaz("vade", g + " gün"); chipBoya();
      }
      chipBoya();
      p.querySelectorAll(".mp-chip").forEach(function(c){
        c.addEventListener("click", function(){ degerYaz(parseInt(this.getAttribute("data-g"), 10)); popKapat(); });
      });
      rg.addEventListener("input", function(){ degerYaz(parseInt(rg.value, 10) || 0); });
    }
    function secPopAc(btn, ad, liste, ilkAnahtar){
      var simdiki = kosul[ad] ? kosul[ad].k : ilkAnahtar;
      var p = popAc(btn, "<div class='mp-pop-bas'>" + (ad === "fatura" ? "FATURA" : "KARGO") + "</div><div class='mp-sec'>"
        + liste.map(function(o){ return "<button type='button' class='mp-sec-b" + (o.k === simdiki ? " mp-sec-b--on" : "") + "' data-k='" + o.k + "'>" + esc(o.ad) + "</button>"; }).join("") + "</div>", false);
      p.querySelectorAll(".mp-sec-b").forEach(function(b){
        b.addEventListener("click", function(){
          var kk = this.getAttribute("data-k");
          kosul[ad] = liste.filter(function(o){ return o.k === kk; })[0] || null;
          if(kosul[ad]) kbMetniYaz(ad, kosul[ad].ad);
          popKapat();
        });
      });
    }
    kosulEl.querySelectorAll(".mp-kb").forEach(function(b){
      b.addEventListener("click", function(ev){
        ev.stopPropagation();
        var ad = this.getAttribute("data-kb");
        if(popKaynak === this){ popKapat(); return; }
        if(ad === "vade") vadePopAc(this);
        else if(ad === "fatura") secPopAc(this, "fatura", FATURA_SECENEK, ilkFatura);
        else secPopAc(this, "kargo", KARGO_SECENEK, ilkKargo);
      });
    });

    function tiplerKapat(){
      if(!tiplerAcik) return false;
      tiplerAcik = false;
      var t = govde.querySelector("#mpTipler"), b = govde.querySelector("#mpIslemSec");
      if(t) t.hidden = true;
      if(b) b.classList.remove("mp-islem--acik");
      return true;
    }

    // ---- gövde olayları (olay yetkilendirme: yeniden çizimde bağ kopmaz)
    govde.addEventListener("click", function(ev){
      var t = ev.target;
      if(pop){ popKapat(); }
      var kutu = t.closest && t.closest(".mp-kutu[data-kutu]");
      if(kutu){
        var a = kutu.getAttribute("data-kutu");
        if(a === "fatura"){ secim.faturalar = secim.faturalar.length ? [] : (fat.length ? [0] : []); govdeCiz(); }
        else if(a === "teslimat"){
          if(teslimatVar()){ secim.teslimatlar = []; secim.teslimatAyni = false; secim.ozelAcik = false; }
          else if(tes.length) secim.teslimatlar = [0];
          else{ acikSatir = "teslimat"; }        // kayıtlı teslimat adresi yok: seçenekler açılır
          govdeCiz();
        }
        return;
      }
      var ac = t.closest && t.closest("[data-ac]");
      if(ac){
        var al = ac.getAttribute("data-ac");
        if(listeAcilir(al)){ acikSatir = acikSatir === al ? null : al; govdeCiz(); }
        else if(al === "fatura"){ secim.faturalar = secim.faturalar.length ? [] : [0]; govdeCiz(); }
        return;
      }
      var oge = t.closest && t.closest(".mp-oge[data-oge]");
      if(oge){
        var alan = oge.getAttribute("data-oge"), ham = oge.getAttribute("data-i"), i = parseInt(ham, 10);
        if(ham === "ayni"){ secim.teslimatAyni = !secim.teslimatAyni; govdeCiz(); return; }
        if(ham === "ozel"){
          secim.ozelAcik = !secim.ozelAcik; govdeCiz();
          if(secim.ozelAcik){ var ta = govde.querySelector(".mp-ozel-adres"); if(ta) try{ ta.focus(); }catch(e){} }
          return;
        }
        if(alan === "yetkili"){
          var q = secim.yetkili.indexOf(i);
          if(q >= 0){ if(secim.yetkili.length > 1) secim.yetkili.splice(q, 1); }   // en az 1 kişi kalır
          else{ secim.yetkili.push(i); secim.yetkili.sort(function(x, y){ return x - y; }); }
        }else{
          // fatura / teslimat: çoklu seçim, hepsi kaldırılabilir (boş bırakma)
          var d = dizi(alan), q2 = d.indexOf(i);
          if(q2 >= 0) d.splice(q2, 1); else{ d.push(i); d.sort(function(x, y){ return x - y; }); }
        }
        govdeCiz();
        return;
      }
      if(t.closest && t.closest("#mpIslemBasla")){ tipSec(null); return; }
      if(t.closest && t.closest("#mpIslemSec")){
        tiplerAcik = !tiplerAcik;
        govdeCiz();
        if(tiplerAcik){ var tp = govde.querySelector("#mpTipler"); if(tp && tp.scrollIntoView) { try{ govde.scrollTop = govde.scrollHeight; }catch(e){} } }
        return;
      }
      var tipBtn = t.closest && t.closest(".mp-tip");
      if(tipBtn) tipSec(tipBtn.getAttribute("data-tip"));
    });
    // İşleme özel teslimat adresi yazılırken yeniden çizim yapılmaz (klavye kapanmasın); yalnız özet güncellenir.
    govde.addEventListener("input", function(ev){
      if(!ev.target.classList || !ev.target.classList.contains("mp-ozel-adres")) return;
      secim.teslimatOzel = ev.target.value;
      var oz = govde.querySelector(".mp-satir[data-satir=teslimat] .mp-satir-oz"); if(oz) oz.textContent = ozet("teslimat");
      var kb = govde.querySelector(".mp-kutu[data-kutu=teslimat]"); if(kb) kb.classList.toggle("mp-kutu--on", teslimatVar());
    });
    // Pencerenin boş bir yerine dokunmak açık seçiciyi kapatır.
    win.addEventListener("click", function(ev){
      if(pop && !ev.target.closest(".mp-pop") && !ev.target.closest(".mp-kb")) popKapat();
    });

    function tipSec(tip){
      try{
        var yazilan = {
          // eski okuyucular için tek indeks (fatura/teslimat) de yazılır; yeni okuyucu adresSecimi 2'ye bakar (CustomerData.seciliAdresleriCoz).
          fatura: secim.faturalar.length ? secim.faturalar[0] : -1, teslimat: secim.teslimatlar.length ? secim.teslimatlar[0] : -1,
          adresSecimi: 2, faturalar: secim.faturalar.slice(), teslimatlar: secim.teslimatlar.slice(),
          teslimatAyni: !!secim.teslimatAyni, teslimatOzel: secim.ozelAcik ? String(secim.teslimatOzel || "").trim() : "",
          musteriId: m.id || null,   // Cari Kart, seçimi SADECE aynı müşteri için tohumlasın
          yetkili: secim.yetkili[0], yetkililer: secim.yetkili.slice(),
          // seçilen kişilerin ADLARI da yazılır — okuyan sayfalar önce ada bakar (sıra kayması başka kişi çıkarmasın)
          yetkiliIsimleri: secim.yetkili.map(function(ix){ return (yet[ix] && yet[ix].isim) || ""; })
        };
        // İŞLEME ÖZEL KOŞUL: yalnız müşteri kartındakinden FARKLI seçilenler yazılır.
        if(kosul.vadeKullanici && kosul.vadeDeger !== vadeKart) yazilan.vadeOzel = kosul.vadeDeger + " gün";
        if(kosul.fatura && kosul.fatura.k !== ilkFatura) yazilan.faturaOzel = kosul.fatura.deger;
        if(kosul.kargo && kosul.kargo.k !== ilkKargo) yazilan.kargoOzel = kosul.kargo.deger;
        localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify(yazilan));
      }catch(e){}
      sessizKapat();     // tip seçildi: temizleme (kapandi) çağrılmaz; rota devam eder
      if(typeof tipSecilince === "function") tipSecilince(tip);
    }

    govdeCiz();
    kokKur(k, secenek.kapandi);
    return k;
  }

  // GERİ (‹) için: açık pencerede önce açılır seçici / tip listesi kapanır, sonra pencere. Açık değilse false.
  function ustKapat(){
    if(!kok) return false;
    var pop = kok.querySelector(".mp-pop");
    if(pop){
      pop.parentNode.removeChild(pop);
      var kb = kok.querySelector(".mp-kb--acik"); if(kb) kb.classList.remove("mp-kb--acik");
      return true;
    }
    var tp = kok.querySelector("#mpTipler");
    if(tp && !tp.hidden){
      tp.hidden = true;
      var b = kok.querySelector("#mpIslemSec"); if(b) b.classList.remove("mp-islem--acik");
      return true;
    }
    kapat();
    return true;
  }
  try{ if(window.Nav) Nav.kapaticiEkle(ustKapat); }catch(e){}

  return {
    ac: ac, islemAc: islemAc, kapat: kapat, sessizKapat: sessizKapat, ustKapat: ustKapat,
    acikMi: function(){ return !!kok; },
    kabuk: kabuk, seritiGuncelle: seritiGuncelle, kosulBar: kosulBar, kosulDegerleri: kosulDegerleri, stilEkle: stilEkle
  };
})();

// Eski ad: üç "İşlem Yap" girişi (customer-render.js, menu-cekmece.js, belge-render.js) IslemPopup.ac'yi çağırır.
var IslemPopup = {
  ac: function(m, tipSecilince, secenek){ return MusteriPencere.islemAc(m, tipSecilince, secenek); },
  kapat: function(){ MusteriPencere.kapat(); },
  ustKapat: function(){ return MusteriPencere.ustKapat(); }
};
