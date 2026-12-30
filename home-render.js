/*
  home-render.js — TKP.30.12.26-16:02.1992
  ==============
  Bu dosyanın TEK görevi: IsTakipData'dan veriyi okuyup ekrana (DOM'a) yazmak.
  Hiçbir hesaplama yapmaz, hiçbir Firebase çağrısı içermez.

  GÜVENLİK AĞI: Her fonksiyon try/catch ile korunuyor ve herhangi bir hata
  ekranda görünür bir uyarı olarak gösteriliyor — "sessiz bozulma" olmasın.
*/

// DÜZELTME (06.10.2026, Abdullah'ın isteğiyle): eski tek satırlık #gunTarihi
// kaldırıldı — tarih artık İş Günü Kaldı/EUR Kur ile aynı satırdaki küçük
// kutuda, iki satır halinde (#asTarihGun: gün adı, #asTarihTarih: gün+ay).
// 06.10.2026 (Abdullah'ın isteğiyle, referans görsele göre) — panel artık
// 3 ayrı alan dolduruyor: #asTarihGunSayi (büyük, 2 haneli gün rakamı,
// örn. "06"), #asTarihGun (gün adı, BÜYÜK HARF, örn. "PAZARTESİ") ve
// #asTarihAyYil (ay adı + yıl, BÜYÜK HARF, örn. "EKİM 2026").
function tarihiGuncelle(){
  try{
    // 04.12.2026: mavi tarih+saat paneli tek yerden dolar (tarih-panel-ortak.js).
    if(typeof TarihPanel !== "undefined"){ TarihPanel.guncelle(); return; }
    var gunSayiEl = document.getElementById("asTarihGunSayi");
    var gunEl = document.getElementById("asTarihGun");
    var ayYilEl = document.getElementById("asTarihAyYil");
    if(!gunSayiEl || !gunEl || !ayYilEl) return;
    var gunler = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
    var aylar = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
    var d = new Date();
    gunSayiEl.textContent = String(d.getDate()).padStart(2, "0");
    gunEl.textContent = gunler[d.getDay()].toLocaleUpperCase("tr-TR");
    ayYilEl.textContent = aylar[d.getMonth()].toLocaleUpperCase("tr-TR") + " " + d.getFullYear();
  }catch(e){ hataGoster("Tarih güncellenemedi: " + e.message); }
}

// Kasım satışı: EURO rakamı %30 büyük (--eur-carpan: 1.3, bkz. home-anasayfa-style.css). TL ile yan yana
// sığmazsa (dar ekran / çok haneli tutar) çarpan 1.0'a kadar kademeli düşürülür; satır taşmaz.
function satisRakamlariniSigdir(){
  try{
    var eur = document.querySelector(".as-satis-tut--eur");
    var satir = eur && eur.parentNode;
    if(!satir) return;
    var m = 1.3;
    eur.style.setProperty("--eur-carpan", m);
    while(satir.scrollWidth > satir.clientWidth + 1 && m > 1.0){
      m = Math.round((m - 0.02) * 100) / 100;
      eur.style.setProperty("--eur-carpan", m);
    }
  }catch(e){}
}
// 22.12.2026: yeşil kartlardaki tutarlar (ödenebilir / ay primi) dar ekranda kutuya sığana kadar küçülür.
function kartDegerleriniSigdir(){
  // 24.12.2026 (Abdullah): yeşil kart etiketleri tek satır ve iki kartta AYNI boy — en dar sığan boy ikisine de uygulanır.
  try{
    var etk = Array.prototype.slice.call(document.querySelectorAll("main.as-sayfa .as-kart-satir .as-kart-etiket--iki"));
    etk.forEach(function(e){ e.style.removeProperty("font-size"); });
    var oran = 1, taban = 0;
    etk.forEach(function(e){
      var k = e.closest(".as-kart"), s = e.querySelector("span");
      if(!k || !s || !k.offsetWidth) return;
      var ks = getComputedStyle(k), yer = k.clientWidth - parseFloat(ks.paddingLeft) - parseFloat(ks.paddingRight);
      var c = s.cloneNode(true); c.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;display:inline-block"; e.appendChild(c);
      var gen = c.getBoundingClientRect().width; c.remove();
      taban = taban || parseFloat(getComputedStyle(e).fontSize) || 12;
      if(gen > yer && yer > 0) oran = Math.min(oran, yer / gen);
    });
    if(taban && oran < 1){ var b = Math.floor(taban * oran * 0.97 * 10) / 10; etk.forEach(function(e){ e.style.setProperty("font-size", b + "px", "important"); }); }
  }catch(e){}
  try{
    Array.prototype.forEach.call(document.querySelectorAll("main.as-sayfa .as-kart-deger"), function(el){
      el.style.fontSize = "";
      var boy = parseFloat(getComputedStyle(el).fontSize) || 20;
      while(el.scrollWidth > el.clientWidth + 1 && boy > 13){
        boy -= 0.5;
        el.style.setProperty("font-size", boy + "px", "important");
      }
    });
  }catch(e){}
}
window.addEventListener("resize", function(){ satisRakamlariniSigdir(); kartDegerleriniSigdir(); });
try{ if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ satisRakamlariniSigdir(); kartDegerleriniSigdir(); }); }catch(e){}

// 22.12.2026 (Abdullah onayı): ana sayfa etiketlerinde ay adı KISA değil TAM yazılır ("Ara 2026" → "Aralık 2026").
// Veri tarafı (k.tarih "4 Ara 2026") kısa adla eşleşmeye devam eder; yalnız görünen metin tam ad.
var AY_TAM_AD = {Oca:"Ocak","Şub":"Şubat",Mar:"Mart",Nis:"Nisan",May:"Mayıs",Haz:"Haziran",Tem:"Temmuz","Ağu":"Ağustos","Eyl":"Eylül",Eki:"Ekim",Kas:"Kasım",Ara:"Aralık"};
function ayTamAd(kisa){ return AY_TAM_AD[kisa] || kisa; }

function kartlariGuncelle(){
  try{
    var ay = IsTakipData.buAyinVerisi();
    var bugun = IsTakipData.bugununVerisi();

    setText("anaSayfaSatisToplam", IsTakipData.fmt(ay.toplamEuro));
    setText("anaSayfaSatisToplamTl", IsTakipData.fmt(ay.toplamEuroTl)); // (05.11.2026) birim artık HTML'de küçük "TL" etiketi
    setText("anaSayfaPrimToplam", IsTakipData.fmt(satistanPrimHesapla(ay)));
    // 22.12.2026 (Abdullah onayı — çerçeve A): ay adı yalnız çerçeve başlığında; etiketler sabit
    // ("Toplam satış", "Satıştan prim", "Tahsilattan hakediş prim" — home.html).
    // 23.12.2026 (Abdullah onayı): ay adı yalnız tarih panelinde; çerçeve başlığı sabit "Bu ayın özeti" (home.html).

    // 22.12.2026: bugün değerleri mavi panelin alt satırında; birim HTML'de küçük etiket
    setText("anaSayfaBugunSatis", IsTakipData.fmt(bugun.toplamEuro));
    setText("anaSayfaBugunPrim", IsTakipData.fmt(bugun.toplamPrim));

    satisRakamlariniSigdir();
    hedefGostergesiniGuncelle(ay.toplamEuro);
    odenebilirKomisyonuGuncelle(ay);
    kartDegerleriniSigdir();

  }catch(e){ hataGoster("Kartlar güncellenemedi: " + e.message); }
}

// 23.12.2026 (Abdullah isteği): "Satıştan prim" = Ödenebilir Komisyon sayfasındaki Komisyon Kontrolü "PROGRAM" kutusu
// (odenebilir-komisyon-render.js kontrolCiz ile AYNI hesap): ayın 1'inden Ay Sonu okuma tarihine kadar yapılan satışların
// primi. 24.12.2026'dan beri Ay Sonu tarihi KULLANILMAZ: her zaman bugüne kadar (aşağıya bakın).
function satistanPrimHesapla(ay){
  try{
    // 24.12.2026 (Abdullah onayı): Ana Sayfa primi HER ZAMAN ayın 1'inden BUGÜNE kadar (Ay Sonu tarihi kesmez).
    // Yalnız siparişler, her siparişin kendi kaydedilmiş kuruyla; Komisyon Kontrolü karşılaştırması kendi kesimiyle kalır.
    var simdi = new Date(), yil = simdi.getFullYear(), ayNo = simdi.getMonth() + 1, sonGun = simdi.getDate();
    if(typeof IsTakipData.aralikPrimi === "function") return IsTakipData.aralikPrimi(ayNo, yil, sonGun);
  }catch(e){}
  return ay ? ay.toplamPrim : 0;
}

// (05.11.2026, Abdullah) "Kas 2026 ödenebilir" = Ödenebilir Komisyon sayfasındaki
// AY SONU tutarı − AY BAŞI tutarı (aynı hesap, KomisyonDonemData tek kaynak).
// Çalışan Erişimi: sadece kısıtsız hesaplar ya da "odenebilirKomisyon" izni olanlar görür
// (veritabanı kuralıyla aynı); izin çözülene kadar gizli kalır.
function odenebilirKomisyonuGuncelle(ay){
  try{
    var sutun = document.getElementById("asOdenebilirSutun");
    if(!sutun) return;
    var iz = window.ISTAKIP_IZINLER;
    var gorebilir = (iz === null) || (iz !== undefined && iz.odenebilirKomisyon === true);
    sutun.hidden = !gorebilir;
    if(!gorebilir) return;
    if(!ay) ay = IsTakipData.buAyinVerisi();
    var metin = "—";
    if(typeof KomisyonDonemData !== "undefined"){
      var d = KomisyonDonemData.gecerliDonem();
      var simdi = new Date();
      var beklenen = KomisyonDonemData.donemAnahtariUret(simdi.getMonth()+1, simdi.getFullYear());
      if(d && d.donemAnahtari === beklenen && d.birinci && d.ikinci){
        metin = IsTakipData.fmt(KomisyonDonemData.kayitTutar(d.ikinci) - KomisyonDonemData.kayitTutar(d.birinci));
      }
    }
    setText("anaSayfaOdenebilirToplam", metin);
  }catch(e){ hataGoster("Ödenebilir komisyon güncellenemedi: " + e.message); }
}

// Aylık satış hedefi ilerleme göstergesi — hedef Ayarlar sayfasında
// girilir (localStorage "weicon_hedef", Firebase "ayarlar/hedef" ile
// senkron). Hedef girilmemişse sahte bir yüzde asla gösterilmez, ama
// gösterge tamamen de gizlenmez — rozet "Hedef belirle" yazan tıklanabilir
// bir bağlantıya dönüşür (Ayarlar'a götürür) ki özellik var olduğu hâlde
// yokmuş gibi görünmesin.
function hedefGostergesiniGuncelle(satisToplamEuro){
  // 22.12.2026 (Abdullah onayı — mockup C): halka = gerçekleşme %; yanında aylık hedef ve kalan
  // (kalan = hedef − bu ayın satışı, en az 0). Halka %100'de dolar, yazı gerçek oranı gösterir.
  try{
    var halka = document.getElementById("asHedefHalka");
    var belirle = document.getElementById("asHedefBelirle");
    var dolu = document.getElementById("asHedefHalkaDolu");
    if(!halka || !belirle || !dolu) return;

    var hedef = parseFloat(localStorage.getItem("weicon_hedef"));

    if(!isFinite(hedef) || hedef <= 0){
      halka.hidden = true;
      belirle.hidden = false;
      return;
    }

    var satis = satisToplamEuro || 0;
    var yuzde = Math.round((satis / hedef) * 100);
    if(yuzde < 0) yuzde = 0;
    var cevre = 2 * Math.PI * 30;
    var oran = Math.min(yuzde, 100) / 100;
    dolu.setAttribute("stroke-dasharray", (cevre * oran).toFixed(1) + " " + cevre.toFixed(1));
    dolu.style.display = oran > 0 ? "" : "none";
    setText("asHedefYuzde", "%" + yuzde);
    var yEl = document.getElementById("asHedefYuzde");
    if(yEl) yEl.className = "as-hedef-halka-yuzde" + (String(yuzde).length >= 3 ? " as-hedef-halka-yuzde--uc" : "");
    setText("asHedefTutar", IsTakipData.fmt(hedef) + " " + PB_FY());
    setText("asHedefKalan", IsTakipData.fmt(Math.max(0, hedef - satis)) + " " + PB_FY());
    belirle.hidden = true;
    halka.hidden = false;
  }catch(e){ hataGoster("Hedef göstergesi güncellenemedi: " + e.message); }
}

var TEMAS_TUR_ETIKET = {ziyaret:"Ziyaret", telefon:"Telefon", mail:"Mail", whatsapp:"WhatsApp"};

function setText(id, deger){
  var el = document.getElementById(id);
  if(el) el.textContent = deger;
  else console.warn("Element bulunamadı:", id);
}

// 10.12.2026 (Abdullah): resmi ve dini tatiller düşülür → "çalışma günü kaldı" (resmi-tatiller.js; arife 0,5).
function isGunuKaldiHesapla(tarih){
  if(typeof ResmiTatil !== "undefined") return ResmiTatil.sayiYaz(ResmiTatil.calismaGunuKaldi(tarih || new Date()));
  var d = tarih || new Date();
  var yil = d.getFullYear(), ay = d.getMonth();
  var ayinSonGunu = new Date(yil, ay+1, 0).getDate();
  var bugunGun = d.getDate();
  var sayac = 0;
  for(var g=bugunGun; g<=ayinSonGunu; g++){
    var haftaGunu = new Date(yil, ay, g).getDay(); // 0=Pazar, 6=Cumartesi
    if(haftaGunu !== 0 && haftaGunu !== 6) sayac++;
  }
  return sayac;
}

var isGunuSonHesaplananGun = null;
function isGunuKutusunuGuncelle(){
  try{
    var el = document.getElementById("isGunuDeger");
    if(!el) return;
    var simdi = new Date();
    el.textContent = isGunuKaldiHesapla(simdi);
    // 30.12.2026 (Abdullah onayı): aynı değer Ziyaret Takvimi sarı şeridinde de gösterilir.
    var zt = document.getElementById("htZiyaretIsGunu");
    if(zt) zt.textContent = el.textContent;
    isGunuSonHesaplananGun = simdi.getDate();
  }catch(e){ hataGoster("İş günü göstergesi güncellenemedi: " + e.message); }
}

// Ayarlar'daki "okunmamış hata" rozeti (01.10.2026, Abdullah'ın isteğiyle).
// Hata Kayıtları sayfası, kendisi ziyaret edildiğinde "weicon_hata_son_gorulen"
// localStorage anahtarına en son gördüğü kaydın zaman damgasını yazar (bkz.
// hata-kayitlari-render.js). Burada "hatalar" düğümünü dinleyip, bu zaman
// damgasından SONRA oluşmuş kayıt sayısını buluyoruz — 0 ise rozet gizli,
// 1+ ise "Ayarlar" etiketinin yanında kırmızı rozette sayı görünür.
function hataRozetiGuncelle(){
  try{
    var rozet = document.getElementById("asAyarlarHataRozeti");
    if(!rozet) return;
    if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }
    firebase.database().ref("hatalar").on("value", function(snap){
      try{
        var veri = snap.val();
        var sonGorulen = parseInt(localStorage.getItem("weicon_hata_son_gorulen"), 10) || 0;
        var yeniSayisi = 0;
        if(veri){
          Object.keys(veri).forEach(function(anahtar){
            var zaman = veri[anahtar].zaman || 0;
            if(zaman > sonGorulen) yeniSayisi++;
          });
        }
        if(yeniSayisi > 0){
          rozet.hidden = false;
          rozet.textContent = yeniSayisi > 99 ? "99+" : yeniSayisi;
        }else{
          rozet.hidden = true;
        }
      }catch(e){}
    });
  }catch(e){}
}

// TAŞINDI (23.10.2026, "Menü her sayfada" — mockup onaylandı) — çekmece
// aç/kapat + "yana açılan alt menü" (DRAWER_ALT_MENULERI, altMenuAc/Kapat,
// asDrawerAc/Kapat, asDrawerBagla) artık home.html'e özel değil, TÜM
// sayfalarda paylaşılan menu-cekmece.js içinde. Bu dosyada SADECE bu
// sayfaya özel kalan "kullanıcı adı" akışı kaldı (aşağıda).
/* ---------- KULLANICI ADI (03.10.2026, Abdullah'ın isteğiyle) ----------
   Drawer'daki "Hesabım" satırını CihazData.benimKullaniciAdim() ile
   doldurur; boşsa "Hesabım" yazılı kalır (henüz tanımlanmadıysa). Aynı
   pencere hem MECBURİ ilk-kullanım ekranı hem de drawer'daki ✏️'den açılan
   DÜZENLEME ekranı olarak kullanılır — tek fark: mecburi modda kapat
   butonu gizli ve input boş zorunlu, düzenleme modunda kapat butonu
   görünür ve input mevcut adla dolu gelir. */
function asDrawerIsimGuncelle(){
  try{
    var el = document.getElementById("asDrawerIsim");
    if(!el) return;
    var adi = (typeof CihazData !== "undefined") ? CihazData.benimKullaniciAdim() : "";
    el.textContent = adi || "Hesabım";
  }catch(e){}
}

function kaKullaniciAdiPenceresiniAc(mecburiMi){
  try{
    var overlay = document.getElementById("kaOverlay");
    var kapatBtn = document.getElementById("kaKapatBtn");
    var input = document.getElementById("kaInput");
    var hata = document.getElementById("kaHata");
    if(!overlay || !input) return;
    hata.hidden = true;
    kapatBtn.hidden = !!mecburiMi;
    input.value = mecburiMi ? "" : CihazData.benimKullaniciAdim();
    overlay.hidden = false;
    if(mecburiMi) document.body.style.overflow = "hidden";
    setTimeout(function(){ input.focus(); }, 50);
  }catch(e){ hataGoster("Kullanıcı adı penceresi açılamadı: " + e.message); }
}

function kaKullaniciAdiPenceresiniKapat(){
  document.getElementById("kaOverlay").hidden = true;
  document.body.style.overflow = "";
}

function kaKullaniciAdiKaydiTikla(){
  var btn = document.getElementById("btnKaKaydet");
  try{
    var input = document.getElementById("kaInput");
    var hata = document.getElementById("kaHata");
    var adi = input.value.trim();
    if(!adi){ hata.hidden = false; return; }
    hata.hidden = true;
    btn.disabled = true;
    btn.textContent = "Kaydediliyor...";
    CihazData.kullaniciAdiKaydet(adi, function(){
      btn.disabled = false;
      btn.textContent = "✓ Kaydet ve Devam Et";
      asDrawerIsimGuncelle();
      kaKullaniciAdiPenceresiniKapat();
    });
  }catch(e){
    if(btn){ btn.disabled = false; btn.textContent = "✓ Kaydet ve Devam Et"; }
    hataGoster("Kullanıcı adı kaydedilemedi: " + e.message);
  }
}

function kaBaslatVeKontrolEt(){
  try{
    if(typeof CihazData === "undefined") return;
    asDrawerIsimGuncelle();
    document.getElementById("btnKaKaydet").onclick = kaKullaniciAdiKaydiTikla;
    document.getElementById("kaInput").addEventListener("keydown", function(ev){
      if(ev.key === "Enter") kaKullaniciAdiKaydiTikla();
    });
    var kapatBtn = document.getElementById("kaKapatBtn");
    if(kapatBtn) kapatBtn.onclick = kaKullaniciAdiPenceresiniKapat;
    var duzenleBtn = document.getElementById("btnAsKullaniciDuzenle");
    if(duzenleBtn) duzenleBtn.onclick = function(){ kaKullaniciAdiPenceresiniAc(false); };

    // KALDIRILDI (01.11.2026, Abdullah'ın isteğiyle — "cihaz isim
    // zorunluluğu her sayfada" talebi): zorunlu ilk-kayıt tetikleyicisi
    // ("!CihazData.benimKullaniciAdim() ise aç") buradan kaldırıldı —
    // artık TÜM sayfalarda çalışan cihaz-isim-zorunlu.js bunu yapıyor
    // (home.html dahil, bu dosyada da yüklü). Bu overlay (#kaOverlay) ve
    // yukarıdaki kodun geri kalanı SADECE drawer'daki ✏️ ile açılan
    // İSTEĞE BAĞLI "ismi değiştir" akışı için kalıyor — o hiç değişmedi.
  }catch(e){ hataGoster("Kullanıcı adı kontrolü başarısız: " + e.message); }
}

// TAŞINDI (23.10.2026, "Menü her sayfada") — asDrawerBagla artık
// menu-cekmece.js'te (tüm sayfalarda paylaşılan).

window.addEventListener("error", function(ev){
  hataGoster("HATA: " + ev.message + " (" + (ev.filename||"").split("/").pop() + ":" + ev.lineno + ")");
});

// Ana Sayfa'daki eski ayrı kur şeridi kaldırıldı — döviz kuru artık global
// header'da gösteriliyor (bkz. ust-sabit-olcum.js: dovizKuruHeaderaEkle).

document.addEventListener("DOMContentLoaded", function(){
  tarihiGuncelle();
  isGunuKutusunuGuncelle();
  setInterval(function(){
    if(new Date().getDate() !== isGunuSonHesaplananGun) isGunuKutusunuGuncelle();
  }, 60000);
  kaBaslatVeKontrolEt();
  try{ if(typeof CihazData !== "undefined") CihazData.kaydiGuncelle(); }catch(e){}
  IsTakipData.veriDegistiginde(kartlariGuncelle);
  IsTakipData.bildirimVerisiDinlemeyeBasla();
  if(typeof KomisyonDonemData !== "undefined") KomisyonDonemData.degistiginde(function(){ odenebilirKomisyonuGuncelle(); try{ setText("anaSayfaPrimToplam", IsTakipData.fmt(satistanPrimHesapla())); kartDegerleriniSigdir(); }catch(e){} });
  window.addEventListener("istakipAuthHazir", function(){ odenebilirKomisyonuGuncelle(); });
  // Firebase verisi henüz gelmemiş olabilir; ilk anda da bir kez dene.
  kartlariGuncelle();

  hataRozetiGuncelle();
  window.addEventListener("storage", function(ev){
    if(ev.key === "weicon_hedef") kartlariGuncelle();
    if(ev.key === "weicon_hata_son_gorulen") hataRozetiGuncelle();
  });
  if(typeof AyarlarSync !== "undefined") AyarlarSync.degistiginde(kartlariGuncelle);
  // NOT (23.10.2026) — #asDrawerEposta artık burada değil, menu-cekmece.js'teki
  // paylaşılan istakipAuthHazir dinleyicisinde dolduruluyor (tüm sayfalarda ortak).
  window.addEventListener("istakipAuthHazir", function(ev){
    });
});
