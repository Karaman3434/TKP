/*
  teklif-pdf.js — TKP.01.01.27-23:58.2010
  ===================================
  01.01.2027: ürün tablosu → İşlem Önizleme'deki ürün kartı tasarımı (urunKartlariniCiz). jspdf-autotable artık kullanılmıyor.
  14.10.2026 (Abdullah'ın isteğiyle, mockup üzerinden onaylandı): müşteriye
  giden TEKLİF/SİPARİŞ/PROFORMA/NUMUNE kayıtları için gerçek, biçimlendirilmiş
  bir PDF üretir (jsPDF + jspdf-autotable). Bu dosya SADECE PDF üretimiyle
  ilgilenir — Belge Önizleme ekranının (belge-render.js) kendi canlı/
  düzenlenebilir görünümüne HİÇ dokunmaz, ondan tamamen ayrı ve ek bir
  katmandır.

  VERİ KAYNAĞI: belge-render.js'teki belgeyiCiz(kayit, musteri) ile AYNI
  kayit/musteri nesneleri — hesaplama mantığı (prim formülü, net fiyat,
  vade biçimi) kasıtlı olarak ORADAKİYLE BİREBİR AYNI tutuldu, iki yerde
  farklı sayı çıkmasın diye.

  GİZLEME KURALLARI (secenekler parametresi): mevcut primGizli deseniyle
  (send-render.js) aynı mantık — bu dosya iki moddan BİRİNİN parçası:
    - İç/program kopyası (Yazdır): müşteri kodu GÖRÜNÜR, prim GÖRÜNÜR.
    - Dışa gönderilen kopya (Gönder — mail/WhatsApp, henüz bu dosyada
      WIRE EDİLMEDİ, sadece altyapı hazır): musteriKoduGizli:true,
      primGizli:true ile çağrılmalı.

  EKSİK ALANLAR (bilerek uydurulmadı, boş/yok bırakıldı):
    - V.D. No: müşteri kartında bu alan henüz yok → "—" yazılır.
    - Termin Tarihi: uygulamada "termin süresi" diye takip edilen bir alan
      yok → bu satır belgede HİÇ gösterilmiyor (yanlış veri göstermektense).
*/

(function(global){

  var RENK = {
    metin: [28, 31, 36],
    gri: [90, 100, 114],
    griZemin: [232, 236, 241],
    satirAyrac: [238, 240, 243],
    kirmizi: [217, 45, 32],
    mavi: [8, 102, 198],
    yesil: [7, 131, 79]
  };

  var TEKLIF_BASLIK = {
    numune: "NUMUNE FORMU",
    teklif: "FİYAT TEKLİFİ FORMU",
    proforma: "PROFORMA FATURA FORMU",
    siparis: "SİPARİŞ FORMU"
  };

  function fmt(n){
    return (n||0).toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  }

  function tarihFormatlaUzun(ts){
    var d = new Date(ts);
    var gg = String(d.getDate()).padStart(2,"0");
    var aa = String(d.getMonth()+1).padStart(2,"0");
    return gg + "." + aa + "." + d.getFullYear();
  }

  // belge-render.js'teki belgeyiCiz() içindeki "vade" IIFE ile BİREBİR AYNI.
  function vadeFormatla(v){
    var s = String(v||"").trim();
    if(s === "") return "";
    var n = parseInt(s, 10);
    return (!isNaN(n) && n >= 0 && String(n) === s) ? (n + " gün") : s;
  }

  // belgeSatirHtmlVeDeger()'deki prim formülüyle BİREBİR AYNI — iki yerde
  // farklı prim çıkmasın diye buraya KOPYALANMADI, aynı mantık tekrar
  // yazıldı (dosyalar birbirinden bağımsız yüklendiği için import edilemiyor).
  function satirHesapla(item, kaydinKuru){
    var adet = item.adet || 0;
    var netBirim = item.iskBirim !== undefined ? item.iskBirim : (item.listeFiyat || 0);
    var toplamEuro = (item.iskBirim||0) * adet;
    var mk = (item.iskBirim||0) - (item.dipFiyat||0);
    var ozelFiyatMi = (item.iskonto||0) > 60;
    var satirPrim = ozelFiyatMi ? 0 : mk * adet * 0.22;
    var satirPrimTl = Math.round(satirPrim * (kaydinKuru||0));
    var bedelsizMi = item.ozelEtiket === "bedelsiz";
    // DEĞİŞİKLİK (14.10.2026, Abdullah'ın isteğiyle): "Bedelsiz" -> kısa kod
    // "BDLSİZ" (bkz. hareket-tablo.js / belge-render.js, aynı kısaltma).
    var primMetni = bedelsizMi ? "BDLSİZ" : (ozelFiyatMi ? "Ö.F" : (satirPrim < 0 ? "Yok" : (fmt(satirPrimTl) + " TL")));
    var iskYuz100 = (item.iskonto||0) === 100;
    return {
      adet: adet,
      listeFiyat: item.listeFiyat || 0,
      iskontoMetni: iskYuz100 ? "-" : ("%" + (item.iskonto||0)),
      net: netBirim,
      toplamEuro: toplamEuro,
      toplamMetni: bedelsizMi ? "NUMUNE" : (fmt(toplamEuro) + (" " + PB_FS())),
      primMetni: primMetni
    };
  }

  function resimYukle(src){
    return new Promise(function(resolve, reject){
      var img = new Image();
      img.onload = function(){ resolve(img); };
      img.onerror = function(){ resolve(null); }; // logo yüklenemezse PDF yine de üretilsin
      img.src = src;
    });
  }

  // Tüm veriyi önceden düz bir nesneye toplar — jsPDF'ten tamamen bağımsız,
  // bu yüzden test edilmesi kolay (sahte kayit/musteri ile çağrılıp çıktısı
  // doğrulanabilir).
  function teklifVerisiHazirla(kayit, musteri, secenekler){
    secenekler = secenekler || {};
    var kaydinKuru = kayit.kur || (parseFloat(localStorage.getItem("weicon_kur"))||0);
    var urunler = kayit.urunler || [];

    var tumYetkililer = (musteri && musteri.iletisimler) || [];
    var yetkililer = kayit.gorunecekYetkililer
      ? tumYetkililer.filter(function(k){ return kayit.gorunecekYetkililer.indexOf(k.isim) !== -1; })
      : tumYetkililer;
    var yetkili = yetkililer[0] || null;

    var faturaAdr = kayit.faturaAdresi ? (kayit.faturaAdresi.adres || "") : "";
    // 10.12.2026: ilçe-il fatura adresinin sonunda ("Akçaabat - Trabzon"); adres zaten içeriyorsa eklenmez.
    var CDv = (typeof CustomerData !== "undefined") ? CustomerData : null;
    var sehir = musteri ? ((CDv && CDv.konumMetni) ? CDv.konumMetni(musteri, " - ") : (musteri.sehir || "")) : "";
    if(sehir && faturaAdr && CDv && CDv.adresKonumIceriyor && CDv.adresKonumIceriyor(faturaAdr, musteri)) sehir = "";

    var satirlar = urunler.map(function(item){
      var h = satirHesapla(item, kaydinKuru);
      return {
        berta: item.berta || "-",
        abas: item.abas || "-",
        urunAdi: item.ad || "",
        adet: h.adet,
        listeFiyat: fmt(h.listeFiyat),
        iskontoMetni: h.iskontoMetni,
        net: fmt(h.net),
        toplamEuro: h.toplamEuro,
        toplamMetni: h.toplamMetni,
        primMetni: h.primMetni,
        netSayi: h.net,
        netTlMetni: kaydinKuru > 0 ? ("≈ " + Math.round(h.net * kaydinKuru).toLocaleString("tr-TR") + " TL") : "",
        bakiyeAdet: item.bakiyeAdet || 0
      };
    });

    var genelToplam = satirlar.reduce(function(s, r){ return s + r.toplamEuro; }, 0);

    return {
      baslik: TEKLIF_BASLIK[kayit.tip] || TEKLIF_BASLIK.siparis,
      musteriAdi: kayit.musteri || "",
      musteriAdres: faturaAdr,
      musteriSehir: sehir,
      yetkili: yetkili,
      vdNo: null, // müşteri kartında bu alan henüz yok — bilerek boş
      musteriKodu: secenekler.musteriKoduGizli ? null : ((musteri && musteri.id) || null),
      teklifNo: kayit.kod || "",
      tarih: tarihFormatlaUzun(kayit.ts),
      satirlar: satirlar,
      primGizli: !!secenekler.primGizli,
      genelToplamMetni: fmt(genelToplam) + (" " + PB_FS()),
      vade: vadeFormatla(musteri && musteri.vade),
      faturaTuru: (musteri && musteri.fatura) || "",
      kargo: (musteri && musteri.kargo) || ""
    };
  }

  // ---- TÜRKÇE YAZI TİPİ (01.01.2027) ----------------------------------
  // jsPDF'in hazır yazı tipleri (times/helvetica) Türkçe harf içermiyordu: "SİPARİŞ" → "S0PAR0^", "Faturalı" → "Fatural1".
  // Programın kendi yazı tipi Roboto Condensed'in küçük bir kopyası (fonts/pdf-rc-*.ttf, yalnız Latin + Türkçe + € ₺ ≈)
  // PDF'e gömülür. Yüklenemezse (çevrimdışı) eski yazı tipiyle devam edilir — PDF yine üretilir.
  var YAZI = "times", fontVeri = null;
  function abBase64(ab){
    var b = new Uint8Array(ab), s = "", parca = 0x8000;
    for(var i = 0; i < b.length; i += parca) s += String.fromCharCode.apply(null, b.subarray(i, i + parca));
    return btoa(s);
  }
  async function yaziTipiHazirla(doc){
    try{
      if(!fontVeri){
        var yan = await Promise.all(["fonts/pdf-rc-normal.ttf", "fonts/pdf-rc-bold.ttf"].map(function(u){
          return fetch(u).then(function(r){ if(!r.ok) throw new Error(u); return r.arrayBuffer(); });
        }));
        fontVeri = yan.map(abBase64);
      }
      doc.addFileToVFS("pdf-rc-normal.ttf", fontVeri[0]); doc.addFont("pdf-rc-normal.ttf", "TKP", "normal");
      doc.addFileToVFS("pdf-rc-bold.ttf", fontVeri[1]);   doc.addFont("pdf-rc-bold.ttf", "TKP", "bold");
      YAZI = "TKP";
    }catch(e){ YAZI = "times"; }
  }

  // ---- ÜRÜN KARTI ÇİZİMİ (01.01.2027) ---------------------------------
  var KART = {
    cerceve: [17, 56, 122], sariZemin: [255, 248, 214],
    kodMavi: [21, 101, 192], kodKirmizi: [211, 47, 47], ad: [15, 27, 45], sr: [91, 107, 126],
    kutu: {
      adet:   { bas: [209, 224, 246], zem: [234, 241, 252], yazi: [15, 27, 45],  basYazi: [23, 47, 92] },
      liste:  { bas: [209, 224, 246], zem: [234, 241, 252], yazi: [15, 27, 45],  basYazi: [23, 47, 92] },
      isk:    { bas: [242, 174, 182], zem: [248, 212, 217], yazi: [160, 20, 30], basYazi: [160, 20, 30] },
      net:    { bas: [168, 220, 184], zem: [204, 238, 214], yazi: [12, 100, 50], basYazi: [12, 100, 50] },
      toplam: { bas: [209, 224, 246], zem: [234, 241, 252], yazi: [18, 74, 170], basYazi: [23, 47, 92] },
      prim:   { bas: [200, 236, 212], zem: [226, 246, 233], yazi: [22, 120, 60], basYazi: [22, 120, 60] }
    }
  };
  function urunKartlariniCiz(doc, veri, SOL, GENISLIK, y){
    var SAYFA_ALT = 297 - 14, KART_Y = 29, BOSLUK = 1.6;
    var tanim = [
      { k: "adet", et: "ADET", w: 1 }, { k: "liste", et: "LİSTE " + PB_FS(), w: 1.45 },
      { k: "isk", et: "İSK", w: 1.2 }, { k: "net", et: "NET " + PB_FS(), w: 1.4 }, { k: "toplam", et: "TOPLAM " + PB_FS(), w: 2 }
    ];
    if(!veri.primGizli) tanim.push({ k: "prim", et: "PRİM ₺", w: 1.35 });
    var icSol = SOL + 4, icGen = GENISLIK - 8, ara = 1.6;
    var toplamW = tanim.reduce(function(s, t){ return s + t.w; }, 0);
    var birim = (icGen - ara * (tanim.length - 1)) / toplamW;
    veri.satirlar.forEach(function(r, i){
      if(y + KART_Y > SAYFA_ALT){ doc.addPage(); y = 16; }
      var sari = r.bakiyeAdet > 0;
      doc.setLineWidth(0.6);
      doc.setDrawColor.apply(doc, KART.cerceve);
      doc.setFillColor.apply(doc, sari ? KART.sariZemin : [255, 255, 255]);
      doc.roundedRect(SOL, y, GENISLIK, KART_Y, 3.2, 3.2, "FD");
      // SR rozeti
      doc.setLineWidth(0.25);
      doc.setDrawColor.apply(doc, KART.sr);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(icSol, y + 2.6, 3.6, 5.4, 0.8, 0.8, "FD");
      doc.setFont(YAZI, "bold");
      doc.setTextColor.apply(doc, KART.sr);
      doc.setFontSize(3.6); doc.text("SR", icSol + 1.8, y + 4.2, { align: "center" });
      doc.setFontSize(7); doc.text(String(i + 1), icSol + 1.8, y + 7.2, { align: "center" });
      // BERTA | ABAS
      var kx = icSol + 6;
      doc.setFont(YAZI, "bold"); doc.setFontSize(8.5);
      doc.setTextColor.apply(doc, KART.kodMavi);
      var bMetin = "BERTA: " + r.berta;
      doc.text(bMetin, kx, y + 5.2);
      var bw = doc.getTextWidth(bMetin);
      doc.setDrawColor(227, 232, 239); doc.setLineWidth(0.35);
      doc.line(kx + bw + 2, y + 2.6, kx + bw + 2, y + 5.9);
      doc.setTextColor.apply(doc, KART.kodKirmizi);
      doc.text("ABAS: " + r.abas, kx + bw + 4, y + 5.2);
      // Ürün adı
      doc.setFontSize(10); doc.setTextColor.apply(doc, KART.ad);
      var ad = doc.splitTextToSize(r.urunAdi || "", GENISLIK - (kx - SOL) - 4)[0] || "";
      doc.text(ad, kx, y + 10);
      // Kutular
      var bx = icSol, by = y + 12.4, bh = 14, bas = 4.2;
      tanim.forEach(function(t){
        var w = t.w * birim, c = KART.kutu[t.k];
        doc.setFillColor.apply(doc, c.zem);
        doc.roundedRect(bx, by, w, bh, 1.6, 1.6, "F");
        doc.setFillColor.apply(doc, c.bas);
        doc.roundedRect(bx, by, w, bas, 1.6, 1.6, "F");
        doc.rect(bx, by + bas - 1.6, w, 1.6, "F");
        doc.setFont(YAZI, "bold"); doc.setFontSize(6.2);
        doc.setTextColor.apply(doc, c.basYazi);
        doc.text(t.et, bx + w / 2, by + 3, { align: "center" });
        var deger = t.k === "adet" ? String(r.adet) : t.k === "liste" ? r.listeFiyat : t.k === "isk" ? r.iskontoMetni
          : t.k === "net" ? r.net : t.k === "toplam" ? r.toplamMetni.replace(" " + PB_FS(), "") : r.primMetni;
        doc.setTextColor.apply(doc, c.yazi);
        doc.setFontSize(t.k === "toplam" ? 11 : 10);
        var altYazi = t.k === "net" && r.netTlMetni;
        doc.text(String(deger), bx + w / 2, by + (altYazi ? 9.4 : 10.4), { align: "center" });
        if(altYazi){ doc.setFontSize(6); doc.text(r.netTlMetni, bx + w / 2, by + 12.6, { align: "center" }); }
        bx += w + ara;
      });
      y += KART_Y + BOSLUK;
    });
    return y;
  }

  // ---- PDF ÇİZİMİ ---------------------------------------------------
  async function teklifPdfOlustur(kayit, musteri, secenekler){
    if(typeof jspdf === "undefined" || !jspdf.jsPDF){
      throw new Error("PDF kütüphanesi yüklenemedi (jsPDF). İnternet bağlantınızı kontrol edin.");
    }
    var veri = teklifVerisiHazirla(kayit, musteri, secenekler);
    var doc = new jspdf.jsPDF({ unit: "mm", format: "a4" });
    await yaziTipiHazirla(doc);

    var SOL = 16, SAG = 16, GENISLIK = 210 - SOL - SAG;
    var y = 16;

    // Başlık + logo
    doc.setFont(YAZI, "bold");
    doc.setFontSize(17);
    doc.setTextColor.apply(doc, RENK.metin);
    doc.text(veri.baslik, SOL, y + 4);

    var logo = await resimYukle(typeof FirmaAyar!=="undefined" ? FirmaAyar.logo() : "is-takip-logo.png");
    if(logo){
      var logoY_h = 11.5, logoW = logoY_h * (logo.width / logo.height);
      doc.addImage(logo, "PNG", 210 - SAG - logoW, y - 4, logoW, logoY_h);
    }

    y += 10;
    doc.setDrawColor.apply(doc, RENK.metin);
    doc.setLineWidth(0.35);
    doc.line(SOL, y, 210 - SAG, y);
    y += 7;

    // Müşteri adres bloğu
    doc.setFont(YAZI, "bold");
    doc.setFontSize(9.5);
    doc.setTextColor.apply(doc, RENK.metin);
    doc.text(veri.musteriAdi, SOL, y);
    y += 4.6;
    if(veri.musteriAdres){
      doc.setFont(YAZI, "normal");
      var adresTam = veri.musteriAdres + (veri.musteriSehir ? ", " + veri.musteriSehir : "");
      var adresSatirlari = doc.splitTextToSize(adresTam, GENISLIK * 0.65);
      adresSatirlari.forEach(function(satir){
        doc.text(satir, SOL, y);
        y += 4.2;
      });
    }

    // Yetkili Kişi (varsa) — kartvizit mantığı: isim + altında küçük/gri iletişim
    if(veri.yetkili && (veri.yetkili.isim || veri.yetkili.telefon || veri.yetkili.eposta)){
      y += 1;
      doc.setFont(YAZI, "bold");
      doc.setFontSize(9.5);
      doc.setTextColor.apply(doc, RENK.metin);
      doc.text("Yetkili Kişi: " + (veri.yetkili.isim || "-"), SOL, y);
      var iletisimParca = [veri.yetkili.telefon, veri.yetkili.eposta].filter(Boolean).join(" · ");
      if(iletisimParca){
        y += 4.2;
        doc.setFont(YAZI, "normal");
        doc.setFontSize(8.25);
        doc.setTextColor.apply(doc, RENK.gri);
        doc.text(iletisimParca, SOL, y);
      }
      y += 5;
    } else {
      y += 1;
    }

    // V.D. No / Müşteri Kodu
    doc.setFont(YAZI, "normal");
    doc.setFontSize(9.5);
    doc.setTextColor.apply(doc, RENK.metin);
    doc.text("V.D. No", SOL, y);
    doc.text(": " + (veri.vdNo || "—"), SOL + 28, y);
    if(veri.musteriKodu){
      y += 4.5;
      doc.text("Müşteri Kodu", SOL, y);
      doc.text(": " + veri.musteriKodu, SOL + 28, y);
    }
    y += 9;

    // Tarih · Teklif No (sağa yaslı)
    doc.setFontSize(9.5);
    doc.setTextColor.apply(doc, RENK.gri);
    var ustBilgi = veri.tarih + "  ·  Teklif No: " + veri.teklifNo;
    doc.text(ustBilgi, 210 - SAG, y, { align: "right" });
    y += 5;

    // ÜRÜN KARTLARI (01.01.2027, Abdullah onayı — "tüm tablolarda ve png tablolarda bu tasarımı kullan"):
    // eski satır-sütun tablo yerine her ürün İşlem Önizleme / PNG'deki kartla aynı: SR · BERTA | ABAS, ürün adı,
    // altında ADET · LİSTE · İSK · NET (≈ TL) · TOPLAM kutuları (iç kopyada + PRİM). Vektör çizim: yazı seçilebilir kalır.
    y = urunKartlariniCiz(doc, veri, SOL, GENISLIK, y + 1);
    y += 6;
    if(y + 30 > 297 - 14){ doc.addPage(); y = 22; }   // GENEL TOPLAM + alt bilgi kartlardan ayrı sayfaya bölünmesin

    // GENEL TOPLAM — başlık satırıyla aynı gri zemin, tüm satır genişliği
    doc.setFillColor.apply(doc, RENK.griZemin);
    doc.roundedRect(SOL, y - 5, GENISLIK, 9, 1.5, 1.5, "F");
    doc.setFont(YAZI, "bold");
    doc.setFontSize(9.75);
    doc.setTextColor.apply(doc, RENK.metin);
    doc.text("GENEL TOPLAM", SOL + 4, y + 0.8);
    doc.setFontSize(11.25);
    doc.text(veri.genelToplamMetni, 210 - SAG - 4, y + 0.8, { align: "right" });
    y += 14;

    // Alt bilgi (Vade / Fatura Türü / Teslimat) — boş olanlar atlanır
    doc.setFont(YAZI, "normal");
    doc.setFontSize(9.5);
    doc.setTextColor.apply(doc, RENK.metin);
    [["Vade", veri.vade], ["Fatura Türü", veri.faturaTuru], ["Teslimat", veri.kargo]]
      .filter(function(satir){ return satir[1]; })
      .forEach(function(satir){
        doc.text(satir[0], SOL, y);
        doc.text(": " + satir[1], SOL + 32, y);
        y += 5.5;
      });

    return doc;
  }

  async function teklifPdfIndir(kayit, musteri, secenekler){
    var doc = await teklifPdfOlustur(kayit, musteri, secenekler);
    var dosyaAdi = (kayit.kod || "Teklif") + ".pdf";
    doc.save(dosyaAdi);
  }

  global.TeklifPdf = {
    veriHazirla: teklifVerisiHazirla,
    olustur: teklifPdfOlustur,
    indir: teklifPdfIndir
  };

})(window);
