/*
  rota-oneri.js — TKP.01.01.27-16:35.2001
  =================================================
  ROTA ÖNERİLERİ (01.01.2027, Abdullah onayı — "seçim sizde" taslağı).
  Program rota DAYATMAZ; yalnız öneri yapar. Kullanıcı bölgeyi açar, müşterileri kendisi işaretler,
  farklı bölgelerden de seçebilir. Otomatik işaretli gelen tek şey o gün için girilmiş randevudur.

  Kurallar (hepsi kayıtlardan; uydurma yok):
  - Bölge: müşterinin bölgesi (musteriler[].bolge) → yoksa ilçe/şehir (sehir) → yoksa il. Büyük/küçük harf ve
    Türkçe karakter farkı aynı bölge sayılır ("Sincan" = "SİNCAN").
  - Filtre: son FILTRE_GUN (14) günde ZİYARET edilen müşteri öneriye girmez ("çıkarıldı" listesinde sonucuyla görünür).
  - Aday: son ziyaret 30+ gün önce (ya da hiç) ve son 12 ayda siparişi var; ya da sipariş zamanı geçmiş
    (ortalama sipariş aralığından uzun süredir sipariş yok); ya da bugün randevusu var.
  - Nitelik: ziyaretten sonraki 14 gün içinde sipariş geldiyse ziyaret "verimli". Son 5 ziyaret:
      A = en az yarısı verimli · B = en az biri verimli · C = hiçbiri.
    2'den az ziyaret varsa son 12 ay sipariş tutarına göre: A ≥ 1.500 € · B > 0 · C = 0.
  - Sıra (bölge içinde): randevu → A → B → C; aynı notta en uzun süredir gidilmeyen önce.
  - Bölge sırası: randevu olan bölge önce; sonra puan (A=3, B=2, C=1) toplamı; eşitse en uzun süredir gidilmeyen.
  Tarayıcıda window.RotaOneri, Node'da module.exports (test: tests/rota-oneri.test.js).
*/
(function(kok){
  var GUN = 86400000, FILTRE_GUN = 14, BEKLEME_GUN = 30, VERIM_GUN = 14;

  function katla(s){
    return String(s == null ? "" : s).toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
      .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/i̇/g, "i").replace(/\s+/g, " ").trim();
  }
  function baslikYaz(s){
    return String(s).replace(/\s+/g, " ").trim().split(" ").map(function(k){
      return k ? k.charAt(0).toLocaleUpperCase("tr-TR") + k.slice(1).toLocaleLowerCase("tr-TR") : k;
    }).join(" ");
  }
  function dizi(v){ return v ? (Array.isArray(v) ? v.filter(Boolean) : Object.keys(v).map(function(k){ return v[k]; }).filter(Boolean)) : []; }
  function pad(n){ return String(n).padStart(2, "0"); }
  function gunAnahtari(ms){ var d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function euro(n){ return (Math.round(n)).toLocaleString("tr-TR") + " €"; }
  function kayitToplam(k){ return dizi(k.urunler).reduce(function(t, u){ return t + (Number(u.toplamEuro) || 0); }, 0); }
  function gecerli(k){ return k && k.ts && ["kacan", "iptal", "iade"].indexOf(k.durum) < 0; }

  function bolgeOf(m){
    var ad = String(m.bolge || m.sehir || m.il || "").trim();
    return ad ? {anahtar: katla(ad), ad: baslikYaz(ad)} : {anahtar: "~", ad: "Bölgesiz"};
  }

  function hesapla(musteriler, siparisler, simdiMs){
    var bugun = gunAnahtari(simdiMs);
    var sip = dizi(siparisler).filter(gecerli);
    var bolgeler = {}, cikarilan = [];

    dizi(musteriler).forEach(function(m){
      if(!m || !m.ad) return;
      var temas = dizi(m.ziyaretGecmisi).filter(function(z){ return z && z.ts; });
      var ziyaretler = temas.filter(function(z){ return (z.tur || "ziyaret") === "ziyaret" && !z.odemeNotu; })
        .sort(function(a, b){ return b.ts - a.ts; });
      var randevu = temas.filter(function(z){ return z.randevu && z.hatirlatmaTarihi === bugun; })
        .sort(function(a, b){ return String(a.hatirlatmaSaat || "").localeCompare(String(b.hatirlatmaSaat || "")); })[0] || null;
      var msip = sip.filter(function(k){ return (m.id && k.musteriId === m.id) || (!k.musteriId && k.musteri === m.ad); })
        .sort(function(a, b){ return a.ts - b.ts; });
      var yil = msip.filter(function(k){ return k.ts >= simdiMs - 365 * GUN; });
      var yilTutar = yil.reduce(function(t, k){ return t + kayitToplam(k); }, 0);
      var sonZ = ziyaretler.length ? ziyaretler[0].ts : 0;
      var zGun = sonZ ? Math.floor((simdiMs - sonZ) / GUN) : null;
      var sonS = msip.length ? msip[msip.length - 1].ts : 0;
      var sGun = sonS ? Math.floor((simdiMs - sonS) / GUN) : null;
      var ort = msip.length >= 3 ? Math.round((msip[msip.length - 1].ts - msip[0].ts) / (msip.length - 1) / GUN) : 0;

      var son5 = ziyaretler.slice(0, 5);
      var verimli = son5.filter(function(z){ return msip.some(function(k){ return k.ts >= z.ts && k.ts <= z.ts + VERIM_GUN * GUN; }); }).length;
      var not;
      if(son5.length >= 2) not = verimli * 2 >= son5.length ? "A" : (verimli > 0 ? "B" : "C");
      else not = yilTutar >= 1500 ? "A" : (yilTutar > 0 ? "B" : "C");

      var b = bolgeOf(m);
      var kimlik = {id: m.id || "", ad: m.ad, bolge: b.ad};
      if(!randevu && sonZ && zGun < FILTRE_GUN){
        var sonNot = String(ziyaretler[0].not || "").trim();
        cikarilan.push(Object.assign({not: not, neden: zGun + " gün önce ziyaret" + (sonNot ? " · " + sonNot.slice(0, 60) : "")}, kimlik));
        return;
      }
      var gecikti = ort > 0 && sGun !== null && sGun > ort;
      var bekliyor = (zGun === null || zGun >= BEKLEME_GUN) && yil.length > 0;
      if(!randevu && !gecikti && !bekliyor) return;

      var p = [];
      if(randevu) p.push((randevu.hatirlatmaSaat ? randevu.hatirlatmaSaat + " " : "") + "randevu" + (randevu.not ? ": “" + String(randevu.not).slice(0, 50) + "”" : ""));
      if(son5.length >= 2) p.push("Son " + son5.length + " ziyaret → " + (verimli ? verimli + " sipariş" : "sipariş yok"));
      else if(!sonZ) p.push("Hiç ziyaret edilmemiş");
      if(yilTutar > 0) p.push("12 ayda " + euro(yilTutar));
      if(gecikti) p.push("sipariş zamanı geçti (ort. " + ort + " günde bir, son " + sGun + " gün)");
      if(sonZ && !randevu) p.push("son ziyaret " + zGun + " gün önce");

      var g = bolgeler[b.anahtar] || (bolgeler[b.anahtar] = {anahtar: b.anahtar, ad: b.ad, musteriler: [], sonGidis: null});
      g.musteriler.push(Object.assign({not: not, randevu: !!randevu, saat: randevu ? (randevu.hatirlatmaSaat || "") : "", zGun: zGun, verimli: verimli, neden: p.join(" · ")}, kimlik));
    });

    // Bölgenin "son gidiş"i: o bölgedeki TÜM müşterilerin en yakın ziyareti (çıkarılanlar dahil).
    dizi(musteriler).forEach(function(m){
      if(!m || !m.ad) return;
      var b = bolgeOf(m), g = bolgeler[b.anahtar]; if(!g) return;
      dizi(m.ziyaretGecmisi).forEach(function(z){
        if(!z || !z.ts || (z.tur || "ziyaret") !== "ziyaret") return;
        var gun = Math.floor((simdiMs - z.ts) / GUN);
        if(g.sonGidis === null || gun < g.sonGidis) g.sonGidis = gun;
      });
    });

    var NP = {A: 3, B: 2, C: 1}, NS = {A: 0, B: 1, C: 2};
    var liste = Object.keys(bolgeler).map(function(k){
      var g = bolgeler[k];
      g.musteriler.sort(function(a, b){
        if(a.randevu !== b.randevu) return a.randevu ? -1 : 1;
        if(a.not !== b.not) return NS[a.not] - NS[b.not];
        return (b.zGun === null ? 1e9 : b.zGun) - (a.zGun === null ? 1e9 : a.zGun);
      });
      g.sayi = {A: 0, B: 0, C: 0};
      g.musteriler.forEach(function(x){ g.sayi[x.not]++; });
      g.randevu = g.musteriler.some(function(x){ return x.randevu; });
      g.puan = g.musteriler.reduce(function(t, x){ return t + NP[x.not]; }, 0);
      return g;
    }).sort(function(a, b){
      if(a.randevu !== b.randevu) return a.randevu ? -1 : 1;
      if(a.puan !== b.puan) return b.puan - a.puan;
      return (b.sonGidis === null ? 1e9 : b.sonGidis) - (a.sonGidis === null ? 1e9 : a.sonGidis);
    });
    return {bolgeler: liste, cikarilan: cikarilan, filtreGun: FILTRE_GUN};
  }

  var api = {hesapla: hesapla, katla: katla, FILTRE_GUN: FILTRE_GUN};
  if(typeof module !== "undefined" && module.exports) module.exports = api;
  else kok.RotaOneri = api;
})(typeof window !== "undefined" ? window : this);
