/*
  musteri-serit.js — TKP.03.12.26-12:29.1687
  ========================================
  TEK KURAL (22.09.2026): Müşteri adının göründüğü hiçbir sayfa kendi
  HTML'ini elle yazmaz — hepsi MusteriSeridi.html(musteri) çağırır. Yeni
  bir sayfaya müşteri adı eklenecekse de buradan çağrılır, YENİ bir stil
  icat edilmez.
*/
var MusteriSeridi = (function(){

  function esc(s){
    return String(s==null?"":s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }

  // musteri: {id, ad, sehir} — id ve sehir opsiyonel.
  // opts.gecmisButonu (12.10.2026, Abdullah onayı): true verilirse şeridin
  // sonuna "🕓 GEÇMİŞ" butonu eklenir (id='btnMusteriGecmis') — SADECE bunu
  // isteyen sayfalar (şimdilik cart.html) bunu açıkça true geçer, diğer
  // tüm sayfalar (parametre verilmezse) HİÇBİR ŞEKİLDE etkilenmez.
  //
  // DEĞİŞİKLİK (12.10.2026, Abdullah onayı — mockup üzerinden, ikinci
  // revizyon): isim ile ilçe/il bilgisi artık AYRI birer flex eleman değil
  // — isim bitince hemen " - " ayracı, sonra ilçe/il, hepsi TEK bir satır
  // (ms-ad) içinde; uzun olursa SATIRIN TAMAMI (isim+ayraç+şehir) birlikte
  // ellipsis ile kesiliyor. "🕓" butonu artık yanında "GEÇMİŞ" yazısı da
  // taşıyor (eskiden sadece ikondu).
  // koduGizle (18.10.2026, Abdullah onayı): true verilirse müşteri cari
  // kodu ("M-0017" gibi) HİÇ basılmaz. Cari kodu sadece programın kendi
  // içindeki ekranlara ait, iç bilgi — Mail/WhatsApp'a giden görsel bunu
  // true geçer (bkz. hareket-tablo.js cariKutulariHtml / send-render.js
  // belgeGorselHtmlOlustur). Parametre verilmezse (programın geri kalanı)
  // davranış hiç değişmez, kod her zamanki gibi gösterilir.
  // opts.gonderButonu (01.11.2026, Abdullah onayı — mockup üzerinden):
  // true verilirse şeridin en sonuna turuncu daire "📨 GÖNDER" ikon butonu
  // eklenir (id='btnMusteriGonder') — SADECE bunu isteyen sayfalar
  // (şimdilik cart.html) bunu açıkça true geçer, diğer tüm sayfalar
  // (parametre verilmezse) HİÇBİR ŞEKİLDE etkilenmez (gecmisButonu ile
  // AYNI opt-in deseni). opts.gonderDisabled true ise buton görünür ama
  // tıklanamaz (sepet henüz tamamlanmadıysa).
  // 02.12.2026: TÜM sayfalar (Gönder, Belge, Ürün Bul, Cari Hub/Detay …) aynı lacivert kartı kullanır — eski ms-ad şeridi kalktı.
  // opts.islemTablosu → sağda "›" (dokununca müşteri penceresi açılan sayfalar); opts.koduGizle → Mail/PNG'de cari kodu yok.
  function html(musteri, opts){
    if(!musteri) return "";
    opts = opts || {};
    return kart(musteri, {koduGizle: opts.koduGizle, ok: !!opts.islemTablosu, tikla: !!opts.islemTablosu, ustKod: opts.ustKod});
  }

  // ================================================================ YENİ MÜŞTERİ ŞERİDİ KARTI (02.12.2026, Abdullah'ın fotoğraflı tasarımı)
  // TEK KAYNAK: lacivert yuvarlak kart — [kırmızı cari kodu] | müşteri adı + konum (pin + "İLÇE - İL").
  // Müşteri İşlemleri, Cari Kart, BİM pencereleri, İşlem sayfaları (Son İşlemler / Belge / Gönder), Sepet bunu kullanır.
  // opts: koduGizle (Mail/PNG), el (dokun ikonu), ok (›), tikla (kart dokunulabilir: data-ms-tikla), png (html2canvas için satır içi stil gerekmez)
  function kartStilEkle(){
    if(typeof document === "undefined" || document.getElementById("msKartStil")) return;
    var st = document.createElement("style");
    st.id = "msKartStil";
    st.textContent =
      ".ms-kart{display:flex;align-items:center;gap:10px;box-sizing:border-box;background:#073B70;border:1.5px solid #052a52;border-radius:14px;padding:9px 10px;color:#fff;font-family:inherit}"
    + ".ms-kart--tikla{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".ms-kart--tikla:active{opacity:.88}"
    + ".ms-kart-kod{flex:none;background:#c8202a;border:1.5px solid #9d1820;border-radius:999px;padding:5px 12px;font-weight:800;font-size:15px;line-height:1.1;letter-spacing:.2px;color:#fff}"
    + ".ms-kart-ay{flex:none;width:1.5px;align-self:stretch;background:rgba(255,255,255,.55)}"
    + ".ms-kart-m{flex:1 1 auto;min-width:0}"
    + ".ms-kart-ust{font-size:10.5px;font-weight:700;letter-spacing:.2px;line-height:1.1;margin-bottom:2px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-ust b{font-weight:800;letter-spacing:.5px}"
    // 03.12.2026 (Abdullah onayı): Cari Kart'ta da Mail PNG'deki gibi — isim satırının ÜSTÜNDE, küçük, beyaz; kod yoksa "ekle" (dokununca yerinde girilir).
    + ".ms-kart-ust--duz{cursor:pointer;min-height:14px}"
    + ".ms-kart-ust u{font-weight:800;color:#9cc4ff;text-decoration:underline dotted;text-underline-offset:2px}"
    + ".ms-kart-ust input{width:120px;max-width:55%;height:18px;box-sizing:border-box;border:0;border-radius:4px;padding:0 5px;margin-left:4px;font:800 12px inherit;color:#0b2540;background:#fff;outline:none;vertical-align:middle}"
    + ".ms-kart-ust button{width:18px;height:18px;margin-left:4px;border:0;border-radius:50%;padding:0;background:#1f9d55;color:#fff;font-size:11px;font-weight:800;line-height:18px;vertical-align:middle}"
    + ".ms-kart-ad{font-size:17px;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-konum{display:flex;align-items:center;gap:4px;margin-top:2px;font-size:12.5px;font-weight:800;line-height:1.2;white-space:nowrap;overflow:hidden}"
    + ".ms-kart-konum span{overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-ik{flex:none;display:block;width:14px;height:14px}"
    + ".ms-kart-el{flex:none;display:block;width:26px;height:26px;opacity:.95}"
    + ".ms-kart-ok{flex:none;display:block;width:20px;height:20px}";
    document.head.appendChild(st);
  }
  function kart(musteri, opts){
    if(!musteri) return "";
    opts = opts || {};
    kartStilEkle();
    function ik(ad, sinif){ return (typeof IkonSvg !== "undefined") ? "<span class='" + sinif + "' aria-hidden='true'>" + IkonSvg.svg(ad) + "</span>" : ""; }
    var konum = (typeof CustomerData !== "undefined" && CustomerData.konumMetni)
      ? CustomerData.konumMetni(musteri)
      : [musteri.sehir, musteri.il].filter(Boolean).join(" / ");
    konum = String(konum || "").replace(/\s*\/\s*/g, " - ").toLocaleUpperCase("tr-TR");   // fotoğraftaki biçim: "İLÇE - İL"
    var kod = (musteri.id && !opts.koduGizle) ? "<span class='ms-kart-kod'>" + esc(musteri.id) + "</span><span class='ms-kart-ay'></span>" : "";
    return "<div class='ms-kart" + (opts.tikla ? " ms-kart--tikla" : "") + "'" + (opts.tikla ? " role='button' tabindex='0' data-ms-tikla='1'" : "") + ">"
      + kod
      + "<div class='ms-kart-m'>"
      // 03.12.2026 (Abdullah onayı): yalnız Mail PNG'de, isteğe bağlı "Engomu-Abbas Kodu" — ismin ÜST satırında, küçük, beyaz.
      // Kod müşteri kaydında (engomuKod) durur; bkz. send-render.js (mailEngomuKodunuOku).
      + (opts.ustKodDuzenle
          ? "<div class='ms-kart-ust ms-kart-ust--duz' data-eak='1' data-eak-deger=\"" + esc(opts.ustKod || "") + "\">Engomu-Abbas Kodu: " + (opts.ustKod ? "<b>" + esc(opts.ustKod) + "</b>" : "<u>ekle</u>") + "</div>"
          : (opts.ustKod ? "<div class='ms-kart-ust'>Engomu-Abbas Kodu: <b>" + esc(opts.ustKod) + "</b></div>" : ""))
      + "<div class='ms-kart-ad'>" + esc(musteri.ad) + "</div>"
      + (konum ? "<div class='ms-kart-konum'>" + ik("pin", "ms-kart-ik") + "<span>" + esc(konum) + "</span></div>" : "") + "</div>"
      + (opts.el ? ik("dokun", "ms-kart-el") : "") + (opts.ok ? ik("sag", "ms-kart-ok") : "")
      + "</div>";
  }

  // Belirtilen id'li konteynerin içine şeridi basar.
  function uygula(konteynerId, musteri, opts){
    var el = document.getElementById(konteynerId);
    if(!el) return;
    el.innerHTML = html(musteri, opts);
  }

  return { html: html, uygula: uygula, kart: kart, kartStilEkle: kartStilEkle };

})();
