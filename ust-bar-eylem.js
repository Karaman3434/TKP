/*
  ust-bar-eylem.js — TKP.28.12.26-12:27.1942
  ==========================================
  Üst barın (.ub-bar) SONUNDAKİ sayfa eylem tuşları: Kaydet (mor) ve Gönder
  (turkuaz) — Menü/Geri/Beklet/Kapat ile aynı ölçüde (Abdullah onayı,
  03.11.2026, mockup v2). Hangi sayfada hangi tuşun çıkacağı AŞAĞIDAKİ
  TEK tablodan (EYLEM_TABLOSU) okunur — sayfaya tuş eklemek/çıkarmak için
  sadece burası değişir.

  EYLEM İKİ ŞEKİLDE TANIMLANIR: (a) hedef — sayfadaki var olan düğmeyi tetikler,
  (b) tikla + aktifMi — sayfanın global bir fonksiyonunu çağırır (hedef düğmesi
  olmayan eylem, örn. Sepet'in Kaydet'i).
  NASIL ÇALIŞIR: Üst bar tuşu işi KENDİ yapmaz; sayfanın zaten var olan
  gerçek düğmesini (hedef) tetikler (hedef.click()). Böylece Kaydet/Gönder
  mantığı (yetki kontrolü, doğrulama, kayıt) hâlâ TEK yerde — sayfanın kendi
  koduda — kalır, burada çoğaltılmaz. Hedef düğme pasifse (disabled) veya
  sayfada yoksa üst bar tuşu da GRİ/pasif görünür (Beklet/Kapat'ın pasif
  rengiyle aynı). gizleHedef:true olan sayfada asıl düğme aynı işi yapan
  tek tuş kalsın diye gizlenir (sadece Sepet'in Gönder ikonu).

  Sıralama: tabloda "kaydet" önce, "gonder" sonra yazılır; Gönder satırın
  en sağ ucunda, Kaydet onun solunda durur.

  YETKİ: Bu dosya hiçbir sayfa/kullanıcı yetkisini DEĞİŞTİRMEZ. Hedef düğme
  sayfanın kendi izin kontrolüyle yoksa (örn. sepetGonder izni yok) üst
  bardaki tuş da hiç görünmez (eylem grubu gizli kalır).

  İZOLE dosya: tamamı try/catch içinde, hata sayfanın geri kalanını bozmaz.
*/
(function(){
  if(window.__tkpUstBarEylemKuruldu) return;
  window.__tkpUstBarEylemKuruldu = true;
  function id(adi){ return function(){ return document.getElementById(adi); }; }

  var EYLEM_TABLOSU = {
    "cart.html": [
      // KAYDET (03.11.2026, Abdullah onayı): işlemi kaydeder, Gönder'e gitmez
      // (cart-render.js kaydetTiklandi("kaydet")). Müşteri seçili ve ürünler
      // hesaplanmış değilse pasif/gri; sayfada HER ZAMAN görünür.
      { tur:"kaydet",
        aktifMi:function(){ var b = document.getElementById("btnMusteriGonder"); return !!b && !b.disabled && (typeof cartKaydetIzniVarMi !== "function" || cartKaydetIzniVarMi()); },
        tikla:function(){ if(typeof kaydetTiklandi === "function") kaydetTiklandi("kaydet"); } },
      // 09.12.2026 (Abdullah onayı — "yeni rota"): Sepet'te bu tuşun adı ÖNİZLEME (göz simgesi) — belge
      // önizlemesini açar (müşteri seçiliyse kaydedip Gönder sayfasına, değilse müşterisiz önizlemeye).
      // Müşterisiz önizleme açıkken adı yeniden GÖNDER olur (işlem türü + WhatsApp / Mail).
      { tur:"gonder", gizleHedef:true, gerekli:true,
        onizleme:function(){ return !(typeof musterisizOnizlemeAcikMi === "function" && musterisizOnizlemeAcikMi()); },
        // 24.12.2026: Önizleme izni yoksa tuş hiç görünmez (Kaydet ayrı izin).
        hedef:function(){ if(typeof cartOnizlemeIzniVarMi === "function" && !cartOnizlemeIzniVarMi()) return null;
          return document.getElementById("btnMusteriGonder") || document.getElementById("btnSepetGonderMusterisiz"); } }
    ],
    // GÖNDER EKRANI (03.11.2026, Abdullah onayı): alttaki Kapat/Gönder tuşları
    // kalktı — üst bar Gönder'i açık Mail/WhatsApp önizlemesinin Gönder'ini
    // tetikler (send-render.js ustGonderTiklandi); önizleme yoksa İletişim'i açar.
    "send.html": [
      // 24.11.2026 — Gönder sayfasında BİM işlem notu eklemek/düzenlemek için daima aktif.
      { tur:"bilgi", aktifMi:function(){ return !!(sonKaydedilenBelge && sonKaydedilenBelge.kayit); },
        tikla:function(){ if(typeof sendSayfasiBimNotAc === "function") sendSayfasiBimNotAc(); } },
      // 10.12.2026 (Abdullah'ın isteği): Kaydet, Bilgi ile Gönder arasında DAİMA görünür (eskiden yalnız mail önizlemesi
      // açıkken). Belge önizlemede zaten arşivde — Kaydet göndermeden işlemi bitirir, Ana Sayfa'ya döner.
      { tur:"kaydet", aktifMi:function(){ return typeof sendIslemiKaydet === "function" && !!(sonKaydedilenBelge && sonKaydedilenBelge.kayit); },
        tikla:function(){ sendIslemiKaydet(); } },
      { tur:"gonder",
        aktifMi:function(){ return typeof ustGonderTiklandi === "function"; },
        tikla:function(){ ustGonderTiklandi(); } }
    ],
    // BELGE ÖNİZLEME (08.11.2026, Abdullah onayı): düzenleme pencerelerinin (Ürünler/
    // Adet/Fiyat, Yetkili, Adres, Not, Stok Bekliyor) alttaki Kapat/Kaydet tuşları
    // kalktı — Kaydet burada: o an AÇIK olan pencerenin Kaydet'ini tetikler;
    // hiçbir pencere açık değilse tuş hiç görünmez. Kapat = üst bardaki ✕
    // (açık pencere varsa önce onu kapatır — bkz. belge-render.js).
    "belge-onizleme.html": [
      { tur:"kaydet", gerekli:true,
        hedef:function(){
          // ÖDEME GÜNÜ penceresinde fatura açıklaması yazılıyorsa Kaydet onu kaydeder (10.11.2026).
          if(typeof OdemeVadeUI !== "undefined"){ var fb = OdemeVadeUI.fnKaydetHedef(); if(fb) return fb; }
          var ids = ["duzenleOverlay","yetkiliSecOverlay","adresDuzenleOverlay","notDuzenleOverlay","beklemedeNotOverlay"];
          var btnIds = {duzenleOverlay:"btnDuzenleKaydet", yetkiliSecOverlay:"btnYetkiliSecKaydet", adresDuzenleOverlay:"btnAdresDuzenleKaydet", notDuzenleOverlay:"btnNotDuzenleKaydet", beklemedeNotOverlay:"btnBeklemedeNotKaydet"};
          for(var i=0;i<ids.length;i++){
            var o = document.getElementById(ids[i]);
            if(o && !o.hidden) return document.getElementById(btnIds[ids[i]]);
          }
          return null;
        } }
    ],
    // CARİ KART (09.11.2026, Abdullah isteği): Ekle/Düzenle formunun (Cari Bilgileri
    // Düzenle, Yeni Yetkili Kişi vb.) alttaki Kapat/Kaydet tuşları kalktı —
    // Kaydet burada: form AÇIKSA formun gizli Kaydet düğmesini tetikler, kapalıyken
    // tuş hiç görünmez. Kapat = üstteki ✕ (cari-kart-render.js açık formu kapatır).
    // 01.12.2026 (Abdullah onayı): düzenleme artık BİM tuşundan açılan sekmeli Cari panelinde (cari-panel.js);
    // Kaydet o panelin gizli kaydet düğmesini tetikler (panel kapalıyken ya da yalnız görüntüleme sekmesindeyken pasif).
    "customer-cari-kart.html": [
      { tur:"kaydet", gerekli:true,
        hedef:function(){ return (typeof CariPanel !== "undefined") ? CariPanel.kaydetDugmesi() : null; } }
    ],
    // MÜŞTERİ BUL: (02.12.2026) hızlı pencerede artık düzenleme yok — Cari Kart kutusu Cari Kart sayfasına gider; Kaydet tuşu yok.
    // FATURA AÇIKLAMASI (10.11.2026, Abdullah isteği): bir faturaya dokunulup açıklama yazılırken Kaydet burada;
    // form kapalıyken tuş hiç görünmez. Kapat = üstteki ✕ (önce formu kapatır — odeme-vade-ui.js).
    "vade-takip.html":      [ { tur:"kaydet", gerekli:true, hedef:function(){ return (typeof OdemeVadeUI !== "undefined") ? OdemeVadeUI.fnKaydetHedef() : null; } } ],
    "customer-detail.html": [ { tur:"kaydet", gerekli:true, hedef:function(){ return (typeof OdemeVadeUI !== "undefined") ? OdemeVadeUI.fnKaydetHedef() : null; } } ],
    "customer-add.html":    [ { tur:"kaydet", hedef:id("btnYeniMusteriKaydet") } ],
    "ziyaret.html":         [ { tur:"kaydet", hedef:id("btnZiyKaydet") } ],
    "km.html":              [ { tur:"kaydet", hedef:id("btnKmKaydet") } ],
    // 28.12.2026 (Abdullah: "tuşlar çok yer kaplıyor … hepsini Kaydet'in yanına koyacağımız BİM tuşuna aktaralım"):
    // BİM → Excel'e Aktar · Gönder · Merkeze Gönder menüsü (km-kayitlar-render.js kmIslemMenusu). Kaydet: tablodaki gizli tuş;
    // merkeze gönderilmiş (kilitli) ayda pasif → üst barda görünmez.
    "km-kayitlar.html":     [ { tur:"bilgi", aktifMi:function(){ return typeof kmIslemMenusu === "function"; }, tikla:function(){ kmIslemMenusu(); } },
                              { tur:"kaydet", hedef:id("btnKmTabloKaydet") } ],
    "yillik-km-odeme.html": [ { tur:"kaydet", hedef:id("btnKoKaydet") } ]
  };

  var AYAR = {
    bilgi: { etiket:"İşlemi Sil", ikon:"İ" },
    kaydet: { etiket:"Kaydet", ikon:"<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M5 3h11l4 4v14H5z'/><path d='M8 3v6h8V3'/><rect x='8' y='14' width='8' height='7'/></svg>" },
    gonder: { etiket:"Gönder", ikon:"<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M22 2 11 13'/><path d='M22 2 15 22l-4-9-9-4z'/></svg>" },
    onizleme: { etiket:"Önizleme", ikon:"<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z'/><circle cx='12' cy='12' r='3'/></svg>" }
  };
  // Gönder tuşunu Önizleme ↔ Gönder arasında çevirir (yalnız durum değişince dokunur).
  function onizlemeUygula(b, onizlemeMi){
    if(b.classList.contains("ub-btn--onizleme") === onizlemeMi) return;
    var a = AYAR[onizlemeMi ? "onizleme" : "gonder"];
    b.classList.toggle("ub-btn--onizleme", onizlemeMi);
    b.innerHTML = a.ikon; b.title = a.etiket; b.setAttribute("aria-label", a.etiket);
  }

  function dosyaAdi(){
    var p = window.location.pathname.split("/").pop();
    return p || "index.html";
  }

  function kur(){
    if(dosyaAdi() === "home.html") return; // Ana Sayfa'da yalnızca onaylı dört tuş + logo kalır.
    var bar = document.querySelector(".ub-bar");
    if(!bar || bar.querySelector(".ub-eylem")) return;

    // Her sayfada yedi konum sabit görünür. Sayfada gerçek bir işlem hedefi
    // yoksa ilgili tuş gri/pasif kalır; mevcut sayfa işlevleri korunur.
    var liste = (EYLEM_TABLOSU[dosyaAdi()] || []).slice();
    ["bilgi","kaydet","gonder"].forEach(function(tur){
      if(bar.querySelector(".ub-btn--" + tur)) return; // Örn. Sepet'teki mevcut BİM tuşu.
      if(!liste.some(function(e){ return e.tur === tur; })){
        liste.push({tur:tur, hedef:function(){ return null; }});
      }
    });
    var eylemSirasi = {bilgi:1, kaydet:2, gonder:3};
    liste.sort(function(a,b){ return (eylemSirasi[a.tur] || 99) - (eylemSirasi[b.tur] || 99); });

    var kutu = document.createElement("div");
    kutu.className = "ub-eylem";
    kutu.hidden = true;
    var butonlar = liste.map(function(e){
      var a = AYAR[e.tur];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ub-btn ub-btn--" + e.tur;
      b.setAttribute("aria-label", a.etiket);
      b.title = a.etiket;
      b.innerHTML = a.ikon;
      b.disabled = true;
      b.onclick = function(){
        try{
          if(e.tikla){ if(e.aktifMi()) e.tikla(); return; }
          var h = e.hedef(); if(h && !h.disabled) h.click();
        }catch(x){}
      };
      kutu.appendChild(b);
      return b;
    });
    bar.appendChild(kutu);

    function esitle(){
      try{
        var herhangiGorunur = false;
        liste.forEach(function(e, i){
          if(e.tikla){   // hedef düğmesi olmayan, kendi koşuluyla çalışan eylem
            butonlar[i].disabled = !e.aktifMi();
            herhangiGorunur = true;
            return;
          }
          if(e.onizleme) onizlemeUygula(butonlar[i], !!e.onizleme());
          var h = e.hedef();
          var var_ = !!h;
          if(var_ && e.gizleHedef) h.style.setProperty("display", "none", "important");
          butonlar[i].disabled = !(var_ && !h.disabled);
          butonlar[i].hidden = false; // Yedi tuş tüm sayfalarda daima görünür.
          herhangiGorunur = true;
        });
        kutu.hidden = !herhangiGorunur;
      }catch(x){}
    }
    esitle();
    setInterval(esitle, 400);
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", kur);
  } else {
    kur();
  }
})();
