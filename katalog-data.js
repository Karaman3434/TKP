/*
  katalog-data.js — VERSİYON: TKP.04.12.26-00:52.1705 — Katalog (PDF) verisi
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

  // ÜRÜN RESMİ (04.12.2026, Abdullah onayı): Hesapla penceresinde ürünün katalogdaki fotoğrafı.
  // Eşleşen sayfadaki resimlerin konumu PDF.js işlem listesinden okunur; ürün kodunun KONUMUNA en yakın,
  // sayfayı kaplamayan (arka plan değil) ve çok küçük olmayan (ikon/logo değil) resim seçilir, o bölge
  // çizilip JPEG olarak döner. Sonuç bellekte tutulur → aynı ürün ikinci kez anında gelir.
  var resimOnbellek = {};
  function carp(a, b){
    return [a[0]*b[0] + a[2]*b[1], a[1]*b[0] + a[3]*b[1], a[0]*b[2] + a[2]*b[3], a[1]*b[2] + a[3]*b[3],
            a[0]*b[4] + a[2]*b[5] + a[4], a[1]*b[4] + a[3]*b[5] + a[5]];
  }
  function sayfaResimleri(page, lib, vp){
    return page.getOperatorList().then(function(ol){
      var O = lib.OPS, kutular = [], ctm = vp.transform.slice(), yigin = [];
      for(var i = 0; i < ol.fnArray.length; i++){
        var f = ol.fnArray[i], a = ol.argsArray[i];
        if(f === O.save){ yigin.push(ctm.slice()); }
        else if(f === O.restore){ if(yigin.length) ctm = yigin.pop(); }
        else if(f === O.transform){ ctm = carp(ctm, a); }
        else if(f === O.paintFormXObjectBegin){ yigin.push(ctm.slice()); if(a && a[0]) ctm = carp(ctm, a[0]); }
        else if(f === O.paintFormXObjectEnd){ if(yigin.length) ctm = yigin.pop(); }
        else if(f === O.paintImageXObject || f === O.paintInlineImageXObject){
          var xs = [], ys = [];
          [[0,0],[1,0],[0,1],[1,1]].forEach(function(n){
            xs.push(ctm[0]*n[0] + ctm[2]*n[1] + ctm[4]);
            ys.push(ctm[1]*n[0] + ctm[3]*n[1] + ctm[5]);
          });
          var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
          kutular.push({x: x0, y: y0, w: x1 - x0, h: y1 - y0, id: (a && a[0]) || null,
                        duz: Math.abs(ctm[1]) + Math.abs(ctm[2]) < 0.02 * (Math.abs(ctm[0]) + Math.abs(ctm[3]))});
        }
      }
      return kutular;
    });
  }
  // Ürün fotoğrafları katalogda arka planı kesilmiş (şeffaf) resim olarak durur; uygulama/çalışma fotoğrafları
  // ise dikdörtgen ve opaktır. Resim 24x24'e çizilip şeffaf pikseli var mı bakılır.
  function seffafMi(page, id){
    return new Promise(function(coz){
      if(!id){ coz(false); return; }
      setTimeout(function(){ coz(false); }, 3000);
      try{
        page.objs.get(id, function(o){
          try{
            var kaynak = o && o.bitmap;
            if(!kaynak){ coz(false); return; }
            var c = document.createElement("canvas"); c.width = 24; c.height = 24;
            var x = c.getContext("2d"); x.drawImage(kaynak, 0, 0, 24, 24);
            var d = x.getImageData(0, 0, 24, 24).data, n = 0;
            for(var i = 3; i < d.length; i += 4) if(d[i] < 200) n++;
            coz(n >= 6);
          }catch(e){ coz(false); }
        });
      }catch(e){ coz(false); }
    });
  }
  function resimSec(page, kutular, sayfaW, sayfaH, kod){
    var alan = sayfaW * sayfaH, adaylar = [];
    kutular.forEach(function(k){
      var a = k.w * k.h;
      if(k.w < 45 || k.h < 45 || a < 4500) return;          // ikon / logo / çizgi
      if(a > alan * 0.30 || k.w > sayfaW * 0.9) return;      // sayfa arka planı / büyük manzara
      adaylar.push(k);
    });
    return Promise.all(adaylar.map(function(k){ return seffafMi(page, k.id); })).then(function(sf){
      var en = null;
      adaylar.forEach(function(k, i){
        var a = k.w * k.h, puan;
        if(kod){
          var dx = Math.max(k.x - (kod.x + kod.w), kod.x - (k.x + k.w), 0);
          var dy = Math.max(k.y - (kod.y + kod.h), kod.y - (k.y + k.h), 0);
          puan = Math.sqrt(dx*dx + dy*dy) - (sf[i] ? 0.35 : 0.1) * Math.sqrt(a);
        } else {
          puan = -a;                                         // kod konumu yoksa (isim eşleşmesi): en büyük uygun resim
        }
        if(!sf[i]){
          // Ürün (kesme) resmi yoksa: koda en yakın düzgün oranlı fotoğraf (uygulama/ürün fotoğrafı) yedek olarak
          var oran = k.w / k.h;
          if(a < 8000 || oran < 0.4 || oran > 2.5) return;
          puan += 100000;
        }
        if(!en || puan < en.puan) en = {k: k, puan: puan, seffaf: sf[i]};
      });
      return en ? {k: en.k, seffaf: en.seffaf} : null;
    });
  }
  // Resmin KENDİSİ çizilir (sayfadaki yazı/zemin karışmaz; şeffaf kesme beyaz zemine oturur).
  function bitmapResim(page, k){
    return new Promise(function(coz){
      if(!k.id || !k.duz){ coz(null); return; }
      setTimeout(function(){ coz(null); }, 3000);
      try{
        page.objs.get(k.id, function(o){
          try{
            var kaynak = o && o.bitmap;
            if(!kaynak || !kaynak.width){ coz(null); return; }
            var olcek = Math.min(1, 700 / Math.max(kaynak.width, kaynak.height));
            var cv = document.createElement("canvas");
            cv.width = Math.max(1, Math.round(kaynak.width * olcek)); cv.height = Math.max(1, Math.round(kaynak.height * olcek));
            var ctx = cv.getContext("2d");
            ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.drawImage(kaynak, 0, 0, cv.width, cv.height);
            coz({url: cv.toDataURL("image/jpeg", 0.88), en: cv.width, boy: cv.height});
          }catch(e){ coz(null); }
        });
      }catch(e){ coz(null); }
    });
  }
  // Yedek: resim bitmap olarak alınamazsa (döndürülmüş vb.) o bölge sayfadan çizilir.
  function sayfaBolgesiCiz(page, vp1, k){
    var pad = 2;
    var x0 = Math.max(0, k.x - pad), y0 = Math.max(0, k.y - pad);
    var w = Math.min(vp1.width - x0, k.w + 2*pad), h = Math.min(vp1.height - y0, k.h + 2*pad);
    var olcek = Math.min(2.2, 700 / Math.max(w, h));
    var vp = page.getViewport({scale: olcek});
    var cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(w * olcek)); cv.height = Math.max(1, Math.round(h * olcek));
    var ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    return page.render({canvasContext: ctx, viewport: vp, transform: [1, 0, 0, 1, -x0 * olcek, -y0 * olcek]}).promise.then(function(){
      return {url: cv.toDataURL("image/jpeg", 0.88), en: cv.width, boy: cv.height};
    });
  }
  function urunResmi(bilgi){
    var e = eslestir(bilgi, indeks);
    if(!e || !e.sayfalar.length) return Promise.resolve(null);
    var anahtar = String(bilgi.abas || "") + "|" + String(bilgi.ad || "");
    if(resimOnbellek[anahtar]) return resimOnbellek[anahtar];
    var sayfaNo = e.sayfalar[0];
    var kk = (e.yontem === "ABAS") ? KatalogDataKodKonum(bilgi.abas, sayfaNo) : null;
    var soz = Promise.all([pdfjsYukle(), sayfaBelgesi(sayfaNo)]).then(function(r){
      var lib = r[0];
      return r[1].doc.getPage(r[1].yerel).then(function(page){
        var vp1 = page.getViewport({scale: 1});
        return sayfaResimleri(page, lib, vp1).then(function(kutular){
          var kod = kk ? {x: kk[1], y: kk[2], w: kk[3], h: kk[4]} : null;
          return resimSec(page, kutular, vp1.width, vp1.height, kod);
        }).then(function(sec){
          if(!sec) return null;
          return bitmapResim(page, sec.k).then(function(res){
            return res || sayfaBolgesiCiz(page, vp1, sec.k);
          }).then(function(res){
            return {url: res.url, sayfa: sayfaNo, yontem: e.yontem, en: res.en, boy: res.boy, urunMu: sec.seffaf};
          });
        });
      });
    }).catch(function(){ return null; });
    // 15 sn içinde gelmezse vazgeç (arayüz asılı kalmasın); sonuç yoksa önbellekten at
    var vazgec = new Promise(function(coz){ setTimeout(function(){ coz(null); }, 15000); });
    var son = Promise.race([soz, vazgec]).then(function(r){ if(!r) delete resimOnbellek[anahtar]; return r; });
    resimOnbellek[anahtar] = son;
    return son;
  }
  function KatalogDataKodKonum(abas, sayfaNo){
    var l = indeks && indeks.kodlar[String(abas || "")];
    if(!l) return null;
    for(var i = 0; i < l.length; i++) if(l[i][0] === sayfaNo) return l[i];
    return null;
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
    urunResmi: urunResmi,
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
