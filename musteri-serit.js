/*
  musteri-serit.js — TKP.02.01.27-09:00.2012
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
    // 12.12.2026 (Abdullah: "SEPET TASARIMI HER YERDE ORTAK KULLANILACAK ÖLÇÜ VE TASARIM"): tüm sayfalar ve Mail/WhatsApp
    // görseli Sepet'teki şeridin AYNISI — kırmızı cari kodu (+ varsa E.A.K), isim, pin + İLÇE - İL, sağda ›.
    // koduGizle / konumGizle artık yok sayılır; ustKod (Gönder/Mail E.A.K) Sepet gibi M-kodunun altında (eski çağrılar bozulmasın diye parametreler kabul ediliyor).
    // 21.12.2026 (Abdullah: "M ile başlayan kod sadece program içinde kullanılır, mail/WhatsApp'ta olamaz"): koduGizle
    // (yalnız Mail/WhatsApp görseli ve Mail önizlemesi geçer) yeniden dikkate alınır → M-kodu basılmaz; Mail'de varsa
    // yalnız "ENGOMO ABAS KOD" kutusu. Program içi şeritler (koduGizle yok) DEĞİŞMEDİ.
    return kart(musteri, {ok: true, tikla: !!opts.islemTablosu, ustKod: opts.ustKod, koduGizle: !!opts.koduGizle, konumGizle: opts.konumGizle});
  }

  // ================================================================ YENİ MÜŞTERİ ŞERİDİ KARTI (02.12.2026, Abdullah'ın fotoğraflı tasarımı)
  // TEK KAYNAK: lacivert yuvarlak kart — [kırmızı cari kodu] | müşteri adı + konum (pin + "İLÇE - İL").
  // Müşteri İşlemleri, Cari Kart, BİM pencereleri, İşlem sayfaları (Son İşlemler / Belge / Gönder), Sepet bunu kullanır.
  // opts: koduGizle (Mail/PNG), ok (› — program şeritlerinde HER ZAMAN var; 06.12.2026 tek tasarım, el ikonu kaldırıldı; koduGizle'de yalnız ok:true ise), tikla (kart dokunulabilir: data-ms-tikla), png (html2canvas için satır içi stil gerekmez)
  // TEK ÖLÇÜ (11.12.2026, Abdullah isteği): müşteri cari ismi paneli ve içindeki tüm yazılar %20 büyütüldü (isim 15.5→20.15px (Abdullah: "mail tablosu dahil 20,15px"),
  // konum 11.5→13.8px, cari kodu 12.5→15px, iç boşluk 5→6px). Tüm sayfalarda ve mail/WhatsApp görselinde AYNI ölçü —
  // sayfaya özel büyük/küçük ölçü kuralı tanımlanmaz. Uzun isim kesilmez, en çok 2 satıra iner.
  // 28.12.2026 (Abdullah onayı — "B2 + paylaştığım görsel" harmanı, son hâl): BEYAZ kart, mavi çerçeve; solda eğik lacivert şerit + bina ikonu;
  // en üstte TEK SATIR düz metin kodlar: "Program kodu M-xxxx" (KIRMIZI) | kısa dikey çizgi | "Engomo Abas kodu nnnn" (MAVİ);
  // altında isim (tam genişlik); › oku yalnız isim bloğunun yanında (kod satırı okun üstüne uzanır).
  // 28.12.2026 (Abdullah — "B"): isim altındaki çizgi ve İLÇE - İL satırı kalktı (konum adres panelinde). İLÇE - İL yalnız çağıran
  // 28.12.2026 (Abdullah: "Fatura adresi olmayanlarda da ilçe il kaldır"): İLÇE - İL kartta HİÇBİR durumda basılmaz.
  // Mail/WhatsApp görseli (koduGizle): Program kodu (M-) ASLA yok, ok yok; yalnız "Engomo Abas kodu" satırı (kod varsa).
  function kartStilEkle(){
    if(typeof document === "undefined" || document.getElementById("msKartStil")) return;
    var st = document.createElement("style");
    st.id = "msKartStil";
    st.textContent =
      ".ms-kart{position:relative;display:flex;align-items:stretch;box-sizing:border-box;background:linear-gradient(180deg,#ffffff,#eef2f8);border:2px solid #1b5fd1;border-radius:16px;overflow:hidden;box-shadow:0 3px 8px rgba(11,40,90,.15);color:#0b2545;font-family:inherit;text-align:left}"
    + ".ms-kart--tikla{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".ms-kart--tikla:active{opacity:.88}"
    // 28.12.2026 (Abdullah — "B"): eğik şerit + bina logosu kalktı; başta kırmızı konum logosu + kısa dikey mavi çizgi.
    + ".ms-kart-lp{flex:none;display:flex;align-items:center;gap:5px;padding:0 6px 0 7px}"
    + ".ms-kart-lp .ms-kart-pin{display:block;width:21px;height:21px;color:#e0262d}"
    + ".ms-kart-lp .ms-kart-pin svg{display:block;width:100%;height:100%}"
    + ".ms-kart-lp i{display:block;width:2px;height:26px;border-radius:1px;background:#1b5fd1;opacity:.55}"
    + ".ms-kart-ic{flex:1 1 auto;min-width:0;padding:6px 6px 7px 0}"
    + ".ms-kart-kodlar{display:flex;align-items:center;flex-wrap:wrap;gap:0 4px;white-space:nowrap;font-size:10px;font-weight:800;line-height:1.3;letter-spacing:-.1px;margin-bottom:1px}"
    + ".ms-kart-kodlar b{font-size:12px;font-weight:900;letter-spacing:0}"
    + ".ms-kart-pk{color:#d0202a}"
    + ".ms-kart-ea{color:#1b5fd1}"
    + ".ms-kart-ay{flex:none;display:block;width:1.5px;height:11px;margin:0 1px;background:#8a97a8}"
    // 02.01.2027: kod ikonlarının temel boyutu — islem-gorunum.css'in lacivert kart kuralları Ana Sayfa'da (Müşteri İşlemleri
    // penceresi) uygulanmadığı için ikonlar tüm genişliğe yayılıyordu. Diğer sayfalarda islem-gorunum.css bunu ezer.
    + ".ms-kart-kik{flex:none;display:inline-block;width:13px;height:13px;margin-right:3px;vertical-align:-2px}"
    + ".ms-kart-kik svg{display:block;width:100%;height:100%}"
    + ".ms-kart-sat{display:flex;align-items:center;gap:4px}"
    + ".ms-kart-m{flex:1 1 auto;min-width:0}"
    + ".ms-kart-ad{font-size:20.15px;font-weight:900;line-height:1.1;color:#0b2545;margin-top:1px;white-space:normal;overflow-wrap:break-word}"
    + ".ms-kart-konum{display:flex;align-items:center;gap:4px;margin-top:2px;font-size:13.8px;font-weight:800;line-height:1.08;color:#0b2545;white-space:nowrap;overflow:hidden}"
    + ".ms-kart-konum span{overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-ik{flex:none;display:block;width:15px;height:15px;color:#e0262d}"
    + ".ms-kart-ik svg,.ms-kart-ok svg{display:block;width:100%;height:100%}"
    + ".ms-kart-ok{flex:none;display:block;width:20px;height:20px;color:#1b5fd1}";
    document.head.appendChild(st);
  }
  var IKON_EKRAN = "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><rect x='2.5' y='3.5' width='19' height='13' rx='2'/><path d='M8 21h8M12 16.5V21'/></svg>";
  var IKON_VERI = "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><ellipse cx='12' cy='5.5' rx='8' ry='3'/><path d='M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'/><path d='M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'/></svg>";
  function kodlarHtml(programKod, eakKod){
    var p = [];
    // 30.12.2026 (Abdullah'ın paylaştığı görsel): beyaz üst bantta ikonlu kodlar — kırmızı ekran ikonu + "Program Kodu:"
    // (kod kırmızı) | lacivert veri ikonu + "Engomo Abas Kodu:" (kod lacivert). Mail/WhatsApp'ta Program Kodu yine YOK.
    if(programKod) p.push("<span class='ms-kart-pk'><span class='ms-kart-kik' aria-hidden='true'>" + IKON_EKRAN + "</span>Program Kodu: <b>" + esc(programKod) + "</b></span>");
    if(eakKod) p.push("<span class='ms-kart-ea'><span class='ms-kart-kik' aria-hidden='true'>" + IKON_VERI + "</span>Engomo Abas Kodu: <b>" + esc(eakKod) + "</b></span>");
    return p.length ? "<div class='ms-kart-kodlar'>" + p.join("<i class='ms-kart-ay' aria-hidden='true'></i>") + "</div>" : "";
  }
  // ENGOMO-ABAS KODU — program şeritlerinde (03.12.2026, Abdullah isteği: "her yerde"): işlem kaydından/anlık görüntüden gelen müşteri
  // nesnesinde kod olmayabilir (ör. Belge/İşlem Önizleme). Bu yüzden kod HER ZAMAN müşterinin güncel kaydından okunur; müşteri listesi şerit
  // çizildikten SONRA yüklenirse ya da kod sonradan değişirse, sayfadaki şeritler yerinde tazelenir (eakTazele).
  function taze(m){
    try{
      if(m && m.id && typeof CustomerData !== "undefined" && CustomerData.musteriIdIleBul){
        var g = CustomerData.musteriIdIleBul(m.id);
        if(g) return g;
      }
    }catch(e){}
    return m || {};
  }
  var eakIzlendi = false, eakZamanlayici = null;
  function eakTazele(tumu){
    if(typeof document === "undefined") return;
    document.querySelectorAll(".ms-kart[data-ms-id]").forEach(function(k){
      if(!tumu && k.getAttribute("data-eak-ok")) return;
      var g = null;
      try{ g = (typeof CustomerData !== "undefined" && CustomerData.musteriIdIleBul) ? CustomerData.musteriIdIleBul(k.getAttribute("data-ms-id")) : null; }catch(e){}
      if(!g) return;                                   // liste henüz yok → sonra yeniden denenir
      k.setAttribute("data-eak-ok", "1");
      var eski = k.querySelector(".ms-kart-kodlar"), ic = k.querySelector(".ms-kart-ic");
      if(!ic) return;
      var yeni = kodlarHtml(k.getAttribute("data-ms-id"), String(g.engomuKod || ""));
      if(eski && eski.outerHTML === yeni) return;
      var gecici = document.createElement("div"); gecici.innerHTML = yeni;
      if(eski) eski.remove();
      if(gecici.firstChild) ic.insertBefore(gecici.firstChild, ic.firstChild);
    });
  }
  function eakIzle(){
    if(eakIzlendi || typeof document === "undefined") return;
    eakIzlendi = true;
    try{ if(typeof CustomerData !== "undefined" && CustomerData.listeDegistiginde) CustomerData.listeDegistiginde(function(){ eakTazele(true); }); }catch(e){}
    try{
      new MutationObserver(function(){
        if(eakZamanlayici) return;
        eakZamanlayici = setTimeout(function(){ eakZamanlayici = null; eakTazele(false); }, 60);
      }).observe(document.documentElement, {childList: true, subtree: true});
    }catch(e){}
  }
  function kart(musteri, opts){
    if(!musteri) return "";
    opts = opts || {};
    kartStilEkle();
    function ik(ad, sinif){ return (typeof IkonSvg !== "undefined") ? "<span class='" + sinif + "' aria-hidden='true'>" + IkonSvg.svg(ad) + "</span>" : ""; }
    // ustKod verilmişse (metin, boş da olabilir) AÇIK değerdir (Gönder önizlemesi / Mail PNG); verilmemişse müşteri kaydındaki engomuKod
    // yalnız program içi şeritlerde (koduGizle değilken) gösterilir — Mail/WhatsApp görseline kendiliğinden girmez.
    var acikKod = (opts.ustKod !== undefined && opts.ustKod !== null);
    var eakKod = acikKod ? String(opts.ustKod) : (opts.koduGizle ? "" : String(taze(musteri).engomuKod || ""));
    // M- kodu yalnız program içinde; Mail/WhatsApp görselinde (koduGizle) asla basılmaz.
    var programKod = opts.koduGizle ? "" : String(musteri.id || "");
    var programMi = !acikKod && !opts.koduGizle && !!musteri.id;
    if(programMi) eakIzle();
    var okVar = !opts.koduGizle;   // 28.12.2026: Mail/WhatsApp görselinde › oku yok (onaylı tasarım)
    return "<div class='ms-kart" + (opts.tikla ? " ms-kart--tikla" : "") + "'" + (opts.tikla ? " role='button' tabindex='0' data-ms-tikla='1'" : "") + (programMi ? " data-ms-id=\"" + esc(musteri.id) + "\"" : "") + ">"
      + "<span class='ms-kart-lp' aria-hidden='true'>" + ik("pin", "ms-kart-pin") + "<i></i></span>"
      + "<div class='ms-kart-ic'>"
      + kodlarHtml(programKod, eakKod)
      + "<div class='ms-kart-sat'><div class='ms-kart-m'>"
      + "<div class='ms-kart-ad'>" + esc(musteri.ad) + "</div>"
      + "</div>" + (okVar ? ik("sag", "ms-kart-ok") : "") + "</div>"
      + "</div></div>";
  }

  // Belirtilen id'li konteynerin içine şeridi basar.
  function uygula(konteynerId, musteri, opts){
    var el = document.getElementById(konteynerId);
    if(!el) return;
    el.innerHTML = html(musteri, opts);
  }

  return { html: html, uygula: uygula, kart: kart, kartStilEkle: kartStilEkle, eakTazele: eakTazele };

})();
