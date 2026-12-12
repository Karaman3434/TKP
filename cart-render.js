/*
  cart-render.js — TKP.12.12.26-20:14.1850
  GÜNCELLEME (04.11.2026, Abdullah onayı): İşlem Geçmişi penceresi satırları —
  tarih tek satır + altında (Tip), sayılar altında küçük EURO/% (cart-style.css).
  (önceki: TKP.13.11.26-00:15.1587)
  ==============
  02.11.2026: "primSatirIci" bayrağı kaldırıldı (PRİM artık tüm sayfalarda
  ortak GENEL TOPLAM kutusunun içinde — hareket-tablo.js genelToplamHtml);
  Sepet'in görünümü DEĞİŞMEDİ.
  GÜNCELLEME (01.11.2026, Abdullah onayı — mockup üzerinden): HESAPLANDI
  grubunun HareketTablo.grupHtml() çağrısına "primSatirIci:true" eklendi —
  PRİM artık GENEL TOPLAM kutusunun içinde, "Bu işlem kuru" ile aynı satırda
  (bkz. hareket-tablo.js).
  27.10.2026 PERFORMANS KAZANIMI: html2canvas artık sayfa açılışında değil,
  "Tablo Görseli Gönder" gerçekten tıklandığında ilk kez indiriliyor (bkz.
  html2canvasYukle()). Davranış/çıktı değişmedi.
  Sepeti HESAPLANACAK (sarı) / HESAPLANDI (yeşil) belge-tablosu gruplarıyla
  çizer; HESAPLANDI grubunun etiketinde artık EURO KUR rozeti de var.
  Bir ürüne dokununca calc.html'e gidilir (hesapla/düzenle). Kaydet/Gönder
  artık GERÇEKTEN kaydeder (kur tazelik kontrolü + anomali uyarısı + varsa
  aşama seçimi dahil) — ikinci bir onay ekranına gerek yok; başarılı kayıt
  sonrası: "Kaydet" -> Ana Sayfa, "📨 Önizleme İletişim" -> send.html?ac=iletisim
  (doğrudan Mail/WhatsApp kanal seçimi açık gelir, bkz. aşağıdaki not).
  26.10.2026 — KRİTİK HATA DÜZELTMESİ: sepeti sıfırlayan 3 yer de (İşlemi
  İptal Et, Kaydet sonrası Ana Sayfa, Müşterisiz Gönder sonrası) artık
  CartData.sifirla() kullanıyor — doğrudan localStorage yazmak CartData'nın
  bellek içi dizisini boş bırakıyordu, bu da "iptal ediyorum ama sepet hâlâ
  dolu görünüyor" hatasına yol açıyordu (bkz. cart-data.js).
*/

// KAYDET BİLDİRİMİ (03.11.2026, Abdullah onayı): üst bardaki Kaydet tuşuyla
// işlem kaydedilince, Ana Sayfa'ya geçmeden önce kısa bir onay gösterilir.
function kayitBildirimiGoster(mesaj){
  var kutu = document.createElement("div");
  kutu.textContent = "✓ " + mesaj;
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#0e6b34;color:#fff;padding:12px;border-radius:10px;font-size:14px;font-weight:800;text-align:center;z-index:99999;box-shadow:0 4px 14px rgba(0,0,0,.25);";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 2500);
}

// İPTAL BİLDİRİMİ (03.11.2026, Abdullah'ın isteğiyle): Sepet sayfasında Kapat (✕)
// = işlemi iptal et + sepeti boşalt; onay penceresi yok, sadece kısa bilgi.
function iptalBildirimiGoster(){
  var kutu = document.createElement("div");
  kutu.textContent = "İşlem iptal ediliyor…";
  kutu.style.cssText = "position:fixed;top:8px;left:8px;right:8px;background:#b54708;color:#fff;padding:12px;border-radius:10px;font-size:14px;font-weight:800;text-align:center;z-index:99999;box-shadow:0 4px 14px rgba(0,0,0,.3);";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 2500);
}


// SEPET ÜST TASARIMI: işlem türü etiketi ve beyaz tarih/saat paneli.
function cartIslemEtiketiGuncelle(){
  var el = document.getElementById("rotaSeridi");
  var eskiTarih = document.getElementById("cartTarihPaneli");
  if(!el) return;
  if(secilenTipBelli && typeof HareketTablo !== "undefined" && HareketTablo.islemHareketHtml){
    el.className = "cart-islem-hareket-host";
    el.innerHTML = HareketTablo.islemHareketHtml(secilenTip, new Date());
    if(eskiTarih) eskiTarih.classList.add("tp-panel--tarihsiz");   // 04.12.2026: tarih bölümü gizlenir, kur kutuları kalır
  } else {
    el.className = "ub-sayfa-etiket cart-islem-etiketi";
    el.textContent = "SEPET HESAP";
    el.removeAttribute("data-tip");
    if(eskiTarih) eskiTarih.classList.remove("tp-panel--tarihsiz");
  }
}
function cartTarihSaatGuncelle(){
  var d = new Date();
  var aylar = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
  var tarih = document.getElementById("cartTarihMetni");
  var saat = document.getElementById("cartSaatMetni");
  if(tarih) tarih.textContent = d.getDate() + " " + aylar[d.getMonth()] + " " + d.getFullYear();
  if(saat) saat.textContent = String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0");
  var hareketAlani = document.getElementById("rotaSeridi");
  if(secilenTipBelli && hareketAlani && typeof HareketTablo !== "undefined" && HareketTablo.islemHareketHtml){
    hareketAlani.innerHTML = HareketTablo.islemHareketHtml(secilenTip, d);
  }
}

function htmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// Çalışan erişimi — ince ayar izinleri (02.10.2026). auth.js kısıtlı
// olmayan (Abdullah'ın kendi) oturumlarda izinVarMi hiç tanımlamaz/her
// zaman true döner — bkz. auth.js SEPET_ALT_IZIN_ANAHTARLARI.
function crIzinVarMi(anahtar){
  try{
    // 06.12.2026: Kaydet/Gönder ancak "İşlem kaydedebilsin" kayıt yetkisi de açıksa görünür —
    // yetki kapalıyken veritabanı kaydı zaten reddediyordu (düğme çalışmıyor gibi görünüyordu).
    if(anahtar === "sepetGonder" && typeof sayfaIzniVarMi === "function" && !sayfaIzniVarMi("islemKaydet")) return false;
    return (typeof izinVarMi !== "function") || izinVarMi(anahtar);
  }
  catch(e){ return true; }
}

// KISALTMA — KESİN KURAL (19.10.2026, Abdullah onayı — "%20 büyüt" turu):
// TIP_ETIKET_BELGE (belge-render.js) ile BİREBİR aynı kısaltmalar.
var TIP_ETIKET_ROZET = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)
var secilenTip = "siparis";
var secilenTipBelli = false;   // 15.11.2026: işlem türü gerçekten seçildi mi? (İşlem Hareket etiketi buna bakar; seçilmediyse varsayılan "siparis" ekranda gösterilmez)
var musterisizWhatsappTip = ""; // WhatsApp görseli için kullanıcı açıkça seçmeden boş kalır.
var seciliAdresler = {};
var revizeSecimBekleniyor = null;

// Hızlı Hesapla'da manuel kur girilip "Listeye Ekle" ile buraya
// eklendiyse, o kur bu işlem boyunca (Sepet + Gönder) geçerli olmaya
// devam eder — günlük kur değişse bile bu sepet/sipariş etkilenmez.
// Sepet boşalınca (CustomerData.secimiKaldir vb.) bu da temizlenir.
function aktifKuruOku(){
  var override = parseFloat(localStorage.getItem("weiconv2_sepet_kur_override"));
  return (!isNaN(override) && override > 0) ? override : CartData.kurOku();
}
function aktifKurManuelMi(){
  var override = parseFloat(localStorage.getItem("weiconv2_sepet_kur_override"));
  return !isNaN(override) && override > 0;
}

// "Hesaplanan Kur" / "✏️ Manuel Kur" rozetine dokununca açılan popup —
// calc.html'deki Döviz Kuru Seçimi popup'ıyla aynı mantık (Günlük Kuru
// Kullan / Manuel Gir), burada Sepet'e özel kopyası (13.09.2026).
function kurManuelOverlayAc(){
  var gunlukKur = CartData.kurOku();
  document.getElementById("sepetKurGunlukDeger").textContent = CartData.fmt(gunlukKur);
  var manuelAlan = document.getElementById("sepetKurManuelAlan");
  manuelAlan.hidden = true;
  var mevcutOverride = aktifKurManuelMi() ? parseFloat(localStorage.getItem("weiconv2_sepet_kur_override")) : "";
  document.getElementById("sepetKurManuelInput").value = mevcutOverride;
  document.getElementById("btnSepetKurGunluk").className = "kur-secenek-btn" + (!aktifKurManuelMi() ? " kur-secenek-btn--secili" : "");
  document.getElementById("btnSepetKurManuelAc").className = "kur-secenek-btn" + (aktifKurManuelMi() ? " kur-secenek-btn--secili" : "");
  document.getElementById("kurManuelOverlay").hidden = false;
}
function kurManuelOverlayBaglantilariKur(){
  document.getElementById("btnSepetKurGunluk").onclick = function(){
    localStorage.removeItem("weiconv2_sepet_kur_override");
    document.getElementById("kurManuelOverlay").hidden = true;
    sayfayiCiz();
  };
  document.getElementById("btnSepetKurManuelAc").onclick = function(){
    document.getElementById("sepetKurManuelAlan").hidden = false;
    document.getElementById("sepetKurManuelInput").focus();
  };
  // Madde 6 (22.09.2026): TCMB'nin günlük döviz kuru sayfasını yeni
  // sekmede aç — popup kapanmaz, rep TCMB'de bakıp sonra Manuel Gir'e
  // dönebilir.
  document.getElementById("btnSepetKurTcmb").onclick = function(){
    // 04.11.2026: uygulama içi kur kartı (kur-panel.js); yoksa eski davranış.
    if(typeof KurPanel !== "undefined") KurPanel.ac();
    else window.open("https://www.tcmb.gov.tr/kurlar/kurlar_tr.html", "_blank");
  };
  document.getElementById("btnSepetKurManuelKaydet").onclick = function(){
    var deger = parseFloat(document.getElementById("sepetKurManuelInput").value);
    if(isNaN(deger) || deger <= 0){ hataGoster("Geçerli bir kur girin."); return; }
    localStorage.setItem("weiconv2_sepet_kur_override", deger);
    document.getElementById("kurManuelOverlay").hidden = true;
    sayfayiCiz();
  };
  document.getElementById("btnKurManuelVazgec").onclick = function(){
    document.getElementById("kurManuelOverlay").hidden = true;
  };
}

function adresleriBelirle(musteri){
  seciliAdresler = {};
  // İŞLEM İÇİN SEÇİM (WG.090926.196): Cari Kart'ta işaretlenen fatura/
  // teslimat adresi indeksi varsa onu kullan; yoksa (kart üzerinden
  // gelinmediyse) ilk kayda düş — eski davranış.
  var secim = {};
  try{ secim = JSON.parse(localStorage.getItem("weiconv2_secili_iletisim")||"{}"); }catch(e){}
  if(musteri.faturaAdresleri && musteri.faturaAdresleri.length){
    var fi = (secim.fatura!=null && musteri.faturaAdresleri[secim.fatura]) ? secim.fatura : 0;
    seciliAdresler.faturaAdresi = musteri.faturaAdresleri[fi];
  }
  if(musteri.teslimatAdresleri && musteri.teslimatAdresleri.length && secim.teslimat !== -1){
    var ti = (secim.teslimat!=null && musteri.teslimatAdresleri[secim.teslimat]) ? secim.teslimat : 0;
    seciliAdresler.teslimatAdresi = musteri.teslimatAdresleri[ti];
  }
  // KÖK NEDEN DÜZELTMESİ (14.09.2026): fatura/teslimat adresi seçimi kayda
  // işleniyordu ama YETKİLİ seçimi hiç işlenmiyordu — bu yüzden Belge
  // Önizleme (kayıt kaydedildikten sonra) her zaman cari karttaki TÜM
  // yetkilileri gösteriyordu, Formu Görüntüle ise doğru tek kişiyi
  // gösteriyordu (o an localStorage'dan taze okuyordu). Artık seçili
  // yetkili de kayda işleniyor — bkz. send-data.js, belge-render.js.
  if(musteri.iletisimler && musteri.iletisimler.length){
    var yl = CustomerData.seciliYetkilileriCoz(musteri, secim);   // 12.11.2026: önce ada göre (tek kaynak)
    seciliAdresler.yetkili = yl[0] || musteri.iletisimler[0];
    // ÇOKLU YETKİLİ (08.11.2026, Abdullah onayı — yeni İşlem Yap popup'ı): secim.yetkililer
    // (indeks dizisi) varsa hepsi kayda işlenir; yoksa tek seçili yetkili (eski davranış).
    seciliAdresler.yetkililer = yl.length ? yl : [seciliAdresler.yetkili];
  }
}

// BİRLEŞİK SAYFA (02.10.2026, Abdullah'ın isteğiyle): artık calc.html'e
// YÖNLENDİRMİYOR — "birebir aynı" hesaplama arayüzünü #hpOverlay popup'ı
// olarak bu sayfanın içinde açıyor (bkz. hesapla-popup.js). Satır hem
// HESAPLANACAK (sarı) hem HESAPLANDI (yeşil) grubunda aynı şekilde çalışır.
function urunuHesaplamayaGonder(idx){
  var urun = CartData.liste().find(function(u){ return u.idx === idx; });
  if(!urun) return;
  if(typeof HesaplaPopup !== "undefined") HesaplaPopup.ac(urun, urun.idx);
}

// Cari Bilgi bilgisi artık standart .musteri-serit — işlem türü rozeti
// artık burada DEĞİL, HESAPLANDI grubunun etiket satırının sonunda
// gösteriliyor (27.09.2026, Abdullah'ın isteğiyle — bkz. sayfayiCiz()).
// "🕓 Geçmiş" butonu (12.10.2026, Abdullah onayı) — SADECE bu sayfada açık.
// gonderDisabledMi (01.11.2026): sepet henüz tamamlanmadıysa (hesaplanmamış
// ürün varsa) veya "sepetGonder" izni yoksa true geçilir — izin yoksa buton
// hiç basılmaz (gonderButonu olarak izne göre render edilir), izin VARSA
// ama sepet tamam değilse buton görünür ama pasif/tıklanamaz kalır.
function cariBilgiOzetiHtml(musteri, gonderDisabledMi){
  var izinVar = crIzinVarMi("sepetGonder");
  var esc = (typeof HareketTablo !== "undefined" && HareketTablo.htmlEsc) ? HareketTablo.htmlEsc : function(s){return String(s||"").replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
  // YENİ TASARIM (03.12.2026, Abdullah onayı): tek kaynak MusteriSeridi.kart (lacivert şerit). GEÇMİŞ tuşu kalktı
  // (artık üst bardaki İ/BİM tuşundan açılır); GÖNDER tuşu da görünmez — üst bardaki Gönder (ust-bar-eylem.js)
  // #btnMusteriGonder'i hedef alıp durumunu (disabled) okuduğu için eleman DOM'da, ama GİZLİ duruyor.
  var kart = (typeof MusteriSeridi !== "undefined" && MusteriSeridi.kart)
    ? MusteriSeridi.kart(musteri, {})
    : "<div class='ms-kart'><b>" + esc(musteri.ad||"") + "</b></div>";
  return "<div class='cart-cari-kart'>" + kart + "</div>"
    + (izinVar ? "<button type='button' class='ms-gonder-btn cart-gizli-hedef' id='btnMusteriGonder' tabindex='-1' aria-hidden='true' style='display:none'" + (gonderDisabledMi ? " disabled" : "") + "></button>" : "");
}

// MÜŞTERİSİZ GÖNDER ŞERİDİ (01.11.2026, Abdullah onayı — mockup üzerinden):
// müşteri seçili değilken cariBilgiAlani'nda gösterilen ince şerit —
// SADECE Gönder ikonunun (musterisizOnizlemeAc akışı) her zaman erişilebilir
// olmasını sağlar, kayıt/müşteri bilgisi YOK. tamamMi false ise buton pasif.
function musterisizGonderSeridiHtml(tamamMi){
  var ikon = (typeof IkonSvg !== "undefined") ? IkonSvg.svg("gonder") : "";
  return "<div class='sepet-musterisiz-gonder-serit'>"
    + "<span class='smg-metin'>👤 Müşteri seçilmedi</span>"
    + "<button type='button' class='ms-gonder-btn' id='btnSepetGonderMusterisiz' title='Gönder' aria-label='Gönder'" + (tamamMi ? "" : " disabled") + ">" + ikon + "</button>"
    + "</div>";
}

// MÜŞTERİ İŞLEM GEÇMİŞİ POPUP'I (12.10.2026, Abdullah onayı) — müşteri
// şeridindeki "🕓 Geçmiş" butonu. Hesaplama sırasında sayfadan hiç
// ayrılmadan, bu müşteriye bugüne kadar teklif/proforma/numune/sipariş
// olarak girilmiş TÜM ürünlerin fiyat/iskonto geçmişini gösterir — AYNI
// veri kaynağı (ReportsData.musteriUrunGecmisi), customer-detail.html'deki
// "📦 Ürün Geçmişi" ekranıyla birebir aynı mantık/kod deseni (bkz.
// detail-render.js urunGecmisiniAc()). KÖK NEDEN (bu özelliğin eklenme
// sebebi): bu müşteriye daha önce FİYAT TEKLİFİ verilmiş ama SİPARİŞE
// dönüşmemişse, Hızlı Hesapla'daki otomatik "geçmiş alım ipucu" eskiden
// görünmüyordu (SADECE sipariş kayıtlarına bakıyordu) — bu artık
// reports-data.js'te düzeltildi, bu popup da aynı düzeltilmiş veriyi
// kullanıyor.
var TIP_ETIKET_MUSTERI_GECMIS = TipEtiket.kisa;
// Geçmiş ürün alımları yalnızca üst bardaki İ tuşundan açılır.
function cartGecmisPopoverKonumla(){
  var ov = document.getElementById("musteriGecmisOverlay");
  var btn = document.getElementById("btnCartBilgi");
  if(!ov || !btn) return;
  var kutu = ov.querySelector(".tip-secim-kutu");
  if(!kutu) return;
  var r = btn.getBoundingClientRect();
  // 03.12.2026 (Abdullah isteği): pencere kenardan kenara — tam ekran genişliği, sol=0.
  var w = window.innerWidth;
  var left = 0;
  kutu.style.setProperty("position", "fixed", "important");
  kutu.style.setProperty("width", w + "px", "important");
  kutu.style.setProperty("max-width", w + "px", "important");
  kutu.style.setProperty("left", left + "px", "important");
  var bar = document.querySelector(".app-ust-sabit .ub-grup") || btn;
  var ust = Math.max(r.bottom, bar.getBoundingClientRect().bottom) + 6;
  kutu.style.setProperty("top", ust + "px", "important");
  kutu.style.setProperty("max-height", "calc(100dvh - " + Math.round(ust) + "px - 6px)", "important");
}

// İŞLEM GEÇMİŞİNDEN SEPETE EKLE (10.11.2026, Abdullah isteği): geçmiş tablosunda
// ürün satırına dokununca ürün DİREKT sepete eklenir (pencere açık kalır, birden
// fazla ürün seçilebilir). Adet ve iskonto müşterinin o ürünü son aldığı kayıttan;
// liste fiyatı katalogdaki GÜNCEL fiyat (katalogda yoksa son kayıttaki fiyat).
// %100 iskontolu (bedelsiz) satırlar özel etiket sorduğu için normal Hesapla
// penceresiyle açılır. Yetki: Hesapla/Sepete ekle izni (sepetHesaplaAc) gerekir.
var mgSatirlar = [];
var mgSepetteSayi = {};
// SEPET ↔ GEÇMİŞ EŞLEŞMESİ (03.12.2026, Abdullah isteği): sepetteki ürün bu müşteriye daha önce satılmışsa
// BİM (İ) tuşunda "!" çıkar. Eşleşme: Berta kodu, Abas kodu veya ürün adından biri aynıysa.
function mgAnahtarlar(berta, abas, ad){
  var r = [];
  function ek(on, v){ v = String(v||"").trim().toLocaleLowerCase("tr-TR"); if(v && v !== "-") r.push(on + v); }
  ek("b:", berta); ek("a:", abas); ek("n:", ad);
  return r;
}
function mgSepetteMi(berta, abas, ad){
  var anahtarlar = mgAnahtarlar(berta, abas, ad);
  if(!anahtarlar.length) return false;
  var liste = (typeof CartData !== "undefined" && CartData.liste) ? CartData.liste() : [];
  for(var i=0;i<liste.length;i++){
    var k = mgAnahtarlar(liste[i].berta, liste[i].abas, liste[i].ad);
    for(var j=0;j<k.length;j++){ if(anahtarlar.indexOf(k[j]) > -1) return true; }
  }
  return false;
}
var mgOnbellek = {id:null, ts:0, gruplar:[]};
function mgGruplariAl(musteri, taze){
  try{
    if(!musteri || typeof ReportsData === "undefined" || typeof ReportsData.musteriUrunGecmisi !== "function") return [];
    var simdi = Date.now();
    if(!taze && mgOnbellek.id === musteri.id && (simdi - mgOnbellek.ts) < 30000) return mgOnbellek.gruplar;
    var g = ReportsData.musteriUrunGecmisi(musteri.ad, musteri.id) || [];
    // Boş sonuç önbelleğe ALINMAZ (rapor verisi geç yüklenebilir)
    mgOnbellek = g.length ? {id: musteri.id, ts: simdi, gruplar: g} : {id:null, ts:0, gruplar:[]};
    return g;
  }catch(e){ return []; }
}
// Sepetteki, bu müşteriye daha önce satılmış ürün sayısı
function mgSepettekiEslesmeSayisi(musteri, taze){
  var gruplar = mgGruplariAl(musteri, taze);
  if(!gruplar.length) return 0;
  var anahtarSeti = {};
  gruplar.forEach(function(g){ var k0 = g.kayitlar && g.kayitlar[0]; mgAnahtarlar(k0 && k0.berta, k0 && k0.abas, g.ad).forEach(function(a){ anahtarSeti[a] = 1; }); });
  var liste = (typeof CartData !== "undefined" && CartData.liste) ? CartData.liste() : [];
  var sayi = 0;
  liste.forEach(function(u){ if(mgAnahtarlar(u.berta, u.abas, u.ad).some(function(a){ return anahtarSeti[a]; })) sayi++; });
  return sayi;
}
// İ (BİM) tuşundaki kırmızı "!" rozeti
function cartBilgiRozetiGuncelle(){
  try{
    var rozet = document.getElementById("cartBilgiRozet");
    if(!rozet) return;
    var musteri = (typeof CustomerData !== "undefined") ? CustomerData.seciliyiOku() : null;
    var n = musteri ? mgSepettekiEslesmeSayisi(musteri, false) : 0;
    rozet.hidden = !(n > 0);
    var btn = document.getElementById("btnCartBilgi");
    if(btn) btn.setAttribute("aria-label", n > 0 ? ("Geçmiş alımlar — sepetteki " + n + " ürünü müşteri daha önce almış") : "Müşterinin geçmiş ürün alımları");
  }catch(e){}
}
function mgToastGoster(metin){
  var kutu = document.createElement("div");
  kutu.textContent = metin;
  kutu.style.cssText = "position:fixed;bottom:16px;left:8px;right:8px;background:#1e8449;color:#fff;padding:11px;border-radius:10px;font-size:14px;font-weight:800;text-align:center;z-index:99999;box-shadow:0 4px 14px rgba(0,0,0,.3);";
  document.body.appendChild(kutu);
  setTimeout(function(){ kutu.remove(); }, 1600);
}
function mgGuncelFiyat(berta, abas, yedek){
  try{
    if(typeof ProductData === "undefined") return yedek;
    var tumu = ProductData.ara("");
    var b = (berta||"").toLocaleLowerCase("tr-TR"), a = (abas||"").toLocaleLowerCase("tr-TR");
    for(var i=0;i<tumu.length;i++){
      var bilgi = ProductData.urunBilgisi(tumu[i].item);
      if(((bilgi.berta||"").toLocaleLowerCase("tr-TR") === b) && ((bilgi.abas||"").toLocaleLowerCase("tr-TR") === a)){
        return (bilgi.fiyat != null && !isNaN(parseFloat(bilgi.fiyat))) ? parseFloat(bilgi.fiyat) : yedek;
      }
    }
  }catch(e){}
  return yedek;
}
// ÜRÜN GEÇMİŞİNDEN SEPETE (09.12.2026, Abdullah onayı — taslak 1/2): customer-detail.html Ürün Geçmişi'nde seçilen
// ürünler "weiconv2_gecmisten_sepete" ile gelir. Her ürün SON satıştaki iskonto + adetle, katalogdaki GÜNCEL liste
// fiyatıyla eklenir. Liste değiştiyse eski liste ve eski net satıra yazılır (eskiListe/eskiNet) — Sepet'te çizili
// gösterilir (bkz. sepetEskiFiyatlariIsle). Bu alanlar yalnız Sepet ekranı içindir, kayda/gönderime girmez.
function katalogFiyatiBul(berta, abas){
  try{
    if(typeof ProductData === "undefined") return null;
    var b = String(berta||"").toLocaleLowerCase("tr-TR").trim(), a = String(abas||"").toLocaleLowerCase("tr-TR").trim();
    if(!b && !a) return null;
    var tumu = ProductData.ara(""), yedek = null;
    for(var i=0;i<tumu.length;i++){
      var bilgi = ProductData.urunBilgisi(tumu[i].item);
      var bb = String(bilgi.berta||"").toLocaleLowerCase("tr-TR").trim(), aa = String(bilgi.abas||"").toLocaleLowerCase("tr-TR").trim();
      var f = parseFloat(bilgi.fiyat);
      if(isNaN(f)) continue;
      if((!b || bb === b) && (!a || aa === a)) return f;          // iki kod da uyuyor
      if(yedek === null && ((b && bb === b) || (a && aa === a))) yedek = f;   // tek kod uyuyor
    }
    return yedek;
  }catch(e){ return null; }
}
function gecmistenGelenleriEkle(){
  var veri = null;
  try{ veri = JSON.parse(localStorage.getItem("weiconv2_gecmisten_sepete") || "null"); }catch(e){}
  if(!veri || !Array.isArray(veri.urunler)) return;
  if(!veri.ts || Date.now() - veri.ts > 10*60*1000){ localStorage.removeItem("weiconv2_gecmisten_sepete"); return; }
  var yapildi = false;
  function dene(zorla){
    if(yapildi) return;
    var katalogHazir = false;
    try{ katalogHazir = typeof ProductData !== "undefined" && ProductData.ara("").length > 0; }catch(e){}
    if(!katalogHazir && !zorla) return;
    yapildi = true;
    try{ localStorage.removeItem("weiconv2_gecmisten_sepete"); }catch(e){}
    var eklenen = 0, degisen = 0, bulunamayan = 0, zatenVar = 0;
    veri.urunler.forEach(function(u, i){
      if(mgSepetteMi(u.berta, u.abas, u.ad)){ zatenVar++; return; }
      var guncel = katalogHazir ? katalogFiyatiBul(u.berta, u.abas) : null;
      if(guncel === null) bulunamayan++;
      var liste = guncel !== null ? guncel : (parseFloat(u.listeFiyat) || 0);
      var yeni = {idx: "gecmis_" + Date.now() + "_" + i, ad: u.ad, berta: u.berta || "", abas: u.abas || "",
        listeFiyat: liste, dipFiyat: CartData.dipFiyatOner(liste), iskonto: parseFloat(u.iskonto) || 0,
        adet: parseFloat(u.adet) || 1, hesaplandi: true};
      if(u.ozelEtiket) yeni.ozelEtiket = u.ozelEtiket;
      if(guncel !== null && Math.abs(guncel - (parseFloat(u.listeFiyat) || 0)) > 0.005){
        yeni.eskiListe = parseFloat(u.listeFiyat) || 0;
        yeni.eskiNet = parseFloat(u.netFiyat) || 0;
        degisen++;
      }
      CartData.ekle(yeni);
      eklenen++;
    });
    sayfayiCiz();
    var parca = [];
    if(eklenen) parca.push("✓ " + eklenen + " ürün son iskontoyla sepete eklendi");
    if(zatenVar) parca.push(zatenVar + " ürün zaten sepetteydi");
    if(degisen) parca.push(degisen + " ürünün liste fiyatı değişmiş");
    if(parca.length) mgToastGoster(parca.join(" · "));
    if(bulunamayan) hataGoster(bulunamayan + " ürün katalogda bulunamadı — son satıştaki liste fiyatıyla eklendi, kontrol edin.");
  }
  try{ if(typeof ProductData !== "undefined" && ProductData.katalogDegistiginde) ProductData.katalogDegistiginde(function(){ dene(false); }); }catch(e){}
  dene(false);
  setTimeout(function(){ dene(true); }, 8000);
}

function mgSatiriSepeteEkle(i){
  try{
    var v = mgSatirlar[i];
    if(!v) return;
    if(typeof izinVarMi === "function" && !izinVarMi("sepetHesaplaAc")) return;
    if(v.iskonto >= 100){
      if(typeof HesaplaPopup !== "undefined"){
        document.getElementById("musteriGecmisOverlay").hidden = true;
        HesaplaPopup.ac({ad:v.ad, berta:v.berta, abas:v.abas, fiyat:mgGuncelFiyat(v.berta, v.abas, v.listeFiyat)}, null);
      }
      return;
    }
    // Yanlışlıkla çift dokunuşta aynı ürün iki kez eklenmesin (pencere açıkken)
    if(mgSepetteSayi[v.ad]){ mgToastGoster("Bu ürün zaten sepete eklendi"); return; }
    var liste = mgGuncelFiyat(v.berta, v.abas, v.listeFiyat);
    var mgYeni = {
      idx: "manuel_" + Date.now(), ad: v.ad, berta: v.berta, abas: v.abas,
      listeFiyat: liste, dipFiyat: CartData.dipFiyatOner(liste),
      iskonto: v.iskonto, adet: (v.adet || 1), hesaplandi: true
    };
    // 09.12.2026: liste fiyatı değiştiyse eski liste/net Sepet'te çizili gösterilir (sepetEskiFiyatlariIsle)
    if(Math.abs((parseFloat(liste)||0) - (parseFloat(v.listeFiyat)||0)) > 0.005){ mgYeni.eskiListe = v.listeFiyat; mgYeni.eskiNet = v.netFiyat; }
    CartData.ekle(mgYeni);
    var anahtar = v.ad;
    mgSepetteSayi[anahtar] = (mgSepetteSayi[anahtar] || 0) + 1;
    var kartEl = document.querySelector("#musteriGecmisTabloGovde .mg-kart[data-i='" + i + "']");
    if(kartEl){
      kartEl.classList.add("mg-kart--sepette");
      if(!kartEl.querySelector(".mg-sepette")){
        var ad = kartEl.querySelector(".mg-kart-ad");
        if(ad){ var r = document.createElement("span"); r.className = "mg-sepette"; r.textContent = "Sepette"; ad.appendChild(r); }
      }
    }
    sayfayiCiz();
    mgToastGoster("✓ Sepete eklendi: " + v.ad);
  }catch(e){ hataGoster("Sepete eklenemedi: " + e.message); }
}

function musteriGecmisiniAc(){
  try{
    if(typeof ReportsData === "undefined" || typeof ReportsData.musteriUrunGecmisi !== "function"){
      hataGoster("İşlem geçmişi şu an yüklenemedi.");
      return;
    }
    var musteri = CustomerData.seciliyiOku();
    if(!musteri) return;
    // Her üründen SADECE en yeni kayıt (kayitlar[0]) gösterilir (12.10.2026). Gruplar zaten en yeniden eskiye sıralı.
    // YENİ TASARIM (03.12.2026, Abdullah onayı): tablo yerine ürün kartları; SEPETTE olan ürünler en üstte,
    // yeşil çerçeveli + "Sepette" rozetli. Veri/dokununca-sepete-ekle mantığı aynı.
    var gruplar = mgGruplariAl(musteri, true);
    var govdeEl = document.getElementById("musteriGecmisTabloGovde");
    var seritEl = document.getElementById("mgSerit");
    var uyariEl = document.getElementById("mgUyari");
    var ikEl = document.getElementById("mgBaslikIk");
    if(ikEl && !ikEl.firstChild && typeof IkonSvg !== "undefined") ikEl.innerHTML = IkonSvg.svg("gecmis");
    if(seritEl && typeof MusteriSeridi !== "undefined") seritEl.innerHTML = MusteriSeridi.kart(musteri, {});
    mgSepetteSayi = {};
    mgSatirlar = [];

    if(gruplar.length === 0){
      govdeEl.innerHTML = "<div class='mg-bos'>Bu müşteriye henüz sipariş/teklif olarak girilmiş bir ürün yok.</div>";
      if(uyariEl) uyariEl.hidden = true;
    } else {
      var ogeler = gruplar.map(function(g){
        var k = g.kayitlar[0];
        return {g: g, k: k, sepette: mgSepetteMi(k.berta, k.abas, g.ad)};
      });
      var sepetteSayi = ogeler.filter(function(o){ return o.sepette; }).length;
      // sepettekiler önce (kendi içinde sıra korunur)
      ogeler = ogeler.filter(function(o){ return o.sepette; }).concat(ogeler.filter(function(o){ return !o.sepette; }));
      function sayiBlok(et, deger, alt, sinif){
        return "<div class='mg-ol" + (sinif ? " " + sinif : "") + "'><i>" + et + "</i><b>" + deger + "</b><u>" + (alt || "&nbsp;") + "</u></div>";
      }
      govdeEl.innerHTML = ogeler.map(function(o, gi){
        var g = o.g, k = o.k;
        mgSatirlar[gi] = {ad: g.ad, berta: k.berta||"", abas: k.abas||"", adet: k.adet||0, listeFiyat: k.listeFiyat||0, iskonto: k.iskonto||0, netFiyat: k.netFiyat||0};
        var tipEtiket = TIP_ETIKET_MUSTERI_GECMIS[k.tip] || "";
        var d = new Date(k.ts);
        var tarihFormatli = String(d.getDate()).padStart(2,"0") + "." + String(d.getMonth()+1).padStart(2,"0") + "." + String(d.getFullYear()).slice(-2);
        return "<div class='mg-kart" + (o.sepette ? " mg-kart--sepette" : "") + "' data-i='" + gi + "'>"
          + "<div class='mg-kart-bas'>"
            + (k.berta ? "<span class='mg-kod mg-kod--b'>" + (typeof FirmaAyar!=='undefined'?FirmaAyar.kod1():'BERTA') + " " + htmlEsc(k.berta) + "</span>" : "")
            + (k.abas ? "<span class='mg-kod mg-kod--a'>" + (typeof FirmaAyar!=='undefined'?FirmaAyar.kod2():'ABAS') + " " + htmlEsc(k.abas) + "</span>" : "")
          + "</div>"
          + "<div class='mg-kart-ad'><span class='mg-ad-metin'>" + htmlEsc(g.ad) + "</span>" + (o.sepette ? "<span class='mg-sepette'>Sepette</span>" : "") + "</div>"
          + "<div class='mg-olcu'>"
            + sayiBlok("TARİH", tarihFormatli, htmlEsc(tipEtiket).toLocaleUpperCase("tr-TR"), "mg-ol--tarih")
            + sayiBlok("ADET", (k.adet||0), "")
            + sayiBlok("LİSTE", CartData.fmt(k.listeFiyat), (PB_FY()))
            + sayiBlok("İSK", String(Math.round((k.iskonto||0)*100)/100).replace(".", ","), "%", "mg-ol--isk")
            + sayiBlok("NET", CartData.fmt(k.netFiyat), (PB_FY()), "mg-ol--net")
          + "</div></div>";
      }).join("");
      if(uyariEl){
        if(sepetteSayi > 0){
          uyariEl.innerHTML = "<span class='mg-uyari-ik'>!</span><span>Sepetteki " + sepetteSayi + " ürünü bu müşteri daha önce almış</span>";
          uyariEl.hidden = false;
        } else uyariEl.hidden = true;
      }
    }
    document.getElementById("musteriGecmisOverlay").hidden = false;
    cartGecmisPopoverKonumla();
  }catch(e){ hataGoster("İşlem geçmişi açılamadı: " + e.message); }
}

// SAĞA/SOLA ÇEKİNCE İŞLEM İPTAL (26.10.2026, Abdullah onayı — mockup
// üzerinden). Kod/tarih şeridini (.belge-belge-baslik-serit--mavi) çekince
// kırmızı "🗑️ İşlemi İptal Et" belirir — dokununca gerçek buton mantığı
// TEK yerde kalsın diye, aşağıda (DOMContentLoaded içinde) zaten tanımlı
// #btnSepetIptal'e .click() ile devrediliyor — o buton artık hiç
// GÖSTERİLMİYOR (her zaman [hidden]), sadece bu şeritten tetiklenen
// programatik bir hedef olarak duruyor. Kendi onay penceresi (iptalOnayGoster/
// #iptalOnayOverlay) DEĞİŞMEDİ — çekme + dokunma + "Evet, Sil ve Çık" onayı,
// 3 kasıtlı adım (bütün sepeti/müşteriyi silip ana sayfaya dönen, geri
// alınamaz bir işlem olduğu için satır bazlı "çekince SİL"den daha temkinli
// tutuldu — o işlemde onay sorulmuyordu, burada soruluyor).
function kodSeridiIptalEtkilesimBagla(container){
  if(!container) return;
  var serit = container.querySelector(".belge-belge-baslik-serit--mavi");
  if(!serit || serit.querySelector(".islem-serit-iptal-btn")) return;
  serit.classList.add("islem-serit-iptal-sarmalayici");
  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "islem-serit-iptal-btn";
  btn.textContent = "🗑️ İşlemi İptal Et — Sepeti Boşalt";
  btn.setAttribute("aria-label", "İşlemi iptal et, sepeti boşalt");
  btn.onclick = function(e){
    e.stopPropagation();
    var proxy = document.getElementById("btnSepetIptal");
    if(proxy) proxy.click();
  };
  serit.appendChild(btn);

  var basX = null, basY = null, kaydirildiMi = false;
  serit.addEventListener("touchstart", function(e){
    if(e.touches.length !== 1) return;
    basX = e.touches[0].clientX;
    basY = e.touches[0].clientY;
  }, {passive:true});
  serit.addEventListener("touchend", function(e){
    if(basX === null) return;
    var t = (e.changedTouches && e.changedTouches[0]) || null;
    var dx = t ? (t.clientX - basX) : 0;
    var dy = t ? (t.clientY - basY) : 0;
    basX = null; basY = null;
    if(Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.5){
      kaydirildiMi = true;
      serit.classList.toggle("islem-serit-iptal-acik");
    }
  }, {passive:true});
  serit.addEventListener("click", function(){
    if(kaydirildiMi){ kaydirildiMi = false; return; }
    if(serit.classList.contains("islem-serit-iptal-acik")){
      serit.classList.remove("islem-serit-iptal-acik");
    }
  });
}

function sayfayiCiz(){
  try{
    var liste = CartData.liste();
    cartIslemEtiketiGuncelle();
    var bosMesaj = document.getElementById("sepetBosMesaj");
    var devamUyari = document.getElementById("devamUyari");
    var grupSariAlani = document.getElementById("grupSariAlani");
    var grupYesilAlani = document.getElementById("grupYesilAlani");
    var musteri = CustomerData.seciliyiOku();
    // YUKARI TAŞINDI (01.11.2026): Gönder butonu artık cariBilgiAlani
    // içinde render edildiği için (musteri-serit ya da müşterisiz şerit),
    // etkin/pasif durumunun HTML üretilirken hazır olması gerekiyor.
    var gonderVarMi = crIzinVarMi("sepetGonder");
    var tamamMi = CartData.tamamHesaplandiMi();

    if(liste.length === 0){
      // MÜŞTERİ ŞERİDİ BOŞ SEPETTE DE (03.11.2026, Abdullah'ın isteğiyle):
      // müşteri daha önce seçildiyse sepet sayfası açılır açılmaz arama
      // kutusunun altında görünür — ürün eklenmesi beklenmez.
      if(musteri){
        document.getElementById("cariBilgiAlani").innerHTML = cariBilgiOzetiHtml(musteri, true);
      } else {
        document.getElementById("cariBilgiAlani").innerHTML = "";
      }
      cartBilgiRozetiGuncelle();
      grupSariAlani.innerHTML = "";
      grupYesilAlani.innerHTML = "";
      var fdu = document.getElementById("fiyatDegistiUyari"); if(fdu) fdu.hidden = true;
      bosMesaj.hidden = false;
      bosMesaj.textContent = "Sepetiniz boş. Yukarıdaki arama kutusundan ürün bulup HESAPLA'ya dokunun.";
      document.getElementById("btnSepetIptal").hidden = true;
      devamUyari.hidden = true;
      return;
    }
    bosMesaj.hidden = true;
    // KALDIRILDI (26.10.2026, Abdullah onayı — mockup üzerinden): bu buton
    // artık HİÇ gösterilmiyor ("En altta ki paneli kaldır") — [hidden]
    // olarak kalıyor, SADECE yukarıdaki kodSeridiIptalEtkilesimBagla'nın
    // programatik .click() hedefi olarak DOM'da duruyor (onclick mantığı
    // aşağıda, DOMContentLoaded içinde, DEĞİŞMEDİ).

    // MÜŞTERİSİZ SEPET (13.10.2026, Abdullah onayı): müşteri seçilmeden de
    // ürün eklenip hesaplanabilir — Cari Bilgi şeridi/adresler SADECE
    // müşteri seçiliyse gösterilir. GÖNDER (01.11.2026'dan itibaren TEK
    // buton — eski "Kaydet" kalktı) müşteri seçiliyse kaydedip gönderiyor,
    // müşteri seçili değilse müşterisiz hızlı gönderim akışına
    // (musterisizOnizlemeAc) düşüyor — bkz. kaydetTiklandi(). Her iki
    // durumda da Gönder erişilebilir olmalı, bu yüzden müşterisiz modda da
    // artık ince bir "Gönder" şeridi gösteriliyor (eskiden bu alan tamamen
    // boştu).
    if(musteri){
      document.getElementById("cariBilgiAlani").innerHTML = cariBilgiOzetiHtml(musteri, !tamamMi);
      cartBilgiRozetiGuncelle();
      // EKLENDİ (27.10.2026, Abdullah onayı — "Yeni Rota" turu): isme
      // dokununca Cari Kart (fatura/teslimat/yetkili seçimi + not ekleme
      // için) AYRI bir sayfa olarak açılır — musteri-serit.js'e (11 sayfada
      // paylaşılan bileşen) DOKUNULMADI, tıklama SADECE burada eklendi.
      // Görsel ipucu/ikon YOK (Abdullah'ın isteğiyle) — bkz. cart-style.css
      // #cariBilgiAlani .ms-ad (sadece imleç).
      // KALDIRILDI (03.11.2026, Abdullah onayı): müşteri adına dokununca Cari
      // Kart açılması artık Sepet'te YOK — yetkili/teslimat seçimi Gönder
      // (send.html) ekranındaki müşteri adına dokunarak yapılır.
      adresleriBelirle(musteri);
    } else {
      // DEĞİŞİKLİK (01.11.2026, Abdullah onayı): müşterisiz modda artık
      // boş bırakılmıyor — Gönder'in HER ZAMAN erişilebilir olması gerektiği
      // için ince bir şerit geldi (sadece izin varsa gösterilir, eski
      // "sepetGonder" izin kuralıyla aynı).
      document.getElementById("cariBilgiAlani").innerHTML = gonderVarMi ? musterisizGonderSeridiHtml(tamamMi) : "";
      cartBilgiRozetiGuncelle();
      seciliAdresler = {};
    }
    var gonderBtnEl = document.getElementById("btnMusteriGonder") || document.getElementById("btnSepetGonderMusterisiz");
    if(gonderBtnEl) gonderBtnEl.onclick = function(){ kaydetTiklandi("gonder"); };

    var kur = aktifKuruOku();
    var kdv = CartData.kdvOku();
    var hesapla = function(u){ return CartData.hesapla(u, kur, kdv); };

    var bekleyenler = liste.filter(function(u){ return !u.hesaplandi; });
    var hesaplananlar = liste.filter(function(u){ return u.hesaplandi; });

    // KOD/TARİH ŞERİDİ (15.10.2026, Abdullah onayı) — Belge Önizleme'deki
    // "TÜR · KOD TARİH" şeridi artık Sepet'in HER İKİ grubunda da var.
    // Gerçek SP/FT/PF/NM kodu ancak Gönder'de kaydet() çağrılınca
    // (send-data.js) üretiliyor — burada henüz yok, bu yüzden "(taslak)"
    // ibaresiyle BUGÜNÜN tarih/saatini gösteriyoruz.

    // TASARIM EŞİTLİĞİ (15.10.2026, Abdullah'ın bildirdiği hata): HESAPLANACAK
    // grubu HESAPLANDI ile aynı tasarıma (kod/tarih şeridi + tür rozeti)
    // sahip değildi — artık kendi (turuncu) rengiyle AYNI yapı burada da var.
    // GÜNCELLEME (19.10.2026, Abdullah onayı — "7 fotoğraf" turu): "(taslak)"
    // ibaresi ve tekrarlı tür rozeti (etiketRozet — kod/tarih şeridinde zaten
    // "FİYAT TEKLİFİ" yazıyordu, altındaki renkli şeritte bir daha vardı)
    // kaldırıldı.
    // BİRLEŞTİRME (26.10.2026, Abdullah onayı — mockup üzerinden): yukarıdaki
    // notun aksine, renkli HESAPLANACAK/HESAPLANDI şeridi (.hareket-grup-
    // etiket) artık BURADA YOK — "etiket" opt'u hiç geçilmiyor, grupHtml()
    // o div'i üretmiyor. İşlem durumu artık kod/tarih şeridinin KENDİSİNİN
    // işlem türüne özel renk alt zeminiyle gösteriliyor (bkz.
    // cart-tablo-style-v2.css .tip-* background kuralları, SADECE
    // .cart-sayfa altında — Belge Önizleme/Gönder'in kendi kullanımı
    // ETKİLENMEDİ, onlar hâlâ etiket geçiyor).
    grupSariAlani.innerHTML = bekleyenler.length === 0 ? "" : HareketTablo.grupHtml({
      tip: secilenTip,
      urunler: bekleyenler,
      hesapla: function(){ return null; },
      zeminSinifi: "hareket-satir--sari",
      primGizli: false
    });

    // KALDIRILDI (26.10.2026, Abdullah onayı — SEÇ butonu sadeleştirme):
    // burada "sepetHesaplandiGoster" iznine göre bu YEŞİL grubun tamamen
    // gizlenmesi vardı. SEÇ kalktığı için her ürün artık hesaplanmış olarak
    // giriyor (bekleyenler HER ZAMAN boş) — bu grup, sepetin GÖSTERİLEBİLECEĞİ
    // TEK yer. İzin kapalıyken eski davranış aynen kalsaydı, o izni kapalı
    // olan bir çalışan ürün ekleyebilecek ama sepetini HİÇ GÖREMEYECEKTİ
    // (boşmuş gibi görünürdü) — bu yüzden izin kontrolü kaldırıldı. İzin
    // tanımı (cihaz-kullanici-render.js/calisan-erisim-render.js ayarlar
    // ekranı) geriye dönük uyumluluk için duruyor, ama artık hiçbir etkisi
    // yok — sepet erişimi zaten "sepet" ana izniyle kontrol ediliyor.
    var hesaplananToplam = 0;
    hesaplananlar.forEach(function(u){ hesaplananToplam += hesapla(u).toplamEuro; });
    grupYesilAlani.innerHTML = hesaplananlar.length === 0 ? "" : HareketTablo.grupHtml({
      tip: secilenTip,
      urunler: hesaplananlar,
      hesapla: hesapla,
      zeminSinifi: "hareket-satir--yesil",
      primGizli: false,
      genelToplam: hesaplananToplam,
      kur: kur,
      kurManuelMi: aktifKurManuelMi(),
      kurTiklanabilir: true
      // (02.11.2026: eski "primSatirIci:true" bayrağı KALDIRILDI — PRİM artık
      // tüm sayfalarda ortak GENEL TOPLAM kutusunun içinde, bkz.
      // hareket-tablo.js genelToplamHtml.)
    });

    var kurRozeti = document.querySelector(".belge-gt-kur-ic--tiklanabilir");
    if(kurRozeti) kurRozeti.onclick = kurManuelOverlayAc;

    // SAĞA/SOLA ÇEKİNCE İŞLEM İPTAL (26.10.2026, Abdullah onayı — mockup
    // üzerinden): alttaki ayrı "🗑️ İşlemi İptal Et" butonu KALDIRILDI —
    // yerine kod/tarih şeridini (F. TEKLİFİ/SİPARİŞ/... tarih (taslak))
    // sağa veya sola çekince AYNI işlevi açan bir mekanizma geldi (satır
    // bazlı "çekince SİL" ile BİREBİR aynı dokunma mantığı, bkz. aşağıdaki
    // satirEtkilesimleriniBagla). "Boşlukları daralt" isteğiyle de uyumlu:
    // ekranda ayrıca yer kaplayan bir kırmızı buton kalmadı.
    kodSeridiIptalEtkilesimBagla(grupSariAlani);
    kodSeridiIptalEtkilesimBagla(grupYesilAlani);

    // DEĞİŞİKLİK (26.10.2026, Abdullah onayı — mockup üzerinden): eski
    // "SR hücresine dokun → küçük 🗑️ ikonuna dönüş → bir daha dokun → onay
    // penceresi" mekanizması KALDIRILDI (hedef çok küçüktü, keşfedilmesi
    // zordu — "silinmiyor, hata var" şikayetinin asıl sebebi muhtemelen
    // buydu). Yerine satırı sağa/sola ÇEKME (swipe) geldi: PRİM hücresi
    // (satırda zaten var olan son sütun — YER KAPLAMAZ, yeni sütun
    // eklenmedi) çekilince kırmızı "🗑️ SİL" haline dönüyor, dokununca
    // İKİNCİ bir onay sorulmadan direkt siliniyor (çekme hareketinin
    // kendisi zaten yeterince kasıtlı bir eylem). Satıra normal (çekmeden)
    // dokunmak YİNE düzenleme popup'ını açıyor — DEĞİŞMEDİ.
    function satirEtkilesimleriniBagla(tr, urun){
      var primHucre = tr.querySelector("td.belge-td-prim");
      var kaydirmaAktif = !!primHucre;
      if(primHucre){
        var orijinalIcerik = primHucre.innerHTML;
        primHucre.classList.add("sepet-prim-sil-hucre");
        primHucre.innerHTML = "<span class='sepet-prim-sil-hucre-ic'>" + orijinalIcerik + "</span>"
          + "<button type='button' class='sepet-sil-swipe-btn' title='Sil' aria-label='" + htmlEsc(urun.ad) + " sepetten sil'>🗑️ SİL</button>";
        primHucre.querySelector(".sepet-sil-swipe-btn").onclick = function(e){
          e.stopPropagation();
          CartData.sil(urun.idx);
          sayfayiCiz();
        };
      }

      var basX = null, basY = null, kaydirildiMi = false;
      tr.addEventListener("touchstart", function(e){
        if(!kaydirmaAktif || e.touches.length !== 1) return;
        basX = e.touches[0].clientX;
        basY = e.touches[0].clientY;
      }, {passive:true});
      tr.addEventListener("touchend", function(e){
        if(!kaydirmaAktif || basX === null) return;
        var t = (e.changedTouches && e.changedTouches[0]) || null;
        var dx = t ? (t.clientX - basX) : 0;
        var dy = t ? (t.clientY - basY) : 0;
        basX = null; basY = null;
        // Yatay hareket 35px'i geçtiyse VE düşeyden belirgin şekilde daha
        // baskınsa (normal dikey kaydırmayı yanlışlıkla yakalamasın diye)
        // — yön (sağ/sol) önemsiz, Abdullah'ın isteği ikisi de çalışsın.
        if(Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.5){
          kaydirildiMi = true;
          digerSepetSatirlariniKapat(tr);
          tr.classList.toggle("sepet-satir--sil-acik");
        }
      }, {passive:true});

      tr.onclick = function(){
        if(kaydirildiMi){ kaydirildiMi = false; return; }
        if(tr.classList.contains("sepet-satir--sil-acik")){
          tr.classList.remove("sepet-satir--sil-acik");
          return;
        }
        urunuHesaplamayaGonder(urun.idx);
      };
    }
    function digerSepetSatirlariniKapat(haricTr){
      document.querySelectorAll(".sepet-satir--sil-acik").forEach(function(acikTr){
        if(acikTr !== haricTr) acikTr.classList.remove("sepet-satir--sil-acik");
      });
    }
    grupSariAlani.querySelectorAll("tbody tr").forEach(function(tr, i){
      tr.style.cursor = "pointer";
      satirEtkilesimleriniBagla(tr, bekleyenler[i]);
    });
    grupYesilAlani.querySelectorAll("tbody tr").forEach(function(tr, i){
      tr.style.cursor = "pointer";
      satirEtkilesimleriniBagla(tr, hesaplananlar[i]);
    });
    sepetEskiFiyatlariIsle(grupYesilAlani, hesaplananlar);

    // gonderVarMi/tamamMi artık fonksiyon başında hesaplanıyor (Gönder
    // butonunun HTML'i panelle BİRLİKTE üretiliyor — bkz. yukarısı).
    devamUyari.hidden = tamamMi || !gonderVarMi;
  }catch(e){ hataGoster("Sepet çizilemedi: " + e.message); }
}

// ÇİZİLİ ESKİ FİYAT (09.12.2026, Abdullah onayı — taslak 2): liste fiyatı değişmiş satırda LİSTE ve NET hücrelerinde
// eski rakam güncel rakamın ÜST satırında, üzeri çizili durur; ürün adının yanında "LİSTE ▲/▼" işareti. Hesap yeni
// liste × iskonto ile yapılır (CartData.hesapla). Yalnız Sepet ekranında — önizleme/PNG/kayıtta yoktur.
function sepetFiyatDegistiMi(u){
  return !!u && u.eskiListe != null && Math.abs((parseFloat(u.eskiListe)||0) - (parseFloat(u.listeFiyat)||0)) > 0.005;
}
function sepetEskiFiyatlariIsle(alan, urunler){
  var sayi = 0;
  try{
    alan.querySelectorAll("tbody tr").forEach(function(tr, i){
      var u = urunler[i];
      if(!sepetFiyatDegistiMi(u)) return;
      sayi++;
      tr.classList.add("sepet-satir--fiyat-degisti");
      var yukari = (parseFloat(u.listeFiyat)||0) > (parseFloat(u.eskiListe)||0);
      [["td.belge-td-liste", u.eskiListe], ["td.belge-td-net", u.eskiNet]].forEach(function(c){
        var yigin = tr.querySelector(c[0] + " .belge-mail-rakam-stack");
        if(!yigin || c[1] == null || yigin.querySelector(".sepet-eski-fiyat")) return;
        var s = document.createElement("s");
        s.className = "sepet-eski-fiyat";
        s.textContent = CartData.fmt(parseFloat(c[1]) || 0);
        yigin.insertBefore(s, yigin.firstChild);
        tr.querySelector(c[0]).classList.add("sepet-hucre--yeni-fiyat");
      });
      var adEl = tr.querySelector(".belge-td-urun-ad");
      if(adEl && !adEl.querySelector(".sepet-liste-degisti")){
        var r = document.createElement("span");
        r.className = "sepet-liste-degisti" + (yukari ? "" : " sepet-liste-degisti--asagi");
        r.textContent = "LİSTE " + (yukari ? "▲" : "▼");
        adEl.appendChild(r);
      }
    });
  }catch(e){}
  var uyari = document.getElementById("fiyatDegistiUyari");
  if(uyari){
    uyari.hidden = sayi === 0;
    uyari.textContent = sayi ? ("⚠️ " + sayi + " ürünün liste fiyatı değişti. Çizili rakamlar eski fiyattır; hesap yeni liste × son iskonto ile yapıldı.") : "";
  }
}

// ---------- Kaydetme mantığı (eskiden send-render.js'deydi) ----------

// KALDIRILDI (15.10.2026, Abdullah'ın isteğiyle): "⚠️ Anomali Uyarısı"
// popup'ı (iskonto %50 üstü / dip maliyet altı satış uyarısı) tamamen
// kaldırıldı — artık hiçbir koşulda gösterilmiyor, kaydet akışı
// kesintisiz devam ediyor. Eskiden burada anomaliUyarilariniTopla()
// fonksiyonu vardı, kaydetGercekIslem() içinde confirm() ile çağrılıyordu.

function kurTazeligeGetir(devamFn){
  // Savunmacı kontrol: AyarlarSync herhangi bir sebeple (eksik dosya, eski
  // sürüm, yükleme sırası hatası) beklenen fonksiyonları sağlamıyorsa,
  // Kaydet/Gönder akışı SESSİZCE bir JS hatasıyla kırılmasın — mevcut
  // kur geçerliyse onunla devam et, değilse kullanıcıdan elle iste.
  if(typeof AyarlarSync === "undefined" || typeof AyarlarSync.kurBayatMi !== "function"){
    if(CartData.kurOku() > 0){ devamFn(); return; }
    hataGoster((PB_FK() + "/" + PB_YY() + " kuru bulunamadı. Ayarlar sayfasından kur girin."));
    return;
  }
  if(!AyarlarSync.kurBayatMi()){ devamFn(); return; }
  if(typeof AyarlarSync.otomatikKurGetir !== "function"){
    kurElleSorVeDevamEt(devamFn);
    return;
  }
  AyarlarSync.otomatikKurGetir(true, function(basarili){
    if(basarili && CartData.kurOku() > 0){ sayfayiCiz(); devamFn(); return; }
    kurElleSorVeDevamEt(devamFn);
  });
}

function kurElleSorVeDevamEt(devamFn){
  var girilen = prompt(("⚠️ Güncel kur otomatik çekilemedi (internet bağlantısını kontrol et).\n\nBu satışın merkez ofisle tutarlı olması için bugünün " + PB_FK() + "→" + PB_YY() + " kurunu elle gir:"), CartData.kurOku()||"");
  var sayisalDeger = parseFloat((girilen||"").replace(",","."));
  if(!girilen || isNaN(sayisalDeger) || sayisalDeger<=0){
    hataGoster("Geçerli bir kur girilmeden kayıt/gönderim yapılamaz.");
    return;
  }
  try{
    AyarlarSync.kurKaydet(sayisalDeger, "elle", function(basarili){
      // Kaydı/gönderimi bu yüzden durdurmuyoruz (yerel değer zaten geçerli) —
      // sadece merkez senkronu başarısızsa kullanıcıyı bilgilendiriyoruz
      // (09.10.2026, kod incelemesi sonrası eklendi).
      if(!basarili){
        hataGoster("⚠️ Kur bu cihazda kaydedildi ama merkez sunucuya yazılamadı (bağlantı sorunu olabilir) — diğer cihazlar henüz bu kuru görmeyebilir.");
      }
    }, false, kayitSecenekleri);
  }catch(e){
    hataGoster("Kur kaydedilemedi: " + e.message);
    return;
  }
  sayfayiCiz();
  devamFn();
}

function ilerletKaynagiOku(){
  try{
    var v = localStorage.getItem("weiconv2_ilerlet_kaynak");
    return v ? JSON.parse(v) : null;
  }catch(e){ return null; }
}

function ilerletKaynagiVarsaSekmeAyarla(){
  // BAYAT BAYRAK TEMİZLİĞİ (03.11.2026): sepet boşsa "revize/ilerlet" kaynağı
  // artık geçersizdir (reports-data.js bayrağı sepetle BİRLİKTE yazar) —
  // bırakılırsa ilgisiz bir sonraki kayıtta eski belgeyi silebilir.
  try{
    if(CartData.liste().length === 0) localStorage.removeItem("weiconv2_ilerlet_kaynak");
  }catch(e){}
  var kaynak = ilerletKaynagiOku();
  if(!kaynak || !kaynak.sonrakiAsamaSecenekleri || kaynak.sonrakiAsamaSecenekleri.length===0) return;
  var secenekler = kaynak.sonrakiAsamaSecenekleri;
  var oncedenSecilen = null;
  try{ oncedenSecilen = localStorage.getItem("weiconv2_onceden_secilen_tip"); }catch(e){}
  var uyari = document.createElement("div");
  uyari.className = "ilerlet-bilgi-kutu";
  if(secenekler.length === 1 || (oncedenSecilen && secenekler.indexOf(oncedenSecilen) !== -1)){
    secilenTip = (oncedenSecilen && secenekler.indexOf(oncedenSecilen) !== -1) ? oncedenSecilen : secenekler[0];
    secilenTipBelli = true;
    uyari.textContent = kaynak.bekleyenMod
      ? "⏳ Bekleyen ürün ilerletiliyor — kayıt tamamlanınca gelen adetler bekleyenden düşülür. Adetleri ve fiyatları buradan düzenleyebilirsin."
      : "▶️ İlerletiliyor — kayıt tamamlanınca önceki aşamanın belgesi otomatik silinecek.";
  } else {
    // "Revize ediliyor" bildirimi KALDIRILDI (03.11.2026, Abdullah'ın isteğiyle);
    // aşama seçimi Kaydet/Gönder'de popup ile sorulmaya devam eder.
    revizeSecimBekleniyor = secenekler;
    return;
  }
  if(kaynak.bekleyenMod && kaynak.eskiFiyatlar && kaynak.eskiFiyatlar.length){
    // Önceki (bekleyen kayıttaki) fiyatlar — fiyat değiştiyse karşılaştırmak için.
    var fiy = document.createElement("div");
    fiy.style.cssText = "margin-top:6px;font-size:12px;font-weight:600;line-height:1.5;";
    fiy.innerHTML = kaynak.eskiFiyatlar.map(function(f){
      return "• " + htmlEsc(f.ad) + " — önceki: liste " + CartData.fmt(f.liste) + " · isk. %" + CartData.fmt(f.iskonto) + " · dip " + CartData.fmt(f.dip) + (" " + PB_FY());
    }).join("<br>");
    uyari.appendChild(fiy);
  } else if(kaynak.bakiyeKaynak){
    uyari.textContent = "⏳ Bekleyen ürün için hazırlanan belge ilerletiliyor — sipariş olunca gelen adetler bekleyenden düşülür.";
  }
  document.getElementById("ilerletBilgiAlani").appendChild(uyari);
}

function asamaSecimPopupunuAc(devamFn){
  var overlay = document.getElementById("asamaSecimOverlay");
  var kapsayici = document.getElementById("asamaSecimButonlari");
  kapsayici.innerHTML = revizeSecimBekleniyor.map(function(s){
    return "<button class='tip-btn tip-btn--" + s + "' data-secim='" + s + "'>" + TIP_ETIKET_ROZET[s] + "</button>";
  }).join("");
  kapsayici.querySelectorAll("[data-secim]").forEach(function(btn){
    btn.onclick = function(){
      secilenTip = this.getAttribute("data-secim");
      secilenTipBelli = true;
      revizeSecimBekleniyor = null;
      overlay.hidden = true;
      sayfayiCiz();
      devamFn();
    };
  });
  document.getElementById("btnAsamaSecimVazgec").onclick = function(){ overlay.hidden = true; };
  overlay.hidden = false;
}

// MÜŞTERİ SIZINTISI DÜZELTMESİ — KRİTİK, KALICI KURAL (27.10.2026, Abdullah'ın
// bildirdiği hata): "weicon_secili_musteri" (CustomerData'nın seçili müşterisi)
// UYGULAMA GENELİNDE kalıcı bir localStorage anahtarı — müşteri listesi,
// Cari Kart, Temas, Bildirimler, Takip Gerekenler, Ana Sayfa'daki mini-arama
// hızlı penceresi gibi bu sayfayla HİÇ ilgisi olmayan onlarca yer, sırf "şu an
// hangi müşteriye bakılıyor" demek için CustomerData.sec() çağırıyor. Bu
// yüzden Abdullah bir müşteriyi arayıp bilgisine baktıktan sonra Ana Sayfa'ya
// dönüp SADECE "Ürün Bul" ile bağımsız bir ürün hesabı yapmak istediğinde,
// o eski müşteri hâlâ "seçili" kaldığı için burada sessizce beliriyordu.
//
// Çözüm: cart.html'e SADECE gerçek bir işlem başlatma akışıyla (▶️ İşleme
// Devam Et — cari-kart-render.js, İlerlet/Tekrarla — reports-data.js)
// gelindiğinde "weiconv2_sepet_musteri_baglantisi" bayrağı "1" yazılıyor.
// Bu bayrak YOKSA (ör. Ana Sayfa > 🔍 Ürün Bul linkiyle veya doğrudan URL ile
// gelindiyse), önceden kalmış olabilecek seçili müşteri burada TAMAMEN
// temizlenir — sayfa sıfırdan, müşterisiz hızlı hesaplama modunda açılır.
// Bayrak BİLEREK burada silinmiyor (tek seferlik tüketilmiyor) — aksi halde
// gerçek bir işlem ortasında sayfa yenilenirse (F5, sekme arka plana atılıp
// geri gelme) müşteri yanlışlıkla kaybolurdu. Bayrak yalnızca oturum gerçekten
// bittiğinde (Kaydet sonrası, İşlemi İptal Et, Gönder tamamlanınca) diğer
// oturum anahtarlarıyla (weiconv2_onceden_secilen_tip, weicon_secili_musteri
// vb.) BİRLİKTE temizlenir — bkz. kaydetSonrasiAnaSayfayaGit,
// herSeyiSifirlaVeGit (bu dosyada) ve send-render.js anaSayfayaDonVeTemizle.
function sepetMusteriBaglantisiniDogrula(){
  // 24.11.2026 — müşteri panelinin görünmesi için Sepet sayfasında
  // mevcut seçili cari, bağlantı bayrağı eksik diye otomatik silinmez.
  // Müşteri bağlamı yalnız açık işlem sonlandırma/temizleme akışlarında silinir.
  try{
    if(CustomerData.seciliyiOku()) return;
    localStorage.removeItem("weiconv2_onceden_secilen_tip");
    secilenTip = "siparis";
    secilenTipBelli = false;
    musterisizWhatsappTip = "";
  }catch(e){}
}

function oncedenSecilenTipVarsaUygula(){
  try{
    var tip = localStorage.getItem("weiconv2_onceden_secilen_tip");
    if(tip){ secilenTip = tip; secilenTipBelli = true; }
  }catch(e){}
}

// Sepet/müşteri oturum anahtarlarının TAMAMI — kaydetSonrasiAnaSayfayaGit
// VE yarimKalanIslemKontrolEt (10 dakika oto-sıfırlama) tarafından
// PAYLAŞILAN tek liste (01.11.2026) — biri değişirse diğeri de otomatik
// güncellensin diye tek yerde tutuluyor.
function sepetOturumAnahtarlariniTemizle(){
  try{ CustomerData.secimiKaldir(); }catch(e){}
  ["weiconv2_sepet_kur_override","weiconv2_onceden_secilen_tip","weiconv2_hesapla_duzenle_idx",
   "weiconv2_ilerlet_kaynak","weiconv2_islem_yap_akisi","weiconv2_secili_iletisim",
   "weiconv2_son_kaydedilen_belge","weiconv2_gonderim_kanali","weicon_secili_musteri",
   "weiconv2_musteri_donus_sayfa","weiconv2_musteri_arama_durumu",
   "weiconv2_sepet_musteri_baglantisi","weiconv2_sepetten_cari_acildi",
   "weiconv2_gonderden_cari_acildi","weiconv2_gonder_kanal_acik","weiconv2_gonderden_secim_uygula"].forEach(function(k){
    try{ localStorage.removeItem(k); }catch(e){}
  });
}

// KAYDET → ANA SAYFA (WG.210926.1647.588): "✓ Kaydet" işlemi bitirir, Gönder
// ekranına gitmez. Sepet ve seçili müşteri, "Ana Sayfa'ya Git" ve "İşlemi İptal
// Et" akışlarıyla AYNI şekilde temizlenir. Form görüntüleme/gönderme için
// "📋 Formu Görüntüle" butonu (niyet = "gonder") eskisi gibi send.html'e gider.
// NOT (03.11.2026): "Kaydet" 01.11.2026'da kalkmıştı; üst bardaki yeni
// Kaydet tuşu (ust-bar-eylem.js -> kaydetTiklandi("kaydet")) bu fonksiyonu
// yeniden kullanıyor.
function kaydetSonrasiAnaSayfayaGit(){
  // KAYIT TAMAMLANDI: yeni işlem için sepet ve müşteri bağlamı kesin biçimde
  // sıfırlanır. Önce ortak modülün belleği + Firebase yedeği temizlenir.
  sepetOturumAnahtarlariniTemizle();
  CartData.sifirla(function(){
    // Savunma katmanı: callback sonrası yerel sepet/oturum işaretlerini de
    // yeniden temizle; ana sayfa eski taslağı yeni işlem olarak başlatmasın.
    try{ localStorage.setItem("weiconv2_sepet", "[]"); }catch(e){}
    try{ localStorage.setItem("weiconv2_sepet_temizlendi_zamani", String(Date.now())); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_baslangic_zamani"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_kur_override"); }catch(e){}
    try{ localStorage.removeItem("weiconv2_sepet_musteri_baglantisi"); }catch(e){}
    window.location.href = "home.html";
  });
}

// YARIM KALAN İŞLEM — 10 DAKİKA OTO-SIFIRLAMA (01.11.2026, Abdullah'ın
// kesin kuralı): eski yöntem (yarim-kalan-uyari.js — Menü/Ana Sayfa
// tıklamasını yakalayıp confirm() ile soran) bugünkü üst-bar
// birleştirmesiyle kırılmıştı ve zaten kırılgandı (her yeni çıkış yolu
// ayrıca yakalanmalıydı). Bunun yerine: sepete ilk ürün eklendiği andan
// itibaren 10 dakika geçmişse — NASIL çıkılırsa çıkılsın, hatta kullanıcı
// sayfada aktif kalsa bile ("ne olursa olsun boşalt") — sepet + müşteri +
// ilgili tüm oturum anahtarları sessizce sıfırlanır, hiçbir onay sorulmaz.
// DOMContentLoaded'da, periyodik olarak (20sn) ve sekme geri gelince
// (visibilitychange/pageshow/focus) çağrılır — bkz. aşağıdaki event
// bağlamaları.
function yarimKalanIslemKontrolEt(){
  try{
    if(!CartData.suresiDoldumu()) return;
    sepetOturumAnahtarlariniTemizle();
    revizeSecimBekleniyor = null;
    var bilgiAlani = document.getElementById("ilerletBilgiAlani");
    if(bilgiAlani) bilgiAlani.innerHTML = "";
    CartData.sifirla(function(){ sayfayiCiz(); });
  }catch(e){}
}

// Panelde (müşteri seçiliyse musteri-serit, değilse müşterisiz şerit)
// o an DOM'da hangi Gönder ikonu varsa onu döndürür — sayfayiCiz() her
// çağrıldığında innerHTML yeniden üretildiği için id sabit kalsa da
// elementin kendisi değişir, bu yüzden her kullanımda yeniden sorgulanır.
function gonderButonunuBul(){
  return document.getElementById("btnMusteriGonder") || document.getElementById("btnSepetGonderMusterisiz");
}

// ESKİ İŞLEMDEN GELEN ÖZEL BİLGİ UYARISI (11.12.2026, Abdullah'ın isteği): eski bir işlemden devam edilince
// (İlerlet / açık belgeyi kullan / bekleyen) o işlemin cari bilgileri (snapshot) yeni kayda AYNEN kopyalanıyordu —
// "Bu siparişe özel 45 gün vade" gibi işleme özel vade/fatura/kargo, cari kartta olmayan teslimat adresi (not) ve
// işlem notu fark edilmeden yeni işleme geçiyordu. Artık kaydetmeden önce bunlar listelenip sorulur:
// "Güncel cari kart bilgilerini kullan" (eski özel bilgiler taşınmaz) / "Eski bilgileri aynen kullan" / Vazgeç.
var eskiOzelKarar = null;   // null: sorulmadı · "guncel" · "eski"
function eskiOzelMetin(v){ if(v && typeof v === "object") v = v.adres != null ? v.adres : (v.metin || ""); return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
function eskiIslemOzelBilgileri(kaynak, musteri){
  var s = kaynak && kaynak.transactionCustomerInfo;
  if(!s) return [];
  var tam = null;
  try{ tam = (musteri && musteri.id && CustomerData.musteriIdIleBul) ? CustomerData.musteriIdIleBul(musteri.id) : null; }catch(e){}
  if(!tam) try{ tam = CustomerData.musteriBul(musteri && musteri.ad); }catch(e){}
  tam = tam || musteri || {};
  var liste = [], oz = s.ozelKosul || {};
  [["vade","VADE"],["fatura","FATURA"],["kargo","KARGO"]].forEach(function(a){
    var eski = eskiOzelMetin(s[a[0]]), kart = eskiOzelMetin(tam[a[0]]);
    if(oz[a[0]] && eski && eski !== kart) liste.push({etiket: a[1], deger: eski, ek: "bu işleme özel" + (kart ? " · cari kartta: " + kart : "")});
  });
  var tes = eskiOzelMetin(s.teslimatAdresi);
  if(tes){
    var kayitli = (tam.teslimatAdresleri || []).some(function(t){ return eskiOzelMetin(t) === tes; });
    if(!kayitli) liste.push({etiket: "TESLİMAT ADRESİ", deger: tes, ek: "cari kartta kayıtlı değil"});
  }
  var not = eskiOzelMetin(s.not);
  if(not) liste.push({etiket: "NOT", deger: not, ek: ""});
  return liste;
}
function eskiOzelPencereAc(liste, kaynak, karar){
  var eski = document.getElementById("eskiOzelOverlay"); if(eski) eski.remove();
  var kod = kaynak && kaynak.kod ? String(kaynak.kod).split(/\s+/)[0] : "";
  var ov = document.createElement("div");
  ov.id = "eskiOzelOverlay";
  ov.style.cssText = "position:fixed;inset:0;z-index:4000;background:rgba(8,24,48,.55);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;";
  ov.innerHTML = "<div role='dialog' aria-modal='true' style='width:100%;max-width:440px;max-height:90vh;overflow:auto;background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.4);font-family:inherit;'>"
    + "<div style='background:#e8690a;color:#fff;padding:12px 14px;border-radius:16px 16px 0 0;font-weight:900;font-size:16px;line-height:1.25;'>⚠ ESKİ İŞLEMDEN GELEN ÖZEL BİLGİLER</div>"
    + "<div style='padding:12px 14px 4px;font-size:14px;font-weight:700;color:#24364f;line-height:1.35;'>Bu işlem eski bir kayıttan" + (kod ? " (<b>" + htmlEsc(kod) + "</b>)" : "") + " devam ediyor. O kayıtta şu <b>işleme özel</b> bilgiler var:</div>"
    + liste.map(function(x){
        return "<div style='margin:8px 14px;padding:8px 10px;border-left:4px solid #e8690a;border-radius:6px 10px 10px 6px;background:#fff4e8;'>"
          + "<div style='font-size:11px;font-weight:900;letter-spacing:.3px;color:#b34700;'>" + x.etiket + (x.ek ? " <span style='font-weight:700;color:#8a6a4a;'>· " + htmlEsc(x.ek) + "</span>" : "") + "</div>"
          + "<div style='font-size:14.5px;font-weight:800;color:#14233a;margin-top:2px;word-break:break-word;'>" + htmlEsc(x.deger) + "</div></div>";
      }).join("")
    + "<div style='padding:6px 14px 2px;font-size:14px;font-weight:800;color:#14233a;'>Bu bilgileri yeni işlemde de kullanmak istiyor musunuz?</div>"
    + "<div style='display:flex;flex-direction:column;gap:8px;padding:10px 14px 14px;'>"
    +   "<button type='button' data-k='guncel' style='min-height:50px;border:0;border-radius:12px;background:#1257c7;color:#fff;font:inherit;font-size:15px;font-weight:900;'>Hayır — güncel cari kart bilgilerini kullan</button>"
    +   "<button type='button' data-k='eski' style='min-height:46px;border:2px solid #e8690a;border-radius:12px;background:#fff;color:#b34700;font:inherit;font-size:14.5px;font-weight:900;'>Evet — eski bilgileri aynen kullan</button>"
    +   "<button type='button' data-k='vazgec' style='min-height:40px;border:0;background:none;color:#5b6b80;font:inherit;font-size:14px;font-weight:800;'>Vazgeç</button>"
    + "</div></div>";
  ov.addEventListener("click", function(ev){
    var b = ev.target.closest && ev.target.closest("[data-k]");
    if(!b && ev.target !== ov) return;
    ov.remove();
    var k = b ? b.getAttribute("data-k") : "vazgec";
    if(k !== "vazgec") karar(k);
  });
  document.body.appendChild(ov);
}

var kaydetGonderimDurumu = null;   // Kaydet penceresinde seçilen neden (gonderim-durumu.js)
function kaydetGercekIslem(niyet){
  try{
    var musteri = CustomerData.seciliyiOku();
    var sepet = CartData.liste();
    if(!musteri || sepet.length === 0) return;
    if(eskiOzelKarar === null){
      var ozelListe = eskiIslemOzelBilgileri(ilerletKaynagiOku(), musteri);
      if(ozelListe.length){
        eskiOzelPencereAc(ozelListe, ilerletKaynagiOku(), function(k){ eskiOzelKarar = k; kaydetGercekIslem(niyet); });
        return;
      }
    }
    var ozelKarar = eskiOzelKarar; eskiOzelKarar = null;

    var kur = aktifKuruOku();
    var kdv = CartData.kdvOku();

    var gonderBtn = gonderButonunuBul();
    if(gonderBtn) gonderBtn.disabled = true;

    var kaynak = ilerletKaynagiOku();
    // BEKLEYEN İLERLET (08.11.2026): bekleyen kayıt (stok bekliyor / bakiye) korunduğu için yeni
    // belge onun kodunu DEVRALMAZ (aynı kod iki kayıtta olmasın) — taze günlük numara alır,
    // bekleyene bağ kayıttan sonra yazılır (oncekiKod/rota, aşağıda).
    var devralinanKod = (kaynak && kaynak.kod && !kaynak.bekleyenMod) ? kaynak.kod : null;
    var devralinanTarih = (kaynak && kaynak.tarih) ? kaynak.tarih : null;
    var devralinanRota = (kaynak && kaynak.rota) ? kaynak.rota : null;
    // "guncel": eski işlemin cari snapshot'ı taşınmaz → yeni snapshot güncel cari karttan (send-data.js cariSnapshotOlustur)
    var kayitSecenekleri = kaynak ? Object.assign({ilerletmeKaynak:kaynak}, (kaynak.transactionCustomerInfo && ozelKarar !== "guncel") ? {transactionCustomerInfo:kaynak.transactionCustomerInfo} : {}) : null;
    SendData.kaydet(secilenTip, musteri, sepet, kur, kdv, seciliAdresler, devralinanKod, devralinanTarih, devralinanRota, function(basarili, sonuc, revizeMi){
      if(basarili){
        var bekleyenAkisi = !!(kaynak && (kaynak.bekleyenMod || kaynak.bakiyeKaynak));
        if(bekleyenAkisi){
          // BEKLEYEN İLERLET (08.11.2026): bekleyen kaydı (stok bekliyor / bakiye)
          // silinmez — sipariş ise gelen adetler bekleyenden düşülür; teklif/proforma
          // ise bekleyene "teklif verildi" izi yazılır. Zincirde araya giren eski
          // teklif/proforma varsa (bakiyeKaynak) o normal şekilde silinir.
          var yeniKayitBilgi = Object.assign({}, sonuc, {tip: secilenTip});
          if(kaynak.bekleyenMod){
            try{ ReportsData.kaydiAlanGuncelle(secilenTip, sonuc.ts, {oncekiKod: kaynak.kod||null, oncekiTarih: kaynak.tarih||null, rota: kaynak.rota||null}, function(){}); }catch(e){}
          }
          var asilBekleyen = kaynak.bakiyeKaynak || {tip:kaynak.tip, ts:kaynak.ts, mod:kaynak.bekleyenMod};
          if(kaynak.bakiyeKaynak && kaynak.ts !== asilBekleyen.ts){
            SendData.kaynakSil(kaynak.tip, kaynak.ts, function(){});
          }
          if(secilenTip === "siparis"){
            ReportsData.bekleyenGeldi(asilBekleyen, yeniKayitBilgi, function(ok, e){ if(!ok) console.warn("Bekleyen düşülemedi:", e); });
          } else {
            ReportsData.bekleyenBagla(asilBekleyen, yeniKayitBilgi, function(ok, e){ if(!ok) console.warn("Bekleyen bağlanamadı:", e); });
          }
          localStorage.removeItem("weiconv2_ilerlet_kaynak");
        } else if(kaynak){
          // KORUMA (05.11.2026): "Stok Bekliyor" siparişten tekrar SİPARİŞ'e
          // ilerletilirken SendData.kaydet'in "aynı gün + aynı müşteri + aynı
          // ürün seti = revize" kuralı kaynak kaydın KENDİSİNİ güncelleyebilir.
          // O durumda kaynak silinirse yeni kayıt da kaybolurdu — silme; sadece
          // "Stok Bekliyor" işaretini kaldır (artık stok geldi).
          var kaynakKendisiMi = !!(sonuc && sonuc.ts === kaynak.ts && secilenTip === kaynak.tip);
          if(kaynakKendisiMi){
            try{ ReportsData.kaydiAlanGuncelle(kaynak.tip, kaynak.ts, {durum:null, beklemedeNot:null}, function(){}); }catch(e){}
          } else {
            SendData.kaynakSil(kaynak.tip, kaynak.ts, function(){});
          }
          localStorage.removeItem("weiconv2_ilerlet_kaynak");
        }
        // KAYDET (03.11.2026, Abdullah onayı — "bu sayfada mutlaka işlemi
        // kaydet tuşu olsun"): üst bardaki Kaydet, işlemi kaydeder ve Gönder
        // ekranına GİTMEZ — işlem tamamlanmış sayılır, sepet/müşteri
        // temizlenip Ana Sayfa'ya dönülür (eski "Kaydet" davranışı, bkz.
        // kaydetSonrasiAnaSayfayaGit). Gönder tuşunun akışı değişmedi.
        if(niyet === "kaydet"){
          kayitBildirimiGoster(revizeMi ? "Kayıt güncellendi" : "İşlem kaydedildi");
          // Kaydet'te seçilen gönderim durumu (neden göndermeden) kayda yazılır; yazılamasa da kayıt tamamdır.
          var gd = kaydetGonderimDurumu; kaydetGonderimDurumu = null;
          if(gd && sonuc && sonuc.ts){
            var gitti = false;
            var git = function(){ if(gitti) return; gitti = true; kaydetSonrasiAnaSayfayaGit(); };
            try{
              SendData.alanlariGuncelle(secilenTip, sonuc.ts, {gonderimDurumu: gd}, function(ok, err){
                if(!ok){ try{ if(typeof HataLog !== "undefined" && HataLog.kaydet) HataLog.kaydet("gonderimDurumu yazılamadı: " + (err && err.message)); }catch(e){} }
                setTimeout(git, 500);
              });
            }catch(e){ setTimeout(git, 700); }
            setTimeout(git, 4000);
            return;
          }
          setTimeout(kaydetSonrasiAnaSayfayaGit, 700);
          return;
        }
        // send.html'e taşınacak bağlam — sepeti/müşteriyi BURADA boşaltmıyoruz,
        // "Geri — Sepete Dön ve Düzelt" hâlâ çalışabilsin diye (aynı gün+
        // müşteri+ürün seti eşleşmesiyle SendData.kaydet zaten revize eder).
        localStorage.setItem("weiconv2_son_kaydedilen_belge", JSON.stringify({
          musteri: musteri, sepet: sepet, tip: secilenTip, kur: kur, kdv: kdv,
          kayit: sonuc, revizeMi: !!revizeMi, niyet: niyet
        }));
        // Gönder'e basınca müşteri seçiliyse HER HALÜKARDA kayıt edilir (bu
        // fonksiyon zaten sadece müşteri seçiliyken çağrılır — bkz.
        // kaydetTiklandi), sonra iletişim kanalı seçimine geçiliyor.
        window.location.href = "send.html";
      } else {
        var btn = gonderButonunuBul();
        if(btn) btn.disabled = false;
        hataGoster("Kaydetme başarısız: " + (sonuc && sonuc.message ? sonuc.message : "bilinmeyen hata"));
      }
    }, aktifKurManuelMi(), Object.assign({}, (kaynak && (kaynak.bekleyenMod || kaynak.bakiyeKaynak)) ? {yeniKayitZorla:true} : {}, kayitSecenekleri || {}));
  }catch(e){ hataGoster("Kaydet işlemi başarısız: " + e.message); }
}

// İŞLEM TÜRÜ ÖNİZLEME'DE (09.12.2026, Abdullah onayı — taslak 3): tür artık rotanın başında (İşlem Yap) sorulmuyor.
// Sepet'te ÖNİZLEME'ye basınca 2×2 kare tuşlu pencere açılır; seçilen türle önizleme açılır.
// Müşterinin en son kullandığı tür "SON KULLANILAN" rozetiyle işaretlenir; daha önce seçilmiş tür varsa o hazır seçili.
function musterininSonTipi(musteri){
  try{
    if(!musteri || typeof ReportsData === "undefined") return "";
    var ad = String(musteri.ad||"").toLocaleLowerCase("tr-TR").trim();
    var k = ReportsData.sonIslemler().find(function(x){
      if(musteri.id && x.musteriId) return x.musteriId === musteri.id;
      return String(x.musteri||"").toLocaleLowerCase("tr-TR").trim() === ad;
    });
    return (k && TipEtiket.uzun[k.tip]) ? k.tip : "";
  }catch(e){ return ""; }
}
function islemTuruSorVeDevamEt(musteri, devamFn){
  var tipler = revizeSecimBekleniyor && revizeSecimBekleniyor.length ? revizeSecimBekleniyor.slice() : null;
  var sonTip = musterininSonTipi(musteri);
  var varsayilan = musteri ? (secilenTipBelli ? secilenTip : sonTip) : musterisizWhatsappTip;
  if(typeof GonderSecim === "undefined" || !GonderSecim.turSec){ hataGoster("İşlem türü penceresi yüklenemedi."); return; }
  GonderSecim.turSec({
    tipler: tipler, varsayilan: varsayilan, sonKullanilan: sonTip,
    sec: function(tip){
      if(musteri){
        secilenTip = tip; secilenTipBelli = true; revizeSecimBekleniyor = null;
        try{ localStorage.setItem("weiconv2_onceden_secilen_tip", tip); }catch(e){}
        sayfayiCiz();
        oncekiOnizlemeKaydiniTasi(musteri, tip, function(){ devamFn(tip); });
        return;
      }
      musterisizWhatsappTip = tip;
      devamFn(tip);
    }
  });
}

// Önizleme'den Geri ile Sepet'e dönülüp BAŞKA tür seçilirse, bu işlemin az önce kaydedilen belgesi aynı numarayla
// yeni türe taşınır (aynı işlem iki ayrı türde iki kayıt olmasın). İlerletilen/revize kayıtlara dokunulmaz.
function oncekiOnizlemeKaydiniTasi(musteri, tip, devamFn){
  var b = null;
  try{ b = JSON.parse(localStorage.getItem("weiconv2_son_kaydedilen_belge") || "null"); }catch(e){}
  var k = b && b.kayit;
  var ayniMusteri = !!(b && b.musteri && musteri && (musteri.id && b.musteri.id ? musteri.id === b.musteri.id : b.musteri.ad === musteri.ad));
  if(!k || !k.ts || !b.tip || b.tip === tip || !ayniMusteri || k.oncekiKod || b.revizeMi
     || typeof SendData === "undefined" || !SendData.turDegistir){ devamFn(); return; }
  SendData.turDegistir(b.tip, k.ts, tip, function(ok, sonuc){
    if(ok){
      b.tip = tip;
      if(sonuc) b.kayit = Object.assign({}, k, {kod: sonuc.kod, mod: tip});
      try{ localStorage.setItem("weiconv2_son_kaydedilen_belge", JSON.stringify(b)); }catch(e){}
    } else {
      console.warn("Önceki önizleme kaydı yeni türe taşınamadı:", sonuc);
    }
    devamFn();
  });
}

function kaydetTiklandi(niyet){
  if(!CartData.tamamHesaplandiMi()) return;
  // 09.12.2026 (Abdullah onayı — "yeni rota"): müşterisizde üst bar tuşu önce ÖNİZLEME (işlem türü sorulur, belge
  // önizlemesi açılır), önizleme açıkken GÖNDER (yalnız WhatsApp / Mail penceresi).
  if(niyet === "gonder" && !CustomerData.seciliyiOku()){
    if(musterisizOnizlemeAcikMi()) musterisizGonderPenceresiAc();
    else islemTuruSorVeDevamEt(null, function(){ musterisizOnizlemeAc(); });
    return;
  }
  var devam = function(){ kurTazeligeGetir(function(){ kaydetGercekIslem(niyet); }); };
  // KAYDET → NEDEN GÖNDERMEDEN? (10.12.2026, Abdullah'ın isteği): Kaydet'e basınca (Mail/WhatsApp göndermeden)
  // neden sorulur — Müşteri kendi onayladı / Zincir mail ile onay / Beklemede. Seçim kayda gonderimDurumu olarak
  // yazılır, listelerde rozet olur. Pencere dışına dokunmak / ✕ vazgeçer (kayıt yapılmaz). Bkz. gonderim-durumu.js
  if(niyet === "kaydet" && typeof GonderimDurumu !== "undefined"){
    var kaydetAsil = devam;
    devam = function(){
      var m = CustomerData.seciliyiOku();
      GonderimDurumu.sec({
        serit: {ust: ((typeof TipEtiket !== "undefined" && TipEtiket.uzun[secilenTip]) || "İşlem") + " · göndermeden kaydet", alt: (m && m.ad) || ""},
        sec: function(d){ kaydetGonderimDurumu = d; kaydetAsil(); }
      });
    };
  }
  // Müşterili: ÖNİZLEME (niyet "gonder") her zaman işlem türünü sorar. Kaydet, tür henüz seçilmediyse
  // (ya da ilerletmede birden çok aşama seçeneği varsa) aynı pencereyi açar.
  // İlerletmede tek aşama seçeneği varsa tür zaten belli — pencere açılmaz.
  var musteri = CustomerData.seciliyiOku();
  var tekSecenekliIlerlet = false;
  try{ var kyn = ilerletKaynagiOku(); tekSecenekliIlerlet = !!(kyn && kyn.sonrakiAsamaSecenekleri && kyn.sonrakiAsamaSecenekleri.length === 1 && secilenTipBelli); }catch(e){}
  if(!tekSecenekliIlerlet && (niyet === "gonder" || !secilenTipBelli || revizeSecimBekleniyor)){
    islemTuruSorVeDevamEt(musteri, function(){ devam(); });
    return;
  }
  devam();
}

// ---- Müşterisiz hızlı gönder — kayıt oluşturmadan sadece paylaşım ----
// SADELEŞTİRME (27.10.2026, Abdullah'ın isteğiyle — mockup üzerinden
// onaylandı, "Varyant B"): "GÖNDERİM BİÇİMİ" (Metin/Tablo Görseli) seçimi
// ve "MESAJ (düzenlenebilir)" metin kutusu TAMAMEN kaldırıldı — Abdullah
// WhatsApp/Mail'de tablolarını HER ZAMAN resim (Tablo Görseli) olarak
// gönderdiğini, "Metin" seçeneğini hiç kullanmadığını belirtti. Üstteki
// "Fiyat bilgisi hazır — göndermek ister misin?" başlığı ve "Müşteri kaydı
// yok..." uyarı metni de aynı onayla kaldırıldı. Artık WhatsApp/Mail
// butonlarına basınca DOĞRUDAN tablo görseli gönderiliyor (bkz.
// musterisizTabloGonder) — eski "metin" yolu (musterisizOzetMetniOlustur,
// musterisizBicim, bicimTiklariniBagla) hiçbir DOM elemanı tarafından
// tetiklenemediği için tamamen kaldırıldı, dosyada ölü kod bırakılmadı.
// Gerçek Gönder ekranıyla (send.html) PAYLAŞIM MEKANİZMASI aynı kalıyor —
// sadece bu küçük, kayıtsız/CRM'siz önizleme artık doğrudan görsele gidiyor.
// TABLO GÖRSELİ MESAJI (13.10.2026, Abdullah onayı — mockup üzerinden):
// Tablo Görseli gönderilirken tablonun ALTINA eklenen sabit, kısa mesaj —
// WhatsApp'a ayrıca metin gitmiyor, görselin kendi içine gömülüyor. Toplam
// ürün ADEDİ (sepetteki tüm satırların adetleri toplamı) 1 ise tekil, 1'den
// fazlaysa çoğul ifade kullanılır.
// DÜZELTME (13.10.2026, Abdullah'ın bildirdiği hata): bir önceki sürümde
// bu, Abdullah'ın örnek verdiği "ürün/ürünler" ibaresi AYNEN sabit metne
// geçirilmişti — oysa istenen, tablodaki ürün SAYISINA göre sistemin kendi
// seçtiği tekil/çoğul metindi. Düzeltildi: tablodaki satır (ürün çeşidi)
// sayısı 1 ise tekil, birden fazlaysa çoğul.
function musterisizTabloMesajiOlustur(){
  var urunSayisi = CartData.liste().length;
  return urunSayisi <= 1
    ? "İstediğiniz ürün için fiyat bilgisi ektedir."
    : "İstediğiniz ürünler için fiyat bilgisi ektedir.";
}
// TABLO TARİHİ (13.10.2026, Abdullah'ın isteğiyle) — gönderilen tablo
// görseline günün tarihi ekleniyor, GG.AA.YYYY formatında.
function musterisizTabloTarihiOlustur(){
  var d = new Date();
  function iki(n){ return (n<10?"0":"")+n; }
  return iki(d.getDate()) + "." + iki(d.getMonth()+1) + "." + d.getFullYear();
}
// MÜŞTERİSİZ WHATSAPP GÖRSELİ — gerçek müşteri gönderimiyle aynı üst başlık.
// İşlem türü mevcut Sepet akışındaki seçili türden alınır; saat ve tarih
// görsel oluşturulduğu anda yerel cihaz saatinden üretilir.
function musterisizIslemBaslikHtml(tip){
  if(!tip || !TipEtiket.uzun[tip]) return "";
  var d = new Date();
  var tarih = d.toLocaleDateString("tr-TR", {day:"numeric", month:"long", year:"numeric"});
  var saat = ("0"+d.getHours()).slice(-2) + ":" + ("0"+d.getMinutes()).slice(-2);
  return "<div class='whatsapp-giden-hareket-baslik'>"
    + "<div class='belge-form-baslik tip-" + tip + "'><span class='belge-form-baslik-etiket'>" + TipEtiket.buyukAl(tip) + "</span></div>"
    + "<div class='whatsapp-giden-tarih-saat'>"
    + "<span class='whatsapp-giden-tarih-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><rect x='3' y='5' width='18' height='16' rx='2'></rect><path d='M16 3v4M8 3v4M3 10h18'></path></svg><span>Tarih: " + tarih + "</span></span>"
    + "<span class='whatsapp-giden-tarih-ayrac' aria-hidden='true'></span>"
    + "<span class='whatsapp-giden-saat-grup'><svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='12' cy='12' r='9'></circle><path d='M12 7v5l3 2'></path></svg><span>" + saat + "</span></span>"
    + "</div></div>";
}
function musterisizHareketPopupKonumla(){
  var overlay = document.getElementById("musterisizGonderOverlay");
  var popup = document.getElementById("musterisizHareketPopup");
  var gonder = document.querySelector(".ub-btn--gonder");
  if(!overlay || !popup) return;
  // 06.12.2026 (Abdullah: "programdaki tüm popuplar yatay"): diğer pencereler gibi kenardan kenara; Gönder tuşunun hemen
  // altından başlar, balon oku Gönder'in ortasını gösterir.
  var ekranGenisligi = document.documentElement.clientWidth || window.innerWidth;
  var ust = 96, okSol = ekranGenisligi - 60;
  if(gonder){
    var r = gonder.getBoundingClientRect();
    ust = r.bottom + 10;
    okSol = Math.max(24, Math.min(r.left + r.width/2 - 11, ekranGenisligi - 34));
  }
  popup.style.left = "0px";
  popup.style.width = "";
  popup.style.top = Math.max(8, ust) + "px";
  popup.style.setProperty("--hareket-ok-sol", okSol + "px");
}
// 📤 MÜŞTERİSİZ ÖNİZLEME → GÖNDER (09.12.2026, Abdullah onayı — "yeni rota" taslağı; 07.12.2026 tek Gönder
// penceresinin yerine): Önizleme → #musterisizOnizlemeSayfa açılır (işlem başlığı + ürün tablosu = gönderilecek
// PNG'nin kendisi). Önizleme açıkken üst bar tuşu "Gönder" olur → GonderSecim: 1 · İŞLEM TÜRÜ (Fiyat Teklifi hazır
// seçili, değiştirilebilir; değişince önizleme de değişir) · 2 · WhatsApp / Mail. Belge her zaman PNG tablo.
function musterisizGorselCiz(tip){
  var alan = document.getElementById("musterisizOnizlemeTablo");
  if(!alan) return;
  var kur = aktifKuruOku(), kdv = CartData.kdvOku();
  alan.innerHTML = musterisizIslemBaslikHtml(tip)
    + HareketTablo.grupHtml({
      urunler: CartData.liste(),
      hesapla: function(u){ return CartData.hesapla(u, kur, kdv); },
      kanal: "whatsapp",
      primGizli: true,
      genelToplam: CartData.genelToplam(kur, kdv).toplamEuro
    });
}
function musterisizOnizlemeAcikMi(){
  var o = document.getElementById("musterisizOnizlemeSayfa");
  return !!o && o.classList.contains("acik");
}
function musterisizOnizlemeKapat(){
  var o = document.getElementById("musterisizOnizlemeSayfa");
  if(!o || !o.classList.contains("acik")) return false;
  o.classList.remove("acik"); o.setAttribute("aria-hidden", "true");
  return true;
}
function musterisizOnizlemeAc(){
  try{
    if(!TipEtiket.uzun[musterisizWhatsappTip]) musterisizWhatsappTip = "teklif";
    musterisizGorselCiz(musterisizWhatsappTip);
    var mesaj = document.getElementById("musterisizOnizlemeMesaj");
    if(mesaj) mesaj.textContent = musterisizTabloMesajiOlustur();
    var o = document.getElementById("musterisizOnizlemeSayfa");
    o.classList.add("acik"); o.setAttribute("aria-hidden", "false"); o.scrollTop = 0;
  }catch(e){ hataGoster("Önizleme açılamadı: " + e.message); }
}
function musterisizGonderPenceresiAc(){
  if(typeof GonderSecim === "undefined"){ hataGoster("Gönder penceresi yüklenemedi."); return; }
  // 09.12.2026: işlem türü Önizleme'de seçildi — Gönder yalnız WhatsApp / Mail sorar.
  GonderSecim.ac({tip: TipEtiket.uzun[musterisizWhatsappTip] ? musterisizWhatsappTip : "teklif",
    sadeceKanal: true, uygula: musterisizSecimUygula});
}
try{
  document.addEventListener("DOMContentLoaded", function(){
    if(window.Nav && Nav.kapaticiEkle) Nav.kapaticiEkle(musterisizOnizlemeKapat);   // Geri / ✕ önce önizlemeyi kapatır
  });
}catch(e){}
function musterisizMetinVerisi(tip, kanal){
  var kur = aktifKuruOku(), kdv = CartData.kdvOku();
  return {tip: tip, tarih: new Date(), musteri: null, cari: null, urunler: CartData.liste(), kur: kur, kdv: kdv,
    hesapla: function(u){ return CartData.hesapla(u, kur, kdv); }, kanal: kanal || undefined};
}
function musterisizSecimUygula(secim){
  if(!secim.tip || !TipEtiket.uzun[secim.tip]){ hataGoster("Geçerli bir işlem türü seçin."); return; }
  musterisizWhatsappTip = secim.tip;
  // 08.12.2026 (Abdullah onayı — Öneri A): PNG + Kopyala → tablo görseli panoya (paylaşım açılmaz, sepet silinmez).
  if(secim.belge === "png" && secim.kopyala){
    GonderSecim.gorseliPanoya(new Promise(function(coz, reddet){ musterisizTabloGonder("whatsapp", {blobAl: coz, hata: reddet}); }));
    return;
  }
  if(secim.belge === "png"){ musterisizTabloGonder(secim.kanal === "mail" ? "mail" : "whatsapp"); return; }
  if(typeof MetinBelge === "undefined"){ hataGoster("Metin modülü yüklenemedi."); return; }
  if(secim.kopyala){ MetinBelge.metniKopyala(musterisizMetinVerisi(secim.tip)); return; }
  if(secim.belge === "metin"){ MetinBelge.ac(musterisizMetinVerisi(secim.tip, secim.kanal)); return; }
  if(secim.belge === "pdf") MetinBelge.pdf(musterisizMetinVerisi(secim.tip));   // müşterisizde düz metin PDF (onaylı tasarım)
}
function musterisizHareketSec(tip){
  if(!tip || !TipEtiket.uzun[tip]){
    hataGoster("Geçerli bir işlem hareketi seçin.");
    return;
  }
  musterisizWhatsappTip = tip;
  var overlay = document.getElementById("musterisizGonderOverlay");
  if(overlay) overlay.hidden = true;
  musterisizWhatsappGonder();
}
// SEPETİ SIFIRLA (13.10.2026, Abdullah'ın isteğiyle; DÜZELTME 13.10.2026
// gece — Abdullah'ın bildirdiği Mail hatası): Müşterisiz Gönder'de WhatsApp/
// Mail'e basıldıktan sonra sepet elle temizlenmeyi beklemiyor, otomatik
// boşalıyor. ESKİDEN burada 400ms sonra window.location.href = "cart.html"
// çalışıyordu — bu, Mail butonunun hemen öncesinde set ettiği
// window.location.href = "mailto:..." ile AYNI pencerede İKİNCİ bir
// navigasyon yarışına giriyordu ve birçok mobil tarayıcıda mailto'nun
// uygulamaya geçiş/handoff'unu tamamlanmadan KESİYORDU (WhatsApp'ı etkilemez
// çünkü o window.open ile ayrı bir sekme/bağlam açar). Çözüm: sayfayı hiç
// yeniden YÜKLEMEDEN, mevcut sayfayı kendi çizim fonksiyonuyla (sayfayiCiz)
// yerinde sıfırla — hiçbir window.location değişikliği yok, dolayısıyla
// yarış durumu da yok. Gecikmeye de artık gerek kalmadı.
function musterisizSepetiSifirla(){
  // KRİTİK HATA DÜZELTMESİ (26.10.2026) — bkz. herSeyiSifirlaVeGit'teki
  // aynı yorum: burada navigasyon da YOK (bilerek — yukarıdaki yorum),
  // sayfayiCiz() HEMEN arkadan çağrılıyor — CartData'nın bellek içi dizisi
  // gerçekten boşalmazsa sepet EKRANDA DA sıfırlanmış görünmezdi.
  try{
    CartData.sifirla();
    localStorage.removeItem("weiconv2_sepet_kur_override");
  }catch(e){}
  var overlay = document.getElementById("musterisizGonderOverlay");
  if(overlay) overlay.hidden = true;
  musterisizOnizlemeKapat();   // 09.12.2026: gönderildi → önizleme kapanır, boş sepete dönülür
  sayfayiCiz();
}
// SADELEŞTİRME (27.10.2026) — bkz. yukarıdaki "Müşterisiz hızlı gönder"
// bölüm başlığı yorumu: WhatsApp/Mail artık HER ZAMAN doğrudan tablo
// görseli gönderiyor, eski "metin" dalı kaldırıldı.
function musterisizWhatsappGonder(){
  if(!musterisizWhatsappTip || !TipEtiket.uzun[musterisizWhatsappTip]){
    hataGoster("WhatsApp görselini göndermeden önce İŞLEM HAREKETİ seçin.");
    return;
  }
  musterisizTabloGonder("whatsapp");
}
function musterisizMailGonder(){
  musterisizTabloGonder("mail");
}
// PERFORMANS KAZANIMI (27.10.2026): html2canvas (büyük, nadiren kullanılan
// bir kütüphane) artık bu sayfada EN BAŞTA yüklenmiyor — sadece "Tablo
// Görseli Gönder" GERÇEKTEN tıklandığında ilk kez indiriliyor. Aynı
// yükleme AYNI oturumda tekrar istenirse (ikinci gönderim) kütüphane
// zaten mevcut olduğundan hiçbir ağ isteği tekrarlanmaz.
var h2cYukleniyor = false, h2cBekleyenler = [];
function html2canvasYukle(hazirOlunca){
  if(typeof html2canvas !== "undefined"){ hazirOlunca(); return; }
  h2cBekleyenler.push(hazirOlunca);
  if(h2cYukleniyor) return;
  h2cYukleniyor = true;
  var s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
  s.onload = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  s.onerror = function(){ h2cBekleyenler.forEach(function(fn){ fn(); }); h2cBekleyenler = []; };
  document.head.appendChild(s);
}
// TABLO GÖRSELİ OLARAK GÖNDER (13.10.2026, Abdullah onayı): ÜRÜN TABLOSU
// (#musterisizOnizlemeTablo), Gönder ekranındaki (send-render.js
// belgeGorseliniOlustur) AYNI yöntemle — html2canvas — gerçek bir PNG'ye
// çevrilir, ardından navigator.share ile (destekleniyorsa) dosya EKİ olarak
// paylaşım menüsüne açılır. navigator.share desteklenmiyorsa görsel indirilir
// ve kullanıcı WhatsApp/Mail'e elle ekler (aynı yedek yöntem send-render.js'de
// de kullanılıyor).
// 06.12.2026 (Abdullah: "alt ve üst boşluk aynı ölçü"): WhatsApp görselinde görünen boşluk üstte ve altta TAM hedef px olsun.
// İçerideki ilk/son panelin kendi kenar payı (ör. GENEL TOPLAM kutusunun 1mm alt margin'i) ölçülüp padding'den düşülür.
function gorselBoslukEsitle(el, hedef){
  try{
    el.style.setProperty("padding-top", hedef + "px", "important");
    el.style.setProperty("padding-bottom", hedef + "px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var fazlaUst = (ust - A.top) - hedef, fazlaAlt = (A.bottom - alt) - hedef;
    if(fazlaUst > 0.5) el.style.setProperty("padding-top", Math.max(0, hedef - fazlaUst) + "px", "important");
    if(fazlaAlt > 0.5) el.style.setProperty("padding-bottom", Math.max(0, hedef - fazlaAlt) + "px", "important");
  }catch(e){}
}
// Klonda içeriği verilen tuval yüksekliği içinde dikey ortalar (üst ve alt boşluk birebir eşit).
function gorselDikeyOrtala(el, tuvalY){
  try{
    el.style.setProperty("padding-top", "0px", "important");
    el.style.setProperty("padding-bottom", "0px", "important");
    var A = el.getBoundingClientRect(), ust = Infinity, alt = -Infinity;
    el.querySelectorAll("*").forEach(function(e){
      var R = e.getBoundingClientRect();
      if(R.height > 0 && R.width > 0){ if(R.top < ust) ust = R.top; if(R.bottom > alt) alt = R.bottom; }
    });
    if(ust === Infinity) return;
    var icerik = alt - ust, ustFazla = ust - A.top, altFazla = A.bottom - alt;
    var bosluk = Math.max(0, (tuvalY - icerik) / 2);
    el.style.setProperty("padding-top", Math.max(0, bosluk - ustFazla) + "px", "important");
    el.style.setProperty("padding-bottom", Math.max(0, bosluk - altFazla) + "px", "important");
  }catch(e){}
}
// kopya (08.12.2026): {blobAl, hata} verilirse görsel paylaşılmaz; Blob blobAl'a verilir (Kopyala yolu).
function musterisizTabloGonder(kanal, kopya){
  if(!kopya && typeof kanalIzniVarMi === "function" && !kanalIzniVarMi(kanal, true)) return;
  function vazgec(m){ if(kopya && kopya.hata) kopya.hata(new Error(m)); else hataGoster(m); }
  try{
    html2canvasYukle(function(){
      if(typeof html2canvas === "undefined"){
        vazgec("Görsel oluşturulamadı — sayfayı yenileyip tekrar dene.");
        return;
      }
      var alan = document.getElementById("musterisizOnizlemeTablo");
      if(kanal === "whatsapp" || musterisizWhatsappTip){   // 07.12.2026: tek Gönder penceresinde Mail PNG'si de işlem başlıklı
        if(!musterisizWhatsappTip || !TipEtiket.uzun[musterisizWhatsappTip]){
          vazgec("WhatsApp görselini göndermeden önce İŞLEM HAREKETİ seçin.");
          return;
        }
        musterisizGorselCiz(musterisizWhatsappTip);
      }
      var sayfa = document.getElementById("musterisizOnizlemeSayfa");
      if(sayfa) sayfa.scrollTop = 0;   // açık önizlemede kaydırılmışsa yakalama kaymasın
      // 03.12.2026 (Abdullah isteği): WhatsApp görselinde üst ve alt panel kenarda kesik duruyordu — yakalama sırasında üst/alta 8px boşluk.
      var oncekiPadding = alan.style.padding, oncekiBoxSizing = alan.style.boxSizing, oncekiYukseklik = alan.style.height;
      // 06.12.2026 DÜZELTME: cart-style.css'teki ".musterisiz-gorsel-kaynak{padding:0 !important}" bu satır içi boşluğu eziyordu
      // (görsel yine çizgiden kesiliyordu) — artık "important" ile yazılır; üst/alt 8px, yanlar 4px (çerçeve kenara yapışmasın).
      if(kanal === "whatsapp"){
        alan.style.setProperty("box-sizing", "border-box", "important");
        alan.style.setProperty("padding", "8px 4px", "important");
        alan.style.setProperty("height", "auto", "important");
        gorselBoslukEsitle(alan, 8);
      }
      function yakalamaBoslugunuGeriAl(){
        alan.style.removeProperty("padding"); alan.style.removeProperty("padding-top"); alan.style.removeProperty("padding-bottom"); alan.style.removeProperty("box-sizing"); alan.style.removeProperty("height");
        alan.style.padding = oncekiPadding; alan.style.boxSizing = oncekiBoxSizing; alan.style.height = oncekiYukseklik;
      }
      var h2cAyar = {backgroundColor:"#ffffff", scale:2};
      if(kanal === "whatsapp"){
        // 06.12.2026: tuval yüksekliği sabitlenir, klonda içerik dikey ortalanır → üst boşluk = alt boşluk (≈ 8px)
        var tuvalY = Math.round(alan.getBoundingClientRect().height) + 3;
        h2cAyar.height = tuvalY;
        h2cAyar.onclone = function(d){ var k = d.getElementById("musterisizOnizlemeTablo"); if(k) gorselDikeyOrtala(k, tuvalY); };
      }
      if(typeof HareketTablo !== "undefined" && HareketTablo.teslimatKenariCiz) HareketTablo.teslimatKenariCiz(alan);
      html2canvas(alan, h2cAyar).then(function(canvas){
        yakalamaBoslugunuGeriAl();
        canvas.toBlob(function(blob){
          if(!blob){ vazgec("Görsel oluşturulamadı."); return; }
          if(kopya && kopya.blobAl){ kopya.blobAl(blob); return; }
          var dosya = new File([blob], (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON').replace(/[^\wÇĞİÖŞÜçğıöşü-]+/g,"_") + "_Fiyat_Bilgisi.png", {type:"image/png"});
          // WHATSAPP GÖNDERİMİ (16.11.2026): Tablo görseliyle birlikte
          // kısa açıklama da paylaşım metni/caption olarak gönderilir.
          // Mail akışında önceki davranış korunur; açıklama yalnızca WhatsApp'a eklenir.
          if(navigator.canShare && navigator.canShare({files:[dosya]})){
            var paylasimVerisi = {files:[dosya]};
            if(kanal === "whatsapp"){
              paylasimVerisi.text = musterisizTabloMesajiOlustur();
            }
            navigator.share(paylasimVerisi).then(function(){
              musterisizSepetiSifirla();
            }).catch(function(err){
              if(err && err.name!=="AbortError") hataGoster("Paylaşım penceresi kapatıldı.");
            });
          } else {
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            a.href = url; a.download = (typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON').replace(/[^\wÇĞİÖŞÜçğıöşü-]+/g,"_") + "_Fiyat_Bilgisi.png";
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            URL.revokeObjectURL(url);
            alert("Bu cihazda direkt paylaşım desteklenmiyor — tablo görseli indirildi. Şimdi " + (kanal==="whatsapp"?"WhatsApp":"Mail") + " açılacak, resmi elle ekleyebilirsin.");
            if(kanal === "whatsapp"){
              var waMesaj = encodeURIComponent(musterisizTabloMesajiOlustur());
              window.open("https://wa.me/?text=" + waMesaj, "_blank");
            } else {
              window.location.href = "mailto:?subject=" + encodeURIComponent((typeof FirmaAyar!=='undefined'?FirmaAyar.ad():'WEICON') + " Fiyat Bilgisi");
            }
            musterisizSepetiSifirla();
          }
        }, "image/png");
      }).catch(function(){ yakalamaBoslugunuGeriAl(); vazgec("Görsel oluşturulamadı."); });
    });
  }catch(e){ vazgec("Tablo gönderimi başarısız: " + e.message); }
}

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

document.addEventListener("DOMContentLoaded", function(){
  sepetMusteriBaglantisiniDogrula();
  tarihiGuncelle();
  oncedenSecilenTipVarsaUygula();
  ilerletKaynagiVarsaSekmeAyarla();
  gecmistenGelenleriEkle();
  kurManuelOverlayBaglantilariKur();
  cartIslemEtiketiGuncelle();
  cartTarihSaatGuncelle();
  setInterval(cartTarihSaatGuncelle, 15000);
  var bilgiBtn = document.getElementById("btnCartBilgi");
  if(bilgiBtn) bilgiBtn.addEventListener("click", function(){
    if(!CustomerData.seciliyiOku()){
      (typeof uyariGoster === "function" ? uyariGoster : hataGoster)("Geçmiş ürün alımlarını görmek için önce müşteri seçin.");   // uyarı — Hata Kayıtları'na yazılmaz
      return;
    }
    var ov = document.getElementById("musteriGecmisOverlay");
    if(ov && !ov.hidden){ ov.hidden = true; return; }
    musteriGecmisiniAc();
  });
  var gecmisOv = document.getElementById("musteriGecmisOverlay");
  if(gecmisOv) gecmisOv.addEventListener("click", function(ev){
    if(ev.target === gecmisOv) gecmisOv.hidden = true;
    if(ev.target && ev.target.closest && ev.target.closest("#mgKapat")) gecmisOv.hidden = true;
  });
  window.addEventListener("resize", function(){ if(gecmisOv && !gecmisOv.hidden) cartGecmisPopoverKonumla(); });
  // NOT (01.11.2026): eski "btnMenu" id'si bugünkü üst-bar birleştirmesiyle
  // kaldırıldı (artık "btnAsMenuAc", menu-cekmece.js tarafından yönetiliyor)
  // — bu yüzden o bağlama burada artık YOK. "Kaydet"/"Gönder" statik
  // bağlaması da kaldırıldı — Gönder artık panelde dinamik üretiliyor,
  // bağlaması sayfayiCiz() içinde yapılıyor (bkz. gonderBtnEl).
  var hareketOverlay = document.getElementById("musterisizGonderOverlay");
  if(hareketOverlay){
    // 06.12.2026: İŞLEM HAREKET popup'ı program tasarımında — ikonlar ikon-svg.js'ten (TEK KAYNAK), ad/kısa kod tip-etiketleri.js'ten.
    if(typeof IkonSvg !== "undefined"){
      hareketOverlay.querySelectorAll("[data-ikon]").forEach(function(s){ s.innerHTML = IkonSvg.svg(s.getAttribute("data-ikon")); });
    }
    if(typeof TipEtiket !== "undefined" && TipEtiket.uygula) TipEtiket.uygula(hareketOverlay);
    var hareketKapat = document.getElementById("musterisizHareketKapat");
    if(hareketKapat) hareketKapat.addEventListener("click", function(){ hareketOverlay.hidden = true; });
    hareketOverlay.querySelectorAll("[data-islem-tipi]").forEach(function(btn){
      btn.addEventListener("click", function(){
        musterisizHareketSec(this.getAttribute("data-islem-tipi"));
      });
    });
    hareketOverlay.addEventListener("click", function(ev){
      if(ev.target === hareketOverlay) hareketOverlay.hidden = true;
    });
  }
  window.addEventListener("resize", function(){
    var ov = document.getElementById("musterisizGonderOverlay");
    if(ov && !ov.hidden) musterisizHareketPopupKonumla();
  });
  window.addEventListener("scroll", function(){
    var ov = document.getElementById("musterisizGonderOverlay");
    if(ov && !ov.hidden) musterisizHareketPopupKonumla();
  }, true);
  // İşlem Geçmişi penceresi (10.11.2026, Abdullah isteği): alttaki "Kapat" butonu
  // kaldırıldı; pencere AÇIKKEN üst bardaki ✕ yalnız pencereyi kapatır (işlemi
  // iptal etmez / sepeti boşaltmaz). Kapalıyken ✕ eskisi gibi çalışır.
  var mgGovde = document.getElementById("musteriGecmisTabloGovde");
  if(mgGovde) mgGovde.addEventListener("click", function(ev){
    var kart = ev.target && ev.target.closest ? ev.target.closest(".mg-kart") : null;
    if(kart) mgSatiriSepeteEkle(parseInt(kart.getAttribute("data-i"), 10));
  });
  document.addEventListener("click", function(ev){
    var ov = document.getElementById("musteriGecmisOverlay");
    if(!ov || ov.hidden) return;
    var t = ev.target;
    if(t && t.closest && t.closest("#btnUstKapat")){
      ev.preventDefault();
      ev.stopImmediatePropagation();
      ov.hidden = true;
    }
  }, true);

  // İşlemi İptal Onay Popup — SADECE "🗑️ İşlemi İptal Et" butonu kullanıyor
  // (02.10.2026: "Geri" tuşu artık bunu tetiklemiyor, bkz. yukarısı).
  // KRİTİK HATA DÜZELTMESİ (26.10.2026, Abdullah'ın bildirdiği hata —
  // "iptal ediyorum ama silmiyor, yeniden hazır hale getirmiyor"):
  // burada DOĞRUDAN localStorage["weiconv2_sepet"]'e "[]" yazılıyordu —
  // ama CartData modülünün KENDİ bellek içi "sepet" dizisi (sayfayiCiz'in
  // GERÇEKTEN okuduğu kaynak) hiç haberdar edilmiyordu. Arkadan gelen
  // herhangi bir kaydet() çağrısı (sil/ekle/alaniGuncelle) ya da Firebase
  // yedeği (fbYukle) o eski dolu diziyi geri yazıp iptali boşa çıkarabiliyordu
  // — ekranda ürün hâlâ duruyor gibi görünmesinin asıl sebebi buydu. Artık
  // CartData.sifirla() çağrılıyor (bkz. cart-data.js) — hem bellek hem
  // localStorage hem Firebase yedeği TEK seferde, tutarlı şekilde boşalıyor.
  // CustomerData.secimiKaldir() de artık kendi try/catch'i içinde — orada
  // beklenmedik bir hata çıksa bile sepet sıfırlama ve yönlendirme ASLA
  // yarıda kalmasın diye.
  function herSeyiSifirlaVeGit(hedefUrl, enAzBeklemeMs){
    var baslamaZamani = Date.now();
    localStorage.removeItem("weiconv2_sepet_kur_override");
    try{ CustomerData.secimiKaldir(); }catch(e){}
    try{
      localStorage.removeItem("weiconv2_onceden_secilen_tip");
      localStorage.removeItem("weiconv2_hesapla_duzenle_idx");
      localStorage.removeItem("weiconv2_ilerlet_kaynak");
      localStorage.removeItem("weiconv2_islem_yap_akisi");
      localStorage.removeItem("weiconv2_sepet_musteri_baglantisi");
      localStorage.removeItem("weiconv2_sepetten_cari_acildi");
    }catch(e){}
    // YARIŞ DURUMU DÜZELTMESİ (26.10.2026, bkz. cart-data.js sifirla() yorumu):
    // navigasyon artık Firebase yedeği GERÇEKTEN boşaldıktan (ya da en fazla
    // 1.2sn sonra) SONRA tetikleniyor — yoksa yeni sayfadaki fbYukle() eski
    // yedeği geri yükleyip iptali sessizce boşa çıkarabiliyordu.
    CartData.sifirla(function(){
      // enAzBeklemeMs: "İşlem iptal ediliyor…" bildirimi okunabilsin diye
      // (Kapat tuşu, 03.11.2026) — temizlik hemen yapılır, sadece geçiş gecikir.
      var kalan = (enAzBeklemeMs || 0) - (Date.now() - baslamaZamani);
      if(kalan > 0) setTimeout(function(){ window.location.href = hedefUrl; }, kalan);
      else window.location.href = hedefUrl;
    });
  }
  var iptalOnayHedefUrl = null;
  function iptalOnayGoster(hedefUrl){
    iptalOnayHedefUrl = hedefUrl;
    document.getElementById("iptalOnayOverlay").hidden = false;
  }
  document.getElementById("btnIptalOnayEvet").onclick = function(){
    var hedef = iptalOnayHedefUrl || "home.html";
    document.getElementById("iptalOnayOverlay").hidden = true;
    herSeyiSifirlaVeGit(hedef);
  };
  document.getElementById("btnIptalOnayVazgec").onclick = function(){
    document.getElementById("iptalOnayOverlay").hidden = true;
    iptalOnayHedefUrl = null;
  };
  // GERİ DÖN DÜZELTMESİ (02.10.2026, Abdullah'ın isteğiyle): "Geri" tuşu artık
  // sepeti/müşteriyi SİLİP "İşlemi İptal Ediyorsunuz" uyarısı göstermiyor —
  // gerçekten NEREDEN gelindiyse oraya (history.back()) dönüyor, hiçbir veri
  // kaybı olmadan ("Ana Sayfa" tuşuyla aynı mantık: href="home.html" sadece
  // JS çalışmazsa diye yedek). Sepeti silen TEK yer artık aşağıdaki
  // "🗑️ İşlemi İptal Et" butonu — kendi onay penceresiyle DEĞİŞMEDİ.
  // DÖNÜŞ ROTASI (06.10.2026, Abdullah'ın isteğiyle — "kesin kural"):
  // küçük pencereden (Müşteri Bul) bu akışa girildiyse, Geri/İptal Et
  // artık tarayıcı geçmişine (history.back()) güvenmek yerine doğrudan
  // customer.html'e dönüyor — "en fazla müşteri arama motoru sayfasına
  // döner" kuralı. Bayrak yoksa (eski giriş noktaları) davranış DEĞİŞMEDİ.
  var cartDonusRotasi = null;
  try{ cartDonusRotasi = localStorage.getItem("weiconv2_musteri_donus_sayfa"); }catch(e){}
  // GERİ (11.11.2026): artık ortak Nav (ust-bar-davranis.js) yönetiyor — açık pencere varsa onu
  // kapatır, yoksa geldiğin yoldaki bir önceki sayfaya döner. Buradaki eski dinleyici kaldırıldı.
  // KAPAT (✕) = İŞLEMİ İPTAL ET + SEPETİ BOŞALT (03.11.2026, Abdullah'ın
  // isteğiyle — "kapat tuşu her zaman işlem iptal ve sepet boşalt demek
  // olacak"). Onay penceresi yok; kısa bildirim gösterilip hemen sıfırlanır.
  var btnUstKapatEl = document.getElementById("btnUstKapat");
  if(btnUstKapatEl){
    btnUstKapatEl.disabled = false;
    var kapatIsleniyor = false;
    btnUstKapatEl.onclick = function(){
      if(kapatIsleniyor) return;
      kapatIsleniyor = true;
      iptalBildirimiGoster();
      // 11.11.2026: Kapat her zaman Ana Sayfa'ya götürür (açık pencere varsa önce Nav onları kapatır).
      herSeyiSifirlaVeGit("home.html", 900);
    };
  }
  document.getElementById("btnSepetIptal").onclick = function(){
    iptalOnayGoster(cartDonusRotasi === "customer.html" ? "customer.html" : "home.html");
  };

  CustomerData.listeDegistiginde(sayfayiCiz);
  window.addEventListener("istakipAuthHazir", sayfayiCiz);
  // Sepet, bu cihazda boşken Firebase yedeğinden geri yüklenirse (bkz.
  // cart-data.js fbYukle) ekranı yeniden çiz (09.10.2026).
  document.addEventListener("istakipSepetGeriYuklendi", sayfayiCiz);
  yarimKalanIslemKontrolEt();
  sayfayiCiz();
  // PERİYODİK + SEKME GERİ GELİNCE KONTROL (01.11.2026) — auth.js'teki PIN
  // zaman aşımı kontrolüyle AYNI desen: sadece sayfa açılışında kontrol
  // etmek yetmez, kullanıcı sayfada 10 dakikadan uzun kalırsa VEYA sekmeyi
  // arka plana atıp geri dönerse de yakalanmalı.
  setInterval(yarimKalanIslemKontrolEt, 20000);
  document.addEventListener("visibilitychange", function(){ if(!document.hidden) yarimKalanIslemKontrolEt(); });
  window.addEventListener("pageshow", yarimKalanIslemKontrolEt);
  window.addEventListener("focus", yarimKalanIslemKontrolEt);
});
