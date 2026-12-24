/*
  acik-belge-kontrol.js — TKP.24.12.26-12:13.1902 (YENİ DOSYA, 27.10.2026)
  (önceki: TKP.24.12.26-12:13.1902) — 30.11.2026: ortak sayısal hücre CSS'i de yüklenir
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
    cssEkle("detail-style.css?v=TKP.23.12.26-10:01.1879", ".tip-secim-overlay");
    cssEkle("cari-kart-style.css?v=TKP.13.12.26-10:23.1858", ".ck-sil-uyari-notu");
    cssEkle("belge-style.css?v=TKP.13.12.26-10:23.1858", ".belge-urun-tablo");
    cssEkle("belge-urun-kart.css?v=TKP.22.12.26-13:42.1871");
    cssEkle("belge-sayisal-hucre-ortak.css?v=TKP.13.12.26-10:23.1858");
    if(typeof HareketTablo !== "undefined"){
      kaynaklarHazir = true;
      kaynaklarYukleniyor = false;
      bekleyenler.forEach(function(fn){ fn(); });
      bekleyenler = [];
      return;
    }
    var s = document.createElement("script");
    s.src = "hareket-tablo.js?v=TKP.24.12.26-12:13.1902";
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

  // 24.12.2026 (Abdullah onayı — "popup direkt açık haliyle; birkaç form varsa arka arkaya kayar şekilde"):
  // pencere artık TÜM açık belgeleri (teklif/proforma/numune) ürün tablolarıyla AÇIK gösterir, liste kaydırılır;
  // her belgenin altında kendi "Bu belgeyi kullan" tuşu; "Hayır, yeni işlem" altta sabit.
  function stilEkle(){
    if(document.getElementById("abkStil")) return;
    var st = document.createElement("style");
    st.id = "abkStil";
    st.textContent = "#abkOverlay.tip-secim-overlay{padding:8px!important}"
      + ".abk-k{max-width:560px;width:100%;max-height:calc(100vh - 40px);max-height:calc(100dvh - 40px);display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-sizing:border-box}"
      + ".abk-b{background:#fff6dc;color:#7a5c00;font-weight:900;font-size:16px;padding:12px 14px 4px}"
      + ".abk-a{background:#fff6dc;font-size:12.5px;color:#5a4a10;padding:0 14px 10px;font-weight:700}"
      + ".abk-l{flex:1 1 auto;min-height:0;overflow-y:auto;padding:8px 6px 2px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}"
      + ".abk-x{border:2px solid #e8c368;border-radius:14px;margin-bottom:12px;overflow:hidden}"
      + ".abk-xb{display:flex;align-items:center;gap:8px;background:#fffaf0;padding:8px 10px;font-weight:900;color:#0d2f63;font-size:14.5px}"
      + ".abk-kk{flex:none;width:44px;height:44px;border-radius:9px;background:#1257c7;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:13px;line-height:1}"
      + ".abk-kk small{font-size:8px;margin-top:3px}.abk-kk--numune{background:#0b6e6e}"
      + ".abk-xm{min-width:0}.abk-xm small{display:block;font-weight:700;color:#5a6676;font-size:12px}"
      + ".abk-say{margin-left:auto;flex:none;background:#7a5c00;color:#fff;border-radius:10px;padding:1px 8px;font-size:12px}"
      + ".abk-xi{padding:4px 2px 0}"
      + ".abk-kul{display:block;width:calc(100% - 16px);box-sizing:border-box;margin:6px 8px 10px;min-height:44px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-weight:900;font-size:14.5px;font-family:inherit;cursor:pointer;touch-action:manipulation}"
      + ".abk-alt{flex:none;padding:8px 10px 10px;border-top:1px solid #eee;background:#fff}"
      + ".abk-yeni{display:block;width:100%;min-height:44px;border:0;border-radius:10px;background:#e5484d;color:#fff;font-weight:900;font-size:14px;font-family:inherit;cursor:pointer;touch-action:manipulation}";
    document.head.appendChild(st);
  }

  function overlayOlustur(){
    var mevcut = document.getElementById("abkOverlay");
    if(mevcut) return mevcut;
    stilEkle();
    var overlay = document.createElement("div");
    overlay.className = "tip-secim-overlay";
    overlay.id = "abkOverlay";
    overlay.hidden = true;
    overlay.innerHTML = "<div class='abk-k'><div class='abk-b' id='abkBaslik'></div><div class='abk-a' id='abkMetin'></div>"
      + "<div class='abk-l' id='abkListe'></div>"
      + "<div class='abk-alt'><button class='abk-yeni' id='abkYeniBtn' type='button'>Hayır, yeni bir işlem oluşturuyorum</button></div></div>";
    document.body.appendChild(overlay);
    return overlay;
  }

  function belgeKartHtml(kayit, i, n){
    var kaydinKuru = kayit.kur || (parseFloat(localStorage.getItem("weicon_kur"))||0);
    var tutar = 0;
    (kayit.urunler||[]).forEach(function(u){ tutar += belgeSatirDegerHesaplaABK(u, u.adet, kaydinKuru).toplamEuro; });
    var kisa = TIP_ETIKET_B_ABK[kayit.tip] || kayit.tip;
    var uzun = TipEtiket.uzun[kayit.tip] || kayit.tip;
    var tablo = "";
    try{
      tablo = HareketTablo.grupHtml({urunler: kayit.urunler || [], hesapla: belgeHesaplaAdaptoruABK("adet", kaydinKuru),
        seritEtiket: kisa, seritTarih: tarihMetni(kayit), genelToplam: tutar, kur: kaydinKuru, primGizli: false});
    }catch(e){ tablo = "<div style='padding:8px;color:#b42318'>Belge tablosu gösterilemedi.</div>"; }
    return "<div class='abk-x'><div class='abk-xb'><span class='abk-kk abk-kk--" + esc(kayit.tip) + "'>" + esc(kisa) + "<small>BELGE</small></span>"
      + "<span class='abk-xm'>" + esc(kayit.kod || "") + " · " + esc(uzun) + "<small>" + esc([tarihMetni(kayit), fmt(tutar) + " " + PB_FY()].filter(Boolean).join(" · ")) + "</small></span>"
      + (n > 1 ? "<span class='abk-say'>" + (i + 1) + "/" + n + "</span>" : "") + "</div>"
      + "<div class='abk-xi'>" + tablo + "</div>"
      + "<button class='abk-kul' type='button' data-i='" + i + "'>📄 Bu belgeyi kullan (" + esc(kayit.kod || "") + ")</button></div>";
  }
  function tarihMetni(k){
    if(k.tarih) return String(k.tarih);
    if(!k.ts) return "";
    var d = new Date(k.ts), p = function(x){ return (x < 10 ? "0" : "") + x; };
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }

  function uyariGoster(musteri, belgeler, devamEt){
    overlayOlustur();
    var n = belgeler.length;
    document.getElementById("abkBaslik").textContent = n > 1 ? ("⚠ Bu müşteride " + n + " açık belge var") : "⚠ Bu müşteride açık bir belge var";
    document.getElementById("abkMetin").textContent = musteri.ad + " için siparişe dönüşmemiş " + (n > 1 ? "belgeler aşağıda. Kaydırarak hepsini görebilirsin." : "belge aşağıda.");
    var liste = document.getElementById("abkListe");
    liste.innerHTML = belgeler.map(function(k, i){ return belgeKartHtml(k, i, n); }).join("");
    liste.scrollTop = 0;
    liste.querySelectorAll(".abk-kul").forEach(function(b){
      b.onclick = function(){
        var k = belgeler[parseInt(this.getAttribute("data-i"), 10)];
        document.getElementById("abkOverlay").hidden = true;
        if(!k){ if(typeof hataGoster === "function") hataGoster("Kayıt bulunamadı."); return; }
        // Bildirimler sayfasındaki "İlerlet" ile BİREBİR aynı mekanizma: eski
        // belgeyi Sepet'e yükler ve zaten kendi içinde cart.html'e yönlendirir.
        ReportsData.revizeBaslat(k, "siparis");
      };
    });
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
    var belgeler = ReportsData.musterininAcikBelgeleri ? ReportsData.musterininAcikBelgeleri(musteri.ad) : [];
    if(!belgeler.length){
      // DÜZELTME (16.11.2026): müşteri nesnesi eksik geçiliyordu → "Müşteri seçimi
      // doğrulanamadı" hatası, YALNIZ Sipariş + açık belge yokken çıkıyordu.
      sepeteDevamEt(tip, musteri);
      return;
    }
    kaynaklariYukle(function(){
      uyariGoster(musteri, belgeler, function(){ sepeteDevamEt(tip, musteri); });
      var yeniBtn = document.getElementById("abkYeniBtn");
      if(yeniBtn) yeniBtn.textContent = tip ? "Hayır, bambaşka bir sipariş oluşturuyorum" : "Hayır, yeni bir işlem oluşturuyorum";
    });
  }

  return { tipSeciminiBaslat: tipSeciminiBaslat };

})();
