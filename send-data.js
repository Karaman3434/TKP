/*
  send-data.js — TKP.26.12.26-23:06.1912
  (30.11.2026: cariSnapshotOlustur, İşlem Yap panelinde seçilen işleme özel vade/fatura/kargo'yu snapshot'a yazar)
  (önceki: TKP.26.12.26-23:06.1912)
  ============
  TEK görevi: sepeti + seçili müşteriyi + belge türünü alıp Firebase
  arşivine ESKİ UYGULAMAYLA UYUMLU bir kayıt yazmak. Uyumluluk önemli:
  Ana Sayfa'daki "Bu Ay Satışım" hesaplaması bu kayıtları okuyor
  (bkz. home-data.js -> buAyinVerisi).

  NOT: Eski uygulamadaki "aynı gün + aynı ürün seti ise revize say" ve
  "revizeGecmisi" mantığı bu ilk sürümde YOK — her kayıt yeni bir satır
  olarak eklenir. Bu basitleştirme bilinçli: önce akışın uçtan uca sağlam
  çalıştığından emin olunuyor, revize birleştirme sonraki pakette eklenir.
*/

var SendData = (function(){

  function baslat(){
    try{
      if(!firebase.apps.length){ firebase.initializeApp(ISTAKIP_FIREBASE_CONFIG); }
    }catch(e){ console.error("Firebase başlatma hatası:", e); }
  }

  // Kayda işlenecek yetkili isimleri (08.11.2026): çoklu seçim (adresler.yetkililer) varsa hepsi,
  // yoksa tek seçili yetkili; isim yoksa null (= Belge Önizleme tüm yetkilileri gösterir).
  function yetkiliIsimleri(adresler){
    if(!adresler) return null;
    var liste = (adresler.yetkililer && adresler.yetkililer.length) ? adresler.yetkililer : (adresler.yetkili ? [adresler.yetkili] : []);
    var isimler = liste.map(function(y){ return y && y.isim; }).filter(Boolean);
    return isimler.length ? isimler : null;
  }

  function tarihStr(){
    var aylar = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
    var d = new Date();
    return d.getDate() + " " + aylar[d.getMonth()] + " " + d.getFullYear() + " " + 
      String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0");
  }

  // Belge kodu formatı (v3, 12.10.2026 — Abdullah'ın isteğiyle):
  // {ÖNEK}{SSS}   {GG.AA.YYYY}   {SS:DD} — örn. "FT001   12.10.2026   15:45"
  // (günün İLK belgesi — numune/teklif/proforma/sipariş FARK ETMEKSİZİN
  // GÜNLÜK ORTAK sayaç — ikincisi 002, ...; her gün 001'den başlar, bkz.
  // gunlukSiraNoAl()). Önekler: Numune→NM, Fiyat Teklifi→FT,
  // Proforma Fatura→PF, Sipariş→SP — her zaman 2 harf. Bu önek, belgenin
  // O ANKİ türünü gösterir; bir belge Numune'den Teklif'e, Teklif'ten
  // Sipariş'e İLERLEDİKÇE sıra/tarih/saat kısmı SABİT kalır (bkz.
  // reports-data.js revizeBaslat/ilerletmeyiTamamla), sadece önek
  // güncellenir — böylece aynı iş fırsatı hep aynı "numara" ile takip
  // edilebilir. Kod STORED haliyle zaten görüntülenmeye hazır (gerçek
  // boşluklarla) — ekranlarda ayrıca biçimlendirme gerekmez.
  var KOD_ONEK = {numune:"NM", teklif:"FT", proforma:"PF", siparis:"SP"};

  // Günlük, TÜRDEN BAĞIMSIZ ortak sayaç — "gunlukKodSayaci/{YYYYAAGG}"
  // düğümünde Firebase transaction ile atomik artırılır (iki cihaz aynı
  // anda kod üretirse çakışma olmaz, Firebase otomatik tekrar dener).
  // İnternet gerektirir — bkz. kaydet() içindeki çağrı noktası.
  // DÜZELTME (13.10.2026, Abdullah'ın "Belge numarası alınamadı" hatası
  // bildirmesiyle): Firebase transaction'ı mobilde ağ geçişi (WiFi<->5G,
  // ekran kilidinden uyanma vb.) sırasında İLK denemede geçici olarak
  // başarısız olabiliyor — internet asıl bağlıyken bile. Artık ilk
  // deneme başarısız olursa 700ms sonra OTOMATİK 1 kez daha deneniyor;
  // yine olmazsa, gerçek Firebase hata metni (sadece console değil)
  // kullanıcıya gösterilen mesaja da eklenir — "internet bağlantınızı
  // kontrol edin" her zaman aynı genel cümle yerine asıl sebep görülebilsin.
  function gunlukSiraNoAl(cb, denemeSayisi){
    denemeSayisi = denemeSayisi || 0;
    try{
      var d = new Date();
      var gunAnahtari = d.getFullYear() + String(d.getMonth()+1).padStart(2,"0") + String(d.getDate()).padStart(2,"0");
      var db = firebase.database();
      db.ref("gunlukKodSayaci/" + gunAnahtari).transaction(function(mevcut){
        return (mevcut||0) + 1;
      }).then(function(sonuc){
        if(!sonuc || !sonuc.committed){
          if(denemeSayisi < 1){ setTimeout(function(){ gunlukSiraNoAl(cb, denemeSayisi+1); }, 700); return; }
          cb(null, "sunucuyla senkronizasyon tamamlanamadı");
          return;
        }
        cb(sonuc.snapshot.val());
      }).catch(function(err){
        console.error("Günlük sıra no alınamadı:", err);
        if(denemeSayisi < 1){ setTimeout(function(){ gunlukSiraNoAl(cb, denemeSayisi+1); }, 700); return; }
        cb(null, (err && err.message) ? err.message : null);
      });
    }catch(e){
      console.error("Günlük sıra no hatası:", e);
      cb(null, e && e.message);
    }
  }

  // sira verilirse (günün o anki ortak sıra numarası) yeni bir kod gövdesi
  // (sıra + tarih + saat) üretir — "001   12.10.2026   15:45" gibi.
  function kodGovdesiOlustur(sira){
    var d = new Date();
    var tarihKismi = String(d.getDate()).padStart(2,"0") + "." + String(d.getMonth()+1).padStart(2,"0") + "." + d.getFullYear();
    var saatKismi = String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0");
    return String(sira).padStart(3,"0") + "   " + tarihKismi + "   " + saatKismi;
  }

  // Önek + gövde birleştirir. varGovde HER ZAMAN önceden hazır olmalı —
  // ya bir önceki aşamadan devralınmış (bkz. kodTarihSaatKismiAyikla), ya
  // da kaydet() içinde gunlukSiraNoAl()'dan gelen sırayla kodGovdesiOlustur()
  // ile az önce üretilmiş.
  function kodUret(tip, varGovde){
    var onek = KOD_ONEK[tip] || "KY";
    return onek + (varGovde || "");
  }

  // Bir kod string'inden önek dışındaki gövdeyi ayıklar — önek HER ZAMAN
  // 2 harf (NM/FT/PF/SP) olduğu için basitçe ilk 2 karakteri atar. Eski
  // (v2, nokta tabanlı) kodlarla da uyumlu — önek yine ilk 2 karakterde.
  function kodTarihSaatKismiAyikla(kod){
    if(!kod) return null;
    return kod.slice(2);
  }

  function urunSetiImzaOlustur(urunler){
    // KÖK NEDEN DÜZELTMESİ (14.09.2026): imza sadece ürün koduna (berta+abas)
    // bakıyordu — adet ve iskontoyu YOK SAYIYORDU. Bu yüzden aynı müşteriye
    // aynı gün, aynı ürünle ama FARKLI adet/fiyatla girilen GERÇEKTEN AYRI
    // bir sipariş, "aynı sipariş" sanılıp bir önceki kaydın üzerine REVİZE
    // olarak yazılıyor, önceki sipariş görünmez oluyordu. Artık adet ve
    // iskonto da imzaya dahil — sadece ürün, adet VE iskonto birebir aynıysa
    // (gerçekten yanlışlıkla tekrar kaydetme durumu) revize sayılır.
    return (urunler||[]).map(function(u){ return (u.berta||"")+"|"+(u.abas||"")+"|"+(parseFloat(u.adet)||0)+"|"+(parseFloat(u.iskonto)||0); }).sort().join(",");
  }

  function fiyatGecmisiKontrolEt(musteri, sepet, geriBildir){
    try{
      var db = firebase.database();
      db.ref("arsiv").once("value").then(function(snap){
        var arsiv = snap.val() || {};
        var uyarilar = [];
        ["teklif","proforma","siparis"].forEach(function(tip){
          var liste = arsiv[tip];
          if(!liste) return;
          liste = Array.isArray(liste) ? liste : Object.values(liste);
          liste.forEach(function(kayit){
            if((kayit.musteri||"").trim().toLocaleLowerCase("tr-TR") !== (musteri.ad||"").trim().toLocaleLowerCase("tr-TR")) return;
            (kayit.urunler||[]).forEach(function(u){
              sepet.forEach(function(su){
                if(!su.berta && !su.abas) return;
                if(u.berta !== su.berta || u.abas !== su.abas) return;
                var eskiFiyat = u.iskBirim || 0;
                var yeniFiyat = parseFloat(su.listeFiyat)||0;
                var yeniIskontolu = yeniFiyat - (yeniFiyat*(parseFloat(su.iskonto)||0)/100);
                if(yeniIskontolu < eskiFiyat){
                  uyarilar.push({urun:su.ad, eskiFiyat:eskiFiyat, yeniFiyat:yeniIskontolu, eskiTarih:kayit.tarih});
                }
              });
            });
          });
        });
        geriBildir(uyarilar);
      }).catch(function(){ geriBildir([]); });
    }catch(e){ geriBildir([]); }
  }

  function ayniGunMu(ts1, ts2){
    var d1 = new Date(ts1), d2 = new Date(ts2);
    return d1.getFullYear()===d2.getFullYear() && d1.getMonth()===d2.getMonth() && d1.getDate()===d2.getDate();
  }


  // İŞLEME ÖZEL KOŞUL (30.11.2026): İşlem Yap panelinde seçilen vade/fatura/kargo (weiconv2_secili_iletisim'deki
  // vadeOzel/faturaOzel/kargoOzel), YALNIZ aynı müşteri için uygulanır. Yoksa null.
  function ozelKosulOku(musteri){
    try{
      var sk = JSON.parse(localStorage.getItem('weiconv2_secili_iletisim')||'{}');
      // 26.12.2026: kosulGizli (4 adımlı İşlem Yap'ta seçilmeyen vade/fatura/kargo) da taşınır — belgede gösterilmez.
      var gz = (sk && sk.kosulGizli) || {};
      var gizli = {vade: gz.vade === true, fatura: gz.fatura === true, kargo: gz.kargo === true};
      if(sk && musteri && sk.musteriId && sk.musteriId === musteri.id && (sk.vadeOzel || sk.faturaOzel || sk.kargoOzel || gizli.vade || gizli.fatura || gizli.kargo)){
        return {vade:String(sk.vadeOzel||''), fatura:String(sk.faturaOzel||''), kargo:String(sk.kargoOzel||''), gizli: gizli};
      }
    }catch(e){}
    return null;
  }

  // Snapshot: her yeni işlem için Cari bilgilerini bağımsız kayda sabitle.
  function cariSnapshotOlustur(musteri, adresler, ekSecenek){
    // Aşama ilerlet/tekrar akışında kaynak snapshot varsa tarihsel Cari bilgisi korunur.
    var kaynakSnapshot = ekSecenek && ekSecenek.transactionCustomerInfo;
    if(kaynakSnapshot && typeof IslemCariSnapshot !== "undefined"){
      var kopya = IslemCariSnapshot.kayittanOku({transactionCustomerInfo:kaynakSnapshot});
      if(kopya) return kopya;
    }
    if(typeof IslemCariSnapshot === "undefined") return null;
    var secilen = adresler || {};
    var ek = {teslimatSecildi:!!secilen.teslimatAdresi,yetkililerSecildi:!!(secilen.yetkililer&&secilen.yetkililer.length),notSecildi:false};
    var oz = ozelKosulOku(musteri);
    if(oz) ek.ozelKosul = oz;
    var r = IslemCariSnapshot.musteridenOlustur(musteri,secilen,ek);
    if(r && r.gecerli) return r.snapshot;

    // LEGACY İLERLETME KORUMASI: Eski işlem kayıtlarında snapshot olmayabilir.
    // Bu durumda yalnızca ilerletme akışında, cari kartta eksik alanlar nedeniyle
    // sipariş/teklif kaydı engellenmesin. Kaynak kaydın fatura adresi de yedek alınır.
    if(ekSecenek && ekSecenek.ilerletmeKaynak){
      var kaynak = ekSecenek.ilerletmeKaynak || {};
      var faturaAdres = secilen.faturaAdresi ||
        (Array.isArray(musteri && musteri.faturaAdresleri) && musteri.faturaAdresleri.length ? musteri.faturaAdresleri[0] : null) ||
        (musteri && musteri.acikAdres) || kaynak.faturaAdresi || "";
      var yedek = IslemCariSnapshot.olustur({
        musteriKodu:musteri && musteri.id,
        musteriAdi:musteri && musteri.ad,
        ilce:musteri && musteri.sehir,
        sehir:musteri && musteri.il,
        vade:(musteri && musteri.vade) || kaynak.vade || "",
        fatura:(musteri && musteri.fatura) || kaynak.fatura || "",
        kargo:(musteri && musteri.kargo) || kaynak.kargo || "",
        faturaAdresi:faturaAdres,
        teslimatAdresi:secilen.teslimatAdresi || kaynak.teslimatAdresi || "",
        yetkililer:secilen.yetkililer || (secilen.yetkili ? [secilen.yetkili] : []),
        not:""
      });
      if(yedek && yedek.snapshot) return yedek.snapshot;
    }
    throw new Error("İşlem Cari snapshot eksik: "+((r&&r.eksik)||[]).join(", "));
  }
  // GÜVENLİK PAKETİ (20.12.2026, Abdullah onayı): kaydı kim, hangi cihazdan açtı / revize etti — İşlem Ayrıntı'da görünür.
  function kimlikBilgisi(){
    try{
      var u = firebase.auth().currentUser;
      if(!u) return null;
      var k = window.ISTAKIP_KIMLIK || {};
      var cihazId = "", cihazAd = "";
      try{ cihazId = (window.istakipCihazIdOku ? window.istakipCihazIdOku() : localStorage.getItem("weicon_cihaz_id")) || ""; }catch(e){}
      try{ cihazAd = localStorage.getItem("weicon_cihaz_adi") || ""; }catch(e){}
      return {uid: u.uid, ad: k.ad || "", cihazId: cihazId, cihazAd: cihazAd, ts: Date.now()};
    }catch(e){ return null; }
  }

  function kaydet(tip, musteri, sepetUrunleri, kur, kdv, adresler, devralinanKod, devralinanTarih, devralinanRota, geriBildir, kurManuelMi, ekSecenek){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!musteri || !musteri.ad) throw new Error("Müşteri bilgisi eksik.");
      if(!tip || ["numune","teklif","proforma","siparis"].indexOf(tip)===-1) throw new Error("Geçersiz belge türü.");
      if(!sepetUrunleri || !sepetUrunleri.length) throw new Error("Sepette kayıt edilecek ürün yok.");

      kur = kur || 0; // Firebase undefined kabul etmez — güvenli varsayılan.
      // Firebase, obje içinde HERHANGİ bir "undefined" değer varsa TÜM
      // yazmayı reddeder (ör. eski/zincirlenmiş revize kayıtlarında ürün
      // adı bir şekilde boş kalmışsa). Bu yüzden her alanı güvenli bir
      // varsayılana düşürüyoruz — asla undefined Firebase'e gitmesin.
      var urunlerKaydi = sepetUrunleri.map(function(u){
        var h = CartData.hesapla(u, kur, kdv);
        return {
          ad: u.ad || "İsimsiz Ürün",
          berta: u.berta || "",
          abas: u.abas || "",
          listeFiyat: parseFloat(u.listeFiyat)||0,
          dipFiyat: parseFloat(u.dipFiyat)||0,
          iskonto: parseFloat(u.iskonto)||0,
          adet: parseFloat(u.adet)||0,
          iskBirim: h.iskontoluFiyat || 0,
          toplamEuro: h.toplamEuro || 0,
          ozelEtiket: u.ozelEtiket || null,
          // BAKİYE (07.10.2026) — stokta olmayıp müşteride bakiyede kalan
          // adet + opsiyonel not. "adet" alanı yukarıda zaten gönderilen/
          // faturalanan miktar olarak kaydediliyor, bu sadece ek metadata.
          bakiyeAdet: parseFloat(u.bakiyeAdet)||0,
          bakiyeNot: u.bakiyeNot || ""
        };
      });
      var yeniImza = urunSetiImzaOlustur(urunlerKaydi);
      var simdi = Date.now();
      // Bir önceki aşamadan (Numune→Teklif→Sipariş) devralınan kod varsa,
      // sıra/tarih/saat gövdesi korunur — sadece önek yeni türe göre değişir.
      // Yoksa (taze belge) günlük ORTAK sırayı Firebase'den almamız gerekiyor
      // — bu adım asenkron (internet gerektirir), bu yüzden asıl kayıt
      // işlemi (devamEt) bu adım tamamlanana kadar bekliyor.
      var devralinanGovde = devralinanKod ? kodTarihSaatKismiAyikla(devralinanKod) : null;

      function devamEt(govde){
        // GÜVENLİ YAZMA (transaction): iki cihaz neredeyse aynı anda kayıt
        // yaparsa, Firebase güncel veriyle fonksiyonu otomatik tekrar
        // çalıştırır — sessizce birbirini ezme riski yok.
        var db = firebase.database();
        var ref = db.ref("arsiv/" + tip);
        var otomatikRevizeMi = false;
        var kaydedilenKayit = null;
        var mutateHatasi = null;

        ref.transaction(function(currentData){
          try{
            var liste = currentData ? (Array.isArray(currentData) ? currentData.filter(Boolean) : Object.values(currentData)) : [];

            // AYNI GÜN + AYNI MÜŞTERİ + BİREBİR AYNI ÜRÜN SETİ (Berta/Abas) varsa,
            // yeni kayıt açmak yerine mevcut kaydı REVİZE olarak güncelle.
            var eslesenIdx = -1;
            for(var i=0;i<liste.length;i++){
              var aday = liste[i];
              if(!aday || !aday.ts) continue;
              var ayniMusteriMi = musteri.id && aday.musteriId ? (aday.musteriId===musteri.id) : (aday.musteri===musteri.ad);
              if(!ayniMusteriMi) continue;
              if(!ayniGunMu(aday.ts, simdi)) continue;
              if(urunSetiImzaOlustur(aday.urunler) !== yeniImza) continue;
              // 08.11.2026: bekleyen ürünü ilerletirken (aynı gün + aynı müşteri + aynı
              // ürün seti olsa bile) kaynak bekleyen kaydın ÜSTÜNE YAZILMAZ — her zaman yeni kayıt.
              if(ekSecenek && ekSecenek.yeniKayitZorla) continue;
              eslesenIdx = i;
              break;
            }

            if(eslesenIdx >= 0){
              var eskiKayit = liste[eslesenIdx];
              // Snapshot tarihsel Cari verisidir: revize sırasında master'dan yeniden alınmaz.
              // Mevcut snapshot varsa revize sırasında aynen korunur. Legacy kayıtlar snapshot ile geriye dönük doldurulmaz.
              // İSTİSNA (30.11.2026): bu kayıtta İşlem Yap panelinden işleme özel vade/fatura/kargo seçildiyse yalnız o alanlar güncellenir.
              var ozRev = ozelKosulOku(musteri);
              if(ozRev && eskiKayit.transactionCustomerInfo){
                var sn = eskiKayit.transactionCustomerInfo;
                ["vade","fatura","kargo"].forEach(function(a){
                  if(ozRev[a]){ sn[a] = ozRev[a]; if(!sn.ozelKosul) sn.ozelKosul = {}; sn.ozelKosul[a] = true; }
                  // 26.12.2026: revizede seçilmeyen koşul belgede gizlenir, seçilen yeniden görünür
                  if(ozRev.gizli){ if(!sn.gizli) sn.gizli = {}; if(ozRev.gizli[a]) sn.gizli[a] = true; else delete sn.gizli[a]; }
                });
                if(sn.gizli && !Object.keys(sn.gizli).length) delete sn.gizli;
              }
              var eskiToplam = (eskiKayit.urunler||[]).reduce(function(s,u){ return s+(u.toplamEuro||0); }, 0);
              if(!eskiKayit.revizeGecmisi) eskiKayit.revizeGecmisi = [];
              eskiKayit.revizeGecmisi.push({ts: eskiKayit.revizeZamani||eskiKayit.ts, toplamEuro:eskiToplam, urunSayisi:(eskiKayit.urunler||[]).length});
              eskiKayit.urunler = urunlerKaydi;
              eskiKayit.revizeZamani = simdi;
              eskiKayit.kur = kur; // her revize, o anki kuru kalıcı olarak günceller
              eskiKayit.kurManuel = !!kurManuelMi;
              eskiKayit.kdv = kdv || 0;
              if(adresler && adresler.faturaAdresi) eskiKayit.faturaAdresi = adresler.faturaAdresi;
              if(adresler && adresler.teslimatAdresi) eskiKayit.teslimatAdresi = adresler.teslimatAdresi;
              var ykIsimler = yetkiliIsimleri(adresler); if(ykIsimler) eskiKayit.gorunecekYetkililer = ykIsimler;
              if(!eskiKayit.musteriId && musteri.id) eskiKayit.musteriId = musteri.id;
              eskiKayit.revizeEden = kimlikBilgisi();
              otomatikRevizeMi = true;
              kaydedilenKayit = eskiKayit;
            } else {
              kaydedilenKayit = {
                tarih: tarihStr(), ts: simdi, kod: kodUret(tip, govde),
                musteri: musteri.ad, musteriId: musteri.id || null, sehir: musteri.sehir || "",
                mod: tip, urunler: urunlerKaydi, kur: kur, kurManuel: !!kurManuelMi, kdv: kdv || 0,
                faturaAdresi: (adresler && adresler.faturaAdresi) || null,
                teslimatAdresi: (adresler && adresler.teslimatAdresi) || null,
                gorunecekYetkililer: yetkiliIsimleri(adresler),
                transactionCustomerInfo: cariSnapshotOlustur(musteri, adresler, ekSecenek),
                kaydeden: kimlikBilgisi()
              };
              if(devralinanKod){
                kaydedilenKayit.oncekiKod = devralinanKod;
                if(devralinanTarih) kaydedilenKayit.oncekiTarih = devralinanTarih;
                // ROTA ZİNCİRİ (13.10.2026) — tüm önceki aşamaların kodu/
                // tarihi, aşama kaydı silinse bile kaybolmasın diye burada
                // kalıcı olarak taşınır (bkz. ReportsData.revizeBaslat).
                if(devralinanRota && devralinanRota.length) kaydedilenKayit.rota = devralinanRota;
              }
              liste.unshift(kaydedilenKayit);
              otomatikRevizeMi = false;
            }

            liste.sort(function(a,b){ return (b.ts||0)-(a.ts||0); });
            return liste;
          }catch(e){
            mutateHatasi = e;
            return; // undefined = transaction'ı iptal et, yarım veri yazılmaz.
          }
        }).then(function(result){
          if(mutateHatasi){ cb(false, mutateHatasi); return; }
          if(!result || !result.committed){
            cb(false, new Error("Kayıt işlenemedi — başka bir cihazdaki değişiklikle çakıştı, lütfen tekrar dene."));
            return;
          }
          cb(true, kaydedilenKayit, otomatikRevizeMi);
        }).catch(function(err){
          console.error("Arşive kaydetme hatası:", err);
          cb(false, err);
        });
      }

      if(devralinanGovde){
        devamEt(devralinanGovde);
      } else {
        // Taze belge — günlük ortak sıra numarasını al, SONRA kaydet.
        gunlukSiraNoAl(function(sira, hataDetay){
          if(sira == null){
            cb(false, new Error("Belge numarası alınamadı (" + (hataDetay || "bilinmeyen sebep") + ") — internet bağlantınızı kontrol edip tekrar deneyin."));
            return;
          }
          devamEt(kodGovdesiOlustur(sira));
        });
      }
    }catch(e){
      console.error("Kaydet hatası:", e);
      cb(false, e);
    }
  }

  // GÖNDER EKRANI KAYDET (15.11.2026, Abdullah onayı): mevcut işlem kodu/ts
  // korunarak aynı arşiv kaydı güncellenir; yeni kayıt veya yeni belge numarası üretmez.
  function islemiGuncelle(tip, ts, musteri, sepetUrunleri, kur, kdv, adresler, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!tip || !ts || !musteri || !musteri.ad || !sepetUrunleri || !sepetUrunleri.length){
        cb(false, new Error("İşlem bilgileri eksik.")); return;
      }
      var urunlerKaydi = sepetUrunleri.map(function(u){
        var h = CartData.hesapla(u, kur || 0, kdv || 0);
        return {
          ad: u.ad || "İsimsiz Ürün", berta: u.berta || "", abas: u.abas || "",
          listeFiyat: parseFloat(u.listeFiyat)||0, dipFiyat: parseFloat(u.dipFiyat)||0,
          iskonto: parseFloat(u.iskonto)||0, adet: parseFloat(u.adet)||0,
          iskBirim: h.iskontoluFiyat || 0, toplamEuro: h.toplamEuro || 0,
          ozelEtiket: u.ozelEtiket || null,
          bakiyeAdet: parseFloat(u.bakiyeAdet)||0, bakiyeNot: u.bakiyeNot || ""
        };
      });
      var db = firebase.database(), hata = null, bulundu = false;
      db.ref("arsiv/" + tip).transaction(function(mevcut){
        bulundu = false; hata = null;
        if(mevcut === null) return mevcut;
        var liste = Array.isArray(mevcut) ? mevcut.filter(Boolean) : Object.values(mevcut);
        var idx = liste.findIndex(function(k){ return k && Number(k.ts) === Number(ts); });
        if(idx < 0){ hata = "Kayıt bulunamadı."; return; }
        var k = liste[idx];
        // Güncelleme, tarihsel snapshot'ı değiştirmez ve legacy kayıtları geriye dönük doldurmaz.
        k.revizeEden = kimlikBilgisi();
        k.urunler = urunlerKaydi;
        k.kur = kur || 0;
        k.kdv = kdv || 0;
        if(adresler){
          k.faturaAdresi = adresler.faturaAdresi || null;
          k.teslimatAdresi = adresler.teslimatAdresi || null;
          if(adresler.gorunecekYetkililer) k.gorunecekYetkililer = adresler.gorunecekYetkililer;
        }
        k.revizeZamani = Date.now();
        bulundu = true;
        return liste;
      }).then(function(result){
        if(result && result.committed && bulundu){ cb(true); return; }
        cb(false, new Error(hata || "Kayıt güncellenemedi."));
      }).catch(function(err){ cb(false, err); });
    }catch(e){ cb(false, e); }
  }

  function kaynakSil(tip, ts, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      var db = firebase.database();
      var mutateHatasi = null, bulundu = false;
      db.ref("arsiv/" + tip).transaction(function(currentData){
        try{
          bulundu = false;
          var liste = currentData ? (Array.isArray(currentData) ? currentData.filter(Boolean) : Object.values(currentData)) : [];
          var yeniListe = liste.filter(function(k){ var eslesiyor = k && Number(k.ts) === Number(ts); if(eslesiyor) bulundu = true; return !eslesiyor; });
          if(!bulundu) return;
          return yeniListe;
        }catch(e){ mutateHatasi = e; return; }
      }).then(function(result){
        if(mutateHatasi){ cb(false, mutateHatasi); return; }
        if(!result || !result.committed || !bulundu){ cb(false, new Error("Kaynak kayıt bulunamadı veya silme işlemi çakıştı.")); return; }
        cb(true);
      }).catch(function(err){
        cb(false, err);
      });
    }catch(e){ cb(false, e); }
  }

  // İŞLEM TÜRÜNÜ DEĞİŞTİR (09.12.2026, Abdullah onayı — "işlem türü Önizleme'de"): Önizleme (send.html) başlığındaki
  // "Türü değiştir" ile az önce kaydedilen belge başka türe TAŞINIR: aynı ts/sıra/tarih korunur, yalnız kod öneki
  // (SP/FT/PF/NM) ve mod değişir. Önce yeni türe eklenir, sonra eski türden silinir; silme başarısızsa eklenen geri alınır.
  function turDegistir(eskiTip, ts, yeniTip, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!KOD_ONEK[eskiTip] || !KOD_ONEK[yeniTip] || !ts){ cb(false, new Error("İşlem bilgisi eksik.")); return; }
      if(eskiTip === yeniTip){ cb(true, null); return; }
      var db = firebase.database();
      db.ref("arsiv/" + eskiTip).once("value").then(function(snap){
        var v = snap.val();
        var liste = v ? (Array.isArray(v) ? v.filter(Boolean) : Object.values(v)) : [];
        var kayit = liste.find(function(k){ return k && Number(k.ts) === Number(ts); });
        if(!kayit) throw new Error("Kayıt bulunamadı.");
        var yeni = JSON.parse(JSON.stringify(kayit));
        yeni.mod = yeniTip;
        if(yeni.kod) yeni.kod = kodUret(yeniTip, kodTarihSaatKismiAyikla(yeni.kod));
        var eklendi = false;
        return db.ref("arsiv/" + yeniTip).transaction(function(mevcut){
          var l = mevcut ? (Array.isArray(mevcut) ? mevcut.filter(Boolean) : Object.values(mevcut)) : [];
          eklendi = false;
          if(l.some(function(k){ return k && Number(k.ts) === Number(ts); })) return l;   // zaten taşınmış
          l.unshift(yeni); eklendi = true;
          l.sort(function(a,b){ return (b.ts||0)-(a.ts||0); });
          return l;
        }).then(function(r){
          if(!r || !r.committed) throw new Error("Yeni türe yazılamadı.");
          islemiSil(eskiTip, ts, function(ok, err){
            if(ok){ cb(true, yeni); return; }
            if(eklendi) islemiSil(yeniTip, ts, function(){});
            cb(false, err || new Error("Eski kayıt silinemedi."));
          });
        });
      }).catch(function(err){ cb(false, err); });
    }catch(e){ cb(false, e); }
  }

  // GÖNDER EKRANI SİL (15.11.2026): yalnızca tam ts eşleşen arşiv kaydını siler;
  // kayıt bulunamadıysa başarı dönmez.
  function islemiSil(tip, ts, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!tip || !ts){ cb(false, new Error("İşlem bilgisi eksik.")); return; }
      var bulundu = false, db = firebase.database();
      db.ref("arsiv/" + tip).transaction(function(mevcut){
        bulundu = false;
        if(mevcut === null) return mevcut;
        var liste = Array.isArray(mevcut) ? mevcut.filter(Boolean) : Object.values(mevcut);
        var yeni = liste.filter(function(k){
          var eslesiyor = k && Number(k.ts) === Number(ts);
          if(eslesiyor) bulundu = true;
          return !eslesiyor;
        });
        if(!bulundu) return;
        return yeni;
      }).then(function(result){
        if(result && result.committed && bulundu){ cb(true); return; }
        cb(false, new Error("Silinecek kayıt bulunamadı veya işlem çakıştı."));
      }).catch(function(err){ cb(false, err); });
    }catch(e){ cb(false, e); }
  }

  // GÖNDERİM KANALI KAYDI (02.11.2026, Abdullah'ın bildirdiği hata): kayıt
  // listelerindeki "W / M" harfleri arşiv kaydındaki `kanal` alanından
  // geliyor. Bu alanı eskiden send-render.js, send.html'de HİÇ YÜKLÜ OLMAYAN
  // ReportsData.kaydiAlanGuncelle() ile yazmaya çalışıyordu — ReferenceError
  // sessizce yutuluyor, kanal kayda hiç yazılmıyordu. Artık bu sayfanın zaten
  // yüklediği SendData üzerinden, bağımsız bir transaction ile yazılıyor.
  // Firebase transaction'ı ilk çağrıda yerel önbellek boşsa `null` ile gelir;
  // `undefined` dönmek işlemi iptal ederdi (kanal yine yazılmazdı) — bu
  // yüzden null'da `null` dönülüp Firebase'in gerçek veriyle yeniden
  // çağırması sağlanıyor.
  function kanalKaydet(tip, ts, kanal, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!tip || !ts || !kanal){ cb(false, new Error("Eksik bilgi")); return; }
      var db = firebase.database();
      var yazildi = false;
      db.ref("arsiv/" + tip).transaction(function(mevcut){
        yazildi = false;
        if(mevcut === null) return mevcut;
        var liste = Array.isArray(mevcut) ? mevcut.filter(Boolean) : Object.values(mevcut);
        var idx = liste.findIndex(function(k){ return k.ts === ts; });
        if(idx === -1) return;
        liste[idx].kanal = kanal;
        yazildi = true;
        return liste;
      }).then(function(result){
        if(result && result.committed && yazildi){ cb(true); return; }
        cb(false, new Error(yazildi ? "Kanal kaydı çakıştı" : "Kayıt bulunamadı"));
      }).catch(function(err){ cb(false, err); });
    }catch(e){ cb(false, e); }
  }

  // YETKİLİ / TESLİMAT SEÇİMİ KAYDI (03.11.2026, Abdullah onayı — Gönder
  // ekranında "Değiştir"): kayıtlı belgenin gorunecekYetkililer/teslimatAdresi
  // gibi alanlarını günceller; Belge Önizleme ve geçmiş kayıt, mail/WhatsApp'a
  // giden görselle AYNI seçimi göstersin diye. ReportsData bu sayfada yüklü
  // olmadığından (bkz. kanalKaydet notu) bağımsız, aynı desenli transaction.
  function alanlariGuncelle(tip, ts, alanlar, geriBildir){
    var cb = typeof geriBildir === "function" ? geriBildir : function(){};
    try{
      if(!tip || !ts || !alanlar){ cb(false, new Error("Eksik bilgi")); return; }
      var db = firebase.database();
      var yazildi = false;
      db.ref("arsiv/" + tip).transaction(function(mevcut){
        yazildi = false;
        if(mevcut === null) return mevcut;
        var liste = Array.isArray(mevcut) ? mevcut.filter(Boolean) : Object.values(mevcut);
        var idx = liste.findIndex(function(k){ return k.ts === ts; });
        if(idx === -1) return;
        for(var a in alanlar){ if(alanlar.hasOwnProperty(a)) liste[idx][a] = alanlar[a]; }
        yazildi = true;
        return liste;
      }).then(function(result){
        if(result && result.committed && yazildi){ cb(true); return; }
        cb(false, new Error(yazildi ? "Kayıt çakıştı" : "Kayıt bulunamadı"));
      }).catch(function(err){ cb(false, err); });
    }catch(e){ cb(false, e); }
  }

  return { baslat: baslat, kaydet: kaydet, kaynakSil: kaynakSil, islemiSil: islemiSil, turDegistir: turDegistir, islemiGuncelle: islemiGuncelle, fiyatGecmisiKontrolEt: fiyatGecmisiKontrolEt, kanalKaydet: kanalKaydet, alanlariGuncelle: alanlariGuncelle };

})();

SendData.baslat();
