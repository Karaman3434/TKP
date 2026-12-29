/*
  musteri-pencere.js — TKP.29.12.26-11:57.1966 (YENİ DOSYA, 02.12.2026 — Abdullah'ın fotoğraflı tasarımı)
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
    // 29.12.2026 (Abdullah: "geri gelmem, bilgiyi tekrar okumam gerekiyor"): başlıkta solda ‹ Geri — bir önceki adım/pencere.
    + ".mp-geri{flex:none;display:inline-flex;align-items:center;gap:2px;height:34px;padding:0 11px 0 6px;margin-left:-8px;border:1.5px solid rgba(255,255,255,.6);border-radius:10px;background:rgba(255,255,255,.14);color:#fff;font:inherit;font-size:14.5px;font-weight:800;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-geri svg{width:20px!important;height:20px!important;stroke-width:3!important}"
    + ".mp-geri:active{background:rgba(255,255,255,.3)}"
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
    + ".mp-win--sayfa{height:auto;overflow:visible;border-bottom:0}"   // Cari Kart: içerik kadar uzar, sayfa kayar; 28.12.2026 (Abdullah): alttaki koyu düz çizgi kaldırıldı
    + ".mp-win--sayfa .mp-govde{overflow:visible;flex:none}"
    // 26.12.2026: 4 adımlı İşlem Yap penceresi
    + ".mp-adimlar{display:flex;gap:4px;margin:7px 0 6px}"
    + ".mp-adim{flex:1 1 0;min-width:0;border:0;border-radius:999px;padding:5px 2px;background:#eef2f7;color:#8a94a6;font-family:inherit;font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:default}"
    + ".mp-adim--on{background:" + NAVY + ";color:#fff}"
    + ".mp-adim--ok{background:#dcefe3;color:#0e6b34;cursor:pointer}"
    + ".mp-adim-bas{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:900;color:" + NAVY + ";letter-spacing:.4px;margin:2px 2px 0}"
    + ".mp-adim-bas i{font-style:normal;background:" + KIRMIZI + ";color:#fff;border-radius:8px;min-width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-size:14px}"
    + ".mp-adim-not{font-size:12px;color:#5a6676;margin:1px 2px 6px;line-height:1.3}"
    + ".mp-liste--adim{margin:0 0 8px 12px}"
    // 27.12.2026: 5. adım "Özet" + Sepet'teki "İşlem Bilgileri" — ortak cari kart (cari-blok-style.css).
    + ".mp-win--uzun{height:auto}"
    + ".mp-oz-cari{padding:8px 0 2px}"
    + ".mp-oz-yok{padding:14px 10px;border:1.5px dashed #d5dde8;border-radius:12px;font-size:14px;color:#5a6676;text-align:center;margin:0 0 8px}"
    + ".mp-kg{border:1.5px solid #d5dde8;border-radius:12px;padding:0 9px;margin:0 0 6px}"
    + ".mp-kr{display:flex;align-items:center;gap:8px;min-height:50px;padding:4px 0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-kg > * + .mp-kr{border-top:1px solid #e6ecf3}"
    + ".mp-kr > b{flex:none;width:62px;margin:0}"
    + ".mp-kr-deg{flex:1 1 auto;min-width:0;font-size:16px;font-weight:800;color:#0a2b55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".mp-kr-deg--bos{color:#98a2b3;font-weight:600;font-style:italic}"
    + ".mp-kr--acik{background:#eef4fd;margin:0 -9px;padding:4px 9px}"
    + ".mp-kr-liste{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px 0 8px 6px;border-top:1px dashed #d6e0ea}"
    + ".mp-kr-liste--fatura,.mp-kr-liste--kargo{grid-template-columns:1fr}"
    + ".mp-ko{display:flex;align-items:center;gap:8px;min-height:38px;padding:3px 6px;border:0;border-radius:9px;background:none;text-align:left;font-family:inherit;font-size:15px;font-weight:700;color:#14243a;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-ko--on{background:#e3edfc;color:#0b4fb8}"
    + ".mp-ko--on .mp-isaret{border-color:" + MAVI + ";background:" + MAVI + "}"
    + ".mp-ko--on .mp-isaret:after{content:'';width:5px;height:10px;border:solid #fff;border-width:0 3px 3px 0;transform:rotate(45deg) translate(-1px,-1px)}"
    + ".mp-kg b{display:block;font-size:12.5px;font-weight:900;color:" + NAVY + ";letter-spacing:.4px}"
    + ".mp-chs{display:flex;flex-wrap:wrap;gap:5px}.mp-chs + .mp-chs{margin-top:4px}"
    + ".mp-ch{border:1.5px solid #c9d6e8;border-radius:9px;padding:4px 0;min-width:40px;background:#fff;color:#0a2b55;font-family:inherit;font-weight:800;font-size:13.5px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".mp-chs--yazi .mp-ch{padding:4px 12px}"
    + ".mp-ch--on{background:" + MAVI + ";border-color:" + MAVI + ";color:#fff}"
    + ".mp-adim-alt{position:sticky;bottom:-10px;background:#fff;padding:4px 0 10px;margin-bottom:-10px}"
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
        "<div class='mp-head'>" + (typeof opt.geri === "function" ? "<button type='button' class='mp-geri' aria-label='Geri'>" + sv("<path d='M15 5l-7 7 7 7'/>") + "Geri</button>" : "") + sv(ikYol(opt.ikon || "musteri")) + "<span class='mp-head-ad'>" + esc(opt.baslik || "Müşteri İşlemleri") + "</span>"
      +   "<button type='button' class='mp-x' aria-label='Kapat'>✕</button></div>"
      + (opt.seritSiz ? "" : "<div class='mp-serit'>" + seritHtml(m, opt) + "</div>")
      + "<div class='mp-govde'></div>";
    var x = win.querySelector(".mp-x");
    x.addEventListener("click", function(ev){ ev.stopPropagation(); if(typeof opt.x === "function") opt.x(); });
    var geriEl = win.querySelector(".mp-geri");
    if(geriEl) geriEl.addEventListener("click", function(ev){ ev.stopPropagation(); opt.geri(); });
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
      sonMenu = ad === "islemyap" ? {m: musteri, opt: opt} : null;   // 29.12.2026: İşlem Yap'ın ilk adımında Geri → bu menü
      // Pencere sessizce kaybolur (İşlem Yap'ta aynı yere yenisi açılır); ne yapılacağı çağıran sayfanındır.
      sessizKapat();
      if(typeof opt.aksiyon === "function") opt.aksiyon(ad, m);
    }
    var k = kabuk({baslik:"Müşteri İşlemleri", ikon:"musteri", musteri:m, x:kapat, geri:ustKapat, seritTikla:function(){ aksiyonVer("cari"); }});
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
  // ================================================================ 2) İŞLEM YAP — 4 ADIMLI PENCERE
  // 26.12.2026 (Abdullah onayı — taslak): müşteri seçilip İşlem Yap'a basılınca 4 pencere SIRAYLA açılır:
  //   1 Fatura Adresi · 2 Teslimat Adresi · 3 Yetkili Kişi · 4 Vade · Fatura · Kargo — her birinde "İŞLEME EKLE ›".
  // NET KURAL: seçilmeyen hiçbir bilgi/panel işlem tablosunda OLMAZ (fatura/teslimat/yetkili boş bırakılabilir,
  // vade/fatura/kargo seçili değere tekrar dokununca kalkar → weiconv2_secili_iletisim.kosulGizli).
  // "Fatura adresiyle aynı" seçeneği kaldırıldı. Vade: Peşin · Hesaba Havale · 15…120 gün.
  // 27.12.2026 (Abdullah): vade listesi SABİT — Peşin, Hesaba Havale Peşin, Mail Order, 7–120 Gün.
  // 27.12.2026 (güncelleme): kartta listede olmayan değer (ör. "79") kart standardı olarak listenin sonuna eklenir ve SEÇİLİ gelir.
  var VADE_SECENEK = [{k:"PESIN", ad:"Peşin"}, {k:"HAVALE", ad:"Hesaba Havale Peşin"}, {k:"MAIL", ad:"Mail Order"}];
  var VADE_GUN = [7, 15, 30, 45, 60, 75, 90, 120];
  var ADIM_AD = ["Fatura", "Teslimat", "Yetkili", "Koşullar", "Özet"];
  var adimGeri = null;
  var sonMenu = null;    // 29.12.2026: Müşteri İşlemleri → İşlem Yap geçişinde menü (Geri ile dönülür)   // açık 4 adımlı pencerede Geri → önceki adım (ustKapat okur)
  function vadeAnahtar(v){
    var ham = String(v == null ? "" : v).trim();
    if(!ham) return null;
    if(/pe[şs]in/i.test(ham)) return "PESIN";
    if(/havale/i.test(ham)) return "HAVALE";
    if(/mail\s*-?\s*order/i.test(ham)) return "MAIL";
    var n = vadeParse(ham);
    if(n === 0) return "PESIN";
    return n != null ? "G" + n : "HAM";
  }
  // 27.12.2026 (Abdullah): İŞLEM ÖZETİ = ortak işlem tablosundaki CARİ KART'ın aynısı — HareketTablo.cariKutulariHtml
  // (Gönder / Belge Önizleme / Mail ile aynı kod ve cari-blok-style.css): müşteri şeridi, altında Vade · Fatura · Kargo,
  // altında Fatura Adresi / Teslimat Adresi / Yetkili kartı. NET KURAL: seçilmeyen hiçbir bilgi/panel yok.
  // Gerekli dosyalar bu pencere ilk kez özet gösterdiğinde yüklenir (yüklü sayfalarda tekrar yüklenmez).
  var ortakHazir = false, ortakBekleyen = [];
  function ortakYukle(tamam){
    if(!document.querySelector("link[href*='cari-blok-style.css']")){
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "cari-blok-style.css?v=TKP.28.12.26-20:47.1948"; document.head.appendChild(l);
    }
    // 28.12.2026 (Abdullah onayı): ortak İşlem Görünümü 2 — cari/ürün tabloları her açılan pencerede aynı (Ana Sayfa hariç).
    if(!document.querySelector("link[href*='islem-gorunum.css']") && !document.querySelector(".as-sayfa")){
      var l2 = document.createElement("link"); l2.rel = "stylesheet"; l2.href = "islem-gorunum.css?v=TKP.29.12.26-08:47.1965"; document.head.appendChild(l2);
    }
    if(typeof HareketTablo !== "undefined" && typeof IkonSvg !== "undefined"){ ortakHazir = true; tamam(); return; }
    ortakBekleyen.push(tamam);
    if(ortakBekleyen.length > 1) return;
    var kuyruk = [];
    if(typeof IkonSvg === "undefined") kuyruk.push("ikon-svg.js?v=TKP.10.12.26-08:42.1806");
    if(typeof HareketTablo === "undefined") kuyruk.push("hareket-tablo.js?v=TKP.28.12.26-20:47.1948");
    (function sonraki(){
      if(!kuyruk.length){ ortakHazir = true; var b = ortakBekleyen; ortakBekleyen = []; b.forEach(function(fn){ try{ fn(); }catch(e){} }); return; }
      var sc = document.createElement("script"); sc.src = kuyruk.shift(); sc.onload = sonraki;
      sc.onerror = function(){ ortakBekleyen = []; };
      document.body.appendChild(sc);
    })();
  }
  function ozetHtml(m, y){
    y = y || {};
    if(typeof HareketTablo === "undefined" || typeof CustomerData === "undefined") return "<div class='mp-not'>Yükleniyor…</div>";
    var ik = CustomerData.islemKosulu ? CustomerData.islemKosulu(m, y) : {vade: m.vade, fatura: m.fatura || "", kargo: m.kargo || ""};
    var vs = String(ik.vade == null ? "" : ik.vade).trim(), vn = parseInt(vs, 10);
    var vade = (!isNaN(vn) && vn >= 0 && String(vn) === vs) ? vn + " gün" : vs;
    var sa = CustomerData.seciliAdresleriCoz ? CustomerData.seciliAdresleriCoz(m, y) : {};
    var faturaAdr = sa.faturaAdresi ? (sa.faturaAdresi.adres || "") : "";
    var teslimatAdr = sa.teslimatAdresi ? (sa.teslimatAdresi.adres || "") : "";
    var yetkili = y.yetkiliBos === true ? [] : (CustomerData.seciliYetkilileriCoz ? CustomerData.seciliYetkilileriCoz({iletisimler: m.iletisimler || []}, y) : []);
    var kopya = {}; for(var a in m){ if(Object.prototype.hasOwnProperty.call(m, a)) kopya[a] = m[a]; }
    kopya.notlar = []; kopya.not = "";
    return "<div class='mp-oz-cari'>" + HareketTablo.cariKutulariHtml(kopya, vade, ik.fatura || "", ik.kargo || "", faturaAdr, teslimatAdr, yetkili, false, true, true, null, true) + "</div>";
  }
  // Sepet'te müşteri şeridine dokununca: bu işlem için seçilen bilgiler (salt okunur pencere).
  function ozetAc(musteriGelen){
    var m = tamMusteri(musteriGelen), y = null;
    try{ y = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim") || "null"); }catch(e){}
    if(y && y.musteriId && m.id && y.musteriId !== m.id) y = null;
    var k = kabuk({baslik:"İşlem Bilgileri", ikon:"musteri", musteri:m, x:kapat, geri:ustKapat, seritSiz:true});
    k.win.classList.add("mp-win--uzun");
    function ciz(){
      k.govde.innerHTML = ozetHtml(m, y || {})
        + "<div class='mp-adim-alt'><button type='button' class='mp-islem' id='mpOzetKapat'>KAPAT</button></div>";
      k.govde.querySelector("#mpOzetKapat").addEventListener("click", function(){ kapat(); });
    }
    ciz();
    kokKur(k);
    ortakYukle(function(){ if(k.win.isConnected) ciz(); });
    return k;
  }
  function islemAc(musteriGelen, tipSecilince, secenek){
    secenek = secenek || {};
    var m = tamMusteri(musteriGelen);
    var fat = (typeof CustomerData !== "undefined" && CustomerData.faturaListesi) ? CustomerData.faturaListesi(m) : (m.faturaAdresleri || []);
    var tes = m.teslimatAdresleri || [];
    var yet = m.iletisimler || [];
    var secim = {faturalar: fat.length ? [0] : [], teslimatlar: [], yetkili: yet.length ? [0] : []};
    // Koşullar: müşteri kartındaki değer seçili gelir; null = seçilmedi (belgede yok).
    var kartVade = vadeAnahtar(m.vade), kartFatura = faturaAnahtar(m.fatura), kartKargo = kargoAnahtar(m.kargo);
    var kartVadeHam = String(m.vade == null ? "" : m.vade).trim(), kartFaturaHam = String(m.fatura || "").trim(), kartKargoHam = String(m.kargo || "").trim();
    var vadeListede = kartVade && (kartVade.charAt(0) !== "G" || VADE_GUN.indexOf(parseInt(kartVade.slice(1), 10)) >= 0) && kartVade !== "HAM";
    // 27.12.2026 (Abdullah — KESİN KURAL): müşteri kartındaki Vade / Fatura / Kargo STANDARTTIR ve her işlemde SEÇİLİ gelir —
    // sabit listede olmasa bile (ör. kartta "79 gün"): kart değeri listenin sonuna eklenir ve seçili gelir. İşlemde değiştirilen
    // değer yalnız O İŞLEME yazılır (weiconv2_secili_iletisim.vadeOzel/faturaOzel/kargoOzel); müşteri kartı DEĞİŞMEZ —
    // kart yalnız Cari Kart / Yeni Müşteri'den değiştirilir.
    var kosul = {
      vade: kartVade || null,
      fatura: kartFatura || (kartFaturaHam ? "HAM" : null),
      kargo: kartKargo || (kartKargoHam ? "HAM" : null)
    };
    var adim = 0;
    var acikKosul = null;   // 4. adımda açık açılır liste: "vade" | "fatura" | "kargo" | null

    var menuden = sonMenu; sonMenu = null;
    var k = kabuk({baslik:"Müşteri İşlemleri", ikon:"musteri", musteri:m, x:kapat, geri:ustKapat});
    var win = k.win, govde = k.govde;

    function oge(alan, kod, on, ana, alt){
      return "<div class='mp-oge" + (on ? " mp-oge--on" : "") + "' data-oge='" + alan + "' data-i='" + kod + "'><span class='mp-isaret mp-isaret--kare'></span>"
        + "<span class='mp-oge-met'><div class='mp-oge-ana'>" + ana + "</div>" + (alt ? "<div class='mp-oge-alt'>" + alt + "</div>" : "") + "</span></div>";
    }
    function ustHtml(baslik, not){
      // 27.12.2026 (Abdullah): adım etiketleri (Fatura · Teslimat · Yetkili · Koşullar · Özet) kaldırıldı; önceki adıma Geri ile dönülür.
      return "<div class='mp-adim-bas' style='margin-top:8px'>" + baslik + "</div>"
        + "<div class='mp-adim-not'>" + not + "</div>";
    }
    var NOT = "Seçmezseniz belgede bu bölüm hiç olmaz.";
    function chip(grup, kk, ad, on){ return "<button type='button' class='mp-ch" + (on ? " mp-ch--on" : "") + "' data-grup='" + grup + "' data-k='" + kk + "'>" + esc(ad) + "</button>"; }
    function adimHtml(){
      if(adim === 0){
        return ustHtml("FATURA ADRESİ", NOT) + "<div class='mp-liste mp-liste--adim'>"
          + (fat.length ? fat.map(function(x, i){
              var acik = x.adres || x.etiket || "(adres yok)";
              var parca = (typeof CustomerData !== "undefined" && CustomerData.adresParcala) ? CustomerData.adresParcala(acik, m, "fatura") : {acik: acik, konum: ""};
              var konum = parca.konum || [m.sehir, m.il].filter(function(z){ return z && String(z).trim(); }).map(function(z){ return String(z).trim().toLocaleUpperCase("tr-TR"); }).join(" - ");
              return oge("fatura", i, secim.faturalar.indexOf(i) >= 0, esc(parca.acik || acik), esc(konum));
            }).join("") : "<div class='mp-not'>Kayıtlı fatura adresi yok.</div>") + "</div>";
      }
      if(adim === 1){
        return ustHtml("TESLİMAT ADRESİ", NOT) + "<div class='mp-liste mp-liste--adim'>"
          + tes.map(function(x, i){ return oge("teslimat", i, secim.teslimatlar.indexOf(i) >= 0, esc(x.etiket || "Teslimat Adresi"), esc(x.adres || "")); }).join("")
          + (tes.length ? "" : "<div class='mp-not'>Kayıtlı teslimat adresi yok.</div>")
          + "</div>";
      }
      if(adim === 4){
        return ozetHtml(m, yazilanOlustur());
      }
      if(adim === 2){
        return ustHtml("YETKİLİ KİŞİ", NOT) + "<div class='mp-liste mp-liste--adim'>"
          + (yet.length ? yet.map(function(x, i){
              var ilt = [x.telefon, x.eposta].filter(Boolean).join("  ·  ");
              return oge("yetkili", i, secim.yetkili.indexOf(i) >= 0, esc(x.isim || "(isimsiz)") + (x.gorev ? " <small style='color:#667085;font-weight:600'>(" + esc(x.gorev) + ")</small>" : ""), esc(ilt));
            }).join("") : "<div class='mp-not'>Kayıtlı yetkili kişi yok.</div>") + "</div>";
      }
      // 27.12.2026 (Abdullah: "seçmeli değil, tuşa basınca açılan seçeneklerden tıklatınca seçilen"): AÇILIR LİSTE.
      // Satıra dokununca seçenekler altında açılır (tek seferde bir satır), seçeneğe dokununca seçilir ve liste kapanır;
      // seçili seçeneğe tekrar dokununca kalkar ("Seçilmedi" — belgede olmaz). Ok standardı: kırmızı kutulu ok (.okk).
      var gunler = VADE_GUN.slice();
      var SEC = {
        vade: VADE_SECENEK.map(function(o){ return {k: o.k, ad: o.ad}; })
          .concat(gunler.map(function(g){ return {k: "G" + g, ad: g + " Gün"}; }))
          .concat(kartVade && !vadeListede ? [{k: kartVade, ad: kartVade.charAt(0) === "G" ? parseInt(kartVade.slice(1), 10) + " Gün" : kartVadeHam}] : []),
        fatura: FATURA_SECENEK.map(function(o){ return {k: o.k, ad: o.ad + " Fatura"}; }).concat(!kartFatura && kartFaturaHam ? [{k: "HAM", ad: kartFaturaHam}] : []),
        kargo: KARGO_SECENEK.map(function(o){ return {k: o.k, ad: o.ad}; }).concat(!kartKargo && kartKargoHam ? [{k: "HAM", ad: kartKargoHam}] : [])
      };
      function deger(g){ var o = SEC[g].filter(function(x){ return x.k === kosul[g]; })[0]; return o ? o.ad : ""; }
      function satir(g, et){
        var acik = acikKosul === g, d = deger(g);
        return "<div class='mp-kr" + (acik ? " mp-kr--acik" : "") + "' data-kac='" + g + "'><b>" + et + "</b>"
          + "<span class='mp-kr-deg" + (d ? "" : " mp-kr-deg--bos") + "'>" + esc(d || "Seçilmedi") + "</span>"
          + "<span class='okk" + (acik ? " okk--acik" : "") + "' aria-hidden='true'></span></div>"
          + (acik ? "<div class='mp-kr-liste mp-kr-liste--" + g + "'>" + SEC[g].map(function(o){
              return "<button type='button' class='mp-ko" + (kosul[g] === o.k ? " mp-ko--on" : "") + "' data-grup='" + g + "' data-k='" + o.k + "'><span class='mp-isaret mp-isaret--kare'></span>" + esc(o.ad) + "</button>";
            }).join("") + "</div>" : "");
      }
      return ustHtml("VADE · FATURA · KARGO", "Dokunup listeden seçin; seçilmeyen belgede olmaz.")
        + "<div class='mp-kg'>" + satir("vade", "VADE") + satir("fatura", "FATURA") + satir("kargo", "KARGO") + "</div>";
    }
    function ciz(){
      // 27.12.2026 (Abdullah): aynı tuş, adımda bir bilgi seçiliyse "İŞLEME EKLE", hiçbir şey seçilmediyse "DEVAM ET".
      var secili = adim === 0 ? secim.faturalar.length : adim === 1 ? secim.teslimatlar.length : adim === 2 ? secim.yetkili.length : (kosul.vade || kosul.fatura || kosul.kargo);
      var etiket = adim === 4 ? "ÜRÜN SEÇMEYE GEÇ" : (secili ? "İŞLEME EKLE" : "DEVAM ET");
      win.classList.toggle("mp-win--uzun", adim === 4);
      if(k.serit) k.serit.style.display = adim === 4 ? "none" : "";   // özette şerit cari kartın içinde (tekrar yok)
      if(adim === 4 && !ortakHazir) ortakYukle(function(){ if(adim === 4 && win.isConnected) ciz(); });
      govde.innerHTML = adimHtml() + "<div class='mp-adim-alt'><button type='button' class='mp-islem' id='mpIslemEkle'>" + etiket + " " + sv(ikYol("sag")) + "</button></div>";
      govde.scrollTop = 0;
      // 27.12.2026: açılan liste görünsün — açık satır pencerenin üstüne kaydırılır.
      var ar = acikKosul && govde.querySelector(".mp-kr--acik");
      if(ar) govde.scrollTop = Math.max(0, Math.round(ar.getBoundingClientRect().top - govde.getBoundingClientRect().top) - 4);
    }
    function adimaGit(n){ adim = n; acikKosul = null; ciz(); }

    govde.addEventListener("click", function(ev){
      var t = ev.target;
      var ad = t.closest && t.closest(".mp-adim--ok");
      if(ad){ adimaGit(parseInt(ad.getAttribute("data-adim"), 10)); return; }
      var kac = t.closest && t.closest(".mp-kr[data-kac]");
      if(kac){ var ga = kac.getAttribute("data-kac"); acikKosul = acikKosul === ga ? null : ga; ciz(); return; }
      var ch = t.closest && t.closest(".mp-ko");
      if(ch){
        var g = ch.getAttribute("data-grup"), kk = ch.getAttribute("data-k");
        kosul[g] = kosul[g] === kk ? null : kk;      // seçili değere tekrar dokununca kalkar
        acikKosul = null; ciz(); return;
      }
      var o = t.closest && t.closest(".mp-oge[data-oge]");
      if(o){
        var alan = o.getAttribute("data-oge"), ham = o.getAttribute("data-i"), i = parseInt(ham, 10);
        var d = alan === "fatura" ? secim.faturalar : (alan === "teslimat" ? secim.teslimatlar : secim.yetkili);
        var q = d.indexOf(i);
        if(q >= 0) d.splice(q, 1); else{ d.push(i); d.sort(function(x, y){ return x - y; }); }
        var ust = govde.scrollTop; ciz(); govde.scrollTop = ust;
        return;
      }
      if(t.closest && t.closest("#mpIslemEkle")){
        if(adim < 4) adimaGit(adim + 1); else bitir();
      }
    });

    function yazilanOlustur(){
        // 27.12.2026 (Abdullah): "Bu işleme özel teslimat adresi" seçeneği kaldırıldı — yalnız karttaki adresler.
        var ozel = "";
        var yazilan = {
          fatura: secim.faturalar.length ? secim.faturalar[0] : -1, teslimat: secim.teslimatlar.length ? secim.teslimatlar[0] : -1,
          adresSecimi: 2, faturalar: secim.faturalar.slice(), teslimatlar: secim.teslimatlar.slice(),
          teslimatAyni: false, teslimatOzel: ozel,
          musteriId: m.id || null,
          yetkili: secim.yetkili.length ? secim.yetkili[0] : -1, yetkililer: secim.yetkili.slice(),
          yetkiliIsimleri: secim.yetkili.map(function(ix){ return (yet[ix] && yet[ix].isim) || ""; }),
          yetkiliBos: !secim.yetkili.length,
          kosulGizli: {vade: !kosul.vade, fatura: !kosul.fatura, kargo: !kosul.kargo}
        };
        // İŞLEME ÖZEL KOŞUL: yalnız müşteri kartındakinden FARKLI seçilenler yazılır.
        if(kosul.vade && kosul.vade !== kartVade){
          yazilan.vadeOzel = kosul.vade === "PESIN" ? "Peşin" : kosul.vade === "HAVALE" ? "Hesaba Havale Peşin" : kosul.vade === "MAIL" ? "Mail Order" : parseInt(kosul.vade.slice(1), 10) + " Gün";
        }
        if(kosul.fatura && kosul.fatura !== "HAM" && kosul.fatura !== kartFatura) yazilan.faturaOzel = FATURA_SECENEK.filter(function(o){ return o.k === kosul.fatura; })[0].deger;
        if(kosul.kargo && kosul.kargo !== "HAM" && kosul.kargo !== kartKargo) yazilan.kargoOzel = KARGO_SECENEK.filter(function(o){ return o.k === kosul.kargo; })[0].deger;
        return yazilan;
    }
    function bitir(){
      try{
        var yazilan = yazilanOlustur();
        localStorage.setItem("weiconv2_secili_iletisim", JSON.stringify(yazilan));
        localStorage.setItem("weiconv2_sepet_baslangic_zamani", String(Date.now()));   // 27.12.2026: yarım işlem 30 dk damgası (auth.js)
      }catch(e){}
      adimGeri = null;
      sessizKapat();     // rota devam eder (kapandi çağrılmaz)
      if(typeof tipSecilince === "function") tipSecilince(null);
    }

    ciz();
    kokKur(k, secenek.kapandi);
    adimGeri = function(){
      if(adim > 0){ adimaGit(adim - 1); return true; }
      // 29.12.2026: ilk adımda Geri → İşlem Yap'a basılan Müşteri İşlemleri menüsü yeniden açılır
      if(menuden){ adimGeri = null; sessizKapat(); ac(menuden.m, menuden.opt); return true; }
      return false;
    };
    return k;
  }

  // GERİ (‹) için: açık pencerede önce açılır seçici / tip listesi kapanır, sonra pencere. Açık değilse false.
  function ustKapat(){
    if(!kok) return false;
    if(adimGeri && kok.querySelector("#mpIslemEkle") && adimGeri()) return true;   // (27.12.2026: adım etiketleri kalktı → İşleme Ekle tuşuyla tanınır)   // 26.12.2026: 4 adımlı pencerede Geri → önceki adım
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
    ac: ac, islemAc: islemAc, ozetAc: ozetAc, kapat: kapat, sessizKapat: sessizKapat, ustKapat: ustKapat,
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
