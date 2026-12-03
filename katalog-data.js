/*
  katalog-data.js — VERSİYON: TKP.03.12.26-20:17.1701 — Katalog (PDF) verisi
  ======================================
  EKLENDİ (03.12.2026, Abdullah onayı — "Katalog tuşu"): Her yıl değişen
  WEICON PDF kataloğu programa (bu cihaza) yüklenir; Ürün Bul'da bulunan
  ürünün katalogdaki sayfasını açmak için TEK kaynak burasıdır.

  Ne yapar:
   - PDF dosyasını PDF.js ile okur, her sayfadaki 8 haneli ABAS kodlarını
     (1xxxxxxx) ve sayfa metnini çıkarıp küçük bir İNDEKS üretir.
   - PDF'in kendisini + indeksi bu cihazın IndexedDB'sine kaydeder
     (Firebase / sunucu / depo KULLANILMAZ; "urunler" katalogu değişmez).
   - Sayfa açılışında indeksi belleğe alır → Ürün Bul'daki "Katalog"
     düğmesinin görünüp görünmeyeceği SENKRON bilinir.
   - Ürün → sayfa eşleştirmesi: önce ABAS kodu, yoksa normalize ürün adı
     (en az 5 karakter ve en çok 3 sayfada geçiyorsa).
  Bu dosya DOM çizmez (görüntüleme: katalog-goruntuleyici.js).
*/
var KatalogData = (function(){

  var DB_AD = "istakip-katalog";
  var DB_SURUM = 1;
  var DEPO = "kv";
  var KOD_RE = /\b1\d{7}\b/g;
  var PDFJS_YOL = "pdf.js?v=TKP.03.12.26-pdfjs3.11.174";
  var WORKER_YOL = "pdf.worker.js?v=TKP.03.12.26-pdfjs3.11.174";

  var indeks = null;          // {meta:{ad,boyut,sayfa,tarih,kodSayisi}, kodlar:{abas:[[p,x,y,w,h],..]}, metin:[norm sayfa metni...], sayfaBoyut:[w,h]}
  var hazirDinleyiciler = [];
  var pdfjsSoz = null;

  // ---------- IndexedDB ----------
  function dbAc(){
    return new Promise(function(coz, red){
      if(typeof indexedDB === "undefined"){ red(new Error("Bu tarayıcı yerel depolamayı (IndexedDB) desteklemiyor.")); return; }
      var r = indexedDB.open(DB_AD, DB_SURUM);
      r.onupgradeneeded = function(){ if(!r.result.objectStoreNames.contains(DEPO)) r.result.createObjectStore(DEPO); };
      r.onsuccess = function(){ coz(r.result); };
      r.onerror = function(){ red(r.error || new Error("IndexedDB açılamadı")); };
    });
  }
  function oku(anahtar){
    return dbAc().then(function(db){
      return new Promise(function(coz, red){
        var q = db.transaction(DEPO, "readonly").objectStore(DEPO).get(anahtar);
        q.onsuccess = function(){ db.close(); coz(q.result); };
        q.onerror = function(){ db.close(); red(q.error); };
      });
    });
  }
  function yaz(anahtar, deger){
    return dbAc().then(function(db){
      return new Promise(function(coz, red){
        var tx = db.transaction(DEPO, "readwrite");
        tx.objectStore(DEPO).put(deger, anahtar);
        tx.oncomplete = function(){ db.close(); coz(); };
        tx.onerror = function(){ db.close(); red(tx.error || new Error("Kayıt yazılamadı (depolama dolu olabilir)")); };
        tx.onabort = function(){ db.close(); red(tx.error || new Error("Kayıt yazılamadı (depolama dolu olabilir)")); };
      });
    });
  }
  function silHepsi(){
    return dbAc().then(function(db){
      return new Promise(function(coz, red){
        var tx = db.transaction(DEPO, "readwrite");
        tx.objectStore(DEPO).clear();
        tx.oncomplete = function(){ db.close(); coz(); };
        tx.onerror = function(){ db.close(); red(tx.error); };
      });
    });
  }

  // ---------- Normalize (isim eşleştirme) ----------
  function trKucuk(s){
    return String(s == null ? "" : s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
  }
  function metinNorm(s){
    // sayfa metni için: küçük harf + noktalama → boşluk + tek boşluk
    return " " + trKucuk(s).replace(/[^a-z0-9çğıöşü]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  }
  function adNorm(ad){
    var s = trKucuk(ad);
    s = s.replace(/\btr\s*\/\s*(gb|de)\b/g, " ").replace(/\bweıcon\b/g, " ").replace(/\bweicon\b/g, " ");
    s = s.replace(/\d+[,.]?\d*\s*(kg|g|ml|lt|l|mm|cm|m)\b/g, " ");
    s = s.replace(/[^a-z0-9çğıöşü]+/g, " ").replace(/\s+/g, " ").trim();
    return s;
  }

  // ---------- PDF.js yükleme ----------
  function pdfjsYukle(){
    if(pdfjsSoz) return pdfjsSoz;
    pdfjsSoz = new Promise(function(coz, red){
      var lib = (typeof pdfjsLib !== "undefined") ? pdfjsLib : (typeof window !== "undefined" ? window["pdfjs-dist/build/pdf"] : null);
      if(lib){ lib.GlobalWorkerOptions.workerSrc = WORKER_YOL; coz(lib); return; }
      var s = document.createElement("script");
      s.src = PDFJS_YOL;
      s.onload = function(){
        var l = (typeof pdfjsLib !== "undefined") ? pdfjsLib : window["pdfjs-dist/build/pdf"];
        if(!l){ pdfjsSoz = null; red(new Error("PDF motoru (PDF.js) başlatılamadı.")); return; }
        l.GlobalWorkerOptions.workerSrc = WORKER_YOL;
        coz(l);
      };
      s.onerror = function(){ pdfjsSoz = null; red(new Error("PDF motoru (pdfjs/pdf.js) yüklenemedi — dosyalar siteye yüklendi mi?")); };
      document.head.appendChild(s);
    });
    return pdfjsSoz;
  }

  // ---------- İndeks üretimi (saf fonksiyon — node'da da test edilir) ----------
  // pdfDoc: PDF.js belgesi. ilerleme(sayfaNo, toplam) isteğe bağlı.
  function indeksUret(pdfDoc, ilerleme){
    var toplam = pdfDoc.numPages;
    var kodlar = {};
    var metin = [];
    var kodSay = [];
    var sayfaBoyut = null;
    function sayfa(p){
      return pdfDoc.getPage(p).then(function(page){
        var vp = page.getViewport({scale: 1});
        if(!sayfaBoyut) sayfaBoyut = [vp.width, vp.height];
        return page.getTextContent().then(function(tc){
          var parcalar = [];
          var buSayfaKod = 0;
          for(var i = 0; i < tc.items.length; i++){
            var it = tc.items[i];
            if(typeof it.str !== "string") continue;
            parcalar.push(it.str);
            if(it.str.length >= 8){
              var m, re = new RegExp(KOD_RE.source, "g");
              while((m = re.exec(it.str)) !== null){
                var oran = it.str.length ? (m.index / it.str.length) : 0;
                var x = it.transform[4] + (it.width || 0) * oran;
                var w = (it.width || 0) * (8 / it.str.length);
                var h = it.height || Math.abs(it.transform[3]) || 8;
                var yUst = vp.height - it.transform[5] - h;
                var k = m[0];
                buSayfaKod++;
                (kodlar[k] = kodlar[k] || []).push([p, Math.round(x * 10) / 10, Math.round(yUst * 10) / 10, Math.round(w * 10) / 10, Math.round(h * 10) / 10]);
              }
            }
          }
          metin.push(metinNorm(parcalar.join(" ")));
          kodSay.push(buSayfaKod);
          page.cleanup && page.cleanup();
          if(ilerleme) ilerleme(p, toplam);
        });
      });
    }
    var zincir = Promise.resolve();
    for(var p = 1; p <= toplam; p++){ (function(pp){ zincir = zincir.then(function(){ return sayfa(pp); }); })(p); }
    return zincir.then(function(){
      var kodSayisi = Object.keys(kodlar).length;
      return {
        meta: {sayfa: toplam, kodSayisi: kodSayisi},
        kodlar: kodlar,
        metin: metin,
        kodSay: kodSay,
        sayfaBoyut: sayfaBoyut || [595.276, 841.89]
      };
    });
  }

  // ---------- Eşleştirme ----------
  // bilgi: {abas, berta, ad}  →  null | {yontem:"ABAS"|"İSİM", sayfalar:[...], konum:[[p,x,y,w,h],..]}
  function eslestir(bilgi, idx){
    idx = idx || indeks;
    if(!idx || !bilgi) return null;
    var abas = String(bilgi.abas || "").replace(/\D/g, "");
    if(abas && idx.kodlar[abas]){
      var konum = idx.kodlar[abas];
      var sy = [];
      konum.forEach(function(k){ if(sy.indexOf(k[0]) < 0) sy.push(k[0]); });
      sy.sort(function(a, b){ return a - b; });
      return {yontem: "ABAS", sayfalar: sy, konum: konum};
    }
    var n = adNorm(bilgi.ad);
    if(n.length >= 5){
      var aranan = " " + n + " ";
      var bulunan = [];
      for(var i = 0; i < idx.metin.length; i++){
        var m = idx.metin[i], say = 0, pos = 0;
        while((pos = m.indexOf(aranan, pos)) >= 0){ say++; pos += aranan.length - 1; }
        if(say > 0) bulunan.push({p: i + 1, say: say, kod: idx.kodSay ? idx.kodSay[i] : 1});
      }
      // İçindekiler/kapak gibi ürün kodu olmayan sayfaları ele
      var urunSayfalari = bulunan.filter(function(b){ return b.kod > 0; });
      if(urunSayfalari.length >= 1) bulunan = urunSayfalari;
      if(bulunan.length >= 1 && bulunan.length <= 3){
        bulunan.sort(function(a, b){ return (b.say - a.say) || (a.p - b.p); });
        return {yontem: "İSİM", sayfalar: bulunan.map(function(b){ return b.p; }), konum: []};
      }
    }
    return null;
  }

  // ---------- Dışa açık ----------
  // KAYNAK: "site" = siteyle birlikte yüklenen dosyalar (katalog/katalog-indeks.json + katalog/katalog-N.pdf;
  // PDF'ler parça parça okunur, cihaza İNDİRİLMEZ) | "cihaz" = "Katalog Güncelle" ile bu cihaza yüklenen PDF.
  // İkisi de varsa TARİHİ yeni olan kullanılır (yeni yıl dosyaları siteye gelince eski cihaz kopyası geçersiz kalır).
  var kaynak = null;
  // Dosyalar ana klasörde (düz) durur: katalog-indeks.json, katalog-1.pdf, katalog-2.pdf, pdf.js, pdf.worker.js.
  // Bulunamazsa "katalog/" klasörü de denenir.
  var SITE_INDEKS = "katalog-indeks.json";
  var SITE_TABAN = "";

  var siteDurumu = "";
  function siteIndeksiOku(){
    if(typeof fetch !== "function"){ siteDurumu = "bu tarayıcı fetch desteklemiyor"; return Promise.resolve(null); }
    function dene(taban){
      return fetch(taban + SITE_INDEKS, {cache: "no-cache"}).then(function(r){
        if(!r.ok){ siteDurumu = taban + SITE_INDEKS + " bulunamadı (HTTP " + r.status + ")"; return null; }
        return r.json().then(function(ix){
          if(ix && ix.kodlar && ix.metin && ix.meta && ix.meta.parcalar){ siteDurumu = "tamam"; SITE_TABAN = taban; return ix; }
          siteDurumu = taban + SITE_INDEKS + " beklenen biçimde değil";
          return null;
        });
      }).catch(function(e){ siteDurumu = taban + SITE_INDEKS + " okunamadı: " + (e && e.message ? e.message : e); return null; });
    }
    return dene("").then(function(ix){
      if(ix) return ix;
      var ilk = siteDurumu;
      return dene("katalog/").then(function(ix2){
        if(!ix2) siteDurumu = ilk + " — katalog dosyaları siteye yüklenmemiş olabilir";
        return ix2;
      });
    });
  }

  function duyur(){ hazirDinleyiciler.forEach(function(fn){ try{ fn(indeks); }catch(e){} }); }

  function indeksiYukle(){
    return Promise.all([
      oku("indeks").catch(function(){ return null; }),
      siteIndeksiOku()
    ]).then(function(r){
      var yerel = r[0], site = r[1];
      if(yerel && (!site || (yerel.meta.tarih || 0) > (site.meta.tarih || 0))){ indeks = yerel; kaynak = "cihaz"; }
      else if(site){ indeks = site; kaynak = "site"; }
      else { indeks = null; kaynak = null; }
      pdfBelgeSozleri = {};
      duyur();
      return indeks;
    });
  }

  function yukle(dosya, ilerleme){
    var okunan;
    return pdfjsYukle().then(function(lib){
      return new Promise(function(coz, red){
        var fr = new FileReader();
        fr.onload = function(){ coz(fr.result); };
        fr.onerror = function(){ red(new Error("Dosya okunamadı.")); };
        fr.readAsArrayBuffer(dosya);
      }).then(function(buf){
        okunan = buf;
        return lib.getDocument({data: new Uint8Array(buf.slice(0))}).promise;
      });
    }).then(function(pdfDoc){
      return indeksUret(pdfDoc, ilerleme).then(function(ix){
        try{ pdfDoc.destroy(); }catch(e){}
        return ix;
      });
    }).then(function(ix){
      if(!ix.meta.kodSayisi) throw new Error("Bu PDF'te ürün (ABAS) kodu bulunamadı — doğru katalog dosyası mı?");
      ix.meta.ad = dosya.name || "katalog.pdf";
      ix.meta.boyut = dosya.size || okunan.byteLength;
      ix.meta.tarih = Date.now();
      return silHepsi().then(function(){ return yaz("pdf", okunan); }).then(function(){ return yaz("indeks", ix); }).then(function(){
        indeks = ix; kaynak = "cihaz"; pdfBelgeSozleri = {};
        duyur();
        return ix;
      });
    });
  }

  // Bu cihazdaki kopyayı sil → varsa siteyle gelen katalog kullanılır
  function sil(){
    return silHepsi().then(function(){ return indeksiYukle(); });
  }

  // Sayfa → PDF belgesi (bellekte tutulur). Dönen: {doc, yerel} — yerel: o belgedeki sayfa no (1'den).
  var pdfBelgeSozleri = {};
  function parcaBul(p){
    var pr = indeks && indeks.meta.parcalar;
    if(kaynak !== "site" || !pr) return {anahtar: "cihaz", ilk: 1};
    for(var i = 0; i < pr.length; i++) if(p >= pr[i].ilk && p <= pr[i].son) return {anahtar: "p" + i, ilk: pr[i].ilk, dosya: pr[i].dosya, ver: (indeks.meta.tarih || 0)};
    return null;
  }
  function sayfaBelgesi(p){
    var pb = parcaBul(p);
    if(!pb) return Promise.reject(new Error("Bu sayfa katalogda yok."));
    if(!pdfBelgeSozleri[pb.anahtar]){
      var soz;
      if(pb.anahtar === "cihaz"){
        soz = Promise.all([pdfjsYukle(), oku("pdf")]).then(function(r){
          if(!r[1]) throw new Error("Katalog dosyası bu cihazda bulunamadı — Katalog Güncelle ile yeniden yükleyin.");
          return r[0].getDocument({data: new Uint8Array(r[1].slice(0))}).promise;
        });
      } else {
        soz = pdfjsYukle().then(function(lib){
          // Dosya parça parça (range) okunur; hepsini arka planda indirme (disableAutoFetch)
          return lib.getDocument({url: SITE_TABAN + pb.dosya + "?v=" + pb.ver, disableAutoFetch: true, disableStream: true, rangeChunkSize: 262144}).promise;
        });
      }
      pdfBelgeSozleri[pb.anahtar] = soz;
      soz.catch(function(){ delete pdfBelgeSozleri[pb.anahtar]; });
    }
    return pdfBelgeSozleri[pb.anahtar].then(function(doc){ return {doc: doc, yerel: p - pb.ilk + 1}; });
  }

  return {
    hazirMi: function(){ return !!indeks; },
    ozet: function(){ return indeks ? indeks.meta : null; },
    kaynak: function(){ return kaynak; },
    siteDurumu: function(){ return siteDurumu; },
    sayfaBoyut: function(){ return indeks ? indeks.sayfaBoyut : [595.276, 841.89]; },
    sayfaSayisi: function(){ return indeks ? indeks.meta.sayfa : 0; },
    eslestir: function(bilgi){ return eslestir(bilgi, indeks); },
    kodKonum: function(abas, sayfaNo){
      var l = indeks && indeks.kodlar[String(abas || "")];
      if(!l) return null;
      for(var i = 0; i < l.length; i++) if(l[i][0] === sayfaNo) return l[i];
      return null;
    },
    indeksiYukle: indeksiYukle,
    hazirOlunca: function(fn){ hazirDinleyiciler.push(fn); if(indeks) { try{ fn(indeks); }catch(e){} } },
    yukle: yukle,
    sil: sil,
    sayfaBelgesi: sayfaBelgesi,
    pdfjsYukle: pdfjsYukle,
    // test / iç kullanım
    _indeksUret: indeksUret,
    _eslestir: eslestir,
    _adNorm: adNorm
  };
})();

if(typeof window !== "undefined" && typeof document !== "undefined"){
  KatalogData.ilkYukleme = KatalogData.indeksiYukle();
}
if(typeof module !== "undefined" && module.exports){ module.exports = KatalogData; }
