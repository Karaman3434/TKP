/* TKP.23.12.26-19:49.1897
   PANEL NOTLARI (23.12.2026, Abdullah onayı — mockup "yalnız üçgen")
   Excel'deki açıklama gibi: bir panele UZUN BASINCA (≈0,55 sn) not penceresi açılır; not kaydedilen
   panelin sağ üst köşesinde küçük kırmızı üçgen görünür; üçgene dokununca not okunur / düzenlenir / silinir.
   YALNIZ YÖNETİCİ (kısıtsız hesap): kısıtlı kullanıcılarda üçgen de, uzun basma da yoktur; veritabanı
   kuralı (database.rules.json → panelNotlari) kısıtlı hesabın okumasını/yazmasını da engeller.
   Kullanım: sayfadaki panele data-pn="kimlik" data-pn-ad="Görünen ad" ekle; sayfada
   <script src="panel-not.js"></script> ve PanelNot.kur("sayfa-anahtari", "Sayfa adı") çağır.
   Veri: panelNotlari/{sayfa}/{kimlik} = {metin, zaman, ad} */
(function(){
  "use strict";
  var BASMA_MS = 550, KAYMA_PX = 10, AZAMI = 2000;
  var sayfa = "", sayfaAd = "", notlar = {}, ref = null, kuruldu = false;
  var basma = null, tikEngelle = 0;

  function yoneticiMi(){
    var k = window.ISTAKIP_KIMLIK;
    return window.ISTAKIP_IZINLER === null && !!(k && k.uid && !k.kisitli);
  }
  function kacis(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];
    });
  }
  function zamanMetni(ms){
    if(!(ms > 0)) return "";
    var d = new Date(ms), iki = function(n){ return ("0"+n).slice(-2); };
    return iki(d.getDate()) + "." + iki(d.getMonth()+1) + "." + d.getFullYear() + " · " + iki(d.getHours()) + ":" + iki(d.getMinutes());
  }
  function paneller(){ return Array.prototype.slice.call(document.querySelectorAll("[data-pn]")); }
  function panelBul(kimlik){ return document.querySelector("[data-pn='" + kimlik + "']"); }

  function ucgenleriCiz(){
    paneller().forEach(function(p){
      var kimlik = p.getAttribute("data-pn"), uc = p.querySelector(":scope > .pn-uc");
      var var_ = !!(notlar[kimlik] && notlar[kimlik].metin);
      if(var_ && !uc){
        if(getComputedStyle(p).position === "static") p.classList.add("pn-konum");
        uc = document.createElement("button");
        uc.type = "button"; uc.className = "pn-uc"; uc.setAttribute("aria-label", "Panel notunu göster");
        uc.setAttribute("data-html2canvas-ignore", "true");   // 23.12.2026: üçgen hiçbir PNG'ye (Mail/WhatsApp/Tablo) girmesin
        uc.addEventListener("click", function(e){
          e.preventDefault(); e.stopPropagation();
          pencereAc(kimlik, false);
        });
        p.insertBefore(uc, p.firstChild);   // 23.12.2026: BAŞA eklenir — sona eklemek ":last-child" kurallı panelleri bozuyordu (Satış Listesi gün başlığı, Özel Avans)
      } else if(!var_ && uc){
        uc.remove();
      }
    });
  }

  /* ---------- pencere ---------- */
  function pencereKapat(){
    var o = document.getElementById("pnOverlay");
    if(o) o.remove();
    document.removeEventListener("keydown", tusKapat);
  }
  function tusKapat(e){ if(e.key === "Escape") pencereKapat(); }

  function pencereAc(kimlik, duzenle){
    pencereKapat();
    var p = panelBul(kimlik);
    var ad = (p && p.getAttribute("data-pn-ad")) || kimlik;
    var not = notlar[kimlik] || null;
    if(!not || !not.metin) duzenle = true;
    var o = document.createElement("div");
    o.className = "pn-ov"; o.id = "pnOverlay";
    var bas = "<div class='pn-bas'><span aria-hidden='true'>📝</span><div>Panel notu<small>" + kacis(sayfaAd) + " · " + kacis(ad) + "</small></div></div>";
    var govde, tuslar;
    if(duzenle){
      govde = "<div class='pn-govde'><textarea class='pn-ta' id='pnMetin' maxlength='" + AZAMI + "' placeholder='Bu panel ne işe yarıyor, bilgiyi nereden alıyor?'>" + kacis(not ? not.metin : "") + "</textarea><div class='pn-hata' id='pnHata' hidden></div></div>";
      tuslar = "<div class='pn-tuslar'><button type='button' class='pn-vaz' data-pn-eylem='vazgec'>Vazgeç</button><button type='button' class='pn-kaydet' data-pn-eylem='kaydet'>Kaydet</button></div>";
    } else {
      govde = "<div class='pn-govde'><div class='pn-metin'>" + kacis(not.metin) + "</div>" +
              (not.zaman ? "<div class='pn-tarih'>Son düzenleme: " + zamanMetni(not.zaman) + "</div>" : "") +
              "<div class='pn-hata' id='pnHata' hidden></div></div>";
      tuslar = "<div class='pn-tuslar'><button type='button' class='pn-sil' data-pn-eylem='sil' aria-label='Notu sil'>🗑</button><button type='button' class='pn-vaz' data-pn-eylem='vazgec'>Kapat</button><button type='button' class='pn-duz' data-pn-eylem='duzenle'>Düzenle</button></div>";
    }
    o.innerHTML = "<div class='pn-pen' role='dialog' aria-modal='true'>" + bas + govde + tuslar + "</div>";
    o.addEventListener("click", function(e){
      if(e.target === o){ pencereKapat(); return; }
      var t = e.target.closest("[data-pn-eylem]");
      if(!t) return;
      var eylem = t.getAttribute("data-pn-eylem");
      if(eylem === "vazgec") pencereKapat();
      else if(eylem === "duzenle") pencereAc(kimlik, true);
      else if(eylem === "kaydet") kaydet(kimlik, ad, t);
      else if(eylem === "sil"){
        if(t.dataset.onay !== "1"){ t.dataset.onay = "1"; t.textContent = "Silinsin mi?"; t.classList.add("pn-sil--onay"); return; }
        kaydet(kimlik, ad, t, true);
      }
    });
    document.body.appendChild(o);
    document.addEventListener("keydown", tusKapat);
    var ta = document.getElementById("pnMetin");
    if(ta){ ta.focus(); try{ ta.setSelectionRange(ta.value.length, ta.value.length); }catch(e){} }
  }

  function hata(m){ var h = document.getElementById("pnHata"); if(h){ h.textContent = m; h.hidden = false; } }

  function kaydet(kimlik, ad, tus, sil){
    if(!ref) return;
    var metin = "";
    if(!sil){
      var ta = document.getElementById("pnMetin");
      metin = ta ? ta.value.replace(/\s+$/,"").slice(0, AZAMI) : "";
    }
    tus.disabled = true;
    var deger = metin ? {metin: metin, zaman: Date.now(), ad: String(ad).slice(0, 80)} : null;
    ref.child(kimlik).set(deger).then(function(){
      if(deger) notlar[kimlik] = deger; else delete notlar[kimlik];
      ucgenleriCiz();
      pencereKapat();
    }).catch(function(err){
      tus.disabled = false;
      hata("Not kaydedilemedi: " + (err && err.message ? err.message : "bağlantı hatası"));
    });
  }

  /* ---------- uzun basma ---------- */
  function basmaIptal(){ if(basma){ clearTimeout(basma.t); basma = null; } }
  function basla(e){
    if(e.pointerType === "mouse" && e.button !== 0) return;
    if(e.target.closest(".pn-uc, .pn-ov, input, textarea, select")) return;
    var p = e.target.closest("[data-pn]");
    if(!p) return;
    basmaIptal();
    basma = {x: e.clientX, y: e.clientY, t: setTimeout(function(){
      basma = null;
      tikEngelle = Date.now();
      try{ if(navigator.vibrate) navigator.vibrate(15); }catch(x){}
      var s = window.getSelection && window.getSelection(); if(s && s.removeAllRanges) s.removeAllRanges();
      pencereAc(p.getAttribute("data-pn"), true);
    }, BASMA_MS)};
  }
  function kay(e){
    if(basma && (Math.abs(e.clientX - basma.x) > KAYMA_PX || Math.abs(e.clientY - basma.y) > KAYMA_PX)) basmaIptal();
  }

  function etkinlestir(){
    if(kuruldu || !yoneticiMi() || typeof firebase === "undefined") return;
    kuruldu = true;
    document.body.classList.add("pn-yonetici");
    document.addEventListener("pointerdown", basla, true);
    document.addEventListener("pointermove", kay, true);
    ["pointerup","pointercancel","scroll"].forEach(function(t){ document.addEventListener(t, basmaIptal, true); });
    // Uzun basmanın ardından gelen "tık" paneli açmasın (panel kendi sayfasına gitmesin).
    window.addEventListener("click", function(e){
      if(tikEngelle && Date.now() - tikEngelle < 900 && e.target.closest("[data-pn]") && !e.target.closest(".pn-ov")){
        e.preventDefault(); e.stopPropagation(); tikEngelle = 0;
      }
    }, true);
    document.addEventListener("contextmenu", function(e){ if(e.target.closest("[data-pn]")) e.preventDefault(); }, true);
    if(tanim){
      isaretle();
      try{ gozcu = new MutationObserver(isaretleSirala); gozcu.observe(document.body, {childList:true, subtree:true}); }catch(e){}
    }
    try{
      ref = firebase.database().ref("panelNotlari/" + sayfa);
      ref.on("value", function(snap){ notlar = snap.val() || {}; ucgenleriCiz(); },
        function(err){ console.error("Panel notları okunamadı:", err); });
    }catch(e){ console.error("Panel notları başlatılamadı:", e); }
  }

  /* 23.12.2026 (Abdullah: "Panel notlarını diğer sayfalara da ekle"): sayfa → [seçici, kimlik, görünen ad].
     Sayfalar içeriğini sonradan çizdiği için seçiciler her DOM değişiminde yeniden denenir (MutationObserver).
     Satış Listesi’nde tekrar eden öğelerde not tür başına birdir (ilk örneğe işaretlenir). */
  var SAYFALAR = {
    "odenebilir-komisyon.html": ["Ödenebilir Komisyon", [
      ["#okEkstraKutu", "ekstra-prim", "Ekstra Kayıp Prim"],
      ["#okKomisyonKutu", "komisyon-bilgileri", "Komisyon Bilgileri"],
      ["#okFarkKutu", "brut-komisyon", "Ödenebilir Komisyon (Brüt)"],
      ["#okNetKutu", "net-komisyon", "Net Ödenebilir Komisyon"],
      ["#okKontrolKutu", "komisyon-kontrolu", "Komisyon Kontrolü"]]],
    // 23.12.2026 (Abdullah): Maaş — dönem şeridi, Maaş Kartı başlığı ve hesap kapatma tuşu eklendi.
    "maas-hesaplama.html": ["Maaş", [
      ["#mhDonemBar", "donem", "Dönem Şeridi"],
      [".mh-kart-baslik", "maas-karti-baslik", "Maaş Kartı Başlığı"],
      [".mh-toplam-kutu", "maas-karti", "Net Maaş + Net Prim"],
      ["#mhNetMaasSatiri", "net-maas", "Net Maaş"],
      ["a.mh-ozet-satir[href^='odenebilir-komisyon']", "net-prim", "Net Prim"],
      ["#mhAvansSatiri", "avans-kesinti", "Avans / Kesinti"],
      [".mh-yatacak-kutu-standalone", "hesaba-yatacak", "Hesaba Yatacak Maaş"],
      ["#btnAyiKayitEt", "hesap-kapat", "Ay Hesabı Kapatma Tuşu"]]],
    "km.html": ["KM", [
      ["#kmDunOzet", "dun-ozet", "Dünkü Kayıt"],
      [".km-toplam-kutu--is", "is-km", "İş KM"],
      [".km-toplam-kutu--ozel", "ozel-km", "Özel KM"]]],
    "km-kayitlar.html": ["KM Kayıtları", [
      [".km-toplam-kutu:has(#kmYilToplamIs)", "yil-is-km", "Yıllık İş KM"],
      [".km-toplam-kutu:has(#kmYilToplamOzel)", "yil-ozel-km", "Yıllık Özel KM"],
      [".km-toplam-kutu:has(#kmAyToplamIs)", "ay-is-km", "Aylık İş KM"],
      [".km-toplam-kutu:has(#kmAyToplamOzel)", "ay-ozel-km", "Aylık Özel KM"]]],
    "yillik-km-odeme.html": ["Yıllık KM Ödeme", [
      [".ko-km-ozet-kutu", "ozel-km-ozeti", "Özel KM Özeti"],
      [".km-toplam-kutu:has(#koYilToplamTutar)", "toplam-tutar", "Toplam Tutar"],
      [".km-toplam-kutu:has(#koYilToplamOdeme)", "toplam-odenen", "Toplam Ödenen"],
      [".km-toplam-kutu:has(#koYilKalanOdeme)", "kalan-odeme", "Kalan Ödeme"]]],
    "avans-toplam.html": ["Avans Toplamı", [
      [".km-toplam-kutu:has(#atToplam)", "toplam-avans", "Toplam Avans"],
      [".km-toplam-kutu:has(#atFatura)", "faturalanan", "Faturalanan"],
      [".km-toplam-kutu:has(#atKalan)", "kalan-avans", "Kalan Avans"]]],
    // 23.12.2026 (Abdullah): Avans Takibi — dönem şeridi, Avans Toplam tuşu ve iki kırmızı toplam kutusu eklendi.
    "avans-takibi.html": ["Avans Takibi", [
      ["#avDonemBar", "donem", "Dönem Şeridi"],
      ["#avToplamTus", "avans-toplam-tusu", "Avans Toplam Tuşu"],
      [".mh-avans-toplam-kutu", "ozel-avans", "Özel Avans"],
      ["#avEkleSection", "avans-ekle", "Avans Ekle"],
      ["#avEkleSection .av-kirmizi-toplam-kutu", "alinan-avans-toplami", "Alınan Avans Toplamı"],
      ["#avHarcamaSection", "harcamalar", "Harcamalar"],
      ["#avHarcamaSection .av-kirmizi-toplam-kutu", "kalan-belgelenen", "Kalan / Belgelenen"]]],
    "reports.html": ["İstatistikler", [
      [".data-table-container", "aylik-ozet", "Aylık Sipariş ve Prim Özeti"]]],
    // 23.12.2026 (Abdullah): Satış Listesi — satırlar tekrar ettiği için not TÜR başına bir tane; üçgen ilk örnekte.
    "satis-listesi.html": ["Satış Listesi", [
      ["#ilFiltreSatiri", "arama-filtre", "Arama ve Filtre"],
      [".sr-grup-baslik", "gun-basligi", "Gün Başlığı (günlük toplam)"],
      [".sr-satir.sr-kart", "satis-karti", "Satış Kartı"],
      [".sr-kv--prim", "prim-kutusu", "PRİM Kutusu"]]],
    // 23.12.2026 (Abdullah: "kalan tüm sayfalara panel notu"): aşağıdaki sayfalar. Tekrarlayan satırlarda not TÜR başına
    // bir tane, üçgen ilk örnekte. Aynı sınıftan 2./3. liste "A ~ A" seçicisiyle seçilir.
    "ay-detay.html": ["Ay Detayı", [
      ["#ilFiltreSatiri", "arama-filtre", "Arama ve Filtre"],
      [".sr-grup-baslik", "gun-basligi", "Gün Başlığı (günlük toplam)"],
      [".sr-satir.sr-kart", "islem-karti", "İşlem Kartı"],
      [".sr-kart .sr-tur", "islem-turu", "İşlem Türü Kutusu"],
      [".sr-kv--prim", "prim-kutusu", "PRİM Kutusu"]]],
    "gecmis.html": ["İşlem Geçmişi", [
      ["#gecmisMusteriKart", "musteri-seridi", "Müşteri Şeridi"],
      ["#ilFiltreSatiri", "arama-filtre", "Başlık ve Filtre"],
      [".sr-grup-baslik", "gun-basligi", "Gün Başlığı (günlük toplam)"],
      [".sr-satir.sr-kart", "islem-karti", "İşlem Kartı"],
      [".sr-kart .sr-tur", "islem-turu", "İşlem Türü Kutusu"],
      [".sr-kv--prim", "prim-kutusu", "PRİM Kutusu"]]],
    "customer-detail.html": ["İşlemler", [
      ["#ftMusteriKart", "fatura-musteri-seridi", "Fatura Takip · Müşteri Şeridi"],
      [".ft-ozet", "fatura-ozet", "Fatura Takip · Açık Fatura Özeti"],
      [".ft-grup", "fatura-grup", "Fatura Takip · Grup Başlığı"],
      [".vt-satir", "fatura-satiri", "Fatura Takip · Fatura Satırı"],
      ["#urunGecmisiMusteriKart", "urun-musteri-seridi", "Ürün Geçmişi · Müşteri Şeridi"],
      [".ug-kart", "urun-karti", "Ürün Geçmişi · Ürün Kartı"]]],
    "vade-takip.html": ["Vade Takip", [
      [".arama-kutusu", "arama", "Arama"],
      [".vt-kdv-not", "kdv-notu", "KDV / Kur Notu"],
      [".vt-a-baslik", "grup-basligi", "Grup Başlığı"],
      [".vt-satir", "musteri-satiri", "Müşteri Satırı"]]],
    "bakiye-urunler.html": ["B.STK ve B.BAK", [
      ["#buFiltreSatiri", "tur-filtresi", "Tür Filtresi"],
      [".liste-filtre-satiri", "tarih-filtresi", "Tarih Filtresi"],
      [".bu-kart", "urun-karti", "Kayıt Kartı"]]],
    "bildirimler.html": ["Bildirimler", [
      [".bildirim-bolum-baslik", "bolum-basligi", "Bölüm Başlığı"],
      [".beklemede-hatirlat-karti", "beklemede-karti", "Beklemedeki İşlem Kartı"],
      [".acik-surec-satir", "acik-surec", "Açık Süreç Satırı"],
      [".ziyaret-hatirlat-karti", "ziyaret-karti", "Ziyaret Hatırlatma Kartı"]]],
    "cart.html": ["Sepet", [
      ["#uaAramaBolumu", "arama", "Ürün Arama ve Kurlar"],
      ["#uaUrunGrup", "urun-grubu", "Ürün Grubu"],
      ["#cariBilgiAlani", "musteri-seridi", "Müşteri Şeridi"],
      ["#grupYesilAlani .data-table-container", "urun-tablosu", "Ürün Tablosu"],
      ["#grupYesilAlani .belge-gt-kutu", "genel-toplam", "Genel Toplam"]]],
    "send.html": ["Gönder", [
      ["#gonderKonuSatiri", "konu", "Mail Konusu"],
      ["#tamOnizlemeAlani .islem-hareket-paneli", "islem-basligi", "İşlem Başlığı"],
      ["#tamOnizlemeAlani .ms-kart", "musteri-seridi", "Müşteri Şeridi"],
      ["#tamOnizlemeAlani .cb-kosul", "kosullar", "Vade / Fatura / Kargo"],
      ["#tamOnizlemeAlani .cb-tek", "cari-bilgileri", "Adres ve Yetkili"],
      ["#tamOnizlemeAlani .data-table-container", "urun-tablosu", "Ürün Tablosu"],
      ["#tamOnizlemeAlani .belge-gt-kutu", "genel-toplam", "Genel Toplam"]]],
    "belge-onizleme.html": ["Belge Önizleme", [
      ["#belgeIcerik .islem-hareket-paneli", "islem-basligi", "İşlem Başlığı"],
      ["#belgeIcerik .ms-kart", "musteri-seridi", "Müşteri Şeridi"],
      ["#belgeIcerik .cb-kosul", "kosullar", "Vade / Fatura / Kargo"],
      ["#belgeIcerik .cb-tek", "cari-bilgileri", "Adres ve Yetkili"],
      ["#belgeIcerik .data-table-container", "urun-tablosu", "Ürün Tablosu"],
      ["#belgeIcerik .belge-gt-kutu", "genel-toplam", "Genel Toplam"],
      ["#belgeGecmisiKutu", "belge-gecmisi", "Belge Geçmişi"]]],
    "customer-cari-kart.html": ["Cari Kart", [
      ["#ckUst .ms-kart", "musteri-seridi", "Müşteri Şeridi"],
      [".ckp-kosul", "kosullar", "Vade / Fatura / Kargo"],
      [".ckp-kart", "fatura-adresi", "Fatura Adresi"],
      [".ckp-kart ~ .ckp-kart", "teslimat-adresi", "Teslimat Adresi"],
      [".ckp-kart ~ .ckp-kart ~ .ckp-kart", "yetkili", "Yetkili Bilgisi"],
      [".ckp-kart ~ .ckp-kart ~ .ckp-kart ~ .ckp-kart", "not", "Not"]]],
    "customer.html": ["Müşteriler", [
      [".musteri-arama-satiri", "arama", "Arama"],
      [".musteri-karti", "musteri-karti", "Müşteri Kartı"]]],
    "customer-hub.html": ["Müşteri", [
      ["#hubMusteriSeridi", "musteri-seridi", "Müşteri Şeridi"],
      ["#hubCariBtn", "cari", "Cari"],
      ["#hubIslemlerBtn", "islemler", "İşlemler"]]],
    "customer-temas.html": ["Temas", [
      ["#temasMusteriKart", "musteri-seridi", "Müşteri Şeridi"],
      ["#btnTemasGir", "temas-gir", "Temas Gir Tuşu"],
      [".tm-kart", "temas-karti", "Temas Kaydı"]]],
    "customer-add.html": ["Yeni Müşteri", [
      [".ym-ust", "musteri-kodu", "Müşteri Kodu"],
      ["#yeniMusteriKosul", "kosullar", "Vade / Fatura / Kargo"],
      [".ic-kutu", "iletisim", "İletişim"],
      [".ic-kutu ~ .ic-kutu", "adres", "Adres"],
      [".ic-kutu ~ .ic-kutu ~ .ic-kutu", "teslimat", "Teslimat Adresi"],
      ["#btnYeniMusteriKaydet", "kaydet", "Kaydet Tuşu"]]],
    "hareketler.html": ["Satış", [
      [".hareketler-tile", "musteri-listesi", "Müşteri Listesi"],
      [".hareketler-tile ~ .hareketler-tile", "yeni-musteri", "Yeni Müşteri Ekle"]]],
    "marka-karsilastirma.html": ["Marka Karşılaştırma", [
      [".arama-kutusu", "arama", "Arama"],
      [".mk-sonuc-karti", "sonuc-karti", "Sonuç Kartı"]]],
    "ayarlar.html": ["Ayarlar", [
      [".ay-nav-liste", "finansal", "Finansal Ayarlar"],
      [".ay-nav-liste ~ .ay-nav-liste", "yonetim", "Yönetim"]]],
    "firma-ayarlari.html": ["Firma Ayarları", [
      [".ym-liste", "firma", "Firma"],
      [".ym-liste ~ .ym-liste", "urun-kodlari", "Ürün Kodları"],
      [".ym-liste ~ .ym-liste ~ .ym-liste", "para-birimi", "Para Birimi"]]],
    "guvenlik.html": ["Güvenlik", [
      ["#gsUyarilar", "uyarilar", "Güvenlik Uyarıları"],
      [".ay-nav-liste", "giris-guvenligi", "Giriş Güvenliği"],
      [".ay-nav-liste ~ .ay-nav-liste", "gonderim-guvenligi", "Gönderim Güvenliği"],
      ["#gsGunluk", "gunluk", "Güvenlik Günlüğü"]]],
    "menu.html": ["Menü", [
      [".ym-liste", "veri", "Veri"],
      [".ym-liste ~ .ym-liste", "ayarlar", "Ayarlar"],
      [".ym-liste ~ .ym-liste ~ .ym-liste", "yonetim", "Yönetim"]]],
    "mesaj-sablonlari.html": ["Mesaj Ayarları", [
      ["#mesajTipSecim", "tur-secimi", "İşlem Türü Seçimi"],
      [".ayar-kutu", "eposta", "E-posta Metni"],
      [".ayar-kutu ~ .ayar-kutu", "whatsapp", "WhatsApp Metni"]]],
    "veri.html": ["Veri Yönetimi", [
      [".veri-buton-satir", "yedek-yukle", "Yedekle / JSON Yükle"],
      [".veri-uyari", "uyari", "Uyarı"]]],
    "hata-kayitlari.html": ["Hata Kayıtları", [
      [".hk-baslik-serit", "ozet", "Hata Sayısı"],
      [".hk-filtre-satir", "filtre", "Gün Filtresi"],
      [".hk-gun-baslik", "gun-basligi", "Gün Başlığı"],
      [".hk-kart", "hata-karti", "Hata Kartı"]]],
    "katalog-yukle.html": ["Katalog Güncelle", [
      [".veri-uyari", "aciklama", "Açıklama"],
      ["#katMevcut", "mevcut-katalog", "Kullanılan Katalog"],
      ["#btnPdfSec", "dosya-sec", "Dosya Seç Tuşu"]]],
    "urun-yukle.html": ["Ürün Kataloğu Yükle", [
      [".veri-uyari", "aciklama", "Açıklama"],
      ["#btnDosyaSec", "dosya-sec", "Dosya Seç Tuşu"]]],
    "son-islemler.html": ["Son İşlemler", [
      ["#ilFiltreSatiri", "arama-filtre", "Arama ve Filtre"],
      [".sr-grup-baslik", "gun-basligi", "Gün Başlığı (günlük toplam)"],
      [".sr-satir.sr-kart", "islem-karti", "İşlem Kartı"],
      [".sr-kart .sr-tur", "islem-turu", "İşlem Türü Kutusu"],
      [".sr-kv--prim", "prim-kutusu", "PRİM Kutusu"]]],
    // 23.12.2026 (Abdullah): Takip Gerekenler — satırlar tekrar ettiği için not TÜR başına bir tane; üçgen ilk örnekte.
    "takip-gerekenler.html": ["Takip Gerekenler", [
      ["#ilFiltreSatiri", "arama-filtre", "Arama ve Filtre"],
      ["#tgOzet", "ozet", "Takip Gereken Özeti"],
      [".tg-grup-baslik", "kademe-basligi", "Kademe Başlığı"],
      [".tg-kart", "musteri-karti", "Müşteri Kartı"],
      [".tg-kart .sr-tur", "gun-kutusu", "Gün Kutusu"]]],
    "kacan-satislar.html": ["Kaçan Satışlar", [
      ["#ilFiltreSatiri", "arama-filtre", "Arama ve Filtre"],
      [".sr-grup-baslik", "gun-basligi", "Gün Başlığı (günlük toplam)"],
      [".sr-satir.sr-kart", "islem-karti", "İşlem Kartı"],
      [".sr-kart .sr-tur", "islem-turu", "İşlem Türü Kutusu"],
      [".sr-kv--prim", "prim-kutusu", "PRİM Kutusu"]]],
    "ziyaret.html": ["Ziyaret", [
      [".ziy-takvim-kutu", "ziyaret-takvimi", "Ziyaret Takvimi"]]]
  };
  var tanim = null, gozcu = null, bekleyen = false;
  function isaretle(){
    bekleyen = false;
    if(!tanim) return;
    tanim[1].forEach(function(x){
      var e = null;
      try{ e = document.querySelector(x[0]); }catch(er){ return; }
      if(e && !e.hasAttribute("data-pn")){ e.setAttribute("data-pn", x[1]); e.setAttribute("data-pn-ad", x[2]); }
    });
    ucgenleriCiz();
  }
  function isaretleSirala(){ if(!bekleyen){ bekleyen = true; requestAnimationFrame(isaretle); } }

  function kur(sayfaAnahtari, gorunenAd){
    sayfa = String(sayfaAnahtari || "").replace(/[.#$\[\]\/]/g, "-");
    sayfaAd = gorunenAd || sayfa;
    if(window.ISTAKIP_IZINLER !== undefined && window.ISTAKIP_KIMLIK) etkinlestir();
    window.addEventListener("istakipAuthHazir", etkinlestir);
  }

  // Listede tanımlı sayfada kendiliğinden kurulur (Ana Sayfa kendi PanelNot.kur çağrısını yapar).
  var dosya = (location.pathname.split("/").pop() || "home.html");
  if(SAYFALAR[dosya]){ tanim = SAYFALAR[dosya]; kur(dosya.replace(/\.html$/, ""), tanim[0]); }

  window.PanelNot = {kur: kur, yoneticiMi: yoneticiMi};
})();
