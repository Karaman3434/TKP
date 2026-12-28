/*
  km-data.js
  ==========
  Eski uygulamanın GERÇEK mantığı: her gün TEK bir kilometre okuması girilir
  ("fotoğraflanan KM"). Bu değer aynı anda hem O GÜNÜN başlangıcı, hem de
  BİR ÖNCEKİ GÜNÜN bitişidir. Yani iki ayrı "başlangıç/bitiş" alanı YOKTUR —
  art arda gelen günlerin tek okumaları arasındaki fark, önceki günün kat
  ettiği mesafedir.

  gununKmGir() çağrıldığında:
    1) Bugünün kaydına bu KM değeri + saat/güzergah/kategori yazılır.
    2) DÜNÜN kaydı varsa, dünün "bitisKm"si bu değere eşitlenir ve dünün
       mesafesi (bitisKm - km) hesaplanıp dünün kategorisine yazılır.
  Ziyaret Edilen Yerler, gün içinde ayrıca (KM girmeden) eklenip güncellenebilir.
*/

var KmData = (function(){

  var kayitlar = {};
  var dinleyiciler = [];
  var hatirlatmaNotu = "";
  var hatirlatmaDinleyicileri = [];
  var odemeler = {};
  var odemeDinleyicileri = [];
  var carpanlar = {};
  var carpanDinleyicileri = [];
  var hakkilar = {};
  var hakkiDinleyicileri = [];

  var merkezKilit = {};
  // DÖNEMLER (28.12.2026, Abdullah: "listeleri ay ay değil, kapatılan gün baz alınarak oluşturalım"):
  // kmTakipAyarlari/merkezeGonderilen altında iki tür anahtar var:
  //  · "YYYY-MM"    — ay dönemi kapatıldı (eski kayıtlar). Dönem ayın 1'inde başlar; sınır = sonraki ayın 1'i,
  //                   ama ay bitmeden gönderildiyse (zaman o ayın içindeyse) sınır = gönderildiği gün.
  //  · "YYYY-MM-DD" — açık dönem bu gün kapatıldı; bu gün YENİ dönemin ilk günüdür (o günün bitiş km'si ertesi sabah yazılır).
  // Kapanan dönem = [başlangıç, sınır − 1 gün]. Son sınırdan sonrası tek bir AÇIK dönemdir (merkeze gönderilene kadar sürer).
  // İlk kapanan dönemden önceki ve kapanan dönemler arasında kalan günler eskisi gibi aylara bölünür.
  // Dönem adı: dönem ayın 1–15'inde başladıysa o ay, 16'sından sonra başladıysa sonraki ay (28.12.2026 → OCAK 2027).
  var AYLAR_D = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
  function gunStr(d){ return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function gunEkle(g, n){ var p = g.split("-"); return gunStr(new Date(+p[0], p[1] - 1, +p[2] + n)); }
  function sonrakiAyBasi(ay){ var p = ay.split("-"); return gunStr(new Date(+p[0], +p[1], 1)); }
  function ayinSonGunu(ay){ var p = ay.split("-"); return gunStr(new Date(+p[0], +p[1], 0)); }
  function donemAdAyi(bas){ var p = bas.split("-"); return +p[2] <= 15 ? bas.slice(0, 7) : sonrakiAyBasi(bas.slice(0, 7)).slice(0, 7); }
  function donemler(){
    var bugun = gunStr(new Date());
    var kayitGunleri = Object.keys(kayitlar).filter(function(k){ return /^\d{4}-\d{2}-\d{2}$/.test(k); }).sort();
    var sinirlar = [];
    Object.keys(merkezKilit || {}).forEach(function(k){
      var v = merkezKilit[k]; if(!v) return;
      if(/^\d{4}-\d{2}$/.test(k)){
        var ab = k + "-01", sab = sonrakiAyBasi(k), zg = v.zaman ? gunStr(new Date(v.zaman)) : sab;
        sinirlar.push({sinir: (zg > ab && zg < sab) ? zg : sab, bas: ab, anahtar: k, kilit: v});
      } else if(/^\d{4}-\d{2}-\d{2}$/.test(k)) sinirlar.push({sinir: k, bas: null, anahtar: k, kilit: v});
    });
    sinirlar.sort(function(a, b){ return a.sinir < b.sinir ? -1 : a.sinir > b.sinir ? 1 : 0; });
    var liste = [];
    function ayDonemleri(bas, son){ // [bas, son] aralığını aylara böler (son null = sınırsız değil, çağıran verir)
      var g = bas;
      while(g <= son){
        var ay = g.slice(0, 7), as = ayinSonGunu(ay), s2 = as < son ? as : son;
        liste.push({bas: g, son: s2, adAy: ay, kilit: null, kapatAnahtar: ay, tur: "ay"});
        g = gunEkle(s2, 1);
      }
    }
    var onceki = null;
    sinirlar.forEach(function(sn){
      var bas = sn.bas || onceki || (gunEkle(sn.sinir, -1).slice(0, 7) + "-01");
      if(onceki && bas < onceki) bas = onceki;
      if(bas >= sn.sinir) return; // boş dönem
      if(onceki && bas > onceki) ayDonemleri(onceki, gunEkle(bas, -1));
      if(!onceki && kayitGunleri.length && kayitGunleri[0] < bas) ayDonemleri(kayitGunleri[0].slice(0, 7) + "-01", gunEkle(bas, -1));
      liste.push({bas: bas, son: gunEkle(sn.sinir, -1), adAy: donemAdAyi(bas), kilit: sn.kilit, kapatAnahtar: null, tur: "kapali"});
      onceki = sn.sinir;
    });
    if(onceki){
      var sonKayit = kayitGunleri.length ? kayitGunleri[kayitGunleri.length - 1] : onceki;
      var adAy = donemAdAyi(onceki), plan = ayinSonGunu(adAy);
      liste.push({bas: onceki, son: null, planSon: sonKayit > plan ? sonKayit : plan, adAy: adAy, kilit: null, kapatAnahtar: "bugun", tur: "acik"});
    } else {
      // Hiç kapanan dönem yok: eskisi gibi aylar (bu ay dahil).
      var ilk = kayitGunleri.length ? kayitGunleri[0].slice(0, 7) + "-01" : bugun.slice(0, 7) + "-01";
      var sonA = kayitGunleri.length && kayitGunleri[kayitGunleri.length - 1] > bugun ? kayitGunleri[kayitGunleri.length - 1] : bugun;
      ayDonemleri(ilk, ayinSonGunu(sonA.slice(0, 7)));
    }
    // Kayıt bulunmayan eski ay dönemlerini listeden çıkar (açık/kapalı dönemler ve bugünün dönemi hep kalır).
    return liste.filter(function(d){
      if(d.tur !== "ay") return true;
      if(d.bas <= bugun && bugun <= d.son) return true;
      return kayitGunleri.some(function(k){ return k >= d.bas && k <= d.son; });
    }).map(function(d){
      d.id = d.bas;
      d.ad = AYLAR_D[+d.adAy.slice(5, 7) - 1] + " " + d.adAy.slice(0, 4);
      d.gosterSon = d.son || d.planSon;
      return d;
    }).reverse(); // yeni dönem en üstte
  }
  function donemBul(id){ var l = donemler(); for(var i = 0; i < l.length; i++) if(l[i].id === id) return l[i]; return null; }
  function gununDonemi(gun){
    var l = donemler();
    for(var i = 0; i < l.length; i++){ var d = l[i]; if(gun >= d.bas && (d.son === null || gun <= d.son)) return d; }
    return null;
  }
  function donemKayitlari(d){
    if(!d) return [];
    return Object.keys(kayitlar).filter(function(k){ return k >= d.bas && (d.son === null || k <= d.son) && /^\d{4}-\d{2}-\d{2}$/.test(k); })
      .sort().map(function(k){ return Object.assign({anahtar: k}, kayitlar[k]); });
  }
  // ayKilidi(gün "YYYY-MM-DD"): gün kapanmış (merkeze gönderilmiş) bir döneme aitse o dönemin kilit kaydı.
  function ayKilidi(anahtar){
    if(!anahtar) return null;
    anahtar = String(anahtar);
    if(anahtar.length === 7) return merkezKilit[anahtar] || null;
    var d = gununDonemi(anahtar);
    return (d && d.kilit) || null;
  }
  function kilitHatasi(anahtar){ return ayKilidi(anahtar) ? new Error("Bu gün merkeze gönderilmiş döneme ait, liste kilitli — kayıt değiştirilemez.") : null; }
  // Dönemi kapat (merkeze gönderildi): açık dönemde anahtar = bugün (yeni dönemin ilk günü), ay döneminde "YYYY-MM".
  function donemKapat(id, geriBildir){
    try{
      var d = donemBul(id);
      if(!d || d.kilit){ geriBildir(false, new Error("Dönem bulunamadı ya da zaten gönderildi.")); return; }
      var anahtar = d.kapatAnahtar === "bugun" ? gunStr(new Date()) : d.kapatAnahtar;
      if(d.kapatAnahtar === "bugun" && anahtar <= d.bas){ geriBildir(false, new Error("Dönem bugün başladı; kapatılacak gün yok.")); return; }
      var deger = {zaman: Date.now()};
      firebase.database().ref("kmTakipAyarlari/merkezeGonderilen/" + anahtar).set(deger).then(function(){
        merkezKilit[anahtar] = deger; geriBildir(true, deger);
      }).catch(function(e){ geriBildir(false, e); });
    }catch(e){ geriBildir(false, e); }
  }

  function baslat(){
    try{
      if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }
      var db = firebase.database();
      // MERKEZE GÖNDERİLEN AYLAR (28.12.2026): kilitli ayın kayıtları hiçbir sayfadan değiştirilemez (bkz. kilitHatasi).
      db.ref("kmTakipAyarlari/merkezeGonderilen").on("value", function(snap){ merkezKilit = snap.val() || {}; dinleyiciler.forEach(function(fn){ fn(); }); }, function(){});
      db.ref("kmTakip").on("value", function(snap){
        kayitlar = snap.val() || {};
        dinleyiciler.forEach(function(fn){ fn(); });
        ozelGunKuraliUygula();
      }, function(err){
        console.error("KM okuma hatası:", err);
      });
      // YILLIK KM ÖDEME (03.10.2026, Abdullah'ın isteğiyle) — her ayki
      // ÖZEL km karşılığı şirketten alınan geri ödemenin takibi. Günlük
      // km kayıtlarından (kmTakip) TAMAMEN AYRI bir node: "Toplam Özel KM"
      // sütunu kmTakip'ten CANLI hesaplanır, burada sadece elle girilen
      // Ödeme Tarihi/Platformu/Tutarı saklanır — bkz. yillik-km-odeme.html.
      db.ref("kmOdemeleri").on("value", function(snap){
        odemeler = snap.val() || {};
        odemeDinleyicileri.forEach(function(fn){ fn(); });
      }, function(err){
        console.error("KM ödeme okuma hatası:", err);
      });
      // Yıl bazlı KM ÇARPANI (03.10.2026) — "Toplam Özel KM × Çarpan =
      // Tutar" hesabında kullanılan, Abdullah'ın elle girdiği TL/km değeri.
      // Yıl değişince çarpan da değişebileceği için yıla göre saklanır.
      db.ref("kmCarpanlari").on("value", function(snap){
        carpanlar = snap.val() || {};
        carpanDinleyicileri.forEach(function(fn){ fn(); });
      }, function(err){
        console.error("KM çarpanı okuma hatası:", err);
      });
      // Yıl bazlı ŞİRKET KM HAKKI (03.10.2026, "firmam yılda 3.000 km hak
      // tanıyor, üstü benden ödeme olarak kesiliyor" isteğiyle) — Abdullah'ın
      // elle girdiği, o yıl için ücretsiz (hak kapsamı) özel km miktarı.
      // "Ücretlendirilecek KM" = Toplam Özel KM − bu hak (negatifse 0).
      db.ref("kmSirketHakki").on("value", function(snap){
        hakkilar = snap.val() || {};
        hakkiDinleyicileri.forEach(function(fn){ fn(); });
      }, function(err){
        console.error("KM şirket hakkı okuma hatası:", err);
      });
      // HATIRLATMA NOTU (24.09.2026) — Araç KM sayfasında, "Bu Ayın
      // Kayıtları" butonunun üstünde duran, Abdullah'ın elle yazdığı tek
      // serbest metin notu (örn. "16-23 Eylül arası km bilgilerini
      // merkeze gönderdim"). Tarihe göre değil, TEK bir alanda tutulur —
      // her kaydettiğinde üzerine yazılır.
      db.ref("kmHatirlatmaNotu").on("value", function(snap){
        hatirlatmaNotu = snap.val() || "";
        hatirlatmaDinleyicileri.forEach(function(fn){ fn(); });
      }, function(err){
        console.error("KM hatırlatma notu okuma hatası:", err);
      });
    }catch(e){
      console.error("Firebase başlatma hatası:", e);
    }
  }

  function degistiginde(fn){ dinleyiciler.push(fn); }

  function hatirlatmaNotunuOku(){ return hatirlatmaNotu; }
  function hatirlatmaNotuDegistiginde(fn){ hatirlatmaDinleyicileri.push(fn); }
  function hatirlatmaNotunuKaydet(metin, geriBildir){
    try{
      firebase.database().ref("kmHatirlatmaNotu").set((metin||"").trim()).then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }


  function tarihAnahtari(d){
    return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);
  }

  function bugunAnahtari(){ return tarihAnahtari(new Date()); }

  function dunAnahtari(){
    var d = new Date();
    d.setDate(d.getDate()-1);
    return tarihAnahtari(d);
  }

  function kaydiOku(anahtar){ return kayitlar[anahtar] || null; }

  // ============================================================
  // ÖZEL GÜN KURALI (08.11.2026 sarı satır; 27.12.2026 Abdullah: "hafta sonu, tatil, yıllık izin, özel izin, rapor gibi
  // etiketlerin olduğu km kullanımları ÖZEL sütuna yazılacak"; "toplantı iş olacak, alt zemin sarı olmasın").
  //   Özel gün = Cumartesi/Pazar YA DA Güzergah/Ziyaret'te HAFTA SONU, TATİL (resmi tatil), BAYRAM, RAPOR, İZİN
  //   (yıllık / özel izin), YILLIK yazar. TOPLANTI yazan gün her zaman İŞ günüdür (hafta sonu olsa da; sarı değil).
  //   Özel günün satırı sarı (ekran, Excel, PNG) ve o günün KM'si ÖZEL sütuna yazılır.
  // Tek kaynak: km-kayitlar-render.js (sarı satır + Excel) ve aşağıdaki otomatik düzeltme bunu kullanır.
  // ============================================================
  var OZEL_GUN_KELIMELER = ["HAFTA SONU","HAFTASONU","TATIL","BAYRAM","RAPOR","IZIN","YILLIK"];
  function sadelestir(m){
    return String(m||"").toLocaleUpperCase("tr-TR").replace(/İ/g,"I").replace(/Ş/g,"S").replace(/Ğ/g,"G")
      .replace(/Ü/g,"U").replace(/Ö/g,"O").replace(/Ç/g,"C");
  }
  function ozelGunMu(anahtar, k){
    k = k || kayitlar[anahtar] || {};
    var metin = sadelestir((k.guzergah||"") + " " + (k.ziyaretYerleri||""));
    if(metin.indexOf("TOPLANTI") !== -1) return false;
    var p = String(anahtar||"").split("-");
    if(p.length === 3){
      var g = new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10)).getDay();
      if(g === 0 || g === 6) return true;
    }
    return OZEL_GUN_KELIMELER.some(function(w){ return metin.indexOf(w) !== -1; });
  }
  // Günün KM'sinin yazılacağı sütun: özel günde her zaman "ozel", diğer günlerde girişte seçilen (İş/Özel).
  function etkinKategori(anahtar, k){
    k = k || kayitlar[anahtar] || {};
    return ozelGunMu(anahtar, k) ? "ozel" : (k.kmKategori === "ozel" && !k.otoOzel ? "ozel" : "is");
  }
  // Kayıtlar her yüklendiğinde (ve tabloda güzergah/ziyaret düzeltilince) kurala uymayan günleri düzeltir:
  // özel günde İŞ'e yazılmış KM → ÖZEL (otoOzel işaretiyle); özel gün etiketi silinirse otomatik taşınan KM İŞ'e geri döner.
  // Elle Özel seçilmiş normal günlere dokunulmaz. Yetkisi olmayan hesapta yazma reddedilir, sessiz geçer.
  var kuralBekliyor = false;
  function ozelGunKuraliUygula(){
    if(kuralBekliyor) return;
    try{
      var g = {};
      Object.keys(kayitlar).forEach(function(a){
        var k = kayitlar[a]; if(!k || typeof k !== "object") return;
        var yol = "kmTakip/" + a + "/";
        var isK = (typeof k.isKm === "number") ? k.isKm : null, ozK = (typeof k.ozelKm === "number") ? k.ozelKm : null;
        if(ozelGunMu(a, k)){
          if(k.kmKategori !== "ozel"){ g[yol + "kmKategori"] = "ozel"; g[yol + "otoOzel"] = true; }
          if(isK !== null){ g[yol + "ozelKm"] = (ozK || 0) + isK; g[yol + "isKm"] = null; if(!k.otoOzel) g[yol + "otoOzel"] = true; }
        } else if(k.otoOzel){
          g[yol + "kmKategori"] = "is"; g[yol + "otoOzel"] = null;
          if(ozK !== null){ g[yol + "isKm"] = (isK || 0) + ozK; g[yol + "ozelKm"] = null; }
        }
      });
      if(!Object.keys(g).length) return;
      kuralBekliyor = true;
      firebase.database().ref().update(g).then(function(){ kuralBekliyor = false; }).catch(function(e){
        console.warn("Özel gün kuralı yazılamadı:", e && e.message); // kuralBekliyor açık kalır: bu oturumda tekrar denenmez
      });
    }catch(e){ kuralBekliyor = false; }
  }

  // Bugünden ÖNCEKİ en son GERÇEK kilometre kaydını bulur — tam olarak
  // "dün" (1 gün önce) değil, aradaki boş günler (araç hiç çıkmamış hafta
  // sonu/tatil/izin günleri) kaç tane olursa olsun, kronolojik olarak en
  // son girilmiş kaydı esas alır. `haricAnahtar` verilirse o gün hariç
  // tutulur (bugünün kendisini "önceki kayıt" saymamak için).
  function sonKayitliGunAnahtari(haricAnahtar){
    var enSon = null;
    Object.keys(kayitlar).forEach(function(k){
      if(k === haricAnahtar) return;
      if(!kayitlar[k] || kayitlar[k].km===undefined || kayitlar[k].km===null || kayitlar[k].km==="") return;
      if(!enSon || k > enSon) enSon = k;
    });
    return enSon;
  }

  function farkHesapla(bitis, baslangic){
    if(bitis===undefined||bitis===null||bitis===""||baslangic===undefined||baslangic===null||baslangic==="") return null;
    var b = parseFloat(bitis), a = parseFloat(baslangic);
    if(isNaN(b)||isNaN(a)) return null;
    var f = b-a;
    return f<0 ? 0 : f;
  }

  // Bir önceki tarihte yapılan kilometre: [en son kayıtlı günün KM'si] →
  // [BUGÜN GİRİLEN — henüz kaydedilmemiş olsa bile] KM'si = mesafe.
  // "Bugünün başlangıç KM'si = önceki tarihin bitiş KM'si" mantığıyla,
  // bugün yazdığın değerden en son kayıtlı tarihin KM'sini çıkararak, O
  // ÖNCEKİ TARİHTE yapılan mesafeyi CANLI (kaydetmeden önce) gösterir.
  function oncekiTarihinMesafesi(bugunkuGirilenDeger){
    var bugun = bugunAnahtari();
    var oncekiKayitliGun = sonKayitliGunAnahtari(bugun);
    if(!oncekiKayitliGun) return null;
    var oncekiKayit = kayitlar[oncekiKayitliGun];
    var oncekiKm = oncekiKayit.km;
    var mesafe = farkHesapla(bugunkuGirilenDeger, oncekiKm);
    return {tarihAnahtari: oncekiKayitliGun, oncekiKm: oncekiKm, bugunkuDeger: bugunkuGirilenDeger, mesafe: mesafe};
  }

  function gununKmGir(bugunkuKm, kategori, saat, guzergah, geriBildir){
    try{
      var db = firebase.database();
      var bugun = bugunAnahtari();
      var kh = kilitHatasi(bugun); if(kh){ geriBildir(false, kh); return; }

      var bugunKaydi = Object.assign({}, kayitlar[bugun]||{}, {
        km: bugunkuKm,
        kmKategori: kategori,
        saat: saat || "",
        guzergah: guzergah || ""
      });

      var guncellemeler = {};
      guncellemeler["kmTakip/" + bugun] = bugunKaydi;

      // "Dün" (tam 1 gün önce) yerine, kronolojik olarak en son kilometre
      // girilmiş günü buluyoruz — araç günlerdir çıkmamış olsa bile
      // (hafta sonu, tatil, izin) doğru önceki kayda bağlanır.
      var oncekiKayitliGun = sonKayitliGunAnahtari(bugun);
      var oncekiKayit = oncekiKayitliGun ? kayitlar[oncekiKayitliGun] : null;
      // Önceki kayıt merkeze gönderilmiş (kilitli) bir aydaysa ona dokunulmaz — gönderilen liste olduğu gibi kalır.
      if(oncekiKayitliGun && ayKilidi(oncekiKayitliGun)) oncekiKayit = null;
      if(oncekiKayit && oncekiKayit.km!==undefined && oncekiKayit.km!==null && oncekiKayit.km!==""){
        var fark = farkHesapla(bugunkuKm, oncekiKayit.km);
        var oncekiKategori = etkinKategori(oncekiKayitliGun, oncekiKayit);   // 27.12.2026: özel gün → ÖZEL
        var yeniOncekiKayit = Object.assign({}, oncekiKayit, {
          bitisKm: bugunkuKm,
          isKm: oncekiKategori==="is" ? fark : null,
          ozelKm: oncekiKategori==="ozel" ? fark : null
        });
        guncellemeler["kmTakip/" + oncekiKayitliGun] = yeniOncekiKayit;
      }

      db.ref().update(guncellemeler).then(function(){
        geriBildir(true);
      }).catch(function(err){
        console.error("KM kaydetme hatası:", err);
        geriBildir(false, err);
      });
    }catch(e){ geriBildir(false, e); }
  }

  function ziyaretYerleriniKaydet(anahtar, ziyaretYerleri, geriBildir){
    try{
      var kh = kilitHatasi(anahtar); if(kh){ geriBildir(false, kh); return; }
      var mevcut = kayitlar[anahtar];
      if(!mevcut){ geriBildir(false, "Önce günün kilometresini girin."); return; }
      var db = firebase.database();
      db.ref("kmTakip/" + anahtar + "/ziyaretYerleri").set(ziyaretYerleri || "").then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  // Tablodaki bir hücreye dokunup manuel düzeltme yapmak için genel alan
  // güncelleyici (Tarih, Saat, Başl., Bitiş, Güzergah, Ziyaret, İş, Özel).
  // BİLİNÇLİ OLARAK hiçbir otomatik yeniden hesaplama YAPMAZ — kullanıcı
  // hangi hücreyi ne yazarsa o kalır, başka hiçbir hücreyi tetiklemez.
  // (Otomatik İş/Özel hesaplaması SADECE "Günü Kaydet" ile günlük giriş
  // yapılırken olur — bkz. gununKmGir.)
  var ALAN_HARITA = {
    saat: "saat", baslangic: "km", bitis: "bitisKm",
    guzergah: "guzergah", ziyaret: "ziyaretYerleri", isKm: "isKm", ozelKm: "ozelKm"
  };
  function hucreGuncelle(anahtar, alanAdi, deger, geriBildir){
    try{
      var kh = kilitHatasi(anahtar); if(kh){ geriBildir(false, kh); return; }
      var firebaseAlan = ALAN_HARITA[alanAdi];
      if(!firebaseAlan){ geriBildir(false, "Bilinmeyen alan"); return; }
      var sayisalMi = (firebaseAlan==="km" || firebaseAlan==="bitisKm" || firebaseAlan==="isKm" || firebaseAlan==="ozelKm");
      var yaziliDeger = sayisalMi ? (parseFloat(deger)||0) : (deger||"");
      firebase.database().ref("kmTakip/" + anahtar + "/" + firebaseAlan).set(yaziliDeger).then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  // ZİNCİRLEME KM DÜZELTME (28.12.2026, Abdullah: "Excel sayfası üzerinden km'yi değiştirdiğimde diğer hücreler de
  // otomatik değişmeli"): kural günlük girişle aynı — bir günün BİTİŞ km'si = bir sonraki kayıtlı günün BAŞLANGIÇ km'si,
  // günün kullanımı = bitiş − başlangıç (iş günü → İŞ KM, özel gün / Özel seçilmiş gün → ÖZEL KM).
  //  · BİTİŞ değişince: o günün İş/Özel km'si + sonraki günün başlangıcı ve onun İş/Özel km'si yeniden hesaplanır.
  //  · BAŞLANGIÇ değişince: o günün İş/Özel km'si + önceki günün bitişi ve onun İş/Özel km'si yeniden hesaplanır.
  // Komşu gün merkeze gönderilmiş (kilitli) bir aydaysa ona dokunulmaz.
  // kmZincirPlani: YAZMADAN önce ne değişeceğini hesaplar — KM Kayıtlar'daki düzenleme penceresi bu planı gösterir,
  // Kaydet'e basılınca AYNI plan yazılır (önizleme = kayıt). Dönüş: {hata, gunler:[{anahtar, eski:{km,bitisKm,isKm,ozelKm},
  // yeni:{…}, kilitli}], guncellemeler:{yol: değer}, uyari}.
  function kmZincirPlani(anahtar, alanAdi, deger){
    var kh = kilitHatasi(anahtar); if(kh) return {hata: kh.message};
    if(!kayitlar[anahtar]) return {hata: "Kayıt bulunamadı."};
    var v = (deger === "" || deger == null || isNaN(parseFloat(deger))) ? null : parseFloat(deger);
    var sirali = Object.keys(kayitlar).filter(function(k){ var r = kayitlar[k]; return r && r.km !== undefined && r.km !== null && r.km !== ""; }).sort();
    var g = {}, kopya = {}, sira = [], kilitliKomsu = null;
    function sayi(x){ return (x === undefined || x === null || x === "") ? null : x; }
    function al(a){ if(!kopya[a]){ kopya[a] = Object.assign({}, kayitlar[a] || {}); sira.push(a); } return kopya[a]; }
    function kullanimYaz(a){
      var r = al(a), f = farkHesapla(r.bitisKm, r.km), kat = etkinKategori(a, r);
      r.isKm = kat === "is" ? f : null; r.ozelKm = kat === "ozel" ? f : null;
      g["kmTakip/" + a + "/isKm"] = r.isKm; g["kmTakip/" + a + "/ozelKm"] = r.ozelKm;
    }
    if(alanAdi === "bitis"){
      var sonraki = sirali.filter(function(k){ return k > anahtar; })[0];
      var r0 = al(anahtar); r0.bitisKm = v; g["kmTakip/" + anahtar + "/bitisKm"] = v; kullanimYaz(anahtar);
      if(sonraki && v !== null){ if(ayKilidi(sonraki)) kilitliKomsu = sonraki; else { al(sonraki).km = v; g["kmTakip/" + sonraki + "/km"] = v; kullanimYaz(sonraki); } }
    } else if(alanAdi === "baslangic"){
      if(v === null) return {hata: "Başlangıç km boş bırakılamaz."};
      var onceki = sirali.filter(function(k){ return k < anahtar; }).pop();
      if(onceki){ if(ayKilidi(onceki)) kilitliKomsu = onceki; else { al(onceki).bitisKm = v; g["kmTakip/" + onceki + "/bitisKm"] = v; kullanimYaz(onceki); } }
      var r1 = al(anahtar); r1.km = v; g["kmTakip/" + anahtar + "/km"] = v; kullanimYaz(anahtar);
    } else return {hata: "Bilinmeyen alan"};
    var uyari = null;
    var gunler = sira.sort().map(function(a){
      var e = kayitlar[a] || {}, y = kopya[a];
      var eb = sayi(y.bitisKm), ek = sayi(y.km);
      if(eb !== null && ek !== null && parseFloat(eb) < parseFloat(ek)) uyari = a;
      return {anahtar: a, eski: {km: sayi(e.km), bitisKm: sayi(e.bitisKm), isKm: sayi(e.isKm), ozelKm: sayi(e.ozelKm)},
              yeni: {km: ek, bitisKm: eb, isKm: sayi(y.isKm), ozelKm: sayi(y.ozelKm)}};
    });
    return {gunler: gunler, guncellemeler: g, uyari: uyari, kilitliKomsu: kilitliKomsu};
  }
  function kmZincirGuncelle(anahtar, alanAdi, deger, geriBildir){
    try{
      var plan = kmZincirPlani(anahtar, alanAdi, deger);
      if(plan.hata){ geriBildir(false, new Error(plan.hata)); return; }
      firebase.database().ref().update(plan.guncellemeler).then(function(){ geriBildir(true); }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  // Tablodaki Tarih hücresini elle değiştirmek için: kayıt Firebase'de
  // tarihe göre (YYYY-MM-DD) anahtarlanıyor, yani "tarihi değiştirmek"
  // aslında kaydı eski anahtardan yeni anahtara TAŞIMAK demek. Hedef
  // tarihte zaten bir kayıt varsa üzerine yazılmaz, hata döner.
  function tarihiDegistir(eskiAnahtar, yeniTarihGosterim, geriBildir){
    try{
      var parca = (yeniTarihGosterim||"").trim().split(".");
      if(parca.length !== 3){ geriBildir(false, "Tarih GG.AA.YYYY formatında olmalı (örn. 10.09.2026)."); return; }
      var gun = parseInt(parca[0],10), ay = parseInt(parca[1],10), yil = parseInt(parca[2],10);
      if(!gun || !ay || !yil || yil < 2000 || yil > 2100){ geriBildir(false, "Geçersiz tarih."); return; }
      var d = new Date(yil, ay-1, gun);
      if(d.getFullYear()!==yil || d.getMonth()!==ay-1 || d.getDate()!==gun){ geriBildir(false, "Geçersiz tarih."); return; }
      var yeniAnahtar = tarihAnahtari(d);
      if(yeniAnahtar === eskiAnahtar){ geriBildir(true); return; }
      var kh = kilitHatasi(eskiAnahtar) || kilitHatasi(yeniAnahtar); if(kh){ geriBildir(false, kh); return; }
      if(kayitlar[yeniAnahtar]){ geriBildir(false, "Bu tarihte (" + yeniTarihGosterim + ") zaten başka bir kayıt var."); return; }
      var mevcutVeri = kayitlar[eskiAnahtar];
      if(!mevcutVeri){ geriBildir(false, "Taşınacak kayıt bulunamadı."); return; }
      var db = firebase.database();
      db.ref("kmTakip/" + yeniAnahtar).set(mevcutVeri).then(function(){
        return db.ref("kmTakip/" + eskiAnahtar).remove();
      }).then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  function buAyinKayitlari(){
    var now = new Date();
    var yilAy = now.getFullYear()+"-"+("0"+(now.getMonth()+1)).slice(-2);
    return Object.keys(kayitlar)
      .filter(function(k){ return k.indexOf(yilAy)===0; })
      .sort() // 08.11.2026: ESKİ tarih en üstte, yeni tarih en altta (elle tutulan KM defteri gibi)
      .map(function(k){ return Object.assign({anahtar:k}, kayitlar[k]); });
  }

  // Belirli bir "YYYY-MM" ayının kayıtlarını döndürür — Ağustos ayının
  // takvim değişse bile ARŞİVDEN kaybolmaması, istendiğinde geriye dönüp
  // görüntülenebilmesi/Excel'e aktarılabilmesi için.
  function ayinKayitlari(yilAy){
    return Object.keys(kayitlar)
      .filter(function(k){ return k.indexOf(yilAy)===0; })
      .sort() // 08.11.2026: ESKİ tarih en üstte, yeni tarih en altta (elle tutulan KM defteri gibi)
      .map(function(k){ return Object.assign({anahtar:k}, kayitlar[k]); });
  }

  // Belirli bir yılın (ör. "2026") TÜM aylarındaki kayıtlarını döndürür —
  // KM Kayıtları sayfasındaki "YILLIK TOPLAM" panosu için (24.09.2026).
  function yilinKayitlari(yil){
    return Object.keys(kayitlar)
      .filter(function(k){ return k.indexOf(yil+"-")===0; })
      .map(function(k){ return Object.assign({anahtar:k}, kayitlar[k]); });
  }

  // Kayıt bulunan TÜM ayları ("YYYY-MM") en yeniden en eskiye sıralı
  // döndürür — ay seçici menüsünü doldurmak için. Bu ayda hiç kayıt
  // olmasa bile mevcut ay listeye eklenir (seçenek olarak görünsün diye).
  function kayitliAylar(){
    var aySeti = {};
    Object.keys(kayitlar).forEach(function(k){ aySeti[k.slice(0,7)] = true; });
    var simdi = new Date();
    aySeti[simdi.getFullYear()+"-"+("0"+(simdi.getMonth()+1)).slice(-2)] = true;
    return Object.keys(aySeti).sort().reverse();
  }

  // YIL GEÇİŞİ (06.12.2026): verilerde geçen tüm yıllar (sayı) — KM kayıtları,
  // ödemeler, çarpan ve şirket hakkı. Yıllık KM Ödeme yıl seçicisi bunları
  // bugünün yılıyla birleştirir (yil-secici.js); yeni yıl kendiliğinden eklenir.
  function kayitliYillar(){
    var set = {};
    function ekle(anahtar){ var y = parseInt(String(anahtar).slice(0,4), 10); if(y) set[y] = true; }
    Object.keys(kayitlar).forEach(ekle);
    Object.keys(odemeler).forEach(ekle);
    Object.keys(carpanlar).forEach(ekle);
    Object.keys(hakkilar).forEach(ekle);
    return Object.keys(set).map(Number);
  }
  // Verilen yıldan ÖNCEKİ en yakın yılın kayıtlı değeri (yoksa ""): yeni yılın
  // çarpanı / hakkı boşsa önceki yıldan devralmak için.
  function oncekiYilDegeri(tablo, yil){
    var yillar = Object.keys(tablo).map(Number).filter(function(y){
      return y < yil && tablo[y] != null && tablo[y] !== "";
    }).sort(function(a, b){ return b - a; });
    return yillar.length ? {yil: yillar[0], deger: tablo[yillar[0]]} : null;
  }
  function oncekiCarpan(yil){ return oncekiYilDegeri(carpanlar, parseInt(yil, 10)); }
  function oncekiHakki(yil){ return oncekiYilDegeri(hakkilar, parseInt(yil, 10)); }

  function ayAdiUret(yilAy){
    var AYLAR2 = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
    var parca = yilAy.split("-");
    return AYLAR2[parseInt(parca[1],10)-1] + " " + parca[0];
  }

  function ayarlarOku(geriBildir){
    try{
      var db = firebase.database();
      db.ref("kmTakipAyarlari").once("value").then(function(snap){
        geriBildir(snap.val() || {adSoyad:"", plaka:""});
      }).catch(function(){ geriBildir({adSoyad:"", plaka:""}); });
    }catch(e){ geriBildir({adSoyad:"", plaka:""}); }
  }

  function ayarlarKaydet(adSoyad, plaka, geriBildir){
    try{
      var db = firebase.database();
      // update: İMZA (kmTakipAyarlari/imza) silinmesin.
      var s = db.ref("kmTakipAyarlari").update({adSoyad:adSoyad, plaka:plaka});
      if(s && s.then) s.then(function(){ if(geriBildir) geriBildir(true); }).catch(function(e){ if(geriBildir) geriBildir(false, e); });
      else if(geriBildir) geriBildir(true);
    }catch(e){ console.error("KM ayarları kaydedilemedi:", e); if(geriBildir) geriBildir(false, e); }
  }

  // İMZA (27.12.2026, Abdullah: "Belgeleri İstanbul merkeze göndermem gerekiyor, ıslak imzalı olmalı"):
  // kullanıcının yüklediği imza, arka planı şeffaf PNG (data URL) olarak kmTakipAyarlari/imza'da.
  // Depo herkese açık olduğu için imza dosyası ASLA depoya konmaz — yalnız veritabanında durur. null → siler.
  // ayar: {imzaAci (derece), imzaBoyut (%)} — imza silinince ikisi de silinir.
  // MERKEZE GÖNDERİLDİ (28.12.2026): kmTakipAyarlari/merkezeGonderilen/{YYYY-MM} = {zaman}. O ayın listesi kilitlenir.
  function merkezeGonderildiKaydet(yilAy, geriBildir){
    try{
      var deger = {zaman: Date.now()};
      var s = firebase.database().ref("kmTakipAyarlari/merkezeGonderilen/" + yilAy).set(deger);
      if(s && s.then) s.then(function(){ if(geriBildir) geriBildir(true, deger); }).catch(function(e){ if(geriBildir) geriBildir(false, e); });
      else if(geriBildir) geriBildir(true, deger);
    }catch(e){ if(geriBildir) geriBildir(false, e); }
  }

  function imzaKaydet(dataUrl, ayar, geriBildir){
    try{
      ayar = ayar || {};
      var s = firebase.database().ref("kmTakipAyarlari").update({imza: dataUrl || null,
        imzaAci: dataUrl && isFinite(ayar.imzaAci) ? Math.round(ayar.imzaAci) : null,
        imzaBoyut: dataUrl && isFinite(ayar.imzaBoyut) ? Math.round(ayar.imzaBoyut) : null,
        imzaX: dataUrl && isFinite(ayar.imzaX) ? Math.round(ayar.imzaX) : null,
        imzaY: dataUrl && isFinite(ayar.imzaY) ? Math.round(ayar.imzaY) : null});
      if(s && s.then) s.then(function(){ if(geriBildir) geriBildir(true); }).catch(function(e){ if(geriBildir) geriBildir(false, e); });
      else if(geriBildir) geriBildir(true);
    }catch(e){ if(geriBildir) geriBildir(false, e); }
  }

  // Eski uygulamanın kmAyBasiKontrolEt() ile AYNI mantık: sistemde HİÇ KM
  // kaydı yoksa (ilk kullanım), günlük hesaplamanın çalışabilmesi için bir
  // başlangıç değeri gerekir — sessizce atlamak yerine kullanıcıdan iste.
  function baslangicGerekliMi(){
    var herhangiKayitVarMi = Object.keys(kayitlar).some(function(k){
      return kayitlar[k] && kayitlar[k].km!==undefined && kayitlar[k].km!==null && kayitlar[k].km!=="";
    });
    return !herhangiKayitVarMi;
  }

  function baslangicKaydet(deger, geriBildir){
    try{
      var dun = dunAnahtari();
      var kh = kilitHatasi(dun); if(kh){ geriBildir(false, kh); return; }
      var yeniKayit = Object.assign({}, kayitlar[dun]||{}, {km: deger, saat: (kayitlar[dun]&&kayitlar[dun].saat)||"23:59", sentetikBaslangic: true});
      firebase.database().ref("kmTakip/" + dun).set(yeniKayit).then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  // ---------- YILLIK KM ÖDEME (03.10.2026) ----------
  function odemeDegistiginde(fn){ odemeDinleyicileri.push(fn); }

  function odemeOku(yilAy){ return odemeler[yilAy] || {}; }

  var ODEME_ALAN_HARITA = { odemeTarihi: "odemeTarihi", odemePlatformu: "odemePlatformu", odeme: "odeme", durum: "durum", ozelKm: "ozelKm", tutar: "tutar" };
  // 03.10.2026 güncellemesi: "ozelKm" ve "tutar" OTOMATİK hesaplanan
  // değerlerin elle DÜZELTİLEBİLMESİ/SİLİNEBİLMESİ için eklendi. Bu ikisi
  // (ve "odeme") sayısaldır — hücre BOŞ bırakılırsa alan Firebase'den
  // tamamen SİLİNİR (null), böylece yillik-km-odeme-render.js otomatik
  // hesaba geri döner. 0 girilmesi ile BOŞ bırakılması farklı şeylerdir:
  // 0 = "gerçekten sıfır", boş = "otomatik hesaba güven".
  var ODEME_SAYISAL_ALANLAR = { odeme: true, ozelKm: true, tutar: true };
  function odemeGuncelle(yilAy, alanAdi, deger, geriBildir){
    try{
      var firebaseAlan = ODEME_ALAN_HARITA[alanAdi];
      if(!firebaseAlan){ geriBildir(false, "Bilinmeyen alan"); return; }
      var yaziliDeger;
      if(ODEME_SAYISAL_ALANLAR[firebaseAlan]){
        if(deger==="" || deger===null || deger===undefined){
          yaziliDeger = null; // alanı tamamen sil — otomatik hesaba dön
        }else{
          var sayi = parseFloat(deger);
          if(isNaN(sayi)){ geriBildir(false, "Geçersiz sayı"); return; }
          yaziliDeger = sayi;
        }
      }else{
        yaziliDeger = deger || "";
      }
      firebase.database().ref("kmOdemeleri/" + yilAy + "/" + firebaseAlan).set(yaziliDeger).then(function(){
        geriBildir(true);
      }).catch(function(err){ geriBildir(false, err); });
    }catch(e){ geriBildir(false, e); }
  }

  // Belirli bir "YYYY-MM" ayının TOPLAM ÖZEL KM'si — kmTakip kayıtlarından
  // canlı hesaplanır (Yıllık KM Ödeme sayfasındaki "Toplam Özel KM" sütunu).
  function ayinOzelKmToplami(yilAy){
    var toplam = 0;
    ayinKayitlari(yilAy).forEach(function(k){ if(k.ozelKm!=null) toplam += k.ozelKm; });
    return toplam;
  }

  function carpanDegistiginde(fn){ carpanDinleyicileri.push(fn); }

  function carpanOku(yil){
    var deger = carpanlar[String(yil)];
    return (deger!=null && deger!=="") ? deger : "";
  }

  function carpanKaydet(yil, deger, geriBildir){
    try{
      var cb = typeof geriBildir === "function" ? geriBildir : function(){};
      var yaziliDeger = parseFloat(deger);
      if(isNaN(yaziliDeger)){ cb(false, "Geçersiz sayı"); return; }
      firebase.database().ref("kmCarpanlari/" + yil).set(yaziliDeger).then(function(){
        cb(true);
      }).catch(function(err){ cb(false, err); });
    }catch(e){ if(typeof geriBildir==="function") geriBildir(false, e); }
  }

  // ---------- ŞİRKET KM HAKKI (03.10.2026) ----------
  // KM Çarpanı ile AYNI desen: yıl bazlı saklanır, SADECE tuşla kaydedilir.
  function hakkiDegistiginde(fn){ hakkiDinleyicileri.push(fn); }

  function hakkiOku(yil){
    var deger = hakkilar[String(yil)];
    return (deger!=null && deger!=="") ? deger : "";
  }

  function hakkiKaydet(yil, deger, geriBildir){
    try{
      var cb = typeof geriBildir === "function" ? geriBildir : function(){};
      var yaziliDeger = parseFloat(deger);
      if(isNaN(yaziliDeger)){ cb(false, "Geçersiz sayı"); return; }
      firebase.database().ref("kmSirketHakki/" + yil).set(yaziliDeger).then(function(){
        cb(true);
      }).catch(function(err){ cb(false, err); });
    }catch(e){ if(typeof geriBildir==="function") geriBildir(false, e); }
  }

  return {
    baslat: baslat,
    degistiginde: degistiginde,
    tarihAnahtari: tarihAnahtari,
    bugunAnahtari: bugunAnahtari,
    dunAnahtari: dunAnahtari,
    sonKayitliGunAnahtari: sonKayitliGunAnahtari,
    kaydiOku: kaydiOku,
    farkHesapla: farkHesapla,
    oncekiTarihinMesafesi: oncekiTarihinMesafesi,
    gununKmGir: gununKmGir,
    ozelGunMu: ozelGunMu,
    ozelGunKuraliUygula: ozelGunKuraliUygula,
    etkinKategori: etkinKategori,
    ziyaretYerleriniKaydet: ziyaretYerleriniKaydet,
    hucreGuncelle: hucreGuncelle,
    kmZincirPlani: kmZincirPlani,
    kmZincirGuncelle: kmZincirGuncelle,
    tarihiDegistir: tarihiDegistir,
    buAyinKayitlari: buAyinKayitlari,
    ayinKayitlari: ayinKayitlari,
    yilinKayitlari: yilinKayitlari,
    kayitliAylar: kayitliAylar,
    kayitliYillar: kayitliYillar,
    oncekiCarpan: oncekiCarpan,
    oncekiHakki: oncekiHakki,
    ayAdiUret: ayAdiUret,
    ayarlarOku: ayarlarOku,
    ayarlarKaydet: ayarlarKaydet,
    imzaKaydet: imzaKaydet,
    merkezeGonderildiKaydet: merkezeGonderildiKaydet,
    ayKilidi: ayKilidi,
    donemler: donemler,
    donemBul: donemBul,
    gununDonemi: gununDonemi,
    donemKayitlari: donemKayitlari,
    donemKapat: donemKapat,
    baslangicGerekliMi: baslangicGerekliMi,
    baslangicKaydet: baslangicKaydet,
    hatirlatmaNotunuOku: hatirlatmaNotunuOku,
    hatirlatmaNotuDegistiginde: hatirlatmaNotuDegistiginde,
    hatirlatmaNotunuKaydet: hatirlatmaNotunuKaydet,
    odemeDegistiginde: odemeDegistiginde,
    odemeOku: odemeOku,
    odemeGuncelle: odemeGuncelle,
    ayinOzelKmToplami: ayinOzelKmToplami,
    carpanDegistiginde: carpanDegistiginde,
    carpanOku: carpanOku,
    carpanKaydet: carpanKaydet,
    hakkiDegistiginde: hakkiDegistiginde,
    hakkiOku: hakkiOku,
    hakkiKaydet: hakkiKaydet
  };

})();

KmData.baslat();
