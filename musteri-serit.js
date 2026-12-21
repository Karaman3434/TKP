/*
  musteri-serit.js — TKP.21.12.26-10:32.1868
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
    return kart(musteri, {ok: true, tikla: !!opts.islemTablosu, ustKod: opts.ustKod, koduGizle: !!opts.koduGizle});
  }

  // ================================================================ YENİ MÜŞTERİ ŞERİDİ KARTI (02.12.2026, Abdullah'ın fotoğraflı tasarımı)
  // TEK KAYNAK: lacivert yuvarlak kart — [kırmızı cari kodu] | müşteri adı + konum (pin + "İLÇE - İL").
  // Müşteri İşlemleri, Cari Kart, BİM pencereleri, İşlem sayfaları (Son İşlemler / Belge / Gönder), Sepet bunu kullanır.
  // opts: koduGizle (Mail/PNG), ok (› — program şeritlerinde HER ZAMAN var; 06.12.2026 tek tasarım, el ikonu kaldırıldı; koduGizle'de yalnız ok:true ise), tikla (kart dokunulabilir: data-ms-tikla), png (html2canvas için satır içi stil gerekmez)
  // TEK ÖLÇÜ (11.12.2026, Abdullah isteği): müşteri cari ismi paneli ve içindeki tüm yazılar %20 büyütüldü (isim 15.5→20.15px (Abdullah: "mail tablosu dahil 20,15px"),
  // konum 11.5→13.8px, cari kodu 12.5→15px, iç boşluk 5→6px). Tüm sayfalarda ve mail/WhatsApp görselinde AYNI ölçü —
  // sayfaya özel büyük/küçük ölçü kuralı tanımlanmaz. Uzun isim kesilmez, en çok 2 satıra iner.
  function kartStilEkle(){
    if(typeof document === "undefined" || document.getElementById("msKartStil")) return;
    var st = document.createElement("style");
    st.id = "msKartStil";
    st.textContent =
      ".ms-kart{display:flex;align-items:center;gap:9px;box-sizing:border-box;background:#073B70;border:1px solid #052a52;border-radius:14px;padding:5.4px 10px 5.4px 8px;color:#fff;font-family:inherit}"
    + ".ms-kart--tikla{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}"
    + ".ms-kart--tikla:active{opacity:.88}"
    + ".ms-kart-kod{flex:none;background:#c8202a;border:1px solid #9d1820;border-radius:999px;padding:1.8px 10px;font-weight:800;font-size:15px;line-height:1.035;letter-spacing:.2px;color:#fff}"
    + ".ms-kart-ay{flex:none;width:1px;align-self:stretch;background:rgba(255,255,255,.55)}"
    + ".ms-kart-m{flex:1 1 auto;min-width:0}"
    + ".ms-kart-ust{font-size:12.6px;font-weight:700;letter-spacing:.2px;line-height:.99;margin-bottom:1.8px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-ust b{font-weight:800;letter-spacing:.5px}"
    // 03.12.2026 (Abdullah onayı — mockup 15): Engomo-Abas Kodu. Program şeritlerinde M-kodunun altında küçük "E.A.K <kod>";
    // Mail PNG'sinde (koduGizle) M-kodu yerine, isim başında kırmızı "ENGOMO-ABAS KODU" kutusu.
    + ".ms-kart-sol{flex:none;display:flex;flex-direction:column;align-items:center;gap:1.8px}"
    + ".ms-kart-eak{background:#c8202a;border:1px solid #9d1820;border-radius:999px;padding:0 7px;font-weight:800;font-size:10.2px;line-height:1.17;letter-spacing:.4px;color:#fff;white-space:nowrap}"
    // Mail PNG kutusu (Seçenek A, 03.12.2026): 3 satır — ENGOMO-ABAS / MÜŞTERİ KODU / kod (kod fontu isim fontundan %20 küçük); kutu panelin
    // en başında, dikey çizgiden 7px sonra isim + ilçe/il sola dayalı (06.12.2026). Kod yoksa (ms-kart--eakvar yok) eski ortalı düzen aynen kalır.
    // 21.12.2026 (Abdullah: "sayıların altındaki boşluk standart değil"): iki satır, üst = alt boşluk 5px, satır yüksekliği yazının nefesine yeter.
    + ".ms-kart-kod--eak{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:5px 9px;border-radius:10px;text-align:center;line-height:1.15;font-size:inherit}"
    + ".ms-kart-kod--eak i{display:block;font-style:normal;font-size:9px;font-weight:800;letter-spacing:.2px;line-height:1.15;white-space:nowrap}"
    // Mail görselinde müşteri adı ASLA kesilmez: kod kutusu yer kapladığı için uzun ad 3 satıra inebilir.
    + ".ms-kart.ms-kart--eakvar .ms-kart-ad{max-height:none;overflow:visible}"
    + ".ms-kart-kod--eak b{display:block;font-size:15px;font-weight:800;letter-spacing:.4px;line-height:1.15;margin:0;white-space:nowrap}"
    + ".ms-kart.ms-kart--eakvar,.mail-giden-yeni-form-tasarim .ms-kart.ms-kart--eakvar{justify-content:flex-start}"
    + ".ms-kart.ms-kart--eakvar .ms-kart-m,.mail-giden-yeni-form-tasarim .ms-kart.ms-kart--eakvar .ms-kart-m{flex:1 1 auto;min-width:0;max-width:none;text-align:left}"
    // 06.12.2026 (Abdullah onayı — taslak): Mail PNG'de isim + ilçe/il sola. 08.12.2026 (Abdullah isteği): dikey çizgiye 7px (flex gap 8px − 1px).
    + ".ms-kart.ms-kart--eakvar .ms-kart-ad,.mail-giden-yeni-form-tasarim .ms-kart.ms-kart--eakvar .ms-kart-ad{text-align:left}"
    + ".ms-kart.ms-kart--eakvar .ms-kart-konum,.mail-giden-yeni-form-tasarim .ms-kart.ms-kart--eakvar .ms-kart-konum{justify-content:flex-start}"
    + ".ms-kart-ad{font-size:20.15px;font-weight:800;line-height:1.035;white-space:normal;overflow-wrap:break-word;overflow:hidden;max-height:2.07em}"
    + ".ms-kart-konum{display:flex;align-items:center;gap:4px;margin-top:.9px;font-size:13.8px;font-weight:800;line-height:1.08;white-space:nowrap;overflow:hidden}"
    + ".ms-kart-konum span{overflow:hidden;text-overflow:ellipsis}"
    + ".ms-kart-ik{flex:none;display:block;width:15.6px;height:15.6px;color:#ff3b46}"
    + ".ms-kart-ok{flex:none;display:block;width:21.6px;height:21.6px;margin-left:-2px}";
    document.head.appendChild(st);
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
      var kod = String(g.engomuKod || ""), pil = k.querySelector(".ms-kart-eak"), sol = k.querySelector(".ms-kart-sol"), mp = k.querySelector(".ms-kart-kod");
      if(kod){
        if(pil){ pil.textContent = "E.A.K " + kod; return; }
        if(!mp) return;
        sol = document.createElement("span"); sol.className = "ms-kart-sol";
        mp.parentNode.insertBefore(sol, mp); sol.appendChild(mp);
        pil = document.createElement("span"); pil.className = "ms-kart-eak"; pil.textContent = "E.A.K " + kod; sol.appendChild(pil);
      } else if(pil && sol){
        sol.parentNode.insertBefore(mp, sol); sol.remove();
      }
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
    var konum = (typeof CustomerData !== "undefined" && CustomerData.konumMetni)
      ? CustomerData.konumMetni(musteri)
      : [musteri.sehir, musteri.il].filter(Boolean).join(" / ");
    konum = String(konum || "").replace(/\s*\/\s*/g, " - ").toLocaleUpperCase("tr-TR");   // fotoğraftaki biçim: "İLÇE - İL"
    // 12.12.2026: konum her yerde şeritte görünür (Sepet tasarımı ortak; eski konumGizle kaldırıldı).
    // ustKod verilmişse (metin, boş da olabilir) AÇIK değerdir (Gönder önizlemesi / Mail PNG); verilmemişse müşteri kaydındaki engomuKod
    // yalnız program içi şeritlerde (koduGizle değilken) gösterilir — Mail/WhatsApp görseline kendiliğinden girmez.
    var acikKod = (opts.ustKod !== undefined && opts.ustKod !== null);
    var eakKod = acikKod ? String(opts.ustKod) : (opts.koduGizle ? "" : String(taze(musteri).engomuKod || ""));
    var kod = "";
    if(opts.koduGizle){
      // 21.12.2026 (Abdullah): etiket kısaltmasız "ENGOMO ABAS KOD"; üst/alt boşluk eşit (simetrik).
      if(eakKod) kod = "<span class='ms-kart-kod ms-kart-kod--eak'><i>ENGOMO ABAS KOD</i><b>" + esc(eakKod) + "</b></span><span class='ms-kart-ay'></span>";
    } else if(musteri.id){
      var pil = "<span class='ms-kart-kod'>" + esc(musteri.id) + "</span>";
      kod = (eakKod ? "<span class='ms-kart-sol'>" + pil + "<span class='ms-kart-eak'>E.A.K " + esc(eakKod) + "</span></span>" : pil) + "<span class='ms-kart-ay'></span>";
    }
    var programMi = !acikKod && !opts.koduGizle && !!musteri.id;
    if(programMi) eakIzle();
    return "<div class='ms-kart" + (opts.tikla ? " ms-kart--tikla" : "") + (opts.koduGizle && eakKod ? " ms-kart--eakvar" : "") + "'" + (opts.tikla ? " role='button' tabindex='0' data-ms-tikla='1'" : "") + (programMi ? " data-ms-id=\"" + esc(musteri.id) + "\"" : "") + ">"
      + kod
      + "<div class='ms-kart-m'>"
      + "<div class='ms-kart-ad'>" + esc(musteri.ad) + "</div>"
      + (konum ? "<div class='ms-kart-konum'>" + ik("pin", "ms-kart-ik") + "<span>" + esc(konum) + "</span></div>" : "") + "</div>"
      + ((opts.koduGizle ? opts.ok : true) ? ik("sag", "ms-kart-ok") : "")
      + "</div>";
  }

  // Belirtilen id'li konteynerin içine şeridi basar.
  function uygula(konteynerId, musteri, opts){
    var el = document.getElementById(konteynerId);
    if(!el) return;
    el.innerHTML = html(musteri, opts);
  }

  return { html: html, uygula: uygula, kart: kart, kartStilEkle: kartStilEkle, eakTazele: eakTazele };

})();
