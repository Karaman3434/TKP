/*
  acik-belge-kontrol.js — TKP.12.12.26-20:14.1850 (YENİ DOSYA, 27.10.2026)
  (önceki: TKP.12.12.26-20:14.1850) — 30.11.2026: ortak sayısal hücre CSS'i de yüklenir
  ============================================================
  ROTA DEĞİŞİKLİĞİ (Abdullah onayı): "İşlem Yap" → tip seç akışı artık
  Cari Kart'a UĞRAMADAN direkt cart.html'e (Ürün Bul/Sepet) gidiyor. Bu
  akış üç BAĞIMSIZ yerde aynı şekilde kodlanmıştı:
    - menu-cekmece.js   (Ana Sayfa > açılır menü > mini arama)
    - customer-render.js (Müşteriler listesi sayfası)
    - belge-render.js   (Belge içi hızlı pencere)
  "SİPARİŞ" seçilince o müşteride kapanmamış bir teklif/proforma/numune
  var mı kontrolü (eskiden SADECE cari-kart-render.js'te, "İşleme Devam
  Et"e basılınca çalışıyordu) artık tipin seçildiği AN'da, cari karta hiç
  gidilmeden burada çalışıyor — TEK yerden, üç giriş noktası için.

  cari-kart-render.js'teki ORİJİNAL kontrol (tipSeciminiDogrula) BİLEREK
  SİLİNMEDİ — customer-detail.html'in eski "Ürün Bul" kutucuğu hâlâ Cari
  Kart'ın kendi tam tip ızgarasını kullanıyor, o akış bu değişiklikten
  HİÇ etkilenmiyor.

  Uyarı ekranı + belge önizleme HTML/CSS'i customer-cari-kart.html'deki
  (Feature 11, 27.10.2026) tasarımla BİREBİR aynı — kopya değil, burada
  JS ile üretiliyor, böylece 40+ sayfanın HER birine statik HTML/CSS
  eklemek gerekmiyor. Gereken CSS (detail-style.css/cari-kart-style.css/
  belge-style.css) ve hareket-tablo.js, menu-cekmece.js'teki product-data.js
  /customer-data.js ile AYNI "lazy-load" deseniyle SADECE gerçekten açık
  bir belge bulunduğunda yükleniyor — sipariş dışı işlemlerde veya açık
  belgesi olmayan müşterilerde hiç indirilmiyor.

  DIŞA AÇILAN TEK FONKSİYON: AcikBelgeKontrol.tipSeciminiBaslat(musteri, tip)
  — musteri: {ad, ...}; tip: "numune"/"teklif"/"proforma"/"siparis".
  Açık belge yoksa (veya tip siparis değilse) direkt cart.html'e gider;
  varsa uyarıyı gösterir, "Bu belgeyi kullan" / "Hayır, bambaşka bir
  sipariş oluşturuyorum" sonucuna göre devam eder.
*/
var AcikBelgeKontrol = (function(){

  var kaynaklarHazir = false;
  var kaynaklarYukleniyor = false;
  var bekleyenler = [];

  function cssEkle(href, testSelector){
    if(testSelector && document.querySelector(testSelector)) return;
    var dosyaAdi = href.split("?")[0];
    if(document.querySelector("link[href^='" + dosyaAdi + "']")) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    document.head.appendChild(l);
  }

  function kaynaklariYukle(hazirOlunca){
    if(kaynaklarHazir){ hazirOlunca(); return; }
    bekleyenler.push(hazirOlunca);
    if(kaynaklarYukleniyor) return;
    kaynaklarYukleniyor = true;
    cssEkle("detail-style.css?v=TKP.10.12.26-00:21.1804", ".tip-secim-overlay");
    cssEkle("cari-kart-style.css?v=TKP.11.12.26-14:24.1827", ".ck-sil-uyari-notu");
    cssEkle("belge-style.css?v=TKP.12.12.26-20:36.1851", ".belge-urun-tablo");
    cssEkle("belge-urun-kart.css?v=TKP.12.12.26-19:57.1849");
    cssEkle("belge-sayisal-hucre-ortak.css?v=TKP.03.12.26-00:30.1679");
    if(typeof HareketTablo !== "undefined"){
      kaynaklarHazir = true;
      kaynaklarYukleniyor = false;
      bekleyenler.forEach(function(fn){ fn(); });
      bekleyenler = [];
      return;
    }
    var s = document.createElement("script");
    s.src = "hareket-tablo.js?v=TKP.12.12.26-20:14.1850";
    s.onload = function(){
      kaynaklarHazir = true;
      kaynaklarYukleniyor = false;
      bekleyenler.forEach(function(fn){ fn(); });
      bekleyenler = [];
    };
    s.onerror = function(){
      kaynaklarYukleniyor = false;
      bekleyenler = [];
      if(typeof hataGoster === "function") hataGoster("Belge önizleme bileşeni yüklenemedi.");
    };
    document.body.appendChild(s);
  }

  function fmt(n){ return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2}); }
  // 08.11.2026: kısaltmalar tek kaynaktan (tip-etiketleri.js). Tablo etiketi kısa; cümle içinde tam ad.
  var TIP_ETIKET_B_ABK = TipEtiket.kisa;

  // cari-kart-render.js'teki belgeSatirDegerHesaplaCK/belgeHesaplaAdaptoruCK
  // ile BİREBİR aynı mantık — kodun kendisi (küçük hesap fonksiyonları)
  // kasıtlı olarak buraya da kopyalandı, bu dosyalar arası bağımlılık
  // riskini önleme kuralıyla AYNI (bkz. cari-kart-render.js üstündeki not).
  function belgeSatirDegerHesaplaABK(item, adet, kaydinKuru){
    var netBirimFiyat = item.iskBirim!==undefined ? item.iskBirim : (item.listeFiyat||0);
    var toplamEuro = netBirimFiyat * (adet||0);
    var mk = netBirimFiyat - (item.dipFiyat||0);
    var ozelFiyatMi = (item.iskonto||0) > 60;
    var satirPrim = ozelFiyatMi ? 0 : mk*(adet||0)*0.22;
    var satirPrimTl = Math.round(satirPrim * kaydinKuru);
    return { toplamEuro: toplamEuro, iskontoluFiyat: netBirimFiyat, prim: satirPrim, primTl: satirPrimTl, mudurPrimTL: satirPrimTl };
  }
  function belgeHesaplaAdaptoruABK(adetAlani, kaydinKuru){
    return function(item){ return belgeSatirDegerHesaplaABK(item, item[adetAlani], kaydinKuru); };
  }

  function overlayOlustur(){
    var mevcut = document.getElementById("abkOverlay");
    if(mevcut) return mevcut;
    var overlay = document.createElement("div");
    overlay.className = "tip-secim-overlay";
    overlay.id = "abkOverlay";
    overlay.hidden = true;
    overlay.innerHTML =
      "<div class='tip-secim-kutu'>"
      + "<div class='tip-secim-baslik' style='color:#7a5c00;'>⚠ Bu müşteride açık bir belge var</div>"
      + "<p class='ck-not-aciklama' id='abkMetin' style='margin:0 0 10px;'></p>"
      + "<div class='ck-sil-uyari-notu ck-belge-tiklanabilir' id='abkKayit' style='background:#fff;border-color:#e8c368;color:#333;font-weight:700;margin-bottom:12px;'>"
      + "<span class='ck-belge-metin' id='abkKayitMetin'></span>"
      + "<span class='ck-belge-ok' id='abkKayitOk'>▾</span>"
      + "</div>"
      + "<div id='abkOnizlemeAlani' hidden style='margin:-4px 0 14px;'></div>"
      + "<button class='cari-islemedevam-buton' id='abkKullanBtn' type='button' style='width:100%;margin-bottom:8px;'>📄 Bu belgeyi kullan</button>"
      + "<button class='tip-secim-vazgec-btn' id='abkYeniBtn' type='button'>Hayır, bambaşka bir sipariş oluşturuyorum</button>"
      + "</div>";
    document.body.appendChild(overlay);
    return overlay;
  }

  // customer-cari-kart.html'deki acikBelgeOnizlemeAcKapat ile BİREBİR aynı
  // davranış: satıra dokununca gerçek ürün tablosu aynı pencere içinde açılır.
  function onizlemeAcKapat(kayit){
    var alan = document.getElementById("abkOnizlemeAlani");
    var okEl = document.getElementById("abkKayitOk");
    if(!alan) return;
    if(!alan.hidden){
      alan.hidden = true;
      if(okEl) okEl.classList.remove("ck-belge-ok--acik");
      return;
    }
    if(!alan.innerHTML){
      if(typeof HareketTablo === "undefined" || !kayit){
        if(typeof hataGoster === "function") hataGoster("Belge tablosu yüklenemedi.");
        return;
      }
      var kaydinKuru = kayit.kur || (parseFloat(localStorage.getItem("weicon_kur"))||0);
      var hesapla = belgeHesaplaAdaptoruABK("adet", kaydinKuru);
      var tutar = 0;
      (kayit.urunler||[]).forEach(function(u){ tutar += belgeSatirDegerHesaplaABK(u, u.adet, kaydinKuru).toplamEuro; });
      var etiket = TIP_ETIKET_B_ABK[kayit.tip];
      alan.innerHTML = HareketTablo.grupHtml({
        urunler: kayit.urunler || [],
        hesapla: hesapla,
        seritEtiket: etiket || kayit.tip,
        seritTarih: kayit.tarih || "",
        genelToplam: tutar,
        kur: kaydinKuru,
        primGizli: false
      });
    }
    alan.hidden = false;
    if(okEl) okEl.classList.add("ck-belge-ok--acik");
  }

  function uyariGoster(musteri, acikBelge, devamEt){
    overlayOlustur();
    var etiket = TipEtiket.uzun[acikBelge.tip]; // cümle içinde tam ad
    document.getElementById("abkMetin").textContent =
      musteri.ad + " için, henüz siparişe dönüşmemiş bir " + (etiket||acikBelge.tip) + " bulundu:";
    document.getElementById("abkKayitMetin").textContent =
      (acikBelge.kod||"") + " · " + (acikBelge.tarih||"") + " · " + fmt(acikBelge.tutar) + (" " + PB_FY());
    var onizlemeAlani = document.getElementById("abkOnizlemeAlani");
    onizlemeAlani.hidden = true;
    onizlemeAlani.innerHTML = "";
    document.getElementById("abkKayitOk").classList.remove("ck-belge-ok--acik");
    var tamKayit = null;
    if(typeof ReportsData !== "undefined"){
      var tumu = ReportsData.sonIslemler();
      tamKayit = tumu.find(function(x){ return x.tip===acikBelge.tip && x.ts===acikBelge.ts; });
    }
    document.getElementById("abkKayit").onclick = function(){ onizlemeAcKapat(tamKayit); };
    document.getElementById("abkKullanBtn").onclick = function(){
      document.getElementById("abkOverlay").hidden = true;
      if(!tamKayit){
        if(typeof hataGoster === "function") hataGoster("Kayıt bulunamadı.");
        return;
      }
      // Bildirimler sayfasındaki "İlerlet" ile BİREBİR aynı mekanizma: eski
      // belgeyi Sepet'e yükler ve zaten kendi içinde cart.html'e yönlendirir.
      ReportsData.revizeBaslat(tamKayit, "siparis");
    };
    document.getElementById("abkYeniBtn").onclick = function(){
      document.getElementById("abkOverlay").hidden = true;
      devamEt();
    };
    document.getElementById("abkOverlay").hidden = false;
  }

  // BAYAT İLERLET TASLAĞI TEMİZLİĞİ (05.11.2026, Abdullah'ın bildirdiği hata —
  // video + "Hayır, bambaşka sipariş diyorum ama sepette eski teklifin W44T
  // ürünü geliyor"): Bildirimler/İlerlet/"Bu belgeyi kullan" ile eski bir
  // belge Sepet'e yüklenince sepet + weiconv2_ilerlet_kaynak bayrağı 10 dakika
  // boyunca (ya da iptal edilene kadar) bu cihazda kalıyor. Sonradan "İşlem
  // Yap > Sipariş" ile YENİ bir işlem başlatılınca cart.html o taslağı olduğu
  // gibi açıyor ("İlerletiliyor — önceki belge silinecek" uyarısıyla, üstelik
  // kaydedince eski belge silinirdi). Yeni işlem başlarken ilerletilen taslak
  // varsa sepet + bayrak + ilgili oturum anahtarları SIFIRLANIR; Firebase
  // yedeğinin geri yüklenmemesi için cart-data.js'teki "temizlendi" damgası
  // da (sifirla() ile AYNI mantık) yazılır. İlerletilen taslak YOKSA (kullanıcı
  // kendi elle eklediği ürünlerle devam ediyorsa) hiçbir şeye dokunulmaz.
  // YENİ İŞLEM = TEMİZ SEPET (03.12.2026, Abdullah'ın isteği — "müşteri seçilince bir önceki işlemin
  // ürünü sepette kalmasın; yanlışlıkla fark etmeden devam edersem müşteriye yanlış sipariş gider"):
  // "İşlem Yap" → işlem türü seçildiği AN sepetteki her şey (elle eklenen ürünler dahil), hesaplama
  // düzenleme işareti, ilerletilen belge bayrağı ve 10 dk sayacı silinir; Firebase sepet yedeğinin
  // eski ürünü geri yüklememesi için "temizlendi" damgası yazılır (cart-data.js sifirla() ile AYNI mantık).
  // Bekletilen işlemlere (Bekleyen İşlemler) DOKUNMAZ. "Bu belgeyi kullan" yolu bunu çağırmaz
  // (revizeBaslat sepeti zaten kendi belgesiyle doldurur).
  function sepetiYeniIslemIcinTemizle(){
    try{
      ["weiconv2_ilerlet_kaynak","weiconv2_sepet_baslangic_zamani","weiconv2_hesapla_duzenle_idx","weiconv2_son_kaydedilen_belge"].forEach(function(k){
        try{ localStorage.removeItem(k); }catch(e){}
      });
      localStorage.setItem("weiconv2_sepet", "[]");
      localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now()));
    }catch(e){}
  }

  function sepeteDevamEt(tip, musteri){
    // MÜŞTERİ AKTARIM GÜVENCESİ (15.11.2026): İşlem türü penceresinden
    // Sepet'e geçerken müşteri nesnesini burada yeniden ve açıkça kaydet.
    // Önceki akış, önceki ekranda seçilmiş olmasına güveniyordu; bazı giriş
    // yollarında cart-render.js'in bağlantı kontrolü bu seçimi kaldırabiliyordu.
    // 16.11.2026 SAĞLAMLAŞTIRMA: çağıran yer müşteri nesnesini eksik/adsız geçerse
    // (Sipariş akışında Abdullah'ın cihazında görülen hata) önce cihazda ZATEN
    // seçili müşteri (İşlem Yap'a basılırken CustomerData.sec ile yazılmıştı) kullanılır;
    // hata ancak o da yoksa verilir ve mesaj, NEDENİNİ gösteren [ABK 1654 ...] etiketi taşır.
    if(typeof CustomerData !== "undefined" && (!musteri || !musteri.ad)){
      try{ musteri = CustomerData.seciliyiOku() || musteri; }catch(e){}
    }
    var neden = !musteri ? "musteri-yok" : (!musteri.ad ? "ad-yok" : (typeof CustomerData === "undefined" ? "customerdata-yok" : ""));
    if(neden){
      if(typeof hataGoster === "function") hataGoster("Müşteri seçimi doğrulanamadı. Lütfen müşteriyi yeniden seçin. [ABK 1654 " + neden + "]");
      return;
    }
    try{
      CustomerData.sec(musteri);
      var kayitliMusteri = CustomerData.seciliyiOku();
      var beklenenAd = String(musteri.ad).trim().toLocaleLowerCase("tr-TR");
      var kayitliAd = kayitliMusteri && kayitliMusteri.ad
        ? String(kayitliMusteri.ad).trim().toLocaleLowerCase("tr-TR") : "";
      var idUyusmuyor = musteri.id && kayitliMusteri && kayitliMusteri.id
        && musteri.id !== kayitliMusteri.id;
      if(!kayitliAd || kayitliAd !== beklenenAd || idUyusmuyor){
        if(typeof hataGoster === "function") hataGoster("Müşteri bilgisi Sepet'e aktarılamadı. Lütfen tekrar deneyin. [ABK 1654 uyusmuyor]");
        return;
      }
    }catch(e){
      if(typeof hataGoster === "function") hataGoster("Müşteri bilgisi kaydedilemedi. Lütfen tekrar deneyin. [ABK 1654 istisna: " + (e && e.message) + "]");
      return;
    }
    sepetiYeniIslemIcinTemizle();
    // 09.12.2026: tür artık Sepet'te ÖNİZLEME'de seçiliyor — İşlem Yap'tan tür gelmez (null); eski seçim kalmasın.
    if(tip) localStorage.setItem("weiconv2_onceden_secilen_tip", tip);
    else localStorage.removeItem("weiconv2_onceden_secilen_tip");
    // cart-render.js bağlantı kontrolü bu bayrakla müşteri seçimini korur.
    localStorage.setItem("weiconv2_sepet_musteri_baglantisi", "1");
    window.location.href = "cart.html";
  }

  // musteri: {ad, id, sehir, ...} — en az "ad" dolu olmalı.
  // 09.12.2026 (Abdullah onayı — "işlem türü Önizleme'de"): İşlem Yap artık türsüz gelir (tip = null). Açık
  // teklif/proforma/numune kontrolü, tür sorulmadığı için İşlem Yap'ta HER ZAMAN yapılır (eskiden yalnız Sipariş seçilince):
  // "Bu belgeyi kullan" → belge siparişe ilerletilir; "Hayır" → boş sepetle yeni işlem.
  function tipSeciminiBaslat(musteri, tip){
    if((tip && tip !== "siparis") || typeof ReportsData === "undefined" || !musteri || !musteri.ad){
      sepeteDevamEt(tip, musteri);
      return;
    }
    var acikBelge = ReportsData.musterininAcikBelgesi(musteri.ad);
    if(!acikBelge){
      // DÜZELTME (16.11.2026): müşteri nesnesi eksik geçiliyordu → "Müşteri seçimi
      // doğrulanamadı" hatası, YALNIZ Sipariş + açık belge yokken çıkıyordu.
      sepeteDevamEt(tip, musteri);
      return;
    }
    kaynaklariYukle(function(){
      uyariGoster(musteri, acikBelge, function(){ sepeteDevamEt(tip, musteri); });
      var yeniBtn = document.getElementById("abkYeniBtn");
      if(yeniBtn) yeniBtn.textContent = tip ? "Hayır, bambaşka bir sipariş oluşturuyorum" : "Hayır, yeni bir işlem oluşturuyorum";
    });
  }

  return { tipSeciminiBaslat: tipSeciminiBaslat };

})();
