// menu-cekmece.js — TKP.10.12.26-14:45.1818
// GÜNCELLEME (27.10.2026, Abdullah onayı — mockup7b üzerinden, 2 tur geri
// bildirim sonrası: "Okey tamamdır çok güzel olmuş onaylıyorum"): Müşteri
// mini arama sonucuna dokununca ARTIK customer.html'e hiç GİTMİYOR — bunun
// yerine AYNI yüzen panelin (.as-drawer-mini-sonuc-panel) içeriği, müşteri
// isminin hemen altında, customer.html'deki hızlı pencereyle BİREBİR aynı
// görünümde (Cari/Temas/İşlem Yap/Fatura Takip/İşlem Geçmişi/Görevlerim/
// Ürün Geçmişi/Bekleyen Ürünler) YERİNDE değişiyor — bkz. aşağıdaki
// "MÜŞTERİ HIZLI PENCERESİ" bölümü (mc* önekli, belge-render.js'teki bhp*
// bölümünün AYNI mantıkla buraya taşınmış hali — musteri-serit.js/css ve
// customer-render.js'e YİNE dokunulmadı). Panel bu moddayken standart/dar
// genişlikte (.as-drawer-mini-sonuc-panel--aksiyon, 230-280px) ve dikeyde
// kısıtlama/kaydırma OLMADAN (tüm 8 öge görünür) gösteriliyor — asıl
// arama-sonuç listesi geniş/kaydırmalı haliyle DEĞİŞMEDİ. "‹ Sonuçlara
// dön" gibi bir buton BİLEREK YOK — arama kutusuna yeniden yazmak zaten
// otomatik olarak sonuç listesine döndürüyor (calistir() her input
// olayında panели yeniden çiziyor). Rozet sayıları ReportsData o sayfada
// yüklüyse hesaplanıyor (çoğu sayfada, ör. home.html'de yüklü değil —
// graceful degrade, Belge Önizleme'deki Fatura Takip ile AYNI emsal).
// "Dönüş rotası" (weiconv2_musteri_donus_sayfa) BİLEREK ayarlanmıyor —
// drawer HER sayfadan açılabildiği için, aksiyonlardan dönüş normal
// tarayıcı geçmişiyle (zaten önceki sayfa neresiyse oraya) oluyor.
// Ayrıca DRAWER_ALT_MENULERI.musteri'deki iki satırın etiketi Abdullah'ın
// istediği metinle değiştirildi (href'ler AYNI): "Müşteri Listesi" →
// "Tüm Müşterileri Gör", "Yeni Müşteri" → "Yeni Müşteri Ekle".
// ---- ÖNCEKİ GÜNCELLEME NOTLARI (artık geçerli değil, tarihsel referans
// için bırakıldı aşağıda) ----
// GÜNCELLEME (27.10.2026, Abdullah onayı — ekran görüntüsü üzerinden):
// Müşteri mini arama sonucuna dokununca artık DOĞRUDAN customer-cari-
// kart.html'e GİTMİYOR — bunun yerine customer.html'e "?musteriAc=<id>"
// ile gidilip, oradaki GERÇEK "hızlı pencere" (hizliPencereyiAc, Cari/
// Temas/İşlem Yap/Fatura Takip/İşlem Geçmişi/Görevlerim/Ürün Geçmişi/
// Bekleyen Ürünler seçenekleriyle) otomatik açılıyor — kullanıcı oradan
// istediği işlemi seçiyor (bkz. customer-render.js'teki yeni "musteriAc"
// bloğu). Bu, hızlı pencereyi BURADA (42 sayfada paylaşılan dosyada)
// ReportsData/VadeTakip gibi ağır modüllerle yeniden inşa etmek yerine,
// GERÇEK ve TEK yerdeki kodu aynen çağırtan "?ac=" deseninin (bkz.
// urun-arama.js ?ac=hit/yeniurun/hesapla) bir devamı.
// GÜNCELLEME (27.10.2026, Abdullah onayı — mockup5 üzerinden, 5 tur geri
// bildirim sonrası: "Ok tmm kodlayalım") — "Ürün" ve "Müşteri" satırlarına,
// etiketin hemen yanında DOĞRUDAN yazılabilen bir mini arama kutusu
// eklendi (bkz. "MİNİ ARAMA" bölümü aşağıda). Yazılan sorguya göre ayrı,
// yüzen bir sonuç penceresinde (altMenuAc'ın "yana açılan panel"iyle AYNI
// konumlandırma dili, ama bu sefer kutunun altında) gerçek Ürün Bul /
// Müşteri Listesi satırları gösterilir; bir sonuca dokununca normal
// akıştaki SAME hedefe gidilir — "Ürün Bul sayfasına gidip orada ara"
// ara adımı atlanır. ProductData/CustomerData bu dosyanın yüklendiği
// HER sayfada mevcut DEĞİL (ikisi de sadece bir alt küme sayfada
// yükleniyor) — bu yüzden ilk kullanımda (ilk odaklanma/yazma) GEREKEN
// modül dinamik <script> ile BİR KEZ eklenir (zaten o sayfada yüklüyse
// hiç dokunulmaz). İki varsayım, kullanıcıya KODLAMA TESLİMİNDE açıkça
// not edilecek: "M-1234 formatı" talebi bu özelliğin KENDİ tasarımıyla
// karşılanıyor, diğer sayfalara YAYILMADI. (Müşteri sonucuna dokununca
// NE olacağı 27.10.2026'da yukarıdaki güncellemeyle netleşti: hızlı
// pencere açılıyor, doğrudan Cari Kart'a gidilmiyor.)
// GÜNCELLEME (26.10.2026, Abdullah onayı) — "Bakiyedeki Ürünler" etiketi,
// bu ekranın "tamamen bekleyen" + "kısmi bakiyede" ürünleri BİRLİKTE
// gösterdiğini daha net yansıtsın diye "Bakiye ve Bekleyen Ürünler" olarak
// değiştirildi (davranış/liste AYNI — sadece etiket).
// GÜNCELLEME (26.10.2026, Abdullah onayı — mockup üzerinden: "Ok süper
// kodlayalım onaylıyorum") — "Araç KM" satırının altına, en son girilen
// günün tarihi + km'si küçük bir durum satırı olarak eklendi (bkz.
// mcAracKmDurumunuGetir / mcOgeHtml altındaki "aracKmDurum" dalı). Bu
// durum SADECE "kmTakip" Firebase düğümünden TEK SEFERLİK (.once) okunur
// — km-data.js'in TAMAMI (ödeme/çarpan/hak/not için 4 ayrı SÜREKLİ
// dinleyici daha) bilerek buraya dahil edilmedi, çünkü bu dosya ~42
// sayfanın HEPSİNDE yükleniyor ve o kadar sayfada 5 kalıcı dinleyici
// başlatmak gereksiz yük olurdu. firebase SDK + app init zaten her
// sayfada auth.js ile (menu-cekmece.js'ten ÖNCE) hazır oluyor.
// ============================================================================
// MENÜ ÇEKMECESİ — TÜM SAYFALARDA PAYLAŞILAN TEK KAYNAK (23.10.2026,
// Abdullah'ın isteğiyle — mockup onaylandı: "Okey tamam kodlayalım").
// ----------------------------------------------------------------------------
// Bu dosyadan ÖNCE sadece home.html'e özel (home-render.js içinde) olan
// çekmece aç/kapat + "yana açılan alt menü" mantığı artık BURADA, tek
// yerde — hem home.html hem diğer ~43 sayfa AYNI kodu kullanıyor.
//
// NEDEN BU DOSYA VAR (23.10.2026'daki HİT/YENİ CSS hatasının dersi):
// Aynı mantığın birden fazla dosyada kopyalanması ileride birbirinden
// sapar ve fark edilmesi zor hatalara yol açar. Çekmece HER sayfada
// AYNI davransın diye bu kod TEK yerde tutuluyor; yarın bir satır/izin
// eklemek/değiştirmek gerekirse SADECE bu dosya değişir.
//
// İZİN FİLTRELEME MANTIĞI:
// MC_OGELER tablosundaki her satır, o çekmece satırının hangi izin
// anahtar(lar)ına bağlı olduğunu tanımlar. Kullanıcının (auth.js'teki
// window.izinVarMi ile) o anahtarlardan EN AZ BİRİNE sahip olması
// yeterli — örn. "Raporlar" kategorisi, altındaki 6 alt sayfadan
// herhangi birine izni varsa açık görünür (kilitli değil). Bu, admin/
// kısıtlanmamış hesaplarda (window.ISTAKIP_IZINLER null/undefined)
// izinVarMi() zaten her zaman true döndüğü için HİÇBİR DAVRANIŞ
// DEĞİŞİKLİĞİ yaratmaz — sadece kısıtlı çalışanlarda devreye girer.
//
// ÖNEMLİ — ZAMANLAMA: izinler (window.ISTAKIP_IZINLER) sayfa yüklenir
// yüklenmez değil, Firebase'den auth.js çözdükten SONRA hazır olur —
// auth.js bunu "istakipAuthHazir" custom event'iyle bildirir (tüm
// sayfalarda zaten kullanılan, kanıtlanmış bir desen). Çekmece İÇERİĞİ
// (kilitli/açık satırlar) bu event geldiğinde oluşturulur; açma/kapama
// gibi tıklama bağlamaları ise sayfa yüklenir yüklenmez (DOMContentLoaded)
// yapılabilir çünkü onlar izinden bağımsızdır.
// ============================================================================

// ---------- ÇEKMECE SATIRLARI TABLOSU ----------
// anahtarlar: bu satırın AÇIK sayılması için izinVarMi() ile kontrol
//   edilecek anahtarlar — herhangi biri geçerse satır açık (kilitli değil).
// href: doğrudan bağlantı (altMenu YOKSA).
// altMenu: DRAWER_ALT_MENULERI'ndeki anahtar (tıklayınca yana panel açılır).
// MÜŞTERİ PENCERESİ YÜKLEYİCİSİ (02.12.2026): ikon-svg.js → musteri-serit.js → musteri-pencere.js sırayla (hangisi yoksa).
// Üç sayfa (customer / belge / menü çekmecesi) aynı yükleyiciyi kullanır — sürüm damgası TEK yerde.
window.MusteriPencereYukle = function(tamam, hata){
  var D = "TKP.10.12.26-14:45.1818";
  var adimlar = [["IkonSvg", "ikon-svg.js"], ["MusteriSeridi", "musteri-serit.js"], ["MusteriPencere", "musteri-pencere.js"]];
  (function sira(i){
    if(i >= adimlar.length){ try{ tamam(); }catch(e){ if(typeof hata === "function") hata(e); } return; }
    if(typeof window[adimlar[i][0]] !== "undefined"){ sira(i + 1); return; }
    var s = document.createElement("script");
    s.src = adimlar[i][1] + "?v=" + D;
    s.onload = function(){ sira(i + 1); };
    s.onerror = function(){ if(typeof hata === "function") hata(); };
    document.body.appendChild(s);
  })(0);
};

var MC_OGELER = [
  // 30.11.2026 (üst açılır menü): her satırın tur'u yeni panelde nerede çizileceğini belirler —
  //   "arama" = tam genişlik arama satırı (sol ▾ = alt menü), "tus" = 3'lü tuş ızgarası, "km" = KM kartı.
  //   ikon = MC_MENU_IKON anahtarı. İzin kuralları (anahtarlar/miniAramaIzin) AYNEN korundu.
  //   "Marka Karşılaştırma" etiketi Abdullah'ın tasarımındaki gibi "Karşılaştırma Tablosu" oldu (href aynı).
  { anahtarlar: ["sepet", "hesapla", "urunBul"], tur: "arama", ikon: "urun", etiket: "Ürün", yer: "Ürün Arama Motoru…", altMenu: "urun", miniArama: "urun", miniAramaIzin: "sepetAramaGoster" },
  { anahtarlar: ["musteriBul"], tur: "arama", ikon: "musteri", etiket: "Müşteri", yer: "Müşteri Arama Motoru…", altMenu: "musteri", miniArama: "musteri" },
  { anahtarlar: ["islemGecmisi", "hareketler"], tur: "tus", ikon: "son", etiket: "Son İşlemler", href: "son-islemler.html" },
  { anahtarlar: ["markaKarsilastirma"], tur: "tus", ikon: "kars", etiket: "Karşılaştırma Tablosu", href: "marka-karsilastirma.html" },
  { anahtarlar: ["raporlar", "takipGerekenler"], tur: "tus", ikon: "rap", etiket: "Raporlar", altMenu: "raporlar" },
  // 06.12.2026 (Abdullah isteği): "Ödeme Takip" tuşu menüden kalktı (Ana Sayfa > Ziyaret ve Ödeme Takip'ten açılıyor);
  // Araç KM geniş kart yerine onun yerine, 3'lü ızgarada tuş olarak (son kayıt altında küçük satır).
  { anahtarlar: ["kmTakip"], tur: "km", etiket: "Araç KM", altMenu: "arackm", aracKmDurum: true },
  { anahtarlar: ["maasHesaplama", "netMaasHesaplama", "avansTakibi", "odenebilirKomisyon"], tur: "tus", ikon: "kisisel", etiket: "Kişisel", altMenu: "kisisel" }
];
var MC_ANASAYFA_ANAHTAR = "anaSayfa";

// Menü içi "yana açılan" alt menü paneli tanımları — eskiden sadece
// home-render.js'de vardı (home.html'e özeldi), şimdi buraya taşındı ki
// her sayfa aynı panele aynı şekilde erişsin.
var DRAWER_ALT_MENULERI = {
  raporlar: {
    baslik: "Raporlar", ikon:"📊",
    ogeler: [
      {ikon:"📊", etiket:"İstatistikler", href:"reports.html", izin:"raporlar"},
      {ikon:"⚠️", etiket:"Takip Gerekenler", href:"takip-gerekenler.html", izin:"takipGerekenler"},
      {ikon:"📦", etiket: TipEtiket.kisa.stok + " ve " + TipEtiket.kisa.bakiye, href:"bakiye-urunler.html", izin:"raporlar"}
    ]
  },
  musteri: {
    baslik: "Müşteri", ikon:"👥",
    ogeler: [
      {ikon:"📋", etiket:"Tüm Müşterileri Gör", href:"customer.html"},
      {ikon:"➕", etiket:"Yeni Müşteri Ekle", href:"customer-add.html", sinif:"as-drawer-altmenu-oge--yesil", izin:"musteriKaydet"}
    ]
  },
  // EKLENDİ (26.10.2026, Abdullah onayı — mockup üzerinden): "Ürün Bul"
  // satırının artık açtığı alt menü. "Hit Ürünler"/"Yeni Ürün Ekle" cart.
  // html'e "?ac=hit" / "?ac=yeniurun" ile gidiyor — customer-render.js'in
  // "?ac=fatura/urun" deseniyle AYNI mantık: cart.html kendi
  // DOMContentLoaded'ında bu parametreyi okuyup ilgili paneli otomatik
  // açıyor (bkz. urun-arama.js).
  urun: {
    baslik: "Ürün", ikon:"📦",
    ogeler: [
      {ikon:"🔍", etiket:"Ürün Bul", href:"cart.html"},
      {ikon:"🔥", etiket:"Hit Ürünler", href:"cart.html?ac=hit", ince:"sepetHitGoster"},
      {ikon:"➕", etiket:"Ekstra Ürün Ekle", href:"cart.html?ac=yeniurun", sinif:"as-drawer-altmenu-oge--yesil", ince:"sepetYeniUrunGoster"}
    ]
  },
  // DEĞİŞİKLİK (02.11.2026, Abdullah onayı — mockup üzerinden): "Kişisel"
  // artık ayrı bir sayfaya (kisisel.html → maas-menu.html) gitmiyor; Raporlar
  // gibi küçük açılır pencere. izin: öğenin görünmesi için gereken izin
  // anahtarı (kısıtlı çalışan izni olmayan öğeyi görmez; sayfa erişimi
  // auth.js'te ayrıca korunmaya devam eder).
  kisisel: {
    baslik: "Kişisel", ikon:"👤",
    ogeler: [
      {ikon:"💵", etiket:"Maaş Hesapla", href:"maas-hesaplama.html", izin:"maasHesaplama"},
      {ikon:"🧾", etiket:"Avans Giriş", href:"avans-takibi.html", izin:"avansTakibi"},
      // EKLENDİ (02.11.2026, Abdullah: "ÖDE.KOM kısaltma etiketi ile") —
      // Ödenebilir Komisyon / prim hesaplama sayfası.
      {ikon:"🎯", etiket:"ÖDE.KOM", href:"odenebilir-komisyon.html", izin:"odenebilirKomisyon"}
    ]
  },
  arackm: {
    baslik: "Araç KM", ikon:"🚗",
    ogeler: [
      {ikon:"🚗", etiket:"Günlük KM", href:"km.html"},
      {ikon:"📋", etiket:"Aylık KM / Excel", href:"km-kayitlar.html"},
      {ikon:"💳", etiket:"Yıllık KM Ödeme", href:"yillik-km-odeme.html"}
    ]
  }
};

// ---------- ARAÇ KM DURUM ETİKETİ (26.10.2026) ----------
// km-data.js'teki sonKayitliGunAnahtari() ile AYNI mantık (en son km
// girilmiş günü bulur — "dün" değil, kronolojik olarak en son kayıtlı
// gün), burada bağımsız/küçük bir kopyası — km-data.js'in TAMAMINI
// yüklemeden. mcAracKmDurumMetni null ise (hiç kayıt yoksa) satır eski
// haliyle (tek satır) görünür.
var AY_ADLARI_KISA_MC = ["", "Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
var mcAracKmDurumMetni = null;   // 30.11.2026: artık {tarih:"26.11.2026", saat:"17:24", km:"86.430"} nesnesi (veya null)

function mcAracKmDurumunuGetir(){
  try{
    firebase.database().ref("kmTakip").once("value").then(function(snap){
      var kayitlar = snap.val() || {};
      var enSonAnahtar = null;
      Object.keys(kayitlar).forEach(function(k){
        var kayit = kayitlar[k];
        if(!kayit || kayit.km===undefined || kayit.km===null || kayit.km==="") return;
        if(!enSonAnahtar || k > enSonAnahtar) enSonAnahtar = k;
      });
      if(enSonAnahtar){
        var parcalar = enSonAnahtar.split("-");
        var tarihMetni = String(parseInt(parcalar[2], 10)).padStart(2, "0") + "." + String(parseInt(parcalar[1], 10)).padStart(2, "0") + "." + parcalar[0];
        var kmMetni = Number(kayitlar[enSonAnahtar].km).toLocaleString("tr-TR");
        var saat = String(kayitlar[enSonAnahtar].saat || "");
        mcAracKmDurumMetni = { tarih: tarihMetni, saat: /^\d{1,2}:\d{2}$/.test(saat) ? saat : "", km: kmMetni };
      } else {
        mcAracKmDurumMetni = null;
      }
      mcDrawerListesiOlustur();
    }).catch(function(err){ console.error("Araç KM durumu okunamadı:", err); });
  }catch(e){}
}

// ============================================================================
// MİNİ ARAMA (27.10.2026, Abdullah onayı — mockup5 üzerinden: "Ok tmm
// kodlayalım") — "Ürün"/"Müşteri" etiketlerinin yanındaki inline arama
// kutuları. TEK bir paylaşılan yüzen sonuç paneli (altMenuAc'ın "yana
// açılan panel"iyle AYNI konumlandırma/kapanma dili) hangi kutu aktifse
// onun altına konumlanır ve içeriği o kutunun türüne (ürün/müşteri) göre
// yeniden çizilir.
//
// VERİ YÜKLEME: ProductData/CustomerData bu dosyanın yüklendiği 42
// sayfanın SADECE bir kısmında zaten var. İlk kullanımda (ilk odaklanma)
// eksikse dinamik <script> ile BİR KEZ eklenir (zaten varsa dokunulmaz) —
// km-data.js için Araç KM durumu eklenirken benimsenen "sıfır maliyet, ta
// kullanılana kadar" ilkesiyle AYNI. NOT: aşağıdaki iki ?v= numarası bu
// dosyaya ELLE kopyalanmıştır — product-data.js/customer-data.js ileride
// güncellenirse buradaki numaralar da elle güncellenmeli (aksi halde
// işlevi BOZMAZ, sadece tarayıcı önbellek numarası eskir).
// ============================================================================
var mcMiniAramaPanel = null;
var mcMiniAramaAktifInput = null;
var mcUrunModulYukleniyor = false;
var mcUrunModulBekleyenler = [];
var mcMusteriModulYukleniyor = false;
var mcMusteriModulBekleyenler = [];
var mcUrunDinleyiciBagliMi = false;
var mcMusteriDinleyiciBagliMi = false;

// Katalog/müşteri listesi Firebase'den ASENKRON gelir — modül script'i
// yüklenir yüklenmez (onload) veri henüz gelmemiş olabilir (ProductData.
// ara("...") o an 0 sonuç döner). urun-arama.js'teki gerçek sayfanın
// ProductData.katalogDegistiginde(uaSonuclariCiz) deseniyle AYNI şekilde,
// veri geldiğinde panel kendiliğinden yeniden çizilsin diye BİR KEZ
// dinleyici bağlanır (modül zaten DOM'da varsa da, yeni yüklendiyse de).
function mcUrunDinleyiciyiBagla(){
  if(mcUrunDinleyiciBagliMi) return;
  mcUrunDinleyiciBagliMi = true;
  ProductData.katalogDegistiginde(function(){ mcMiniAramaYenidenCiz("urun"); });
  // Ürün grubu sayıları veri gelince güncellenir (urun-grup.js).
  ProductData.katalogDegistiginde(function(){ if(typeof UrunGrup !== "undefined") UrunGrup.yenile(); });
}
function mcMusteriDinleyiciyiBagla(){
  if(mcMusteriDinleyiciBagliMi) return;
  mcMusteriDinleyiciBagliMi = true;
  CustomerData.listeDegistiginde(function(){ mcMiniAramaYenidenCiz("musteri"); });
}
// Şu an EKRANDA AÇIK olan panel, hâlâ aynı tür + aynı (boş olmayan) kutu
// aktifken veri değiştiğinde yeniden çizilir — kapalıyken veya başka bir
// kutuya geçilmişken sessizce atlanır.
function mcMiniAramaYenidenCiz(tur){
  if(!mcMiniAramaAktifInput || !mcMiniAramaPanel || mcMiniAramaPanel.hidden) return;
  if(mcMiniAramaAktifInput.getAttribute("data-mini-arama") !== tur) return;
  if(!mcAramaDoluMu(mcMiniAramaAktifInput)) return;
  // Hızlı pencere (aksiyon) açıkken arka planda veri değişse bile üzerine
  // YAZILMAZ — kullanıcı o an bir müşterinin işlem menüsüne bakıyor olabilir.
  if(tur === "musteri" && mcMusteriAksiyonGosteriliyorMu) return;
  if(tur === "urun"){ mcUrunSonuclariniCiz(mcMiniAramaAktifInput.value, mcMiniAramaPanel); }
  else { mcMusteriSonuclariniCiz(mcMiniAramaAktifInput.value, mcMiniAramaPanel); }
  mcMiniSonucKonumla(mcMiniAramaAktifInput);
}

// "İlçe / İL" konum metni (03.11.2026) — tek kaynak CustomerData.konumMetni.
function mcKonum(m){
  if(typeof CustomerData !== "undefined" && CustomerData.konumEtiket) return CustomerData.konumEtiket(m);   // 10.12.2026: "İLÇE - İL"
  if(typeof CustomerData !== "undefined" && CustomerData.konumMetni) return CustomerData.konumMetni(m);
  return m ? [m.sehir, m.il].filter(Boolean).join(" / ") : "";
}
function mcHtmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function mcUrunModulunuYukle(hazirOlunca){
  if(typeof ProductData !== "undefined"){ mcUrunDinleyiciyiBagla(); hazirOlunca(); return; }
  mcUrunModulBekleyenler.push(hazirOlunca);
  if(mcUrunModulYukleniyor) return;
  mcUrunModulYukleniyor = true;
  var s = document.createElement("script");
  s.src = "product-data.js?v=TKP.10.12.26-10:29.1811";
  s.onload = function(){
    mcUrunDinleyiciyiBagla();
    mcUrunModulBekleyenler.forEach(function(fn){ fn(); });
    mcUrunModulBekleyenler = [];
  };
  s.onerror = function(){
    mcUrunModulYukleniyor = false;
    mcUrunModulBekleyenler = [];
    if(typeof hataGoster === "function") hataGoster("Ürün arama modülü yüklenemedi.");
  };
  document.body.appendChild(s);
}

// Son işlem satırları için ReportsData (her sayfada yüklü değil): müşteri araması ilk kullanıldığında tembel yüklenir.
// Yüklenemezse arama yine çalışır, sadece işlem satırları çıkmaz.
var mcRaporBekleyenler = [], mcRaporYukleniyor = false;
var mcRaporDinleyiciBagliMi = false;
function mcRaporDinleyiciyiBagla(){
  // Arşiv Firebase'den geç gelirse (sayfa kendi ReportsData'sını yüklemediyse) açık müşteri listesi yeniden çizilir.
  if(mcRaporDinleyiciBagliMi || typeof ReportsData === "undefined" || !ReportsData.arsivDegistiginde) return;
  mcRaporDinleyiciBagliMi = true;
  ReportsData.arsivDegistiginde(function(){ mcMiniAramaYenidenCiz("musteri"); });
}
function mcRaporModulunuYukle(hazirOlunca){
  if(typeof ReportsData !== "undefined"){ mcRaporDinleyiciyiBagla(); hazirOlunca(); return; }
  mcRaporBekleyenler.push(hazirOlunca);
  if(mcRaporYukleniyor) return;
  mcRaporYukleniyor = true;
  function bitir(){
    mcRaporYukleniyor = false;
    mcRaporDinleyiciyiBagla();
    var liste = mcRaporBekleyenler; mcRaporBekleyenler = [];
    liste.forEach(function(fn){ try{ fn(); }catch(e){} });
  }
  var s = document.createElement("script");
  s.src = "reports-data.js?v=TKP.07.12.26-01:01.1759";
  s.onload = bitir;
  s.onerror = bitir;
  document.body.appendChild(s);
}

function mcMusteriModulunuYukle(hazirOlunca){
  if(typeof CustomerData !== "undefined"){ mcMusteriDinleyiciyiBagla(); hazirOlunca(); return; }
  mcMusteriModulBekleyenler.push(hazirOlunca);
  if(mcMusteriModulYukleniyor) return;
  mcMusteriModulYukleniyor = true;
  var s = document.createElement("script");
  s.src = "customer-data.js?v=TKP.10.12.26-14:17.1817";
  s.onload = function(){
    mcMusteriDinleyiciyiBagla();
    mcMusteriModulBekleyenler.forEach(function(fn){ fn(); });
    mcMusteriModulBekleyenler = [];
  };
  s.onerror = function(){
    mcMusteriModulYukleniyor = false;
    mcMusteriModulBekleyenler = [];
    if(typeof hataGoster === "function") hataGoster("Müşteri arama modülü yüklenemedi.");
  };
  document.body.appendChild(s);
}

// 08.12.2026: ürün kutusunda grup seçiliyse kutu boşken de liste açılır.
function mcAramaDoluMu(inp){
  if(!inp) return false;
  if(inp.value.trim().length > 0) return true;
  return inp.getAttribute("data-mini-arama") === "urun" && typeof UrunGrup !== "undefined" && !!UrunGrup.secili();
}
var mcUrunGrupYukleniyor = false;
function mcUrunGrupKur(){
  var kap = document.getElementById("mcUrunGrup");
  if(!kap) return;
  if(typeof UrunGrup === "undefined"){
    if(mcUrunGrupYukleniyor) return;
    mcUrunGrupYukleniyor = true;
    var s = document.createElement("script");
    s.src = "urun-grup.js?v=TKP.08.12.26-22:11.1791";
    s.onload = function(){ mcUrunGrupYukleniyor = false; mcUrunGrupKur(); };
    s.onerror = function(){ mcUrunGrupYukleniyor = false; kap.hidden = true; };
    document.body.appendChild(s);
    return;
  }
  if(kap.getAttribute("data-ug-kurulu")) return;
  kap.setAttribute("data-ug-kurulu", "1");
  UrunGrup.kutuKur(kap, {
    acilinca: function(){ mcMiniSonucKapat(); },
    veriGerek: function(cb){ mcUrunModulunuYukle(cb); }
  });
  if(!mcUrunGrupDinleyiciVar){
    mcUrunGrupDinleyiciVar = true;
    UrunGrup.degistiginde(mcUrunGrupDegisti);
  }
}
var mcUrunGrupDinleyiciVar = false;
// Grup değişince: kutu doluysa ya da grup seçiliyse sonuç penceresi grup panelinin altında açılır; ikisi de boşsa kapanır.
function mcUrunGrupDegisti(){
  var inp = document.querySelector("#asDrawerListe .mm-ara--urun .mm-ara-input");
  if(!inp || inp.disabled) return;
  if(!mcAramaDoluMu(inp)){ if(mcMiniAramaAktifInput === inp) mcMiniSonucKapat(); return; }
  mcUrunModulunuYukle(function(){
    var panel = mcMiniSonucPaneliOlustur();
    mcMiniAramaAktifInput = inp;
    panel.hidden = false;
    mcUrunSonuclariniCiz(inp.value, panel);
    mcMiniSonucKonumla(inp);
  });
}

function mcMiniSonucPaneliOlustur(){
  if(mcMiniAramaPanel) return mcMiniAramaPanel;
  var panel = document.createElement("div");
  panel.className = "as-drawer-mini-sonuc-panel";
  panel.id = "asDrawerMiniSonucPanel";
  panel.hidden = true;
  var ustKap = document.getElementById("asDrawerOverlay") || document.body;
  ustKap.appendChild(panel);
  mcMiniAramaPanel = panel;
  return panel;
}

function mcMiniSonucKapat(){
  if(mcMiniAramaPanel){
    mcMiniAramaPanel.hidden = true;
    mcMiniAramaPanel.classList.remove("as-drawer-mini-sonuc-panel--aksiyon");
  }
  mcMiniAramaAktifInput = null;
  mcMusteriAksiyonGosteriliyorMu = false;
  mcMusteriAcikKisi = null;
  var tipMenu = document.getElementById("mcMusteriTipMenu");
  if(tipMenu) tipMenu.hidden = true;
}

// Sonuç paneli, ilgili arama satırının (.mm-ara) hemen altına, menü panelinin sol kenarıyla hizalı açılır.
function mcMiniSonucKonumla(input){
  var panel = mcMiniAramaPanel; if(!panel || !input) return;
  var satir = (input.closest && input.closest(".mm-ara")) || input;
  var ugAlt = satir.nextElementSibling;
  if(ugAlt && ugAlt.classList && ugAlt.classList.contains("ug-kap") && ugAlt.offsetHeight) satir = ugAlt;
  var sr = satir.getBoundingClientRect();
  var vw = window.innerWidth, vh = window.innerHeight;
  var aksiyon = panel.classList.contains("as-drawer-mini-sonuc-panel--aksiyon");
  panel.style.transform = "none";
  if(aksiyon){
    // Müşteri işlem penceresi: arama satırının altında, yatayda ortalı; sığmazsa menünün üst kenarına (üst barın altına) kadar yukarı çıkar.
    var w = Math.min(300, vw - 16);
    panel.style.setProperty("width", w + "px", "important");
    var barAlt = parseInt((document.getElementById("asDrawerOverlay") || {style:{}}).style.top, 10) || 0;
    var h = panel.offsetHeight;
    var ust = sr.bottom + 6;
    if(ust + h > vh - 8) ust = Math.max(barAlt + 8, vh - h - 8);
    panel.style.left = Math.max(8, (vw - w) / 2) + "px";
    panel.style.top = ust + "px";
    panel.style.setProperty("max-height", Math.max(160, vh - ust - 8) + "px", "important");
    return;
  }
  // 03.12.2026 (Abdullah onayı — "Öneri 1"): sonuç listesi kenardan kenara, arama satırının hemen altından başlar.
  panel.style.removeProperty("width");
  panel.style.left = "0px";
  panel.style.width = vw + "px";
  var ust2 = sr.bottom + 8; // 08.12.2026: menüdeki bütün boşluklar gibi 8px
  panel.style.top = ust2 + "px";
  panel.style.maxHeight = Math.max(140, vh - ust2) + "px";
}

// ---- Ürün sonuçları: urun-arama.js uaSonuclariCiz ile AYNI satır/izin
// mantığı (sepetWebAc/sepetHesaplaAc), sadece 30 değil 8 sonuçla sınırlı
// (küçük yüzen pencere) ve HESAPLA butonu yerine kısaltılmış "HESAP". ----
// EKLENDİ (03.12.2026, Abdullah isteği): arama motorunda katalog düğmesi. Katalog kodu tüm sayfalara
// statik yüklenmez; ürün sonucu ilk kez çizilince (izin varsa) bir kez tembel yüklenir.
var mcKatalogSozu = null;
function mcKatalogYukle(){
  if(mcKatalogSozu) return mcKatalogSozu;
  var D = "TKP.05.12.26-20:39.1724";
  mcKatalogSozu = new Promise(function(coz){
    if(typeof KatalogData !== "undefined" && typeof KatalogGoruntuleyici !== "undefined"){ coz(); return; }
    if(!document.getElementById("katalogGoruntuleyiciCss")){
      var l = document.createElement("link"); l.id = "katalogGoruntuleyiciCss"; l.rel = "stylesheet"; l.href = "katalog-goruntuleyici.css?v=" + D;
      document.head.appendChild(l);
    }
    var adimlar = [["KatalogData", "katalog-data.js"], ["KatalogGoruntuleyici", "katalog-goruntuleyici.js"]];
    (function sira(i){
      if(i >= adimlar.length){ coz(); return; }
      if(typeof window[adimlar[i][0]] !== "undefined"){ sira(i + 1); return; }
      var s = document.createElement("script");
      s.src = adimlar[i][1] + "?v=" + D;
      s.onload = function(){ sira(i + 1); };
      s.onerror = function(){ coz(); };
      document.body.appendChild(s);
    })(0);
  });
  return mcKatalogSozu;
}
// 07.12.2026: Ürün seçenek penceresi (urun-secenek.js) — her sayfada menü aramasından açılabilsin diye
// gerekirse dosya burada yüklenir (sayfa kendisi yüklemediyse).
var mcUrunSecenekSozu = null;
function mcUrunSecenekYukle(){
  if(typeof UrunSecenek !== "undefined") return Promise.resolve();
  if(mcUrunSecenekSozu) return mcUrunSecenekSozu;
  mcUrunSecenekSozu = new Promise(function(coz){
    var s = document.createElement("script");
    s.src = "urun-secenek.js?v=TKP.10.12.26-09:59.1809";
    s.onload = function(){ coz(); };
    s.onerror = function(){ mcUrunSecenekSozu = null; coz(); };
    document.body.appendChild(s);
  });
  return mcUrunSecenekSozu;
}
function mcUrunSecenekAc(bilgi){
  mcUrunSecenekYukle().then(function(){
    if(typeof UrunSecenek !== "undefined") UrunSecenek.ac(bilgi);
  });
}
function mcKatalogDugmesi(bilgi, katVar, idx){
  if(!katVar || bilgi.ekstra) return "";
  var e = null;
  try{ e = KatalogData.eslestir({ad:bilgi.ad, berta:bilgi.berta, abas:bilgi.abas}); }catch(err){ e = null; }
  if(!e) return "";
  return "<button type='button' class='kat-ac-btn" + (e.yontem === "ABAS" ? "" : " kat-ac-btn--isim") + "' data-idx='" + idx + "' title='Katalog sayfasını aç' aria-label='Katalog sayfa " + e.sayfalar[0] + " — aç'>📖 s." + e.sayfalar[0] + "</button>";
}

function mcUrunSonuclariniCiz(q, panel, katalogTekrar){
  var webAcVarMi = window.izinVarMi("sepetWebAc");
  var katIzin = window.izinVarMi("sepetKatalogAc");
  var katVar = katIzin && (typeof KatalogData !== "undefined") && (typeof KatalogGoruntuleyici !== "undefined") && KatalogData.hazirMi();
  if(katIzin && !katalogTekrar && !katVar){
    // katalog kodu/indeksi henüz yok → arka planda yükle, hazır olunca (aynı arama hâlâ açıksa) bir kez yeniden çiz
    panel.setAttribute("data-kat-q", q);
    mcKatalogYukle().then(function(){ return (typeof KatalogData !== "undefined") ? KatalogData.ilkYukleme : null; }).then(function(){
      if(typeof KatalogData !== "undefined" && KatalogData.hazirMi() && panel.getAttribute("data-kat-q") === q && panel.isConnected) mcUrunSonuclariniCiz(q, panel, true);
    });
  }
  var hesaplaVarMi = window.izinVarMi("sepetHesaplaAc");
  // 07.12.2026 (Abdullah onayı): ürüne dokununca ÜRÜN SEÇENEK penceresi (urun-secenek.js):
  // 🌐 Web · 📖 Katalog · 📄 TDS. Kartlardaki "📖 s.N" etiketi kaldırıldı (pencereye taşındı).
  var secenekVarMi = webAcVarMi || katIzin || window.izinVarMi("sepetTdsAc") !== false;
  var grupSecili = (typeof UrunGrup !== "undefined") && UrunGrup.secili();
  var sonuclar = ProductData.ara(q);
  if(grupSecili) sonuclar = UrunGrup.suz(sonuclar);
  // Grup seçiliyse grubun tamamı (en çok 200) listelenir; değilse eskisi gibi ilk 8.
  sonuclar = sonuclar.slice(0, grupSecili ? 200 : 8);
  if(sonuclar.length === 0){
    panel.innerHTML = "<p class='as-drawer-mini-bos'>" + (grupSecili ? "Bu grupta sonuç bulunamadı." : "Sonuç bulunamadı.") + "</p>";
    return;
  }
  panel.classList.remove("as-drawer-mini-sonuc-panel--musteri");
  panel.classList.add("as-drawer-mini-sonuc-panel--urun");
  // 03.12.2026 (Abdullah onayı — "Öneri 1"): her ürün BEYAZ bir kart; liste zemini arama motorunun mavisi.
  var html = "<div class='mc-liste'>";
  for(var i=0;i<sonuclar.length;i++){
    var idx = sonuclar[i].idx;
    var bilgi = ProductData.urunBilgisi(sonuclar[i].item);
    html += "<div class='mc-kart mc-urun'>"
      + "<div class='product-cell" + (secenekVarMi && !bilgi.ekstra ? " product-cell--tikla" : "") + "' data-idx='" + idx + "' title='" + (secenekVarMi && !bilgi.ekstra ? "dokununca Web / Katalog / TDS seçenekleri açılır" : "") + "'>"
      + "<div class='tablo-kod'><span class='kod-blok kod-blok--b'><span class='kod-harf'>B</span> " + mcHtmlEsc(bilgi.berta||"-") + "</span> <span class='kod-blok kod-blok--a'><span class='kod-harf'>A</span> " + mcHtmlEsc(bilgi.abas||"-") + "</span></div>"
      + "<div class='urun-adi'>" + mcHtmlEsc(bilgi.ad) + "</div>"
      + "</div>"
      + "<div class='urun-islem-grup'>"
      + "<span class='urun-fiyat-yazi'>" + bilgi.fiyat.toFixed(2) + " €</span>"
      + (hesaplaVarMi ? "<button class='btn-hesapla-ac' data-idx='" + idx + "' title='Seç ve Hesapla' aria-label='Seç ve Hesapla'>SEÇ VE<br>HESAPLA</button>" : "")
      + "</div>"
      + "</div>";
  }
  html += "</div>";
  panel.innerHTML = html;

  if(katVar){
    panel.querySelectorAll(".kat-ac-btn").forEach(function(btn){
      var dur = function(e){ e.stopPropagation(); };
      btn.addEventListener("touchstart", dur, {passive: true});
      btn.addEventListener("mousedown", dur);
      btn.addEventListener("pointerdown", dur);
      btn.onclick = function(e){
        e.stopPropagation();
        var realIdx = parseInt(this.getAttribute("data-idx"), 10);
        var s = sonuclar.find(function(sn){ return sn.idx===realIdx; });
        if(!s) return;
        var bilgi = ProductData.urunBilgisi(s.item);
        try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(er){}
        KatalogGoruntuleyici.ac({ad:bilgi.ad, berta:bilgi.berta, abas:bilgi.abas});
      };
    });
  }
  if(secenekVarMi){
    panel.querySelectorAll(".product-cell--tikla").forEach(function(td){
      td.onclick = function(){
        var realIdx = parseInt(this.getAttribute("data-idx"), 10);
        var s = sonuclar.find(function(sn){ return sn.idx===realIdx; });
        if(!s) return;
        mcUrunSecenekAc(ProductData.urunBilgisi(s.item));
      };
    });
  }
  if(hesaplaVarMi){
    panel.querySelectorAll(".btn-hesapla-ac").forEach(function(btn){
      btn.onclick = function(e){
        e.stopPropagation();
        var realIdx = parseInt(this.getAttribute("data-idx"), 10);
        var s = sonuclar.find(function(sn){ return sn.idx===realIdx; });
        if(!s) return;
        var bilgi = ProductData.urunBilgisi(s.item);
        var kod = bilgi.abas || bilgi.berta || "";
        // cart.html kendi DOMContentLoaded'ında "?ac=hesapla&kod=..."
        // parametresini okuyup Hesapla popup'ını otomatik açar (bkz.
        // urun-arama.js — "?ac=hit"/"?ac=yeniurun" İLE AYNI desen).
        mcSayfayaGec("cart.html?ac=hesapla&kod=" + encodeURIComponent(kod));
      };
    });
  }
}

// ---- Müşteri sonuçları: customer-render.js listeyiCiz ile AYNI satır
// markup'ı (.musteri-karti grid). Rozet/tarih sütunu SADECE o sayfada
// ReportsData zaten yüklüyse hesaplanır (home.html gibi bazı sayfalarda
// yok) — yoksa customer-render.js'teki "işlem yok" durumuyla (—) AYNI
// şekilde nötr gösterilir; bu özellik için reports-data.js'i TÜM 42
// sayfaya ekstra yüklemek kapsam dışı tutuldu. ----
var MC_MUSTERI_TIP_ROZET = {
  numune:   {kisa:TipEtiket.kisa.numune, bg:"#FFF0D9", fg:"#b7601f"},
  teklif:   {kisa:TipEtiket.kisa.teklif, bg:"#DDF5E9", fg:"#0e6b34"},
  proforma: {kisa:TipEtiket.kisa.proforma, bg:"#f3e8fb", fg:"#6a1b9a"},
  siparis:  {kisa:TipEtiket.kisa.siparis, bg:"#DCEEFF", fg:"#0c447c"}
};
function mcMusteriSonIslemBilgisi(m){
  try{
    if(typeof ReportsData === "undefined") return null;
    var en = null;
    ReportsData.sonIslemler().forEach(function(k){
      if(!MC_MUSTERI_TIP_ROZET[k.tip]) return;
      var eslesir = (m.id && k.musteriId) ? (k.musteriId === m.id) : ((k.musteri||"").toLocaleLowerCase("tr-TR") === (m.ad||"").toLocaleLowerCase("tr-TR"));
      if(!eslesir) return;
      if(!en || k.ts > en.ts) en = {tip:k.tip, ts:k.ts};
    });
    return en;
  }catch(e){ return null; }
}
// 03.12.2026: müşteri kartındaki "son 5 işlem" — Son İşlemler listesiyle AYNI kaynak (ReportsData.islemSorgula, en yeni önce).
var MC_ISLEM_TIP = {
  teklif:   {kisa:TipEtiket.kisa.teklif,   bar:"#28a745", bg:"#b9e6c4", fg:"#14572a"},
  numune:   {kisa:TipEtiket.kisa.numune,   bar:"#c2185b", bg:"#f6c1d6", fg:"#8e1244"},
  proforma: {kisa:TipEtiket.kisa.proforma, bar:"#e8820c", bg:"#fbd5a6", fg:"#8f4d04"},
  siparis:  {kisa:TipEtiket.kisa.siparis,  bar:"#1257c7", bg:"#c3d6f7", fg:"#0b3d91"}
};
function mcIslemSatirlariGosterilsinMi(){
  try{
    if(typeof ReportsData === "undefined" || !ReportsData.islemSorgula) return false;
    if(typeof window.izinVarMi !== "function") return true;
    return window.izinVarMi("islemGecmisi") || window.izinVarMi("hareketler");
  }catch(e){ return false; }
}
function mcMusteriSonIslemleri(m, adet){
  try{
    return ReportsData.islemSorgula({musteriId:m.id||"", musteriAd:m.ad||"", limit:adet}).kayitlar
      .filter(function(k){ return !!MC_ISLEM_TIP[k.tip]; });
  }catch(e){ return []; }
}
function mcTutarMetni(n){
  return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function mcMusteriTarihKisaYil(ts){
  var d = new Date(ts);
  var gg = String(d.getDate()).padStart(2,"0");
  var aa = String(d.getMonth()+1).padStart(2,"0");
  var yy = String(d.getFullYear()).slice(-2);
  return gg + "." + aa + "." + yy;
}
function mcMusteriSonuclariniCiz(q, panel){
  // Hızlı pencere (aksiyon) modundan sonuç listesine dönülüyor olabilir —
  // panel o moddayken dar/kısıtlamasız boyuttaydı, listeye dönerken geniş/
  // kaydırmalı varsayılana geri alınır (bkz. "--aksiyon" sınıfı aşağıda).
  panel.classList.remove("as-drawer-mini-sonuc-panel--aksiyon");
  mcMusteriAksiyonGosteriliyorMu = false;
  var sonuclar = CustomerData.ara(q).slice(0, 8);
  panel.classList.remove("as-drawer-mini-sonuc-panel--urun");
  panel.classList.add("as-drawer-mini-sonuc-panel--musteri");
  if(sonuclar.length === 0){
    panel.innerHTML = "<p class='as-drawer-mini-bos'>Sonuç bulunamadı.</p>";
    return;
  }
  // 03.12.2026 (Abdullah onayı — "Öneri 1"): her müşteri BEYAZ bir kart; üstte müşteri satırı, altında son 5 işlem
  // (Son İşlemler'deki gibi: tür renk çubuğu, tür kutusu, belge kodu, tarih, tutar). Liste zemini arama motorunun yeşili.
  var islemGoster = mcIslemSatirlariGosterilsinMi();
  var html = "<div class='mc-liste'>";
  var islemlerDizisi = [];
  for(var i=0;i<sonuclar.length;i++){
    var m = sonuclar[i];
    var islemler = islemGoster ? mcMusteriSonIslemleri(m, 5) : [];
    islemlerDizisi.push(islemler);
    html += "<div class='mc-kart mc-musteri'>"
      + "<div class='musteri-karti' data-i='" + i + "'>"
      + "<div class='musteri-kod-h'>" + mcHtmlEsc(m.id||"—") + "</div>"
      + "<div class='musteri-metin-h'>"
      +   "<div class='musteri-firma-h'>" + mcHtmlEsc(m.ad||"") + "</div>"
      +   (mcKonum(m) ? "<div class='musteri-konum-h'>" + mcHtmlEsc(mcKonum(m)) + "</div>" : "")
      + "</div>"
      + "<div class='musteri-ok-h'>&#8250;</div>"
      + "</div>";
    if(islemGoster){
      if(islemler.length === 0){
        html += "<div class='mc-isl-yok'>Henüz işlem yok</div>";
      } else {
        islemler.forEach(function(k, j){
          var tm = MC_ISLEM_TIP[k.tip] || MC_ISLEM_TIP.siparis;
          html += "<div class='mc-isl' data-i='" + i + "' data-j='" + j + "' style='--bar:" + tm.bar + ";'>"
            + "<span class='mc-isl-bar'></span>"
            + "<span class='mc-isl-pil' style='background:" + tm.bg + ";color:" + tm.fg + ";'>" + mcHtmlEsc(tm.kisa) + "</span>"
            + "<span class='mc-isl-kod'>" + mcHtmlEsc(k.kod || "—") + "</span>"
            + "<span class='mc-isl-tarih'>" + mcMusteriTarihKisaYil(k.ts) + "</span>"
            + "<span class='mc-isl-tutar'>" + (k._tutar > 0 ? mcTutarMetni(k._tutar) + " €" : "—") + "</span>"
            + "</div>";
        });
      }
    }
    html += "</div>";
  }
  html += "</div>";
  panel.innerHTML = html;

  panel.querySelectorAll(".mc-isl").forEach(function(el){
    el.onclick = function(ev){
      ev.stopPropagation();
      var k = (islemlerDizisi[parseInt(this.getAttribute("data-i"),10)] || [])[parseInt(this.getAttribute("data-j"),10)];
      if(!k) return;
      try{ localStorage.setItem("weiconv2_goruntulenen_belge", JSON.stringify({tip:k.tip, ts:k.ts})); }catch(e){}
      mcSayfayaGec("belge-onizleme.html");
    };
  });

  panel.querySelectorAll(".musteri-karti").forEach(function(kart, i){
    kart.onclick = function(ev){
      // DEĞİŞİKLİK (27.10.2026, Abdullah onayı — mockup7b, 2. tur geri
      // bildirim sonrası): artık customer.html'e HİÇ gidilmiyor — aynı
      // panelin içeriği, müşteri isminin altında, hızlı pencereye dönüşüyor
      // (bkz. aşağıdaki "MÜŞTERİ HIZLI PENCERESİ" bölümü).
      // ev.stopPropagation() ŞART: bu tıklama panelin İÇİNDEKİ innerHTML'i
      // hemen değiştiriyor (kartın kendisi DOM'dan kopuyor) — durdurulmazsa
      // aynı click, document'teki "panel dışına tıklanınca kapat"
      // dinleyicisine kadar kabarcıklanır ve ev.target artık KOPMUŞ bir
      // düğüm olduğu için .contains() false döner, panel YANLIŞLIKLA
      // "dışarı tıklandı" sanılıp anında kapanırdı (test sırasında
      // yakalanan gerçek bir hata — bkz. test raporu).
      ev.stopPropagation();
      try{ CustomerData.sec(sonuclar[i]); CustomerData.sonGoruntulendi(sonuclar[i].ad); }catch(e){}
      mcMusteriHizliPencereGoster(sonuclar[i], panel);
    };
  });
}

// ============================================================
// MÜŞTERİ HIZLI PENCERESİ (27.10.2026, Abdullah onayı — mockup7b üzerinden
// onaylandı) — mini arama sonucuna dokununca customer.html'deki hızlı
// pencere (cm-altmenu) ile BİREBİR aynı görünüm/davranışta, ama sayfadan
// hiç ayrılmadan, AYNI yüzen panelin (.as-drawer-mini-sonuc-panel) içinde
// gösterilir. belge-render.js'teki "BELGE HIZLI PENCERE" (bhp*) bölümüyle
// AYNI mantık, buraya (mc* önekiyle) taşındı — musteri-serit.js/css ve
// customer-render.js'e YİNE dokunulmadı; iki kopya birbirinden bağımsız
// (bilerek — her sayfa kendi bağlamında kendi küçük kopyasını tutuyor,
// bu projede zaten kurulu olan desen). Rozet sayıları ReportsData o
// sayfada yüklüyse hesaplanır (home.html gibi birçok sayfada yüklü değil
// — o zaman rozetsiz/nötr görünür, Belge Önizleme'deki Fatura Takip ile
// AYNI graceful-degrade emsali).
// ============================================================
var mcMusteriAksiyonGosteriliyorMu = false;
var mcMusteriAcikKisi = null;

function mcMusteriAyniKaydiMi(kayitMusteriAdi, kayitMusteriId, seciliAd, seciliId){
  if(seciliId && kayitMusteriId) return kayitMusteriId === seciliId;
  var a = (kayitMusteriAdi||"").toLocaleLowerCase("tr-TR").trim();
  var b = (seciliAd||"").toLocaleLowerCase("tr-TR").trim();
  if(!a || !b) return false;
  if(a === b) return true;
  return a.indexOf(b) === 0 || b.indexOf(a) === 0;
}

// customer-render.js'teki cmRozetSayilariniHesapla ile AYNI hesap —
// "fatura" = vadesi geçen fatura sayısı (VadeTakip yüklüyse).
function mcMusteriRozetSayilariniHesapla(m){
  var sonuc = {temas:0, gecmis:0, fatura:0, urun:0, bekleyen:0};
  try{ sonuc.temas = (m.ziyaretGecmisi||[]).length; }catch(e){}
  try{
    if(typeof ReportsData !== "undefined"){
      var tumu = ReportsData.sonIslemler();
      sonuc.gecmis = tumu.filter(function(k){ return mcMusteriAyniKaydiMi(k.musteri, k.musteriId, m.ad, m.id); }).length;
    }
  }catch(e){}
  try{
    if(typeof VadeTakip !== "undefined"){
      var ogeler = VadeTakip.musteriIcin(m.id, m.ad);
      // 10.11.2026: rozet = VADESİ GEÇEN (ödenmemiş) fatura sayısı
      if(typeof window.izinVarMi !== "function" || window.izinVarMi("vadeTakip")){
        sonuc.fatura = ogeler.filter(function(o){ return o.durum === "gecti" && !o.odendi; }).length;
      }
    }
  }catch(e){}
  try{
    if(typeof ReportsData !== "undefined" && ReportsData.musteriUrunGecmisi){
      sonuc.urun = ReportsData.musteriUrunGecmisi(m.ad, m.id).length;
    }
  }catch(e){}
  try{
    if(typeof ReportsData !== "undefined" && ReportsData.bakiyedekiUrunler){
      sonuc.bekleyen = ReportsData.bakiyedekiUrunler().filter(function(s){
        return mcMusteriAyniKaydiMi(s.musteri, s.musteriId, m.ad, m.id);
      }).length;
      // + bu müşterinin "Stok Bekliyor" siparişleri (05.11.2026) — sayfa ikisini birlikte gösteriyor.
      if(ReportsData.stokBekleyenSiparisler){
        sonuc.bekleyen += ReportsData.stokBekleyenSiparisler().filter(function(s){
          return mcMusteriAyniKaydiMi(s.musteri, s.musteriId, m.ad, m.id);
        }).length;
      }
    }
  }catch(e){}
  return sonuc;
}

function mcMusteriRozetHTML(sayi){
  return sayi > 0 ? "<span class='cm-altmenu-rozet'>" + sayi + "</span>" : "";
}

function mcMusteriTipMenuOlustur(){
  if(document.getElementById("mcMusteriTipMenu")) return document.getElementById("mcMusteriTipMenu");
  var tipMenu = document.createElement("div");
  tipMenu.className = "as-drawer-mini-tipmenu";
  tipMenu.id = "mcMusteriTipMenu";
  tipMenu.hidden = true;
  tipMenu.innerHTML = "<div class='cm-tipmenu-baslik'>Ne için ürün arıyorsun?</div>"
    + "<button type='button' class='cm-tipmenu-oge cm-tipmenu-oge--numune' data-tip='numune'><span class='cm-tipmenu-oge-ikon'>🧪</span><span data-tip-tam='numune'>"+TipEtiket.buyukAl('numune')+"</span></button>"
    + "<button type='button' class='cm-tipmenu-oge cm-tipmenu-oge--teklif' data-tip='teklif'><span class='cm-tipmenu-oge-ikon'>💬</span><span data-tip-tam='teklif'>"+TipEtiket.buyukAl('teklif')+"</span></button>"
    + "<button type='button' class='cm-tipmenu-oge cm-tipmenu-oge--proforma' data-tip='proforma'><span class='cm-tipmenu-oge-ikon'>🧾</span><span data-tip-tam='proforma'>"+TipEtiket.buyukAl('proforma')+"</span></button>"
    + "<button type='button' class='cm-tipmenu-oge cm-tipmenu-oge--siparis' data-tip='siparis'><span class='cm-tipmenu-oge-ikon'>📦</span><span data-tip-tam='siparis'>"+TipEtiket.buyukAl('siparis')+"</span></button>";
  var ustKap = document.getElementById("asDrawerOverlay") || document.body;
  ustKap.appendChild(tipMenu);

  // ROTA DEĞİŞİKLİĞİ (27.10.2026, Abdullah onayı): tip seçilince artık
  // Cari Kart'a UĞRAMADAN direkt cart.html'e gidiliyor — bkz.
  // acik-belge-kontrol.js (açık belge kontrolü dahil, TEK paylaşılan
  // modülden; aynı değişiklik customer-render.js ve belge-render.js'teki
  // eşdeğer tip menülerine de uygulandı).
  tipMenu.querySelectorAll(".cm-tipmenu-oge").forEach(function(btn){
    btn.onclick = function(){
      if(!mcMusteriAcikKisi) return;
      var tip = this.getAttribute("data-tip");
      mcPopoverDonusIsaretle(mcMusteriAcikKisi);
      mcAcikBelgeKontrolIleDevamEt(mcMusteriAcikKisi, tip);
    };
  });
  return tipMenu;
}

// acik-belge-kontrol.js diğer lazy-load modüllerle (product-data.js/
// customer-data.js) AYNI desenle, SADECE gerçekten gerektiğinde yükleniyor.

// "İŞLEM YAP" YENİ ROTA (08.11.2026, Abdullah onayı): İşlem Yap'a dokununca eski yan tip
// paneli yerine cari kart POPUP'ı açılır (fatura/teslimat/yetkili seçimi + İŞLEM SEÇ) —
// bkz. musteri-pencere.js. Modül gerektiğinde yüklenir; yüklenemezse eski yan panel açılır.
function mcIslemPopupYuklemeHatasi(mesaj){
  console.error(mesaj);
  if(typeof hataGoster === "function"){ hataGoster(mesaj); return; }
  var kutu = document.createElement("div");
  kutu.setAttribute("role", "alert");
  kutu.textContent = "⚠️ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#c0392b;color:#fff;padding:12px;border-radius:8px;font-size:14px;z-index:2147483647;";
  document.body.appendChild(kutu);
  setTimeout(function(){ if(kutu.parentNode) kutu.parentNode.removeChild(kutu); }, 8000);
}
function mcIslemPopupAc(musteri, devam, yedek){
  function popupAc(){
    if(typeof IslemPopup === "undefined" || !IslemPopup || typeof IslemPopup.ac !== "function"){
      mcIslemPopupYuklemeHatasi("Müşteri işlem penceresi yüklenemedi. Eski işlem ekranına geçilmedi. Sayfayı yenileyip tekrar deneyin.");
      return;
    }
    try{ IslemPopup.ac(musteri, devam, {kapandi: mcMiniSonucKapat}); }
    catch(e){ mcIslemPopupYuklemeHatasi("Müşteri işlem penceresi açılamadı: " + (e && e.message ? e.message : e)); }
  }
  if(typeof IslemPopup !== "undefined"){ popupAc(); return; }
  MusteriPencereYukle(popupAc, function(){ mcIslemPopupYuklemeHatasi("İşlem penceresi dosyası yüklenemedi. Eski tasarıma geçiş engellendi."); });
}

var mcAbkModulYukleniyor = false;
var mcAbkModulBekleyenler = [];
function mcAcikBelgeKontrolIleDevamEt(musteri, tip){
  if(typeof AcikBelgeKontrol !== "undefined"){ AcikBelgeKontrol.tipSeciminiBaslat(musteri, tip); return; }
  mcAbkModulBekleyenler.push(function(){ AcikBelgeKontrol.tipSeciminiBaslat(musteri, tip); });
  if(mcAbkModulYukleniyor) return;
  mcAbkModulYukleniyor = true;
  var s = document.createElement("script");
  s.src = "acik-belge-kontrol.js?v=TKP.10.12.26-14:45.1818";
  s.onload = function(){
    mcAbkModulYukleniyor = false;
    mcAbkModulBekleyenler.forEach(function(fn){ fn(); });
    mcAbkModulBekleyenler = [];
  };
  s.onerror = function(){
    mcAbkModulYukleniyor = false;
    mcAbkModulBekleyenler = [];
    if(typeof hataGoster === "function") hataGoster("İşlem modülü yüklenemedi.");
  };
  document.body.appendChild(s);
}

function mcMusteriTipMenuKonumla(){
  try{
    var ilk = mcMiniAramaPanel;
    var ikinci = document.getElementById("mcMusteriTipMenu");
    if(!ilk || !ikinci) return;
    var ilkRect = ilk.getBoundingClientRect();
    var ikinciGenislik = ikinci.offsetWidth;
    var sol = ilkRect.right + 8;
    if(sol + ikinciGenislik > window.innerWidth - 8){ sol = window.innerWidth - 8 - ikinciGenislik; }
    if(sol < 8) sol = 8;
    ikinci.style.left = sol + "px";
    ikinci.style.top = ilkRect.top + "px";
  }catch(e){}
}

// ============================================================
// POPOVER'A GERİ DÖNÜŞ (08.11.2026, Abdullah'ın isteği — "eski işlem kartı
// açılmasın, sistem ne kadar ileri gittiyse o kadar geri gelsin ama YENİ
// açılır pencere işlem kartına"). Müşteri popover'ından bir sayfaya
// gidilirken, GİDİLEN SAYFANIN DEĞİL, ŞU ANKİ sayfanın tarayıcı geçmişi
// kaydına (history.state) müşteri işaretlenir. Hedef sayfalarda Geri/Kapat
// artık sabit bir adrese değil history.back()'e gider (bkz. data-popover-geri
// ve aşağıdaki dinleyici); geri gelinen sayfada (ör. Ana Sayfa) bu işaret
// bulunca çekmece + müşteri popover'ı otomatik yeniden açılır. İşaret
// geçmiş kaydında durduğu için yenilemede de, derine inip (ör. Geçmiş >
// Belge) adım adım geri dönüşte de korunur; okununca silinir.
// Alternatif giriş: "?musteriKart=<müşteri kodu>" (Bildirimler, Takip
// Gerekenler gibi sayfalardan müşteriye gidiş) — aynı açılışı yapar.
// ============================================================
// GÜNCELLEME (10.11.2026, Abdullah'ın isteği): artık İŞARETLENMİYOR. Müşteri seçilip bir sayfaya
// gidildikten sonra Geri/Kapat ile Ana Sayfa'ya dönünce çekmece KAPALI, müşteri arama kutusu
// BOŞ ve müşteri penceresi KAPALI gelir (eski "kaldığın yeri yeniden aç" davranışı kaldırıldı).
// Fonksiyon, çağıran yerler bozulmasın diye boş bırakıldı.
function mcPopoverDonusIsaretle(m){ /* bilinçli olarak boş */ }

// Geri gelinen sayfa tarayıcı önbelleğinden (bfcache) olduğu gibi geri yüklenirse çekmece/arama/
// pencere açık kalıyordu — hepsini kapatıp arama kutularını temizler.
function mcGeriDonusTemizle(){
  try{
    asDrawerKapat();
    document.querySelectorAll("[data-mini-arama]").forEach(function(i){ try{ i.value = ""; }catch(e){} });
    mcMiniSonucKapat();
  }catch(e){}
}
window.addEventListener("pageshow", function(ev){ if(ev.persisted) mcGeriDonusTemizle(); });

function mcPopoverGeriAc(m){
  try{
    asDrawerAc();
    var deneme = 0;
    (function dene(){
      deneme++;
      var inp = document.querySelector("[data-mini-arama='musteri']");
      var hazir = inp && inp.getBoundingClientRect().height > 0 && asDrawerAcikMi();
      if(!hazir){ if(deneme < 30) setTimeout(dene, 100); return; }
      mcMusteriModulunuYukle(function(){
        // Müşteri listesi Firebase'den biraz geç gelebilir — kısa süre beklenir,
        // gelmezse işaretteki asgari bilgiyle açılır.
        var bekle = 0;
        (function bul(){
          var tam = null;
          try{
            if(m.id && CustomerData.musteriIdIleBul) tam = CustomerData.musteriIdIleBul(m.id);
            if(!tam && m.ad) tam = CustomerData.musteriBul(m.ad);
          }catch(e){}
          if(!tam && bekle++ < 20){ setTimeout(bul, 150); return; }
          var musteri = tam || m;
          var panel = mcMiniSonucPaneliOlustur();
          mcMiniAramaAktifInput = inp;
          panel.hidden = false;
          try{ inp.value = musteri.ad || ""; }catch(e){}
          mcMusteriHizliPencereGoster(musteri, panel);
        })();
      });
    })();
  }catch(e){}
}

function mcPopoverGeriKontrol(){
  try{
    var m = null;
    var st = window.history.state;
    if(st && st.mcPopoverMusteri){
      // Eski sürümden kalmış işaret: açmadan temizle (10.11.2026 — geri dönüşte pencere açılmaz).
      var yeni = Object.assign({}, st);
      delete yeni.mcPopoverMusteri;
      try{ window.history.replaceState(yeni, "", window.location.href); }catch(e){}
    } else {
      var p = /[?&]musteriKart=([^&#]+)/.exec(window.location.search || "");
      if(p){
        m = {id: decodeURIComponent(p[1]), ad: ""};
        try{ window.history.replaceState(null, "", window.location.pathname); }catch(e){}
      }
    }
    if(m) mcPopoverGeriAc(m);
  }catch(e){}
}

// (11.11.2026) Eski data-popover-geri dinleyicisi kaldırıldı: Geri/Kapat davranışının TAMAMI artık
// ortak Nav'da (ust-bar-davranis.js) — Geri = geldiğin yoldaki bir önceki sayfa, Kapat = Ana Sayfa.

function mcMusteriAksiyonuUygula(aksiyon){
  if(!mcMusteriAcikKisi) return;
  // Popover geri açıldığında seçili müşteri başka bir akışta temizlenmiş
  // olabilir (ör. işlem iptali) — hedef sayfalar seçili müşteriyi okuduğu
  // için burada garanti altına alınıyor.
  try{
    var seciliMc = CustomerData.seciliyiOku();
    if(!seciliMc || (mcMusteriAcikKisi.id && seciliMc.id !== mcMusteriAcikKisi.id)) CustomerData.sec(mcMusteriAcikKisi);
  }catch(e){}
  if(aksiyon !== "islemyap") mcPopoverDonusIsaretle(mcMusteriAcikKisi);
  switch(aksiyon){
    case "cari": mcSayfayaGec("customer-cari-kart.html"); break;
    case "temas": mcSayfayaGec("customer-temas.html"); break;
    case "islemyap":
      var mcIslemMusteri = mcMusteriAcikKisi;
      mcIslemPopupAc(mcIslemMusteri, function(tip){
        mcPopoverDonusIsaretle(mcIslemMusteri);
        mcAcikBelgeKontrolIleDevamEt(mcIslemMusteri, tip);
      }, function(){
        var tipMenu = mcMusteriTipMenuOlustur();
        tipMenu.hidden = false;
        mcMusteriTipMenuKonumla();
      });
      break;
    case "fatura": mcSayfayaGec("customer-detail.html?ac=fatura"); break;
    case "gecmis": mcSayfayaGec("gecmis.html"); break;
    case "urun": mcSayfayaGec("customer-detail.html?ac=urun"); break;
    case "bekleyen":
      try{ localStorage.setItem("weiconv2_bakiye_musteri_filtre", JSON.stringify({id:mcMusteriAcikKisi.id||null, ad:mcMusteriAcikKisi.ad||""})); }catch(e){}
      mcSayfayaGec("bakiye-urunler.html");
      break;
  }
}

// MÜŞTERİ İŞLEMLERİ PENCERESİ (02.12.2026, Abdullah'ın fotoğraflı tasarımı): arama sonucu panelinin içindeki küçük kutu kalktı;
// yerine Ana Sayfa menüsüyle aynı ölçüde (kenardan kenara, 452 px) ortak pencere açılır — bkz. musteri-pencere.js.
// Kutular mcMusteriAksiyonuUygula'ya gider; kapanınca arama durumu eskisi gibi temizlenir (mcMiniSonucKapat).
function mcMusteriHizliPencereGoster(musteri, panel){
  try{
    mcMusteriAcikKisi = musteri; mcMusteriAksiyonGosteriliyorMu = true;
    var tipMenu = document.getElementById("mcMusteriTipMenu"); if(tipMenu) tipMenu.hidden = true;
    panel.hidden = true;   // eski sonuç kutusu artık görünmez; pencere ortak modülden gelir
    function ac(){
      MusteriPencere.ac(musteri, {
        rozetler: mcMusteriRozetSayilariniHesapla(musteri),
        aksiyon: function(ad){ mcMusteriAksiyonuUygula(ad); },
        kapandi: mcMiniSonucKapat
      });
    }
    if(typeof MusteriPencere !== "undefined"){ ac(); return; }
    MusteriPencereYukle(ac, function(){ mcIslemPopupYuklemeHatasi("Müşteri işlem penceresi dosyası yüklenemedi. Sayfayı yenileyip tekrar deneyin."); });
  }catch(e){if(typeof hataGoster==="function")hataGoster("Hızlı pencere açılamadı: "+e.message);}
}

function mcMiniAramaBagla(inp){
  var tur = inp.getAttribute("data-mini-arama");

  function modulHazirOlunca(cb){
    if(tur === "urun") mcUrunModulunuYukle(cb);
    else mcMusteriModulunuYukle(function(){ mcRaporModulunuYukle(cb); });
  }

  function calistir(){
    var q = inp.value;
    if(!mcAramaDoluMu(inp)){
      if(mcMiniAramaAktifInput === inp) mcMiniSonucKapat();
      return;
    }
    modulHazirOlunca(function(){
      // Modül yüklenene kadar kullanıcı kutuyu boşaltmış/başka kutuya
      // geçmiş olabilir — geç gelen sonucu yanlış kutu için göstermeyelim.
      if(document.activeElement !== inp || !mcAramaDoluMu(inp)) return;
      var panel = mcMiniSonucPaneliOlustur();
      mcMiniAramaAktifInput = inp;
      panel.hidden = false;
      if(tur === "urun"){ mcUrunSonuclariniCiz(inp.value, panel); }
      else { mcMusteriSonuclariniCiz(inp.value, panel); }
      mcMiniSonucKonumla(inp);
    });
  }

  inp.addEventListener("input", calistir);
  inp.addEventListener("focus", function(){
    if(mcAramaDoluMu(inp)) calistir();
  });
}

var mcAltMenuAcikTetikleyici = null;

function altMenuKapat(){
  var panel = document.getElementById("asDrawerAltMenu");
  if(!panel) return;
  panel.hidden = true;
  if(mcAltMenuAcikTetikleyici) mcAltMenuAcikTetikleyici.classList.remove("mm-acik");
  mcAltMenuAcikTetikleyici = null;
}

// Alt menü: dokunulan tuşun ALTINDA küçük açılır liste (yandan panel DEĞİL). Tuşa tekrar dokunmak kapatır.
function altMenuAc(anahtar, tetikleyiciEl){
  try{
    var tanim = DRAWER_ALT_MENULERI[anahtar];
    if(!tanim) return;
    if(mcAltMenuAcikTetikleyici === tetikleyiciEl){ altMenuKapat(); return; }
    altMenuKapat();

    var panel = document.getElementById("asDrawerAltMenu");
    // 09.12.2026 (Abdullah onayı — "A · Kare tuşlar"): yeni pencere tasarımı — lacivert başlık şeridi + ✕,
    // seçenekler yan yana büyük simgeli kare tuşlar, genişlik kenardan kenara (iPad'de en çok 560px).
    var baslikEl = document.getElementById("asDrawerAltMenuBaslik");
    if(baslikEl) baslikEl.textContent = (tanim.ikon ? tanim.ikon + " " : "") + String(tanim.baslik || "").toLocaleUpperCase("tr-TR");
    var kapatEl = document.getElementById("asDrawerAltMenuKapat");
    if(kapatEl) kapatEl.onclick = function(ev){ ev.stopPropagation(); altMenuKapat(); };
    var listeEl = document.getElementById("asDrawerAltMenuListe");
    listeEl.innerHTML = tanim.ogeler.filter(function(o){
      // izin = sayfa/kayıt anahtar(lar)ı (true gerekir); ince = sayfa içi ince ayar (kapalı değilse açık)
      return (!o.izin || mcIzinliMi([].concat(o.izin))) && (!o.ince || window.izinVarMi(o.ince));
    }).map(function(o){
      return "<a class='mm-pop-oge" + (o.sinif ? " " + o.sinif : "") + "' href='" + o.href + "'>"
        + "<span class='mm-pop-ikon' aria-hidden='true'>" + o.ikon + "</span>"
        + "<span>" + o.etiket + "</span></a>";
    }).join("");
    listeEl.style.setProperty("--mm-n", Math.max(1, listeEl.children.length));

    panel.hidden = false;
    var rect = tetikleyiciEl.getBoundingClientRect();
    var pw = panel.offsetWidth, ph = panel.offsetHeight;
    var sol = rect.left;
    // 09.12.2026: geniş ekranda (iPad) pencere ekran kenarına değil, menü içeriğinin hizasına oturur —
    // tetikleyicinin pencere genişliğini alabilen ilk kapsayıcısının sınırları içinde tutulur.
    var kap = tetikleyiciEl.parentElement;
    while(kap && kap !== document.body && kap.getBoundingClientRect().width < pw) kap = kap.parentElement;
    if(kap && kap !== document.body){
      var kr = kap.getBoundingClientRect();
      if(sol + pw > kr.right) sol = kr.right - pw;
      if(sol < kr.left) sol = kr.left;
    }
    if(sol + pw > window.innerWidth - 8) sol = window.innerWidth - 8 - pw;
    if(sol < 8) sol = 8;
    var ust = rect.bottom + 8;
    var yukari = false;
    if(ust + ph > window.innerHeight - 8){ ust = Math.max(8, rect.top - ph - 8); yukari = true; }
    panel.classList.toggle("mm-pop--yukari", yukari);
    panel.style.left = sol + "px";
    panel.style.top = ust + "px";
    panel.style.setProperty("--mm-ok", Math.max(10, Math.min(pw - 24, rect.left + rect.width / 2 - sol - 7)) + "px");

    tetikleyiciEl.classList.add("mm-acik");
    mcAltMenuAcikTetikleyici = tetikleyiciEl;
  }catch(e){ if(typeof hataGoster === "function") hataGoster("Alt menü açılamadı: " + e.message); }
}

// Panelin üst kenarı = sabit üst barın (Geri/Beklet/Kapat/Kaydet/Gönder) alt kenarı; üst bar açık/kullanılabilir kalır.
function mcMenuUstKonumla(){
  var bar = document.querySelector(".app-ust-sabit") || document.querySelector(".ub-bar");
  var ov = document.getElementById("asDrawerOverlay");
  if(!ov) return;
  var alt = bar ? Math.round(bar.getBoundingClientRect().bottom) : 0;
  if(!(alt > 0)) alt = 0;
  ov.style.top = alt + "px";
}

function asDrawerAcikMi(){
  var ov = document.getElementById("asDrawerOverlay");
  return !!(ov && !ov.hidden);
}

function asDrawerAc(){
  try{
    mcMenuKur();
    var overlay = document.getElementById("asDrawerOverlay");
    if(!overlay) return;
    mcMenuUstKonumla();
    // Kimlik doğrulama olayı menü bağlanmadan önce geçtiyse liste boş kalmasın: açılışta boşsa şimdi bas.
    var tuslarEl = document.getElementById("mmTuslar");
    if(tuslarEl && !tuslarEl.children.length) mcDrawerListesiOlustur();
    overlay.hidden = false;
    document.body.classList.add("as-drawer-kilit");
  }catch(e){ if(typeof hataGoster === "function") hataGoster("Menü açılamadı: " + e.message); }
}
function asDrawerKapat(){
  try{
    var overlay = document.getElementById("asDrawerOverlay");
    if(!overlay) return;
    // Menü kapanırken İşlem Seç popup'ı + tip listesi + alt menü + arama sonuçları da kapanır.
    try{ if(typeof MusteriPencere !== "undefined") MusteriPencere.sessizKapat(); }catch(e){}
    altMenuKapat();
    mcMiniSonucKapat();
    overlay.hidden = true;
    document.body.classList.remove("as-drawer-kilit");
  }catch(e){}
}

// ============================================================================
// ÜST AÇILIR MENÜ PANELİ (30.11.2026, Abdullah onayı — mockup üzerinden:
// "Ok tmm onaylıyorum kodlayalım canlıya"). Eski YANDAN açılan çekmece
// kaldırıldı; menü artık üst barın (Geri/Beklet/Kapat/Kaydet/Gönder) HEMEN
// ALTINDAN aşağı açılan tek bir panel. Panelin HTML'i ~43 sayfada kopya
// DEĞİL, BURADA tek yerden üretiliyor (mcMenuKur). Menü ögeleri/izinler/arama
// davranışı AYNI kaldı (MC_OGELER, DRAWER_ALT_MENULERI). Kimlikler (asDrawerOverlay,
// asDrawer, asDrawerIsim, asDrawerEposta, asDrawerAnaSayfa, versiyonEtiketi,
// btnAsCikis, btnAsKullaniciDuzenle, asAyarlarHataRozeti) eski ad ile korundu —
// home-render.js / surum-takip.js / ust-bar-davranis.js buna bağlı.
// Kapatma: panelin dışına (karartılan alana) dokun veya üstteki Menü tuşuna
// tekrar bas. Alt menüler (Raporlar/Kişisel/KM/Ürün/Müşteri ▾) yandan panel
// DEĞİL, dokunulan tuşun altında küçük açılır liste.
// ============================================================================
var MC_MENU_IKON = {
  urun: "<svg viewBox='0 0 24 24'><path d='M12 2l9 5v10l-9 5-9-5V7z'/><path d='M3 7l9 5 9-5M12 12v10'/></svg>",
  musteri: "<svg viewBox='0 0 24 24'><circle cx='9' cy='8' r='3.2'/><circle cx='17' cy='9.5' r='2.5'/><path d='M2.5 20c0-3.6 2.8-6 6.5-6s6.5 2.4 6.5 6M15.5 14.4c3.4-.5 6 1.3 6 5'/></svg>",
  ara: "<svg viewBox='0 0 24 24'><circle cx='10.5' cy='10.5' r='6.5'/><path d='M15.5 15.5L21 21'/></svg>",
  son: "<svg viewBox='0 0 24 24'><rect x='3' y='3' width='14' height='18' rx='2'/><path d='M7 8h6M7 12h4'/><circle cx='17' cy='17' r='5' style='fill:#0a56a8'/><path d='M17 14.5V17l1.8 1.2'/></svg>",
  kars: "<svg viewBox='0 0 24 24'><path d='M4 8h14l-3-3M20 16H6l3 3'/></svg>",
  rap: "<svg viewBox='0 0 24 24'><path d='M4 20V14M10 20V9M16 20V4M22 20H2'/></svg>",
  odeme: "<svg viewBox='0 0 24 24'><path d='M6 2h9l4 4v16H6z'/><path d='M9 11h7M9 15h7M9 7h3'/></svg>",
  kisisel: "<svg viewBox='0 0 24 24'><rect x='2.5' y='4.5' width='19' height='15' rx='2.5'/><circle cx='8.5' cy='10.5' r='2.2'/><path d='M5 16c.5-2 2-2.8 3.5-2.8S11.5 14 12 16M14.5 9.5h5M14.5 13h5'/></svg>",
  ayar: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='3.2'/><path d='M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'/></svg>",
  ev: "<svg viewBox='0 0 24 24'><path d='M3 11l9-8 9 8M5.5 9.5V21h13V9.5M10 21v-6h4v6'/></svg>",
  cikis: "<svg viewBox='0 0 24 24'><path d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9'/></svg>"
};
function mcMenuKur(){
  try{
    if(document.getElementById("asDrawerOverlay") && document.getElementById("asDrawer") && document.getElementById("asDrawer").getAttribute("data-mm")) return;
    var eski = document.getElementById("asDrawerOverlay");
    if(eski && eski.parentNode) eski.parentNode.removeChild(eski);
    var ov = document.createElement("div");
    ov.className = "mm-overlay";
    ov.id = "asDrawerOverlay";
    ov.hidden = true;
    ov.innerHTML =
      "<div class='mm-panel' id='asDrawer' data-mm='1' role='dialog' aria-label='Menü'><div class='mm-ic'>"
      + "<div class='mm-profil'>"
      +   "<div class='mm-avatar' aria-hidden='true'>👤</div>"
      +   "<div class='mm-isim-blok'>"
      +     "<div class='mm-isim-satir'><span class='mm-isim' id='asDrawerIsim'>Hesabım</span>"
      +       (document.getElementById("kaOverlay") ? "<button type='button' class='mm-duzenle' id='btnAsKullaniciDuzenle' title='Kullanıcı adını düzenle' aria-label='Kullanıcı adını düzenle'>✎</button>" : "")
      +     "</div>"
      +     "<div class='mm-eposta' id='asDrawerEposta'>…</div>"
      +   "</div>"
      +   "<a class='mm-ev' id='asDrawerAnaSayfa' href='home.html' aria-label='Ana Sayfa' title='Ana Sayfa'>" + MC_MENU_IKON.ev + "</a>"
      + "</div>"
      + "<div id='asDrawerListe' class='mm-liste'><div id='mmAramalar'></div><div class='mm-izgara'><div id='mmTuslar' class='mm-dc'></div>"
      +   "<a class='mm-tus mm-tus--kirmizi' href='menu.html'>" + MC_MENU_IKON.ayar + "<span>Ayarlar</span><span class='mm-rozet' id='asAyarlarHataRozeti' hidden>0</span></a></div>"
      +   "<div id='mmKm'></div></div>"
      + "<div class='mm-alt'><div class='mm-versiyon' id='versiyonEtiketi'>İŞ TAKİP</div>"
      +   "<button type='button' class='mm-cikis' id='btnAsCikis'>" + MC_MENU_IKON.cikis + "<span>Çıkış Yap</span></button></div>"
      + "</div></div>"
      + "<div class='mm-pop' id='asDrawerAltMenu' hidden><div class='mm-pop-bas'><span id='asDrawerAltMenuBaslik'></span><button type='button' class='mm-pop-x' id='asDrawerAltMenuKapat' aria-label='Kapat'>✕</button></div><div id='asDrawerAltMenuListe'></div></div>";
    document.body.appendChild(ov);
  }catch(e){ if(typeof hataGoster === "function") hataGoster("Menü kurulamadı: " + e.message); }
}

// ---------- İZİN FİLTRELİ İÇERİK OLUŞTURMA ----------
// MC_OGELER tablosundaki satırlardan en az bir anahtarı açık olanlar
// normal (tıklanabilir) satır, hiçbiri açık olmayanlar SOLUK + 🔒 kilitli
// satır olarak oluşturulur. Kilitli satırlarda href/data-alt-menu YOK
// (gerçek sayfa koruması zaten auth.js'te var — burası sadece "gösterme/
// yönlendirme" katmanı), tabindex=-1 + aria-disabled + (düğmelerde)
// disabled ile ek güvenlik (HİT/YENİ hatasının dersi: tek bir görsel
// işarete güvenmek yerine birden fazla savunma katmanı).
// 06.12.2026 (izin denetimi): sayfa anahtarları auth.js'teki gibi SADECE true ise açık sayılır
// (eskiden izinVarMi tanımsızı da açık sayıyordu; menü açık gösterip sayfa kullanıcıyı geri atıyordu).
function mcIzinliMi(anahtarlar){
  var f = (typeof window.sayfaIzniVarMi === "function") ? window.sayfaIzniVarMi : window.izinVarMi;
  for(var i=0; i<anahtarlar.length; i++){
    if(f(anahtarlar[i])) return true;
  }
  return false;
}

function mcSvg(anahtar){ return MC_MENU_IKON[anahtar] || ""; }

// ARAMA SATIRI: [ikon ▾ (alt menü) | arama kutusu | 🔍]. İzin yoksa satır soluk + kilitli (kutu/tuşlar pasif).
function mcAramaSatiriHtml(o){
  var acik = mcIzinliMi(o.anahtarlar);
  var aramaAcik = acik && (!o.miniAramaIzin || window.izinVarMi(o.miniAramaIzin));
  var sol = acik
    ? "<button type='button' class='mm-ara-sol' data-alt-menu='" + o.altMenu + "' aria-haspopup='true' aria-label='" + o.etiket + " işlemleri'>" + mcSvg(o.ikon) + "<u>▾</u></button>"
    : "<span class='mm-ara-sol'>" + mcSvg(o.ikon) + "<u>🔒</u></span>";
  var inp = "<input type='search' class='mm-ara-input' " + (aramaAcik ? "data-mini-arama='" + o.miniArama + "' " : "disabled ") + "placeholder='" + o.yer + "' autocomplete='off' aria-label='" + o.etiket + " ara'>";
  var git = "<button type='button' class='mm-ara-git'" + (aramaAcik ? "" : " disabled") + " aria-label='" + o.etiket + " ara'>" + mcSvg("ara") + "</button>";
  return "<div class='mm-ara" + (o.miniArama ? " mm-ara--" + o.miniArama : "") + (acik ? "" : " mm-kilitli") + "'>" + sol + inp + git + "</div>"
    // 08.12.2026 (Abdullah onayı — "B"): ürün arama kutusunun altında ÜRÜN GRUBU paneli (urun-grup.js).
    + (o.miniArama === "urun" && aramaAcik ? "<div class='ug-kap' id='mcUrunGrup'></div>" : "");
}

// TUŞ: tek tuş; altMenu varsa ▾ + açılır liste, href varsa doğrudan sayfa; izin yoksa soluk + 🔒 (href/altMenu YOK).
function mcTusHtml(o, ekSinif, ekIc){
  var acik = mcIzinliMi(o.anahtarlar || []);
  var ic = mcSvg(o.ikon) + "<span>" + o.etiket + "</span>" + (ekIc || "");
  var ok = !acik ? "<em aria-hidden='true'>🔒</em>" : (o.altMenu ? "<em aria-hidden='true'>▾</em>" : "");
  var sinif = "mm-tus" + (ekSinif ? " " + ekSinif : "") + (acik ? "" : " mm-kilitli");
  if(!acik) return "<button type='button' class='" + sinif + "' tabindex='-1' aria-disabled='true' disabled>" + ic + ok + "</button>";
  if(o.altMenu) return "<button type='button' class='" + sinif + "' data-alt-menu='" + o.altMenu + "'>" + ic + ok + "</button>";
  return "<a class='" + sinif + "' href='" + o.href + "'>" + ic + ok + "</a>";
}

function mcKmKartiHtml(o){
  // 06.12.2026: KM artık ızgarada tuş — üstte "KM", altında etiket, en altta son kayıt (tarih · km).
  var acik = mcIzinliMi(o.anahtarlar);
  var d = (acik && mcAracKmDurumMetni) ? mcAracKmDurumMetni : null;
  var son = d ? "<small class='mm-tus-km-son'>" + mcHtmlEsc(d.tarih) + " · " + mcHtmlEsc(d.km) + " km</small>" : "";
  var ic = "<b class='mm-tus-km-e' aria-hidden='true'>KM</b><span>" + o.etiket + "</span>" + son;
  var ok = !acik ? "<em aria-hidden='true'>🔒</em>" : "<em aria-hidden='true'>▾</em>";
  if(!acik) return "<button type='button' class='mm-tus mm-tus--km mm-kilitli' tabindex='-1' aria-disabled='true' disabled aria-label='" + o.etiket + "'>" + ic + ok + "</button>";
  return "<button type='button' class='mm-tus mm-tus--km' data-alt-menu='" + o.altMenu + "' aria-label='" + o.etiket + "'>" + ic + ok + "</button>";
}

function mcDrawerListesiOlustur(){
  try{
    mcMenuKur();
    var liste = document.getElementById("asDrawerListe");
    if(liste){
      var aramalar = "", tuslar = "", km = "";
      MC_OGELER.forEach(function(o){
        if(o.tur === "arama") aramalar += mcAramaSatiriHtml(o);
        else if(o.tur === "km") tuslar += mcKmKartiHtml(o);   // 06.12.2026: ızgarada, Ödeme Takip'in eski yerinde
        else tuslar += mcTusHtml(o);
      });
      // Ayarlar tuşu (izin kontrolü yok — eski menüdeki gibi herkese açık; kırmızı, okunmamış hata rozetli) mcMenuKur'da
      // SABİT basılır: home-render.js rozet düğümüne referans tutup sonradan günceller, yeniden basımda kopmasın diye.
      document.getElementById("mmAramalar").innerHTML = aramalar;
      document.getElementById("mmTuslar").innerHTML = tuslar;
      document.getElementById("mmKm").innerHTML = km;

      // Menü içeriği izinler çözüldükten sonra yeniden basıldığı için tıklama bağları burada kurulur.
      liste.querySelectorAll("[data-alt-menu]").forEach(function(btn){
        btn.onclick = function(ev){
          ev.preventDefault();
          ev.stopPropagation();
          altMenuAc(this.getAttribute("data-alt-menu"), this);
        };
      });
      liste.querySelectorAll("[data-mini-arama]").forEach(mcMiniAramaBagla);
      mcUrunGrupKur();
      // Arama tuşu (🔍): kutuya odaklanır ve yazılı olanı arar; boşsa sadece odaklanır.
      liste.querySelectorAll(".mm-ara-git").forEach(function(b){
        b.onclick = function(ev){
          ev.preventDefault(); ev.stopPropagation();
          var inp = b.parentNode.querySelector(".mm-ara-input");
          if(!inp || inp.disabled) return;
          inp.focus();
          try{ inp.dispatchEvent(new Event("input")); }catch(e){}
        };
      });
    }
    // 06.12.2026 (izin denetimi): Ayarlar (menu.html) hiçbir izne bağlı değil — kısıtlı hesabı
    // sayfa geri atıyordu. Kısıtlı hesapta kilitli gösterilir; yöneticide değişiklik yok.
    var ayarEl = document.querySelector("#asDrawerListe a.mm-tus--kirmizi[href='menu.html'], #asDrawerListe .mm-tus--kirmizi[data-ayar]");
    if(ayarEl && window.ISTAKIP_IZINLER){
      ayarEl.classList.add("mm-kilitli");
      ayarEl.setAttribute("data-ayar", "1");
      ayarEl.setAttribute("tabindex", "-1");
      ayarEl.setAttribute("aria-disabled", "true");
      ayarEl.removeAttribute("href");
    }
    var anaSayfaEl = document.getElementById("asDrawerAnaSayfa");
    if(anaSayfaEl){
      var anaAcik = mcIzinliMi([MC_ANASAYFA_ANAHTAR]);
      if(anaAcik){
        anaSayfaEl.classList.remove("mm-kilitli");
        anaSayfaEl.removeAttribute("tabindex");
        anaSayfaEl.removeAttribute("aria-disabled");
        anaSayfaEl.setAttribute("href", "home.html");
      } else {
        anaSayfaEl.classList.add("mm-kilitli");
        anaSayfaEl.setAttribute("tabindex", "-1");
        anaSayfaEl.setAttribute("aria-disabled", "true");
        anaSayfaEl.removeAttribute("href");
      }
    }
  }catch(e){ if(typeof hataGoster === "function") hataGoster("Menü izinleri uygulanamadı: " + e.message); }
}

// GERİ (‹) KATMAN KAPATICISI (11.11.2026, ortak Nav): açık olanların EN ÜSTTEKİNİ kapatır —
// tip listesi → müşteri işlem kartı / arama sonuçları → alt menü → çekmece. (İŞLEM SEÇ popup'ı ve
// onun listesi kendi kapatıcısını musteri-pencere.js'ten ekler, o daha üstte olduğu için önce denenir.)
function mcKatmanKapatici(){
  var tip = document.getElementById("mcMusteriTipMenu");
  if(tip && !tip.hidden){ tip.hidden = true; return true; }
  if(mcMiniAramaPanel && !mcMiniAramaPanel.hidden){ mcMiniSonucKapat(); return true; }
  var alt = document.getElementById("asDrawerAltMenu");
  if(alt && !alt.hidden){ altMenuKapat(); return true; }
  if(asDrawerAcikMi()){ asDrawerKapat(); return true; }
  return false;
}

// SAYFA GEÇİŞİ (11.11.2026, Abdullah): bir sayfadayken menüden başka sayfa seçilince sistem o anki sayfayı
// OTOMATİK bekletir (bekleyen işlemlere alır) ve seçilen sayfaya DOĞRUDAN geçer — önce Kapat → Ana Sayfa → menü
// yolu gerekmez. Ana Sayfa'da (beklenecek bir şey yok) ve hedef Ana Sayfa/aynı sayfa ise bekletme yapılmaz.
// Bekletilemezse (bekleyen listesi dolu, Beklet bu sayfada kapalı/yetkisiz) geçiş YİNE yapılır.
function mcDosya(h){ return ((h || "").split("#")[0].split("?")[0].split("/").pop()) || "index.html"; }
function mcSayfayaGec(href){
  try{
    var simdi = mcDosya(window.location.pathname), hedef = mcDosya(href);
    if(simdi !== "home.html" && hedef !== "home.html" && hedef !== simdi
       && typeof BekleyenIslemler !== "undefined" && BekleyenIslemler.sayfayiSessizBeklet){
      BekleyenIslemler.sayfayiSessizBeklet();
    }
  }catch(e){}
  if(window.Nav && Nav.git) Nav.git(href); else window.location.href = href;
}

function asDrawerBagla(){
  try{
    if(window.Nav) Nav.kapaticiEkle(mcKatmanKapatici);
    mcMenuKur();
    // Üst bardaki Menü tuşu: aç / tekrar basınca kapat.
    var btnAc = document.getElementById("btnAsMenuAc");
    if(btnAc) btnAc.onclick = function(){ if(asDrawerAcikMi()) asDrawerKapat(); else asDrawerAc(); };
    var overlay = document.getElementById("asDrawerOverlay");
    if(overlay){
      // Panelin dışına (karartılan alana) dokunmak menüyü kapatır.
      overlay.addEventListener("click", function(ev){
        if(ev.target === overlay) asDrawerKapat();
      });
    }
    window.addEventListener("resize", function(){ if(asDrawerAcikMi()) mcMenuUstKonumla(); });
    // Menüdeki (çekmece + yana açılan alt menü) TÜM sayfa bağlantıları: yakalama aşamasında tek noktadan
    // geçirilir — o anki sayfa bekletilir, hedef sayfaya doğrudan geçilir (bkz. mcSayfayaGec).
    if(overlay){
      overlay.addEventListener("click", function(ev){
        try{
          var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
          if(!a || !overlay.contains(a)) return;
          if(a.getAttribute("aria-disabled") === "true") return;
          var h = a.getAttribute("href");
          if(!h || h.charAt(0) === "#" || /^(https?:|mailto:|tel:|javascript:)/i.test(h)) return;
          ev.preventDefault(); ev.stopPropagation();
          mcSayfayaGec(h);
        }catch(e){}
      }, true);
    }
    document.addEventListener("click", function(ev){
      var panel = document.getElementById("asDrawerAltMenu");
      if(!panel || panel.hidden) return;
      if(panel.contains(ev.target) || ev.target.closest("[data-alt-menu]")) return;
      altMenuKapat();
    });
    // EKLENDİ (27.10.2026): mini arama sonuç penceresi de dışarı
    // tıklanınca kapanır — yukarıdaki alt menü ile AYNI desen. Müşteri
    // hızlı penceresinin yanındaki tip seçim paneline (#mcMusteriTipMenu)
    // tıklamak da "dışarı" sayılmaz (27.10.2026, aksiyon menüsü eklendi).
    document.addEventListener("click", function(ev){
      if(!mcMiniAramaPanel || mcMiniAramaPanel.hidden) return;
      // Grup kutusuna dokununca panel yeniden çizilir; dokunulan düğüm DOM'dan çıkmış olur — "dışarı" sayılmaz.
      if(!ev.target.isConnected) return;
      if(mcMiniAramaPanel.contains(ev.target) || ev.target.closest("[data-mini-arama]") || ev.target.closest(".mm-ara-git") || ev.target.closest("#mcMusteriTipMenu") || ev.target.closest(".ug-kap")) return;
      mcMiniSonucKapat();
    });
    var btnCikis = document.getElementById("btnAsCikis");
    if(btnCikis){
      btnCikis.onclick = function(){
        if(!confirm("Çıkış yapmak istediğinize emin misiniz?")) return;
        firebase.auth().signOut().then(function(){
          window.location.href = "login.html";
        });
      };
    }
  }catch(e){ if(typeof hataGoster === "function") hataGoster("Menü bağlanamadı: " + e.message); }
}

// Menüdeki kullanıcı adı: CihazData yüklü sayfalarda kayıtlı kullanıcı adı, yoksa "Hesabım".
// (home-render.js'teki asDrawerIsimGuncelle aynı kimliği kullanır; burası diğer sayfalar için.)
function mcIsimGuncelle(){
  try{
    var el = document.getElementById("asDrawerIsim");
    if(!el || typeof CihazData === "undefined" || !CihazData.benimKullaniciAdim) return;
    var adi = CihazData.benimKullaniciAdim();
    if(adi) el.textContent = adi;
  }catch(e){}
}

// Menü HTML'i bu dosyadan üretilir (sayfalarda kopya yok). Script gövde sonunda yüklendiğinden DOM hazırsa hemen kurulur —
// home-render.js gibi sonradan çalışan dosyalar #asDrawerIsim / #btnAsKullaniciDuzenle'yi hazır bulur.
if(document.body) mcMenuKur();
document.addEventListener("DOMContentLoaded", function(){
  mcMenuKur();
  asDrawerBagla();
});
// ?menu=<alt menü anahtarı> (05.11.2026, Abdullah onayı): Raporlar alt
// sayfalarındaki Geri tuşu "home.html?menu=raporlar" ile buraya gelir —
// çekmece açılır ve Raporlar alt menüsü hazır görünür. Parametre adres
// çubuğundan silinir (yenilemede tekrar açılmasın).
function mcUrldenMenuAc(){
  try{
    var m = /[?&]menu=([a-z0-9_]+)/i.exec(window.location.search || "");
    if(!m) return;
    var anahtar = m[1];
    try{ window.history.replaceState(null, "", window.location.pathname); }catch(e){}
    if(!DRAWER_ALT_MENULERI[anahtar]) return;
    asDrawerAc();
    // DÜZELTME (05.11.2026, Abdullah — "açılır pencere menünün en üstünde açılıyor"):
    // Çekmece yana kayarak açılırken (~250ms) VE izinler çözülünce satır listesi
    // yeniden oluşturulabildiği için eski tetikleyici düğme DOM'dan kopmuş
    // olabiliyordu (getBoundingClientRect = 0,0 → panel ekranın en üstüne
    // yapışıyordu). Artık her denemede düğme TAZE aranır; ölçü geçerli (boyutu
    // olan, ekranda duran) olana kadar 100ms aralıkla en fazla ~3sn beklenir.
    var deneme = 0;
    (function dene(){
      deneme++;
      var tetik = document.querySelector('[data-alt-menu="' + anahtar + '"]');
      var r = tetik ? tetik.getBoundingClientRect() : null;
      var drawerAcik = asDrawerAcikMi();
      if(tetik && r.height > 0 && drawerAcik){
        // Liste kısa süre sonra yeniden çizilmesin diye bir kare daha bekleyip tekrar ölç.
        setTimeout(function(){
          var t2 = document.querySelector('[data-alt-menu="' + anahtar + '"]') || tetik;
          if(t2.getBoundingClientRect().height > 0) altMenuAc(anahtar, t2);
        }, 60);
        return;
      }
      if(deneme < 30) setTimeout(dene, 100);
    })();
  }catch(e){}
}

// GERİ ROTAYI İZLER (03.12.2026, Abdullah): müşteri penceresi açıkken (Cari / Temas / Geçmiş … sayfasına geçilirken)
// Geri ile bu sayfaya dönülünce aynı müşterinin "Müşteri İşlemleri" penceresi (menü + arama dahil) yeniden açılır.
// Sonraki Geri pencereyi, sonraki menüyü kapatır, en sonunda Ana Sayfa'dan çıkılır — ortak Nav (ust-bar-davranis.js).
if(window.Nav && Nav.durumYakala){
  Nav.durumYakala("menuMusteriPencere", function(){
    try{
      if(!mcMusteriAcikKisi || !mcMusteriAksiyonGosteriliyorMu) return null;   // pencere, aksiyon seçilince kendini kapatır; "açık müşteri" kapandi() ile silinir
      return {id: mcMusteriAcikKisi.id || "", ad: mcMusteriAcikKisi.ad || ""};
    }catch(e){ return null; }
  });
  Nav.durumYukle("menuMusteriPencere", function(d){ if(d && (d.id || d.ad)) mcPopoverGeriAc({id: d.id, ad: d.ad}); });
}

window.addEventListener("istakipAuthHazir", function(ev){
  mcDrawerListesiOlustur();
  mcAracKmDurumunuGetir();
  mcUrldenMenuAc();
  mcPopoverGeriKontrol();
  try{
    var el = document.getElementById("asDrawerEposta");
    if(el && ev.detail && ev.detail.user) el.textContent = ev.detail.user.email;
    mcIsimGuncelle();
  }catch(e){}
});

/* SÜRÜM/KODLAMA GEÇMİŞİ (17.11.2026): ortak çekmece yüklendiğinde
   sürüm geçmişi bileşenini de yükle. Bileşen DOM'da sürüm etiketi yoksa
   sessizce devre dışı kalır; menü ve diğer işlevleri etkilemez. */
(function(){
  try{
    var s = document.createElement("script");
    s.src = "surum-takip.js?v=TKP.06.12.26-22:07.1751";
    s.async = true;
    document.head.appendChild(s);
  }catch(e){ console.warn("Sürüm geçmişi bileşeni yüklenemedi:", e); }
})();
