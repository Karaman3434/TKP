/* home-data.js — TKP.23.12.26-12:10.1882 */
/*
  home-data.js
  ============
  Bu dosyanın TEK görevi: Firebase'e bağlanmak, arşiv verisini çekmek, ve
  "bu ay / bugün satış-prim toplamı" hesaplamalarını yapmak. DOM'a hiçbir
  şekilde dokunmaz — sadece veri üretir. Ekrana yazma işi home-render.js'te.

  Hesaplama mantığı, eski app-part4.js dosyasındaki buAyinSiparisVerisi() ve
  buGuneAitSiparisVerisi() fonksiyonlarından birebir taşındı — iş mantığı
  DEĞİŞMEDİ, sadece dosya/sorumluluk ayrımı yapıldı.
*/

var IsTakipData = (function(){

  var AYLAR = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  var arsivData = {siparis:[], proforma:[], teklif:[], numune:[]};
  var hazir = false;
  var dinleyiciler = [];
  var bildirimDinlemeBasladi = false;

  function baslat(){
    try{
      if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }
      var db = firebase.database();
      db.ref("arsiv").on("value", function(snap){
        var data = snap.val() || {};
        var tipler = ["numune","teklif","proforma","siparis"];
        arsivData = {};
        tipler.forEach(function(t){
          var liste = data[t];
          arsivData[t] = liste ? (Array.isArray(liste) ? liste.filter(Boolean) : Object.values(liste)) : [];
          arsivHamData[t] = arsivData[t];
        });
        hazir = true;
        dinleyiciler.forEach(function(fn){ fn(); });
        if(bildirimDinlemeBasladi) bildirimDinleyicileri.forEach(function(fn){ fn(); });
      }, function(err){
        console.error("Firebase okuma hatası:", err);
      });
    }catch(e){
      console.error("Firebase başlatma hatası:", e);
    }
  }

  function veriDegistiginde(fn){
    if(typeof fn !== "function") return;
    if(dinleyiciler.indexOf(fn) === -1) dinleyiciler.push(fn);
  }

  function buGununIsGunuTarihi(){
    var simdi = new Date();
    var saat = simdi.getHours();
    if(saat >= 6 && saat < 9) return null;
    var gun = new Date(simdi);
    if(saat < 6) gun.setDate(gun.getDate()-1);
    gun.setHours(0,0,0,0);
    return gun;
  }

  function buAyinVerisi(){
    var now = new Date();
    var buAyAd = AYLAR[now.getMonth()];
    var buYil = now.getFullYear().toString();
    var siparisler = arsivData.siparis || [];
    var toplamEuro = 0, toplamEuroTl = 0, toplamPrim = 0;
    for(var i=0;i<siparisler.length;i++){
      var k = siparisler[i];
      if(!k.tarih) continue;
      if(k.durum === "beklemede") continue; // Beklemede sipariş hiçbir toplama dahil edilmez
      var parca = k.tarih.split(" ");
      var ayAd = parca[1]||"", yil = parca[2]||"";
      if(ayAd!==buAyAd || yil!==buYil) continue;
      var kKuru0 = k.kur || guncelKurYedek();
      if(k.urunler) for(var j=0;j<k.urunler.length;j++){
        var u = k.urunler[j];
        toplamEuro += u.toplamEuro||0;
        toplamEuroTl += (u.toplamEuro||0) * kKuru0; // satış tutarı işlemin YAPILDIĞI günün kuruyla TL'ye çevrilir
        var mk = (u.iskBirim||0)-(u.dipFiyat||0);
        var satirPrimi = ((u.iskonto||0) > 60) ? 0 : mk*(u.adet||1)*0.22;
        // Müdür primi işlemin YAPILDIĞI günün kuruyla TL'ye çevrilir —
        // kayıtta kur yoksa (çok eski kayıt) o anki güncel kur yedek olarak kullanılır.
        var kKuru = k.kur || guncelKurYedek();
        if(satirPrimi>0) toplamPrim += satirPrimi*kKuru;
      }
    }
    return {ayAd:buAyAd, yil:buYil, toplamEuro:toplamEuro, toplamEuroTl:toplamEuroTl, toplamPrim:toplamPrim};
  }

  function bugununVerisi(){
    var isGunu = buGununIsGunuTarihi();
    if(!isGunu) return {toplamEuro:0, toplamPrim:0, aktifMi:false};
    var gunNo = isGunu.getDate().toString();
    var ayAd = AYLAR[isGunu.getMonth()];
    var yil = isGunu.getFullYear().toString();
    var siparisler = arsivData.siparis || [];
    var toplamEuro = 0, toplamEuroTl = 0, toplamPrim = 0;
    for(var i=0;i<siparisler.length;i++){
      var k = siparisler[i];
      if(!k.tarih) continue;
      if(k.durum === "beklemede") continue; // Beklemede sipariş hiçbir toplama dahil edilmez
      var parca = k.tarih.split(" ");
      if((parca[0]||"")!==gunNo || (parca[1]||"")!==ayAd || (parca[2]||"")!==yil) continue;
      var kKuru0 = k.kur || guncelKurYedek();
      if(k.urunler) for(var j=0;j<k.urunler.length;j++){
        var u = k.urunler[j];
        toplamEuro += u.toplamEuro||0;
        toplamEuroTl += (u.toplamEuro||0) * kKuru0;
        var mk = (u.iskBirim||0)-(u.dipFiyat||0);
        var satirPrimi = ((u.iskonto||0) > 60) ? 0 : mk*(u.adet||1)*0.22;
        var kKuru = k.kur || guncelKurYedek();
        if(satirPrimi>0) toplamPrim += satirPrimi*kKuru;
      }
    }
    return {toplamEuro:toplamEuro, toplamEuroTl:toplamEuroTl, toplamPrim:toplamPrim, aktifMi:true};
  }

  /* 20.12.2026 (Abdullah onayı — Ödenebilir Komisyon "Komisyon Kontrolü"): verilen ay/yıl içinde,
     ayın 1'inden sonGun'e kadar (dahil) yapılan siparişlerin primi. Kural buAyinVerisi() ile BİREBİR aynı:
     beklemede sipariş hariç, iskonto > %60 satır primsiz, prim = (iskBirim − dipFiyat) × adet × 0,22 × işlem kuru. */
  function aralikPrimi(ay, yil, sonGun){
    var ayAd = AYLAR[ay-1], yilMetin = String(yil);
    var siparisler = arsivData.siparis || [];
    var toplamPrim = 0;
    for(var i=0;i<siparisler.length;i++){
      var k = siparisler[i];
      if(!k.tarih || k.durum === "beklemede") continue;
      var parca = k.tarih.split(" ");
      if((parca[1]||"")!==ayAd || (parca[2]||"")!==yilMetin) continue;
      var gun = parseInt(parca[0], 10);
      if(!gun || gun > sonGun) continue;
      var kKuru = k.kur || guncelKurYedek();
      if(k.urunler) for(var j=0;j<k.urunler.length;j++){
        var u = k.urunler[j];
        var mk = (u.iskBirim||0)-(u.dipFiyat||0);
        var satirPrimi = ((u.iskonto||0) > 60) ? 0 : mk*(u.adet||1)*0.22;
        if(satirPrimi>0) toplamPrim += satirPrimi*kKuru;
      }
    }
    return toplamPrim;
  }

  /* 23.12.2026 (Abdullah onayı): Komisyon Kontrolü "PROGRAM" kutusunun altındaki "Son sipariş" — aralikPrimi ile AYNI
     aralık ve kurallarla, PRİM KAZANDIRAN en son siparişin {ts, tarih}. Sipariş silinince arşivden düştüğü için
     kendiliğinden bir önceki primli sipariş gelir. Yoksa null. */
  function aralikSonPrimliSiparis(ay, yil, sonGun){
    var ayAd = AYLAR[ay-1], yilMetin = String(yil);
    var siparisler = arsivData.siparis || [];
    var en = null, enAnahtar = -1;
    for(var i=0;i<siparisler.length;i++){
      var k = siparisler[i];
      if(!k.tarih || k.durum === "beklemede") continue;
      var parca = k.tarih.split(" ");
      if((parca[1]||"")!==ayAd || (parca[2]||"")!==yilMetin) continue;
      var gun = parseInt(parca[0], 10);
      if(!gun || gun > sonGun) continue;
      var primVar = false;
      if(k.urunler) for(var j=0;j<k.urunler.length;j++){
        var u = k.urunler[j];
        if(((u.iskonto||0) <= 60) && ((u.iskBirim||0)-(u.dipFiyat||0)) * (u.adet||1) > 0){ primVar = true; break; }
      }
      if(!primVar) continue;
      var ts = Number(k.ts) || 0;
      var anahtar = ts > 0 ? ts : new Date(yil, ay-1, gun).getTime();
      if(anahtar > enAnahtar){ enAnahtar = anahtar; en = {ts: ts > 0 ? ts : 0, gun: gun, ay: ay, yil: yil}; }
    }
    return en;
  }

  function gununIslemOzeti(){
    var isGunu = buGununIsGunuTarihi();
    var dokum = {numune:0, teklif:0, proforma:0, siparis:0};
    if(!isGunu) return {toplam:0, dokum:dokum};
    var gunNo = isGunu.getDate().toString();
    var ayAd = AYLAR[isGunu.getMonth()];
    var yil = isGunu.getFullYear().toString();
    ["numune","teklif","proforma","siparis"].forEach(function(tip){
      (arsivHamData[tip] || []).forEach(function(k){
        if(!k.tarih) return;
        var parca = k.tarih.split(" ");
        if((parca[0]||"")===gunNo && (parca[1]||"")===ayAd && (parca[2]||"")===yil) dokum[tip]++;
      });
    });
    var toplam = dokum.numune+dokum.teklif+dokum.proforma+dokum.siparis;
    return {toplam:toplam, dokum:dokum};
  }

  // (05.11.2026) Takvim rozeti için: {"YYYY-AA-GG": işlemSayısı} — numune/teklif/
  // proforma/sipariş kayıtlarının günlük toplamı (gununIslemOzeti ile aynı kaynak).
  function gunlukIslemSayilari(){
    var sonuc = {};
    ["numune","teklif","proforma","siparis"].forEach(function(tip){
      (arsivHamData[tip] || []).forEach(function(k){
        // Ziyaret Takvimi sayfası (ReportsData.sonIslemler) gün sayımını k.ts'ten yapar —
        // aynı sayı çıksın diye önce ts, yoksa "5 Kas 2026" metni kullanılır.
        var a = null;
        if(k.ts){
          var dt = new Date(k.ts);
          a = dt.getFullYear() + "-" + String(dt.getMonth()+1).padStart(2,"0") + "-" + String(dt.getDate()).padStart(2,"0");
        } else if(k.tarih){
          var p = k.tarih.split(" ");
          var ayNo = AYLAR.indexOf(p[1]);
          var gun = parseInt(p[0], 10), yil = parseInt(p[2], 10);
          if(ayNo < 0 || !gun || !yil) return;
          a = yil + "-" + String(ayNo+1).padStart(2,"0") + "-" + String(gun).padStart(2,"0");
        }
        if(!a) return;
        sonuc[a] = (sonuc[a] || 0) + 1;
      });
    });
    return sonuc;
  }

  // (05.11.2026) Temas penceresindeki "İŞLEMLER" satırları: seçili günün numune/teklif/proforma/sipariş kayıtları.
  function gunIslemleri(anahtar){
    var TIP_AD = TipEtiket.kisa; // 08.11.2026: tek kaynak (tip-etiketleri.js)
    var sonuc = [];
    ["numune","teklif","proforma","siparis"].forEach(function(tip){
      (arsivHamData[tip] || []).forEach(function(k){
        var a = null;
        if(k.ts){
          var dt = new Date(k.ts);
          a = dt.getFullYear() + "-" + String(dt.getMonth()+1).padStart(2,"0") + "-" + String(dt.getDate()).padStart(2,"0");
        }
        if(a === anahtar) sonuc.push({tip:tip, tipAd:TIP_AD[tip], ts:k.ts, musteri:k.musteri, kod:k.kod});
      });
    });
    sonuc.sort(function(x, y){ return y.ts - x.ts; });
    return sonuc;
  }

  function guncelKurYedek(){
    var v = parseFloat(localStorage.getItem("weicon_kur"));
    return isNaN(v) ? 0 : v;
  }

  function fmt(n){
    return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  }

  var arsivHamData = {numune:[], teklif:[], proforma:[], siparis:[]};
  var bildirimDinleyicileri = [];

  // Bildirimler ve ana sayfa özetleri aynı "arsiv" snapshot'ını kullanır.
  // Bildirim akışı için ikinci Firebase value dinleyicisi açılmaz.
  function bildirimVerisiDinlemeyeBasla(){
    if(bildirimDinlemeBasladi) return;
    bildirimDinlemeBasladi = true;
    if(hazir) bildirimDinleyicileri.forEach(function(fn){ fn(); });
  }

  function bildirimOzetiHesapla(){
    var bugun = Date.now();
    var acikSurecSayisi = 0;
    ["numune","teklif","proforma"].forEach(function(t){
      arsivHamData[t].forEach(function(k){
        if(!k.ts) return;
        var gunFarki = Math.floor((bugun - (k.revizeZamani||k.ts)) / 86400000);
        if(gunFarki >= 15) acikSurecSayisi++;
      });
    });
    return {acikSurecSayisi:acikSurecSayisi, gecikmisGorevSayisi:0, toplam:acikSurecSayisi};
  }

  function bildirimDegistiginde(fn){
    if(typeof fn !== "function") return;
    if(bildirimDinleyicileri.indexOf(fn) === -1){
      bildirimDinleyicileri.push(fn);
      if(hazir) fn();
    }
  }

  return {
    baslat: baslat,
    veriDegistiginde: veriDegistiginde,
    buAyinVerisi: buAyinVerisi,
    bugununVerisi: bugununVerisi,
    aralikPrimi: aralikPrimi,
    aralikSonPrimliSiparis: aralikSonPrimliSiparis,
    gununIslemOzeti: gununIslemOzeti,
    gunlukIslemSayilari: gunlukIslemSayilari,
    gunIslemleri: gunIslemleri,
    fmt: fmt,
    hazirMi: function(){ return hazir; },
    bildirimVerisiDinlemeyeBasla: bildirimVerisiDinlemeyeBasla,
    bildirimOzetiHesapla: bildirimOzetiHesapla,
    bildirimDegistiginde: bildirimDegistiginde
  };

})();

IsTakipData.baslat();
